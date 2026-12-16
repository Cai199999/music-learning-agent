/*
 * 离线渲染与 WAV 导出测试（无依赖）
 * 用法：node prototype/offline-render-test.js
 */
'use strict';

const assert = require('assert');
const OR = require('./offline-render.js');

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

function readAscii(bytes, offset, length) {
  return Array.from(bytes.slice(offset, offset + length)).map(function (c) { return String.fromCharCode(c); }).join('');
}

(async function main() {
  await check('computeRenderPlan 按小节/速度/尾音计算帧数', function () {
    const plan = OR.computeRenderPlan({ bars: 8, tempo: 120 }, { tailSec: 0, sampleRate: 44100, channels: 2 });
    assert.strictEqual(plan.musicSec, 16);
    assert.strictEqual(plan.durationSec, 16);
    assert.strictEqual(plan.frames, 16 * 44100);
    const withTail = OR.computeRenderPlan({ bars: 8, tempo: 72 }, { tailSec: 1.5, sampleRate: 48000, channels: 1 });
    assert.ok(withTail.durationSec > withTail.musicSec);
    assert.strictEqual(withTail.frames, Math.ceil(withTail.durationSec * 48000));
    const clamped = OR.computeRenderPlan({ bars: 1, tempo: 999 });
    assert.strictEqual(clamped.tempo, 240);
  });

  await check('encodeWavPcm16 输出合法 RIFF/WAVE PCM16 头与样本', function () {
    const left = new Float32Array([0, 0.5, -0.5]);
    const right = new Float32Array([0, -0.25, 0.25]);
    const wav = OR.encodeWavPcm16([left, right], 44100);
    assert.ok(wav instanceof Uint8Array);
    assert.strictEqual(wav.length, 44 + 3 * 2 * 2);
    assert.strictEqual(readAscii(wav, 0, 4), 'RIFF');
    assert.strictEqual(readAscii(wav, 8, 4), 'WAVE');
    assert.strictEqual(readAscii(wav, 12, 4), 'fmt ');
    assert.strictEqual(readAscii(wav, 36, 4), 'data');
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    assert.strictEqual(view.getUint16(20, true), 1);
    assert.strictEqual(view.getUint16(22, true), 2);
    assert.strictEqual(view.getUint32(24, true), 44100);
    assert.strictEqual(view.getUint16(34, true), 16);
    assert.strictEqual(view.getUint32(40, true), 12);
    assert.strictEqual(view.getUint32(4, true), wav.length - 8);
    // 第一帧左右样本 0
    assert.strictEqual(view.getInt16(44, true), 0);
    // 第二帧左 0.5 → ~16384
    assert.ok(Math.abs(view.getInt16(48, true) - 16384) <= 1);
    // 第二帧右 -0.25 → ~-8192
    assert.ok(Math.abs(view.getInt16(50, true) + 8192) <= 1);
    // 超范围输入被夹取
    const clipped = OR.encodeWavPcm16([new Float32Array([2, -2])], 44100);
    const cview = new DataView(clipped.buffer, clipped.byteOffset, clipped.byteLength);
    assert.strictEqual(cview.getInt16(44, true), 32767);
    assert.strictEqual(cview.getInt16(46, true), -32768);
  });

  await check('peakOf / applyPeakGuard 仅在超限时缩放并保留比例', function () {
    const channels = [new Float32Array([0.5, -1.2]), new Float32Array([0.3, 0.6])];
    assert.ok(Math.abs(OR.peakOf(channels) - 1.2) < 1e-6);
    const guarded = OR.applyPeakGuard(channels, 0.96);
    assert.strictEqual(guarded.applied, true);
    assert.ok(Math.abs(guarded.peakAfter - 0.96) < 1e-5);
    assert.ok(Math.abs(guarded.gain - 0.8) < 1e-4);
    assert.ok(Math.abs(guarded.channels[0][0] - 0.4) < 1e-5);
    // 原数组不被修改
    assert.ok(Math.abs(channels[0][1] + 1.2) < 1e-6);
    const quiet = OR.applyPeakGuard([new Float32Array([0.2, -0.3])], 0.96);
    assert.strictEqual(quiet.applied, false);
    assert.strictEqual(quiet.gain, 1);
  });

  await check('buildWavFileName 生成安全可追溯文件名', function () {
    assert.strictEqual(OR.buildWavFileName({ title: '夏夜 告别', tempo: 82 }), '夏夜-告别-82bpm.wav');
    assert.strictEqual(OR.buildWavFileName({ title: 'a/b:c', tempo: 100 }, { stamp: 'v2' }), 'a-b-c-100bpm-v2.wav');
    assert.strictEqual(OR.buildWavFileName({ title: '', tempo: 72 }), 'expression-8bars-72bpm.wav');
  });

  await check('renderWav 复用引擎排程、峰值保护并返回元数据', async function () {
    const calls = [];
    const frames = 4;
    const left = new Float32Array([0.1, -1.5, 0.2, 0]);
    const right = new Float32Array([0.1, -1.5, 0.2, 0]);
    class FakeCtx {
      constructor(channels, frameCount, sampleRate) {
        this.channels = channels;
        this.frameCount = frameCount;
        this.sampleRate = sampleRate;
      }
      startRendering() {
        calls.push('startRendering');
        return Promise.resolve({
          numberOfChannels: 2,
          getChannelData: function (ch) { return ch === 0 ? left : right; }
        });
      }
    }
    const engine = {
      initWithContext: function (ctx, options) { calls.push(['init', ctx.frameCount, options.deterministic]); },
      scheduleLoop: function (config, start) { calls.push(['schedule', config.bars, start]); }
    };
    const result = await OR.renderWav({ bars: 8, tempo: 120, melody: [] }, {
      OfflineContextCtor: FakeCtx,
      engine: engine,
      tailSec: 0,
      sampleRate: 44100,
      channels: 2,
      peakCeiling: 0.9,
      includeChannels: true
    });
    assert.deepStrictEqual(calls[0], ['init', 16 * 44100, true]);
    assert.ok(Array.isArray(result.channels) && result.channels.length === 2);
    assert.deepStrictEqual(calls[1], ['schedule', 8, 0]);
    assert.strictEqual(calls[2], 'startRendering');
    assert.strictEqual(result.meta.bars, 8);
    assert.strictEqual(result.meta.tempo, 120);
    assert.strictEqual(result.meta.bytes, result.wav.length);
    assert.strictEqual(result.meta.peakGuardApplied, true);
    assert.ok(result.meta.peakAfter <= 0.9 + 1e-5);
    assert.ok(result.wav.length > 44);
    assert.strictEqual(result.wav[0], 82); // 'R'
  });

  await check('renderWav 对缺少能力/速度给出明确错误', async function () {
    let rejected = null;
    try {
      await OR.renderWav({}, { OfflineContextCtor: null });
    } catch (err) {
      rejected = err;
    }
    assert.ok(rejected && rejected.message.indexOf('速度') !== -1);
    let rejected2 = null;
    try {
      await OR.renderWav({ bars: 8, tempo: 80 }, { OfflineContextCtor: null });
    } catch (err) {
      rejected2 = err;
    }
    assert.ok(rejected2 && rejected2.message.indexOf('OfflineAudioContext') !== -1);
  });

  await check('renderPcm 返回未做峰值保护的原始声道，供混音诊断使用', async function () {
    const left = new Float32Array([1.4, -1.2]);
    const right = new Float32Array([0.8, -0.4]);
    class FakeCtx {
      constructor(channels, frames, sampleRate) { this.sampleRate = sampleRate; }
      startRendering() {
        return Promise.resolve({
          numberOfChannels: 2,
          getChannelData: function (ch) { return ch === 0 ? left : right; }
        });
      }
    }
    const engine = { initWithContext: function () {}, scheduleLoop: function () {} };
    const result = await OR.renderPcm({ bars: 8, tempo: 120 }, {
      OfflineContextCtor: FakeCtx, engine: engine, tailSec: 0, sampleRate: 44100, channels: 2
    });
    assert.strictEqual(result.channels.length, 2);
    assert.ok(Math.abs(result.channels[0][0] - 1.4) < 1e-5);
    assert.strictEqual(result.meta.rawPeak, 1.4);
    assert.ok(!('peakGuardApplied' in result.meta));
  });

  console.log('\n共 ' + passed + ' 项通过');
  if (process.exitCode) process.exit(process.exitCode);
})();
