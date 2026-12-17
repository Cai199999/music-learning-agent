/*
 * 技法学习调度 Agent 只读工具测试（无依赖）
 * 用法：node prototype/agent-tools-test.js
 */
'use strict';

const assert = require('assert');
global.window = {};
require('./demo-data.js');
require('./audio-analysis.js');
require('./assets/manifest.js');
const DEMO = global.window.DEMO;
const AudioAnalysis = global.window.AudioAnalysis;
const AssetCatalog = require('./asset-catalog.js');
const SONG_CASES = require('./song-cases-data.js');
const AgentTools = require('./agent-tools.js');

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

function makeContext() {
  return {
    techniques: DEMO.TECHNIQUES,
    lessons: DEMO.LESSONS,
    techniqueLessons: DEMO.TECHNIQUE_LESSONS,
    fragments: DEMO.FRAGMENTS,
    songCases: SONG_CASES,
    assetsManifest: global.window.TEACHING_ASSETS,
    assetCatalog: AssetCatalog,
    similarMap: AudioAnalysis.TECHNIQUE_SIMILAR,
    analysis: {
      source: 'audio',
      fileName: 'demo.wav',
      intentLabel: '安静 / 孤独',
      bpm: 100,
      keyLabel: 'C 大调',
      techniques: [
        { id: 'space', name: DEMO.TECHNIQUES.space.name, confidence: 0.8 },
        { id: 'descending', name: DEMO.TECHNIQUES.descending.name, confidence: 0.7 }
      ],
      lowConfidenceBars: [5, 7],
      melodySource: 'model'
    }
  };
}

check('工具注册表：包含 7 个只读工具并拒绝未知工具', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const names = tools.describe().map(function (t) { return t.name; });
  assert.deepStrictEqual(names, [
    'get_current_analysis_context',
    'search_similar_techniques',
    'find_songs_with_technique',
    'search_lessons',
    'get_technique_learning_plan',
    'find_reference_segments_for_inspiration',
    'build_inspiration_transcription_plan'
  ]);
  assert.throws(function () { tools.call('write_project', {}); }, /未知工具/);
});

check('get_current_analysis_context：读取当前检测技法与低置信度小节（只读）', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const ctx = tools.call('get_current_analysis_context', {});
  assert.strictEqual(ctx.readOnly, true);
  assert.strictEqual(ctx.fileName, 'demo.wav');
  assert.strictEqual(ctx.detectedTechniques.length, 2);
  assert.strictEqual(ctx.detectedTechniques[0].name, DEMO.TECHNIQUES.space.name);
  assert.deepStrictEqual(ctx.lowConfidenceBars, [5, 7]);
});

check('search_similar_techniques：按当前技法查同族技法、课程与其他音乐案例', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const res = tools.call('search_similar_techniques', { limit: 6 });
  assert.strictEqual(res.readOnly, true);
  assert.ok(res.seeds.some(function (s) { return s.id === 'space'; }));
  const ids = res.similar.map(function (s) { return s.id; });
  assert.ok(ids.includes('pause'));
  assert.ok(ids.includes('endingSpace'));
  const pause = res.similar.filter(function (s) { return s.id === 'pause'; })[0];
  assert.ok(pause.why && pause.use && pause.relation.indexOf('同族') !== -1);
  assert.ok(pause.lessons.length >= 1 || pause.songCases.length >= 1);
  // 直接按关键词查技法
  const query = tools.call('search_similar_techniques', { query: '借用和弦', limit: 4 });
  assert.ok(query.seeds.some(function (s) { return s.id === 'borrowedChord'; }));
  const borrowed = query.similar.filter(function (s) { return s.id === 'borrowedChord'; })[0];
  assert.ok(borrowed && borrowed.songCases.some(function (c) { return c.id === 'love-song'; }));
});

check('find_songs_with_technique：查询其他音乐案例如借用和弦/留白', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const borrowed = tools.call('find_songs_with_technique', { techniqueIds: ['borrowedChord'] });
  assert.strictEqual(borrowed.readOnly, true);
  assert.ok(borrowed.songs.some(function (s) { return s.id === 'love-song'; }));
  const love = borrowed.songs.filter(function (s) { return s.id === 'love-song'; })[0];
  assert.ok(love.practiceGoal.indexOf('Ab') !== -1);
  assert.ok(love.matchedTechniques.some(function (t) { return t.id === 'borrowedChord'; }));
  const space = tools.call('find_songs_with_technique', { techniqueIds: ['space'], limit: 8 });
  const ids = space.songs.map(function (s) { return s.id; });
  assert.ok(ids.includes('sea-sky'));
  assert.ok(ids.includes('intro-4536251'));
});

