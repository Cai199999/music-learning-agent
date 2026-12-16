/*
 * AI 辅助扒谱草稿模型测试（无依赖）
 * 用法：node prototype/transcription-model-test.js
 */
'use strict';

const assert = require('assert');
const TM = require('./transcription-model.js');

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

function sampleAnalysis(overrides) {
  return Object.assign({
    engine: 'heuristic-dsp-v1',
    features: {
      durationSec: 12,
      bpm: 120,
      tempoConfidence: 0.9,
      key: { tonic: 0, mode: 'major', label: 'C 大调', confidence: 0.8 },
      chords: [
        { start: 0, end: 2, label: 'C', score: 0.9 },
        { start: 2, end: 4, label: 'Am', score: 0.85 },
        { start: 4, end: 6, label: 'F', score: 0.8 },
        { start: 6, end: 8, label: 'G', score: 0.75 }
      ]
    },
    melody: {
      notes: [
        { start: 0, dur: 0.5, midi: 64, confidence: 0.9 },
        { start: 0.5, dur: 0.5, midi: 67, confidence: 0.85 },
        { start: 1, dur: 1, midi: 72, confidence: 0.8 },
        { start: 2, dur: 0.25, midi: 69, confidence: 0.9 },
        { start: 9.5, dur: 0.5, midi: 60, confidence: 0.9 } // 超出 8 小节（8*2=16s? 不，120BPM 1小节2s，8小节16s；9.5s 在第5小节）
      ]
    }
  }, overrides || {});
}

check('buildTranscriptionDraft：BPM/调性/逐小节和弦/旋律量化与置信度', function () {
  const draft = TM.buildTranscriptionDraft(sampleAnalysis(), { fileName: 'demo.wav', bars: 8 });
  assert.strictEqual(draft.bars, 8);
  assert.strictEqual(draft.grid.barSec, 2);
  assert.strictEqual(draft.grid.stepSec, 0.25);
  assert.strictEqual(draft.bpm.value, 120);
  assert.strictEqual(draft.bpm.confidence, 0.9);
  assert.strictEqual(draft.key.projectKey, 'C major');
  assert.strictEqual(draft.key.label, 'C 大调');
  // 8 小节和弦：前 4 小节按时间命中，后 4 小节推断延续 G
  assert.deepStrictEqual(draft.chords.map(function (c) { return c.label; }), ['C', 'Am', 'F', 'G', 'G', 'G', 'G', 'G']);
  assert.strictEqual(draft.chords[0].confidence, 0.9);
  assert.strictEqual(draft.chords[4].source, 'inferred');
  assert.strictEqual(draft.chords[4].confidence, 0.2);
  // 旋律量化：120BPM 1 格 0.25s
  assert.strictEqual(draft.melody.length, 5);
  assert.deepStrictEqual(draft.melody[0], { bar: 0, step: 0, pitch: 64, len: 2, confidence: 0.9 });
  assert.deepStrictEqual(draft.melody[1], { bar: 0, step: 2, pitch: 67, len: 2, confidence: 0.85 });
  assert.deepStrictEqual(draft.melody[2], { bar: 0, step: 4, pitch: 72, len: 4, confidence: 0.8 });
  assert.strictEqual(draft.melody[4].bar, 4); // 9.5s / 0.25 = step 38 → bar4 step6
  assert.strictEqual(draft.melody[4].step, 6);
  assert.ok(draft.lowChordBars.includes(4));
  assert.ok(draft.lowConfidenceBars.includes(4));
  assert.ok(draft.summary.indexOf('AI 扒谱草稿') !== -1);
  assert.ok(Array.isArray(draft.limitations) && draft.limitations.length >= 3);
});

check('buildTranscriptionDraft：低置信度/无旋律/超长截断给出可解释提示', function () {
  const analysis = sampleAnalysis({
    features: {
      durationSec: 40,
      bpm: 90,
      tempoConfidence: 0.1,
      key: { tonic: 9, mode: 'minor', label: 'A 小调', confidence: 0.1 },
      chords: []
    },
    melody: { notes: [] }
  });
  const draft = TM.buildTranscriptionDraft(analysis, { bars: 8 });
  assert.strictEqual(draft.bpm.value, 90);
  assert.strictEqual(draft.key.projectKey, 'A minor');
  // 无和弦时用主和弦占位
  assert.ok(draft.chords.every(function (c) { return c.label === 'Am' && c.source === 'inferred'; }));
  const codes = draft.issues.map(function (i) { return i.code; });
  assert.ok(codes.includes('low_tempo_confidence'));
  assert.ok(codes.includes('low_key_confidence'));
  assert.ok(codes.includes('no_detected_chords'));
  assert.ok(codes.includes('no_melody'));
  assert.ok(codes.includes('truncated_to_bars'));
  assert.strictEqual(draft.melody.length, 0);
});

