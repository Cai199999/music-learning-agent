/*
 * 形成性评估纯逻辑测试（Node 直接运行）
 * 用法：node prototype/assessment-test.js
 */
'use strict';

const assert = require('assert');
const A = require('./assessment.js');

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

check('起点自评：10 题按 5 维度计分并给出最低维度建议', function () {
  const responses = {};
  A.SELF_REPORT_ITEMS.forEach(function (item) { responses[item.id] = 4; });
  responses['pitch-1'] = 2;
  responses['pitch-2'] = 2;
  const result = A.scoreSelfReport(responses);
  assert.strictEqual(result.answered, 10);
  assert.strictEqual(result.totalItems, 10);
  assert.strictEqual(result.dims.pitch, 2);
  assert.strictEqual(result.dims.rhythm, 4);
  assert.strictEqual(result.lowestDim, 'pitch');
  assert.ok(result.suggestion.indexOf('哼唱') !== -1);
  assert.ok(result.overall > 2 && result.overall < 4);
  const clamped = A.scoreSelfReport({ 'pitch-1': 99, 'pitch-2': -5 });
  assert.strictEqual(clamped.dims.pitch, 3); // 99→5, -5→1 → 平均 3
});

check('CAT 作品自评：1–7 分夹取与平均分', function () {
  const result = A.scoreCatRubric({ originality: 5, craft: 7, aesthetic: 4 });
  assert.deepStrictEqual(result.scores, { originality: 5, craft: 7, aesthetic: 4 });
  assert.strictEqual(result.average, 5.33);
  const clamped = A.scoreCatRubric({ originality: 99, craft: 0, aesthetic: 'x' });
  assert.deepStrictEqual(clamped.scores, { originality: 7, craft: 1, aesthetic: 4 });
});

check('哼唱小测：完全匹配参考旋律 → 匹配率 100%、音分偏差正确', function () {
  const melody = {
    notes: A.HUM_EXPECTED_MIDI.map(function (midi, i) {
      return { start: i * 0.5, midi: midi, cents: i % 2 ? 15 : -10, confidence: 0.95 };
    })
  };
  const result = A.scoreHumTest(melody);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.matched, 6);
  assert.strictEqual(result.noteMatchRate, 1);
  assert.strictEqual(result.meanAbsCents, 12.5);
  assert.strictEqual(result.score, 5);
});

check('哼唱小测：低八度哼唱仍可匹配；空音符/无旋律给出提示', function () {
  const low = {
    notes: A.HUM_EXPECTED_MIDI.map(function (midi, i) {
      return { start: i * 0.5, midi: midi - 12, cents: 5, confidence: 0.9 };
    })
  };
  const result = A.scoreHumTest(low);
  assert.strictEqual(result.matched, 6);
  assert.strictEqual(result.octaveShift, -12);
  assert.strictEqual(result.noteMatchRate, 1);
  const empty = A.scoreHumTest({ notes: [] });
  assert.strictEqual(empty.ok, false);
  assert.strictEqual(empty.score, 0);
  assert.ok(empty.message.indexOf('没有提取到') !== -1);
});

check('节奏拍击：偏移均值/平均绝对偏移/波动与 1–5 分', function () {
  const good = A.scoreTapTest([5, -4, 8, -6, 3, -2, 6, -5], 90, 8);
  assert.strictEqual(good.ok, true);
  assert.strictEqual(good.taps, 8);
  assert.strictEqual(good.meanOffsetMs, 0.6);
  assert.ok(good.score >= 4.5, 'score=' + good.score);
  const bad = A.scoreTapTest([80, -70, 90, -60, 75, -80, 85, -65], 90, 8);
  assert.ok(bad.meanAbsOffsetMs > 70);
  assert.ok(bad.score < 3);
  const empty = A.scoreTapTest([], 90, 8);
  assert.strictEqual(empty.ok, false);
  assert.strictEqual(empty.score, 0);
  // 对象形式 {offsetMs}
  const objects = A.scoreTapTest([{ offsetMs: 10 }, { offsetMs: -10 }], 90, 8);
  assert.strictEqual(objects.taps, 2);
  assert.strictEqual(objects.meanAbsOffsetMs, 10);
});

