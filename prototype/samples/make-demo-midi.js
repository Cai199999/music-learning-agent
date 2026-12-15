/*
 * 生成可导入 8 小节工程的示例 MIDI：C4 D4 E4 G4 E4 C4（90 BPM）
 * 用法：node prototype/samples/make-demo-midi.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const L = require('../logic.js');

const project = {
  tempo: 90,
  scale: 'C major',
  melody: [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 62 },
    { bar: 0, step: 4, pitch: 64 },
    { bar: 0, step: 6, pitch: 67 },
    { bar: 1, step: 0, pitch: 64 },
    { bar: 1, step: 2, pitch: 60 }
  ],
  chords: [],
  bass: []
};

const bytes = L.buildMidi(project);
const outPath = path.join(__dirname, 'demo-melody.mid');
fs.writeFileSync(outPath, Buffer.from(bytes));
console.log('wrote ' + outPath + ' (' + bytes.length + ' bytes, 6 notes, 90 BPM)');
