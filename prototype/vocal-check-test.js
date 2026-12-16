/*
 * 人声可唱性检查测试（无依赖）
 * 用法：node prototype/vocal-check-test.js
 */
'use strict';

const assert = require('assert');
const VC = require('./vocal-check.js');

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

check('空旋律返回 info 提示且 ok', function () {
  const report = VC.analyzeVocal([]);
  assert.strictEqual(report.ok, true);
  assert.strictEqual(report.noteCount, 0);
  assert.strictEqual(report.issues[0].code, 'empty_melody');
  assert.strictEqual(report.range.within, true);
});

check('舒适音域内的短句通过', function () {
  const melody = [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 0, step: 2, pitch: 62, len: 2 },
    { bar: 0, step: 4, pitch: 64, len: 2 }
  ];
  const report = VC.analyzeVocal(melody);
  assert.strictEqual(report.ok, true);
  assert.strictEqual(report.range.min, 60);
  assert.strictEqual(report.range.max, 64);
  assert.strictEqual(report.range.within, true);
  assert.strictEqual(report.leaps.count, 0);
  assert.strictEqual(report.issues.filter(function (i) { return i.code !== 'large_leap'; }).length, 0);
});

check('超出默认舒适音域会告警并可自定义音域', function () {
  const melody = [
    { bar: 0, step: 0, pitch: 48 },
    { bar: 1, step: 0, pitch: 81 }
  ];
  const report = VC.analyzeVocal(melody);
  assert.strictEqual(report.ok, false);
  assert.strictEqual(report.range.within, false);
  assert.strictEqual(report.range.outOfRange.length, 2);
  assert.ok(report.issues.some(function (i) { return i.code === 'out_of_range' && i.level === 'warn'; }));
  const wide = VC.analyzeVocal(melody, { low: 40, high: 90 });
  assert.strictEqual(wide.range.within, true);
});

check('超过阈值的大跳被统计', function () {
  const melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 76 }
  ];
  const report = VC.analyzeVocal(melody);
  assert.strictEqual(report.leaps.count, 1);
  assert.strictEqual(report.leaps.items[0].semitones, 16);
  assert.ok(report.issues.some(function (i) { return i.code === 'large_leap'; }));
  // 八度（12 半音）不超过阈值；自定义阈值可收紧
  const octave = VC.analyzeVocal([{ bar: 0, step: 0, pitch: 60 }, { bar: 0, step: 2, pitch: 72 }]);
  assert.strictEqual(octave.leaps.count, 0);
  const strict = VC.analyzeVocal([{ bar: 0, step: 0, pitch: 60 }, { bar: 0, step: 2, pitch: 69 }], { largeLeap: 5 });
  assert.strictEqual(strict.leaps.count, 1);
});

check('连续无休止乐句超拍数会提示换气', function () {
  const melody = [];
  for (let bar = 0; bar < 4; bar += 1) {
    for (let step = 0; step < 8; step += 2) {
      melody.push({ bar: bar, step: step, pitch: 60 + (step % 3), len: 2 });
    }
  }
  const report = VC.analyzeVocal(melody);
  assert.strictEqual(report.breath.longestBeats, 16);
  assert.ok(report.issues.some(function (i) { return i.code === 'long_phrase' && i.level === 'warn'; }));
  assert.strictEqual(report.ok, false);
  assert.ok(Array.isArray(report.breath.suggestions));
  assert.strictEqual(report.breath.suggestions.length, 1);
  assert.strictEqual(report.breath.suggestions[0].code, 'insert_rest');
  assert.ok(report.breath.suggestions[0].message.indexOf('留出半拍到一拍休止') !== -1);
  assert.ok(report.breath.suggestions[0].bar >= 0 && report.breath.suggestions[0].bar < 4);
  // 中间加入休止后拆成短句
  const withRest = melody.filter(function (note) { return !(note.bar === 2); });
  const relaxed = VC.analyzeVocal(withRest);
  assert.ok(relaxed.breath.longestBeats <= 8);
});

check('analyzeVocal 不修改输入旋律', function () {
  const melody = [{ bar: 1, step: 2, pitch: 70 }, { bar: 0, step: 0, pitch: 60 }];
  const before = JSON.stringify(melody);
  VC.analyzeVocal(melody);
  assert.strictEqual(JSON.stringify(melody), before);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
