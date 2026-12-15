/*
 * 形成性雷达图视图（Phase 2 模块化：评估 UI 辅助）
 * ------------------------------------------------------------
 * 从 demo.js 抽离：
 *   - createRadarGeometry(dims, options): 纯几何/标签计算（可在 Node 中单测）
 *   - renderRadarSvg(doc, dims, options): 用传入的 document 构建 SVG 节点
 * 不直接依赖全局 document，便于替换渲染环境与单测。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RadarView = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DEFAULT_ORDER = ['pitch', 'rhythm', 'harmony', 'structure', 'expression'];
  const DEFAULT_LABELS = {
    pitch: '音高',
    rhythm: '节奏',
    harmony: '和声',
    structure: '结构',
    expression: '表达'
  };

  function clampScore(value) {
    const num = Number(value);
    if (!isFinite(num)) return 0;
    return Math.max(0, Math.min(5, num));
  }

  function createRadarGeometry(dims, options) {
    const opts = options || {};
    const order = Array.isArray(opts.order) && opts.order.length ? opts.order.slice() : DEFAULT_ORDER.slice();
    const labels = Object.assign({}, DEFAULT_LABELS, opts.labels || {});
    const cx = opts.cx !== undefined ? opts.cx : 120;
    const cy = opts.cy !== undefined ? opts.cy : 118;
    const radius = opts.radius !== undefined ? opts.radius : 74;
    const safeDims = dims || {};
    const count = order.length;

    function point(index, value) {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
      const r = radius * (clampScore(value) / 5);
      return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
    }

    function polygonPoints(values) {
      return order.map(function (_, i) {
        const p = point(i, values[i]);
        return p.x.toFixed(1) + ',' + p.y.toFixed(1);
      }).join(' ');
    }

    const rings = [];
    [1, 2, 3, 4, 5].forEach(function (level) {
      rings.push({
        level: level,
        points: polygonPoints(order.map(function () { return level; })),
        isOuter: level === 5
      });
    });

    const axes = [];
    const axisLabels = [];
    const dots = [];
    order.forEach(function (dim, index) {
      const outer = point(index, 5);
      axes.push({
        x1: cx,
        y1: cy,
        x2: Number(outer.x.toFixed(1)),
        y2: Number(outer.y.toFixed(1))
      });
      const labelPoint = point(index, 6.3);
      const score = clampScore(safeDims[dim]);
      axisLabels.push({
        dim: dim,
        text: (labels[dim] || dim) + ' ' + score,
        x: Number(labelPoint.x.toFixed(1)),
        y: Number(labelPoint.y.toFixed(1))
      });
      const dot = point(index, score);
      dots.push({
        x: Number(dot.x.toFixed(1)),
        y: Number(dot.y.toFixed(1)),
        r: 3.2
      });
    });

    const valuePoints = polygonPoints(order.map(function (dim) {
      return clampScore(safeDims[dim]);
    }));

    return {
      viewBox: '-28 -12 296 270',
      center: { x: cx, y: cy },
      radius: radius,
      order: order,
      rings: rings,
      axes: axes,
      labels: axisLabels,
      valuePoints: valuePoints,
      dots: dots
    };
  }

  function renderRadarSvg(doc, dims, options) {
    const geometry = createRadarGeometry(dims, options);
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', geometry.viewBox);
    svg.setAttribute('class', 'radar-svg');

    geometry.rings.forEach(function (ring) {
      const poly = doc.createElementNS(SVG_NS, 'polygon');
      poly.setAttribute('points', ring.points);
      poly.setAttribute('class', ring.isOuter ? 'radar-ring outer' : 'radar-ring');
      svg.appendChild(poly);
    });

    geometry.axes.forEach(function (axis) {
      const line = doc.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', axis.x1);
      line.setAttribute('y1', axis.y1);
      line.setAttribute('x2', axis.x2);
      line.setAttribute('y2', axis.y2);
      line.setAttribute('class', 'radar-axis');
      svg.appendChild(line);
    });

    geometry.labels.forEach(function (label) {
      const node = doc.createElementNS(SVG_NS, 'text');
      node.setAttribute('x', label.x);
      node.setAttribute('y', label.y);
      node.setAttribute('text-anchor', 'middle');
      node.setAttribute('class', 'radar-label');
      node.textContent = label.text;
      svg.appendChild(node);
    });

    const valuePoly = doc.createElementNS(SVG_NS, 'polygon');
    valuePoly.setAttribute('points', geometry.valuePoints);
    valuePoly.setAttribute('class', 'radar-value');
    svg.appendChild(valuePoly);

    geometry.dots.forEach(function (dot) {
      const circle = doc.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', dot.x);
      circle.setAttribute('cy', dot.y);
      circle.setAttribute('r', dot.r);
      circle.setAttribute('class', 'radar-dot');
      svg.appendChild(circle);
    });

    return svg;
  }

  return {
    SVG_NS: SVG_NS,
    DEFAULT_ORDER: DEFAULT_ORDER,
    DEFAULT_LABELS: DEFAULT_LABELS,
    createRadarGeometry: createRadarGeometry,
    renderRadarSvg: renderRadarSvg
  };
});
