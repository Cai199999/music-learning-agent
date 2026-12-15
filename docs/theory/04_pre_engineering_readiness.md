# 工程化前收口与就绪评估（Phase 2 → Phase 3 门槛）

> 日期：2026-12-15
> 定位：在进入后端/工程化之前，对当前纯静态原型的模块、测试、评估基线与剩余风险做一次收口；**不表示用户验证已完成，也不表示已开始 Phase 3**。

## 0. 结论先行

- **纯前端原型与工程化前置接口已收口**：存储适配层、状态模型、评估/资产/导出/规划/编辑器等纯逻辑已模块化并有单元测试；事件日志 v2、本地导出/清空、LLM 只读契约与回退、E2E 冒烟均已就绪。
- **可以进入“最小后端 MVP”的技术准备阶段**（契约冻结、mock 验证、资源登记方案），但按演进计划，正式启动 Phase 3 前仍建议先补齐以下外部项：
  1. 5 名零基础真实用户测试 v0（执行包已就绪，需真人）。
  2. 20–30 段真实授权/公共领域音频人工标注评估集（外网下载受限）。
  3. 配置 `.env` 的 LLM Key 做一次真实 LLM 意图对比（可选，但建议在冻结意图契约前跑）。
- **不应在工程化前继续堆大功能**：当前优先事项是用户验证与真实评估数据，而不是继续扩 UI。

## 1. 已完成的前端模块化盘点

`prototype/demo.js` 仍保留视图渲染编排，但下列纯逻辑/适配层已抽离并可脱离 DOM 单测：

| 模块 | 职责 | 测试 |
|---|---|---|
| `logic.js` | 12 调音阶/和弦/贝斯、工程检查/建议、MIDI 导出与解析（含拍号 3/4、6/8、多轨与鼓组 channel 9） | `test-logic.js` 33 项 |
| `demo-data.js` | 意图、技法、课程内容 v1、路线生成、工程编辑、常见进行、自定义乐段/乐器音色/鼓组、微理论、事件摘要 | `demo-test.js` 80 项 |
| `audio-analysis.js` | 本地 DSP 特征、技法/相似技法/创作方法/表达候选、YIN 单音扒谱与 MIDI | `audio-analysis-test.js` 15 项 |
| `assessment.js` | 自评、CAT、哼唱、拍击、听辨题库/作答合并、雷达融合、4EX 阶段 | `assessment-test.js` 11 项 |
| `event-model.js` | 事件标签、8 类分类、时间格式化 | `event-model-test.js` 3 项 |
| `storage-adapter.js` | 可替换存储适配层：localStorage 信封（schemaVersion=2）、旧数据兼容、损坏/配额兜底、内存降级 | `storage-adapter-test.js` 5 项 |
| `state-model.js` | 默认状态工厂、旧/残缺状态迁移、音频临时字段清理、事件裁剪、嵌套修复 | `state-model-test.js` 5 项 |
| `radar-view.js` | 五维雷达几何与 SVG 渲染（可注入 document） | `radar-view-test.js` 4 项 |
| `audio-report.js` | 紧凑摘要、导出报告结构、指标文案行 | `audio-report-test.js` 4 项 |
| `asset-catalog.js` | 课程→教学资产映射、分层分组、卡片/课程文案 | `asset-catalog-test.js` 4 项 |
| `data-export.js` | 本地数据导出结构、安全文件名、数量摘要 | `data-export-test.js` 4 项 |
| `editor-options.js` | 音高行范围、和弦/贝斯排序、时值与常见进行选项 | `editor-options-test.js` 4 项 |
| `planner-model.js` | 案例查找、意图优先级、技法去重、案例/音频路线输入、保存路线状态更新 | `planner-model-test.js` 6 项 |
| `llm-contract.js` | LLM 只读输出契约与校验（多候选、禁止写字段） | `llm-contract-test.js` 7 项 |
| `llm-client.js` | OpenAI 兼容客户端适配器、超时/错误自动回退 | `llm-client-test.js` 7 项 |

其余入口/历史页面：`journey-audio.js`（`journey-test.js` 19 项）、`center-data.js` / `center.js`、`app.js` / `journey.js` / `journey-logic.js` 保留原静态入口。

## 2. 当前质量门禁与实测结果（2026-12-15）

