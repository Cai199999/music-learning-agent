/*
 * 生成音频评估基线用的合成样本（16000Hz 16-bit mono WAV）
 * 用法：node prototype/samples/make-eval-samples.js
 * 产物：
 *   eval-g-major-6415.wav      G 大调 120 BPM 6-4-1-5
 *   eval-dminor-slow.wav        D 小调 90 BPM Dm-Bb-F-C 进行
 *   eval-borrowed-cmajor.wav    C 大调 100 BPM 副歌前借用 Ab（♭VI）
 *   eval-fedup-noise.wav        高频噪声短促重复动机（失真/短促/固定音型）
 *   eval-fmajor-251.wav         F 大调 96 BPM 2-5-1（Gm-C-F-Dm 两遍）
 *   eval-cmajor-251.wav         C 大调 84 BPM 2-5-1（Dm-G-C-Am 两遍）
 * 说明：均为合成音频，仅用于回归评估，不代表真实商业录音。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SR = 16000;

function writeWav(fileName, buf) {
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
  const outPath = path.join(__dirname, fileName);
  fs.writeFileSync(outPath, wav);
  console.log('wrote ' + outPath + ' (' + wav.length + ' bytes, ' + (buf.length / SR).toFixed(1) + 's)');
}

function addTone(buf, startSec, durSec, freq, amp, opts) {
  const o = opts || {};
  const attack = o.attack === undefined ? 0.015 : o.attack;
  const delay = o.delay === undefined ? 0.01 : o.delay;
  const decay = o.decay === undefined ? 0.8 : o.decay;
  const harmonics = o.harmonics || 2;
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  for (let i = 0; i < len; i += 1) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / SR;
    let env = 1;
    if (t < attack) env = t / attack;
    const rel = durSec - t;
    if (rel < 0.05) env *= Math.max(0, rel / 0.05);
    env *= Math.exp(-t * decay);
    let sum = 0;
    for (let h = 1; h <= harmonics; h += 1) sum += (1 / h) * Math.sin(2 * Math.PI * freq * h * t);
    buf[idx] += sum * amp * env * delay / Math.max(delay, 0.0001);
  }
}

function normalize(buf, peakTarget) {
  let peak = 0;
  for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i]));
  const gain = peak > 0 ? peakTarget / peak : 1;
  for (let i = 0; i < buf.length; i += 1) buf[i] *= gain;
}

function synthChordSong(fileName, bpm, chords, chordMap) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const buf = new Float32Array(Math.floor(chords.length * barDur * SR));
  // 每拍一个短促 click（每 4 拍重音），让节拍/和弦窗口对齐更接近真实伴奏
  for (let bar = 0; bar < chords.length; bar += 1) {
    for (let b = 0; b < 4; b += 1) {
      const t = bar * barDur + b * beat;
      const accent = b === 0;
      const start = Math.floor(t * SR);
      const len = Math.floor(0.045 * SR);
      for (let i = 0; i < len; i += 1) {
        const idx = start + i;
        if (idx >= buf.length) break;
        const tt = i / SR;
        const env = Math.exp(-tt * 90);
        buf[idx] += Math.sin(2 * Math.PI * (accent ? 1800 : 1200) * tt) * (accent ? 0.09 : 0.055) * env;
      }
    }
  }
  chords.forEach(function (name, barIndex) {
    const chord = chordMap[name];
    const t0 = barIndex * barDur;
    // 低音根音
    addTone(buf, t0, barDur, chord.bass, 0.24, { attack: 0.02, decay: 0.15, harmonics: 3 });
    // 和弦铺底
    chord.notes.slice(0, 3).forEach(function (freq) {
      addTone(buf, t0 + 0.01, barDur - 0.03, freq, 0.085, { attack: 0.04, decay: 0.18, harmonics: 2 });
    });
    // 八分音符分解，保证起音清晰、可估计 BPM
    const eighth = beat / 2;
    const steps = Math.round(barDur / eighth);
    for (let k = 0; k < steps; k += 1) {
      const freq = chord.notes[k % chord.notes.length] * (k % 4 === 3 ? 2 : 1);
      addTone(buf, t0 + k * eighth, eighth * 0.9, freq, 0.11, { attack: 0.008, decay: 2.4, harmonics: 2 });
    }
  });
  normalize(buf, 0.82);
  writeWav(fileName, buf);
}

function main() {
  const chords = {
    Em: { bass: 82.41, notes: [164.81, 196.0, 246.94, 329.63] },
    C: { bass: 65.41, notes: [130.81, 164.81, 196.0, 261.63] },
    G: { bass: 98.0, notes: [196.0, 246.94, 293.66, 392.0] },
    D: { bass: 73.42, notes: [146.83, 185.0, 220.0, 293.66] },
    Dm: { bass: 73.42, notes: [146.83, 174.61, 220.0, 293.66] },
    Bb: { bass: 116.54, notes: [116.54, 146.83, 174.61, 233.08] },
    F: { bass: 87.31, notes: [174.61, 220.0, 261.63, 349.23] },
    Ab: { bass: 103.83, notes: [207.65, 261.63, 311.13, 415.3] },
    Gm: { bass: 98.0, notes: [196.0, 233.08, 293.66, 392.0] },
    Am: { bass: 110.0, notes: [220.0, 261.63, 329.63, 440.0] }
  };
  synthChordSong('eval-g-major-6415.wav', 120, ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'], chords);
  synthChordSong('eval-dminor-slow.wav', 90, ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'Dm'], chords);
  synthChordSong('eval-borrowed-cmajor.wav', 100, ['C', 'F', 'C', 'G', 'C', 'F', 'Ab', 'C'], chords);
  synthChordSong('eval-fmajor-251.wav', 96, ['Gm', 'C', 'F', 'Dm', 'Gm', 'C', 'F', 'F'], chords);
  synthChordSong('eval-cmajor-251.wav', 84, ['Dm', 'G', 'C', 'Am', 'Dm', 'G', 'C', 'C'], chords);

  // 高频噪声短促重复动机
  const noisy = new Float32Array(Math.floor(4.0 * SR));
  let state = 7;
  for (let t = 0; t < 3.9; t += 0.125) {
    const start = Math.floor(t * SR);
    const len = Math.floor(0.085 * SR);
    for (let i = 0; i < len; i += 1) {
      const idx = start + i;
      if (idx >= noisy.length) break;
      state = (state * 1664525 + 1013904223) >>> 0;
      const white = (state / 4294967296) * 2 - 1;
      const tt = i / SR;
      const env = Math.min(1, tt / 0.004) * Math.min(1, Math.max(0, (0.085 - tt) / 0.01));
      noisy[idx] += white * 0.65 * env;
    }
  }
  normalize(noisy, 0.9);
  writeWav('eval-fedup-noise.wav', noisy);
}

main();
