/*
 * 多参与者学习效果报告汇总测试（无依赖）
 * 用法：node scripts/test-learning-report-aggregator.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const LM = require('../prototype/learning-model.js');
const DataExport = require('../prototype/data-export.js');
const Agg = require('./learning-report-aggregator.js');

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

function emptyState(participantId) {
  return {
    participantId: participantId,
    events: [],
    routes: [],
    projects: {},
    system: { completed: [], active: null },
    learning: {
      reviewRecords: {},
      quizResults: {},
      validationPapers: {
        pretest: { answers: {}, startedAt: null, submittedAt: null },
        posttest: { answers: {}, startedAt: null, submittedAt: null }
      }
    }
  };
}

function completedPaper(correctCount, startMs) {
  let paper = { answers: {}, startedAt: null, submittedAt: null };
  LM.QUIZ_QUESTIONS.forEach(function (q, i) {
    const idx = i < correctCount ? q.answerIndex : (q.answerIndex === 0 ? 1 : 0);
    const res = LM.recordValidationPaperAnswer(paper, q.id, idx, { now: startMs + i });
    paper = res.paper;
  });
  return LM.submitValidationPaper(paper, { now: startMs + 5000 }).paper;
}

function completedWorkState() {
  return {
    projects: {
      p1: {
        id: 'p1',
        title: '8 小节作品',
        bars: 8,
        tempo: 90,
        tracks: { melody: [{ bar: 0 }, { bar: 1 }, { bar: 2 }, { bar: 3 }], chords: [], bass: [] },
        lyrics: { lines: [{ id: 'l1', text: '测试歌词' }] },
        sections: [{ name: 'A', bars: 8 }],
        audioTracks: [],
        synthTracks: [{ id: 'synth-1' }],
        versions: []
      }
    },
    events: [
      { name: 'mix_diagnosis_run', seq: 1, sessionId: 's1', ts: '2026-12-10T10:00:00.000Z' },
      { name: 'project_final_wav_exported', seq: 2, sessionId: 's1', ts: '2026-12-10T10:05:00.000Z' }
    ]
  };
}

function makeReport(participantId, preCorrect, postCorrect, options) {
  const opts = options || {};
  const state = emptyState(participantId);
  state.learning.validationPapers.pretest = preCorrect === null
    ? { answers: {}, startedAt: null, submittedAt: null }
    : completedPaper(preCorrect, Date.parse('2026-12-01T09:00:00.000Z'));
  state.learning.validationPapers.posttest = postCorrect === null
    ? { answers: {}, startedAt: null, submittedAt: null }
    : completedPaper(postCorrect, Date.parse('2026-12-15T09:00:00.000Z'));
  if (opts.work) {
    const work = completedWorkState();
    state.projects = work.projects;
    state.events = work.events.slice();
  }
  const report = LM.buildLearningReport(state, { now: Date.parse(opts.generatedAt || '2026-12-16T12:00:00.000Z') });
  if (opts.masteryPercent !== undefined) {
    report.mastery = Object.assign({}, report.mastery, { percent: opts.masteryPercent });
  }
  if (opts.generatedAt) report.generatedAt = opts.generatedAt;
  return report;
}

check('配对 t 检验：均值/标准差/t/df/双侧 p 与已知值一致，异常样本安全处理', function () {
  const t = Agg.pairedTTest([10, 20, 30]);
  assert.strictEqual(t.n, 3);
  assert.strictEqual(t.meanDelta, 20);
  assert.strictEqual(t.sd, 10);
  assert.ok(Math.abs(t.t - 3.4641) < 0.001);
  assert.strictEqual(t.df, 2);
  // df=2 时双侧 p = 1 - |t| / sqrt(t^2 + 2)
  const expectedP = 1 - Math.sqrt(12) / Math.sqrt(14);
  assert.ok(Math.abs(t.pTwoSided - expectedP) < 0.0001, 'p 值不符: ' + t.pTwoSided);
  const t2 = Agg.pairedTTest([30, 0, 30]);
  assert.ok(Math.abs(t2.t - 2) < 0.001);
  assert.ok(Math.abs(t2.pTwoSided - (1 - 2 / Math.sqrt(6))) < 0.0001);
  assert.strictEqual(Agg.pairedTTest([10]).t, null);
  assert.strictEqual(Agg.pairedTTest([10]).pTwoSided, null);
  assert.strictEqual(Agg.pairedTTest([0, 0, 0]).pTwoSided, 1);
  assert.strictEqual(Agg.pairedTTest([5, 5]).pTwoSided, null);
  assert.ok(Agg.pairedTTest([5, 5]).note.length > 0);
});

check('报告解析：学习效果报告与完整数据导出均可识别，损坏/未知结构给出明确错误', function () {
  const report = makeReport('U01', 18, 27, { work: true, masteryPercent: 60 });
  const parsedReport = Agg.extractReport({ fileName: 'learning-report-U01.json', raw: report }, { index: 0 });
  assert.strictEqual(parsedReport.ok, true);
  assert.strictEqual(parsedReport.sourceType, 'report');
  assert.strictEqual(parsedReport.participantId, 'U01');
  assert.strictEqual(parsedReport.warnings.length, 0);

  const state = emptyState('U02');
  state.learning.validationPapers.pretest = completedPaper(15, Date.parse('2026-12-01T09:00:00.000Z'));
  state.learning.validationPapers.posttest = completedPaper(24, Date.parse('2026-12-15T09:00:00.000Z'));
  const exportRaw = DataExport.buildUserDataExport(state, { exportedAt: '2026-12-16T08:00:00.000Z' });
  const parsedExport = Agg.extractReport({ fileName: 'music-learning-data-U02.json', raw: exportRaw }, { index: 1, now: Date.parse('2026-12-17T00:00:00.000Z') });
  assert.strictEqual(parsedExport.ok, true);
  assert.strictEqual(parsedExport.sourceType, 'data-export');
  assert.strictEqual(parsedExport.participantId, 'U02');
  assert.strictEqual(parsedExport.generatedAt, '2026-12-16T08:00:00.000Z');
  assert.strictEqual(parsedExport.report.validation.pretest.correct, 15);
  assert.strictEqual(parsedExport.report.validation.posttest.correct, 24);
  assert.ok(parsedExport.warnings.some(function (w) { return w.code === 'converted_from_data_export'; }));

  const badJson = Agg.extractReport({ fileName: 'broken.json', error: 'Unexpected token' }, {});
  assert.strictEqual(badJson.ok, false);
  assert.ok(badJson.error.indexOf('Unexpected token') !== -1);
  assert.strictEqual(Agg.extractReport({ fileName: 'x.json', raw: { foo: 1 } }, {}).ok, false);
  assert.strictEqual(Agg.extractReport({ fileName: 'x.json', raw: 'not json' }, {}).ok, false);

  const v1 = makeReport('U03', null, null);
  v1.schemaVersion = 1;
  delete v1.validation;
  const parsedV1 = Agg.extractReport({ fileName: 'learning-report-U03.json', raw: v1 }, {});
  assert.strictEqual(parsedV1.ok, true);
  assert.ok(parsedV1.warnings.some(function (w) { return w.code === 'missing_validation_section'; }));

  const noPid = makeReport(null, 12, 18);
  const parsedNoPid = Agg.extractReport({ fileName: 'learning-report-local.json', raw: noPid }, { index: 4 });
  assert.strictEqual(parsedNoPid.ok, true);
  assert.strictEqual(parsedNoPid.participantId, 'unassigned-5');
  assert.ok(parsedNoPid.warnings.some(function (w) { return w.code === 'missing_participant_id'; }));
});

check('汇总多参与者：去重取最新、配对指标/逐题/分阶段/作品与警告正确', function () {
  const oldDup = makeReport('U01', 12, 18, { generatedAt: '2026-12-10T08:00:00.000Z', masteryPercent: 20 });
  const latest = makeReport('U01', 18, 27, { generatedAt: '2026-12-16T08:00:00.000Z', work: true, masteryPercent: 60 });
  const u02 = makeReport('U02', 15, 15, { generatedAt: '2026-12-16T09:00:00.000Z', masteryPercent: 40 });
  const u03 = makeReport('U03', 12, 21, { generatedAt: '2026-12-16T10:00:00.000Z', work: true, masteryPercent: 55 });
  const unpaired = makeReport('U04', 9, null, { generatedAt: '2026-12-16T11:00:00.000Z' });
  const entries = [
    { fileName: 'learning-report-U01-old.json', raw: oldDup },
    { fileName: 'learning-report-U01.json', raw: latest },
    { fileName: 'learning-report-U02.json', raw: u02 },
    { fileName: 'learning-report-U03.json', raw: u03 },
    { fileName: 'learning-report-U04.json', raw: unpaired },
    { fileName: 'broken.json', error: 'JSON parse error' }
  ];
  const result = Agg.aggregateLearningReports(entries, { generatedAt: '2026-12-17T00:00:00.000Z' });
  assert.strictEqual(result.schemaVersion, 1);
  assert.strictEqual(result.generatedAt, '2026-12-17T00:00:00.000Z');
  assert.strictEqual(result.inputs.fileCount, 6);
  assert.strictEqual(result.inputs.acceptedFiles, 4);
  assert.strictEqual(result.inputs.rejectedFiles, 1);
  assert.strictEqual(result.inputs.participants, 4);
  assert.strictEqual(result.dataQuality.errors.length, 1);
  assert.strictEqual(result.dataQuality.errors[0].file, 'broken.json');
  assert.ok(result.dataQuality.warnings.some(function (w) { return w.code === 'duplicate_participant' && w.participantId === 'U01' && w.file === 'learning-report-U01.json' && w.ignoredFile === 'learning-report-U01-old.json'; }));
  assert.ok(result.dataQuality.warnings.some(function (w) { return w.code === 'sample_below_recommended_min'; }));

  // 去重后 U01 用最新报告（18/30=60%, 27/30=90%）
  const u01 = result.participants.filter(function (p) { return p.participantId === 'U01'; })[0];
  assert.strictEqual(u01.validation.pretestAccuracyPercent, 60);
  assert.strictEqual(u01.validation.posttestAccuracyPercent, 90);
  assert.strictEqual(u01.validation.deltaAccuracyPercent, 30);
  assert.strictEqual(u01.work.completed, true);
  assert.strictEqual(u01.work.criteria.hasFinalWav, true);

  const val = result.aggregate.validation;
  assert.strictEqual(val.pretestSubmitted, 4);
  assert.strictEqual(val.posttestSubmitted, 3);
  assert.strictEqual(val.pairedComplete, 3);
  assert.deepStrictEqual(val.unpairedParticipantIds, ['U04']);
  assert.strictEqual(val.pretestSubmittedMeanAccuracyPercent, 45); // (60+50+40+30)/4
  assert.strictEqual(val.posttestSubmittedMeanAccuracyPercent, 70); // (90+50+70)/3
  assert.strictEqual(val.paired.meanDeltaAccuracyPercent, 20);
  assert.strictEqual(val.paired.medianDeltaAccuracyPercent, 30);
  assert.strictEqual(val.paired.improvedAtLeast20ppCount, 2);
  assert.strictEqual(val.paired.improvedAtLeast20ppPercent, 66.7);
  assert.strictEqual(val.paired.posttestAtLeast80Count, 1);
  assert.strictEqual(val.paired.pairedTTest.n, 3);
  assert.strictEqual(val.paired.pairedTTest.df, 2);
  assert.ok(Math.abs(val.paired.pairedTTest.t - 2) < 0.001);
  assert.ok(Math.abs(val.paired.pairedTTest.pTwoSided - (1 - 2 / Math.sqrt(6))) < 0.001);
  assert.strictEqual(val.paired.individuals.length, 3);
  assert.strictEqual(val.byStage.songwriting.n, 3);
  assert.ok(val.byStage.songwriting.meanDeltaAccuracyPercent > 0);
  assert.strictEqual(val.byQuestion.length, 30, '两卷都交卷且有 items 时应汇总逐题正确率');
  assert.ok(val.byQuestion.every(function (q) { return q.n === 3; }));
  assert.strictEqual(val.byQuestion[15].pretestCorrectRatePercent, 33.3); // 第 16 题：仅 U01 前测答对

  assert.strictEqual(result.aggregate.mastery.meanPercent, 38.75); // (60+40+55+0)/4
  assert.strictEqual(result.aggregate.mastery.atLeast50Count, 2);
  assert.strictEqual(result.aggregate.mastery.atLeast50Percent, 50);
  assert.strictEqual(result.aggregate.work.completedCount, 2);
  assert.strictEqual(result.aggregate.work.completedRatePercent, 50);
  assert.strictEqual(result.aggregate.work.workStages['draft-8'].count, 2);
  assert.strictEqual(result.aggregate.work.workStages['full-song'].count, 0);
  assert.strictEqual(result.successCriteria.workCompletedRateAtLeast70.met, false);
  assert.strictEqual(result.successCriteria.masteryAtLeast50RateAtLeast60.met, false);
  assert.strictEqual(result.successCriteria.accuracyImproved20ppOrPosttest80.met, true);
  assert.strictEqual(result.dataQuality.limitations.length >= 3, true);
});

check('成功标准判定与 Markdown 渲染：达标样本全部通过并含明细章节', function () {
  const entries = [];
  const preList = [18, 15, 18, 12, 15, 18];
  const postList = [27, 24, 27, 24, 24, 27];
  for (let i = 0; i < 6; i += 1) {
    entries.push({
      fileName: 'learning-report-U0' + (i + 1) + '.json',
      raw: makeReport('U0' + (i + 1), preList[i], postList[i], { work: true, masteryPercent: 65 })
    });
  }
  const result = Agg.aggregateLearningReports(entries, { generatedAt: '2026-12-17T01:00:00.000Z' });
  assert.strictEqual(result.inputs.participants, 6);
  assert.ok(!result.dataQuality.warnings.some(function (w) { return w.code === 'sample_below_recommended_min'; }));
  assert.strictEqual(result.successCriteria.accuracyImproved20ppOrPosttest80.met, true);
  assert.strictEqual(result.successCriteria.workCompletedRateAtLeast70.met, true);
  assert.strictEqual(result.successCriteria.masteryAtLeast50RateAtLeast60.met, true);
  const md = Agg.renderMarkdown(result);
  assert.ok(md.indexOf('# 系统学习效果验证汇总报告') === 0);
  assert.ok(md.indexOf('前后测独立卷（固定 30 题）') !== -1);
  assert.ok(md.indexOf('分阶段正确率') !== -1);
  assert.ok(md.indexOf('逐题正确率') !== -1);
  assert.ok(md.indexOf('参与者个体值') !== -1);
  assert.ok(md.indexOf('数据质量与局限') !== -1);
  assert.ok(md.indexOf('| U01 |') !== -1);
  assert.ok(md.indexOf('通过') !== -1);
});

check('CLI：目录扫描、--out 写出 JSON/Markdown、--strict 与损坏文件的退出码', function () {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'music-learning-agg-'));
  try {
    const inputDir = path.join(tmp, 'in');
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(inputDir, { recursive: true });
    fs.writeFileSync(path.join(inputDir, 'learning-report-U01.json'), JSON.stringify(makeReport('U01', 18, 27, { work: true, masteryPercent: 60 })));
    fs.writeFileSync(path.join(inputDir, 'learning-report-U02.json'), JSON.stringify(makeReport('U02', 15, 24, { work: true, masteryPercent: 60 })));
    const CLI = path.join(__dirname, 'aggregate-learning-reports.js');
    const bad = spawnSync(process.execPath, [CLI, inputDir, '--out', outDir], { encoding: 'utf8' });
    assert.strictEqual(bad.status, 0, bad.stderr);
    assert.ok(fs.existsSync(path.join(outDir, 'learning-validation-aggregate.json')));
    assert.ok(fs.existsSync(path.join(outDir, 'learning-validation-report-v1.md')));
    const written = JSON.parse(fs.readFileSync(path.join(outDir, 'learning-validation-aggregate.json'), 'utf8'));
    assert.strictEqual(written.inputs.participants, 2);
    assert.strictEqual(written.aggregate.validation.pairedComplete, 2);
    const md = fs.readFileSync(path.join(outDir, 'learning-validation-report-v1.md'), 'utf8');
    assert.ok(md.indexOf('U01') !== -1 && md.indexOf('U02') !== -1);

    fs.writeFileSync(path.join(inputDir, 'broken.json'), '{oops');
    const strict = spawnSync(process.execPath, [CLI, inputDir, '--format', 'json', '--strict'], { encoding: 'utf8' });
    assert.strictEqual(strict.status, 2, strict.stderr);
    assert.ok(strict.stdout.indexOf('"rejectedFiles": 1') !== -1);
    const nonStrict = spawnSync(process.execPath, [CLI, inputDir, '--format', 'json'], { encoding: 'utf8' });
    assert.strictEqual(nonStrict.status, 0, nonStrict.stderr);
    const jsonOut = JSON.parse(nonStrict.stdout);
    assert.strictEqual(jsonOut.inputs.participants, 2);
    assert.strictEqual(jsonOut.inputs.rejectedFiles, 1);

    const empty = spawnSync(process.execPath, [CLI, path.join(tmp, 'nope')], { encoding: 'utf8' });
    assert.strictEqual(empty.status, 1);
    const noInput = spawnSync(process.execPath, [CLI], { encoding: 'utf8' });
    assert.strictEqual(noInput.status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
