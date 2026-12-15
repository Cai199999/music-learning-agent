/*
 * 真实音频分析逻辑测试（Node 直接运行，不需要浏览器）
 * 用法：node prototype/audio-analysis-test.js
 */
'use strict';

const assert = require('assert');
const AA = require('./audio-analysis.js');

const SR = 22050;

function makeBuffer(seconds) {
  return new Float32Array(Math.floor(SR * seconds));
}

function addTone(buf, startSec, durSec, freq, amp, options) {
  const opts = options || {};
  const attack = opts.attack === undefined ? 0.02 : opts.attack;
  const release = opts.release === undefined ? 0.08 : opts.release;
  const decay = opts.decay || 0;
  const start = Math.floor(startSec * SR);
  const length = Math.floor(durSec * SR);
  for (let i = 0; i < length; i += 1) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / SR;
    let env = 1;
    if (t < attack) env = t / attack;
    if (t > durSec - release) env = Math.max(0, (durSec - t) / release);
    if (decay) env *= Math.exp(-t * decay);
    let sample = Math.sin(2 * Math.PI * freq * t);
    if (opts.harmonics) {
      for (let h = 2; h <= opts.harmonics; h += 1) {
        sample += (0.35 / h) * Math.sin(2 * Math.PI * freq * h * t);
      }
    }
    buf[idx] += sample * amp * env;
  }
}

function addNoiseBurst(buf, startSec, durSec, amp, seed) {
  const start = Math.floor(startSec * SR);
  const length = Math.floor(durSec * SR);
  let state = seed || 1;
  for (let i = 0; i < length; i += 1) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    state = (state * 1664525 + 1013904223) >>> 0;
    const white = (state / 4294967296) * 2 - 1;
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.min(1, Math.max(0, (durSec - t) / 0.01));
    buf[idx] += white * amp * env;
  }
}

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

function hasTechnique(result, id) {
  return result.techniques.some(function (t) { return t.id === id; });
}

function techniqueIds(result) {
  return result.techniques.map(function (t) { return t.id; }).join(', ');
}

// ---------------- 测试 1：安静小调 + 后半加厚 + 音区下落 ----------------
const softMinor = makeBuffer(8);
// 前半：高音区、稀疏、轻
[523.25, 659.25, 783.99, 659.25].forEach(function (freq, i) {
  addTone(softMinor, i * 0.9, 0.55, freq, 0.1, { attack: 0.04, release: 0.15, decay: 1.2 });
});
// 后半：加入低音与和声层，更密更响，音区更低
[440, 523.25, 659.25].forEach(function (freq, i) {
  addTone(softMinor, i * 1.3, 1.1, freq, 0.08, { attack: 0.05, release: 0.2, decay: 0.8 });
});
for (let t = 4.0; t < 7.8; t += 0.45) {
  addTone(softMinor, t, 0.4, 220, 0.25, { attack: 0.01, release: 0.08 });
  addTone(softMinor, t, 0.4, 261.63, 0.16, { attack: 0.01, release: 0.08 });
  addTone(softMinor, t, 0.4, 329.63, 0.14, { attack: 0.01, release: 0.08 });
  addTone(softMinor, t, 0.4, 110, 0.2, { attack: 0.02, release: 0.1 });
}
const softResult = AA.analyzePcm(softMinor, SR);

check('分析结果包含完整字段', function () {
  assert.strictEqual(softResult.engine, 'heuristic-dsp-v1');
  assert.ok(softResult.features.durationSec >= 7.9);
  assert.ok(Array.isArray(softResult.techniques) && softResult.techniques.length >= 1);
  assert.ok(Array.isArray(softResult.similarTechniques));
  assert.ok(Array.isArray(softResult.creationMethod) && softResult.creationMethod.length === 5);
  assert.ok(Array.isArray(softResult.expression.candidates) && softResult.expression.candidates.length === 3);
  assert.ok(typeof softResult.expression.axes.brightness === 'number');
  assert.ok(Array.isArray(softResult.segments) && softResult.segments.length >= 3);
  const candidateSum = softResult.expression.candidates.reduce(function (s, c) { return s + c.score; }, 0);
  assert.ok(Math.abs(candidateSum - 100) <= 1, '表达候选比例合计应为 100');
});

