/*
 * 需求 Demo · 纯逻辑测试
 * 运行：node prototype/demo-test.js
 */
'use strict';

const assert = require('assert');
global.window = {};
global.window.LyricsModel = require('./lyrics-model.js');
global.window.VocalCheck = require('./vocal-check.js');
global.window.MixModel = require('./mix-model.js');
global.window.AudioTrackModel = require('./audio-track-model.js');
global.window.SoftSynthModel = require('./soft-synth-model.js');
global.window.TranscriptionModel = require('./transcription-model.js');
global.window.MusicLogic = require('./logic.js');
global.window.MasteringModel = require('./mastering-model.js');
require('./demo-data.js');
const DEMO = global.window.DEMO;
const SONG_CASES = require('./song-cases-data.js');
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

console.log('\n[1] 意图分类');

test('孤独/安静文本被识别为 lonely', function () {
  const result = DEMO.classify('最近很空，一个人待着，有点孤独，也很安静。');
  assert.strictEqual(result.intent.key, 'lonely');
  assert.ok(result.keywords.includes('孤独'));
});

test('紧张文本被识别为 tension', function () {
  const result = DEMO.classify('心跳很快，我很紧张，怕来不及。');
  assert.strictEqual(result.intent.key, 'tension');
});

test('对不起文本被识别为 apology', function () {
  const result = DEMO.classify('我想对一个人说对不起，但不想太直接。');
  assert.strictEqual(result.intent.key, 'apology');
});

test('受够了文本被识别为 fedup', function () {
  const result = DEMO.classify('我受够了，真的受够了。');
  assert.strictEqual(result.intent.key, 'fedup');
});

test('夏天结束文本被识别为 summerEnd', function () {
  const result = DEMO.classify('夏天结束的那天，我们在车站告别。');
  assert.strictEqual(result.intent.key, 'summerEnd');
});

test('没有关键词时回退到通用表达', function () {
  const result = DEMO.classify('今天天气不错');
  assert.strictEqual(result.intent.key, 'generic');
});

console.log('\n[2] 路线分级');

const base = {
  mode: 'express',
  text: '一个人待着，有点孤独，也很安静。',
  level: '完全零基础'
};

test('8 小节草稿生成 6 节课', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '8 小节草稿' }));
  assert.strictEqual(route.lessons.length, 6);
  assert.strictEqual(route.lessons[0].id, 'intent-map');
});

test('30 秒副歌生成 8 节课', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '30 秒副歌' }));
  assert.strictEqual(route.lessons.length, 8);
  assert.ok(route.lessons.some(function (l) { return l.id === 'lyrics-hook'; }));
});

test('完整 3 分钟歌生成 9 节课', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '完整 3 分钟歌' }));
  assert.strictEqual(route.lessons.length, 9);
  assert.ok(route.lessons.some(function (l) { return l.id === 'feedback'; }));
});

test('纯音乐生成 8 节课，包含编曲/混音', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '纯音乐' }));
  assert.strictEqual(route.lessons.length, 8);
  assert.ok(route.lessons.some(function (l) { return l.id === 'arrangement'; }));
  assert.ok(route.lessons.some(function (l) { return l.id === 'mix'; }));
});

console.log('\n[3] 表达导向');

test('路线没有固定风格字段', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '8 小节草稿' }));
  assert.ok(!('style' in route));
  assert.strictEqual(route.intentLabel, '孤独 / 安静');
});

test('每节课都有技法与预置参考片段', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '8 小节草稿' }));
  route.lessons.forEach(function (lesson) {
    assert.ok(lesson.techniques.length > 0, lesson.id + ' should have techniques');
    assert.ok(lesson.reference && lesson.reference.config, lesson.id + ' should have reference');
  });
});

test('三个新感受生成对应的技法课', function () {
  const apology = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const fedup = DEMO.buildRoute({ mode: 'express', text: '我受够了。', level: '完全零基础', target: '8 小节草稿' });
  const summer = DEMO.buildRoute({ mode: 'express', text: '夏天结束的那天，我们在车站告别。', level: '完全零基础', target: '8 小节草稿' });
  assert.ok(apology.lessons.some(function (l) { return l.id === 'apology'; }));
  assert.ok(fedup.lessons.some(function (l) { return l.id === 'fedup'; }));
  assert.ok(summer.lessons.some(function (l) { return l.id === 'summer'; }));
  assert.strictEqual(apology.lessons.length, 6);
  assert.strictEqual(fedup.lessons.length, 6);
  assert.strictEqual(summer.lessons.length, 6);
});

test('08 小节路线的技法来自意图，而不是风格包', function () {
  const route = DEMO.buildRoute(Object.assign({}, base, { target: '8 小节草稿' }));
  const names = route.lessons.reduce(function (list, lesson) {
    return list.concat(lesson.techniques.map(function (t) { return t.id; }));
  }, []);
  assert.ok(names.includes('space'));
  assert.ok(names.includes('descending'));
});

test('三种输入模式生成不同标题', function () {
  const make = DEMO.buildRoute({ mode: 'make', text: '雨后的城市', level: '完全零基础', target: '8 小节草稿' });
  const express = DEMO.buildRoute({ mode: 'express', text: '对不起', level: '完全零基础', target: '8 小节草稿' });
  assert.ok(make.title.indexOf('做一首') === 0);
  assert.ok(express.title.indexOf('表达') === 0);
});


console.log('\n[4] 轻量工程层');

test('工程默认有 8 小节、3 轨', function () {
  const project = DEMO.createProject({ title: '测试工程' });
  assert.strictEqual(project.bars, 8);
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.strictEqual(project.tracks.bass.length, 8);
  assert.ok(Array.isArray(project.tracks.melody));
});

test('用户动机可以写入工程', function () {
  const project = DEMO.createProject(null);
  DEMO.applyMotif(project, [
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 67 },
    { bar: 0, step: 4, pitch: 64 }
  ]);
  assert.strictEqual(project.tracks.melody.length, 3);
});

test('参数可以写入工程', function () {
  const project = DEMO.createProject(null);
  DEMO.applyParams(project, { tempo: 82, space: 0.5, bassLevel: 0.62, pulse: 2 });
  assert.strictEqual(project.tempo, 82);
  assert.strictEqual(project.effects.space, 0.5);
  assert.strictEqual(project.effects.bassLevel, 0.62);
  assert.strictEqual(project.effects.pulse, 2);
});

test('工程可以转成播放配置', function () {
  const project = DEMO.createProject(null);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.bars, 8);
  assert.strictEqual(loop.chords.length, 8);
  assert.strictEqual(loop.bass.length, 8);
});

test('工程可以转成 MIDI 数据', function () {
  const project = DEMO.createProject(null);
  const midi = DEMO.projectToMidiProject(project);
  assert.ok(Array.isArray(midi.melody));
  assert.strictEqual(midi.chords.length, 8);
  assert.strictEqual(midi.bass.length, 8);
});

test('空工程会被提示先写动机', function () {
  const project = DEMO.createProject(null);
  const result = DEMO.analyzeProject(project);
  assert.strictEqual(result.level, 'warn');
  assert.ok(result.message.includes('先写 3 个音'));
});

test('工程可以导出 MIDI 字节', function () {
  const project = DEMO.createProject(null);
  DEMO.applyMotif(project, [
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 67 },
    { bar: 0, step: 4, pitch: 64 }
  ]);
  const bytes = L.buildMidi(DEMO.projectToMidiProject(project));
  assert.ok(bytes.length > 0);
  assert.strictEqual(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]), 'MThd');
});

test('有动机的工程可以通过检查', function () {
  const project = DEMO.createProject(null);
  DEMO.applyMotif(project, [
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 67 },
    { bar: 0, step: 4, pitch: 64 }
  ]);
  const result = DEMO.analyzeProject(project);
  assert.strictEqual(result.level, 'good');
});

test('新感受工程继承对应片段的速度与和声', function () {
  const apology = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const fedup = DEMO.buildRoute({ mode: 'express', text: '我受够了。', level: '完全零基础', target: '8 小节草稿' });
  const summer = DEMO.buildRoute({ mode: 'express', text: '夏天结束的那天，我们在车站告别。', level: '完全零基础', target: '8 小节草稿' });
  const p1 = DEMO.createProject(apology);
  const p2 = DEMO.createProject(fedup);
  const p3 = DEMO.createProject(summer);
  assert.strictEqual(p1.tempo, 64);
  assert.strictEqual(p1.tracks.chords[0], 'Am');
  assert.strictEqual(p2.effects.pulse, 4);
  assert.strictEqual(p2.tracks.chords[0], 'Em');
  assert.strictEqual(p3.tempo, 78);
  assert.strictEqual(p3.tracks.chords[0], 'C');
});

console.log('\n[5] 不确定与多选');

test('分析给出多个候选，而不是一个确定标签', function () {
  const result = DEMO.classify('我想对一个人说对不起，但不想太直接。');
  assert.ok(result.candidates.length >= 2);
  assert.ok(result.candidates.some(function (c) { return c.key === 'apology'; }));
  assert.ok(result.candidates.some(function (c) { return c.key === 'lonely'; }));
});

test('可以多选感受并合并技法', function () {
  const route = DEMO.buildRoute({
    mode: 'express',
    text: '我想对一个人说对不起，但不想太直接。',
    level: '完全零基础',
    target: '8 小节草稿',
    selectedIntents: ['apology', 'lonely']
  });
  assert.ok(route.intentLabel.includes('抱歉'));
  assert.ok(route.intentLabel.includes('孤独'));
  assert.ok(route.lessons.some(function (l) { return l.id === 'apology'; }));
  assert.ok(route.lessons.some(function (l) { return l.id === 'space-descending'; }));
});

test('可以选择“说不清 / 混合”走通用路线', function () {
  const route = DEMO.buildRoute({
    mode: 'express',
    text: '我也说不清，就是有点堵。',
    level: '完全零基础',
    target: '8 小节草稿',
    selectedIntents: ['uncertain']
  });
  assert.strictEqual(route.intentLabel, '说不清 / 混合');
  assert.strictEqual(route.lessons.length, 6);
});

test('路线带有表达轴，不是单一标签', function () {
  const route = DEMO.buildRoute({
    mode: 'express',
    text: '我想对一个人说对不起，但不想太直接。',
    level: '完全零基础',
    target: '8 小节草稿'
  });
  assert.ok(route.axes);
  assert.strictEqual(typeof route.axes.brightness, 'number');
  assert.strictEqual(typeof route.axes.density, 'number');
});

console.log('\n[6] 学习中调整感受');

test('路线记录原始描述，方便学习中途重新识别', function () {
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  assert.strictEqual(route.sourceText, '我想对一个人说对不起。');
});

test('调整感受保留路线 id、创建时间与仍然存在的进度', function () {
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  route.progress = { completed: ['intent-map', 'apology'], active: 'apology' };
  const adjusted = DEMO.adjustRoute(route, { selectedIntents: ['fedup'] });
  assert.strictEqual(adjusted.id, route.id);
  assert.strictEqual(adjusted.createdAt, route.createdAt);
  assert.ok(adjusted.intentLabel.includes('受够了'));
  assert.ok(adjusted.lessons.some(function (l) { return l.id === 'fedup'; }));
  assert.ok(adjusted.progress.completed.includes('intent-map'));
  assert.ok(!adjusted.progress.completed.includes('apology'));
  assert.ok(adjusted.adjustedAt);
});

test('调整感受支持多选与说不清', function () {
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const multi = DEMO.adjustRoute(route, { selectedIntents: ['apology', 'lonely'] });
  assert.ok(multi.intentLabel.includes('抱歉'));
  assert.ok(multi.intentLabel.includes('孤独'));
  const unsure = DEMO.adjustRoute(route, { selectedIntents: ['uncertain'], text: '写到一半发现说不清，只是有点堵。' });
  assert.strictEqual(unsure.intentLabel, '说不清 / 混合');
  assert.strictEqual(unsure.sourceText, '写到一半发现说不清，只是有点堵。');
});

test('换成新的一句话会重新给出候选感受', function () {
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const adjusted = DEMO.adjustRoute(route, { text: '写到一半才发现，其实我受够了。', selectedIntents: ['fedup'] });
  assert.ok(adjusted.candidates.some(function (c) { return c.key === 'fedup'; }));
  assert.strictEqual(adjusted.sourceText, '写到一半才发现，其实我受够了。');
});

test('调整感受后：空工程跟随新感受，已有旋律的工程不被覆盖', function () {
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const empty = DEMO.createProject(route);
  const adjusted = DEMO.adjustRoute(route, { selectedIntents: ['fedup'] });
  DEMO.syncProjectWithRoute(empty, adjusted);
  assert.strictEqual(empty.title, adjusted.title);
  assert.strictEqual(empty.tempo, 96);
  assert.strictEqual(empty.tracks.chords[0], 'Em');
  assert.strictEqual(empty.effects.pulse, 4);

  const written = DEMO.createProject(route);
  DEMO.applyMotif(written, [{ bar: 0, step: 0, pitch: 69 }, { bar: 0, step: 2, pitch: 67 }, { bar: 0, step: 4, pitch: 64 }]);
  const originalChords = written.tracks.chords.slice();
  DEMO.syncProjectWithRoute(written, adjusted);
  assert.strictEqual(written.title, adjusted.title);
  assert.strictEqual(written.tracks.melody.length, 3);
  assert.deepStrictEqual(written.tracks.chords, originalChords);
});

console.log('\n[7] 音频实测 → 路线');

const audioSummaryFixture = {
  fileName: 'demo-4536251.wav',
  durationSec: 17,
  bpm: 99,
  keyLabel: 'C 大调',
  chordProgression: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C'],
  techniques: [
    { id: 'warm', name: '暖音色', confidence: 0.92 },
    { id: 'softTimbre', name: '柔和音色', confidence: 0.89 },
    { id: 'layer', name: '逐层加入', confidence: 0.85 },
    { id: 'descending', name: '下行旋律', confidence: 0.75 },
    { id: 'verseRestraint', name: '主歌克制', confidence: 0.71 },
    { id: 'lowPulse', name: '低频脉冲', confidence: 0.57 }
  ],
  candidates: [
    { key: 'warm', label: '温柔 / 怀念', score: 40 },
    { key: 'apology', label: '抱歉 / 对不起', score: 31 },
    { key: 'summerEnd', label: '告别 / 夏天结束', score: 29 }
  ],
  axes: { brightness: -0.18, warmth: 1, density: -0.3, tension: 0.06, distance: 0.15, roughness: -0.23 },
  creationMethod: [],
  segments: [],
  melody: {
    noteCount: 5,
    range: { minMidi: 60, maxMidi: 67, minNote: 'C4', maxNote: 'G4' },
    notes: [
      { start: 0.08, dur: 0.4, midi: 60, note: 'C4' },
      { start: 0.61, dur: 0.4, midi: 62, note: 'D4' },
      { start: 1.2, dur: 0.4, midi: 64, note: 'E4' },
      { start: 3.1, dur: 0.4, midi: 67, note: 'G4' },
      { start: 25.0, dur: 0.4, midi: 72, note: 'C5' } // 超出 8 小节，应被丢弃
    ]
  }
};

