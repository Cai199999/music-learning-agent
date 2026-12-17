/*
 * 曲式规划与作品阶段模型测试（无依赖）
 * 用法：node prototype/song-form-model-test.js
 */
'use strict';

const assert = require('assert');
const SF = require('./song-form-model.js');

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

function sampleProject(overrides) {
  return Object.assign({
    bars: 8,
    tempo: 100,
    tracks: {
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
      bass: ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2'],
      drums: ['none', 'basic', 'basic', 'basic', 'halfTime', 'halfTime', 'halfTime', 'fill'],
      melody: [
        { bar: 0, step: 0, pitch: 72, len: 2 },
        { bar: 4, step: 0, pitch: 76, len: 2 }
      ]
    },
    sections: [
      { id: 'sec-1', name: 'A 段', startBar: 0, bars: 4 },
      { id: 'sec-2', name: 'B 段', startBar: 4, bars: 4 }
    ],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底' }]
  }, overrides || {});
}

check('曲式模板：8 小节草稿 / 30 秒副歌 / 主歌—副歌短版 / 3 分钟完整歌曲的结构小节数一致', function () {
  assert.deepStrictEqual(SF.FORM_ORDER, ['draft-8', 'chorus-30s', 'verse-chorus-36', 'full-song']);
  assert.strictEqual(SF.getForm('chorus-30s').bars, 16);
  assert.strictEqual(SF.getForm('chorus-30s').sections.length, 4);
  assert.strictEqual(SF.getForm('verse-chorus-36').bars, 36);
  assert.strictEqual(SF.getForm('verse-chorus-36').sections.length, 5);
  assert.strictEqual(SF.getForm('full-song').bars, 64);
  assert.strictEqual(SF.getForm('full-song').sections.length, 8);
  SF.listForms().forEach(function (form) {
    assert.strictEqual(SF.formSectionsValid(form), true, form.id);
    assert.strictEqual(form.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), form.bars, form.id);
  });
  assert.strictEqual(SF.getForm('nope'), null);
  assert.strictEqual(SF.estimateDurationSec(8, 100), 19.2);
  assert.strictEqual(SF.formatDuration(182.86), '3:03');
});

check('expandProject：纯函数展开 30 秒副歌（16 小节/4 乐段/复制素材/高能量段开启软音源）', function () {
  const project = sampleProject();
  const before = JSON.stringify(project);
  const res = SF.expandProject(project, 'chorus-30s');
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.bars, 16);
  assert.strictEqual(res.sections.length, 4);
  assert.deepStrictEqual(res.sections.map(function (s) { return s.name; }), ['副歌 A1', '副歌 A2', '副歌 B', '尾句']);
  assert.strictEqual(res.tracks.chords.length, 16);
  assert.strictEqual(res.tracks.bass.length, 16);
  assert.strictEqual(res.tracks.drums.length, 16);
  assert.strictEqual(res.sections[0].tracks['synth-1'], false);
  assert.strictEqual(res.sections[1].tracks['synth-1'], true);
  assert.strictEqual(res.sections[2].tracks['synth-1'], true);
  assert.strictEqual(res.sections[3].tracks['synth-1'], false);
  // 原工程未被修改
  assert.strictEqual(JSON.stringify(project), before);
  // 旋律按 sourceStartBar 复制：base bar0 -> 新 bar0 & bar4；base bar4 -> 新 bar8 & bar12
  assert.deepStrictEqual(res.tracks.melody.map(function (n) { return [n.bar, n.pitch]; }), [[0, 72], [4, 72], [8, 76], [12, 76]]);
  assert.strictEqual(res.tracks.chords[0], 'C');
  assert.strictEqual(res.tracks.chords[4], 'C');
  assert.strictEqual(res.tracks.chords[8], 'C');
});

