/*
 * 扒谱复刻练习模型（纯逻辑、无 DOM）
 * ------------------------------------------------------------
 * 扒谱 = 用户先听原声，再尝试用现有音源/音轨复刻，而不是从 AI 选项里选答案。
 * 本模块负责：
 *   - 解析原声参考音频轨（复用 8 小节实验室已有 audioTracks）
 *   - 生成“只听原声 / 只听我的复刻 / 原声+复刻一起听”的隔离播放工程副本（不修改原工程）
 *   - 统计复刻素材与练习步骤完成状态，供 UI 展示与事件记录
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TranscriptionPracticeModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PRACTICE_MODES = [
    { id: 'reference', label: '循环听原声', description: '只播放选中的原声参考音频轨' },
    { id: 'attempt', label: '只听我的复刻', description: '静音原声参考，只播放其他音轨/音源' },
    { id: 'both', label: '原声与复刻一起听', description: '同时播放原声与你的复刻，检查差异' }
  ];
  const MODE_IDS = PRACTICE_MODES.map(function (m) { return m.id; });

  function cloneProject(project) {
    if (!project || typeof project !== 'object') return null;
    return JSON.parse(JSON.stringify(project));
  }

  function audioTracksOf(project) {
    return project && Array.isArray(project.audioTracks) ? project.audioTracks : [];
  }

  function resolveReferenceTrackId(project, selectedId) {
    const tracks = audioTracksOf(project);
    if (!tracks.length) return '';
    const wanted = selectedId ? String(selectedId) : '';
    if (wanted && tracks.some(function (t) { return t && t.id === wanted; })) return wanted;
    return tracks[0] && tracks[0].id ? String(tracks[0].id) : '';
  }

  function findReferenceTrack(project, selectedId) {
    const id = resolveReferenceTrackId(project, selectedId);
    if (!id) return null;
    return audioTracksOf(project).filter(function (t) { return t && t.id === id; })[0] || null;
  }

  function summarizeAttempt(project, referenceTrackId) {
    const refId = resolveReferenceTrackId(project, referenceTrackId);
    const audioTracks = audioTracksOf(project).filter(function (t) { return t && t.id !== refId; });
    const synthTracks = project && Array.isArray(project.synthTracks) ? project.synthTracks : [];
    const tracks = project && project.tracks && typeof project.tracks === 'object' ? project.tracks : {};
    const melodyNotes = Array.isArray(tracks.melody) ? tracks.melody.length : 0;
    const chordsFilled = Array.isArray(tracks.chords) ? tracks.chords.filter(function (c) { return !!c; }).length : 0;
    const bassFilled = Array.isArray(tracks.bass) ? tracks.bass.filter(function (b) { return !!b; }).length : 0;
    const drumsFilled = Array.isArray(tracks.drums) ? tracks.drums.filter(function (d) { return d && d !== 'none'; }).length : 0;
    const hasMaterial = audioTracks.length > 0 || synthTracks.length > 0 || melodyNotes > 0 ||
      chordsFilled > 0 || bassFilled > 0 || drumsFilled > 0;
    return {
      referenceTrackId: refId,
      audioTracks: audioTracks.length,
      audioTrackIds: audioTracks.map(function (t) { return t.id; }),
      synthTracks: synthTracks.length,
      melodyNotes: melodyNotes,
      chordsFilled: chordsFilled,
      bassFilled: bassFilled,
      drumsFilled: drumsFilled,
      hasMaterial: hasMaterial
    };
  }

  // 生成隔离播放用的工程副本：只改副本，不修改原工程；清除 solo/mute 保证练习播放可预期
  function isolateProjectForPractice(project, referenceTrackId, mode) {
    if (!project || typeof project !== 'object') return null;
    if (MODE_IDS.indexOf(mode) === -1) return null;
    const refId = resolveReferenceTrackId(project, referenceTrackId);
    if (!refId) return null;
    const clone = cloneProject(project);
    if (!clone.mix || typeof clone.mix !== 'object') clone.mix = { tracks: {} };
    if (!clone.mix.tracks || typeof clone.mix.tracks !== 'object') clone.mix.tracks = {};
    Object.keys(clone.mix.tracks).forEach(function (id) {
      const item = clone.mix.tracks[id];
      if (!item || typeof item !== 'object') return;
      item.mute = false;
      item.solo = false;
    });
    if (!Array.isArray(clone.audioTracks)) clone.audioTracks = [];
    if (!Array.isArray(clone.synthTracks)) clone.synthTracks = [];
    if (!clone.tracks || typeof clone.tracks !== 'object') clone.tracks = {};
    if (!Array.isArray(clone.sections)) clone.sections = [];
    if (mode === 'reference') {
      clone.audioTracks = clone.audioTracks.filter(function (t) { return t && t.id === refId; });
      clone.synthTracks = [];
      clone.tracks.melody = [];
      clone.tracks.chords = [];
      clone.tracks.bass = [];
      if (Array.isArray(clone.tracks.drums)) {
        clone.tracks.drums = clone.tracks.drums.map(function () { return 'none'; });
      }
      const keepId = refId;
      clone.sections.forEach(function (sec) {
        if (!sec || !sec.tracks || typeof sec.tracks !== 'object') return;
        Object.keys(sec.tracks).forEach(function (id) {
          if (id === keepId) delete sec.tracks[id];
          else sec.tracks[id] = false;
        });
      });
    } else if (mode === 'attempt') {
      clone.audioTracks = clone.audioTracks.filter(function (t) { return t && t.id !== refId; });
      if (clone.mix && clone.mix.tracks) delete clone.mix.tracks[refId];
    }
    return clone;
  }

  function practiceModeLabel(mode) {
    const found = PRACTICE_MODES.filter(function (m) { return m.id === mode; })[0];
    return found ? found.label : '';
  }

  function evaluatePracticeSteps(state, attempt) {
    const safe = state && typeof state === 'object' ? state : {};
    const attemptInfo = attempt && typeof attempt === 'object' ? attempt : { hasMaterial: false };
    return {
      listenedReference: !!safe.listenedReference,
      hasAttemptMaterial: !!attemptInfo.hasMaterial,
      compared: !!safe.compared && !!attemptInfo.hasMaterial
    };
  }

  return {
    PRACTICE_MODES: PRACTICE_MODES,
    MODE_IDS: MODE_IDS,
    resolveReferenceTrackId: resolveReferenceTrackId,
    findReferenceTrack: findReferenceTrack,
    summarizeAttempt: summarizeAttempt,
    isolateProjectForPractice: isolateProjectForPractice,
    practiceModeLabel: practiceModeLabel,
    evaluatePracticeSteps: evaluatePracticeSteps
  };
});
