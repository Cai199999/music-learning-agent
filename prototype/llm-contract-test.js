/*
 * LLM 只读输出契约测试（Node 直接运行）
 * 用法：node prototype/llm-contract-test.js
 */
'use strict';

const assert = require('assert');
const C = require('./llm-contract.js');

const OPTIONS = {
  intents: {
    lonely: { label: '孤独 / 安静' },
    warm: { label: '温柔 / 怀念' },
    hope: { label: '希望 / 释然' },
    summerEnd: { label: '告别 / 夏天结束' }
  },
  techniques: {
    space: { name: '留白' },
    descending: { name: '下行旋律' },
    warm: { name: '暖音色' },
    motif: { name: '3 音动机' }
  }
};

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

check('构造只读提示词：包含系统约束、允许集合与响应 schema', function () {
  const prompt = C.buildIntentPrompt({
    text: '最近一个人待在房间里，有点孤独',
    mode: 'express',
    level: '完全零基础',
    target: '8 小节草稿'
  }, OPTIONS);
  assert.ok(prompt.system.indexOf('禁止写音符') !== -1);
  assert.ok(prompt.system.indexOf('多候选') !== -1);
  assert.ok(prompt.system.indexOf('JSON') !== -1);
  const user = JSON.parse(prompt.user);
  assert.strictEqual(user.text, '最近一个人待在房间里，有点孤独');
  assert.deepStrictEqual(user.allowedIntents, ['lonely', 'warm', 'hope', 'summerEnd']);
  assert.deepStrictEqual(user.allowedTechniques, ['space', 'descending', 'warm', 'motif']);
  assert.ok(Array.isArray(prompt.schema.candidates));
  assert.strictEqual(Object.keys(prompt.schema.axes).length, 6);
});

check('校验合法 JSON 响应：候选归一化为 100、技法过滤、轴夹取', function () {
  const raw = JSON.stringify({
    candidates: [
      { key: 'warm', score: 70 },
      { key: 'lonely', score: 30 }
    ],
    keywords: ['怀念', '安静'],
    axes: { brightness: -1.5, warmth: 0.3, density: -0.4, tension: 0, distance: 0.5, roughness: 2 },
    summary: '候选：温柔 / 孤独',
    techniques: ['space', 'not-allowed', 'warm']
  });
  const result = C.validateIntentResponse(raw, OPTIONS);
  assert.strictEqual(result.ok, true, JSON.stringify(result.errors));
  assert.deepStrictEqual(result.value.candidates, [
    { key: 'warm', label: '温柔 / 怀念', score: 70 },
    { key: 'lonely', label: '孤独 / 安静', score: 30 }
  ]);
  assert.deepStrictEqual(result.value.techniques, ['space', 'warm']);
  assert.strictEqual(result.value.axes.brightness, -1);
  assert.strictEqual(result.value.axes.roughness, 1);
  assert.strictEqual(result.value.axes.warmth, 0.3);
  assert.strictEqual(result.value.summary, '候选：温柔 / 孤独');
  assert.deepStrictEqual(result.value.keywords, ['怀念', '安静']);
});

check('支持 markdown code fence 包裹的 JSON', function () {
  const raw = '```json\n{"candidates":[{"key":"lonely","score":60},{"key":"warm","score":40}]}\n```';
  const result = C.validateIntentResponse(raw, OPTIONS);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.value.candidates.length, 2);
  assert.strictEqual(result.value.axes, null);
});

check('只给单一确定候选会被拒绝（必须多候选）', function () {
  const raw = JSON.stringify({ candidates: [{ key: 'lonely', score: 100 }] });
  const result = C.validateIntentResponse(raw, OPTIONS);
  assert.strictEqual(result.ok, false);
  assert.ok(result.errors.some(function (e) { return e.indexOf('2–4') !== -1 || e.indexOf('少于 2') !== -1; }));
});

check('未知 intent / 非数字轴 / 非法分数 / 非 JSON 都会被拒绝', function () {
  assert.strictEqual(C.validateIntentResponse('not json', OPTIONS).ok, false);
  const unknown = C.validateIntentResponse({
    candidates: [{ key: 'not-a-intent', score: 60 }, { key: 'warm', score: 40 }]
  }, OPTIONS);
  assert.strictEqual(unknown.ok, false);
  assert.ok(unknown.errors.some(function (e) { return e.indexOf('未知 intent') !== -1; }));
  const badAxes = C.validateIntentResponse({
    candidates: [{ key: 'warm', score: 60 }, { key: 'lonely', score: 40 }],
    axes: { brightness: 'high' }
  }, OPTIONS);
  assert.strictEqual(badAxes.ok, false);
  const badScore = C.validateIntentResponse({
    candidates: [{ key: 'warm', score: -1 }, { key: 'lonely', score: 40 }]
  }, OPTIONS);
  assert.strictEqual(badScore.ok, false);
});

check('只读契约：任何写音符/写工程/生成音频字段都会被拒绝', function () {
  C.FORBIDDEN_KEYS.forEach(function (key) {
    const obj = {
      candidates: [{ key: 'warm', score: 60 }, { key: 'lonely', score: 40 }]
    };
    obj[key] = key === 'notes' || key === 'melody' ? [{ bar: 0, step: 0, pitch: 60 }] : true;
    const result = C.validateIntentResponse(obj, OPTIONS);
    assert.strictEqual(result.ok, false, '应拒绝字段 ' + key);
    assert.ok(result.errors.some(function (e) { return e.indexOf('禁止字段') !== -1 || e.indexOf('只读契约') !== -1; }));
  });
});

check('toRouteInput 生成只读路线输入，不包含工程写入字段', function () {
  const value = {
    candidates: [{ key: 'warm', label: '温柔', score: 60 }, { key: 'lonely', label: '孤独', score: 40 }],
    keywords: ['怀念', '安静'],
    techniques: ['space', 'warm']
  };
  const routeInput = C.toRouteInput(value, { text: '有点怀念', level: '完全零基础', target: '8 小节草稿' });
  assert.deepStrictEqual(routeInput.selectedIntents, ['warm', 'lonely']);
  assert.deepStrictEqual(routeInput.extraTechniques, ['space', 'warm']);
  assert.deepStrictEqual(routeInput.audioKeywords, ['怀念', '安静']);
  assert.strictEqual(routeInput.text, '有点怀念');
  assert.ok(!('tracks' in routeInput) && !('notes' in routeInput) && !('projectPatch' in routeInput));
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
