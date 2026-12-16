/*
 * 技法学习调度 Agent 只读契约测试（无依赖）
 * 用法：node prototype/agent-contract-test.js
 */
'use strict';

const assert = require('assert');
const Contract = require('./agent-contract.js');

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

const TOOLS = [
  { name: 'get_current_analysis_context', description: '读取当前上下文', args: {} },
  { name: 'search_similar_techniques', description: '查相似技法', args: { query: '关键词', techniqueIds: '技法 id 数组', limit: '数量' } },
  { name: 'get_technique_learning_plan', description: '学习计划', args: { techniqueIds: '技法 id 数组', maxTechniques: '数量' } }
];

check('调度提示词：包含只读限制、工具清单、上下文与 JSON 格式', function () {
  const prompt = Contract.buildPlanPrompt({
    query: '找相似的技法并教我怎么练',
    contextSummary: '当前检测到：留白、下行旋律',
    tools: TOOLS
  });
  assert.ok(prompt.system.indexOf('只读') !== -1);
  assert.ok(prompt.system.indexOf('不能修改工程') !== -1);
  assert.ok(prompt.system.indexOf('search_similar_techniques') !== -1);
  assert.ok(prompt.system.indexOf('当前检测到：留白、下行旋律') !== -1);
  assert.ok(prompt.system.indexOf('toolCalls') !== -1);
  assert.strictEqual(prompt.user, '找相似的技法并教我怎么练');
});

check('调度响应校验：接受合法 JSON / code fence 并归一化参数', function () {
  const content = '```json\n{"toolCalls":[{"tool":"search_similar_techniques","args":{"query":"留白","techniqueIds":["space"],"limit":3},"reason":"查相似技法"},{"tool":"get_technique_learning_plan","args":{"techniqueIds":["space"],"maxTechniques":2}}],"note":"只读调度"}\n```';
  const res = Contract.validatePlanResponse(content, { tools: TOOLS });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.value.toolCalls.length, 2);
  assert.deepStrictEqual(res.value.toolCalls[0].args, { query: '留白', techniqueIds: ['space'], limit: 3 });
  assert.strictEqual(res.value.toolCalls[0].reason, '查相似技法');
  assert.strictEqual(res.value.note, '只读调度');
});

check('调度响应校验：未知工具、越权字段、过多调用、非法参数均拒绝', function () {
  assert.strictEqual(Contract.validatePlanResponse('not json', { tools: TOOLS }).ok, false);
  assert.strictEqual(Contract.validatePlanResponse('{"toolCalls":[]}', { tools: TOOLS }).ok, false);
  const unknown = Contract.validatePlanResponse('{"toolCalls":[{"tool":"write_project","args":{}}]}', { tools: TOOLS });
  assert.strictEqual(unknown.ok, false);
  assert.ok(unknown.errors.join(' ').indexOf('未知工具') !== -1);
  const forbiddenTop = Contract.validatePlanResponse('{"toolCalls":[{"tool":"get_current_analysis_context","args":{}}],"patch":{"tempo":120}}', { tools: TOOLS });
  assert.strictEqual(forbiddenTop.ok, false);
  assert.ok(forbiddenTop.errors[0].indexOf('禁止') !== -1);
  const forbiddenArg = Contract.validatePlanResponse('{"toolCalls":[{"tool":"search_similar_techniques","args":{"write":true}}]}', { tools: TOOLS });
  assert.strictEqual(forbiddenArg.ok, false);
  const tooMany = Contract.validatePlanResponse(JSON.stringify({
    toolCalls: [
      { tool: 'get_current_analysis_context' }, { tool: 'get_current_analysis_context' },
      { tool: 'get_current_analysis_context' }, { tool: 'get_current_analysis_context' },
      { tool: 'get_current_analysis_context' }
    ]
  }), { tools: TOOLS });
  assert.strictEqual(tooMany.ok, false);
  const badArgs = Contract.validatePlanResponse('{"toolCalls":[{"tool":"search_similar_techniques","args":{"techniqueIds":"space"}}]}', { tools: TOOLS });
  assert.strictEqual(badArgs.ok, false);
  const unknownFieldsIgnored = Contract.validatePlanResponse('{"toolCalls":[{"tool":"get_current_analysis_context","args":{}}],"renderAudio":"x"}', { tools: TOOLS });
  assert.strictEqual(unknownFieldsIgnored.ok, false);
});

check('回答提示词与响应校验：只接受规范化学习回答，拒绝写操作/空步骤', function () {
  const prompt = Contract.buildAnswerPrompt({
    query: '怎么练留白？',
    contextSummary: '检测到：留白',
    toolResults: [{ tool: 'get_technique_learning_plan', ok: true, result: { readOnly: true, techniques: [] } }]
  });
  assert.ok(prompt.system.indexOf('只读工具结果') !== -1);
  assert.ok(prompt.system.indexOf('不要声称已经修改工程') !== -1);
  assert.ok(prompt.user.indexOf('get_technique_learning_plan') !== -1);

  const valid = Contract.validateAnswerResponse('```json\n{"headline":"留白怎么练","explanation":"先删音符留出呼吸。","practiceSteps":["每小节只留 1-2 个音","对比听前后差别"],"cautions":["这只是只读建议"],"citations":[{"type":"lesson","name":"留白与下行旋律"},{"type":"technique","name":"留白"}]}\n```');
  assert.strictEqual(valid.ok, true);
  assert.strictEqual(valid.value.headline, '留白怎么练');
  assert.strictEqual(valid.value.practiceSteps.length, 2);
  assert.strictEqual(valid.value.cautions[0], '这只是只读建议');
  assert.deepStrictEqual(valid.value.citations[0], { type: 'lesson', name: '留白与下行旋律' });

  assert.strictEqual(Contract.validateAnswerResponse('{"headline":"x","explanation":"y","practiceSteps":[]}').ok, false);
  assert.strictEqual(Contract.validateAnswerResponse('{"headline":"x","explanation":"y","practiceSteps":["a"],"projectPatch":{}}').ok, false);
  assert.strictEqual(Contract.validateAnswerResponse('{"headline":"","explanation":"y","practiceSteps":["a"]}').ok, false);
  assert.strictEqual(Contract.validateAnswerResponse('{"headline":"x","explanation":"y","practiceSteps":["a"],"cautions":"bad"}').ok, false);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
