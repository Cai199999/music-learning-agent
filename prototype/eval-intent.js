/*
 * 文本意图规则分类评估基线（Phase 2.2 起步）
 * 用法：node prototype/eval-intent.js
 * - 运行当前 demo-data.js 的 classify()
 * - 统计 top1 命中率、top3 覆盖、每类准确率与失败样本
 * - 输出 docs/eval/intent-baseline.json
 *
 * 注意：这是规则分类器的回归基线；后续接 LLM 时可与同数据集对比。
 */
'use strict';

const fs = require('fs');
const path = require('path');

global.window = {};
require('./demo-data.js');
const DEMO = global.window.DEMO;
const DATASET = require('./eval-intent-data.js');

function round(v, d) {
  const f = Math.pow(10, d === undefined ? 2 : d);
  return Math.round(v * f) / f;
}

function evaluate() {
  const rows = [];
  const perClass = {};
  let top1 = 0;
  let top3 = 0;
  DATASET.forEach(function (item) {
    const result = DEMO.classify(item.text);
    const candidates = (result.candidates || []).map(function (c) { return c.key; });
    const actualTop1 = result.intent ? result.intent.key : 'generic';
    const hit1 = actualTop1 === item.expected;
    const hit3 = candidates.indexOf(item.expected) !== -1 || hit1;
    if (hit1) top1 += 1;
    if (hit3) top3 += 1;
    if (!perClass[item.expected]) perClass[item.expected] = { total: 0, top1Hit: 0, top3Hit: 0 };
    perClass[item.expected].total += 1;
    if (hit1) perClass[item.expected].top1Hit += 1;
    if (hit3) perClass[item.expected].top3Hit += 1;
    rows.push({
      id: item.id,
      expected: item.expected,
      text: item.text,
      predictedTop1: actualTop1,
      predictedTop3: candidates,
      top1: result.intent ? result.intent.label : null,
      hitTop1: hit1,
      hitTop3: hit3,
      keywords: result.keywords
    });
  });
  const byClass = {};
  Object.keys(perClass).forEach(function (key) {
    byClass[key] = {
      total: perClass[key].total,
      top1Accuracy: round(perClass[key].top1Hit / perClass[key].total, 2),
      top3Recall: round(perClass[key].top3Hit / perClass[key].total, 2)
    };
  });
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    dataset: 'prototype/eval-intent-data.js',
    total: DATASET.length,
    top1Accuracy: round(top1 / DATASET.length, 2),
    top3Recall: round(top3 / DATASET.length, 2),
    byClass: byClass,
    failures: rows.filter(function (r) { return !r.hitTop1; }),
    rows: rows
  };
}

function main() {
  const report = evaluate();
  const outDir = path.join(__dirname, '..', 'docs', 'eval');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'intent-baseline.json');
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log('Intent rule-classifier baseline');
  console.log('Total: ' + report.total + ' | Top-1 accuracy: ' + Math.round(report.top1Accuracy * 100) + '% | Top-3 recall: ' + Math.round(report.top3Recall * 100) + '%');
  Object.keys(report.byClass).forEach(function (key) {
    const c = report.byClass[key];
    console.log('  ' + key + ': top1 ' + Math.round(c.top1Accuracy * 100) + '% (' + c.total + ')');
  });
  console.log('\nTop-1 failures (' + report.failures.length + '):');
  report.failures.forEach(function (f) {
    console.log('  ' + f.id + ' expected=' + f.expected + ' actual=' + f.predictedTop1 + ' | ' + f.text);
  });
  console.log('\nWrote ' + path.relative(process.cwd(), outFile));
}

if (require.main === module) main();
module.exports = { evaluate: evaluate };