function buildAudioRoute(overrides) {
  return DEMO.buildRoute(Object.assign({
    mode: 'audio',
    level: '完全零基础',
    target: '8 小节草稿',
    selectedIntents: ['warm'],
    audioCandidates: audioSummaryFixture.candidates,
    audioTechniques: audioSummaryFixture.techniques.map(function (t) { return t.id; }),
    audioKeywords: audioSummaryFixture.techniques.slice(0, 4).map(function (t) { return t.name; }),
    audioSummary: audioSummaryFixture
  }, overrides || {}));
}

test('音频路线包含实测来源、候选、表达轴与实测技法课程', function () {
  const route = buildAudioRoute();
  assert.strictEqual(route.mode, 'audio');
  assert.strictEqual(route.modeLabel, '一段真实音频');
  assert.ok(route.title.indexOf('从音频出发') !== -1);
  assert.ok(route.title.indexOf('温柔') !== -1);
  assert.strictEqual(route.intentLabel, '温柔 / 怀念');
  assert.ok(route.audio && route.audio.fileName === 'demo-4536251.wav');
  assert.deepStrictEqual(route.audio.chordProgression, ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C']);
  assert.deepStrictEqual(route.candidates.map(function (c) { return c.key; }), ['warm', 'apology', 'summerEnd']);
  assert.ok(route.keywords.indexOf('暖音色') !== -1);
  assert.strictEqual(route.axes.warmth, 1);
  assert.ok(route.summary.indexOf('音频') !== -1);
  const lessonIds = route.lessons.map(function (l) { return l.id; });
  assert.ok(lessonIds.indexOf('apology') !== -1, '柔和音色应带出 apology 课: ' + lessonIds.join(','));
  assert.ok(lessonIds.indexOf('space-descending') !== -1, '下行旋律应带出 space-descending 课: ' + lessonIds.join(','));
});

test('音频路线支持多选候选并合并对应技法/感受', function () {
  const route = buildAudioRoute({ selectedIntents: ['warm', 'apology'] });
  assert.ok(route.intentLabel.indexOf('温柔') !== -1);
  assert.ok(route.intentLabel.indexOf('抱歉') !== -1);
  assert.deepStrictEqual(route.selectedIntents, ['warm', 'apology']);
  assert.ok(route.lessons.some(function (l) { return l.id === 'apology'; }));
  assert.strictEqual(route.audio.fileName, 'demo-4536251.wav');
});

test('音频路线只接受平台存在的候选/技法 id', function () {
  const route = buildAudioRoute({
    audioCandidates: [{ key: 'nope', label: 'x', score: 50 }, { key: 'warm', label: '温柔', score: 50 }],
    audioTechniques: ['not-a-tech', 'layer']
  });
  assert.strictEqual(route.candidates.length, 1);
  assert.strictEqual(route.candidates[0].key, 'warm');
  assert.ok(route.audio.techniques.every(function (t) { return DEMO.TECHNIQUES[t.id]; }));
});

test('音频路线在学习中途调整感受时保留音频摘要与实测证据', function () {
  const route = buildAudioRoute();
  route.progress = { completed: ['intent-map', 'apology'], active: 'apology' };
  const adjusted = DEMO.adjustRoute(route, { selectedIntents: ['apology', 'warm'] });
  assert.strictEqual(adjusted.id, route.id);
  assert.strictEqual(adjusted.mode, 'audio');
  assert.ok(adjusted.audio && adjusted.audio.fileName === 'demo-4536251.wav');
  assert.strictEqual(adjusted.candidates.length, 3);
  assert.strictEqual(adjusted.axes.warmth, 1);
  assert.ok(adjusted.intentLabel.indexOf('抱歉') !== -1);
  assert.ok(adjusted.intentLabel.indexOf('温柔') !== -1);
  assert.ok(adjusted.lessons.some(function (l) { return l.id === 'apology'; }));
});

console.log('\n[8] 音频实测 → 8 小节工程');

test('音频路线创建的 8 小节工程预填实测和弦/贝斯/速度/调性/旋律', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  assert.strictEqual(project.source, 'audio');
  assert.strictEqual(project.tempo, 99);
  assert.strictEqual(project.key, 'C major');
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.deepStrictEqual(project.tracks.chords, ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'F']);
  assert.deepStrictEqual(project.tracks.bass, ['F2', 'G2', 'E3', 'A2', 'D3', 'G2', 'C3', 'F2']);
  assert.strictEqual(project.effects.space, 0.38);
  assert.strictEqual(project.effects.density, 2);
  // 旋律按 99 BPM 八分音符网格落位，并丢弃超出 8 小节的音
  assert.deepStrictEqual(project.tracks.melody, [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 62 },
    { bar: 0, step: 4, pitch: 64 },
    { bar: 1, step: 2, pitch: 67 }
  ]);
});

test('音频转写旋律最多 32 个音，且都落在 8 小节网格内', function () {
  const manyNotes = [];
  for (let i = 0; i < 50; i += 1) {
    manyNotes.push({ start: i * 0.2, dur: 0.15, midi: 60 + (i % 12) });
  }
  const route = buildAudioRoute({
    audioSummary: Object.assign({}, audioSummaryFixture, {
      melody: { noteCount: 50, range: null, notes: manyNotes }
    })
  });
  const project = DEMO.createProject(route);
  assert.strictEqual(project.tracks.melody.length, 32);
  project.tracks.melody.forEach(function (note) {
    assert.ok(note.bar >= 0 && note.bar < 8);
    assert.ok(note.step >= 0 && note.step < 8);
    assert.ok(note.pitch >= 36 && note.pitch <= 84);
  });
  const keys = project.tracks.melody.map(function (n) { return n.bar + ':' + n.step + ':' + n.pitch; });
  assert.strictEqual(new Set(keys).size, keys.length);
});

test('降号调性与和弦可映射到扩展后的音阶/和弦/贝斯表', function () {
  const flatSummary = Object.assign({}, audioSummaryFixture, {
    keyLabel: 'Eb 小调',
    chordProgression: ['Bbm', 'Eb', 'Abm'],
    melody: null
  });
  const route = buildAudioRoute({ audioSummary: flatSummary });
  const project = DEMO.createProject(route);
  assert.strictEqual(project.key, 'D# minor');
  assert.deepStrictEqual(project.tracks.chords.slice(0, 3), ['Bbm', 'Eb', 'Abm']);
  assert.deepStrictEqual(project.tracks.bass.slice(0, 3), ['Bb2', 'Eb3', 'Ab2']);
  assert.strictEqual(project.tracks.melody.length, 0);
  assert.ok(L.CHORDS['Bbm'] && L.CHORDS['Eb'] && L.CHORDS['Abm']);
  assert.ok(L.BASS_NOTES['Bb2'] && L.BASS_NOTES['Eb3'] && L.BASS_NOTES['Ab2']);
  assert.ok(L.SCALES['D# minor']);
  const midi = L.buildMidi(DEMO.projectToMidiProject(project));
  assert.ok(midi.length > 0);
});

test('音频摘要缺字段时工程安全回退，不报错', function () {
  const route = buildAudioRoute({ audioSummary: {} });
  const project = DEMO.createProject(route);
  assert.strictEqual(project.key, 'A minor');
  assert.strictEqual(project.tempo, 72);
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.strictEqual(project.tracks.bass.length, 8);
  assert.deepStrictEqual(project.tracks.melody, []);
});

console.log('\n[9] 工程调性检查与调外音修正');

test('音阶与音名辅助：覆盖大调/小调/多利亚与降号调性', function () {
  assert.deepStrictEqual(DEMO.scalePitchClasses('C major'), [0, 2, 4, 5, 7, 9, 11]);
  const dSharpMinor = DEMO.scalePitchClasses('D# minor');
  [3, 5, 6, 8, 10, 11, 1].forEach(function (pc) {
    assert.ok(dSharpMinor.indexOf(pc) !== -1, 'D# 小调应包含 pc ' + pc);
  });
  assert.strictEqual(DEMO.isPitchInScale(60, 'C major'), true);
  assert.strictEqual(DEMO.isPitchInScale(61, 'C major'), false);
  assert.strictEqual(DEMO.noteNameFromMidi(61), 'C#4');
  assert.strictEqual(DEMO.noteNameFromMidi(66), 'F#4');
  assert.strictEqual(DEMO.scaleDisplayLabel('D# minor'), 'D# 小调');
  assert.strictEqual(DEMO.scaleDisplayLabel('C major'), 'C 大调');
  // 最近调内音：优先向下收
  assert.strictEqual(DEMO.nearestScalePitch(61, 'C major'), 60);
  assert.strictEqual(DEMO.nearestScalePitch(66, 'C major'), 65);
  assert.strictEqual(DEMO.nearestScalePitch(64, 'C major'), 64);
  assert.strictEqual(DEMO.nearestScalePitch(70, 'C major'), 69);
});

test('工程检查指出音频转写旋律里的调外音与位置', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.source = 'audio';
  project.key = 'C major';
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 61 }, // C#4 调外
    { bar: 0, step: 2, pitch: 64 },
    { bar: 1, step: 0, pitch: 66 }, // F#4 调外
    { bar: 1, step: 2, pitch: 60 }
  ];
  const report = DEMO.analyzeProject(project);
  assert.strictEqual(report.level, 'warn');
  assert.ok(report.message.indexOf('音频转写旋律里') !== -1, report.message);
  assert.ok(report.message.indexOf('2 个调外音') !== -1, report.message);
  assert.ok(report.message.indexOf('C 大调') !== -1, report.message);
  assert.ok(report.message.indexOf('C#4') !== -1, report.message);
  assert.ok(report.message.indexOf('F#4') !== -1, report.message);
  assert.ok(report.message.indexOf('第 1 小节') !== -1, report.message);
  assert.ok(report.message.indexOf('第 2 小节') !== -1, report.message);
});

test('把调外音移到调内：向下就近、去重、检查不再报调外音', function () {
  const project = {
    source: 'audio',
    key: 'C major',
    tempo: 96,
    tracks: {
      chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'],
      bass: ['C3', 'G2', 'A2', 'F2', 'C3', 'G2', 'A2', 'F2'],
      melody: [
        { bar: 0, step: 0, pitch: 61 },
        { bar: 0, step: 0, pitch: 60 }, // 修正后会与上一条重复，应去重
        { bar: 0, step: 2, pitch: 64 },
        { bar: 1, step: 0, pitch: 66 },
        { bar: 1, step: 2, pitch: 70 }
      ]
    },
    effects: { space: 0.34, density: 2, bassLevel: 0.5, pulse: 1 }
  };
  const result = DEMO.snapProjectToScale(project);
  assert.strictEqual(result.changed, 3);
  assert.deepStrictEqual(result.moved.map(function (m) { return m.from + '>' + m.to; }), ['C#4>C4', 'F#4>F4', 'A#4>A4']);
  assert.deepStrictEqual(project.tracks.melody, [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 64 },
    { bar: 1, step: 0, pitch: 65 },
    { bar: 1, step: 2, pitch: 69 }
  ]);
  const report = DEMO.analyzeProject(project);
  assert.ok(report.message.indexOf('调外音') === -1, report.message);
  // 幂等：再跑一次没有变化
  const again = DEMO.snapProjectToScale(project);
  assert.strictEqual(again.changed, 0);
});

test('降号音名的小和弦不会被误判为大和弦', function () {
  const project = {
    source: 'audio',
    key: 'D# minor',
    tempo: 90,
    tracks: {
      chords: ['Bbm', 'Eb', 'Abm', 'Bbm', 'Eb', 'Abm', 'Bbm', 'Eb'],
      bass: ['Bb2', 'Eb3', 'Ab2', 'Bb2', 'Eb3', 'Ab2', 'Bb2', 'Eb3'],
      melody: [
        { bar: 0, step: 0, pitch: 63 }, // D#4
        { bar: 0, step: 2, pitch: 66 }, // F#4
        { bar: 1, step: 0, pitch: 70 }  // A#4
      ]
    },
    effects: { space: 0.34, density: 2, bassLevel: 0.5, pulse: 1 }
  };
  const report = DEMO.analyzeProject(project);
  assert.ok(report.message.indexOf('调外音') === -1, report.message);
  assert.ok(report.message.indexOf('大和弦偏多') === -1, report.message);
  assert.strictEqual(report.level, 'good');
});

console.log('\n[10] 工程旋律编辑器操作');

test('toggleProjectNote 加入/删除音符并保持排序', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const before = project.tracks.melody.length;
  const added = DEMO.toggleProjectNote(project, { bar: 2, step: 5, pitch: 64 });
  assert.strictEqual(added.added, true);
  assert.strictEqual(added.count, before + 1);
  assert.ok(project.tracks.melody.some(function (n) { return n.bar === 2 && n.step === 5 && n.pitch === 64; }));
  for (let i = 1; i < project.tracks.melody.length; i += 1) {
    const prev = project.tracks.melody[i - 1];
    const cur = project.tracks.melody[i];
    assert.ok(prev.bar < cur.bar || (prev.bar === cur.bar && (prev.step < cur.step || (prev.step === cur.step && prev.pitch <= cur.pitch))));
  }
  const removed = DEMO.toggleProjectNote(project, { bar: 2, step: 5, pitch: 64 });
  assert.strictEqual(removed.added, false);
  assert.strictEqual(removed.count, before);
  assert.ok(!project.tracks.melody.some(function (n) { return n.bar === 2 && n.step === 5 && n.pitch === 64; }));
});

test('toggleProjectNote 夹取越界的小节/格/音高', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.melody = [];
  const high = DEMO.toggleProjectNote(project, { bar: 99, step: -5, pitch: 200 });
  assert.deepStrictEqual(high.note, { bar: 7, step: 0, pitch: 84 });
  const low = DEMO.toggleProjectNote(project, { bar: -1, step: 99, pitch: 10 });
  assert.deepStrictEqual(low.note, { bar: 0, step: 7, pitch: 36 });
  assert.strictEqual(project.tracks.melody.length, 2);
});

