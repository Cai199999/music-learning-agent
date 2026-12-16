# 歌曲制作五阶段演进计划（8 小节学习闭环）

> 日期：2026-12-16
> 依据：`docs/theory/02_evolution_plan.md`、`docs/theory/04_pre_engineering_readiness.md` 与当前原型实现（2026-12-16）
> 定位：面向“完成一首歌的最基础流程”的专项演进路线。与总纲 `02_evolution_plan.md` 并行；在不改变“AI 只教不做、不生成音频、不绑定 DAW”原则的前提下，补齐 **词曲 → 编曲 → 录音 → 混音 → 母带** 五个阶段的可操作学习闭环。
> **平台定位（2026-12-16，v1.0）**：本计划的五阶段 8 小节闭环是“音乐灵感捕获器 + 多邻国式学习平台”中的核心练习场，详见 `docs/theory/06_platform_positioning_v1.md`。

---

## 0. 一页结论

- **目标流程**：词曲（作词 + 作曲）→ 编曲 → 录音 → 混音 → 母带。
- **学习单元固定为 8 小节**：默认 A/B 两段各 4 小节；`4–16` 小节保留为进阶实验能力，但课程、练习与评估默认锁定 8 小节，保证“改一处 → 循环试听 → A/B 对比 → 决定保留”的快速迭代。
- **同一个 8 小节工程贯穿五个阶段**：用户只写一次 8 小节，后续每节课在同一工程上叠加歌词、配器、录音、混音与母带层，每课只改一个变量，用版本快照做前后对比。
- **现状**：作曲、编曲骨架已可用（旋律/和弦/贝斯/鼓、扩展合成音色、乐段编辑/重排/复制/试听、MIDI/JSON 导出、本地音频分析与哼唱测评）；作词、可唱性检查、录音音频轨、调音台、离线 WAV、母带与成品导出缺失。
- **优先级**：
  1. **P0（Phase A）**：词曲 + 编曲补全为 8 小节可听闭环，落地歌词轨、可唱性检查、轨道基础参数、快照 A/B、离线 WAV 导出。
  2. **P1（Phase B）**：8 小节音频轨录音/导入 + 轻量调音台 + 混音诊断与混音导出。
  3. **P2（Phase C）**：轻量母带总线与响度反馈 + DAW 交接包（完整 3 分钟曲式不在学习主线）。
- **一句话验收**：零基础用户能在 8 小节工程里走完五个阶段，每次只改一个变量，听见并看见前后差异，导出可听成品，并知道如何迁移到完整歌曲或 DAW。

---

## 1. 目标与非目标

### 1.1 五阶段学习目标

| 阶段 | 用户能做什么 | 8 小节交付物 | 关键评估证据 |
|---|---|---|---|
| **词曲** | 把想表达的话写成 1–2 句歌词并配到 8 小节旋律/和弦上；判断句子是否顺口、旋律是否适合人声 | 带歌词对位的 8 小节工程（MIDI/JSON） | 歌词修改记录、对位/押韵/可唱性检查结果、完成前检查 |
| **编曲** | 为 8 小节安排旋律/和弦/贝斯/鼓与音色层次，做出 A/B 段进退层与前后版本对比 | 多轨 8 小节工程 + 配器开关/音色设置 + MIDI | 配器版本对比、段落层启用记录、试听循环行为 |
| **录音** | 在同一个 8 小节伴奏上录/导入一条人声或乐器，对齐小节、裁剪、淡入淡出、多 take 选一 | 含音频轨的 8 小节工程（音频本地保存） | 录音/导入记录、对齐与剪辑操作、take 选择结果 |
| **混音** | 给各轨设音量/声像/EQ/压缩/混响发送与总线，让人声/主旋律清晰；用 A/B 听见变化 | 混音参数 + 8 小节混音 WAV | 混音前后对比、电平/频段/削波诊断、混音导出 |
| **母带** | 在总线做轻量限制与响度检查，匹配参考响度，导出可分享成品 | 8 小节成品 WAV + 响度报告 | 响度读数、峰值/削波检查、母带前后对比、成品导出 |

### 1.2 为什么固定 8 小节

- **快速迭代**：4+4 两段足以形成对比（主歌感/副歌感、留白/抬升）；80–100 BPM 下循环约 20–25 秒，编辑与复听反馈以秒计。
- **认知负荷可控**：每节课只改一个变量（一个音、一句词、一层配器、一条发送量），符合零基础成人学习节奏。
- **能力可迁移**：8 小节是“积木”，后续做完整歌时把多个 8 小节块拼接并赋予段落角色即可；学习阶段不引入长曲式管理成本。
- **与现有实现一致**：当前工程、播放、检查、版本对比和 MIDI 导出都已围绕 8 小节设计；`4–16` 小节和自定义乐段保留为进阶探索，不进入默认课程目标。

### 1.3 迭代闭环（所有阶段共用）

1. 选择一个 8 小节练习（对应一个阶段与一个变量）。
2. 系统自动/用户手动保留当前版本快照。
3. 用户只改一个变量（词、音、配器、录音、混音参数、母带参数）。
4. 循环/局部试听，实时或离线得到客观反馈（规则检查、音频分析、响度读数）。
5. A/B 对比两个快照；用户决定保留或回退。
6. 记录事件与形成性评估，进入下一步。

### 1.4 非目标与边界

- **不生成**：不生成歌词、旋律、MIDI、音频或混音；AI 只做诊断、解释、候选项与练习题编排，保持只读 `CoachResponse` 契约。
- **不在学习主流程做完整歌/DAW**：不做 3 分钟完整曲式时间线、多轨 comping、复杂自动化、专业母带链、发行/社区/支付。
- **不绑定 DAW**：平台内完成 8 小节学习闭环；需要重工程时通过 MIDI/分轨/工程说明包交给 DAW，完成后再导回平台做诊断。
- **隐私默认本地**：录音与音频默认保存在浏览器 IndexedDB，不上传；如需上传必须单独同意并明确保留期。
- **不夸大分析能力**：混音诊断与响度读数定位为学习反馈，不包装成专业验收或临床结论；分析结论需展示置信度与局限说明。