- `node scripts/check_project.js`：51 个 JS 文件语法通过；`demo.html` 资源引用与 17 个关键脚本顺序正确；`package.json` 脚本引用有效。
- 教学资产一致性 `scripts/test-teaching-assets.js`：5 项通过（23 个资产 = Layer A 11 + Layer B 12；WAV 16kHz/16-bit/单声道/循环点、MIDI 头与拍号元数据、3/4 与 6/8 网格）。
- 音频基线回归 `scripts/test-eval-baseline.js`：8 个合成案例通过（调性/BPM/和弦精确序列/技法 F1/旋律精确序列）。
- 单元测试：**211 项通过**（33+19+80+15+11+3+5+4+4+4+4+4+6+5+7+7）。
- `npm run eval:audio`：8 个合成样本全部命中（含 F 大调 96 BPM 2-5-1、C 大调 84 BPM 2-5-1；仅回归基线，不代表真实商业混音）。
- `npm run eval:intent`：46 条中文表达规则基线 Top-1 100%（自建数据集，存在过拟合风险）。
- `python3 scripts/e2e_smoke.py`：无头 Firefox 主路径通过；覆盖音频分析→路线→课程→工程预填→常见进行→**乐段/乐器/鼓组切换**→检查/微理论→自评雷达→**听辨小测抽答**→**一键导出数据**→事件日志→**存储信封**→资产库 23 卡（含 3/4、6/8、多速度变体）。
- 本地静态服务：`127.0.0.1:5183`（已登记在 `~/Workspace/RESOURCES.md`，未触碰其他项目）。

## 3. Phase 2 出口条件对照

| 出口条件 | 现状 | 是否满足 |
|---|---|---|
| 有评估报告与错误案例 | 音频 8 例回归基线 + 46 条意图基线 + LLM 只读契约与回退 mock；真实音频标注集与真实 LLM 对比待补 | 部分（合成/自建已完成；真实数据待外部条件） |
| 课程 v1 可完整上完 | 8 节系统路线 + 核心技法课已含步骤/聆听/完成标准；进阶课程地图仍有少量占位说明 | 核心路径满足；进阶内容待续 |
| 前端可替换存储适配层并通过 E2E | `storage-adapter.js` + 注入 backend 单测 + E2E 存储信封检查 + 内存降级单测 | 满足（UI 渲染仍集中在 `demo.js`，但不阻塞替换存储） |

## 4. 工程化前必须/建议补齐事项

### 必须（外部依赖/真人）
1. **5 名零基础用户测试 v0**：`docs/research/user-test-v0.md` 执行包已就绪（前测/后测、任务脚本、访谈、成功标准）。测试结果决定是否继续 Phase 3 与课程/文案调整。
2. **资源登记**：启动后端前读取 `~/Workspace/RESOURCES.md`、执行 `ss -ltn` 复核，登记独立 MySQL 库/账号、Redis key 前缀、MinIO bucket 与端口；禁止改动共享中间件与同级项目。
3. **后端技术栈与边界确认**：最小 MVP 推荐范围（见 `docs/theory/03_backend_contract_draft.md`）：游客/账号、路线与课程进度、工程与版本快照（乐观锁）、事件批量幂等上报、评估结果与展示作品；音频默认仍本地分析。

### 建议（可在工程化前低成本补）
4. **真实 LLM 对比**：在 `.env` 填 `DEEPSEEK_API_KEY` 后运行 `npm run eval:intent:llm -- --limit 10`，比较 Top-1、JSON 合法率、时延、成本与 fallback 率。
5. **真实音频标注集**：按 `docs/eval/README.md` 的格式收集 20–30 段授权/公共领域 WAV（已支持 `--cases` / `samples/eval-cases.json` 合并评估）。
6. **进阶课程占位补齐**：编曲实战 3 节、曲式基础 1 节的内容与完成标准。
7. **工程规格继续升级**：当前已支持 8 小节内自定义乐段与基础乐器/鼓组；16 小节、多段落总长度变化、七和弦/转位、逐小节鼓组 UI 仍可作为后续小步增量。
8. **Layer C 示范短曲**：需要授权素材或人工编曲，当前不作为前端阻塞项。

## 5. 进入工程化时的建议顺序

1. 冻结契约：事件 v2 / 存储 schemaVersion 2 / 路线与工程 JSON / 评估与听辨结构（当前代码已是事实源，先补 schema 说明与版本迁移规则）。
2. 做 mock API 适配器：让 `storage-adapter` 可注入远端实现，用现有 E2E 验证「本地优先 + 后台同步」分叉不阻塞 UI。
3. 最小后端 MVP 落地顺序：认证 → 事件批量（幂等）→ 路线/项目管理与版本乐观锁 → 评估/展示持久化 →（可选）LLM 只读路线预览。
4. 性能基准：浏览器解码+分析耗时、主线程阻塞、事件批量上报对交互影响。
5. 再评估是否引入 TS/构建工具/模块打包；当前零依赖静态入口仍是可用交付形态。

## 6. 明确不做（工程化前）

- 支付、社区、机构 CMS、微服务拆分、实时协作。
- 用未授权商业音频做内置素材或评估集。
- 让 AI 直接写工程/生成音频（必须保持只读契约）。
- 把原型雷达/听辨指标宣传为临床或标准化诊断。
