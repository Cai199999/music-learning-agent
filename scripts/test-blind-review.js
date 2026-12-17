/*
 * 作品盲评评分表与汇总测试（无依赖）
 * 用法：node scripts/test-blind-review.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const BR = require('./work-blind-review.js');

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

function approx(actual, expected, eps) {
  assert.ok(typeof actual === 'number' && isFinite(actual), '应得到数值，实际: ' + actual);
  assert.ok(Math.abs(actual - expected) <= (eps || 0.011), '期望 ' + expected + '，实际 ' + actual);
}

function rowCsv(workId, reviewerId, scores, comment, reviewedAt) {
  return [workId, reviewerId].concat(scores, [comment || '', reviewedAt || '']).join(',');
}

check('评分量表与模板：4 维度 1–5 分、3 位建议评审，模板文件与配置一致', function () {
  assert.deepStrictEqual(BR.RUBRIC_CONFIG.scoreFields, ['expression_clarity', 'structure_completeness', 'balance_listening', 'completion']);
  assert.deepStrictEqual(BR.RUBRIC_CONFIG.dimensions.map(function (d) { return d.label; }), ['表达清晰', '结构完整', '听感平衡', '完成度']);
  assert.strictEqual(BR.RUBRIC_CONFIG.scaleMin, 1);
  assert.strictEqual(BR.RUBRIC_CONFIG.scaleMax, 5);
  assert.strictEqual(BR.RUBRIC_CONFIG.requiredReviewers, 3);
  BR.RUBRIC_CONFIG.dimensions.forEach(function (dim) {
    [1, 2, 3, 4, 5].forEach(function (score) {
      assert.ok(dim.anchors[score] && dim.anchors[score].length > 5, dim.id + ' 缺少 ' + score + ' 分锚点');
    });
  });
  assert.strictEqual(BR.renderCsvTemplate(), BR.CSV_HEADERS.join(',') + '\n');
  assert.strictEqual(BR.renderWorkKeyTemplate(), BR.WORK_KEY_HEADERS.join(',') + '\n');
  const docsTemplates = path.join(__dirname, '..', 'docs', 'research');
  assert.strictEqual(fs.readFileSync(path.join(docsTemplates, BR.TEMPLATE_FILES.scores), 'utf8'), BR.renderCsvTemplate());
  assert.strictEqual(fs.readFileSync(path.join(docsTemplates, BR.TEMPLATE_FILES.workKey), 'utf8'), BR.renderWorkKeyTemplate());
});

check('CSV/JSON 解析：支持引号内逗号与换行、缺失列报错、敏感列警告', function () {
  const csv = 'workId,reviewerId,expression_clarity,structure_completeness,balance_listening,completion,comment,reviewedAt\r\n' +
    'W01,R1,4,4,3,5,"清楚, 完整\n有层次",2026-12-17T10:00:00Z\r\n' +
    'W01,R2,5,4,4,4,,2026-12-17T10:05:00Z\r\n';
  const parsed = BR.parseReviewCsv(csv, { fileName: 'scores.csv' });
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.records.length, 2);
  assert.strictEqual(parsed.records[0].comment, '清楚, 完整\n有层次');
  assert.strictEqual(parsed.errors.length, 0);
  const validated = BR.validateBlindReviews(parsed.records);
  assert.strictEqual(validated.validRecords.length, 2);
  assert.strictEqual(validated.validRecords[0].scores.balance_listening, 3);
  assert.strictEqual(validated.validRecords[0].reviewedAt, '2026-12-17T10:00:00.000Z');

  const missing = BR.parseReviewCsv('workId,reviewerId,expression_clarity\nW01,R1,4\n', { fileName: 'bad.csv' });
  assert.strictEqual(missing.ok, false);
  assert.ok(missing.errors[0].message.indexOf('缺少必需列') !== -1);

  const withParticipant = BR.parseReviewCsv('workId,reviewerId,participantId,expression_clarity,structure_completeness,balance_listening,completion\nW01,R1,U01,4,4,4,4\n', { fileName: 'leaky.csv' });
  assert.strictEqual(withParticipant.ok, true);
  assert.ok(withParticipant.warnings.some(function (w) { return w.code === 'possible_unblinded_field'; }));

  const json = BR.parseReviewJson({ reviews: [{ workId: 'W01', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4 }] }, { fileName: 's.json' });
  assert.strictEqual(json.ok, true);
  assert.strictEqual(json.records.length, 1);
  assert.strictEqual(BR.parseReviewJson('{bad', { fileName: 's.json' }).ok, false);
  assert.strictEqual(BR.parseReviewJson({ foo: 1 }, { fileName: 's.json' }).ok, false);
  assert.strictEqual(BR.parseReviewCsv('', { fileName: 'empty.csv' }).ok, false);
});

check('评分校验：非法分值/缺失编号/重复评审/非法时间被拒绝并给出原因，敏感字段仅警告', function () {
  const records = [
    { workId: 'W01', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 3, completion: 5 },
    { workId: 'W01', reviewerId: 'R2', expression_clarity: '5', structure_completeness: '4', balance_listening: '4', completion: '4' },
    { workId: 'W01', reviewerId: 'R1', expression_clarity: 3, structure_completeness: 3, balance_listening: 3, completion: 3 },
    { workId: 'W02', reviewerId: 'R1', expression_clarity: 0, structure_completeness: 4, balance_listening: 4, completion: 4 },
    { workId: 'W02', reviewerId: 'R2', expression_clarity: 2.5, structure_completeness: 4, balance_listening: 4, completion: 4 },
    { workId: 'W02', reviewerId: 'R3', expression_clarity: 'x', structure_completeness: 4, balance_listening: 4, completion: 4 },
    { workId: '', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4 },
    { workId: 'W03', reviewerId: '', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4 },
    { workId: 'W04', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4, reviewedAt: 'not-a-date' },
    { workId: 'W05', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4, participantId: 'U01' }
  ];
  const res = BR.validateBlindReviews(records);
  assert.strictEqual(res.validRecords.length, 3);
  const codes = res.errors.map(function (e) { return e.code; }).sort();
  assert.deepStrictEqual(codes, ['duplicate_review', 'invalid_reviewed_at', 'invalid_score', 'invalid_score', 'invalid_score', 'missing_reviewer_id', 'missing_work_id'].sort());
  // 共 7 条错误：duplicate + 3 invalid_score + missing_work_id + missing_reviewer_id + invalid_reviewed_at
  assert.ok(res.warnings.some(function (w) { return w.code === 'possible_unblinded_field' && w.workId === 'W05'; }));
});

check('汇总：维度均值/作品总分/评审间差异、少于 3 位评审警告、Markdown 与 CSV 明细', function () {
  const records = [
    { workId: 'W01', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 3, completion: 5, comment: '情绪清楚' },
    { workId: 'W01', reviewerId: 'R2', expression_clarity: 5, structure_completeness: 4, balance_listening: 4, completion: 4, comment: '结构完整' },
    { workId: 'W01', reviewerId: 'R3', expression_clarity: 4, structure_completeness: 3, balance_listening: 3, completion: 4, comment: '' },
    { workId: 'W02', reviewerId: 'R1', expression_clarity: 3, structure_completeness: 3, balance_listening: 3, completion: 3 },
    { workId: 'W02', reviewerId: 'R2', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4 }
  ];
  const result = BR.aggregateBlindReviews(records, { generatedAt: '2026-12-17T03:00:00.000Z' });
  assert.strictEqual(result.schemaVersion, 1);
  assert.strictEqual(result.generatedAt, '2026-12-17T03:00:00.000Z');
  assert.strictEqual(result.inputs.records, 5);
  assert.strictEqual(result.inputs.validRecords, 5);
  assert.strictEqual(result.inputs.works, 2);
  assert.strictEqual(result.inputs.reviewers, 3);
  assert.ok(result.dataQuality.warnings.some(function (w) { return w.code === 'fewer_than_recommended_reviewers' && w.workId === 'W02'; }));

  const w01 = result.works[0];
  assert.strictEqual(w01.workId, 'W01');
  assert.strictEqual(w01.reviewerCount, 3);
  approx(w01.dimensions.expression_clarity.mean, 4.33);
  approx(w01.dimensions.structure_completeness.mean, 3.67);
  approx(w01.dimensions.balance_listening.mean, 3.33);
  approx(w01.dimensions.completion.mean, 4.33);
  approx(w01.overallMean, 3.92);
  approx(w01.reviewerRange, 0.75);
  approx(w01.reviewerSpreadSd, 0.38);
  assert.strictEqual(w01.dimensions.expression_clarity.min, 4);
  assert.strictEqual(w01.dimensions.expression_clarity.max, 5);
  assert.strictEqual(w01.reviewers[0].reviewerId, 'R1');
  assert.strictEqual(w01.reviewers[0].comment, '情绪清楚');

  const w02 = result.works[1];
  assert.strictEqual(w02.reviewerCount, 2);
  approx(w02.overallMean, 3.5);
  approx(w02.reviewerSpreadSd, 0.71);
  assert.strictEqual(w02.reviewerRange, 1);

  approx(result.summary.overallMean, 3.71);
  approx(result.summary.dimensionMeans.expression_clarity.mean, 3.92);
  approx(result.summary.meanReviewerSpreadSd, 0.55);
  assert.strictEqual(result.summary.worksBelowMidpointCount, 0);
  assert.strictEqual(result.summary.worksAtFullReviewers, 1);

  const md = BR.renderBlindReviewMarkdown(result);
  assert.ok(md.indexOf('# 作品盲评汇总报告') === 0);
  assert.ok(md.indexOf('各作品评分') !== -1);
  assert.ok(md.indexOf('情绪清楚') !== -1);
  assert.ok(md.indexOf('fewer_than_recommended_reviewers') !== -1);
  assert.ok(md.indexOf('W01') !== -1 && md.indexOf('W02') !== -1);

  const csv = BR.renderSummaryCsv(result);
  const lines = csv.trim().split('\n');
  assert.strictEqual(lines.length, 3);
  assert.strictEqual(lines[0], 'workId,reviewerCount,expression_clarity_mean,structure_completeness_mean,balance_listening_mean,completion_mean,overallMean,reviewerRange,reviewerSpreadSd');
  assert.ok(lines[1].indexOf('W01,3,') === 0);
});

check('汇总异常输入：无有效记录时安全返回空结果与错误列表', function () {
  const result = BR.aggregateBlindReviews([
    { workId: 'W01', reviewerId: 'R1', expression_clarity: 9, structure_completeness: 4, balance_listening: 4, completion: 4 }
  ], { generatedAt: '2026-12-17T03:00:00.000Z' });
  assert.strictEqual(result.inputs.validRecords, 0);
  assert.strictEqual(result.inputs.works, 0);
  assert.strictEqual(result.works.length, 0);
  assert.strictEqual(result.summary.overallMean, null);
  assert.strictEqual(result.dataQuality.errors.length, 1);
  assert.strictEqual(result.dataQuality.errors[0].code, 'invalid_score');
  assert.strictEqual(BR.aggregateBlindReviews(null).works.length, 0);
});

check('CLI：生成模板、汇总 CSV/JSON 写出三份结果、严格模式与错误退出码', function () {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'music-learning-review-'));
  try {
    const CLI = path.join(__dirname, 'aggregate-blind-reviews.js');
    const tplDir = path.join(tmp, 'tpl');
    const tplRun = spawnSync(process.execPath, [CLI, '--template', tplDir], { encoding: 'utf8' });
    assert.strictEqual(tplRun.status, 0, tplRun.stderr);
    assert.strictEqual(fs.readFileSync(path.join(tplDir, BR.TEMPLATE_FILES.scores), 'utf8'), BR.renderCsvTemplate());
    assert.strictEqual(fs.readFileSync(path.join(tplDir, BR.TEMPLATE_FILES.workKey), 'utf8'), BR.renderWorkKeyTemplate());

    const header = BR.CSV_HEADERS.join(',');
    const csvPath = path.join(tmp, 'scores.csv');
    fs.writeFileSync(csvPath, [
      header,
      rowCsv('W01', 'R1', [4, 4, 3, 5], 'ok', '2026-12-17T10:00:00Z'),
      rowCsv('W01', 'R2', [5, 4, 4, 4], '', ''),
      rowCsv('W01', 'R3', [4, 3, 3, 4], '', ''),
      rowCsv('W02', 'R1', [9, 4, 4, 4], '', '')
    ].join('\n') + '\n');
    const outDir = path.join(tmp, 'out');
    const run = spawnSync(process.execPath, [CLI, csvPath, '--out', outDir], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, run.stderr);
    assert.ok(fs.existsSync(path.join(outDir, 'blind-review-summary.json')));
    assert.ok(fs.existsSync(path.join(outDir, 'blind-review-summary.md')));
    assert.ok(fs.existsSync(path.join(outDir, 'blind-review-summary.csv')));
    const json = JSON.parse(fs.readFileSync(path.join(outDir, 'blind-review-summary.json'), 'utf8'));
    assert.strictEqual(json.inputs.validRecords, 3);
    assert.strictEqual(json.inputs.rejectedRecords, 1);
    assert.strictEqual(json.inputs.works, 1);
    assert.strictEqual(json.dataQuality.errors.length, 1);

    const strictBad = spawnSync(process.execPath, [CLI, csvPath, '--format', 'json', '--strict'], { encoding: 'utf8' });
    assert.strictEqual(strictBad.status, 2, strictBad.stderr);
    assert.ok(strictBad.stdout.indexOf('"validRecords": 3') !== -1);

    const goodCsv = path.join(tmp, 'good.csv');
    fs.writeFileSync(goodCsv, [header,
      rowCsv('W01', 'R1', [4, 4, 3, 5]),
      rowCsv('W01', 'R2', [5, 4, 4, 4]),
      rowCsv('W01', 'R3', [4, 3, 3, 4])].join('\n') + '\n');
    const good = spawnSync(process.execPath, [CLI, goodCsv, '--format', 'json', '--strict'], { encoding: 'utf8' });
    assert.strictEqual(good.status, 0, good.stderr);
    const parsed = JSON.parse(good.stdout);
    assert.strictEqual(parsed.inputs.works, 1);
    assert.strictEqual(parsed.dataQuality.errors.length, 0);

    const goodJson = path.join(tmp, 'scores.json');
    fs.writeFileSync(goodJson, JSON.stringify({ reviews: [
      { workId: 'W01', reviewerId: 'R1', expression_clarity: 4, structure_completeness: 4, balance_listening: 4, completion: 4 }
    ] }));
    const jsonRun = spawnSync(process.execPath, [CLI, goodJson, '--format', 'json'], { encoding: 'utf8' });
    assert.strictEqual(jsonRun.status, 0, jsonRun.stderr);
    assert.strictEqual(JSON.parse(jsonRun.stdout).inputs.validRecords, 1);

    const badCsv = path.join(tmp, 'bad.csv');
    fs.writeFileSync(badCsv, 'foo,bar\n1,2\n');
    const noValid = spawnSync(process.execPath, [CLI, badCsv], { encoding: 'utf8' });
    assert.strictEqual(noValid.status, 1);

    const noArgs = spawnSync(process.execPath, [CLI], { encoding: 'utf8' });
    assert.strictEqual(noArgs.status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