test('clearProjectBar 只清空目标小节，写错音后检查会报调外音', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 0, step: 2, pitch: 62 },
    { bar: 1, step: 0, pitch: 64 }
  ];
  // 写入一个 C 大调外的 C#4
  DEMO.toggleProjectNote(project, { bar: 1, step: 2, pitch: 61 });
  const report = DEMO.analyzeProject(project);
  assert.ok(report.message.indexOf('1 个调外音') !== -1, report.message);
  assert.ok(report.message.indexOf('C#4') !== -1, report.message);
  const cleared = DEMO.clearProjectBar(project, 0);
  assert.strictEqual(cleared.removed, 2);
  assert.strictEqual(cleared.count, 2);
  assert.ok(project.tracks.melody.every(function (n) { return n.bar === 1; }));
});

console.log('\n[11] 工程和弦 / 贝斯编辑');

test('修改和弦时贝斯自动跟随根音、越界小节夹取', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const first = DEMO.setProjectChord(project, 0, 'C');
  assert.strictEqual(first.changed, true);
  assert.strictEqual(first.bar, 0);
  assert.strictEqual(project.tracks.chords[0], 'C');
  assert.strictEqual(project.tracks.bass[0], 'C3');
  const flat = DEMO.setProjectChord(project, 3, 'Bbm');
  assert.strictEqual(flat.chord, 'Bbm');
  assert.strictEqual(flat.bass, 'Bb2');
  assert.strictEqual(project.tracks.chords[3], 'Bbm');
  assert.strictEqual(project.tracks.bass[3], 'Bb2');
  const clamped = DEMO.setProjectChord(project, 99, 'Eb');
  assert.strictEqual(clamped.bar, 7);
  assert.strictEqual(project.tracks.chords[7], 'Eb');
  assert.strictEqual(project.tracks.bass[7], 'Eb3');
  const noop = DEMO.setProjectChord(project, 0, '   ');
  assert.strictEqual(noop.changed, false);
  assert.strictEqual(project.tracks.chords[0], 'C');
});

test('单独修改贝斯不影响和弦，空值不改变', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const chordBefore = project.tracks.chords[1];
  const result = DEMO.setProjectBass(project, 1, 'E3');
  assert.strictEqual(result.changed, true);
  assert.strictEqual(result.bass, 'E3');
  assert.strictEqual(project.tracks.bass[1], 'E3');
  assert.strictEqual(project.tracks.chords[1], chordBefore);
  const clamped = DEMO.setProjectBass(project, -5, 'A2');
  assert.strictEqual(clamped.bar, 0);
  assert.strictEqual(project.tracks.bass[0], 'A2');
  const noop = DEMO.setProjectBass(project, 1, '');
  assert.strictEqual(noop.changed, false);
  assert.strictEqual(project.tracks.bass[1], 'E3');
  assert.strictEqual(DEMO.bassForChord('F#m'), 'F#2');
  assert.strictEqual(DEMO.bassForChord('Ab'), 'Ab2');
  assert.strictEqual(DEMO.bassForChord('未知和弦'), 'A2');
});

console.log('\n[12] 工程版本对比与恢复');

test('compareProjects 指出未变化 / 速度 / 旋律 / 和弦 / 贝斯 / 调性差异', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const snapshot = JSON.parse(JSON.stringify(project));

  const same = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(same.same, true);
  assert.strictEqual(same.summary, '与当前工程相同');

  // 改造当前工程：删一个旧音、加一个新音、改第 1 小节和弦、改速度与调性
  const oldNote = project.tracks.melody[0];
  DEMO.toggleProjectNote(project, { bar: oldNote.bar, step: oldNote.step, pitch: oldNote.pitch });
  DEMO.toggleProjectNote(project, { bar: 2, step: 5, pitch: 64 });
  DEMO.setProjectChord(project, 0, 'C');
  project.tempo = 88;
  project.key = 'D major';

  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.same, false);
  assert.strictEqual(diff.tempo.changed, true);
  assert.strictEqual(diff.tempo.from, 99);
  assert.strictEqual(diff.tempo.to, 88);
  assert.strictEqual(diff.key.changed, true);
  assert.strictEqual(diff.key.from, 'C major');
  assert.strictEqual(diff.key.to, 'D major');
  assert.strictEqual(diff.melody.added, 1);
  assert.strictEqual(diff.melody.removed, 1);
  assert.strictEqual(diff.melody.to, snapshot.tracks.melody.length);
  assert.deepStrictEqual(diff.chords, [{ bar: 0, from: 'F', to: 'C' }]);
  assert.deepStrictEqual(diff.bass, [{ bar: 0, from: 'F2', to: 'C3' }]);
  assert.ok(diff.summary.indexOf('速度 99 → 88 BPM') !== -1, diff.summary);
  assert.ok(diff.summary.indexOf('调性 C major → D major') !== -1, diff.summary);
  assert.ok(diff.summary.indexOf('旋律') !== -1 && diff.summary.indexOf('新增 1，删除 1') !== -1, diff.summary);
  assert.ok(diff.summary.indexOf('第 1 小节 F → C') !== -1, diff.summary);
  assert.ok(diff.summary.indexOf('贝斯变了 1 小节') !== -1, diff.summary);
});

test('applyProjectSnapshot 完整恢复轨道、效果、速度、调性与来源', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const snapshot = JSON.parse(JSON.stringify(project));

  DEMO.toggleProjectNote(project, { bar: 3, step: 1, pitch: 72 });
  DEMO.setProjectChord(project, 3, 'Bbm');
  project.tempo = 120;
  project.key = 'E minor';
  project.effects.space = 0.65;
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, false);

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.tracks, snapshot.tracks);
  assert.deepStrictEqual(project.effects, snapshot.effects);
  assert.strictEqual(project.tempo, snapshot.tempo);
  assert.strictEqual(project.key, snapshot.key);
  assert.strictEqual(project.source, snapshot.source);
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, true);
  assert.ok(project.updatedAt);
});

console.log('\n[13] 音符时值（连音/延长）');

test('toggleProjectNote 支持 len（1–8 格）并夹取，默认 1 格不写 len 字段', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.melody = [];
  const one = DEMO.toggleProjectNote(project, { bar: 0, step: 0, pitch: 60 });
  assert.deepStrictEqual(one.note, { bar: 0, step: 0, pitch: 60 });
  assert.strictEqual('len' in project.tracks.melody[0], false);

  const four = DEMO.toggleProjectNote(project, { bar: 0, step: 2, pitch: 64, len: 4 });
  assert.deepStrictEqual(four.note, { bar: 0, step: 2, pitch: 64, len: 4 });
  assert.strictEqual(project.tracks.melody.filter(function (n) { return n.pitch === 64; })[0].len, 4);

  const clampedHigh = DEMO.toggleProjectNote(project, { bar: 0, step: 4, pitch: 67, len: 99 });
  assert.strictEqual(clampedHigh.note.len, 8);
  const clampedLow = DEMO.toggleProjectNote(project, { bar: 0, step: 6, pitch: 67, len: -3 });
  assert.deepStrictEqual(clampedLow.note, { bar: 0, step: 6, pitch: 67 });
  assert.strictEqual('len' in project.tracks.melody.filter(function (n) { return n.step === 6; })[0], false);

  // 点击已有音符仍然删除
  const removed = DEMO.toggleProjectNote(project, { bar: 0, step: 2, pitch: 64, len: 2 });
  assert.strictEqual(removed.added, false);
  assert.ok(!project.tracks.melody.some(function (n) { return n.bar === 0 && n.step === 2 && n.pitch === 64; }));
});

test('音频转写旋律的时值按步长换算成 len 并保留', function () {
  const summary = Object.assign({}, audioSummaryFixture, {
    melody: {
      noteCount: 2,
      range: { minMidi: 60, maxMidi: 64, minNote: 'C4', maxNote: 'E4' },
      notes: [
        { start: 0.0, dur: 0.62, midi: 60, note: 'C4' }, // 99 BPM 下约 2 格
        { start: 0.62, dur: 0.3, midi: 64, note: 'E4' }  // 约 1 格
      ]
    }
  });
  const route = buildAudioRoute({ audioSummary: summary });
  const project = DEMO.createProject(route);
  assert.deepStrictEqual(project.tracks.melody[0], { bar: 0, step: 0, pitch: 60, len: 2 });
  assert.deepStrictEqual(project.tracks.melody[1], { bar: 0, step: 2, pitch: 64 });
});

test('版本对比能识别时值变化；移到调内时保留 len', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  const snapshot = JSON.parse(JSON.stringify(project));
  project.tracks.melody[0].len = 4;
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.same, false);
  assert.strictEqual(diff.melody.added, 1);
  assert.strictEqual(diff.melody.removed, 1);
  assert.ok(diff.summary.indexOf('旋律') !== -1, diff.summary);

  const scaleProject = {
    source: 'audio',
    key: 'C major',
    tracks: {
      chords: ['C'], bass: ['C3'],
      melody: [
        { bar: 0, step: 0, pitch: 61, len: 4 },
        { bar: 0, step: 0, pitch: 61, len: 2 }
      ]
    },
    effects: {}
  };
  DEMO.snapProjectToScale(scaleProject);
  assert.deepStrictEqual(scaleProject.tracks.melody, [{ bar: 0, step: 0, pitch: 60, len: 4 }]);
});

console.log('\n[14] 编曲检查反馈（和弦 / 音区 / 小节分布 / 贝斯）');

function makeCleanArrangementProject() {
  return {
    source: 'audio',
    key: 'A minor',
    tempo: 90,
    tracks: {
      chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'],
      bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'E3'],
      melody: [
        { bar: 0, step: 0, pitch: 69 },
        { bar: 0, step: 2, pitch: 67 },
        { bar: 2, step: 0, pitch: 64 },
        { bar: 2, step: 2, pitch: 69 },
        { bar: 4, step: 0, pitch: 69 },
        { bar: 4, step: 2, pitch: 67 },
        { bar: 6, step: 0, pitch: 64 },
        { bar: 6, step: 2, pitch: 69 }
      ]
    },
    effects: { space: 0.34, density: 2, bassLevel: 0.5, pulse: 1 }
  };
}

test('干净工程通过检查，并给出和弦变化与旋律音域观察', function () {
  const report = DEMO.analyzeProject(makeCleanArrangementProject());
  assert.strictEqual(report.level, 'good', report.message);
  assert.ok(report.message.indexOf('和弦有 4 种变化') !== -1, report.message);
  assert.ok(report.message.indexOf('旋律音域') !== -1, report.message);
});

test('和弦停滞：整段单和弦与连续 5 小节同和弦会被指出', function () {
  const single = makeCleanArrangementProject();
  single.tracks.chords = ['Am', 'Am', 'Am', 'Am', 'Am', 'Am', 'Am', 'Am'];
  single.tracks.bass = ['A2', 'A2', 'A2', 'A2', 'A2', 'A2', 'A2', 'A2'];
  const singleReport = DEMO.analyzeProject(single);
  assert.strictEqual(singleReport.level, 'warn');
  assert.ok(singleReport.message.indexOf('整段几乎只有 Am 一个和弦') !== -1, singleReport.message);

  const longRun = makeCleanArrangementProject();
  longRun.tracks.chords = ['Am', 'F', 'Am', 'Am', 'Am', 'Am', 'Am', 'Em'];
  longRun.tracks.bass = ['A2', 'F2', 'A2', 'A2', 'A2', 'A2', 'A2', 'E3'];
  const runReport = DEMO.analyzeProject(longRun);
  assert.ok(runReport.message.indexOf('和弦连续 5 小节停在 Am') !== -1, runReport.message);
});

test('贝斯与和弦根音不一致会被指出（忽略八度与等音）', function () {
  const mismatch = makeCleanArrangementProject();
  mismatch.tracks.bass[1] = 'A2'; // F 和弦下改成 A 根音 → 不一致
  const report = DEMO.analyzeProject(mismatch);
  assert.ok(report.message.indexOf('贝斯与和弦根音不一致') !== -1, report.message);
  assert.ok(report.message.indexOf('和弦 F 建议 F2') !== -1, report.message);
  assert.ok(report.message.indexOf('现在是 A2') !== -1, report.message);

  // 同音异名（A#2 与 Bb2）不算不一致
  const enharmonic = makeCleanArrangementProject();
  enharmonic.tracks.chords[0] = 'Bbm';
  enharmonic.tracks.bass[0] = 'A#2';
  const enharmonicReport = DEMO.analyzeProject(enharmonic);
  assert.ok(enharmonicReport.message.indexOf('贝斯与和弦根音不一致') === -1, enharmonicReport.message);
});

test('小节分布：太挤 / 集中在少数小节会被指出', function () {
  const crowded = makeCleanArrangementProject();
  crowded.tracks.melody = crowded.tracks.melody.concat([
    { bar: 0, step: 4, pitch: 64 },
    { bar: 0, step: 6, pitch: 69 },
    { bar: 0, step: 1, pitch: 67 }
  ]); // 第 1 小节共 5 个音
  const crowdedReport = DEMO.analyzeProject(crowded);
  assert.ok(crowdedReport.message.indexOf('第 1 小节旋律太挤（5 个音）') !== -1, crowdedReport.message);

  const concentrated = makeCleanArrangementProject();
  concentrated.tracks.melody = [
    { bar: 0, step: 0, pitch: 69 },
    { bar: 0, step: 2, pitch: 67 },
    { bar: 1, step: 0, pitch: 64 },
    { bar: 1, step: 2, pitch: 69 },
    { bar: 2, step: 0, pitch: 67 },
    { bar: 2, step: 2, pitch: 64 }
  ];
  const concentratedReport = DEMO.analyzeProject(concentrated);
  assert.ok(concentratedReport.message.indexOf('小节没有旋律') !== -1, concentratedReport.message);
});

test('旋律音区过低或音域跨度过大会被指出', function () {
  const low = makeCleanArrangementProject();
  low.tracks.melody = [
    { bar: 0, step: 0, pitch: 45 },
    { bar: 0, step: 2, pitch: 52 },
    { bar: 0, step: 4, pitch: 48 }
  ];
  const lowReport = DEMO.analyzeProject(low);
  assert.ok(lowReport.message.indexOf('旋律平均音高偏低') !== -1, lowReport.message);

  const wide = makeCleanArrangementProject();
  wide.tracks.melody = [
    { bar: 0, step: 0, pitch: 48 },
    { bar: 0, step: 2, pitch: 76 },
    { bar: 1, step: 0, pitch: 60 },
    { bar: 1, step: 2, pitch: 64 }
  ];
  const wideReport = DEMO.analyzeProject(wide);
  assert.ok(wideReport.message.indexOf('音域跨度 28 个半音') !== -1, wideReport.message);
});

