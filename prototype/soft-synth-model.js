/*
 * 内置软音源轨模型（轻量，无插件体系）
 * ------------------------------------------------------------
 * 用户点“＋ 添加音轨”时可以选择内置软音源 + 轻量音型，添加一条“软音源轨”：
 *   - instrument：复用 journey-audio.js 已有的合成器音色预设（钢琴/电钢/吉他/弦乐/铺底/风琴/贝斯…）
 *   - pattern：长音铺底 / 柱式和弦 / 八分分解 / 根音脉冲（跟随工程和弦进行生成伴奏声部）
 * 纯逻辑、可脱离 DOM 单测；不生成音频、不需要音频文件/插件加载。
 * 混音参数复用 mix-model 通道（mix.tracks[trackId]），乐段开关复用 sections[].tracks[trackId]。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SoftSynthModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_SYNTH_TRACKS = 6;
  const MAX_NAME_LENGTH = 24;
  const OCTAVE_MIN = -2;
  const OCTAVE_MAX = 2;

  const INSTRUMENTS = [
    { id: 'piano', label: '钢琴' },
    { id: 'electricPiano', label: '电钢琴' },
    { id: 'guitar', label: '吉他' },
    { id: 'distortionGuitar', label: '失真吉他' },
    { id: 'strings', label: '弦乐' },
    { id: 'pad', label: '铺底' },
    { id: 'organ', label: '风琴' },
    { id: 'synth', label: '合成主音' },
    { id: 'bass', label: '贝斯' },
    { id: 'synthBass', label: '合成贝斯' },
    { id: 'pickedBass', label: '拨弦贝斯' }
  ];
  const INSTRUMENT_IDS = INSTRUMENTS.map(function (item) { return item.id; });

  const PATTERNS = [
    { id: 'sustain', label: '长音铺底' },
    { id: 'block', label: '柱式和弦' },
    { id: 'arp', label: '八分分解' },
    { id: 'bassPulse', label: '根音脉冲' }
  ];
  const PATTERN_IDS = PATTERNS.map(function (item) { return item.id; });

  // 常用一键软音源组合（UI 快捷添加用）
  const PRESETS = [
    { id: 'pianoBlock', name: '钢琴和弦', instrument: 'piano', pattern: 'block', octaveOffset: 0 },
    { id: 'epianoArp', name: '电钢分解', instrument: 'electricPiano', pattern: 'arp', octaveOffset: 0 },
    { id: 'stringsSustain', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 },
    { id: 'synthLead', name: '合成分解', instrument: 'synth', pattern: 'arp', octaveOffset: 1 },
    { id: 'bassPulse', name: '贝斯脉冲', instrument: 'bass', pattern: 'bassPulse', octaveOffset: 0 }
  ];

  function clampInt(value, min, max, fallback) {
    const n = Math.round(Number(value));
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function labelOf(list, id) {
    const found = list.filter(function (item) { return item.id === id; })[0];
    return found ? found.label : id;
  }

  function instrumentLabel(id) {
    return labelOf(INSTRUMENTS, id);
  }

  function patternLabel(id) {
    return labelOf(PATTERNS, id);
  }

  function normalizeSynthTrack(raw, index) {
    if (!raw || typeof raw !== 'object') return null;
    const id = raw.id ? String(raw.id).slice(0, 40) : ('synth-' + (index + 1));
    const name = typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, MAX_NAME_LENGTH)
      : ('软音源 ' + (index + 1));
    const instrument = INSTRUMENT_IDS.indexOf(raw.instrument) !== -1 ? raw.instrument : 'piano';
    const pattern = PATTERN_IDS.indexOf(raw.pattern) !== -1 ? raw.pattern : 'sustain';
    const octaveOffset = clampInt(raw.octaveOffset, OCTAVE_MIN, OCTAVE_MAX, 0);
    return {
      id: id,
      name: name,
      instrument: instrument,
      pattern: pattern,
      octaveOffset: octaveOffset,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
    };
  }

  function normalizeSynthTracks(synthTracks) {
    const source = Array.isArray(synthTracks) ? synthTracks : [];
    const out = [];
    const used = {};
    source.slice(0, MAX_SYNTH_TRACKS).forEach(function (raw, index) {
      const item = normalizeSynthTrack(raw, index);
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
    (list || []).forEach(function (item) { if (item && item.id) used[item.id] = true; });
    let n = (list || []).length + 1;
    while (used['synth-' + n]) n += 1;
    return 'synth-' + n;
  }

  function addSynthTrack(synthTracks, patch) {
    const current = normalizeSynthTracks(synthTracks);
    if (current.length >= MAX_SYNTH_TRACKS) {
      return { changed: false, reason: '软音源轨最多 ' + MAX_SYNTH_TRACKS + ' 条', synthTracks: current, track: null };
    }
    const p = patch && typeof patch === 'object' ? patch : {};
    const track = normalizeSynthTrack({
      id: p.id ? String(p.id) : nextTrackId(current),
      name: p.name || ('软音源 ' + (current.length + 1)),
      instrument: p.instrument,
      pattern: p.pattern,
      octaveOffset: p.octaveOffset,
      createdAt: p.createdAt || new Date().toISOString()
    }, current.length);
    current.push(track);
    return { changed: true, synthTracks: current, track: track };
  }

  function updateSynthTrack(synthTracks, trackId, patch) {
    const current = normalizeSynthTracks(synthTracks);
    const target = current.filter(function (track) { return track.id === trackId; })[0];
    if (!target) return { changed: false, reason: '软音源轨不存在', synthTracks: current, track: null };
    const before = JSON.parse(JSON.stringify(target));
    const p = patch && typeof patch === 'object' ? patch : {};
    if (p.name !== undefined) target.name = p.name;
    if (p.instrument !== undefined) target.instrument = p.instrument;
    if (p.pattern !== undefined) target.pattern = p.pattern;
    if (p.octaveOffset !== undefined) target.octaveOffset = p.octaveOffset;
    const normalized = normalizeSynthTrack(target, 0);
    normalized.id = target.id;
    normalized.createdAt = target.createdAt || normalized.createdAt;
    const index = current.indexOf(target);
    current[index] = normalized;
    return {
      changed: JSON.stringify(before) !== JSON.stringify(normalized),
      synthTracks: current,
      track: normalized,
      before: before,
      after: JSON.parse(JSON.stringify(normalized))
    };
  }

  function removeSynthTrack(synthTracks, trackId) {
    const current = normalizeSynthTracks(synthTracks);
    const removed = current.filter(function (track) { return track.id === trackId; })[0] || null;
    const next = current.filter(function (track) { return track.id !== trackId; });
    return { changed: next.length !== current.length, synthTracks: next, removed: removed };
  }

  // 根据工程和弦 + 音型生成 8 小节音符事件 [{bar, step, pitch, len}]（len 单位：八分格）
  function buildSynthEvents(track, project, chordMap) {
    if (!track || !project || !chordMap) return [];
    const bars = Math.max(1, Math.min(64, Math.round(Number(project.bars) || 8)));
    const chords = project && project.tracks && Array.isArray(project.tracks.chords) ? project.tracks.chords : [];
    const octaveOffset = clampInt(track.octaveOffset, OCTAVE_MIN, OCTAVE_MAX, 0);
    const octaveShift = octaveOffset * 12;
    const events = [];
    for (let bar = 0; bar < bars; bar += 1) {
      const chord = chordMap[chords[bar]];
      if (!chord || !Array.isArray(chord.intervals) || !chord.intervals.length) continue;
      const root = Number(chord.root) + octaveShift;
      if (track.pattern === 'sustain') {
        chord.intervals.forEach(function (interval) {
          events.push({ bar: bar, step: 0, pitch: root + interval, len: 8 });
        });
      } else if (track.pattern === 'block') {
        [0, 4].forEach(function (step) {
          chord.intervals.forEach(function (interval) {
            events.push({ bar: bar, step: step, pitch: root + interval, len: 3 });
          });
        });
      } else if (track.pattern === 'arp') {
        const tones = chord.intervals.slice();
        tones.push(12);
        const order = [0, 1, 2, 3, 2, 1, 0, 1];
        for (let step = 0; step < 8; step += 1) {
          const toneIndex = order[step] % tones.length;
          const pitch = Math.max(24, Math.min(96, root + tones[toneIndex]));
          events.push({ bar: bar, step: step, pitch: pitch, len: 1 });
        }
      } else if (track.pattern === 'bassPulse') {
        const bassPitch = Math.max(24, Math.min(72, root));
        [0, 4].forEach(function (step) {
          events.push({ bar: bar, step: step, pitch: bassPitch, len: 2 });
        });
      }
    }
    return events;
  }

  function diffSynthTracks(current, old) {
    const cur = normalizeSynthTracks(current);
    const prev = normalizeSynthTracks(old);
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
      ['name', 'instrument', 'pattern', 'octaveOffset'].forEach(function (field) {
        if (before[field] !== track[field]) fields.push(field);
      });
      if (fields.length) changes.push({ trackId: track.id, name: track.name, type: 'modified', fields: fields });
    });
    prev.forEach(function (track) {
      if (!curMap[track.id]) changes.push({ trackId: track.id, name: track.name, type: 'removed' });
    });
    const parts = changes.map(function (change) {
      if (change.type === 'added') {
        const added = curMap[change.trackId];
        return '新增软音源「' + added.name + '」(' + instrumentLabel(added.instrument) + ' · ' + patternLabel(added.pattern) + ')';
      }
      if (change.type === 'removed') return '删除软音源「' + change.name + '」';
      const names = { name: '名称', instrument: '音色', pattern: '音型', octaveOffset: '八度' };
      return '修改软音源「' + change.name + '」' + change.fields.map(function (f) { return names[f] || f; }).join('/');
    });
    return { changed: changes.length > 0, changes: changes, summary: parts.join('；') };
  }

  return {
    MAX_SYNTH_TRACKS: MAX_SYNTH_TRACKS,
    MAX_NAME_LENGTH: MAX_NAME_LENGTH,
    OCTAVE_MIN: OCTAVE_MIN,
    OCTAVE_MAX: OCTAVE_MAX,
    INSTRUMENTS: INSTRUMENTS,
    PATTERNS: PATTERNS,
    PRESETS: PRESETS,
    instrumentLabel: instrumentLabel,
    patternLabel: patternLabel,
    normalizeSynthTracks: normalizeSynthTracks,
    addSynthTrack: addSynthTrack,
    updateSynthTrack: updateSynthTrack,
    removeSynthTrack: removeSynthTrack,
    buildSynthEvents: buildSynthEvents,
    diffSynthTracks: diffSynthTracks
  };
});
