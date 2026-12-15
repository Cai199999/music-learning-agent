/*
 * 工程编辑器选项与网格范围（Phase 2 模块化：编辑器纯逻辑）
 * ------------------------------------------------------------
 * 从 demo.js 的 renderProjectEditor 抽离：
 *   - computePitchRange(project): 根据现有旋律计算编辑器音高行范围（至少 C4–C5，留 2 半音边距）
 *   - orderedChordOptions(project, bar, chordNames): 常用和弦优先 + 其余排序，缺失的当前和弦置顶
 *   - orderedBassOptions(project, bar, bassNames): 常用贝斯优先 + 其余排序
 *   - noteLengthOptions(): 新音符时值下拉项
 *   - progressionOptions(templates): 常见进行下拉项
 * 不依赖 DOM，便于单测。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EditorOptions = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COMMON_CHORDS = ['Am', 'F', 'C', 'G', 'Dm', 'Em', 'E', 'A'];
  const COMMON_BASS = ['A2', 'B2', 'C3', 'D3', 'E3', 'F2', 'G2'];
  const NOTE_LENGTHS = [
    ['1', '1 格 · 八分音符'],
    ['2', '2 格 · 四分音符'],
    ['4', '4 格 · 二分音符'],
    ['8', '8 格 · 全音符']
  ];

  function computePitchRange(project) {
    const melody = project && project.tracks && Array.isArray(project.tracks.melody)
      ? project.tracks.melody
      : [];
    const pitches = melody.map(function (n) { return n && Number(n.pitch); })
      .filter(function (p) { return typeof p === 'number' && isFinite(p); });
    const minPitch = pitches.length ? Math.min.apply(null, pitches) : 60;
    const maxPitch = pitches.length ? Math.max.apply(null, pitches) : 72;
    return {
      low: Math.max(36, Math.min(60, minPitch) - 2),
      high: Math.min(84, Math.max(72, maxPitch) + 2)
    };
  }

  function orderedWithCurrent(common, available, current, fallback) {
    const names = Array.isArray(available) ? available : [];
    const options = common.filter(function (name) { return names.indexOf(name) !== -1; })
      .concat(names.filter(function (name) { return common.indexOf(name) === -1; }).slice().sort());
    const chosen = current || options[0] || fallback;
    if (options.indexOf(chosen) === -1) options.unshift(chosen);
    return { options: options, current: chosen };
  }

  function orderedChordOptions(project, bar, chordNames) {
    const current = project && project.tracks && Array.isArray(project.tracks.chords)
      ? project.tracks.chords[bar]
      : null;
    const names = Array.isArray(chordNames) && chordNames.length ? chordNames : COMMON_CHORDS.slice();
    return orderedWithCurrent(COMMON_CHORDS, names, current, 'Am');
  }

  function orderedBassOptions(project, bar, bassNames) {
    const current = project && project.tracks && Array.isArray(project.tracks.bass)
      ? project.tracks.bass[bar]
      : null;
    const names = Array.isArray(bassNames) && bassNames.length ? bassNames : COMMON_BASS.slice();
    return orderedWithCurrent(COMMON_BASS, names, current, 'A2');
  }

  function noteLengthOptions() {
    return NOTE_LENGTHS.map(function (pair) { return [pair[0], pair[1]]; });
  }

  function progressionOptions(templates) {
    const list = [{ value: '', label: '选择常见进行…' }];
    Object.keys(templates || {}).forEach(function (id) {
      const tpl = templates[id];
      if (!tpl) return;
      list.push({
        value: id,
        label: (tpl.label || id) + '：' + (tpl.chords || []).join(' → ')
      });
    });
    return list;
  }

  return {
    COMMON_CHORDS: COMMON_CHORDS,
    COMMON_BASS: COMMON_BASS,
    computePitchRange: computePitchRange,
    orderedChordOptions: orderedChordOptions,
    orderedBassOptions: orderedBassOptions,
    noteLengthOptions: noteLengthOptions,
    progressionOptions: progressionOptions
  };
});
