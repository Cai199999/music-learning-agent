/*
 * 纯逻辑测试：意图 → 课程、草稿 → 诊断、建议只读、MIDI 导出。
 * 运行：node prototype/test-logic.js
 */
'use strict';

const assert = require('assert');
const L = require('./logic.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (err) {
    console.error('  ✗ ' + name);
    console.error('    ' + err.message);
    process.exitCode = 1;
  }
}

console.log('\n[1] 默认草稿与课程示例');

test('默认草稿有 3 个音，不是白卷', function () {
  const p = L.createDefaultProject();
  assert.strictEqual(p.melody.length, 3);
  assert.strictEqual(p.chords.length, 8);
  assert.strictEqual(p.bass.length, 8);
});

test('课程示例的音符都在合法范围', function () {
  L.COURSE_EXAMPLE.melody.forEach(function (n) {
    assert.ok(n.bar >= 0 && n.bar < 8, 'bar out of range');
    assert.ok(n.step >= 0 && n.step < 8, 'step out of range');
    assert.ok(n.pitch >= 60 && n.pitch <= 72, 'pitch out of range');
  });
  L.COURSE_EXAMPLE.chords.forEach(function (c) {
    assert.ok(c === null || L.CHORDS[c], 'unknown chord: ' + c);
  });
  L.COURSE_EXAMPLE.bass.forEach(function (b) {
    assert.ok(b === null || L.BASS_NOTES[b], 'unknown bass: ' + b);
  });
});

console.log('\n[2] 意图 → 课程');

const lonely = L.generateCourse({
  scene: '凌晨回家',
  feelings: ['孤独', '疲惫'],
  listener: '自己',
  message: '想让自己被理解'
});

const tense = L.generateCourse({
  scene: '凌晨回家',
  feelings: ['紧张'],
  listener: '自己'
});

test('孤独/疲惫生成三节课', function () {
  assert.strictEqual(lonely.lessons.length, 3);
  assert.strictEqual(lonely.lessons[0].title, '让空间说话');
  assert.strictEqual(lonely.lessons[2].title, '让和声变暗');
});

test('紧张生成不同的三节课', function () {
  assert.strictEqual(tense.lessons.length, 3);
  assert.strictEqual(tense.lessons[0].title, '让低频持续');
  assert.strictEqual(tense.lessons[1].title, '让节奏不安');
  assert.strictEqual(tense.lessons[2].title, '让和声绷紧');
  assert.notStrictEqual(lonely.lessons[0].title, tense.lessons[0].title);
});

test('课程解释里包含意图与听众', function () {
  assert.ok(lonely.intentSummary.includes('孤独'));
  assert.ok(lonely.intentSummary.includes('自己'));
  assert.ok(lonely.why.includes('不是先学完乐理'));
});

const release = L.generateCourse({ scene: '凌晨回家', feelings: ['释然'], listener: '自己' });
const calm = L.generateCourse({ scene: '凌晨回家', feelings: ['平静'], listener: '自己' });

test('释然生成抬起与打开的课', function () {
  assert.strictEqual(release.lessons[1].title, '让旋律抬起');
  assert.strictEqual(release.lessons[2].title, '让结尾打开');
});

test('平静生成呼吸与稳定的课', function () {
  assert.strictEqual(calm.lessons[0].title, '让呼吸变慢');
  assert.strictEqual(calm.lessons[2].title, '让和声稳定');
});

console.log('\n[3] 草稿 → 诊断');

const dense = {
  tempo: 90,
  scale: 'C major',
  melody: Array.from({ length: 40 }, function (_, i) {
    return { bar: i % 8, step: (i * 2) % 8, pitch: 60 + (i % 12) };
  }),
  chords: ['C', 'G', 'F', 'C', 'G', 'F', 'C', 'G'],
  bass: ['C3', 'G2', 'F2', 'C3', 'G2', 'F2', 'C3', 'G2']
};

const sparse = {
  tempo: 66,
  scale: 'A minor',
  melody: [
    { bar: 0, step: 0, pitch: 72 },
    { bar: 1, step: 4, pitch: 69 },
    { bar: 2, step: 2, pitch: 67 },
    { bar: 3, step: 4, pitch: 65 },
    { bar: 4, step: 0, pitch: 64 },
    { bar: 5, step: 4, pitch: 62 },
    { bar: 6, step: 2, pitch: 60 },
    { bar: 7, step: 0, pitch: 60 }
  ],
  chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Am'],
  bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'A2']
};