console.log('\n[15] 单小节试听配置');

test('projectBarConfig 只取目标小节、重映射到第 0 小节并夹取越过小节末尾的时值', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.chords = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'];
  project.tracks.bass = ['C3', 'G2', 'A2', 'F2', 'C3', 'G2', 'A2', 'F2'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 1, step: 2, pitch: 64, len: 4 },
    { bar: 1, step: 6, pitch: 67, len: 4 }, // 只剩 2 格空间
    { bar: 2, step: 0, pitch: 69 }
  ];
  const config = DEMO.projectBarConfig(project, 1);
  assert.strictEqual(config.bars, 1);
  assert.deepStrictEqual(config.chords, ['G']);
  assert.deepStrictEqual(config.bass, ['G2']);
  assert.deepStrictEqual(config.melody, [
    { bar: 0, step: 2, pitch: 64, len: 4 },
    { bar: 0, step: 6, pitch: 67, len: 2 }
  ]);
  assert.strictEqual(config.space, project.effects.space);
  assert.strictEqual(config.bassLevel, project.effects.bassLevel);
  assert.strictEqual(config.pulse, project.effects.pulse);
});

test('projectBarConfig 越界小节夹取到首尾小节', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.chords = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 7, step: 4, pitch: 72, len: 1 }
  ];
  const first = DEMO.projectBarConfig(project, -5);
  assert.strictEqual(first.bars, 1);
  assert.deepStrictEqual(first.chords, ['C']);
  assert.deepStrictEqual(first.melody, [{ bar: 0, step: 0, pitch: 60 }]);
  const last = DEMO.projectBarConfig(project, 99);
  assert.deepStrictEqual(last.chords, ['F']);
  assert.deepStrictEqual(last.melody, [{ bar: 0, step: 4, pitch: 72 }]);
});

console.log('\n[16] 工程 JSON 导入');

test('工程 JSON 导出再导入可还原标题/轨道/速度/调性/效果/来源', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.title = '我的转写草稿';
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 1, step: 3, pitch: 64 }
  ];
  project.effects.space = 0.42;
  project.effects.density = 3;
  project.effects.bassLevel = 0.6;
  project.effects.pulse = 2;
  const imported = DEMO.importProjectJson(JSON.stringify(project));
  assert.strictEqual(imported.title, '我的转写草稿');
  assert.strictEqual(imported.bars, 8);
  assert.strictEqual(imported.tempo, project.tempo);
  assert.strictEqual(imported.key, project.key);
  assert.deepStrictEqual(imported.tracks, project.tracks);
  assert.deepStrictEqual(imported.effects, project.effects);
  assert.strictEqual(imported.source, 'audio');
});

test('工程 JSON 导入会校验并规范化脏数据与缺省字段', function () {
  const dirty = {
    title: '   ',
    tempo: 999,
    key: 'Eb major',
    tracks: {
      melody: [
        { bar: -2, step: 99, pitch: 200, len: 99 },
        { bar: 7, step: 7, pitch: 84, len: 0 },
        { bar: 7, step: 7, pitch: 84 }, // 与上一条重复
        { bar: 'oops', step: 0, pitch: 60 },
        null
      ],
      chords: ['C', '', null],
      bass: 'oops'
    },
    effects: { space: 5, density: -3, bassLevel: 9, pulse: 99 }
  };
  const project = DEMO.importProjectJson(JSON.stringify(dirty));
  assert.strictEqual(project.title, '导入的工程');
  assert.strictEqual(project.key, 'D# major');
  assert.strictEqual(project.tempo, 240);
  assert.strictEqual(project.source, 'json');
  assert.deepStrictEqual(project.tracks.melody, [
    { bar: 0, step: 7, pitch: 84, len: 8 },
    { bar: 7, step: 7, pitch: 84 }
  ]);
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.strictEqual(project.tracks.chords[0], 'C');
  assert.strictEqual(project.tracks.chords[1], 'F'); // 缺失/空槽用默认和弦补齐
  assert.strictEqual(project.tracks.bass.length, 8);
  assert.strictEqual(project.tracks.bass[0], 'A2'); // 非数组用默认贝斯
  assert.deepStrictEqual(project.effects, { space: 0.75, density: 1, bassLevel: 1, pulse: 4 });
  // 调性别名与多利亚
  assert.strictEqual(DEMO.importProjectJson(JSON.stringify({ tracks: {}, key: 'D dorian' })).key, 'D dorian');
  assert.strictEqual(DEMO.importProjectJson(JSON.stringify({ tracks: {}, key: 'bogus' })).key, 'A minor');
});

test('工程 JSON 导入对非法输入抛出明确错误', function () {
  assert.throws(function () { DEMO.importProjectJson('{oops'); }, /工程 JSON 解析失败/);
  assert.throws(function () { DEMO.importProjectJson('[]'); }, /顶层应为对象/);
  assert.throws(function () { DEMO.importProjectJson('{"title":"x"}'); }, /缺少 tracks/);
});

console.log('\n[17] 技法节点扩充与完成前检查');

test('新增“二段式反差”技法并映射到课程', function () {
  assert.ok(DEMO.TECHNIQUES.contrast);
  assert.strictEqual(DEMO.TECHNIQUES.contrast.name, '二段式反差');
  assert.strictEqual(DEMO.TECHNIQUE_LESSONS.contrast, 'summer');
  assert.ok(typeof DEMO.axesForTechniques(['contrast']).density === 'number');
  const route = buildAudioRoute({
    audioTechniques: ['contrast', 'layer', 'descending'],
    audioKeywords: ['二段式反差', '逐层加入', '下行旋律']
  });
  assert.ok(route.lessons.some(function (l) { return l.id === 'summer'; }), route.lessons.map(function (l) { return l.id; }).join(','));
});

test('完成前检查：未写够 3 个音不拦，干净工程不拦，有提醒时返回报告', function () {
  const notStarted = makeCleanArrangementProject();
  notStarted.tracks.melody = [{ bar: 0, step: 0, pitch: 69 }];
  assert.strictEqual(DEMO.projectCompletionWarning(notStarted), null);

  const clean = makeCleanArrangementProject();
  assert.strictEqual(DEMO.projectCompletionWarning(clean), null);

  const warned = makeCleanArrangementProject();
  warned.tracks.bass[1] = 'A2'; // F 和弦下贝斯根音不一致
  const report = DEMO.projectCompletionWarning(warned);
  assert.ok(report && report.level === 'warn');
  assert.ok(report.message.indexOf('贝斯与和弦根音不一致') !== -1, report.message);
});

console.log('\n[18] 真实歌曲案例库 / 借用和弦 / 常见进行');

test('歌曲/学习案例字段完整，引用的感受与技法都存在', function () {
  assert.strictEqual(SONG_CASES.length, 7);
  assert.strictEqual(SONG_CASES.filter(function (c) { return c.kind === 'platform_study'; }).length, 3);
  const ids = SONG_CASES.map(function (c) { return c.id; });
  assert.deepStrictEqual(ids, ['sunny-day', 'sea-sky', 'love-song', 'intro-4536251', 'study-dorian-motif', 'study-f-major-251', 'study-verse-chorus-contrast']);
  SONG_CASES.forEach(function (caseData) {
    assert.ok(caseData.title && caseData.source && caseData.expression);
    assert.ok(caseData.inputText && caseData.inputText.length >= 4);
    assert.ok(caseData.practiceGoal && caseData.keyPoints.length >= 2);
    assert.ok(caseData.intents.length >= 1);
    caseData.intents.forEach(function (key) { assert.ok(DEMO.INTENTS[key], '未知 intent: ' + key); });
    caseData.techniques.forEach(function (tid) { assert.ok(DEMO.TECHNIQUES[tid], '未知技法: ' + tid); });
  });
});

test('案例模式生成路线：包含案例信息、正确技法与课程（Love Song 含借用和弦课）', function () {
  const love = SONG_CASES.filter(function (c) { return c.id === 'love-song'; })[0];
  const route = DEMO.buildRoute({
    mode: 'case',
    text: love.inputText,
    selectedIntents: love.intents,
    extraTechniques: love.techniques,
    caseMeta: love
  });
  assert.strictEqual(route.mode, 'case');
  assert.strictEqual(route.modeLabel, '真实歌曲案例');
  assert.ok(route.title.indexOf('Love Song') !== -1, route.title);
  assert.strictEqual(route.case.id, 'love-song');
  assert.ok(route.summary.indexOf('Love Song') !== -1, route.summary);
  assert.ok(route.keywords.indexOf('C 大调') !== -1);
  assert.ok(route.lessons.some(function (l) { return l.id === 'borrowed'; }), route.lessons.map(function (l) { return l.id; }).join(','));
  assert.ok(DEMO.LESSONS.borrowed && DEMO.TECHNIQUE_LESSONS.borrowedChord === 'borrowed');
  assert.ok(DEMO.TECHNIQUES.borrowedChord.name.indexOf('借用和弦') !== -1);

  const sunny = SONG_CASES.filter(function (c) { return c.id === 'sunny-day'; })[0];
  const sunnyRoute = DEMO.buildRoute({
    mode: 'case',
    text: sunny.inputText,
    selectedIntents: sunny.intents,
    extraTechniques: sunny.techniques,
    caseMeta: sunny
  });
  const sunnyLessons = sunnyRoute.lessons.map(function (l) { return l.id; });
  assert.ok(sunnyLessons.indexOf('motif') !== -1, sunnyLessons.join(','));
  assert.ok(sunnyLessons.indexOf('summer') !== -1, sunnyLessons.join(','));
});

test('调整感受时保留案例信息与案例技法', function () {
  const love = SONG_CASES.filter(function (c) { return c.id === 'love-song'; })[0];
  const route = DEMO.buildRoute({
    mode: 'case',
    text: love.inputText,
    selectedIntents: love.intents,
    extraTechniques: love.techniques,
    caseMeta: love
  });
  route.progress = { completed: [], active: null };
  const adjusted = DEMO.adjustRoute(route, { selectedIntents: ['warm', 'summerEnd'] });
  assert.strictEqual(adjusted.mode, 'case');
  assert.strictEqual(adjusted.case.id, 'love-song');
  assert.ok(adjusted.lessons.some(function (l) { return l.id === 'borrowed'; }));
});

