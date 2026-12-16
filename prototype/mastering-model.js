/*
 * 轻量母带模型与近似响度测量（Phase C / C1）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - normalizeMastering / setProjectMastering / diffMastering
 *   - measureLoudness(channels, sampleRate)：近似 ITU-R BS.1770
 *       K-weighting（高架 + 高通）+ 400ms 块 / 100ms 步进 + -70 LUFS 绝对门限与 -10 LU 相对门限
 *   - compareToTarget / diagnoseMastering：目标响度、峰值/削波、参考音频对比
 * 说明：这是教学用近似响度估算，不是认证级响度计；不做自动增益/自动母带。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MasteringModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMITS = {
    eqMin: -12,
    eqMax: 12,
    compThresholdMin: -60,
    compThresholdMax: 0,
    compRatioMin: 1,
    compRatioMax: 20,
    limiterThresholdMin: -12,
    limiterThresholdMax: 0,
    limiterReleaseMin: 0.02,
    limiterReleaseMax: 1,
    targetLufsMin: -24,
    targetLufsMax: -8,
    targetToleranceLu: 1,
    peakInfoDb: -1,
    absGateLufs: -70,
    relativeGateLu: -10,
    blockSec: 0.4,
    hopSec: 0.1,
    referenceToleranceLu: 1.5
  };

  const DEFAULT_MASTERING = {
    enabled: false,
    eq: { low: 0, mid: 0, high: 0 },
    comp: { enabled: false, threshold: -18, ratio: 2 },
    limiter: { enabled: true, threshold: -1, release: 0.1 },
    targetLufs: -14
  };

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function normalizeMastering(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const rawEq = source.eq && typeof source.eq === 'object' ? source.eq : {};
    const rawComp = source.comp && typeof source.comp === 'object' ? source.comp : {};
    const rawLimiter = source.limiter && typeof source.limiter === 'object' ? source.limiter : {};
    return {
      enabled: !!source.enabled,
      eq: {
        low: round2(clampNumber(rawEq.low, LIMITS.eqMin, LIMITS.eqMax, 0)),
        mid: round2(clampNumber(rawEq.mid, LIMITS.eqMin, LIMITS.eqMax, 0)),
        high: round2(clampNumber(rawEq.high, LIMITS.eqMin, LIMITS.eqMax, 0))
      },
      comp: {
        enabled: !!rawComp.enabled,
        threshold: round2(clampNumber(rawComp.threshold, LIMITS.compThresholdMin, LIMITS.compThresholdMax, DEFAULT_MASTERING.comp.threshold)),
        ratio: round2(clampNumber(rawComp.ratio, LIMITS.compRatioMin, LIMITS.compRatioMax, DEFAULT_MASTERING.comp.ratio))
      },
      limiter: {
        enabled: rawLimiter.enabled === undefined ? DEFAULT_MASTERING.limiter.enabled : !!rawLimiter.enabled,
        threshold: round2(clampNumber(rawLimiter.threshold, LIMITS.limiterThresholdMin, LIMITS.limiterThresholdMax, DEFAULT_MASTERING.limiter.threshold)),
        release: round2(clampNumber(rawLimiter.release, LIMITS.limiterReleaseMin, LIMITS.limiterReleaseMax, DEFAULT_MASTERING.limiter.release))
      },
      targetLufs: round1(clampNumber(source.targetLufs, LIMITS.targetLufsMin, LIMITS.targetLufsMax, DEFAULT_MASTERING.targetLufs))
    };
  }

  function createDefaultMastering() {
    return normalizeMastering(DEFAULT_MASTERING);
  }

  function ensureProjectMastering(project) {
    if (!project || typeof project !== 'object') return project;
    project.mastering = normalizeMastering(project.mastering);
    return project;
  }

  function setProjectMastering(project, patch) {
    if (!project) return { changed: false, reason: '工程不存在', before: null, after: null };
    ensureProjectMastering(project);
    const before = JSON.parse(JSON.stringify(project.mastering));
    const p = patch && typeof patch === 'object' ? patch : {};
    const merged = JSON.parse(JSON.stringify(before));
    if (p.enabled !== undefined) merged.enabled = !!p.enabled;
    if (p.targetLufs !== undefined) merged.targetLufs = p.targetLufs;
    if (p.eq && typeof p.eq === 'object') merged.eq = Object.assign({}, merged.eq, p.eq);
    if (p.comp && typeof p.comp === 'object') merged.comp = Object.assign({}, merged.comp, p.comp);
    if (p.limiter && typeof p.limiter === 'object') merged.limiter = Object.assign({}, merged.limiter, p.limiter);
    const after = normalizeMastering(merged);
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    project.mastering = after;
    if (changed) project.updatedAt = new Date().toISOString();
    return {
      changed: changed,
      before: before,
      after: JSON.parse(JSON.stringify(after)),
      mastering: JSON.parse(JSON.stringify(after))
    };
  }

  function diffMastering(current, old) {
    const cur = normalizeMastering(current);
    const prev = normalizeMastering(old);
    const changes = [];
    if (cur.enabled !== prev.enabled) changes.push({ field: 'enabled', from: prev.enabled, to: cur.enabled });
    ['low', 'mid', 'high'].forEach(function (band) {
      if (cur.eq[band] !== prev.eq[band]) changes.push({ field: 'eq.' + band, from: prev.eq[band], to: cur.eq[band] });
    });
    if (cur.comp.enabled !== prev.comp.enabled) changes.push({ field: 'comp.enabled', from: prev.comp.enabled, to: cur.comp.enabled });
    if (cur.comp.threshold !== prev.comp.threshold) changes.push({ field: 'comp.threshold', from: prev.comp.threshold, to: cur.comp.threshold });
    if (cur.comp.ratio !== prev.comp.ratio) changes.push({ field: 'comp.ratio', from: prev.comp.ratio, to: cur.comp.ratio });
    if (cur.limiter.enabled !== prev.limiter.enabled) changes.push({ field: 'limiter.enabled', from: prev.limiter.enabled, to: cur.limiter.enabled });
    if (cur.limiter.threshold !== prev.limiter.threshold) changes.push({ field: 'limiter.threshold', from: prev.limiter.threshold, to: cur.limiter.threshold });
    if (cur.limiter.release !== prev.limiter.release) changes.push({ field: 'limiter.release', from: prev.limiter.release, to: cur.limiter.release });
    if (cur.targetLufs !== prev.targetLufs) changes.push({ field: 'targetLufs', from: prev.targetLufs, to: cur.targetLufs });
    const descriptions = {
      'enabled': function (c) { return '母带总线' + (c.to ? '开启' : '关闭'); },
      'eq.low': function (c) { return '母带低频 EQ ' + c.from + ' → ' + c.to + ' dB'; },
      'eq.mid': function (c) { return '母带中频 EQ ' + c.from + ' → ' + c.to + ' dB'; },
      'eq.high': function (c) { return '母带高频 EQ ' + c.from + ' → ' + c.to + ' dB'; },
      'comp.enabled': function (c) { return '母带压缩' + (c.to ? '开启' : '关闭'); },
      'comp.threshold': function (c) { return '母带压缩阈值 ' + c.from + ' → ' + c.to + ' dB'; },
      'comp.ratio': function (c) { return '母带压缩比 ' + c.from + ':1 → ' + c.to + ':1'; },
      'limiter.enabled': function (c) { return '限制器' + (c.to ? '开启' : '关闭'); },
      'limiter.threshold': function (c) { return '限制器阈值 ' + c.from + ' → ' + c.to + ' dB'; },
      'limiter.release': function (c) { return '限制器释放 ' + c.from + ' → ' + c.to + ' 秒'; },
      'targetLufs': function (c) { return '目标响度 ' + c.from + ' → ' + c.to + ' LUFS'; }
    };
    const parts = changes.map(function (c) { return (descriptions[c.field] || function () { return c.field; })(c); });
    return { changed: changes.length > 0, changes: changes, summary: parts.join('；') };
  }

  // ============================================================
  // 近似 BS.1770 响度测量（K-weighting + gating）
  // ============================================================

  function biquadCoeffsShelf(sampleRate, f0, gainDb, q) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * f0) / sampleRate;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = sin / (2 * q);
    const sqrtA = Math.sqrt(A);
    const b0 = A * ((A + 1) + (A - 1) * cos + 2 * sqrtA * alpha);
    const b1 = -2 * A * ((A - 1) + (A + 1) * cos);
    const b2 = A * ((A + 1) + (A - 1) * cos - 2 * sqrtA * alpha);
    const a0 = (A + 1) - (A - 1) * cos + 2 * sqrtA * alpha;
    const a1 = 2 * ((A - 1) - (A + 1) * cos);
    const a2 = (A + 1) - (A - 1) * cos - 2 * sqrtA * alpha;
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }

  function biquadCoeffsHighpass(sampleRate, f0, q) {
    const w0 = (2 * Math.PI * f0) / sampleRate;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = sin / (2 * q);
    const b0 = (1 + cos) / 2;
    const b1 = -(1 + cos);
    const b2 = (1 + cos) / 2;
    const a0 = 1 + alpha;
    const a1 = -2 * cos;
    const a2 = 1 - alpha;
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }

  function runBiquad(input, coeffs, output) {
    const b0 = coeffs[0];
    const b1 = coeffs[1];
    const b2 = coeffs[2];
    const a1 = coeffs[3];
    const a2 = coeffs[4];
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < input.length; i += 1) {
      const x0 = input[i] || 0;
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
      output[i] = y0;
    }
    return output;
  }

  function kWeightChannel(input, sampleRate) {
    const shelf = biquadCoeffsShelf(sampleRate, 1681.974450955533, 3.999843853973347, 0.7071752369554196);
    const highpass = biquadCoeffsHighpass(sampleRate, 38.13547087602444, 0.5003270373238773);
    const temp = new Float32Array(input.length);
    const out = new Float32Array(input.length);
    runBiquad(input, shelf, temp);
    runBiquad(temp, highpass, out);
    return out;
  }

  function measureLoudness(channels, sampleRate) {
    const list = Array.isArray(channels) ? channels.filter(function (data) {
      return data && typeof data.length === 'number';
    }) : [];
    const sr = Number(sampleRate) > 0 ? Number(sampleRate) : 48000;
    if (!list.length) {
      return {
        integratedLufs: -120,
        peakDb: -120,
        rmsDb: -120,
        momentaryMaxLufs: -120,
        loudnessRangeApproxLu: 0,
        clippingFrames: 0,
        durationSec: 0,
        blockCount: 0,
        gatedBlockCount: 0,
        targetToleranceLu: LIMITS.targetToleranceLu,
        method: '近似 BS.1770：K-weighting（高架 1681.97Hz +4dB / 高通 38.14Hz）+ 400ms 块 100ms 步进 + -70 LUFS 绝对门限与 -10 LU 相对门限；教学近似，非认证响度计'
      };
    }
    let frames = 0;
    let peak = 0;
    let sumSquares = 0;
    let totalSamples = 0;
    let clippingFrames = 0;
    list.forEach(function (data) {
      frames = Math.max(frames, data.length);
      for (let i = 0; i < data.length; i += 1) {
        const v = Number(data[i]) || 0;
        const abs = Math.abs(v);
        if (abs > peak) peak = abs;
        if (abs >= 0.999) clippingFrames += 1;
        sumSquares += v * v;
        totalSamples += 1;
      }
    });
    const peakDb = peak > 0 ? round2(20 * Math.log10(peak)) : -120;
    const rms = totalSamples > 0 ? Math.sqrt(sumSquares / totalSamples) : 0;
    const rmsDb = rms > 0 ? round2(20 * Math.log10(rms)) : -120;

    const filtered = list.map(function (data) { return kWeightChannel(data, sr); });
    let blockSize = Math.max(1, Math.round(LIMITS.blockSec * sr));
    let hopSize = Math.max(1, Math.round(LIMITS.hopSec * sr));
    if (frames < blockSize) {
      blockSize = Math.max(1, frames);
      hopSize = blockSize;
    }
    const blockEnergies = [];
    for (let start = 0; start < Math.max(1, frames - blockSize + 1); start += hopSize) {
      const end = Math.min(frames, start + blockSize);
      const len = Math.max(1, end - start);
      let energy = 0;
      filtered.forEach(function (data) {
        let sum = 0;
        for (let i = start; i < end; i += 1) {
          const v = data[i] || 0;
          sum += v * v;
        }
        energy += sum / len;
      });
      blockEnergies.push(energy);
    }
    function lufsFromEnergy(energy) {
      if (!(energy > 0)) return -120;
      return -0.691 + 10 * Math.log10(energy);
    }
    const blockLufs = blockEnergies.map(lufsFromEnergy);
    const momentaryMaxLufs = blockLufs.length ? round2(Math.max.apply(null, blockLufs)) : -120;

    // 绝对门限 -70 LUFS
    const absThresholdEnergy = Math.pow(10, (LIMITS.absGateLufs + 0.691) / 10);
    const absPassed = blockEnergies.filter(function (e) { return e >= absThresholdEnergy; });
    let integrated = -120;
    let gatedCount = 0;
    if (absPassed.length) {
      const absMean = absPassed.reduce(function (s, e) { return s + e; }, 0) / absPassed.length;
      const relThresholdEnergy = absMean * Math.pow(10, LIMITS.relativeGateLu / 10);
      const relPassed = absPassed.filter(function (e) { return e >= relThresholdEnergy; });
      gatedCount = relPassed.length;
      const mean = relPassed.reduce(function (s, e) { return s + e; }, 0) / Math.max(1, relPassed.length);
      integrated = round2(lufsFromEnergy(mean));
    } else {
      // 极短或极轻音频：退回整段能量
      const mean = blockEnergies.length
        ? blockEnergies.reduce(function (s, e) { return s + e; }, 0) / blockEnergies.length
        : 0;
      integrated = round2(lufsFromEnergy(mean));
      gatedCount = blockEnergies.length;
    }
    const gatedLufs = blockLufs.filter(function (v) { return v > LIMITS.absGateLufs; });
    const loudnessRangeApproxLu = gatedLufs.length >= 2
      ? round2(Math.max.apply(null, gatedLufs) - Math.min.apply(null, gatedLufs))
      : 0;
    return {
      integratedLufs: integrated,
      peakDb: peakDb,
      rmsDb: rmsDb,
      momentaryMaxLufs: momentaryMaxLufs,
      loudnessRangeApproxLu: loudnessRangeApproxLu,
      clippingFrames: clippingFrames,
      durationSec: round2(frames / sr),
      blockCount: blockEnergies.length,
      gatedBlockCount: gatedCount,
      targetToleranceLu: LIMITS.targetToleranceLu,
      method: '近似 BS.1770：K-weighting（高架 1681.97Hz +4dB / 高通 38.14Hz）+ 400ms 块 100ms 步进 + -70 LUFS 绝对门限与 -10 LU 相对门限；教学近似，非认证响度计'
    };
  }

  function compareToTarget(metrics, targetLufs) {
    const m = metrics || {};
    const target = round1(clampNumber(targetLufs, LIMITS.targetLufsMin, LIMITS.targetLufsMax, DEFAULT_MASTERING.targetLufs));
    const lufs = Number(m.integratedLufs);
    if (!isFinite(lufs)) {
      return { status: 'unknown', deltaLu: null, targetLufs: target, message: '缺少有效响度读数。' };
    }
    const delta = round2(lufs - target);
    const tol = LIMITS.targetToleranceLu;
    let status = 'ok';
    let message = '响度接近目标 ' + target + ' LUFS（差 ' + (delta > 0 ? '+' : '') + delta + ' LU）。';
    if (delta < -tol) {
      status = 'quiet';
      message = '比目标 ' + target + ' LUFS 低 ' + Math.abs(delta) + ' LU；可以适当提高整体音量或母带增益。';
    } else if (delta > tol) {
      status = 'loud';
      message = '比目标 ' + target + ' LUFS 高 ' + delta + ' LU；检查是否压得过响，必要时降低混音或母带电平。';
    }
    return { status: status, deltaLu: delta, targetLufs: target, message: message };
  }

  function compareToReference(metrics, referenceMetrics) {
    const cur = metrics || {};
    const ref = referenceMetrics || {};
    if (!isFinite(Number(cur.integratedLufs)) || !isFinite(Number(ref.integratedLufs))) {
      return { available: false, deltaLu: null, within: null, message: '还没有参考音频或被分析音频的响度读数。' };
    }
    const delta = round2(Number(cur.integratedLufs) - Number(ref.integratedLufs));
    const within = Math.abs(delta) <= LIMITS.referenceToleranceLu;
    return {
      available: true,
      deltaLu: delta,
      within: within,
      referenceLufs: ref.integratedLufs,
      message: within
        ? '与参考响度接近（差 ' + (delta > 0 ? '+' : '') + delta + ' LU，允许 ±' + LIMITS.referenceToleranceLu + ' LU）。'
        : '与参考相差 ' + (delta > 0 ? '+' : '') + delta + ' LU；先决定你要比参考更响还是更轻，再手动调整混音/母带电平。'
    };
  }

  function diagnoseMastering(metrics, mastering, referenceMetrics) {
    const m = metrics || {};
    const cfg = normalizeMastering(mastering);
    const target = compareToTarget(m, cfg.targetLufs);
    const issues = [];
    if (m.clippingFrames > 0) {
      issues.push({
        level: 'warn',
        code: 'clipping',
        value: m.clippingFrames,
        message: '检测到 ' + m.clippingFrames + ' 个削波采样；先在混音/母带降低电平或收紧限制器。'
      });
    } else if (isFinite(Number(m.peakDb)) && m.peakDb > -0.1) {
      issues.push({
        level: 'info',
        code: 'near_ceiling',
        value: m.peakDb,
        message: '峰值 ' + m.peakDb + ' dBFS 接近上限，建议留出余量。'
      });
    } else if (isFinite(Number(m.peakDb)) && m.peakDb > LIMITS.peakInfoDb) {
      issues.push({
        level: 'info',
        code: 'peak_high',
        value: m.peakDb,
        message: '峰值 ' + m.peakDb + ' dBFS 偏高，检查限制器阈值与整体电平。'
      });
    }
    if (target.status === 'quiet') {
      issues.push({ level: 'warn', code: 'too_quiet', value: target.deltaLu, message: target.message });
    } else if (target.status === 'loud') {
      issues.push({ level: 'warn', code: 'too_loud', value: target.deltaLu, message: target.message });
    }
    const reference = compareToReference(m, referenceMetrics);
    if (reference.available && !reference.within) {
      issues.push({ level: 'info', code: 'reference_diff', value: reference.deltaLu, message: reference.message });
    }
    const warnCount = issues.filter(function (item) { return item.level === 'warn'; }).length;
    return {
      ok: warnCount === 0,
      level: warnCount ? 'warn' : (issues.length ? 'info' : 'ok'),
      target: target,
      reference: reference,
      issues: issues,
      warnCount: warnCount,
      metrics: m,
      mastering: cfg,
      summary: '综合响度 ' + (m.integratedLufs !== undefined ? m.integratedLufs : '—') + ' LUFS · 峰值 ' +
        (m.peakDb !== undefined ? m.peakDb : '—') + ' dBFS · 目标 ' + cfg.targetLufs + ' LUFS（' +
        (target.status === 'ok' ? '接近目标' : (target.status === 'quiet' ? '偏轻' : (target.status === 'loud' ? '偏响' : '未知'))) + '）',
      limitations: [
        '响度为近似 BS.1770 教学估算（K-weighting + 门限 + 采样峰值），不等同于认证响度计/真峰值表。',
        '母带建议只给方向性反馈，不自动调整参数；最终以多设备试听与参考曲对比为准。'
      ]
    };
  }

  return {
    LIMITS: LIMITS,
    DEFAULT_MASTERING: DEFAULT_MASTERING,
    normalizeMastering: normalizeMastering,
    createDefaultMastering: createDefaultMastering,
    ensureProjectMastering: ensureProjectMastering,
    setProjectMastering: setProjectMastering,
    diffMastering: diffMastering,
    measureLoudness: measureLoudness,
    compareToTarget: compareToTarget,
    compareToReference: compareToReference,
    diagnoseMastering: diagnoseMastering
  };
});
