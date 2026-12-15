/*
 * 存储适配层测试（无依赖）
 * 用法：node prototype/storage-adapter-test.js
 */
'use strict';

const assert = require('assert');
const SA = require('./storage-adapter.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

check('保存与读取：写入带 schemaVersion 的信封并还原 state', function () {
  const backend = SA.createMemoryBackend();
  const adapter = SA.createAdapter({ key: 'test-key', backend: backend });
  const state = { view: 'center', routes: [{ id: 'r1' }], assessment: { earTest: { attempts: 2 } } };
  assert.strictEqual(adapter.save(state), true);
  const raw = JSON.parse(backend.getItem('test-key'));
  assert.strictEqual(raw.schemaVersion, SA.CURRENT_SCHEMA_VERSION);
  assert.ok(raw.savedAt);
  assert.deepStrictEqual(raw.state, state);
  assert.deepStrictEqual(adapter.load(), state);
  assert.strictEqual(adapter.kind, 'custom');
  assert.strictEqual(adapter.isPersistent(), true);
});

check('兼容旧数据：未包裹的原始 state 可直接读取', function () {
  const backend = SA.createMemoryBackend();
  backend.setItem('legacy', JSON.stringify({ view: 'learn', routes: [], events: [] }));
  const adapter = SA.createAdapter({ key: 'legacy', backend: backend });
  const loaded = adapter.load();
  assert.strictEqual(loaded.view, 'learn');
  assert.ok(Array.isArray(loaded.routes));
  assert.strictEqual(adapter.getLastError(), null);
});

check('损坏数据与空值：不抛异常，返回 null 并记录错误', function () {
  const backend = SA.createMemoryBackend();
  backend.setItem('broken', '{not json');
  const adapter = SA.createAdapter({ key: 'broken', backend: backend });
  const originalWarn = console.warn;
  console.warn = function () {};
  try {
    assert.strictEqual(adapter.load(), null);
  } finally {
    console.warn = originalWarn;
  }
  assert.ok(adapter.getLastError() instanceof Error);
  assert.strictEqual(SA.createAdapter({ key: 'missing', backend: backend }).load(), null);
});

check('清空数据：clear 删除目标 key，不影响其他 key', function () {
  const backend = SA.createMemoryBackend();
  backend.setItem('other', 'keep');
  const adapter = SA.createAdapter({ key: 'mine', backend: backend });
  adapter.save({ view: 'center' });
  assert.strictEqual(adapter.clear(), true);
  assert.strictEqual(backend.getItem('mine'), null);
  assert.strictEqual(backend.getItem('other'), 'keep');
  assert.strictEqual(adapter.load(), null);
});

check('写入失败与无 localStorage 环境：返回 false / 自动退回内存后端', function () {
  let throwError = null;
  const failing = {
    getItem: function () { return null; },
    setItem: function () { throwError = new Error('quota exceeded'); throw throwError; },
    removeItem: function () { throw throwError; }
  };
  const adapter = SA.createAdapter({ key: 'quota', backend: failing });
  assert.strictEqual(adapter.save({ view: 'center' }), false);
  assert.strictEqual(adapter.getLastError(), throwError);
  assert.strictEqual(adapter.clear(), false);
  // Node 环境没有 localStorage，应自动使用内存后端且可读写
  const fallback = SA.createAdapter({ key: 'mem' });
  assert.strictEqual(fallback.kind, 'memory');
  assert.strictEqual(fallback.isPersistent(), false);
  assert.strictEqual(fallback.save({ view: 'planner' }), true);
  assert.deepStrictEqual(fallback.load(), { view: 'planner' });
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
