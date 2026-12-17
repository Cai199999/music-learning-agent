# 最小后端契约与数据模型草案（Phase 3 预热，尚未实现）

> 日期：2026-12-15
> 状态：草案（用于冻结契约与评审，不代表已开始后端开发）
> 触发条件：Phase 1 用户测试 v0 通过；Phase 2 评估集/内容 v1 起步完成后再启动。
> 相关代码：`prototype/llm-contract.js`、`prototype/demo.js`（事件日志 v2）、`prototype/demo-data.js`、`prototype/assessment.js`。

## 0. 设计原则

1. **AI 只读**：服务端可以做 LLM/音频分析，但响应只能是候选/证据/建议；任何写音符、写工程、生成音频字段一律由 `LLMContract` 拒绝（见 `prototype/llm-contract.js`）。
2. **用户确认才落库**：路线确认、版本保存、展示作品、调外音吸附等变更都走用户显式请求。
3. **事件可追溯**：客户端事件 v2（`seq/sessionId/view/routeId/lessonId/projectId/input/output`）直接映射后端事件表，客户端 `event.id` 幂等。
4. **内容先静态、后 CMS**：课程/技法/案例 v1 仍以仓库内版本化 JSON 提供；数据库只存用户数据。避免过早建 CMS。
5. **隐私最小化**：默认只存事件摘要与作品；原始音频默认不上传；若启用云端音频分析，需单独同意、保留期与删除能力。
6. **资源隔离**：按 `~/Workspace/RESOURCES.md` 登记独立 MySQL 库、Redis 前缀、MinIO bucket 与端口；不修改共享中间件。

## 1. 核心实体（最小表草案）

> 通用字段：`id`、`created_at`、`updated_at`；用户数据全部带 `user_id` 做对象级权限。

| 表 | 关键字段 | 说明 |
|---|---|---|
| `users` | id, status, display_name?, created_at | 游客升级/正式账号 |
| `auth_sessions` | id, user_id, token_hash, expires_at, revoked_at | 会话/JWT |
| `routes` | id, user_id, mode(express/make/inspiration/audio/case), title, intent_label, intent_key, selected_intents JSON, candidates JSON, axes JSON, keywords JSON, source_text, audio_summary JSON?, case_summary JSON?, level, target, summary, created_at | 与当前 `route` 对齐；`audio/case` 只存摘要，不存原始音频 |
| `route_lesson_progress` | route_id, lesson_id, status(active/completed), completed_at | 路线课程进度 |
| `projects` | id, user_id, route_id?, title, bars=8, tempo, key, source, schema_version, revision, tracks JSON, effects JSON, updated_at | 工程当前状态；`revision` 做乐观锁 |
| `project_versions` | id, project_id, user_id, note, snapshot JSON, created_at | 版本快照（全量 JSON，便于恢复/对比） |
| `project_showcases` | id, user_id, project_id, project_title, version_id?, version_note, creation_note, snapshot JSON, created_at | 展示作品冻结快照 |
| `works` | id, user_id, route_id?, route_title, lesson_id, lesson_title, practice JSON, created_at | 草稿（当前 `state.works`） |
| `feedback` | id, user_id, route_id?, lesson_id, lesson_title, level, message, created_at | AI 教练/检查反馈 |
| `events` | event_id (client id, unique), user_id?, session_id, seq, name, ts, received_at, view, route_id?, lesson_id?, project_id?, input JSON?, output JSON?, payload JSON? | 过程日志 v2；客户端批量上报、幂等 |
| `assessment_self_reports` | id, user_id, responses JSON, dims JSON, overall, lowest_dim, suggestion, created_at | 起点/复测自评 |
| `assessment_rubrics` | id, user_id, project_id, version_id?, scores JSON, average, note, created_at | CAT 式作品自评 |
| `assessment_hum_tests` | id, user_id, matched, expected_count, note_match_rate, mean_abs_cents, score, extracted JSON?, created_at | 哼唱小测结果（不默认存原始录音） |
| `assessment_tap_tests` | id, user_id, bpm, beats, taps, mean_offset_ms, mean_abs_offset_ms, std_ms, cv, score, offsets_ms JSON, created_at | 8 拍拍击结果 |
| `audio_assets`（可选） | id, user_id, object_key, mime, size_bytes, duration_sec, sha256, consent_id, expires_at | 仅在用户同意上传音频分析时启用 |
| `consents` | id, user_id, scope（audio_rights/training_use）, policy_version, granted_at, revoked_at, source, created_at | 录音/上传版权授权确认与可选模型训练用途同意；`training_use` 默认关闭、可撤回；仅当当前有效 `training_use` 同意时才允许将去标识化扒谱结果纳入训练数据集，并需支持撤回后排除/删除（详见 `docs/theory/07_training_data_governance.md`） |

