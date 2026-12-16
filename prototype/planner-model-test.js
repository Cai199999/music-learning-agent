/*
 * 路线规划纯逻辑测试（无依赖）
 * 用法：node prototype/planner-model-test.js
 */
'use strict';

const assert = require('assert');
const PM = require('./planner-model.js');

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

check('案例查找：按 id 命中，空/非法输入安全返回 null', function () {
  const cases = [{ id: 'sunny', title: '晴天' }, { id: 'love-song', title: 'Love Song' }];
  assert.strictEqual(PM.findCase(cases, 'love-song').title, 'Love Song');
  assert.strictEqual(PM.findCase(cases, 'missing'), null);
  assert.strictEqual(PM.findCase(cases, ''), null);
  assert.strictEqual(PM.findCase(null, 'sunny'), null);
  assert.strictEqual(PM.findCase({}, 'sunny'), null);
});

check('选择意图优先级：显式参数 > planner.selectedIntents > audioSelectedIntents，返回副本', function () {
  const planner = { selectedIntents: ['warm'], audioSelectedIntents: ['hope'] };
  assert.deepStrictEqual(PM.resolveSelectedIntents(['apology'], planner), ['apology']);
  assert.deepStrictEqual(PM.resolveSelectedIntents([], planner), ['warm']);
  assert.deepStrictEqual(PM.resolveSelectedIntents(null, { selectedIntents: [], audioSelectedIntents: ['hope'] }), ['hope']);
  assert.deepStrictEqual(PM.resolveSelectedIntents(null, {}), []);
  const source = ['warm'];
  const out = PM.resolveSelectedIntents(source, {});
  out.push('x');
  assert.deepStrictEqual(source, ['warm']);
});

check('唯一技法：跨课程按首次出现去重并保持顺序，空路线安全', function () {
  const t1 = { id: 'space', name: '留白' };
  const t2 = { id: 'descending', name: '下行' };
  const t3 = { id: 'warm', name: '暖音色' };
  const route = {
    lessons: [
      { techniques: [t1, t2] },
      { techniques: [t2, t3, t1] },
      { techniques: [] }
    ]
  };
  assert.deepStrictEqual(PM.uniqueTechniques(route), [t1, t2, t3]);
  assert.deepStrictEqual(PM.uniqueTechniques(null), []);
  assert.deepStrictEqual(PM.uniqueTechniques({ lessons: [{ techniques: [null, t1, null] }] }), [t1]);
});

check('案例路线输入：默认水平/目标与案例意图回退，显式意图优先', function () {
  const caseData = {
    id: 'borrowed-case',
    title: 'Love Song',
    source: 'B站讲解',
    sourceUrl: 'https://example.com/bv',
    inputText: '借一点和弦',
    intents: ['apology', 'warm'],
    techniques: ['borrowedChord', 'descending'],
    expression: '温柔里带一点无奈',
    keyPoints: ['♭VI', '♭III'],
    practiceGoal: '给 8 小节加一次转弯',
    productionNote: '注意贝斯',
    progressionTemplate: 'borrowed-cmajor'
  };
  const input = PM.buildCaseRouteInput({}, caseData, []);
  assert.strictEqual(input.mode, 'case');
  assert.strictEqual(input.text, '借一点和弦');
  assert.strictEqual(input.level, '完全零基础');
  assert.strictEqual(input.target, '8 小节草稿');
  assert.deepStrictEqual(input.selectedIntents, ['apology', 'warm']);
  assert.deepStrictEqual(input.extraTechniques, ['borrowedChord', 'descending']);
  assert.strictEqual(input.caseMeta.id, 'borrowed-case');
  assert.strictEqual(input.caseMeta.progressionTemplate, 'borrowed-cmajor');
  assert.strictEqual(input.caseMeta.sampleAudio, null);
  assert.strictEqual(input.caseMeta.key, null);
  const custom = PM.buildCaseRouteInput({ level: '有一些基础', target: '16 小节' }, caseData, ['hope']);
  assert.strictEqual(custom.level, '有一些基础');
  assert.strictEqual(custom.target, '16 小节');
  assert.deepStrictEqual(custom.selectedIntents, ['hope']);
  assert.ok(custom.selectedIntents !== caseData.intents);
});

check('音频路线输入：保留路线 id/时间、裁剪文本、技法与候选摘要映射正确', function () {
  const planner = {
    route: { id: 'r-old', createdAt: '2026-12-15T00:00:00.000Z' },
    text: '  温柔但有点累  ',
    level: '完全零基础',
    target: '8 小节草稿',
    audioSelectedIntents: ['warm'],
    audioAnalysis: {
      expression: { candidates: [{ key: 'warm', score: 40 }, { key: 'apology', score: 30 }] },
      techniques: [
        { id: 'contrast', name: '二段式反差' },
        { id: 'warm', name: '暖音色' },
        { id: 'layer', name: '逐层加入' },
        { id: 'softTimbre', name: '柔和音色' },
        { id: 'descending', name: '下行旋律' }
      ]
    }
  };
  const summary = { fileName: 'demo.wav', bpm: 100 };
  const input = PM.buildAudioRouteInput(planner, [], summary);
  assert.strictEqual(input.id, 'r-old');
  assert.strictEqual(input.createdAt, '2026-12-15T00:00:00.000Z');
  assert.strictEqual(input.mode, 'audio');
  assert.strictEqual(input.text, '温柔但有点累');
  assert.deepStrictEqual(input.selectedIntents, ['warm']);
  assert.deepStrictEqual(input.audioCandidates, planner.audioAnalysis.expression.candidates);
  assert.deepStrictEqual(input.audioTechniques, ['contrast', 'warm', 'layer', 'softTimbre', 'descending']);
  assert.deepStrictEqual(input.audioKeywords, ['二段式反差', '暖音色', '逐层加入', '柔和音色']);
  assert.deepStrictEqual(input.audioSummary, summary);
  // 无已有路线 / 缺字段时不抛异常
  const sparse = PM.buildAudioRouteInput({ audioAnalysis: {} }, ['hope'], null);
  assert.strictEqual(sparse.id, undefined);
  assert.strictEqual(sparse.text, '');
  assert.deepStrictEqual(sparse.selectedIntents, ['hope']);
  assert.deepStrictEqual(sparse.audioTechniques, []);
  assert.deepStrictEqual(sparse.audioCandidates, []);
});

check('保存路线到状态：补 progress、按 id 去重、重置规划器字段', function () {
  const state = { routes: [], planner: { route: { id: 'r1' }, step: 3, mode: 'express', text: 'hello' } };
  const route = { id: 'r1', title: '路线 1' };
  PM.saveRouteToState(state, route);
  assert.strictEqual(state.routes.length, 1);
  assert.deepStrictEqual(route.progress, { completed: [], active: null });
  assert.deepStrictEqual(state.planner, { route: null, step: 1, mode: null, text: '' });
  // 再次保存同一 id 不重复追加，已有 progress 保留
  route.progress.completed.push('space');
  PM.saveRouteToState(state, route);
  assert.strictEqual(state.routes.length, 1);
  assert.deepStrictEqual(state.routes[0].progress.completed, ['space']);
  // 空状态安全
  const fresh = PM.saveRouteToState({}, { id: 'r2' });
  assert.strictEqual(fresh.routes.length, 1);
  assert.deepStrictEqual(fresh.planner, { route: null, step: 1, mode: null, text: '' });
  assert.deepStrictEqual(PM.saveRouteToState(null, null), {}); // 空状态/空路线安全返回
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
