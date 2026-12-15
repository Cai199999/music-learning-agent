/*
 * 需求 Demo · 纯逻辑测试
 * 运行：node prototype/demo-test.js
 */
'use strict';

const assert = require('assert');
global.window = {};
require('./demo-data.js');
const DEMO = global.window.DEMO;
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

console.log('\n通过 ' + passed + ' 项测试。\n');