check('形成性雷达分：融合自评/哼唱/拍击/CAT 并指出最低维度', function () {
  const assessment = {
    selfReport: { dims: { pitch: 3, rhythm: 2, harmony: 4, structure: 4, expression: 3 } },
    humTest: { ok: true, noteMatchRate: 1, score: 5 },
    tapTest: { ok: true, score: 5 },
    rubrics: [{ average: 7 }]
  };
  const radar = A.buildRadarScores(assessment);
  assert.strictEqual(radar.dims.pitch, 4); // (3+5)/2
  assert.strictEqual(radar.dims.rhythm, 3.5); // (2+5)/2
  assert.strictEqual(radar.dims.expression, 4); // (3+5)/2
  assert.strictEqual(radar.dims.harmony, 4);
  assert.ok(radar.dims.structure === 4);
  assert.ok(radar.sources.humTest && radar.sources.tapTest && radar.sources.rubric);
  const empty = A.buildRadarScores({});
  assert.strictEqual(empty.dims.pitch, 3);
  assert.strictEqual(empty.lowestDim, 'pitch');
});

check('4EX 阶段推断：探索→练习→实验→展示', function () {
  assert.strictEqual(A.deriveFourExStage({}).stage, 'explore');
  assert.strictEqual(A.deriveFourExStage({ hasRoute: true }).stage, 'practice');
  assert.strictEqual(A.deriveFourExStage({ hasRoute: true, hasProjectWork: true }).stage, 'experiment');
  assert.strictEqual(A.deriveFourExStage({ hasProjectWork: true, hasExhibition: true }).stage, 'exhibition');
  assert.strictEqual(A.STAGE_DEFS.length, 4);
});

check('听辨小测题库：覆盖音程/三和弦/音阶，答案在选项中且关联 Layer A 资产', function () {
  const bank = A.EAR_TRAIN_BANK;
  assert.ok(bank.length >= 7);
  const categories = {};
  bank.forEach(function (q) {
    categories[q.category] = true;
    assert.ok(q.id && q.prompt && q.assetId);
    assert.ok(Array.isArray(q.choices) && q.choices.length >= 2);
    assert.ok(q.choices.some(function (c) { return c.id === q.answer; }), q.id + ' 答案不在选项中');
    assert.strictEqual(A.getEarQuestion(q.id).id, q.id);
  });
  ['interval', 'triad', 'scale'].forEach(function (c) { assert.ok(categories[c], '缺少类别 ' + c); });
  // 资产 id 必须在 manifest.js 中存在
  const manifest = require('../prototype/assets/manifest.js');
  const assetIds = manifest.assets.map(function (a) { return a.id; });
  bank.forEach(function (q) { assert.ok(assetIds.indexOf(q.assetId) !== -1, '未知资产 ' + q.assetId); });
});

check('听辨小测：随机抽题避免连续同题，判分与汇总正确', function () {
  const q1 = A.pickEarQuestion(null, function () { return 0; });
  assert.strictEqual(q1.id, A.EAR_TRAIN_BANK[0].id);
  const q2 = A.pickEarQuestion(q1.id, function () { return 0; });
  assert.notStrictEqual(q2.id, q1.id);
  for (let i = 0; i < 20; i += 1) {
    const q = A.pickEarQuestion('interval-major-third', function () { return (i % 10) / 10; });
    assert.notStrictEqual(q.id, 'interval-major-third');
  }
  const right = A.scoreEarAnswer(q1, q1.answer);
  assert.strictEqual(right.correct, true);
  assert.strictEqual(right.expected, q1.answer);
  const wrong = A.scoreEarAnswer(q1, 'not-the-answer');
  assert.strictEqual(wrong.correct, false);
  const summary = A.summarizeEarTest({
    attempts: 5,
    correct: 4,
    byCategory: {
      interval: { attempts: 3, correct: 3 },
      triad: { attempts: 2, correct: 1 }
    }
  });
  assert.strictEqual(summary.accuracy, 0.8);
  assert.strictEqual(summary.byCategory.interval.accuracy, 1);
  assert.strictEqual(summary.byCategory.triad.accuracy, 0.5);
  assert.strictEqual(A.summarizeEarTest(null).accuracy, 0);
});