---

## 2. 现状盘点（2026-12-16）

成熟度定义：**L0 未实现 / L1 仅课程文案 / L2 可操作原型 / L3 学习闭环（工具 + 练习 + 反馈 + 快照 A/B + 导出）**。

| 阶段 | 已有能力 | 主要缺口 | 当前成熟度 |
|---|---|---|---|
| **作词** | 路线规划输入“想说的话”；课程地图有主题/押韵/Hook 占位课 | 歌词轨、按小节/行对位、字数/音节检查、押韵/重音/停顿提示、核心句改写任务；歌词与旋律音符的对应；可唱的换气/句长约束 | L1 |
| **作曲** | 旋律钢琴卷帘（音高/时值）、和弦与进行模板、七和弦/斜杠转位、调式/速度/情绪参数；4–16 小节工程；`audio-analysis.js` 可估调性/BPM/和弦/实验性单音旋律；哼唱/听辨测评 | 人声可唱性检查（音域、大跳、呼吸、句长）；8 小节默认约束与课程锁定；词曲对位反馈 | L2 |
| **编曲** | 四类轨（旋律/和弦/贝斯/鼓）、多合成音色（钢琴/电钢/吉他/失真/弦乐/风琴/铺底/贝斯等）、逐小节鼓组（含 fill/切分）、乐段增删改/复制/上下移/试听/循环、MIDI 导出 | 段落级配器开关、每轨音量/声像/Mute/Solo、音色简化参数、编曲版 A/B 对比、8 小节内多版对比与课程化练习 | L2 |
| **录音** | `MediaRecorder` 仅用于 5 秒哼唱测评；可上传音频做本地 DSP 分析 | 工程内音频轨、录音进工程/外部导入、预备拍与节拍器、小节对齐、裁剪/淡入淡出、多 take 选择、音频与合成轨同步循环、IndexedDB 本地存储 | L0（仅测评录音） |
| **混音** | 播放引擎内部固定 `master.gain` 与固定混响发送；`audio-analysis.js` 可粗估空间/动态 | 调音台：每轨增益/声像/Mute/Solo、三段 EQ、压缩、混响/延迟发送、总线、电平表、自动化；混音诊断、参考对比、混音 WAV/分轨导出 | L0 |
| **母带** | 课程地图占位；无实际工具 | 总线 EQ/压缩/限制器、响度表（近似 LUFS/峰值）、参考响度匹配、母带成品 WAV 导出、响度报告 | L1 |

**可复用资产**：`prototype/demo-data.js`（工程模型、乐段/配器/版本对比、路线）、`demo.js`（编辑器 UI、快照、事件）、`journey-audio.js`（可选音色合成、鼓组、循环排程）、`logic.js`（和弦/调式/MIDI）、`audio-analysis.js`（客观分析）、`storage-adapter.js`/`state-model.js`（本地存储与迁移）、`event-model.js`、`data-export.js`、`llm-contract.js`（只读 AI 契约）、`center-data.js`（课程目录占位）。

---

## 3. 目标架构与数据模型

### 3.1 同一个 8 小节工程贯穿五阶段

在现有工程模型上扩展（向后兼容旧工程与 JSON 导入，必要时升级状态存储 schema 并写迁移）：

```text
project = {
  // 现有：速度/拍号/调性、旋律音符、和弦、贝斯、鼓组、乐段、配器、音色
  bars: 8,                              // 学习阶段默认固定 8；4–16 仅进阶实验
  sections: [{ id, name, role, startBar, bars, instrumentsEnabled }],
  lyrics: {
    lines: [{ id, text, startBar, beats, noteIds / syllableMap }]
  },
  audioTracks: [{
    id, name, kind: 'vocal' | 'instrument',
    startBar, startStep, offsetSec, durationSec,
    blobRef,                            // IndexedDB 引用，不直接塞进 JSON
    trim: { startSec, endSec }, fadeIn, fadeOut,
    takeGroup, selected, recordMeta
  }],
  mix: {
    tracks: {
      melody: { gain, pan, mute, solo, eq: { low, mid, high }, comp: { threshold, ratio }, reverbSend, delaySend },
      chords: { ... }, bass: { ... }, drums: { ... },
      // audioTracks 各自一条通道
    },
    master: { gain, limiter: { enabled, threshold, release }, targetLufs }
  }
}
```

- `sections.role`：学习阶段用 `verse`（前 4 小节）/ `chorus`（后 4 小节）等轻量标签即可，不引入长曲式排程。
- 版本快照 `compareProjects` / `applyProjectSnapshot` 扩展覆盖：歌词、配器启用开关、混音参数、母带参数、音频轨元数据（音频 Blob 本体只保存引用，不复制）。
- 学习阶段默认锁定 `bars = 8`；高级输入框可保留 4–16，但课程任务与完成检查按 8 小节判定。

### 3.2 模块划分（延续 Phase 2 纯函数 + UMD + 单测模式）

