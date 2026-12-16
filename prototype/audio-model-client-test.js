/*
 * 本机只读音频模型客户端测试（无依赖、mock fetch）
 * 用法：node prototype/audio-model-client-test.js
 */
'use strict';

const assert = require('assert');
const Client = require('./audio-model-client.js');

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

function okResponse(payload) {
  return {
    ok: true,
    status: 200,
    json: async function () { return payload; }
  };
}

function wavBytes() {
  return new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);
}

async function runChecks() {
  let failed = false;
  async function checkAsync(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log('✓ ' + name);
    } catch (err) {
      failed = true;
      console.error('✗ ' + name);
      console.error(err.stack || err.message);
      process.exitCode = 1;
    }
  }

  check('validateAnalyzeResponse：接受合法只读音符结果并规范化字段', function () {
    const res = Client.validateAnalyzeResponse({
      ok: true,
      readOnly: true,
      engine: 'basic-pitch-onnx-v1',
      model: 'basic-pitch-0.4.0-icassp2022-nmp',
      sampleRate: 22050,
      durationSec: 3.2,
      notes: [{ start: 0.1, dur: 0.5, midi: 67, confidence: 0.8123 }],
      limitations: ['x']
    });
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.value.notes.length, 1);
    assert.deepStrictEqual(res.value.notes[0], { start: 0.1, dur: 0.5, midi: 67, confidence: 0.812 });
    assert.strictEqual(res.value.readOnly, true);
  });

  check('validateAnalyzeResponse：拒绝写工程/生成音频等越权字段与非法音符', function () {
    const forbidden = Client.validateAnalyzeResponse({
      ok: true, readOnly: true, engine: 'x', notes: [],
      patch: { tempo: 120 }, generatedAudio: 'data:audio/wav;base64,xxx'
    });
    assert.strictEqual(forbidden.ok, false);
    assert.ok(forbidden.errors[0].indexOf('禁止字段') !== -1);
    const notReadOnly = Client.validateAnalyzeResponse({ ok: true, readOnly: false, engine: 'x', notes: [] });
    assert.strictEqual(notReadOnly.ok, false);
    const badNote = Client.validateAnalyzeResponse({
      ok: true, readOnly: true, engine: 'x',
      notes: [{ start: -1, dur: 0.5, midi: 60, confidence: 0.5 }]
    });
    assert.strictEqual(badNote.ok, false);
  });

  await checkAsync('checkHealth：未连接/不可用时返回 available=false 并可被调用方回退', async function () {
    const status = await Client.checkHealth({
      fetchImpl: async function () {
        return okResponse({ ok: true, available: false, engine: 'basic-pitch-onnx-v1', reason: 'dependency_missing' });
      }
    });
    assert.strictEqual(status.checked, true);
    assert.strictEqual(status.available, false);
    assert.strictEqual(status.reason, 'dependency_missing');
  });

  await checkAsync('checkHealth：健康时返回引擎与模型信息', async function () {
    const status = await Client.checkHealth({
      fetchImpl: async function () { return okResponse({ ok: true, available: true, engine: 'basic-pitch-onnx-v1', model: 'nmp' }); }
    });
    assert.strictEqual(status.available, true);
    assert.strictEqual(status.engine, 'basic-pitch-onnx-v1');
    assert.strictEqual(status.model, 'nmp');
  });

  await checkAsync('analyzeWav：POST WAV 字节并返回 model 结果；HTTP 失败返回 fallback', async function () {
    let seen = null;
    const ok = await Client.analyzeWav(wavBytes(), {
      fetchImpl: async function (url, options) {
        seen = { url: url, method: options.method, type: options.headers['Content-Type'], size: options.body.length };
        return okResponse({
          ok: true, readOnly: true, engine: 'basic-pitch-onnx-v1', model: 'nmp',
          durationSec: 1, notes: [{ start: 0, dur: 0.5, midi: 64, confidence: 0.9 }]
        });
      }
    });
    assert.strictEqual(seen.url, '/api/audio/analyze');
    assert.strictEqual(seen.method, 'POST');
    assert.strictEqual(seen.type, 'audio/wav');
    assert.strictEqual(seen.size, 8);
    assert.strictEqual(ok.source, 'model');
    assert.strictEqual(ok.value.notes[0].midi, 64);

    const failed = await Client.analyzeWav(wavBytes(), {
      fetchImpl: async function () { return { ok: false, status: 503, json: async function () { return { error: 'audio model unavailable' }; } }; }
    });
    assert.strictEqual(failed.source, 'error');
    assert.ok(failed.errors[0].indexOf('HTTP 503') !== -1);

    const invalid = await Client.analyzeWav(wavBytes(), {
      fetchImpl: async function () { return okResponse({ ok: true, readOnly: true, engine: 'x', notes: [], write: true }); }
    });
    assert.strictEqual(invalid.source, 'fallback');
    const empty = await Client.analyzeWav(new Uint8Array(0), {});
    assert.strictEqual(empty.source, 'error');
  });

  console.log('\n共 ' + passed + ' 项通过');
  if (failed) process.exit(1);
}

runChecks().catch(function (err) {
  console.error(err.stack || err.message);
  process.exit(1);
});
