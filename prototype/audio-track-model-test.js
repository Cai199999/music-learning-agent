/*
 * 音频轨模型测试（无依赖）
 * 用法：node prototype/audio-track-model-test.js
 */
'use strict';

const assert = require('assert');
const ATM = require('./audio-track-model.js');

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

check('normalizeAudioTracks 只保留白名单字段并夹取范围', function () {
  const list = ATM.normalizeAudioTracks([
    {
      id: 'audio-1',
      name: '  人声 1  ',
      kind: 'nope',
      source: 'weird',
      blobKey: 'blob-1',
      mimeType: 'audio/webm',
      sourceDurationSec: 12.3456,
      offsetSec: -3,
      durationSec: 99,
      startBar: 99,
      fadeInSec: 99,
      fadeOutSec: -2,
      createdAt: '2026-12-16T00:00:00.000Z',
      rawAudioBase64: 'should-be-dropped'
    },
    null,
    { name: '', kind: 'instrument', sourceDurationSec: 0 }
  ], 8);
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].name, '人声 1');
  assert.strictEqual(list[0].kind, 'vocal');
  assert.strictEqual(list[0].source, 'import');
  assert.strictEqual(list[0].offsetSec, 0);
  assert.strictEqual(list[0].durationSec, 12.346);
  assert.strictEqual(list[0].startBar, 7);
  assert.strictEqual(list[0].fadeInSec, 6.173);
  assert.strictEqual(list[0].fadeOutSec, 0);
  assert.ok(!('rawAudioBase64' in list[0]));
  assert.strictEqual(list[1].kind, 'instrument');
  assert.strictEqual(list[1].label, undefined);
  assert.deepStrictEqual(ATM.normalizeAudioTracks(null, 8), []);
});

check('长录音：MAX_CLIP_SEC 为 300 秒（可覆盖 3 分钟完整歌曲），超界仍会夹取', function () {
  assert.strictEqual(ATM.MAX_CLIP_SEC, 300);
  const longClip = ATM.addAudioTrack([], { sourceDurationSec: 185, name: '整首人声', startBar: 0 }, 64);
  assert.strictEqual(longClip.changed, true);
  assert.strictEqual(longClip.audioTracks[0].sourceDurationSec, 185);
  assert.strictEqual(longClip.audioTracks[0].durationSec, 185);
  assert.ok(longClip.audioTracks[0].fadeOutSec <= 92.5);
  const normalized = ATM.normalizeAudioTracks([{ sourceDurationSec: 999, durationSec: 999 }], 64);
  assert.strictEqual(normalized[0].sourceDurationSec, 300);
  assert.strictEqual(normalized[0].durationSec, 300);
  const span = ATM.trackSpanBars({ startBar: 0, startStep: 0, durationSec: 185 }, 70);
  assert.ok(span.barsOccupied >= 54 && span.barsOccupied <= 64, '70 BPM 185 秒应覆盖约 54 小节: ' + span.barsOccupied);
});

check('addAudioTrack 生成 id/默认值，限制最多 8 条', function () {
  let list = [];
  const res = ATM.addAudioTrack(list, { sourceDurationSec: 8, blobKey: 'blob-a', name: '主唱', startBar: 2, startStep: 3 }, 8);
  assert.strictEqual(res.changed, true);
  assert.strictEqual(res.track.id, 'audio-1');
  assert.strictEqual(res.track.kind, 'vocal');
  assert.strictEqual(res.track.source, 'recording');
  assert.strictEqual(res.track.startBar, 2);
  assert.strictEqual(res.track.startStep, 3);
  assert.strictEqual(res.track.durationSec, 8);
  list = res.audioTracks;
  for (let i = 1; i < ATM.MAX_AUDIO_TRACKS; i += 1) {
    const r = ATM.addAudioTrack(list, { sourceDurationSec: 4, name: '轨 ' + (i + 1) }, 8);
    assert.strictEqual(r.changed, true);
    list = r.audioTracks;
  }
  assert.strictEqual(list.length, 8);
  const full = ATM.addAudioTrack(list, { sourceDurationSec: 4 }, 8);
  assert.strictEqual(full.changed, false);
  assert.ok(full.reason.includes('最多 8 条'));
  const bad = ATM.addAudioTrack([], { sourceDurationSec: 0 }, 8);
  assert.strictEqual(bad.changed, false);
});

