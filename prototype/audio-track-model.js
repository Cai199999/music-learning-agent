/*
 * 录音 / 音频轨模型（Phase B / B1）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - normalizeAudioTracks / addAudioTrack / updateAudioTrack / removeAudioTrack
 *   - clipsForConfig：把音频轨按工程速度/小节范围（全曲/乐段/单小节）切成可播放片段
 *   - 只保存音频元数据与 IndexedDB blobKey，不把音频二进制写进 localStorage/JSON
 * 混音的 gain/pan/mute/solo/EQ/压缩/发送参数由 mix-model 统一管理（mix.tracks[track.id]）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AudioTrackModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_AUDIO_TRACKS = 8;
  const MAX_NAME_LENGTH = 24;
  const MIN_CLIP_SEC = 0.2;
  const MAX_CLIP_SEC = 300; // 5 分钟：支持 3 分钟完整歌曲的人声/乐器长录音
  const KINDS = [
    { id: 'vocal', label: '人声' },
    { id: 'instrument', label: '乐器' }
  ];
  const KIND_LABELS = { vocal: '人声', instrument: '乐器' };
  const SOURCES = ['recording', 'import'];
  const ALLOWED_FIELDS = [
    'id', 'name', 'kind', 'source', 'blobKey', 'mimeType', 'fileName',
    'sourceDurationSec', 'offsetSec', 'durationSec', 'startBar', 'startStep',
    'fadeInSec', 'fadeOutSec', 'createdAt'
  ];

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function round3(value) {
    return Math.round(value * 1000) / 1000;
  }

  function clampBars(barsValue) {
    return Math.max(1, Math.min(64, Math.round(Number(barsValue) || 8)));
  }

  function kindLabel(kind) {
    return KIND_LABELS[kind] || KIND_LABELS.vocal;
  }

  function normalizeTrack(raw, index, bars) {
    if (!raw || typeof raw !== 'object') return null;
    const id = raw.id ? String(raw.id).slice(0, 40) : ('audio-' + (index + 1));
    const kind = KIND_LABELS[raw.kind] ? raw.kind : 'vocal';
    const source = SOURCES.indexOf(raw.source) !== -1 ? raw.source : 'import';
    const sourceDuration = round3(Math.max(MIN_CLIP_SEC, clampNumber(raw.sourceDurationSec, MIN_CLIP_SEC, MAX_CLIP_SEC, MIN_CLIP_SEC)));
    const offsetSec = round3(clampNumber(raw.offsetSec, 0, Math.max(0, sourceDuration - MIN_CLIP_SEC), 0));
    const maxDuration = Math.max(MIN_CLIP_SEC, sourceDuration - offsetSec);
    const durationSec = round3(clampNumber(raw.durationSec, MIN_CLIP_SEC, maxDuration, maxDuration));
    const maxFade = Math.floor((durationSec / 2) * 1000) / 1000;
    const fadeInSec = round3(clampNumber(raw.fadeInSec, 0, maxFade, 0));
    const fadeOutSec = round3(clampNumber(raw.fadeOutSec, 0, maxFade, 0));
    const name = typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, MAX_NAME_LENGTH)
      : ('音频轨 ' + (index + 1));
    const out = {
      id: id,
      name: name,
      kind: kind,
      source: source,
      blobKey: typeof raw.blobKey === 'string' ? raw.blobKey : '',
      mimeType: typeof raw.mimeType === 'string' ? raw.mimeType : '',
      fileName: typeof raw.fileName === 'string' ? raw.fileName.slice(0, 120) : '',
      sourceDurationSec: sourceDuration,
      offsetSec: offsetSec,
      durationSec: durationSec,
      startBar: Math.round(clampNumber(raw.startBar, 0, bars - 1, 0)),
      startStep: Math.round(clampNumber(raw.startStep, 0, 7, 0)),
      fadeInSec: fadeInSec,
      fadeOutSec: fadeOutSec,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
    };
    return out;
  }

  function normalizeAudioTracks(audioTracks, barsValue) {
    const bars = clampBars(barsValue);
    const source = Array.isArray(audioTracks) ? audioTracks : [];
    const out = [];
    const used = {};
    source.slice(0, MAX_AUDIO_TRACKS).forEach(function (raw, index) {
      const item = normalizeTrack(raw, index, bars);
      if (!item) return;
      let id = item.id;
      let suffix = 2;
      while (used[id]) {
        id = item.id + '-' + suffix;
        suffix += 1;
      }
      item.id = id;
      used[id] = true;
      out.push(item);
    });
    return out;
  }

  function nextTrackId(list) {
    const used = {};
    (list || []).forEach(function (track) { if (track && track.id) used[track.id] = true; });
    let n = (list || []).length + 1;
    while (used['audio-' + n]) n += 1;
    return 'audio-' + n;
  }

  function addAudioTrack(audioTracks, patch, barsValue) {
    const bars = clampBars(barsValue);
    const current = normalizeAudioTracks(audioTracks, bars);
    if (current.length >= MAX_AUDIO_TRACKS) {
      return { changed: false, reason: '音频轨最多 ' + MAX_AUDIO_TRACKS + ' 条', audioTracks: current, track: null };
    }
    const p = patch && typeof patch === 'object' ? patch : {};
    const rawSource = Number(p.sourceDurationSec);
    const rawDuration = Number(p.durationSec);
    const rawLength = isFinite(rawSource) && rawSource > 0
      ? rawSource
      : (isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0);
    if (!(rawLength >= MIN_CLIP_SEC)) {
      return { changed: false, reason: '音频时长无效', audioTracks: current, track: null };
    }
    const sourceDuration = round3(clampNumber(rawLength, MIN_CLIP_SEC, MAX_CLIP_SEC, MIN_CLIP_SEC));
    const offsetSec = round3(clampNumber(p.offsetSec, 0, Math.max(0, sourceDuration - MIN_CLIP_SEC), 0));
    const maxDuration = Math.max(MIN_CLIP_SEC, sourceDuration - offsetSec);
    const durationSec = round3(clampNumber(p.durationSec, MIN_CLIP_SEC, maxDuration, maxDuration));
    const track = normalizeTrack({
      id: p.id ? String(p.id) : nextTrackId(current),
      name: p.name || ('音频轨 ' + (current.length + 1)),
      kind: p.kind || 'vocal',
      source: p.source || 'recording',
      blobKey: p.blobKey || '',
      mimeType: p.mimeType || '',
      fileName: p.fileName || '',
      sourceDurationSec: sourceDuration,
      offsetSec: offsetSec,
      durationSec: durationSec,
      startBar: p.startBar !== undefined ? p.startBar : 0,
      startStep: p.startStep !== undefined ? p.startStep : 0,
      fadeInSec: p.fadeInSec || 0,
      fadeOutSec: p.fadeOutSec || 0,
      createdAt: p.createdAt || new Date().toISOString()
    }, current.length, bars);
    current.push(track);
    current.sort(function (a, b) {
      return a.startBar - b.startBar || a.id.localeCompare(b.id);
    });
    return { changed: true, audioTracks: current, track: track };
  }

  function updateAudioTrack(audioTracks, trackId, patch, barsValue) {
    const bars = clampBars(barsValue);
    const current = normalizeAudioTracks(audioTracks, bars);
    const target = current.filter(function (track) { return track.id === trackId; })[0];
    if (!target) {
      return { changed: false, reason: '音频轨不存在', audioTracks: current, track: null };
    }
    const before = JSON.parse(JSON.stringify(target));
    const p = patch && typeof patch === 'object' ? patch : {};
    ALLOWED_FIELDS.forEach(function (field) {
      if (p[field] !== undefined && field !== 'id') target[field] = p[field];
    });
    if (p.startBar !== undefined) target.startBar = p.startBar;
    if (p.startStep !== undefined) target.startStep = p.startStep;
    if (p.offsetSec !== undefined) target.offsetSec = p.offsetSec;
    if (p.sourceDurationSec !== undefined) target.sourceDurationSec = p.sourceDurationSec;
    // 统一走 normalize 做范围夹取
    const normalized = normalizeTrack(Object.assign({}, target, {
      id: target.id,
      name: p.name !== undefined ? p.name : target.name,
      kind: p.kind !== undefined ? p.kind : target.kind,
      source: p.source !== undefined ? p.source : target.source,
      blobKey: p.blobKey !== undefined ? p.blobKey : target.blobKey,
      mimeType: p.mimeType !== undefined ? p.mimeType : target.mimeType,
      fileName: p.fileName !== undefined ? p.fileName : target.fileName,
      createdAt: target.createdAt
    }), 0, bars);
    // 若改了 offset 未明确改 duration，则把 duration 夹到剩余长度（normalizeTrack 已处理）
    normalized.id = target.id;
    normalized.createdAt = target.createdAt || normalized.createdAt;
    const index = current.indexOf(target);
    current[index] = normalized;
    current.sort(function (a, b) {
      return a.startBar - b.startBar || a.id.localeCompare(b.id);
    });
    return {
      changed: JSON.stringify(before) !== JSON.stringify(normalized),
      audioTracks: current,
      track: normalized,
      before: before,
      after: JSON.parse(JSON.stringify(normalized))
    };
  }

  function removeAudioTrack(audioTracks, trackId, barsValue) {
    const bars = clampBars(barsValue);
    const current = normalizeAudioTracks(audioTracks, bars);
    const removed = current.filter(function (track) { return track.id === trackId; })[0] || null;
    const next = current.filter(function (track) { return track.id !== trackId; });
    return { changed: next.length !== current.length, audioTracks: next, removed: removed };
  }

  function barSeconds(tempo) {
    const bpm = clampNumber(tempo, 30, 240, 72);
    return (4 * 60) / bpm;
  }

  // 把音频轨裁剪到指定小节范围（全曲 / 乐段 / 单小节），输出相对该范围起点的播放片段
  function clipsForConfig(audioTracks, options) {
    const opts = options || {};
    const tempo = clampNumber(opts.tempo, 30, 240, 72);
    const rangeStartBar = Math.max(0, Math.round(Number(opts.rangeStartBar) || 0));
    const rangeBars = Math.max(1, Math.round(Number(opts.rangeBars) || 8));
    const barSec = barSeconds(tempo);
    const rangeStartSec = rangeStartBar * barSec;
    const rangeEndSec = (rangeStartBar + rangeBars) * barSec;
    const tracks = normalizeAudioTracks(audioTracks, 64);
    const audible = typeof opts.isTrackAudible === 'function' ? opts.isTrackAudible : function () { return true; };
    const clips = [];
    tracks.forEach(function (track) {
      if (!audible(track.id)) return;
      const startSteps = track.startBar * 8 + track.startStep;
      const clipStart = (startSteps / 8) * barSec;
      const clipEnd = clipStart + track.durationSec;
      const overlapStart = Math.max(clipStart, rangeStartSec);
      const overlapEnd = Math.min(clipEnd, rangeEndSec);
      if (overlapEnd - overlapStart < MIN_CLIP_SEC) return;

      // 支持按小节/乐段启用开关（如副歌才打开某条音频轨）：把交集按小节切成连续可用段
      const segments = [];
      if (typeof opts.isBarTrackEnabled === 'function') {
        let cursor = overlapStart;
        let current = null;
        let guard = 0;
        while (cursor < overlapEnd - 1e-6 && guard < 1024) {
          guard += 1;
          const bar = Math.floor((cursor + 1e-6) / barSec);
          const barEnd = Math.min(overlapEnd, (bar + 1) * barSec);
          if (barEnd <= cursor + 1e-6) {
            cursor = Math.min(overlapEnd, (bar + 1) * barSec);
            continue;
          }
          if (opts.isBarTrackEnabled(bar, track.id)) {
            if (current) {
              current.end = barEnd;
            } else {
              current = { start: cursor, end: barEnd };
            }
          } else if (current) {
            segments.push(current);
            current = null;
          }
          cursor = barEnd;
        }
        if (current) segments.push(current);
      } else {
        segments.push({ start: overlapStart, end: overlapEnd });
      }

      segments.forEach(function (segment) {
        if (segment.end - segment.start < MIN_CLIP_SEC) return;
        const durationSec = round3(segment.end - segment.start);
        const clippedStart = segment.start > clipStart + 1e-6;
        const clippedEnd = segment.end < clipEnd - 1e-6;
        const fadeInSec = clippedStart ? 0 : round3(clampNumber(track.fadeInSec, 0, durationSec / 2, 0));
        const fadeOutSec = clippedEnd ? 0 : round3(clampNumber(track.fadeOutSec, 0, durationSec / 2, 0));
        clips.push({
          trackId: track.id,
          name: track.name,
          kind: track.kind,
          blobKey: track.blobKey,
          startBar: track.startBar,
          startStep: track.startStep,
          startSec: round3(segment.start - rangeStartSec),
          sourceOffsetSec: round3(track.offsetSec + (segment.start - clipStart)),
          durationSec: durationSec,
          fadeInSec: fadeInSec,
          fadeOutSec: fadeOutSec
        });
      });
    });
    clips.sort(function (a, b) { return a.startSec - b.startSec || a.trackId.localeCompare(b.trackId); });
    return clips;
  }

  function trackSpanBars(track, tempo) {
    const barsVal = clampNumber(track && track.startBar, 0, 64, 0);
    const startBar = Math.round(barsVal);
    const startStep = Math.round(clampNumber(track && track.startStep, 0, 7, 0));
    const barSec = barSeconds(tempo);
    const offsetInsideBar = (startStep / 8) * barSec;
    const barsOccupied = Math.max(1, Math.ceil((offsetInsideBar + ((Number(track && track.durationSec) || 0)) - 0.001) / barSec));
    return { startBar: startBar, startStep: startStep, endBar: startBar + barsOccupied - 1, barsOccupied: barsOccupied };
  }

  function formatSeconds(value) {
    const n = Math.max(0, Number(value) || 0);
    return (Math.round(n * 100) / 100) + ' 秒';
  }

  // 版本对比：音频轨元数据差异摘要
  function diffAudioTracks(current, old) {
    const cur = normalizeAudioTracks(current, 64);
    const prev = normalizeAudioTracks(old, 64);
    const curMap = {};
    const prevMap = {};
    cur.forEach(function (track) { curMap[track.id] = track; });
    prev.forEach(function (track) { prevMap[track.id] = track; });
    const changes = [];
    cur.forEach(function (track) {
      if (!prevMap[track.id]) {
        changes.push({ trackId: track.id, name: track.name, type: 'added' });
        return;
      }
      const before = prevMap[track.id];
      const fields = [];
      ['name', 'kind', 'startBar', 'startStep', 'offsetSec', 'durationSec', 'fadeInSec', 'fadeOutSec', 'blobKey'].forEach(function (field) {
        if (before[field] !== track[field]) fields.push(field);
      });
      if (fields.length) {
        changes.push({ trackId: track.id, name: track.name, type: 'modified', fields: fields });
      }
    });
    prev.forEach(function (track) {
      if (!curMap[track.id]) {
        changes.push({ trackId: track.id, name: track.name, type: 'removed' });
      }
    });
    const parts = changes.map(function (change) {
      if (change.type === 'added') return '新增「' + change.name + '」';
      if (change.type === 'removed') return '删除「' + change.name + '」';
      const names = {
        name: '名称', kind: '类型', startBar: '起始小节', startStep: '小节内位置', offsetSec: '裁剪起点',
        durationSec: '时长', fadeInSec: '淡入', fadeOutSec: '淡出', blobKey: '音频源'
      };
      return '修改「' + change.name + '」' + change.fields.map(function (f) { return names[f] || f; }).join('/');
    });
    return {
      changed: changes.length > 0,
      changes: changes,
      summary: parts.join('；')
    };
  }

  return {
    MAX_AUDIO_TRACKS: MAX_AUDIO_TRACKS,
    MAX_NAME_LENGTH: MAX_NAME_LENGTH,
    MIN_CLIP_SEC: MIN_CLIP_SEC,
    MAX_CLIP_SEC: MAX_CLIP_SEC,
    KINDS: KINDS,
    KIND_LABELS: KIND_LABELS,
    normalizeAudioTracks: normalizeAudioTracks,
    addAudioTrack: addAudioTrack,
    updateAudioTrack: updateAudioTrack,
    removeAudioTrack: removeAudioTrack,
    barSeconds: barSeconds,
    clipsForConfig: clipsForConfig,
    trackSpanBars: trackSpanBars,
    diffAudioTracks: diffAudioTracks,
    kindLabel: kindLabel,
    formatSeconds: formatSeconds
  };
});
