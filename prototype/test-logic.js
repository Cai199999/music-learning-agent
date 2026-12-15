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

console.log('\n通过 ' + passed + ' 项测试。\n');