| 模块（新增/改造） | 职责 |
|---|---|
| `lyrics-model.js`（新） | 歌词行增删改、行→小节映射、字数/音节统计、句尾押韵粗判、重音/停顿提示、核心句练习检查；纯函数 |
| `vocal-check.js`（新，或并入 `logic.js`） | 8 小节旋律可唱性：音域、连续大跳、单句长度/换气、音节密度；输出可解释提示，不强制改写 |
| `mix-model.js`（新） | 每轨通道条默认值、预设归一、Mute/Solo 逻辑、混音参数差异对比、混音前后快照 |
| `audio-track-model.js` + `audio-store.js`（新） | 音频轨放置/对齐/裁剪/淡入淡出/take 选择；IndexedDB Blob 存取、配额失败降级与清理 |
| `offline-render.js`（新） | `OfflineAudioContext` 离线渲染 8 小节（混音与母带），WAV PCM 编码、峰值保护、进度；复用共享排程器 |
| `loudness.js`（新） | 纯 JS 峰值/RMS/近似 LUFS 计算与测点说明 |
| `journey-audio.js`（改造） | 抽出“向任意 `BaseAudioContext` 排程/建图”的共享函数，让实时播放与离线渲染走同一条混音/母带链路，避免两套结果 |
| `demo-data.js`（改造） | 工程扩展字段规范化、版本对比、旧工程迁移、事件摘要 |
| `demo.js` / `demo.html` / `demo.css`（改造） | 歌词面板、可唱性提示、配器开关、轨道条、录音/音频轨、调音台、母带面板、A/B 对比与导出 UI |
| `event-model.js` / `data-export.js` / `state-model.js` / `storage-adapter.js` | 新事件标签与分类、导出字段、状态迁移、可选 IndexedDB 存储后端 |
| `center-data.js` / 课程内容 | 五个阶段课程从占位改为挂在 8 小节工程上的互动练习与完成标准 |
| `llm-contract.js` / `docs/theory/03_backend_contract_draft.md` | 阶段教练只读契约与字段/事件草案同步 |

### 3.3 存储、导出与隐私

- 音频 Blob 存 IndexedDB，localStorage 只存工程元数据；导出 JSON 默认只含音频轨元数据与引用；清空数据时同步删除 Blob。
- 导出 WAV 由用户显式点击生成并下载，不自动上传。
- 新增事件建议：`lyrics_edited`、`lyric_check_run`、`vocal_check_run`、`section_instruments_changed`、`track_mix_changed`、`audio_track_recorded`、`audio_track_imported`、`audio_track_edited`、`mix_diagnosis_run`、`project_wav_exported`、`mastering_changed`、`loudness_checked`、`daw_package_exported` 等（实现时纳入 `event-model.js` 与后端契约）。

### 3.4 技术栈与轻后端策略

**原则：沿用当前技术栈，不引入新框架；学习闭环 Phase A–C 纯前端本地可跑，后端按需、先轻后重。**

| 层次 | 选型（沿用当前栈） | 本计划约束 |
|---|---|---|
| 前端 | 原生 HTML / CSS / JS（UMD 纯逻辑模块、零构建依赖） | 继续在 `prototype/` 上扩展；不引入 React/Vue/TS/打包器；新逻辑按现有模块方式抽离并接入 `npm test` |
| 浏览器音频 | Web Audio API（`AudioContext` / `OfflineAudioContext`）、`MediaRecorder`、IndexedDB | 不引入第三方音频库或生成式音频模型；WAV 编码/响度计算用纯 JS；音频默认本地 |
| 数据存储（本地） | `storage-adapter.js`（localStorage 信封 + IndexedDB 音频 Blob） | 延续 schema 版本化与迁移；保持可替换后端适配器接口 |
| 轻后端（需要时） | Python + FastAPI + SQLAlchemy ORM + Pydantic | Phase A–C 不依赖后端；最早只在 Phase D/总纲 Phase 3 后按需启动一个最小 FastAPI 服务（事件批量、工程/进度同步、只读分析/LLM 代理），不做微服务拆分、不先上 Java BFF 网关/消息队列 |
| 数据库与中间件 | 复用 `~/Workspace/infra` 的 MySQL 3306 / Redis 6379 / MinIO 9000·9001 | 每项目独立 MySQL 库（先登记 `~/Workspace/RESOURCES.md`，禁止写入既有库），只用 SQLAlchemy ORM，**禁止物理外键**；Redis/MinIO 按需接入且逻辑隔离（独立 DB index/key 前缀与独立 bucket），不重复部署、不改共享中间件 |
| 后续按需演进 | 业务核心变重后再按既有架构补 Java Spring Boot BFF 与 Python AI 服务分层 | 先证明单服务不够用，再拆分；接口保持 REST JSON `/api/v1/` 与既有契约 |

**轻后端落地边界**：
- **不阻塞前端**：Phase A–C 的所有功能（歌词、编曲、录音、混音、母带、导出）必须离线/本地可用；后端只是可选的同步、账号与集中复盘能力。
- **接入方式**：沿用现有 `storage-adapter` 的可注入适配思路，增加远端适配器；事件批量上报幂等、工程同步带版本号做乐观锁；离线优先，网络失败不丢本地数据并给出可检测状态。
- **资源与合规**：任何端口/库/Redis/桶使用前先读 `~/Workspace/RESOURCES.md` 并用 `ss -ltn` 复核，先登记后使用；发现冲突立即停止，不清理/杀进程；音频上传默认关闭，需单独同意并明确保留期。
- **依赖控制**：前端保持零外部依赖；后端仅安装 `requirements.txt` 中必要的最小依赖（FastAPI/uvicorn/SQLAlchemy/Pydantic 等），在项目独立 `.venv` 中运行，不引入重型框架或运维组件。

---

## 4. 分阶段演进路线

> 阶段编号使用 Phase A/B/C，避免与总纲 `02_evolution_plan.md` 的 Phase 0–4 混淆。三者都建立在当前纯前端静态原型上，不依赖后端启动；后端同步与账号体系仍按总纲 Phase 3 节奏推进。

### Phase A（P0）词曲 + 编曲：8 小节可听闭环 + 离线 WAV

**目标**：用户在 8 小节内完成“写词 → 配旋律/和弦 → 简单编曲 → 版本对比 → 导出 WAV”，形成第一个完整学习闭环。

