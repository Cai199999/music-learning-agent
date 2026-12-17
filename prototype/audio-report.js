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
      techniques: (analysis.techniques || []).map(function (t) {
        return { id: t.id, name: t.name, confidence: t.confidence };
      }),
      candidates: (expression.candidates || []).slice(),
      axes: Object.assign({}, expression.axes || {}),
      creationMethod: analysis.creationMethod || [],
      segments: analysis.segments || []
    };
  }

  function buildAnalysisReport(result, meta) {
    const opts = meta || {};
    const safe = result || {};
    const features = safe.features && typeof safe.features === 'object' ? Object.assign({}, safe.features) : safe.features;
    if (features && typeof features === 'object') {
      delete features.chords;
      delete features.chordProgression;
    }
    return {
      schemaVersion: 1,
      exportedAt: opts.exportedAt || new Date().toISOString(),
      fileName: opts.fileName || '',
      engine: safe.engine,
      features: features,
      techniques: safe.techniques,
      similarTechniques: safe.similarTechniques,
      creationMethod: safe.creationMethod,
      expression: safe.expression,
      limitations: safe.limitations
    };
  }

  function buildMetricRows(features) {
    const f = features || {};
    const key = f.key || {};
    const keyLabel = key.label || '';
    const keyConfidence = Number(key.confidence) || 0;
    const bpm = f.bpm;
    return [
      ['时长', f.durationSec + ' 秒' + (f.truncated ? '（只分析前 60 秒）' : '')],
      ['估算速度', bpm ? bpm + ' BPM（置信 ' + Math.round((f.tempoConfidence || 0) * 100) + '%）' : '节奏不明显'],
      ['调性', keyLabel + (keyConfidence >= 0.2 ? '（' + Math.round(keyConfidence * 100) + '%）' : '（低置信）')],
      ['频谱重心', f.spectralCentroidHz + ' Hz'],
      ['起音密度', f.onsetDensity + ' 次/秒'],
      ['安静比例', Math.round((f.quietRatio || 0) * 100) + '%'],
      ['前后半能量差', (f.energyDeltaDb >= 0 ? '+' : '') + f.energyDeltaDb + ' dB']
    ];
  }

  return {
    compactSummary: compactSummary,
    buildAnalysisReport: buildAnalysisReport,
    buildMetricRows: buildMetricRows
  };
});