check('updateAudioTrack 修改位置/裁剪/淡入淡出并夹取，remove 删除', function () {
  const added = ATM.addAudioTrack([], { sourceDurationSec: 10, blobKey: 'b', name: '人声' }, 8);
  let list = added.audioTracks;
  const id = added.track.id;
  const up = ATM.updateAudioTrack(list, id, {
    name: '主唱', kind: 'instrument', startBar: 4,
    offsetSec: 2, durationSec: 100, fadeInSec: 1, fadeOutSec: 99
  }, 8);
  assert.strictEqual(up.changed, true);
  assert.strictEqual(up.track.name, '主唱');
  assert.strictEqual(up.track.kind, 'instrument');
  assert.strictEqual(up.track.startBar, 4);
  assert.strictEqual(up.track.offsetSec, 2);
  assert.strictEqual(up.track.durationSec, 8);
  assert.strictEqual(up.track.fadeInSec, 1);
  assert.strictEqual(up.track.fadeOutSec, 4);
  assert.strictEqual(up.before.startBar, 0);
  assert.strictEqual(up.after.startBar, 4);
  list = up.audioTracks;
  const noChange = ATM.updateAudioTrack(list, id, { name: '主唱' }, 8);
  assert.strictEqual(noChange.changed, false);
  const missing = ATM.updateAudioTrack(list, 'audio-99', { name: 'x' }, 8);
  assert.strictEqual(missing.changed, false);
  const removed = ATM.removeAudioTrack(list, id, 8);
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(removed.removed.id, id);
  assert.strictEqual(removed.audioTracks.length, 0);
});

check('clipsForConfig 按全曲/乐段/单小节切片并重算相对起点与淡入淡出', function () {
  // 120 BPM：1 小节 = 2 秒
  let list = [];
  list = ATM.addAudioTrack(list, {
    id: 'audio-1', name: '人声', blobKey: 'blob-1',
    sourceDurationSec: 10, offsetSec: 0, durationSec: 8,
    startBar: 1, fadeInSec: 0.5, fadeOutSec: 0.5
  }, 8).audioTracks;
  // 全曲 [0,8)：从第 1 小节（2s）开始，持续 8s
  let clips = ATM.clipsForConfig(list, { tempo: 120, rangeStartBar: 0, rangeBars: 8 });
  assert.strictEqual(clips.length, 1);
  assert.strictEqual(clips[0].startSec, 2);
  assert.strictEqual(clips[0].sourceOffsetSec, 0);
  assert.strictEqual(clips[0].durationSec, 8);
  assert.strictEqual(clips[0].fadeInSec, 0.5);
  assert.strictEqual(clips[0].fadeOutSec, 0.5);
  assert.strictEqual(clips[0].startStep, 0);

  // 小节内第 5 格（startStep=4）：120 BPM 下 1 小节=2 秒，1 格=0.25 秒 → 2 + 1 = 3 秒
  const withStep = ATM.addAudioTrack(list, {
    id: 'audio-2', name: '拍内', blobKey: 'blob-2',
    sourceDurationSec: 2, offsetSec: 0, durationSec: 2, startBar: 1, startStep: 4
  }, 8).audioTracks;
  const stepped = ATM.clipsForConfig(withStep, { tempo: 120, rangeStartBar: 0, rangeBars: 8 })
    .filter(function (c) { return c.trackId === 'audio-2'; });
  assert.strictEqual(stepped[0].startSec, 3);
  const steppedBar = ATM.clipsForConfig(withStep, { tempo: 120, rangeStartBar: 1, rangeBars: 1 })
    .filter(function (c) { return c.trackId === 'audio-2'; });
  assert.strictEqual(steppedBar[0].startSec, 1);

  // 乐段 [2,6)：对应 4s–12s；片段覆盖 2s–10s，交集 4s–10s → 相对 0s，长 6s
  clips = ATM.clipsForConfig(list, { tempo: 120, rangeStartBar: 2, rangeBars: 4 });
  assert.strictEqual(clips[0].startSec, 0);
  assert.strictEqual(clips[0].sourceOffsetSec, 2);
  assert.strictEqual(clips[0].durationSec, 6);
  assert.strictEqual(clips[0].fadeInSec, 0); // 片段开头被切掉，取消淡入
  assert.strictEqual(clips[0].fadeOutSec, 0.5);

  // 单小节 [1,2)：1 小节 2s–4s，相对 0，源偏移 0，长 2s
  clips = ATM.clipsForConfig(list, { tempo: 120, rangeStartBar: 1, rangeBars: 1 });
  assert.strictEqual(clips[0].startSec, 0);
  assert.strictEqual(clips[0].sourceOffsetSec, 0);
  assert.strictEqual(clips[0].durationSec, 2);
  // 单小节 [0,1)：无交集
  clips = ATM.clipsForConfig(list, { tempo: 120, rangeStartBar: 0, rangeBars: 1 });
  assert.strictEqual(clips.length, 0);
  // 不可听（静音/非独奏）时过滤
  clips = ATM.clipsForConfig(list, {
    tempo: 120, rangeStartBar: 0, rangeBars: 8,
    isTrackAudible: function () { return false; }
  });
  assert.strictEqual(clips.length, 0);
});