| 编号 | 工作项 | 说明与落点 |
|---|---|---|
| A1 | 歌词轨与词曲对位 | `lyrics-model.js` + 编辑器面板：8 小节内按行/按小节对齐；字数/音节统计、句尾押韵粗判、重音/停顿提示（启发式，展示局限）；复用 `lyrics-theme` / `lyrics-rhyme` / `lyrics-hook` 课程改为 8 小节任务 |
| A2 | 人声可唱性检查 | 基于当前旋律给出音域、连续大跳、句长/换气、音节密度提示；用户手动修改，AI/规则不自动改音；`vocal-check` 纯函数 + 单测 |
| A3 | 编曲层次与轨道基础参数 | 乐段级乐器启用（如后 4 小节进鼓/加弦乐）；每轨基础音量/声像/Mute/Solo；提供 2–3 个 8 小节配器预设；保留现有音色与鼓组能力 |
| A4 | 版本快照扩展与 A/B 对比 | 快照覆盖歌词、配器开关、轨道基础参数；课程“改一版”自动生成新快照，可切换试听/恢复/对比摘要 |
| A5 | 离线 WAV 导出（8 小节） | 重构 `journey-audio.js` 共享排程；`OfflineAudioContext` 4/4 或 3/4 按工程拍号渲染完整 8 小节（含尾音），PCM 16-bit WAV 下载；峰值保护与简单归一选项；提供舍入/时长测试 |
| A6 | 课程、事件与契约同步 | 课程映射到 8 小节互动任务；新增事件标签/分类；`data-export.js` 导出歌词/配器/混音字段；同步 `03_backend_contract_draft.md`、E2E 与单测 |

**Phase A 完成定义（DoD）**：
- 从空白 8 小节工程开始，用户能填写 2 句歌词、看到对位/可唱性提示、调整配器并切换前后两个快照、循环试听、导出 8 小节 WAV；
- `npm test`、`npm run e2e` 覆盖歌词编辑/检查、配器开关、快照对比、WAV 导出主路径；
- 课程目录里词曲/编曲基础课不再是纯占位，至少各 1 节可完成练习。

### Phase B（P1）录音 + 混音：把 8 小节从合成稿变成真实混音

**目标**：用户能在同一个 8 小节工程里录/导入一条人声或乐器，并用轻量调音台完成有听感依据的混音。

| 编号 | 工作项 | 说明与落点 |
|---|---|---|
| B1 | 音频轨与录音/导入 | 浏览器录音（预备拍、节拍器、输入电平、8 小节自动停止）+ 本地音频文件导入兜底；音频轨入工程、小节对齐、裁剪、淡入淡出、多 take 选一、与伴奏同步循环；Blob 存 IndexedDB，录音权限与隐私说明前置 |
| B2 | 轻量调音台 | 每轨通道条：增益/声像/Mute/Solo、三段 EQ（BiquadFilter）、压缩（DynamicsCompressor）、混响/延迟发送；总线与电平表；实时播放与离线渲染共享建图函数 |
| B3 | 混音导出与分轨 | 导出含混音参数的 8 小节 WAV（立体声 PCM 16-bit）；可选导出分轨（干声/各轨或总线前）供 DAW 使用；文件命名与事件记录 |
| B4 | 混音诊断与 A/B | 对用户导出的混音/当前工程复用 `audio-analysis.js` 给客观反馈：峰值/削波、响度粗值、频段平衡、人声/主旋律遮蔽启发式、动态；可选参考音频仅本地对照响度/频段；AI 只给问题说明与 2–3 个候选项，参数由用户手动改；保留混音前后 A/B |
| B5 | 课程、事件与契约同步 | `recording` / `vocal-recording` / `mixing` / `mix-eq-comp` / `mix-space` 课程改为 8 小节任务；补充事件、导出结构、E2E（录音权限可用 mock/导入文件路径确保 CI 稳定）与单测 |

**Phase B 完成定义（DoD）**：
- 用户能在 8 小节伴奏上录制或导入一条音频轨、对齐并裁剪，然后用调音台调整至少 2 轨的增益/声像/EQ/发送量，导出混音 WAV；
- 混音前后的快照可 A/B 对比，诊断反馈可操作且不替用户改参数；
- 音频轨数据本地保存，清空/导出行为符合隐私说明；测试与 E2E 通过。

### Phase C（P2）母带 + DAW 衔接：形成可分享成品与迁移路径

**目标**：用户在 8 小节内理解母带的作用（响度、峰值、动态、参考匹配），导出可分享成品；需要完整歌时能把 8 小节成果带到 DAW。

| 编号 | 工作项 | 说明与落点 |
|---|---|---|
| C1 | 轻量母带总线与响度反馈 | 总线 EQ/压缩/限制器；`loudness.js` 计算峰值、RMS、近似 LUFS（注明算法为近似教学值）；响度报告与母带前后 A/B；目标仅作提示（如不削波、峰值不超上限、响度落入用户选定范围） |
| C2 | 成品 WAV 导出 | 含母带链的 8 小节成品 WAV（PCM 16-bit）；文件名含版本/速度/调性；导出事件与响度报告摘要 |
| C3 | DAW 交接包 | 导出/整理：现有 MIDI + 分轨 WAV + 工程说明 JSON（速度、拍号、调性、8 小节结构/段落角色、和弦进行、歌词、混音备注、导出时间）；支持导回外部成品音频做本地分析对比；不依赖构建工具或第三方库 |
| C4 | 录音/混音/母带课程收口 | `mastering` / `master-reference` / `daw-*` 课程改为 8 小节任务与完成标准；补齐阶段自评 rubric；可选发行/版权基础课（仅课程与检查清单，不做发行工具） |

**Phase C 完成定义（DoD）**：
- 用户能把 8 小节混音稿做轻量母带处理，查看响度/峰值/削波反馈，导出成品 WAV 与响度报告；
- 能一键得到含 MIDI、分轨/说明的 DAW 交接包；导回外部音频后可在平台做本地分析与版本对比；
- 五阶段课程在 8 小节工程上形成闭环，质量门禁与用户测试脚本同步更新。

### Phase D（后续，暂不启动）完整歌与平台化

以下不在本次五阶段学习主线内，待 Phase A–C 闭环与实际用户测试通过后再评估：

