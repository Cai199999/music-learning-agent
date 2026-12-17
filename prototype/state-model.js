/*
 * 演示状态模型（Phase 2 模块化：状态工厂与旧数据迁移）
 * ------------------------------------------------------------
 * 从 demo.js 抽离的纯逻辑：
 *   - createDefaultState(): 新建完整默认状态
 *   - normalizeState(saved): 合并旧版/残缺状态、清理不可恢复的音频临时字段、
 *     裁剪事件到最近 1000 条、修复评估/探索等嵌套结构
 * 不依赖 DOM / localStorage，便于单测与后续替换为后端状态。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let ConsentModel = null;
    try { ConsentModel = require('./consent-model.js'); } catch (err) { ConsentModel = null; }
    module.exports = factory(ConsentModel || (root && root.ConsentModel));
  } else {
    root.StateModel = factory(root.ConsentModel);
  }
})(typeof self !== 'undefined' ? self : this, function (ConsentModel) {
  'use strict';

  const CURRENT_SCHEMA_VERSION = 2;
  const MAX_EVENTS = 1000;

  function emptyValidationPaper() {
    return { answers: {}, startedAt: null, submittedAt: null };
  }

  function normalizeValidationPaper(raw) {
    const safe = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rawAnswers = safe.answers && typeof safe.answers === 'object' && !Array.isArray(safe.answers) ? safe.answers : {};
    const answers = {};
    Object.keys(rawAnswers).forEach(function (qid) {
      const idx = Number(rawAnswers[qid]);
      if (isFinite(idx) && Math.round(idx) === idx && idx >= 0) answers[qid] = Math.round(idx);
    });
    return {
      answers: answers,
      startedAt: typeof safe.startedAt === 'string' && safe.startedAt ? safe.startedAt : null,
      submittedAt: typeof safe.submittedAt === 'string' && safe.submittedAt ? safe.submittedAt : null
    };
  }

  function emptyAssessment() {
    return {
      selfReport: null,
      rubrics: [],
      humTest: null,
      tapTest: null,
      earTest: { attempts: 0, correct: 0, byCategory: {}, last: null },
      history: []
    };
  }

  function createDefaultState(options) {
    const opts = options || {};
    const schemaVersion = opts.schemaVersion || CURRENT_SCHEMA_VERSION;
    return {
      schemaVersion: schemaVersion,
      view: 'center',
      system: { completed: [], active: null },
      routes: [],
      works: [],
      feedback: [],
      projects: {},
      events: [],
      eventSeq: 0,
      sessionId: 'sess-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      assessment: emptyAssessment(),
      exploration: { notes: [] },
      learning: {
        reviewRecords: {},
        quizResults: {},
        validationPapers: {
          pretest: emptyValidationPaper(),
          posttest: emptyValidationPaper()
        }
      },
      showcase: null,
      participantId: '',
      consents: ConsentModel ? ConsentModel.createDefaultConsents() : {
        audio_rights: { granted: false, policyVersion: null, grantedAt: null, revokedAt: null },
        training_use: { granted: false, policyVersion: null, grantedAt: null, revokedAt: null }
      },
      activeRouteId: null,
      activeLessonId: null,
      practice: { notes: [], settings: {}, choice: null, text: '', checks: {} },
      planner: {
        step: 1,
        mode: null,
        text: '',
        level: '完全零基础',
        target: '8 小节草稿',
        fileName: '',
        audioUrl: '',
        audioBlobKey: '',
        recordingName: '',
        audioAnalysis: null,
        audioAnalyzing: false,
        audioModelAnalyzing: false,
        audioError: '',
        transcriptionTempoOverride: null,
        audioSelectedIntents: [],
        transcriptionDraft: null,
        transcriptionMode: 'guided',
        guidedBar: 0,
        guidedGuesses: {},
        guidedRevealedBars: {},
        guidedDecisions: {},
        agentQuery: '',
        agentRun: null,
        agentLoading: false,
        routeSource: 'text',
        caseId: '',
        route: null,
        selectedIntents: []
      },
      toastTimer: null
    };
  }

  function normalizeState(saved, options) {
    const opts = options || {};
    const schemaVersion = opts.schemaVersion || CURRENT_SCHEMA_VERSION;
    const defaults = createDefaultState({ schemaVersion: schemaVersion });
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return defaults;

    const merged = Object.assign({}, defaults, saved);
    merged.schemaVersion = schemaVersion;

    // planner：合并默认字段，并清掉跨刷新无法恢复的 blob URL / 音频分析结果
    merged.planner = Object.assign({}, defaults.planner, saved.planner || {});
    merged.planner.audioUrl = '';
    // audioBlobKey 指向 IndexedDB 中的原始音频（刷新后可恢复到音轨实验室）
    if (typeof merged.planner.audioBlobKey !== 'string') merged.planner.audioBlobKey = '';
    merged.planner.audioAnalysis = null;
    merged.planner.audioAnalyzing = false;
    merged.planner.audioModelAnalyzing = false;
    merged.planner.audioError = '';
    merged.planner.audioSelectedIntents = [];
    // 音频分析结果刷新后不可恢复，依赖它的扒谱草稿与手动速度覆盖也一并清空
    merged.planner.transcriptionDraft = null;
    merged.planner.transcriptionTempoOverride = null;
    if (merged.planner.transcriptionMode !== 'quick') merged.planner.transcriptionMode = 'guided';
    merged.planner.guidedBar = 0;
    merged.planner.guidedGuesses = {};
    merged.planner.guidedRevealedBars = {};
    merged.planner.guidedDecisions = {};
    merged.planner.agentLoading = false;
    if (!merged.planner.agentQuery) merged.planner.agentQuery = '';
    if (merged.planner.route && merged.planner.route.mode === 'audio') {
      // 路线结果本身可以保留，但刷新后音频文件不在内存里
      merged.planner.routeSource = 'text';
    }

    const savedLearning = saved.learning && typeof saved.learning === 'object' && !Array.isArray(saved.learning)
      ? saved.learning
      : {};
    const savedValidationPapers = savedLearning.validationPapers && typeof savedLearning.validationPapers === 'object' && !Array.isArray(savedLearning.validationPapers)
      ? savedLearning.validationPapers
      : {};
    merged.learning = {
      reviewRecords: savedLearning.reviewRecords && typeof savedLearning.reviewRecords === 'object' && !Array.isArray(savedLearning.reviewRecords)
        ? savedLearning.reviewRecords
        : {},
      quizResults: savedLearning.quizResults && typeof savedLearning.quizResults === 'object' && !Array.isArray(savedLearning.quizResults)
        ? savedLearning.quizResults
        : {},
      validationPapers: {
        pretest: normalizeValidationPaper(savedValidationPapers.pretest),
        posttest: normalizeValidationPaper(savedValidationPapers.posttest)
      }
    };

    merged.practice = Object.assign({}, defaults.practice, saved.practice || {});
    merged.system = Object.assign({}, defaults.system, saved.system || {});
    if (!Array.isArray(merged.system.completed)) merged.system.completed = [];

    merged.routes = Array.isArray(saved.routes) ? saved.routes : [];
    merged.works = Array.isArray(saved.works) ? saved.works : [];
    merged.feedback = Array.isArray(saved.feedback) ? saved.feedback : [];
    merged.projects = (saved.projects && typeof saved.projects === 'object' && !Array.isArray(saved.projects))
      ? saved.projects
      : {};
    merged.events = Array.isArray(saved.events) ? saved.events.slice(-MAX_EVENTS) : [];
    merged.eventSeq = saved.eventSeq || merged.events.length;
    merged.sessionId = saved.sessionId || defaults.sessionId;
    merged.activeRouteId = saved.activeRouteId || null;
    merged.activeLessonId = saved.activeLessonId || null;

    merged.assessment = Object.assign({}, defaults.assessment, saved.assessment || {});
    if (!Array.isArray(merged.assessment.rubrics)) merged.assessment.rubrics = [];
    if (!Array.isArray(merged.assessment.history)) merged.assessment.history = [];
    const earDefaults = { attempts: 0, correct: 0, byCategory: {}, last: null };
    if (!merged.assessment.earTest || typeof merged.assessment.earTest !== 'object' || Array.isArray(merged.assessment.earTest)) {
      merged.assessment.earTest = earDefaults;
    } else {
      merged.assessment.earTest = Object.assign({}, earDefaults, merged.assessment.earTest);
      if (!merged.assessment.earTest.byCategory || typeof merged.assessment.earTest.byCategory !== 'object' || Array.isArray(merged.assessment.earTest.byCategory)) {
        merged.assessment.earTest.byCategory = {};
      }
    }

    merged.exploration = (saved.exploration && Array.isArray(saved.exploration.notes))
      ? saved.exploration
      : { notes: [] };
    merged.showcase = saved.showcase || null;
    merged.participantId = typeof saved.participantId === 'string' ? saved.participantId : '';
    merged.consents = ConsentModel
      ? ConsentModel.normalizeConsents(saved.consents)
      : (saved.consents || defaults.consents);
    merged.toastTimer = null;
    return merged;
  }

  return {
    CURRENT_SCHEMA_VERSION: CURRENT_SCHEMA_VERSION,
    MAX_EVENTS: MAX_EVENTS,
    createDefaultState: createDefaultState,
    normalizeState: normalizeState
  };
});