内容（课程/技法/片段/案例/评估题目）v1 不放数据库，随前端版本发布（静态 JSON），避免 CMS 与双份真相。

## 2. 最小 API 草案

### 2.1 认证与会话
- `POST /v1/auth/guest` → 创建匿名用户 + 会话（可选绑定设备本地 sessionId）
- `POST /v1/auth/login` → 账号登录
- `GET /v1/me`
- `DELETE /v1/me/data` → 删除/导出个人数据
- 游客数据迁移：登录时 `POST /v1/auth/merge-guest`（携带 guest token）

### 2.2 路线与分析
- `POST /v1/routes/preview`
  - 输入：`{ mode, text, level, target, selectedIntents?, audioSummary?, caseId? }`
  - 输出：与 `DEMO.buildRoute` 对齐的只读预览（不落库）；若启用 LLM，内部调用 `LLMContract.validateIntentResponse`，失败回退规则分类
- `POST /v1/routes` → 用户确认后保存路线（写入 `routes` + 初始 lesson progress）
- `PATCH /v1/routes/:id` → 调整感受（对应 `DEMO.adjustRoute`，保留进度）
- `GET /v1/routes/:id`
- `POST /v1/audio/analyze`（可选，feature flag）
  - 输入：上传音频或对象存储 key + 同意记录；输出任务 id；`GET /v1/audio/analyze/:jobId` 返回与 `audio-analysis.js` 结构一致的结果
  - 默认方案仍为浏览器本地分析，不上传音频

### 2.3 学习进度与工程
- `PATCH /v1/progress/lessons/:lessonId` → `{ routeId?, status: active|completed }`
- `GET/POST /v1/projects`
- `GET/PATCH /v1/projects/:id`（PATCH 携带 `revision`，冲突返回 409 + 最新 revision）
- `POST /v1/projects/:id/versions` → 保存版本（只增不改）
- `POST /v1/projects/:id/restore` → `{ versionId }`
- `POST /v1/projects/:id/checks`（如检查规则放服务端/LLM 化）
  - 输出只读：`{ level, message, issues, microTheories }`；**不返回工程修改**
- `POST /v1/projects/import/midi`、`POST /v1/projects/import/json`（或客户端解析后提交规范化 JSON → 服务端校验 schema）
- 导出 MIDI/JSON 可继续客户端生成

### 2.4 事件（过程日志）
- `POST /v1/events/batch`
  - 请求：`{ schemaVersion: 2, sessionId, events: [...] }`，单批 ≤100 条
  - 幂等：按 `events.event_id` 唯一键 upsert/ignore；响应返回已接收 id 列表
  - 失败策略：客户端保留未上报事件，下次重试；不得因上报失败阻断主流程
- `GET /v1/events?from&to&name&routeId&projectId&limit&cursor`
- `GET /v1/events/export` → 导出当前用户事件 JSON（脱敏、可删除）

### 2.5 形成性评估与展示
- `POST /v1/assessments/self-reports`
- `POST /v1/assessments/rubrics`
- `POST /v1/assessments/hum-tests`
- `POST /v1/assessments/tap-tests`
- `GET /v1/assessments/summary` → 最新雷达分、历史趋势、下一步建议
- `POST /v1/showcases`、`GET /v1/showcases/:id`（默认私有；分享需显式开关）

## 3. 事件契约映射（当前 v2 → 后端表）

当前客户端事件（`logEvent`，见 `prototype/demo.js`）示例：

```json
{
  "id": "evt-...",
  "seq": 12,
  "sessionId": "sess-...",
  "name": "project_checked",
  "ts": "2026-12-15T...",
  "view": "learn",
  "routeId": "route-...",
  "lessonId": "motif",
  "projectId": "project-...",
  "input": { "tempo": 100, "key": "C major", "melodyCount": 17, "chords": [], "bass": [] },
  "output": { "level": "warn", "message": "...", "issues": ["wideRange"] }
}
```

