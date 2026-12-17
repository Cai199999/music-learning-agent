/*
 * 技法学习调度 Agent 编排器测试（无依赖、mock LLM）
 * 用法：node prototype/agent-orchestrator-test.js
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
const Orchestrator = require('./agent-orchestrator.js');

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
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
      lowConfidenceBars: [5],
      melodySource: 'model'
    }
  };
}

function makeTools() {
  return AgentTools.createAgentTools(makeContext());
}

async function runChecks() {
  await check('无 LLM：规则调度查询相似技法、歌曲案例和具体学习计划', async function () {
    const tools = makeTools();
    const res = await Orchestrator.run('找其他音乐里类似的技法，并教我具体怎么学', {
      tools: tools,
      context: makeContext(),
      llmAvailable: false
    });
    assert.strictEqual(res.readOnly, true);
    assert.strictEqual(res.source, 'rules');
    assert.strictEqual(res.answerSource, 'fallback');
    assert.strictEqual(res.llmRequested, false);
    const toolsCalled = res.toolResults.map(function (r) { return r.tool; });
    assert.ok(toolsCalled.includes('get_current_analysis_context'));
    assert.ok(toolsCalled.includes('search_similar_techniques'));
    assert.ok(toolsCalled.includes('find_songs_with_technique'));
    assert.ok(toolsCalled.includes('get_technique_learning_plan'));
    assert.ok(res.toolResults.every(function (r) { return r.ok; }));
    assert.ok(res.answer.headline.length > 0);
    assert.ok(res.answer.explanation.indexOf('留白') !== -1);
    assert.ok(res.answer.practiceSteps.length >= 1);
    assert.ok(res.answer.cautions.some(function (c) { return c.indexOf('只读') !== -1; }));
    assert.ok(res.answer.cautions.some(function (c) { return c.indexOf('低置信度') !== -1; }));
    assert.ok(res.toolResults.some(function (r) {
      return r.tool === 'find_songs_with_technique' && r.result.songs.some(function (s) { return s.id === 'intro-4536251'; });
    }));
    assert.ok(JSON.stringify(res).indexOf('"readOnly":true') !== -1);
  });

  await check('有 LLM：LLM 规划工具调用 + LLM 组织回答，均通过只读契约校验', async function () {
    const tools = makeTools();
    const calls = [];
    const planJson = JSON.stringify({
      toolCalls: [
        { tool: 'search_similar_techniques', args: { query: '留白', techniqueIds: ['space'], limit: 3 }, reason: '查相似技法' },
        { tool: 'get_technique_learning_plan', args: { techniqueIds: ['space'], maxTechniques: 1 }, reason: '生成练习步骤' }
      ],
      note: '只读调度'
    });
    const answerJson = JSON.stringify({
      headline: '从留白开始练',
      explanation: '平台里与留白同族的技法有停顿、句尾留白等，可以先做一次减法练习。',
      practiceSteps: ['循环听当前小节，删到每小节 1–2 个音', '对比前后两个版本，写下听到的变化'],
      cautions: ['只读建议，需要你自己听辨确认'],
      citations: [{ type: 'technique', name: '留白' }, { type: 'lesson', name: '留白 + 下行旋律' }]
    });
    const res = await Orchestrator.run('帮我找相似技法并具体教我', {
      tools: tools,
      context: makeContext(),
      llmAvailable: true,
      callLlm: async function (prompt, meta) {
        calls.push({ stage: meta.stage, system: prompt.system, user: prompt.user });
        return meta.stage === 'plan' ? planJson : answerJson;
      }
    });
    assert.strictEqual(res.source, 'llm');
    assert.strictEqual(res.answerSource, 'llm');
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[0].stage, 'plan');
    assert.strictEqual(calls[1].stage, 'answer');
    assert.strictEqual(res.plan.toolCalls.length, 2);
    assert.strictEqual(res.toolResults.length, 2);
    assert.ok(res.toolResults.every(function (r) { return r.ok; }));
    assert.strictEqual(res.answer.headline, '从留白开始练');
    assert.deepStrictEqual(res.errors, []);
  });

  await check('LLM 规划越权/未知工具：拒绝并回退规则调度，仍能完成学习计划', async function () {
    const tools = makeTools();
    const res = await Orchestrator.run('找相似技法并教我练习', {
      tools: tools,
      context: makeContext(),
      llmAvailable: true,
      callLlm: async function (prompt, meta) {
        if (meta.stage === 'plan') {
          return JSON.stringify({
            toolCalls: [{ tool: 'write_project', args: { patch: { tempo: 120 } } }]
          });
        }
        throw new Error('不应调用回答阶段');
      }
    });
    assert.strictEqual(res.source, 'fallback');
    assert.strictEqual(res.answerSource, 'fallback');
    assert.ok(res.errors.some(function (e) { return e.indexOf('plan_invalid') === 0; }));
    const called = res.toolResults.map(function (r) { return r.tool; });
    assert.ok(called.includes('search_similar_techniques'));
    assert.ok(called.includes('get_technique_learning_plan'));
    assert.ok(res.answer.practiceSteps.length >= 1);
  });

  await check('LLM 规划遗漏必需工具（问怎么练却没选学习计划）：判定不合格并回退规则调度', async function () {
    const tools = makeTools();
    const res = await Orchestrator.run('具体教我怎么练这个技法', {
      tools: tools,
      context: makeContext(),
      llmAvailable: true,
      callLlm: async function (prompt, meta) {
        if (meta.stage === 'plan') {
          return JSON.stringify({ toolCalls: [{ tool: 'get_current_analysis_context', args: {} }] });
        }
        throw new Error('不应调用回答阶段');
      }
    });
    assert.strictEqual(res.source, 'fallback');
    assert.ok(res.errors.some(function (e) { return e.indexOf('plan_missing_tool') === 0; }));
    assert.ok(res.toolResults.some(function (r) { return r.tool === 'get_technique_learning_plan' && r.ok; }));
  });

  await check('LLM 回答校验失败：保留 LLM 工具结果，回答回退确定性摘要', async function () {
    const tools = makeTools();
    const res = await Orchestrator.run('教我留白怎么练', {
      tools: tools,
      context: makeContext(),
      llmAvailable: true,
      callLlm: async function (prompt, meta) {
        if (meta.stage === 'plan') {
          return JSON.stringify({ toolCalls: [{ tool: 'get_technique_learning_plan', args: { techniqueIds: ['space'], maxTechniques: 1 } }] });
        }
        return JSON.stringify({ headline: 'x', explanation: 'y', practiceSteps: [], projectPatch: { tempo: 120 } });
      }
    });
    assert.strictEqual(res.source, 'llm');
    assert.strictEqual(res.answerSource, 'fallback');
    assert.ok(res.errors.some(function (e) { return e.indexOf('answer_invalid') === 0; }));
    assert.ok(res.answer.practiceSteps.length >= 1);
    assert.ok(res.answer.explanation.indexOf('留白') !== -1);
  });

  await check('规则调度：仅按关键词查“借用和弦”时命中 Love Song 案例与课程', async function () {
    const tools = makeTools();
    const res = await Orchestrator.run('哪些其他歌用了借用和弦？怎么练', {
      tools: tools,
      context: makeContext(),
      llmAvailable: false
    });
    assert.strictEqual(res.source, 'rules');
    const songResult = res.toolResults.filter(function (r) { return r.tool === 'find_songs_with_technique'; })[0];
    assert.ok(songResult && songResult.ok);
    assert.ok(songResult.result.songs.some(function (s) { return s.id === 'love-song'; }));
    assert.ok(res.answer.citations.some(function (c) { return c.name.indexOf('Love Song') !== -1; }));
    assert.ok(res.answer.practiceSteps.join(' ').indexOf('Ab') !== -1 || res.answer.practiceSteps.length >= 1);
  });

  await check('规则调度：灵感 → 检索相关风格参考乐段并安排扒谱学习计划', async function () {
    const ctx = makeContext();
    ctx.analysis.inspirationText = '我想做一首温柔但有前进感的歌，像早上慢慢变亮。';
    ctx.analysis.intentKeys = ['warm'];
    const tools = AgentTools.createAgentTools(ctx);
    const res = await Orchestrator.run('我的灵感是温柔但有前进感的歌，帮我查询相关风格的音乐乐段并安排扒谱学习计划', {
      tools: tools, context: ctx, llmAvailable: false
    });
    assert.strictEqual(res.source, 'rules');
    const toolsCalled = res.toolResults.map(function (r) { return r.tool; });
    assert.ok(toolsCalled.includes('find_reference_segments_for_inspiration'));
    assert.ok(toolsCalled.includes('build_inspiration_transcription_plan'));
    const planResult = res.toolResults.filter(function (r) { return r.tool === 'build_inspiration_transcription_plan'; })[0];
    assert.ok(planResult && planResult.ok && planResult.result.steps.length === 5);
    assert.ok(planResult.result.primarySegment && planResult.result.primarySegment.audioPath);
    assert.strictEqual(res.answer.headline, '按灵感安排的扒谱学习计划');
    assert.ok(res.answer.explanation.indexOf('参考乐段') !== -1);
    assert.ok(res.answer.practiceSteps.some(function (s) { return s.indexOf('复刻') !== -1 || s.indexOf('听原声') !== -1; }));
    assert.ok(res.answer.cautions.some(function (c) { return c.indexOf('CC0') !== -1; }));
    assert.ok(res.answer.citations.some(function (c) { return c.type === 'asset'; }));
    assert.ok(res.answer.citations.some(function (c) { return c.type === 'lesson'; }));
  });

  await check('LLM 规划遗漏扒谱计划工具：判定不合格并回退规则安排扒谱学习计划', async function () {
    const ctx = makeContext();
    ctx.analysis.inspirationText = '我的灵感是安静的下行旋律';
    const tools = AgentTools.createAgentTools(ctx);
    const res = await Orchestrator.run('根据我的灵感安排扒谱学习计划', {
      tools: tools, context: ctx, llmAvailable: true,
      callLlm: async function (prompt, meta) {
        if (meta.stage === 'plan') {
          return JSON.stringify({ toolCalls: [{ tool: 'get_current_analysis_context', args: {} }] });
        }
        throw new Error('不应调用回答阶段');
      }
    });
    assert.strictEqual(res.source, 'fallback');
    assert.ok(res.errors.some(function (e) { return e.indexOf('plan_missing_tool') === 0 && e.indexOf('build_inspiration_transcription_plan') !== -1; }));
    assert.ok(res.toolResults.some(function (r) { return r.tool === 'build_inspiration_transcription_plan' && r.ok; }));
  });

  await check('空问题返回错误且不调用工具', async function () {
    let called = false;
    const tools = makeTools();
    const wrapped = Object.assign({}, tools, { call: function () { called = true; return tools.call.apply(null, arguments); } });
    const res = await Orchestrator.run('   ', { tools: wrapped, context: makeContext(), llmAvailable: false });
    assert.strictEqual(called, false);
    assert.ok(res.errors.includes('问题为空'));
    assert.strictEqual(res.toolResults.length, 0);
  });

  console.log('\n共 ' + passed + ' 项通过');
  if (process.exitCode) process.exit(1);
}

runChecks().catch(function (err) {
  console.error(err.stack || err.message);
  process.exit(1);
});
