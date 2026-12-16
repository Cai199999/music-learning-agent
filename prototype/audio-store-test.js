/*
 * 音频 Blob 本地存储测试（无依赖）
 * 用法：node prototype/audio-store-test.js
 */
'use strict';

const assert = require('assert');
const AS = require('./audio-store.js');

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

(async function main() {
  await check('内存后端：put/get/delete/keys/clear 往返一致', async function () {
    const store = AS.createAudioStore({ indexedDB: null });
    assert.strictEqual(store.kind, 'memory');
    assert.strictEqual(store.isPersistent(), false);
    const blob = { type: 'audio/webm', size: 4, data: 'abc' };
    await store.put('k1', blob);
    await store.put('k2', { type: 'audio/wav', size: 8 });
    assert.deepStrictEqual(await store.get('k1'), blob);
    assert.strictEqual(await store.get('missing'), null);
    assert.deepStrictEqual((await store.keys()).sort(), ['k1', 'k2']);
    await store.delete('k1');
    assert.strictEqual(await store.get('k1'), null);
    assert.deepStrictEqual(await store.keys(), ['k2']);
    await store.clear();
    assert.deepStrictEqual(await store.keys(), []);
    assert.strictEqual(await store.get('k2'), null);
    await assert.rejects(function () { return store.put('', blob); }, /缺少音频存储 key/);
  });

  await check('可注入自定义 backend 并记录错误', async function () {
    const map = {};
    const backend = {
      kind: 'custom',
      put: function (key, value) { map[key] = value; return Promise.resolve(); },
      get: function (key) { return Promise.resolve(map[key] || null); },
      delete: function (key) { delete map[key]; return Promise.resolve(); },
      keys: function () { return Promise.resolve(Object.keys(map)); },
      clear: function () { Object.keys(map).forEach(function (k) { delete map[k]; }); return Promise.resolve(); }
    };
    const store = AS.createAudioStore({ backend: backend });
    assert.strictEqual(store.kind, 'custom');
    assert.strictEqual(store.isPersistent(), false);
    await store.put('a', { size: 1 });
    assert.deepStrictEqual(await store.get('a'), { size: 1 });
    const failing = AS.createAudioStore({
      backend: {
        kind: 'custom',
        put: function () { return Promise.reject(new Error('quota')); },
        get: function () { return Promise.resolve(null); },
        delete: function () { return Promise.resolve(); },
        keys: function () { return Promise.resolve([]); },
        clear: function () { return Promise.resolve(); }
      }
    });
    await assert.rejects(function () { return failing.put('x', {}); }, /quota/);
    assert.ok(failing.getLastError() && failing.getLastError().message === 'quota');
  });

  await check('IndexedDB 适配器：open/upgrade/事务读写与错误兜底（伪 factory）', async function () {
    const storage = {};
    const db = {
      objectStoreNames: { contains: function () { return false; } },
      createObjectStore: function () { db.created = true; },
      transaction: function () {
        const tx = {};
        const store = {
          put: function (value, key) {
            const req = {};
            storage[key] = value;
            setTimeout(function () {
              if (req.onsuccess) req.onsuccess();
              if (tx.oncomplete) tx.oncomplete();
            }, 0);
            return req;
          },
          get: function (key) {
            const req = { result: storage[key] };
            setTimeout(function () {
              if (req.onsuccess) req.onsuccess();
              if (tx.oncomplete) tx.oncomplete();
            }, 0);
            return req;
          },
          delete: function (key) {
            const req = {};
            delete storage[key];
            setTimeout(function () {
              if (req.onsuccess) req.onsuccess();
              if (tx.oncomplete) tx.oncomplete();
            }, 0);
            return req;
          },
          getAllKeys: function () {
            const req = { result: Object.keys(storage) };
            setTimeout(function () {
              if (req.onsuccess) req.onsuccess();
              if (tx.oncomplete) tx.oncomplete();
            }, 0);
            return req;
          },
          clear: function () {
            const req = {};
            Object.keys(storage).forEach(function (k) { delete storage[k]; });
            setTimeout(function () {
              if (req.onsuccess) req.onsuccess();
              if (tx.oncomplete) tx.oncomplete();
            }, 0);
            return req;
          }
        };
        tx.objectStore = function () { return store; };
        return tx;
      }
    };
    const factory = {
      open: function () {
        const req = { result: db };
        setTimeout(function () {
          if (req.onupgradeneeded) req.onupgradeneeded();
          if (req.onsuccess) req.onsuccess();
        }, 0);
        return req;
      }
    };
    const store = AS.createAudioStore({ indexedDB: factory });
    assert.strictEqual(store.kind, 'indexeddb');
    assert.strictEqual(store.isPersistent(), true);
    const blob = { size: 12, type: 'audio/wav' };
    await store.put('b1', blob);
    assert.deepStrictEqual(await store.get('b1'), blob);
    assert.deepStrictEqual(await store.keys(), ['b1']);
    await store.delete('b1');
    assert.strictEqual(await store.get('b1'), null);
    await store.put('b2', blob);
    await store.clear();
    assert.deepStrictEqual(await store.keys(), []);
  });

  await check('createBlobKey 生成安全唯一前缀键', function () {
    const k1 = AS.createBlobKey('vocal');
    const k2 = AS.createBlobKey('vocal');
    assert.ok(/^vocal-[a-z0-9]+-[a-z0-9]+$/.test(k1), k1);
    assert.notStrictEqual(k1, k2);
    assert.ok(AS.createBlobKey('a/b c').indexOf('/') === -1);
    assert.ok(AS.createBlobKey('').indexOf('audio-') === 0);
  });

  console.log('\n共 ' + passed + ' 项通过');
  if (process.exitCode) process.exit(process.exitCode);
})();