后端只追加 `user_id`、`received_at`；`input/output` 以 JSON 列存储；按 `event_id` 幂等。`events` 用于漏斗/过程指标（首次落笔、完成时间、修改轮次、检查后修改率、留存等），不存音频原文。

## 4. 只读 AI 契约（LLM）

当前已实现且通过测试：`prototype/llm-contract.js` + `llm-contract-test.js`

- `buildIntentPrompt(input, { intents, techniques })`：生成只读系统提示 + JSON schema（多候选、6 表达轴、总结、技法 id）。
- `validateIntentResponse(raw, options)`：
  - 支持 code fence 包裹 JSON；
  - 强制 2–4 个候选并归一化分数合计 100；
  - 未知 intent 拒绝；技法过滤到允许集合；轴夹取 [-1,1]；
  - 任何 `writeMidi/writeNotes/apply/renderAudio/audio/midi/melody/notes/projectPatch` 等字段直接拒绝。
- `toRouteInput(value, baseInput)`：转为 `DEMO.buildRoute` 输入，不包含任何工程写入字段。
- 回退：任何校验失败 → 调用现有规则分类（`DEMO.classify` / `buildRoute`）。
- 服务端实现 LLM 时必须在返回前走同一校验逻辑；不能用提示词代替验证。
- **运行时接入（2026-12-16）**：`scripts/llm_server.py`（Python 标准库）同时提供静态原型与两个接口：`GET /api/llm/health`（返回是否配置 Key/模型，不泄露 Key）与 `POST /api/llm/chat`（服务端读取 `.env` 的 `DEEPSEEK_API_KEY`/`LLM_API_KEY`，固定 `LLM_ENDPOINT`/`LLM_MODEL` 后转发 OpenAI 兼容 Chat Completions，禁止客户端覆盖模型/Key）。浏览器端 `demo.html` 加载 `llm-contract.js` + `llm-client.js`：文字入口点击分析时调用 `/api/llm/chat`，响应必须通过 `validateIntentResponse` 才进入路线（2–4 候选、技法过滤到允许集合、拒绝只写字段），否则回退规则 `DEMO.buildRoute`；`route.ai.source` 记录 `llm|fallback|rules|error`，写入 `llm_analysis_run` 与 `route_generated` 事件。其他音频/歌词/混音/母带检查仍为本地规则/启发式，不调用 LLM。

### 4.1 本机只读音频模型契约（Basic Pitch ONNX，2026-12-16）

- 服务端（`scripts/llm_server.py`，标准库）新增两个本机接口：
  - `GET /api/audio/health`：返回 `{ok, available, engine, model, onnxruntime, reason, readOnly}`；worker 缺失、模型缺失或依赖未安装时 `available=false`，不报错不泄露内部路径。
  - `POST /api/audio/analyze`：请求体为单声道 PCM16 WAV（≤16MB，前端重采样到 22050Hz、最多 60 秒）；服务端通过 stdin 转交 `scripts/audio_model_worker.py`（`.venv` 中 numpy + onnxruntime，模型 `scripts/audio_model/nmp.onnx`），只返回只读复音音符事件 `{start,dur,midi,confidence}` 与纯 numpy 节拍/强拍跟踪 `beatTracking{engine:'numpy-beat-dp-v1',bpm,confidence,beats,downbeats,beatCount,downbeatCount,timeSignature:'4/4',downbeatConfidence,reason}`；音频仅在内存中处理、不落盘、不写日志内容、不保存原始音频。
- 只读契约与校验：`prototype/audio-model-client.js` 拒绝包含 `patch/project/write/apply/audioUrl/generatedAudio/midiFile/wav` 等写工程/生成音频字段的响应，校验 `readOnly=true` 与音符范围；服务端也会过滤越界音符。
- 回退：未连接/依赖未安装/请求失败/响应非法时，前端自动使用浏览器本地 DSP 单音旋律，不阻塞音频分析；`/api/audio/health` 不可用不记录失败事件，实际调用失败记录 `audio_model_failed`。
- 与扒谱衔接：`transcription-model.js` 在 `analysis.modelTranscription.notes` 可用时用 `extractTopLineNotes` 提取复音顶线作为单音旋律来源（仍只写入一条旋律轨，不自动写多轨总谱），否则回退 DSP；草稿记录 `melodySource`、`melodyEngine`、`polyphonicNoteCount` 与 `beatTracking` 摘要；速度按 手动覆盖 > DSP BPM（置信度更高时） > 模型节拍 BPM（`bpm.provider='model_beat'`，置信度 <0.35 时提示手动确认） > 默认 72 BPM 选择；和弦/调性仍来自本地 DSP，需人工确认。事件 `audio_model_analyzed`（analysis，input 含 engine/model/durationSec，output 含 noteCount/notesTruncated/前 32 个音符/beatTracking 摘要）与 `audio_model_failed` 可追溯。
- 环境变量：`AUDIO_MODEL_PYTHON`、`AUDIO_MODEL_PATH`、`AUDIO_MODEL_TIMEOUT_MS`；依赖见 `scripts/requirements-audio-model.txt`，模型许可 Apache-2.0 见 `scripts/audio_model/`。

