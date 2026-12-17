# 技法学习调度 Agent（只读工具调度）

日期：2026-12-16
关联：`prototype/agent-contract.js`、`prototype/agent-tools.js`、`prototype/agent-orchestrator.js`、`scripts/llm_server.py`、`docs/theory/03_backend_contract_draft.md`

## 1. 目标与边界

把平台已有的音频分析、技法库、课程步骤、教学资产和歌曲案例组织成一个**可解释的只读调度 Agent**，让用户能够：

1. 从当前音频/路线检测到的技法出发，查询**其他音乐/案例中相似或可替代的技法**；
2. 拿到**具体可执行的学习计划**：每项技法的含义、对应课程步骤、聆听提示、验收标准、参考片段与教学片段试听；
3. 看清 Agent 的调度过程（调用了哪些只读工具、为什么、结果摘要），而不是只得到一个黑盒结论；
4. **把扒谱放进学习计划**：用户给出灵感/风格描述后，检索相关风格参考乐段（平台原创 CC0 教学乐段与平台案例示例），生成 5 步扒谱复刻学习计划并可直接载入参考乐段、把原声放进音轨实验室开始“听原声→用现有音源/音轨复刻→对比修正”。

**只读边界**：

- LLM 只能选择白名单内的只读工具和参数；不能写工程、改参数、写音符、生成/渲染音频。
- 工具只读查询/组装平台现有数据，结果不代表用户已经完成练习，更不会自动写入工程。
- 任何 LLM 响应（规划与回答）都必须通过 `AgentContract` 校验；未知工具、越权字段、参数非法、遗漏必需工具时自动回退本地规则调度与确定性回答。
- 无 LLM / LLM 未配置时，Agent 仍可用规则调度同一组工具完成相似技法查询与学习计划组装。

## 2. 架构

```
用户问题 + 当前上下文（音频分析摘要 / 路线技法 / 草稿低置信度）
        │
        ▼
AgentOrchestrator（前端编排器，只读）
  ├─ 有 LLM：AgentContract.buildPlanPrompt → /api/llm/chat（服务端注入 Key）
  │           → validatePlanResponse（工具白名单/参数/禁止字段/必需工具）→ 不合格回退规则
  ├─ 无 LLM / 回退：buildRulePlan（按问题意图与当前技法生成只读调用）
  ├─ 本地执行 AgentTools（纯查询，无 DOM）
  │     get_current_analysis_context
  │     search_similar_techniques
  │     find_songs_with_technique
  │     search_lessons
  │     get_technique_learning_plan
  ├─ 有 LLM：AgentContract.buildAnswerPrompt → /api/llm/chat → validateAnswerResponse
  │           失败则回退 composeFallbackAnswer（基于工具结果）
  └─ 返回 {readOnly, source, answerSource, plan, toolResults, answer, errors}
```

**灵感驱动扒谱学习计划**：路线分析页与学习面板都会根据当前路线 `sourceText`（灵感原文）、感受/技法自动生成“扒谱学习计划（按灵感匹配参考乐段）”卡片，列出匹配参考乐段（标题/速度/调性/小节/许可/匹配原因）、围绕技法、5 步计划、关联课程，并提供“试听参考乐段”和“载入参考乐段去音轨实验室扒谱复刻”（载入 `assets/audio/...` 或 `samples/...` 平台合成音频，经本地分析后可在下方练习卡片把原声放进 8 小节实验室音轨，复用音轨实验室用现有音源/音频轨复刻并对比，记录 `transcription_reference_loaded` 事件）。Agent 面板也可通过快捷问题/自然语言查询并展示同一计划。

前端 UI 位于路线规划第 3 步“AI 分析”页面的“技法学习调度 Agent（只读工具调度）”面板：输入问题或点快捷问题 → 显示调度来源（LLM 只读规划 / 规则回退 / 规则只读）、回答、练习步骤、注意事项、引用、相似技法、其他音乐案例、课程步骤与教学资产试听按钮、“查看调度轨迹”明细。事件 `agent_run_started`、`agent_tool_called`、`agent_run_completed`、`agent_run_failed` 记录全过程摘要。

## 3. 工具清单（全部只读）

| 工具 | 作用 | 读取数据 |
| --- | --- | --- |
| `get_current_analysis_context` | 当前上下文摘要：调性/速度/检测技法/低置信度小节 | 当前音频分析或路线技法 |
| `search_similar_techniques` | 由当前技法或关键词查同族/可替换技法 | 技法库、`AudioAnalysis.TECHNIQUE_SIMILAR`、课程映射、歌曲案例 |
| `find_songs_with_technique` | 查询其他音乐/案例中相似技法的用法 | `song-cases-data.js` 文字案例（不含原曲音频） |
| `search_lessons` | 按关键词/技法搜索课程 | 课程标题、目标、步骤、聆听提示、完成标准、教学资产映射 |
| `get_technique_learning_plan` | 为 1–4 个技法组装具体学习计划 | 上述全部 + 参考片段元数据 + 教学资产 |
| `find_reference_segments_for_inspiration` | 按灵感/风格/技法检索相关参考乐段 | 教学资产 manifest（CC0 合成）、歌曲案例示例音频（平台合成）、课程-资产映射 |
| `build_inspiration_transcription_plan` | 灵感 → 参考乐段 + 5 步扒谱复刻学习计划（听原声→用音源/音轨复刻→对比修正→迁移→验收）+ 动作 | 上述全部 + 课程步骤/验收标准 |

## 4. LLM 只读契约

- **调度规划**：要求模型只输出 `{"toolCalls":[{tool,args,reason}],"note"}`；`validatePlanResponse` 校验：
  - 1–4 个调用、工具必须在白名单、args 为普通对象；
  - 递归拒绝 `patch/project/write/apply/renderAudio/generateAudio/midi/delete/...` 等字段；
  - 校验 `techniqueIds` 类型/`query` 类型；
  - `validatePlanIntent` 检查覆盖用户意图：问相似必须含 `search_similar_techniques`，问其他音乐/案例必须含 `find_songs_with_technique`，问具体怎么练/步骤必须含 `get_technique_learning_plan`；否则判定不合格并回退规则调度。
- **学习回答**：要求模型只根据工具结果输出 `{"headline","explanation","practiceSteps","cautions","citations"}`；`validateAnswerResponse` 校验字段长度/步骤条数/引用类型并拒绝越权字段；不合格回退确定性摘要。
- 工具调用结果全部由本地平台数据产生，LLM 不能编造工具结果；回答里要求引用工具结果中的真实名称。

## 5. 后续演进

- 服务端化工具执行（当前工具在浏览器本地读取平台数据；若课程/资产/案例迁到后端，将同一组工具改为服务端执行并复用本契约）。
- 可加入“学习进展”只读工具（从事件日志/课程完成记录查询已练技法），但需保持只读与用户确认。
- 可加入“把推荐的课加入我的学习路线”的显式用户确认动作（单独写操作，不交给 LLM 自动执行）。
