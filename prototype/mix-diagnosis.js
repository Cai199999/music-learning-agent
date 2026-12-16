/*
 * 混音诊断（Phase B / B4）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：输入离线渲染得到的多声道 PCM（以及可选的
 * audio-analysis 特征摘要），输出可量化、可解释的教学提示：
 *   - 削波/峰值/响度（峰值 dBFS、RMS dBFS、削波采样数、峰值因数）
 *   - 频段平衡（复用 audio-analysis 的 lowEnergyRatio / highEnergyRatio）
 *   - 动态范围（复用 dynamicRangeDb）
 *   - 有音频轨（人声/乐器）时的低频遮蔽启发式提示
 * 定位为学习反馈，不是专业母带/混音验收结论；只给建议，不自动改参数。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MixDiagnosis = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMITS = {
    clipSampleAbs: 0.999,
    lowRatioWarn: 0.42,
    lowRatioMaskWithAudio: 0.32,
    highRatioWarn: 0.35,
    dynamicRangeMinDb: 4,
    rmsHighDb: -9,
    rmsLowDb: -32,
    crestLowDb: 6,
    nearPeakDb: -0.5
  };

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function dbFromAmplitude(value) {
    if (!(value > 0)) return -120;
    return 20 * Math.log10(value);
  }

  function measureChannels(channels, sampleRate) {
    const list = Array.isArray(channels) ? channels : [];
    let peak = 0;
    let clippingFrames = 0;
    let sumSquares = 0;
    let totalSamples = 0;
    let frames = 0;
    list.forEach(function (data) {
      if (!data || typeof data.length !== 'number') return;
      frames = Math.max(frames, data.length);
      for (let i = 0; i < data.length; i += 1) {
        const v = Number(data[i]) || 0;
        const abs = Math.abs(v);
        if (abs > peak) peak = abs;
        if (abs >= LIMITS.clipSampleAbs) clippingFrames += 1;
        sumSquares += v * v;
        totalSamples += 1;
      }
    });
    const rms = totalSamples > 0 ? Math.sqrt(sumSquares / totalSamples) : 0;
    const peakDb = round2(dbFromAmplitude(peak));
    const rmsDb = round2(dbFromAmplitude(rms));
    const crestFactorDb = round2(Math.max(0, peakDb - rmsDb));
    return {
      sampleRate: Number(sampleRate) || 0,
      channels: list.length,
      frames: frames,
      durationSec: sampleRate > 0 ? round2(frames / sampleRate) : 0,
      peak: round2(peak),
      peakDb: peakDb,
      rmsDb: rmsDb,
      crestFactorDb: crestFactorDb,
      clippingFrames: clippingFrames
    };
  }

  function diagnoseMix(input, options) {
    const data = input || {};
    const opts = options || {};
    const limits = Object.assign({}, LIMITS, opts.limits || {});
    const channels = Array.isArray(data.channels) ? data.channels : [];
    const measured = measureChannels(channels, data.sampleRate);
    const features = (data.analysis && data.analysis.features) || data.features || {};
    const lowRatio = typeof features.lowEnergyRatio === 'number' ? features.lowEnergyRatio : null;
    const highRatio = typeof features.highEnergyRatio === 'number' ? features.highEnergyRatio : null;
    const dynamicRangeDb = typeof features.dynamicRangeDb === 'number' ? features.dynamicRangeDb : null;
    const audioTrackCount = Math.max(0, Math.round(Number(data.audioTrackCount) || 0));
    const issues = [];

    if (measured.clippingFrames > 0) {
      issues.push({
        level: 'warn',
        code: 'clipping',
        value: measured.clippingFrames,
        message: '检测到 ' + measured.clippingFrames + ' 个削波采样（峰值 ' + measured.peakDb + ' dBFS），先把音量或低频降下来。'
      });
    } else if (measured.peakDb > limits.nearPeakDb) {
      issues.push({
        level: 'info',
        code: 'near_peak',
        value: measured.peakDb,
        message: '峰值 ' + measured.peakDb + ' dBFS 已很接近上限，导出前留一点余量。'
      });
    }

    if (measured.rmsDb > limits.rmsHighDb) {
      issues.push({
        level: 'info',
        code: 'too_loud',
        value: measured.rmsDb,
        message: '整体响度偏高（RMS ' + measured.rmsDb + ' dBFS），可能被压得偏满。'
      });
    } else if (measured.rmsDb < limits.rmsLowDb && measured.frames > 0) {
      issues.push({
        level: 'info',
        code: 'too_quiet',
        value: measured.rmsDb,
        message: '整体偏轻（RMS ' + measured.rmsDb + ' dBFS），可以检查一些轨是否音量太低或被静音。'
      });
    }

    if (lowRatio !== null && lowRatio > limits.lowRatioWarn) {
      issues.push({
        level: 'warn',
        code: 'low_heavy',
        value: round2(lowRatio),
        message: '低频能量占 ' + Math.round(lowRatio * 100) + '%，偏多，容易浑浊；可适当降低贝斯/底鼓音量或给其它轨做低切。'
      });
    } else if (lowRatio !== null && audioTrackCount > 0 && lowRatio > limits.lowRatioMaskWithAudio) {
      issues.push({
        level: 'warn',
        code: 'vocal_masking',
        value: round2(lowRatio),
        message: '有 ' + audioTrackCount + ' 条音频轨，同时低频占 ' + Math.round(lowRatio * 100) + '%；人声/乐器可能被低频盖住，试试降低贝斯/底鼓或提升音频轨音量。'
      });
    }

    if (highRatio !== null && highRatio > limits.highRatioWarn) {
      issues.push({
        level: 'info',
        code: 'high_harsh',
        value: round2(highRatio),
        message: '高频能量占 ' + Math.round(highRatio * 100) + '%，偏亮，可能刺耳；可降低高频 EQ 或高音乐器音量。'
      });
    }

    if (dynamicRangeDb !== null && dynamicRangeDb < limits.dynamicRangeMinDb) {
      issues.push({
        level: 'info',
        code: 'dynamics_flat',
        value: round2(dynamicRangeDb),
        message: '动态范围约 ' + round2(dynamicRangeDb) + ' dB，起伏偏小；检查是否压缩过重或所有轨一直同时响。'
      });
    } else if (dynamicRangeDb === null && measured.peak > 0 && measured.crestFactorDb < limits.crestLowDb) {
      issues.push({
        level: 'info',
        code: 'crest_low',
        value: measured.crestFactorDb,
        message: '峰值因数约 ' + measured.crestFactorDb + ' dB，动态偏紧。'
      });
    }

    const warnCount = issues.filter(function (item) { return item.level === 'warn'; }).length;
    const metrics = {
      durationSec: measured.durationSec,
      sampleRate: measured.sampleRate,
      channels: measured.channels,
      peakDb: measured.peakDb,
      rmsDb: measured.rmsDb,
      crestFactorDb: measured.crestFactorDb,
      clippingFrames: measured.clippingFrames,
      lowEnergyRatio: lowRatio === null ? null : round2(lowRatio),
      highEnergyRatio: highRatio === null ? null : round2(highRatio),
      dynamicRangeDb: dynamicRangeDb === null ? null : round2(dynamicRangeDb),
      audioTrackCount: audioTrackCount
    };
    const summaryParts = [
      '峰值 ' + metrics.peakDb + ' dBFS',
      'RMS ' + metrics.rmsDb + ' dBFS'
    ];
    if (metrics.lowEnergyRatio !== null) summaryParts.push('低频 ' + Math.round(metrics.lowEnergyRatio * 100) + '%');
    if (metrics.highEnergyRatio !== null) summaryParts.push('高频 ' + Math.round(metrics.highEnergyRatio * 100) + '%');
    if (issues.length) summaryParts.push(issues.length + ' 条提示' + (warnCount ? '（' + warnCount + ' 条需注意）' : ''));
    return {
      ok: warnCount === 0,
      level: warnCount ? 'warn' : (issues.length ? 'info' : 'ok'),
      metrics: metrics,
      issues: issues,
      warnCount: warnCount,
      summary: summaryParts.join(' · '),
      limitations: [
        '教学启发式诊断：基于离线渲染的混音与现有 DSP 特征，不是专业混音/母带验收。',
        '频段能量与动态范围来自估算，人声/乐器遮蔽只能给出方向性提示；最终以你的耳朵与参考曲对比为准。'
      ]
    };
  }

  // 根据诊断结果生成“可选的下一步”候选项（只描述参数变化；由用户点击后应用，不自动修改）
  function buildMixSuggestions(report, mix) {
    const issues = report && Array.isArray(report.issues) ? report.issues : [];
    const codes = issues.map(function (item) { return item.code; });
    const tracks = mix && mix.tracks && typeof mix.tracks === 'object' ? mix.tracks : {};
    const suggestions = [];
    function num(value, fallback) {
      const n = Number(value);
      return isFinite(n) ? n : fallback;
    }
    function round2(v) { return Math.round(v * 100) / 100; }
    function addGainSuggestion(id, track, ratio, reason) {
      const current = tracks[track] ? num(tracks[track].gain, 1) : 1;
      if (current <= 0) return;
      const next = round2(Math.max(0, current * ratio));
      if (next === current) return;
      suggestions.push({
        id: id,
        track: track,
        field: 'gain',
        patch: { gain: next },
        value: next,
        label: (TRACK_LABELS_FOR_SUGGEST[track] || track) + '音量 ' + Math.round(current * 100) + '% → ' + Math.round(next * 100) + '%',
        reason: reason
      });
    }
    function addEqSuggestion(id, track, band, delta, reason) {
      const current = tracks[track] && tracks[track].eq ? num(tracks[track].eq[band], 0) : 0;
      const next = round2(Math.max(-12, Math.min(12, current + delta)));
      if (next === current) return;
      const bandLabel = { low: '低频', mid: '中频', high: '高频' }[band] || band;
      suggestions.push({
        id: id,
        track: track,
        field: 'eq.' + band,
        patch: (function () { const eq = {}; eq[band] = next; return { eq: eq }; })(),
        value: next,
        label: (TRACK_LABELS_FOR_SUGGEST[track] || track) + bandLabel + ' EQ ' + (next > 0 ? '+' : '') + next + ' dB',
        reason: reason
      });
    }
    if (codes.indexOf('low_heavy') !== -1 || codes.indexOf('vocal_masking') !== -1) {
      addGainSuggestion('bass_gain_down', 'bass', 0.8, '降低低频堆积，给主旋律/人声留空间；建议改后再跑一次混音诊断对比');
      addGainSuggestion('drums_gain_down', 'drums', 0.85, '把鼓组力度收一点，降低低频与整体拥挤感');
      addEqSuggestion('chords_low_cut', 'chords', 'low', -2, '给和弦低频做一点衰减，减少浑浊');
    }
    if (codes.indexOf('high_harsh') !== -1) {
      addEqSuggestion('melody_high_cut', 'melody', 'high', -2, '收敛主旋律高频，降低刺耳感');
      addEqSuggestion('chords_high_cut', 'chords', 'high', -2, '收敛和弦高频，让整体更耐听');
    }
    if (codes.indexOf('too_loud') !== -1) {
      const masterGain = mix && mix.master ? num(mix.master.gain, 1) : 1;
      const nextMaster = round2(Math.max(0, masterGain * Math.pow(10, -1 / 20)));
      if (nextMaster !== masterGain) {
        suggestions.push({
          id: 'master_gain_down',
          track: 'master',
          field: 'master.gain',
          patch: { gain: nextMaster },
          value: nextMaster,
          label: '总输出增益 ' + Math.round(masterGain * 100) + '% → ' + Math.round(nextMaster * 100) + '%（约 -1 dB）',
          reason: '整体偏响时先留一点余量，再复查混音诊断'
        });
      }
    }
    return suggestions;
  }

  // 仅用于候选项文案的轨道名称表（与 mix-model 的轨道标签保持一致）
  const TRACK_LABELS_FOR_SUGGEST = {
    melody: '主旋律',
    chords: '和弦',
    bass: '贝斯',
    drums: '鼓组'
  };

  return {
    LIMITS: LIMITS,
    measureChannels: measureChannels,
    diagnoseMix: diagnoseMix,
    buildMixSuggestions: buildMixSuggestions
  };
});
