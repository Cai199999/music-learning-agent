/*
 * 技法学习调度 Agent 编排器（只读：规划 → 调用工具 → 组织回答）
 * ------------------------------------------------------------
 * - 有 LLM 时：LLM 选择工具（AgentContract 校验）→ 本地执行只读工具 → LLM 组织回答（AgentContract 校验）
 * - 无 LLM / 调用失败 / 校验拒绝时：按规则调度同一组只读工具，并用工具结果生成确定性回答
 * - 全程不写工程、不改课程/音频、不生成音频；结果附带完整调度轨迹供学习与审计
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.AgentOrchestrator = factory(root);
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function (root) {
  'use strict';

  const Contract = (root && root.AgentContract)
    ? root.AgentContract
    : (typeof require === 'function' ? require('./agent-contract.js') : null);

  const INTENT_PATTERNS = {
    similar: /相似|类似|同族|可替换|相近|替代|差不多/,
    songs: /其他音乐|其他歌|哪些歌|哪些音乐|歌曲案例|案例|哪些作品|还有哪/,
    learn: /怎么学|怎么练|如何学|如何练|具体|教我|学习|练习|步骤|课程|训练|上手|掌握|带我/,
    transcriptionPlan: /扒谱|扒谱计划|扒谱学习|学习计划|灵感.*(乐段|扒谱|计划)|风格.*乐段|相关.*乐段|乐段.*(计划|安排|扒谱)|安排.*扒谱/,
    context: /当前|这段|这首|我的音频|分析|检测到|什么技法|哪些技法/
  };

  function cleanQuery(value) {
    return String(value === undefined || value === null ? '' : value).trim().slice(0, 500);
  }

  function unique(list) {
    return list.filter(function (item, index) { return item && list.indexOf(item) === index; });
  }

  function seedIdsFor(tools, query) {
    if (tools && typeof tools.resolveSeeds === 'function') {
      try {
        const res = tools.resolveSeeds(query);
        if (res && Array.isArray(res.ids)) return res.ids;
      } catch (err) { /* fall through */ }
    }
    return [];
  }

  function validatePlanIntent(plan, query) {
    const q = cleanQuery(query);
    const names = (plan && Array.isArray(plan.toolCalls) ? plan.toolCalls : []).map(function (c) { return c.tool; });
    if (INTENT_PATTERNS.similar.test(q) && names.indexOf('search_similar_techniques') === -1) {
      return '缺少 search_similar_techniques';
    }
    if (INTENT_PATTERNS.songs.test(q) && names.indexOf('find_songs_with_technique') === -1) {
      return '缺少 find_songs_with_technique';
    }
    if (INTENT_PATTERNS.transcriptionPlan.test(q) && names.indexOf('build_inspiration_transcription_plan') === -1) {
      return '缺少 build_inspiration_transcription_plan';
    }
    if (INTENT_PATTERNS.learn.test(q) && names.indexOf('get_technique_learning_plan') === -1
        && names.indexOf('build_inspiration_transcription_plan') === -1) {
      return '缺少 get_technique_learning_plan';
    }
    return '';
  }

  function buildRulePlan(query, context, tools) {
    const q = cleanQuery(query);
    const seeds = seedIdsFor(tools, q);
    const analysis = context && context.analysis ? context.analysis : {};
    const hasContext = !!(analysis && (
      (Array.isArray(analysis.techniques) && analysis.techniques.length) ||
      (Array.isArray(analysis.techniqueIds) && analysis.techniqueIds.length) ||
      analysis.fileName || analysis.intentLabel || (analysis.source && analysis.source !== 'none')
    ));
    const calls = [];
    function add(tool, args, reason) {
      if (calls.length >= (Contract ? Contract.MAX_TOOL_CALLS : 4)) return;
      if (calls.some(function (c) { return c.tool === tool; })) return;
      calls.push({ tool: tool, args: args, reason: reason });
    }
    const wantsSimilar = INTENT_PATTERNS.similar.test(q);
    const wantsSongs = INTENT_PATTERNS.songs.test(q);
    const wantsLearn = INTENT_PATTERNS.learn.test(q);
    const wantsPlan = INTENT_PATTERNS.transcriptionPlan.test(q);
    const intentKeys = analysis && Array.isArray(analysis.intentKeys) ? analysis.intentKeys.slice(0, 4) : [];
    if (hasContext || wantsPlan) {
      add('get_current_analysis_context', {}, '先读取当前音频/路线上下文中的技法线索');
    }
    if (wantsPlan) {
      add('find_reference_segments_for_inspiration', {
        query: q, techniqueIds: seeds.slice(0, 3), intentKeys: intentKeys, limit: 3
      }, '根据灵感/风格查询相关参考乐段');
      add('build_inspiration_transcription_plan', {
        query: q, techniqueIds: seeds.slice(0, 3), intentKeys: intentKeys, bars: 8
      }, '安排听原声→用音源/音轨复刻→对比修正→技法迁移→验收的扒谱复刻学习计划');
    }
    if (wantsSimilar || (!wantsLearn && !wantsSongs && !wantsPlan)) {
      add('search_similar_techniques', { query: q, techniqueIds: seeds.slice(0, 3), limit: 4 }, '在平台技法库中查找同族/可替换技法');
    }
    if (wantsSongs || wantsSimilar) {
      add('find_songs_with_technique', { query: q, techniqueIds: seeds.slice(0, 3), limit: 4 }, '查询其他音乐案例里相似技法的用法');
    }
    if (!wantsPlan && (wantsLearn || wantsSimilar)) {
      add('get_technique_learning_plan', { query: q, techniqueIds: seeds.slice(0, 3), maxTechniques: 3 }, '组装对应课程、聆听提示与可执行练习步骤');
    }
    if (!calls.length) {
      add('search_lessons', { query: q, techniqueIds: seeds.slice(0, 3), limit: 4 }, '按关键词搜索平台课程');
      add('get_technique_learning_plan', { query: q, techniqueIds: seeds.slice(0, 3), maxTechniques: 3 }, '生成具体练习计划');
    }
    return calls;
  }

  function findToolResult(toolResults, name) {
    const list = Array.isArray(toolResults) ? toolResults : [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].tool === name && list[i].ok) return list[i].result;
    }
    return null;
  }

  function composeFallbackAnswer(query, toolResults, context) {
    const q = cleanQuery(query);
    const contextRes = findToolResult(toolResults, 'get_current_analysis_context');
    const similarRes = findToolResult(toolResults, 'search_similar_techniques');
    const songsRes = findToolResult(toolResults, 'find_songs_with_technique');
    const planRes = findToolResult(toolResults, 'get_technique_learning_plan');
    const lessonsRes = findToolResult(toolResults, 'search_lessons');
    const refsRes = findToolResult(toolResults, 'find_reference_segments_for_inspiration');
    const txPlan = findToolResult(toolResults, 'build_inspiration_transcription_plan');
    const similar = similarRes && Array.isArray(similarRes.similar) ? similarRes.similar : [];
    const songs = songsRes && Array.isArray(songsRes.songs) ? songsRes.songs : [];
    const techniques = planRes && Array.isArray(planRes.techniques) ? planRes.techniques : [];
    const lessons = lessonsRes && Array.isArray(lessonsRes.lessons) ? lessonsRes.lessons : [];
    const detected = contextRes && Array.isArray(contextRes.detectedTechniques) ? contextRes.detectedTechniques : [];
    const analysis = context && context.analysis ? context.analysis : {};
    const detectedFallback = detected.length ? detected.map(function (t) { return t.name; }) :
      (Array.isArray(analysis.techniqueNames) ? analysis.techniqueNames : []);

    const parts = [];
    if (detectedFallback.length) {
      parts.push('当前上下文检测到的技法：' + detectedFallback.join('、') + '。');
    }
    if (similar.length) {
      parts.push('平台技法库中相关的相似/可替换技法：' + similar.map(function (t) {
        return t.name + '（' + t.relation + (t.from ? '，来自「' + t.from + '」' : '') + '）';
      }).join('、') + '。');
    }
    if (songs.length) {
      parts.push('其他音乐案例中可对照：' + songs.map(function (s) {
        return '《' + s.title + '》' + (s.matchedTechniques.length ? '（' + s.matchedTechniques.map(function (t) { return t.name; }).join('、') + '）' : '');
      }).join('、') + '。');
    }
    if (txPlan && txPlan.primarySegment) {
      const seg = txPlan.primarySegment;
      parts.push('已根据灵感匹配参考乐段《' + seg.title + '》' +
        (seg.bpm ? '（约 ' + seg.bpm + ' BPM' : '') +
        (seg.key ? ' · ' + seg.key : '') +
        (seg.bars ? ' · ' + seg.bars + ' 小节' : '') + '），并安排了 ' + txPlan.steps.length + ' 步扒谱学习计划：' +
        txPlan.steps.map(function (s) { return s.title; }).join(' → ') + '。');
    } else if (refsRes && refsRes.segments && refsRes.segments.length) {
      parts.push('可用的相关参考乐段：' + refsRes.segments.map(function (s) { return '《' + s.title + '》'; }).join('、') + '。');
    }
    if (techniques.length) {
      parts.push('已调度对应课程与练习：' + techniques.map(function (t) {
        return t.name + (t.lessons.length ? '（课程：' + t.lessons.map(function (l) { return l.title; }).join('、') + '）' : '');
      }).join('；') + '。');
    } else if (lessons.length) {
      parts.push('匹配到的课程：' + lessons.map(function (l) { return l.title; }).join('、') + '。');
    }
    if (!parts.length) {
      parts.push('暂时没有找到直接匹配的相似技法或课程；可以换一个关键词，或先分析一段音频让当前上下文更明确。');
    }

    const steps = [];
    const seenSteps = {};
    function addStep(text) {
      const value = String(text || '').trim();
      if (!value || seenSteps[value] || steps.length >= 8) return;
      seenSteps[value] = true;
      steps.push(value);
    }
    if (txPlan && Array.isArray(txPlan.steps)) {
      txPlan.steps.forEach(function (step) {
        addStep(step.title + '：' + step.detail);
      });
    }
    techniques.forEach(function (t) {
      (t.practiceSteps || []).forEach(addStep);
    });
    if (!steps.length) {
      lessons.forEach(function (lesson) {
        (lesson.steps || []).forEach(addStep);
      });
    }
    if (!steps.length) {
      addStep('先听一遍对应参考片段，只关注一个你想学的技法');
      addStep('在 8 小节实验室里只改一个变量，做出可听见的对比');
      addStep('写一句“我改了什么、听到了什么变化”，再决定是否保留');
    }

    const cautions = [
      '以上是只读建议：不会自动修改你的工程、音符或参数，也不会生成音频；最终由你自己听辨和决定。'
    ];
    if (Array.isArray(analysis.lowConfidenceBars) && analysis.lowConfidenceBars.length) {
      cautions.push('当前扒谱草稿有低置信度小节（第 ' + analysis.lowConfidenceBars.map(function (b) { return Number(b) + 1; }).join('、') + ' 小节），请以原声听辨为准。');
    }
    if (songs.length) {
      cautions.push('歌曲案例只提供平台整理的文字拆解与练习目标，不是原曲逐音总谱，也不内置原曲音频。');
    }
    if (txPlan && Array.isArray(txPlan.cautions)) {
      txPlan.cautions.forEach(function (c) { if (cautions.indexOf(c) === -1) cautions.push(c); });
    }

    const citations = [];
    const seenCit = {};
    function addCitation(type, name) {
      const key = type + ':' + name;
      if (!name || seenCit[key] || citations.length >= (Contract ? Contract.MAX_CITATIONS : 12)) return;
      seenCit[key] = true;
      citations.push({ type: type, name: String(name).slice(0, 120) });
    }
    detected.forEach(function (t) { addCitation('technique', t.name); });
    similar.forEach(function (t) { addCitation('technique', t.name); });
    techniques.forEach(function (t) {
      addCitation('technique', t.name);
      (t.lessons || []).forEach(function (l) { addCitation('lesson', l.title); });
      if (t.asset) addCitation('asset', t.asset.title);
    });
    lessons.forEach(function (l) { addCitation('lesson', l.title); });
    songs.forEach(function (s) { addCitation('song', s.title); });
    if (txPlan) {
      if (txPlan.primarySegment) addCitation('asset', txPlan.primarySegment.title);
      (txPlan.linkedLessons || []).forEach(function (l) { addCitation('lesson', l.title); });
    }

    const headline = txPlan && txPlan.primarySegment
      ? '按灵感安排的扒谱学习计划'
      : (similar.length ? '相似技法与具体练习建议' : (techniques.length ? '技法学习练习建议' : '技法查询结果'));
    return {
      headline: headline,
      explanation: parts.join(''),
      practiceSteps: steps,
      cautions: cautions,
      citations: citations
    };
  }

  async function run(query, options) {
    const opts = options || {};
    const tools = opts.tools;
    const context = opts.context || {};
    const q = cleanQuery(query);
    if (!tools || typeof tools.call !== 'function' || typeof tools.describe !== 'function') {
      throw new Error('缺少只读工具注册表');
    }
    if (!q) {
      return {
        readOnly: true, query: '', source: 'rules', answerSource: 'fallback',
        errors: ['问题为空'], plan: { source: 'rules', toolCalls: [], note: '' },
        toolResults: [], answer: composeFallbackAnswer('', [], context)
      };
    }
    const callLlm = typeof opts.callLlm === 'function' ? opts.callLlm : null;
    const llmAvailable = !!opts.llmAvailable && !!callLlm && !!Contract;
    const contextSummary = typeof opts.contextSummary === 'string' ? opts.contextSummary : '';
    const errors = [];
    const toolResults = [];
    let plan = null;

    if (llmAvailable) {
      try {
        const prompt = Contract.buildPlanPrompt({ query: q, contextSummary: contextSummary, tools: tools.describe() });
        const raw = await callLlm(prompt, { stage: 'plan' });
        const valid = Contract.validatePlanResponse(raw, { tools: tools.describe() });
        if (valid.ok) {
          const missing = validatePlanIntent(valid.value, q);
          if (missing) {
            errors.push('plan_missing_tool: ' + missing);
          } else {
            plan = { source: 'llm', toolCalls: valid.value.toolCalls, note: valid.value.note };
          }
        } else {
          errors.push('plan_invalid: ' + valid.errors.join('；'));
        }
      } catch (err) {
        errors.push('plan_error: ' + (err && err.message ? err.message : String(err)));
      }
    }
    if (!plan) {
      plan = {
        source: errors.length ? 'fallback' : 'rules',
        toolCalls: buildRulePlan(q, context, tools),
        note: errors.length ? 'LLM 调度不可用/未通过校验，已回退本地规则只读调度' : ''
      };
    }

    for (let i = 0; i < plan.toolCalls.length; i += 1) {
      const call = plan.toolCalls[i];
      let entry = null;
      try {
        const result = tools.call(call.tool, call.args);
        entry = { tool: call.tool, args: call.args || {}, reason: call.reason || '', ok: true, result: result };
      } catch (err) {
        entry = {
          tool: call.tool, args: call.args || {}, reason: call.reason || '', ok: false,
          error: err && err.message ? err.message : String(err)
        };
        errors.push('tool_error:' + call.tool + ': ' + entry.error);
      }
      toolResults.push(entry);
      if (typeof opts.onToolCall === 'function') {
        try { opts.onToolCall(entry); } catch (err) { /* 不阻断调度 */ }
      }
    }

    let answer = null;
    let answerSource = 'fallback';
    if (llmAvailable && toolResults.some(function (r) { return r.ok; })) {
      try {
        const prompt = Contract.buildAnswerPrompt({ query: q, contextSummary: contextSummary, toolResults: toolResults });
        const raw = await callLlm(prompt, { stage: 'answer' });
        const valid = Contract.validateAnswerResponse(raw);
        if (valid.ok) {
          answer = valid.value;
          answerSource = 'llm';
        } else {
          errors.push('answer_invalid: ' + valid.errors.join('；'));
        }
      } catch (err) {
        errors.push('answer_error: ' + (err && err.message ? err.message : String(err)));
      }
    }
    if (!answer) answer = composeFallbackAnswer(q, toolResults, context);

    return {
      readOnly: true,
      query: q,
      source: plan.source,
      answerSource: answerSource,
      llmRequested: llmAvailable,
      errors: errors,
      plan: plan,
      toolResults: toolResults,
      answer: answer
    };
  }

  return {
    INTENT_PATTERNS: INTENT_PATTERNS,
    buildRulePlan: buildRulePlan,
    validatePlanIntent: validatePlanIntent,
    composeFallbackAnswer: composeFallbackAnswer,
    run: run
  };
});
