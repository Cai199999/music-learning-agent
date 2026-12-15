/*
 * 生成示例音频：4536251 二段式前奏（C 大调，100 BPM，17 秒左右）
 * 用法：node prototype/samples/make-demo-4536251.js
 * 说明：纯合成示例，用来验证“真实音频上传 → 本地 DSP 分析”的通路，不是任何商业歌曲的音频。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SR = 22050;
const BPM = 100;
const beat = 60 / BPM;
const chordDur = beat * 4; // 每和弦 4 拍 = 2.4 秒
const chords = [
  { name: 'F', root: 87.31, notes: [174.61, 220.0, 261.63, 349.23] },
  { name: 'G', root: 98.0, notes: [196.0, 246.94, 293.66, 392.0] },
  { name: 'Em', root: 82.41, notes: [164.81, 196.0, 246.94, 329.63] },
  { name: 'Am', root: 110.0, notes: [220.0, 261.63, 329.63, 440.0] },
  { name: 'Dm', root: 73.42, notes: [146.83, 174.61, 220.0, 293.66] },
  { name: 'G', root: 98.0, notes: [196.0, 246.94, 293.66, 392.0] },
  { name: 'C', root: 65.41, notes: [130.81, 164.81, 196.0, 261.63] }
];
const total = chords.length * chordDur + 0.2;
const buf = new Float32Array(Math.floor(total * SR));

function add(freq, start, dur, amp, opts) {
  const o = opts || {};
  const attack = o.attack === undefined ? 0.02 : o.attack;
  const decay = o.decay === undefined ? 1.4 : o.decay;
  const harmonics = o.harmonics || 3;
  const startI = Math.floor(start * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i += 1) {
    const idx = startI + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / SR;
    let env = 1;
    if (t < attack) env = t / attack;
    const rel = dur - t;
    if (rel < 0.05) env *= Math.max(0, rel / 0.05);
    env *= Math.exp(-t * decay);
    let s = 0;
    for (let h = 1; h <= harmonics; h += 1) s += (1 / h) * Math.sin(2 * Math.PI * freq * h * t);
    buf[idx] += s * amp * env;
  }
}

chords.forEach(function (chord, idx) {
  const t0 = idx * chordDur;
  const secondHalf = idx >= 3; // 前半 F G Em 安静高音区；后半 Am Dm G C 加厚变低
  if (!secondHalf) {
    [0, 0.6, 1.2, 1.8].forEach(function (offset, k) {
      const freq = chord.notes[k % chord.notes.length] * 2;
      add(freq, t0 + offset, 0.55, 0.075, { attack: 0.03, decay: 1.8, harmonics: 2 });
    });
  } else {
    // 低音根音：慢衰减长音，给重量
    add(chord.root, t0, chordDur, 0.28, { attack: 0.02, decay: 0.12, harmonics: 3 });
    // 和弦铺底：持续支撑
    chord.notes.slice(0, 3).forEach(function (freq) {
      add(freq, t0 + 0.02, chordDur - 0.04, 0.12, { attack: 0.04, decay: 0.15, harmonics: 3 });
    });
    // 更密的分解音
    for (let k = 0; k < 8; k += 1) {
      const freq = chord.notes[k % chord.notes.length];
      add(freq, t0 + k * (chordDur / 8), 0.32, 0.1, { attack: 0.008, decay: 1.6, harmonics: 2 });
    }
  }
});

let peak = 0;
for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i]));
const gain = peak > 0 ? 0.85 / peak : 1;
const fadeIn = Math.floor(0.06 * SR);
const fadeOut = Math.floor(0.18 * SR);
for (let i = 0; i < buf.length; i += 1) {
  let g = gain;
  if (i < fadeIn) g *= i / fadeIn;
  if (i >= buf.length - fadeOut) g *= (buf.length - 1 - i) / fadeOut;
  buf[i] *= g;
}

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

const outPath = path.join(__dirname, 'demo-4536251.wav');
fs.writeFileSync(outPath, wav);
console.log('wrote ' + outPath + ' (' + wav.length + ' bytes, ' + total.toFixed(1) + 's, ' + SR + 'Hz mono)');