check('quantizeMelody：吸附到八分格、夹取时长、去重保留高置信、丢弃越界音', function () {
  const grid = { bars: 2, stepSec: 0.25 };
  const result = TM.quantizeMelody([
    { start: 0.1, dur: 0.4, midi: 60, confidence: 0.5 },
    { start: 0.12, dur: 0.5, midi: 60, confidence: 0.9 },
    { start: 0.2, dur: 5, midi: 62, confidence: 0.8 }, // 超出小节尾时长被夹到 8 格
    { start: 5, dur: 0.5, midi: 64, confidence: 0.9 }, // 超出 2 小节（4 格? 2小节=16格；5s/0.25=20 越界）
    { start: -1, dur: 0.5, midi: 60 }
  ], grid);
  assert.strictEqual(result.notes.length, 2);
  assert.strictEqual(result.notes[0].confidence, 0.9);
  assert.strictEqual(result.notes[1].len, 7);
  assert.strictEqual(result.dropped, 2);
  const ranged = TM.quantizeMelody([
    { start: 0, dur: 0.5, midi: 30, confidence: 0.9 },
    { start: 0.5, dur: 0.5, midi: 90, confidence: 0.9 },
    { start: 1, dur: 0.5, midi: 60, confidence: 0.9 }
  ], grid);
  assert.deepStrictEqual(ranged.notes.map(function (n) { return n.pitch; }), [60]);
  assert.strictEqual(ranged.dropped, 2);
});

check('buildProjectPatch：生成 tempo/key/chords/bass/melody，支持按小节选择与保留未选小节', function () {
  const draft = TM.buildTranscriptionDraft(sampleAnalysis(), { bars: 8 });
  const bassMap = { C: 'C3', Am: 'A2', F: 'F2', G: 'G2' };
  const all = TM.buildProjectPatch(draft, { bassForChord: function (label) { return bassMap[label] || 'A2'; } });
  assert.strictEqual(all.valid, true);
  assert.strictEqual(all.patch.tempo, 120);
  assert.strictEqual(all.patch.key, 'C major');
  assert.deepStrictEqual(all.patch.chords, ['C', 'Am', 'F', 'G', 'G', 'G', 'G', 'G']);
  assert.deepStrictEqual(all.patch.bass, ['C3', 'A2', 'F2', 'G2', 'G2', 'G2', 'G2', 'G2']);
  assert.strictEqual(all.patch.melody.length, 5);
  assert.ok(all.patch.melody.every(function (n) { return !('confidence' in n); }));
  assert.deepStrictEqual(all.patch.melody[0], { bar: 0, step: 0, pitch: 64, len: 2 });

  // 只采用第 1 小节：保留工程原第 2 小节和弦/旋律
  const project = {
    tempo: 80, key: 'A minor',
    tracks: {
      chords: ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'C', 'G'],
      bass: ['C3', 'D3', 'E3', 'F2', 'G2', 'A2', 'C3', 'G2'],
      melody: [{ bar: 1, step: 0, pitch: 60 }]
    }
  };
  const partial = TM.buildProjectPatch(draft, {
    project: project, selectedBars: [0], bassForChord: function (label) { return bassMap[label] || 'A2'; }
  });
  assert.strictEqual(partial.patch.chords[0], 'C');
  assert.strictEqual(partial.patch.chords[1], 'Dm');
  assert.strictEqual(partial.patch.bass[1], 'D3');
  // 未选小节保留原旋律 + 选中第 1 小节草稿旋律
  assert.ok(partial.patch.melody.some(function (n) { return n.bar === 1 && n.pitch === 60; }));
  assert.ok(partial.patch.melody.some(function (n) { return n.bar === 0 && n.pitch === 64; }));
  // 引导模式：按小节选择 + 用户自定义和弦覆盖（只影响选中且提供覆盖的小节）
  const guided = TM.buildProjectPatch(draft, {
    project: project,
    selectedBars: [0, 1],
    chordOverrides: { 0: 'Dm7', 1: 'G/B', 5: 'D' },
    bassForChord: function (label) { return bassMap[label] || 'X2'; }
  });
  assert.strictEqual(guided.patch.chords[0], 'Dm7');
  assert.strictEqual(guided.patch.chords[1], 'G/B');
  assert.strictEqual(guided.patch.chords[2], 'Em'); // 未选小节保留工程原值
  assert.strictEqual(guided.patch.chords[5], 'Am'); // 未选小节的覆盖被忽略，保留工程原值
  assert.strictEqual(guided.patch.bass[0], 'X2');
  assert.ok(guided.patch.melody.every(function (n) { return n.bar === 0 || n.bar === 1; }));
  assert.strictEqual(TM.buildProjectPatch(null).valid, false);
});

