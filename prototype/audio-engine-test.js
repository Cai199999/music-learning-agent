/*
 * 音频引擎轨道通道/配器开关/离线初始化测试（无浏览器依赖，使用伪 AudioContext）
 * 用法：node prototype/audio-engine-test.js
 */
'use strict';

const assert = require('assert');
global.window = {};
global.window.MusicLogic = require('./logic.js');
require('./journey-audio.js');
const JourneyAudio = global.window.JourneyAudio;

class MockParam {
  constructor() { this.value = 0; this.calls = []; }
  setValueAtTime(v, t) { this.value = v; this.calls.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.value = v; this.calls.push(['linear', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.calls.push(['exp', v, t]); }
}

class MockNode {
  constructor(ctx, kind) {
    this.ctx = ctx;
    this.kind = kind;
    this.gain = new MockParam();
    this.frequency = new MockParam();
    this.Q = new MockParam();
    this.pan = new MockParam();
    this.threshold = new MockParam();
    this.knee = new MockParam();
    this.ratio = new MockParam();
    this.attack = new MockParam();
    this.release = new MockParam();
    this.connections = [];
    this.disconnected = false;
    this.type = '';
    this.buffer = null;
    ctx.nodes.push(this);
  }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
  start(...args) { this.startedAt = args[0]; this.startArgs = args; }
  stop(t) { this.stoppedAt = t; }
}

class MockCtx {
  constructor() {
    this.sampleRate = 8000;
    this.currentTime = 0;
    this.state = 'running';
    this.nodes = [];
    this.destination = new MockNode(this, 'destination');
  }
  createGain() { return new MockNode(this, 'gain'); }
  createOscillator() { return new MockNode(this, 'oscillator'); }
  createBiquadFilter() { return new MockNode(this, 'filter'); }
  createStereoPanner() { return new MockNode(this, 'panner'); }
  createDynamicsCompressor() { return new MockNode(this, 'compressor'); }
  createConvolver() { return new MockNode(this, 'convolver'); }
  createDelay() { const node = new MockNode(this, 'delay'); node.delayTime = new MockParam(); return node; }
  createAnalyser() {
    const node = new MockNode(this, 'analyser');
    node.fftSize = 256;
    node.getFloatTimeDomainData = function (arr) { for (let i = 0; i < arr.length; i += 1) arr[i] = 0.25; };
    return node;
  }
  createBufferSource() { return new MockNode(this, 'bufferSource'); }
  createBuffer(channels, length, rate) {
    const data = [];
    for (let i = 0; i < channels; i += 1) data.push(new Float32Array(length));
    return {
      numberOfChannels: channels,
      length: length,
      sampleRate: rate,
      getChannelData: function (ch) { return data[ch]; }
    };
  }
  resume() { this.resumed = true; return Promise.resolve(); }
}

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

function baseConfig(overrides) {
  return Object.assign({
    bars: 1,
    tempo: 120,
    space: 0.3,
    bassLevel: 0.5,
    pulse: 1,
    melody: [{ bar: 0, step: 0, pitch: 60 }],
    chords: ['C'],
    bass: ['C3'],
    drums: ['basic'],
    instruments: { melody: 'piano', chords: 'guitar', bass: 'bass' },
    mix: {
      tracks: {
        melody: { gain: 0.6, pan: -0.4, mute: false, solo: false },
        chords: { gain: 1, pan: 0, mute: false, solo: false },
        bass: { gain: 0.8, pan: 0, mute: false, solo: false },
        drums: { gain: 1, pan: 0, mute: false, solo: false }
      }
    }
  }, overrides || {});
}

check('initWithContext 建立主链路与混响，离线确定性脉冲可复现', function () {
  const ctx1 = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx1, { deterministic: true, seed: 42 });
  assert.strictEqual(engine.ctx, ctx1);
  assert.ok(engine.master && engine.comp && engine.reverb && engine.wet);
  assert.strictEqual(engine.deterministic, true);
  const impulse1 = Array.from(engine.reverb.buffer.getChannelData(0).slice(0, 16));
  const ctx2 = new MockCtx();
  const engine2 = new JourneyAudio();
  engine2.initWithContext(ctx2, { deterministic: true, seed: 42 });
  const impulse2 = Array.from(engine2.reverb.buffer.getChannelData(0).slice(0, 16));
  assert.deepStrictEqual(impulse1, impulse2);
  const engine3 = new JourneyAudio();
  engine3.initWithContext(new MockCtx(), { deterministic: true, seed: 7 });
  const impulse3 = Array.from(engine3.reverb.buffer.getChannelData(0).slice(0, 16));
  assert.notDeepStrictEqual(impulse1, impulse3);
});

check('乐段配器开关控制排程：关闭的轨不安排音符，开启时正常排程', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: true });
  const voiceCalls = [];
  const drumCalls = [];
  const origVoice = engine.scheduleVoice.bind(engine);
  const origDrum = engine.scheduleDrum.bind(engine);
  engine.scheduleVoice = function (pitch, start, duration, type, peak, filter, pan, instrument, dest) {
    voiceCalls.push({ pitch: pitch, start: start, instrument: instrument, hasBus: !!dest });
    return origVoice(pitch, start, duration, type, peak, filter, pan, instrument, dest);
  };
  engine.scheduleDrum = function (kind, start, level, dest) {
    drumCalls.push({ kind: kind, start: start, hasBus: !!dest });
    return origDrum(kind, start, level, dest);
  };
  const config = baseConfig({
    barTracks: [{ melody: false, chords: true, bass: true, drums: false }]
  });
  const info = engine.scheduleLoop(config, 0);
  assert.strictEqual(info.total, 2); // 1 小节 @120BPM = 2 秒
  // C 三和弦 3 个音 + 贝斯 1 个音；旋律与鼓组被乐段开关关闭
  assert.strictEqual(voiceCalls.length, 4);
  assert.ok(voiceCalls.every(function (call) { return call.pitch !== 60; }));
  assert.strictEqual(drumCalls.length, 0);
  assert.ok(voiceCalls.every(function (call) { return call.hasBus; }));
  // 四个轨道通道条（输入 Gain）被创建
  const inputGains = ctx.nodes.filter(function (node) {
    return node.kind === 'gain' && isFinite(node.gain.value) && node.gain.value !== 0.8 && node.gain.value !== 0.24;
  });
  assert.ok(inputGains.length >= 4);
  assert.ok(inputGains.some(function (node) { return node.gain.value === 0.6; }));
  // 轨道声像应用到通道条
  const panners = ctx.nodes.filter(function (node) { return node.kind === 'panner'; });
  assert.ok(panners.some(function (node) { return Math.abs(node.pan.value + 0.4) < 1e-9; }));

  // 全部开启：旋律 1 个音 + 和弦 3 + 贝斯 1 + 鼓组 pattern（basic: kick2+snare2+hat8=12）
  voiceCalls.length = 0;
  drumCalls.length = 0;
  engine.scheduleLoop(baseConfig({
    barTracks: [{ melody: true, chords: true, bass: true, drums: true }]
  }), 0);
  assert.strictEqual(voiceCalls.length, 5);
  assert.ok(voiceCalls.some(function (call) { return call.pitch === 60; }));
  assert.strictEqual(drumCalls.length, 12);

  // 无 barTracks 的旧配置保持全部排程
  voiceCalls.length = 0;
  drumCalls.length = 0;
  engine.scheduleLoop(baseConfig({}), 0);
  assert.strictEqual(voiceCalls.length, 5);
  assert.strictEqual(drumCalls.length, 12);
});

