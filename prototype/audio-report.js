/*
 * 音频分析摘要与报告（Phase 2 模块化：分析结果纯逻辑）
 * ------------------------------------------------------------
 * 从 demo.js 抽离，便于单测与复用：
 *   - compactSummary(analysis, fileName): 可写入 localStorage/路线的紧凑摘要
 *   - buildAnalysisReport(result, meta): 导出 JSON 报告结构
 *   - buildMetricRows(features): 分析面板展示用的指标文案行
 * 不依赖 DOM / Blob / localStorage。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AudioReport = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function compactSummary(analysis, fileName) {
    if (!analysis) return null;
    const f = analysis.features || {};
    const expression = analysis.expression || {};
    return {
      fileName: fileName || '',
      durationSec: f.durationSec,
      bpm: f.bpm,
      keyLabel: f.key ? f.key.label : '',
      chordProgression: (f.chordProgression || []).slice(0, 8),
      techniques: (analysis.techniques || []).map(function (t) {
        return { id: t.id, name: t.name, confidence: t.confidence };
      }),
      candidates: (expression.candidates || []).slice(),
      axes: Object.assign({}, expression.axes || {}),
      creationMethod: analysis.creationMethod || [],
      segments: analysis.segments || [],
      melody: analysis.melody ? {
        noteCount: analysis.melody.noteCount,
        range: analysis.melody.range,
        notes: (analysis.melody.notes || []).slice(0, 120)
      } : null,
      modelTranscription: analysis.modelTranscription ? {
        engine: analysis.modelTranscription.engine,
        model: analysis.modelTranscription.model,
        noteCount: analysis.modelTranscription.noteCount,
        notesTruncated: analysis.modelTranscription.notesTruncated,
        notes: (analysis.modelTranscription.notes || []).slice(0, 120),
        beatTracking: analysis.modelTranscription.beatTracking ? {
          engine: analysis.modelTranscription.beatTracking.engine,
          bpm: analysis.modelTranscription.beatTracking.bpm,
          confidence: analysis.modelTranscription.beatTracking.confidence,
          beatCount: analysis.modelTranscription.beatTracking.beatCount,
          downbeatCount: analysis.modelTranscription.beatTracking.downbeatCount,
          timeSignature: analysis.modelTranscription.beatTracking.timeSignature,
          downbeatConfidence: analysis.modelTranscription.beatTracking.downbeatConfidence,
          beats: (analysis.modelTranscription.beatTracking.beats || []).slice(0, 128),
          downbeats: (analysis.modelTranscription.beatTracking.downbeats || []).slice(0, 64),
          reason: analysis.modelTranscription.beatTracking.reason
        } : null
      } : null
    };
  }

  function buildAnalysisReport(result, meta) {
    const opts = meta || {};
    const safe = result || {};
    return {
      schemaVersion: 1,
      exportedAt: opts.exportedAt || new Date().toISOString(),
      fileName: opts.fileName || '',
      engine: safe.engine,
      features: safe.features,
      techniques: safe.techniques,
      similarTechniques: safe.similarTechniques,
      creationMethod: safe.creationMethod,
      expression: safe.expression,
      melody: safe.melody || null,
      modelTranscription: safe.modelTranscription ? {
        engine: safe.modelTranscription.engine,
        model: safe.modelTranscription.model,
        durationSec: safe.modelTranscription.durationSec,
        noteCount: safe.modelTranscription.noteCount,
        notesTruncated: safe.modelTranscription.notesTruncated,
        notes: safe.modelTranscription.notes || [],
        beatTracking: safe.modelTranscription.beatTracking || null,
        limitations: safe.modelTranscription.limitations || []
      } : null,
      limitations: safe.limitations
    };
  }

  function buildMetricRows(features) {
    const f = features || {};
    const key = f.key || {};
    const keyLabel = key.label || '';
    const keyConfidence = Number(key.confidence) || 0;
    const progression = f.chordProgression || [];
    const bpm = f.bpm;
    return [
      ['时长', f.durationSec + ' 秒' + (f.truncated ? '（只分析前 60 秒）' : '')],
      ['估算速度', bpm ? bpm + ' BPM（置信 ' + Math.round((f.tempoConfidence || 0) * 100) + '%）' : '节奏不明显'],
      ['调性', keyLabel + (keyConfidence >= 0.2 ? '（' + Math.round(keyConfidence * 100) + '%）' : '（低置信）')],
      ['频谱重心', f.spectralCentroidHz + ' Hz'],
      ['起音密度', f.onsetDensity + ' 次/秒'],
      ['安静比例', Math.round((f.quietRatio || 0) * 100) + '%'],
      ['前后半能量差', (f.energyDeltaDb >= 0 ? '+' : '') + f.energyDeltaDb + ' dB'],
      ['和弦估计', progression.length ? progression.slice(0, 10).join(' → ') + (progression.length > 10 ? ' …' : '') : '未识别']
    ];
  }

  return {
    compactSummary: compactSummary,
    buildAnalysisReport: buildAnalysisReport,
    buildMetricRows: buildMetricRows
  };
});
