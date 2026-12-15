/*
 * 生成单音旋律示例：C4 D4 E4 G4 E4 C4（do re mi sol mi do）
 * 用法：node prototype/samples/make-demo-melody.js
 * 说明：纯合成单音乐句，用来验证“实验性单音扒谱（哼唱/单音旋律 → 音符 → MIDI）”。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SR = 22050;
const TOTAL = 6.6;
const buf = new Float32Array(Math.floor(TOTAL * SR));

function addTone(startSec, durSec, freq, amp) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  for (let i = 0; i < len; i += 1) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / SR;
    let env = 1;
    if (t < 0.03) env = t / 0.03;
    const rel = durSec - t;
    if (rel < 0.08) env *= Math.max(0, rel / 0.08);
    const sample = Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * freq * 2 * t);
    buf[idx] += sample * amp * env;
  }
}

// 每个音 0.85 秒，音之间留 0.15 秒空隙
[
  [0.1, 261.63], // C4
  [1.1, 293.66], // D4
  [2.1, 329.63], // E4
  [3.1, 392.0],  // G4
  [4.1, 329.63], // E4
  [5.1, 261.63]  // C4
].forEach(function (pair) {
  addTone(pair[0], 0.85, pair[1], 0.4);
});

let peak = 0;
for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i]));
const gain = peak > 0 ? 0.8 / peak : 1;
for (let i = 0; i < buf.length; i += 1) buf[i] *= gain;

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

const outPath = path.join(__dirname, 'demo-monophonic-melody.wav');
fs.writeFileSync(outPath, wav);
console.log('wrote ' + outPath + ' (' + wav.length + ' bytes, ' + TOTAL.toFixed(1) + 's, ' + SR + 'Hz mono)');
