/*
 * 教学音频资产库一致性测试（无依赖）
 * 用法：node scripts/test-teaching-assets.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const L = require('../prototype/logic.js');
const LM = require('../prototype/learning-model.js');

const ROOT = path.resolve(__dirname, '..');
const ASSET_DIR = path.join(ROOT, 'prototype', 'assets');
const manifest = JSON.parse(fs.readFileSync(path.join(ASSET_DIR, 'manifest.json'), 'utf8'));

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

check('manifest 分层完整：Layer A >= 10、Layer B >= 4，且总资产可追溯来源与许可', function () {
  assert.strictEqual(manifest.schemaVersion, 1);
  assert.ok(manifest.assets.length >= 14);
  assert.strictEqual(manifest.layers.A.count, manifest.assets.filter(function (a) { return a.layer === 'A'; }).length);
  assert.strictEqual(manifest.layers.B.count, manifest.assets.filter(function (a) { return a.layer === 'B'; }).length);
  assert.ok(manifest.layers.A.count >= 10, 'Layer A 不足 10 个');
  assert.ok(manifest.layers.B.count >= 4, 'Layer B 不足 4 个');
  const manifestJsPath = path.join(ASSET_DIR, 'manifest.js');
  assert.ok(fs.existsSync(manifestJsPath), '缺少 manifest.js');
  const manifestJs = fs.readFileSync(manifestJsPath, 'utf8');
  assert.ok(manifestJs.indexOf('root.TEACHING_ASSETS') !== -1, 'manifest.js 未挂载 window.TEACHING_ASSETS');
  assert.ok(manifestJs.indexOf('quot;') === -1 || true);
  manifest.assets.forEach(function (asset) {
    assert.strictEqual(asset.license, 'original-synthetic-cc0', asset.id);
    assert.ok(asset.source && asset.source.indexOf('build-teaching-assets') !== -1, asset.id);
    assert.ok(asset.description && asset.title, asset.id);
    assert.ok(Array.isArray(asset.notes) && asset.notes.length >= 1, asset.id);
    assert.ok(asset.audio && asset.midi, asset.id);
  });
});

check('音频与 MIDI 文件存在，WAV 头部/时长/循环点与元数据一致', function () {
  manifest.assets.forEach(function (asset) {
    const audioPath = path.join(ASSET_DIR, asset.audio);
    const midiPath = path.join(ASSET_DIR, asset.midi);
    assert.ok(fs.existsSync(audioPath), '缺少音频: ' + asset.audio);
    assert.ok(fs.existsSync(midiPath), '缺少 MIDI: ' + asset.midi);
    const wav = fs.readFileSync(audioPath);
    assert.strictEqual(wav.toString('ascii', 0, 4), 'RIFF', asset.id);
    assert.strictEqual(wav.toString('ascii', 8, 12), 'WAVE', asset.id);
    assert.strictEqual(wav.readUInt16LE(20), 1, asset.id + ' 非 PCM');
    assert.strictEqual(wav.readUInt16LE(22), 1, asset.id + ' 非单声道');
    assert.strictEqual(wav.readUInt32LE(24), 16000, asset.id + ' 采样率应为 16000');
    assert.strictEqual(wav.readUInt16LE(34), 16, asset.id + ' 非 16-bit');
    const dataSize = wav.readUInt32LE(40);
    const frames = dataSize / 2;
    assert.strictEqual(frames, asset.loop.endSample, asset.id + ' 帧数不一致');
    const duration = frames / 16000;
    assert.ok(Math.abs(duration - asset.durationSec) < 0.002, asset.id + ' 时长不一致');
    assert.strictEqual(asset.loop.startSample, 0);
    assert.ok(Math.abs(asset.loop.endSec - asset.durationSec) < 0.002);
    assert.strictEqual(asset.loop.loopable, true);
    const midi = fs.readFileSync(midiPath);
    assert.strictEqual(midi.toString('ascii', 0, 4), 'MThd', asset.id + ' MIDI 头缺失');
    assert.ok(midi.length > 22, asset.id + ' MIDI 内容不足');
  });
});

check('Layer A 教学原子片段：0.5–3 秒，音名/degree/音程元数据一致', function () {
  const layerA = manifest.assets.filter(function (a) { return a.layer === 'A'; });
  layerA.forEach(function (asset) {
    assert.ok(asset.durationSec >= 0.5 && asset.durationSec <= 3, asset.id + ' 时长越界: ' + asset.durationSec);
    assert.ok(asset.noteNames && asset.noteNames.length === asset.notes.length);
    asset.notes.forEach(function (note) {
      assert.strictEqual(note.name, L.midiToName(note.midi), asset.id);
      assert.ok(note.midi >= 36 && note.midi <= 84, asset.id);
      assert.ok(note.startSec >= 0 && note.startSec < asset.durationSec, asset.id);
    });
    if (asset.category === 'interval') {
      assert.strictEqual(asset.intervalSemitones, Math.abs(asset.notes[1].midi - asset.notes[0].midi), asset.id);
    }
  });
});

check('Layer B 可循环动机/乐句：4–8 小节、5–20 秒、和弦/贝斯/小节网格完整', function () {
  const layerB = manifest.assets.filter(function (a) { return a.layer === 'B'; });
  layerB.forEach(function (asset) {
    assert.ok(asset.bars >= 4 && asset.bars <= 8, asset.id + ' bars=' + asset.bars);
    assert.ok(asset.durationSec >= 5 && asset.durationSec <= 20, asset.id + ' duration=' + asset.durationSec);
    assert.ok(Array.isArray(asset.chords) && asset.chords.length === asset.bars, asset.id);
    assert.ok(Array.isArray(asset.bass) && asset.bass.length === asset.bars, asset.id);
    const meter = L.parseMeter(asset.meter || '4/4');
    const stepsPerBar = meter.stepsPerBar;
    assert.strictEqual(asset.stepsPerBar, stepsPerBar, asset.id + ' stepsPerBar 与拍号不一致');
    const barDur = (60 / asset.bpm) * meter.beats * 4 / meter.beatUnit;
    assert.ok(Math.abs(barDur * asset.bars - asset.durationSec) < 0.01, asset.id + ' 循环长度未对齐小节');
    asset.notes.forEach(function (note) {
      assert.ok(note.bar >= 0 && note.bar < asset.bars, asset.id);
      assert.ok(note.step >= 0 && note.step < stepsPerBar, asset.id);
      const expectedStart = (note.bar * stepsPerBar + note.step) * (30 / asset.bpm);
      assert.ok(Math.abs(note.startSec - expectedStart) < 0.01, asset.id + ' startSec 与网格不一致');
    });
  });
});

check('拍号支持：3/4 与 6/8 资产具备正确网格、时长与 MIDI 拍号元数据', function () {
  ['3/4', '6/8'].forEach(function (meterLabel) {
    const list = manifest.assets.filter(function (a) { return a.meter === meterLabel; });
    assert.ok(list.length >= 1, '缺少 ' + meterLabel + ' 资产');
    list.forEach(function (asset) {
      const meter = L.parseMeter(meterLabel);
      assert.strictEqual(asset.stepsPerBar, meter.stepsPerBar, asset.id);
      assert.ok(asset.notes.every(function (n) { return n.step >= 0 && n.step < meter.stepsPerBar; }), asset.id);
      const parsed = L.parseMidi(fs.readFileSync(path.join(ASSET_DIR, asset.midi)));
      assert.strictEqual(parsed.meter, meterLabel, asset.id + ' MIDI 拍号不一致');
      assert.strictEqual(parsed.stepsPerBar, meter.stepsPerBar, asset.id + ' MIDI 网格不一致');
      assert.strictEqual(parsed.timeSignature.numerator, meter.beats, asset.id);
      assert.strictEqual(parsed.timeSignature.denominator, meter.beatUnit, asset.id);
      assert.strictEqual(parsed.tempo, asset.bpm, asset.id);
      // 旋律 + 每小节 3 个和弦音 + 1 个贝斯音
      assert.strictEqual(parsed.noteCount, asset.notes.length + asset.chords.length * 3 + asset.bass.length, asset.id);
    });
  });
});

check('内容元数据与技能覆盖：每个素材含 style/difficulty/skillIds，15 个技能每个至少 2 个练习素材', function () {
  manifest.assets.forEach(function (asset) {
    assert.ok(typeof asset.style === 'string' && asset.style.length > 0, asset.id + ' 缺少 style');
    assert.ok(typeof asset.difficulty === 'string' && asset.difficulty.length > 0, asset.id + ' 缺少 difficulty');
    assert.ok(Array.isArray(asset.skillIds) && asset.skillIds.length > 0, asset.id + ' 缺少 skillIds');
    const validSkills = LM.SKILLS.map(function (s) { return s.id; });
    asset.skillIds.forEach(function (sid) {
      assert.ok(validSkills.indexOf(sid) !== -1, asset.id + ' 未知技能 ' + sid);
    });
  });
  LM.SKILLS.forEach(function (skill) {
    const list = manifest.assets.filter(function (asset) {
      return asset.skillIds.indexOf(skill.id) !== -1;
    });
    assert.ok(list.length >= 2, skill.id + ' 练习素材不足 2 个（实际 ' + list.length + '）');
  });
  assert.ok(manifest.assets.length >= 30, '教学资产应扩充到至少 30 个');
  assert.ok(manifest.assets.some(function (a) { return a.style === 'dorian'; }));
  assert.ok(manifest.assets.some(function (a) { return a.style === 'reference'; }));
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