- **8 小节积木拼完整歌**：多个 8 小节块编排、段落角色（Intro/Verse/Pre/Chorus/Bridge/Outro）、能量曲线与 3 分钟曲式；仍由用户编排，AI 只建议。
- **云端同步与账号**：按 `03_backend_contract_draft.md` 与总纲 Phase 3 推进；采用 3.4 的轻后端策略（先单个最小 FastAPI 服务 + 独立 MySQL 库，Redis/MinIO 与 Java BFF 按需再上）；音频上传默认关闭，需单独同意、保留期与删除能力。
- **进阶能力**：更多真实采样音源、自动化曲线、多轨 comping、协作、发行/版权流程。

---

## 5. 教学与交互设计：每课固定模板

为了让五个阶段都用同一套 8 小节快速迭代体验，课程卡片统一采用以下结构：

| 环节 | 内容要求 |
|---|---|
| 1. 目标 | 一句可验证的 8 小节产出（如“写出 2 句能唱的副歌句”） |
| 2. 聆听 | 使用现有教学资产或合成示例，指出要听的一个特征（对应一个变量） |
| 3. 动手 | 在现有 8 小节工程上只改一个变量；保留旧快照 |
| 4. 即时检查 | 规则/分析反馈（对位、可唱性、频段、响度），展示置信度与局限 |
| 5. 循环试听 | 8 小节循环或仅 A/B 段试听，支持节拍器 |
| 6. A/B 对比 | 快照切换与差异摘要，用户自己判断是否更好 |
| 7. 复盘提问 | 1–2 个苏格拉底式问题（“哪一版更像你想说的？为什么？”） |
| 8. 完成标准 | 可核验的清单（非单一分数），写回进度与评估 |

**各阶段 8 小节练习示例**：

- **词曲**：为 4+4 小节旋律写 2 句歌词（每句控制在可唱音节数内，句尾有呼应/押韵），只改第 2 句后对比两版。
- **编曲**：前 4 小节仅钢琴 + 贝斯，后 4 小节加鼓与弦乐；只听配器变化带来的抬升，对比前后。
- **录音**：在 8 小节伴奏上录/导入第 1 句人声到音频轨，对齐第 1 小节并裁掉开头空白，对比与 MIDI 旋律的差别。
- **混音**：只调人声/主旋律轨的低频切除与混响发送量，目标是主旋律清楚可辨；用混音前后 A/B 判断。
- **母带**：在总线上开启轻量限制器并对照参考响度，检查无削波；导出成品 WAV 并记录响度读数。

---

## 6. 质量门禁、评估与技术原则

1. **纯逻辑优先**：新能力（歌词检查、可唱性、混音参数、音频轨模型、响度、离线渲染配置）抽成可脱离 DOM/浏览器单测的模块，沿用 UMD + `*-test.js` + `npm test` 接入模式。
2. **实时/离线一致**：实时播放与离线导出必须共用排程/建图逻辑；用固定工程对渲染时长、通道数、峰值/静音段做回归断言，防止导出与试听不一致。
3. **浏览器能力兜底**：`OfflineAudioContext`、`MediaRecorder`、IndexedDB 均需特性检测与可读降级提示；录音不可用时保留“导入本地音频文件”通路；E2E 对录音用文件导入或 mock 保证稳定。
4. **性能与存储**：8 小节离线渲染不阻塞主线程交互，目标数秒内完成；IndexedDB 写入/读取异步化；配额失败时提示并保留工程元数据；单条 8 小节录音保持轻量。
5. **分析与评估口径**：混音/响度反馈属于教学启发式，需在 UI 与文档展示局限；评估延续形成性、多维、非贴标签原则，新增五阶段自评/作品 rubric 与过程指标（迭代次数、A/B 使用、阶段完成、导出次数）。
6. **契约同步**：每阶段落地时同步 `event-model.js`、`data-export.js`、`state-model.js` 迁移、`docs/theory/03_backend_contract_draft.md`、`docs/research/user-test-v0.md` 任务脚本与 `README.md`。
7. **用户验证**：Phase A 完成后先做小规模零基础测试（重点观察 8 小节内是否愿意反复改、歌词/配器提示是否听得懂），再进入 Phase B；Phase B 后重点验证录音门槛与混音反馈是否可操作。

---

## 7. 风险与应对

| 风险 | 表现 | 应对 |
|---|---|---|
| 学习闭环膨胀成完整 DAW | 范围滑向长曲式、多轨 comping、复杂自动化，迭代变慢 | 坚持 8 小节默认、每课一个变量；完整歌与高级功能放 Phase D；DoD 明确排除项 |
| 浏览器录音/设备差异 | 权限拒绝、设备不识别、移动端限制、延迟 | 特性检测 + 导入音频文件兜底；预备拍与对齐辅助；显示本地处理与权限说明；E2E 用导入路径 |
| 实时与离线渲染不一致 | 导出 WAV 与试听电平/音色不同 | 共享排程/建图函数；离线渲染回归测试；新音色/效果器同时覆盖两条路径 |
| IndexedDB 配额与数据丢失 | 录音占用大、隐私模式受限、清空不彻底 | 限制单条 8 小节长度、提示占用、失败降级仅保留元数据；清空/导出统一管理；导入导出提示本地属性 |
| 分析反馈误导 | 频段/响度/混音诊断被当成专业结论 | 标注教学近似值与置信度，给可解释依据和候选项；不自动修参数；保留规则边界说明 |
| 课程内容再次占位化 | 有工具没课，或课程只有文字 | 每阶段 DoD 强制至少 1 节可完成 8 小节互动课；先做词曲/编曲/混音核心课 |
| 兼容与迁移成本 | 旧工程/存储读取失败 | 新增字段均给默认值与规范化；升级 schema 写迁移与单测；`data-export` 与新字段同步 |

---

## 8. 里程碑与建议顺序