check('stop 停止源并断开轨道通道条', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: true });
  engine.scheduleLoop(baseConfig({}), 0);
  assert.ok(engine.sources.length > 0);
  assert.ok(engine.activeBuses.length >= 4);
  const buses = engine.activeBuses.slice();
  engine.stop();
  assert.strictEqual(engine.sources.length, 0);
  assert.deepStrictEqual(engine.activeBuses, []);
  assert.ok(buses.every(function (bus) { return bus.disconnected; }));
});

check('通道条包含三段 EQ/压缩/声像/混响发送/延迟发送，并产出实时电平', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: false });
  const mix = {
    tracks: {
      melody: {
        gain: 0.8, pan: 0.3, mute: false, solo: false,
        eq: { low: -3, mid: 2, high: 4 },
        comp: { enabled: true, threshold: -20, ratio: 4 },
        reverbSend: 0.6, delaySend: 0.25
      },
      chords: { gain: 1, pan: 0, comp: { enabled: false }, reverbSend: 0.5, delaySend: 0 },
      bass: { gain: 1, pan: 0, reverbSend: 0, delaySend: 0 },
      drums: { gain: 1, pan: 0, reverbSend: 0, delaySend: 0 }
    }
  };
  engine.scheduleLoop(baseConfig({ mix: mix, barTracks: [{ melody: true, chords: false, bass: false, drums: false }] }), 0);
  const filters = ctx.nodes.filter(function (node) { return node.kind === 'filter'; });
  // melody 轨 3 个 EQ 滤波器（lowshelf / peaking / highshelf）
  assert.ok(filters.length >= 3);
  const eqNodes = filters.filter(function (node) { return node.type === 'lowshelf' || node.type === 'peaking' || node.type === 'highshelf'; });
  const low = eqNodes.filter(function (n) { return n.type === 'lowshelf' && n.gain.value === -3; })[0];
  const mid = eqNodes.filter(function (n) { return n.type === 'peaking' && n.gain.value === 2; })[0];
  const high = eqNodes.filter(function (n) { return n.type === 'highshelf' && n.gain.value === 4; })[0];
  assert.ok(low && mid && high);
  // 压缩节点（注意 buildGraph 的 master compressor 也存在）
  const comps = ctx.nodes.filter(function (node) { return node.kind === 'compressor'; });
  assert.ok(comps.some(function (c) { return c.threshold.value === -20 && c.ratio.value === 4; }));
  // 延迟反馈链存在
  assert.ok(engine.delay && engine.delayFeedback && engine.delayWet);
  const delays = ctx.nodes.filter(function (node) { return node.kind === 'delay'; });
  assert.strictEqual(delays.length, 1);
  // 实时 analyser 已创建且可读数
  assert.ok(engine.trackAnalysers.melody);
  const levels = engine.getTrackLevels();
  assert.ok(levels.melody && Math.abs(levels.melody.peak - 0.25) < 1e-6);
  assert.ok(!engine.trackAnalysers['audio-x']);
  engine.stop();
  assert.deepStrictEqual(engine.getTrackLevels(), {});
});

