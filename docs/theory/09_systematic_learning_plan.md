# 从“能走通流程”到“系统学会创作”：推进计划

日期：2026-12-16
状态：Phase 0/1/2/3 已完成；Phase 4 核心与长曲链路深化已完成；Phase 5 数据采集与验证工具已就绪（学习效果报告、前后测独立卷、多参与者汇总、作品盲评模板），真实用户实验待执行
关联：`prototype/learning-model.js`、`prototype/demo.js`、`docs/theory/05_song_production_evolution_plan.md`、`docs/theory/06_platform_positioning_v1.md`、`docs/theory/08_skill_agent_orchestration.md`

## 1. 现状判断

平台已经具备：
- 灵感捕获 → 路线规划 → 8 小节实验室五阶段（词曲/编曲/录音/混音/母带）完整闭环
- 引导式辅助扒谱、灵感参考乐段检索与扒谱学习计划、技法调度 Agent、教学资产与真实案例拆解
- 版本快照、过程事件、检查清单与导出

距离“系统学会创作”的主要缺口：
1. 没有可量化的五阶段技能树与掌握度判定，课程完成≠能力达标
2. 缺少复习/薄弱项机制与严格先修顺序
3. 课程深度与内容量不足（当前可交互模板 19 个、教学资产 31 个、技法 23 个）
4. 8 小节之后缺少 30 秒副歌 / 完整 3 分钟歌的进阶作品阶段
5. 缺少真实零基础用户的学习效果验证

## 2. 目标模型

- **五阶段能力树**：词曲 → 编曲 → 录音 → 混音 → 母带，每阶段拆分可量化的技能节点与检查项
- **证据驱动掌握度**：只用真实课程完成、工程作品状态与过程事件判定；不自评、不造假分
- **每步可执行**：每个未达标技能给出下一步动作（打开课程 / 去 8 小节实验室操作 / 去路线规划）
- **可追溯**：行为写入事件日志；成长来自用户真实操作
- **保持 AI 只读与辅助边界**：AI 只做分析、计划与候选项，不替代用户判断与动手

## 3. 分阶段推进路线

### Phase 0：技能树与掌握度基础（本轮已开始）

- 新增 `learning-model.js`（纯逻辑）：
  - 定义 5 阶段 / 15 个技能节点与 35 个检查项、先修关系
  - 从现有 `system.completed`、`routes[].progress.completed`、工程状态与事件日志收集证据
  - 输出每技能状态（未开始/待先修/练习中/已达标）、进度、下一步动作、待加强列表、阶段里程碑
  - 系统课程与模板课程别名（如 `emotion-map → intent-map`、`space → space-descending`）
- 学习中心新增“五阶段能力路径”面板：
  - 总掌握度、检查项进度、下一步推荐、待加强列表、五阶段技能卡与可展开检查项
  - 点击下一步动作打开课程/8 小节实验室/路线规划，记录 `learning_next_action_opened`
- 测试：`learning-model-test.js` 7 项；`e2e_learning_path.py` 真实 UI 验证面板与跳转

验收标准（本轮）：
- 15 技能 / 5 阶段结构可测；空状态与全达标状态计算正确
- 证据全部来自真实状态/事件，不修改 state
- 学习中心可看到下一步并真实跳转到对应系统课程

### Phase 1：每节课“听 → 模仿 → 创作 → 提交 → 达标”（进行中，首步已落地）

本轮首步已完成：
- `learning-model.js` 为 15 个技能与 15 个课程模板补齐“听 / 模仿 / 创作 / 达标”四步学习协议（P1-L1），课程优先使用现有 `listeningPrompt / steps / successCriteria`，缺失独立课程的录音/混音/母带/导出技能也有四步协议与实验区动作
- 学习面板每课顶部展示四步协议卡片 + 本课对应技能掌握度检查项；学习中心技能卡内可展开“四步练习法”
- 已补齐 4 个独立系统实践课程模板（均接入系统路线、学习中心课程地图可点击、checklist 交互与四步协议、对应技能检查项）：
  - `recording` 录音基础：录下一条干净的声音
  - `mixing` 混音基础：EQ 与压缩
  - `mastering` 母带与参考响度
  - `daw-project` DAW 工程与交接包
