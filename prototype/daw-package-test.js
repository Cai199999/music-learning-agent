/*
 * DAW 交接包模块测试（无依赖）
 * 用法：node prototype/daw-package-test.js
 */
'use strict';

const assert = require('assert');
const DP = require('./daw-package.js');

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

function sampleProject() {
  return {
    title: '夏夜 告别',
    bars: 8,
    tempo: 82,
    key: 'C major',
    source: 'audio',
    tracks: {
      melody: [{ bar: 0, step: 0, pitch: 60, len: 2 }],
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
      bass: ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2'],
      drums: ['basic', 'none', 'basic', 'fill', 'basic', 'basic', 'basic', 'fill']
    },
    formId: 'chorus-30s',
    formTitle: '30 秒副歌',
    sections: [
      { id: 'sec-a', name: '主歌', startBar: 0, bars: 4, energy: 0.4, tracks: { melody: true, chords: true, bass: true, drums: false } },
      { id: 'sec-b', name: '副歌', startBar: 4, bars: 4, energy: 0.86, tracks: { melody: true, chords: true, bass: true, drums: true } }
    ],
    instruments: { melody: 'piano', chords: 'guitar', bass: 'bass' },
    lyrics: { lines: [{ id: 'line-1', text: '夏天的风吹过', startBar: 0, bars: 4 }] },
    mix: { tracks: { melody: { gain: 0.8, pan: 0 } }, master: { gain: 1 } },
    mastering: { enabled: true, eq: { low: 0, mid: 0, high: 0 }, comp: { enabled: false }, limiter: { enabled: true, threshold: -1 }, targetLufs: -14 },
    audioTracks: [{ id: 'audio-1', name: '主唱', kind: 'vocal', source: 'recording', fileName: 'vocal.wav', startBar: 1, offsetSec: 0.5, durationSec: 5, fadeInSec: 0.2, fadeOutSec: 0.3, blobKey: 'secret-blob-key' }],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }]
  };
}

check('buildProjectNotes 汇总工程/歌词/混音/母带/音频轨/文件清单且不含音频二进制', function () {
  const project = sampleProject();
  const notes = DP.buildProjectNotes(project, {
    exportedAt: '2026-12-16T09:00:00.000Z',
    midiFileName: 'summer.mid',
    notesFileName: 'summer-daw.json',
    stems: [
      { trackId: 'melody', label: '主旋律', fileName: 'stem-melody.wav', bytes: 1000, durationSec: 16 },
      { trackId: 'audio-1', label: '主唱', fileName: 'stem-vocal.wav', bytes: 2000, durationSec: 5 },
      { trackId: 'synth-1', label: '弦乐铺底', fileName: 'stem-strings.wav', bytes: 3000, durationSec: 16 }
    ]
  });
  assert.strictEqual(notes.format, DP.FORMAT);
  assert.strictEqual(notes.version, DP.VERSION);
  assert.strictEqual(notes.exportedAt, '2026-12-16T09:00:00.000Z');
  assert.strictEqual(notes.project.title, '夏夜 告别');
  assert.strictEqual(notes.project.bars, 8);
  assert.strictEqual(notes.project.tempo, 82);
  assert.strictEqual(notes.project.timeSignature, '4/4');
  assert.strictEqual(notes.project.formId, 'chorus-30s');
  assert.strictEqual(notes.project.formTitle, '30 秒副歌');
  assert.strictEqual(notes.sections.length, 2);
  assert.strictEqual(notes.sections[0].tracks.drums, false);
  assert.strictEqual(notes.sections[0].energy, 0.4);
  assert.strictEqual(notes.sections[1].energy, 0.86);
  assert.deepStrictEqual(notes.harmony.chords, project.tracks.chords);
  assert.deepStrictEqual(notes.harmony.drums, project.tracks.drums);
  assert.deepStrictEqual(notes.melody, [{ bar: 0, step: 0, pitch: 60, len: 2 }]);
  assert.strictEqual(notes.lyrics[0].text, '夏天的风吹过');
  assert.strictEqual(notes.mix.tracks.melody.gain, 0.8);
  assert.strictEqual(notes.mastering.targetLufs, -14);
  assert.strictEqual(notes.audioTracks.length, 1);
  assert.strictEqual(notes.audioTracks[0].stemFile, 'stem-vocal.wav');
  assert.strictEqual(notes.synthTracks.length, 1);
  assert.strictEqual(notes.synthTracks[0].name, '弦乐铺底');
  assert.strictEqual(notes.synthTracks[0].instrument, 'strings');
  assert.strictEqual(notes.synthTracks[0].stemFile, 'stem-strings.wav');
  assert.ok(!('blobKey' in notes.audioTracks[0]));
  assert.strictEqual(notes.files.midi.fileName, 'summer.mid');
  assert.strictEqual(notes.files.stems.length, 3);
  assert.strictEqual(notes.files.notes.fileName, 'summer-daw.json');
  assert.ok(Array.isArray(notes.handoffNotes) && notes.handoffNotes.length >= 3);
  assert.deepStrictEqual(DP.summarizeHandoff(notes), {
    bars: 8, sections: 2, melodyNotes: 1, lyricsLines: 1, audioTracks: 1, synthTracks: 1, stems: 3,
    midiFileName: 'summer.mid', notesFileName: 'summer-daw.json'
  });
});