check('search_lessons：关键词/技法搜索课程步骤与教学资产', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const byTech = tools.call('search_lessons', { techniqueIds: ['space'], limit: 5 });
  assert.ok(byTech.lessons.some(function (l) { return l.id === 'space-descending'; }));
  const space = byTech.lessons.filter(function (l) { return l.id === 'space-descending'; })[0];
  assert.ok(space.steps.length >= 1 && space.listeningPrompt && space.successCriteria);
  assert.ok(space.asset && space.asset.id);
  const byQuery = tools.call('search_lessons', { query: '借用和弦' });
  assert.ok(byQuery.lessons.some(function (l) { return l.id === 'borrowed'; }));
});

check('get_technique_learning_plan：为技法生成具体可执行学习计划', function () {
  const tools = AgentTools.createAgentTools(makeContext());
  const plan = tools.call('get_technique_learning_plan', { techniqueIds: ['space', 'borrowedChord'], maxTechniques: 2 });
  assert.strictEqual(plan.readOnly, true);
  assert.strictEqual(plan.techniques.length, 2);
  const space = plan.techniques.filter(function (t) { return t.id === 'space'; })[0];
  assert.ok(space.practiceSteps.length >= 1);
  assert.ok(space.successCriteria);
  assert.ok(space.lessons.length >= 1);
  assert.ok(space.lessons[0].steps.length >= 1);
  assert.ok(space.asset && space.asset.id);
  assert.ok(space.songCases.length >= 1);
  const borrowed = plan.techniques.filter(function (t) { return t.id === 'borrowedChord'; })[0];
  assert.ok(borrowed.practiceSteps.join(' ').indexOf('Ab') !== -1);
  // query 解析
  const byQuery = tools.call('get_technique_learning_plan', { query: '教我留白', maxTechniques: 2 });
  assert.ok(byQuery.techniqueIds.includes('space'));
});

check('find_reference_segments_for_inspiration：按灵感/技法检索相关风格参考乐段（只用平台 CC0/示例音频）', function () {
  const ctx = makeContext();
  ctx.analysis.inspirationText = '我想做一首温柔但有前进感的歌，像早上慢慢变亮。';
  const tools = AgentTools.createAgentTools(ctx);
  const res = tools.call('find_reference_segments_for_inspiration', { query: ctx.analysis.inspirationText, limit: 4 });
  assert.strictEqual(res.readOnly, true);
  assert.ok(res.segments.length >= 1);
  assert.ok(res.segments.every(function (s) { return s.audioPath && (s.audioPath.indexOf('assets/') === 0 || s.audioPath.indexOf('samples/') === 0); }));
  assert.ok(res.segments.every(function (s) { return s.license && s.reasons.length >= 1; }));
  const borrowed = tools.call('find_reference_segments_for_inspiration', { query: '借用和弦', limit: 4 });
  assert.ok(borrowed.segments.some(function (s) {
    return s.id === 'motif-borrowed-cmajor-100bpm-4bars' || s.tags.indexOf('borrowed-chord') !== -1;
  }));
});

check('build_inspiration_transcription_plan：灵感 → 参考乐段 + 5 步扒谱学习计划 + 加载动作', function () {
  const ctx = makeContext();
  ctx.analysis.inspirationText = '我想做一首温柔但有前进感的歌，像早上慢慢变亮。';
  ctx.analysis.intentKeys = ['warm'];
  const tools = AgentTools.createAgentTools(ctx);
  const plan = tools.call('build_inspiration_transcription_plan', {
    query: ctx.analysis.inspirationText, techniqueIds: ['warm', 'lift', 'layer'], intentKeys: ['warm'], bars: 8
  });
  assert.strictEqual(plan.readOnly, true);
  assert.ok(plan.primarySegment && plan.primarySegment.audioPath);
  assert.strictEqual(plan.steps.length, 5);
  assert.deepStrictEqual(plan.steps.map(function (s) { return s.stage; }), ['listen', 'replicate', 'compare', 'transfer', 'review']);
  assert.ok(plan.steps[1].detail.indexOf('复刻') !== -1 && plan.steps[1].detail.indexOf('音轨') !== -1);
  assert.ok(plan.steps.every(function (s) { return s.title && s.detail; }));
  assert.ok(plan.linkedLessons && plan.linkedLessons.length >= 1);
  assert.ok(plan.actions.some(function (a) { return a.type === 'load_reference_segment' && a.audioPath === plan.primarySegment.audioPath; }));
  assert.ok(plan.actions.some(function (a) { return a.type === 'open_lesson' && a.lessonId; }));
  assert.ok(plan.cautions.join(' ').indexOf('复刻') !== -1);
  assert.ok(plan.cautions.join(' ').indexOf('CC0') !== -1);
  assert.ok(plan.targetBars >= 4 && plan.targetBars <= 8);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
