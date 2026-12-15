/*
 * 雷达图视图测试（无依赖）
 * 用法：node prototype/radar-view-test.js
 */
'use strict';

const assert = require('assert');
const RV = require('./radar-view.js');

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

function makeFakeDocument() {
  function node(ns, tag) {
    return {
      namespace: ns,
      tagName: tag,
      attrs: {},
      children: [],
      textContent: '',
      setAttribute: function (k, v) { this.attrs[k] = String(v); },
      appendChild: function (child) { this.children.push(child); return child; }
    };
  }
  return {
    createElementNS: function (ns, tag) { return node(ns, tag); }
  };
}

check('雷达几何：5 个维度、5 层网格、轴/标签/点数量与 viewBox 正确', function () {
  const geo = RV.createRadarGeometry({ pitch: 4, rhythm: 3, harmony: 2, structure: 5, expression: 1 });
  assert.strictEqual(geo.viewBox, '-28 -12 296 270');
  assert.deepStrictEqual(geo.center, { x: 120, y: 118 });
  assert.strictEqual(geo.order.length, 5);
  assert.strictEqual(geo.rings.length, 5);
  assert.strictEqual(geo.rings[4].isOuter, true);
  assert.strictEqual(geo.rings[0].isOuter, false);
  assert.strictEqual(geo.axes.length, 5);
  assert.strictEqual(geo.labels.length, 5);
  assert.strictEqual(geo.dots.length, 5);
  assert.deepStrictEqual(geo.labels.map(function (l) { return l.text; }),
    ['音高 4', '节奏 3', '和声 2', '结构 5', '表达 1']);
  // 网格多边形每层 5 个顶点
  geo.rings.forEach(function (ring) {
    assert.strictEqual(ring.points.split(' ').length, 5);
  });
  assert.strictEqual(geo.valuePoints.split(' ').length, 5);
});

check('雷达几何：顶点位置按 -90° 起顺时针分布，分数夹取在 0–5', function () {
  const geo = RV.createRadarGeometry({ pitch: 5, rhythm: 0, harmony: 99, structure: -3, expression: 'bad' });
  // pitch=5 位于正上方：x=120, y=118-74=44
  assert.deepStrictEqual(geo.dots[0], { x: 120, y: 44, r: 3.2 });
  // rhythm=0 落在圆心
  assert.deepStrictEqual(geo.dots[1], { x: 120, y: 118, r: 3.2 });
  // 超界/非法值被夹取：harmony=5 与 pitch=5 同半径
  const p5 = RV.createRadarGeometry({ pitch: 5 }).dots[0];
  const h5 = geo.dots[2];
  const dist = Math.sqrt(Math.pow(h5.x - 120, 2) + Math.pow(h5.y - 118, 2));
  const distP5 = Math.sqrt(Math.pow(p5.x - 120, 2) + Math.pow(p5.y - 118, 2));
  assert.ok(Math.abs(dist - distP5) < 0.2);
  assert.strictEqual(geo.labels[2].text, '和声 5');
  assert.strictEqual(geo.labels[3].text, '结构 0');
  assert.strictEqual(geo.labels[4].text, '表达 0');
});

check('雷达几何：支持自定义维度顺序与标签，标签半径大于网格半径', function () {
  const geo = RV.createRadarGeometry({ a: 2, b: 4 }, {
    order: ['a', 'b'],
    labels: { a: 'Alpha', b: 'Beta' },
    radius: 50
  });
  assert.deepStrictEqual(geo.labels.map(function (l) { return l.text; }), ['Alpha 2', 'Beta 4']);
  // 两点在直径两端：a 在上，b 在下（2 个维度时相隔 180°）
  const p0 = geo.dots[0];
  const p1 = geo.dots[1];
  assert.ok(Math.abs(p0.x - 120) < 0.1);
  assert.ok(Math.abs(p1.x - 120) < 0.1);
  assert.ok(p0.y < 118 && p1.y < 118 === false);
  // 标签半径 6.3 > 5，所以 b 标签比 b 点更靠外（更下方）
  assert.ok(geo.labels[1].y > p1.y);
});

check('SVG 渲染：生成 5 圈 + 1 值多边形、5 轴、5 标签、5 点，属性与文本正确', function () {
  const doc = makeFakeDocument();
  const svg = RV.renderRadarSvg(doc, { pitch: 4, rhythm: 3, harmony: 2, structure: 5, expression: 1 });
  assert.strictEqual(svg.tagName, 'svg');
  assert.strictEqual(svg.namespace, RV.SVG_NS);
  assert.strictEqual(svg.attrs.viewBox, '-28 -12 296 270');
  assert.strictEqual(svg.attrs.class, 'radar-svg');
  const polygons = svg.children.filter(function (n) { return n.tagName === 'polygon'; });
  const lines = svg.children.filter(function (n) { return n.tagName === 'line'; });
  const texts = svg.children.filter(function (n) { return n.tagName === 'text'; });
  const circles = svg.children.filter(function (n) { return n.tagName === 'circle'; });
  assert.strictEqual(polygons.length, 6);
  assert.strictEqual(polygons[0].attrs.class, 'radar-ring');
  assert.strictEqual(polygons[4].attrs.class, 'radar-ring outer');
  assert.strictEqual(polygons[5].attrs.class, 'radar-value');
  assert.strictEqual(lines.length, 5);
  assert.strictEqual(lines[0].attrs.class, 'radar-axis');
  assert.strictEqual(texts.length, 5);
  assert.strictEqual(texts[0].attrs['text-anchor'], 'middle');
  assert.strictEqual(texts[0].textContent, '音高 4');
  assert.strictEqual(circles.length, 5);
  assert.strictEqual(circles[0].attrs.r, '3.2');
  assert.strictEqual(circles[0].attrs.class, 'radar-dot');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