### 4.2 技法学习调度 Agent 契约（只读工具调度，2026-12-16）

- 编排：`prototype/agent-orchestrator.js` 按“问题 + 当前上下文 → 规划工具调用 → 本地执行只读工具 → 组织回答”运行；有 LLM 时两次调用现有 `/api/llm/chat`（服务端固定模型/Key 注入、不新增接口），无 LLM 或校验失败时回退本地规则调度与确定性回答。
- 工具白名单（`prototype/agent-tools.js`，纯只读，共 7 个）：`get_current_analysis_context`、`search_similar_techniques`、`find_songs_with_technique`、`search_lessons`、`get_technique_learning_plan`、`find_reference_segments_for_inspiration`（按灵感/风格/技法检索平台 CC0 教学乐段与案例示例）、`build_inspiration_transcription_plan`（灵感→参考乐段+听原声/用音源复刻/对比修正/迁移/验收 5 步计划）；读取平台技法库/`AudioAnalysis.TECHNIQUE_SIMILAR`/课程步骤/教学资产/歌曲文字案例/当前分析摘要，不写工程、不改参数、不生成音频。
- 契约（`prototype/agent-contract.js`）：规划响应 `{toolCalls:[{tool,args,reason}],note}` 必须通过工具白名单、1–4 调用、参数类型、递归禁止字段（`patch/project/write/apply/renderAudio/generateAudio/...`）与必需工具检查（相似→`search_similar_techniques`，其他音乐/案例→`find_songs_with_technique`，怎么练/步骤→`get_technique_learning_plan`，灵感/风格乐段/扒谱学习计划→`build_inspiration_transcription_plan`）；回答响应 `{headline,explanation,practiceSteps,cautions,citations}` 同样校验并拒绝越权字段。
- 扒谱学习计划：路线分析页/学习面板渲染“按灵感匹配参考乐段”卡片，参考乐段仅来自平台原创合成 CC0 资产与平台案例示例音频；点击载入复用 `loadSampleAudio` 进入本地分析；随后可“把原声放进音轨实验室”保存为本地音频轨（`audio_track_imported` 带 `context='transcription_practice'`）开始听原声→用现有音源/音轨复刻→对比，事件 `transcription_reference_loaded`（analysis，input 含 audioPath/title/segmentId，output 含 source）、`transcription_practice_played` 与 `transcription_practice_compared`（lesson，input 含 projectId/mode/referenceTrackId，output 含复刻素材计数）。
- 事件：`agent_run_started`（analysis，input 含 query/llmAvailable/techniqueIds）、`agent_tool_called`（input 含 tool/args，output 含 ok/result summary）、`agent_run_completed`（output 含 source/answerSource/tools/errors/headline）、`agent_run_failed`（output 含 error）；事件只存摘要，不存原始音频/完整长文本。
- 隐私与边界：工具结果来自本机平台数据；LLM 只看到上下文摘要与只读工具结果，不需要、也不应上传原始音频；所有建议需用户自己动手确认，详见 `docs/theory/08_skill_agent_orchestration.md`。

### 4.3 系统学习路径 / 复习与测验契约（2026-12-16）

- 纯逻辑模型 `prototype/learning-model.js`：五阶段 15 技能 / 38 检查项、四步学习协议、复习队列与阶段测评；证据只读自课程完成、工程状态与事件。
- 本地状态新增 `state.learning`（需随用户数据导出/备份）：
  - `reviewRecords[skillId] = {reps, ease, intervalDays, lastReviewedAt, nextDueAt, lastOutcome, lapses}`：间隔复习记录（SM-2-lite：记住了间隔按 1/3/7/14/30 天递增且受 ease 影响，模糊/忘记回到 1 天）
  - `quizResults[questionId] = {attempts, lastAnswerIndex, lastCorrect, wrongCount, lastAnsweredAt}`：随堂测验结果与错题回顾（当前 30 题五阶段题库（15 个技能每个 ≥2 题））
  - `validationPapers.pretest/posttest = {answers:{questionId: answerIndex}, startedAt, submittedAt}`：前测/后测固定 30 题独立卷，与随堂测验分开保存；共用同一套 30 题题库、固定顺序，需答完 30 题后交卷，交卷后 `submittedAt` 锁定答案不可再改；前测与后测各自独立记录