test('少于 3 个音时返回“先写 3 个音”', function () {
  const p = L.createDefaultProject();
  p.melody = p.melody.slice(0, 2);
  const r = L.analyzeProject(p, { feelings: ['孤独'] });
  assert.strictEqual(r.empty, true);
  assert.ok(r.summary.includes('先写 3 个音'));
});

test('默认 3 个音会被看作“素材还少”，而不是空白', function () {
  const r = L.analyzeProject(L.createDefaultProject(), { feelings: ['孤独'] });
  assert.strictEqual(r.empty, false);
  const ids = r.issues.map(function (i) { return i.id; });
  assert.ok(ids.includes('too-sparse'));
  assert.ok(r.stats.contour === '素材不足' || r.stats.contour === '平缓');
});

test('密集、明亮、上行的草稿会被指出问题', function () {
  const r = L.analyzeProject(dense, { feelings: ['孤独'] });
  const ids = r.issues.map(function (i) { return i.id; });
  assert.ok(ids.includes('too-dense'), 'should flag too-dense');
  assert.ok(ids.includes('too-bright'), 'should flag too-bright');
  assert.ok(ids.includes('out-of-scale'), 'should flag out-of-scale');
  assert.ok(r.stats.noteCount === 40);
});

test('稀疏、下行、小和弦的草稿不会被误判为“太满/偏亮”', function () {
  const r = L.analyzeProject(sparse, { feelings: ['孤独'] });
  const ids = r.issues.map(function (i) { return i.id; });
  assert.ok(!ids.includes('too-dense'), 'should not flag too-dense');
  assert.ok(!ids.includes('too-bright'), 'should not flag too-bright');
  assert.ok(!ids.includes('ascending'), 'should not flag ascending');
  assert.strictEqual(r.stats.contour, '下行');
  assert.ok(r.stats.minorCount > r.stats.majorCount);
});

test('当前课程会影响优先诊断', function () {
  const r = L.analyzeProject(dense, { feelings: ['孤独'] }, 'harmony');
  assert.ok(r.topIssue, 'should have top issue');
  assert.strictEqual(r.topIssue.lessonId, 'harmony');
});

test('空间课会把“太满”排到最前，并给出目标音符数', function () {
  const r = L.analyzeProject(dense, { feelings: ['孤独'] }, 'space');
  assert.strictEqual(r.topIssue.id, 'too-dense');
  assert.strictEqual(r.suggestion.targetNoteCountPerBar, 2);
  assert.strictEqual(r.suggestion.ghostNotes.length, 0);
});

console.log('\n[4] 建议只读');

test('ghost 建议不会写入草稿', function () {
  const before = JSON.stringify(sparse);
  const r = L.analyzeProject(sparse, { feelings: ['孤独'] }, 'rhythm');
  assert.ok(r.suggestion, 'should have suggestion');
  assert.strictEqual(JSON.stringify(sparse), before);
});

test('音区偏高的建议给出更低的音', function () {
  const high = {
    tempo: 72,
    scale: 'A minor',
    melody: [
      { bar: 0, step: 0, pitch: 72 },
      { bar: 1, step: 2, pitch: 71 },
      { bar: 2, step: 4, pitch: 72 },
      { bar: 3, step: 0, pitch: 70 },
      { bar: 4, step: 2, pitch: 71 },
      { bar: 5, step: 4, pitch: 72 },
      { bar: 6, step: 0, pitch: 70 },
      { bar: 7, step: 2, pitch: 71 }
    ],
    chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Am'],
    bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'A2']
  };
  const r = L.analyzeProject(high, { feelings: ['孤独'] }, 'register');
  assert.strictEqual(r.topIssue.id, 'too-high');
  assert.ok(r.suggestion.ghostNotes.length > 0);
  r.suggestion.ghostNotes.forEach(function (n) {
    assert.ok(n.pitch < 72, 'ghost should be lower');
  });
});

console.log('\n[5] 表达报告与 MIDI');