- 仍待继续：为 19 个课程增加更多分难度示例素材、路径复习队列与阶段测评（Phase 2）

- 为 19 个课程模板（原 15 + 新增 4 个系统实践课）补齐统一四段式：聆听任务 / 示范模仿 / 创作动作 / 可提交作品与验收标准
- 每课至少 1 个可核验产物（工程字段变化或检查通过），直接接入掌握度检查项
- 补齐缺失课程：录音基础、混音 EQ/压缩、母带参考、DAW 工程；让 35 个检查项都有对应可学内容
- 验收标准：每个技能都能从面板一键进入对应课程或实验区；每课完成后对应检查项自动由事件/状态判定

### Phase 2：复习、薄弱项与阶段测评（进行中，首步已落地）

本轮首步已完成：
- 复习队列：练习中技能立即到期，已达标技能按最近练习时间间隔 3 天到期；提供 upcoming 7 天内预告、到期原因与下一步动作
- 薄弱技能加权：练习中/未开始、扒谱低置信度小节、响度检查偏离目标、相关失败事件、已达标久未练均会提升优先级；待加强列表按优先级排序
- 阶段通关测评：五阶段各一个小综合任务（词曲/编曲/录音/混音/母带），按真实证据判定通过/未通过、得分、缺失原因与一键补缺动作；点击运行记录 `learning_stage_assessed` 事件
- 学习中心面板新增“今日复习队列”和“阶段通关测评”卡片
- 本轮继续完成：
  - **间隔复习记录（SM-2-lite）**：复习队列项支持“记住了 / 有点模糊 / 还不熟”评分；记住后间隔按 `1→3→7→14→30` 天递增并受 ease 影响，模糊/忘记回到 1 天并累计 lapses；记录保存在 `state.learning.reviewRecords`，复习队列优先读取 `nextDueAt`
  - **随堂测验与错题回顾**：10 道五阶段题库（每阶段 2 题），每组 5 题覆盖五阶段；答错进入错题优先队列、显示正确答案与解析，答对后从错题回顾移除；记录保存在 `state.learning.quizResults`
  - **自适应下一步**：在各先修已满足的未达标技能中按薄弱分数（weaknessScore）优先选择下一步推荐
  - 事件新增 `learning_review_rated`、`learning_quiz_answered`
- 仍待继续（Phase 3）：继续扩充更多分风格资产与歌曲文字案例、随堂测验题库；Phase 4 从 8 小节到 30 秒副歌/3 分钟作品；Phase 5 真实用户验证

- 增加间隔复习队列：基于最近练习时间与检查项状态，生成“今日复习 3 项”
- 难点技能加权：混音/录音/扒谱等低置信或反复回退的技能提高出现权重
- 阶段通关测评：每个阶段完成后给出小型综合任务（如词曲：写 4 小节并提交对位检查；母带：响度达标并导出成品）
- 通过后才建议进入下一阶段（不强制锁死，但给出清晰先修提示）
- 验收标准：复习队列可重复验证、阶段测评有明确通过与未通过原因

### Phase 3：内容库扩充（分难度 / 风格 / 授权清晰）（已完成）