check('diffDraftWithProject / summarizeDraft 输出差异与摘要', function () {
  const draft = TM.buildTranscriptionDraft(sampleAnalysis(), { bars: 8, fileName: 'x.wav' });
  const project = {
    tempo: 100, key: 'A minor',
    tracks: { chords: ['C', 'Dm', 'F', 'G', 'G', 'G', 'G', 'G'], melody: [{ bar: 0, step: 0, pitch: 60 }] }
  };
  const diff = TM.diffDraftWithProject(project, draft);
  assert.strictEqual(diff.changed, true);
  assert.strictEqual(diff.tempoChanged, true);
  assert.strictEqual(diff.keyChanged, true);
  assert.strictEqual(diff.chordChanges.length, 1);
  assert.strictEqual(diff.chordChanges[0].bar, 1);
  assert.strictEqual(diff.melody.from, 1);
  assert.strictEqual(diff.melody.to, 5);
  const summary = TM.summarizeDraft(draft);
  assert.strictEqual(summary.bars, 8);
  assert.strictEqual(summary.tempo, 120);
  assert.strictEqual(summary.keyProjectKey, 'C major');
  assert.strictEqual(summary.melodyCount, 5);
  assert.ok(summary.lowConfidenceBars.length >= 1);
  assert.strictEqual(TM.summarizeDraft(null), null);
});

check('缺失 BPM 时回退默认 72 BPM 而不是夹成 30；支持手动 tempoOverride 重新生成', function () {
  const analysis = sampleAnalysis({
    features: {
      durationSec: 10, bpm: null, tempoConfidence: 0,
      key: { tonic: 7, mode: 'major', label: 'G 大调', confidence: 0.5 },
      chords: [{ start: 0, end: 10, label: 'G', score: 0.8 }]
    },
    melody: { notes: [] }
  });
  const fallbackDraft = TM.buildTranscriptionDraft(analysis, { bars: 8 });
  assert.strictEqual(fallbackDraft.bpm.value, 72);
  assert.strictEqual(fallbackDraft.bpm.source, 'default');
  assert.strictEqual(fallbackDraft.bpm.confidence, 0);
  const issue = fallbackDraft.issues.filter(function (i) { return i.code === 'low_tempo_confidence'; })[0];
  assert.ok(issue && issue.message.indexOf('72 BPM') !== -1);
  const manualDraft = TM.buildTranscriptionDraft(analysis, { bars: 8, tempoOverride: 60 });
  assert.strictEqual(manualDraft.bpm.value, 60);
  assert.strictEqual(manualDraft.bpm.source, 'manual');
  assert.strictEqual(manualDraft.bpm.confidence, 1);
  assert.ok(!manualDraft.issues.some(function (i) { return i.code === 'low_tempo_confidence'; }));
  assert.strictEqual(manualDraft.grid.barSec, 4);
});

check('和弦按小节重叠度归属并折算覆盖置信度，不再只看小节中点', function () {
  const analysis = sampleAnalysis({
    features: {
      durationSec: 8, bpm: 120, tempoConfidence: 0.9,
      key: { tonic: 0, mode: 'major', label: 'C 大调', confidence: 0.8 },
      chords: [
        { start: 0, end: 1.5, label: 'C', score: 0.9 },   // 仅覆盖第 1 小节 75%
        { start: 1.5, end: 2, label: 'G', score: 0.9 }    // 占第 1 小节 25%（但跨越中点）
      ]
    },
    melody: { notes: [] }
  });
  const draft = TM.buildTranscriptionDraft(analysis, { bars: 2 });
  assert.strictEqual(draft.chords[0].label, 'C');
  assert.strictEqual(draft.chords[0].coverage, 0.75);
  assert.strictEqual(draft.chords[0].confidence, 0.68); // 0.9 * 0.75 四舍五入
  assert.strictEqual(draft.chords[1].source, 'inferred');
});