test('表达报告包含意图、观察与下一步', function () {
  const report = L.buildCreationReport(sparse, { scene: '凌晨回家', feelings: ['孤独'], listener: '自己' });
  assert.ok(report.includes('凌晨回家'));
  assert.ok(report.includes('孤独'));
  assert.ok(report.includes('教练观察'));
  assert.ok(report.includes('下一次实验'));
  assert.ok(report.includes('创作说明'));
});

function parseMidi(bytes) {
  const text = String.fromCharCode.apply(null, bytes.slice(0, 4));
  assert.strictEqual(text, 'MThd');
  const headerLen = (bytes[4] << 24) | (bytes[5] << 16) | (bytes[6] << 8) | bytes[7];
  assert.strictEqual(headerLen, 6);
  const division = (bytes[12] << 8) | bytes[13];
  assert.strictEqual(division, 480);

  let pos = 14;
  const trackTag = String.fromCharCode.apply(null, bytes.slice(pos, pos + 4));
  assert.strictEqual(trackTag, 'MTrk');
  const trackLen = (bytes[pos + 4] << 24) | (bytes[pos + 5] << 16) | (bytes[pos + 6] << 8) | bytes[pos + 7];
  pos += 8;
  const end = pos + trackLen;

  function readVlq() {
    let value = 0;
    let byte;
    do {
      byte = bytes[pos++];
      value = (value << 7) | (byte & 0x7f);
    } while (byte & 0x80);
    return value;
  }

  let noteOn = 0;
  let tempoFound = false;
  while (pos < end) {
    readVlq();
    const status = bytes[pos++];
    if (status === 0xff) {
      const type = bytes[pos++];
      const len = readVlq();
      if (type === 0x51) tempoFound = true;
      pos += len;
      if (type === 0x2f) break;
    } else if ((status & 0xf0) === 0x90) {
      const note = bytes[pos++];
      const velocity = bytes[pos++];
      if (velocity > 0) noteOn += 1;
    } else if ((status & 0xf0) === 0x80) {
      pos += 2;
    } else {
      throw new Error('unexpected status 0x' + status.toString(16));
    }
  }
  return { noteOn: noteOn, tempoFound: tempoFound };
}

test('MIDI 头部、速度与音符数量正确', function () {
  const midi = L.buildMidi(L.createDefaultProject());
  assert.ok(midi.length > 0);
  const parsed = parseMidi(midi);
  // 3 个旋律音 + 8 小节 × 3 个和弦音 + 8 个贝斯音 = 35
  assert.strictEqual(parsed.noteOn, 35);
  assert.strictEqual(parsed.tempoFound, true);
});

test('扩展音阶/和弦/贝斯表覆盖 12 调（含降号与升号）', function () {
  assert.ok(L.SCALES['C major']);
  assert.ok(L.SCALES['D# minor']);
  assert.ok(L.SCALES['F# major']);
  assert.ok(L.CHORDS['Bbm']);
  assert.ok(L.CHORDS['F#']);
  assert.ok(L.CHORDS['Ab']);
  assert.ok(L.BASS_NOTES['Bb2']);
  assert.ok(L.BASS_NOTES['Eb3']);
  assert.strictEqual(L.isInScale(60, 'C major'), true);
  assert.strictEqual(L.isInScale(61, 'C major'), false);
  assert.strictEqual(L.isInScale(63, 'D# minor'), true);
});

test('MIDI 导入：导出再解析可还原速度、通道与旋律', function () {
  const project = {
    tempo: 88,
    scale: 'C major',
    melody: [
      { bar: 0, step: 0, pitch: 60 },
      { bar: 1, step: 3, pitch: 64 },
      { bar: 2, step: 7, pitch: 67 }
    ],
    chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'],
    bass: ['C3', 'G2', 'A2', 'F2', 'C3', 'G2', 'A2', 'F2']
  };
  const parsed = L.parseMidi(L.buildMidi(project));
  assert.strictEqual(parsed.format, 0);
  assert.strictEqual(parsed.division, 480);
  assert.strictEqual(parsed.tempo, 88);
  assert.strictEqual(parsed.noteCount, 3 + 8 * 3 + 8);
  const channels = {};
  parsed.notes.forEach(function (n) { channels[n.channel] = (channels[n.channel] || 0) + 1; });
  assert.strictEqual(channels[0], 3);
  assert.strictEqual(channels[1], 24);
  assert.strictEqual(channels[2], 8);
  const result = L.midiToProjectNotes(parsed);
  assert.strictEqual(result.usedChannel, 0);
  assert.strictEqual(result.tempo, 88);
  assert.deepStrictEqual(result.notes, project.melody);
});

