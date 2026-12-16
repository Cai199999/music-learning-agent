/*
 * 配器层次与轨道基础参数测试（无依赖）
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

check('默认 mix 与 normalize 范围夹取', function () {
  const mix = M.createDefaultMix();
  assert.deepStrictEqual(mix.tracks.melody, { gain: 1, pan: 0, mute: false, solo: false });
  assert.strictEqual(mix.master.gain, 1);
  const normalized = M.normalizeMix({
    tracks: {
      melody: { gain: 99, pan: -5, mute: 1 },
      chords: { gain: -1, pan: 2 },
      bass: { gain: '0.8', pan: '0.5' }
    }
  });
  assert.strictEqual(normalized.tracks.melody.gain, M.LIMITS.gainMax);
  assert.strictEqual(normalized.tracks.melody.pan, -1);
  assert.strictEqual(normalized.tracks.melody.mute, true);
  assert.strictEqual(normalized.tracks.chords.gain, 0);
  assert.strictEqual(normalized.tracks.chords.pan, 1);
  assert.strictEqual(normalized.tracks.bass.gain, 0.8);
  assert.strictEqual(normalized.tracks.bass.pan, 0.5);
  assert.deepStrictEqual(normalized.tracks.drums, M.DEFAULT_TRACK_MIX);
});

check('setProjectTrackMix 修改音量/声像/静音/独奏并记录前后值', function () {
  const project = createProject();
  const res = M.setProjectTrackMix(project, 'drums', { gain: 0.7, pan: 0.25 });
  assert.strictEqual(res.changed, true);
  assert.deepStrictEqual(res.before, { gain: 1, pan: 0, mute: false, solo: false });
  assert.deepStrictEqual(res.after, { gain: 0.7, pan: 0.25, mute: false, solo: false });
  assert.strictEqual(project.mix.tracks.drums.gain, 0.7);
  const noChange = M.setProjectTrackMix(project, 'drums', { gain: 0.7 });
  assert.strictEqual(noChange.changed, false);
  assert.strictEqual(M.setProjectTrackMix(project, 'nope', { gain: 0 }).changed, false);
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

check('版本对比 diff 输出可追溯摘要', function () {
  const project = createProject();
  M.ensureProjectMix(project);
  const oldMix = M.normalizeMix(project.mix);
  const oldSections = project.sections.map(function (sec) { return { id: sec.id, name: sec.name, tracks: Object.assign({}, sec.tracks) }; });
  M.setProjectTrackMix(project, 'melody', { gain: 0.5, pan: -0.5 });
  M.setProjectTrackMix(project, 'bass', { mute: true });
  M.setProjectSectionTrack(project, 1, 'drums', false);
  const mixDiff = M.diffMix(project.mix, oldMix);
  assert.strictEqual(mixDiff.changed, true);
  assert.strictEqual(mixDiff.changes.length, 3);
  assert.ok(mixDiff.summary.indexOf('主旋律 音量 100% → 50%') !== -1);
  const sectionDiff = M.diffSectionTracks(project.sections, oldSections);
  assert.strictEqual(sectionDiff.changed, true);
  assert.ok(sectionDiff.summary.indexOf('「B 段」鼓组 关闭') !== -1);
  assert.strictEqual(M.formatPanLabel(-0.5), '左 50%');
  assert.strictEqual(M.formatPanLabel(0), '居中');
  assert.strictEqual(M.formatGainLabel(0.75), '75%');
  assert.strictEqual(M.diffMix(project.mix, project.mix).changed, false);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
