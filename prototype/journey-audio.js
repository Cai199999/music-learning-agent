/*
 * 从灵感到学习规划 · 音频引擎
 * ------------------------------------------------------------
 * 只用 Web Audio 合成器 + 卷积混响播放用户/课程设置。
 * 不接任何生成式音频模型。
 */
(function (root) {
  'use strict';

  function JourneyAudio() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.reverb = null;
    this.wet = null;
    this.delay = null;
    this.delayFeedback = null;
    this.delayWet = null;
    this.masterEq = [];
    this.limiter = null;
    this.sources = [];
    this.activeBuses = [];
    this.trackAnalysers = {};
    this.deterministic = false;
    this.seed = 20261216;
  }

  const BASE_TRACKS = ['melody', 'chords', 'bass', 'drums'];
  const DEFAULT_REVERB_SEND = { melody: 1, chords: 1, bass: 1, drums: 0 };
  const DEFAULT_AUDIO_REVERB_SEND = 0.5;

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 建立主链路：master → comp → destination，以及 reverb → wet → master
  JourneyAudio.prototype.buildGraph = function () {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;

    // 母带总线前段：master → 母带三段 EQ → 母带压缩 → 限制器 → destination
    // 未启用 mastering 时 EQ 为 0 dB、压缩回到默认安全参数、限制器 ratio=1（透明）
    this.masterEq = [];
    let masterNode = this.master;
    if (ctx.createBiquadFilter) {
      const eqSpecs = [
        { type: 'lowshelf', frequency: 250 },
        { type: 'peaking', frequency: 1000 },
        { type: 'highshelf', frequency: 4000 }
      ];
      eqSpecs.forEach((spec) => {
        const filter = ctx.createBiquadFilter();
        filter.type = spec.type;
        filter.frequency.value = spec.frequency;
        filter.gain.value = 0;
        if (spec.type === 'peaking') filter.Q.value = 0.8;
        masterNode.connect(filter);
        masterNode = filter;
        this.masterEq.push(filter);
      });
    }

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -18;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 3;
    this.comp.attack.value = 0.01;
    this.comp.release.value = 0.25;
    masterNode.connect(this.comp);

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = 0;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 1;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.1;
    this.comp.connect(this.limiter);
    this.limiter.connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.4, 2.8);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.24;
    this.reverb.connect(this.wet);
    this.wet.connect(this.master);

    // 延迟效果（Phase B）：总线级 delay + feedback，由各轨 delaySend 控制发送量
    this.delay = null;
    this.delayFeedback = null;
    this.delayWet = null;
    if (ctx.createDelay) {
      this.delay = ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.28;
      this.delayFeedback = ctx.createGain();
      this.delayFeedback.gain.value = 0.25;
      this.delay.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delay);
      this.delayWet = ctx.createGain();
      this.delayWet.gain.value = 0.22;
      this.delay.connect(this.delayWet);
      this.delayWet.connect(this.master);
    }
    this.trackAnalysers = {};
  };

  JourneyAudio.prototype.ensure = function () {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('浏览器不支持 Web Audio');
      this.ctx = new Ctx();
      this.deterministic = false;
      this.buildGraph();
    }
    if (this.ctx.state === 'suspended' && this.ctx.resume) {
      this.ctx.resume();
    }
  };

  // 离线渲染入口：复用同一套建图/排程/合成逻辑，可注入 OfflineAudioContext
  JourneyAudio.prototype.initWithContext = function (ctx, options) {
    const opts = options || {};
    this.stop();
    this.ctx = ctx;
    this.deterministic = !!opts.deterministic;
    if (opts.seed !== undefined) this.seed = Number(opts.seed) || 20261216;
    this.sources = [];
    this.activeBuses = [];
    this.trackAnalysers = {};
    this.noiseBuffer = null;
    this.buildGraph();
  };

  JourneyAudio.prototype.makeImpulse = function (duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const buffer = this.ctx.createBuffer(2, length, rate);
    const rand = this.deterministic ? seededRandom(this.seed) : Math.random;
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        data[i] = (rand() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  };

  // 基础乐器音色预设：钢琴 / 吉他 / 铺底 / 贝斯 / 合成低音 / 合成主音
  const INSTRUMENT_PRESETS = {
    piano: { type: 'triangle', attack: 0.008, release: 0.42, filter: 2400, sustain: 0.55 },
    electricPiano: { type: 'sine', attack: 0.012, release: 0.38, filter: 2000, sustain: 0.5 },
    guitar: { type: 'sawtooth', attack: 0.006, release: 0.14, filter: 1500, sustain: 0.3 },
    distortionGuitar: { type: 'sawtooth', attack: 0.005, release: 0.16, filter: 2800, sustain: 0.38 },
    synth: { type: 'triangle', attack: 0.02, release: 0.4, filter: 2200, sustain: 0.65 },
    pad: { type: 'sawtooth', attack: 0.35, release: 0.9, filter: 1000, sustain: 0.8 },
    strings: { type: 'sawtooth', attack: 0.28, release: 0.85, filter: 1400, sustain: 0.85 },
    organ: { type: 'sawtooth', attack: 0.01, release: 0.22, filter: 1700, sustain: 0.85 },
    bass: { type: 'sine', attack: 0.01, release: 0.22, filter: 380, sustain: 0.7 },
    synthBass: { type: 'square', attack: 0.01, release: 0.18, filter: 520, sustain: 0.6 },
    pickedBass: { type: 'triangle', attack: 0.008, release: 0.16, filter: 600, sustain: 0.5 }
  };

  JourneyAudio.prototype.ensureNoiseBuffer = function () {
    if (!this.noiseBuffer) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      const rand = this.deterministic ? seededRandom(this.seed + 97) : Math.random;
      for (let i = 0; i < length; i += 1) data[i] = rand() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  };

  JourneyAudio.prototype.scheduleDrum = function (kind, start, level, destination) {
    const ctx = this.ctx;
    const dest = destination || this.master;
    const gainValue = (typeof level === 'number' ? level : 1);
    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, start);
      osc.frequency.exponentialRampToValueAtTime(45, start + 0.12);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.5 * gainValue, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.25);
      this.sources.push(osc);
      osc.onended = () => {
        const index = this.sources.indexOf(osc);
        if (index !== -1) this.sources.splice(index, 1);
      };
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.ensureNoiseBuffer();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    if (kind === 'snare') {
      filter.type = 'highpass';
      filter.frequency.value = 1100;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.32 * gainValue, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    } else {
      filter.type = 'highpass';
      filter.frequency.value = 6000;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16 * gainValue, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
    }
    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(start);
    source.stop(start + 0.2);
    this.sources.push(source);
    source.onended = () => {
      const index = this.sources.indexOf(source);
      if (index !== -1) this.sources.splice(index, 1);
    };
  };

  JourneyAudio.prototype.scheduleVoice = function (pitch, start, duration, type, peak, filterFreq, pan, instrument, destination) {
    const ctx = this.ctx;
    const dest = destination || null;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const preset = instrument && INSTRUMENT_PRESETS[instrument] ? INSTRUMENT_PRESETS[instrument] : null;

    const dur = Math.max(duration, 0.24);
    const baseAttack = type === 'sawtooth' ? 0.42 : type === 'sine' ? 0.04 : 0.03;
    const baseRelease = type === 'sawtooth' ? 1.15 : type === 'sine' ? 0.45 : 0.5;
    const attack = preset ? preset.attack : baseAttack;
    const release = preset ? preset.release : baseRelease;
    const att = Math.min(attack, dur * 0.3);
    const relStart = Math.min(dur - 0.02, Math.max(att + 0.02, dur - Math.min(release, dur * 0.45)));

    osc.type = preset ? preset.type : type;
    osc.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);

    filter.type = 'lowpass';
    filter.frequency.value = preset ? preset.filter : filterFreq;
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + att);
    gain.gain.setValueAtTime(Math.max(0.0002, peak * (preset ? preset.sustain : 0.7)), start + relStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);

    if (panner) {
      panner.pan.value = pan;
      gain.connect(panner);
      if (dest) {
        panner.connect(dest);
      } else {
        panner.connect(this.master);
        panner.connect(this.reverb);
      }
    } else if (dest) {
      gain.connect(dest);
    } else {
      gain.connect(this.master);
      gain.connect(this.reverb);
    }

    osc.start(start);
    osc.stop(start + dur + 0.1);
    this.sources.push(osc);
    osc.onended = () => {
      const index = this.sources.indexOf(osc);
      if (index !== -1) this.sources.splice(index, 1);
    };
  };

  // 为每条轨道建立通道条：音量 → 三段 EQ → 压缩(可选) → 声像 → 干声/混响发送/延迟发送/电平表
  // 实时播放与离线渲染共用同一建图逻辑
  JourneyAudio.prototype.createTrackBuses = function (config) {
    const ctx = this.ctx;
    const mix = config && config.mix && typeof config.mix === 'object' ? config.mix : null;
    const mixTracks = mix && mix.tracks && typeof mix.tracks === 'object' ? mix.tracks : {};
    const trackIds = BASE_TRACKS.slice();
    Object.keys(mixTracks).forEach(function (id) {
      if (trackIds.indexOf(id) === -1) trackIds.push(id);
    });
    (config && Array.isArray(config.audioClips) ? config.audioClips : []).forEach(function (clip) {
      const id = clip && (clip.trackId || clip.id);
      if (id && trackIds.indexOf(id) === -1) trackIds.push(id);
    });
    const buses = {};
    const allNodes = [];
    this.trackAnalysers = {};
    trackIds.forEach((track) => {
      const raw = mixTracks[track] && typeof mixTracks[track] === 'object' ? mixTracks[track] : {};
      const gainValue = clampNumber(raw.gain, 0, 1.5, 1);
      const panValue = clampNumber(raw.pan, -1, 1, 0);
      const rawEq = raw.eq && typeof raw.eq === 'object' ? raw.eq : {};
      const eqLow = clampNumber(rawEq.low, -12, 12, 0);
      const eqMid = clampNumber(rawEq.mid, -12, 12, 0);
      const eqHigh = clampNumber(rawEq.high, -12, 12, 0);
      const rawComp = raw.comp && typeof raw.comp === 'object' ? raw.comp : {};
      const compEnabled = !!rawComp.enabled;
      const compThreshold = clampNumber(rawComp.threshold, -60, 0, -18);
      const compRatio = clampNumber(rawComp.ratio, 1, 20, 3);
      const defaultSend = DEFAULT_REVERB_SEND[track] !== undefined ? DEFAULT_REVERB_SEND[track] : DEFAULT_AUDIO_REVERB_SEND;
      const reverbSend = clampNumber(raw.reverbSend, 0, 1, defaultSend);
      const delaySend = clampNumber(raw.delaySend, 0, 1, 0);

      const input = ctx.createGain();
      input.gain.value = gainValue;
      allNodes.push(input);
      let node = input;

      if (ctx.createBiquadFilter) {
        const low = ctx.createBiquadFilter();
        low.type = 'lowshelf';
        low.frequency.value = 250;
        low.gain.value = eqLow;
        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1000;
        mid.Q.value = 0.8;
        mid.gain.value = eqMid;
        const high = ctx.createBiquadFilter();
        high.type = 'highshelf';
        high.frequency.value = 4000;
        high.gain.value = eqHigh;
        node.connect(low);
        low.connect(mid);
        mid.connect(high);
        node = high;
        allNodes.push(low, mid, high);
      }

      if (compEnabled && ctx.createDynamicsCompressor) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = compThreshold;
        comp.ratio.value = compRatio;
        comp.knee.value = 12;
        comp.attack.value = 0.01;
        comp.release.value = 0.2;
        node.connect(comp);
        node = comp;
        allNodes.push(comp);
      }

      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = panValue;
        node.connect(panner);
        node = panner;
        allNodes.push(panner);
      }

      // 干声输出 + 可选实时电平分析（离线渲染不建 analyser，保持确定性）
      if (!this.deterministic && ctx.createAnalyser) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        node.connect(analyser);
        analyser.connect(this.master);
        this.trackAnalysers[track] = analyser;
        allNodes.push(analyser);
      } else {
        node.connect(this.master);
      }

      // 混响发送（post-fader）
      if (this.reverb && reverbSend > 0) {
        const send = ctx.createGain();
        send.gain.value = reverbSend;
        node.connect(send);
        send.connect(this.reverb);
        allNodes.push(send);
      }
      // 延迟发送（post-fader）
      if (this.delay && delaySend > 0) {
        const delaySendNode = ctx.createGain();
        delaySendNode.gain.value = delaySend;
        node.connect(delaySendNode);
        delaySendNode.connect(this.delay);
        allNodes.push(delaySendNode);
      }
      buses[track] = input;
    });
    this.activeBuses = (this.activeBuses || []).concat(allNodes);
    return buses;
  };

  // 排程音频轨片段（录音/导入）：需要事先把 decoded AudioBuffer 挂在 clip.buffer 上
  // offsetSec：从工程第 offsetSec 秒开始播放（时间轴竖线/播放头位置），片段按时间轴裁剪
  JourneyAudio.prototype.scheduleAudioClips = function (config, buses, start, offsetSec) {
    const clips = config && Array.isArray(config.audioClips) ? config.audioClips : [];
    const ctx = this.ctx;
    const timelineOffset = Math.max(0, Number(offsetSec) || 0);
    clips.forEach((clip) => {
      if (!clip || !clip.buffer || !clip.buffer.duration) return;
      const trackId = clip.trackId || clip.id || 'audio-clip';
      const bus = buses[trackId];
      if (!bus) return;
      const bufferDuration = Number(clip.buffer.duration) || 0;
      let sourceOffset = clampNumber(clip.sourceOffsetSec, 0, Math.max(0, bufferDuration - 0.01), 0);
      const maxDuration = Math.max(0, bufferDuration - sourceOffset);
      const requestedDuration = isFinite(Number(clip.durationSec)) ? Number(clip.durationSec) : maxDuration;
      let durationSec = Math.min(requestedDuration, maxDuration);
      if (durationSec <= 0.01) return;
      let clipStart = Math.max(0, clampNumber(clip.startSec, 0, 3600, 0));
      let clipEnd = clipStart + durationSec;
      if (clipEnd <= timelineOffset + 0.005) return;
      let cutLeft = 0;
      if (clipStart < timelineOffset) {
        cutLeft = timelineOffset - clipStart;
        clipStart = timelineOffset;
        sourceOffset += cutLeft;
        durationSec = clipEnd - clipStart;
      }
      const remainingBuffer = bufferDuration - sourceOffset;
      durationSec = Math.min(durationSec, remainingBuffer);
      if (durationSec <= 0.01) return;
      const when = start + (clipStart - timelineOffset);
      const fadeIn = cutLeft > 0 ? 0 : clampNumber(clip.fadeInSec, 0, durationSec / 2, 0);
      const fadeOut = clampNumber(clip.fadeOutSec, 0, durationSec / 2, 0);

      const source = ctx.createBufferSource();
      source.buffer = clip.buffer;
      const envelope = ctx.createGain();
      const gainParam = envelope.gain;
      if (gainParam) {
        if (fadeIn > 0) {
          gainParam.setValueAtTime(0.0001, when);
          gainParam.linearRampToValueAtTime(1, when + fadeIn);
        } else {
          gainParam.setValueAtTime(1, when);
        }
        if (fadeOut > 0) {
          gainParam.setValueAtTime(1, Math.max(when + fadeIn, when + durationSec - fadeOut));
          gainParam.linearRampToValueAtTime(0.0001, when + durationSec);
        }
      }
      source.connect(envelope);
      envelope.connect(bus);
      source.start(when, sourceOffset, durationSec);
      source.stop(when + durationSec + 0.02);
      this.sources.push(source);
      source.onended = () => {
        const index = this.sources.indexOf(source);
        if (index !== -1) this.sources.splice(index, 1);
      };
    });
  };

  // 实时电平表：读取各轨 analyser 的峰值/RMS（无 analyser 时返回空对象）
  JourneyAudio.prototype.getTrackLevels = function () {
    const out = {};
    if (!this.trackAnalysers || !this.ctx) return out;
    Object.keys(this.trackAnalysers).forEach((track) => {
      const analyser = this.trackAnalysers[track];
      try {
        if (!analyser._levelBuffer) analyser._levelBuffer = new Float32Array(analyser.fftSize || 256);
        const data = analyser._levelBuffer;
        analyser.getFloatTimeDomainData(data);
        let peak = 0;
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const abs = Math.abs(data[i]);
          if (abs > peak) peak = abs;
          sum += data[i] * data[i];
        }
        out[track] = {
          peak: Math.round(peak * 1000) / 1000,
          rms: Math.round(Math.sqrt(sum / Math.max(1, data.length)) * 1000) / 1000
        };
      } catch (err) {
        out[track] = { peak: 0, rms: 0 };
      }
    });
    return out;
  };

  // 配置母带总线（Phase C）：未启用时保持与 Phase B 相同的默认主链路行为
  JourneyAudio.prototype.configureMastering = function (mastering, start) {
    const cfg = mastering && typeof mastering === 'object' ? mastering : null;
    const enabled = !!(cfg && cfg.enabled);
    if (this.masterEq && this.masterEq.length) {
      const eq = enabled && cfg.eq && typeof cfg.eq === 'object' ? cfg.eq : {};
      const bands = ['low', 'mid', 'high'];
      this.masterEq.forEach((filter, index) => {
        const value = clampNumber(eq[bands[index]], -12, 12, 0);
        if (filter && filter.gain) filter.gain.setValueAtTime(value, start);
      });
    }
    if (this.comp && this.comp.threshold) {
      if (enabled && cfg.comp && cfg.comp.enabled) {
        this.comp.threshold.setValueAtTime(clampNumber(cfg.comp.threshold, -60, 0, -18), start);
        this.comp.ratio.setValueAtTime(clampNumber(cfg.comp.ratio, 1, 20, 2), start);
        this.comp.knee.setValueAtTime(12, start);
        this.comp.attack.setValueAtTime(0.01, start);
        this.comp.release.setValueAtTime(0.2, start);
      } else {
        this.comp.threshold.setValueAtTime(-18, start);
        this.comp.ratio.setValueAtTime(3, start);
        this.comp.knee.setValueAtTime(18, start);
        this.comp.attack.setValueAtTime(0.01, start);
        this.comp.release.setValueAtTime(0.25, start);
      }
    }
    if (this.limiter && this.limiter.threshold) {
      if (enabled && (!cfg.limiter || cfg.limiter.enabled !== false)) {
        const limiter = cfg.limiter && typeof cfg.limiter === 'object' ? cfg.limiter : {};
        this.limiter.threshold.setValueAtTime(clampNumber(limiter.threshold, -12, 0, -1), start);
        this.limiter.ratio.setValueAtTime(20, start);
        this.limiter.knee.setValueAtTime(0, start);
        this.limiter.attack.setValueAtTime(0.003, start);
        this.limiter.release.setValueAtTime(clampNumber(limiter.release, 0.02, 1, 0.1), start);
      } else {
        this.limiter.threshold.setValueAtTime(0, start);
        this.limiter.ratio.setValueAtTime(1, start);
        this.limiter.knee.setValueAtTime(0, start);
        this.limiter.attack.setValueAtTime(0.003, start);
        this.limiter.release.setValueAtTime(0.1, start);
      }
    }
  };

  // 乐段级配器开关：config.barTracks[bar][track] === false 时该小节不排程该轨
  function barTrackEnabled(config, bar, track) {
    if (!config || !Array.isArray(config.barTracks)) return true;
    const row = config.barTracks[bar];
    if (!row || typeof row !== 'object') return true;
    return row[track] !== false;
  }

  // 在指定的 AudioContext 时间点开始排程一次循环内容，返回 { start, total, offsetSec, remaining }
  // startOffsetSec：从工程第 N 秒开始播放（用于时间轴播放头/拖动竖线后从此处播放）
  JourneyAudio.prototype.scheduleLoop = function (config, start) {
    const bars = config.bars || 4;
    const tempo = Math.max(30, Math.min(240, config.tempo || 72));
    const beat = 60 / tempo;
    const stepSec = beat / 2;
    const total = bars * 4 * beat;
    const offsetSec = clampNumber(config.startOffsetSec, 0, Math.max(0, total - 0.02), 0);

    if (this.wet) {
      const space = typeof config.space === 'number' ? config.space : 0.3;
      this.wet.gain.setValueAtTime(0.06 + space * 0.55, start);
    }
    if (this.master) {
      const mixMaster = config.mix && config.mix.master && typeof config.mix.master === 'object'
        ? config.mix.master
        : null;
      const masterScale = mixMaster ? clampNumber(mixMaster.gain, 0, 1.5, 1) : 1;
      this.master.gain.setValueAtTime(clampNumber(0.8 * masterScale, 0, 1.5, 0.8), start);
    }
    this.configureMastering(config.mastering, start);
    const buses = this.createTrackBuses(config);

    // 把绝对时间点（从工程 0 秒算起）映射到本次排程；与播放头相交的持续音/和弦做裁剪
    function scheduleSegment(absStart, absDur) {
      const segStart = Math.max(absStart, offsetSec);
      const segEnd = absStart + absDur;
      if (segEnd <= offsetSec + 0.005) return null;
      return {
        when: start + (segStart - offsetSec),
        duration: Math.max(0.02, segEnd - segStart)
      };
    }

    const instruments = config.instruments || {};
    const melodyType = config.melodyType || 'triangle';
    const melodyFilter = config.melodyFilter || 1800;
    const melodyDuration = config.melodyDuration || 1.8;
    const melodyPeak = config.melodyPeak || 0.14;
    (config.melody || []).forEach((note) => {
      if (!barTrackEnabled(config, note.bar, 'melody')) return;
      // len = 时值格数（1 格 = 八分音符）；未设置 len 时保持原来的默认音长
      const len = Math.max(1, Math.min(8, Math.round(note.len || 1)));
      const duration = note.len ? stepSec * len * 0.92 : stepSec * melodyDuration;
      const seg = scheduleSegment((note.bar * 8 + note.step) * stepSec, duration);
      if (!seg) return;
      this.scheduleVoice(note.pitch, seg.when, seg.duration, melodyType, melodyPeak, melodyFilter, 0.12, instruments.melody || null, buses.melody);
    });

    (config.chords || []).forEach((name, bar) => {
      if (bar >= bars || !name) return;
      if (!barTrackEnabled(config, bar, 'chords')) return;
      const chord = window.MusicLogic && window.MusicLogic.CHORDS ? window.MusicLogic.CHORDS[name] : null;
      if (!chord) return;
      const seg = scheduleSegment(bar * 4 * beat, beat * 4 * 0.96);
      if (!seg) return;
      chord.intervals.forEach((interval) => {
        this.scheduleVoice(chord.root + interval, seg.when, seg.duration, 'sawtooth', 0.04, 900, -0.12, instruments.chords || null, buses.chords);
      });
    });

    (config.bass || []).forEach((name, bar) => {
      if (bar >= bars || !name) return;
      if (!barTrackEnabled(config, bar, 'bass')) return;
      const pitch = window.MusicLogic && window.MusicLogic.BASS_NOTES ? window.MusicLogic.BASS_NOTES[name] : null;
      if (!pitch) return;
      const pulse = config.pulse || 1;
      const bassLevel = typeof config.bassLevel === 'number' ? config.bassLevel : 0.5;
      const peak = 0.06 + bassLevel * 0.16;
      const noteDur = (4 / pulse) * beat;
      for (let i = 0; i < pulse; i += 1) {
        const seg = scheduleSegment(bar * 4 * beat + i * noteDur, noteDur * 0.92);
        if (!seg) continue;
        this.scheduleVoice(pitch, seg.when, seg.duration, 'sine', peak, 400, 0, instruments.bass || null, buses.bass);
      }
    });

    // 鼓组：每小节一个 pattern id（与 demo-data/logic 中的 8 分网格一致）
    const drumPatterns = {
      basic: { kick: [0, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
      halfTime: { kick: [0], snare: [4], hat: [0, 2, 4, 6] },
      fourOnFloor: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
      fill: { kick: [0], snare: [2, 4, 5, 6, 7], hat: [0, 1, 2, 3] },
      syncopated: { kick: [0, 3, 6], snare: [2, 5], hat: [0, 1, 2, 3, 4, 5, 6, 7] }
    };
    (config.drums || []).forEach((patternId, bar) => {
      if (bar >= bars) return;
      if (!barTrackEnabled(config, bar, 'drums')) return;
      const pattern = drumPatterns[patternId];
      if (!pattern) return;
      ['kick', 'snare', 'hat'].forEach((kind) => {
        (pattern[kind] || []).forEach((step) => {
          if (step >= 8) return;
          const absStart = bar * 4 * beat + step * stepSec;
          if (absStart < offsetSec - 1e-6) return;
          this.scheduleDrum(kind, start + (absStart - offsetSec), 1, buses.drums);
        });
      });
    });

    // 内置软音源轨（Phase B+ 轻量软音源）：复用同一合成器与通道条，按事件网格排程
    (config.synthLayers || []).forEach((layer) => {
      if (!layer || !Array.isArray(layer.events)) return;
      const bus = buses[layer.trackId];
      if (!bus) return;
      const instrument = layer.instrument || 'piano';
      layer.events.forEach((ev) => {
        if (!ev || !isFinite(Number(ev.pitch))) return;
        if (!barTrackEnabled(config, ev.bar, layer.trackId)) return;
        const len = Math.max(1, Math.min(16, Math.round(Number(ev.len) || 1)));
        const duration = stepSec * len * 0.92;
        const seg = scheduleSegment((ev.bar * 8 + ev.step) * stepSec, duration);
        if (!seg) return;
        this.scheduleVoice(ev.pitch, seg.when, seg.duration, 'sawtooth', 0.065, 1800, 0, instrument, bus);
      });
    });

    // 音频轨片段（录音/导入；buffer 由调用方预解码后挂到 audioClips[].buffer）
    this.scheduleAudioClips(config, buses, start, offsetSec);

    return { start: start, total: total, offsetSec: offsetSec, remaining: Math.max(0, total - offsetSec) };
  };

  JourneyAudio.prototype.playLoop = function (config) {
    this.stop();
    this.ensure();
    const start = this.ctx.currentTime + 0.08;
    const info = this.scheduleLoop(config, start);
    // 如果节拍器开着，把第 1 拍对齐到播放起点
    if (this.metronome && this.metronome.active) this.alignMetronome(start);
    return info;
  };

  // 循环播放：每次提前排好下一轮，直到 stop() 被调用；带 startOffsetSec 时首轮从该位置播到结尾后循环整段
  JourneyAudio.prototype.playLooping = function (config) {
    this.stop();
    this.ensure();
    this.looping = true;
    this.loopConfig = config;
    let pendingOffset = clampNumber(config.startOffsetSec, 0, 3600, 0);
    let firstInfo = null;
    const tick = () => {
      if (!this.looping) return;
      const start = this.ctx.currentTime + 0.06;
      const runConfig = pendingOffset > 0
        ? Object.assign({}, this.loopConfig, { startOffsetSec: pendingOffset })
        : this.loopConfig;
      const info = this.scheduleLoop(runConfig, start);
      if (!firstInfo) firstInfo = info;
      pendingOffset = 0;
      // 每一轮开头重新对齐节拍器，保证整段循环与单小节循环都在第 1 拍起拍
      if (this.metronome && this.metronome.active) this.alignMetronome(start);
      const waitMs = Math.max(120, (info.remaining - 0.06) * 1000);
      this.loopTimer = setTimeout(tick, waitMs);
    };
    tick();
    return firstInfo;
  };

  JourneyAudio.prototype.isLooping = function () {
    return !!this.looping;
  };

  // 节拍器：独立于播放的节拍提示（强拍 1200Hz / 弱拍 800Hz），可随时开关
  JourneyAudio.prototype.startMetronome = function (bpm, options) {
    this.stopMetronome();
    this.ensure();
    const tempo = Math.max(30, Math.min(240, bpm || 72));
    const opts = options || {};
    const beatsPerBar = Math.max(1, Math.min(8, Math.round(opts.beatsPerBar || 4)));
    const beatSec = 60 / tempo;
    const state = {
      bpm: tempo,
      beatsPerBar: beatsPerBar,
      beatIndex: 0,
      nextTime: this.ctx.currentTime + 0.08,
      timer: null,
      active: true,
      nodes: []
    };
    const scheduleClick = (time, accent) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = accent ? 1200 : 800;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(accent ? 0.08 : 0.045, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(time);
      osc.stop(time + 0.08);
      state.nodes.push(osc);
      osc.onended = () => {
        const index = state.nodes.indexOf(osc);
        if (index !== -1) state.nodes.splice(index, 1);
      };
    };
    const tick = () => {
      if (!state.active) return;
      while (state.nextTime < this.ctx.currentTime + 0.15) {
        scheduleClick(state.nextTime, state.beatIndex % beatsPerBar === 0);
        state.nextTime += beatSec;
        state.beatIndex += 1;
      }
      state.timer = setTimeout(tick, 40);
    };
    state.tick = tick;
    this.metronome = state;
    tick();
  };

  // 把节拍器下一拍对齐到指定时间（播放/循环开始时调用）
  JourneyAudio.prototype.alignMetronome = function (startTime) {
    const state = this.metronome;
    if (!state || !state.active) return;
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    (state.nodes || []).forEach((osc) => {
      try { osc.stop(); } catch (err) { /* 已结束 */ }
    });
    state.nodes = [];
    state.nextTime = Math.max(this.ctx.currentTime + 0.005, startTime);
    state.beatIndex = 0;
    state.tick();
  };

  JourneyAudio.prototype.stopMetronome = function () {
    const state = this.metronome;
    if (!state) return;
    state.active = false;
    if (state.timer) clearTimeout(state.timer);
    (state.nodes || []).forEach((osc) => {
      try { osc.stop(); } catch (err) { /* 已结束 */ }
    });
    state.nodes = [];
    this.metronome = null;
  };

  JourneyAudio.prototype.isMetronomeOn = function () {
    return !!(this.metronome && this.metronome.active);
  };

  // 单音播放（探索 / 音块用，不经过 loop 配置）
  JourneyAudio.prototype.playNote = function (pitch, options) {
    this.ensure();
    const opts = options || {};
    const when = this.ctx.currentTime + 0.01;
    this.scheduleVoice(pitch, when, opts.duration || 0.45, opts.type || 'triangle', opts.peak || 0.12, opts.filter || 2200, 0, opts.instrument || null);
  };

  // 8 拍节奏拍击小测：4 拍预备 + 8 拍点击，按 AudioContext 时间记录偏移
  JourneyAudio.prototype.startTapTask = function (bpm, beats) {
    this.stopTapTask();
    this.ensure();
    const tempo = Math.max(40, Math.min(180, Math.round(bpm || 90)));
    const beatSec = 60 / tempo;
    const beatCount = Math.max(1, Math.min(16, Math.round(beats || 8)));
    const countIn = 4;
    const start = this.ctx.currentTime + 0.35;
    const state = {
      bpm: tempo,
      beats: beatCount,
      countIn: countIn,
      start: start,
      tapStart: start + countIn * beatSec,
      beatSec: beatSec,
      taps: [],
      nodes: [],
      active: true,
      timer: null
    };
    for (let i = 0; i < countIn + beatCount; i += 1) {
      const time = start + i * beatSec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const inCount = i < countIn;
      osc.frequency.value = inCount ? 620 : (i - countIn) % 4 === 0 ? 1200 : 900;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(inCount ? 0.03 : 0.06, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(time);
      osc.stop(time + 0.08);
      state.nodes.push(osc);
      osc.onended = () => {
        const index = state.nodes.indexOf(osc);
        if (index !== -1) state.nodes.splice(index, 1);
      };
    }
    this.tapTask = state;
    return {
      bpm: tempo,
      beats: beatCount,
      countIn: countIn,
      tapStartDelayMs: Math.max(0, (state.tapStart - this.ctx.currentTime) * 1000)
    };
  };

  JourneyAudio.prototype.recordTap = function () {
    const state = this.tapTask;
    if (!state || !state.active) return null;
    const now = this.ctx.currentTime;
    const rel = now - state.tapStart;
    if (rel < -0.4 || rel > state.beats * state.beatSec + 1.0) return null;
    const index = Math.max(0, Math.min(state.beats - 1, Math.round(rel / state.beatSec)));
    const expected = state.tapStart + index * state.beatSec;
    const offsetMs = (now - expected) * 1000;
    if (Math.abs(offsetMs) > state.beatSec * 600) return null;
    state.taps.push({ index: index, offsetMs: offsetMs });
    return { index: index, offsetMs: offsetMs, count: state.taps.length };
  };

  JourneyAudio.prototype.getTapTaskState = function () {
    const state = this.tapTask;
    if (!state || !state.active) return null;
    const now = this.ctx.currentTime;
    return {
      active: true,
      bpm: state.bpm,
      beats: state.beats,
      countIn: state.countIn,
      taps: state.taps.slice(),
      inCountIn: now < state.tapStart,
      tapStartDelayMs: Math.max(0, (state.tapStart - now) * 1000),
      remainingMs: Math.max(0, (state.tapStart + state.beats * state.beatSec - now) * 1000)
    };
  };

  JourneyAudio.prototype.stopTapTask = function () {
    const state = this.tapTask;
    if (!state) return;
    state.active = false;
    if (state.timer) clearTimeout(state.timer);
    (state.nodes || []).forEach((osc) => {
      try { osc.stop(); } catch (err) { /* 已结束 */ }
    });
    this.tapTask = null;
  };

  JourneyAudio.prototype.stop = function () {
    this.looping = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.loopConfig = null;
    (this.sources || []).forEach((source) => {
      try { source.stop(); } catch (err) { /* 已结束 */ }
    });
    this.sources = [];
    (this.activeBuses || []).forEach((bus) => {
      try { bus.disconnect(); } catch (err) { /* 已断开 */ }
    });
    this.activeBuses = [];
    this.trackAnalysers = {};
  };

  root.JourneyAudio = JourneyAudio;
})(window);