test('MIDI 导入：解析带 running status 的 format 0 文件', function () {
  const bytes = [
    0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, 0x00, 0x01, 0x01, 0xe0, // division 480
    0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x15,
    0x00, 0x90, 0x3c, 0x60,             // delta 0: C4 on
    0x83, 0x60, 0x40, 0x60,             // delta 480 (running status): E4 on
    0x81, 0x70, 0x80, 0x3c, 0x00,       // delta 240: C4 off
    0x00, 0x80, 0x40, 0x00,             // delta 0: E4 off
    0x00, 0xff, 0x2f, 0x00              // end of track
  ];
  const parsed = L.parseMidi(new Uint8Array(bytes));
  assert.strictEqual(parsed.noteCount, 2);
  assert.deepStrictEqual(parsed.notes.map(function (n) { return n.midi; }), [60, 64]);
  const result = L.midiToProjectNotes(parsed);
  assert.deepStrictEqual(result.notes, [
    { bar: 0, step: 0, pitch: 60, len: 3 },
    { bar: 0, step: 2, pitch: 64 }
  ]);
});

test('MIDI 导入：超过 8 小节 / 重复音丢弃，最多 32 音', function () {
  const notes = [];
  for (let i = 0; i < 40; i += 1) {
    notes.push({ midi: 60 + (i % 12), channel: 0, startTick: i * 240 });
  }
  notes.push({ midi: 60, channel: 0, startTick: 0 }); // 与 i=0 重复
  notes.push({ midi: 72, channel: 0, startTick: 64 * 240 }); // 超出 8 小节
  const result = L.midiToProjectNotes({ division: 480, tempo: 100, notes: notes });
  assert.strictEqual(result.sourceNotes, 42);
  assert.strictEqual(result.notes.length, 32);
  assert.ok(result.dropped >= 10);
  result.notes.forEach(function (n) {
    assert.ok(n.bar >= 0 && n.bar < 8);
    assert.ok(n.step >= 0 && n.step < 8);
    assert.ok(n.pitch >= 60 && n.pitch <= 71);
  });
});

test('MIDI 导入：没有通道 0 时取平均音高最高的通道', function () {
  const parsed = {
    division: 480,
    tempo: 120,
    notes: [
      { midi: 45, channel: 1, startTick: 0 },
      { midi: 48, channel: 1, startTick: 240 },
      { midi: 67, channel: 2, startTick: 0 },
      { midi: 72, channel: 2, startTick: 480 }
    ]
  };
  const result = L.midiToProjectNotes(parsed);
  assert.strictEqual(result.usedChannel, 2);
  assert.strictEqual(result.channelCount, 2);
  assert.deepStrictEqual(result.notes, [
    { bar: 0, step: 0, pitch: 67 },
    { bar: 0, step: 2, pitch: 72 }
  ]);
});

test('MIDI 导入：非法数据抛出明确错误，空 MIDI 返回空结果', function () {
  assert.throws(function () { L.parseMidi(new Uint8Array([1, 2, 3])); }, /不是有效的 MIDI 文件/);
  assert.throws(function () { L.parseMidi(new Uint8Array(14)); }, /不是有效的 MIDI 文件/);
  const empty = L.midiToProjectNotes({ division: 480, tempo: 100, notes: [] });
  assert.deepStrictEqual(empty.notes, []);
  assert.strictEqual(empty.usedChannel, null);
  assert.strictEqual(empty.dropped, 0);
});

test('MIDI 多轨导入：旋律 + 和弦 + 贝斯完整回环', function () {
  const project = {
    tempo: 96,
    scale: 'C major',
    melody: [
      { bar: 0, step: 0, pitch: 60 },
      { bar: 0, step: 2, pitch: 64 },
      { bar: 1, step: 3, pitch: 67 }
    ],
    chords: ['Bbm', 'Eb', 'Abm', 'F', 'C', 'G', 'Am', 'Dm'],
    bass: ['Bb2', 'Eb3', 'Ab2', 'F2', 'C3', 'G2', 'A2', 'D3']
  };
  const parsed = L.parseMidi(L.buildMidi(project));
  const result = L.extractProjectFromMidi(parsed);
  assert.strictEqual(result.tempo, 96);
  assert.strictEqual(result.usedMelodyChannel, 0);
  assert.strictEqual(result.usedChordChannel, 1);
  assert.strictEqual(result.usedBassChannel, 2);
  assert.strictEqual(result.chordBars, 8);
  assert.strictEqual(result.bassBars, 8);
  assert.deepStrictEqual(result.melody, project.melody);
  assert.deepStrictEqual(result.chords, project.chords);
  assert.deepStrictEqual(result.bass, project.bass);
});

