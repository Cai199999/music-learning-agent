/*
 * DAW 交接包说明文件（Phase C / C3）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：把工程当前状态整理为外部 DAW 可读的工程说明 JSON
 * （速度/调性/拍号/小节结构/和弦与贝斯/鼓组/歌词/配器开关/轨道参数/母带参数/
 *  音频轨元数据/分轨文件清单/MIDI 文件清单），不包含任何音频二进制。
 * 平台不绑定 DAW：重录音/混音/母带可在外部 DAW 完成后再导回平台做本地分析。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DawPackage = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORMAT = 'music-learning-daw-handoff';
  const VERSION = 1;

  function safeFilePart(value) {
    const text = String(value || '').trim().replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '');
    return text.slice(0, 48);
  }

  function buildDawPackageFileName(project, options) {
    const opts = options || {};
    const p = project || {};
    const title = safeFilePart(p.title) || 'expression-project';
    const stamp = opts.stamp ? '-' + safeFilePart(opts.stamp) : '';
    return title + '-daw-handoff' + stamp + '.json';
  }

  function buildProjectNotes(project, options) {
    const opts = options || {};
    const p = project && typeof project === 'object' ? project : {};
    const tracks = p.tracks && typeof p.tracks === 'object' ? p.tracks : {};
    const bars = Math.max(1, Math.round(Number(p.bars) || 8));
    const sections = Array.isArray(p.sections) ? p.sections.map(function (sec, index) {
      return {
        id: sec.id || ('sec-' + (index + 1)),
        name: sec.name || ('乐段 ' + (index + 1)),
        startBar: Math.round(Number(sec.startBar) || 0),
        bars: Math.max(1, Math.round(Number(sec.bars) || 1)),
        tracks: sec.tracks ? Object.assign({}, sec.tracks) : { melody: true, chords: true, bass: true, drums: true }
      };
    }) : [];
    const lyrics = p.lyrics && Array.isArray(p.lyrics.lines)
      ? p.lyrics.lines.map(function (line) {
        return {
          id: line.id || '',
          text: line.text || '',
          startBar: Math.round(Number(line.startBar) || 0),
          bars: Math.max(1, Math.round(Number(line.bars) || 1))
        };
      })
      : [];
    const mix = p.mix && typeof p.mix === 'object'
      ? JSON.parse(JSON.stringify(p.mix))
      : null;
    const mastering = p.mastering && typeof p.mastering === 'object'
      ? JSON.parse(JSON.stringify(p.mastering))
      : null;
    const stemList = Array.isArray(opts.stems) ? opts.stems.map(function (stem) {
      return {
        trackId: stem.trackId || '',
        label: stem.label || stem.trackId || '',
        fileName: stem.fileName || '',
        bytes: stem.bytes !== undefined ? stem.bytes : null,
        durationSec: stem.durationSec !== undefined ? stem.durationSec : null
      };
    }) : [];
    const stemByTrack = {};
    stemList.forEach(function (stem) {
      if (stem.trackId) stemByTrack[stem.trackId] = stem.fileName;
    });
    const audioTracks = Array.isArray(p.audioTracks) ? p.audioTracks.map(function (track) {
      return {
        id: track.id || '',
        name: track.name || '',
        kind: track.kind || 'vocal',
        source: track.source || 'import',
        fileName: track.fileName || '',
        startBar: Math.round(Number(track.startBar) || 0),
        offsetSec: Number(track.offsetSec) || 0,
        durationSec: Number(track.durationSec) || 0,
        fadeInSec: Number(track.fadeInSec) || 0,
        fadeOutSec: Number(track.fadeOutSec) || 0,
        stemFile: stemByTrack[track.id] || null
      };
    }) : [];
    const synthTracks = Array.isArray(p.synthTracks) ? p.synthTracks.map(function (track) {
      return {
        id: track.id || '',
        name: track.name || '',
        instrument: track.instrument || 'piano',
        pattern: track.pattern || 'sustain',
        octaveOffset: Number(track.octaveOffset) || 0,
        stemFile: stemByTrack[track.id] || null
      };
    }) : [];
    const midiFileName = opts.midiFileName || (safeFilePart(p.title || 'expression-project') + '.mid');
    const notesFileName = opts.notesFileName || buildDawPackageFileName(p);
    const exportedAt = opts.exportedAt || new Date().toISOString();
    const notes = {
      format: FORMAT,
      version: VERSION,
      exportedAt: exportedAt,
      project: {
        title: p.title || '未命名工程',
        bars: bars,
        tempo: Math.round(Number(p.tempo) || 72),
        key: p.key || 'A minor',
        timeSignature: opts.timeSignature || '4/4',
        source: p.source || 'default'
      },
      sections: sections,
      harmony: {
        chords: Array.isArray(tracks.chords) ? tracks.chords.slice() : [],
        bass: Array.isArray(tracks.bass) ? tracks.bass.slice() : [],
        drums: Array.isArray(tracks.drums) ? tracks.drums.slice() : []
      },
      melody: Array.isArray(tracks.melody) ? tracks.melody.map(function (note) {
        return {
          bar: note.bar,
          step: note.step,
          pitch: note.pitch,
          len: note.len || 1
        };
      }) : [],
      instruments: p.instruments ? Object.assign({}, p.instruments) : null,
      lyrics: lyrics,
      mix: mix,
      mastering: mastering,
      audioTracks: audioTracks,
      synthTracks: synthTracks,
      files: {
        midi: { fileName: midiFileName, included: true },
        stems: stemList,
        notes: { fileName: notesFileName, included: true }
      },
      handoffNotes: [
        '把所有文件放在同一目录；MIDI 与分轨 WAV 的时间基准从第 1 小节第 1 拍开始，速度/拍号以 project.tempo/timeSignature 为准。',
        'sections 给出每个乐段的起始小节、长度与配器开关；audioTracks[].stemFile 指向对应音频轨分轨 WAV。',
        '可作为 DAW 工程重建与对照依据；平台不替你做混音/母带决策，也不绑定具体 DAW。',
        '在外部 DAW 完成重录/混音/母带后，可把成品音频导回平台做本地分析与版本对比（音频不会自动上传）。'
      ]
    };
    return notes;
  }

  function summarizeHandoff(notes) {
    const data = notes && typeof notes === 'object' ? notes : {};
    return {
      bars: data.project ? data.project.bars : 0,
      sections: Array.isArray(data.sections) ? data.sections.length : 0,
      melodyNotes: Array.isArray(data.melody) ? data.melody.length : 0,
      lyricsLines: Array.isArray(data.lyrics) ? data.lyrics.length : 0,
      audioTracks: Array.isArray(data.audioTracks) ? data.audioTracks.length : 0,
      synthTracks: Array.isArray(data.synthTracks) ? data.synthTracks.length : 0,
      stems: data.files && Array.isArray(data.files.stems) ? data.files.stems.length : 0,
      midiFileName: data.files && data.files.midi ? data.files.midi.fileName : '',
      notesFileName: data.files && data.files.notes ? data.files.notes.fileName : ''
    };
  }

  return {
    FORMAT: FORMAT,
    VERSION: VERSION,
    safeFilePart: safeFilePart,
    buildDawPackageFileName: buildDawPackageFileName,
    buildProjectNotes: buildProjectNotes,
    summarizeHandoff: summarizeHandoff
  };
});