check('安静小调片段检测出小调/下落/逐层/柔和技法', function () {
  assert.ok(hasTechnique(softResult, 'minorColor'), '应检测 minorColor，实际: ' + techniqueIds(softResult));
  assert.ok(hasTechnique(softResult, 'layer'), '应检测 layer，实际: ' + techniqueIds(softResult));
  assert.ok(hasTechnique(softResult, 'descending'), '应检测 descending，实际: ' + techniqueIds(softResult));
  assert.ok(hasTechnique(softResult, 'softTimbre'), '应检测 softTimbre，实际: ' + techniqueIds(softResult));
  assert.ok(hasTechnique(softResult, 'contrast'), '应检测 contrast，实际: ' + techniqueIds(softResult));
});

check('安静小调片段给出相似技法与创作方法证据', function () {
  assert.ok(softResult.similarTechniques.length >= 2);
  softResult.similarTechniques.forEach(function (item) {
    assert.ok(item.id && item.name && item.relation && item.from);
  });
  assert.ok(softResult.creationMethod.every(function (step) { return step.title && step.detail; }));
  assert.ok(softResult.creationMethod[1].detail.indexOf('dB') !== -1);
});

check('表达候选不强制单一感受，偏安静/告别/歉意', function () {
  const topKeys = softResult.expression.candidates.map(function (c) { return c.key; });
  assert.ok(topKeys.some(function (k) { return ['lonely', 'apology', 'summerEnd', 'warm'].indexOf(k) !== -1; }), '实际候选: ' + topKeys.join(', '));
  assert.ok(softResult.expression.axes.density < 0.4);
});

// ---------------- 测试 2：高能量噪声短促重复（失真/短促/固定音型） ----------------
const noisy = makeBuffer(4);
for (let t = 0; t < 3.9; t += 0.125) {
  addNoiseBurst(noisy, t, 0.085, 0.65, Math.round(t * 1000) + 7);
}
const noisyResult = AA.analyzePcm(noisy, SR);

check('噪声短促片段检测出失真/短促动机/固定音型', function () {
  assert.ok(hasTechnique(noisyResult, 'distortion'), '应检测 distortion，实际: ' + techniqueIds(noisyResult));
  assert.ok(hasTechnique(noisyResult, 'shortMotif'), '应检测 shortMotif，实际: ' + techniqueIds(noisyResult));
  assert.ok(hasTechnique(noisyResult, 'fixedPattern'), '应检测 fixedPattern，实际: ' + techniqueIds(noisyResult));
});

check('噪声短促片段表达候选偏愤怒/紧张，粗糙轴偏粗', function () {
  const top = noisyResult.expression.candidates[0].key;
  assert.ok(top === 'fedup' || top === 'tension', '实际: ' + JSON.stringify(noisyResult.expression.candidates));
  assert.ok(noisyResult.expression.axes.roughness > 0.2, '粗糙轴应偏粗: ' + noisyResult.expression.axes.roughness);
});

// ---------------- 测试 3：4536251 和弦进行（F G Em Am Dm G C） ----------------
const progression = [
  [174.61, 220.0, 261.63], // F
  [196.0, 246.94, 293.66], // G
  [164.81, 196.0, 246.94], // Em
  [220.0, 261.63, 329.63], // Am
  [146.83, 174.61, 220.0], // Dm
  [196.0, 246.94, 293.66], // G
  [130.81, 164.81, 196.0]  // C
];
const chordBuf = makeBuffer(progression.length * 2);
progression.forEach(function (chord, index) {
  chord.forEach(function (freq) {
    addTone(chordBuf, index * 2, 1.95, freq, 0.14, { attack: 0.015, release: 0.06 });
  });
});
const chordResult = AA.analyzePcm(chordBuf, SR);

check('4536251 和弦进行被识别为 C 大调附近并输出和弦序列', function () {
  const chords = chordResult.features.chords.map(function (c) { return c.label; });
  console.log('  [调试] key=' + chordResult.features.key.label + ' (' + chordResult.features.key.confidence + ') chords=' + chords.join(' → '));
  assert.ok(chordResult.features.key.tonic !== null);
  const expected = ['F', 'G', 'Em', 'Am', 'Dm', 'C'];
  const hit = expected.filter(function (name) {
    return chordResult.features.chordProgression.indexOf(name) !== -1;
  });
  assert.ok(hit.length >= 5, '应识别出大部分预期和弦，实际: ' + chordResult.features.chordProgression.join(', '));
  assert.ok(chordResult.features.chordProgression.length >= 5);
});

check('和弦片段输出片段结构，且歌词/音符不被修改（只读分析）', function () {
  const before = Array.from(chordBuf.slice(0, 100));
  AA.analyzePcm(chordBuf, SR);
  const after = Array.from(chordBuf.slice(0, 100));
  assert.deepStrictEqual(before, after);
  assert.ok(chordResult.segments.length >= 3);
  assert.ok(chordResult.limitations.length >= 3);
});