check('单音旋律量化：同一八分格多个音高只保留高置信度音，并给出复音合并提示', function () {
  const grid = { bars: 1, stepSec: 0.25 };
  const result = TM.quantizeMelody([
    { start: 0.02, dur: 0.5, midi: 60, confidence: 0.6 },
    { start: 0.05, dur: 0.5, midi: 64, confidence: 0.9 },
    { start: 0.06, dur: 0.5, midi: 67, confidence: 0.3 }
  ], grid);
  assert.strictEqual(result.notes.length, 1);
  assert.deepStrictEqual(result.notes[0], { bar: 0, step: 0, pitch: 64, len: 2, confidence: 0.9 });
  assert.strictEqual(result.mergedPolyphony, 2);
  const draft = TM.buildTranscriptionDraft(sampleAnalysis({
    features: {
      durationSec: 4, bpm: 120, tempoConfidence: 0.9,
      key: { tonic: 0, mode: 'major', label: 'C 大调', confidence: 0.8 },
      chords: [{ start: 0, end: 4, label: 'C', score: 0.9 }]
    },
    melody: { notes: [
      { start: 0, dur: 0.5, midi: 60, confidence: 0.6 },
      { start: 0, dur: 0.5, midi: 64, confidence: 0.9 }
    ] }
  }), { bars: 1 });
  assert.ok(draft.issues.some(function (i) { return i.code === 'melody_polyphony_merged'; }));
});

check('diffDraftWithProject：旋律音数相同但内容不同也要报告差异', function () {
  const draft = TM.buildTranscriptionDraft(sampleAnalysis({ melody: { notes: [
    { start: 0, dur: 0.5, midi: 64, confidence: 0.9 }
  ] } }), { bars: 8 });
  const project = {
    tempo: 120, key: 'C major',
    tracks: {
      chords: draft.chords.map(function (c) { return c.label; }),
      melody: [{ bar: 0, step: 0, pitch: 60, len: 2 }]
    }
  };
  const diff = TM.diffDraftWithProject(project, draft);
  assert.strictEqual(diff.changed, true);
  assert.strictEqual(diff.melody.countChanged, false);
  assert.strictEqual(diff.melody.contentChanged, true);
  assert.ok(diff.summary.indexOf('旋律音符内容有差异') !== -1);
  // 完全一致时不误报
  const same = TM.diffDraftWithProject({
    tempo: 120, key: 'C major',
    tracks: { chords: draft.chords.map(function (c) { return c.label; }), melody: [{ bar: 0, step: 0, pitch: 64, len: 2 }] }
  }, draft);
  assert.strictEqual(same.changed, false);
  assert.strictEqual(same.summary, '与当前工程一致');
});

check('复音音符模型：提取顶线并优先作为旋律来源，无可识别音时回退 DSP', function () {
  const top = TM.extractTopLineNotes([
    { start: 0.01, dur: 0.5, midi: 60, confidence: 0.7 },
    { start: 0.03, dur: 0.5, midi: 67, confidence: 0.8 },
    { start: 0.05, dur: 0.5, midi: 64, confidence: 0.95 },
    { start: 0.50, dur: 0.5, midi: 62, confidence: 0.6 }
  ], { clusterSec: 0.08 });
  assert.deepStrictEqual(top.map(function (n) { return n.midi; }), [67, 62]);
  // 超出平台旋律音域（C2–C6）的泛音/误检被忽略，不向上夹取成假 C6
  const filteredTop = TM.extractTopLineNotes([
    { start: 0, dur: 0.5, midi: 67, confidence: 0.8 },
    { start: 0.01, dur: 0.5, midi: 98, confidence: 0.9 }
  ], { clusterSec: 0.08 });
  assert.deepStrictEqual(filteredTop.map(function (n) { return n.midi; }), [67]);
  const analysis = sampleAnalysis({
    modelTranscription: {
      engine: 'basic-pitch-onnx-v1',
      notes: [
        { start: 0.01, dur: 0.5, midi: 60, confidence: 0.7 },
        { start: 0.03, dur: 0.5, midi: 72, confidence: 0.85 },
        { start: 0.5, dur: 0.5, midi: 67, confidence: 0.8 }
      ]
    }
  });
  const draft = TM.buildTranscriptionDraft(analysis, { bars: 1 });
  assert.strictEqual(draft.melodySource, 'model');
  assert.strictEqual(draft.melodyEngine, 'basic-pitch-onnx-v1');
  assert.strictEqual(draft.polyphonicNoteCount, 3);
  assert.strictEqual(draft.melody.length, 2);
  assert.strictEqual(draft.melody[0].pitch, 72);
  assert.ok(draft.limitations[0].indexOf('Basic Pitch') !== -1);
  // 模型没有有效音符时回退 DSP melody
  const fallback = TM.buildTranscriptionDraft(sampleAnalysis({
    modelTranscription: { engine: 'basic-pitch-onnx-v1', notes: [] }
  }), { bars: 8 });
  assert.strictEqual(fallback.melodySource, 'dsp');
  assert.strictEqual(fallback.melody.length, 5);
});

