/*
 * 无依赖项目完整性检查：
 * 1) prototype 与 scripts 下所有 .js 文件语法检查（node --check）
 * 2) demo.html 引用的脚本/样式/示例资源存在
 * 3) package.json scripts 指向的本地文件存在
 * 用法：node scripts/check_project.js  （npm run check）
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PROTOTYPE = path.join(ROOT, 'prototype');
let failed = 0;

function fail(message) {
  console.error('✗ ' + message);
  failed += 1;
}

function ok(message) {
  console.log('✓ ' + message);
}

function walk(dir, suffix, out) {
  const list = fs.readdirSync(dir, { withFileTypes: true });
  list.forEach(function (entry) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'screenshots' || entry.name === '.git') return;
      walk(full, suffix, out);
    } else if (entry.name.endsWith(suffix)) {
      out.push(full);
    }
  });
}

// 1) JS syntax check
const jsFiles = [];
walk(PROTOTYPE, '.js', jsFiles);
walk(path.join(ROOT, 'scripts'), '.js', jsFiles);
let syntaxOk = true;
jsFiles.forEach(function (file) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    syntaxOk = false;
    fail('语法错误: ' + path.relative(ROOT, file) + '\n' + (result.stderr || '').trim());
  }
});
if (syntaxOk) ok('JS 语法检查通过（' + jsFiles.length + ' 个文件）');

// 2) demo.html references
const htmlPath = path.join(PROTOTYPE, 'demo.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const refs = [];
const re = /(?:src|href)="([^"]+)"/g;
let m;
while ((m = re.exec(html))) {
  const ref = m[1];
  if (/^(https?:)?\/\//.test(ref) || ref.startsWith('#')) continue;
  refs.push(ref);
}
let refsOk = true;
refs.forEach(function (ref) {
  const target = path.join(PROTOTYPE, ref);
  if (!fs.existsSync(target)) {
    refsOk = false;
    fail('demo.html 引用缺失: ' + ref);
  }
});
if (refsOk) ok('demo.html 静态资源引用存在（' + refs.length + ' 项）');

// demo 关键脚本顺序
const scripts = refs.filter(function (r) { return r.endsWith('.js'); });
const orderCheck = ['logic.js', 'journey-audio.js', 'lyrics-model.js', 'vocal-check.js', 'mix-model.js', 'audio-track-model.js', 'soft-synth-model.js', 'mix-diagnosis.js', 'audio-store.js', 'mastering-model.js', 'daw-package.js', 'offline-render.js', 'song-form-model.js', 'demo-data.js', 'song-cases-data.js', 'audio-analysis.js', 'assessment.js', 'event-model.js', 'storage-adapter.js', 'consent-model.js', 'state-model.js', 'radar-view.js', 'audio-report.js', 'asset-catalog.js', 'data-export.js', 'editor-options.js', 'planner-model.js', 'transcription-model.js', 'transcription-practice-model.js', 'learning-model.js', 'llm-contract.js', 'llm-client.js', 'audio-model-client.js', 'agent-contract.js', 'agent-tools.js', 'agent-orchestrator.js', 'assets/manifest.js', 'demo.js'];
const positions = orderCheck.map(function (name) { return scripts.indexOf(name); });
if (positions.some(function (p) { return p === -1; })) {
  fail('demo.html 缺少关键脚本: ' + orderCheck.filter(function (n, i) { return positions[i] === -1; }).join(', '));
} else if (!positions.every(function (p, i) { return i === 0 || p > positions[i - 1]; })) {
  fail('demo.html 脚本加载顺序不正确: ' + scripts.join(' → '));
} else {
  ok('demo.html 关键脚本顺序正确');
}

// 3) package.json script 本地文件存在
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
let scriptsOk = true;
Object.keys(pkg.scripts || {}).forEach(function (name) {
  const cmd = pkg.scripts[name];
  const tokens = cmd.split(/\s*&&\s*/);
  tokens.forEach(function (part) {
    const words = part.trim().split(/\s+/);
    words.forEach(function (word) {
      if (/^(node|python3)$/.test(word)) return;
      if (word.startsWith('-')) return;
      if (/\.(js|py)$/.test(word)) {
        const file = path.join(ROOT, word);
        if (!fs.existsSync(file)) {
          scriptsOk = false;
          fail('package.json script "' + name + '" 引用缺失: ' + word);
        }
      }
    });
  });
});
if (scriptsOk) ok('package.json 脚本引用存在（' + Object.keys(pkg.scripts || {}).length + ' 个脚本）');

if (failed) {
  console.error('\n检查失败：' + failed + ' 项');
  process.exit(1);
}
console.log('\n项目完整性检查通过');