check('高采样率（48kHz）重采样后和弦与调性结论一致', function () {
  const ratio = 48000 / SR;
  const up = new Float32Array(Math.floor(chordBuf.length * ratio));
  for (let i = 0; i < up.length; i += 1) {
    const pos = i / ratio;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    up[i] = chordBuf[i0] * (1 - frac) + (chordBuf[i0 + 1] || 0) * frac;
  }
  const res = AA.analyzePcm(up, 48000);
  assert.strictEqual(res.features.key.mode, 'major');
  assert.strictEqual(res.features.key.tonic, 0, '48kHz 下仍应判定为 C 大调，实际: ' + res.features.key.label);
  ['F', 'G', 'Em', 'Am', 'Dm', 'C'].forEach(function (name) {
    assert.ok(res.features.chordProgression.indexOf(name) !== -1, '48kHz 下应识别 ' + name + '，实际: ' + res.features.chordProgression.join(', '));
  });
});

// ---------------- 测试 4：实验性单音扒谱（YIN 音高跟踪） ----------------
const melodyBuf = makeBuffer(6.6);
[
  [0.1, 261.63], // C4
  [1.1, 293.66], // D4
  [2.1, 329.63], // E4
  [3.1, 392.0],  // G4
  [4.1, 329.63], // E4
  [5.1, 261.63]  // C4
].forEach(function (pair) {
  addTone(melodyBuf, pair[0], 0.85, pair[1], 0.4, { attack: 0.03, release: 0.08, harmonics: 2 });
});
const melodyResult = AA.extractMelody(melodyBuf, SR);

function readU16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}
function readU32BE(bytes, offset) {
  return ((bytes[offset] << 24) >>> 0) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
}
function readVlq(bytes, pos) {
  let value = 0;
  let byte;
  do {
    byte = bytes[pos];
    pos += 1;
    value = (value << 7) | (byte & 0x7F);
  } while (byte & 0x80);
  return { value: value, pos: pos };
}
function parseMidi(bytes) {
  assert.strictEqual(String.fromCharCode.apply(null, Array.from(bytes.slice(0, 4))), 'MThd');
  assert.strictEqual(readU32BE(bytes, 4), 6);
  const format = readU16BE(bytes, 8);
  const tracks = readU16BE(bytes, 10);
  const division = readU16BE(bytes, 12);
  assert.strictEqual(String.fromCharCode.apply(null, Array.from(bytes.slice(14, 18))), 'MTrk');
  const trackLen = readU32BE(bytes, 18);
  const start = 22;
  const end = start + trackLen;
  assert.strictEqual(end, bytes.length);
  let pos = start;
  let noteOn = 0;
  let noteOff = 0;
  let tempoMicros = null;
  let endOfTrack = false;
  let totalTicks = 0;
  while (pos < end) {
    const delta = readVlq(bytes, pos);
    pos = delta.pos;
    totalTicks += delta.value;
    const status = bytes[pos];
    pos += 1;
    if (status === 0xFF) {
      const type = bytes[pos];
      pos += 1;
      const len = readVlq(bytes, pos);
      pos = len.pos;
      if (type === 0x51) {
        tempoMicros = ((bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2]);
      }
      if (type === 0x2F) endOfTrack = true;
      pos += len.value;
    } else if (status === 0x90) {
      const velocity = bytes[pos + 1];
      pos += 2;
      if (velocity > 0) noteOn += 1;
    } else if (status === 0x80) {
      pos += 2;
      noteOff += 1;
    } else if (status === 0xC0) {
      pos += 1;
    } else {
      throw new Error('未预期 MIDI 状态字节: 0x' + status.toString(16));
    }
  }
  return {
    format: format,
    tracks: tracks,
    division: division,
    noteOn: noteOn,
    noteOff: noteOff,
    tempoMicros: tempoMicros,
    endOfTrack: endOfTrack,
    totalTicks: totalTicks
  };
}

