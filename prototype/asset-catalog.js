/*
 * 教学资产目录（Phase 2 模块化：教学资产库纯逻辑）
 * ------------------------------------------------------------
 * 从 demo.js 抽离：
 *   - LESSON_ASSET_IDS: 系统课程/技法课 → 推荐聆听资产映射
 *   - findAsset / assetForLesson: 按 id 查资产
 *   - groupByLayer / layerCount: 分层分组与计数
 *   - assetMetaLine / lessonAssetLine: 卡片与课程内的文案格式化
 * 不依赖 DOM，manifest 由调用方传入，便于单测与替换数据源。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AssetCatalog = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LESSON_ASSET_IDS = {
    'intent-map': 'motif-c-major-100bpm-4bars',
    'space-descending': 'motif-a-minor-90bpm-4bars',
    'low-pulse': 'motif-c-major-100bpm-4bars',
    motif: 'motif-g-major-120bpm-4bars',
    structure: 'phrase-c-major-1645-120bpm-8bars',
    arrangement: 'phrase-c-major-1645-120bpm-8bars',
    feedback: 'motif-c-major-100bpm-4bars',
    finish: 'motif-a-minor-90bpm-4bars',
    apology: 'motif-a-minor-90bpm-4bars',
    fedup: 'rhythm-eighths-c4',
    summer: 'phrase-c-major-1645-120bpm-8bars',
    borrowed: 'motif-borrowed-cmajor-100bpm-4bars',
    'lyrics-hook': 'motif-c-major-100bpm-4bars',
    'vocal-melody': 'motif-a-minor-90bpm-4bars',
    mix: 'motif-c-major-100bpm-4bars'
  };

  function listAssets(manifest) {
    if (!manifest || !Array.isArray(manifest.assets)) return [];
    return manifest.assets;
  }

  function findAsset(manifest, id) {
    if (!id) return null;
    const list = listAssets(manifest);
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function assetForLesson(lessonId, manifest) {
    return findAsset(manifest, LESSON_ASSET_IDS[lessonId] || '');
  }

  function groupByLayer(manifest) {
    const groups = {};
    listAssets(manifest).forEach(function (asset) {
      if (!asset) return;
      const layer = asset.layer || 'other';
      if (!groups[layer]) groups[layer] = [];
      groups[layer].push(asset);
    });
    return groups;
  }

  function layerCount(manifest, layer) {
    const groups = groupByLayer(manifest);
    return (groups[layer] || []).length;
  }

  function assetMetaLine(asset) {
    if (!asset) return '';
    const parts = [];
    if (asset.durationSec !== undefined && asset.durationSec !== null) parts.push(asset.durationSec + ' 秒');
    if (asset.bpm) parts.push(asset.bpm + ' BPM');
    if (asset.meter) parts.push(asset.meter + ' 拍');
    if (asset.key) parts.push(asset.key);
    if (Array.isArray(asset.notes)) parts.push(asset.notes.length + ' 音');
    return parts.join(' · ');
  }

  function lessonAssetLine(asset) {
    if (!asset) return '';
    return asset.title + '（' + asset.durationSec + ' 秒 · ' +
      (asset.bpm ? asset.bpm + ' BPM · ' : '') + asset.key + '，可循环）';
  }

  return {
    LESSON_ASSET_IDS: LESSON_ASSET_IDS,
    findAsset: findAsset,
    assetForLesson: assetForLesson,
    groupByLayer: groupByLayer,
    layerCount: layerCount,
    assetMetaLine: assetMetaLine,
    lessonAssetLine: lessonAssetLine
  };
});
