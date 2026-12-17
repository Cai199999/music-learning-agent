# 系统学习效果验证方案（Phase 5 执行包）

日期：2026-12-16
状态：方案、数据采集工具、多参与者汇总分析脚本与作品盲评评分表模板已就绪，真实用户实验待执行
关联：`prototype/learning-model.js`（学习效果报告）、`prototype/demo.js`（导出学习效果报告）、`scripts/aggregate-learning-reports.js`（多参与者汇总）、`docs/research/work-blind-review-template.md`（作品盲评）、`docs/theory/09_systematic_learning_plan.md`

## 1. 目标与待验证假设

验证平台是否能帮助零基础用户建立“从灵感到 8 小节作品”的创作能力，并进一步走向 30 秒副歌/完整歌曲。

- H1：完成 4–6 周路径后，用户在调性/和弦/节奏/混音/母带基础概念测验上的正确率显著高于前测。
- H2：至少 70% 参与者能在 4 周内独立完成 1 个 8 小节作品（含旋律、和弦、歌词、至少一条伴奏轨、混音诊断与成品 WAV 导出）。
- H3：掌握度面板/阶段测评/复习队列能被用户理解并使用，而不是被忽略或造成困惑。
- H4：作品阶段推进（8 小节 → 30 秒副歌 → 完整歌曲）与阶段测评能区分初学者与进阶者的真实能力差距。

## 2. 参与者与伦理

- 招募 5–10 名零基础或接近零基础成人（无系统乐理/DAW 经验），记录编号 `participantId`，不收集真实姓名。
- 实验前签署知情同意：说明数据仅用于学习效果评估、音频仅本机处理、上传素材需有权利/授权；不强制公开作品。
- 退出机制：参与者可随时停止并删除本地数据；可导出自己的 `process-events.json` 与 `music-learning-data-*.json`。

## 3. 时间线与任务

| 时间 | 任务 | 记录 |
| --- | --- | --- |
| 第 0 天（前测） | 概念测验：学习中心“前测独立卷”（固定 30 题，答完 30 题交卷锁定）、听辨小测、提交“我想做什么” | 前测分数、起始掌握度、初始自评 |
| 第 1 周 | 捕获灵感 → 路线 → 8 小节实验室：旋律/和弦/歌词 | 事件日志、掌握度、完成课程 |
| 第 2 周 | 编曲层次 + 录音/音频轨 + 混音诊断 | 8 小节作品初版、混音 WAV |
| 第 3 周 | 母带/响度 + 成品 WAV + DAW 交接包 + 复习队列 | 成品导出事件、阶段测评、复习记录 |
| 第 4 周（后测） | “后测独立卷”（与随堂测验分开保存的同一套固定 30 题）+ 作品展示 + 访谈；可选 30 秒副歌任务 | 后测分数、学习效果报告、作品评分 |
| 第 5–6 周（可选） | 曲式规划器：30 秒副歌 / 3 分钟完整歌曲 | 作品里程碑、完整歌曲结构 |

## 4. 指标定义（全部可由平台本地数据导出）

| 指标 | 定义 | 数据来源 |
| --- | --- | --- |
| 概念测验正确率 | 答对题数 / 已答题数（前测/后测同一套固定 30 题独立卷，与随堂测验分开） | `state.learning.validationPapers.pretest/posttest` / 学习效果报告 `validation.pretest/posttest` / `validation.comparison` |
| 技能掌握率 | 已达标技能数 / 15 | `learning-model` profile / report `mastery` |
| 检查项完成率 | 已完成检查项 / 38 | report `mastery.completedChecks/totalChecks` |
| 阶段测评通过数 | 5 个阶段测评通过数 | report `assessments.passed/total` |
| 作品完成 | 有 8 小节工程且含旋律/歌词/音频导出 | report `projects` + `activity` |
| 作品进阶 | 8 小节草稿 / 30 秒副歌 / 3 分钟完整歌达成数 | report `workStages` |
| 复习保持 | 到期复习完成率、记住/模糊/忘记分布、lapses | report `review` |
| 过程完成率 | 实际完成课程数 / 计划课程数；事件活跃天数 | report `overview`、`activity` |
| 放弃点 | 最后操作事件、未达标技能、停留页面 | `events`、report `mastery.weakSkills` |
| 作品质量 | 3 名评审按“表达清晰/结构完整/听感平衡/完成度”1–5 分盲评 | 成品 WAV + 人工评分表（`docs/research/work-blind-review-template.md`、`scripts/aggregate-blind-reviews.js`） |

## 5. 数据分析方法

1. 前测 vs 后测：配对比较各题正确率、总正确率、听辨正确率（小样本用配对 t 检验或 Wilcoxon，同时报告个体值）。
2. 学习轨迹：按天/周汇总事件、课程完成、掌握度、阶段测评与作品里程碑；识别卡点（连续低分/长期未达标/重复复习忘记）。
3. 作品评分与平台指标相关性：探索掌握度/测评/复习与人工评分的相关性（仅作探索，样本小不下强结论）。
4. 质性访谈：重点问“哪一步最难、哪一步最有成就感、什么时候想放弃、哪些 AI 建议你不信/看不懂”。
5. 产出：`learning-validation-report-v1.md` + 去标识化数据集 manifest（不含原始音频/个人信息）。

