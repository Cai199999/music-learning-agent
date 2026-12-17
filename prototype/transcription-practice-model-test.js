/*
 * 扒谱复刻练习模型测试（无依赖）
 * 用法：node prototype/transcription-practice-model-test.js
 */
'use strict';

const assert = require('assert');
const TPM = require('./transcription-practice-model.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

function sampleProject() {
  return {
    id: 'p1',
    bars: 8,
    tempo: 90,
    audioTracks: [
      { id: 'audio-1', name: '原声参考', startBar: 0, startStep: 0, durationSec: 20, sourceDurationSec: 20 },
      { id: 'audio-2', name: '我的复刻', startBar: 0, startStep: 0, durationSec: 20, sourceDurationSec: 20 }
    ],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }],
    tracks: {
      melody: [{ bar: 0, step: 0, pitch: 60 }],
      chords: ['Am', 'F', '', ''],
      bass: ['A2', '', '', ''],
      drums: ['none', 'none', 'none', 'none']
    },
    sections: [{ id: 'sec-a', name: 'A', startBar: 0, bars: 8, tracks: { 'audio-1': false, 'audio-2': true } }],
    mix: {
      tracks: {
        melody: { mute: true, solo: false },
        'audio-1': { mute: false, solo: true },
        'audio-2': { mute: false, solo: false },
        'synth-1': { mute: false, solo: false }
      }
    }
  };
}

check('参考轨解析：优先有效选择，否则回退首条音频轨，无音频轨返回空', function () {
  const p = sampleProject();
  assert.strictEqual(TPM.resolveReferenceTrackId(p, 'audio-2'), 'audio-2');
  assert.strictEqual(TPM.resolveReferenceTrackId(p, 'missing'), 'audio-1');
  assert.strictEqual(TPM.resolveReferenceTrackId(p, ''), 'audio-1');
  assert.strictEqual(TPM.resolveReferenceTrackId({ audioTracks: [] }, 'x'), '');
  assert.strictEqual(TPM.findReferenceTrack(p, 'audio-2').name, '我的复刻');
  assert.strictEqual(TPM.findReferenceTrack({ audioTracks: [] }, ''), null);
});

check('复刻素材统计：排除原声参考，区分音频轨/软音源/旋律/和弦/贝斯/鼓组', function () {
  const p = sampleProject();
  const s = TPM.summarizeAttempt(p, 'audio-1');
  assert.strictEqual(s.referenceTrackId, 'audio-1');
  assert.strictEqual(s.audioTracks, 1);
  assert.deepStrictEqual(s.audioTrackIds, ['audio-2']);
  assert.strictEqual(s.synthTracks, 1);
  assert.strictEqual(s.melodyNotes, 1);
  assert.strictEqual(s.chordsFilled, 2);
  assert.strictEqual(s.bassFilled, 1);
  assert.strictEqual(s.drumsFilled, 0);
  assert.strictEqual(s.hasMaterial, true);
  const empty = TPM.summarizeAttempt({ audioTracks: [{ id: 'a' }], tracks: { melody: [], chords: [], bass: [], drums: ['none'] } }, 'a');
  assert.strictEqual(empty.audioTracks, 0);
  assert.strictEqual(empty.hasMaterial, false);
});

check('隔离播放副本：原声只保留参考轨，我的复刻去掉参考轨，一起听保留全部且不改原工程', function () {
  const p = sampleProject();
  const before = JSON.stringify(p);
  const ref = TPM.isolateProjectForPractice(p, 'audio-1', 'reference');
  assert.deepStrictEqual(ref.audioTracks.map(function (t) { return t.id; }), ['audio-1']);
  assert.strictEqual(ref.synthTracks.length, 0);
  assert.strictEqual(ref.tracks.melody.length, 0);
  assert.strictEqual(ref.tracks.chords.length, 0);
  assert.strictEqual(ref.tracks.drums.every(function (d) { return d === 'none'; }), true);
  assert.ok(!('audio-1' in ref.sections[0].tracks));
  assert.strictEqual(ref.sections[0].tracks['audio-2'], false);
  assert.strictEqual(ref.mix.tracks.melody.mute, false);
  assert.strictEqual(ref.mix.tracks['audio-1'].solo, false);

  const att = TPM.isolateProjectForPractice(p, 'audio-1', 'attempt');
  assert.deepStrictEqual(att.audioTracks.map(function (t) { return t.id; }), ['audio-2']);
  assert.ok(!('audio-1' in att.mix.tracks));
  assert.strictEqual(att.tracks.melody.length, 1);
  assert.strictEqual(att.synthTracks.length, 1);
  assert.strictEqual(att.mix.tracks.melody.mute, false);

  const both = TPM.isolateProjectForPractice(p, 'audio-1', 'both');
  assert.strictEqual(both.audioTracks.length, 2);
  assert.strictEqual(both.synthTracks.length, 1);
  assert.strictEqual(both.tracks.melody.length, 1);
  assert.strictEqual(both.mix.tracks['audio-1'].solo, false);
  assert.strictEqual(both.mix.tracks.melody.mute, false);

  assert.strictEqual(JSON.stringify(p), before, '隔离函数不得修改原工程');
  assert.strictEqual(TPM.isolateProjectForPractice(p, 'audio-1', 'bad'), null);
  assert.strictEqual(TPM.isolateProjectForPractice({ audioTracks: [] }, '', 'reference'), null);
  assert.strictEqual(TPM.isolateProjectForPractice(null, '', 'both'), null);
});

check('练习步骤状态与模式标签：听原声/有复刻素材/对比', function () {
  assert.deepStrictEqual(TPM.evaluatePracticeSteps({}, { hasMaterial: false }), {
    listenedReference: false, hasAttemptMaterial: false, compared: false
  });
  assert.deepStrictEqual(TPM.evaluatePracticeSteps({ listenedReference: true, compared: true }, { hasMaterial: true }), {
    listenedReference: true, hasAttemptMaterial: true, compared: true
  });
  assert.deepStrictEqual(TPM.evaluatePracticeSteps({ listenedReference: true, compared: true }, { hasMaterial: false }), {
    listenedReference: true, hasAttemptMaterial: false, compared: false
  });
  assert.strictEqual(TPM.practiceModeLabel('reference'), '循环听原声');
  assert.strictEqual(TPM.practiceModeLabel('attempt'), '只听我的复刻');
  assert.strictEqual(TPM.practiceModeLabel('both'), '原声与复刻一起听');
  assert.strictEqual(TPM.practiceModeLabel('x'), '');
  assert.strictEqual(TPM.PRACTICE_MODES.length, 3);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
