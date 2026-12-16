/*
 * 配器层次与混音参数模型（Phase A / A3 起步，Phase B / B2 扩展）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - 工程级轨道参数 mix.tracks.<track>：
 *       gain / pan / mute / solo / eq{low,mid,high} / comp{enabled,threshold,ratio}
 *       / reverbSend / delaySend
 *   - 乐段级乐器启用 sections[].tracks.<track>
 *   - 基础四轨（melody/chords/bass/drums）+ 动态音频轨通道（audioTracks[].id）
 *   - buildBarTracks 把乐段启用与 Mute/Solo 合并成逐小节播放/导出开关
 *   - diffMix / diffSectionTracks 供版本对比输出可追溯摘要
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
  const DEFAULT_REVERB_SEND_BY_TRACK = {
    melody: 1,
    chords: 1,
    bass: 1,
    drums: 0
  };
  const DEFAULT_AUDIO_REVERB_SEND = 0.5;
  const DEFAULT_TRACK_MIX = {
    gain: 1,
    pan: 0,
    mute: false,
    solo: false,
    eq: { low: 0, mid: 0, high: 0 },
    comp: { enabled: false, threshold: -18, ratio: 3 },
    reverbSend: 0.5,
    delaySend: 0
  };
  const LIMITS = {
    gainMin: 0,
    gainMax: 1.5,
    panMin: -1,
    panMax: 1,
    eqMin: -12,
    eqMax: 12,
    compThresholdMin: -60,
    compThresholdMax: 0,
    compRatioMin: 1,
    compRatioMax: 20,
    sendMin: 0,
    sendMax: 1
  };

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function isBaseTrack(track) {
    return TRACKS.indexOf(track) !== -1;
  }

  function defaultTrackMix(track) {
    const reverbSend = DEFAULT_REVERB_SEND_BY_TRACK[track] !== undefined
      ? DEFAULT_REVERB_SEND_BY_TRACK[track]
      : DEFAULT_AUDIO_REVERB_SEND;
    return {
      gain: 1,
      pan: 0,
      mute: false,
      solo: false,
      eq: { low: 0, mid: 0, high: 0 },
      comp: { enabled: false, threshold: -18, ratio: 3 },
      reverbSend: reverbSend,
      delaySend: 0
    };
  }

  function normalizeEq(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      low: round2(clampNumber(source.low, LIMITS.eqMin, LIMITS.eqMax, 0)),
      mid: round2(clampNumber(source.mid, LIMITS.eqMin, LIMITS.eqMax, 0)),
      high: round2(clampNumber(source.high, LIMITS.eqMin, LIMITS.eqMax, 0))
    };
  }

  function normalizeComp(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      enabled: !!source.enabled,
      threshold: round2(clampNumber(source.threshold, LIMITS.compThresholdMin, LIMITS.compThresholdMax, -18)),
      ratio: round2(clampNumber(source.ratio, LIMITS.compRatioMin, LIMITS.compRatioMax, 3))
    };
  }

  function normalizeTrackMix(raw, track) {
    const fallback = defaultTrackMix(track);
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      gain: round2(clampNumber(source.gain, LIMITS.gainMin, LIMITS.gainMax, fallback.gain)),
      pan: round2(clampNumber(source.pan, LIMITS.panMin, LIMITS.panMax, fallback.pan)),
      mute: !!source.mute,
      solo: !!source.solo,
      eq: normalizeEq(source.eq),
      comp: normalizeComp(source.comp),
      reverbSend: round2(clampNumber(source.reverbSend, LIMITS.sendMin, LIMITS.sendMax, fallback.reverbSend)),
      delaySend: round2(clampNumber(source.delaySend, LIMITS.sendMin, LIMITS.sendMax, fallback.delaySend))
    };
  }

  function createDefaultMix() {
    const tracks = {};
    TRACKS.forEach(function (track) {
      tracks[track] = defaultTrackMix(track);
    });
    return { tracks: tracks, master: { gain: 1 } };
  }

  function normalizeMaster(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return { gain: round2(clampNumber(source.gain, 0, 1.5, 1)) };
  }

  // 保留现有全部通道（含动态音频轨），并补齐基础四轨与传入的额外轨 id
  function normalizeMix(mix, extraTrackIds) {
    const source = mix && typeof mix === 'object' ? mix : {};
    const rawTracks = source.tracks && typeof source.tracks === 'object' ? source.tracks : {};
    const out = createDefaultMix();
    const ids = {};
    TRACKS.forEach(function (track) { ids[track] = true; });
    (Array.isArray(extraTrackIds) ? extraTrackIds : []).forEach(function (id) {
      if (id) ids[id] = true;
    });
    Object.keys(rawTracks).forEach(function (id) { ids[id] = true; });
    Object.keys(ids).forEach(function (track) {
      out.tracks[track] = normalizeTrackMix(rawTracks[track], track);
    });
    out.master = normalizeMaster(source.master);
    return out;
  }

  // 严格同步通道列表：只保留基础四轨 + 当前音频轨（用于删除音频轨后清理孤立通道）
  function syncMixChannels(mix, extraTrackIds) {
    const source = mix && typeof mix === 'object' ? mix : {};
    const rawTracks = source.tracks && typeof source.tracks === 'object' ? source.tracks : {};
    const out = createDefaultMix();
    const ids = TRACKS.slice();
    (Array.isArray(extraTrackIds) ? extraTrackIds : []).forEach(function (id) {
      if (id && ids.indexOf(id) === -1) ids.push(id);
    });
    ids.forEach(function (id) {
      out.tracks[id] = normalizeTrackMix(rawTracks[id], id);
    });
    out.master = normalizeMaster(source.master);
    return out;
  }

  function normalizeSectionTracks(tracks, extraTrackIds) {
    const source = tracks && typeof tracks === 'object' ? tracks : {};
    const out = {};
    TRACKS.forEach(function (track) {
      out[track] = source[track] === undefined ? true : !!source[track];
    });
    // 传入 extraTrackIds 时严格按基础轨+当前音频轨生成（用于清理已删除音频轨的残留）；
    // 未传入时保留乐段 tracks 中已有的额外键（供版本对比/旧快照比较）
    if (Array.isArray(extraTrackIds)) {
      extraTrackIds.forEach(function (id) {
        if (!id || out[id] !== undefined) return;
        out[id] = source[id] === undefined ? true : !!source[id];
      });
    } else {
      Object.keys(source).forEach(function (id) {
        if (out[id] !== undefined) return;
        out[id] = source[id] === undefined ? true : !!source[id];
      });
    }
    return out;
  }

  // 兼容旧工程：补齐 mix、每个乐段的 tracks 与音频轨通道
  function ensureProjectMix(project) {
    if (!project || typeof project !== 'object') return project;
    const audioIds = Array.isArray(project.audioTracks)
      ? project.audioTracks.map(function (track) { return track && track.id; }).filter(Boolean)
      : [];
    const synthIds = Array.isArray(project.synthTracks)
      ? project.synthTracks.map(function (track) { return track && track.id; }).filter(Boolean)
      : [];
    const extraIds = audioIds.concat(synthIds);
    project.mix = syncMixChannels(project.mix, extraIds);
    if (Array.isArray(project.sections)) {
      project.sections.forEach(function (section) {
        if (!section || typeof section !== 'object') return;
        section.tracks = normalizeSectionTracks(section.tracks, extraIds);
      });
    }
    return project;
  }

  function allTrackIds(mix) {
    return Object.keys(normalizeMix(mix).tracks);
  }

  function anySolo(mix) {
    const safe = normalizeMix(mix);
    return Object.keys(safe.tracks).some(function (track) { return safe.tracks[track].solo; });
  }

  function isTrackAudible(mix, track) {
    const safe = normalizeMix(mix);
    if (!safe.tracks[track]) return false;
    const item = safe.tracks[track];
    if (item.mute) return false;
    if (anySolo(safe)) return item.solo;
    return true;
  }

  function getTrackMix(mix, track) {
    const safe = normalizeMix(mix);
    return safe.tracks[track] ? JSON.parse(JSON.stringify(safe.tracks[track])) : defaultTrackMix(track);
  }

  // 注册动态音频轨通道（如 addAudioTrack 后）
  function addMixChannel(mix, trackId) {
    const safe = normalizeMix(mix);
    if (!safe.tracks[trackId]) safe.tracks[trackId] = defaultTrackMix(trackId);
    return safe;
  }

  function setProjectMasterGain(project, gain) {
    if (!project) return { changed: false, reason: '工程不存在', before: null, after: null };
    ensureProjectMix(project);
    const before = normalizeMaster(project.mix.master).gain;
    const after = round2(clampNumber(gain, 0, 1.5, 1));
    const changed = before !== after;
    project.mix.master = Object.assign({}, project.mix.master, { gain: after });
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, before: before, after: after };
  }

  function setProjectTrackMix(project, track, patch) {
    if (!project) return { changed: false, reason: '工程不存在', track: track, before: null, after: null, mix: null };
    ensureProjectMix(project);
    if (!isBaseTrack(track) && !project.mix.tracks[track]) {
      return { changed: false, reason: '未知轨道', track: track, before: null, after: null, mix: null };
    }
    const before = JSON.parse(JSON.stringify(project.mix.tracks[track]));
    const p = patch && typeof patch === 'object' ? patch : {};
    const merged = JSON.parse(JSON.stringify(before));
    if (p.gain !== undefined) merged.gain = p.gain;
    if (p.pan !== undefined) merged.pan = p.pan;
    if (p.mute !== undefined) merged.mute = !!p.mute;
    if (p.solo !== undefined) merged.solo = !!p.solo;
    if (p.eq && typeof p.eq === 'object') {
      merged.eq = Object.assign({}, merged.eq, p.eq);
    }
    if (p.comp && typeof p.comp === 'object') {
      merged.comp = Object.assign({}, merged.comp, p.comp);
    }
    if (p.reverbSend !== undefined) merged.reverbSend = p.reverbSend;
    if (p.delaySend !== undefined) merged.delaySend = p.delaySend;
    const after = normalizeTrackMix(merged, track);
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    project.mix.tracks[track] = after;
    if (changed) project.updatedAt = new Date().toISOString();
    return {
      changed: changed,
      track: track,
      before: before,
      after: JSON.parse(JSON.stringify(after)),
      mix: normalizeMix(project.mix)
    };
  }

  function setProjectSectionTrack(project, sectionIndex, track, enabled) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectMix(project);
    if (!isBaseTrack(track) && !project.mix.tracks[track]) {
      return { changed: false, reason: '未知轨道' };
    }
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

  function buildBarTracks(sections, mix, barsValue, extraTrackIds) {
    const bars = Math.max(1, Math.min(64, Math.round(Number(barsValue) || 8)));
    const safeMix = normalizeMix(mix);
    const ids = TRACKS.slice();
    (Array.isArray(extraTrackIds) ? extraTrackIds : []).forEach(function (id) {
      if (id && ids.indexOf(id) === -1) ids.push(id);
    });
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
      ids.forEach(function (track) {
        const sectionEnabled = !section || !section.tracks || section.tracks[track] !== false;
        row[track] = sectionEnabled && isTrackAudible(safeMix, track);
      });
      out.push(row);
    }
    return out;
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

  function formatSendLabel(value) {
    const send = clampNumber(value, LIMITS.sendMin, LIMITS.sendMax, 0);
    return Math.round(send * 100) + '%';
  }

  function formatDbLabel(value) {
    const db = round2(clampNumber(value, -60, 12, 0));
    return (db > 0 ? '+' : '') + db + ' dB';
  }

  function mixTrackLabel(track, labels) {
    if (labels && labels[track]) return labels[track];
    if (TRACK_LABELS[track]) return TRACK_LABELS[track];
    return track;
  }

  function diffMix(current, old, labels) {
    const cur = normalizeMix(current);
    const prev = normalizeMix(old);
    const ids = {};
    Object.keys(cur.tracks).forEach(function (id) { ids[id] = true; });
    Object.keys(prev.tracks).forEach(function (id) { ids[id] = true; });
    const changes = [];
    if (cur.master.gain !== prev.master.gain) {
      changes.push({ track: 'master', field: 'master.gain', from: prev.master.gain, to: cur.master.gain });
    }
    Object.keys(ids).forEach(function (track) {
      const c = cur.tracks[track] || defaultTrackMix(track);
      const o = prev.tracks[track] || defaultTrackMix(track);
      const label = mixTrackLabel(track, labels);
      if (c.gain !== o.gain) {
        changes.push({ track: track, field: 'gain', from: o.gain, to: c.gain });
      }
      if (c.pan !== o.pan) {
        changes.push({ track: track, field: 'pan', from: o.pan, to: c.pan });
      }
      if (c.mute !== o.mute) {
        changes.push({ track: track, field: 'mute', from: o.mute, to: c.mute });
      }
      if (c.solo !== o.solo) {
        changes.push({ track: track, field: 'solo', from: o.solo, to: c.solo });
      }
      ['low', 'mid', 'high'].forEach(function (band) {
        if (c.eq[band] !== o.eq[band]) {
          changes.push({ track: track, field: 'eq.' + band, from: o.eq[band], to: c.eq[band] });
        }
      });
      if (c.comp.enabled !== o.comp.enabled) {
        changes.push({ track: track, field: 'comp.enabled', from: o.comp.enabled, to: c.comp.enabled });
      }
      if (c.comp.threshold !== o.comp.threshold) {
        changes.push({ track: track, field: 'comp.threshold', from: o.comp.threshold, to: c.comp.threshold });
      }
      if (c.comp.ratio !== o.comp.ratio) {
        changes.push({ track: track, field: 'comp.ratio', from: o.comp.ratio, to: c.comp.ratio });
      }
      if (c.reverbSend !== o.reverbSend) {
        changes.push({ track: track, field: 'reverbSend', from: o.reverbSend, to: c.reverbSend });
      }
      if (c.delaySend !== o.delaySend) {
        changes.push({ track: track, field: 'delaySend', from: o.delaySend, to: c.delaySend });
      }
    });
    const parts = changes.map(function (change) {
      if (change.field === 'master.gain') {
        return '总输出增益 ' + formatGainLabel(change.from) + ' → ' + formatGainLabel(change.to);
      }
      const label = mixTrackLabel(change.track, labels);
      if (change.field === 'gain') {
        return label + ' 音量 ' + formatGainLabel(change.from) + ' → ' + formatGainLabel(change.to);
      }
      if (change.field === 'pan') {
        return label + ' 声像 ' + formatPanLabel(change.from) + ' → ' + formatPanLabel(change.to);
      }
      if (change.field === 'mute') {
        return label + (change.to ? ' 静音' : ' 取消静音');
      }
      if (change.field === 'solo') {
        return label + (change.to ? ' 独奏' : ' 取消独奏');
      }
      if (change.field.indexOf('eq.') === 0) {
        const bandNames = { low: '低频', mid: '中频', high: '高频' };
        const band = change.field.slice(3);
        return label + ' EQ ' + (bandNames[band] || band) + ' ' + formatDbLabel(change.from) + ' → ' + formatDbLabel(change.to);
      }
      if (change.field === 'comp.enabled') {
        return label + ' 压缩' + (change.to ? ' 开启' : ' 关闭');
      }
      if (change.field === 'comp.threshold') {
        return label + ' 压缩阈值 ' + change.from + ' → ' + change.to + ' dB';
      }
      if (change.field === 'comp.ratio') {
        return label + ' 压缩比 ' + change.from + ':1 → ' + change.to + ':1';
      }
      if (change.field === 'reverbSend') {
        return label + ' 混响发送 ' + formatSendLabel(change.from) + ' → ' + formatSendLabel(change.to);
      }
      if (change.field === 'delaySend') {
        return label + ' 延迟发送 ' + formatSendLabel(change.from) + ' → ' + formatSendLabel(change.to);
      }
      return label + ' ' + change.field;
    });
    return {
      changed: changes.length > 0,
      changes: changes,
      summary: parts.join('；')
    };
  }

  function diffSectionTracks(currentSections, oldSections, labels) {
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
      const keys = [];
      Object.keys(ct).forEach(function (key) { if (keys.indexOf(key) === -1) keys.push(key); });
      Object.keys(ot).forEach(function (key) { if (keys.indexOf(key) === -1) keys.push(key); });
      keys.forEach(function (track) {
        const fromVal = ot[track] !== false;
        const toVal = ct[track] !== false;
        if (fromVal !== toVal) {
          changes.push({
            sectionIndex: i,
            sectionId: c.id || o.id || null,
            sectionName: c.name || o.name || ('乐段 ' + (i + 1)),
            track: track,
            from: fromVal,
            to: toVal
          });
        }
      });
    }
    const parts = changes.map(function (change) {
      const label = mixTrackLabel(change.track, labels);
      return '「' + change.sectionName + '」' + label + (change.to ? ' 开启' : ' 关闭');
    });
    return {
      changed: changes.length > 0,
      changes: changes,
      summary: parts.join('；')
    };
  }

  return {
    TRACKS: TRACKS,
    TRACK_LABELS: TRACK_LABELS,
    DEFAULT_REVERB_SEND_BY_TRACK: DEFAULT_REVERB_SEND_BY_TRACK,
    DEFAULT_AUDIO_REVERB_SEND: DEFAULT_AUDIO_REVERB_SEND,
    DEFAULT_TRACK_MIX: DEFAULT_TRACK_MIX,
    LIMITS: LIMITS,
    defaultTrackMix: defaultTrackMix,
    normalizeTrackMix: normalizeTrackMix,
    normalizeEq: normalizeEq,
    normalizeComp: normalizeComp,
    createDefaultMix: createDefaultMix,
    normalizeMix: normalizeMix,
    syncMixChannels: syncMixChannels,
    addMixChannel: addMixChannel,
    normalizeSectionTracks: normalizeSectionTracks,
    ensureProjectMix: ensureProjectMix,
    allTrackIds: allTrackIds,
    isTrackAudible: isTrackAudible,
    getTrackMix: getTrackMix,
    setProjectTrackMix: setProjectTrackMix,
    setProjectMasterGain: setProjectMasterGain,
    setProjectSectionTrack: setProjectSectionTrack,
    buildBarTracks: buildBarTracks,
    diffMix: diffMix,
    diffSectionTracks: diffSectionTracks,
    formatPanLabel: formatPanLabel,
    formatGainLabel: formatGainLabel,
    formatSendLabel: formatSendLabel,
    formatDbLabel: formatDbLabel,
    mixTrackLabel: mixTrackLabel
  };
});