- 事件补充：`learning_next_action_opened`（lesson，从学习路径/复习/测评打开课程或实验区，input 含 skillId/view/lessonId/selector/source）、`learning_stage_assessed`（assessment，阶段通关测评，output 含 passed/score/missing）、`learning_review_rated`（lesson，记录复习评分，output 含 reps/intervalDays/nextDueAt/ease/lapses）、`learning_quiz_answered`（assessment，input 含 questionId/skillId/stage/answerIndex/selectedOption，output 含 correct/attempts/wrongCount）、`learning_validation_answered`（assessment，前测/后测独立卷作答，input 含 paperId/questionId/skillId/stage/answerIndex/selectedOption，output 含 answeredCount/totalQuestions，不记录对错）、`learning_validation_submitted`（assessment，独立卷交卷，input 含 paperId，output 含 answered/correct/wrong/accuracyPercent/submittedAt）、`learning_report_exported`（io，学习效果报告导出，output 含 fileName/eventCount/mastered/workStagesAchieved/validationPretestSubmitted/validationPosttestSubmitted）。学习效果报告结构（`learning-model.buildLearningReport`，schemaVersion 2）包含 overview/mastery/assessments/workStages/quiz/validation/review/projects/activity/evidenceNotes：`quiz` 仍为随堂测验，`validation` 为前测/后测独立卷汇总（submitted/startedAt/submittedAt/answered/unanswered/correct/wrong/accuracyPercent/answeredPercent/byStage/bySkill；两卷都交卷后才附 `items` 逐题结果与 `comparison` 前后测对比，避免提前泄露），可用于 Phase 5 用户研究。事件只存摘要，不存音频/原始长文本。
- 听辨小测：个人中心可清空 `assessment.earTest` 累计/上一题记录，事件 `ear_test_cleared`（assessment，input 含 previousAttempts/previousCorrect，output 含 attempts/correct）；不删除历史事件日志中的答题事件。
- 当前版本关闭 AI 扒谱：分析界面不展示复音音符/单音旋律/和弦估计与和弦排列，路线摘要与导出报告不包含 `chordProgression`/`melody`/`modelTranscription`，音频路线工程不再自动预填和弦/旋律（仅保留速度/调性/表达轴起点）；本地音频模型代码保留待后续多音轨扒谱能力接入。
- 原声音轨持久化：规划页上传/录制/示例原声分析时写入本机 IndexedDB，`planner.audioBlobKey` 与音频路线 `route.audio.blobKey` 保存引用；进入对应学习页时自动恢复为工程独立 `referenceAudio`（`audio_track_imported` 的 `input.context='planner_audio'`，output 含 `referenceAudioId`），刷新后仍从 IndexedDB 读取，原始音频二进制不上传、不写入 localStorage。学习页音轨实验室始终可见，不受课程聚焦折叠。
- 原声轨与自定义音轨分离：工程 `referenceAudio`（单条，id=`reference-audio`，含 `name/fileName/blobKey/durationSec/sourceDurationSec` 等）只用于上方“原声轨”播放与原声/复刻对比，不进入 `audioTracks`、调音台混音、工程小节标签或成品输出；下方音轨实验室只展示用户自定义音频轨（`audioTracks`）与软音源轨（`synthTracks`）。旧数据中名为 `原声参考 · ` 的音频轨在加载时迁移到 `referenceAudio` 并清理混音/乐段残留通道；隔离播放副本在 `reference`/`both` 模式下临时把 `referenceAudio` 注入副本的 `audioTracks` 与混音通道，不改原工程。
- 所有学习路径/测评动作只读判定或以用户点击写入本地状态，不自动修改工程/音频。

## 5. 同步、冲突与迁移

