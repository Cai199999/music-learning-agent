/*
 * 本机只读音频模型客户端（Basic Pitch ONNX 代理 /api/audio/*）
 * ------------------------------------------------------------
 * - checkHealth：探测本机音频模型服务是否可用（不可用时调用方回退浏览器本地 DSP）
 * - analyzeWav：把单声道 PCM16 WAV 字节发送到本机 /api/audio/analyze，并校验只读响应契约
 * - 返回结构统一为 { source: 'model'|'fallback'|'error', errors: [], value: null|payload }
 * - 只读契约：响应必须 readOnly=true，只接受音符事件（start/dur/midi/confidence）；
 *   发现写工程/生成音频等字段整体拒绝并回退。
 * - 不发送任何 API Key；音频只在同源/本机服务内存中处理，不落盘、不记录内容。
 */
(function (root) {
  'use strict';

  const DEFAULT_TIMEOUT_MS = 45000;
  const MAX_NOTES = 1000;
  const FORBIDDEN_FIELDS = ['patch', 'project', 'write', 'apply', 'audioUrl', 'generatedAudio', 'midiFile', 'wav'];

  function normalizeConfig(config) {
    const c = config || {};
    let fetchImpl = c.fetchImpl || null;
    if (!fetchImpl && typeof fetch === 'function') {
      const host = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      fetchImpl = host ? fetch.bind(host) : fetch;
    }
    const baseUrl = String(c.baseUrl || '').replace(/\/$/, '');
    return {
      baseUrl: baseUrl,
      healthEndpoint: c.healthEndpoint || (baseUrl + '/api/audio/health'),
      analyzeEndpoint: c.analyzeEndpoint || (baseUrl + '/api/audio/analyze'),
      timeoutMs: c.timeoutMs || DEFAULT_TIMEOUT_MS,
      fetchImpl: fetchImpl
    };
  }

  function hasForbiddenFields(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 3) return false;
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i += 1) {
      if (FORBIDDEN_FIELDS.indexOf(keys[i]) !== -1) return true;
      if (hasForbiddenFields(obj[keys[i]], depth + 1)) return true;
    }
    return false;
  }

  function validateBeatTracking(raw, errors) {
    if (raw === undefined || raw === null) return null;
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push('beatTracking 不是对象');
      return null;
    }
    const bpm = raw.bpm === null || raw.bpm === undefined ? null : Number(raw.bpm);
    if (bpm !== null && (!isFinite(bpm) || bpm < 30 || bpm > 300)) {
      errors.push('beatTracking.bpm 非法');
    }
    const confidence = Number(raw.confidence);
    const downbeatConfidence = raw.downbeatConfidence === undefined ? 0 : Number(raw.downbeatConfidence);
    if (!isFinite(confidence) || confidence < 0 || confidence > 1) errors.push('beatTracking.confidence 非法');
    if (!isFinite(downbeatConfidence) || downbeatConfidence < 0 || downbeatConfidence > 1) errors.push('beatTracking.downbeatConfidence 非法');
    const parseTimes = function (list, name, maxCount) {
      if (list === undefined || list === null) return [];
      if (!Array.isArray(list)) {
        errors.push('beatTracking.' + name + ' 不是数组');
        return [];
      }
      if (list.length > maxCount) errors.push('beatTracking.' + name + ' 超过上限');
      const out = [];
      list.slice(0, maxCount).forEach(function (value, index) {
        const t = Number(value);
        if (!isFinite(t) || t < 0 || t > 3600) {
          errors.push('beatTracking.' + name + '[' + index + '] 非法');
          return;
        }
        out.push(Math.round(t * 1000) / 1000);
      });
      out.sort(function (a, b) { return a - b; });
      return out;
    };
    const beats = parseTimes(raw.beats, 'beats', 4000);
    const downbeats = parseTimes(raw.downbeats, 'downbeats', 1000);
    return {
      engine: typeof raw.engine === 'string' ? raw.engine : 'numpy-beat-dp-v1',
      readOnly: true,
      bpm: bpm === null ? null : Math.round(bpm * 10) / 10,
      confidence: Math.round(confidence * 1000) / 1000,
      beats: beats,
      downbeats: downbeats,
      beatCount: beats.length,
      downbeatCount: downbeats.length,
      timeSignature: typeof raw.timeSignature === 'string' ? raw.timeSignature : '4/4',
      downbeatConfidence: Math.round(downbeatConfidence * 1000) / 1000,
      reason: typeof raw.reason === 'string' ? raw.reason : ''
    };
  }

  function validateAnalyzeResponse(data) {
    const errors = [];
    if (!data || typeof data !== 'object') {
      return { ok: false, errors: ['响应不是对象'], value: null };
    }
    if (hasForbiddenFields(data, 0)) {
      return { ok: false, errors: ['响应包含只读契约禁止字段（写工程/生成音频）'], value: null };
    }
    if (data.ok !== true) errors.push('ok 不为 true');
    if (data.readOnly !== true) errors.push('readOnly 必须为 true');
    if (typeof data.engine !== 'string' || !data.engine) errors.push('缺少 engine');
    if (!Array.isArray(data.notes)) errors.push('缺少 notes 数组');
    const notes = [];
    if (Array.isArray(data.notes)) {
      if (data.notes.length > MAX_NOTES) errors.push('notes 超过上限 ' + MAX_NOTES);
      data.notes.forEach(function (item, index) {
        if (index >= MAX_NOTES) return;
        if (!item || typeof item !== 'object') {
          errors.push('notes[' + index + '] 不是对象');
          return;
        }
        const start = Number(item.start);
        const dur = Number(item.dur);
        const midi = Number(item.midi);
        const confidence = Number(item.confidence);
        if (!isFinite(start) || start < 0 || start > 3600) {
          errors.push('notes[' + index + '].start 非法');
          return;
        }
        if (!isFinite(dur) || dur <= 0 || dur > 3600) {
          errors.push('notes[' + index + '].dur 非法');
          return;
        }
        if (!isFinite(midi) || midi < 0 || midi > 127) {
          errors.push('notes[' + index + '].midi 非法');
          return;
        }
        if (!isFinite(confidence) || confidence < 0 || confidence > 1) {
          errors.push('notes[' + index + '].confidence 非法');
          return;
        }
        notes.push({
          start: Math.round(start * 1000) / 1000,
          dur: Math.round(dur * 1000) / 1000,
          midi: Math.round(midi),
          confidence: Math.round(confidence * 1000) / 1000
        });
      });
    }
    const beatTracking = validateBeatTracking(data.beatTracking, errors);
    if (errors.length) return { ok: false, errors: errors.slice(0, 8), value: null };
    return {
      ok: true,
      errors: [],
      value: {
        engine: data.engine,
        model: typeof data.model === 'string' ? data.model : '',
        sampleRate: Number(data.sampleRate) || 22050,
        durationSec: Number(data.durationSec) || 0,
        noteCount: notes.length,
        notesTruncated: !!data.notesTruncated,
        notes: notes,
        beatTracking: beatTracking,
        limitations: Array.isArray(data.limitations) ? data.limitations.filter(function (x) { return typeof x === 'string'; }).slice(0, 8) : [],
        readOnly: true
      }
    };
  }

  async function fetchJsonWithTimeout(cfg, url, options) {
    if (!cfg.fetchImpl) throw new Error('当前环境没有 fetch，无法调用本机音频模型');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, cfg.timeoutMs) : null;
    try {
      const opts = Object.assign({ signal: controller ? controller.signal : undefined }, options || {});
      const response = await cfg.fetchImpl(url, opts);
      if (!response || response.ok === false) {
        let detail = '';
        try {
          if (response && typeof response.json === 'function') {
            const body = await response.json();
            detail = body && body.error ? String(body.error) : '';
          } else if (response && typeof response.text === 'function') {
            detail = String(await response.text()).slice(0, 200);
          }
        } catch (err) { detail = ''; }
        throw new Error('音频模型 HTTP ' + (response ? response.status : '?') + (detail ? ': ' + detail : ''));
      }
      return await response.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function checkHealth(config) {
    const cfg = normalizeConfig(config);
    try {
      const data = await fetchJsonWithTimeout(cfg, cfg.healthEndpoint, { method: 'GET', cache: 'no-store' });
      const available = !!(data && data.available === true);
      return {
        checked: true,
        available: available,
        engine: data && data.engine ? String(data.engine) : '',
        model: available && data.model ? String(data.model) : '',
        reason: available ? '' : String((data && data.reason) || 'unavailable').slice(0, 200),
        readOnly: true,
        error: ''
      };
    } catch (err) {
      return {
        checked: true,
        available: false,
        engine: '',
        model: '',
        reason: 'health_check_failed',
        readOnly: true,
        error: err && err.message ? err.message : String(err)
      };
    }
  }

  async function analyzeWav(wavBytes, config) {
    const cfg = normalizeConfig(config);
    if (!(wavBytes instanceof Uint8Array) || !wavBytes.length) {
      return { source: 'error', errors: ['缺少 WAV 音频数据'], value: null };
    }
    try {
      const data = await fetchJsonWithTimeout(cfg, cfg.analyzeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavBytes
      });
      const validated = validateAnalyzeResponse(data);
      if (!validated.ok) {
        return { source: 'fallback', errors: validated.errors, value: null };
      }
      return { source: 'model', errors: [], value: validated.value };
    } catch (err) {
      return { source: 'error', errors: [err && err.message ? err.message : String(err)], value: null };
    }
  }

  const api = {
    DEFAULT_TIMEOUT_MS: DEFAULT_TIMEOUT_MS,
    MAX_NOTES: MAX_NOTES,
    normalizeConfig: normalizeConfig,
    validateAnalyzeResponse: validateAnalyzeResponse,
    checkHealth: checkHealth,
    analyzeWav: analyzeWav
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AudioModelClient = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
