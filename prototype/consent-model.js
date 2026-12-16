/*
 * 授权与同意模型（版权确认 / 可选模型训练用途）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - 两个独立 scope：
 *       audio_rights ：上传/录音前的版权与授权确认（使用扒谱/音频分析功能所必需）
 *       training_use ：是否允许将去标识化的“扒谱结果”用于改进模型训练（完全可选，默认关闭，可撤回）
 *   - 每个同意记录带 policyVersion / grantedAt / revokedAt，便于追溯与撤回
 *   - 不保存原始音频；当前只负责本地同意状态与事件摘要，后续后端需按 consentId/policyVersion 执行训练数据筛选与撤回删除
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ConsentModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const POLICY_VERSION = '2026-12-16-v1';
  const SCOPES = ['audio_rights', 'training_use'];
  const SCOPE_LABELS = {
    audio_rights: '音频上传/录音版权与授权确认',
    training_use: '扒谱结果用于改进模型训练（可选）'
  };

  function emptyRecord() {
    return {
      granted: false,
      policyVersion: null,
      grantedAt: null,
      revokedAt: null
    };
  }

  function createDefaultConsents() {
    const consents = {};
    SCOPES.forEach(function (scope) { consents[scope] = emptyRecord(); });
    return consents;
  }

  function normalizeRecord(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      granted: !!source.granted,
      policyVersion: typeof source.policyVersion === 'string' ? source.policyVersion : null,
      grantedAt: typeof source.grantedAt === 'string' ? source.grantedAt : null,
      revokedAt: typeof source.revokedAt === 'string' ? source.revokedAt : null
    };
  }

  function normalizeConsents(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    SCOPES.forEach(function (scope) {
      out[scope] = normalizeRecord(source[scope]);
    });
    return out;
  }

  // 修改某个 scope 的同意状态；返回新对象（不修改入参），并记录时间与 policyVersion
  function setConsent(consents, scope, granted, options) {
    if (SCOPES.indexOf(scope) === -1) {
      return { changed: false, reason: '未知同意范围', consents: normalizeConsents(consents), before: null, after: null };
    }
    const opts = options || {};
    const current = normalizeConsents(consents);
    const before = Object.assign({}, current[scope]);
    const next = Object.assign({}, before);
    const want = !!granted;
    const now = opts.now || new Date().toISOString();
    const policyVersion = opts.policyVersion || POLICY_VERSION;
    if (want) {
      next.granted = true;
      next.policyVersion = policyVersion;
      next.grantedAt = before.granted && before.policyVersion === policyVersion ? (before.grantedAt || now) : now;
      next.revokedAt = null;
    } else {
      next.granted = false;
      next.policyVersion = policyVersion;
      next.revokedAt = before.granted ? now : (before.revokedAt || null);
      if (!before.grantedAt) next.grantedAt = null;
    }
    const changed = JSON.stringify(before) !== JSON.stringify(next);
    current[scope] = next;
    return {
      changed: changed,
      scope: scope,
      before: before,
      after: Object.assign({}, next),
      consents: current
    };
  }

  function hasConsent(consents, scope, policyVersion) {
    const safe = normalizeConsents(consents);
    const record = safe[scope];
    if (!record || !record.granted) return false;
    const required = policyVersion || POLICY_VERSION;
    return record.policyVersion === required;
  }

  function summarizeConsents(consents) {
    const safe = normalizeConsents(consents);
    const out = {};
    SCOPES.forEach(function (scope) {
      const record = safe[scope];
      out[scope] = {
        granted: record.granted,
        active: hasConsent(safe, scope),
        policyVersion: record.policyVersion,
        grantedAt: record.grantedAt,
        revokedAt: record.revokedAt,
        label: SCOPE_LABELS[scope]
      };
    });
    return out;
  }

  return {
    POLICY_VERSION: POLICY_VERSION,
    SCOPES: SCOPES,
    SCOPE_LABELS: SCOPE_LABELS,
    createDefaultConsents: createDefaultConsents,
    normalizeConsents: normalizeConsents,
    setConsent: setConsent,
    hasConsent: hasConsent,
    summarizeConsents: summarizeConsents
  };
});
