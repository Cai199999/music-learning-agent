/*
 * 技法学习调度 Agent 的只读契约（纯逻辑、无 DOM）
 * ------------------------------------------------------------
 * - buildPlanPrompt / validatePlanResponse：LLM 只负责选择允许的只读工具，输出 toolCalls JSON
 * - buildAnswerPrompt / validateAnswerResponse：LLM 只能根据工具结果组织学习建议
 * - 任何写工程/改参数/生成音频字段或未知工具都会被拒绝，调用方回退规则调度
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AgentContract = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_TOOL_CALLS = 4;
  const MAX_STEPS = 8;
  const MAX_CAUTIONS = 5;
  const MAX_CITATIONS = 12;
  const FORBIDDEN_FIELDS = [
    'patch', 'projectPatch', 'project', 'write', 'writeNotes', 'writeMidi', 'writeState',
    'mutate', 'apply', 'applyPatch', 'setProject', 'updateProject', 'saveState', 'save',
    'renderAudio', 'generateAudio', 'generatedAudio', 'audioUrl', 'midiFile', 'delete', 'remove'
  ];

  function hasForbiddenFields(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 5) return false;
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i += 1) {
      if (FORBIDDEN_FIELDS.indexOf(keys[i]) !== -1) return true;
      if (hasForbiddenFields(obj[keys[i]], depth + 1)) return true;
    }
    return false;
  }

  function parseJsonLoose(raw) {
    let text = String(raw === undefined || raw === null ? '' : raw).trim();
    if (!text) return null;
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
    if (fence) text = fence[1].trim();
    try {
      return JSON.parse(text);
    } catch (err) {
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(text.slice(start, end + 1));
        } catch (err2) {
          return null;
        }
      }
      return null;
    }
  }

  function trimText(value, maxLen) {
    return String(value === undefined || value === null ? '' : value).trim().slice(0, maxLen);
  }

  function allowedToolNames(tools) {
    const list = Array.isArray(tools) ? tools : [];
    return list.map(function (t) {
      if (typeof t === 'string') return t;
      return t && typeof t.name === 'string' ? t.name : '';
    }).filter(Boolean);
  }

  function toolCatalogText(tools) {
    const list = Array.isArray(tools) ? tools : [];
    return list.map(function (tool, index) {
      const args = tool && tool.args && typeof tool.args === 'object' ? tool.args : {};
      const argLines = Object.keys(args).map(function (key) { return key + '（' + args[key] + '）'; });
      return (index + 1) + '. ' + tool.name + '：' + (tool.description || '') +
        (argLines.length ? '；参数：' + argLines.join('、') : '；无参数');
    }).join('\n');
  }

  function buildPlanPrompt(input) {
    const data = input || {};
    const query = trimText(data.query, 500);
    const contextSummary = trimText(data.contextSummary || '', 1200);
    const tools = Array.isArray(data.tools) ? data.tools : [];
    const system = [
      '你是音乐学习平台的“只读技法调度 Agent”。你只负责选择合适的只读工具并给出调用理由。',
      '硬性限制：不能修改工程/播放参数/课程进度，不能写音符，不能生成或渲染音频，不能替用户做最终创作决定。',
      '可用工具：',
      toolCatalogText(tools),
      '只输出一个 JSON 对象，不要输出 Markdown 或解释文字。格式：',
      '{"toolCalls":[{"tool":"工具名","args":{},"reason":"为什么调用"}],"note":"给用户的简短说明"}',
      '- toolCalls 为 1 到 ' + MAX_TOOL_CALLS + ' 个；tool 必须来自上面的可用工具，不得编造工具或技法 id。',
      '- args 必须是普通对象，只能使用该工具声明的参数。',
      '- 如用户问“相似技法”，必须包含 search_similar_techniques；问“其他音乐/哪些歌/案例”必须包含 find_songs_with_technique；问“怎么学/怎么练/具体/步骤/教我/练习”必须包含 get_technique_learning_plan；问“灵感/风格乐段/扒谱计划/把扒谱放进学习计划”必须包含 build_inspiration_transcription_plan（可同时调用 find_reference_segments_for_inspiration 查询参考乐段）。',
      '- 多样诉求可以组合调用（最多 ' + MAX_TOOL_CALLS + ' 个工具），但只选择与用户问题直接相关的工具。',
      '- 当前平台上下文摘要：' + (contextSummary || '（无）')
    ].join('\n');
    return { system: system, user: query || '请根据当前音乐分析推荐相似的技法和具体练习步骤。' };
  }

  function validatePlanResponse(raw, options) {
    const opts = options || {};
    const allowed = allowedToolNames(opts.tools);
    const data = typeof raw === 'string' ? parseJsonLoose(raw) : raw;
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, errors: ['响应不是 JSON 对象'], value: null };
    }
    if (hasForbiddenFields(data, 0)) {
      return { ok: false, errors: ['响应包含只读契约禁止的写操作/生成音频字段'], value: null };
    }
    if (!Array.isArray(data.toolCalls)) errors.push('缺少 toolCalls 数组');
    const calls = [];
    if (Array.isArray(data.toolCalls)) {
      if (data.toolCalls.length < 1) errors.push('至少需要 1 个工具调用');
      if (data.toolCalls.length > MAX_TOOL_CALLS) errors.push('工具调用超过上限 ' + MAX_TOOL_CALLS);
      data.toolCalls.slice(0, MAX_TOOL_CALLS).forEach(function (call, index) {
        if (!call || typeof call !== 'object' || Array.isArray(call)) {
          errors.push('toolCalls[' + index + '] 不是对象');
          return;
        }
        const tool = typeof call.tool === 'string' ? call.tool.trim() : '';
        if (!tool) {
          errors.push('toolCalls[' + index + '].tool 缺失');
          return;
        }
        if (allowed.indexOf(tool) === -1) {
          errors.push('未知工具: ' + tool);
          return;
        }
        let args = call.args === undefined || call.args === null ? {} : call.args;
        if (typeof args !== 'object' || Array.isArray(args)) {
          errors.push('toolCalls[' + index + '].args 必须是对象');
          return;
        }
        if (hasForbiddenFields(args, 0)) {
          errors.push('toolCalls[' + index + '].args 含禁止字段');
          return;
        }
        if (args.query !== undefined && typeof args.query !== 'string') {
          errors.push('toolCalls[' + index + '].args.query 必须是字符串');
          return;
        }
        if (args.techniqueIds !== undefined && !Array.isArray(args.techniqueIds)) {
          errors.push('toolCalls[' + index + '].args.techniqueIds 必须是数组');
          return;
        }
        if (Array.isArray(args.techniqueIds) && args.techniqueIds.some(function (x) { return typeof x !== 'string'; })) {
          errors.push('toolCalls[' + index + '].args.techniqueIds 元素必须是字符串');
          return;
        }
        const normalizedArgs = {};
        if (args.query !== undefined) normalizedArgs.query = trimText(args.query, 200);
        if (args.techniqueIds !== undefined) {
          normalizedArgs.techniqueIds = args.techniqueIds.slice(0, 6).map(function (x) { return trimText(x, 64); }).filter(Boolean);
        }
        if (args.limit !== undefined) normalizedArgs.limit = Number(args.limit);
        if (args.maxTechniques !== undefined) normalizedArgs.maxTechniques = Number(args.maxTechniques);
        calls.push({
          tool: tool,
          args: normalizedArgs,
          reason: trimText(call.reason || '', 160)
        });
      });
    }
    if (!calls.length && !errors.length) errors.push('没有可执行的工具调用');
    if (errors.length) return { ok: false, errors: errors.slice(0, 8), value: null };
    return {
      ok: true,
      errors: [],
      value: {
        toolCalls: calls,
        note: trimText(data.note || '', 240)
      }
    };
  }

  function compactToolResultsForPrompt(toolResults) {
    const list = Array.isArray(toolResults) ? toolResults : [];
    return list.slice(0, 8).map(function (item) {
      return {
        tool: item.tool,
        ok: !!item.ok,
        error: item.error || '',
        result: item.ok ? item.result : null
      };
    });
  }

  function buildAnswerPrompt(input) {
    const data = input || {};
    const query = trimText(data.query, 500);
    const contextSummary = trimText(data.contextSummary || '', 800);
    const results = compactToolResultsForPrompt(data.toolResults);
    const system = [
      '你是音乐学习平台的技法学习助手。请只根据下面提供的“只读工具结果”回答用户，帮助其理解相似技法和具体怎么练。',
      '硬性限制：不要声称已经修改工程/音符/参数，不要生成音频，不要编造工具结果里没有的歌曲、课程或技法；不确定时提醒用户自己听辨确认。',
      '只输出一个 JSON 对象，不要输出 Markdown。格式：',
      '{"headline":"一句话标题","explanation":"2-4 句解释","practiceSteps":["可执行步骤"],"cautions":["注意事项"],"citations":[{"type":"lesson|song|asset|technique","name":"引用名称"}]}',
      '- practiceSteps 1–8 条，尽量具体、可在 8 小节实验室里动手完成。',
      '- cautions 0–5 条，包含“只读建议、需自己决定”的提醒。',
      '- citations 从工具结果中选真实名称。',
      '- 当前上下文摘要：' + (contextSummary || '（无）')
    ].join('\n');
    return {
      system: system,
      user: '用户问题：' + (query || '有哪些相似技法，我该怎么练？') + '\n\n只读工具结果：\n' + JSON.stringify(results, null, 2)
    };
  }

  function validateAnswerResponse(raw) {
    const data = typeof raw === 'string' ? parseJsonLoose(raw) : raw;
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, errors: ['响应不是 JSON 对象'], value: null };
    }
    if (hasForbiddenFields(data, 0)) {
      return { ok: false, errors: ['响应包含只读契约禁止的写操作/生成音频字段'], value: null };
    }
    const headline = trimText(data.headline, 120);
    const explanation = trimText(data.explanation, 600);
    if (!headline) errors.push('缺少 headline');
    if (!explanation) errors.push('缺少 explanation');
    const steps = [];
    if (!Array.isArray(data.practiceSteps) || !data.practiceSteps.length) {
      errors.push('practiceSteps 需要是 1–' + MAX_STEPS + ' 条字符串');
    } else {
      data.practiceSteps.slice(0, MAX_STEPS).forEach(function (step) {
        const text = trimText(step, 260);
        if (text) steps.push(text);
      });
      if (!steps.length) errors.push('practiceSteps 没有有效步骤');
    }
    const cautions = [];
    if (data.cautions !== undefined && !Array.isArray(data.cautions)) errors.push('cautions 必须是数组');
    if (Array.isArray(data.cautions)) {
      data.cautions.slice(0, MAX_CAUTIONS).forEach(function (item) {
        const text = trimText(item, 260);
        if (text) cautions.push(text);
      });
    }
    const citations = [];
    if (data.citations !== undefined && !Array.isArray(data.citations)) errors.push('citations 必须是数组');
    if (Array.isArray(data.citations)) {
      data.citations.slice(0, MAX_CITATIONS).forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        const type = ['lesson', 'song', 'asset', 'technique'].indexOf(item.type) !== -1 ? item.type : 'technique';
        const name = trimText(item.name, 120);
        if (name) citations.push({ type: type, name: name });
      });
    }
    if (errors.length) return { ok: false, errors: errors.slice(0, 8), value: null };
    return {
      ok: true,
      errors: [],
      value: {
        headline: headline,
        explanation: explanation,
        practiceSteps: steps,
        cautions: cautions,
        citations: citations
      }
    };
  }

  return {
    MAX_TOOL_CALLS: MAX_TOOL_CALLS,
    MAX_STEPS: MAX_STEPS,
    MAX_CAUTIONS: MAX_CAUTIONS,
    MAX_CITATIONS: MAX_CITATIONS,
    FORBIDDEN_FIELDS: FORBIDDEN_FIELDS,
    parseJsonLoose: parseJsonLoose,
    buildPlanPrompt: buildPlanPrompt,
    validatePlanResponse: validatePlanResponse,
    buildAnswerPrompt: buildAnswerPrompt,
    validateAnswerResponse: validateAnswerResponse
  };
});