- 本地优先：原型阶段 localStorage 是主存储；接入后端后采用“本地草稿 + 后台同步”。
- 工程冲突：`projects.revision` 乐观锁；PATCH 冲突返回 409（最新工程 + 本地差异），由用户选择保留本地/远端或另存版本。
- 版本/展示快照不可变，冲突风险低。
- 游客升级：本地状态（routes/projects/versions/events/assessment/showcase）按 `localId` 迁移；重复导入需幂等。
- 当前 localStorage schema 需带 `schemaVersion` 字段，迁移逻辑在客户端执行；后端拒绝不兼容字段并返回明确错误。

## 6. 隐私、安全与合规

- 认证：JWT/会话 token，对象级权限（用户只能访问自己的 route/project/version/event/assessment）。
- 数据最小化：事件只存行为摘要；音频默认本地，若上传音频/录音需单独同意与保留期；本机只读音频模型服务（Basic Pitch ONNX）只在 127.0.0.1 内存中处理、不落盘、不上传云端，事件只记录音符摘要（≤32 个），不存音频二进制。
- 模型训练用途：与“使用功能”的版权/授权确认分离为独立 `training_use` scope，默认关闭、可撤回；仅使用去标识化扒谱结果（调性/BPM/和弦/旋律/置信度），默认不含原始音频、歌词原文、个人信息；训练数据集导出需附带 `consentId/policyVersion` 与撤回过滤逻辑（详见 `docs/theory/07_training_data_governance.md`）。
- 删除与导出：提供账号数据导出和删除；展示作品分享需显式开启。
- 未成年人：默认不面向未成年人开放上传/分享；如开放需监护同意。
- 服务端限流/幂等：事件批量、音频分析任务、LLM 路线预览都要限流与重试控制。
- 资源登记：Phase 3 启动前按 `~/Workspace/RESOURCES.md` 登记独立 MySQL 库/账号、Redis 前缀、MinIO bucket、端口；不重启/清理共享中间件。

## 7. Phase 3 最小落地顺序

1. 认证最小闭环（guest + 账号 + merge guest）
2. 事件批量上报（幂等）+ 过程看板查询
3. 路线 / 课程进度 / 工程 / 工程版本 / 反馈持久化 + 乐观锁
4. 评估结果（自评/CAT/哼唱/拍击）与展示作品持久化
5. 可选：LLM 路线预览（走 `LLMContract` + 规则回退）、可选音频上传分析任务
6. 暂不做：支付、社区、机构 CMS、微服务拆分、实时协作

## 8. 待决策问题（Phase 2/3 评审）

- 课程内容长期放仓库 JSON 还是数据库 CMS？谁审核发布？
- 音频本地分析是否永远保留为默认（隐私优先），还是提供云端模型开关？
- 多端冲突交互：以版本为主还是实时合并？
- 展示作品是否公开、是否需要审核/举报？
- 标准化评估工具（Gold-MSI/Mini-PROMS 等）是否采购授权，或继续自建原型指标？


## 9. 工程 JSON 扩展字段（2026-12-15 前端已落地，契约同步）

