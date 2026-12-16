/*
 * 音频分析摘要/报告测试（无依赖）
 * 用法：node prototype/audio-report-test.js
 */
'use strict';

const assert = require('assert');
const AR = require('./audio-report.js');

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

check('紧凑摘要：裁剪和弦到 8 个、旋律音符到 120 个，只保留必要字段', function () {
  const analysis = {
    features: {
      durationSec: 17,
      bpm: 100,
      key: { label: 'C 大调', confidence: 0.64 },
      chordProgression: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C', 'F', 'G']
    },
    techniques: [
      { id: 'contrast', name: '二段式反差', confidence: 1, evidence: 'long evidence' },
      { id: 'warm', name: '暖音色', confidence: 0.92, evidence: '...' }
    ],
    expression: {
      candidates: [{ key: 'warm', label: '温柔 / 怀念', score: 40 }],
      axes: { warmth: 1, brightness: -0.18 }
    },
    creationMethod: [{ step: 1 }],
    segments: [{ label: '安静开场' }],
    melody: {
      noteCount: 150,
      range: { minMidi: 60, maxMidi: 72 },
      notes: Array.from({ length: 150 }, function (_, i) { return { index: i + 1, midi: 60 }; }),
      limitations: ['long']
    }
  };
  const summary = AR.compactSummary(analysis, 'demo.wav');
  assert.strictEqual(summary.fileName, 'demo.wav');
  assert.strictEqual(summary.durationSec, 17);
  assert.strictEqual(summary.keyLabel, 'C 大调');
  assert.deepStrictEqual(summary.chordProgression, ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C']);
  assert.deepStrictEqual(summary.techniques, [
    { id: 'contrast', name: '二段式反差', confidence: 1 },
    { id: 'warm', name: '暖音色', confidence: 0.92 }
  ]);
  assert.strictEqual(summary.candidates.length, 1);
  assert.deepStrictEqual(summary.axes, { warmth: 1, brightness: -0.18 });
  assert.strictEqual(summary.melody.noteCount, 150);
  assert.strictEqual(summary.melody.notes.length, 120);
  assert.strictEqual(summary.melody.notes[119].index, 120);
  assert.strictEqual(AR.compactSummary(null, 'x'), null);
  // 残缺分析不抛异常
  const sparse = AR.compactSummary({ features: {} });
  assert.deepStrictEqual(sparse.chordProgression, []);
  assert.deepStrictEqual(sparse.candidates, []);
  assert.strictEqual(sparse.melody, null);
});

check('导出报告：schemaVersion/exportedAt/fileName 与全部分析字段完整', function () {
  const result = {
    engine: 'heuristic-dsp-v1',
    features: { bpm: 100 },
    techniques: [{ id: 'contrast' }],
    similarTechniques: [{ id: 'layer' }],
    creationMethod: [{ step: 1 }],
    expression: { candidates: [] },
    melody: { noteCount: 6, notes: [] },
    limitations: ['heuristic']
  };
  const payload = AR.buildAnalysisReport(result, {
    fileName: 'clip.wav',
    exportedAt: '2026-12-15T00:00:00.000Z'
  });
  assert.strictEqual(payload.schemaVersion, 1);
  assert.strictEqual(payload.exportedAt, '2026-12-15T00:00:00.000Z');
  assert.strictEqual(payload.fileName, 'clip.wav');
  assert.strictEqual(payload.engine, 'heuristic-dsp-v1');
  assert.deepStrictEqual(payload.features, { bpm: 100 });
  assert.deepStrictEqual(payload.similarTechniques, [{ id: 'layer' }]);
  assert.deepStrictEqual(payload.creationMethod, [{ step: 1 }]);
  assert.deepStrictEqual(payload.expression, { candidates: [] });
  assert.deepStrictEqual(payload.limitations, ['heuristic']);
  const noMelody = AR.buildAnalysisReport({ engine: 'x' });
  assert.strictEqual(noMelody.melody, null);
  assert.strictEqual(noMelody.fileName, '');
  assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(noMelody.exportedAt));
});