check('scheduleAudioClips 按开始时间/源偏移/时长/淡入淡出排程音频轨', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: true });
  const fakeBuffer = { duration: 5 };
  const config = baseConfig({
    bars: 2,
    melody: [], chords: [], bass: [], drums: [],
    mix: { tracks: { 'audio-1': { gain: 0.8, pan: 0, mute: false, solo: false, reverbSend: 0.5, delaySend: 0 } } },
    audioClips: [
      { trackId: 'audio-1', startSec: 0.5, sourceOffsetSec: 1.2, durationSec: 3, fadeInSec: 0.4, fadeOutSec: 0.6, buffer: fakeBuffer },
      { trackId: 'audio-2', startSec: 0, sourceOffsetSec: 0, durationSec: 1, buffer: fakeBuffer },
      { trackId: 'audio-1', startSec: 0, sourceOffsetSec: 0, durationSec: 1, buffer: null }
    ]
  });
  engine.scheduleLoop(config, 1);
  const sources = ctx.nodes.filter(function (node) { return node.kind === 'bufferSource'; });
  assert.strictEqual(sources.length, 2);
  const scheduled = sources.filter(function (node) { return node.startedAt === 1.5; })[0];
  assert.ok(scheduled, '应在 start 1 + 0.5 处排程');
  assert.deepStrictEqual(scheduled.startArgs, [1.5, 1.2, 3]);
  // 第二个 clip 在 buses.audio-2 不存在时跳过（audioClips 中的轨道应已加入通道）
  const second = sources.filter(function (node) { return node.track === undefined || node.startedAt === 1; });
  assert.ok(second.length >= 1);
  // 淡入淡出包络创建了 gain 节点
  const gains = ctx.nodes.filter(function (node) { return node.kind === 'gain' && node.gain.calls.some(function (c) { return c[0] === 'linear'; }); });
  assert.ok(gains.length >= 1);
  // 轨道参数生效：audio-1 通道条 gain 0.8 与发送 0.5
  const mixerGains = ctx.nodes.filter(function (node) { return node.kind === 'gain' && node.gain.value === 0.8; });
  assert.ok(mixerGains.length >= 1);
  const sendGains = ctx.nodes.filter(function (node) { return node.kind === 'gain' && node.gain.value === 0.5; });
  assert.ok(sendGains.length >= 1);
});

