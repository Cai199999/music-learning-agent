/*
 * 技法学习调度 Agent 的只读工具库
 * ------------------------------------------------------------
 * 所有工具都是纯查询/组装：读取平台现有技法库、课程步骤、教学资产、歌曲案例、
 * 音频分析摘要，不修改工程/课程/音频，不生成音频。
 * 供 agent-orchestrator.js 调用，也可脱离 DOM 单测。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AgentTools = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_LIMIT = 8;
  const MAX_PLAN_TECHNIQUES = 4;

  const TOOL_DEFS = [
    {
      name: 'get_current_analysis_context',
      description: '读取当前音频分析/路线上下文的只读摘要（调性、速度、检测到的技法、低置信度小节等）',
      args: {},
      run: function (ctx) { return getCurrentContext(ctx); }
    },
    {
      name: 'search_similar_techniques',
      description: '根据当前检测到的技法或关键词，在平台技法库中查找同族/可替换技法及其对应课程与其他音乐案例',
      args: {
        query: '可选：用户关键词或技法名',
        techniqueIds: '可选：已知技法 id 数组',
        limit: '可选：最多返回数量 1-8'
      },
      run: function (ctx, args) { return searchSimilarTechniques(ctx, args); }
    },
    {
      name: 'find_songs_with_technique',
      description: '查询平台真实歌曲/编曲案例库中使用了指定技法或符合关键词的其他音乐案例',
      args: {
        techniqueIds: '可选：技法 id 数组',
        query: '可选：关键词',
        limit: '可选：最多返回数量 1-8'
      },
      run: function (ctx, args) { return findSongsWithTechnique(ctx, args); }
    },
    {
      name: 'search_lessons',
      description: '按关键词或技法搜索平台课程（标题、目标、步骤、聆听提示、完成标准）',
      args: {
        query: '可选：关键词',
        techniqueIds: '可选：技法 id 数组',
        limit: '可选：最多返回数量 1-8'
      },
      run: function (ctx, args) { return searchLessons(ctx, args); }
    },
    {
      name: 'get_technique_learning_plan',
      description: '为指定技法组装具体学习计划：技法说明、对应课程步骤、聆听提示、完成标准、参考片段与教学资产',
      args: {
        techniqueIds: '技法 id 数组（1-4 个）；为空时用 query 或当前上下文解析',
        query: '可选：用户关键词或技法名',
        maxTechniques: '可选：最多技法数 1-4'
      },
      run: function (ctx, args) { return getLearningPlan(ctx, args); }
    }
  ];

  const TOOL_MAP = {};
  TOOL_DEFS.forEach(function (def) { TOOL_MAP[def.name] = def; });

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function trimText(value, maxLen) {
    const s = value === undefined || value === null ? '' : String(value).trim();
    return s.slice(0, maxLen || 200);
  }

  function unique(list) {
    return list.filter(function (item, index) { return item && list.indexOf(item) === index; });
  }

  function techniquesMap(ctx) {
    return ctx && ctx.techniques && typeof ctx.techniques === 'object' ? ctx.techniques : {};
  }

  function lessonsMap(ctx) {
    return ctx && ctx.lessons && typeof ctx.lessons === 'object' ? ctx.lessons : {};
  }

  function techniqueName(ctx, id) {
    const t = techniquesMap(ctx)[id];
    return t && t.name ? t.name : id;
  }

  function normalizedTechniqueIds(ctx, raw) {
    const map = techniquesMap(ctx);
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    list.forEach(function (item) {
      const id = trimText(item, 64);
      if (id && map[id] && out.indexOf(id) === -1) out.push(id);
    });
    return out;
  }

  function analysisTechIds(ctx) {
    const list = ctx && ctx.analysis && ctx.analysis.techniques ? ctx.analysis.techniques : [];
    const map = techniquesMap(ctx);
    const out = [];
    list.forEach(function (item) {
      const id = typeof item === 'string' ? item : (item && item.id ? item.id : '');
      if (id && map[id] && out.indexOf(id) === -1) out.push(id);
    });
    return out;
  }

  // 从 query 中按技法名称匹配；也允许用宽泛关键词（如“和声”“留白”）匹配 use/why
  function matchTechniquesByQuery(ctx, query) {
    const q = trimText(query, 200).toLowerCase();
    if (!q) return [];
    const map = techniquesMap(ctx);
    const out = [];
    Object.keys(map).forEach(function (id) {
      const t = map[id];
      if (!t) return;
      const name = String(t.name || '').toLowerCase();
      const why = String(t.why || '').toLowerCase();
      const use = String(t.use || '').toLowerCase();
      const tokens = name.split(/[\s/／、,，()（）]+/).filter(function (x) { return x.length >= 2; });
      const hit = (name && q.indexOf(name) !== -1)
        || tokens.some(function (tok) { return q.indexOf(tok) !== -1; })
        || (q.length >= 2 && (name.indexOf(q) !== -1))
        || (q.length >= 3 && (why.indexOf(q) !== -1 || use.indexOf(q) !== -1));
      if (hit) out.push(id);
    });
    return out;
  }

  function resolveSeedTechniques(ctx, query, explicitIds) {
    const explicit = normalizedTechniqueIds(ctx, explicitIds);
    if (explicit.length) return { ids: explicit, source: 'explicit' };
    const matched = matchTechniquesByQuery(ctx, query);
    if (matched.length) return { ids: matched, source: 'query' };
    const detected = analysisTechIds(ctx);
    if (detected.length) return { ids: detected, source: 'current_analysis' };
    return { ids: [], source: 'none' };
  }

  function songCasesForTechnique(ctx, techniqueId, limit) {
    const cases = ctx && Array.isArray(ctx.songCases) ? ctx.songCases : [];
    const out = [];
    cases.forEach(function (item) {
      if (!item || !Array.isArray(item.techniques)) return;
      if (item.techniques.indexOf(techniqueId) === -1) return;
      out.push({
        id: item.id,
        title: item.title,
        expression: item.expression || '',
        keyPoints: (item.keyPoints || []).slice(0, 4),
        practiceGoal: item.practiceGoal || '',
        productionNote: item.productionNote || '',
        otherTechniques: item.techniques.filter(function (t) { return t !== techniqueId; }).slice(0, 5)
      });
      if (out.length >= (limit || 2)) return;
    });
    return out.slice(0, limit || 2);
  }

  function lessonSummary(ctx, lesson) {
    if (!lesson) return null;
    const map = techniquesMap(ctx);
    return {
      id: lesson.id,
      title: lesson.title || lesson.id,
      duration: lesson.duration || '',
      outcome: lesson.outcome || '',
      why: lesson.why || '',
      type: lesson.type || '',
      steps: Array.isArray(lesson.steps) ? lesson.steps.slice() : [],
      listeningPrompt: lesson.listeningPrompt || '',
      successCriteria: lesson.successCriteria || '',
      techniques: (lesson.techniques || []).map(function (id) {
        return { id: id, name: map[id] ? map[id].name : id };
      })
    };
  }

  function assetForLesson(ctx, lessonId) {
    if (!ctx || !ctx.assetCatalog || typeof ctx.assetCatalog.assetForLesson !== 'function') return null;
    const asset = ctx.assetCatalog.assetForLesson(lessonId, ctx.assetsManifest);
    if (!asset) return null;
    return {
      id: asset.id,
      title: asset.title,
      description: asset.description || '',
      durationSec: asset.durationSec,
      bpm: asset.bpm,
      key: asset.key,
      layer: asset.layer,
      audio: asset.audio
    };
  }

  function lessonIdsForTechnique(ctx, techniqueId) {
    const techLessons = ctx && ctx.techniqueLessons && typeof ctx.techniqueLessons === 'object' ? ctx.techniqueLessons : {};
    const ids = [];
    if (techLessons[techniqueId]) ids.push(techLessons[techniqueId]);
    const lessons = lessonsMap(ctx);
    Object.keys(lessons).forEach(function (id) {
      const lesson = lessons[id];
      if (lesson && Array.isArray(lesson.techniques) && lesson.techniques.indexOf(techniqueId) !== -1 && ids.indexOf(id) === -1) {
        ids.push(id);
      }
    });
    return ids;
  }

  function getCurrentContext(ctx) {
    const a = ctx && ctx.analysis && typeof ctx.analysis === 'object' ? ctx.analysis : {};
    const map = techniquesMap(ctx);
    return {
      readOnly: true,
      source: a.source || 'none',
      fileName: a.fileName || '',
      intentLabel: a.intentLabel || '',
      bpm: a.bpm === undefined ? null : a.bpm,
      keyLabel: a.keyLabel || '',
      lowConfidenceBars: Array.isArray(a.lowConfidenceBars) ? a.lowConfidenceBars.slice() : [],
      melodySource: a.melodySource || '',
      detectedTechniques: analysisTechIds(ctx).map(function (id) {
        const item = (a.techniques || []).filter(function (t) { return t && t.id === id; })[0];
        return {
          id: id,
          name: map[id] ? map[id].name : id,
          confidence: item && typeof item.confidence === 'number' ? item.confidence : null
        };
      }),
      note: ctx && ctx.analysis && ctx.analysis.note ? ctx.analysis.note : ''
    };
  }

  function searchSimilarTechniques(ctx, args) {
    const opts = args || {};
    const limit = clampInt(opts.limit, 1, MAX_LIMIT, 4);
    const seeds = resolveSeedTechniques(ctx, opts.query, opts.techniqueIds);
    const map = techniquesMap(ctx);
    const similarMap = ctx && ctx.similarMap && typeof ctx.similarMap === 'object' ? ctx.similarMap : {};
    const detected = analysisTechIds(ctx);
    const out = [];
    const seen = {};
    const q = trimText(opts.query, 200).toLowerCase();
    function add(id, relation, fromId) {
      if (!map[id] || seen[id]) return;
      seen[id] = true;
      const def = map[id];
      const lessons = lessonIdsForTechnique(ctx, id).slice(0, 2).map(function (lid) {
        const lesson = lessonsMap(ctx)[lid];
        return lesson ? { id: lesson.id, title: lesson.title, duration: lesson.duration || '' } : null;
      }).filter(Boolean);
      out.push({
        id: id,
        name: def.name,
        why: def.why || '',
        use: def.use || '',
        relation: relation,
        from: fromId ? techniqueName(ctx, fromId) : '',
        detectedInCurrent: detected.indexOf(id) !== -1,
        lessonIds: lessons.map(function (l) { return l.id; }),
        lessons: lessons,
        songCases: songCasesForTechnique(ctx, id, 2)
      });
    }
    // 关键词直接命中的技法优先（用户明确问到的技法不能被 limit 截掉）
    const keywordHits = q ? matchTechniquesByQuery(ctx, q) : [];
    keywordHits.forEach(function (id) { add(id, '与你提到的技法/关键词直接相关', ''); });
    // 同族/可替换
    seeds.ids.forEach(function (seed) {
      (similarMap[seed] || []).forEach(function (sid) { add(sid, '同族 / 可替换练习', seed); });
    });
    // 如果没有任何结果，至少返回当前检测到的技法本身
    if (!out.length) {
      seeds.ids.forEach(function (id) { add(id, '当前上下文检测到', ''); });
    }
    const limited = out.slice(0, limit);
    return {
      readOnly: true,
      query: trimText(opts.query, 200),
      seeds: seeds.ids.map(function (id) { return { id: id, name: techniqueName(ctx, id) }; }),
      seedSource: seeds.source,
      similar: limited,
      total: limited.length,
      note: limited.length ? '同族/可替换技法来自平台技法库映射与课程数据，只供选择练习方向。' : '没有找到匹配的技法；可以换一个关键词或先分析一段音频。'
    };
  }

  function findSongsWithTechnique(ctx, args) {
    const opts = args || {};
    const limit = clampInt(opts.limit, 1, MAX_LIMIT, 4);
    const seeds = resolveSeedTechniques(ctx, opts.query, opts.techniqueIds);
    const map = techniquesMap(ctx);
    const q = trimText(opts.query, 200).toLowerCase();
    const cases = ctx && Array.isArray(ctx.songCases) ? ctx.songCases : [];
    const keywordTechIds = q ? matchTechniquesByQuery(ctx, q) : [];
    const targetIds = unique(seeds.ids.concat(keywordTechIds));
    const out = [];
    cases.forEach(function (item) {
      if (!item) return;
      const techs = Array.isArray(item.techniques) ? item.techniques : [];
      const matched = techs.filter(function (id) { return targetIds.indexOf(id) !== -1; });
      const haystack = [item.title, item.expression, item.inputText, item.practiceGoal, item.productionNote]
        .concat(item.keyPoints || []).join(' ').toLowerCase();
      const textHit = q && q.length >= 2 && haystack.indexOf(q) !== -1;
      if (!matched.length && !textHit) return;
      out.push({
        id: item.id,
        title: item.title,
        source: item.source || '',
        sourceUrl: item.sourceUrl || '',
        expression: item.expression || '',
        key: item.key || '',
        matchedTechniques: matched.map(function (id) {
          return { id: id, name: map[id] ? map[id].name : id };
        }),
        otherTechniques: techs.filter(function (id) { return matched.indexOf(id) === -1; }).slice(0, 6).map(function (id) {
          return map[id] ? map[id].name : id;
        }),
        keyPoints: (item.keyPoints || []).slice(0, 5),
        practiceGoal: item.practiceGoal || '',
        productionNote: item.productionNote || '',
        reason: matched.length ? '案例使用了相同/相关技法' : '案例文字描述与关键词匹配'
      });
    });
    const limited = out.slice(0, limit);
    return {
      readOnly: true,
      query: trimText(opts.query, 200),
      techniqueIds: targetIds,
      songs: limited,
      total: limited.length,
      note: '歌曲案例只包含平台整理的文字拆解与练习目标，不内置原曲音频。'
    };
  }

  function searchLessons(ctx, args) {
    const opts = args || {};
    const limit = clampInt(opts.limit, 1, MAX_LIMIT, 4);
    const seeds = resolveSeedTechniques(ctx, opts.query, opts.techniqueIds);
    const q = trimText(opts.query, 200).toLowerCase();
    const lessons = lessonsMap(ctx);
    const out = [];
    Object.keys(lessons).forEach(function (id) {
      const lesson = lessons[id];
      if (!lesson) return;
      const techs = Array.isArray(lesson.techniques) ? lesson.techniques : [];
      const matchedTech = techs.filter(function (tid) { return seeds.ids.indexOf(tid) !== -1; });
      const haystack = [lesson.title, lesson.outcome, lesson.why, lesson.listeningPrompt, lesson.successCriteria]
        .concat(lesson.steps || []).join(' ').toLowerCase();
      const textHit = q && q.length >= 2 && haystack.indexOf(q) !== -1;
      if (!matchedTech.length && !textHit) return;
      const summary = lessonSummary(ctx, lesson);
      summary.matchedTechniques = matchedTech.map(function (tid) { return { id: tid, name: techniqueName(ctx, tid) }; });
      summary.asset = assetForLesson(ctx, id);
      out.push({
        score: matchedTech.length * 2 + (textHit ? 1 : 0),
        lesson: summary
      });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    const limited = out.slice(0, limit).map(function (item) { return item.lesson; });
    return {
      readOnly: true,
      query: trimText(opts.query, 200),
      lessons: limited,
      total: limited.length,
      note: '课程步骤来自平台现有课程数据；按提示自己动手完成。'
    };
  }

  function getLearningPlan(ctx, args) {
    const opts = args || {};
    const maxTech = clampInt(opts.maxTechniques, 1, MAX_PLAN_TECHNIQUES, 3);
    const seeds = resolveSeedTechniques(ctx, opts.query, opts.techniqueIds);
    const ids = seeds.ids.slice(0, maxTech);
    const map = techniquesMap(ctx);
    const fragments = ctx && ctx.fragments && typeof ctx.fragments === 'object' ? ctx.fragments : {};
    const techniques = [];
    ids.forEach(function (id) {
      const def = map[id];
      if (!def) return;
      const lessonIds = lessonIdsForTechnique(ctx, id);
      const lessons = lessonIds.slice(0, 2).map(function (lid) {
        const lesson = lessonsMap(ctx)[lid];
        if (!lesson) return null;
        const summary = lessonSummary(ctx, lesson);
        summary.asset = assetForLesson(ctx, lid);
        return summary;
      }).filter(Boolean);
      const primary = lessons[0] || null;
      const steps = primary && primary.steps.length
        ? primary.steps.slice()
        : ['先听参考片段：' + (def.ref ? ((fragments[def.ref] && fragments[def.ref].title) || def.ref) : '对应片段'),
           '在 8 小节工程里照做：' + (def.use || ''),
           '对照完成标准自查：' + (def.why || '')];
      const refFragment = def.ref && fragments[def.ref] ? {
        id: def.ref,
        title: fragments[def.ref].title || def.ref,
        annotation: fragments[def.ref].annotation || '',
        tempo: fragments[def.ref].config ? fragments[def.ref].config.tempo : null,
        bars: fragments[def.ref].config ? fragments[def.ref].config.bars : null
      } : null;
      techniques.push({
        id: id,
        name: def.name,
        why: def.why || '',
        use: def.use || '',
        refFragment: refFragment,
        lessons: lessons,
        practiceSteps: steps,
        listeningPrompt: primary ? primary.listeningPrompt : '',
        successCriteria: primary && primary.successCriteria ? primary.successCriteria : (def.use || ''),
        asset: primary ? primary.asset : null,
        songCases: songCasesForTechnique(ctx, id, 2)
      });
    });
    let totalMinutes = 0;
    techniques.forEach(function (t) {
      t.lessons.forEach(function (l) {
        const m = parseInt(String(l.duration || '0'), 10);
        if (isFinite(m) && m > totalMinutes) totalMinutes = m;
      });
    });
    return {
      readOnly: true,
      query: trimText(opts.query, 200),
      techniqueIds: ids,
      seedSource: seeds.source,
      techniques: techniques,
      total: techniques.length,
      estimatedMinutes: totalMinutes || null,
      note: '这是只读学习计划：不会自动改工程、课程或音频；每一步都需要你自己动手完成。'
    };
  }

  function createAgentTools(context) {
    const ctx = context && typeof context === 'object' ? context : {};
    return {
      describe: function () {
        return TOOL_DEFS.map(function (def) {
          return { name: def.name, description: def.description, args: Object.assign({}, def.args) };
        });
      },
      call: function (name, args) {
        const def = TOOL_MAP[name];
        if (!def) throw new Error('未知工具: ' + name);
        const safeArgs = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
        return def.run(ctx, safeArgs);
      },
      resolveSeeds: function (query, techniqueIds) {
        return resolveSeedTechniques(ctx, query, techniqueIds);
      }
    };
  }

  return {
    TOOL_DEFS: TOOL_DEFS,
    MAX_LIMIT: MAX_LIMIT,
    MAX_PLAN_TECHNIQUES: MAX_PLAN_TECHNIQUES,
    createAgentTools: createAgentTools,
    resolveSeedTechniques: resolveSeedTechniques,
    matchTechniquesByQuery: matchTechniquesByQuery
  };
});
