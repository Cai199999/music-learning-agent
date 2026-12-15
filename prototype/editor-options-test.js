/*
 * 编辑器选项测试（无依赖）
 * 用法：node prototype/editor-options-test.js
 */
'use strict';

const assert = require('assert');
const EO = require('./editor-options.js');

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

check('音高范围：空工程默认 C4–C5 加边距，现有旋律扩展并夹取在 36–84', function () {
  assert.deepStrictEqual(EO.computePitchRange({ tracks: { melody: [] } }), { low: 58, high: 74 });
  assert.deepStrictEqual(EO.computePitchRange(null), { low: 58, high: 74 });
  // 低于 C4 的音：下限跟随 -2；上限保持 C5+2
  assert.deepStrictEqual(EO.computePitchRange({ tracks: { melody: [{ pitch: 55 }, { pitch: 62 }] } }), { low: 53, high: 74 });
  // 高于 C5 的音：上限跟随 +2；下限保持 C4-2
  assert.deepStrictEqual(EO.computePitchRange({ tracks: { melody: [{ pitch: 72 }, { pitch: 79 }] } }), { low: 58, high: 81 });
  // 极端音高被夹取到 36 / 84，非法值忽略
  assert.deepStrictEqual(EO.computePitchRange({ tracks: { melody: [{ pitch: 30 }, { pitch: 95 }, { pitch: 'bad' }] } }), { low: 36, high: 84 });
});

check('和弦选项：常用和弦按固定顺序优先，其余排序，未知当前和弦置顶', function () {
  const names = ['G', 'Ab', 'C', 'Z', 'Bb', 'Am'];
  const project = { tracks: { chords: ['C', 'G', 'Ab', 'Eb'] } };
  const plain = EO.orderedChordOptions(project, 1, names);
  assert.deepStrictEqual(plain.options, ['Am', 'C', 'G', 'Ab', 'Bb', 'Z']);
  assert.strictEqual(plain.current, 'G');
  const missing = EO.orderedChordOptions(project, 3, names);
  assert.deepStrictEqual(missing.options, ['Eb', 'Am', 'C', 'G', 'Ab', 'Bb', 'Z']);
  assert.strictEqual(missing.current, 'Eb');
  // 未指定和弦名时使用常用列表；无当前和弦时取列表首个
  const fallback = EO.orderedChordOptions({ tracks: { chords: [] } }, 0, []);
  assert.deepStrictEqual(fallback.options, EO.COMMON_CHORDS);
  assert.strictEqual(fallback.current, 'Am');
  const noTracks = EO.orderedChordOptions(null, 0, ['C']);
  assert.deepStrictEqual(noTracks.options, ['C']);
  assert.strictEqual(noTracks.current, 'C');
});

check('贝斯选项：常用贝斯优先、其余排序，当前值缺失时置顶', function () {
  const names = ['C3', 'G2', 'Bb2', 'A2', 'Z2'];
  const project = { tracks: { bass: ['C3', 'Eb3'] } };
  const plain = EO.orderedBassOptions(project, 0, names);
  assert.deepStrictEqual(plain.options, ['A2', 'C3', 'G2', 'Bb2', 'Z2']);
  assert.strictEqual(plain.current, 'C3');
  const missing = EO.orderedBassOptions(project, 1, names);
  assert.deepStrictEqual(missing.options, ['Eb3', 'A2', 'C3', 'G2', 'Bb2', 'Z2']);
  assert.strictEqual(missing.current, 'Eb3');
  const empty = EO.orderedBassOptions({ tracks: { bass: [] } }, 0, []);
  assert.deepStrictEqual(empty.options, EO.COMMON_BASS);
  assert.strictEqual(empty.current, 'A2');
  const only = EO.orderedBassOptions(null, 0, ['D3']);
  assert.deepStrictEqual(only.options, ['D3']);
  assert.strictEqual(only.current, 'D3');
});

check('时值与常见进行选项：标签/值与顺序正确，空模板安全', function () {
  const lengths = EO.noteLengthOptions();
  assert.deepStrictEqual(lengths.map(function (p) { return p[0]; }), ['1', '2', '4', '8']);
  assert.strictEqual(lengths[1][1], '2 格 · 四分音符');
  const prog = EO.progressionOptions({
    t1645: { label: '1645', chords: ['C', 'Am', 'F', 'G'] },
    t4536: { label: '4536251', chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C'] }
  });
  assert.strictEqual(prog.length, 3);
  assert.deepStrictEqual(prog[0], { value: '', label: '选择常见进行…' });
  assert.deepStrictEqual(prog[1], { value: 't1645', label: '1645：C → Am → F → G' });
  assert.strictEqual(prog[2].value, 't4536');
  assert.ok(prog[2].label.startsWith('4536251：F → G'));
  assert.deepStrictEqual(EO.progressionOptions(null), [{ value: '', label: '选择常见进行…' }]);
  assert.strictEqual(EO.progressionOptions({ bad: null }).length, 1);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