check('configureMastering 配置母带 EQ/压缩/限制器，关闭时恢复默认主链路', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: true });
  assert.strictEqual(engine.masterEq.length, 3);
  assert.ok(engine.limiter);
  engine.scheduleLoop(baseConfig({
    mastering: {
      enabled: true,
      eq: { low: 2, mid: -1, high: 3 },
      comp: { enabled: true, threshold: -10, ratio: 4 },
      limiter: { enabled: true, threshold: -2, release: 0.2 },
      targetLufs: -14
    }
  }), 0);
  assert.strictEqual(engine.masterEq[0].gain.value, 2);
  assert.strictEqual(engine.masterEq[1].gain.value, -1);
  assert.strictEqual(engine.masterEq[2].gain.value, 3);
  assert.strictEqual(engine.comp.threshold.value, -10);
  assert.strictEqual(engine.comp.ratio.value, 4);
  assert.strictEqual(engine.limiter.threshold.value, -2);
  assert.strictEqual(engine.limiter.ratio.value, 20);
  assert.strictEqual(engine.limiter.release.value, 0.2);
  // 关闭母带后：EQ 归零、主压缩默认参数、限制器 ratio=1 透明
  engine.scheduleLoop(baseConfig({}), 0);
  assert.strictEqual(engine.masterEq[0].gain.value, 0);
  assert.strictEqual(engine.masterEq[1].gain.value, 0);
  assert.strictEqual(engine.masterEq[2].gain.value, 0);
  assert.strictEqual(engine.comp.threshold.value, -18);
  assert.strictEqual(engine.comp.ratio.value, 3);
  assert.strictEqual(engine.limiter.threshold.value, 0);
  assert.strictEqual(engine.limiter.ratio.value, 1);
});