test('常见进行模板可替换全曲和弦/贝斯并保留旋律', function () {
  const route = buildAudioRoute();
  const project = DEMO.createProject(route);
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 1, step: 2, pitch: 64 }
  ];
  const originalMelody = JSON.parse(JSON.stringify(project.tracks.melody));
  const result = DEMO.applyProgressionTemplate(project, '1645');
  assert.strictEqual(result.changed, true);
  assert.deepStrictEqual(project.tracks.chords, ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G']);
  assert.deepStrictEqual(project.tracks.bass, ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2']);
  assert.deepStrictEqual(project.tracks.melody, originalMelody);

  DEMO.applyProgressionTemplate(project, 'borrowed-cmajor');
  assert.deepStrictEqual(project.tracks.chords.slice(-2), ['Ab', 'Eb']);
  assert.deepStrictEqual(project.tracks.bass.slice(-2), ['Ab2', 'Eb3']);
  DEMO.applyProgressionTemplate(project, '4536251');
  assert.deepStrictEqual(project.tracks.chords, ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C']);

  const bad = DEMO.applyProgressionTemplate(project, 'not-a-template');
  assert.strictEqual(bad.changed, false);
  assert.deepStrictEqual(project.tracks.chords, ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C']);
  assert.ok(Object.keys(DEMO.PROGRESSION_TEMPLATES).length >= 5);
});

console.log('\n[19] 点式微理论卡与本地事件日志');

test('analyzeProject 返回 issue ids，microTheoriesForProject 映射到微理论卡', function () {
  const clean = makeCleanArrangementProject();
  const cleanReport = DEMO.analyzeProject(clean);
  assert.deepStrictEqual(cleanReport.issues, []);
  assert.deepStrictEqual(DEMO.microTheoriesForProject(clean), []);

  const mismatch = makeCleanArrangementProject();
  mismatch.tracks.bass[1] = 'A2';
  assert.ok(DEMO.analyzeProject(mismatch).issues.indexOf('bassMismatch') !== -1);
  const theories = DEMO.microTheoriesForProject(mismatch);
  assert.ok(theories.some(function (t) { return t.id === 'bassMismatch'; }));
  theories.forEach(function (t) {
    assert.ok(t.title && t.body && t.action);
  });

  const outOfKey = makeCleanArrangementProject();
  outOfKey.tracks.melody.push({ bar: 1, step: 0, pitch: 61 });
  assert.ok(DEMO.analyzeProject(outOfKey).issues.indexOf('outOfKey') !== -1);
  const oKeyTheories = DEMO.microTheoriesForProject(outOfKey);
  assert.ok(oKeyTheories.some(function (t) { return t.id === 'outOfKey'; }));
});

test('summarizeEvents 统计事件次数与最近 10 条', function () {
  const events = [
    { name: 'analysis_finished', ts: '2026-12-15T10:00:00Z' },
    { name: 'route_generated', ts: '2026-12-15T10:01:00Z' },
    { name: 'note_added', ts: '2026-12-15T10:02:00Z' },
    { name: 'note_added', ts: '2026-12-15T10:03:00Z' },
    { name: 'project_checked', ts: '2026-12-15T10:04:00Z' }
  ];
  const summary = DEMO.summarizeEvents(events);
  assert.strictEqual(summary.total, 5);
  assert.strictEqual(summary.counts.note_added, 2);
  assert.strictEqual(summary.counts.project_checked, 1);
  assert.strictEqual(summary.recent.length, 5);
  assert.strictEqual(summary.recent[0].name, 'project_checked');
  const empty = DEMO.summarizeEvents(null);
  assert.strictEqual(empty.total, 0);
  assert.deepStrictEqual(empty.recent, []);
});

console.log('\n[20] 课程内容 v1（步骤 / 聆听任务 / 完成标准）');

test('核心课程包含 3 步动作、聆听任务与完成标准，路线课程继承这些字段', function () {
  const coreIds = [
    'intent-map', 'space-descending', 'low-pulse', 'motif', 'structure', 'finish',
    'apology', 'fedup', 'summer', 'borrowed', 'lyrics-hook', 'vocal-melody',
    'arrangement', 'mix', 'feedback'
  ];
  coreIds.forEach(function (id) {
    const lesson = DEMO.LESSONS[id];
    assert.ok(lesson, '缺少课程: ' + id);
    assert.ok(Array.isArray(lesson.steps) && lesson.steps.length >= 3, id + ' 缺少 3 步');
    assert.ok(lesson.listeningPrompt && lesson.listeningPrompt.length > 5, id + ' 缺少聆听任务');
    assert.ok(lesson.successCriteria && lesson.successCriteria.length > 5, id + ' 缺少完成标准');
  });
  const route = DEMO.buildRoute({ mode: 'express', text: '我想对一个人说对不起。', level: '完全零基础', target: '8 小节草稿' });
  const first = route.lessons[0];
  assert.ok(Array.isArray(first.steps) && first.steps.length >= 3);
  assert.ok(first.listeningPrompt.length > 5);
  assert.ok(first.successCriteria.length > 5);
});

test('工程 JSON 导入健壮性：异常字段类型安全回退默认值', function () {
  const project = DEMO.importProjectJson(JSON.stringify({
    title: 123,
    tempo: 'abc',
    key: {},
    tracks: {
      melody: 'oops',
      chords: { a: 1 },
      bass: [123, 'G2']
    },
    effects: 'oops'
  }));
  assert.strictEqual(project.title, '导入的工程');
  assert.strictEqual(project.tempo, 72);
  assert.strictEqual(project.key, 'A minor');
  assert.deepStrictEqual(project.tracks.melody, []);
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.strictEqual(project.tracks.chords[0], 'Am');
  assert.strictEqual(project.tracks.bass.length, 8);
  assert.strictEqual(project.tracks.bass[0], 'A2');
  assert.strictEqual(project.tracks.bass[1], 'G2');
  assert.deepStrictEqual(project.effects, { space: 0.34, density: 2, bassLevel: 0.5, pulse: 1 });
  // 超长旋律被截断到 64 个音
  const many = [];
  for (let i = 0; i < 200; i += 1) {
    many.push({ bar: i % 8, step: Math.floor(i / 8) % 8, pitch: 36 + (i % 49) });
  }
  const limited = DEMO.importProjectJson(JSON.stringify({ tracks: { melody: many } }));
  assert.strictEqual(limited.tracks.melody.length, 64);
});


console.log('\n[15] 自定义乐段 / 乐器音色 / 鼓组');

test('默认工程带 A/B 两段乐段、钢琴/吉他/贝斯音色与空鼓组轨', function () {
  const project = DEMO.createProject(null);
  const defaultTracks = { melody: true, chords: true, bass: true, drums: true };
  assert.deepStrictEqual(project.sections, [
    { id: 'sec-a', name: 'A 段', startBar: 0, bars: 4, tracks: defaultTracks },
    { id: 'sec-b', name: 'B 段', startBar: 4, bars: 4, tracks: defaultTracks }
  ]);
  assert.deepStrictEqual(project.instruments, { melody: 'piano', chords: 'guitar', bass: 'bass' });
  assert.deepStrictEqual(project.tracks.drums, ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none']);
});

test('ensureProjectDesign 为旧工程补齐默认值并清理非法字段', function () {
  const legacy = {
    title: '旧工程',
    bars: 8,
    tracks: { melody: [], chords: [], bass: [], drums: ['basic', 'bad', null, 'halfTime'] },
    sections: [{ name: '引子', bars: 2 }, { name: '', bars: 99 }],
    instruments: { melody: 'nope', chords: 'piano', bass: 'bad' }
  };
  DEMO.ensureProjectDesign(legacy);
  assert.deepStrictEqual(legacy.sections, [
    { id: 'sec-1', name: '引子', startBar: 0, bars: 2, tracks: { melody: true, chords: true, bass: true, drums: true } },
    { id: 'sec-2', name: '乐段 2', startBar: 2, bars: 6, tracks: { melody: true, chords: true, bass: true, drums: true } }
  ]);
  assert.deepStrictEqual(legacy.instruments, { melody: 'piano', chords: 'piano', bass: 'bass' });
  assert.deepStrictEqual(legacy.tracks.drums, ['basic', 'none', 'none', 'halfTime', 'none', 'none', 'none', 'none']);
  const noSections = { bars: 8, tracks: {} };
  DEMO.ensureProjectDesign(noSections);
  assert.strictEqual(noSections.sections.length, 2);
  assert.strictEqual(noSections.tracks.drums.length, 8);
});

test('乐段编辑：改名、改长度保持总 8 小节、添加与删除、定位所在乐段', function () {
  const project = DEMO.createProject(null);
  const renamed = DEMO.setProjectSectionName(project, 0, '主歌');
  assert.strictEqual(renamed.changed, true);
  assert.strictEqual(project.sections[0].name, '主歌');
  assert.strictEqual(DEMO.setProjectSectionName(project, 5, 'x').changed, false);

  // A 段 5 + B 段 3
  const resized = DEMO.setProjectSectionBars(project, 0, 5);
  assert.strictEqual(resized.changed, true);
  assert.deepStrictEqual(project.sections, [
    { id: 'sec-a', name: '主歌', startBar: 0, bars: 5, tracks: { melody: true, chords: true, bass: true, drums: true } },
    { id: 'sec-b', name: 'B 段', startBar: 5, bars: 3, tracks: { melody: true, chords: true, bass: true, drums: true } }
  ]);
  // 超过上限被夹取到 7（另一段至少 1 小节）
  DEMO.setProjectSectionBars(project, 0, 99);
  assert.strictEqual(project.sections[0].bars, 7);
  assert.strictEqual(project.sections[1].bars, 1);
  // 缩到 1，小节让给相邻段
  DEMO.setProjectSectionBars(project, 0, 0);
  assert.strictEqual(project.sections[0].bars, 1);
  assert.strictEqual(project.sections[1].bars, 7);
  assert.strictEqual(project.sections[0].bars + project.sections[1].bars, 8);

  // 添加一段：从 B 段挪 1 小节到末尾新段
  const added = DEMO.addProjectSection(project);
  assert.strictEqual(added.changed, true);
  assert.strictEqual(project.sections.length, 3);
  assert.deepStrictEqual(project.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['主歌', 0, 1],
    ['B 段', 1, 6],
    ['新乐段', 7, 1]
  ]);
  assert.deepStrictEqual(project.sections.map(function (s) { return s.bars; }).reduce(function (a, b) { return a + b; }, 0), 8);
  assert.strictEqual(DEMO.sectionAtBar(project, 0).name, '主歌');
  assert.strictEqual(DEMO.sectionAtBar(project, 1).name, 'B 段');
  assert.strictEqual(DEMO.sectionAtBar(project, 7).name, '新乐段');

  // 删除新段：小节并入前一段
  const removed = DEMO.removeProjectSection(project, 2);
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(project.sections.length, 2);
  assert.deepStrictEqual(project.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['主歌', 0, 1],
    ['B 段', 1, 7]
  ]);
  // 一直删到只剩 1 段后不能再删，但仍可再次拆分添加
  DEMO.removeProjectSection(project, 1);
  assert.strictEqual(project.sections.length, 1);
  assert.strictEqual(project.sections[0].bars, 8);
  assert.strictEqual(DEMO.removeProjectSection(project, 0).changed, false);
  const readd = DEMO.addProjectSection(project);
  assert.strictEqual(readd.changed, true);
  assert.strictEqual(project.sections.length, 2);
  assert.strictEqual(project.sections[0].bars, 7);
  assert.strictEqual(project.sections[1].bars, 1);
});

test('乐器音色与鼓组设置、播放配置与单小节配置同步', function () {
  const project = DEMO.createProject(null);
  assert.deepStrictEqual(DEMO.setProjectInstrument(project, 'melody', 'guitar'), {
    changed: true, track: 'melody', instrument: 'guitar',
    instruments: { melody: 'guitar', chords: 'guitar', bass: 'bass' }
  });
  assert.strictEqual(DEMO.setProjectInstrument(project, 'melody', 'guitar').changed, false);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'melody', 'violin').changed, false);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'drums', 'piano').changed, false);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'bass', 'synthBass').changed, true);
  assert.strictEqual(DEMO.instrumentLabel('melody', 'guitar'), '吉他');
  assert.strictEqual(DEMO.instrumentLabel('bass', 'synthBass'), '合成低音');

  const drums = DEMO.setProjectDrumsAll(project, 'basic');
  assert.strictEqual(drums.changed, true);
  assert.deepStrictEqual(drums.drums, ['basic', 'basic', 'basic', 'basic', 'basic', 'basic', 'basic', 'basic']);
  assert.strictEqual(DEMO.setProjectDrumsAll(project, 'basic').changed, false);
  assert.strictEqual(DEMO.setProjectDrumsAll(project, 'bogus').changed, false);
  const single = DEMO.setProjectDrumBar(project, 2, 'halfTime');
  assert.strictEqual(single.changed, true);
  assert.strictEqual(single.bar, 2);
  assert.strictEqual(project.tracks.drums[2], 'halfTime');
  assert.strictEqual(DEMO.setProjectDrumBar(project, 2, 'bad').changed, false);
  assert.strictEqual(DEMO.setProjectDrumBar(project, 3, 'fill').changed, true);
  assert.strictEqual(project.tracks.drums[3], 'fill');
  assert.strictEqual(DEMO.drumPatternShort('fill'), '过门');
  assert.ok(DEMO.drumPatternLabel('basic').indexOf('基础 4/4') !== -1);
  assert.ok(DEMO.drumPatternLabel('fill').indexOf('过门') !== -1);

  const loop = DEMO.projectToLoopConfig(project);
  assert.deepStrictEqual(loop.instruments, { melody: 'guitar', chords: 'guitar', bass: 'synthBass' });
  assert.strictEqual(loop.drums.length, 8);
  assert.strictEqual(loop.drums[2], 'halfTime');
  assert.strictEqual(loop.drums[3], 'fill');
  assert.strictEqual(loop.drums[0], 'basic');
  const barCfg = DEMO.projectBarConfig(project, 2);
  assert.deepStrictEqual(barCfg.drums, ['halfTime']);
  assert.strictEqual(barCfg.bars, 1);
  const midiProject = DEMO.projectToMidiProject(project);
  assert.strictEqual(midiProject.drums[2], 'halfTime');
});

test('版本对比/恢复与 JSON 导入包含乐段、音色和鼓组', function () {
  const project = DEMO.createProject(null);
  const snapshot = JSON.parse(JSON.stringify(project));
  DEMO.setProjectSectionName(project, 0, '主歌');
  DEMO.setProjectInstrument(project, 'melody', 'guitar');
  DEMO.setProjectDrumsAll(project, 'fourOnFloor');
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.same, false);
  assert.strictEqual(diff.sections.changed, true);
  assert.strictEqual(diff.instruments.changed, true);
  assert.strictEqual(diff.instruments.changes[0].track, 'melody');
  assert.ok(diff.summary.indexOf('乐段变了') !== -1, diff.summary);
  assert.ok(diff.summary.indexOf('音色变了') !== -1, diff.summary);

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.sections, snapshot.sections);
  assert.deepStrictEqual(project.instruments, snapshot.instruments);
  assert.deepStrictEqual(project.tracks.drums, snapshot.tracks.drums);
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, true);

  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '带配器',
    tracks: { melody: [], chords: ['C'], bass: ['C3'], drums: ['basic', 'none', 'halfTime'] },
    sections: [{ name: '前奏', bars: 2 }, { name: '副歌', bars: 6 }],
    instruments: { melody: 'synth', chords: 'pad', bass: 'synthBass' }
  }));
  assert.deepStrictEqual(imported.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['前奏', 0, 2], ['副歌', 2, 6]
  ]);
  assert.deepStrictEqual(imported.instruments, { melody: 'synth', chords: 'pad', bass: 'synthBass' });
  assert.deepStrictEqual(imported.tracks.drums, ['basic', 'none', 'halfTime', 'none', 'none', 'none', 'none', 'none']);
});


console.log('\n[16] 自定义总小节数（4–64）');

test('setProjectBars 扩展/缩小时同步和弦、贝斯、鼓组、乐段与旋律范围', function () {
  const project = DEMO.createProject(null);
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 3, step: 2, pitch: 64 },
    { bar: 6, step: 4, pitch: 67 }
  ];
  project.tracks.drums[0] = 'basic';
  const expanded = DEMO.setProjectBars(project, 12);
  assert.strictEqual(expanded.changed, true);
  assert.strictEqual(expanded.from, 8);
  assert.strictEqual(expanded.bars, 12);
  assert.strictEqual(expanded.removedMelody, 0);
  assert.strictEqual(project.bars, 12);
  assert.strictEqual(project.tracks.chords.length, 12);
  assert.strictEqual(project.tracks.bass.length, 12);
  assert.strictEqual(project.tracks.drums.length, 12);
  assert.strictEqual(project.tracks.chords[0], 'Am');
  assert.strictEqual(project.tracks.chords[8], project.tracks.chords[0]);
  assert.strictEqual(project.tracks.melody.length, 3);
  assert.strictEqual(project.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), 12);
  assert.strictEqual(project.sections[project.sections.length - 1].name, '尾段');
  // 超范围被夹到 4..64
  DEMO.setProjectBars(project, 99);
  assert.strictEqual(project.bars, 64);
  DEMO.setProjectBars(project, 1);
  assert.strictEqual(project.bars, 4);
  assert.strictEqual(project.tracks.chords.length, 4);
  assert.strictEqual(project.tracks.bass.length, 4);
  assert.strictEqual(project.tracks.drums.length, 4);
  // 缩小到 4：第 6 小节的旋律音被移除，第 3 小节保留
  assert.deepStrictEqual(project.tracks.melody.map(function (n) { return n.bar; }), [0, 3]);
  assert.strictEqual(project.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), 4);
  assert.strictEqual(DEMO.setProjectBars(project, 4).changed, false);
  assert.strictEqual(DEMO.setProjectBars(project, 'abc').changed, false);
});

