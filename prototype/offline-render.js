/*
 * 离线渲染与 WAV 导出（Phase A / A5）
 * ------------------------------------------------------------
 * 复用 journey-audio.js 的排程/合成器（实时与离线同一实现），用 OfflineAudioContext
 * 渲染 8 小节工程并编码为 PCM 16-bit WAV；纯函数部分可在 Node 单测：
 *   - computeRenderPlan(config, options)
 *   - peakOf / applyPeakGuard
 *   - encodeWavPcm16(channels, sampleRate)
 *   - renderWav(config, options)（可注入 OfflineContextCtor / engine 测试）
 *   - buildWavFileName(project, options)
 * 不接任何生成式音频模型；只在用户点击导出时生成并下载。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.OfflineRender = factory(root);
  }
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const DEFAULT_SAMPLE_RATE = 44100;
  const DEFAULT_CHANNELS = 2;
  const DEFAULT_TAIL_SEC = 1.8;
  const DEFAULT_PEAK_CEILING = 0.98;
  const MIN_TEMPO = 30;
  const MAX_TEMPO = 240;
  const WAV_HEADER_BYTES = 44;

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function computeRenderPlan(config, options) {
    const cfg = config && typeof config === 'object' ? config : {};
    const opts = options || {};
    const bars = Math.max(1, Math.min(64, Math.round(Number(cfg.bars) || 8)));
    const tempo = clampNumber(cfg.tempo, MIN_TEMPO, MAX_TEMPO, 72);
    const beat = 60 / tempo;
    const musicSec = bars * 4 * beat;
    const tailSec = Math.max(0, clampNumber(opts.tailSec, 0, 10, DEFAULT_TAIL_SEC));
    const durationSec = Math.round((musicSec + tailSec) * 1000) / 1000;
    const sampleRate = Math.round(clampNumber(opts.sampleRate, 8000, 96000, DEFAULT_SAMPLE_RATE));
    const channels = Math.round(clampNumber(opts.channels, 1, 2, DEFAULT_CHANNELS));
    const frames = Math.ceil(durationSec * sampleRate);
    return {
      bars: bars,
      tempo: tempo,
      musicSec: Math.round(musicSec * 1000) / 1000,
      tailSec: tailSec,
      durationSec: durationSec,
      sampleRate: sampleRate,
      channels: channels,
      frames: frames
    };
  }

  function peakOf(channels) {
    let peak = 0;
    const list = Array.isArray(channels) ? channels : [];
    list.forEach(function (data) {
      if (!data || !data.length) return;
      for (let i = 0; i < data.length; i += 1) {
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
    });
    return peak;
  }

  function applyPeakGuard(channels, ceiling) {
    const limit = clampNumber(ceiling, 0.01, 1, DEFAULT_PEAK_CEILING);
    const peakBefore = peakOf(channels);
    const list = Array.isArray(channels) ? channels : [];
    if (peakBefore <= limit) {
      return {
        channels: list,
        peakBefore: peakBefore,
        peakAfter: peakBefore,
        applied: false,
        gain: 1
      };
    }
    const gain = limit / peakBefore;
    const scaled = list.map(function (data) {
      const out = new Float32Array(data.length);
      for (let i = 0; i < data.length; i += 1) out[i] = data[i] * gain;
      return out;
    });
    return {
      channels: scaled,
      peakBefore: peakBefore,
      peakAfter: peakOf(scaled),
      applied: true,
      gain: Math.round(gain * 10000) / 10000
    };
  }

  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  }

  // 将 Float32 多声道数据编码为 PCM 16-bit WAV（小端）
  function encodeWavPcm16(channels, sampleRate) {
    const list = Array.isArray(channels) && channels.length ? channels : [new Float32Array(0)];
    const channelCount = list.length;
    const frames = list[0].length;
    const rate = Math.round(clampNumber(sampleRate, 8000, 96000, DEFAULT_SAMPLE_RATE));
    const dataSize = frames * channelCount * 2;
    const buffer = new ArrayBuffer(WAV_HEADER_BYTES + dataSize);
    const view = new DataView(buffer);
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, WAV_HEADER_BYTES - 8 + dataSize, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, channelCount, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * channelCount * 2, true);
    view.setUint16(32, channelCount * 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, dataSize, true);
    let offset = WAV_HEADER_BYTES;
    for (let frame = 0; frame < frames; frame += 1) {
      for (let ch = 0; ch < channelCount; ch += 1) {
        const sample = list[ch] && frame < list[ch].length ? list[ch][frame] : 0;
        const clamped = Math.max(-1, Math.min(1, sample));
        const int16 = Math.round(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
        view.setInt16(offset, int16, true);
        offset += 2;
      }
    }
    return new Uint8Array(buffer);
  }

  function normalizeConfig(config) {
    const cfg = config && typeof config === 'object' ? config : {};
    const bars = Math.max(1, Math.min(64, Math.round(Number(cfg.bars) || 8)));
    return Object.assign({}, cfg, { bars: bars });
  }

  // 渲染多声道 PCM（不做峰值保护，供诊断/分析使用；WAV 导出在其上编码）
  function renderPcm(config, options) {
    const opts = options || {};
    const cfg = normalizeConfig(config);
    if (!cfg.tempo || !isFinite(Number(cfg.tempo))) {
      return Promise.reject(new Error('工程缺少有效速度（BPM），无法离线渲染'));
    }
    const plan = computeRenderPlan(cfg, opts);
    const Ctx = opts.OfflineContextCtor || root.OfflineAudioContext || root.webkitOfflineAudioContext;
    if (!Ctx) {
      return Promise.reject(new Error('当前浏览器不支持离线音频渲染（OfflineAudioContext）'));
    }
    let engine = opts.engine || null;
    if (!engine) {
      const EngineCtor = root.JourneyAudio;
      if (!EngineCtor) return Promise.reject(new Error('音频引擎未加载'));
      engine = new EngineCtor();
    }
    if (!engine.initWithContext || !engine.scheduleLoop) {
      return Promise.reject(new Error('音频引擎缺少离线渲染接口'));
    }
    let ctx;
    let renderPromise;
    try {
      ctx = new Ctx(plan.channels, plan.frames, plan.sampleRate);
      engine.initWithContext(ctx, { deterministic: true });
      engine.scheduleLoop(cfg, 0);
      renderPromise = Promise.resolve(ctx.startRendering());
    } catch (err) {
      return Promise.reject(err);
    }
    return renderPromise.then(function (buffer) {
      if (!buffer || !buffer.getChannelData) {
        throw new Error('离线渲染没有返回音频缓冲区');
      }
      const count = Math.max(1, Math.min(plan.channels, buffer.numberOfChannels || plan.channels));
      const channels = [];
      for (let ch = 0; ch < count; ch += 1) {
        const source = buffer.getChannelData(Math.min(ch, (buffer.numberOfChannels || 1) - 1));
        channels.push(new Float32Array(source));
      }
      return {
        channels: channels,
        meta: {
          bars: plan.bars,
          tempo: plan.tempo,
          musicSec: plan.musicSec,
          tailSec: plan.tailSec,
          durationSec: plan.durationSec,
          sampleRate: plan.sampleRate,
          channels: channels.length,
          frames: channels[0] ? channels[0].length : 0,
          rawPeak: Math.round(peakOf(channels) * 10000) / 10000
        }
      };
    });
  }

  function renderWav(config, options) {
    const opts = options || {};
    const ceiling = clampNumber(opts.peakCeiling, 0.01, 1, DEFAULT_PEAK_CEILING);
    return renderPcm(config, opts).then(function (rendered) {
      const guarded = applyPeakGuard(rendered.channels, ceiling);
      const wav = encodeWavPcm16(guarded.channels, rendered.meta.sampleRate);
      const meta = Object.assign({}, rendered.meta, {
        channels: guarded.channels.length,
        frames: guarded.channels[0] ? guarded.channels[0].length : 0,
        bytes: wav.length,
        peakBefore: Math.round(guarded.peakBefore * 10000) / 10000,
        peakAfter: Math.round(guarded.peakAfter * 10000) / 10000,
        peakGuardApplied: guarded.applied
      });
      const result = { wav: wav, meta: meta };
      if (opts.includeChannels) result.channels = guarded.channels;
      return result;
    });
  }

  function safeFilePart(value) {
    const text = String(value || '').trim().replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '');
    return text.slice(0, 40);
  }

  function buildWavFileName(project, options) {
    const opts = options || {};
    const p = project || {};
    const tempo = Math.round(clampNumber(p.tempo, MIN_TEMPO, MAX_TEMPO, 72));
    const title = safeFilePart(p.title) || 'expression-8bars';
    const stamp = opts.stamp ? '-' + safeFilePart(opts.stamp) : '';
    return title + '-' + tempo + 'bpm' + stamp + '.wav';
  }

  return {
    DEFAULT_SAMPLE_RATE: DEFAULT_SAMPLE_RATE,
    DEFAULT_CHANNELS: DEFAULT_CHANNELS,
    DEFAULT_TAIL_SEC: DEFAULT_TAIL_SEC,
    DEFAULT_PEAK_CEILING: DEFAULT_PEAK_CEILING,
    WAV_HEADER_BYTES: WAV_HEADER_BYTES,
    computeRenderPlan: computeRenderPlan,
    peakOf: peakOf,
    applyPeakGuard: applyPeakGuard,
    encodeWavPcm16: encodeWavPcm16,
    renderPcm: renderPcm,
    renderWav: renderWav,
    buildWavFileName: buildWavFileName
  };
});