check('节拍跟踪结果：DSP 无 BPM 时用模型节拍速度；DSP 置信更高时用 DSP；手动覆盖优先', function () {
  const baseFeatures = {
    durationSec: 10, bpm: null, tempoConfidence: 0,
    key: { tonic: 7, mode: 'major', label: 'G 大调', confidence: 0.5 },
    chords: [{ start: 0, end: 10, label: 'G', score: 0.8 }]
  };
  const beatAnalysis = sampleAnalysis({
    features: baseFeatures,
    melody: { notes: [] },
    modelTranscription: {
      engine: 'basic-pitch-onnx-v1',
      notes: [{ start: 0, dur: 0.5, midi: 67, confidence: 0.8 }],
      beatTracking: {
        engine: 'numpy-beat-dp-v1', bpm: 99.5, confidence: 0.68,
        beats: [0.01, 0.61, 1.2], downbeats: [0.01], timeSignature: '4/4', downbeatConfidence: 0.4
      }
    }
  });
  const draft = TM.buildTranscriptionDraft(beatAnalysis, { bars: 8 });
  assert.strictEqual(draft.bpm.value, 100); // 99.5 四舍五入
  assert.strictEqual(draft.bpm.source, 'detected');
  assert.strictEqual(draft.bpm.provider, 'model_beat');
  assert.strictEqual(draft.bpm.confidence, 0.68);
  assert.strictEqual(draft.beatTracking.bpm, 99.5);
  assert.strictEqual(draft.beatTracking.beatCount, 3);
  assert.strictEqual(draft.beatTracking.downbeatCount, 1);
  assert.ok(!draft.issues.some(function (i) { return i.code === 'low_tempo_confidence'; }));

  // 手动覆盖优先于模型节拍
  const manual = TM.buildTranscriptionDraft(beatAnalysis, { bars: 8, tempoOverride: 60 });
  assert.strictEqual(manual.bpm.value, 60);
  assert.strictEqual(manual.bpm.source, 'manual');
  assert.strictEqual(manual.bpm.provider, 'manual');

  // DSP BPM 置信度更高时优先 DSP
  const dspStrong = sampleAnalysis({
    features: Object.assign({}, baseFeatures, { bpm: 120, tempoConfidence: 0.9 }),
    modelTranscription: {
      engine: 'basic-pitch-onnx-v1', notes: [],
      beatTracking: { engine: 'numpy-beat-dp-v1', bpm: 99.5, confidence: 0.4, beats: [], downbeats: [] }
    }
  });
  const dspDraft = TM.buildTranscriptionDraft(dspStrong, { bars: 8 });
  assert.strictEqual(dspDraft.bpm.value, 120);
  assert.strictEqual(dspDraft.bpm.provider, 'dsp');

  // 低置信度模型节拍仍触发提示
  const lowBeat = TM.buildTranscriptionDraft(sampleAnalysis({
    features: baseFeatures, melody: { notes: [] },
    modelTranscription: {
      engine: 'basic-pitch-onnx-v1', notes: [],
      beatTracking: { engine: 'numpy-beat-dp-v1', bpm: 88, confidence: 0.1, beats: [], downbeats: [] }
    }
  }), { bars: 8 });
  assert.strictEqual(lowBeat.bpm.provider, 'model_beat');
  const issue = lowBeat.issues.filter(function (i) { return i.code === 'low_tempo_confidence'; })[0];
  assert.ok(issue && issue.message.indexOf('节拍跟踪') !== -1);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