test('总小节数变化参与版本对比/恢复与 JSON 导入', function () {
  const project = DEMO.createProject(null);
  const snapshot = JSON.parse(JSON.stringify(project));
  DEMO.setProjectBars(project, 12);
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.same, false);
  assert.deepStrictEqual(diff.bars, { changed: true, from: 8, to: 12 });
  assert.ok(diff.summary.indexOf('总小节数 8 → 12') !== -1, diff.summary);
  DEMO.applyProjectSnapshot(project, snapshot);
  assert.strictEqual(project.bars, 8);
  assert.strictEqual(project.tracks.chords.length, 8);
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, true);

  const melody12 = [];
  for (let i = 0; i < 100; i += 1) melody12.push({ bar: i % 12, step: Math.floor(i / 12) % 8, pitch: 60 });
  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '12 小节',
    bars: 12,
    tracks: { melody: melody12, chords: ['C'], bass: ['C3'] },
    sections: [{ name: '主歌', bars: 4 }, { name: '副歌', bars: 8 }]
  }));
  assert.strictEqual(imported.bars, 12);
  assert.strictEqual(imported.tracks.chords.length, 12);
  assert.strictEqual(imported.tracks.bass.length, 12);
  assert.strictEqual(imported.tracks.drums.length, 12);
  assert.ok(imported.tracks.melody.length <= 96);
  assert.ok(imported.tracks.melody.every(function (n) { return n.bar < 12; }));
  assert.deepStrictEqual(imported.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['主歌', 0, 4], ['副歌', 4, 8]
  ]);
  // 无 bars 字段仍默认 8 小节；99 小节被夹取到 64
  assert.strictEqual(DEMO.importProjectJson(JSON.stringify({ tracks: {} })).bars, 8);
  assert.strictEqual(DEMO.importProjectJson(JSON.stringify({ bars: 99, tracks: {} })).bars, 64);
});


console.log('\n[17] 乐段复制与段落级试听配置');

test('projectSectionConfig 只取指定乐段并重映射小节号', function () {
  const project = DEMO.createProject(null);
  DEMO.setProjectBars(project, 12);
  // 默认 12 小节分段：A(4) B(4) 尾段(4)
  DEMO.setProjectSectionName(project, 1, '副歌');
  project.tracks.chords = ['Am', 'F', 'C', 'G', 'Dm', 'Em', 'F', 'G', 'C', 'Am', 'F', 'G'];
  project.tracks.bass = ['A2', 'F2', 'C3', 'G2', 'D3', 'E3', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2'];
  project.tracks.drums = ['none', 'basic', 'basic', 'basic', 'halfTime', 'halfTime', 'halfTime', 'halfTime', 'fill', 'fill', 'fill', 'fill'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 3, step: 2, pitch: 64, len: 2 },
    { bar: 4, step: 0, pitch: 67 },
    { bar: 7, step: 4, pitch: 69, len: 4 },
    { bar: 10, step: 0, pitch: 72 }
  ];
  DEMO.setProjectInstrument(project, 'melody', 'guitar');
  const cfg = DEMO.projectSectionConfig(project, 1);
  assert.strictEqual(cfg.bars, 4);
  assert.strictEqual(cfg.section.name, '副歌');
  assert.strictEqual(cfg.section.startBar, 4);
  assert.deepStrictEqual(cfg.chords, ['Dm', 'Em', 'F', 'G']);
  assert.deepStrictEqual(cfg.bass, ['D3', 'E3', 'F2', 'G2']);
  assert.deepStrictEqual(cfg.drums, ['halfTime', 'halfTime', 'halfTime', 'halfTime']);
  assert.deepStrictEqual(cfg.melody, [
    { bar: 0, step: 0, pitch: 67 },
    { bar: 3, step: 4, pitch: 69, len: 4 }
  ]);
  assert.strictEqual(cfg.instruments.melody, 'guitar');
  assert.strictEqual(DEMO.projectSectionConfig(project, 99), null);
  assert.strictEqual(DEMO.projectSectionConfig(project, -1), null);
});

test('duplicateProjectSection 追加乐段内容并遵守 4–64 小节上限', function () {
  const project = DEMO.createProject(null);
  project.tracks.chords = ['Am', 'F', 'C', 'G', 'Dm', 'Em', 'F', 'G'];
  project.tracks.bass = ['A2', 'F2', 'C3', 'G2', 'D3', 'E3', 'F2', 'G2'];
  project.tracks.drums = ['none', 'basic', 'basic', 'basic', 'halfTime', 'halfTime', 'halfTime', 'halfTime'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 3, step: 2, pitch: 64 },
    { bar: 4, step: 0, pitch: 67 }
  ];
  DEMO.setProjectInstrument(project, 'melody', 'guitar');
  const res = DEMO.duplicateProjectSection(project, 0);
  assert.strictEqual(res.changed, true);
  assert.strictEqual(res.bars, 12);
  assert.strictEqual(res.addedBars, 4);
  assert.strictEqual(res.copiedNotes, 2);
  assert.strictEqual(res.addedSection.name, 'A 段 副本');
  assert.strictEqual(res.addedSection.startBar, 8);
  assert.strictEqual(res.addedSection.bars, 4);
  assert.strictEqual(project.bars, 12);
  assert.deepStrictEqual(project.tracks.chords, ['Am', 'F', 'C', 'G', 'Dm', 'Em', 'F', 'G', 'Am', 'F', 'C', 'G']);
  assert.deepStrictEqual(project.tracks.bass.slice(8), ['A2', 'F2', 'C3', 'G2']);
  assert.deepStrictEqual(project.tracks.drums.slice(8), ['none', 'basic', 'basic', 'basic']);
  assert.deepStrictEqual(project.tracks.melody, [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 3, step: 2, pitch: 64 },
    { bar: 4, step: 0, pitch: 67 },
    { bar: 8, step: 0, pitch: 60, len: 2 },
    { bar: 11, step: 2, pitch: 64 }
  ]);
  assert.strictEqual(project.sections.length, 3);
  assert.strictEqual(DEMO.sectionAtBar(project, 8).name, 'A 段 副本');
  assert.strictEqual(DEMO.sectionAtBar(project, 11).name, 'A 段 副本');
  // 12 + 4 = 16 可再复制一次，之后到上限失败且不修改
  const second = DEMO.duplicateProjectSection(project, 0);
  assert.strictEqual(second.changed, true);
  assert.strictEqual(project.bars, 16);
  const third = DEMO.duplicateProjectSection(project, 0);
  assert.strictEqual(third.changed, true);
  assert.strictEqual(project.bars, 20);
  DEMO.setProjectBars(project, 64);
  const before = JSON.stringify(project);
  const tooMany = DEMO.duplicateProjectSection(project, 0);
  assert.strictEqual(tooMany.changed, false);
  assert.ok(tooMany.reason.indexOf('64') !== -1);
  assert.strictEqual(JSON.stringify(project), before);
  assert.strictEqual(DEMO.duplicateProjectSection(project, 99).changed, false);
});


console.log('\n[18] 七和弦与斜杠转位');

test('logic.CHORDS 提供 12 根音七和弦与常用转位，音程与根音正确', function () {
  assert.deepStrictEqual(L.CHORDS['Cmaj7'].intervals, [0, 4, 7, 11]);
  assert.deepStrictEqual(L.CHORDS['Am7'].intervals, [0, 3, 7, 10]);
  assert.deepStrictEqual(L.CHORDS['G7'].intervals, [0, 4, 7, 10]);
  assert.strictEqual(L.CHORDS['Cmaj7'].quality, 'major');
  assert.strictEqual(L.CHORDS['Am7'].quality, 'minor');
  assert.deepStrictEqual(L.CHORDS['F#m7'].intervals, [0, 3, 7, 10]);
  assert.ok(L.CHORDS['Bbmaj7'] && L.CHORDS['B7']);
  assert.strictEqual(L.CHORDS['C/E'].root, L.CHORDS.C.root);
  assert.deepStrictEqual(L.CHORDS['C/E'].intervals, [0, 4, 7]);
  assert.strictEqual(L.CHORDS['C/E'].slashBass, 'E');
  assert.strictEqual(L.CHORDS['Em/G'].slashBass, 'G');
});

test('bassForChord 支持七和弦与斜杠转位，贝斯冲突检查识别转位低音', function () {
  assert.strictEqual(DEMO.bassForChord('Cmaj7'), 'C3');
  assert.strictEqual(DEMO.bassForChord('Am7'), 'A2');
  assert.strictEqual(DEMO.bassForChord('C/E'), 'E3');
  assert.strictEqual(DEMO.bassForChord('C/G'), 'G2');
  assert.strictEqual(DEMO.bassForChord('Am/E'), 'E3');
  const clean = {
    source: 'audio',
    key: 'C major',
    tempo: 100,
    bars: 8,
    tracks: {
      chords: ['C/E', 'C/G', 'C/E', 'C/G', 'C/E', 'C/G', 'C/E', 'C/G'],
      bass: ['E3', 'G2', 'E3', 'G2', 'E3', 'G2', 'E3', 'G2'],
      melody: [{ bar: 0, step: 0, pitch: 64 }, { bar: 2, step: 0, pitch: 67 }, { bar: 4, step: 0, pitch: 69 }]
    },
    effects: {}
  };
  const report = DEMO.analyzeProject(clean);
  assert.ok(report.message.indexOf('贝斯与和弦根音不一致') === -1, report.message);
  const project = DEMO.createProject(null);
  const res = DEMO.setProjectChord(project, 0, 'C/E');
  assert.strictEqual(res.bass, 'E3');
  assert.strictEqual(project.tracks.bass[0], 'E3');
});

test('七和弦/转位参与 MIDI 导出与四音和弦轨导入识别', function () {
  const project = {
    tempo: 100,
    melody: [{ bar: 0, step: 0, pitch: 72 }, { bar: 1, step: 0, pitch: 71 }],
    chords: ['Cmaj7', 'Am7', 'Fmaj7', 'G7'],
    bass: ['C3', 'A2', 'F2', 'G2']
  };
  const parsed = L.parseMidi(L.buildMidi(project));
  // 2 个旋律音 + 4 小节 × 4 个七和弦音 + 4 个贝斯音
  assert.strictEqual(parsed.noteCount, 2 + 16 + 4);
  const extracted = L.extractProjectFromMidi(parsed);
  assert.deepStrictEqual((extracted.chords || []).slice(0, 4), ['Cmaj7', 'Am7', 'Fmaj7', 'G7']);
  assert.strictEqual(extracted.chordBars, 4);
});


console.log('\n[19] 扩展音色与切分鼓组');

test('扩展乐器音色与切分鼓组可选并可写入工程配置', function () {
  const melodyIds = DEMO.INSTRUMENT_OPTIONS.melody.map(function (o) { return o.id; });
  const chordIds = DEMO.INSTRUMENT_OPTIONS.chords.map(function (o) { return o.id; });
  const bassIds = DEMO.INSTRUMENT_OPTIONS.bass.map(function (o) { return o.id; });
  ['electricPiano', 'distortionGuitar', 'strings'].forEach(function (id) {
    assert.ok(melodyIds.indexOf(id) !== -1, 'melody missing ' + id);
  });
  ['electricPiano', 'organ', 'strings'].forEach(function (id) {
    assert.ok(chordIds.indexOf(id) !== -1, 'chords missing ' + id);
  });
  assert.ok(bassIds.indexOf('pickedBass') !== -1);
  assert.strictEqual(DEMO.instrumentLabel('melody', 'electricPiano'), '电钢琴');
  assert.strictEqual(DEMO.instrumentLabel('chords', 'organ'), '风琴');
  assert.strictEqual(DEMO.instrumentLabel('bass', 'pickedBass'), '拨弦贝斯');

  const project = DEMO.createProject(null);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'melody', 'distortionGuitar').changed, true);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'chords', 'strings').changed, true);
  assert.strictEqual(DEMO.setProjectInstrument(project, 'bass', 'pickedBass').changed, true);
  assert.strictEqual(DEMO.setProjectDrumsAll(project, 'syncopated').changed, true);
  assert.strictEqual(DEMO.drumPatternShort('syncopated'), '切分');
  assert.ok(DEMO.drumPatternLabel('syncopated').indexOf('切分') !== -1);
  assert.strictEqual(project.tracks.drums[0], 'syncopated');
  const loop = DEMO.projectToLoopConfig(project);
  assert.deepStrictEqual(loop.instruments, {
    melody: 'distortionGuitar', chords: 'strings', bass: 'pickedBass'
  });
  assert.ok(loop.drums.every(function (p) { return p === 'syncopated'; }));
});


console.log('\n[20] 乐段重排（上移 / 下移）');

test('moveProjectSection 连同旋律/和弦/贝斯/鼓组一起交换相邻乐段', function () {
  const project = DEMO.createProject(null);
  DEMO.setProjectSectionName(project, 0, '主歌');
  DEMO.setProjectSectionName(project, 1, '副歌');
  project.tracks.chords = ['C', 'C', 'Am', 'Am', 'F', 'G', 'G', 'G'];
  project.tracks.bass = ['C3', 'C3', 'A2', 'A2', 'F2', 'G2', 'G2', 'G2'];
  project.tracks.drums = ['basic', 'basic', 'none', 'none', 'fill', 'fill', 'fill', 'fill'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60, len: 2 },
    { bar: 2, step: 2, pitch: 64 },
    { bar: 4, step: 0, pitch: 67 },
    { bar: 6, step: 4, pitch: 69, len: 4 }
  ];
  const moved = DEMO.moveProjectSection(project, 1, -1);
  assert.strictEqual(moved.changed, true);
  assert.deepStrictEqual(project.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['副歌', 0, 4],
    ['主歌', 4, 4]
  ]);
  assert.deepStrictEqual(project.tracks.chords, ['F', 'G', 'G', 'G', 'C', 'C', 'Am', 'Am']);
  assert.deepStrictEqual(project.tracks.bass, ['F2', 'G2', 'G2', 'G2', 'C3', 'C3', 'A2', 'A2']);
  assert.deepStrictEqual(project.tracks.drums, ['fill', 'fill', 'fill', 'fill', 'basic', 'basic', 'none', 'none']);
  assert.deepStrictEqual(project.tracks.melody, [
    { bar: 0, step: 0, pitch: 67 },
    { bar: 2, step: 4, pitch: 69, len: 4 },
    { bar: 4, step: 0, pitch: 60, len: 2 },
    { bar: 6, step: 2, pitch: 64 }
  ]);
  // 再下移回来
  DEMO.moveProjectSection(project, 0, 1);
  assert.deepStrictEqual(project.sections.map(function (s) { return s.name; }), ['主歌', '副歌']);
  assert.deepStrictEqual(project.tracks.chords, ['C', 'C', 'Am', 'Am', 'F', 'G', 'G', 'G']);
  assert.strictEqual(project.tracks.melody[0].bar, 0);
  // 越界/无效不修改
  const before = JSON.stringify(project);
  assert.strictEqual(DEMO.moveProjectSection(project, 0, -1).changed, false);
  assert.strictEqual(DEMO.moveProjectSection(project, 1, 1).changed, false);
  assert.strictEqual(DEMO.moveProjectSection(project, 9, 1).changed, false);
  assert.strictEqual(JSON.stringify(project), before);
  // 不同长度乐段交换：3 段 2/3/3 小节
  const p2 = DEMO.createProject(null);
  DEMO.setProjectBars(p2, 8);
  p2.sections = [
    { id: 's1', name: 'A', startBar: 0, bars: 2 },
    { id: 's2', name: 'B', startBar: 2, bars: 3 },
    { id: 's3', name: 'C', startBar: 5, bars: 3 }
  ];
  p2.tracks.chords = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
  p2.tracks.bass = ['A2', 'A2', 'B2', 'B2', 'B2', 'C3', 'C3', 'C3'];
  p2.tracks.drums = ['none', 'none', 'basic', 'basic', 'basic', 'fill', 'fill', 'fill'];
  p2.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 2, step: 0, pitch: 62 },
    { bar: 5, step: 0, pitch: 64 }
  ];
  DEMO.reorderProjectSections(p2, 0, 2);
  assert.deepStrictEqual(p2.sections.map(function (s) { return [s.name, s.startBar, s.bars]; }), [
    ['B', 0, 3], ['C', 3, 3], ['A', 6, 2]
  ]);
  assert.deepStrictEqual(p2.tracks.chords, ['B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'A1', 'A2']);
  assert.deepStrictEqual(p2.tracks.melody.map(function (n) { return [n.bar, n.pitch]; }), [
    [0, 62], [3, 64], [6, 60]
  ]);
});