后端 `projects.tracks` 仍以 JSON 存储，但需接受/校验以下新增字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `bars` | int 4–64（默认 8） | 工程总小节数（Phase 4 起上限 64 支持 3 分钟完整歌曲曲式）；扩展循环已有和弦/贝斯/鼓组，缩小时截断并丢弃超界旋律音 |
| `sections` | array<{id,name,startBar,bars,tracks}> | 自定义乐段，连续覆盖 `0..bars`；支持改名/调长度/增删/复制/上下移动；`tracks` 为 `{melody,chords,bass,drums,<audioTrackId>...}` 布尔开关（乐段级配器/音频轨启用，默认全 true；音频轨开关按小节切片进 `audioClips`） |
| `instruments` | `{melody,chords,bass}` | 合成音色 id：melody ∈ piano/electricPiano/guitar/distortionGuitar/synth/strings；chords ∈ piano/electricPiano/guitar/pad/organ/strings；bass ∈ bass/synthBass/pickedBass |
| `lyrics` | `{lines: array<{id,text,startBar,bars}>}` | 歌词轨：句文本（≤80 字）、起始小节、持续小节；仅存文本与对齐，不自动生成/改写 |
| `mix` | `{tracks: {<trackId>: {gain,pan,mute,solo,eq:{low,mid,high},comp:{enabled,threshold,ratio},reverbSend,delaySend}}, master:{gain}}` | 轨道混音参数（Phase A/B）：基础四轨 + 动态音频轨 id；gain 0–1.5、pan -1–1、eq -12..12 dB（默认 0）、comp threshold -60..0 dB / ratio 1–20（默认关闭）、reverbSend/delaySend 0–1；Solo 时其它轨自动静音（`buildBarTracks` 合并乐段开关与 Mute/Solo） |
| `audioTracks` | `array<{id,name,kind,source,blobKey,mimeType,fileName,sourceDurationSec,offsetSec,durationSec,startBar,startStep,fadeInSec,fadeOutSec,createdAt}>` | 录音/导入音频轨元数据（最多 8 条）；`sourceDurationSec`/`durationSec` 范围 0.2–300 秒（5 分钟，覆盖 3 分钟完整歌曲长录音）；`startBar` 0-based 起始小节、`startStep` 0–7（小节内 1/8 格位置，便于拍级对齐）；`blobKey` 指向浏览器本地 IndexedDB 音频 Blob（复制音轨共享同一 blobKey，删除时按引用计数清理），**工程 JSON/数据库只存元数据，不存音频二进制**；`source` ∈ recording/import，`kind` ∈ vocal/instrument |
| `referenceAudio` | `{id:'reference-audio',name,fileName,role:'reference',source,blobKey,mimeType,sourceDurationSec,durationSec,startBar,startStep,...}` | 独立原声轨（来自规划页上传/录制原声），只用于原声轨播放/原声对比，不参与 `audioTracks` 混音与作品导出；`blobKey` 同样指向浏览器本地 IndexedDB，**不存音频二进制**；缺失时表示该工程暂无原声轨 |
| `synthTracks` | `array<{id,name,instrument,pattern,octaveOffset,createdAt}>` | 内置软音源轨（最多 6 条，Phase B+ 轻量无插件）：`instrument` 复用合成器音色 id（piano/electricPiano/guitar/distortionGuitar/strings/pad/organ/synth/bass/synthBass/pickedBass），`pattern` ∈ sustain/block/arp/bassPulse，`octaveOffset` -2..2；混音与乐段开关复用 `mix.tracks[id]` 与 `sections[].tracks[id]` |
| `formId` / `formTitle` | string? | 已套用的曲式模板 id/标题（draft-8 8 小节 / chorus-30s 16 小节 / verse-chorus-36 36 小节 / full-song 64 小节）；仅作元数据，实际小节/乐段仍以 bars/sections/tracks 为准 |
| `mastering` | `{enabled,eq:{low,mid,high},comp:{enabled,threshold,ratio},limiter:{enabled,threshold,release},targetLufs}` | 母带总线参数（Phase C）：EQ -12..12 dB、压缩阈值 -60..0 dB / 压缩比 1–20、限制器阈值 -12..0 dB / 释放 0.02–1 秒、目标响度 -24..-8 LUFS（默认 -14）；默认 `enabled=false`，关闭时播放/导出保持普通混音链路 |
| `tracks.drums` | array<patternId> 长度 = bars | 每小节鼓组：none/basic/halfTime/fourOnFloor/fill/syncopated |
| `tracks.melody[]` | `{bar,step,pitch,len?}` | 沿用原格式；bars 缩小时丢弃 `bar >= bars` 的音符 |
| `tracks.chords[]` | 和弦名 | 支持三和弦、`maj7/m7/7` 七和弦与常用斜杠转位（如 `C/E`、`C/G`、`Am/E`） |
| `tracks.bass[]` | 贝斯音名 | 斜杠和弦的贝斯跟随斜杠低音（如 C/E → E3） |

