/*
 * 真实音频分析 · 纯逻辑 DSP + 规则映射（无外部依赖）
 * ------------------------------------------------------------
 * 输入：单声道 Float32Array PCM + 采样率 sampleRate
 * 输出：
 *   - 音频特征：时长、BPM、起音密度、调性、和弦走向、频谱重心、
 *     频谱平坦度、低频/高频占比、前后半段能量差与亮度变化等
 *   - 检测到的技法（映射到 DEMO.TECHNIQUES 的 id / name）
 *   - 相似技法（平台技法库里同族/可替换的技法）
 *   - 创作方法（可复用的步骤）
 *   - 表达候选（多候选百分比，不给确定感受）
 *   - 表达轴（明暗、冷暖、疏密、松紧、远近、细粗）
 *   - 片段结构（按能量/密度划分）
 *
 * 说明：
 *   这是可解释的规则式 DSP 启发式分析，不是训练过的音频大模型。
 *   只做只读分析，不写音符、不生成音频；所有结论都是候选。
 *   浏览器和 Node 都能运行（UMD）。
 */
(function (root) {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Krumhansl-Schmuckler 调性轮廓
  const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  // 平台技法库中的技法名称（与 demo-data.js 的 TECHNIQUES 保持一致）
  const TECHNIQUE_NAMES = {
    space: '留白',
    descending: '下行旋律',
    minorColor: '小调 / 多利亚',
    lowPulse: '低频脉冲',
    motif: '3 音动机',
    lift: '上行旋律',
    layer: '逐层加入',
    contrast: '二段式反差',
    borrowedChord: '借用和弦 / 调式交替',
    openEnd: '开放结尾',
    sync: '切分 / 错位',
    fixedPattern: '固定音型',
    dissonance: '不协和音程',
    warm: '暖音色',
    stepwise: '级进旋律',
    endingSpace: '句尾留白',
    softTimbre: '柔和音色',
    shortMotif: '短促动机',
    repeat: '重复',
    distortion: '失真',
    pause: '突然停顿',
    verseRestraint: '主歌克制',
    outroSpace: '尾奏留白'
  };

  // 技法亲缘关系：用于“相似使用了何种技法”的对照与替换练习
  const TECHNIQUE_SIMILAR = {
    space: ['pause', 'endingSpace', 'verseRestraint', 'outroSpace'],
    descending: ['softTimbre', 'minorColor', 'endingSpace'],
    minorColor: ['descending', 'dissonance', 'softTimbre'],
    lowPulse: ['fixedPattern', 'layer', 'motif'],
    motif: ['repeat', 'fixedPattern', 'shortMotif'],
    lift: ['layer', 'openEnd', 'stepwise'],
    layer: ['lift', 'verseRestraint', 'openEnd'],
    contrast: ['layer', 'verseRestraint', 'descending', 'lift'],
    borrowedChord: ['contrast', 'minorColor', 'dissonance', 'openEnd'],
    openEnd: ['endingSpace', 'lift', 'outroSpace'],
    sync: ['shortMotif', 'fixedPattern', 'pause'],
    fixedPattern: ['repeat', 'lowPulse', 'sync'],
    dissonance: ['minorColor', 'distortion'],
    warm: ['softTimbre', 'stepwise', 'space'],
    stepwise: ['warm', 'motif'],
    endingSpace: ['outroSpace', 'space', 'openEnd'],
    softTimbre: ['warm', 'descending', 'space'],
    shortMotif: ['sync', 'repeat', 'pause'],
    repeat: ['motif', 'fixedPattern', 'shortMotif'],
    distortion: ['dissonance', 'shortMotif', 'sync'],
    pause: ['space', 'shortMotif', 'sync'],
    verseRestraint: ['space', 'layer', 'outroSpace'],
    outroSpace: ['endingSpace', 'space', 'verseRestraint']
  };

  const TECHNIQUE_USES = {
    space: '把音符删到每小节 1–2 个，留出呼吸。',
    descending: '把句尾最高的音降 2–3 度，让语气收住。',
    minorColor: '用 A 小调或 D 多利亚，不用大调。',
    lowPulse: '每小节一个低频根音，不要填满。',
    motif: '写 3 个音，在第 2、4 小节重复。',
    lift: '把副歌旋律整体升高 3 度。',
    layer: '主歌少、副歌逐层加。',
    contrast: '前半安静偏高、后半丰满偏低（或反过来），用音区与能量拉开反差。',
    borrowedChord: '在副歌前把常规和弦换成同主音小调借来的和弦，例如 C 大调里的 Ab → Eb（♭VI → ♭III）。',
    openEnd: '最后停在 IV 或 V，不解决。',
    sync: '把第 2、4 拍往后挪半拍。',
    fixedPattern: '同一音型重复，不变化。',
    dissonance: '在最后和弦加二度音。',
    warm: '柔和起音、低通滤波、少打击。',
    stepwise: '相邻音级进，少跳进。',
    endingSpace: '最后一句不要填满，留半拍。',
    softTimbre: '低通、慢起音、少高频。',
    shortMotif: '2–3 个短音，不要连成句。',
    repeat: '同一句重复，直到它变成压力。',
    distortion: '不是更响，是更破。',
    pause: '在最满的地方突然停一下。',
    verseRestraint: '主歌少放东西，留住副歌的空间。',
    outroSpace: '最后 2 小节只留一个音或空白。'
  };

  const INTENT_LABELS = {
    lonely: '孤独 / 安静',
    hope: '希望 / 释然',
    tension: '紧张 / 不安',
    warm: '温柔 / 怀念',
    apology: '抱歉 / 对不起',
    fedup: '受够了 / 愤怒',
    summerEnd: '告别 / 夏天结束'
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function clamp01(value) {
    return clamp(value, 0, 1);
  }

  function round(value, digits) {
    const factor = Math.pow(10, digits === undefined ? 2 : digits);
    return Math.round(value * factor) / factor;
  }

  function mean(list) {
    if (!list.length) return 0;
    let sum = 0;
    for (let i = 0; i < list.length; i += 1) sum += list[i];
    return sum / list.length;
  }

  function stddev(list) {
    if (list.length < 2) return 0;
    const m = mean(list);
    let sum = 0;
    for (let i = 0; i < list.length; i += 1) {
      const d = list[i] - m;
      sum += d * d;
    }
    return Math.sqrt(sum / list.length);
  }

  function cosine(a, b) {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i += 1) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    if (na <= 0 || nb <= 0) return 0;
    return dot / Math.sqrt(na * nb);
  }

  // 迭代式原地 FFT（radix-2，长度必须是 2 的幂）
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i += 1) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let tmp = re[i];
        re[i] = re[j];
        re[j] = tmp;
        tmp = im[i];
        im[i] = im[j];
        im[j] = tmp;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wRe = Math.cos(ang);
      const wIm = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let curRe = 1;
        let curIm = 0;
        const half = len >> 1;
        for (let j = 0; j < half; j += 1) {
          const uRe = re[i + j];
          const uIm = im[i + j];
          const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
          const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;
          re[i + j] = uRe + vRe;
          im[i + j] = uIm + vIm;
          re[i + j + half] = uRe - vRe;
          im[i + j + half] = uIm - vIm;
          const nextRe = curRe * wRe - curIm * wIm;
          curIm = curRe * wIm + curIm * wRe;
          curRe = nextRe;
        }
      }
    }
  }

  function buildHann(size) {
    const win = new Float64Array(size);
    for (let i = 0; i < size; i += 1) {
      win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
    }
    return win;
  }

  // 三和弦模板：24 个（12 根音 × 大/小）
  const TRIAD_TEMPLATES = [];
  for (let root = 0; root < 12; root += 1) {
    [['major', [0, 4, 7]], ['minor', [0, 3, 7]]].forEach(function (pair) {
      const vec = new Array(12).fill(0);
      pair[1].forEach(function (interval) {
        vec[(root + interval) % 12] = 1;
      });
      const norm = Math.sqrt(vec.reduce(function (s, v) { return s + v * v; }, 0));
      TRIAD_TEMPLATES.push({
        root: root,
        quality: pair[0],
        label: NOTE_NAMES[root] + (pair[0] === 'minor' ? 'm' : ''),
        vec: vec.map(function (v) { return v / norm; })
      });
    });
  }

  function pearson(a, b) {
    const ma = mean(a);
    const mb = mean(b);
    let num = 0;
    let da = 0;
    let db = 0;
    for (let i = 0; i < a.length; i += 1) {
      const x = a[i] - ma;
      const y = b[i] - mb;
      num += x * y;
      da += x * x;
      db += y * y;
    }
    if (da <= 1e-12 || db <= 1e-12) return 0;
    return num / Math.sqrt(da * db);
  }

  function detectKey(chroma) {
    const total = chroma.reduce(function (s, v) { return s + v; }, 0);
    if (total <= 1e-9) return { tonic: 0, mode: 'major', label: 'C 大调', confidence: 0 };
    const results = [];
    [['major', MAJOR_PROFILE], ['minor', MINOR_PROFILE]].forEach(function (entry) {
      const mode = entry[0];
      const profile = entry[1];
      for (let root = 0; root < 12; root += 1) {
        const rotated = new Array(12);
        for (let i = 0; i < 12; i += 1) rotated[i] = profile[(i - root + 12) % 12];
        results.push({ tonic: root, mode: mode, corr: pearson(chroma, rotated) });
      }
    });
    results.sort(function (a, b) { return b.corr - a.corr; });
    const best = results[0];
    const second = results[1] || { corr: 0 };
    const confidence = clamp01((best.corr - Math.min(0.95, second.corr)) / 0.35 + (best.corr - 0.55) / 0.45 * 0.6);
    return {
      tonic: best.tonic,
      mode: best.mode,
      label: NOTE_NAMES[best.tonic] + (best.mode === 'major' ? ' 大调' : ' 小调'),
      confidence: round(confidence, 2),
      correlation: round(best.corr, 3)
    };
  }

  function matchChord(chroma) {
    let best = null;
    for (let i = 0; i < TRIAD_TEMPLATES.length; i += 1) {
      const score = cosine(chroma, TRIAD_TEMPLATES[i].vec);
      if (!best || score > best.score) {
        best = {
          root: TRIAD_TEMPLATES[i].root,
          quality: TRIAD_TEMPLATES[i].quality,
          label: TRIAD_TEMPLATES[i].label,
          score: score
        };
      }
    }
    if (!best || best.score < 0.5) return null;
    return best;
  }

  // 统一预处理：截取前 maxSec 秒；高采样率（浏览器常见 44.1/48kHz）重采样到 22050Hz，
  // 保证 FFT 频率分辨率足够区分低频音高，并让不同浏览器/Node 结果一致。
  function preparePcm(samples, sampleRate, maxSec) {
    if (!samples || !samples.length) throw new Error('没有可分析的音频数据');
    const inputSr = sampleRate || 44100;
    const originalLength = samples.length;
    const usableLength = Math.min(originalLength, Math.floor(inputSr * maxSec));
    const truncated = originalLength > usableLength;
    let sr = inputSr;
    let pcm;
    if (inputSr > 24000) {
      sr = 22050;
      const outLength = Math.max(1, Math.floor((usableLength * sr) / inputSr));
      const resampled = new Float32Array(outLength);
      const ratio = inputSr / sr;
      for (let i = 0; i < outLength; i += 1) {
        const pos = i * ratio;
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const a = idx < usableLength ? samples[idx] : 0;
        const b = idx + 1 < usableLength ? samples[idx + 1] : a;
        resampled[i] = a * (1 - frac) + b * frac;
      }
      pcm = resampled;
    } else {
      pcm = usableLength < originalLength ? samples.subarray(0, usableLength) : samples;
    }
    return {
      pcm: pcm,
      sr: sr,
      truncated: truncated,
      duration: pcm.length / sr
    };
  }

  // 分析主入口
  function analyzePcm(samples, sampleRate, options) {
    const opts = options || {};
    const maxSec = opts.maxDurationSec || 60;
    const prepared = preparePcm(samples, sampleRate, maxSec);
    const pcm = prepared.pcm;
    const sr = prepared.sr;
    const duration = prepared.duration;
    const truncated = prepared.truncated;

    const frameSize = 2048;
    const hop = 512;
    const win = buildHann(frameSize);
    const frameRate = sr / hop;
    const frameCount = Math.max(1, Math.floor((pcm.length - frameSize) / hop) + 1);
    const binHz = sr / frameSize;
    const half = frameSize >> 1;

    const re = new Float64Array(frameSize);
    const im = new Float64Array(frameSize);
    const mag = new Float64Array(half + 1);
    const prevLogMag = new Float64Array(half + 1);

    const rmsList = new Float64Array(frameCount);
    const dbList = new Float64Array(frameCount);
    const centroidList = new Float64Array(frameCount);
    const flatnessList = new Float64Array(frameCount);
    const lowList = new Float64Array(frameCount);
    const highList = new Float64Array(frameCount);
    const fluxList = new Float64Array(frameCount);
    const chromaFrames = new Array(frameCount);
    const globalChroma = new Float64Array(12);

    const maxBin = Math.min(half, Math.floor(Math.min(sr / 2, 10000) / binHz));
    const minBinHz = 40;

    for (let f = 0; f < frameCount; f += 1) {
      const offset = f * hop;
      // 时间域 RMS（不乘窗）
      let energy = 0;
      for (let i = 0; i < frameSize; i += 1) {
        const idx = offset + i;
        const v = idx < pcm.length ? pcm[idx] : 0;
        energy += v * v;
      }
      const rms = Math.sqrt(energy / frameSize);
      rmsList[f] = rms;
      dbList[f] = 20 * Math.log10(rms + 1e-9);

      // 加窗 + FFT
      for (let i = 0; i < frameSize; i += 1) {
        const idx = offset + i;
        const v = idx < pcm.length ? pcm[idx] : 0;
        re[i] = v * win[i];
        im[i] = 0;
      }
      fft(re, im);

      let magSum = 0;
      let weightedFreq = 0;
      let lowEnergy = 0;
      let highEnergy = 0;
      let totalEnergy = 0;
      let logPowerSum = 0;
      let powerCount = 0;
      let maxMag = 0;
      const chroma = new Float64Array(12);

      for (let k = 1; k <= maxBin; k += 1) {
        const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
        mag[k] = m;
        const freq = k * binHz;
        if (freq < minBinHz) continue;
        const power = m * m;
        magSum += m;
        weightedFreq += freq * m;
        totalEnergy += power;
        if (freq < 160) lowEnergy += power;
        if (freq > 2000) highEnergy += power;
        if (freq >= 100 && freq <= 8000) {
          logPowerSum += Math.log(power + 1e-12);
          powerCount += 1;
        }
        if (m > maxMag) maxMag = m;
      }
      for (let k = maxBin + 1; k <= half; k += 1) mag[k] = 0;

      // 基于谱峰的 chroma：抛物线插值估计峰值频率 + 分数半音权重，
      // 避免低音在低采样率下被量化到相邻错误音级（例如 C3 被映射成 B2）
      if (maxMag > 1e-9) {
        for (let k = 2; k < maxBin; k += 1) {
          const m = mag[k];
          if (m < maxMag * 0.02) continue;
          if (!(m > mag[k - 1] && m >= mag[k + 1])) continue;
          let peakBin = k;
          const left = Math.log(mag[k - 1] + 1e-12);
          const center = Math.log(m + 1e-12);
          const right = Math.log(mag[k + 1] + 1e-12);
          const denom = left - 2 * center + right;
          if (Math.abs(denom) > 1e-9) {
            const delta = 0.5 * (left - right) / denom;
            if (Math.abs(delta) <= 0.5) peakBin = k + delta;
          }
          const freq = peakBin * binHz;
          if (freq < 60 || freq > 2000) continue;
          const midiFloat = 69 + 12 * Math.log2(freq / 440);
          const pcFloat = ((midiFloat % 12) + 12) % 12;
          const p0 = Math.floor(pcFloat);
          const frac = pcFloat - p0;
          chroma[p0 % 12] += m * (1 - frac);
          chroma[(p0 + 1) % 12] += m * frac;
        }
      }

      centroidList[f] = magSum > 1e-9 ? weightedFreq / magSum : 0;
      lowList[f] = totalEnergy > 1e-12 ? lowEnergy / totalEnergy : 0;
      highList[f] = totalEnergy > 1e-12 ? highEnergy / totalEnergy : 0;
      if (powerCount > 4) {
        const arithmetic = totalEnergy / powerCount;
        const geometric = Math.exp(logPowerSum / powerCount);
        flatnessList[f] = arithmetic > 1e-12 ? clamp01(geometric / arithmetic) : 0;
      }
      const chromaSum = chroma.reduce(function (s, v) { return s + v; }, 0);
      for (let p = 0; p < 12; p += 1) {
        chroma[p] = chromaSum > 1e-9 ? chroma[p] / chromaSum : 0;
        globalChroma[p] += chroma[p];
      }
      chromaFrames[f] = chroma;

      // 对数幅度谱通量：相比按总能量归一化，持续铺底之上新加入的音符也能被检测为起音
      let flux = 0;
      for (let k = 1; k <= maxBin; k += 1) {
        const logMag = Math.log1p(mag[k] * 12);
        const diff = logMag - prevLogMag[k];
        if (diff > 0) flux += diff;
        prevLogMag[k] = logMag;
      }
      fluxList[f] = maxBin > 0 ? flux / maxBin : 0;
    }

    // ---------------- 基础能量特征 ----------------
    const peakDb = Math.max.apply(null, Array.from(dbList));
    const quietThreshold = Math.max(-55, peakDb - 28);
    let quietFrames = 0;
    for (let f = 0; f < frameCount; f += 1) {
      if (dbList[f] < quietThreshold) quietFrames += 1;
    }
    const quietRatio = quietFrames / frameCount;
    const sortedDb = Array.from(dbList).sort(function (a, b) { return a - b; });
    const p10 = sortedDb[Math.floor(sortedDb.length * 0.1)] || -90;
    const p95 = sortedDb[Math.floor(sortedDb.length * 0.95)] || -90;
    const rmsDb = round(mean(Array.from(rmsList).map(function (r) { return 20 * Math.log10(r + 1e-9); })), 2);
    const dynamicRangeDb = round(p95 - p10, 2);

    // 最长静音段（dB 低于阈值连续帧）
    let longestSilence = 0;
    let run = 0;
    for (let f = 0; f < frameCount; f += 1) {
      if (dbList[f] < quietThreshold) {
        run += 1;
        if (run / frameRate > longestSilence) longestSilence = run / frameRate;
      } else {
        run = 0;
      }
    }
    // 结尾静音长度
    let trailingFrames = 0;
    for (let f = frameCount - 1; f >= 0; f -= 1) {
      if (dbList[f] < quietThreshold) trailingFrames += 1;
      else break;
    }
    const trailingSilence = trailingFrames / frameRate;

    // ---------------- 起音检测 ----------------
    const fluxMean = mean(Array.from(fluxList));
    const fluxStd = stddev(Array.from(fluxList));
    const threshold = Math.max(0.012, fluxMean + 0.55 * fluxStd);
    const minGapFrames = Math.max(2, Math.round(0.05 * frameRate));
    const onsets = [];
    let lastOnsetFrame = -999;
    for (let f = 1; f < frameCount - 1; f += 1) {
      const v = fluxList[f];
      if (v >= threshold && v >= fluxList[f - 1] && v >= fluxList[f + 1] && f - lastOnsetFrame >= minGapFrames) {
        onsets.push(f / frameRate);
        lastOnsetFrame = f;
      }
    }
    const onsetDensity = onsets.length / Math.max(duration, 0.001);
    const iois = [];
    for (let i = 1; i < onsets.length; i += 1) iois.push(onsets[i] - onsets[i - 1]);
    const shortIoiRatio = iois.length ? iois.filter(function (d) { return d < 0.25; }).length / iois.length : 0;
    const ioiMean = iois.length ? mean(iois) : 0;
    const ioiCv = iois.length >= 4 && ioiMean > 1e-6 ? stddev(iois) / ioiMean : 1;
    // 对漏检/多检更稳健的规律性：与中位间隔接近的比例
    const sortedIois = iois.slice().sort(function (a, b) { return a - b; });
    const ioiMedian = sortedIois.length ? sortedIois[Math.floor(sortedIois.length / 2)] : 0;
    const ioiRegularRatio = iois.length
      ? iois.filter(function (d) { return ioiMedian > 0 && Math.abs(d - ioiMedian) <= ioiMedian * 0.28; }).length / iois.length
      : 0;

    // ---------------- 速度估计（小数延迟通量自相关） ----------------
    // 使用浮点 lag + 线性插值，避免整数帧 lag 在整段音频上相位漂移（例如 120 BPM 在 16k/512 下为 15.625 帧）
    let bpm = null;
    let tempoConfidence = 0;
    const fluxArr = Array.from(fluxList);
    const fluxAvg = mean(fluxArr);
    const centeredFlux = fluxArr.map(function (v) { return v - fluxAvg; });
    let fluxEnergy = 0;
    for (let i = 0; i < centeredFlux.length; i += 1) fluxEnergy += centeredFlux[i] * centeredFlux[i];
    if (fluxEnergy > 1e-9 && duration >= 2) {
      function fluxAt(pos) {
        const i = Math.floor(pos);
        const f = pos - i;
        const a = centeredFlux[i] !== undefined ? centeredFlux[i] : 0;
        const b = centeredFlux[i + 1] !== undefined ? centeredFlux[i + 1] : 0;
        return a * (1 - f) + b * f;
      }
      function scoreAt(candidate) {
        const lag = (60 * frameRate) / candidate;
        if (lag < 2 || lag > centeredFlux.length / 2) return 0;
        let sum = 0;
        let count = 0;
        for (let i = 0; i + lag + 1 < centeredFlux.length; i += 1) {
          sum += centeredFlux[i] * fluxAt(i + lag);
          count += 1;
        }
        return count ? sum / count / (fluxEnergy / centeredFlux.length) : 0;
      }
      let bestBpm = null;
      let bestScore = 0;
      let bestRawScore = 0;
      for (let candidate = 50; candidate <= 180; candidate += 0.5) {
        const score = scoreAt(candidate);
        // 常见速度区间轻微先验，边界速度略降权
        const prior = candidate >= 60 && candidate <= 150 ? 1 : 0.92;
        const weighted = score * prior;
        if (weighted > bestScore) {
          bestScore = weighted;
          bestRawScore = score;
          bestBpm = candidate;
        }
      }
      // 倍速纠偏：慢速候选（<75）如果其 2 倍速度自相关也足够强，则采用更符合节拍感的速度
      if (bestBpm && bestBpm < 75 && bestBpm * 2 <= 160) {
        const altBpm = bestBpm * 2;
        const altScore = scoreAt(altBpm);
        if (altScore >= bestRawScore * 0.65 && altScore > 0.2) {
          bestBpm = altBpm;
          bestRawScore = altScore;
          bestScore = altScore * (altBpm >= 60 && altBpm <= 150 ? 1 : 0.92);
        }
      }
      // 自相关有峰但不够强时不强行给速度
      if (bestBpm && bestScore > 0.18) {
        bpm = Math.round(bestBpm);
        tempoConfidence = round(clamp01(bestScore), 2);
      }
    }

    // 切分/错位：起音离拍点的平均偏移
    let syncScore = 0;
    if (bpm && tempoConfidence > 0.2 && onsets.length >= 3) {
      let sumDist = 0;
      onsets.forEach(function (t) {
        const phase = ((t * bpm) / 60) % 1;
        const dist = Math.min(phase, 1 - phase);
        sumDist += dist;
      });
      syncScore = clamp01((sumDist / onsets.length) * 2);
    }

    // ---------------- 前后半段对比 ----------------
    const halfFrameCount = Math.max(1, Math.floor(frameCount / 2));
    const firstDb = mean(Array.from(dbList).slice(0, halfFrameCount));
    const secondDb = mean(Array.from(dbList).slice(halfFrameCount));
    const energyDeltaDb = secondDb - firstDb;
    const firstCentroid = mean(Array.from(centroidList).slice(0, halfFrameCount));
    const secondCentroid = mean(Array.from(centroidList).slice(halfFrameCount));
    const brightnessChangePct = firstCentroid > 1e-6 ? (secondCentroid - firstCentroid) / firstCentroid : 0;
    const firstHalfOnsets = onsets.filter(function (t) { return t < duration / 2; }).length;
    const secondHalfOnsets = onsets.length - firstHalfOnsets;
    const firstHalfDensity = firstHalfOnsets / Math.max(duration / 2, 0.001);
    const secondHalfDensity = secondHalfOnsets / Math.max(duration / 2, 0.001);

    // 结尾能量：最后 15% 与整体的比值
    const tailStartFrame = Math.max(0, Math.floor(frameCount * 0.85));
    const tailDb = mean(Array.from(dbList).slice(tailStartFrame));
    const overallDbMean = mean(Array.from(dbList));
    const endingDropDb = overallDbMean - tailDb;

    // ---------------- 调性、和弦 ----------------
    const chromaTotal = Array.from(globalChroma).reduce(function (s, v) { return s + v; }, 0);
    const chromaNorm = Array.from(globalChroma).map(function (v) { return chromaTotal > 0 ? v / chromaTotal : 0; });
    const key = detectKey(chromaNorm);

    const windowDur = bpm && tempoConfidence > 0.2
      ? clamp((4 * 60) / bpm, 1.2, 4.0)
      : 2.0;
    const chordWindows = [];
    const rawChords = [];
    for (let start = 0; start + 0.25 <= duration; start += windowDur) {
      const end = Math.min(duration, start + windowDur);
      const startFrame = Math.floor((start * sr) / hop);
      const endFrame = Math.min(frameCount, Math.max(startFrame + 1, Math.floor((end * sr) / hop)));
      const avg = new Float64Array(12);
      for (let f = startFrame; f < endFrame; f += 1) {
        const cf = chromaFrames[f];
        for (let p = 0; p < 12; p += 1) avg[p] += cf[p];
      }
      const count = Math.max(1, endFrame - startFrame);
      for (let p = 0; p < 12; p += 1) avg[p] /= count;
      chordWindows.push(Array.from(avg));
      const match = matchChord(avg);
      rawChords.push({
        start: round(start, 2),
        end: round(end, 2),
        label: match ? match.label : 'N',
        root: match ? match.root : null,
        quality: match ? match.quality : null,
        score: match ? round(match.score, 2) : 0
      });
    }
    // 合并相邻同和弦
    const chords = [];
    rawChords.forEach(function (chord) {
      const last = chords[chords.length - 1];
      if (last && last.label === chord.label) {
        last.end = chord.end;
        last.score = Math.max(last.score, chord.score);
      } else {
        chords.push(Object.assign({}, chord));
      }
    });
    const validChords = chords.filter(function (c) { return c.label !== 'N'; });
    const minorChordCount = validChords.filter(function (c) { return c.quality === 'minor'; }).length;
    const minorChordRatio = validChords.length ? minorChordCount / validChords.length : 0;
    const avgChordScore = validChords.length ? mean(validChords.map(function (c) { return c.score; })) : 0;
    const lastChord = validChords[validChords.length - 1] || null;

    // 和弦窗口重复度：相邻窗口 chroma 相似度
    let adjacentSimSum = 0;
    let adjacentCount = 0;
    for (let i = 1; i < chordWindows.length; i += 1) {
      adjacentSimSum += cosine(chordWindows[i - 1], chordWindows[i]);
      adjacentCount += 1;
    }
    const chromaStability = adjacentCount ? adjacentSimSum / adjacentCount : 0;

    const centroidMean = mean(Array.from(centroidList));
    const flatnessMean = mean(Array.from(flatnessList));
    const lowRatio = mean(Array.from(lowList));
    const highRatio = mean(Array.from(highList));

    // 噪声/失真音色下，Krumhansl 调性估计不可靠，按频谱平坦度衰减置信度
    if (flatnessMean > 0.28) {
      key.confidence = round(key.confidence * clamp01((0.5 - flatnessMean) / 0.22), 2);
    }
    // 结尾和弦校正关系大小调：C 大调与 A 小调共享音列，看最后落点更稳
    if (lastChord && key.confidence >= 0.15) {
      if (key.mode === 'minor' && lastChord.quality === 'major' && lastChord.root === (key.tonic + 3) % 12) {
        key.tonic = (key.tonic + 3) % 12;
        key.mode = 'major';
        key.label = NOTE_NAMES[key.tonic] + ' 大调';
      } else if (key.mode === 'major' && lastChord.quality === 'minor' && lastChord.root === (key.tonic + 9) % 12) {
        key.tonic = (key.tonic + 9) % 12;
        key.mode = 'minor';
        key.label = NOTE_NAMES[key.tonic] + ' 小调';
      }
    }

    // 和弦进行辅助纠正调性：如果结尾和弦作为主和弦的新调能解释更多和弦（如 C 大调进行被 Krumhansl 误判为属调 G 大调），采用更贴合和弦的调
    if (validChords.length >= 2 && lastChord && key.confidence >= 0.12) {
      function scalePcsFor(tonicPc, mode) {
        const steps = mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
        return steps.map(function (step) { return (tonicPc + step) % 12; });
      }
      function chordFitFor(tonicPc, mode) {
        const scale = scalePcsFor(tonicPc, mode);
        let fitCount = 0;
        validChords.forEach(function (chord) {
          if (chord.root === null || !chord.quality) return;
          const intervals = chord.quality === 'minor' ? [0, 3, 7] : [0, 4, 7];
          if (intervals.every(function (interval) { return scale.indexOf((chord.root + interval) % 12) !== -1; })) {
            fitCount += 1;
          }
        });
        return fitCount / validChords.length;
      }
      const candidateMode = lastChord.quality === 'minor' ? 'minor' : 'major';
      const currentFit = chordFitFor(key.tonic, key.mode);
      const candidateFit = chordFitFor(lastChord.root, candidateMode);
      if (candidateFit >= currentFit + 0.12) {
        key.tonic = lastChord.root;
        key.mode = candidateMode;
        key.label = NOTE_NAMES[key.tonic] + (key.mode === 'major' ? ' 大调' : ' 小调');
      }
    }

    // ---------------- 片段结构（4 段） ----------------
    const segmentCount = duration >= 4 ? 4 : Math.max(1, Math.round(duration / 2));
    const segments = [];
    for (let s = 0; s < segmentCount; s += 1) {
      const startT = (duration * s) / segmentCount;
      const endT = (duration * (s + 1)) / segmentCount;
      const startFrame = Math.floor((startT * sr) / hop);
      const endFrame = Math.min(frameCount, Math.max(startFrame + 1, Math.floor((endT * sr) / hop)));
      const segDb = mean(Array.from(dbList).slice(startFrame, endFrame));
      const segCentroid = mean(Array.from(centroidList).slice(startFrame, endFrame));
      const segOnsets = onsets.filter(function (t) { return t >= startT && t < endT; }).length;
      const segDensity = segOnsets / Math.max(endT - startT, 0.001);
      let label = '推进';
      if (s === 0) {
        label = segDb < overallDbMean - 2 ? '安静开场' : '开场';
      } else if (s === segmentCount - 1) {
        if (segDb < overallDbMean - 3 || trailingSilence > 0.4) label = '收尾留白';
        else if (segDb > overallDbMean + 2) label = '饱满收束';
        else label = '收束';
      } else if (segDb > overallDbMean + 2) {
        label = '加厚 / 较满';
      } else if (segDb < overallDbMean - 2) {
        label = '留白 / 收住';
      }
      segments.push({
        start: round(startT, 2),
        end: round(endT, 2),
        label: label,
        energyDb: round(segDb, 1),
        onsetDensity: round(segDensity, 2),
        centroidHz: Math.round(segCentroid)
      });
    }

    // ============================================================
    // 特征 → 技法（规则启发式，给出证据）
    // ============================================================
    const centroidNorm = clamp01((Math.log2(Math.max(centroidMean, 80)) - Math.log2(200)) / (Math.log2(4000) - Math.log2(200)));
    const softness = clamp01((1 - centroidNorm) * 0.8 + (1 - clamp01(highRatio / 0.4)) * 0.2);
    const roughNorm = clamp01(flatnessMean / 0.35);
    const densityNorm = clamp01(onsetDensity / 5);

    const techniques = [];
    function addTechnique(id, confidence, evidence) {
      if (confidence < 0.4) return;
      techniques.push({
        id: id,
        name: TECHNIQUE_NAMES[id] || id,
        confidence: round(clamp01(confidence), 2),
        evidence: evidence
      });
    }

    // 借用和弦 / 调式交替：和弦轨中出现调外音级的三和弦
    if (validChords.length >= 2 && key.confidence >= 0.2) {
      const scaleSteps = key.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
      const scalePcs = scaleSteps.map(function (step) { return (key.tonic + step) % 12; });
      const borrowed = validChords.filter(function (chord) {
        if (chord.root === null || !chord.quality) return false;
        const intervals = chord.quality === 'minor' ? [0, 3, 7] : [0, 4, 7];
        return intervals.some(function (interval) {
          return scalePcs.indexOf((chord.root + interval) % 12) === -1;
        });
      });
      if (borrowed.length) {
        const ratio = borrowed.length / validChords.length;
        const examples = borrowed.slice(0, 3).map(function (c) { return c.label; }).join('、');
        addTechnique('borrowedChord', 0.45 + clamp01(ratio * 0.5),
          '检测到 ' + borrowed.length + ' 个调外/借用和弦（' + examples + '），相对 ' + key.label + ' 可能为借用和弦或调式交替');
      }
    }

    // 小调 / 多利亚（噪声片段调性不可靠时不误判）
    if ((key.mode === 'minor' && key.confidence >= 0.2) || (minorChordRatio > 0.35 && avgChordScore > 0.65)) {
      let score = 0;
      let evidence = '';
      if (key.mode === 'minor' && key.confidence >= 0.2) {
        score += 0.35 + key.confidence * 0.4;
        evidence = '估算调性为 ' + key.label + '（置信度 ' + Math.round(key.confidence * 100) + '%）';
      }
      if (minorChordRatio > 0.35 && avgChordScore > 0.65) {
        score += (minorChordRatio - 0.3) * 0.5;
        evidence += (evidence ? '；' : '') + '小和弦占比 ' + Math.round(minorChordRatio * 100) + '%';
      }
      addTechnique('minorColor', score, evidence);
    }

    // 柔和音色
    if (centroidMean > 0 && centroidMean < 1400 && roughNorm < 0.6) {
      const softScore = clamp01((1400 - centroidMean) / 1200) * 0.55 + (1 - roughNorm) * 0.25 + (1 - clamp01(highRatio / 0.3)) * 0.2;
      addTechnique('softTimbre', softScore, '频谱重心 ' + Math.round(centroidMean) + ' Hz，高频占比 ' + Math.round(highRatio * 100) + '%，攻击感较柔');
    }

    // 暖音色
    if (softness > 0.5 && roughNorm < 0.45) {
      const warmScore = clamp01(softness * 0.6 + (1 - roughNorm) * 0.25 + (key.mode === 'major' ? 0.2 : 0.08));
      addTechnique('warm', warmScore, '音色偏暗偏柔，频谱平坦度 ' + round(flatnessMean, 2) + '，粗糙感低');
    }

    // 失真 / 粗糙
    if (flatnessMean > 0.16 || (highRatio > 0.35 && roughNorm > 0.5)) {
      const distScore = clamp01(((flatnessMean - 0.14) / 0.28) * 0.65 + clamp01((highRatio - 0.2) / 0.35) * 0.35);
      addTechnique('distortion', distScore, '频谱平坦度 ' + round(flatnessMean, 2) + '、高频占比 ' + Math.round(highRatio * 100) + '%，呈噪声/粗糙质感');
    }

    // 低频脉冲
    if (lowRatio > 0.14) {
      const lowScore = clamp01((lowRatio - 0.1) / 0.3) * 0.7 + clamp01(densityNorm * 0.5) * 0.2;
      addTechnique('lowPulse', lowScore, '160 Hz 以下能量占比 ' + Math.round(lowRatio * 100) + '%，低频有支撑');
    }

    // 留白
    {
      const spaceByDensity = clamp01((2.2 - onsetDensity) / 2.2);
      const spaceScore = clamp01(spaceByDensity * 0.45 + quietRatio * 0.55 + clamp01((0.5 - densityNorm) * 0.3));
      if (quietRatio > 0.22 || onsetDensity < 1.6) {
        addTechnique('space', spaceScore, '起音密度约 ' + round(onsetDensity, 2) + ' 次/秒，安静帧占比 ' + Math.round(quietRatio * 100) + '%');
      }
    }

    // 突然停顿
    if (longestSilence > 0.9) {
      addTechnique('pause', clamp01((longestSilence - 0.7) / 2) * 0.75 + quietRatio * 0.2, '最长静音约 ' + round(longestSilence, 2) + ' 秒');
    }

    // 逐层加入（后半能量更高）
    if (energyDeltaDb > 1.8) {
      const layerScore = clamp01((energyDeltaDb - 1.5) / 5) * 0.7 + clamp01((secondHalfDensity - firstHalfDensity) / 3) * 0.3;
      addTechnique('layer', layerScore, '后半段平均能量比前半段高 ' + round(energyDeltaDb, 1) + ' dB，起音密度 ' +
        round(firstHalfDensity, 2) + ' → ' + round(secondHalfDensity, 2) + ' 次/秒');
    }

    // 主歌克制（前半明显更克制）
    if (energyDeltaDb > 1.8 && firstHalfDensity < secondHalfDensity) {
      addTechnique('verseRestraint', clamp01((energyDeltaDb - 1.5) / 6) * 0.6 + clamp01((secondHalfDensity - firstHalfDensity) / 4) * 0.3,
        '前半段更轻更疏（能量差 ' + round(energyDeltaDb, 1) + ' dB），为后半留出空间');
    }

    // 上行 / 下行（用前后半段频谱重心变化近似旋律走向与音区）
    if (duration >= 3) {
      if (brightnessChangePct > 0.08) {
        addTechnique('lift', clamp01((brightnessChangePct - 0.05) / 0.35) * 0.75 + clamp01(energyDeltaDb / 8) * 0.2,
          '后半段频谱重心上升 ' + Math.round(brightnessChangePct * 100) + '%（' + Math.round(firstCentroid) + ' → ' + Math.round(secondCentroid) + ' Hz），亮度/音区在抬升');
      } else if (brightnessChangePct < -0.08) {
        addTechnique('descending', clamp01((-brightnessChangePct - 0.05) / 0.35) * 0.75 + (key.mode === 'minor' ? 0.1 : 0),
          '后半段频谱重心下降 ' + Math.round(-brightnessChangePct * 100) + '%（' + Math.round(firstCentroid) + ' → ' + Math.round(secondCentroid) + ' Hz），音区/亮度向低处收');
      }
    }

    // 二段式反差：前后半段能量与音区/亮度同时出现明显变化
    if (duration >= 4 && Math.abs(energyDeltaDb) >= 2 && Math.abs(brightnessChangePct) >= 0.1) {
      const energyPart = clamp01((Math.abs(energyDeltaDb) - 2) / 8);
      const brightnessPart = clamp01((Math.abs(brightnessChangePct) - 0.1) / 0.4);
      addTechnique('contrast', 0.4 + energyPart * 0.3 + brightnessPart * 0.3,
        '前后半段能量差 ' + round(energyDeltaDb, 1) + ' dB，频谱重心变化 ' +
        Math.round(brightnessChangePct * 100) + '%，形成明显的二段式反差');
    }

    // 固定音型 / 重复（起音间隔规律；用 CV 与中位间隔接近比例双重判断）
    if (onsets.length >= 4 && (ioiCv < 0.4 || ioiRegularRatio > 0.7)) {
      const cvRegularity = clamp01((0.4 - ioiCv) / 0.32);
      const medianRegularity = clamp01((ioiRegularRatio - 0.55) / 0.35);
      const patternScore = Math.max(cvRegularity, medianRegularity) * 0.75 + clamp01(onsetDensity / 4) * 0.2;
      addTechnique('fixedPattern', patternScore, '起音间隔较规整（变异系数 ' + round(ioiCv, 2) +
        '，接近中位间隔 ' + round(ioiMedian, 2) + ' 秒的占 ' + Math.round(ioiRegularRatio * 100) + '%）');
    }
    if (chromaStability > 0.82 && duration >= 4) {
      addTechnique('repeat', clamp01((chromaStability - 0.75) / 0.2) * 0.6 + clamp01(onsetDensity / 4) * 0.25,
        '相邻和声窗口相似度 ' + round(chromaStability, 2) + '，和声/音型高度重复');
    }

    // 短促动机
    if (shortIoiRatio > 0.25 && onsetDensity > 2) {
      addTechnique('shortMotif', clamp01((shortIoiRatio - 0.2) / 0.5) * 0.75 + clamp01(onsetDensity / 6) * 0.25,
        '短间隔起音（<0.25 秒）占 ' + Math.round(shortIoiRatio * 100) + '%，节奏颗粒短促');
    }

    // 切分 / 错位
    if (syncScore > 0.22 && bpm) {
      addTechnique('sync', clamp01((syncScore - 0.15) / 0.5) * 0.7 * clamp01(tempoConfidence + 0.3),
        '起音相对拍点的平均偏移 ' + Math.round(syncScore * 100) + '%（估算 ' + bpm + ' BPM）');
    }

    // 开放结尾：最后和弦不是主和弦
    if (lastChord && validChords.length >= 2 && key.confidence > 0.25) {
      const tonicWithThird = (key.tonic + (key.mode === 'minor' ? 3 : 4)) % 12;
      const isTonicChord = lastChord.root === key.tonic ||
        (lastChord.root === tonicWithThird && lastChord.quality === (key.mode === 'minor' ? 'minor' : 'major'));
      if (!isTonicChord) {
        addTechnique('openEnd', 0.55 + clamp01(avgChordScore - 0.5) * 0.2,
          '最后停在 ' + lastChord.label + '，没有回到 ' + key.label + ' 的主和弦');
      }
    }

    // 句尾留白 / 尾奏留白
    if (endingDropDb > 4 || trailingSilence > 0.45) {
      const endScore = clamp01((endingDropDb - 2) / 10) * 0.5 + clamp01(trailingSilence / 1.5) * 0.35 + 0.15;
      addTechnique('endingSpace', endScore, '最后 15% 的能量比整体低 ' + round(Math.max(0, endingDropDb), 1) + ' dB，结尾静音 ' + round(trailingSilence, 2) + ' 秒');
      if (endingDropDb > 5 && trailingSilence > 0.5) {
        addTechnique('outroSpace', endScore - 0.1, '结尾明显收空（能量下降 ' + round(endingDropDb, 1) + ' dB 且留白 ' + round(trailingSilence, 2) + ' 秒）');
      }
    }

    // 不协和：和弦拟合度低 + 频谱偏粗糙
    if (chordWindows.length && avgChordScore > 0 && avgChordScore < 0.72 && roughNorm > 0.25) {
      addTechnique('dissonance', clamp01((0.75 - avgChordScore) / 0.3) * 0.55 + roughNorm * 0.35,
        '三和弦模板平均拟合度 ' + round(avgChordScore, 2) + '，和声/音色偏不协和');
    }

    // 动机：和声中度重复 + 音高材料集中
    if (chromaStability > 0.65 && onsetDensity >= 1.2 && onsetDensity <= 4.5) {
      addTechnique('motif', clamp01((chromaStability - 0.6) / 0.3) * 0.6 + clamp01(densityNorm * 0.6) * 0.2,
        '音高材料重复度 ' + round(chromaStability, 2) + '，起音密度 ' + round(onsetDensity, 2) + ' 次/秒');
    }

    // 排序、去重、取前 6
    techniques.sort(function (a, b) { return b.confidence - a.confidence; });
    const topTechniques = techniques.slice(0, 6);
    // 至少给一个低置信度候选，避免空白
    if (!topTechniques.length) {
      topTechniques.push({
        id: 'space',
        name: TECHNIQUE_NAMES.space,
        confidence: 0.35,
        evidence: '音频特征不突出（起音密度 ' + round(onsetDensity, 2) + ' 次/秒），暂给通用候选'
      });
    }

    const detectedIds = topTechniques.map(function (t) { return t.id; });

    // 相似技法（平台技法库对照）
    const similarTechniques = [];
    const seenSimilar = {};
    topTechniques.forEach(function (tech) {
      (TECHNIQUE_SIMILAR[tech.id] || []).forEach(function (sid) {
        if (seenSimilar[sid]) {
          if (detectedIds.indexOf(sid) !== -1) seenSimilar[sid].detected = true;
          return;
        }
        const item = {
          id: sid,
          name: TECHNIQUE_NAMES[sid] || sid,
          relation: detectedIds.indexOf(sid) !== -1 ? '本段也检测到' : '同族 / 可替换练习',
          from: tech.name,
          use: TECHNIQUE_USES[sid] || ''
        };
        seenSimilar[sid] = item;
        similarTechniques.push(item);
      });
    });
    similarTechniques.sort(function (a, b) {
      if (a.detected !== b.detected) return a.detected ? -1 : 1;
      return 0;
    });

    // ============================================================
    // 表达候选 + 表达轴（多候选，不给确定感受）
    // ============================================================
    const softScore = clamp01(softness);
    const slowScore = clamp01((105 - (bpm || 78)) / 55);
    const fastScore = clamp01(((bpm || 78) - 85) / 55);
    const darkScore = key.mode === 'minor' ? 1 : 0;
    const majorScore = 1 - darkScore;
    const spaceScore = clamp01(quietRatio * 0.6 + clamp01((2 - onsetDensity) / 2) * 0.4);
    const descendScore = clamp01(-brightnessChangePct / 0.25);
    const liftScore = clamp01(brightnessChangePct / 0.25);
    const endScore = clamp01((endingDropDb - 1) / 8) * 0.6 + clamp01(trailingSilence / 1.2) * 0.4;
    const energyLevel = clamp01((rmsDb + 40) / 28);
    const dynamics = clamp01(Math.abs(energyDeltaDb) / 7);

    const rawCandidates = {
      lonely: 24 + darkScore * 17 + softScore * 22 + slowScore * 12 + spaceScore * 16 - fastScore * 10,
      hope: 22 + majorScore * 16 + liftScore * 22 + (energyDeltaDb > 1 ? 9 : 0) + fastScore * 6,
      tension: 18 + darkScore * 9 + roughNorm * 22 + syncScore * 18 + fastScore * 12 + dynamics * 9,
      warm: 24 + majorScore * 15 + softScore * 22 + (1 - roughNorm) * 12 - fastScore * 8,
      apology: 18 + darkScore * 11 + descendScore * 18 + endScore * 18 + softScore * 16 + slowScore * 9,
      fedup: 12 + roughNorm * 28 + densityNorm * 14 + shortIoiRatio * 20 + fastScore * 8 + energyLevel * 10,
      summerEnd: 18 + darkScore * 8 + descendScore * 12 + endScore * 20 + slowScore * 10 + spaceScore * 10
    };
    const candidateList = Object.keys(rawCandidates).map(function (id) {
      return { key: id, label: INTENT_LABELS[id], raw: Math.max(2, rawCandidates[id]) };
    }).sort(function (a, b) { return b.raw - a.raw; });
    const topCandidates = candidateList.slice(0, 3);
    const topSum = topCandidates.reduce(function (s, c) { return s + c.raw; }, 0) || 1;
    const candidates = topCandidates.map(function (c) {
      return { key: c.key, label: c.label, score: Math.round((c.raw / topSum) * 100) };
    });

    const axes = {
      // 与平台 axesForTechniques 约定一致：+1 = 右侧语义
      brightness: round(clamp((centroidNorm - 0.42) * 2 + (key.mode === 'major' ? 0.12 : -0.12), -1, 1), 2), // + 明 / - 暗
      warmth: round(clamp(softness * 1.1 + (key.mode === 'major' ? 0.2 : 0.02) - roughNorm * 0.5, -1, 1), 2), // + 暖 / - 冷
      density: round(clamp(onsetDensity / 2.5 - 0.7, -1, 1), 2), // + 密 / - 疏
      tension: round(clamp(fastScore * 0.7 + syncScore * 0.5 + roughNorm * 0.5 + darkScore * 0.15 - softScore * 0.4, -1, 1), 2),
      distance: round(clamp(spaceScore * 0.9 + softScore * 0.25 - densityNorm * 0.5 - 0.15, -1, 1), 2), // + 远 / - 近
      roughness: round(clamp(roughNorm * 0.9 + clamp01(highRatio / 0.5) * 0.35 + shortIoiRatio * 0.35 - 0.25, -1, 1), 2) // + 粗 / - 细
    };

    // ============================================================
    // 创作方法（按特征生成可复用步骤）
    // ============================================================
    const topIds = detectedIds;
    const creationMethod = [];

    const keyText = key.confidence >= 0.2
      ? '调性估算为 ' + key.label + '（置信度 ' + Math.round(key.confidence * 100) + '%）'
      : '调性不明确，暂按 ' + key.label + ' 参考';
    const chordText = validChords.length
      ? '和弦窗口约 ' + validChords.slice(0, 8).map(function (c) { return c.label; }).join(' → ') + (validChords.length > 8 ? ' …' : '')
      : '没有识别到稳定的三和弦';
    creationMethod.push({
      step: 1,
      title: '搭和声骨架',
      detail: keyText + '；' + chordText + '。' + (topIds.indexOf('minorColor') !== -1 ? '用小调/多利亚定暗色底色。' : '用大调或明亮和声定底色。')
    });

    let structureDetail = '前后半段能量变化 ' + (energyDeltaDb >= 0 ? '+' : '') + round(energyDeltaDb, 1) + ' dB';
    if (topIds.indexOf('layer') !== -1 || topIds.indexOf('verseRestraint') !== -1) {
      structureDetail += '，采用“前轻后满”的逐层加入：前半少放乐器/音符，后半再补低频与和声层。';
    } else if (topIds.indexOf('space') !== -1 || topIds.indexOf('pause') !== -1) {
      structureDetail += '，整体留白较多：每句少放几个音，用停顿隔开呼吸。';
    } else {
      structureDetail += '，能量较平稳：靠音色与织体变化而不是大起大落推进。';
    }
    creationMethod.push({ step: 2, title: '安排能量与结构', detail: structureDetail });

    let rhythmDetail = '起音密度约 ' + round(onsetDensity, 2) + ' 次/秒' + (bpm ? '，估算 ' + bpm + ' BPM' : '');
    if (topIds.indexOf('shortMotif') !== -1) rhythmDetail += '；用 2–3 个短音组成颗粒动机，不要连成长句。';
    else if (topIds.indexOf('fixedPattern') !== -1 || topIds.indexOf('repeat') !== -1) rhythmDetail += '；同一音型/和声反复，靠叠加与力度制造推进。';
    else if (topIds.indexOf('sync') !== -1) rhythmDetail += '；把部分起音错开拍点，制造不安。';
    else if (topIds.indexOf('descending') !== -1) rhythmDetail += '；句尾旋律向低处收，语气变软。';
    else if (topIds.indexOf('lift') !== -1) rhythmDetail += '；后半段抬高音区/亮度，让情绪升起来。';
    else rhythmDetail += '；旋律以级进和短动机为主，少做大跳。';
    creationMethod.push({ step: 3, title: '写旋律与节奏', detail: rhythmDetail });

    let timbreDetail = '频谱重心约 ' + Math.round(centroidMean) + ' Hz，频谱平坦度 ' + round(flatnessMean, 2);
    if (topIds.indexOf('distortion') !== -1) timbreDetail += '；音色偏粗糙/失真，用噪声和破音增加攻击性，而不是单纯加大音量。';
    else if (topIds.indexOf('softTimbre') !== -1 || topIds.indexOf('warm') !== -1) timbreDetail += '；用柔和起音、低通与少高频，让音色偏暖、不刺耳。';
    if (topIds.indexOf('lowPulse') !== -1) timbreDetail += ' 低频占 ' + Math.round(lowRatio * 100) + '%，保留持续的低频根音给重量。';
    creationMethod.push({ step: 4, title: '定音色与织体', detail: timbreDetail });

    let endingDetail = '最后 15% 能量变化 ' + round(endingDropDb, 1) + ' dB，结尾静音 ' + round(trailingSilence, 2) + ' 秒';
    if (topIds.indexOf('endingSpace') !== -1 || topIds.indexOf('outroSpace') !== -1) endingDetail += '；结尾收空：最后 1–2 小节只留一个音或空白。';
    else if (topIds.indexOf('openEnd') !== -1) endingDetail += '；最后停在非主和弦（' + (lastChord ? lastChord.label : 'IV/V') + '），不解决，留下悬念。';
    else endingDetail += '；结尾可以正常回到主和弦，或按目标情绪延长尾音。';
    creationMethod.push({ step: 5, title: '处理结尾 / 过渡', detail: endingDetail });

    // 特征摘要（便于调试和 UI 展示）
    const features = {
      durationSec: round(duration, 2),
      truncated: truncated,
      bpm: bpm,
      tempoConfidence: tempoConfidence,
      onsetCount: onsets.length,
      onsetDensity: round(onsetDensity, 2),
      rmsDb: rmsDb,
      dynamicRangeDb: dynamicRangeDb,
      quietRatio: round(quietRatio, 2),
      longestSilenceSec: round(longestSilence, 2),
      trailingSilenceSec: round(trailingSilence, 2),
      spectralCentroidHz: Math.round(centroidMean),
      spectralFlatness: round(flatnessMean, 3),
      lowEnergyRatio: round(lowRatio, 2),
      highEnergyRatio: round(highRatio, 2),
      energyDeltaDb: round(energyDeltaDb, 2),
      brightnessChangePct: round(brightnessChangePct, 3),
      syncScore: round(syncScore, 2),
      pulseCv: round(ioiCv, 2),
      pulseRegularity: round(ioiRegularRatio, 2),
      shortIoiRatio: round(shortIoiRatio, 2),
      chromaStability: round(chromaStability, 2),
      minorChordRatio: round(minorChordRatio, 2),
      avgChordScore: round(avgChordScore, 2),
      key: key,
      chroma: Array.from(chromaNorm).map(function (v) { return round(v, 4); }),
      chords: chords,
      chordProgression: validChords.map(function (c) { return c.label; }),
      segments: segments
    };

    return {
      engine: 'heuristic-dsp-v1',
      features: features,
      techniques: topTechniques,
      similarTechniques: similarTechniques.slice(0, 8),
      creationMethod: creationMethod,
      expression: {
        candidates: candidates,
        axes: axes,
        summary: '基于声学特征的候选，不是确定感受：' + candidates.map(function (c) { return c.label + ' ' + c.score + '%'; }).join(' / ')
      },
      segments: segments,
      limitations: [
        '规则式 DSP 启发式分析，不是训练过的音频大模型；结论是可调整的候选，不是鉴定。',
        '单声道混合分析，无法分离人声/乐器、不识别歌词；技法判断来自频谱、能量、起音、和声与音区变化。',
        '扒谱能力有限：只提供调性/和弦估计和实验性单音旋律提取（见 melody），不做多声部扒谱；复音混音、密集鼓点会明显降低旋律提取准确率。',
        '短片段（约 8–60 秒）效果最好；只分析前 ' + maxSec + ' 秒。',
        '“远近 / 空间感”只能从安静比例与频谱粗略估计，混响和声像无法可靠测量。'
      ]
    };
  }

  function midiToNoteName(midi) {
    const m = Math.round(midi);
    return NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  }

  // ============================================================
  // 实验性单音扒谱：YIN 音高跟踪 → 音符序列（适合清唱 / 哼唱 / 单音乐器）
  // ============================================================
  function extractMelody(samples, sampleRate, options) {
    const opts = options || {};
    const maxSec = opts.maxDurationSec || 60;
    const prepared = preparePcm(samples, sampleRate, maxSec);
    const pcm = prepared.pcm;
    const sr = prepared.sr;
    const duration = prepared.duration;

    const frameSize = 2048;
    const windowSize = 1024;
    const hop = 512;
    const frameStep = hop / sr;
    const minFreq = opts.minFreq || 65;
    const maxFreq = opts.maxFreq || 1000;
    const minTau = Math.max(2, Math.floor(sr / maxFreq));
    const maxTau = Math.min(windowSize - 2, Math.ceil(sr / minFreq));
    const frameCount = Math.max(1, Math.floor((pcm.length - windowSize) / hop) + 1);

    // 第一遍：帧能量，用于静音门限与自适应阈值
    const rmsList = new Float64Array(frameCount);
    let peakRms = 0;
    for (let f = 0; f < frameCount; f += 1) {
      const offset = f * hop;
      let sum = 0;
      for (let i = 0; i < windowSize; i += 1) {
        const v = pcm[offset + i] || 0;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / windowSize);
      rmsList[f] = rms;
      if (rms > peakRms) peakRms = rms;
    }
    const rmsThreshold = Math.max(0.0025, peakRms * 0.07);

    const diff = new Float64Array(maxTau + 1);
    const cmnd = new Float64Array(maxTau + 1);
    const frames = new Array(frameCount);

    for (let f = 0; f < frameCount; f += 1) {
      const time = f * frameStep + (windowSize / 2) / sr;
      if (rmsList[f] < rmsThreshold) {
        frames[f] = { time: time, voiced: false, midi: null };
        continue;
      }
      const offset = f * hop;
      // YIN 差值函数
      for (let tau = 1; tau <= maxTau; tau += 1) {
        let sum = 0;
        const limit = windowSize - tau;
        for (let i = 0; i < limit; i += 1) {
          const a = pcm[offset + i] || 0;
          const b = pcm[offset + i + tau] || 0;
          const d = a - b;
          sum += d * d;
        }
        diff[tau] = sum;
      }
      // 累积均值归一化（CMND）
      let running = 0;
      for (let tau = 1; tau <= maxTau; tau += 1) {
        running += diff[tau];
        cmnd[tau] = running > 1e-12 ? (diff[tau] * tau) / running : 1;
      }
      // 取第一个低于阈值的局部极小，避免倍频错误
      let bestTau = -1;
      let bestVal = 1;
      for (let tau = minTau; tau <= maxTau; tau += 1) {
        if (cmnd[tau] < 0.16) {
          while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) tau += 1;
          bestTau = tau;
          bestVal = cmnd[tau];
          break;
        }
      }
      if (bestTau < 0) {
        for (let tau = minTau; tau <= maxTau; tau += 1) {
          if (cmnd[tau] < bestVal) {
            bestVal = cmnd[tau];
            bestTau = tau;
          }
        }
        if (bestVal > 0.35) bestTau = -1;
      }
      if (bestTau < 0) {
        frames[f] = { time: time, voiced: false, midi: null };
        continue;
      }
      // 抛物线插值细化周期
      let refined = bestTau;
      if (bestTau > minTau && bestTau < maxTau) {
        const left = cmnd[bestTau - 1];
        const center = cmnd[bestTau];
        const right = cmnd[bestTau + 1];
        const denom = left - 2 * center + right;
        if (Math.abs(denom) > 1e-9) refined = bestTau + (0.5 * (left - right)) / denom;
      }
      const f0 = sr / refined;
      const midiFloat = 69 + 12 * Math.log2(f0 / 440);
      const midi = Math.round(midiFloat);
      const cents = (midiFloat - midi) * 100;
      const confidence = 1 - clamp01(bestVal);
      if (midi < 24 || midi > 108 || Math.abs(cents) > 55 || confidence < 0.55) {
        frames[f] = { time: time, voiced: false, midi: null };
        continue;
      }
      frames[f] = {
        time: time,
        voiced: true,
        midi: midi,
        freq: f0,
        cents: cents,
        confidence: confidence
      };
    }

    // 3 帧中值平滑，去掉孤立跳变
    const smoothed = frames.map(function (frame) { return frame.voiced ? frame.midi : null; });
    for (let i = 1; i < frames.length - 1; i += 1) {
      const left = frames[i - 1].voiced ? frames[i - 1].midi : null;
      const cur = frames[i].voiced ? frames[i].midi : null;
      const right = frames[i + 1].voiced ? frames[i + 1].midi : null;
      if (cur !== null && left === null && right === null) {
        smoothed[i] = null;
      } else if (cur !== null && left !== null && right !== null) {
        const sorted = [left, cur, right].sort(function (a, b) { return a - b; });
        smoothed[i] = sorted[1];
      }
    }

    // 连续同音高帧合并为音符
    const rawNotes = [];
    let current = null;
    for (let i = 0; i < frames.length; i += 1) {
      const midi = smoothed[i];
      const frame = frames[i];
      if (midi === null) {
        if (current) {
          rawNotes.push(current);
          current = null;
        }
        continue;
      }
      if (current && current.midi === midi) {
        current.end = frame.time + frameStep / 2;
        current.frameCount += 1;
        current.confSum += frame.confidence;
        current.centsSum += frame.cents;
      } else {
        if (current) rawNotes.push(current);
        current = {
          midi: midi,
          start: frame.time - frameStep / 2,
          end: frame.time + frameStep / 2,
          frameCount: 1,
          confSum: frame.confidence,
          centsSum: frame.cents
        };
      }
    }
    if (current) rawNotes.push(current);

    // 合并同音高且间隔很短的碎片
    const merged = [];
    rawNotes.forEach(function (note) {
      const last = merged[merged.length - 1];
      if (last && last.midi === note.midi && note.start - last.end <= 0.09) {
        last.end = Math.max(last.end, note.end);
        last.frameCount += note.frameCount;
        last.confSum += note.confSum;
        last.centsSum += note.centsSum;
      } else {
        merged.push(note);
      }
    });

    const minNoteSeconds = opts.minNoteSeconds || 0.09;
    const notes = [];
    merged.forEach(function (note) {
      const start = Math.max(0, note.start);
      const end = Math.min(duration, note.end);
      const dur = end - start;
      if (dur < minNoteSeconds) return;
      const midi = note.midi;
      notes.push({
        index: notes.length + 1,
        start: round(start, 3),
        dur: round(dur, 3),
        midi: midi,
        note: midiToNoteName(midi),
        freq: round(440 * Math.pow(2, (midi - 69) / 12), 1),
        cents: round(note.frameCount ? note.centsSum / note.frameCount : 0, 1),
        confidence: round(clamp01(note.frameCount ? note.confSum / note.frameCount : 0), 2)
      });
    });

    let range = null;
    if (notes.length) {
      const midis = notes.map(function (note) { return note.midi; });
      const minMid = Math.min.apply(null, midis);
      const maxMid = Math.max.apply(null, midis);
      range = {
        minMidi: minMid,
        maxMidi: maxMid,
        minNote: midiToNoteName(minMid),
        maxNote: midiToNoteName(maxMid)
      };
    }

    return {
      method: 'yin-monophonic-v1',
      durationSec: round(duration, 2),
      noteCount: notes.length,
      notes: notes,
      range: range,
      limitations: [
        '实验性单音扒谱：只跟踪一条主旋律线，适合清唱、哼唱、单音乐器旋律。',
        '复音编曲（伴奏/鼓/多乐器）无法分离声部，可能跟错声部或漏音；不做和弦音逐音扒谱。',
        '输出为近似音高与时值（未按拍量化），仅供练习/导入参考，不是精确识谱。'
      ]
    };
  }

  // 旋律音符 → format 0 MIDI（PPQ 480，附带速度/拍号/钢琴音色）
  function encodeVlq(value) {
    let v = Math.max(0, Math.round(value));
    const bytes = [v & 0x7F];
    v >>>= 7;
    while (v > 0) {
      bytes.unshift((v & 0x7F) | 0x80);
      v >>>= 7;
    }
    return bytes;
  }

  function buildMelodyMidi(notes, bpm) {
    const tempoBpm = bpm && bpm > 20 && bpm < 300 ? bpm : 100;
    const ppq = 480;
    const microsPerQuarter = Math.round(60000000 / tempoBpm);
    const sorted = (notes || []).filter(function (n) {
      return n && typeof n.midi === 'number' && typeof n.start === 'number' && n.dur > 0;
    }).slice().sort(function (a, b) { return a.start - b.start; });

    const events = [];
    sorted.forEach(function (note) {
      const midi = Math.max(0, Math.min(127, Math.round(note.midi)));
      const startTick = Math.max(0, Math.round((note.start / 60) * tempoBpm * ppq));
      const durTick = Math.max(Math.round(ppq / 16), Math.round((note.dur / 60) * tempoBpm * ppq));
      events.push({ tick: startTick, order: 1, on: true, midi: midi });
      events.push({ tick: startTick + durTick, order: 0, on: false, midi: midi });
    });
    events.sort(function (a, b) {
      return a.tick - b.tick || a.order - b.order;
    });

    const track = [];
    // 速度
    track.push(0x00, 0xFF, 0x51, 0x03,
      (microsPerQuarter >> 16) & 0xFF,
      (microsPerQuarter >> 8) & 0xFF,
      microsPerQuarter & 0xFF);
    // 4/4 拍号
    track.push(0x00, 0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);
    // 音色：0 号 Acoustic Grand Piano
    track.push(0x00, 0xC0, 0x00);

    let lastTick = 0;
    events.forEach(function (ev) {
      const delta = Math.max(0, ev.tick - lastTick);
      lastTick = ev.tick;
      const encoded = encodeVlq(delta);
      for (let i = 0; i < encoded.length; i += 1) track.push(encoded[i]);
      if (ev.on) track.push(0x90, ev.midi, 0x60);
      else track.push(0x80, ev.midi, 0x00);
    });
    track.push(0x00, 0xFF, 0x2F, 0x00);

    const trackLen = track.length;
    const out = new Uint8Array(22 + trackLen);
    out.set([
      0x4D, 0x54, 0x68, 0x64, // MThd
      0x00, 0x00, 0x00, 0x06,
      0x00, 0x00, // format 0
      0x00, 0x01, // 1 track
      (ppq >> 8) & 0xFF, ppq & 0xFF
    ], 0);
    out.set([
      0x4D, 0x54, 0x72, 0x6B, // MTrk
      (trackLen >> 24) & 0xFF,
      (trackLen >> 16) & 0xFF,
      (trackLen >> 8) & 0xFF,
      trackLen & 0xFF
    ], 14);
    out.set(track, 22);
    return out;
  }

  const api = {
    analyzePcm: analyzePcm,
    extractMelody: extractMelody,
    buildMelodyMidi: buildMelodyMidi,
    midiToNoteName: midiToNoteName,
    TECHNIQUE_NAMES: TECHNIQUE_NAMES,
    TECHNIQUE_SIMILAR: TECHNIQUE_SIMILAR,
    INTENT_LABELS: INTENT_LABELS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AudioAnalysis = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