check('指标文案：常规特征格式化、置信度、和弦截断与省略号', function () {
  const rows = AR.buildMetricRows({
    durationSec: 75,
    truncated: true,
    bpm: 100,
    tempoConfidence: 0.594,
    key: { label: 'C 大调', confidence: 0.64 },
    spectralCentroidHz: 447,
    onsetDensity: 2.65,
    quietRatio: 0.043,
    energyDeltaDb: 13.33,
    chordProgression: ['C', 'Am', 'F', 'G', 'Em', 'Dm', 'G', 'C', 'F', 'G', 'C', 'Am']
  });
  assert.strictEqual(rows.length, 8);
  assert.deepStrictEqual(rows[0], ['时长', '75 秒（只分析前 60 秒）']);
  assert.deepStrictEqual(rows[1], ['估算速度', '100 BPM（置信 59%）']);
  assert.deepStrictEqual(rows[2], ['调性', 'C 大调（64%）']);
  assert.deepStrictEqual(rows[3], ['频谱重心', '447 Hz']);
  assert.deepStrictEqual(rows[4], ['起音密度', '2.65 次/秒']);
  assert.deepStrictEqual(rows[5], ['安静比例', '4%']);
  assert.deepStrictEqual(rows[6], ['前后半能量差', '+13.33 dB']);
  assert.deepStrictEqual(rows[7], ['和弦估计', 'C → Am → F → G → Em → Dm → G → C → F → G …']);
});

check('指标文案：无速度/低置信调性/无和弦/负能量差与正好 10 个和弦', function () {
  const rows = AR.buildMetricRows({
    durationSec: 8,
    truncated: false,
    bpm: 0,
    key: { label: 'A 小调', confidence: 0.12 },
    spectralCentroidHz: 900,
    onsetDensity: 1,
    quietRatio: 0.5,
    energyDeltaDb: -3.2,
    chordProgression: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E']
  });
  assert.deepStrictEqual(rows[0], ['时长', '8 秒']);
  assert.deepStrictEqual(rows[1], ['估算速度', '节奏不明显']);
  assert.deepStrictEqual(rows[2], ['调性', 'A 小调（低置信）']);
  assert.deepStrictEqual(rows[5], ['安静比例', '50%']);
  assert.deepStrictEqual(rows[6], ['前后半能量差', '-3.2 dB']);
  assert.deepStrictEqual(rows[7], ['和弦估计', 'C → D → E → F → G → A → B → C → D → E']);
  const empty = AR.buildMetricRows({});
  assert.deepStrictEqual(empty[7], ['和弦估计', '未识别']);
  assert.deepStrictEqual(empty[2], ['调性', '（低置信）']);
});

check('复音音符模型结果：紧凑摘要/导出报告保留只读摘要并截断音符', function () {
  const notes = Array.from({ length: 150 }, function (_, i) {
    return { start: i * 0.1, dur: 0.1, midi: 60 + (i % 12), confidence: 0.9 };
  });
  const analysis = {
    features: { durationSec: 15 },
    modelTranscription: {
      engine: 'basic-pitch-onnx-v1',
      model: 'basic-pitch-0.4.0-icassp2022-nmp',
      durationSec: 15,
      noteCount: 150,
      notesTruncated: false,
      notes: notes,
      limitations: ['readonly']
    }
  };
  const compact = AR.compactSummary(analysis, 'x.wav');
  assert.strictEqual(compact.modelTranscription.engine, 'basic-pitch-onnx-v1');
  assert.strictEqual(compact.modelTranscription.noteCount, 150);
  assert.strictEqual(compact.modelTranscription.notes.length, 120);
  const report = AR.buildAnalysisReport(analysis, { fileName: 'x.wav' });
  assert.strictEqual(report.modelTranscription.notes.length, 150);
  assert.deepStrictEqual(report.modelTranscription.limitations, ['readonly']);
  assert.strictEqual(report.modelTranscription.beatTracking, null);
  assert.strictEqual(AR.buildAnalysisReport({ engine: 'x' }).modelTranscription, null);
  assert.strictEqual(AR.compactSummary({ features: {} }).modelTranscription, null);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
