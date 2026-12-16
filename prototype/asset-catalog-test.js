/*
 * 教学资产目录测试（无依赖）
 * 用法：node prototype/asset-catalog-test.js
 */
'use strict';

const assert = require('assert');
const AC = require('./asset-catalog.js');
const manifest = require('./assets/manifest.js');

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

check('查找资产：命中真实 manifest 资产，缺失或空 manifest 返回 null', function () {
  const waltz = AC.findAsset(manifest, 'motif-c-major-waltz-3-4-90bpm-4bars');
  assert.ok(waltz);
  assert.strictEqual(waltz.meter, '3/4');
  assert.strictEqual(AC.findAsset(manifest, 'not-exist'), null);
  assert.strictEqual(AC.findAsset(manifest, ''), null);
  assert.strictEqual(AC.findAsset(null, 'single-c4'), null);
  assert.strictEqual(AC.findAsset({ assets: 'bad' }, 'single-c4'), null);
});

check('分层分组与计数：Layer A/B 与 manifest 一致，保留原始顺序', function () {
  const groups = AC.groupByLayer(manifest);
  assert.strictEqual(groups.A.length, manifest.layers.A.count);
  assert.strictEqual(groups.B.length, manifest.layers.B.count);
  assert.strictEqual(AC.layerCount(manifest, 'A'), manifest.layers.A.count);
  assert.strictEqual(AC.layerCount(manifest, 'B'), manifest.layers.B.count);
  assert.ok(AC.layerCount(manifest, 'A') >= 14);
  assert.ok(AC.layerCount(manifest, 'B') >= 17);
  assert.strictEqual(AC.layerCount(manifest, 'C'), 0);
  assert.strictEqual(groups.B[0].id, manifest.assets.filter(function (a) { return a.layer === 'B'; })[0].id);
  const all = groups.A.concat(groups.B);
  assert.strictEqual(all.length, manifest.assets.length);
  assert.deepStrictEqual(AC.groupByLayer(null), {});
  assert.deepStrictEqual(AC.groupByLayer({ assets: [{ id: 'x' }] }), { other: [{ id: 'x' }] });
});

check('卡片元数据文案：时长/BPM/拍号/调性/音数按顺序拼接，缺省字段省略', function () {
  const waltz = AC.findAsset(manifest, 'motif-c-major-waltz-3-4-90bpm-4bars');
  assert.strictEqual(AC.assetMetaLine(waltz), '8 秒 · 90 BPM · 3/4 拍 · C 大调 · 12 音');
  const six = AC.findAsset(manifest, 'motif-a-minor-6-8-100bpm-4bars');
  assert.strictEqual(AC.assetMetaLine(six), '7.2 秒 · 100 BPM · 6/8 拍 · A 小调 · 8 音');
  assert.strictEqual(AC.assetMetaLine({ durationSec: 1, notes: [] }), '1 秒 · 0 音');
  assert.strictEqual(AC.assetMetaLine({ durationSec: 0, bpm: 120, key: 'C 大调' }), '0 秒 · 120 BPM · C 大调');
  assert.strictEqual(AC.assetMetaLine(null), '');
});

check('课程资产映射：所有映射 id 都存在于 manifest，lessonAssetLine 文案正确', function () {
  const lessonIds = Object.keys(AC.LESSON_ASSET_IDS);
  assert.ok(lessonIds.length >= 15);
  lessonIds.forEach(function (lessonId) {
    const asset = AC.findAsset(manifest, AC.LESSON_ASSET_IDS[lessonId]);
    assert.ok(asset, lessonId + ' 映射的资产不存在: ' + AC.LESSON_ASSET_IDS[lessonId]);
  });
  const motif = AC.assetForLesson('motif', manifest);
  assert.strictEqual(motif.id, 'motif-g-major-120bpm-4bars');
  assert.strictEqual(AC.lessonAssetLine(motif),
    'G 大调 6-4-1-5 动机（120 BPM）（8 秒 · 120 BPM · G 大调，可循环）');
  assert.strictEqual(AC.assetForLesson('unknown-lesson', manifest), null);
  assert.strictEqual(AC.lessonAssetLine(null), '');
  // 缺 BPM 时省略但保留时长与调性
  assert.strictEqual(AC.lessonAssetLine({ title: 'T', durationSec: 2, key: 'C 大调' }), 'T（2 秒 · C 大调，可循环）');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
