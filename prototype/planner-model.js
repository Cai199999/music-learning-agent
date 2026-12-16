/*
 * 路线规划纯逻辑（Phase 2 模块化：规划/案例/路线保存）
 * ------------------------------------------------------------
 * 从 demo.js 抽离：
 *   - findCase(cases, caseId)
 *   - resolveSelectedIntents(selectedIntents, planner)
 *   - uniqueTechniques(route)
 *   - buildCaseRouteInput(planner, caseData, selectedIntents)
 *   - buildAudioRouteInput(planner, selectedIntents, summary)
 *   - saveRouteToState(state, route)
 * 不依赖 DOM；buildRoute 仍由调用方（DEMO.buildRoute）执行。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlannerModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function findCase(cases, caseId) {
    if (!caseId || !Array.isArray(cases)) return null;
    for (let i = 0; i < cases.length; i += 1) {
      if (cases[i] && cases[i].id === caseId) return cases[i];
    }
    return null;
  }

  function resolveSelectedIntents(selectedIntents, planner) {
    const p = planner || {};
    if (Array.isArray(selectedIntents) && selectedIntents.length) return selectedIntents.slice();
    if (Array.isArray(p.selectedIntents) && p.selectedIntents.length) return p.selectedIntents.slice();
    if (Array.isArray(p.audioSelectedIntents) && p.audioSelectedIntents.length) return p.audioSelectedIntents.slice();
    return [];
  }

  function uniqueTechniques(route) {
    const safe = route || {};
    const seen = {};
    const list = [];
    (safe.lessons || []).forEach(function (lesson) {
      (lesson.techniques || []).forEach(function (tech) {
        if (tech && !seen[tech.id]) {
          seen[tech.id] = true;
          list.push(tech);
        }
      });
    });
    return list;
  }

  function buildCaseRouteInput(planner, caseData, selectedIntents) {
    const p = planner || {};
    const data = caseData || {};
    const chosen = Array.isArray(selectedIntents) && selectedIntents.length
      ? selectedIntents.slice()
      : (Array.isArray(data.intents) ? data.intents.slice() : []);
    return {
      mode: 'case',
      text: data.inputText,
      level: p.level || '完全零基础',
      target: p.target || '8 小节草稿',
      selectedIntents: chosen,
      extraTechniques: data.techniques,
      caseMeta: {
        id: data.id,
        title: data.title,
        source: data.source,
        sourceUrl: data.sourceUrl,
        expression: data.expression,
        keyPoints: data.keyPoints,
        techniques: data.techniques,
        key: data.key || null,
        practiceGoal: data.practiceGoal,
        productionNote: data.productionNote,
        progressionTemplate: data.progressionTemplate || null,
        sampleAudio: data.sampleAudio || null
      }
    };
  }

  function buildAudioRouteInput(planner, selectedIntents, summary) {
    const p = planner || {};
    const analysis = p.audioAnalysis || {};
    const expression = analysis.expression || {};
    const techniques = Array.isArray(analysis.techniques) ? analysis.techniques : [];
    const chosen = resolveSelectedIntents(selectedIntents, p);
    return {
      id: p.route ? p.route.id : undefined,
      createdAt: p.route ? p.route.createdAt : undefined,
      mode: 'audio',
      text: String(p.text || '').trim(),
      level: p.level,
      target: p.target,
      selectedIntents: chosen,
      audioCandidates: expression.candidates || [],
      audioTechniques: techniques.map(function (t) { return t.id; }),
      audioKeywords: techniques.slice(0, 4).map(function (t) { return t.name; }),
      audioSummary: summary
    };
  }

  function saveRouteToState(state, route) {
    const safe = state || {};
    if (!route) return safe;
    if (!route.progress) route.progress = { completed: [], active: null };
    if (!Array.isArray(safe.routes)) safe.routes = [];
    const existing = safe.routes.filter(function (r) { return r.id === route.id; })[0];
    if (!existing) safe.routes.push(route);
    if (!safe.planner) safe.planner = {};
    safe.planner.route = null;
    safe.planner.step = 1;
    safe.planner.mode = null;
    safe.planner.text = '';
    return safe;
  }

  return {
    findCase: findCase,
    resolveSelectedIntents: resolveSelectedIntents,
    uniqueTechniques: uniqueTechniques,
    buildCaseRouteInput: buildCaseRouteInput,
    buildAudioRouteInput: buildAudioRouteInput,
    saveRouteToState: saveRouteToState
  };
});
