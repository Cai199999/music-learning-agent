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
    this.sources = [];
  }

  JourneyAudio.prototype.ensure = function () {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('浏览器不支持 Web Audio');
      this.ctx = new Ctx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 3;
      this.comp.attack.value = 0.01;
      this.comp.release.value = 0.25;

      this.master.connect(this.comp);
      this.comp.connect(this.ctx.destination);

      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this.makeImpulse(2.4, 2.8);
      this.wet = this.ctx.createGain();
      this.wet.gain.value = 0.24;
      this.reverb.connect(this.wet);
      this.wet.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  };

  JourneyAudio.prototype.makeImpulse = function (duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  };

  JourneyAudio.prototype.scheduleVoice = function (pitch, start, duration, type, peak, filterFreq, pan) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    const dur = Math.max(duration, 0.24);
    const attack = type === 'sawtooth' ? 0.42 : type === 'sine' ? 0.04 : 0.03;
    const release = type === 'sawtooth' ? 1.15 : type === 'sine' ? 0.45 : 0.5;
    const att = Math.min(attack, dur * 0.3);
    const relStart = Math.min(dur - 0.02, Math.max(att + 0.02, dur - Math.min(release, dur * 0.45)));

    osc.type = type;
    osc.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);

    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + att);
    gain.gain.setValueAtTime(Math.max(0.0002, peak * 0.7), start + relStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);

    if (panner) {
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(this.master);
      panner.connect(this.reverb);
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

  // 在指定的 AudioContext 时间点开始排程一次循环内容，返回 { start, total }
  JourneyAudio.prototype.scheduleLoop = function (config, start) {
    const ctx = this.ctx;
    const bars = config.bars || 4;
    const tempo = Math.max(30, Math.min(240, config.tempo || 72));
    const beat = 60 / tempo;
    const stepSec = beat / 2;
    const total = bars * 4 * beat;

    if (this.wet) {
      const space = typeof config.space === 'number' ? config.space : 0.3;
      this.wet.gain.setValueAtTime(0.06 + space * 0.55, start);
    }

    const melodyType = config.melodyType || 'triangle';
    const melodyFilter = config.melodyFilter || 1800;
    const melodyDuration = config.melodyDuration || 1.8;
    const melodyPeak = config.melodyPeak || 0.14;
    (config.melody || []).forEach((note) => {
      const when = start + (note.bar * 8 + note.step) * stepSec;
      // len = 时值格数（1 格 = 八分音符）；未设置 len 时保持原来的默认音长
      const len = Math.max(1, Math.min(8, Math.round(note.len || 1)));
      const duration = note.len ? stepSec * len * 0.92 : stepSec * melodyDuration;
      this.scheduleVoice(note.pitch, when, duration, melodyType, melodyPeak, melodyFilter, 0.12);
    });

    (config.chords || []).forEach((name, bar) => {
      if (bar >= bars || !name) return;
      const chord = window.MusicLogic && window.MusicLogic.CHORDS ? window.MusicLogic.CHORDS[name] : null;
      if (!chord) return;
      const when = start + bar * 4 * beat;
      chord.intervals.forEach((interval) => {
        this.scheduleVoice(chord.root + interval, when, beat * 4 * 0.96, 'sawtooth', 0.04, 900, -0.12);
      });
    });

    (config.bass || []).forEach((name, bar) => {
      if (bar >= bars || !name) return;
      const pitch = window.MusicLogic && window.MusicLogic.BASS_NOTES ? window.MusicLogic.BASS_NOTES[name] : null;
      if (!pitch) return;
      const pulse = config.pulse || 1;
      const bassLevel = typeof config.bassLevel === 'number' ? config.bassLevel : 0.5;
      const peak = 0.06 + bassLevel * 0.16;
      const noteDur = (4 / pulse) * beat;
      for (let i = 0; i < pulse; i += 1) {
        const when = start + bar * 4 * beat + i * noteDur;
        this.scheduleVoice(pitch, when, noteDur * 0.92, 'sine', peak, 400, 0);
      }
    });

    return { start: start, total: total };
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

  // 循环播放：每次提前排好下一轮，直到 stop() 被调用
  JourneyAudio.prototype.playLooping = function (config) {
    this.stop();
    this.ensure();
    this.looping = true;
    this.loopConfig = config;
    const tick = () => {
      if (!this.looping) return;
      const start = this.ctx.currentTime + 0.06;
      const info = this.scheduleLoop(this.loopConfig, start);
      // 每一轮开头重新对齐节拍器，保证整段循环与单小节循环都在第 1 拍起拍
      if (this.metronome && this.metronome.active) this.alignMetronome(start);
      const waitMs = Math.max(120, (info.total - 0.06) * 1000);
      this.loopTimer = setTimeout(tick, waitMs);
    };
    tick();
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
    this.scheduleVoice(pitch, when, opts.duration || 0.45, opts.type || 'triangle', opts.peak || 0.12, opts.filter || 2200, 0);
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
  };

  root.JourneyAudio = JourneyAudio;
})(window);
