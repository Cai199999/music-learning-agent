/*
 * 内置软音源轨模型测试（无依赖）
 * 用法：node prototype/soft-synth-model-test.js
 */
'use strict';

const assert = require('assert');
const SM = require('./soft-synth-model.js');
const LM = require('./logic.js');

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

function projectWithChords(chords) {
  return {
    bars: chords.length,
    tracks: { chords: chords, melody: [], bass: [], drums: [] }
  };
}

check('normalizeSynthTracks 白名单/夹取/去重，add 限制最多 6 条', function () {
  const list = SM.normalizeSynthTracks([
    { id: 's1', name: '  钢琴  ', instrument: 'piano', pattern: 'block', octaveOffset: 99, extra: 'drop' },
    { name: '', instrument: 'nope', pattern: 'bad', octaveOffset: -99 },
    null
  ]);
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].name, '钢琴');
  assert.strictEqual(list[0].octaveOffset, SM.OCTAVE_MAX);
  assert.ok(!('extra' in list[0]));
  assert.strictEqual(list[1].instrument, 'piano');
  assert.strictEqual(list[1].pattern, 'sustain');
  assert.strictEqual(list[1].octaveOffset, SM.OCTAVE_MIN);
  assert.strictEqual(list[1].id, 'synth-2');
  assert.deepStrictEqual(SM.normalizeSynthTracks(null), []);

  let current = [];
  for (let i = 0; i < SM.MAX_SYNTH_TRACKS; i += 1) {
    const res = SM.addSynthTrack(current, { instrument: 'strings', pattern: 'sustain', name: '弦乐 ' + (i + 1) });
    assert.strictEqual(res.changed, true);
    current = res.synthTracks;
  }
  assert.strictEqual(current.length, 6);
  const full = SM.addSynthTrack(current, { instrument: 'piano' });
  assert.strictEqual(full.changed, false);
  assert.ok(full.reason.includes('最多 6 条'));
});

check('updateSynthTrack / removeSynthTrack 修改与删除', function () {
  let list = SM.addSynthTrack([], { id: 'synth-A', name: '合成分解', instrument: 'synth', pattern: 'arp', octaveOffset: 1 }).synthTracks;
  const up = SM.updateSynthTrack(list, 'synth-A', { name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 2 });
  assert.strictEqual(up.changed, true);
  assert.strictEqual(up.track.name, '弦乐铺底');
  assert.strictEqual(up.track.instrument, 'strings');
  assert.strictEqual(up.track.pattern, 'sustain');
  assert.strictEqual(up.track.octaveOffset, 2);
  assert.strictEqual(up.before.instrument, 'synth');
  list = up.synthTracks;
  assert.strictEqual(SM.updateSynthTrack(list, 'synth-A', { name: '弦乐铺底' }).changed, false);
  assert.strictEqual(SM.updateSynthTrack(list, 'nope', { name: 'x' }).changed, false);
  const removed = SM.removeSynthTrack(list, 'synth-A');
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(removed.removed.name, '弦乐铺底');
  assert.strictEqual(removed.synthTracks.length, 0);
});

check('buildSynthEvents：四种音型跟随和弦生成事件，支持八度偏移', function () {
  const project = projectWithChords(['C', 'Am', 'F', 'G']);
  const sustain = SM.buildSynthEvents({ pattern: 'sustain', octaveOffset: 0 }, project, LM.CHORDS);
  // 4 小节 × C 三和弦 3 个音 = 12 个长音事件；每小节 step 0，len 8
  assert.strictEqual(sustain.length, 12);
  assert.ok(sustain.every(function (e) { return e.step === 0 && e.len === 8; }));
  assert.deepStrictEqual(sustain.slice(0, 3).map(function (e) { return e.pitch; }), [48, 52, 55]);
  assert.ok(sustain.slice(3, 6).every(function (e) { return e.bar === 1; }));

  const block = SM.buildSynthEvents({ pattern: 'block', octaveOffset: 0 }, project, LM.CHORDS);
  // 4 小节 × 2 个拍点 × 3 音 = 24
  assert.strictEqual(block.length, 24);
  assert.strictEqual(block[0].step, 0);
  assert.strictEqual(block[3].step, 4);
  assert.strictEqual(block[0].len, 3);

  const arp = SM.buildSynthEvents({ pattern: 'arp', octaveOffset: 1 }, project, LM.CHORDS);
  // 4 小节 × 8 个八分 = 32
  assert.strictEqual(arp.length, 32);
  assert.strictEqual(arp[0].bar, 0);
  assert.strictEqual(arp[0].step, 0);
  assert.strictEqual(arp[0].pitch, 48 + 12); // C 根音 +1 八度
  assert.ok(arp.slice(0, 8).map(function (e) { return e.step; }).join(',') === '0,1,2,3,4,5,6,7');
  assert.ok(arp.every(function (e) { return e.len === 1 && e.pitch >= 24 && e.pitch <= 96; }));

  const bass = SM.buildSynthEvents({ pattern: 'bassPulse', octaveOffset: 0 }, project, LM.CHORDS);
  // 4 小节 × 2 个根音 = 8
  assert.strictEqual(bass.length, 8);
  assert.strictEqual(bass[0].pitch, 48);
  assert.strictEqual(bass[2].pitch, 57); // Am root 57
  assert.strictEqual(bass[0].len, 2);

  // 无效/空和弦安全跳过
  const empty = SM.buildSynthEvents({ pattern: 'arp', octaveOffset: 0 }, projectWithChords(['', 'Cmaj7']), LM.CHORDS);
  assert.ok(empty.every(function (e) { return e.bar === 1; }));
  assert.strictEqual(empty.length, 8); // Cmaj7 四音 + 八度 = 5 tones，仍 8 拍
});

check('diffSynthTracks 输出新增/修改/删除摘要', function () {
  const oldList = SM.normalizeSynthTracks([{ id: 'synth-1', name: '铺底', instrument: 'pad', pattern: 'sustain' }]);
  const newList = SM.normalizeSynthTracks([
    { id: 'synth-1', name: '铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 1 },
    { id: 'synth-2', name: '分解', instrument: 'synth', pattern: 'arp' }
  ]);
  const diff = SM.diffSynthTracks(newList, oldList);
  assert.strictEqual(diff.changed, true);
  assert.strictEqual(diff.changes.length, 2);
  assert.ok(diff.summary.indexOf('新增软音源「分解」') !== -1);
  assert.ok(diff.summary.indexOf('修改软音源「铺底」音色/八度') !== -1);
  assert.strictEqual(SM.diffSynthTracks(newList, newList).changed, false);
  assert.ok(SM.instrumentLabel('strings') === '弦乐');
  assert.ok(SM.patternLabel('arp') === '八分分解');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