新增事件（`events.name`）：
- `project`：`project_section_changed`、`project_instrument_changed`、`project_drums_changed`、`project_bars_changed`、`project_form_applied`（套用曲式模板，input 含 formId/fromBars/tempo，output 含 formTitle/bars/durationSec/sections/versionNote）、`section_auditioned`、`section_looped`、`section_duplicated`、`lyrics_edited`、`section_instruments_changed`、`track_mix_changed`、`mastering_changed`、`audio_track_record_started`、`audio_track_recorded`、`audio_track_record_failed`、`audio_track_imported`、`audio_track_import_failed`、`audio_track_edited`、`audio_track_duplicated`、`audio_track_replaced`、`audio_track_replace_failed`、`audio_track_removed`、`synth_track_added`、`synth_track_edited`、`synth_track_removed`、`timeline_playhead_moved`、`project_tempo_changed`、`project_key_changed`（速度/调性编辑；母带总输出增益复用 `mastering_changed` 且 `input.field='master.gain'`）；分析类（旧 AI 草稿事件保留兼容，当前学习界面不再生成）：`transcription_hint_revealed`、`transcription_bar_auditioned`、`transcription_bar_confirmed`、`transcription_generated`（含 mode）、`transcription_applied`；当前扒谱复刻练习使用 `transcription_practice_played`（循环听原声/只听复刻/一起听，input 含 projectId/mode/referenceTrackId/referenceName，output 含 attemptAudioTracks/synthTracks/melodyNotes/chordsFilled/bassFilled/drumsFilled/bars/tempo/loop）与 `transcription_practice_compared`（对比原声与复刻）；`audio_model_analyzed` / `audio_model_failed`（本机 Basic Pitch ONNX 只读复音音符识别成功/失败，input 含 engine/model/durationSec 或 fileName，output 含 noteCount/notesTruncated/前 32 音符或 source/errors）、`transcription_generated` / `transcription_auditioned` / `transcription_tempo_override`（手动速度覆盖并重新生成草稿，input 含 tempoOverride，output 含 bpm/grid/lowConfidenceBars）；工程类：`transcription_applied`（打开扒谱草稿写入工程，输入含 engine/bars/lowConfidenceBars，输出含 changed/before/after）（拖动播放头竖线；input 记 positionSec，output 记 barBeat；乐段级音频轨启用复用 `section_instruments_changed`，`input.track` 为音频轨 id）
- `check`：`lyric_check_run`、`vocal_check_run`、`mix_diagnosis_run`、`mix_diagnosis_failed`、`loudness_checked`、`loudness_check_failed`、`external_audio_analyzed`、`external_audio_analysis_failed`
- `io`：`project_wav_exported`、`project_wav_export_failed`、`project_stems_exported`、`project_stems_export_failed`、`project_final_wav_exported`、`project_final_wav_failed`、`reference_audio_loaded`、`reference_audio_load_failed`、`daw_package_exported`、`daw_package_failed`

事件 `input/output` 仅存摘要，不存音频二进制；`project_wav_exported` 记录 bars/tempo/mix/barTracks/audioTrackCount/audioClipCount 与 fileName/bytes/durationSec/sampleRate/channels/peakBefore/peakAfter/peakGuardApplied/audioClipsRendered；`project_stems_exported` 记录 trackIds 与每条分轨的 fileName/bytes/durationSec/peak；`mix_diagnosis_run` 记录 metrics（peakDb/rmsDb/crestFactorDb/clippingFrames/lowEnergyRatio/highEnergyRatio/dynamicRangeDb/audioTrackCount）、issues 与 audioClipsRendered。 `loudness_checked` 与 `project_final_wav_exported` 记录近似响度 metrics（integratedLufs/peakDb/rmsDb/clippingFrames/loudnessRangeApproxLu 等）、目标差值 target 与参考对比 reference（`loudness_checked` 同时记录 renderParity：durationSec/tailSec/peakBefore/peakAfter/peakGuardApplied，保证与成品 WAV 口径一致）；`daw_package_exported` 记录 packageFileName/packageBytes/packageEntries（单个无压缩 ZIP：MIDI + 说明 JSON + 分轨 WAV）与 midiFileName/midiBytes/notesFileName/notesBytes/stemCount/stems/summary（工程说明 JSON 格式 `music-learning-daw-handoff` v1，见 `prototype/daw-package.js`）；参考音频与外部成品音频仅在浏览器本地分析，事件只存摘要，不存音频二进制。工程说明 JSON（DAW 交接包）的 `project` 同步记录 `formId/formTitle`，`sections[]` 记录乐段 `energy`（如有），供外部 DAW 还原曲式与能量分布。

版本对比：`compareProjects` 增加总小节数 / 乐段 / 乐器音色 / 乐段配器开关 / 歌词 / 轨道参数（含 EQ/压缩/发送）/ 母带参数 / 音频轨元数据差异摘要；`applyProjectSnapshot` 需同时恢复 `bars/sections/instruments/tracks.drums/lyrics/mix/mastering/audioTracks`（已有旧快照缺字段时按默认补齐）。音频 Blob 不进入版本快照，只保存 `blobKey` 引用。

> 工程 JSON 与后端 `projects` 表只以逻辑 ID 关联，遵守项目原则：数据库不使用物理外键；`lyrics` 与 `mix` 可作为 `projects` 的 JSON 列或子表扩展，均需版本迁移。
