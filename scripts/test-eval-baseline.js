/*
 * 音频评估基线回归检查（无依赖）
 * 运行内置合成案例的 evaluateCase，断言标注指标全部命中/精确匹配。
 * 用法：node scripts/test-eval-baseline.js
 */
'use strict';

const assert = require('assert');
const E = require('../prototype/eval-audio.js');

let passed = 0;
let failed = 0;
E.CASES.forEach(function (testCase) {
  try {
    const report = E.evaluateCase(testCase);
    const m = report.metrics;
    if (m.key) assert.strictEqual(m.key.hit, true, testCase.id + ' 调性未命中: ' + m.key.actual);
    if (m.bpm) assert.strictEqual(m.bpm.hit, true, testCase.id + ' BPM 未命中: ' + m.bpm.actual);
    if (m.chords) {
      assert.strictEqual(m.chords.exactSequence, true, testCase.id + ' 和弦序列不一致: ' + m.chords.actual.join('→'));
      assert.strictEqual(m.chords.f1, 1, testCase.id + ' 和弦 F1 != 1');
    }
    if (m.techniques) {
      assert.deepStrictEqual(m.techniques.missing, [], testCase.id + ' 缺失技法: ' + m.techniques.missing.join(','));
      assert.strictEqual(m.techniques.recall, 1, testCase.id + ' 技法 recall != 1');
      if (!m.techniques.recallOnly) {
        assert.strictEqual(m.techniques.f1, 1, testCase.id + ' 技法 F1 != 1');
      }
    }
    if (m.melody) {
      assert.strictEqual(m.melody.exactSequence, true, testCase.id + ' 旋律不一致: ' + m.melody.actual.join(' '));
      assert.strictEqual(m.melody.noteAccuracy, 1, testCase.id + ' 旋律准确率 != 1');
    }
    passed += 1;
    console.log('✓ ' + testCase.id);
  } catch (err) {
    failed += 1;
    console.error('✗ ' + err.message);
  }
});

if (failed) {
  console.error('\n音频基线回归失败：' + failed + ' 个案例');
  process.exit(1);
}
console.log('\n共 ' + passed + ' 个合成评估案例通过');