| 里程碑 | 范围 | 退出条件（DoD 摘要） |
|---|---|---|
| **M1 · Phase A** | 歌词轨、可唱性、编曲开关/轨道基础参数、快照 A/B、离线 WAV、课程与契约 | 8 小节词曲 + 编曲 + 两版对比 + WAV 导出可用；单测/E2E 通过；至少 2 节互动课 |
| **M2 · Phase B** | 音频轨录音/导入、轻量调音台、混音诊断、混音 WAV/分轨 | 8 小节录/导入音频轨 + 混音 + A/B + 混音导出可用；本地隐私行为通过检查 |
| **M3 · Phase C** | 母带总线、响度反馈、成品 WAV、DAW 交接包、课程收口 | 五阶段 8 小节学习闭环完整；成品导出与 DAW 交接可用；用户测试脚本更新 |

**建议执行顺序**：A1/A2（词曲）→ A3/A4（编曲/快照）→ A5（离线渲染，B/C 复用）→ A6（课程与测试）→ B1（音频轨）→ B2（调音台）→ B4/B3（诊断/导出）→ B5 → C1/C2 → C3/C4。每完成一个独立模块按项目规范跑 `npm test`（必要时 `npm run e2e`）并记录到 `docs/memory/00_project_brief.md`。

---

## 9. 与现有总纲的关系

- 本计划是 `02_evolution_plan.md` 在“歌曲制作五阶段”上的垂直切片，**不替代总纲**，也不改变总纲 Phase 3 后端的启动门槛（真人用户测试、资源登记、真实评估数据）。
- 五阶段闭环全部面向当前纯前端原型实现，音频与录音默认本地；云端同步、账号、音频上传属后续 Phase D/总纲 Phase 3。
- 所有开发继续遵守 `AGENTS.md` 的项目边界与共享中间件只读规则；本地静态服务端口沿用已登记资源。

---

## 10. 工程实施原则（所有阶段强制）

本计划的每个阶段、每个功能与每次代码改动都必须遵守以下原则（同步固化在项目根目录 `CLAUDE.md`，每次动代码前可见）：

1. **数据库严禁使用物理外键**：任何数据库设计、建表、ORM 模型、迁移中禁止 `FOREIGN KEY` / `REFERENCES` / ORM 外键约束；表间只用逻辑 ID 关联，引用完整性与删除一致性由应用层校验、事务与清理任务保证。
2. **所有环节可量化、可追溯、可测试、可检测**：
   - 每个功能/课程/评估都有清楚的可核验指标或完成标准（次数、时长、数值、状态变化、检查清单）；
   - 关键操作写入事件日志/版本快照（对象、动作、前后值、时间），支持本地导出与回溯；
   - 新逻辑抽成纯函数并配单测，主路径纳入 `npm test` / `npm run e2e`，渲染/分析/响度有回归基线；
   - 失败、降级、能力缺失、分析置信度与局限都有可检测信号和用户可见反馈，不静默失败。
3. **不硬编码、不重复造轮子、不随意新开层次**：
   - 除确定文案/标签外，参数、阈值、选项、映射、配置、事件名集中定义为常量/配置/模型数据；
   - 新增功能前先盘点并复用现有架构与层次（工程模型、合成排程、音频分析、存储/状态、事件、只读 AI 契约等），能合并进同一层次的合并，不重复造轮子；
   - 确需新模块时说明现有模块为何无法承载，并保持可脱离 DOM 单测；实时播放与离线导出、课程反馈与检查必须共用同一实现。

上述原则同时约束本计划 Phase A/B/C/D 的实现、测试、评估与后续后端契约。

---

## 11. 决策记录

- **2026-12-16**：学习阶段固定 8 小节（默认 4+4），不把 3 分钟完整曲式放进学习主流程；`4–16` 保留为进阶能力。
- **2026-12-16**：同一个 8 小节工程贯穿五阶段，每课只改一个变量，版本快照 A/B 作为核心迭代机制。
- **2026-12-16**：Phase A/B/C 依次补齐词曲/编曲 → 录音/混音 → 母带/DAW 交接；AI 始终只读诊断与建议，不生成音频、词曲或自动改参数。
- **2026-12-16**：录音与音频默认本地 IndexedDB 保存；完整歌拼接、云端音频与专业级母带暂缓至 Phase D。

---

## 11. 实施进度

### 2026-12-16 · Phase A（P0）首版落地

- **A1 歌词轨与词曲对位**：新增 `prototype/lyrics-model.js`（`normalizeLyrics` / `addLyricLine` / `updateLyricLine` / `removeLyricLine` / `countSyllables` / `analyzeLyrics`），工程数据新增 `lyrics.lines[{id,text,startBar,bars}]`；学习面板工程条新增“歌词与词曲对位”编辑区（按小节绑定、音节/旋律音数/句尾字/对位与押韵线索），`lyrics-hook` 等课程步骤同步改为 8 小节可操作任务。
- **A2 人声可唱性检查**：新增 `prototype/vocal-check.js`（`analyzeVocal`：舒适音域默认 A3–E5 可配置、大跳 > 12 半音提示、连续乐句 > 8 拍换气提示），与歌词检查合并为“检查词曲”按钮，写入 `lyric_check_run` / `vocal_check_run` 事件与反馈。
- **A3 编曲层次与轨道基础参数**：新增 `prototype/mix-model.js`；乐段新增 `tracks.{melody,chords,bass,drums}` 开关（默认全开），工程新增 `mix.tracks.{gain,pan,mute,solo}`；`buildBarTracks` 合并乐段开关与 Mute/Solo 为逐小节轨道表；工程 UI 增加乐段轨道勾选与轨道参数滑杆/静音/独奏；`journey-audio.js` 增加四条轨道通道条（音量/声像）并在实时播放与离线渲染共用；MIDI 导出、乐段试听、单小节试听、工程播放配置全部遵循 `barTracks` + `mix`。
- **A4 版本快照扩展**：`compareProjects` / `applyProjectSnapshot` 纳入歌词、乐段配器开关、轨道参数；版本保存/恢复事件输出对应摘要；JSON 导入导出与本地数据导出包含 `lyrics` / `mix` / 乐段 `tracks`。
- **A5 离线 WAV 导出**：新增 `prototype/offline-render.js`（`computeRenderPlan` / `encodeWavPcm16` / `applyPeakGuard` / `renderWav` / `buildWavFileName`）；`journey-audio.js` 抽出 `buildGraph` 与 `initWithContext`，支持 `OfflineAudioContext` 与确定性离线脉冲；工程条新增“导出 WAV”按钮，导出 PCM 16-bit WAV（44.1kHz 立体声、含 1.8s 尾音、0.98 峰值保护）并记录 `project_wav_exported` / `project_wav_export_failed`。
- **A6 课程、事件与契约**：新增事件标签/分类并接入 `event-model.js`；`data-export.js` 导出歌词与轨道参数；`demo-data.js` 课程步骤（lyrics-hook/vocal-melody/arrangement/mix/finish）改为 8 小节可操作任务；同步 `docs/theory/03_backend_contract_draft.md` 第 9 节字段/事件说明与 `docs/research/user-test-v0.md` 可选观察项。
- **验证**：`npm test` 全量通过（60 个 JS 文件语法、资产 5 项、音频基线 8 例、单测 247 项，其中新增 lyrics 5 / vocal 6 / mix 4 / offline-render 6 / audio-engine 3 与 demo-data 集成 3）；`python3 scripts/e2e_smoke.py --server-cmd` 通过，新增 E2E 覆盖添加歌词句→检查词曲、乐段鼓组开关+主旋律音量 0.6、真实浏览器离线导出 WAV 事件元数据校验（含 16 小节工程、peakGuard、sampleRate/channels/bytes/durationSec）。

