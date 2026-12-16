/*
 * 音频 Blob 本地存储（Phase B / B1）
 * ------------------------------------------------------------
 * 录音/导入的音频二进制默认保存在浏览器 IndexedDB，不写 localStorage、不上传服务器；
 * 工程 JSON/localStorage 只保存 audioTracks 元数据与 blobKey 引用。
 * 提供可注入 backend 便于单测；无 IndexedDB 时自动退回内存实现并标明 kind=memory。
 * API（全部返回 Promise）：
 *   put(key, blob) / get(key) / delete(key) / keys() / clear()
 *   isPersistent() / kind / getLastError() / createBlobKey(prefix)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.AudioStore = factory(root);
  }
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const DEFAULT_DB_NAME = 'music-learning-audio-v1';
  const DEFAULT_STORE_NAME = 'blobs';

  function createMemoryBackend() {
    const map = {};
    return {
      kind: 'memory',
      put: function (key, value) {
        map[key] = value;
        return Promise.resolve();
      },
      get: function (key) {
        return Promise.resolve(Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null);
      },
      delete: function (key) {
        delete map[key];
        return Promise.resolve();
      },
      keys: function () {
        return Promise.resolve(Object.keys(map));
      },
      clear: function () {
        Object.keys(map).forEach(function (key) { delete map[key]; });
        return Promise.resolve();
      }
    };
  }

  function createIndexedDbBackend(factory, dbName, storeName) {
    let dbPromise = null;
    function openDb() {
      if (!dbPromise) {
        dbPromise = new Promise(function (resolve, reject) {
          let request;
          try {
            request = factory.open(dbName, 1);
          } catch (err) {
            reject(err);
            return;
          }
          request.onupgradeneeded = function () {
            const db = request.result;
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName);
            }
          };
          request.onsuccess = function () { resolve(request.result); };
          request.onerror = function () {
            reject(request.error || new Error('IndexedDB 打开失败'));
          };
        });
      }
      return dbPromise;
    }
    function run(mode, operation) {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          let request;
          let transaction;
          try {
            transaction = db.transaction(storeName, mode);
            const store = transaction.objectStore(storeName);
            request = operation(store);
          } catch (err) {
            reject(err);
            return;
          }
          let result;
          if (request) {
            request.onsuccess = function () { result = request.result; };
          }
          transaction.oncomplete = function () { resolve(result); };
          transaction.onerror = function () {
            reject(transaction.error || (request && request.error) || new Error('IndexedDB 事务失败'));
          };
          transaction.onabort = function () {
            reject(transaction.error || new Error('IndexedDB 事务中止'));
          };
        });
      });
    }
    return {
      kind: 'indexeddb',
      put: function (key, value) { return run('readwrite', function (store) { return store.put(value, key); }); },
      get: function (key) {
        return run('readonly', function (store) { return store.get(key); }).then(function (value) {
          return value === undefined ? null : value;
        });
      },
      delete: function (key) { return run('readwrite', function (store) { return store.delete(key); }); },
      keys: function () {
        return run('readonly', function (store) { return store.getAllKeys(); }).then(function (list) {
          return Array.prototype.slice.call(list || []);
        });
      },
      clear: function () { return run('readwrite', function (store) { return store.clear(); }); }
    };
  }

  function createAudioStore(options) {
    const opts = options || {};
    const dbName = opts.dbName || DEFAULT_DB_NAME;
    const storeName = opts.storeName || DEFAULT_STORE_NAME;
    let lastError = null;
    let backend = opts.backend || null;
    if (!backend) {
      const factory = opts.indexedDB || (root && root.indexedDB) || null;
      if (factory) {
        backend = createIndexedDbBackend(factory, dbName, storeName);
      } else {
        backend = createMemoryBackend();
      }
    }
    function guard(promise) {
      return Promise.resolve(promise).catch(function (err) {
        lastError = err || new Error('音频存储操作失败');
        throw lastError;
      });
    }
    return {
      kind: backend.kind || 'custom',
      isPersistent: function () { return (backend.kind || 'custom') === 'indexeddb'; },
      getLastError: function () { return lastError; },
      put: function (key, blob) {
        if (!key) return Promise.reject(new Error('缺少音频存储 key'));
        return guard(backend.put(String(key), blob));
      },
      get: function (key) {
        if (!key) return Promise.resolve(null);
        return guard(backend.get(String(key))).then(function (value) {
          return value === undefined ? null : value;
        });
      },
      delete: function (key) {
        if (!key) return Promise.resolve();
        return guard(backend.delete(String(key)));
      },
      keys: function () {
        return guard(backend.keys()).then(function (list) {
          return Array.isArray(list) ? list.map(String) : [];
        });
      },
      clear: function () {
        return guard(backend.clear());
      }
    };
  }

  function createBlobKey(prefix) {
    const head = String(prefix || 'audio').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'audio';
    const stamp = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 8);
    return head + '-' + stamp + '-' + rand;
  }

  return {
    DEFAULT_DB_NAME: DEFAULT_DB_NAME,
    DEFAULT_STORE_NAME: DEFAULT_STORE_NAME,
    createMemoryBackend: createMemoryBackend,
    createIndexedDbBackend: createIndexedDbBackend,
    createAudioStore: createAudioStore,
    createBlobKey: createBlobKey
  };
});