check('buildProjectNotes 对残缺/空工程安全兜底', function () {
  const notes = DP.buildProjectNotes({});
  assert.strictEqual(notes.format, DP.FORMAT);
  assert.strictEqual(notes.project.bars, 8);
  assert.strictEqual(notes.project.tempo, 72);
  assert.strictEqual(notes.project.key, 'A minor');
  assert.deepStrictEqual(notes.sections, []);
  assert.deepStrictEqual(notes.lyrics, []);
  assert.deepStrictEqual(notes.audioTracks, []);
  assert.strictEqual(notes.files.stems.length, 0);
  assert.deepStrictEqual(DP.summarizeHandoff({}), {
    bars: 0, sections: 0, melodyNotes: 0, lyricsLines: 0, audioTracks: 0, synthTracks: 0, stems: 0, midiFileName: '', notesFileName: ''
  });
  assert.deepStrictEqual(notes.synthTracks, []);
});

check('buildDawPackageFileName 清理非法字符并带可选后缀', function () {
  assert.strictEqual(DP.buildDawPackageFileName({ title: '夏夜 告别' }), '夏夜-告别-daw-handoff.json');
  assert.strictEqual(DP.buildDawPackageFileName({ title: 'a/b:c' }, { stamp: 'v2' }), 'a-b-c-daw-handoff-v2.json');
  assert.strictEqual(DP.buildDawPackageFileName({ title: '' }), 'expression-project-daw-handoff.json');
});

check('buildZip 生成无压缩 ZIP：本地头/中央目录/EOCD/CRC32 正确', function () {
  assert.strictEqual(DP.crc32(new TextEncoder().encode('hello')), 0x3610a686);
  const zip = DP.buildZip([
    { name: 'readme.txt', data: 'hello' },
    { name: '分轨/melody.wav', data: new Uint8Array([82, 73, 70, 70]) }
  ], { date: '2026-12-16T10:00:00.000Z' });
  assert.ok(zip instanceof Uint8Array);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // 本地文件头
  assert.strictEqual(view.getUint32(0, true), 0x04034b50);
  assert.strictEqual(view.getUint16(8, true), 0); // store
  assert.strictEqual(view.getUint32(14, true), 0x3610a686);
  assert.strictEqual(view.getUint32(18, true), 5);
  assert.strictEqual(view.getUint16(26, true), 10);
  assert.strictEqual(String.fromCharCode.apply(null, Array.from(zip.slice(30, 40))), 'readme.txt');
  assert.strictEqual(String.fromCharCode.apply(null, Array.from(zip.slice(40, 45))), 'hello');
  // EOCD 位于末尾
  const eocdPos = zip.length - 22;
  assert.strictEqual(view.getUint32(eocdPos, true), 0x06054b50);
  assert.strictEqual(view.getUint16(eocdPos + 10, true), 2);
  assert.ok(view.getUint32(eocdPos + 12, true) > 0);
  // 第二个文件数据位于本地头之后
  const secondLocalOffset = 30 + 10 + 5;
  assert.strictEqual(view.getUint32(secondLocalOffset, true), 0x04034b50);
  assert.deepStrictEqual(Array.from(zip.slice(secondLocalOffset + 30 + view.getUint16(secondLocalOffset + 26, true),
    secondLocalOffset + 30 + view.getUint16(secondLocalOffset + 26, true) + 4)), [82, 73, 70, 70]);
  assert.strictEqual(DP.buildDawZipFileName({ title: 'Love Song' }), 'Love-Song-daw-handoff.zip');
  assert.strictEqual(DP.buildDawZipFileName({ title: 'a/b c' }, { stamp: 'v2' }), 'a-b-c-daw-handoff-v2.zip');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
