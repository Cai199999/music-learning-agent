/*
 * 状态模型测试（无依赖）
 * 用法：node prototype/state-model-test.js
 */
'use strict';

const assert = require('assert');
const SM = require('./state-model.js');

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

check('默认状态包含完整结构、当前 schemaVersion 与独立引用', function () {
  const a = SM.createDefaultState();
  const b = SM.createDefaultState();
  assert.strictEqual(a.schemaVersion, 2);
  assert.strictEqual(a.view, 'center');
  assert.deepStrictEqual(a.system, { completed: [], active: null });
  assert.deepStrictEqual(a.assessment.earTest, { attempts: 0, correct: 0, byCategory: {}, last: null });
  assert.strictEqual(a.planner.level, '完全零基础');
  assert.strictEqual(a.planner.routeSource, 'text');
  assert.ok(/^sess-/.test(a.sessionId));
  assert.notStrictEqual(a.sessionId, b.sessionId);
  a.routes.push('x');
  assert.deepStrictEqual(b.routes, []);
  a.assessment.rubrics.push(1);
  assert.deepStrictEqual(b.assessment.rubrics, []);
});

check('normalizeState：空值/非法输入返回默认状态', function () {
  const nullState = SM.normalizeState(null);
  assert.strictEqual(nullState.view, 'center');
  assert.strictEqual(nullState.schemaVersion, 2);
  assert.deepStrictEqual(SM.normalizeState('bad').events, []);
  assert.deepStrictEqual(SM.normalizeState([]).projects, {});
});

check('normalizeState：保留路线/工程/展示等数据并恢复 schemaVersion', function () {
  const saved = {
    view: 'personal',
    routes: [{ id: 'r1' }],
    works: [{ id: 'w1' }],
    feedback: [{ id: 'f1' }],
    projects: { p1: { title: '草稿' } },
    showcase: { versionId: 'v1' },
    participantId: 'U1',
    sessionId: 'sess-legacy',
    activeRouteId: 'r1',
    activeLessonId: 'motif',
    system: { completed: ['space'], active: 'motif' },
    schemaVersion: 1
  };
  const state = SM.normalizeState(saved, { schemaVersion: 3 });
  assert.strictEqual(state.schemaVersion, 3);
  assert.strictEqual(state.view, 'personal');
  assert.strictEqual(state.routes[0].id, 'r1');
  assert.deepStrictEqual(state.projects, { p1: { title: '草稿' } });
  assert.deepStrictEqual(state.showcase, { versionId: 'v1' });
  assert.strictEqual(state.participantId, 'U1');
  assert.strictEqual(state.sessionId, 'sess-legacy');
  assert.deepStrictEqual(state.system, { completed: ['space'], active: 'motif' });
});

check('normalizeState：清理刷新后不可恢复的音频临时字段，并转换音频路线来源', function () {
  const state = SM.normalizeState({
    planner: {
      step: 3,
      fileName: 'demo.wav',
      audioUrl: 'blob:http://x/1',
      audioBlobKey: 'planner-abc-123',
      audioAnalysis: { huge: true },
      audioAnalyzing: true,
      audioError: 'old error',
      audioSelectedIntents: ['warm'],
      routeSource: 'audio',
      route: { mode: 'audio', title: '音频路线' }
    }
  });
  assert.strictEqual(state.planner.step, 3);
  assert.strictEqual(state.planner.fileName, 'demo.wav');
  assert.strictEqual(state.planner.audioUrl, '');
  assert.strictEqual(state.planner.audioBlobKey, 'planner-abc-123');
  assert.strictEqual(SM.normalizeState({ planner: { audioBlobKey: 123 } }).planner.audioBlobKey, '');
  assert.strictEqual(state.planner.audioAnalysis, null);
  assert.strictEqual(state.planner.audioAnalyzing, false);
  assert.strictEqual(state.planner.audioError, '');
  assert.deepStrictEqual(state.planner.audioSelectedIntents, []);
  assert.strictEqual(state.planner.routeSource, 'text');
  assert.deepStrictEqual(state.planner.route, { mode: 'audio', title: '音频路线' });
  // 文本路线不被修改
  const textRoute = SM.normalizeState({ planner: { routeSource: 'case', route: { mode: 'case' } } });
  assert.strictEqual(textRoute.planner.routeSource, 'case');
  // 缺失的 planner 字段回填默认值
  const partial = SM.normalizeState({ planner: { text: 'hi' } });
  assert.strictEqual(partial.planner.level, '完全零基础');
  assert.strictEqual(partial.planner.target, '8 小节草稿');
});

check('normalizeState：事件裁剪到最近 1000 条，嵌套评估/探索结构自动修复', function () {
  const events = [];
  for (let i = 0; i < 1200; i += 1) events.push({ id: 'e' + i, seq: i + 1 });
  const state = SM.normalizeState({
    events: events,
    assessment: {
      rubrics: 'bad',
      history: null,
      earTest: null
    },
    exploration: { notes: 'bad' },
    practice: { text: 'old' },
    participantId: 123
  });
  assert.strictEqual(state.events.length, 1000);
  assert.strictEqual(state.events[0].seq, 201);
  assert.strictEqual(state.events[999].seq, 1200);
  assert.strictEqual(state.eventSeq, 1000); // 无 eventSeq 时按裁剪后事件数兜底
  assert.deepStrictEqual(state.assessment.rubrics, []);
  assert.deepStrictEqual(state.assessment.history, []);
  assert.deepStrictEqual(state.assessment.earTest, { attempts: 0, correct: 0, byCategory: {}, last: null });
  // 已有 earTest 但缺 byCategory 时补齐
  const ear = SM.normalizeState({ assessment: { earTest: { attempts: 3, correct: 2 } } });
  assert.deepStrictEqual(ear.assessment.earTest, { attempts: 3, correct: 2, byCategory: {}, last: null });
  assert.deepStrictEqual(state.exploration, { notes: [] });
  assert.strictEqual(state.practice.text, 'old');
  assert.strictEqual(state.practice.choice, null);
  assert.strictEqual(state.participantId, '');
  // eventSeq 缺失时用事件数兜底
  assert.strictEqual(SM.normalizeState({ events: [{ id: 'a' }, { id: 'b' }] }).eventSeq, 2);
});

