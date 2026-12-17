#!/usr/bin/env node
/*
 * 作品盲评评分表模板与汇总 CLI
 * 用法：
 *   # 生成空白评分表模板与编号对照表模板（仅研究负责人保存对照表）
 *   node scripts/aggregate-blind-reviews.js --template <输出目录>
 *   # 汇总评审填写的 CSV/JSON 评分表
 *   node scripts/aggregate-blind-reviews.js <scores.csv|scores.json> [...] \
 *     [--out <输出目录>] [--format md|json] [--strict]
 * 输出：stdout Markdown（默认）或 JSON；--out 写出
 *   blind-review-summary.json / blind-review-summary.md / blind-review-summary.csv
 * --strict：存在被拒绝记录或解析错误时返回退出码 2；无有效记录返回 1。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const BlindReview = require('./work-blind-review.js');

function usage() {
  return [
    '用法: node scripts/aggregate-blind-reviews.js <评分文件...> [选项]',
    '      node scripts/aggregate-blind-reviews.js --template <输出目录>',
    '选项:',
    '  --template <目录>  写出 ' + BlindReview.TEMPLATE_FILES.scores + ' 与 ' + BlindReview.TEMPLATE_FILES.workKey,
    '  --out <目录>       写出 blind-review-summary.json / .md / .csv',
    '  --format <md|json> 在 stdout 输出指定格式（默认 md）',
    '  --strict           存在被拒绝记录/解析错误时返回退出码 2',
    '  --help             显示帮助',
    '说明: 评分文件支持 CSV 与 JSON（数组或 {reviews:[...]}）；CSV 至少包含 workId,reviewerId 与四个维度列；',
    '      评分表的 workId 不得对应真实参与者身份（对照表单独保存）。'
  ].join('\n');
}

function parseArgs(argv) {
  const args = { inputs: [], templateDir: '', outDir: '', format: 'md', strict: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      args.help = true;
    } else if (a === '--template') {
      i += 1;
      if (i >= argv.length) throw new Error('--template 需要一个输出目录参数');
      args.templateDir = argv[i];
    } else if (a === '--out') {
      i += 1;
      if (i >= argv.length) throw new Error('--out 需要一个目录参数');
      args.outDir = argv[i];
    } else if (a === '--format') {
      i += 1;
      if (i >= argv.length) throw new Error('--format 需要 md 或 json');
      const fmt = String(argv[i]).toLowerCase();
      if (fmt !== 'md' && fmt !== 'json') throw new Error('--format 仅支持 md 或 json');
      args.format = fmt;
    } else if (a === '--strict') {
      args.strict = true;
    } else if (a.indexOf('--') === 0) {
      throw new Error('未知参数: ' + a);
    } else {
      args.inputs.push(a);
    }
  }
  return args;
}

function writeTemplates(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const scoresPath = path.join(dir, BlindReview.TEMPLATE_FILES.scores);
  const keyPath = path.join(dir, BlindReview.TEMPLATE_FILES.workKey);
  fs.writeFileSync(scoresPath, BlindReview.renderCsvTemplate(), 'utf8');
  fs.writeFileSync(keyPath, BlindReview.renderWorkKeyTemplate(), 'utf8');
  return [scoresPath, keyPath];
}

function loadInputs(inputPaths) {
  const records = [];
  const errors = [];
  const warnings = [];
  inputPaths.forEach(function (filePath) {
    const fileName = path.basename(filePath);
    let text;
    try {
      text = fs.readFileSync(filePath, 'utf8');
    } catch (err) {
      errors.push({ file: fileName, code: 'read_failed', message: '无法读取文件: ' + err.message });
      return;
    }
    const isJson = filePath.toLowerCase().endsWith('.json');
    const parsed = isJson
      ? BlindReview.parseReviewJson(text, { fileName: fileName })
      : BlindReview.parseReviewCsv(text, { fileName: fileName });
    parsed.errors.forEach(function (e) { errors.push(e); });
    parsed.warnings.forEach(function (w) { warnings.push(w); });
    parsed.records.forEach(function (rec) { records.push(rec); });
  });
  return { records: records, errors: errors, warnings: warnings };
}

function run(argv, options) {
  const opts = options || {};
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage() + '\n');
    return 0;
  }
  if (args.templateDir) {
    let paths;
    try {
      paths = writeTemplates(args.templateDir);
    } catch (err) {
      process.stderr.write('错误：无法写出模板: ' + err.message + '\n');
      return 1;
    }
    process.stdout.write('已生成盲评模板：\n- ' + paths[0] + '\n- ' + paths[1] + '\n注意：对照表仅由研究负责人保存，请勿交给盲评评审。\n');
    if (!args.inputs.length) return 0;
  }
  if (!args.inputs.length) {
    process.stderr.write('错误：至少需要一个评分 CSV/JSON 文件，或使用 --template <目录> 生成模板\n\n' + usage() + '\n');
    return 1;
  }
  const loaded = loadInputs(args.inputs);
  const result = BlindReview.aggregateBlindReviews(loaded.records, {
    now: opts.now,
    extraErrors: loaded.errors,
    extraWarnings: loaded.warnings
  });
  const markdown = BlindReview.renderBlindReviewMarkdown(result);
  const csv = BlindReview.renderSummaryCsv(result);
  if (args.outDir) {
    fs.mkdirSync(args.outDir, { recursive: true });
    const jsonPath = path.join(args.outDir, 'blind-review-summary.json');
    const mdPath = path.join(args.outDir, 'blind-review-summary.md');
    const csvPath = path.join(args.outDir, 'blind-review-summary.csv');
    fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
    fs.writeFileSync(mdPath, markdown, 'utf8');
    fs.writeFileSync(csvPath, csv, 'utf8');
    process.stdout.write('已写出盲评汇总：\n- ' + jsonPath + '\n- ' + mdPath + '\n- ' + csvPath + '\n');
  } else if (args.format === 'json') {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(markdown);
  }
  if (result.inputs.validRecords === 0) {
    process.stderr.write('错误：没有可汇总的有效评分记录\n');
    return 1;
  }
  if (args.strict && result.dataQuality.errors.length > 0) {
    process.stderr.write('严格模式：存在 ' + result.dataQuality.errors.length + ' 条被拒绝记录/解析错误\n');
    return 2;
  }
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (err) {
    process.stderr.write('错误：' + (err && err.message ? err.message : String(err)) + '\n');
    process.exitCode = 1;
  }
}

module.exports = { parseArgs: parseArgs, writeTemplates: writeTemplates, loadInputs: loadInputs, run: run };