console.log('\n[21] 歌词轨、配器层次、轨道参数与 WAV 配置');

test('工程默认带歌词轨/轨道参数/乐段轨道开关，并进入播放配置', function () {
  const project = DEMO.createProject(null);
  assert.deepStrictEqual(project.lyrics, { lines: [] });
  assert.deepStrictEqual(project.mix.tracks.drums, global.window.MixModel.defaultTrackMix('drums'));
  assert.deepStrictEqual(project.sections[0].tracks, { melody: true, chords: true, bass: true, drums: true });
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.mix.tracks.melody.gain, 1);
  assert.strictEqual(loop.barTracks.length, 8);
  assert.ok(loop.barTracks.every(function (row) {
    return row.melody && row.chords && row.bass && row.drums;
  }));
});

test('乐段级配器开关 + 轨道参数影响播放/乐段试听/MIDI 导出', function () {
  const project = DEMO.createProject(null);
  project.tracks.drums = ['basic', 'basic', 'basic', 'basic', 'basic', 'basic', 'basic', 'basic'];
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 4, step: 0, pitch: 64 }
  ];
  const off = DEMO.setProjectSectionTrack(project, 0, 'drums', false);
  assert.strictEqual(off.changed, true);
  assert.strictEqual(project.sections[0].tracks.drums, false);
  const mix = DEMO.setProjectTrackMix(project, 'melody', { gain: 0.5, pan: -0.4 });
  assert.strictEqual(mix.changed, true);
  assert.strictEqual(mix.before.gain, 1);
  assert.strictEqual(mix.after.gain, 0.5);
  const solo = DEMO.setProjectTrackMix(project, 'bass', { solo: true });
  assert.strictEqual(solo.changed, true);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.mix.tracks.melody.gain, 0.5);
  assert.strictEqual(loop.mix.tracks.melody.pan, -0.4);
  // bass 独奏：其它轨不可听
  assert.strictEqual(loop.barTracks[4].melody, false);
  assert.strictEqual(loop.barTracks[4].bass, true);
  assert.strictEqual(loop.barTracks[0].drums, false);
  const sec = DEMO.projectSectionConfig(project, 0);
  assert.strictEqual(sec.barTracks.length, 4);
  assert.ok(sec.barTracks.every(function (row) { return row.drums === false; }));
  const bar = DEMO.projectBarConfig(project, 4);
  assert.strictEqual(bar.barTracks.length, 1);
  assert.strictEqual(bar.barTracks[0].bass, true);
  // MIDI 导出遵循乐段开关（取消独奏后只看乐段开关）
  DEMO.setProjectTrackMix(project, 'bass', { solo: false });
  const midi = DEMO.projectToMidiProject(project);
  assert.deepStrictEqual(midi.drums.slice(0, 4), ['none', 'none', 'none', 'none']);
  assert.strictEqual(midi.drums[4], 'basic');
  assert.strictEqual(midi.melody.length, 2);
});

test('歌词编辑进入版本对比、恢复、JSON 导入与复制乐段', function () {
  const project = DEMO.createProject(null);
  const snapshot = JSON.parse(JSON.stringify(project));
  const added = global.window.LyricsModel.addLyricLine(project.lyrics, project, { text: '夏天的风吹过' });
  project.lyrics = added.lyrics;
  project.updatedAt = new Date().toISOString();
  DEMO.setProjectTrackMix(project, 'chords', { gain: 0.6 });
  DEMO.setProjectSectionTrack(project, 1, 'drums', false);
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.same, false);
  assert.strictEqual(diff.lyrics.changed, true);
  assert.strictEqual(diff.lyrics.from, 0);
  assert.strictEqual(diff.lyrics.to, 1);
  assert.strictEqual(diff.mix.changed, true);
  assert.strictEqual(diff.sections.tracks.changed, true);
  assert.ok(diff.summary.indexOf('歌词变了') !== -1);
  assert.ok(diff.summary.indexOf('轨道参数变了') !== -1);
  assert.ok(diff.summary.indexOf('乐段配器变了') !== -1);

  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '带歌词与混音',
    tracks: { melody: [{ bar: 0, step: 0, pitch: 60 }], chords: ['C'], bass: ['C3'], drums: ['basic'] },
    sections: [{ name: '主歌', bars: 4, tracks: { drums: false } }, { name: '副歌', bars: 4 }],
    lyrics: { lines: [{ text: '第一句', startBar: 0, bars: 4 }] },
    mix: { tracks: { melody: { gain: 0.8, pan: 0.2 } } }
  }));
  assert.strictEqual(imported.lyrics.lines.length, 1);
  assert.strictEqual(imported.lyrics.lines[0].text, '第一句');
  assert.strictEqual(imported.mix.tracks.melody.gain, 0.8);
  assert.strictEqual(imported.sections[0].tracks.drums, false);
  assert.strictEqual(imported.sections[1].tracks.drums, true);

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.lyrics, snapshot.lyrics);
  assert.deepStrictEqual(project.mix, snapshot.mix);
  assert.deepStrictEqual(project.sections, snapshot.sections);
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, true);

  // 复制乐段时保留配器开关
  const p2 = DEMO.createProject(null);
  DEMO.setProjectSectionTrack(p2, 0, 'drums', false);
  const dup = DEMO.duplicateProjectSection(p2, 0);
  assert.strictEqual(dup.changed, true);
  assert.strictEqual(p2.sections[p2.sections.length - 1].tracks.drums, false);
});


console.log('\n[22] Phase B：音频轨、调色通道与离线渲染片段');

test('音频轨加入工程后注册调音通道并生成全曲/乐段/单小节片段', function () {
  const project = DEMO.createProject(null);
  assert.deepStrictEqual(project.audioTracks, []);
  const added = DEMO.addProjectAudioTrack(project, {
    name: '主唱', kind: 'vocal', source: 'recording', blobKey: 'blob-1',
    sourceDurationSec: 10, durationSec: 8, startBar: 1, fadeInSec: 0.5, fadeOutSec: 0.5
  });
  assert.strictEqual(added.changed, true);
  assert.strictEqual(added.track.id, 'audio-1');
  assert.strictEqual(project.audioTracks.length, 1);
  assert.ok(project.mix.tracks['audio-1']);
  assert.strictEqual(project.mix.tracks['audio-1'].gain, 1);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.audioClips.length, 1);
  assert.strictEqual(loop.audioClips[0].trackId, 'audio-1');
  assert.strictEqual(loop.audioClips[0].startSec, Math.round((240 / project.tempo) * 1000) / 1000);
  assert.strictEqual(loop.audioClips[0].blobKey, 'blob-1');
  assert.strictEqual(loop.barTracks[0]['audio-1'], true);
  const sec = DEMO.projectSectionConfig(project, 0);
  assert.ok(Array.isArray(sec.audioClips));
  const bar = DEMO.projectBarConfig(project, 1);
  assert.strictEqual(bar.audioClips.length, 1);
  assert.strictEqual(bar.audioClips[0].startSec, 0);
});

test('音频轨更新/静音/独奏/删除同步工程配置与调音通道', function () {
  const project = DEMO.createProject(null);
  project.tempo = 120; // 1 小节 2 秒
  const added = DEMO.addProjectAudioTrack(project, {
    name: '人声', kind: 'vocal', source: 'import', blobKey: 'blob-a',
    sourceDurationSec: 10, durationSec: 6, startBar: 0
  });
  const id = added.track.id;
  const up = DEMO.updateProjectAudioTrack(project, id, { startBar: 2, offsetSec: 1, durationSec: 4 });
  assert.strictEqual(up.changed, true);
  assert.strictEqual(up.before.startBar, 0);
  assert.strictEqual(up.after.startBar, 2);
  assert.strictEqual(up.after.offsetSec, 1);
  assert.strictEqual(up.after.durationSec, 4);
  let loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.audioClips[0].startSec, 4);
  assert.strictEqual(loop.audioClips[0].sourceOffsetSec, 1);
  // 静音音频轨后不进入 audioClips
  const res = DEMO.setProjectTrackMix(project, id, { mute: true, eq: { low: -3 } });
  assert.strictEqual(res.changed, true);
  loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.audioClips.length, 0);
  assert.strictEqual(loop.mix.tracks[id].eq.low, -3);
  DEMO.setProjectTrackMix(project, id, { mute: false });
  // 删除音频轨后清理 mix 通道与片段
  const removed = DEMO.removeProjectAudioTrack(project, id);
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(project.audioTracks.length, 0);
  assert.ok(!project.mix.tracks[id]);
  loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.audioClips.length, 0);
});

test('音频轨进入版本对比、快照恢复与 JSON 导入', function () {
  const project = DEMO.createProject(null);
  const snapshot = JSON.parse(JSON.stringify(project));
  const added = DEMO.addProjectAudioTrack(project, {
    name: '人声 1', blobKey: 'blob-x', sourceDurationSec: 5, durationSec: 5, startBar: 0
  });
  DEMO.updateProjectAudioTrack(project, added.track.id, { startBar: 3, fadeInSec: 0.5 });
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.audioTracks.changed, true);
  assert.ok(diff.summary.indexOf('音频轨变了') !== -1);
  assert.strictEqual(diff.audioTracks.changes.length, 1);
  assert.strictEqual(diff.audioTracks.changes[0].type, 'added');

  const secondSnapshot = JSON.parse(JSON.stringify(project));
  DEMO.updateProjectAudioTrack(project, added.track.id, { name: '改名' });
  const modifyDiff = DEMO.compareProjects(project, secondSnapshot);
  assert.strictEqual(modifyDiff.audioTracks.changes[0].type, 'modified');
  assert.ok(modifyDiff.audioTracks.changes[0].fields.includes('name'));

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.audioTracks, []);
  assert.ok(!project.mix.tracks['audio-1']);

  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '带音频轨',
    tracks: { melody: [], chords: ['C'], bass: ['C3'], drums: ['none'] },
    audioTracks: [{ id: 'audio-9', name: '导入人声', blobKey: 'b9', sourceDurationSec: 3, durationSec: 3, startBar: 1 }],
    mix: { tracks: { 'audio-9': { gain: 0.7, pan: 0.2 } } }
  }));
  assert.strictEqual(imported.audioTracks.length, 1);
  assert.strictEqual(imported.audioTracks[0].name, '导入人声');
  assert.strictEqual(imported.mix.tracks['audio-9'].gain, 0.7);
  assert.strictEqual(imported.mix.tracks['audio-9'].pan, 0.2);
});


console.log('\n[23] Phase C：母带参数、快照与播放配置');

test('工程默认母带参数，setProjectMastering 进入播放配置/版本对比/快照/JSON 导入', function () {
  const project = DEMO.createProject(null);
  const defaultMastering = global.window.MasteringModel.createDefaultMastering();
  assert.deepStrictEqual(project.mastering, defaultMastering);
  assert.deepStrictEqual(DEMO.projectToLoopConfig(project).mastering, defaultMastering);
  const snapshot = JSON.parse(JSON.stringify(project));
  const res = DEMO.setProjectMastering(project, {
    enabled: true,
    eq: { high: 2 },
    comp: { enabled: true, threshold: -14, ratio: 2.5 },
    limiter: { threshold: -1.5, release: 0.2 },
    targetLufs: -12
  });
  assert.strictEqual(res.changed, true);
  assert.strictEqual(project.mastering.enabled, true);
  assert.strictEqual(project.mastering.eq.high, 2);
  assert.strictEqual(project.mastering.limiter.threshold, -1.5);
  assert.strictEqual(project.mastering.targetLufs, -12);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.mastering.enabled, true);
  assert.strictEqual(loop.mastering.limiter.release, 0.2);
  const sec = DEMO.projectSectionConfig(project, 0);
  assert.strictEqual(sec.mastering.targetLufs, -12);
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.mastering.changed, true);
  assert.ok(diff.summary.indexOf('母带参数变了') !== -1);
  assert.ok(diff.summary.indexOf('母带总线开启') !== -1);

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.mastering, defaultMastering);
  assert.strictEqual(DEMO.compareProjects(project, snapshot).same, true);

  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '带母带',
    tracks: { melody: [], chords: ['C'], bass: ['C3'], drums: ['none'] },
    mastering: { enabled: true, targetLufs: -16, limiter: { enabled: true, threshold: -2 } }
  }));
  assert.strictEqual(imported.mastering.enabled, true);
  assert.strictEqual(imported.mastering.targetLufs, -16);
  assert.strictEqual(imported.mastering.limiter.threshold, -2);
  assert.strictEqual(imported.mastering.limiter.enabled, true);
  assert.strictEqual(imported.mastering.eq.low, 0);
});

test('音频轨支持乐段级开关并在试听/播放/对比配置中生效', function () {
  const project = DEMO.createProject(null);
  project.tempo = 120; // 1 小节 2 秒
  const added = DEMO.addProjectAudioTrack(project, {
    name: '人声', blobKey: 'blob-sec', sourceDurationSec: 10, durationSec: 10, startBar: 0
  });
  const id = added.track.id;
  assert.strictEqual(project.sections[0].tracks[id], true);
  const off = DEMO.setProjectSectionTrack(project, 0, id, false);
  assert.strictEqual(off.changed, true);
  assert.strictEqual(project.sections[0].tracks[id], false);
  const loop = DEMO.projectToLoopConfig(project);
  // 第 1 乐段（4 小节）关闭 → 只剩第 2 乐段 2 小节，相对起点 8 秒（4 小节 * 2 秒）
  assert.strictEqual(loop.audioClips.length, 1);
  assert.strictEqual(loop.audioClips[0].startSec, 8);
  assert.strictEqual(loop.audioClips[0].durationSec, 2);
  const bar0 = DEMO.projectBarConfig(project, 0);
  assert.strictEqual(bar0.audioClips.length, 0);
  const bar4 = DEMO.projectBarConfig(project, 4);
  assert.strictEqual(bar4.audioClips.length, 1);

  const snapshot = JSON.parse(JSON.stringify(project));
  DEMO.setProjectSectionTrack(project, 0, id, true);
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.sections.tracks.changed, true);
  assert.ok(diff.summary.indexOf('「A 段」人声 开启') !== -1);
});

