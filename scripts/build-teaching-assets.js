/*
 * 自建教学音频片段库生成器（路线 1：MIDI + 程序合成）
 * ------------------------------------------------------------
 * 生成：
 *   prototype/assets/manifest.json
 *   prototype/assets/audio/<id>.wav   （16-bit PCM mono 16kHz）
 *   prototype/assets/midi/<id>.mid    （format 0，基于 logic.buildMidi）
 *
 * 分层：
 *   A 教学原子片段（单音/音程/音阶/分解和弦/节奏型，0.5–3 秒）
 *   B 旋律动机/乐句（4–8 小节可循环，5–20 秒，多调式/多速度）
 *   C 风格示范短曲（20–60 秒，后续手工/付费授权制作，本脚本不生成）
 *
 * 版权：全部由本脚本程序合成，不含任何第三方录音或采样，标记 original-synthetic-cc0。
 * 用法：node scripts/build-teaching-assets.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const L = require('../prototype/logic.js');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'prototype', 'assets');
const AUDIO_DIR = path.join(OUT_DIR, 'audio');
const MIDI_DIR = path.join(OUT_DIR, 'midi');
const SR = 16000;
const LICENSE = 'original-synthetic-cc0';

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(MIDI_DIR, { recursive: true });

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function noteName(midi) {
  return L.midiToName(midi);
}

function addSynthNote(buf, startSec, durSec, midi, amp, timbre) {
  const type = timbre || 'triangle';
  const freq = midiToFreq(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round(durSec * SR));
  const attack = Math.min(0.015, durSec * 0.25);
  const release = Math.min(0.08, durSec * 0.35);
  for (let i = 0; i < len; i += 1) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / SR;
    let env = 1;
    if (t < attack) env = t / attack;
    const rel = durSec - t;
    if (rel < release) env *= Math.max(0, rel / release);
    let sample;
    if (type === 'sine') {
      sample = Math.sin(2 * Math.PI * freq * t);
    } else if (type === 'soft') {
      sample = 0.8 * Math.sin(2 * Math.PI * freq * t) +
        0.18 * Math.sin(2 * Math.PI * freq * 2 * t) +
        0.06 * Math.sin(2 * Math.PI * freq * 3 * t);
    } else {
      // triangle-ish
      sample = 0.72 * Math.sin(2 * Math.PI * freq * t) +
        0.2 * Math.sin(2 * Math.PI * freq * 3 * t) +
        0.08 * Math.sin(2 * Math.PI * freq * 5 * t);
    }
    buf[idx] += sample * amp * env;
  }
}

function normalize(buf, peakTarget) {
  let peak = 0;
  for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak <= 1e-9) return;
  const gain = peakTarget / peak;
  for (let i = 0; i < buf.length; i += 1) buf[i] *= gain;
}

function writeWav(filePath, buf) {
  const dataSize = buf.length * 2;
  const wav = Buffer.alloc(44 + dataSize);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24);
  wav.writeUInt32LE(SR * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < buf.length; i += 1) {
    const s = Math.max(-1, Math.min(1, buf[i]));
    wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, wav);
  return wav.length;
}

function writeMidi(filePath, project) {
  const bytes = L.buildMidi(project);
  fs.writeFileSync(filePath, Buffer.from(bytes));
  return bytes.length;
}

// ---------------- Layer A：教学原子片段（120 BPM，八分音符网格 0.25s）----------------
const A_BPM = 120;
const A_STEP = 30 / A_BPM; // 八分音符 0.25s

function atomicAsset(id, meta, notes, totalSteps) {
  const durationSec = totalSteps * A_STEP;
  const samples = Math.round(durationSec * SR);
  const buf = new Float32Array(samples);
  notes.forEach(function (note) {
    const startSec = note.step * A_STEP;
    const durSec = note.len * A_STEP;
    addSynthNote(buf, startSec, durSec, note.pitch, meta.amp || 0.32, meta.timbre || 'triangle');
  });
  normalize(buf, meta.peakTarget || 0.82);
  const audioRel = 'audio/' + id + '.wav';
  const midiRel = 'midi/' + id + '.mid';
  const wavBytes = writeWav(path.join(OUT_DIR, audioRel), buf);
  const midiBytes = writeMidi(path.join(OUT_DIR, midiRel), {
    tempo: A_BPM,
    melody: notes.map(function (n) {
      return { bar: Math.floor(n.step / 8), step: n.step % 8, pitch: n.pitch, len: n.len };
    }),
    chords: [],
    bass: []
  });
  return {
    id: id,
    layer: 'A',
    title: meta.title,
    category: meta.category,
    description: meta.description,
    durationSec: Math.round((samples / SR) * 1000) / 1000,
    bpm: A_BPM,
    meter: '4/4',
    stepsPerBar: 8,
    bars: Math.ceil(totalSteps / 8),
    key: meta.key || 'C 大调',
    scale: meta.scale || 'C major',
    difficulty: meta.difficulty || '零基础',
    instrument: meta.instrument || 'synth-triangle',
    timbre: meta.timbre || 'triangle',
    notes: notes.map(function (n) {
      return {
        startSec: Math.round(n.step * A_STEP * 1000) / 1000,
        durSec: Math.round(n.len * A_STEP * 1000) / 1000,
        midi: n.pitch,
        name: noteName(n.pitch),
        step: n.step,
        len: n.len,
        degree: n.degree || null
      };
    }),
    noteNames: notes.map(function (n) { return noteName(n.pitch); }),
    intervalSemitones: meta.intervalSemitones,
    rhythm: meta.rhythm,
    loop: { startSec: 0, endSec: Math.round((samples / SR) * 1000) / 1000, startSample: 0, endSample: samples, loopable: true },
    audio: audioRel,
    midi: midiRel,
    audioBytes: wavBytes,
    midiBytes: midiBytes,
    license: LICENSE,
    source: 'scripts/build-teaching-assets.js',
    style: meta.style || 'core',
    skillIds: meta.skillIds || [],
    tags: meta.tags || []
  };
}

// ---------------- Layer B：4–8 小节可循环动机/乐句 ----------------
function layeredAsset(id, meta) {
  const meterInfo = L.parseMeter(meta.meter || '4/4');
  const stepsPerBar = meterInfo.stepsPerBar;
  const stepSec = 30 / meta.bpm; // 八分音符（BPM 以四分音符计）
  const barDur = stepSec * stepsPerBar;
  const totalSamples = Math.round(meta.bars * barDur * SR);
  const durationSec = totalSamples / SR;
  const buf = new Float32Array(totalSamples);

  // 旋律（triangle）与和弦/贝斯（soft/sine）
  meta.melody.forEach(function (n) {
    const startSec = (n.bar * stepsPerBar + n.step) * stepSec;
    const durSec = Math.max(stepSec * 0.92, (n.len || 1) * stepSec * 0.95);
    if (startSec >= durationSec) return;
    addSynthNote(buf, startSec, Math.min(durSec, durationSec - startSec), n.pitch, 0.3, meta.melodyTimbre || 'triangle');
  });
  meta.chords.forEach(function (label, bar) {
    const chord = L.CHORDS[label];
    if (!chord) return;
    chord.intervals.forEach(function (interval) {
      addSynthNote(buf, bar * barDur + 0.01, barDur * 0.94, chord.root + interval, 0.055, 'soft');
    });
  });
  meta.bass.forEach(function (label, bar) {
    const pitch = L.BASS_NOTES[label];
    if (!pitch) return;
    addSynthNote(buf, bar * barDur, barDur * 0.92, pitch, 0.16, 'sine');
  });
  normalize(buf, meta.peakTarget || 0.85);
  const audioRel = 'audio/' + id + '.wav';
  const midiRel = 'midi/' + id + '.mid';
  const wavBytes = writeWav(path.join(OUT_DIR, audioRel), buf);
  const midiBytes = writeMidi(path.join(OUT_DIR, midiRel), {
    tempo: meta.bpm,
    meter: meta.meter || '4/4',
    stepsPerBar: stepsPerBar,
    scale: meta.scale,
    melody: meta.melody.map(function (n) {
      const note = { bar: n.bar, step: n.step, pitch: n.pitch };
      if (n.len && n.len > 1) note.len = n.len;
      return note;
    }),
    chords: meta.chords,
    bass: meta.bass
  });
  return {
    id: id,
    layer: 'B',
    title: meta.title,
    category: meta.category || 'motif',
    description: meta.description,
    durationSec: Math.round(durationSec * 1000) / 1000,
    bpm: meta.bpm,
    meter: meterInfo.label,
    stepsPerBar: stepsPerBar,
    bars: meta.bars,
    key: meta.key,
    scale: meta.scale,
    chords: meta.chords,
    bass: meta.bass,
    difficulty: meta.difficulty || '零基础',
    instrument: meta.instrument || 'synth+chord-pad',
    notes: meta.melody.map(function (n) {
      return {
        startSec: Math.round((n.bar * stepsPerBar + n.step) * stepSec * 1000) / 1000,
        durSec: Math.round((n.len || 1) * stepSec * 1000) / 1000,
        midi: n.pitch,
        name: noteName(n.pitch),
        bar: n.bar,
        step: n.step,
        len: n.len || 1
      };
    }),
    loop: {
      startSec: 0,
      endSec: Math.round(durationSec * 1000) / 1000,
      startSample: 0,
      endSample: totalSamples,
      loopable: true
    },
    audio: audioRel,
    midi: midiRel,
    audioBytes: wavBytes,
    midiBytes: midiBytes,
    license: LICENSE,
    source: 'scripts/build-teaching-assets.js',
    style: meta.style || 'core',
    skillIds: meta.skillIds || [],
    tags: meta.tags || []
  };
}

function buildAssets() {
  const assets = [];

  // Layer A
  assets.push(atomicAsset('single-c4', {
    title: '单音 C4', category: 'note', description: '一个清晰的 C4 单音（1 秒），用于音高与音色辨认。',
    key: 'C 大调', scale: 'C major', tags: ['single-note', 'c4'], amp: 0.35
  }, [{ step: 0, len: 4, pitch: 60 }], 4));

  assets.push(atomicAsset('single-a4', {
    title: '单音 A4', category: 'note', description: '标准音 A4（440Hz）单音，用于音高参考。',
    key: 'A 小调', scale: 'A minor', tags: ['single-note', 'a4'], amp: 0.35
  }, [{ step: 0, len: 4, pitch: 69 }], 4));

  assets.push(atomicAsset('interval-major-third', {
    title: '大三度 C4 → E4', category: 'interval', description: '先 C4 后 E4，相邻音程 4 个半音。',
    intervalSemitones: 4, tags: ['interval', 'major-third'], amp: 0.32
  }, [{ step: 0, len: 2, pitch: 60, degree: '1' }, { step: 2, len: 2, pitch: 64, degree: '3' }], 4));

  assets.push(atomicAsset('interval-minor-third', {
    title: '小三度 C4 → Eb4', category: 'interval', description: '先 C4 后 Eb4，相邻音程 3 个半音。',
    intervalSemitones: 3, tags: ['interval', 'minor-third'], amp: 0.32
  }, [{ step: 0, len: 2, pitch: 60, degree: '1' }, { step: 2, len: 2, pitch: 63, degree: 'b3' }], 4));

  assets.push(atomicAsset('interval-perfect-fifth', {
    title: '纯五度 C4 → G4', category: 'interval', description: '先 C4 后 G4，相邻音程 7 个半音。',
    intervalSemitones: 7, tags: ['interval', 'perfect-fifth'], amp: 0.32
  }, [{ step: 0, len: 2, pitch: 60, degree: '1' }, { step: 2, len: 2, pitch: 67, degree: '5' }], 4));

  const cMajorScale = [60, 62, 64, 65, 67, 69, 71, 72];
  assets.push(atomicAsset('scale-c-major-up', {
    title: 'C 大调音阶上行', category: 'scale', description: 'C4 到 C5 的 C 大调自然音阶（上行）。',
    key: 'C 大调', scale: 'C major', tags: ['scale', 'c-major']
  }, cMajorScale.map(function (pitch, i) {
    return { step: i, len: 1, pitch: pitch, degree: String(i + 1) };
  }), 8));

  const aMinorScale = [57, 59, 60, 62, 64, 65, 67, 69];
  assets.push(atomicAsset('scale-a-natural-minor-up', {
    title: 'A 自然小调音阶上行', category: 'scale', description: 'A3 到 A4 的 A 自然小调音阶（上行）。',
    key: 'A 小调', scale: 'A minor', tags: ['scale', 'a-minor']
  }, aMinorScale.map(function (pitch, i) {
    return { step: i, len: 1, pitch: pitch, degree: String(i + 1) };
  }), 8));

  assets.push(atomicAsset('arpeggio-c-major-triad', {
    title: 'C 大三和弦分解', category: 'arpeggio', description: 'C4 → E4 → G4 → C5 的分解和弦。',
    key: 'C 大调', scale: 'C major', tags: ['arpeggio', 'c-major']
  }, [
    { step: 0, len: 2, pitch: 60, degree: '1' },
    { step: 2, len: 2, pitch: 64, degree: '3' },
    { step: 4, len: 2, pitch: 67, degree: '5' },
    { step: 6, len: 2, pitch: 72, degree: '8' }
  ], 8));

  assets.push(atomicAsset('arpeggio-a-minor-triad', {
    title: 'A 小三和弦分解', category: 'arpeggio', description: 'A3 → C4 → E4 → A4 的分解和弦。',
    key: 'A 小调', scale: 'A minor', tags: ['arpeggio', 'a-minor']
  }, [
    { step: 0, len: 2, pitch: 57, degree: '1' },
    { step: 2, len: 2, pitch: 60, degree: 'b3' },
    { step: 4, len: 2, pitch: 64, degree: '5' },
    { step: 6, len: 2, pitch: 69, degree: '8' }
  ], 8));

  assets.push(atomicAsset('rhythm-eighths-c4', {
    title: '八分音符节奏型（C4）', category: 'rhythm', description: '每小节 8 个均匀八分音符，用于节奏与拍点辨认。',
    rhythm: 'eighth', tags: ['rhythm', 'eighth']
  }, [0, 1, 2, 3, 4, 5, 6, 7].map(function (step) {
    return { step: step, len: 1, pitch: 60 };
  }), 8));

  assets.push(atomicAsset('rhythm-quarters-c4', {
    title: '四分音符节奏型（C4）', category: 'rhythm', description: '每小节 4 个均匀四分音符（每音占 2 个八分格）。',
    rhythm: 'quarter', tags: ['rhythm', 'quarter'], amp: 0.32
  }, [0, 2, 4, 6].map(function (step) {
    return { step: step, len: 2, pitch: 60 };
  }), 8));

  // Layer B
  assets.push(layeredAsset('motif-c-major-100bpm-4bars', {
    title: 'C 大调 4 小节动机（C–Am–F–G，100 BPM）',
    description: '4 小节可循环乐句：主旋律 + 柔和和弦 + 低音根音；适合练习动机重复与和弦感知。',
    bpm: 100, bars: 4, key: 'C 大调', scale: 'C major',
    chords: ['C', 'Am', 'F', 'G'],
    bass: ['C3', 'A2', 'F2', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 64, len: 2 }, { bar: 0, step: 2, pitch: 67, len: 2 },
      { bar: 0, step: 4, pitch: 72, len: 2 }, { bar: 0, step: 6, pitch: 71, len: 2 },
      { bar: 1, step: 0, pitch: 69, len: 4 }, { bar: 1, step: 4, pitch: 67, len: 2 },
      { bar: 1, step: 6, pitch: 64, len: 2 },
      { bar: 2, step: 0, pitch: 65, len: 2 }, { bar: 2, step: 2, pitch: 69, len: 2 },
      { bar: 2, step: 4, pitch: 72, len: 2 }, { bar: 2, step: 6, pitch: 69, len: 2 },
      { bar: 3, step: 0, pitch: 67, len: 2 }, { bar: 3, step: 2, pitch: 71, len: 2 },
      { bar: 3, step: 4, pitch: 74, len: 4 }
    ],
    tags: ['motif', 'loop', 'c-major', '1645']
  }));

  assets.push(layeredAsset('motif-a-minor-90bpm-4bars', {
    title: 'A 小调 4 小节动机（Am–F–C–G，90 BPM）',
    description: '较慢的 A 小调 4 小节循环乐句，适合练习留白、下行与情绪收束。',
    bpm: 90, bars: 4, key: 'A 小调', scale: 'A minor',
    chords: ['Am', 'F', 'C', 'G'],
    bass: ['A2', 'F2', 'C3', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 69, len: 4 }, { bar: 0, step: 4, pitch: 67, len: 2 },
      { bar: 0, step: 6, pitch: 64, len: 2 },
      { bar: 1, step: 0, pitch: 65, len: 4 }, { bar: 1, step: 4, pitch: 64, len: 2 },
      { bar: 1, step: 6, pitch: 62, len: 2 },
      { bar: 2, step: 0, pitch: 64, len: 2 }, { bar: 2, step: 2, pitch: 67, len: 2 },
      { bar: 2, step: 4, pitch: 72, len: 4 },
      { bar: 3, step: 0, pitch: 71, len: 2 }, { bar: 3, step: 2, pitch: 69, len: 2 },
      { bar: 3, step: 4, pitch: 67, len: 4 }
    ],
    tags: ['motif', 'loop', 'a-minor', 'slow']
  }));

  assets.push(layeredAsset('motif-g-major-120bpm-4bars', {
    title: 'G 大调 6-4-1-5 动机（120 BPM）',
    description: 'G 大调 4 小节循环：Em–C–G–D 进行，对应《晴天》类 6-4-1-5 循环的练习模板。',
    bpm: 120, bars: 4, key: 'G 大调', scale: 'G major',
    chords: ['Em', 'C', 'G', 'D'],
    bass: ['E3', 'C3', 'G2', 'D3'],
    melody: [
      { bar: 0, step: 0, pitch: 71, len: 2 }, { bar: 0, step: 2, pitch: 74, len: 2 },
      { bar: 0, step: 4, pitch: 76, len: 4 },
      { bar: 1, step: 0, pitch: 76, len: 2 }, { bar: 1, step: 2, pitch: 74, len: 2 },
      { bar: 1, step: 4, pitch: 71, len: 2 }, { bar: 1, step: 6, pitch: 67, len: 2 },
      { bar: 2, step: 0, pitch: 71, len: 2 }, { bar: 2, step: 2, pitch: 74, len: 2 },
      { bar: 2, step: 4, pitch: 79, len: 4 },
      { bar: 3, step: 0, pitch: 78, len: 2 }, { bar: 3, step: 2, pitch: 74, len: 2 },
      { bar: 3, step: 4, pitch: 71, len: 4 }
    ],
    tags: ['motif', 'loop', 'g-major', '6415']
  }));

  assets.push(layeredAsset('phrase-c-major-1645-120bpm-8bars', {
    title: 'C 大调 8 小节乐句（1645，120 BPM）',
    description: '8 小节可循环乐句，C–Am–F–G 进行重复两次，适合练习 8 小节结构与段落。',
    bpm: 120, bars: 8, key: 'C 大调', scale: 'C major',
    chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
    bass: ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 72, len: 2 }, { bar: 0, step: 2, pitch: 71, len: 2 },
      { bar: 0, step: 4, pitch: 67, len: 4 },
      { bar: 1, step: 0, pitch: 69, len: 2 }, { bar: 1, step: 2, pitch: 72, len: 2 },
      { bar: 1, step: 4, pitch: 76, len: 4 },
      { bar: 2, step: 0, pitch: 74, len: 2 }, { bar: 2, step: 2, pitch: 72, len: 2 },
      { bar: 2, step: 4, pitch: 69, len: 4 },
      { bar: 3, step: 0, pitch: 71, len: 2 }, { bar: 3, step: 2, pitch: 67, len: 2 },
      { bar: 3, step: 4, pitch: 64, len: 4 },
      { bar: 4, step: 0, pitch: 72, len: 2 }, { bar: 4, step: 2, pitch: 76, len: 2 },
      { bar: 4, step: 4, pitch: 79, len: 4 },
      { bar: 5, step: 0, pitch: 76, len: 2 }, { bar: 5, step: 2, pitch: 72, len: 2 },
      { bar: 5, step: 4, pitch: 69, len: 4 },
      { bar: 6, step: 0, pitch: 69, len: 2 }, { bar: 6, step: 2, pitch: 72, len: 2 },
      { bar: 6, step: 4, pitch: 74, len: 2 }, { bar: 6, step: 6, pitch: 72, len: 2 },
      { bar: 7, step: 0, pitch: 71, len: 2 }, { bar: 7, step: 2, pitch: 74, len: 2 },
      { bar: 7, step: 4, pitch: 72, len: 4 }
    ],
    tags: ['phrase', 'loop', 'c-major', '8-bars', '1645']
  }));

  assets.push(layeredAsset('motif-borrowed-cmajor-100bpm-4bars', {
    title: 'C 大调借用和弦动机（C–Am–Ab–Eb，100 BPM）',
    description: '4 小节循环：第 3–4 小节借用同主音小调和弦 Ab（♭VI）与 Eb（♭III），用于借用和弦课示例。',
    bpm: 100, bars: 4, key: 'C 大调', scale: 'C major',
    chords: ['C', 'Am', 'Ab', 'Eb'],
    bass: ['C3', 'A2', 'Ab2', 'Eb3'],
    melody: [
      { bar: 0, step: 0, pitch: 72, len: 4 }, { bar: 0, step: 4, pitch: 76, len: 4 },
      { bar: 1, step: 0, pitch: 76, len: 2 }, { bar: 1, step: 2, pitch: 74, len: 2 },
      { bar: 1, step: 4, pitch: 72, len: 4 },
      { bar: 2, step: 0, pitch: 75, len: 2 }, { bar: 2, step: 2, pitch: 72, len: 2 },
      { bar: 2, step: 4, pitch: 68, len: 4 },
      { bar: 3, step: 0, pitch: 70, len: 2 }, { bar: 3, step: 2, pitch: 75, len: 2 },
      { bar: 3, step: 4, pitch: 72, len: 4 }
    ],
    tags: ['motif', 'loop', 'c-major', 'borrowed-chord']
  }));

  // 非 4/4 拍号：3/4 华尔兹与 6/8 摇篮/民谣感动机（每小节 6 个八分格）
  assets.push(layeredAsset('motif-c-major-waltz-3-4-90bpm-4bars', {
    title: 'C 大调 3/4 华尔兹动机（C–Am–F–G，90 BPM）',
    description: '3/4 拍 4 小节循环乐句：每小节 3 拍（6 个八分格），适合感知三拍子律动与强-弱-弱。',
    bpm: 90, bars: 4, meter: '3/4', key: 'C 大调', scale: 'C major',
    chords: ['C', 'Am', 'F', 'G'],
    bass: ['C3', 'A2', 'F2', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 72, len: 2 }, { bar: 0, step: 2, pitch: 76, len: 2 },
      { bar: 0, step: 4, pitch: 74, len: 2 },
      { bar: 1, step: 0, pitch: 69, len: 2 }, { bar: 1, step: 2, pitch: 72, len: 2 },
      { bar: 1, step: 4, pitch: 76, len: 2 },
      { bar: 2, step: 0, pitch: 77, len: 2 }, { bar: 2, step: 2, pitch: 74, len: 2 },
      { bar: 2, step: 4, pitch: 72, len: 2 },
      { bar: 3, step: 0, pitch: 71, len: 2 }, { bar: 3, step: 2, pitch: 74, len: 2 },
      { bar: 3, step: 4, pitch: 72, len: 2 }
    ],
    tags: ['motif', 'loop', 'c-major', 'waltz', '3-4']
  }));

  assets.push(layeredAsset('motif-a-minor-6-8-100bpm-4bars', {
    title: 'A 小调 6/8 动机（Am–F–C–G，100 BPM）',
    description: '6/8 拍 4 小节循环乐句：每小节 6 个八分音符按 3+3 分成两大拍（附点四分音符律动），与 3/4 的 2+2+2 形成对比。',
    bpm: 100, bars: 4, meter: '6/8', key: 'A 小调', scale: 'A minor',
    chords: ['Am', 'F', 'C', 'G'],
    bass: ['A2', 'F2', 'C3', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 69, len: 3 }, { bar: 0, step: 3, pitch: 76, len: 3 },
      { bar: 1, step: 0, pitch: 72, len: 3 }, { bar: 1, step: 3, pitch: 69, len: 3 },
      { bar: 2, step: 0, pitch: 64, len: 3 }, { bar: 2, step: 3, pitch: 72, len: 3 },
      { bar: 3, step: 0, pitch: 71, len: 3 }, { bar: 3, step: 3, pitch: 69, len: 3 }
    ],
    tags: ['motif', 'loop', 'a-minor', '6-8', 'compound']
  }));

  // Phase 3：补充分难度/分风格教学资产（听辨、和声、结构、动态对比）
  assets.push(atomicAsset('interval-major-second', {
    title: '大二度 C4 → D4', category: 'interval', description: '先 C4 后 D4，相邻音程 2 个半音，适合级进旋律听辨。',
    intervalSemitones: 2, tags: ['interval', 'major-second'], amp: 0.32, difficulty: '零基础',
    style: 'core', skillIds: ['listening_transcription', 'melody_motif']
  }, [{ step: 0, len: 2, pitch: 60, degree: '1' }, { step: 2, len: 2, pitch: 62, degree: '2' }], 4));

  assets.push(atomicAsset('scale-g-major-up', {
    title: 'G 大调音阶上行', category: 'scale', description: 'G3 到 G4 的 G 大调自然音阶（上行），用于 F# 音级与 G 大调色彩听辨。',
    key: 'G 大调', scale: 'G major', tags: ['scale', 'g-major'], difficulty: '基础',
    style: 'core', skillIds: ['melody_motif', 'harmony_skeleton']
  }, [55, 57, 59, 60, 62, 64, 66, 67].map(function (pitch, i) {
    return { step: i, len: 1, pitch: pitch, degree: String(i + 1) };
  }), 8));

  assets.push(atomicAsset('rhythm-syncopation-c4', {
    title: '切分节奏型（C4）', category: 'rhythm', description: '带休止与切分的八分音符型（第 2、4 拍错位），适合切分/律动感知与时间轴节奏对齐。',
    rhythm: 'syncopation', tags: ['rhythm', 'syncopation', 'offbeat'], difficulty: '进阶',
    style: 'syncopated', skillIds: ['rhythm_groove', 'timeline_edit']
  }, [0, 1, 3, 4, 6, 7].map(function (step) {
    return { step: step, len: 1, pitch: 60 };
  }), 8));

  assets.push(layeredAsset('motif-d-dorian-90bpm-4bars', {
    title: 'D 多利亚 4 小节动机（Dm–G–Dm–C，90 BPM）',
    description: '4 小节多利亚调式循环（D 小调带自然 6 级 B），适合对比小调/多利亚色彩与留白。',
    bpm: 90, bars: 4, key: 'D 多利亚', scale: 'D dorian',
    chords: ['Dm', 'G', 'Dm', 'C'],
    bass: ['D3', 'G2', 'D3', 'C3'],
    melody: [
      { bar: 0, step: 0, pitch: 62, len: 4 }, { bar: 0, step: 4, pitch: 65, len: 2 },
      { bar: 0, step: 6, pitch: 67, len: 2 },
      { bar: 1, step: 0, pitch: 71, len: 4 }, { bar: 1, step: 4, pitch: 69, len: 4 },
      { bar: 2, step: 0, pitch: 67, len: 2 }, { bar: 2, step: 2, pitch: 65, len: 2 },
      { bar: 2, step: 4, pitch: 62, len: 4 },
      { bar: 3, step: 0, pitch: 64, len: 2 }, { bar: 3, step: 2, pitch: 67, len: 2 },
      { bar: 3, step: 4, pitch: 62, len: 4 }
    ],
    tags: ['motif', 'loop', 'dorian', 'modal', 'slow'], difficulty: '进阶', style: 'dorian',
    skillIds: ['listening_transcription', 'melody_motif', 'harmony_skeleton']
  }));

  assets.push(layeredAsset('phrase-f-major-251-96bpm-8bars', {
    title: 'F 大调 8 小节 2-5-1 乐句（Gm–C–F–Dm，96 BPM）',
    description: '8 小节 2-5-1 进行乐句（Gm–C–F–Dm 两遍，末尾停留在 F），适合练习级数功能与和声解决。',
    bpm: 96, bars: 8, key: 'F 大调', scale: 'F major',
    chords: ['Gm', 'C', 'F', 'Dm', 'Gm', 'C', 'F', 'F'],
    bass: ['G2', 'C3', 'F2', 'D3', 'G2', 'C3', 'F2', 'F2'],
    melody: [
      { bar: 0, step: 0, pitch: 67, len: 2 }, { bar: 0, step: 2, pitch: 70, len: 2 },
      { bar: 0, step: 4, pitch: 72, len: 4 },
      { bar: 1, step: 0, pitch: 72, len: 2 }, { bar: 1, step: 2, pitch: 76, len: 2 },
      { bar: 1, step: 4, pitch: 74, len: 4 },
      { bar: 2, step: 0, pitch: 72, len: 2 }, { bar: 2, step: 2, pitch: 69, len: 2 },
      { bar: 2, step: 4, pitch: 65, len: 4 },
      { bar: 3, step: 0, pitch: 69, len: 2 }, { bar: 3, step: 2, pitch: 72, len: 2 },
      { bar: 3, step: 4, pitch: 74, len: 4 },
      { bar: 4, step: 0, pitch: 67, len: 2 }, { bar: 4, step: 2, pitch: 70, len: 2 },
      { bar: 4, step: 4, pitch: 72, len: 2 }, { bar: 4, step: 6, pitch: 74, len: 2 },
      { bar: 5, step: 0, pitch: 76, len: 4 }, { bar: 5, step: 4, pitch: 72, len: 4 },
      { bar: 6, step: 0, pitch: 69, len: 2 }, { bar: 6, step: 2, pitch: 72, len: 2 },
      { bar: 6, step: 4, pitch: 77, len: 4 },
      { bar: 7, step: 0, pitch: 76, len: 2 }, { bar: 7, step: 2, pitch: 72, len: 2 },
      { bar: 7, step: 4, pitch: 65, len: 4 }
    ],
    tags: ['phrase', 'loop', 'f-major', '251', '8-bars', 'progression'], difficulty: '进阶', style: 'gospel-folk',
    skillIds: ['song_sections', 'harmony_skeleton', 'listening_transcription', 'lyrics_vocal']
  }));

  assets.push(layeredAsset('phrase-c-major-verse-chorus-100bpm-8bars', {
    title: 'C 大调 8 小节主歌-副歌对比（100 BPM）',
    description: '前 4 小节克制（较低音区、较少音符），后 4 小节抬升并加密；适合练习 A/B 乐段、配器层次与二段式反差。',
    bpm: 100, bars: 8, key: 'C 大调', scale: 'C major',
    chords: ['C', 'Am', 'F', 'G', 'F', 'G', 'C', 'G'],
    bass: ['C3', 'A2', 'F2', 'G2', 'F2', 'G2', 'C3', 'G2'],
    melody: [
      { bar: 0, step: 0, pitch: 64, len: 4 }, { bar: 0, step: 4, pitch: 67, len: 4 },
      { bar: 1, step: 0, pitch: 69, len: 4 }, { bar: 1, step: 4, pitch: 67, len: 4 },
      { bar: 2, step: 0, pitch: 65, len: 4 }, { bar: 2, step: 4, pitch: 64, len: 4 },
      { bar: 3, step: 0, pitch: 62, len: 4 }, { bar: 3, step: 4, pitch: 67, len: 4 },
      { bar: 4, step: 0, pitch: 69, len: 2 }, { bar: 4, step: 2, pitch: 72, len: 2 },
      { bar: 4, step: 4, pitch: 77, len: 2 }, { bar: 4, step: 6, pitch: 76, len: 2 },
      { bar: 5, step: 0, pitch: 74, len: 2 }, { bar: 5, step: 2, pitch: 71, len: 2 },
      { bar: 5, step: 4, pitch: 74, len: 2 }, { bar: 5, step: 6, pitch: 79, len: 2 },
      { bar: 6, step: 0, pitch: 76, len: 2 }, { bar: 6, step: 2, pitch: 72, len: 2 },
      { bar: 6, step: 4, pitch: 67, len: 2 }, { bar: 6, step: 6, pitch: 72, len: 2 },
      { bar: 7, step: 0, pitch: 74, len: 2 }, { bar: 7, step: 2, pitch: 71, len: 2 },
      { bar: 7, step: 4, pitch: 67, len: 4 }
    ],
    tags: ['phrase', 'loop', 'c-major', '8-bars', 'contrast', 'layers', 'warm'], difficulty: '基础', style: 'pop-ballad',
    skillIds: ['song_sections', 'arrangement_layers', 'mix_balance', 'lyrics_vocal', 'listening_transcription']
  }));

  // 同旋律不同动态/峰值参考（不是母带成品，只用于响度/动态对比听辨）
  function dynamicReferenceAsset(id, peakTarget, title, description) {
    return layeredAsset(id, {
      title: title,
      description: description,
      bpm: 90, bars: 4, key: 'C 大调', scale: 'C major',
      chords: ['C', 'Am', 'F', 'G'],
      bass: ['C3', 'A2', 'F2', 'G2'],
      melody: [
        { bar: 0, step: 0, pitch: 72, len: 2 }, { bar: 0, step: 2, pitch: 71, len: 2 },
        { bar: 0, step: 4, pitch: 67, len: 4 },
        { bar: 1, step: 0, pitch: 69, len: 2 }, { bar: 1, step: 2, pitch: 72, len: 2 },
        { bar: 1, step: 4, pitch: 76, len: 4 },
        { bar: 2, step: 0, pitch: 74, len: 2 }, { bar: 2, step: 2, pitch: 72, len: 2 },
        { bar: 2, step: 4, pitch: 69, len: 4 },
        { bar: 3, step: 0, pitch: 71, len: 2 }, { bar: 3, step: 2, pitch: 67, len: 2 },
        { bar: 3, step: 4, pitch: 64, len: 4 }
      ],
      tags: ['reference', 'dynamic', 'loudness', 'c-major', 'compare'], difficulty: '进阶', style: 'reference',
      peakTarget: peakTarget,
      skillIds: ['mix_balance', 'mix_diagnosis', 'mastering_loudness']
    });
  }
  assets.push(dynamicReferenceAsset('reference-dynamic-soft-90bpm-4bars', 0.35,
    'C 大调动态参考（柔和低峰值版，90 BPM）',
    '与高动态版同旋律同速度，但峰值/整体能量更低；用于对比响度、动态与混音电平的听感差异（非成品母带）。'));
  assets.push(dynamicReferenceAsset('reference-dynamic-loud-90bpm-4bars', 0.95,
    'C 大调动态参考（高能量峰值版，90 BPM）',
    '与柔和版同旋律同速度，但峰值/整体能量更高；用于对比响度与动态差异（非成品母带）。'));

  // 技能 → 素材映射（用于检查每个技能至少 2 个练习素材；新资产已自带 skillIds）
  const ASSET_SKILL_MAP = {
    'single-c4': ['inspiration_route', 'audio_capture', 'listening_transcription'],
    'single-a4': ['inspiration_route', 'audio_capture', 'listening_transcription'],
    'interval-major-third': ['melody_motif', 'listening_transcription'],
    'interval-minor-third': ['melody_motif', 'listening_transcription', 'lyrics_vocal'],
    'interval-perfect-fifth': ['melody_motif', 'harmony_skeleton'],
    'scale-c-major-up': ['melody_motif', 'harmony_skeleton', 'final_export'],
    'scale-a-natural-minor-up': ['melody_motif', 'harmony_skeleton', 'version_review'],
    'arpeggio-c-major-triad': ['harmony_skeleton', 'arrangement_layers'],
    'arpeggio-a-minor-triad': ['harmony_skeleton', 'arrangement_layers'],
    'rhythm-eighths-c4': ['rhythm_groove', 'timeline_edit'],
    'rhythm-quarters-c4': ['rhythm_groove', 'timeline_edit'],
    'motif-c-major-100bpm-4bars': ['melody_motif', 'inspiration_route', 'song_sections', 'final_export'],
    'motif-a-minor-90bpm-4bars': ['melody_motif', 'lyrics_vocal', 'version_review'],
    'motif-g-major-120bpm-4bars': ['melody_motif', 'harmony_skeleton', 'version_review'],
    'phrase-c-major-1645-120bpm-8bars': ['song_sections', 'arrangement_layers', 'lyrics_vocal', 'final_export'],
    'motif-borrowed-cmajor-100bpm-4bars': ['harmony_skeleton', 'song_sections', 'mix_diagnosis'],
    'motif-c-major-waltz-3-4-90bpm-4bars': ['rhythm_groove', 'melody_motif'],
    'motif-a-minor-6-8-100bpm-4bars': ['rhythm_groove', 'melody_motif'],
    'motif-c-major-70bpm-4bars': ['version_review', 'listening_transcription', 'timeline_edit'],
    'motif-c-major-120bpm-4bars': ['version_review', 'timeline_edit', 'melody_motif'],
    'motif-a-minor-70bpm-4bars': ['version_review', 'listening_transcription'],
    'motif-g-major-90bpm-4bars': ['version_review', 'harmony_skeleton'],
    'phrase-c-major-1645-110bpm-8bars': ['mastering_loudness', 'song_sections', 'final_export']
  };
  assets.forEach(function (asset) {
    if (!Array.isArray(asset.skillIds) || !asset.skillIds.length) {
      asset.skillIds = (ASSET_SKILL_MAP[asset.id] || []).slice();
    }
  });

  // 多速度变体（同旋律，不同 BPM，便于速度/节拍比较与听辨）
  function tempoVariant(sourceId, id, bpm, title) {
    const base = assets.filter(function (a) { return a.id === sourceId; })[0];
    if (!base) throw new Error('变体源资产不存在: ' + sourceId);
    return layeredAsset(id, {
      title: title,
      description: base.description + '（' + bpm + ' BPM 变速版）',
      bpm: bpm,
      bars: base.bars,
      key: base.key,
      scale: base.scale,
      chords: base.chords.slice(),
      bass: base.bass.slice(),
      melody: base.notes.map(function (n) {
        return { bar: n.bar, step: n.step, pitch: n.midi, len: n.len };
      }),
      tags: (base.tags || []).concat(['tempo-variant']),
      style: base.style || 'core',
      skillIds: Array.isArray(base.skillIds) ? base.skillIds.slice() : []
    });
  }
  assets.push(tempoVariant('motif-c-major-100bpm-4bars', 'motif-c-major-70bpm-4bars', 70, 'C 大调 4 小节动机（70 BPM 慢速版）'));
  assets.push(tempoVariant('motif-c-major-100bpm-4bars', 'motif-c-major-120bpm-4bars', 120, 'C 大调 4 小节动机（120 BPM 快速版）'));
  assets.push(tempoVariant('motif-a-minor-90bpm-4bars', 'motif-a-minor-70bpm-4bars', 70, 'A 小调 4 小节动机（70 BPM 慢速版）'));
  assets.push(tempoVariant('motif-g-major-120bpm-4bars', 'motif-g-major-90bpm-4bars', 90, 'G 大调 6-4-1-5 动机（90 BPM 中速版）'));
  assets.push(tempoVariant('phrase-c-major-1645-120bpm-8bars', 'phrase-c-major-1645-110bpm-8bars', 110, 'C 大调 8 小节乐句（1645，110 BPM）'));

  assets.forEach(function (asset) {
    if (!Array.isArray(asset.skillIds) || !asset.skillIds.length) {
      asset.skillIds = (ASSET_SKILL_MAP[asset.id] || []).slice();
    }
  });
  return assets;
}

const assets = buildAssets();
const manifest = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  title: '自建教学音频片段库（路线 1：MIDI + 程序合成）',
  licenseNote: '所有音频与 MIDI 均由本脚本程序合成，不含第三方录音/采样；标记 original-synthetic-cc0。',
  sampleRate: SR,
  format: 'wav-16bit-mono',
  layers: {
    A: { description: '教学原子片段：单音/音程/音阶/分解和弦/节奏型，0.5–3 秒', count: assets.filter(function (a) { return a.layer === 'A'; }).length },
    B: { description: '旋律动机/乐句：4–8 小节可循环，5–20 秒，含 4/4、3/4 与 6/8 拍', count: assets.filter(function (a) { return a.layer === 'B'; }).length },
    C: { description: '风格示范短曲：20–60 秒，后续手工/授权制作，未包含在本批次', count: 0 }
  },
  assets: assets
};
fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'manifest.js'),
  '/* 自动生成：由 scripts/build-teaching-assets.js 从 manifest.json 生成，请勿手改 */\n' +
  '(function (root) {\n' +
  '  var manifest = ' + JSON.stringify(manifest, null, 2) + ';\n' +
  '  if (typeof module !== \'undefined\' && module.exports) module.exports = manifest;\n' +
  '  if (root) root.TEACHING_ASSETS = manifest;\n' +
  '})(typeof window !== \'undefined\' ? window : (typeof globalThis !== \'undefined\' ? globalThis : this));\n');
console.log('Built ' + assets.length + ' teaching assets (A=' + manifest.layers.A.count + ', B=' + manifest.layers.B.count + ')');
console.log('Manifest: ' + path.relative(ROOT, path.join(OUT_DIR, 'manifest.json')));
assets.forEach(function (asset) {
  console.log('  [' + asset.layer + '] ' + asset.id + ' · ' + asset.durationSec + 's · ' + asset.bpm + ' BPM · ' + asset.key + ' · ' + asset.audioBytes + 'B wav / ' + asset.midiBytes + 'B mid');
});