check('单音旋律提取：6 个音高、时值、音域正确', function () {
  assert.strictEqual(melodyResult.method, 'yin-monophonic-v1');
  assert.strictEqual(melodyResult.noteCount, 6, '实际: ' + JSON.stringify(melodyResult.notes));
  const midis = melodyResult.notes.map(function (n) { return n.midi; });
  assert.deepStrictEqual(midis, [60, 62, 64, 67, 64, 60]);
  assert.deepStrictEqual(melodyResult.notes.map(function (n) { return n.note; }), ['C4', 'D4', 'E4', 'G4', 'E4', 'C4']);
  melodyResult.notes.forEach(function (note) {
    assert.ok(note.start >= 0 && note.start < 6.6);
    assert.ok(note.dur > 0.5 && note.dur < 1.2, '时值异常: ' + note.dur);
    assert.ok(note.confidence >= 0.8);
    assert.ok(Math.abs(note.cents) <= 50);
  });
  for (let i = 1; i < melodyResult.notes.length; i += 1) {
    assert.ok(melodyResult.notes[i].start > melodyResult.notes[i - 1].start);
  }
  assert.strictEqual(melodyResult.range.minNote, 'C4');
  assert.strictEqual(melodyResult.range.maxNote, 'G4');
  assert.ok(melodyResult.limitations.length >= 3);
});

check('单音旋律提取：白噪声不误报音符', function () {
  const noise = makeBuffer(3);
  let state = 1;
  for (let i = 0; i < noise.length; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    noise[i] = ((state / 4294967296) * 2 - 1) * 0.5;
  }
  const result = AA.extractMelody(noise, SR);
  assert.strictEqual(result.noteCount, 0, '噪声不应解析出旋律: ' + JSON.stringify(result.notes));
  assert.strictEqual(result.range, null);
});

check('单音旋律提取：48kHz 重采样后仍识别相同旋律', function () {
  const ratio = 48000 / SR;
  const up = new Float32Array(Math.floor(melodyBuf.length * ratio));
  for (let i = 0; i < up.length; i += 1) {
    const pos = i / ratio;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    up[i] = melodyBuf[i0] * (1 - frac) + (melodyBuf[i0 + 1] || 0) * frac;
  }
  const result = AA.extractMelody(up, 48000);
  assert.strictEqual(result.noteCount, 6);
  assert.deepStrictEqual(result.notes.map(function (n) { return n.midi; }), [60, 62, 64, 67, 64, 60]);
});

check('旋律 MIDI 导出：format 0、速度、音符数、结束标记正确', function () {
  const midi = AA.buildMelodyMidi(melodyResult.notes, 100);
  const parsed = parseMidi(midi);
  assert.strictEqual(parsed.format, 0);
  assert.strictEqual(parsed.tracks, 1);
  assert.strictEqual(parsed.division, 480);
  assert.strictEqual(parsed.noteOn, 6);
  assert.strictEqual(parsed.noteOff, 6);
  assert.strictEqual(parsed.tempoMicros, 600000); // 100 BPM
  assert.strictEqual(parsed.endOfTrack, true);
  assert.ok(parsed.totalTicks > 0);
});

// ---------------- 测试 5：借用和弦 / 调外和弦检测 ----------------
const borrowedBuf = makeBuffer(16);
const borrowedChords = [
  [130.81, 164.81, 196.0],   // C
  [174.61, 220.0, 261.63],   // F
  [130.81, 164.81, 196.0],   // C
  [196.0, 246.94, 293.66],   // G
  [130.81, 164.81, 196.0],   // C
  [174.61, 220.0, 261.63],   // F
  [207.65, 261.63, 311.13],  // Ab（C 大调外，借用和弦）
  [130.81, 164.81, 196.0]    // C
];
borrowedChords.forEach(function (chord, index) {
  chord.forEach(function (freq) {
    addTone(borrowedBuf, index * 2, 1.95, freq, 0.14, { attack: 0.015, release: 0.06 });
  });
});
const borrowedResult = AA.analyzePcm(borrowedBuf, SR);

check('借用和弦检测：C 大调中加入 Ab 三和弦会标出 borrowedChord', function () {
  assert.strictEqual(borrowedResult.features.key.label, 'C 大调');
  assert.ok(hasTechnique(borrowedResult, 'borrowedChord'), '应检测 borrowedChord，实际: ' + techniqueIds(borrowedResult) + ' chords=' + borrowedResult.features.chordProgression.join(','));
  const tech = borrowedResult.techniques.filter(function (t) { return t.id === 'borrowedChord'; })[0];
  assert.ok(tech.evidence.indexOf('Ab') !== -1, tech.evidence);
  assert.ok(borrowedResult.similarTechniques.some(function (s) { return s.name === '借用和弦 / 调式交替' || s.id === 'borrowedChord'; }) ||
    borrowedResult.techniques.some(function (t) { return t.id === 'borrowedChord'; }));
});

check('空音频抛出明确错误', function () {
  assert.throws(function () { AA.analyzePcm(new Float32Array(0), SR); }, /没有可分析的音频数据/);
  assert.throws(function () { AA.extractMelody(new Float32Array(0), SR); }, /没有可分析的音频数据/);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