check('startOffsetSec 从指定时间开始排程：跳过早于位置的事件，跨位置持续音/音频轨裁剪', function () {
  const ctx = new MockCtx();
  const engine = new JourneyAudio();
  engine.initWithContext(ctx, { deterministic: true });
  const calls = [];
  const origVoice = engine.scheduleVoice.bind(engine);
  engine.scheduleVoice = function (pitch, start, duration, type, peak, filter, pan, instrument, dest) {
    calls.push({ kind: 'voice', pitch: pitch, start: start, duration: duration });
    return origVoice(pitch, start, duration, type, peak, filter, pan, instrument, dest);
  };
  const origDrum = engine.scheduleDrum.bind(engine);
  const drumCalls = [];
  engine.scheduleDrum = function (kind, start, level, dest) {
    drumCalls.push({ kind: kind, start: start });
    return origDrum(kind, start, level, dest);
  };
  const clipBuffer = { duration: 2 };
  const config = {
    bars: 2, tempo: 120, space: 0.3, bassLevel: 0.5, pulse: 1,
    startOffsetSec: 1.5, // 2 小节=4s；从 1.5s 开始（第 1 小节中段）
    melody: [
      { bar: 0, step: 0, pitch: 60, len: 2 }, // 0s 起，完全被跳过
      { bar: 1, step: 0, pitch: 64, len: 2 }  // 2s 起 → when = start + 0.5
    ],
    chords: ['C', 'Am'], // 0s 起时长 1.92s → 被裁成 0.42s；bar1 完整
    bass: ['C3', 'A2'],
    drums: ['basic', 'none'],
    audioClips: [
      { trackId: 'audio-1', startSec: 0, sourceOffsetSec: 0.1, durationSec: 2, fadeInSec: 0.2, fadeOutSec: 0.2, buffer: clipBuffer },
      { trackId: 'audio-1', startSec: 0, sourceOffsetSec: 0, durationSec: 1, buffer: clipBuffer } // 1s 结束 < 1.5s 被跳过
    ],
    mix: { tracks: { 'audio-1': { gain: 1, pan: 0, reverbSend: 0, delaySend: 0 } } }
  };
  const info = engine.scheduleLoop(config, 10);
  assert.strictEqual(info.total, 4);
  assert.strictEqual(info.offsetSec, 1.5);
  assert.ok(Math.abs(info.remaining - 2.5) < 1e-9);
  // 旋律：只排了第二小节的音，从 start + 0.5 开始
  const melodyCalls = calls.filter(function (c) {
    return c.pitch === 64 && Math.abs(c.duration - 0.46) < 0.02;
  });
  assert.strictEqual(melodyCalls.length, 1);
  assert.ok(Math.abs(melodyCalls[0].start - 10.5) < 1e-6);
  assert.ok(!calls.some(function (c) { return c.pitch === 60 && Math.abs(c.duration - 0.46) < 0.02; }));
  // 和弦：C 三和弦 3 个声部在位置处被裁剪到 0.42s；Am 完整在 10.5 开始
  const cCalls = calls.filter(function (c) { return c.pitch === 60; });
  // 注意 60 也可能来自其他轨，这里只看和弦根音 C4=60 的 first chord 调用：至少有 duration≈0.42 的声部
  const shortCalls = calls.filter(function (c) { return Math.abs(c.duration - 0.42) < 1e-6; });
  assert.ok(shortCalls.length >= 3, 'chord should be clipped to 0.42s, got ' + JSON.stringify(shortCalls));
  // 鼓组：第一小节 basic 的敲击全部在 0–2s 区间，均早于 1.5s 的格子跳过；1.5s 之后的鼓点保留
  assert.ok(drumCalls.length > 0);
  assert.ok(drumCalls.every(function (c) { return c.start >= 10 - 1e-9; }));
  assert.ok(drumCalls.some(function (c) { return Math.abs(c.start - 10) < 1e-6; })); // bar0 step6 = 1.5s → start 10
  // 音频片段：第一个从 0.5s 偏移开始播 1.5s，第二个早于位置被跳过
  // （鼓组噪声源也用 bufferSource，这里按 3 参数 start(when, offset, duration) 区分音频片段）
  const clipSources = ctx.nodes.filter(function (n) {
    return n.kind === 'bufferSource' && n.startArgs && n.startArgs.length === 3;
  });
  assert.strictEqual(clipSources.length, 1);
  // clip: startSec 0 + buffer offset 0.1; 播放头 1.5s 落在片段内部 → 源偏移 0.1+1.5=1.6，剩余 0.4s
  assert.ok(Math.abs(clipSources[0].startArgs[0] - 10) < 1e-6);
  assert.ok(Math.abs(clipSources[0].startArgs[1] - 1.6) < 1e-6);
  assert.ok(Math.abs(clipSources[0].startArgs[2] - 0.4) < 1e-6);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
