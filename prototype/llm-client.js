/*
 * LLM 文本意图分析客户端适配器（Phase 2.2）
 * ------------------------------------------------------------
 * - 构造只读提示词（LLMContract.buildIntentPrompt）
 * - 调用 OpenAI 兼容的 Chat Completions 接口（默认 DeepSeek endpoint，可配置）
 * - 响应必须通过 LLMContract.validateIntentResponse 校验
 * - 任何失败（超时/HTTP/非法 JSON/越权字段/未知 intent）自动回退到调用方提供的规则 fallback
 *
 * 注意：本模块不内置任何 API Key；密钥只在运行时通过配置/环境变量传入。
 * 不在测试中发真实网络请求（fetch 可注入 mock）。
 */
(function (root) {
  'use strict';

  let Contract = root && root.LLMContract ? root.LLMContract : null;
  if (!Contract && typeof require === 'function') {
    try { Contract = require('./llm-contract.js'); } catch (err) { Contract = null; }
  }

  function normalizeConfig(config) {
    const c = config || {};
    const env = (typeof process !== 'undefined' && process.env) ? process.env : {};
    let fetchImpl = c.fetchImpl || null;
    if (!fetchImpl && typeof fetch === 'function') {
      // 浏览器里 window.fetch 需要绑定 this，避免 Illegal invocation
      const host = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      fetchImpl = host ? fetch.bind(host) : fetch;
    }
    return {
      endpoint: c.endpoint || env.LLM_ENDPOINT || 'https://api.deepseek.com/chat/completions',
      apiKey: c.apiKey !== undefined ? c.apiKey : (env.LLM_API_KEY || env.DEEPSEEK_API_KEY || ''),
      model: c.model || env.LLM_MODEL || 'deepseek-chat',
      timeoutMs: c.timeoutMs || Number(env.LLM_TIMEOUT_MS) || 20000,
      temperature: c.temperature === undefined ? 0.2 : c.temperature,
      fetchImpl: fetchImpl,
      extraHeaders: c.extraHeaders || {}
    };
  }

  async function callChat(prompt, config) {
    const cfg = normalizeConfig(config);
    if (!Contract) throw new Error('LLMContract 未加载');
    if (!cfg.fetchImpl) throw new Error('当前环境没有 fetch，无法调用 LLM');
    if (!cfg.endpoint) throw new Error('缺少 LLM endpoint');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, cfg.timeoutMs) : null;
    try {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, cfg.extraHeaders || {});
      if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey;
      const response = await cfg.fetchImpl(cfg.endpoint, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          model: cfg.model,
          temperature: cfg.temperature,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user }
          ],
          response_format: { type: 'json_object' }
        }),
        signal: controller ? controller.signal : undefined
      });
      if (!response || response.ok === false) {
        let detail = '';
        if (response && typeof response.text === 'function') {
          try { detail = await response.text(); } catch (err) { detail = ''; }
        }
        throw new Error('LLM HTTP ' + (response ? response.status : '?') + (detail ? ': ' + String(detail).slice(0, 200) : ''));
      }
      const data = await response.json();
      const content = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : null;
      if (!content) throw new Error('LLM 响应缺少 choices[0].message.content');
      return content;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * 分析文本意图；返回：
   * { source: 'llm'|'fallback'|'invalid'|'error', errors: [], value:, routeInput?: }
   * options: { intents, techniques, fallback: async(input, errors) => ruleValue }
   */
  async function analyzeIntent(input, options, config) {
    const opts = options || {};
    const contractOptions = { intents: opts.intents, techniques: opts.techniques };
    const fallback = typeof opts.fallback === 'function' ? opts.fallback : null;
    if (!Contract) {
      const errors = ['LLMContract 未加载'];
      if (fallback) return { source: 'fallback', errors: errors, value: await fallback(input, errors) };
      return { source: 'error', errors: errors, value: null };
    }
    let content = null;
    try {
      const prompt = Contract.buildIntentPrompt(input, contractOptions);
      content = await callChat(prompt, config);
      const validated = Contract.validateIntentResponse(content, contractOptions);
      if (!validated.ok) {
        if (fallback) {
          return { source: 'fallback', errors: validated.errors, value: await fallback(input, validated.errors), raw: content };
        }
        return { source: 'invalid', errors: validated.errors, value: null, raw: content };
      }
      return {
        source: 'llm',
        errors: [],
        value: validated.value,
        routeInput: Contract.toRouteInput(validated.value, input)
      };
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      if (fallback) {
        return { source: 'fallback', errors: [message], value: await fallback(input, [message]) };
      }
      return { source: 'error', errors: [message], value: null };
    }
  }

  const api = {
    normalizeConfig: normalizeConfig,
    callChat: callChat,
    analyzeIntent: analyzeIntent
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LLMClient = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