check('听辨作答合并：纯函数累计 attempts/correct/byCategory/last，不修改入参', function () {
  const question = A.getEarQuestion('interval-major-third');
  const initial = { attempts: 0, correct: 0, byCategory: {}, last: null };
  const wrong = A.applyEarAnswer(initial, question, 'minor-third');
  assert.strictEqual(wrong.result.correct, false);
  assert.strictEqual(wrong.expectedLabel, '大三度');
  assert.strictEqual(wrong.chosenLabel, '小三度');
  assert.deepStrictEqual(wrong.earTest.byCategory, { interval: { attempts: 1, correct: 0 } });
  assert.strictEqual(wrong.earTest.attempts, 1);
  assert.strictEqual(wrong.earTest.correct, 0);
  assert.strictEqual(wrong.earTest.last.questionId, 'interval-major-third');
  assert.strictEqual(wrong.earTest.last.expected, 'major-third');
  // 入参未被修改
  assert.deepStrictEqual(initial, { attempts: 0, correct: 0, byCategory: {}, last: null });
  // 连续作答：上一题结果作为下一题输入
  const triad = A.getEarQuestion('arpeggio-a-minor-triad');
  const right = A.applyEarAnswer(wrong.earTest, triad, 'minor');
  assert.strictEqual(right.result.correct, true);
  assert.strictEqual(right.earTest.attempts, 2);
  assert.strictEqual(right.earTest.correct, 1);
  assert.deepStrictEqual(right.earTest.byCategory, {
    interval: { attempts: 1, correct: 0 },
    triad: { attempts: 1, correct: 1 }
  });
  const summary = A.summarizeEarTest(right.earTest);
  assert.strictEqual(summary.accuracy, 0.5);
  // 空状态/未知题不抛异常
  const empty = A.applyEarAnswer(null, null, 'x');
  assert.strictEqual(empty.result.correct, false);
  assert.strictEqual(empty.earTest.attempts, 1);
});

check('形成性雷达融合听辨小测：音程→音高、和弦/音阶→和声', function () {
  const radar = A.buildRadarScores({
    selfReport: { dims: { pitch: 2, rhythm: 3, harmony: 2, structure: 3, expression: 3 } },
    earTest: {
      attempts: 6,
      correct: 5,
      byCategory: {
        interval: { attempts: 2, correct: 2 }, // accuracy 1 → 5 分，pitch=(2+5)/2=3.5
        triad: { attempts: 2, correct: 1 },    // accuracy .5 → 2.5
        scale: { attempts: 2, correct: 2 }     // accuracy 1 → 5 → harmony=(2+3.75)/2=2.875
      }
    }
  });
  assert.strictEqual(radar.dims.pitch, 3.5);
  assert.strictEqual(radar.dims.rhythm, 3);
  assert.strictEqual(radar.dims.harmony, 2.88);
  assert.strictEqual(radar.sources.earTest, true);
  // 样本少于 2 题时不融合
  const insufficient = A.buildRadarScores({
    selfReport: { dims: { pitch: 2, rhythm: 3, harmony: 2, structure: 3, expression: 3 } },
    earTest: { attempts: 1, correct: 1, byCategory: { interval: { attempts: 1, correct: 1 } } }
  });
  assert.strictEqual(insufficient.dims.pitch, 2);
  assert.ok(!insufficient.sources.earTest);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
