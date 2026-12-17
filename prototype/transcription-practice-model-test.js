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
    referenceAudio: {
      id: 'reference-audio',
      name: '原声.wav',
      blobKey: 'planner-ref',
      startBar: 0, startStep: 0, durationSec: 20, sourceDurationSec: 20
    },
    audioTracks: [
      { id: 'audio-2', name: '我的复刻', startBar: 0, startStep: 0, durationSec: 20, sourceDurationSec: 20 }
    ],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }],
    tracks: {
      melody: [{ bar: 0, step: 0, pitch: 60 }],
      chords: ['Am', 'F', '', ''],
      bass: ['A2', '', '', ''],
      drums: ['none', 'none', 'none', 'none']
    },
    sections: [{ id: 'sec-a', name: 'A', startBar: 0, bars: 8, tracks: { 'audio-2': false } }],
    mix: {
      tracks: {
        melody: { mute: true, solo: false },
        'audio-2': { mute: false, solo: true },
        'synth-1': { mute: false, solo: false }
      }
    }
  };
}

check('原声轨解析：只读取独立 referenceAudio，缺失时返回空', function () {
  const p = sampleProject();
  assert.strictEqual(TPM.resolveReferenceTrackId(p, 'audio-2'), 'reference-audio');
  assert.strictEqual(TPM.resolveReferenceTrackId(p, ''), 'reference-audio');
  assert.strictEqual(TPM.findReferenceTrack(p, '').name, '原声.wav');
  assert.strictEqual(TPM.resolveReferenceTrackId({ audioTracks: [{ id: 'audio-1' }] }, 'audio-1'), '');
  assert.strictEqual(TPM.findReferenceTrack({ audioTracks: [{ id: 'audio-1' }] }, ''), null);
});

check('复刻素材统计：全部自定义音轨计入复刻，不包含原声轨', function () {
  const p = sampleProject();
  const s = TPM.summarizeAttempt(p, 'reference-audio');
  assert.strictEqual(s.referenceTrackId, 'reference-audio');
  assert.strictEqual(s.audioTracks, 1);
  assert.deepStrictEqual(s.audioTrackIds, ['audio-2']);
  assert.strictEqual(s.synthTracks, 1);
  assert.strictEqual(s.melodyNotes, 1);
  assert.strictEqual(s.chordsFilled, 2);
  assert.strictEqual(s.bassFilled, 1);
  assert.strictEqual(s.drumsFilled, 0);
  assert.strictEqual(s.hasMaterial, true);
  const empty = TPM.summarizeAttempt({
    referenceAudio: { id: 'reference-audio', blobKey: 'k' },
    audioTracks: [],
    tracks: { melody: [], chords: [], bass: [], drums: ['none'] }
  }, '');
  assert.strictEqual(empty.audioTracks, 0);
  assert.strictEqual(empty.hasMaterial, false);
});

check('隔离播放副本：原声只保留原声轨，我的复刻去掉原声，一起听合并且不改原工程', function () {
  const p = sampleProject();
  const before = JSON.stringify(p);
  const ref = TPM.isolateProjectForPractice(p, 'reference-audio', 'reference');
  assert.deepStrictEqual(ref.audioTracks.map(function (t) { return t.id; }), ['reference-audio']);
  assert.strictEqual(ref.synthTracks.length, 0);
  assert.strictEqual(ref.tracks.melody.length, 0);
  assert.strictEqual(ref.tracks.chords.length, 0);
  assert.strictEqual(ref.tracks.drums.every(function (d) { return d === 'none'; }), true);
  assert.strictEqual(ref.sections[0].tracks['audio-2'], false);
  assert.strictEqual(ref.sections[0].tracks['reference-audio'], true);
  assert.ok(ref.mix.tracks['reference-audio']);
  assert.strictEqual(ref.mix.tracks['reference-audio'].mute, false);
  assert.strictEqual(ref.mix.tracks['reference-audio'].solo, false);
  assert.strictEqual(ref.mix.tracks.melody.mute, false);

  const att = TPM.isolateProjectForPractice(p, 'reference-audio', 'attempt');
  assert.deepStrictEqual(att.audioTracks.map(function (t) { return t.id; }), ['audio-2']);
  assert.ok(!('referenceAudio' in att));
  assert.strictEqual(att.tracks.melody.length, 1);
  assert.strictEqual(att.synthTracks.length, 1);
  assert.strictEqual(att.mix.tracks.melody.mute, false);

  const both = TPM.isolateProjectForPractice(p, 'reference-audio', 'both');
  assert.deepStrictEqual(both.audioTracks.map(function (t) { return t.id; }).sort(), ['audio-2', 'reference-audio']);
  assert.strictEqual(both.synthTracks.length, 1);
  assert.strictEqual(both.tracks.melody.length, 1);
  assert.ok(both.mix.tracks['reference-audio']);
  assert.strictEqual(both.mix.tracks['reference-audio'].mute, false);
  assert.strictEqual(both.mix.tracks['reference-audio'].solo, false);
  assert.strictEqual(both.sections[0].tracks['reference-audio'], true);
  assert.strictEqual(both.mix.tracks.melody.mute, false);

  assert.strictEqual(JSON.stringify(p), before, '隔离函数不得修改原工程');
  assert.strictEqual(TPM.isolateProjectForPractice(p, 'reference-audio', 'bad'), null);
  assert.strictEqual(TPM.isolateProjectForPractice({ audioTracks: [{ id: 'audio-1' }] }, '', 'reference'), null);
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