本轮首步已完成：
- 教学资产从 23 扩充到 31 个（Layer A 14 + Layer B 17），新增：`interval-major-second`、`scale-g-major-up`、`rhythm-syncopation-c4`、`motif-d-dorian-90bpm-4bars`（多利亚风格）、`phrase-f-major-251-96bpm-8bars`（F 大调 2-5-1）、`phrase-c-major-verse-chorus-100bpm-8bars`（主歌-副歌对比）、`reference-dynamic-soft-90bpm-4bars` / `reference-dynamic-loud-90bpm-4bars`（动态/响度对比参考，非成品母带）
- 每个资产新增 `style`（core/syncopated/dorian/gospel-folk/pop-ballad/reference）与 `skillIds` 元数据；15 个技能每个至少 2 个练习素材（由教学资产测试强制校验）
- 本轮继续完成：
  - 随堂测验题库从 10 题扩到 **30 题**：15 个技能每个至少 2 道题（覆盖灵感、和声、歌词、节奏、版本复盘等之前缺失技能）
  - 歌曲/学习案例库从 4 个扩到 **7 个**：新增 3 个平台原创合成学习案例（明确标注 `kind: platform_study`、非真实歌曲、不内置原曲音频）——D 多利亚动机、F 大调 2-5-1 乐句、主歌—副歌对比，并关联对应新教学资产示例音频
  - 学习中心案例库标题同步为“歌曲 / 平台学习案例”，区分真实歌曲拆解与平台学习案例

- 教学资产从 23 个扩展（已完成首步到 31 个），继续向各阶段均衡：听辨（音程/和弦/节奏型）、旋律、和声进行、编曲层次、混音对比、母带参考
- 扩大歌曲文字案例库并覆盖更多常用技法与表达
- 继续坚持 CC0 / 原创合成 / 已授权音频边界，不内置未授权商业歌曲音频
- 验收标准：每个技能至少 2 个练习素材；素材元数据包含难度/风格/许可/对应技能

### Phase 4：从 8 小节到完整作品（已完成，含长曲链路深化）

- 新增 `prototype/song-form-model.js`（纯逻辑）：`FORMS` 定义 8 小节草稿 / 30 秒副歌（16 小节 4 乐段：副歌 A1/A2/B + 尾句）/ 主歌—副歌短版（36 小节 5 乐段：主歌 1/副歌 1/主歌 2/副歌 2/尾奏，约 1:40–2:10）/ 3 分钟完整歌曲（64 小节 8 乐段：主歌1/预副歌/副歌1/主歌2/副歌2/桥段/副歌3/尾奏）；`expandProject` 按模板循环现有和弦/贝斯/鼓组/旋律并生成乐段配器（高能量段开启软音源轨，主歌/尾奏关闭鼓组与软音源）；`estimateDurationSec/formatDuration/analyzeProjectForm/suggestNextForm/energyCurve`；`findFormByBars` 优先精确匹配模板小节数
- 工程数据：`MAX_PROJECT_BARS` 16→64（离线渲染/混音/音频轨/歌词模型原本已支持 64）；`applySongForm(project, formId)` 写入 `formId/formTitle`、乐段 `energy` 与 tracks 配器；`normalizeSections` 保留 `energy`
- 长曲录音/导出支持：音频轨单段时长上限 120→300 秒（可导入/录制 3 分钟人声而不再被截断）；修复混音诊断、响度检查、成品 WAV/分轨/DAW 导出前会用课程练习参数覆盖工程速度的问题（工程速度/参数由工程本身作为唯一来源，练习参数仅保留在“播放我的设置/检查”显式应用）；DAW 交接包工程说明 JSON 同步记录 `formId/formTitle` 与乐段 `energy`
- UI：8 小节实验室“曲式规划器（作品阶段）”显示当前曲式/小节/时长、4 个曲式模板按钮、下一阶段建议与乐段能量曲线；套用前自动保存“套用曲式「…」前”版本快照并记录 `project_form_applied`
- 学习模型：`workStages` 作品进阶里程碑（8 小节草稿 → 30 秒副歌 → 3 分钟完整歌曲，按真实工程 bars/sections/duration/melody 判定），学习中心展示 3/3 阶段作品清单
- 测试：`song-form-model-test.js` 5 项、`demo-test.js` 102 项、`e2e_song_form_work.py`（真实 UI 依次套用 30 秒副歌 → 主歌—副歌短版 → 完整歌曲曲式、版本/事件、学习中心里程碑）；新增 `scripts/e2e_long_song_pipeline.py`（`npm run e2e:long-song`）：64 小节完整歌曲在 120 BPM 下走通混音诊断 → 母带响度检查 → 成品 WAV（129.8 秒/约 22.9 MB）→ DAW 交接包（MIDI + 5 条 129.8 秒分轨 WAV + 说明 JSON，约 114 MB ZIP），并校验事件与 0 JS 错误


