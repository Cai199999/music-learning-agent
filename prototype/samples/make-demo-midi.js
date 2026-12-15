/*
 * 生成示例 MIDI：
 * - demo-melody.mid：只有单音旋律（C4 D4 E4 G4 E4 C4，90 BPM）
 * - demo-project.mid：旋律 + 和弦轨 + 贝斯轨（完整 8 小节工程回环示例，96 BPM）
 * 用法：node prototype/samples/make-demo-midi.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const L = require('../logic.js');

const melodyOnly = {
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

const fullProject = {
  tempo: 96,
  scale: 'C major',
  melody: [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 64 },
    { bar: 0, step: 4, pitch: 67 },
    { bar: 0, step: 6, pitch: 64 },
    { bar: 1, step: 0, pitch: 62 },
    { bar: 1, step: 2, pitch: 65 },
    { bar: 1, step: 4, pitch: 69 },
    { bar: 1, step: 6, pitch: 65 }
  ],
  chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'],
  bass: ['A2', 'F2', 'C3', 'G2', 'A2', 'F2', 'C3', 'G2']
};

[
  ['demo-melody.mid', melodyOnly, '6 melody notes, 90 BPM'],
  ['demo-project.mid', fullProject, '8 melody notes + 8 chords + 8 bass, 96 BPM']
].forEach(function (entry) {
  const bytes = L.buildMidi(entry[1]);
  const outPath = path.join(__dirname, entry[0]);
  fs.writeFileSync(outPath, Buffer.from(bytes));
  console.log('wrote ' + outPath + ' (' + bytes.length + ' bytes, ' + entry[2] + ')');
});