**下一步**：进入 Phase B（P1）——音频轨录音/导入（IndexedDB 本地存储）、轻量调音台（EQ/压缩/混响延迟发送/总线/电平表）、混音诊断与混音 WAV/分轨导出；复用本阶段 `mix-model` 通道参数、`journey-audio` 建图与 `offline-render` 导出链路，不另开层次。

### 2026-12-16 · Phase B（P1）首版落地：录音/音频轨 + 轻量调音台 + 混音诊断与分轨

- **B1 音频轨与录音/导入**：新增 `prototype/audio-track-model.js`（元数据规范化、增删改、按小节/乐段/单小节切片 `clipsForConfig`、时间跨度与版本 diff）与 `prototype/audio-store.js`（IndexedDB 音频 Blob 存储，无 IndexedDB 退回内存并标明 kind，支持注入 backend 单测）；工程新增 `audioTracks` 元数据（最多 4 条，白名单字段，不把音频二进制写入 localStorage/JSON）。工程 UI 新增“录音 / 导入音频轨”：本地录音（MediaRecorder + 麦克风权限降级提示）、本地音频文件导入（解码取时长）、起始小节/裁剪起点/时长/淡入淡出/类型/名称/删除，记录 `audio_track_record_*` / `audio_track_import_*` / `audio_track_edited` / `audio_track_removed` 事件；清除/重置同步清空 IndexedDB。
- **B2 轻量调音台**：`mix-model.js` 扩展每轨 `eq{low,mid,high}` / `comp{enabled,threshold,ratio}` / `reverbSend` / `delaySend` 并支持动态音频轨通道（`syncMixChannels` / `addMixChannel`，Solo 跨全部轨道联动）；`journey-audio.js` 通道条升级为 音量 → 三段 EQ（lowshelf/peaking/highshelf）→ 可选压缩 → 声像 → 干声/混响发送/延迟发送/实时电平分析，实时与离线共用同一建图；新增 `scheduleAudioClips`（支持 sourceOffset/时长/淡入淡出包络）与 `getTrackLevels()` 实时电平表；`demo.js` 调音台面板覆盖基础四轨与音频轨，含电平表、EQ/压缩折叠区与混音诊断结果。
- **B3 混音导出与分轨**：`offline-render.js` 拆分 `renderPcm`（未做峰值保护的原始声道，供诊断复用）与 `renderWav`；混音 WAV 导出会先预解码 IndexedDB 音频轨并挂到 `config.audioClips[].buffer`，与实时播放共用排程；新增“导出分轨”（逐轨离线渲染 WAV，保留乐段配器与轨道参数、不受当前静音/独奏影响），记录 `project_stems_exported` / `project_stems_export_failed`，混音 WAV 事件补充 `audioTrackCount/audioClipCount/audioClipsRendered`。
- **B4 混音诊断**：新增 `prototype/mix-diagnosis.js`（纯函数 `measureChannels` / `diagnoseMix`）：峰值、RMS、峰值因数、削波采样数、低频/高频能量占比（复用 `audio-analysis.js` 特征）、动态范围、音频轨低频遮蔽启发式；输出可量化 metrics 与可解释 issues（warn/info），明确教学启发式局限；`demo.js` 新增“混音诊断”按钮，离线渲染混音 → 分析特征 → 诊断 → 写入 `mix_diagnosis_run` / `mix_diagnosis_failed` 事件与课程反馈。
- **B5 课程、事件与契约**：新增 Phase B 事件标签与分类并接入 `event-model.js` / `event-model-test.js`；`data-export.js` 导出 `audioTracks` 元数据（不含 Blob）；课程步骤（mix/finish）更新为调音台/压缩/EQ/发送/诊断/分轨任务；同步 `docs/theory/03_backend_contract_draft.md`、`docs/research/user-test-v0.md`、`README.md`。
- **验证**：`npm test` 全量通过（66 个 JS 文件语法、资产 5 项、音频基线 8 例、单测 268 项；新增 audio-track-model 5 / audio-store 4 / mix-diagnosis 5 / audio-engine +2 / offline-render +1 与 demo-data 集成 3）；`python3 scripts/e2e_smoke.py --server-cmd` 通过，新增 E2E 覆盖真实文件导入音频轨（IndexedDB 持久化）、音频轨对齐/裁剪/淡入、调音台音频轨音量 + 主旋律 EQ/压缩/延迟发送、带音频轨混音 WAV 导出（`audioClipsRendered=1`）以及混音诊断事件/UI 校验。

