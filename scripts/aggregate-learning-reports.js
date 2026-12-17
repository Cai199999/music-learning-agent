#!/usr/bin/env node
/*
 * 多参与者学习效果报告汇总 CLI
 * 用法：
 *   node scripts/aggregate-learning-reports.js <report.json | 数据目录> [...] \
 *     [--out <输出目录>] [--format md|json] [--strict]
 * 示例：
 *   node scripts/aggregate-learning-reports.js exports/ --out reports/
 *   node scripts/aggregate-learning-reports.js exports/learning-report-U01.json --format json
 * 说明：目录只扫描该目录下的 .json 文件（按文件名排序）；默认在 stdout 输出 Markdown；
 * 指定 --out 时会写出 learning-validation-aggregate.json 与 learning-validation-report-v1.md。
 * --strict：存在被拒绝文件时返回非 0 退出码（默认仅警告并继续汇总有效文件）。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const Aggregator = require('./learning-report-aggregator.js');

function usage() {
  return [
    '用法: node scripts/aggregate-learning-reports.js <文件或目录> [...] [选项]',
    '选项:',
    '  --out <目录>       写出 learning-validation-aggregate.json 与 learning-validation-report-v1.md',
    '  --format <md|json> 在 stdout 输出指定格式（默认 md；指定 --out 时仍会输出摘要到 stdout）',
    '  --strict           存在被拒绝/无法解析的文件时返回退出码 2',
    '  --help             显示帮助'
  ].join('\n');
}

function parseArgs(argv) {
  const args = { inputs: [], outDir: '', format: 'md', strict: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      args.help = true;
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

function collectFiles(inputPaths) {
  const files = [];
  inputPaths.forEach(function (input) {
    const stat = fs.statSync(input);
    if (stat.isDirectory()) {
      fs.readdirSync(input, { withFileTypes: true })
        .filter(function (entry) {
          return entry.isFile() && entry.name.toLowerCase().endsWith('.json') &&
            entry.name !== 'learning-validation-aggregate.json';
        })
        .map(function (entry) { return path.join(input, entry.name); })
        .sort()
        .forEach(function (filePath) { files.push(filePath); });
    } else if (stat.isFile()) {
      files.push(input);
    }
  });
  return files;
}

function readEntries(files) {
  return files.map(function (filePath) {
    const fileName = path.basename(filePath);
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return { fileName: fileName, filePath: filePath, raw: raw };
    } catch (err) {
      return { fileName: fileName, filePath: filePath, error: err.message };
    }
  });
}

function run(argv, options) {
  const opts = options || {};
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage() + '\n');
    return 0;
  }
  if (!args.inputs.length) {
    process.stderr.write('错误：至少需要一个报告 JSON 文件或目录\n\n' + usage() + '\n');
    return 1;
  }
  let files;
  try {
    files = collectFiles(args.inputs);
  } catch (err) {
    process.stderr.write('错误：无法读取输入路径: ' + err.message + '\n');
    return 1;
  }
  if (!files.length) {
    process.stderr.write('错误：输入中未找到 .json 文件\n');
    return 1;
  }
  const entries = readEntries(files);
  const result = Aggregator.aggregateLearningReports(entries, { now: opts.now });
  const markdown = Aggregator.renderMarkdown(result);

  if (args.outDir) {
    fs.mkdirSync(args.outDir, { recursive: true });
    const jsonPath = path.join(args.outDir, 'learning-validation-aggregate.json');
    const mdPath = path.join(args.outDir, 'learning-validation-report-v1.md');
    fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
    fs.writeFileSync(mdPath, markdown, 'utf8');
    process.stdout.write('已写出汇总报告：\n- ' + jsonPath + '\n- ' + mdPath + '\n');
  } else if (args.format === 'json') {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(markdown);
  }

  if (result.inputs.participants === 0) {
    process.stderr.write('错误：没有可汇总的有效报告\n');
    return 1;
  }
  if (args.strict && result.inputs.rejectedFiles > 0) {
    process.stderr.write('严格模式：存在 ' + result.inputs.rejectedFiles + ' 份被拒绝的文件\n');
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

module.exports = { parseArgs: parseArgs, collectFiles: collectFiles, readEntries: readEntries, run: run };
