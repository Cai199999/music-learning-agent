/*
 * 母带模型与响度测量测试（无依赖）
 * 用法：node prototype/mastering-model-test.js
 */
'use strict';

const assert = require('assert');
const MM = require('./mastering-model.js');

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

function sineStereo(amplitude, seconds, freq, sampleRate) {
  const sr = sampleRate || 48000;
  const len = Math.round(seconds * sr);
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const v = amplitude * Math.sin(2 * Math.PI * (freq || 1000) * i / sr);
    left[i] = v;
    right[i] = v;
  }
  return [left, right];
}

check('normalizeMastering 默认值与范围夹取', function () {
  const def = MM.createDefaultMastering();
  assert.deepStrictEqual(def, {
    enabled: false,
    eq: { low: 0, mid: 0, high: 0 },
    comp: { enabled: false, threshold: -18, ratio: 2 },
    limiter: { enabled: true, threshold: -1, release: 0.1 },
    targetLufs: -14
  });
  const clamped = MM.normalizeMastering({
    enabled: 1,
    eq: { low: 99, mid: -99, high: 3 },
    comp: { enabled: true, threshold: -99, ratio: 99 },
    limiter: { enabled: false, threshold: -99, release: 99 },
    targetLufs: -99
  });
  assert.strictEqual(clamped.enabled, true);
  assert.deepStrictEqual(clamped.eq, { low: 12, mid: -12, high: 3 });
  assert.deepStrictEqual(clamped.comp, { enabled: true, threshold: -60, ratio: 20 });
  assert.deepStrictEqual(clamped.limiter, { enabled: false, threshold: -12, release: 1 });
  assert.strictEqual(clamped.targetLufs, -24);
});

check('setProjectMastering 记录前后值，diffMastering 输出可追溯摘要', function () {
  const project = { mastering: undefined };
  const res = MM.setProjectMastering(project, {
    enabled: true, eq: { low: -2 }, comp: { enabled: true, threshold: -12, ratio: 2.5 },
    limiter: { threshold: -1.5 }, targetLufs: -14
  });
  assert.strictEqual(res.changed, true);
  assert.strictEqual(project.mastering.enabled, true);
  assert.strictEqual(project.mastering.eq.low, -2);
  assert.strictEqual(project.mastering.comp.threshold, -12);
  assert.strictEqual(project.mastering.limiter.threshold, -1.5);
  assert.strictEqual(MM.setProjectMastering(project, { enabled: true }).changed, false);
  const old = MM.createDefaultMastering();
  const diff = MM.diffMastering(project.mastering, old);
  assert.strictEqual(diff.changed, true);
  assert.ok(diff.summary.indexOf('母带总线开启') !== -1);
  assert.ok(diff.summary.indexOf('母带低频 EQ 0 → -2 dB') !== -1);
  assert.ok(diff.summary.indexOf('母带压缩开启') !== -1);
  assert.ok(diff.summary.indexOf('限制器阈值 -1 → -1.5 dB') !== -1);
  assert.strictEqual(MM.diffMastering(project.mastering, project.mastering).changed, false);
});

check('measureLoudness：静音/正弦响度单调/峰值与削波/近似门限', function () {
  const silence = MM.measureLoudness([new Float32Array(48000), new Float32Array(48000)], 48000);
  assert.strictEqual(silence.integratedLufs, -120);
  assert.strictEqual(silence.peakDb, -120);
  assert.strictEqual(silence.durationSec, 1);

  const quiet = MM.measureLoudness(sineStereo(0.1, 2, 1000), 48000);
  const loud = MM.measureLoudness(sineStereo(0.5, 2, 1000), 48000);
  assert.ok(quiet.integratedLufs > -26 && quiet.integratedLufs < -16, 'quiet lufs=' + quiet.integratedLufs);
  assert.ok(loud.integratedLufs > quiet.integratedLufs + 10, 'louder should be much louder');
  assert.ok(Math.abs(quiet.peakDb - (-20)) < 0.2, 'peakDb=' + quiet.peakDb);
  assert.strictEqual(quiet.clippingFrames, 0);
  assert.strictEqual(quiet.durationSec, 2);
  assert.ok(quiet.method.indexOf('近似 BS.1770') !== -1);
  assert.ok(quiet.gatedBlockCount > 0);

  const clipped = MM.measureLoudness(sineStereo(1.2, 0.5, 1000), 48000);
  assert.ok(clipped.clippingFrames > 0);
  assert.ok(clipped.peakDb > 1);

  // 响段 + 长静音：静音块被绝对门限排除，综合响度接近响段
  const withTail = [new Float32Array(48000 * 4), new Float32Array(48000 * 4)];
  const loudSines = sineStereo(0.2, 2, 1000);
  for (let i = 0; i < loudSines[0].length; i += 1) {
    withTail[0][i] = loudSines[0][i];
    withTail[1][i] = loudSines[1][i];
  }
  const gated = MM.measureLoudness(withTail, 48000);
  const onlyLoud = MM.measureLoudness(loudSines, 48000);
  assert.ok(Math.abs(gated.integratedLufs - onlyLoud.integratedLufs) < 1.5,
    'gated=' + gated.integratedLufs + ' only=' + onlyLoud.integratedLufs);
});

check('compareToTarget / compareToReference 状态与差值', function () {
  const ok = MM.compareToTarget({ integratedLufs: -14.4 }, -14);
  assert.strictEqual(ok.status, 'ok');
  assert.ok(Math.abs(ok.deltaLu + 0.4) < 1e-6);
  const quiet = MM.compareToTarget({ integratedLufs: -20 }, -14);
  assert.strictEqual(quiet.status, 'quiet');
  assert.ok(quiet.message.indexOf('低 6 LU') !== -1);
  const loud = MM.compareToTarget({ integratedLufs: -10 }, -14);
  assert.strictEqual(loud.status, 'loud');
  assert.strictEqual(MM.compareToTarget({}, -14).status, 'unknown');

  const ref = MM.compareToReference({ integratedLufs: -13 }, { integratedLufs: -14 });
  assert.strictEqual(ref.available, true);
  assert.strictEqual(ref.within, true);
  assert.strictEqual(ref.deltaLu, 1);
  assert.strictEqual(MM.compareToReference({ integratedLufs: -12 }, { integratedLufs: -14 }).within, false);
  assert.strictEqual(MM.compareToReference({ integratedLufs: -16 }, { integratedLufs: -14 }).within, false);
  assert.strictEqual(MM.compareToReference({}, {}).available, false);
});

check('diagnoseMastering 输出目标/削波/参考提示与局限说明', function () {
  const metrics = MM.measureLoudness(sineStereo(1.2, 0.5, 1000), 48000);
  const report = MM.diagnoseMastering(metrics, {
    enabled: true, targetLufs: -14, limiter: { enabled: true, threshold: -1 }
  }, { integratedLufs: -9 });
  assert.strictEqual(report.ok, false);
  assert.strictEqual(report.level, 'warn');
  const codes = report.issues.map(function (item) { return item.code; });
  assert.ok(codes.includes('clipping'));
  assert.ok(codes.includes('reference_diff') || codes.includes('too_loud'));
  assert.ok(report.summary.indexOf('综合响度') !== -1);
  assert.ok(report.summary.indexOf('目标 -14 LUFS') !== -1);
  assert.ok(Array.isArray(report.limitations));
  const clean = MM.diagnoseMastering({ integratedLufs: -14, peakDb: -2, clippingFrames: 0 }, { targetLufs: -14 });
  assert.strictEqual(clean.ok, true);
  assert.strictEqual(clean.level, 'ok');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
