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
    },
    {
      name: 'find_reference_segments_for_inspiration',
      description: '根据用户灵感/风格/技法，从平台原创合成教学乐段与歌曲案例示例中检索相关风格的音乐乐段（含标题、风格/调性/速度/小节、许可与匹配原因）',
      args: {
        query: '可选：用户灵感原文或风格关键词',
        techniqueIds: '可选：技法 id 数组',
        intentKeys: '可选：感受/意图 key 数组',
        limit: '可选：最多返回数量 1-6'
      },
      run: function (ctx, args) { return searchReferenceSegments(ctx, args); }
    },
    {
      name: 'build_inspiration_transcription_plan',
      description: '把灵感/风格拆成可执行的扒谱复刻学习计划：匹配参考乐段、给出听原声→用音源/音轨复刻→对比修正→技法迁移→验收步骤，并关联课程与教学资产',
      args: {
        query: '可选：用户灵感原文或问题',
        techniqueIds: '可选：技法 id 数组',
        intentKeys: '可选：感受/意图 key 数组',
        bars: '可选：目标小节数 4-8（默认 8）'
      },
      run: function (ctx, args) { return buildInspirationTranscriptionPlan(ctx, args); }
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

  const TECHNIQUE_ASSET_TAGS = {
    space: ['slow', 'space', 'a-minor', 'motif'],
    descending: ['slow', 'a-minor', 'motif'],
    minorColor: ['a-minor', 'scale', 'arpeggio'],
    lowPulse: ['low-pulse', 'motif', 'slow'],
    motif: ['motif', 'loop'],
    lift: ['g-major', '6415', '120bpm'],
    layer: ['phrase', '8-bars', 'loop'],
    contrast: ['phrase', '8-bars', 'slow'],
    borrowedChord: ['borrowed', 'borrowed-chord'],
    openEnd: ['phrase', '8-bars', 'loop'],
    sync: ['rhythm', 'eighth', 'sync'],
    fixedPattern: ['loop', 'motif'],
    warm: ['slow', 'a-minor', 'motif'],
    stepwise: ['scale', 'motif'],
    endingSpace: ['slow', 'space'],
    softTimbre: ['soft', 'slow', 'a-minor'],
    shortMotif: ['motif', 'rhythm'],
    repeat: ['loop', 'repeat', 'motif'],
    pause: ['rhythm', 'quarter'],
    verseRestraint: ['phrase', 'slow', '8-bars'],
    outroSpace: ['phrase', 'slow', '8-bars']
  };

  const REFERENCE_SCORE = {
    lessonAssetBase: 5,
    layerB: 2,
    loopable: 1,
    bars4Plus: 2,
    durationGood: 1,
    tagHit: 2,
    songCaseSample: 4
  };

  function referenceAssetToSegment(ctx, asset, score, reasons, matchedTechniques) {
    if (!asset) return null;
    const map = techniquesMap(ctx);
    return {
      id: asset.id,
      sourceType: 'teaching_asset',
      title: asset.title || asset.id,
      description: asset.description || '',
      layer: asset.layer || '',
      category: asset.category || '',
      bars: asset.bars || null,
      durationSec: asset.durationSec || null,
      bpm: asset.bpm || null,
      meter: asset.meter || '',
      key: asset.key || '',
      scale: asset.scale || '',
      chords: Array.isArray(asset.chords) ? asset.chords.slice(0, 8) : [],
      tags: Array.isArray(asset.tags) ? asset.tags.slice(0, 8) : [],
      style: asset.style || '',
      skillIds: Array.isArray(asset.skillIds) ? asset.skillIds.slice(0, 6) : [],
      audioPath: asset.audio ? 'assets/' + asset.audio : '',
      midiPath: asset.midi ? 'assets/' + asset.midi : '',
      license: asset.license || '',
      source: asset.source || '',
      score: score,
      reasons: unique(reasons),
      matchedTechniques: matchedTechniques.map(function (tid) {
        return { id: tid, name: map[tid] ? map[tid].name : tid };
      })
    };
  }

  function searchReferenceSegments(ctx, args) {
    const opts = args || {};
    const limit = clampInt(opts.limit, 1, 6, 3);
    const analysis = ctx && ctx.analysis ? ctx.analysis : {};
    const query = trimText(opts.query || analysis.inspirationText || '', 300);
    const explicitIds = Array.isArray(opts.techniqueIds) && opts.techniqueIds.length
      ? opts.techniqueIds
      : ((Array.isArray(analysis.techniqueIds) && analysis.techniqueIds.length) ? analysis.techniqueIds : undefined);
    const seeds = resolveSeedTechniques(ctx, query, explicitIds);
    const techIds = seeds.ids.slice(0, 5);
    const map = techniquesMap(ctx);
    const assets = ctx && ctx.assetsManifest && Array.isArray(ctx.assetsManifest.assets)
      ? ctx.assetsManifest.assets
      : [];
    const lessonAssetMap = {};
    techIds.forEach(function (tid) {
      lessonIdsForTechnique(ctx, tid).forEach(function (lid) {
        const asset = assetForLesson(ctx, lid);
        if (!asset) return;
        if (!lessonAssetMap[asset.id]) lessonAssetMap[asset.id] = { assetId: asset.id, techIds: [], lessonIds: [] };
        if (lessonAssetMap[asset.id].techIds.indexOf(tid) === -1) lessonAssetMap[asset.id].techIds.push(tid);
        if (lessonAssetMap[asset.id].lessonIds.indexOf(lid) === -1) lessonAssetMap[asset.id].lessonIds.push(lid);
      });
    });
    const tagTerms = [];
    techIds.forEach(function (tid) {
      const def = map[tid];
      if (def) {
        if (def.name) tagTerms.push(String(def.name).toLowerCase());
        if (def.id) tagTerms.push(String(def.id).toLowerCase());
      }
      (TECHNIQUE_ASSET_TAGS[tid] || []).forEach(function (tag) { tagTerms.push(String(tag).toLowerCase()); });
    });
    const queryTokens = query.toLowerCase().split(/[\s,，。、；;：:！!？?（）()"'“”]+/).filter(function (t) { return t.length >= 2; });
    const out = [];
    assets.forEach(function (asset) {
      if (!asset || !asset.id) return;
      let score = 0;
      const reasons = [];
      const matched = [];
      const mapping = lessonAssetMap[asset.id];
      if (mapping) {
        score += REFERENCE_SCORE.lessonAssetBase + mapping.techIds.length;
        mapping.techIds.forEach(function (tid) {
          matched.push(tid);
          const def = map[tid];
          reasons.push('对应技法「' + (def ? def.name : tid) + '」的课程示例乐段');
        });
      }
      const hay = [asset.title, asset.description, (asset.tags || []).join(' '), asset.style || '', asset.key || '', asset.scale || '', asset.category || ''].join(' ').toLowerCase();
      let tagHit = false;
      tagTerms.forEach(function (term) {
        if (term.length >= 2 && hay.indexOf(term) !== -1) tagHit = true;
      });
      if (tagHit) {
        score += REFERENCE_SCORE.tagHit;
        reasons.push('风格/调性/标签与当前灵感技法相近');
      }
      queryTokens.forEach(function (tok) {
        if (hay.indexOf(tok) !== -1) {
          score += 1;
          reasons.push('与灵感关键词“' + tok + '”相关');
        }
      });
      if ((asset.layer || '') === 'B') score += REFERENCE_SCORE.layerB;
      if (asset.loop && asset.loop.loopable) score += REFERENCE_SCORE.loopable;
      if ((asset.bars || 0) >= 4) score += REFERENCE_SCORE.bars4Plus;
      if ((asset.durationSec || 0) >= 4 && (asset.durationSec || 0) <= 20) score += REFERENCE_SCORE.durationGood;
      if (score <= 0) return;
      const seg = referenceAssetToSegment(ctx, asset, score, reasons, matched);
      if (seg) out.push(seg);
    });
    // 歌曲案例中带平台原创示例音频的，也作为参考乐段候选
    const cases = ctx && Array.isArray(ctx.songCases) ? ctx.songCases : [];
    cases.forEach(function (item) {
      if (!item || !item.sampleAudio) return;
      const techs = Array.isArray(item.techniques) ? item.techniques : [];
      const hit = techs.filter(function (t) { return techIds.indexOf(t) !== -1; });
      const hay = [item.title, item.expression, item.practiceGoal, item.productionNote].concat(item.keyPoints || []).join(' ').toLowerCase();
      const qHit = queryTokens.some(function (tok) { return hay.indexOf(tok) !== -1; });
      if (!hit.length && !qHit) return;
      out.push({
        id: 'case-sample-' + item.id,
        sourceType: 'song_case_sample',
        title: item.title + '（平台示例乐段）',
        description: item.practiceGoal || '',
        layer: 'B',
        category: 'case_sample',
        bars: 8,
        durationSec: null,
        bpm: null,
        meter: '4/4',
        key: item.key || '',
        scale: '',
        chords: [],
        tags: ['case-sample'].concat(techs.slice(0, 4)),
        audioPath: item.sampleAudio,
        midiPath: '',
        license: 'platform-synthetic-sample',
        source: item.source || '',
        score: REFERENCE_SCORE.songCaseSample + hit.length * 2 + (qHit ? 1 : 0),
        reasons: unique([hit.length ? '歌曲案例「' + item.title + '」使用相关技法' : '', qHit ? '与灵感关键词匹配的歌曲案例' : '']),
        matchedTechniques: hit.map(function (tid) { return { id: tid, name: map[tid] ? map[tid].name : tid }; })
      });
    });
    out.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      const aB = a.layer === 'B' ? 1 : 0;
      const bB = b.layer === 'B' ? 1 : 0;
      return bB - aB;
    });
    const limited = out.slice(0, limit);
    return {
      readOnly: true,
      query: query,
      techniqueIds: techIds,
      seedSource: seeds.source,
      intentKeys: Array.isArray(opts.intentKeys) ? opts.intentKeys.slice(0, 4) : (analysis.intentKeys || []).slice(0, 4),
      segments: limited,
      total: limited.length,
      licenseNote: '检索范围仅包含平台原创合成 CC0 教学乐段与平台案例示例音频，不使用未授权商业歌曲音频。',
      note: limited.length ? '参考乐段用于听辨与扒谱复刻练习；请先自己听，再用现有音源/音轨复刻并对比。' : '没有找到匹配的参考乐段；可以补充灵感描述或先分析一段自己的音频。'
    };
  }

  function buildInspirationTranscriptionPlan(ctx, args) {
    const opts = args || {};
    const analysis = ctx && ctx.analysis ? ctx.analysis : {};
    const query = trimText(opts.query || analysis.inspirationText || '', 300);
    const bars = clampInt(opts.bars, 4, 8, 8);
    const seeds = resolveSeedTechniques(ctx, query, opts.techniqueIds);
    const techIds = seeds.ids.slice(0, 3);
    const refs = searchReferenceSegments(ctx, {
      query: query,
      techniqueIds: techIds.length ? techIds : opts.techniqueIds,
      intentKeys: opts.intentKeys || analysis.intentKeys,
      limit: 4
    });
    const segments = refs.segments || [];
    const primary = segments.filter(function (s) { return s.sourceType === 'teaching_asset' && s.layer === 'B' && (s.bars || 0) >= 4; })[0]
      || segments[0] || null;
    const warmup = segments.filter(function (s) { return s !== primary && (s.layer === 'A' || (s.bars || 0) <= 2 || s.sourceType === 'song_case_sample'); }).slice(0, 1)[0] || null;
    const map = techniquesMap(ctx);
    const primaryTechs = (primary && primary.matchedTechniques && primary.matchedTechniques.length)
      ? primary.matchedTechniques.map(function (t) { return t.id; })
      : techIds;
    const techniqueIds = unique(primaryTechs.concat(techIds).filter(function (id) { return map[id]; })).slice(0, 3);
    const plan = getLearningPlan(ctx, { techniqueIds: techniqueIds, maxTechniques: 3 });
    const primaryTech = techniqueIds[0] ? map[techniqueIds[0]] : null;
    const linkedLessons = [];
    const seenLesson = {};
    plan.techniques.forEach(function (t) {
      (t.lessons || []).forEach(function (l) {
        if (!seenLesson[l.id]) {
          seenLesson[l.id] = true;
          linkedLessons.push(l);
        }
      });
    });
    const targetBars = primary && primary.bars ? Math.min(bars, Math.max(4, primary.bars)) : bars;
    const segTitle = primary ? '《' + primary.title + '》' : '你的参考乐段';
    const techName = primaryTech ? primaryTech.name : '目标技法';
    const techUse = primaryTech ? primaryTech.use : '先听出 1 个可模仿的特征';
    const lesson = linkedLessons[0] || null;
    const steps = [
      {
        index: 1,
        stage: 'listen',
        title: '先听辨，不急着看答案',
        detail: '循环听 ' + segTitle + (primary && primary.bpm ? '（约 ' + primary.bpm + ' BPM' : '') +
          (primary && primary.key ? ' · ' + primary.key : '') + (primary && primary.bars ? ' · ' + primary.bars + ' 小节' : '') +
          '）：先数拍/听情绪，写下一个你听到的线索（如速度、主要乐器或 ' + techName + ' 的感觉）。',
        techniques: techniqueIds,
        lessonIds: lesson ? [lesson.id] : []
      },
      {
        index: 2,
        stage: 'replicate',
        title: '把原声放进音轨实验室，用现有音源复刻',
        detail: '点击下方“载入参考乐段”，在路线规划页分析后把原声放进 8 小节实验室音轨；选它作原声参考轨循环听，再用工程里的旋律/和弦/贝斯/鼓组、内置软音源轨，或录/导入一条复刻音轨，按听到的内容自己写出/录出前 ' + targetBars + ' 小节；不是从 AI 选项里选答案。',
        techniques: techniqueIds,
        lessonIds: lesson ? [lesson.id] : []
      },
      {
        index: 3,
        stage: 'compare',
        title: '对比原声与自己的复刻并修正',
        detail: '在音轨实验室切换“只听我的复刻”和“原声与复刻一起听”，逐小节检查音高、节奏、和弦与段落差异，继续修改自己的复刻。',
        techniques: techniqueIds,
        lessonIds: []
      },
      {
        index: 4,
        stage: 'transfer',
        title: '把技法迁移到自己的 8 小节',
        detail: '在 8 小节实验室里复用听辨到的动机/和弦，只改一个变量练 ' + techName + '：' + techUse + '。' +
          (lesson && lesson.successCriteria ? '完成标准：' + lesson.successCriteria : '写一句“我改了什么、听到了什么变化”。'),
        techniques: techniqueIds,
        lessonIds: lesson ? [lesson.id] : []
      },
      {
        index: 5,
        stage: 'review',
        title: '对照原乐段做验收复盘',
        detail: '反复切换原声与自己的复刻，检查节奏、音高与和声是否接近；保留版本方便对比，过程可在个人中心事件日志回溯。',
        techniques: techniqueIds,
        lessonIds: lesson ? [lesson.id] : []
      }
    ];
    const actions = [];
    if (primary && primary.audioPath) {
      actions.push({
        type: 'load_reference_segment',
        label: '载入参考乐段去音轨实验室扒谱复刻：' + primary.title,
        audioPath: primary.audioPath,
        segmentId: primary.id,
        title: primary.title
      });
    }
    if (lesson) {
      actions.push({ type: 'open_lesson', label: '查看对应课程：' + lesson.title, lessonId: lesson.id });
    }
    return {
      readOnly: true,
      inspiration: query,
      intentKeys: Array.isArray(opts.intentKeys) ? opts.intentKeys.slice(0, 4) : (analysis.intentKeys || []).slice(0, 4),
      techniqueIds: techniqueIds,
      techniqueNames: techniqueIds.map(function (id) { return map[id] ? map[id].name : id; }),
      targetBars: targetBars,
      primarySegment: primary,
      warmupSegment: warmup,
      referenceSegments: segments,
      steps: steps,
      linkedLessons: linkedLessons.slice(0, 3),
      actions: actions,
      cautions: [
        '扒谱计划是学习安排，不是自动完成：请先听原声，再用现有音源/音轨自己动手复刻并对比修正。',
        '检索到的参考乐段仅来自平台原创合成 CC0 教学资产与平台案例示例音频，不包含未授权商业歌曲音频。',
        'AI 只给参考分析与线索，不提供选项替你选答案，也不会替你改工程或生成音频。'
      ],
      note: '已按灵感匹配参考乐段并安排 5 步扒谱学习计划。'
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