test('MIDI 多轨导入：没有和弦/贝斯轨时返回 null，不误判', function () {
  const project = {
    tempo: 90,
    melody: [
      { bar: 0, step: 0, pitch: 60 },
      { bar: 0, step: 2, pitch: 62 }
    ],
    chords: [],
    bass: []
  };
  const result = L.extractProjectFromMidi(L.parseMidi(L.buildMidi(project)));
  assert.strictEqual(result.melody.length, 2);
  assert.strictEqual(result.chords, null);
  assert.strictEqual(result.bass, null);
  assert.strictEqual(result.usedChordChannel, null);
  assert.strictEqual(result.usedBassChannel, null);
  assert.strictEqual(result.chordBars, 0);
  assert.strictEqual(result.bassBars, 0);
});

test('MIDI 多轨导入：不足 4 小节的和弦轨不作为和弦导入', function () {
  const project = {
    tempo: 90,
    melody: [{ bar: 0, step: 0, pitch: 72 }],
    chords: ['C', 'G', 'Am'],
    bass: []
  };
  const result = L.extractProjectFromMidi(L.parseMidi(L.buildMidi(project)));
  assert.strictEqual(result.chords, null);
  assert.strictEqual(result.usedChordChannel, null);
});

test('MIDI 多轨导入：旋律通道里每小节一个低音不会被误判为贝斯轨', function () {
  const melody = [];
  for (let bar = 0; bar < 8; bar += 1) {
    melody.push({ bar: bar, step: 0, pitch: 48 }); // C3 恰好在 BASS_NOTES 里
  }
  const result = L.extractProjectFromMidi(L.parseMidi(L.buildMidi({
    tempo: 100,
    melody: melody,
    chords: [],
    bass: []
  })));
  assert.strictEqual(result.melody.length, 8);
  assert.strictEqual(result.bass, null);
  assert.strictEqual(result.usedBassChannel, null);
});

test('MIDI 调性识别：大调 / 小调 / 降号调与多轨提取一致', function () {
  function detect(chords, bass, melody) {
    const parsed = L.parseMidi(L.buildMidi({ tempo: 100, melody: melody, chords: chords, bass: bass }));
    return L.extractProjectFromMidi(parsed);
  }
  const cMajor = detect(
    ['C', 'F', 'G', 'C', 'C', 'F', 'G', 'C'],
    ['C3', 'F2', 'G2', 'C3', 'C3', 'F2', 'G2', 'C3'],
    [{ bar: 0, step: 0, pitch: 60 }, { bar: 0, step: 2, pitch: 64 }, { bar: 0, step: 4, pitch: 67 }]
  );
  assert.strictEqual(cMajor.key, 'C major');
  assert.ok(cMajor.keyConfidence > 0.5);

  const dMajor = detect(
    ['D', 'G', 'A', 'D', 'D', 'G', 'A', 'D'],
    ['D3', 'G2', 'A2', 'D3', 'D3', 'G2', 'A2', 'D3'],
    [{ bar: 0, step: 0, pitch: 62 }, { bar: 0, step: 2, pitch: 66 }, { bar: 0, step: 4, pitch: 69 }]
  );
  assert.strictEqual(dMajor.key, 'D major');

  const aMinor = detect(
    ['Am', 'Dm', 'Em', 'Am', 'Am', 'Dm', 'Em', 'Am'],
    ['A2', 'D3', 'E3', 'A2', 'A2', 'D3', 'E3', 'A2'],
    [{ bar: 0, step: 0, pitch: 69 }, { bar: 0, step: 2, pitch: 72 }, { bar: 0, step: 4, pitch: 76 }]
  );
  assert.strictEqual(aMinor.key, 'A minor');

  const flatMajor = detect(
    ['Eb', 'Ab', 'Bb', 'Eb', 'Eb', 'Ab', 'Bb', 'Eb'],
    ['Eb3', 'Ab2', 'Bb2', 'Eb3', 'Eb3', 'Ab2', 'Bb2', 'Eb3'],
    [{ bar: 0, step: 0, pitch: 63 }, { bar: 0, step: 2, pitch: 67 }, { bar: 0, step: 4, pitch: 70 }]
  );
  assert.strictEqual(flatMajor.key, 'D# major'); // 平台内部统一用升号规范

  const melodyOnly = detect(
    [],
    [],
    [{ bar: 0, step: 0, pitch: 62 }, { bar: 0, step: 2, pitch: 66 }, { bar: 0, step: 4, pitch: 69 }, { bar: 1, step: 0, pitch: 74 }, { bar: 1, step: 2, pitch: 69 }]
  );
  assert.strictEqual(melodyOnly.key, 'D major');
  assert.strictEqual(melodyOnly.chords, null);
});

