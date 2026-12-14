/*
 * 从灵感到学习规划 · 纯逻辑测试
 * 运行：node prototype/journey-test.js
 */
'use strict';

const assert = require('assert');
const J = require('./journey-logic.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (err) {
    console.error('  ✗ ' + name);
    console.error('    ' + err.message);
    process.exitCode = 1;
  }
}

const lonelyCapture = {
  text: '凌晨下班回家，路灯把影子拉得很长。我想做一首孤独但不悲伤的歌，像在夜里慢慢走。',
  scene: '凌晨回家',
  feelings: ['孤独', '平静'],
  styles: ['氛围电子', '低保真'],
  level: '完全零基础'
};

const tenseCapture = {
  text: '门还没开，心跳很快。我想做一段绷紧的、不解决的音乐。',
  scene: '门口',
  feelings: ['紧张'],
  styles: ['电子'],
  level: '完全零基础'
};

console.log('\n[1] 灵感 → 分析');

const lonely = J.analyzeInspiration(lonelyCapture);
const tense = J.analyzeInspiration(tenseCapture);

test('孤独与紧张得到不同的音乐方向', function () {
  assert.strictEqual(lonely.toneKey, '孤独');
  assert.strictEqual(tense.toneKey, '紧张');
  assert.notStrictEqual(lonely.direction.tempoText, tense.direction.tempoText);
  assert.notStrictEqual(lonely.direction.scaleText, tense.direction.scaleText);
});

test('关键词能从文本里读出来', function () {
  assert.ok(lonely.keywords.length >= 3);
  assert.ok(lonely.keywords.includes('路灯') || lonely.keywords.includes('影子') || lonely.keywords.includes('夜'));
});

test('紧张需要节奏能力，孤独更需要留白', function () {
  const lonelyIds = lonely.skillNeeds.map(function (s) { return s.id; });
  const tenseIds = tense.skillNeeds.map(function (s) { return s.id; });
  assert.ok(lonelyIds.includes('space'));
  assert.ok(tenseIds.includes('rhythm'));
});

test('水平会改变能力状态', function () {
  const beginner = J.analyzeInspiration(Object.assign({}, lonelyCapture, { level: '完全零基础' }));
  const pro = J.analyzeInspiration(Object.assign({}, lonelyCapture, { level: '能独立做歌' }));
  const beginnerParams = beginner.skillNeeds.filter(function (s) { return s.id === 'emotionParams'; })[0];
  const proParams = pro.skillNeeds.filter(function (s) { return s.id === 'emotionParams'; })[0];
  assert.strictEqual(beginnerParams.status, '必学');
  assert.strictEqual(proParams.status, '已具备');
});

console.log('\n[2] 分析 → 学习规划');

const lonelyPlan = J.buildLearningPlan(lonely, lonelyCapture);
const tensePlan = J.buildLearningPlan(tense, tenseCapture);

test('规划有 4 个阶段、8 节课', function () {
  assert.strictEqual(lonelyPlan.stages.length, 4);
  assert.strictEqual(lonelyPlan.lessons.length, 8);
  assert.ok(lonelyPlan.totalMinutes > 30);
});

test('零基础从“把感受翻译成参数”开始', function () {
  assert.strictEqual(lonelyPlan.lessons[0].id, 'emotion-map');
  assert.strictEqual(lonelyPlan.startLessonId, 'emotion-map');
});

test('紧张的规划包含节奏课', function () {
  const ids = tensePlan.lessons.map(function (l) { return l.id; });
  assert.ok(ids.includes('rhythm'));
});

test('课程带有阶段、时长与产出', function () {
  const lesson = lonelyPlan.lessons[0];
  assert.ok(lesson.stageTitle);
  assert.ok(lesson.duration);
  assert.ok(lesson.outcome);
  assert.ok(lesson.why.includes('孤独'));
});

console.log('\n[3] 选择与反馈');

const minorOptions = J.getChoiceOptions('minor-color', lonely);

test('小调课有 3 个调式选项', function () {
  assert.strictEqual(minorOptions.length, 3);
  assert.ok(minorOptions.map(function (o) { return o.id; }).includes('A minor'));
});

test('A 小调适合孤独，C 大调不适合', function () {
  assert.strictEqual(J.evaluateChoice('minor-color', 'A minor', lonely).fits, true);
  assert.strictEqual(J.evaluateChoice('minor-color', 'C major', lonely).fits, false);
});

test('切分适合紧张，不适合平静', function () {
  assert.strictEqual(J.evaluateChoice('rhythm', 'syncopated', tense).fits, true);
  const calm = J.analyzeInspiration({ scene: '水面', feelings: ['平静'], styles: ['氛围'], level: '完全零基础' });
  assert.strictEqual(J.evaluateChoice('rhythm', 'syncopated', calm).fits, false);
});

test('参数反馈能指出太快、太满、太干', function () {
  const bad = J.evaluateParams({ tempo: 102, scale: 'C major', density: 6, space: 0.05, bassLevel: 0.5 }, lonely);
  const text = bad.messages.join(' ');
  assert.ok(text.includes('速度有点偏'));
  assert.ok(text.includes('大调偏亮'));
  assert.ok(text.includes('音符有点多'));
  assert.ok(text.includes('空间有点干'));
  assert.ok(bad.score < 3);
});

test('贴近意图的参数得到更高分', function () {
  const good = J.evaluateParams({ tempo: 72, scale: 'A minor', density: 2, space: 0.34, bassLevel: 0.55 }, lonely);
  assert.ok(good.score >= 2);
});

console.log('\n[4] 动机检查');

test('少于 3 个音会被要求先写动机', function () {
  const r = J.evaluateMotif([{ bar: 0, step: 0, pitch: 69 }], lonely);
  assert.strictEqual(r.ok, false);
  assert.ok(r.messages[0].includes('先写 3 个音'));
});

test('只有第一小节时会被要求重复', function () {
  const r = J.evaluateMotif([
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 72 },
    { bar: 0, step: 4, pitch: 71 }
  ], lonely);
  assert.strictEqual(r.ok, false);
  assert.ok(r.messages.join(' ').includes('还没回来'));
});

test('重复到第 3 小节后动机成立', function () {
  const notes = [
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 72 },
    { bar: 0, step: 4, pitch: 71 },
    { bar: 2, step: 0, pitch: 69 },
    { bar: 2, step: 2, pitch: 72 },
    { bar: 2, step: 4, pitch: 71 }
  ];
  const r = J.evaluateMotif(notes, lonely);
  assert.strictEqual(r.ok, true);
  assert.ok(r.messages.join(' ').includes('有重复'));
});

console.log('\n[5] 音频配置');

test('参数课生成 4 小节，密度控制音符数', function () {
  const loop = J.buildParamsLoop({ tempo: 72, scale: 'A minor', density: 3, space: 0.34 }, lonely);
  assert.strictEqual(loop.bars, 4);
  assert.strictEqual(loop.chords.length, 4);
  assert.strictEqual(loop.melody.length, 12);
});

test('结构课生成 8 小节', function () {
  const loop = J.buildChoiceLoop('structure', 'AABA', lonely);
  assert.strictEqual(loop.bars, 8);
  assert.ok(loop.melody.length >= 8);
});

test('动机课生成 4 小节配置', function () {
  const notes = [{ bar: 0, step: 0, pitch: 69 }];
  const loop = J.buildMotifLoop(notes, lonely);
  assert.strictEqual(loop.bars, 4);
  assert.strictEqual(loop.melody.length, 1);
});

console.log('\n通过 ' + passed + ' 项测试。\n');
