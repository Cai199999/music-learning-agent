/*
 * 歌词模型测试（无依赖）
 * 用法：node prototype/lyrics-model-test.js
 */
'use strict';

const assert = require('assert');
const LM = require('./lyrics-model.js');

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

function projectWithMelody(notes) {
  return {
    bars: 8,
    sections: [{ id: 'sec-a', name: 'A 段', startBar: 0, bars: 4 }, { id: 'sec-b', name: 'B 段', startBar: 4, bars: 4 }],
    tracks: { melody: notes || [] }
  };
}

check('normalizeLyrics 规范化/排序/裁剪旧数据', function () {
  const out = LM.normalizeLyrics({
    lines: [
      { id: 'b', text: '  第二句  ', startBar: 4, bars: 4 },
      { text: '超界', startBar: 99, bars: 99 },
      null
    ]
  }, 8);
  assert.strictEqual(out.lines.length, 2);
  assert.strictEqual(out.lines[0].text, '第二句');
  assert.strictEqual(out.lines[0].startBar, 4);
  assert.strictEqual(out.lines[1].startBar, 7);
  assert.strictEqual(out.lines[1].bars, 1);
  assert.deepStrictEqual(LM.normalizeLyrics(null, 8), { lines: [] });
});

check('增删改歌词句并保持范围合法', function () {
  const project = projectWithMelody([]);
  let lyrics = { lines: [] };
  const added = LM.addLyricLine(lyrics, project, { text: '第一句' });
  assert.strictEqual(added.changed, true);
  assert.strictEqual(added.line.id, 'line-1');
  assert.strictEqual(added.line.startBar, 0);
  assert.strictEqual(added.line.bars, 4);
  const added2 = LM.addLyricLine(added.lyrics, project, { text: '第二句' });
  assert.strictEqual(added2.line.startBar, 4);
  const updated = LM.updateLyricLine(added2.lyrics, 'line-1', { text: '改过的第一句', bars: 99 }, 8);
  assert.strictEqual(updated.changed, true);
  assert.strictEqual(updated.line.text, '改过的第一句');
  assert.strictEqual(updated.line.bars, 8);
  const removed = LM.removeLyricLine(updated.lyrics, 'line-2', 8);
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(removed.lyrics.lines.length, 1);
  assert.strictEqual(LM.updateLyricLine(removed.lyrics, 'nope', { text: 'x' }, 8).changed, false);
});

check('countSyllables：中文按字、英文按元音组、忽略标点', function () {
  assert.strictEqual(LM.countSyllables('夏天的风吹过'), 6);
  assert.strictEqual(LM.countSyllables('hello world'), 3);
  assert.strictEqual(LM.countSyllables('hi, 你好！'), 3);
  assert.strictEqual(LM.countSyllables(''), 0);
});

check('analyzeLyrics 检查音节与旋律音数量并给出提示', function () {
  const notes = [
    { bar: 0, step: 0, pitch: 60 }, { bar: 0, step: 2, pitch: 62 },
    { bar: 4, step: 0, pitch: 64 }, { bar: 4, step: 2, pitch: 65 }
  ];
  const project = projectWithMelody(notes);
  const lyrics = {
    lines: [
      { id: 'l1', text: '夏天', startBar: 0, bars: 4 },
      { id: 'l2', text: '这是一句非常非常非常长的歌词句子', startBar: 4, bars: 4 }
    ]
  };
  const report = LM.analyzeLyrics(lyrics, project);
  assert.strictEqual(report.lineCount, 2);
  assert.strictEqual(report.lines[0].syllables, 2);
  assert.strictEqual(report.lines[0].melodyNoteCount, 2);
  assert.strictEqual(report.lines[0].fitsMelody, true);
  assert.strictEqual(report.lines[1].endingChar, '子');
  const codes = report.issues.map(function (item) { return item.code; });
  assert.ok(codes.includes('warn') || report.warnCount >= 1);
  assert.ok(report.issues.some(function (item) { return item.level === 'warn'; }));
  assert.strictEqual(report.level, 'warn');
});

check('analyzeLyrics：无旋律音、句尾重复与空句都给提示', function () {
  const project = projectWithMelody([]);
  const report = LM.analyzeLyrics({
    lines: [
      { id: 'l1', text: '月光', startBar: 0, bars: 4 },
      { id: 'l2', text: '灯光', startBar: 4, bars: 4 },
      { id: 'l3', text: '', startBar: 6, bars: 1 }
    ]
  }, project);
  const codes = report.issues.map(function (item) { return item.code; });
  assert.ok(codes.includes('no_melody'));
  assert.ok(codes.includes('same_ending'));
  assert.ok(codes.includes('empty_line'));
  assert.strictEqual(report.lines[0].endingChar, '光');
  assert.strictEqual(report.lines[0].sameEnding, true);
  assert.strictEqual(report.lines[0].fitsMelody, null);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