test('MIDI 调性识别：空音符返回 null', function () {
  assert.strictEqual(L.detectKeyFromMidi({ notes: [] }), null);
});

test('MIDI 导出/导入保留旋律时值（len 格）', function () {
  const project = {
    tempo: 96,
    melody: [
      { bar: 0, step: 0, pitch: 60, len: 2 },
      { bar: 0, step: 2, pitch: 64 },
      { bar: 0, step: 4, pitch: 67, len: 4 }
    ],
    chords: [],
    bass: []
  };
  const parsed = L.parseMidi(L.buildMidi(project));
  assert.strictEqual(parsed.noteCount, 3);
  const byPitch = {};
  parsed.notes.forEach(function (n) { byPitch[n.midi] = n; });
  assert.strictEqual(byPitch[60].durTicks, 480); // 2 格 × 240 ticks
  assert.strictEqual(byPitch[64].durTicks, 240); // 默认 1 格
  assert.strictEqual(byPitch[67].durTicks, 960); // 4 格
  const result = L.midiToProjectNotes(parsed);
  assert.deepStrictEqual(result.notes, [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 0, step: 2, pitch: 64 },
    { bar: 0, step: 4, pitch: 67, len: 4 }
  ]);
});

test('MIDI 拍号支持：3/4 与 6/8 导出/导入保留拍号、网格与时长', function () {
  const waltz = L.buildMidi({
    tempo: 90,
    meter: '3/4',
    melody: [
      { bar: 0, step: 0, pitch: 72, len: 2 },
      { bar: 1, step: 5, pitch: 76, len: 1 }
    ],
    chords: ['C', 'G'],
    bass: ['C3', 'G2']
  });
  const parsedWaltz = L.parseMidi(waltz);
  assert.strictEqual(parsedWaltz.meter, '3/4');
  assert.strictEqual(parsedWaltz.stepsPerBar, 6);
  assert.deepStrictEqual(parsedWaltz.timeSignature, { numerator: 3, denominator: 4 });
  assert.strictEqual(parsedWaltz.tempo, 90);
  assert.strictEqual(parsedWaltz.noteCount, 2 + 2 * 3 + 2);
  const byPitch = {};
  parsedWaltz.notes.forEach(function (n) { byPitch[n.midi] = n; });
  assert.strictEqual(byPitch[72].startTick, 0);
  assert.strictEqual(byPitch[72].durTicks, 480); // 2 个八分格
  assert.strictEqual(byPitch[76].startTick, (1 * 6 + 5) * 240); // 第 2 小节第 6 格
  // 3/4 每小节 3 拍 = 1440 ticks
  assert.strictEqual(byPitch[72].endTick, 480);
  assert.strictEqual(byPitch[43].startTick, 1440); // G 和弦根音与低音在第 2 小节起点

  const sixEight = L.buildMidi({
    tempo: 100,
    meter: '6/8',
    melody: [
      { bar: 0, step: 0, pitch: 69, len: 2 },
      { bar: 1, step: 4, pitch: 76, len: 2 }
    ],
    chords: [],
    bass: []
  });
  const parsedSix = L.parseMidi(sixEight);
  assert.strictEqual(parsedSix.meter, '6/8');
  assert.strictEqual(parsedSix.stepsPerBar, 6);
  assert.deepStrictEqual(parsedSix.timeSignature, { numerator: 6, denominator: 8 });
  const sixByPitch = {};
  parsedSix.notes.forEach(function (n) { sixByPitch[n.midi] = n; });
  assert.strictEqual(sixByPitch[69].startTick, 0);
  assert.strictEqual(sixByPitch[76].startTick, (1 * 6 + 4) * 240);
  assert.strictEqual(sixByPitch[76].durTicks, 480);
  // 非法拍号回退 4/4
  assert.strictEqual(L.parseMeter('abc').label, '4/4');
  assert.strictEqual(L.parseMeter('3/4').stepsPerBar, 6);
});