## 6. 成功标准与迭代门槛

- 至少 70% 参与者完成 1 个 8 小节作品并导出成品 WAV。
- 后测概念测验正确率相对前测平均提升 ≥20 个百分点（或达到 ≥80%）。
- 至少 60% 参与者的技能掌握率达到 50% 以上，且能说明“下一步推荐”的作用。
- 没有系统性误区（如把 AI 候选当标准答案、误以为平台会自动写工程/自动混音）。
- 若未达标：优先迭代课程顺序、概念解释、难点技能（录音/混音/母带）四步协议与复习提醒，而不是增加新功能。

## 7. 数据导出方式与前后测操作

- 学习中心“前测 / 后测独立卷（固定 30 题）”：
  - 前测（第 0 天）与后测（第 4 周）使用同一套固定 30 题概念卷，各自独立保存，答案写入 `state.learning.validationPapers.pretest/posttest`，不混入随堂测验 `quizResults`。
  - 每卷需答完 30 题才能交卷，交卷后答案锁定不可修改；交卷时记录 `learning_validation_submitted` 事件（含答对/答错/正确率），每答一题记录 `learning_validation_answered`。
  - 为避免前测答案污染后测，逐题正确与否及解析在两卷都交卷后统一显示；报告中的逐题 `items` 与 `comparison` 也只在两卷都交卷后生成。
- 学习中心：点击“导出学习效果报告 JSON”（`learning-report-<participantId>.json`，schemaVersion 2）— 含 overview/mastery/assessments/workStages/quiz/validation/review/projects/activity/evidenceNotes；前后测看 `validation`。
- 个人中心：导出“完整过程 JSON”与“全部本地数据”（含 `state.learning.reviewRecords/quizResults/validationPapers`、工程、事件、同意记录；不含音频二进制）。
- 实验前清空本地数据时需参与者确认，避免混入上一次会话数据；前测导出报告可只做存档，正式分析以后测交卷后的完整报告为准。

## 8. 多参与者汇总分析脚本（已提供）

收集参与者导出的 `learning-report-<participantId>.json`（或 `music-learning-data-<participantId>.json` 完整数据导出，脚本会复用 `learning-model.buildLearningReport` 转换）后运行：

```bash
# 默认在 stdout 输出 Markdown 汇总
node scripts/aggregate-learning-reports.js <导出目录或报告文件...>
# 写出 learning-validation-aggregate.json + learning-validation-report-v1.md
node scripts/aggregate-learning-reports.js <导出目录> --out <输出目录>
# 机器可读 JSON / 严格模式（存在损坏文件返回退出码 2）
npm run aggregate:learning -- <导出目录> --format json --strict
```

- 输出：`aggregate.validation`（前测/后测/配对样本均值、平均/中位变化、提升 ≥20pp 与后测 ≥80% 人数、配对 t 检验 t/df/双侧 p、分阶段与逐题前后测正确率）、`aggregate.mastery/checks/assessments/work/review/process`、三条可核查成功标准判定 `successCriteria`、参与者个体值 `participants`，以及 `dataQuality.warnings/errors/limitations`。
- 防错与可追溯：同一 `participantId` 多份导出按 `generatedAt` 保留最新一份并给出 `duplicate_participant` 警告；缺少 `participantId` 回退文件名并警告；旧版报告（无 `validation`）按未交卷处理并警告；损坏/未知 JSON 列入 `rejectedFiles`/`errors`；有效参与者少于 5 人给出小样本警告。
- 成功标准口径与第 6 节一致：平均提升 ≥20 个百分点或后测平均 ≥80%；≥70% 参与者完成 8 小节作品并导出成品 WAV（报告工程摘要含 8 小节/旋律/歌词/伴奏轨 + 事件含混音诊断与成品 WAV 导出）；≥60% 参与者技能掌握率 ≥50%。
- 注意：脚本不读取音频、不输出原始答卷文本；事件活跃天数/逐日轨迹仍需结合完整数据导出的 `events` 另行分析。

## 9. 作品盲评评分表模板（已提供）

- 指南与评分锚点：`docs/research/work-blind-review-template.md`；空白评分表 `docs/research/blind-review-scores-template.csv`；盲评编号对照表 `docs/research/blind-review-work-key-template.csv`（仅研究负责人保存）。
- 记录格式：CSV 必需列 `workId, reviewerId` + 4 个维度 `expression_clarity / structure_completeness / balance_listening / completion`（1–5 整数），可选 `comment`、`reviewedAt`；也支持 JSON（数组或 `{reviews:[...]}`）。评分表只使用盲评编号 `workId`，不出现 `participantId`（出现会给出 `possible_unblinded_field` 警告）。
- 汇总脚本：`npm run aggregate:reviews -- <scores.csv|scores.json...> [--out <目录>] [--format md|json] [--strict]`；`--template <目录>` 生成空白模板。`--out` 写出 `blind-review-summary.json/.md/.csv`：作品/维度均分、评审间极差与标准差、独立评语、少于 3 位评审警告、非法分数/缺失编号/重复评审/非法时间的拒绝原因。
- 与平台指标的相关性分析仍只作小样本探索：用 `blind-review-summary.csv` 的 `workId` 通过对照表连接参与者指标，报告时同时给出样本量与局限，不下因果结论。
