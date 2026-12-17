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
      const item = {
        id: sec.id || ('sec-' + (index + 1)),
        name: sec.name || ('乐段 ' + (index + 1)),
        startBar: Math.round(Number(sec.startBar) || 0),
        bars: Math.max(1, Math.round(Number(sec.bars) || 1)),
        tracks: sec.tracks ? Object.assign({}, sec.tracks) : { melody: true, chords: true, bass: true, drums: true }
      };
      if (typeof sec.energy === 'number' && isFinite(sec.energy)) {
        item.energy = Math.max(0, Math.min(1, sec.energy));
      }
      return item;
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
        source: p.source || 'default',
        formId: p.formId || null,
        formTitle: p.formTitle || null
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


  // ============================================================
  // 纯 JS 无压缩 ZIP（store-only，无第三方依赖）：把 MIDI/分轨 WAV/说明 JSON 打成一个交接包
  // ============================================================
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const text = data === undefined || data === null ? '' : String(data);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(text, 'utf8'));
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
    return out;
  }

  function dosDateTime(dateValue) {
    const date = dateValue ? new Date(dateValue) : new Date();
    const year = Math.max(1980, Math.min(2107, date.getFullYear()));
    const dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | (Math.floor(date.getSeconds() / 2) & 0x1f);
    const dosDate = ((year - 1980) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
    return { time: dosTime, date: dosDate };
  }

  function buildZip(entries, options) {
    const opts = options || {};
    const list = Array.isArray(entries) ? entries.filter(function (entry) {
      return entry && typeof entry.name === 'string' && entry.name.length > 0;
    }) : [];
    const stamp = dosDateTime(opts.date);
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    function writeU16(buf, pos, value) {
      buf[pos] = value & 0xff;
      buf[pos + 1] = (value >>> 8) & 0xff;
    }
    function writeU32(buf, pos, value) {
      buf[pos] = value & 0xff;
      buf[pos + 1] = (value >>> 8) & 0xff;
      buf[pos + 2] = (value >>> 16) & 0xff;
      buf[pos + 3] = (value >>> 24) & 0xff;
    }
    list.forEach(function (entry) {
      const nameBytes = toBytes(entry.name);
      const dataBytes = toBytes(entry.data);
      const crc = crc32(dataBytes);
      const local = new Uint8Array(30 + nameBytes.length);
      writeU32(local, 0, 0x04034b50);
      writeU16(local, 4, 20);
      writeU16(local, 6, 0x0800); // UTF-8 文件名
      writeU16(local, 8, 0); // store
      writeU16(local, 10, stamp.time);
      writeU16(local, 12, stamp.date);
      writeU32(local, 14, crc);
      writeU32(local, 18, dataBytes.length);
      writeU32(local, 22, dataBytes.length);
      writeU16(local, 26, nameBytes.length);
      writeU16(local, 28, 0);
      local.set(nameBytes, 30);
      localParts.push(local, dataBytes);

      const central = new Uint8Array(46 + nameBytes.length);
      writeU32(central, 0, 0x02014b50);
      writeU16(central, 4, 20);
      writeU16(central, 6, 20);
      writeU16(central, 8, 0x0800);
      writeU16(central, 10, 0);
      writeU16(central, 12, stamp.time);
      writeU16(central, 14, stamp.date);
      writeU32(central, 16, crc);
      writeU32(central, 20, dataBytes.length);
      writeU32(central, 24, dataBytes.length);
      writeU16(central, 28, nameBytes.length);
      writeU16(central, 30, 0);
      writeU16(central, 32, 0);
      writeU16(central, 34, 0);
      writeU16(central, 36, 0);
      writeU32(central, 38, 0);
      writeU32(central, 42, offset);
      central.set(nameBytes, 46);
      centralParts.push(central);
      offset += local.length + dataBytes.length;
    });
    const centralSize = centralParts.reduce(function (sum, part) { return sum + part.length; }, 0);
    const eocd = new Uint8Array(22);
    writeU32(eocd, 0, 0x06054b50);
    writeU16(eocd, 4, 0);
    writeU16(eocd, 6, 0);
    writeU16(eocd, 8, list.length);
    writeU16(eocd, 10, list.length);
    writeU32(eocd, 12, centralSize);
    writeU32(eocd, 16, offset);
    writeU16(eocd, 20, 0);
    const total = offset + centralSize + eocd.length;
    const out = new Uint8Array(total);
    let cursor = 0;
    localParts.forEach(function (part) { out.set(part, cursor); cursor += part.length; });
    centralParts.forEach(function (part) { out.set(part, cursor); cursor += part.length; });
    out.set(eocd, cursor);
    return out;
  }

  function buildDawZipFileName(project, options) {
    const opts = options || {};
    const p = project || {};
    const title = safeFilePart(p.title) || 'expression-project';
    const stamp = opts.stamp ? '-' + safeFilePart(opts.stamp) : '';
    return title + '-daw-handoff' + stamp + '.zip';
  }

  return {
    FORMAT: FORMAT,
    VERSION: VERSION,
    safeFilePart: safeFilePart,
    buildDawPackageFileName: buildDawPackageFileName,
    buildDawZipFileName: buildDawZipFileName,
    buildProjectNotes: buildProjectNotes,
    summarizeHandoff: summarizeHandoff,
    crc32: crc32,
    buildZip: buildZip
  };
});