test('MIDI 鼓组导出：channel 9 按 pattern 写入底鼓/军鼓/踩镲，none 小节无鼓', function () {
  const bytes = L.buildMidi({
    tempo: 100,
    melody: [{ bar: 0, step: 0, pitch: 60 }],
    chords: [],
    bass: [],
    drums: ['basic', 'none', 'halfTime', 'fill', 'syncopated']
  });
  const parsed = L.parseMidi(bytes);
  const drumNotes = parsed.notes.filter(function (n) { return n.channel === 9; });
  // basic: 12；none: 0；halfTime: 6；fill: 10；syncopated: kick 3 + snare 2 + hat 8 = 13
  assert.strictEqual(drumNotes.length, 41);
  const basicNotes = drumNotes.filter(function (n) { return n.startTick < 1920; });
  assert.strictEqual(basicNotes.filter(function (n) { return n.midi === 36; }).length, 2);
  assert.strictEqual(basicNotes.filter(function (n) { return n.midi === 38; }).length, 2);
  assert.strictEqual(basicNotes.filter(function (n) { return n.midi === 42; }).length, 8);
  const kickStarts = basicNotes.filter(function (n) { return n.midi === 36; }).map(function (n) { return n.startTick; }).sort(function (a, b) { return a - b; });
  assert.deepStrictEqual(kickStarts, [0, 960]); // 第 1、3 拍（每拍 480 ticks）
  const half = drumNotes.filter(function (n) { return n.startTick >= 3840 && n.startTick < 5760; });
  assert.strictEqual(half.length, 6);
  assert.strictEqual(half.filter(function (n) { return n.midi === 36; })[0].startTick, 3840);
  const fill = drumNotes.filter(function (n) { return n.startTick >= 5760 && n.startTick < 7680; });
  assert.strictEqual(fill.length, 10);
  assert.deepStrictEqual(fill.filter(function (n) { return n.midi === 38; }).map(function (n) { return n.startTick - 5760; }),
    [480, 960, 1200, 1440, 1680]);
  const syncopated = drumNotes.filter(function (n) { return n.startTick >= 7680; });
  assert.strictEqual(syncopated.length, 13);
  assert.deepStrictEqual(syncopated.filter(function (n) { return n.midi === 36; }).map(function (n) { return n.startTick - 7680; }),
    [0, 720, 1440]);
  // 无鼓时导出音符数保持原样
  const plain = L.parseMidi(L.buildMidi({ tempo: 100, melody: [{ bar: 0, step: 0, pitch: 60 }], chords: [], bass: [] }));
  assert.strictEqual(plain.notes.filter(function (n) { return n.channel === 9; }).length, 0);
});

test('MIDI 解析健壮性：随机/截断字节不会崩溃或泄露非预期错误', function () {
  let state = 12345;
  function nextByte() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state & 0xff;
  }
  for (let i = 0; i < 60; i += 1) {
    const len = i * 3;
    const bytes = new Uint8Array(len);
    for (let j = 0; j < len; j += 1) bytes[j] = nextByte();
    try {
      const parsed = L.parseMidi(bytes);
      assert.ok(parsed && typeof parsed.noteCount === 'number');
      assert.ok(Array.isArray(parsed.notes));
    } catch (err) {
      assert.ok(/不是有效的 MIDI 文件/.test(err.message), '非预期错误: ' + err.message);
    }
  }
  // 带合法 MThd 头但轨道截断
  const truncated = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 50, 0, 0x90, 0x3c
  ]);
  try {
    const parsed = L.parseMidi(truncated);
    assert.strictEqual(parsed.noteCount, 0);
  } catch (err) {
    assert.ok(/不是有效的 MIDI 文件/.test(err.message), err.message);
  }
});

console.log('\n通过 ' + passed + ' 项测试。\n');
