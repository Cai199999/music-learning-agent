/*
 * 本地存储适配层（Phase 2 工程化：可替换存储）
 * ------------------------------------------------------------
 * 当前默认实现：浏览器 localStorage；不可用或写入失败时退回内存存储。
 * 对外只暴露 load / save / clear / getLastError 等最小接口，
 * 后续接入后端同步时可在不改 UI 逻辑的前提下替换为远端适配器。
 *
 * 存储信封：{ schemaVersion, savedAt, state }
 * 兼容旧数据：如果读到的是未包裹的 state 对象，则按旧版直接返回。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StorageAdapter = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CURRENT_SCHEMA_VERSION = 2;
  const DEFAULT_KEY = 'music-expression-demo-v1';

  function createMemoryBackend() {
    const store = {};
    return {
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
      },
      setItem: function (key, value) {
        store[key] = String(value);
      },
      removeItem: function (key) {
        delete store[key];
      }
    };
  }

  function resolveBackend(provided) {
    if (provided && typeof provided.getItem === 'function' &&
      typeof provided.setItem === 'function' && typeof provided.removeItem === 'function') {
      return { backend: provided, kind: 'custom' };
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        const probe = '__music_learning_storage_probe__';
        localStorage.setItem(probe, '1');
        localStorage.removeItem(probe);
        return { backend: localStorage, kind: 'localStorage' };
      }
    } catch (err) {
      // 隐私模式/配额/禁用 localStorage → 退回内存
    }
    return { backend: createMemoryBackend(), kind: 'memory' };
  }

  function createAdapter(options) {
    const opts = options || {};
    const key = opts.key || DEFAULT_KEY;
    const schemaVersion = opts.schemaVersion || CURRENT_SCHEMA_VERSION;
    const resolved = resolveBackend(opts.backend);
    let lastError = null;

    function normalizeLoaded(parsed) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      if (parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)) {
        return parsed.state;
      }
      return parsed;
    }

    return {
      key: key,
      kind: resolved.kind,
      schemaVersion: schemaVersion,

      isPersistent: function () {
        return resolved.kind !== 'memory';
      },

      load: function () {
        lastError = null;
        try {
          const raw = resolved.backend.getItem(key);
          if (raw === null || raw === undefined || raw === '') return null;
          return normalizeLoaded(JSON.parse(raw));
        } catch (err) {
          lastError = err;
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('storage load failed', err);
          }
          return null;
        }
      },

      save: function (state) {
        lastError = null;
        try {
          const envelope = {
            schemaVersion: schemaVersion,
            savedAt: new Date().toISOString(),
            state: state
          };
          resolved.backend.setItem(key, JSON.stringify(envelope));
          return true;
        } catch (err) {
          lastError = err;
          return false;
        }
      },

      clear: function () {
        lastError = null;
        try {
          resolved.backend.removeItem(key);
          return true;
        } catch (err) {
          lastError = err;
          return false;
        }
      },

      getLastError: function () {
        return lastError;
      }
    };
  }

  return {
    CURRENT_SCHEMA_VERSION: CURRENT_SCHEMA_VERSION,
    DEFAULT_KEY: DEFAULT_KEY,
    createMemoryBackend: createMemoryBackend,
    createAdapter: createAdapter
  };
});
