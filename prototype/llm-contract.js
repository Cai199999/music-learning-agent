/*
 * LLM 只读输出契约（Phase 2.2）
 * ------------------------------------------------------------
 * 目标：为未来接 LLM 文本意图分析定义可验证的结构化契约：
 * - 输入：用户表达文本 + 水平/目标 + 平台允许的 intent / technique 列表
 * - 输出：2–4 个候选感受（分数合计 100）、关键词、6 个表达轴、摘要、技法 id 列表
 * - 只读约束：禁止任何写音符/写工程/生成音频字段；未知 intent 拒绝；技法过滤到允许集合
 * - 解析失败或校验失败时由调用方回退到规则分类（DEMO.classify / DEMO.buildRoute）
 *
 * 该模块不发网络请求，可被 Node 测试与后续后端/前端同时复用。
 */
(function (root) {
  'use strict';

  const AXIS_KEYS = ['brightness', 'warmth', 'density', 'tension', 'distance', 'roughness'];

  // 只读契约：这些字段一旦出现，说明模型试图越过“只建议、不代写”的边界
  const FORBIDDEN_KEYS = [
    'writeMidi', 'writeNotes', 'applySuggestion', 'apply', 'renderAudio',
    'generatedAudio', 'audio', 'midi', 'melody', 'notes', 'projectPatch'
  ];

  function stripCodeFence(text) {
    const value = String(text || '').trim();
    const match = value.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return match ? match[1].trim() : value;
  }

  function clampNumber(value, min, max) {
    const n = Number(value);
    if (!isFinite(n)) return null;
    return Math.max(min, Math.min(max, n));
  }

  function allowedIntentKeys(options) {
    const intents = options && options.intents;
    if (Array.isArray(intents)) return intents.slice();
    if (intents && typeof intents === 'object') return Object.keys(intents);
    return [];
  }

  function intentLabel(key, options) {
    const intents = options && options.intents;
    if (intents && !Array.isArray(intents) && intents[key] && intents[key].label) return intents[key].label;
    return key;
  }

  function allowedTechniqueKeys(options) {
    const techniques = options && options.techniques;
    if (Array.isArray(techniques)) return techniques.slice();
    if (techniques && typeof techniques === 'object') return Object.keys(techniques);
    return [];
  }

  // 构造给 LLM 的提示词（只读 + JSON schema）；不包含任何密钥/网络逻辑
  function buildIntentPrompt(input, options) {
    const opts = options || {};
    const safe = input || {};
    const intentKeys = allowedIntentKeys(opts);
    const techniqueKeys = allowedTechniqueKeys(opts);
    const schema = {
      candidates: [
        { key: intentKeys[0] || 'lonely', score: 60 },
        { key: intentKeys[1] || 'warm', score: 40 }
      ],
      keywords: ['关键词1', '关键词2'],
      axes: {
        brightness: 0,
        warmth: 0,
        density: 0,
        tension: 0,
        distance: 0,
        roughness: 0
      },
      summary: '一句话说明你为什么这样判断（只作为候选，不确定感受）',
      techniques: [techniqueKeys[0] || 'space', techniqueKeys[1] || 'descending']
    };
    return {
      system: [
        '你是音乐灵感捕获与学习平台的分析助手，只做分析、候选与解释。',
        '严格遵守只读契约：禁止写音符、禁止修改工程、禁止生成或合成音频、禁止替用户做音乐决定。',
        '必须以多候选方式给出感受（2–4 个），不允许只给一个确定标签；分数合计 100。',
        '只能使用提供的 allowedIntents 作为候选 key、allowedTechniques 作为技法 id。',
        '表达轴六个值均为 -1 到 1 的数字：brightness 明(+)/暗(-)、warmth 暖(+)/冷(-)、density 密(+)/疏(-)、tension 紧(+)/松(-)、distance 远(+)/近(-)、roughness 粗(+)/细(-)。',
        '只输出一个 JSON 对象，不要 Markdown、不要额外解释文字。'
      ].join('\n'),
      user: JSON.stringify({
        text: String(safe.text || ''),
        mode: safe.mode || 'express',
        level: safe.level || '完全零基础',
        target: safe.target || '8 小节草稿',
        allowedIntents: intentKeys,
        allowedTechniques: techniqueKeys,
        responseSchema: schema
      }),
      schema: schema
    };
  }

  // 校验/规范化 LLM 响应；返回 { ok, errors, value }，value 为只读结果
  function validateIntentResponse(raw, options) {
    const opts = options || {};
    const errors = [];
    let obj = raw;
    if (typeof raw === 'string') {
      const stripped = stripCodeFence(raw);
      try {
        obj = JSON.parse(stripped);
      } catch (err) {
        return { ok: false, errors: ['JSON 解析失败: ' + err.message], value: null };
      }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, errors: ['响应顶层必须是 JSON 对象'], value: null };
    }

    FORBIDDEN_KEYS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        errors.push('响应包含只读契约禁止的字段: ' + key);
      }
    });

    const intentKeys = allowedIntentKeys(opts);
    if (!Array.isArray(obj.candidates) || obj.candidates.length < 2 || obj.candidates.length > 4) {
      errors.push('candidates 必须包含 2–4 个候选感受');
    }
    const seen = {};
    const candidates = [];
    (Array.isArray(obj.candidates) ? obj.candidates : []).forEach(function (cand, index) {
      if (!cand || typeof cand !== 'object') {
        errors.push('candidates[' + index + '] 不是对象');
        return;
      }
      const key = String(cand.key || '');
      if (!key) {
        errors.push('candidates[' + index + '] 缺少 key');
        return;
      }
      if (intentKeys.length && intentKeys.indexOf(key) === -1) {
        errors.push('未知 intent key: ' + key);
        return;
      }
      if (seen[key]) return;
      const score = Number(cand.score);
      if (!isFinite(score) || score < 0) {
        errors.push('候选分数非法: ' + key);
        return;
      }
      seen[key] = true;
      candidates.push({ key: key, label: intentLabel(key, opts), score: score });
    });
    if (candidates.length < 2) errors.push('有效 candidates 少于 2 个');

    let axes = null;
    if (obj.axes !== undefined) {
      if (!obj.axes || typeof obj.axes !== 'object' || Array.isArray(obj.axes)) {
        errors.push('axes 必须是对象');
      } else {
        axes = {};
        AXIS_KEYS.forEach(function (axis) {
          if (obj.axes[axis] === undefined) {
            axes[axis] = 0;
            return;
          }
          const value = clampNumber(obj.axes[axis], -1, 1);
          if (value === null) errors.push('axes.' + axis + ' 不是数字');
          else axes[axis] = Math.round(value * 100) / 100;
        });
      }
    }

    let keywords = [];
    if (obj.keywords !== undefined) {
      if (!Array.isArray(obj.keywords)) {
        errors.push('keywords 必须是数组');
      } else {
        keywords = obj.keywords.filter(function (word) { return typeof word === 'string' && word.trim(); })
          .map(function (word) { return word.trim().slice(0, 24); }).slice(0, 8);
      }
    }

    let summary = '';
    if (obj.summary !== undefined) {
      if (typeof obj.summary !== 'string') errors.push('summary 必须是字符串');
      else summary = obj.summary.trim().slice(0, 400);
    }

    const allowedTechniques = allowedTechniqueKeys(opts);
    const techniques = [];
    if (obj.techniques !== undefined) {
      if (!Array.isArray(obj.techniques)) {
        errors.push('techniques 必须是数组');
      } else {
        obj.techniques.forEach(function (id) {
          if (typeof id !== 'string') return;
          if (allowedTechniques.length && allowedTechniques.indexOf(id) === -1) return;
          if (techniques.indexOf(id) === -1) techniques.push(id);
        });
      }
    }

    if (errors.length) return { ok: false, errors: errors, value: null };

    // 候选按分数降序并归一化为合计 100 的整数
    candidates.sort(function (a, b) { return b.score - a.score; });
    const sum = candidates.reduce(function (s, c) { return s + c.score; }, 0);
    if (sum <= 0) return { ok: false, errors: ['候选分数合计必须大于 0'], value: null };
    let running = 0;
    candidates.forEach(function (c, index) {
      if (index === candidates.length - 1) {
        c.score = Math.max(0, 100 - running);
      } else {
        c.score = Math.round((c.score / sum) * 100);
        running += c.score;
      }
    });

    return {
      ok: true,
      errors: [],
      value: {
        candidates: candidates,
        keywords: keywords,
        axes: axes,
        summary: summary,
        techniques: techniques
      }
    };
  }

  // 把校验后的只读结果转为 DEMO.buildRoute 的输入参数；不修改任何工程数据
  function toRouteInput(value, baseInput) {
    const safe = baseInput || {};
    const valid = value || {};
    const keys = (valid.candidates || []).map(function (c) { return c.key; });
    return {
      mode: safe.mode || 'express',
      text: String(safe.text || ''),
      level: safe.level || '完全零基础',
      target: safe.target || '8 小节草稿',
      selectedIntents: keys,
      extraTechniques: Array.isArray(valid.techniques) ? valid.techniques.slice() : undefined,
      audioKeywords: Array.isArray(valid.keywords) && valid.keywords.length ? valid.keywords.slice() : undefined
    };
  }

  const api = {
    AXIS_KEYS: AXIS_KEYS,
    FORBIDDEN_KEYS: FORBIDDEN_KEYS,
    stripCodeFence: stripCodeFence,
    buildIntentPrompt: buildIntentPrompt,
    validateIntentResponse: validateIntentResponse,
    toRouteInput: toRouteInput
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LLMContract = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
