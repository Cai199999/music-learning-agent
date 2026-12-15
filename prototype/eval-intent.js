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

async function evaluateLLM(options) {
  const LLMClient = require('./llm-client.js');
  const opts = options || {};
  const contractOptions = { intents: DEMO.INTENTS, techniques: DEMO.TECHNIQUES };
  const evalItems = opts.limit ? DATASET.slice(0, opts.limit) : DATASET;
  const rows = [];
  let llmValid = 0;
  let fallbackCount = 0;
  let errorCount = 0;
  let top1 = 0;
  let top3 = 0;
  for (const item of evalItems) {
    const result = await LLMClient.analyzeIntent(
      { text: item.text, mode: 'express', level: '完全零基础', target: '8 小节草稿' },
      Object.assign({}, contractOptions, {
        fallback: async function (input) {
          const rule = DEMO.classify(input.text);
          return {
            candidates: rule.candidates,
            intentKey: rule.intent.key,
            intentLabel: rule.intent.label,
            keywords: rule.keywords
          };
        }
      }),
      opts.config
    );
    let candidates = [];
    let predictedTop1 = null;
    if (result.source === 'llm' && result.value) {
      llmValid += 1;
      candidates = result.value.candidates.map(function (c) { return c.key; });
      predictedTop1 = candidates[0] || null;
    } else if (result.source === 'fallback' && result.value) {
      fallbackCount += 1;
      candidates = (result.value.candidates || []).map(function (c) { return c.key; });
      predictedTop1 = result.value.intentKey || candidates[0] || null;
    } else {
      errorCount += 1;
    }
    const hit1 = predictedTop1 === item.expected;
    const hit3 = candidates.indexOf(item.expected) !== -1 || hit1;
    if (hit1) top1 += 1;
    if (hit3) top3 += 1;
    rows.push({
      id: item.id,
      expected: item.expected,
      text: item.text,
      source: result.source,
      errors: result.errors,
      predictedTop1: predictedTop1,
      predictedTop3: candidates,
      hitTop1: hit1,
      hitTop3: hit3
    });
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    dataset: 'prototype/eval-intent-data.js',
    mode: 'llm',
    total: evalItems.length,
    llmValid: llmValid,
    fallback: fallbackCount,
    errors: errorCount,
    top1Accuracy: round(top1 / Math.max(1, evalItems.length), 2),
    top3Recall: round(top3 / Math.max(1, evalItems.length), 2),
    failures: rows.filter(function (r) { return !r.hitTop1; }),
    rows: rows
  };
}

function loadDotEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(function (line) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match) return;
      if (process.env[match[1]] !== undefined) return;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[match[1]] = value;
    });
  } catch (err) {
    // 读取 .env 失败不阻断规则基线
  }
}

async function main() {
  loadDotEnv();
  const args = process.argv.slice(2);
  const useLLM = args.indexOf('--llm') !== -1;
  const outDir = path.join(__dirname, '..', 'docs', 'eval');
  fs.mkdirSync(outDir, { recursive: true });
  if (useLLM) {
    const LLMClient = require('./llm-client.js');
    const cfg = LLMClient.normalizeConfig({});
    if (!cfg.apiKey && !process.env.LLM_ENDPOINT) {
      console.log('LLM 对比跳过：未配置 LLM_API_KEY / DEEPSEEK_API_KEY（或自建 LLM_ENDPOINT）。');
      console.log('配置后运行：LLM_API_KEY=... node prototype/eval-intent.js --llm [--limit 10]');
      return;
    }
    const limitIndex = args.indexOf('--limit');
    const limit = limitIndex !== -1 ? parseInt(args[limitIndex + 1], 10) || 0 : 0;
    const report = await evaluateLLM({ config: {}, limit: limit || 0 });
    const outFile = path.join(outDir, 'intent-llm.json');
    fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
    console.log('Intent LLM baseline (model=' + cfg.model + ')');
    console.log('Total: ' + report.total + ' | llm=' + report.llmValid + ' fallback=' + report.fallback + ' errors=' + report.errors);
    console.log('Top-1 accuracy: ' + Math.round(report.top1Accuracy * 100) + '% | Top-3 recall: ' + Math.round(report.top3Recall * 100) + '%');
    console.log('Wrote ' + path.relative(process.cwd(), outFile));
    return;
  }
  const report = evaluate();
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

if (require.main === module) {
  main().catch(function (err) {
    console.error(err);
    process.exit(1);
  });
}
module.exports = { evaluate: evaluate, evaluateLLM: evaluateLLM };
