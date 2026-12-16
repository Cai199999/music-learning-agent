/*
 * 授权与同意模型测试（无依赖）
 * 用法：node prototype/consent-model-test.js
 */
'use strict';

const assert = require('assert');
const CM = require('./consent-model.js');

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

check('默认同意状态：全部关闭、带 policyVersion 常量', function () {
  const def = CM.createDefaultConsents();
  assert.deepStrictEqual(Object.keys(def), ['audio_rights', 'training_use']);
  assert.strictEqual(def.audio_rights.granted, false);
  assert.strictEqual(def.training_use.granted, false);
  assert.strictEqual(CM.hasConsent(def, 'audio_rights'), false);
  assert.strictEqual(CM.hasConsent(def, 'training_use'), false);
  assert.ok(CM.POLICY_VERSION);
});

check('setConsent 独立授予/撤回，时间与 policyVersion 可追溯且不修改入参', function () {
  const original = CM.createDefaultConsents();
  const r1 = CM.setConsent(original, 'audio_rights', true, { now: '2026-12-16T10:00:00.000Z' });
  assert.strictEqual(r1.changed, true);
  assert.strictEqual(r1.consents.audio_rights.granted, true);
  assert.strictEqual(r1.consents.audio_rights.policyVersion, CM.POLICY_VERSION);
  assert.strictEqual(r1.consents.audio_rights.grantedAt, '2026-12-16T10:00:00.000Z');
  assert.strictEqual(r1.consents.training_use.granted, false);
  // 入参不被修改
  assert.strictEqual(original.audio_rights.granted, false);
  // 重复授予不产生新时间
  const r2 = CM.setConsent(r1.consents, 'audio_rights', true, { now: '2026-12-16T11:00:00.000Z' });
  assert.strictEqual(r2.changed, false);
  assert.strictEqual(r2.consents.audio_rights.grantedAt, '2026-12-16T10:00:00.000Z');
  // 训练用途独立授予
  const r3 = CM.setConsent(r2.consents, 'training_use', true, { now: '2026-12-16T12:00:00.000Z' });
  assert.strictEqual(r3.changed, true);
  assert.strictEqual(CM.hasConsent(r3.consents, 'audio_rights'), true);
  assert.strictEqual(CM.hasConsent(r3.consents, 'training_use'), true);
  // 撤回训练授权：记录 revokedAt，不影响 audio_rights
  const r4 = CM.setConsent(r3.consents, 'training_use', false, { now: '2026-12-16T13:00:00.000Z' });
  assert.strictEqual(r4.changed, true);
  assert.strictEqual(r4.consents.training_use.granted, false);
  assert.strictEqual(r4.consents.training_use.revokedAt, '2026-12-16T13:00:00.000Z');
  assert.strictEqual(r4.consents.training_use.grantedAt, '2026-12-16T12:00:00.000Z');
  assert.strictEqual(CM.hasConsent(r4.consents, 'training_use'), false);
  assert.strictEqual(CM.hasConsent(r4.consents, 'audio_rights'), true);
  // 未知 scope 安全返回
  assert.strictEqual(CM.setConsent(original, 'other', true).changed, false);
});

check('policyVersion 变更后旧同意不再 active；normalize 兼容旧/损坏数据', function () {
  const oldGrant = {
    audio_rights: { granted: true, policyVersion: 'old-v0', grantedAt: '2026-01-01T00:00:00.000Z' },
    training_use: { granted: true, policyVersion: CM.POLICY_VERSION, grantedAt: '2026-02-01T00:00:00.000Z' },
    unknown_scope: { granted: true }
  };
  const normalized = CM.normalizeConsents(oldGrant);
  assert.deepStrictEqual(Object.keys(normalized), ['audio_rights', 'training_use']);
  assert.strictEqual(CM.hasConsent(normalized, 'audio_rights'), false);
  assert.strictEqual(CM.hasConsent(normalized, 'audio_rights', 'old-v0'), true);
  assert.strictEqual(CM.hasConsent(normalized, 'training_use'), true);
  assert.deepStrictEqual(CM.normalizeConsents(null), CM.createDefaultConsents());
  const summary = CM.summarizeConsents(normalized);
  assert.strictEqual(summary.audio_rights.active, false);
  assert.strictEqual(summary.training_use.active, true);
  assert.ok(summary.training_use.label.includes('模型训练'));
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
