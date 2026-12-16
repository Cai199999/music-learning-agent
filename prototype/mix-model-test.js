/*
 * 配器层次与混音参数模型测试（无依赖）
 * 用法：node prototype/mix-model-test.js
 */
'use strict';

const assert = require('assert');
const M = require('./mix-model.js');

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

function createProject() {
  return {
    bars: 8,
    sections: [
      { id: 'sec-a', name: 'A 段', startBar: 0, bars: 4 },
      { id: 'sec-b', name: 'B 段', startBar: 4, bars: 4 }
    ],
    tracks: { melody: [], chords: [], bass: [], drums: [] }
  };
}

check('默认 mix 与 normalize 范围夹取（含 EQ/压缩/发送）', function () {
  const mix = M.createDefaultMix();
  assert.deepStrictEqual(mix.tracks.melody, {
    gain: 1, pan: 0, mute: false, solo: false,
    eq: { low: 0, mid: 0, high: 0 },
    comp: { enabled: false, threshold: -18, ratio: 3 },
    reverbSend: 1, delaySend: 0
  });
  assert.strictEqual(mix.tracks.drums.reverbSend, 0);
  assert.strictEqual(mix.tracks.melody.reverbSend, 1);
  assert.strictEqual(mix.master.gain, 1);
  const normalized = M.normalizeMix({
    tracks: {
      melody: {
        gain: 99, pan: -5, mute: 1,
        eq: { low: 99, mid: -99, high: 3 },
        comp: { enabled: true, threshold: -99, ratio: 99 },
        reverbSend: 2, delaySend: -1
      },
      chords: { gain: -1, pan: 2 },
      bass: { gain: '0.8', pan: '0.5' }
    }
  });
  assert.strictEqual(normalized.tracks.melody.gain, M.LIMITS.gainMax);
  assert.strictEqual(normalized.tracks.melody.pan, -1);
  assert.strictEqual(normalized.tracks.melody.mute, true);
  assert.deepStrictEqual(normalized.tracks.melody.eq, { low: 12, mid: -12, high: 3 });
  assert.deepStrictEqual(normalized.tracks.melody.comp, { enabled: true, threshold: -60, ratio: 20 });
  assert.strictEqual(normalized.tracks.melody.reverbSend, 1);
  assert.strictEqual(normalized.tracks.melody.delaySend, 0);
  assert.strictEqual(normalized.tracks.chords.gain, 0);
  assert.strictEqual(normalized.tracks.chords.pan, 1);
  assert.strictEqual(normalized.tracks.bass.gain, 0.8);
  assert.strictEqual(normalized.tracks.bass.pan, 0.5);
  assert.deepStrictEqual(normalized.tracks.drums, M.defaultTrackMix('drums'));
});

check('setProjectMasterGain 修改总输出增益并进入 diffMix 摘要', function () {
  const project = createProject();
  const res = M.setProjectMasterGain(project, 1.25);
  assert.strictEqual(res.changed, true);
  assert.strictEqual(res.before, 1);
  assert.strictEqual(res.after, 1.25);
  assert.strictEqual(project.mix.master.gain, 1.25);
  assert.strictEqual(M.setProjectMasterGain(project, 1.25).changed, false);
  assert.strictEqual(M.setProjectMasterGain(project, 99).after, 1.5);
  assert.strictEqual(M.setProjectMasterGain(project, -1).after, 0);
  M.setProjectMasterGain(project, 1.2);
  const diff = M.diffMix(project.mix, M.createDefaultMix());
  assert.ok(diff.changes.some(function (c) { return c.field === 'master.gain' && c.from === 1 && c.to === 1.2; }));
  assert.ok(diff.summary.indexOf('总输出增益 100% → 120%') !== -1);
});

check('setProjectTrackMix 修改音量/声像/静音/独奏/EQ/压缩/发送并记录前后值', function () {
  const project = createProject();
  const res = M.setProjectTrackMix(project, 'drums', { gain: 0.7, pan: 0.25 });
  assert.strictEqual(res.changed, true);
  assert.strictEqual(res.before.gain, 1);
  assert.strictEqual(res.before.pan, 0);
  assert.strictEqual(res.after.gain, 0.7);
  assert.strictEqual(res.after.pan, 0.25);
  assert.strictEqual(project.mix.tracks.drums.gain, 0.7);
  const noChange = M.setProjectTrackMix(project, 'drums', { gain: 0.7 });
  assert.strictEqual(noChange.changed, false);
  assert.strictEqual(M.setProjectTrackMix(project, 'nope', { gain: 0 }).changed, false);

  const eqRes = M.setProjectTrackMix(project, 'melody', { eq: { low: -3 }, comp: { enabled: true, threshold: -24 }, reverbSend: 0.4, delaySend: 0.2 });
  assert.strictEqual(eqRes.changed, true);
  assert.deepStrictEqual(project.mix.tracks.melody.eq, { low: -3, mid: 0, high: 0 });
  assert.deepStrictEqual(project.mix.tracks.melody.comp, { enabled: true, threshold: -24, ratio: 3 });
  assert.strictEqual(project.mix.tracks.melody.reverbSend, 0.4);
  assert.strictEqual(project.mix.tracks.melody.delaySend, 0.2);
});