console.log('\n[24] 内置软音源轨（轻量，无插件）');

test('添加/编辑/删除软音源轨：注册调音通道、乐段开关与播放/乐段/单小节配置', function () {
  const project = DEMO.createProject(null);
  assert.deepStrictEqual(project.synthTracks, []);
  const added = DEMO.addProjectSynthTrack(project, {
    name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 1
  });
  assert.strictEqual(added.changed, true);
  assert.strictEqual(added.track.id, 'synth-1');
  assert.strictEqual(project.synthTracks.length, 1);
  assert.ok(project.mix.tracks['synth-1']);
  assert.strictEqual(project.sections[0].tracks['synth-1'], true);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.synthLayers.length, 1);
  assert.strictEqual(loop.synthLayers[0].trackId, 'synth-1');
  assert.strictEqual(loop.synthLayers[0].instrument, 'strings');
  assert.ok(loop.synthLayers[0].events.length > 0);
  assert.ok(loop.synthLayers[0].events.every(function (ev) { return ev.bar >= 0 && ev.bar < 8; }));
  assert.strictEqual(loop.barTracks[0]['synth-1'], true);

  // 编辑音型（换成八分分解）：事件数量变化
  const beforeEvents = loop.synthLayers[0].events.length;
  const up = DEMO.updateProjectSynthTrack(project, 'synth-1', { pattern: 'arp', instrument: 'synth', octaveOffset: 0 });
  assert.strictEqual(up.changed, true);
  assert.strictEqual(up.before.pattern, 'sustain');
  assert.strictEqual(up.after.pattern, 'arp');
  const loop2 = DEMO.projectToLoopConfig(project);
  assert.ok(loop2.synthLayers[0].events.length > beforeEvents);

  // 乐段级开关：第一段关闭后，全曲只剩第二段事件，乐段试听重映射 bar
  DEMO.setProjectSectionTrack(project, 0, 'synth-1', false);
  const loop3 = DEMO.projectToLoopConfig(project);
  assert.ok(loop3.synthLayers[0].events.every(function (ev) { return ev.bar >= 4; }));
  const sec1 = DEMO.projectSectionConfig(project, 1);
  assert.ok(sec1.synthLayers.length === 1);
  assert.ok(sec1.synthLayers[0].events.every(function (ev) { return ev.bar >= 0 && ev.bar < 4; }));
  const bar0 = DEMO.projectBarConfig(project, 0);
  assert.strictEqual(bar0.synthLayers.length, 0);
  const bar5 = DEMO.projectBarConfig(project, 5);
  assert.strictEqual(bar5.synthLayers.length, 1);
  assert.ok(bar5.synthLayers[0].events.every(function (ev) { return ev.bar === 0; }));

  // 静音/独奏会过滤 synthLayers
  DEMO.setProjectTrackMix(project, 'synth-1', { mute: true });
  assert.strictEqual(DEMO.projectToLoopConfig(project).synthLayers.length, 0);
  DEMO.setProjectTrackMix(project, 'synth-1', { mute: false });

  // 删除：清理通道与乐段键
  const removed = DEMO.removeProjectSynthTrack(project, 'synth-1');
  assert.strictEqual(removed.changed, true);
  assert.strictEqual(project.synthTracks.length, 0);
  assert.ok(!project.mix.tracks['synth-1']);
  assert.ok(!('synth-1' in project.sections[0].tracks));
  assert.strictEqual(DEMO.projectToLoopConfig(project).synthLayers.length, 0);
});

test('软音源轨进入版本对比/快照恢复/JSON 导入/MIDI 导出', function () {
  const project = DEMO.createProject(null);
  const snapshot = JSON.parse(JSON.stringify(project));
  DEMO.addProjectSynthTrack(project, { name: '钢琴和弦', instrument: 'piano', pattern: 'block', octaveOffset: 0 });
  const diff = DEMO.compareProjects(project, snapshot);
  assert.strictEqual(diff.synthTracks.changed, true);
  assert.ok(diff.summary.indexOf('软音源轨变了') !== -1);
  assert.ok(diff.summary.indexOf('新增软音源「钢琴和弦」') !== -1);
  const second = JSON.parse(JSON.stringify(project));
  DEMO.updateProjectSynthTrack(project, 'synth-1', { pattern: 'arp', octaveOffset: 1 });
  const diff2 = DEMO.compareProjects(project, second);
  assert.ok(diff2.synthTracks.changed);
  assert.ok(diff2.synthTracks.changes[0].fields.includes('pattern'));

  DEMO.applyProjectSnapshot(project, snapshot);
  assert.deepStrictEqual(project.synthTracks, []);
  assert.ok(!project.mix.tracks['synth-1']);

  const imported = DEMO.importProjectJson(JSON.stringify({
    title: '带软音源',
    tracks: { melody: [], chords: ['C', 'G'], bass: ['C3', 'G2'], drums: ['none', 'none'] },
    synthTracks: [{ id: 'synth-9', name: '弦乐', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }]
  }));
  assert.strictEqual(imported.synthTracks.length, 1);
  assert.strictEqual(imported.synthTracks[0].name, '弦乐');
  assert.ok(imported.mix.tracks['synth-9']);

  // MIDI 导出：软音源写入独立通道（3+），解析后音符数增加
  const synthProject = {
    bars: 2, tempo: 100,
    tracks: { melody: [{ bar: 0, step: 0, pitch: 72 }], chords: ['C', 'G'], bass: ['C3', 'G2'], drums: ['none', 'none'] },
    synthTracks: [{ id: 'synth-1', name: '钢琴', instrument: 'piano', pattern: 'sustain', octaveOffset: 0 }]
  };
  const midiWithout = L.buildMidi({ tempo: 100, melody: synthProject.tracks.melody, chords: synthProject.tracks.chords, bass: synthProject.tracks.bass, drums: synthProject.tracks.drums });
  const midiWith = L.buildMidi(DEMO.projectToMidiProject(synthProject));
  const countWithout = L.parseMidi(midiWithout).noteCount;
  const countWith = L.parseMidi(midiWith).noteCount;
  // 2 小节 × C/G 三和弦 3 音 = 6 个软音源音符
  assert.strictEqual(countWith - countWithout, 6);
});

test('工程速度/调性/总输出增益可修改并进入对比与事件数据', function () {
  const project = DEMO.createProject(null);
  const tempoRes = DEMO.setProjectTempo(project, 96);
  assert.strictEqual(tempoRes.changed, true);
  assert.strictEqual(tempoRes.before, 70);
  assert.strictEqual(tempoRes.after, 96);
  assert.strictEqual(project.tempo, 96);
  assert.strictEqual(DEMO.setProjectTempo(project, 999).after, 240);
  assert.strictEqual(DEMO.setProjectTempo(project, 'bad').changed, false);

  const keyRes = DEMO.setProjectKey(project, 'C major');
  assert.strictEqual(keyRes.changed, true);
  assert.strictEqual(project.key, 'C major');
  assert.strictEqual(DEMO.setProjectKey(project, 'Eb major').key, 'D# major');
  assert.strictEqual(DEMO.setProjectKey(project, 'nonsense').changed, true);
  assert.strictEqual(project.key, 'A minor');

  const gainRes = DEMO.setProjectMasterGain(project, 1.25);
  assert.strictEqual(gainRes.changed, true);
  assert.strictEqual(project.mix.master.gain, 1.25);
  const loop = DEMO.projectToLoopConfig(project);
  assert.strictEqual(loop.mix.master.gain, 1.25);
  const snapshot = JSON.parse(JSON.stringify(project));
  DEMO.setProjectMasterGain(project, 0.9);
  const diff = DEMO.compareProjects(project, snapshot);
  assert.ok(diff.mix.changed);
  assert.ok(diff.summary.indexOf('总输出增益 125% → 90%') !== -1);
  DEMO.applyProjectSnapshot(project, snapshot);
  assert.strictEqual(project.mix.master.gain, 1.25);
});

test('AI 辅助扒谱草稿：applyTranscriptionDraft 写入工程并保留采用前状态', function () {
  const project = DEMO.createProject(null);
  const originalMelodyCount = project.tracks.melody.length;
  const draft = global.window.TranscriptionModel.buildTranscriptionDraft({
    engine: 'heuristic-dsp-v1',
    features: {
      durationSec: 8, bpm: 120, tempoConfidence: 0.9,
      key: { tonic: 0, mode: 'major', label: 'C 大调', confidence: 0.8 },
      chords: [{ start: 0, end: 2, label: 'C', score: 0.9 }, { start: 2, end: 4, label: 'Am', score: 0.8 }, { start: 4, end: 6, label: 'F', score: 0.7 }, { start: 6, end: 8, label: 'G', score: 0.7 }]
    },
    melody: { notes: [{ start: 0, dur: 0.5, midi: 64, confidence: 0.9 }, { start: 2, dur: 0.5, midi: 69, confidence: 0.8 }] }
  }, { bars: 8, fileName: 'demo.wav' });
  const res = DEMO.applyTranscriptionDraft(project, draft);
  assert.strictEqual(res.changed, true);
  assert.strictEqual(project.tempo, 120);
  assert.strictEqual(project.key, 'C major');
  assert.deepStrictEqual(project.tracks.chords.slice(0, 4), ['C', 'Am', 'F', 'G']);
  assert.strictEqual(project.tracks.bass[0], DEMO.bassForChord('C'));
  assert.strictEqual(project.tracks.bass[1], DEMO.bassForChord('Am'));
  assert.strictEqual(project.tracks.melody.length, 2);
  assert.strictEqual(res.before.melodyCount, originalMelodyCount);
  assert.strictEqual(res.after.melodyCount, 2);
  // 只采用前 1 小节，其余保留原工程
  const p2 = DEMO.createProject(null);
  p2.tracks.chords = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'C', 'G'];
  p2.tracks.melody = [{ bar: 1, step: 0, pitch: 60 }];
  const partial = DEMO.applyTranscriptionDraft(p2, draft, { selectedBars: [0] });
  assert.strictEqual(partial.changed, true);
  assert.strictEqual(partial.after.chords[1], 'Dm');
  assert.ok(p2.tracks.melody.some(function (n) { return n.bar === 1 && n.pitch === 60; }));
  assert.ok(p2.tracks.melody.some(function (n) { return n.bar === 0 && n.pitch === 64; }));
  // 引导模式：按小节选择 + 用户自定义和弦覆盖
  const p3 = DEMO.createProject(null);
  p3.tracks.chords = ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'];
  p3.tracks.melody = [];
  const guided = DEMO.applyTranscriptionDraft(p3, draft, { selectedBars: [0, 1], chordOverrides: { 0: 'Dm7', 1: 'G', 3: 'C' } });
  assert.strictEqual(guided.changed, true);
  assert.strictEqual(p3.tracks.chords[0], 'Dm7');
  assert.strictEqual(p3.tracks.chords[1], 'G');
  assert.strictEqual(p3.tracks.chords[3], 'Em'); // 未选小节忽略覆盖
  assert.strictEqual(p3.tracks.bass[0], DEMO.bassForChord('Dm7'));
  assert.ok(p3.tracks.melody.every(function (n) { return n.bar === 0 || n.bar === 1; }));
  assert.strictEqual(DEMO.applyTranscriptionDraft(null, draft).changed, false);
  assert.strictEqual(DEMO.applyTranscriptionDraft(project, null).changed, false);
});

test('Phase 4 曲式规划：applySongForm 展开 30 秒副歌与 3 分钟完整歌曲并保留快照', function () {
  const project = DEMO.createProject(null);
  project.tracks.melody = [
    { bar: 0, step: 0, pitch: 60 },
    { bar: 4, step: 0, pitch: 67 }
  ];
  project.synthTracks = [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }];
  const chorus = DEMO.applySongForm(project, 'chorus-30s');
  assert.strictEqual(chorus.changed, true);
  assert.strictEqual(chorus.formId, 'chorus-30s');
  assert.strictEqual(project.bars, 16);
  assert.strictEqual(project.sections.length, 4);
  assert.deepStrictEqual(project.sections.map(function (s) { return s.name; }), ['副歌 A1', '副歌 A2', '副歌 B', '尾句']);
  assert.strictEqual(project.tracks.chords.length, 16);
  assert.strictEqual(project.tracks.bass.length, 16);
  assert.strictEqual(project.tracks.drums.length, 16);
  assert.strictEqual(project.tracks.melody.length, 4);
  assert.strictEqual(project.sections[0].tracks['synth-1'], false);
  assert.strictEqual(project.sections[1].tracks['synth-1'], true);
  assert.ok(chorus.durationSec >= 20 && chorus.durationSec <= 55);
  const shortSong = DEMO.applySongForm(project, 'verse-chorus-36');
  assert.strictEqual(shortSong.changed, true);
  assert.strictEqual(shortSong.formId, 'verse-chorus-36');
  assert.strictEqual(project.bars, 36);
  assert.strictEqual(project.sections.length, 5);
  assert.deepStrictEqual(project.sections.map(function (s) { return s.name; }), ['主歌 1', '副歌 1', '主歌 2', '副歌 2', '尾奏']);
  assert.strictEqual(project.tracks.chords.length, 36);
  assert.strictEqual(project.tracks.drums[0], 'none');
  const full = DEMO.applySongForm(project, 'full-song');
  assert.strictEqual(full.changed, true);
  assert.strictEqual(project.bars, 64);
  assert.strictEqual(project.sections.length, 8);
  assert.strictEqual(project.sections.reduce(function (sum, s) { return sum + s.bars; }, 0), 64);
  assert.strictEqual(project.tracks.chords.length, 64);
  assert.strictEqual(project.tracks.melody.length, 16);
  assert.ok(full.durationSec >= 120);
  assert.strictEqual(DEMO.applySongForm(project, 'unknown-form').changed, false);
});

console.log('\n通过 ' + passed + ' 项测试。\n');