- 8 小节毕业后依次进入：30 秒副歌（16 小节左右）→ 完整 3 分钟歌曲（主歌/副歌/桥段/尾奏）
- 增加曲式规划器、乐段复制/重排、编曲能量曲线、DAW 交接深化（均已完成）
- 验收标准（已达成）：能在同一工程体系内完成 30 秒副歌、主歌—副歌短版与 3 分钟结构，长曲混音/母带/成品 WAV/DAW 交接端到端可验证，并有阶段作品清单

### Phase 5：真实用户学习验证（采集工具与执行包已就绪）

- 新增 `learning-model.buildLearningReport(state, options)`：汇总 overview/mastery/assessments/workStages/quiz/review/projects/activity/evidenceNotes，纯逻辑可复现
- 学习中心新增“导出学习效果报告 JSON”按钮（`learning-report-<participantId>.json`），事件 `learning_report_exported`；本地完整导出也包含 `state.learning`
- 已新增固定 30 题前测/后测独立卷：`buildValidationPaper / recordValidationPaperAnswer / submitValidationPaper / scoreValidationPaper / summarizeValidationPapers`，状态独立存于 `state.learning.validationPapers.pretest/posttest`，答完 30 题交卷锁定，两卷都交卷后解锁逐题解析与前后测对比；学习效果报告升级为 schemaVersion 2 并新增 `validation`（含 `comparison` 准确率差值与分阶段差值）
- 已新增多参与者学习报告汇总脚本：`scripts/learning-report-aggregator.js`（纯逻辑：报告/完整数据导出解析、participantId 去重、前后测配对 t 检验、分阶段/逐题正确率、作品与复习过程汇总、成功标准判定、数据质量警告、Markdown 渲染）与 CLI `scripts/aggregate-learning-reports.js`（`npm run aggregate:learning -- <导出目录> [--out 目录] [--format md|json] [--strict]`），依赖现有报告字段与 `learning-model.buildLearningReport`
- 已新增作品盲评评分表模板与汇总：`docs/research/work-blind-review-template.md`、空白 CSV 模板（`blind-review-scores-template.csv` / `blind-review-work-key-template.csv`）、`scripts/work-blind-review.js`（4 维度 1–5 分锚点、CSV/JSON 校验、盲评字段泄露警告、汇总/Markdown/CSV）与 CLI `scripts/aggregate-blind-reviews.js`（`npm run aggregate:reviews -- <评分文件...> [--out 目录] [--template 目录] [--format md|json] [--strict]`）
- 仍待执行：招募真实用户进行 4–6 周研究并产出完整验证报告
- 执行方案见 `docs/research/learning-validation-plan.md`（招募 5–10 名零基础用户、4–6 周、前测/后测、作品评分、指标定义、成功标准与数据导出方式）
- 仍待执行：招募真实用户进行 4–6 周研究并按报告迭代


- 招募 5–10 名零基础用户完成 4–6 周学习路径
- 前测/后测：乐理与听辨题、作品评分、完成率；记录留存与放弃点
- 用学习事件日志分析：哪一步卡住、哪些技能长期未达标、哪些课程被跳过
- 验收标准：形成可复现的学习效果报告，并据此迭代课程顺序与难度

## 4. 本轮 Phase 0 关键指标

- 技能节点：15（每阶段 3 个）
- 检查项：38（全部可从现有课程/事件/工程状态判定）
- 面板展示：学习中心可见阶段数 5、技能数 15、下一步推荐、待加强列表
- 验证：`npm test`（含 learning-model-test 7 项）与 `e2e_learning_path` 通过
- 下一步实施重点：Phase 1（把每个技能的未完成检查项都接入真实课程内容与一键动作）