check('乐段级乐器开关 + Mute/Solo 合并为逐小节轨道表', function () {
  const project = createProject();
  M.ensureProjectMix(project);
  const res = M.setProjectSectionTrack(project, 0, 'drums', false);
  assert.strictEqual(res.changed, true);
  assert.strictEqual(res.before, true);
  assert.strictEqual(res.after, false);
  assert.strictEqual(M.setProjectSectionTrack(project, 9, 'drums', true).changed, false);
  let rows = M.buildBarTracks(project.sections, project.mix, 8);
  assert.strictEqual(rows.length, 8);
  assert.strictEqual(rows[0].drums, false);
  assert.strictEqual(rows[3].drums, false);
  assert.strictEqual(rows[4].drums, true);
  // Solo 鼓组：其它轨静音
  M.setProjectTrackMix(project, 'drums', { solo: true });
  rows = M.buildBarTracks(project.sections, project.mix, 8);
  assert.strictEqual(rows[0].melody, false);
  assert.strictEqual(rows[4].drums, true);
  assert.strictEqual(rows[0].drums, false);
  // Mute 鼓组则全部不可听
  M.setProjectTrackMix(project, 'drums', { solo: false, mute: true });
  rows = M.buildBarTracks(project.sections, project.mix, 8);
  assert.ok(rows.every(function (row) { return row.drums === false; }));
  assert.strictEqual(M.isTrackAudible(project.mix, 'melody'), true);
  assert.strictEqual(M.isTrackAudible(project.mix, 'drums'), false);
});

check('动态音频轨通道：注册、乐段开关、Solo 联动、删除后清理与逐小节开关', function () {
  const project = createProject();
  project.audioTracks = [
    { id: 'audio-1', name: '人声 1' },
    { id: 'audio-2', name: '乐器 2' }
  ];
  M.ensureProjectMix(project);
  assert.ok(project.mix.tracks['audio-1']);
  assert.ok(project.mix.tracks['audio-2']);
  assert.strictEqual(project.sections[0].tracks['audio-1'], true);
  assert.strictEqual(project.sections[1].tracks['audio-2'], true);
  assert.strictEqual(M.setProjectSectionTrack(project, 0, 'audio-1', false).changed, true);
  let audioRows = M.buildBarTracks(project.sections, project.mix, 8, ['audio-1', 'audio-2']);
  assert.strictEqual(audioRows[0]['audio-1'], false);
  assert.strictEqual(audioRows[3]['audio-1'], false);
  assert.strictEqual(audioRows[4]['audio-1'], true);
  assert.strictEqual(M.setProjectSectionTrack(project, 0, 'audio-1', true).changed, true);
  assert.strictEqual(project.mix.tracks['audio-1'].reverbSend, M.DEFAULT_AUDIO_REVERB_SEND);
  assert.deepStrictEqual(M.allTrackIds(project.mix), ['melody', 'chords', 'bass', 'drums', 'audio-1', 'audio-2']);
  let rows = M.buildBarTracks(project.sections, project.mix, 8, ['audio-1', 'audio-2']);
  assert.strictEqual(rows[0]['audio-1'], true);
  M.setProjectTrackMix(project, 'audio-1', { solo: true });
  rows = M.buildBarTracks(project.sections, project.mix, 8, ['audio-1', 'audio-2']);
  assert.strictEqual(rows[0]['audio-1'], true);
  assert.strictEqual(rows[0]['audio-2'], false);
  assert.strictEqual(rows[0].melody, false);
  // 删除 audio-2 后严格同步通道列表会清理孤立通道
  project.audioTracks = [{ id: 'audio-1', name: '人声 1' }];
  M.ensureProjectMix(project);
  assert.ok(project.mix.tracks['audio-1']);
  assert.ok(!project.mix.tracks['audio-2']);
});

check('版本对比 diff 输出可追溯摘要（含 EQ/压缩/发送/音频轨）', function () {
  const project = createProject();
  project.audioTracks = [{ id: 'audio-1', name: '人声 1' }];
  M.ensureProjectMix(project);
  const oldMix = M.normalizeMix(project.mix);
  const oldSections = project.sections.map(function (sec) { return { id: sec.id, name: sec.name, tracks: Object.assign({}, sec.tracks) }; });
  M.setProjectTrackMix(project, 'melody', { gain: 0.5, pan: -0.5 });
  M.setProjectTrackMix(project, 'bass', { mute: true });
  M.setProjectTrackMix(project, 'chords', { eq: { high: -4 }, comp: { enabled: true }, reverbSend: 0.25 });
  M.setProjectTrackMix(project, 'audio-1', { gain: 0.8, delaySend: 0.3 });
  M.setProjectSectionTrack(project, 1, 'drums', false);
  const labels = { 'audio-1': '人声 1' };
  const mixDiff = M.diffMix(project.mix, oldMix, labels);
  assert.strictEqual(mixDiff.changed, true);
  assert.ok(mixDiff.changes.length >= 8);
  assert.ok(mixDiff.summary.indexOf('主旋律 音量 100% → 50%') !== -1);
  assert.ok(mixDiff.summary.indexOf('和弦 EQ 高频 0 dB → -4 dB') !== -1);
  assert.ok(mixDiff.summary.indexOf('和弦 压缩 开启') !== -1);
  assert.ok(mixDiff.summary.indexOf('和弦 混响发送 100% → 25%') !== -1);
  assert.ok(mixDiff.summary.indexOf('人声 1 延迟发送 0% → 30%') !== -1);
  const sectionDiff = M.diffSectionTracks(project.sections, oldSections);
  assert.strictEqual(sectionDiff.changed, true);
  assert.ok(sectionDiff.summary.indexOf('「B 段」鼓组 关闭') !== -1);
  assert.strictEqual(M.formatPanLabel(-0.5), '左 50%');
  assert.strictEqual(M.formatPanLabel(0), '居中');
  assert.strictEqual(M.formatGainLabel(0.75), '75%');
  assert.strictEqual(M.formatSendLabel(0.3), '30%');
  assert.strictEqual(M.formatDbLabel(-4), '-4 dB');
  assert.strictEqual(M.formatDbLabel(3), '+3 dB');
  assert.strictEqual(M.diffMix(project.mix, project.mix).changed, false);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