**下一步**：进入 Phase C（P2）——轻量母带总线（限制器/近似 LUFS 响度反馈/参考匹配）、成品 WAV 与 DAW 交接包（MIDI + 分轨 + 工程说明 JSON）；继续复用 `mix-model`、`journey-audio` 共用建图与 `offline-render` 渲染链路。

### 2026-12-16 · Phase C（P2）首版落地：轻量母带、成品 WAV 与 DAW 交接包

- **C1 轻量母带总线与响度反馈**：新增 `prototype/mastering-model.js`（母带参数规范化/增删改/版本 diff；近似 ITU-R BS.1770 响度测量 `measureLoudness`：K-weighting 高架 + 高通、400ms 块/100ms 步进、-70 LUFS 绝对门限与 -10 LU 相对门限、采样峰值/削波、近似响度范围；`compareToTarget` / `compareToReference` / `diagnoseMastering` 输出目标差值、参考对比与局限说明）。`journey-audio.js` 主链路升级为 master → 母带三段 EQ → 母带压缩 → 限制器 → destination，实时与离线共用；未启用母带时 EQ 归零、压缩回默认安全参数、限制器 ratio=1 透明，保持 Phase B 行为。
- **母带面板与参考/外部音频分析**：`demo.js` 工程条新增“母带”面板：母带总线开关、目标响度、限制器（开关/阈值/释放）、母带 EQ/压缩折叠区；支持“检查响度与母带”（离线渲染 PCM → 近似 LUFS → 报告，写 `loudness_checked` 事件）、“载入参考音频”（本地解码分析响度/频段，写 `reference_audio_loaded`，不保存音频）、“分析外部成品音频”（本地响度/频段/目标/参考对比，写 `external_audio_analyzed`）。
- **C2 成品 WAV 导出**：`offline-render.js` 增加 `includeChannels` 返回最终声道供响度测量；“导出成品 WAV”走完整母带链与音频轨，生成近似 LUFS 响度报告并写 `project_final_wav_exported`（含 mastering 参数、loudness metrics、masteringReport target/reference/issues、audioClipsRendered；失败写 `project_final_wav_failed`）。
- **C3 DAW 交接包**：新增 `prototype/daw-package.js`（`buildProjectNotes` 生成 `music-learning-daw-handoff` v1 JSON：速度/调性/拍号/小节结构/和弦贝斯鼓组/歌词/配器开关/混音与母带参数/音频轨元数据/分轨与 MIDI 文件清单/交接说明；`buildDawPackageFileName` / `summarizeHandoff`）；“导出 DAW 交接包”复用 `renderProjectStems`（分轨默认不含母带总线）+ MIDI + 工程说明 JSON 一次导出，写 `daw_package_exported` / `daw_package_failed`；支持外部成品音频导回本地分析与响度对比。
- **C4 课程、事件与契约**：`finish` 课程步骤改为母带限制器/目标响度检查/成品 WAV/DAW 交接包；新增 Phase C 事件标签与分类；`data-export.js` 导出 `mastering`；同步 `docs/theory/03_backend_contract_draft.md` 第 9 节字段与事件、`docs/research/user-test-v0.md` 可选观察项、`README.md`。
- **验证**：`npm test` 全量通过（70 个 JS 文件语法、资产 5 项、音频基线 8 例、单测 278 项；新增 mastering-model 5 / daw-package 3 / audio-engine +1 / offline-render +1 与 demo-data 集成 1）；`python3 scripts/e2e_smoke.py --server-cmd` 通过，新增 E2E 覆盖母带参数交互（开关/目标 -16 LUFS/限制器阈值 -2 dB/母带压缩/低频 EQ +1）、参考音频与外部成品音频本地分析、响度检查（近似 LUFS/目标/参考对比/报告 UI）、成品 WAV 导出（final-master、母带参数、响度报告、audioClipsRendered=1）、DAW 交接包导出（MIDI + 5 条分轨 + 说明 JSON）校验。

**Phase A–C 学习闭环已按 8 小节主线首版贯通**：词曲（歌词/可唱性）→ 编曲（配器/层次）→ 录音/音频轨 → 混音（调音台/诊断）→ 母带（轻量总线/响度/成品）→ DAW 交接。后续按计划进入 Phase D/用户验证：真实用户测试、8 小节积木拼完整歌与云端/账号按需推进，不在学习主线继续堆重功能。


### 2026-12-16 · 音频轨操作自由度增强（v1.0 体验迭代）

- `audio-track-model.js`：音频轨上限由 4 提升到 8；新增 `startStep`（0–7，小节内 1/8 格位置），`clipsForConfig` 按 `(startBar*8+startStep)/8*barSec` 排程，支持拍级对齐；`trackSpanBars` / `diffAudioTracks` 纳入 `startStep`。
- `demo.js` 音频轨面板重构：每条音频轨显示 8 小节时间轴与波形（读取 IndexedDB Blob 解码缓存峰值数组绘制 canvas），片段可直接拖动移动位置、拖左右手柄裁剪起点/时长（吸附 1/8 格）；保留数值精确输入并新增 `格(1–8)` 与 `◀ 1 拍 / 1 拍 ▶` 微调按钮；新增“复制音轨”（共享 `blobKey`，可分别裁剪/摆放）、“替换音频”（保留位置/淡入淡出，替换源后按引用计数清理旧 Blob）、删除（按当前工程/版本/展示作品引用计数决定是否删除 Blob）。
- 事件与测试：新增 `audio_track_duplicated`、`audio_track_replaced`、`audio_track_replace_failed` 事件；`scripts/e2e_core_journey.py` 扩展拍内对齐（startStep=4）、左右移 1 拍、复制/删除副本、替换音频源校验；`npm test` 与两套 E2E 全部通过。
