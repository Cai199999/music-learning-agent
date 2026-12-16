/*
 * 混音诊断测试（无依赖）
 * 用法：node prototype/mix-diagnosis-test.js
 */
'use strict';

const assert = require('assert');
const MD = require('./mix-diagnosis.js');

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

function constantChannels(value, len) {
  const a = new Float32Array(len);
  const b = new Float32Array(len);
  for (let i = 0; i < len; i += 1) { a[i] = value; b[i] = value; }
  return [a, b];
}

check('measureChannels 计算峰值/RMS/峰值因数/削波/时长', function () {
  const left = new Float32Array([0, 0.5, -0.5, 1.2]);
  const right = new Float32Array([0, 0.5, -0.5, -1.2]);
  const m = MD.measureChannels([left, right], 1000);
  assert.strictEqual(m.channels, 2);
  assert.strictEqual(m.frames, 4);
  assert.strictEqual(m.durationSec, 0);
  assert.strictEqual(m.peak, 1.2);
  assert.strictEqual(m.clippingFrames, 2);
  const rmsExpected = Math.round(20 * Math.log10(Math.sqrt((0 + 0.25 + 0.25 + 1.44 + 0 + 0.25 + 0.25 + 1.44) / 8)) * 100) / 100;
  assert.ok(Math.abs(m.rmsDb - rmsExpected) < 0.1);
  assert.ok(m.crestFactorDb > 0);
});

check('安静干净混音：无 warning，指标可量化', function () {
  const channels = constantChannels(0.1, 4410);
  const report = MD.diagnoseMix({
    channels: channels,
    sampleRate: 44100,
    analysis: { features: { lowEnergyRatio: 0.2, highEnergyRatio: 0.1, dynamicRangeDb: 8 } }
  });
  assert.strictEqual(report.ok, true);
  assert.strictEqual(report.level, 'ok');
  assert.strictEqual(report.issues.length, 0);
  assert.strictEqual(report.metrics.lowEnergyRatio, 0.2);
  assert.strictEqual(report.metrics.highEnergyRatio, 0.1);
  assert.ok(report.summary.indexOf('峰值') !== -1);
  assert.ok(report.summary.indexOf('低频 20%') !== -1);
});

check('削波 + 低频过重 + 动态过平给出 warn/info 与阈值', function () {
  const clipping = constantChannels(1.0, 1000);
  const report = MD.diagnoseMix({
    channels: clipping,
    sampleRate: 44100,
    analysis: { features: { lowEnergyRatio: 0.55, highEnergyRatio: 0.4, dynamicRangeDb: 2 } },
    audioTrackCount: 1
  });
  assert.strictEqual(report.ok, false);
  assert.strictEqual(report.level, 'warn');
  const codes = report.issues.map(function (item) { return item.code; });
  assert.ok(codes.includes('clipping'));
  assert.ok(codes.includes('low_heavy'));
  assert.ok(codes.includes('high_harsh'));
  assert.ok(codes.includes('dynamics_flat'));
  assert.ok(report.warnCount >= 2);
  const clipIssue = report.issues.filter(function (i) { return i.code === 'clipping'; })[0];
  assert.strictEqual(clipIssue.value, 2000);
  assert.ok(clipIssue.message.indexOf('削波') !== -1);
});

check('有音频轨时低频偏高触发人声遮蔽启发式', function () {
  const channels = constantChannels(0.1, 1000);
  const report = MD.diagnoseMix({
    channels: channels,
    sampleRate: 44100,
    analysis: { features: { lowEnergyRatio: 0.35, highEnergyRatio: 0.1, dynamicRangeDb: 10 } },
    audioTrackCount: 1
  });
  const codes = report.issues.map(function (item) { return item.code; });
  assert.ok(codes.includes('vocal_masking'));
  assert.ok(!codes.includes('low_heavy'));
  assert.strictEqual(report.ok, false);
  // 没有音频轨时不触发遮蔽提示
  const noAudio = MD.diagnoseMix({
    channels: channels, sampleRate: 44100,
    analysis: { features: { lowEnergyRatio: 0.35, highEnergyRatio: 0.1, dynamicRangeDb: 10 } },
    audioTrackCount: 0
  });
  assert.ok(!noAudio.issues.some(function (i) { return i.code === 'vocal_masking'; }));
});

check('整体过轻/过响与缺少分析特征时的波峰因数提示', function () {
  const quiet = MD.diagnoseMix({ channels: constantChannels(0.001, 1000), sampleRate: 44100 });
  assert.ok(quiet.issues.some(function (i) { return i.code === 'too_quiet'; }));
  const loud = MD.diagnoseMix({ channels: constantChannels(0.7, 1000), sampleRate: 44100 });
  assert.ok(loud.issues.some(function (i) { return i.code === 'too_loud'; }));
  const flat = MD.diagnoseMix({ channels: constantChannels(0.5, 1000), sampleRate: 44100 });
  assert.ok(flat.issues.some(function (i) { return i.code === 'crest_low'; }));
  assert.ok(Array.isArray(flat.limitations));
});

check('buildMixSuggestions 根据问题给出手动候选项（不自动修改）', function () {
  const lowReport = {
    issues: [{ code: 'low_heavy', level: 'warn' }]
  };
  const mix = {
    tracks: {
      melody: { gain: 0.85, eq: { low: 0, mid: 0, high: 0 } },
      chords: { gain: 1, eq: { low: 0, mid: 0, high: 0 } },
      bass: { gain: 1, eq: { low: 0, mid: 0, high: 0 } },
      drums: { gain: 1, eq: { low: 0, mid: 0, high: 0 } }
    },
    master: { gain: 1 }
  };
  const sugg = MD.buildMixSuggestions(lowReport, mix);
  assert.ok(sugg.length >= 3);
  const bass = sugg.filter(function (s) { return s.id === 'bass_gain_down'; })[0];
  assert.ok(bass);
  assert.strictEqual(bass.track, 'bass');
  assert.strictEqual(bass.field, 'gain');
  assert.strictEqual(bass.patch.gain, 0.8);
  assert.ok(bass.label.indexOf('贝斯音量 100% → 80%') !== -1);
  const chordsLow = sugg.filter(function (s) { return s.id === 'chords_low_cut'; })[0];
  assert.strictEqual(chordsLow.field, 'eq.low');
  assert.strictEqual(chordsLow.patch.eq.low, -2);
  // 原 mix 对象未被修改
  assert.strictEqual(mix.tracks.bass.gain, 1);
  assert.strictEqual(mix.tracks.chords.eq.low, 0);
  // 没有问题时没有候选项
  assert.deepStrictEqual(MD.buildMixSuggestions({ issues: [] }, mix), []);
  // too_loud → master gain -1dB 候选项
  const loudSugg = MD.buildMixSuggestions({ issues: [{ code: 'too_loud' }] }, mix);
  assert.ok(loudSugg.some(function (s) { return s.id === 'master_gain_down' && s.track === 'master' && s.patch.gain < 1; }));
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
