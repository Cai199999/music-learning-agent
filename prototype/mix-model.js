/*
 * 配器层次与轨道基础参数（Phase A / A3）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - 工程级轨道参数 mix.tracks.<track>：gain / pan / mute / solo
 *   - 乐段级乐器启用 sections[].tracks.<track>（前 4 小节留骨架、后 4 小节加鼓等）
 *   - buildBarTracks 把乐段启用与 Mute/Solo 合并成逐小节播放/导出开关
 *   - diffMix 供版本对比输出可追溯摘要
 * 不直接读写 DOM；所有阈值/默认值集中在此，避免散落魔法数。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MixModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TRACKS = ['melody', 'chords', 'bass', 'drums'];
  const TRACK_LABELS = {
    melody: '主旋律',
    chords: '和弦',
    bass: '贝斯',
    drums: '鼓组'
  };
  const DEFAULT_TRACK_MIX = { gain: 1, pan: 0, mute: false, solo: false };
  const LIMITS = {
    gainMin: 0,
    gainMax: 1.5,
    panMin: -1,
    panMax: 1
  };

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function normalizeTrackMix(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      gain: round2(clampNumber(source.gain, LIMITS.gainMin, LIMITS.gainMax, DEFAULT_TRACK_MIX.gain)),
      pan: round2(clampNumber(source.pan, LIMITS.panMin, LIMITS.panMax, DEFAULT_TRACK_MIX.pan)),
      mute: !!source.mute,
      solo: !!source.solo
    };
  }

  function createDefaultMix() {
    const tracks = {};
    TRACKS.forEach(function (track) {
      tracks[track] = Object.assign({}, DEFAULT_TRACK_MIX);
    });
    return { tracks: tracks, master: { gain: 1 } };
  }

  function normalizeMix(mix) {
    const source = mix && typeof mix === 'object' ? mix : {};
    const rawTracks = source.tracks && typeof source.tracks === 'object' ? source.tracks : {};
    const out = createDefaultMix();
    TRACKS.forEach(function (track) {
      out.tracks[track] = normalizeTrackMix(rawTracks[track]);
    });
    const rawMaster = source.master && typeof source.master === 'object' ? source.master : {};
    out.master.gain = round2(clampNumber(rawMaster.gain, 0, 1.5, 1));
    return out;
  }

  function normalizeSectionTracks(tracks) {
    const source = tracks && typeof tracks === 'object' ? tracks : {};
    const out = {};
    TRACKS.forEach(function (track) {
      out[track] = source[track] === undefined ? true : !!source[track];
    });
    return out;
  }

  // 兼容旧工程：补齐 mix 与每个乐段的 tracks
  function ensureProjectMix(project) {
    if (!project || typeof project !== 'object') return project;
    project.mix = normalizeMix(project.mix);
    if (Array.isArray(project.sections)) {
      project.sections.forEach(function (section) {
        if (!section || typeof section !== 'object') return;
        section.tracks = normalizeSectionTracks(section.tracks);
      });
    }
    return project;
  }

  // 任一轨 Solo 时，未 Solo 的轨静音；否则按各自 Mute
  function anySolo(mix) {
    const safe = normalizeMix(mix);
    return TRACKS.some(function (track) { return safe.tracks[track].solo; });
  }

  function isTrackAudible(mix, track) {
    if (TRACKS.indexOf(track) === -1) return false;
    const safe = normalizeMix(mix);
    const item = safe.tracks[track];
    if (item.mute) return false;
    if (anySolo(safe)) return item.solo;
    return true;
  }

  function getTrackMix(mix, track) {
    return normalizeMix(mix).tracks[track] || Object.assign({}, DEFAULT_TRACK_MIX);
  }

  function setProjectTrackMix(project, track, patch) {
    if (!project || TRACKS.indexOf(track) === -1) {
      return { changed: false, reason: '未知轨道', track: track, before: null, after: null, mix: null };
    }
    ensureProjectMix(project);
    const before = Object.assign({}, project.mix.tracks[track]);
    const p = patch && typeof patch === 'object' ? patch : {};
    const merged = Object.assign({}, before);
    if (p.gain !== undefined) merged.gain = p.gain;
    if (p.pan !== undefined) merged.pan = p.pan;
    if (p.mute !== undefined) merged.mute = !!p.mute;
    if (p.solo !== undefined) merged.solo = !!p.solo;
    const after = normalizeTrackMix(merged);
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    project.mix.tracks[track] = after;
    if (changed) project.updatedAt = new Date().toISOString();
    return {
      changed: changed,
      track: track,
      before: before,
      after: Object.assign({}, after),
      mix: normalizeMix(project.mix)
    };
  }

  function setProjectSectionTrack(project, sectionIndex, track, enabled) {
    if (!project || TRACKS.indexOf(track) === -1) {
      return { changed: false, reason: '未知轨道' };
    }
    ensureProjectMix(project);
    const idx = Math.round(Number(sectionIndex));
    if (!isFinite(idx) || idx < 0 || idx >= project.sections.length) {
      return { changed: false, reason: '乐段不存在' };
    }
    const section = project.sections[idx];
    const before = section.tracks[track] !== false;
    const after = !!enabled;
    const changed = before !== after;
    section.tracks[track] = after;
    if (changed) project.updatedAt = new Date().toISOString();
    return {
      changed: changed,
      index: idx,
      sectionId: section.id,
      track: track,
      before: before,
      after: after,
      tracks: Object.assign({}, section.tracks)
    };
  }

  function buildBarTracks(sections, mix, barsValue) {
    const bars = Math.max(1, Math.min(64, Math.round(Number(barsValue) || 8)));
    const safeMix = normalizeMix(mix);
    const list = Array.isArray(sections) ? sections : [];
    const out = [];
    for (let bar = 0; bar < bars; bar += 1) {
      let section = null;
      for (let i = 0; i < list.length; i += 1) {
        const sec = list[i];
        if (!sec) continue;
        const start = Math.round(Number(sec.startBar) || 0);
        const len = Math.max(1, Math.round(Number(sec.bars) || 1));
        if (bar >= start && bar < start + len) {
          section = sec;
          break;
        }
      }
      const row = {};
      TRACKS.forEach(function (track) {
        const sectionEnabled = !section || !section.tracks || section.tracks[track] !== false;
        row[track] = sectionEnabled && isTrackAudible(safeMix, track);
      });
      out.push(row);
    }
    return out;
  }

  function diffMix(current, old) {
    const cur = normalizeMix(current);
    const prev = normalizeMix(old);
    const changes = [];
    TRACKS.forEach(function (track) {
      ['gain', 'pan', 'mute', 'solo'].forEach(function (field) {
        if (cur.tracks[track][field] !== prev.tracks[track][field]) {
          changes.push({
            track: track,
            field: field,
            from: prev.tracks[track][field],
            to: cur.tracks[track][field]
          });
        }
      });
    });
    const parts = changes.map(function (change) {
      const label = TRACK_LABELS[change.track] || change.track;
      if (change.field === 'gain') {
        return label + ' 音量 ' + Math.round(change.from * 100) + '% → ' + Math.round(change.to * 100) + '%';
      }
      if (change.field === 'pan') {
        return label + ' 声像 ' + formatPanLabel(change.from) + ' → ' + formatPanLabel(change.to);
      }
      if (change.field === 'mute') {
        return label + (change.to ? ' 静音' : ' 取消静音');
      }
      return label + (change.to ? ' 独奏' : ' 取消独奏');
    });
    return {
      changed: changes.length > 0,
      changes: changes,
      summary: parts.join('；')
    };
  }

  function diffSectionTracks(currentSections, oldSections) {
    const cur = Array.isArray(currentSections) ? currentSections : [];
    const prev = Array.isArray(oldSections) ? oldSections : [];
    const count = Math.max(cur.length, prev.length);
    const changes = [];
    for (let i = 0; i < count; i += 1) {
      const c = cur[i];
      const o = prev[i];
      if (!c || !o) continue;
      const ct = normalizeSectionTracks(c.tracks);
      const ot = normalizeSectionTracks(o.tracks);
      TRACKS.forEach(function (track) {
        if (ct[track] !== ot[track]) {
          changes.push({
            sectionIndex: i,
            sectionId: c.id || o.id || null,
            sectionName: c.name || o.name || ('乐段 ' + (i + 1)),
            track: track,
            from: ot[track],
            to: ct[track]
          });
        }
      });
    }
    const parts = changes.map(function (change) {
      const label = TRACK_LABELS[change.track] || change.track;
      return '「' + change.sectionName + '」' + label + (change.to ? ' 开启' : ' 关闭');
    });
    return {
      changed: changes.length > 0,
      changes: changes,
      summary: parts.join('；')
    };
  }

  function formatPanLabel(value) {
    const pan = clampNumber(value, LIMITS.panMin, LIMITS.panMax, 0);
    if (pan === 0) return '居中';
    const pct = Math.round(Math.abs(pan) * 100);
    return pan < 0 ? '左 ' + pct + '%' : '右 ' + pct + '%';
  }

  function formatGainLabel(value) {
    const gain = clampNumber(value, LIMITS.gainMin, LIMITS.gainMax, 1);
    return Math.round(gain * 100) + '%';
  }

  return {
    TRACKS: TRACKS,
    TRACK_LABELS: TRACK_LABELS,
    DEFAULT_TRACK_MIX: DEFAULT_TRACK_MIX,
    LIMITS: LIMITS,
    normalizeTrackMix: normalizeTrackMix,
    createDefaultMix: createDefaultMix,
    normalizeMix: normalizeMix,
    normalizeSectionTracks: normalizeSectionTracks,
    ensureProjectMix: ensureProjectMix,
    isTrackAudible: isTrackAudible,
    getTrackMix: getTrackMix,
    setProjectTrackMix: setProjectTrackMix,
    setProjectSectionTrack: setProjectSectionTrack,
    buildBarTracks: buildBarTracks,
    diffMix: diffMix,
    diffSectionTracks: diffSectionTracks,
    formatPanLabel: formatPanLabel,
    formatGainLabel: formatGainLabel
  };
});