check('expandProject：展开主歌—副歌短版（36 小节/5 乐段/主副歌配器交替）', function () {
  const project = sampleProject();
  const before = JSON.stringify(project);
  const res = SF.expandProject(project, 'verse-chorus-36');
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.bars, 36);
  assert.strictEqual(res.sections.length, 5);
  assert.deepStrictEqual(res.sections.map(function (s) { return s.name; }), ['主歌 1', '副歌 1', '主歌 2', '副歌 2', '尾奏']);
  assert.deepStrictEqual(res.sections.map(function (s) { return s.bars; }), [8, 8, 8, 8, 4]);
  assert.strictEqual(res.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), 36);
  assert.strictEqual(res.tracks.chords.length, 36);
  assert.strictEqual(res.tracks.bass.length, 36);
  assert.strictEqual(res.tracks.drums.length, 36);
  // 主歌复制 base 0 起素材，副歌复制 base 4 起素材；旋律 4 小节源素材每段复制 2 次
  assert.strictEqual(res.tracks.chords[0], 'C');
  assert.strictEqual(res.tracks.chords[8], 'C');
  assert.strictEqual(res.tracks.melody.length, 9);
  assert.strictEqual(res.sections[0].tracks.drums, false);
  assert.strictEqual(res.sections[1].tracks.drums, true);
  assert.strictEqual(res.sections[2].tracks.drums, false);
  assert.strictEqual(res.sections[3].tracks.drums, true);
  assert.strictEqual(res.sections[4].tracks['synth-1'], false);
  assert.strictEqual(res.sections[1].tracks['synth-1'], true);
  const duration = SF.estimateDurationSec(res.bars, 84);
  assert.ok(duration >= 95 && duration <= 110, '84 BPM 36 小节应约 1 分 43 秒: ' + duration);
  assert.strictEqual(JSON.stringify(project), before);
});

check('expandProject：展开 3 分钟完整歌曲（64 小节/8 乐段/预计时长≥2 分钟）', function () {
  const project = sampleProject();
  const res = SF.expandProject(project, 'full-song');
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.bars, 64);
  assert.strictEqual(res.sections.length, 8);
  assert.deepStrictEqual(res.sections.map(function (s) { return s.name; }),
    ['主歌 1', '预副歌', '副歌 1', '主歌 2', '副歌 2', '桥段', '副歌 3', '尾奏']);
  assert.strictEqual(res.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), 64);
  assert.strictEqual(res.tracks.chords.length, 64);
  assert.strictEqual(res.tracks.bass.length, 64);
  assert.strictEqual(res.tracks.drums.length, 64);
  assert.strictEqual(res.tracks.melody.length, 16);
  const duration = SF.estimateDurationSec(res.bars, 84);
  assert.ok(duration >= 180 && duration <= 190, '84 BPM 64 小节应约 3 分钟: ' + duration);
  assert.strictEqual(res.sections[0].tracks.drums, false);
  assert.strictEqual(res.sections[2].tracks.drums, true);
  assert.strictEqual(SF.expandProject(project, 'bad').valid, false);
});

check('analyzeProjectForm / suggestNextForm / energyCurve：阶段判断与能量曲线可解释', function () {
  const p = sampleProject();
  const a = SF.analyzeProjectForm(p);
  assert.strictEqual(a.formId, 'draft-8');
  assert.strictEqual(a.matchesTemplate, true);
  assert.strictEqual(a.durationSec, 19.2);
  const next = SF.suggestNextForm(p);
  assert.strictEqual(next.id, 'chorus-30s');
  const p16 = Object.assign({}, p, { bars: 16 });
  assert.strictEqual(SF.suggestNextForm(p16).id, 'verse-chorus-36');
  const p36 = Object.assign({}, p, { bars: 36 });
  assert.strictEqual(SF.suggestNextForm(p36).id, 'full-song');
  const p64 = Object.assign({}, p, { bars: 64 });
  assert.strictEqual(SF.suggestNextForm(p64), null);
  assert.strictEqual(SF.findFormByBars(8), 'draft-8');
  assert.strictEqual(SF.findFormByBars(16), 'chorus-30s');
  assert.strictEqual(SF.findFormByBars(36), 'verse-chorus-36');
  assert.strictEqual(SF.findFormByBars(20), 'chorus-30s');
  assert.strictEqual(SF.findFormByBars(40), 'verse-chorus-36');
  assert.strictEqual(SF.findFormByBars(64), 'full-song');
  assert.strictEqual(SF.analyzeProjectForm({ bars: 36 }).formId, 'verse-chorus-36');
  assert.strictEqual(SF.analyzeProjectForm({ bars: 36 }).matchesTemplate, true);
  const curve = SF.energyCurve({
    bars: 8,
    tempo: 100,
    sections: [
      { name: 'A', startBar: 0, bars: 4, tracks: { melody: true, chords: true, bass: true, drums: false } },
      { name: '副歌', startBar: 4, bars: 4, tracks: { melody: true, chords: true, bass: true, drums: true }, energy: 0.9 }
    ],
    tracks: { melody: [{ bar: 0, step: 0, pitch: 60 }], drums: ['none', 'none', 'none', 'none', 'basic', 'basic', 'basic', 'basic'] },
    synthTracks: []
  });
  assert.strictEqual(curve.length, 2);
  assert.ok(curve[1].energy > curve[0].energy);
  assert.strictEqual(curve[1].energy, 0.9);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