check('clipsForConfig 支持按乐段/小节启用开关，自动切成连续片段', function () {
  // 120 BPM：1 小节 2 秒；片段从第 0 小节开始，持续 6 秒（覆盖 3 小节）
  const list = ATM.addAudioTrack([], {
    id: 'audio-1', name: '副歌人声', blobKey: 'blob-c',
    sourceDurationSec: 6, offsetSec: 0, durationSec: 6,
    startBar: 0, startStep: 0, fadeInSec: 0.2, fadeOutSec: 0.3
  }, 8).audioTracks;
  // 关闭第 2 小节（bar=1），其余开启
  const clips = ATM.clipsForConfig(list, {
    tempo: 120, rangeStartBar: 0, rangeBars: 8,
    isBarTrackEnabled: function (bar) { return bar !== 1; }
  });
  assert.strictEqual(clips.length, 2);
  assert.strictEqual(clips[0].startSec, 0);
  assert.strictEqual(clips[0].durationSec, 2);
  assert.strictEqual(clips[0].sourceOffsetSec, 0);
  assert.strictEqual(clips[0].fadeInSec, 0.2);
  assert.strictEqual(clips[0].fadeOutSec, 0);
  assert.strictEqual(clips[1].startSec, 4);
  assert.strictEqual(clips[1].durationSec, 2);
  assert.strictEqual(clips[1].sourceOffsetSec, 4);
  assert.strictEqual(clips[1].fadeInSec, 0);
  assert.strictEqual(clips[1].fadeOutSec, 0.3);
});

check('barSeconds / trackSpanBars / formatSeconds / kindLabel', function () {
  assert.strictEqual(ATM.barSeconds(120), 2);
  assert.strictEqual(ATM.barSeconds(72), 3.3333333333333335);
  assert.deepStrictEqual(ATM.trackSpanBars({ startBar: 1, durationSec: 4 }, 120), { startBar: 1, startStep: 0, endBar: 2, barsOccupied: 2 });
  assert.deepStrictEqual(ATM.trackSpanBars({ startBar: 0, durationSec: 2.2 }, 120), { startBar: 0, startStep: 0, endBar: 1, barsOccupied: 2 });
  assert.deepStrictEqual(ATM.trackSpanBars({ startBar: 0, startStep: 4, durationSec: 1.5 }, 120), { startBar: 0, startStep: 4, endBar: 1, barsOccupied: 2 });
  assert.strictEqual(ATM.kindLabel('vocal'), '人声');
  assert.strictEqual(ATM.kindLabel('unknown'), '人声');
  assert.strictEqual(ATM.formatSeconds(1.234), '1.23 秒');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
