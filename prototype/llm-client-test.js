/*
 * LLM 客户端适配器测试（Node 直接运行，全部使用 mock fetch，不发真实网络请求）
 * 用法：node prototype/llm-client-test.js
 */
'use strict';

const assert = require('assert');
const C = require('./llm-client.js');
const Contract = require('./llm-contract.js');

const OPTIONS = {
  intents: {
    lonely: { label: '孤独 / 安静' },
    warm: { label: '温柔 / 怀念' }
  },
  techniques: {
    space: { name: '留白' },
    warm: { name: '暖音色' }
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

async function checkAsync(name, fn) {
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

function mockResponse(content, status) {
  return {
    ok: status === undefined || status < 400,
    status: status || 200,
    json: async function () {
      return { choices: [{ message: { content: content } }] };
    },
    text: async function () { return String(content); }
  };
}

const VALID_CONTENT = JSON.stringify({
  candidates: [
    { key: 'warm', score: 65 },
    { key: 'lonely', score: 35 }
  ],
  keywords: ['怀念', '安静'],
  axes: { brightness: -0.2, warmth: 0.6, density: -0.4, tension: 0, distance: 0.3, roughness: -0.2 },
  summary: '候选：温柔 / 孤独',
  techniques: ['space', 'warm', 'not-allowed']
});

(async function main() {
  check('normalizeConfig 默认值与自定义值', function () {
    const defaults = C.normalizeConfig({});
    assert.strictEqual(defaults.endpoint, 'https://api.deepseek.com/chat/completions');
    assert.strictEqual(defaults.model, 'deepseek-chat');
    assert.strictEqual(defaults.timeoutMs, 20000);
    const custom = C.normalizeConfig({ endpoint: 'http://x/v1/chat', apiKey: 'k', model: 'm', timeoutMs: 100, search: 1 });
    assert.strictEqual(custom.endpoint, 'http://x/v1/chat');
    assert.strictEqual(custom.apiKey, 'k');
    assert.strictEqual(custom.model, 'm');
    assert.strictEqual(custom.timeoutMs, 100);
  });

  await checkAsync('合法 LLM 响应：返回 source=llm，校验通过并生成只读路线输入', async function () {
    let captured = null;
    const mockFetch = async function (url, init) {
      captured = { url: url, init: init };
      return mockResponse(VALID_CONTENT);
    };
    const result = await C.analyzeIntent(
      { text: '有点怀念又有点孤独', mode: 'express', level: '完全零基础', target: '8 小节草稿' },
      OPTIONS,
      { fetchImpl: mockFetch, apiKey: 'test-key', endpoint: 'http://mock.local/chat' }
    );
    assert.strictEqual(result.source, 'llm', JSON.stringify(result.errors));
    assert.deepStrictEqual(result.value.candidates.map(function (c) { return c.key; }), ['warm', 'lonely']);
    assert.deepStrictEqual(result.value.techniques, ['space', 'warm']);
    assert.deepStrictEqual(result.routeInput.selectedIntents, ['warm', 'lonely']);
    assert.ok(!('notes' in result.routeInput));
    assert.strictEqual(captured.url, 'http://mock.local/chat');
    assert.strictEqual(captured.init.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(captured.init.body);
    assert.strictEqual(body.model, 'deepseek-chat');
    assert.ok(body.messages[0].content.indexOf('禁止写音符') !== -1);
    assert.ok(body.messages[1].content.indexOf('有点怀念又有点孤独') !== -1);
    assert.deepStrictEqual(body.response_format, { type: 'json_object' });
  });

  await checkAsync('响应包含只读禁止字段 → 自动 fallback 到规则结果并记录错误', async function () {
    const bad = JSON.stringify({
      candidates: [{ key: 'warm', score: 60 }, { key: 'lonely', score: 40 }],
      writeMidi: [{ bar: 0, step: 0, pitch: 60 }]
    });
    let fallbackCalled = false;
    const result = await C.analyzeIntent(
      { text: '有点怀念', mode: 'express' },
      Object.assign({}, OPTIONS, {
        fallback: async function () {
          fallbackCalled = true;
          return { candidates: [{ key: 'warm', label: '温柔 / 怀念', score: 100 }] };
        }
      }),
      { fetchImpl: async function () { return mockResponse(bad); } }
    );
    assert.strictEqual(result.source, 'fallback');
    assert.strictEqual(fallbackCalled, true);
    assert.ok(result.errors.some(function (e) { return e.indexOf('writeMidi') !== -1 || e.indexOf('只读契约') !== -1; }));
    assert.deepStrictEqual(result.value.candidates, [{ key: 'warm', label: '温柔 / 怀念', score: 100 }]);
  });

  await checkAsync('HTTP 错误 → fallback；无 fallback 时返回 error', async function () {
    const httpErrFetch = async function () { return mockResponse('server error', 500); };
    const withFallback = await C.analyzeIntent(
      { text: '安静' },
      Object.assign({}, OPTIONS, { fallback: async function () { return { ok: 'rule' }; } }),
      { fetchImpl: httpErrFetch }
    );
    assert.strictEqual(withFallback.source, 'fallback');
    assert.ok(withFallback.errors[0].indexOf('LLM HTTP 500') !== -1);
    assert.deepStrictEqual(withFallback.value, { ok: 'rule' });

    const noFallback = await C.analyzeIntent({ text: '安静' }, OPTIONS, { fetchImpl: httpErrFetch });
    assert.strictEqual(noFallback.source, 'error');
    assert.strictEqual(noFallback.value, null);
    assert.ok(noFallback.errors[0].indexOf('LLM HTTP 500') !== -1);
  });

  await checkAsync('网络异常 / 未返回 content → fallback', async function () {
    const netErr = await C.analyzeIntent(
      { text: '安静' },
      Object.assign({}, OPTIONS, { fallback: async function () { return { from: 'rule' }; } }),
      { fetchImpl: async function () { throw new Error('network down'); } }
    );
    assert.strictEqual(netErr.source, 'fallback');
    assert.ok(netErr.errors[0].indexOf('network down') !== -1);

    const emptyContent = await C.analyzeIntent(
      { text: '安静' },
      OPTIONS,
      { fetchImpl: async function () { return { ok: true, json: async function () { return { choices: [] }; } }; } }
    );
    assert.strictEqual(emptyContent.source, 'error');
    assert.ok(emptyContent.errors[0].indexOf('choices') !== -1);
  });

  await checkAsync('code fence JSON 响应可通过校验', async function () {
    const fenced = '```json\n' + VALID_CONTENT + '\n```';
    const result = await C.analyzeIntent(
      { text: '怀念' },
      OPTIONS,
      { fetchImpl: async function () { return mockResponse(fenced); } }
    );
    assert.strictEqual(result.source, 'llm');
    assert.strictEqual(result.value.candidates.length, 2);
  });

  await checkAsync('未知 intent 响应 → 无 fallback 时 source=invalid', async function () {
    const unknown = JSON.stringify({
      candidates: [{ key: 'not-a-real-intent', score: 60 }, { key: 'warm', score: 40 }]
    });
    const result = await C.analyzeIntent(
      { text: '测试' },
      OPTIONS,
      { fetchImpl: async function () { return mockResponse(unknown); } }
    );
    assert.strictEqual(result.source, 'invalid');
    assert.strictEqual(result.value, null);
    assert.ok(result.errors.some(function (e) { return e.indexOf('未知 intent') !== -1; }));
  });

  console.log('\n共 ' + passed + ' 项通过');
  if (process.exitCode) process.exit(process.exitCode);
})();