check('planner：音频模型分析中状态与手动速度覆盖字段默认存在，刷新后清除分析中状态', function () {
  const def = SM.createDefaultState();
  assert.strictEqual(def.planner.audioModelAnalyzing, false);
  assert.strictEqual(def.planner.transcriptionTempoOverride, null);
  assert.strictEqual(def.planner.transcriptionMode, 'guided');
  assert.deepStrictEqual(def.planner.guidedDecisions, {});
  assert.strictEqual(def.planner.agentQuery, '');
  assert.strictEqual(def.planner.agentRun, null);
  assert.strictEqual(def.planner.agentLoading, false);
  const restored = SM.normalizeState({
    planner: {
      audioModelAnalyzing: true, agentLoading: true, transcriptionTempoOverride: 88, transcriptionDraft: { summary: 'old' },
      transcriptionMode: 'quick', guidedBar: 3, guidedGuesses: { 0: 'C' }, guidedRevealedBars: { 0: true }, guidedDecisions: { 0: { status: 'confirmed' } }
    }
  });
  assert.strictEqual(restored.planner.audioModelAnalyzing, false);
  // 音频分析结果刷新后清空，依赖它的扒谱草稿、手动速度覆盖与引导进度也清空
  assert.strictEqual(restored.planner.transcriptionTempoOverride, null);
  assert.strictEqual(restored.planner.transcriptionDraft, null);
  assert.strictEqual(restored.planner.transcriptionMode, 'quick');
  assert.strictEqual(restored.planner.guidedBar, 0);
  assert.deepStrictEqual(restored.planner.guidedDecisions, {});
  assert.strictEqual(restored.planner.agentLoading, false);
});

check('learning：默认为空复习/测验/前后测独立卷记录，迁移时保留有效对象并忽略损坏数据', function () {
  const def = SM.createDefaultState();
  const emptyPaper = { answers: {}, startedAt: null, submittedAt: null };
  assert.deepStrictEqual(def.learning, {
    reviewRecords: {},
    quizResults: {},
    validationPapers: { pretest: emptyPaper, posttest: emptyPaper }
  });
  assert.notStrictEqual(def.learning.validationPapers.pretest, def.learning.validationPapers.posttest);
  const saved = SM.normalizeState({
    learning: {
      reviewRecords: { melody_motif: { reps: 2, intervalDays: 3, ease: 2.7 } },
      quizResults: { 'q-song-1': { attempts: 1, lastCorrect: false } },
      validationPapers: {
        pretest: { answers: { 'q-song-1': 1, bad: 'x', neg: -1 }, startedAt: '2026-12-17T09:00:00.000Z', submittedAt: '2026-12-17T09:10:00.000Z', extra: 1 },
        posttest: 'bad'
      },
      extra: 1
    }
  });
  assert.strictEqual(saved.learning.reviewRecords.melody_motif.reps, 2);
  assert.strictEqual(saved.learning.quizResults['q-song-1'].lastCorrect, false);
  assert.deepStrictEqual(saved.learning.validationPapers.pretest, {
    answers: { 'q-song-1': 1 },
    startedAt: '2026-12-17T09:00:00.000Z',
    submittedAt: '2026-12-17T09:10:00.000Z'
  });
  assert.deepStrictEqual(saved.learning.validationPapers.posttest, emptyPaper);
  assert.ok(!('extra' in saved.learning));
  const broken = SM.normalizeState({ learning: { reviewRecords: [], quizResults: 'bad', validationPapers: [] } });
  assert.deepStrictEqual(broken.learning, {
    reviewRecords: {},
    quizResults: {},
    validationPapers: { pretest: emptyPaper, posttest: emptyPaper }
  });
});

check('consents：默认关闭，旧数据迁移保留并规范化 policyVersion', function () {
  const def = SM.createDefaultState();
  assert.strictEqual(def.consents.audio_rights.granted, false);
  assert.strictEqual(def.consents.training_use.granted, false);
  const saved = SM.normalizeState({
    consents: {
      audio_rights: { granted: true, policyVersion: '2026-12-16-v1', grantedAt: '2026-12-16T10:00:00.000Z' },
      training_use: { granted: true, policyVersion: 'old-v0', grantedAt: '2026-12-01T00:00:00.000Z' },
      extra: { granted: true }
    }
  });
  assert.strictEqual(saved.consents.audio_rights.granted, true);
  assert.strictEqual(saved.consents.audio_rights.policyVersion, '2026-12-16-v1');
  assert.strictEqual(saved.consents.training_use.policyVersion, 'old-v0');
  assert.ok(!('extra' in saved.consents));
  const empty = SM.normalizeState({});
  assert.strictEqual(empty.consents.audio_rights.granted, false);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
