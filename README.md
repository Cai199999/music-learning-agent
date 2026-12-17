# 音乐灵感捕获与学习平台（调研 / 原型）

**第一版平台定位（v1.0，2026-12-16）**：面向零基础音乐创作的音乐灵感捕获器和学习平台（类似多邻国）。先捕获灵感（一句话、画面、哼唱/录音、参考音频、真实歌曲案例），再用小步闯关式学习路径与 8 小节实验室，带零基础用户走过词曲 → 编曲 → 录音 → 混音 → 母带；AI 路线规划是其中一个功能，只做分析、规划与反馈，严格不提供 AI 生成/合成音频。

> 正式定位文档：[平台定位 v1.0](docs/theory/06_platform_positioning_v1.md)

## 主入口

**[需求 Demo（当前主原型）](prototype/demo.html)** — 顶部导航：从这里开始（原 AI 路线规划 + 灵感捕获，统一生成/调整学习计划；含新手 4 步引导与探索/即兴 4EX 音块）· 学习中心（初始空状态→还没有学习计划→点击开始规划跳转从这里开始；学习计划只会在用户“确认并添加到学习中心”或开始第一课/主动选课后出现，不会从计划预览/案例预览自动添加；有计划后显示计划卡与掌握度/下一步/复习测评/前后测等个性化进度）· 课程中心（非定制化内容：系统路线、完整课程地图、教学片段库）· 个人中心；8 小节实验室（词曲/编曲/录音/混音/母带）与扒谱复刻练习。

*(早期概念原型：[学习中心](prototype/center.html)、[课程播放器](prototype/journey.html)、[8 小节工作室](prototype/index.html)；后续按定位 v1.0 收拢。)*

## 现在有什么

- [真实歌曲案例拆解](docs/song-cases.md) — 《晴天》《海阔天空》《Love Song》与 4536251 二段式前奏如何映射到平台路径
- [理论基础调研原文](docs/theory/00_theory_basis_user_input.md) — 非正式学习 / 建构主义 / 先声音后符号 / 4EX / 乐感多维量化
- [平台理论基础与差距分析](docs/theory/01_platform_theory_and_gaps.md) — 理论如何约束平台设计、当前缺什么、P0/P1 路线
- [平台演进计划](docs/theory/02_evolution_plan.md) — 整合理论、真实歌曲案例与差距的分阶段路线图与评估设计
- [用户测试 v0 执行包](docs/research/user-test-v0.md) — 知情同意、前测/后测、任务脚本、访谈提纲、成功标准与记录模板
- [教学音频资产库与素材路线评估](docs/assets/README.md) — 自建 Layer A/B 片段（31 个：WAV + MIDI + 元数据 + 难度/风格/skillIds，已接入学习中心与课程聆听任务）与 CC0/CC-BY 使用规则；另有 4 个真实歌曲文字拆解案例 + 3 个平台原创合成学习案例
- **LLM 配置与运行时只读接入**：复制 `.env.example` 为 `.env`，填入 `DEEPSEEK_API_KEY`（或 `LLM_API_KEY`）；运行 `npm run serve:llm`（`scripts/llm_server.py`，Python 标准库，静态服务 + `/api/llm/health` + `/api/llm/chat` 代理，Key 只在服务端注入、不暴露给浏览器）后，打开 `http://127.0.0.1:5183/demo.html`：灵感/路线规划的文字分析会优先调用 LLM，并经 `LLMContract` 做只读校验（2–4 候选、拒绝写工程/音频字段），失败/超时/未配置时自动回退本地规则；页面路线规划页显示 `LLM 只读已连接` 或 `规则模式` 状态；其他检查（音频/歌词/混音/母带）仍使用确定性规则。离线对比评估仍可运行 `npm run eval:intent:llm -- --limit 10`
- **本机只读音频模型（Basic Pitch ONNX，可选）**：`scripts/llm_server.py` 额外提供 `/api/audio/health` 与 `/api/audio/analyze`，把浏览器重采样到 22050Hz 的单声道 WAV 在内存中交给本机 worker（`scripts/audio_model_worker.py` + `scripts/audio_model/nmp.onnx`）做只读复音音符识别，并用纯 numpy 节拍/强拍跟踪（`numpy-beat-dp-v1`）输出只读 BPM、拍点与 4/4 强拍估计，不落盘、不上传云端；安装依赖：`python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements-audio-model.txt`（仅 numpy + onnxruntime，不需要 TensorFlow；模型来自 Apache-2.0 的 basic-pitch 0.4.0，见 `scripts/audio_model/`）。可用时扒谱草稿的旋律优先使用模型复音顶线（`melodySource=model`），速度在 DSP 无 BPM 或模型节拍置信更高时采用节拍跟踪（`bpm.provider=model_beat`，低置信会提示可手动修正），不可用/失败时自动回退浏览器本地 DSP 单音旋律与速度估算；音频分析面板显示复音音符、节拍/强拍与引擎，扒谱面板显示模型状态与旋律来源；响应仍受 `AudioModelClient` 只读契约校验，不写工程、不生成音频；事件 `audio_model_analyzed` / `audio_model_failed` 可追溯。URL 加 `?audioModel=off` 可强制走本地 DSP 回退
- [评估基线（Phase 2 起步）](docs/eval/README.md) — 音频合成样本基线 + 46 条文本意图规则分类基线
- [最小后端契约与数据模型草案](docs/theory/03_backend_contract_draft.md) — Phase 3 预热：实体/API/事件映射/只读 AI 契约/隐私草案
- [工程化前收口与就绪评估](docs/theory/04_pre_engineering_readiness.md) — Phase 2→Phase 3 门槛盘点、质量门禁结果与工程化前待补清单
- [歌曲制作五阶段演进计划](docs/theory/05_song_production_evolution_plan.md) — 词曲→编曲→录音→混音→母带：8 小节学习闭环、现状差距与 Phase A/B/C 路线
- [平台定位 v1.0](docs/theory/06_platform_positioning_v1.md) — 第一版正式定位：音乐灵感捕获器 + 多邻国式学习平台（2026-12-16）
- [学习效果验证方案（Phase 5 执行包）](docs/research/learning-validation-plan.md) — 含学习中心固定 30 题前测/后测独立卷操作说明、多参与者汇总分析脚本与作品盲评流程
- [作品盲评评分表模板](docs/research/work-blind-review-template.md) — 3 名评审 × 表达清晰/结构完整/听感平衡/完成度 1–5 分锚点、盲评编号对照表与汇总脚本
- [系统学习推进计划](docs/theory/09_systematic_learning_plan.md) — 五阶段技能树、掌握度证据、复习与阶段测评、8 小节到完整作品路线
- [技法学习调度 Agent](docs/theory/08_skill_agent_orchestration.md) — 只读工具调度 Agent：查询其他音乐相似技法 + 组装具体学习计划（LLM 规划/回答 + 规则回退）
- [项目简报](docs/memory/00_project_brief.md)
- [一页调研](docs/explainer.html)
- [学习中心（早期原型）](prototype/center.html) — 课程地图 + 基础路线 + AI 路线规划（后续按定位 v1.0 收拢为学习路径/关卡）
- [课程播放器（早期原型）](prototype/journey.html) — 执行系统路线或 AI 路线
- [8 小节工作室（早期原型）](prototype/index.html) — 写 8 小节 + AI 诊断 + 报告
- [原型说明](prototype/README.md)

## 测试

```bash
node prototype/test-logic.js
node prototype/journey-test.js
node prototype/demo-test.js
node prototype/audio-analysis-test.js
node prototype/assessment-test.js
node prototype/llm-contract-test.js
node prototype/llm-client-test.js
node prototype/audio-model-client-test.js
node prototype/learning-model-test.js
node prototype/song-form-model-test.js
node prototype/agent-tools-test.js
node prototype/agent-contract-test.js
node prototype/agent-orchestrator-test.js
node prototype/event-model-test.js
python3 scripts/test_audio_model_worker.py
```

也可以使用 `npm test`（先跑 `npm run check` 项目完整性检查）、`npm run eval:audio`、`npm run eval:intent`、`npm run eval:intent:llm`（需自备 API Key）、`npm run e2e`（E2E 需要 geckodriver 与本地服务，或 `python3 scripts/e2e_smoke.py --server-cmd`）。

**Phase 5 实验数据汇总**：收集参与者导出的学习效果报告/完整数据 JSON 后运行 `npm run aggregate:learning -- <导出目录> --out <输出目录>`（或 `node scripts/aggregate-learning-reports.js <文件或目录...> [--format md|json] [--strict]`）— 输出去标识化 `learning-validation-aggregate.json` 与 `learning-validation-report-v1.md`：前后测配对 t 检验（t/df/双侧 p）、分阶段/逐题正确率、掌握度/测验/作品/复习汇总、三条成功标准判定与数据质量警告；同一参与者多份导出自动取最新并警告，损坏文件可严格模式返回非 0。

**作品盲评汇总**：按 [作品盲评评分表模板](docs/research/work-blind-review-template.md) 收集评分后运行 `npm run aggregate:reviews -- <scores.csv|scores.json...> --out <输出目录>`（`--template <目录>` 生成空白模板与编号对照表，`--strict` 拒绝非法记录时返回非 0）— 输出 `blind-review-summary.json/.md/.csv`：4 维度均值、作品总均分、评审间极差/标准差、评语与数据质量警告（评分表只使用 workId，不含 participantId）。

**v1.0 定位核心旅程 E2E**：`python3 scripts/e2e_core_journey.py --server-cmd`（或 `npm run e2e:journey`）— 从“灵感捕获/文字入口”开始，走通学习路线 → 8 小节实验室（词曲/编曲/录音音频轨/混音诊断/母带响度）→ 成品 WAV 与 DAW 交接包 → 数据导出与事件可追溯校验。

**扒谱复刻练习 E2E**：`python3 scripts/e2e_transcription.py --server-cmd`（或 `npm run e2e:transcription`）— 上传原声并在本地分析 → 把原声放进 8 小节实验室音轨（不再提供 AI 选项草稿/候选确认面板）→ 复用音轨实验室循环听原声 → 添加内置软音源/导入复刻音轨 → 只听我的复刻 / 原声与复刻一起听（`transcription_practice_played` / `transcription_practice_compared` 事件）。**路线规划录音 E2E**：`python3 scripts/e2e_planner_recording.py`（`npm run e2e:recording`，用 Mock MediaRecorder 验证授权门控→录音→分析→把原声放进音轨实验室开始扒谱复刻，真实麦克风需用户浏览器授权）。开放版权实测见 [docs/research/open-license-transcription-test.md](docs/research/open-license-transcription-test.md)。

**技法调度 Agent E2E**：`python3 scripts/e2e_skill_agent.py`（或 `npm run e2e:agent`）— 规则只读调度路径三轮：① 相似技法/其他音乐案例/学习计划 4 工具；② 借用和弦命中《Love Song》+ 学习计划；③ 灵感→相关风格参考乐段→5 步扒谱学习计划→一键载入参考乐段→自动分析→把原声放进音轨实验室开始扒谱复刻；并校验事件日志与 0 JS 错误。LLM 路径由 `agent-*-test.js` mock 覆盖，本机真实 DeepSeek 调用实测 `source=llm`、`answerSource=llm` 且调用 `get_technique_learning_plan` 生成 8 条练习步骤。

**曲式规划器 E2E**：`python3 scripts/e2e_song_form_work.py`（或 `npm run e2e:song-form`）— 灵感路线 → 8 小节实验室写入旋律 → 曲式规划器套用 30 秒副歌（16 小节/4 乐段）→ 主歌—副歌短版（36 小节/5 乐段）→ 3 分钟完整歌曲（64 小节/8 乐段）→ 版本快照与事件校验 → 学习中心作品进阶里程碑 3/3。

**长曲完整链路 E2E**：`python3 scripts/e2e_long_song_pipeline.py`（或 `npm run e2e:long-song`）— 64 小节完整歌曲在 120 BPM 下端到端验证混音诊断、母带响度检查、成品 WAV（约 130 秒）与 DAW 交接包（MIDI + 5 条分轨 WAV + 说明 JSON 的 ZIP），校验事件可追溯与 0 JS 错误。

**学习路径掌握度 E2E**：`python3 scripts/e2e_learning_path.py`（或 `npm run e2e:learning`）— 校验学习中心初始空状态（还没有学习计划→点击跳转“从这里开始”）、通过真实 UI 生成学习计划、学习计划卡与规划 Agent 预留提示、学习效果报告导出事件、五阶段 15 技能面板、复习队列与 5 个阶段测评卡片、运行词曲阶段测评给出未通过原因与事件、随堂测验先答错进入错题回顾并显示解析再答对移除、前测/后测固定 30 题独立卷作答/交卷锁定/前后测对比与逐题解析解锁、下一步推荐真实跳转到对应系统课程、返回学习中心（不含非定制内容、含课程中心入口与计划卡）、课程中心集中展示系统路线/课程地图/教学片段库/探索/新手引导、从课程中心完整课程地图打开新增混音实践课验证四步协议与 checklist，无 JS 错误。

**灵感来源完整作品测试**：`python3 scripts/e2e_dream_butterfly_work.py`（或 `npm run e2e:dream-butterfly`）— 以“灵感来自方大同《梦蝴蝶》”（仅文字灵感，不上传版权音频/歌词）为输入，走通路线分析 → Agent 检索 CC0 参考乐段与 5 步扒谱学习计划 → 载入参考乐段 → 把原声放进音轨实验室并听原声复刻 → 词曲/编曲/录音/混音/母带 → 成品 WAV/DAW 交接包 → 导出校验；测试记录见 [docs/research/dream-butterfly-work-test.md](docs/research/dream-butterfly-work-test.md)。

**案例作品实战测试**：`python3 scripts/e2e_love_song_work.py --server-cmd`（或 `npm run e2e:love-song`）— 以方大同《Love Song》案例为输入，通过真实 UI 完成 8 小节作品（借用和弦 Ab→Eb/旋律/歌词/软音源/混音诊断/母带/成品 WAV/DAW 交接），测试记录见 [docs/research/love-song-case-work-test.md](docs/research/love-song-case-work-test.md)。

## 边界

- 所有音乐决定由用户做；AI 只给只读建议。
- 不接生成式音频模型。
- 课程示例用 Web Audio 合成器 / 预置素材播放。
- 上传/录音可做**浏览器本地 DSP 启发式分析**（调性、和弦、速度、起音、频谱、能量对比 → 技法/相似技法/创作方法/表达候选），不是音频大模型。
- 提供**实验性单音旋律提取**（清唱/哼唱/单音乐器 → 音符序列 → 导出 MIDI）；复音混音不可靠；可选接入本机只读 Basic Pitch ONNX 复音音符识别，但平台仍只写入单一旋律轨（顶线近似）与和弦轨，不自动生成多轨总谱。
- 音频路线进入课程后，会把实测速度、调性、和弦/贝斯与提取到的旋律预填进可编辑的 8 小节工程；可点击删音、钢琴卷帘写/删音符（含 1/2/4/8 格时值）、改当前小节和弦/贝斯、检查调外音/音区/和弦变化/贝斯根音一致性、由用户确认把调外音移到最近调内音，并支持 MIDI 导入（自动识别旋律/和弦/贝斯轨与调性）/导出、工程 JSON 导入/导出、版本对比与恢复、自定义工程总小节数（4–64）与乐段（改名/调整小节数/增删/上下移动/试听/循环/复制）、七和弦与斜杠转位和弦、钢琴/电钢琴/吉他/失真吉他/弦乐/贝斯/风琴/鼓组等合成音色（含逐小节鼓组、切分律动）、循环播放与节拍器；完成本课前会提示工程检查中的问题。
- **歌词与词曲对位（Phase A）**：8 小节工程内添加歌词句并绑定起始/持续小节，显示音节数、对应旋律音数、句尾字与对位/位置提示；`lyrics-model.js` 与 `vocal-check.js` 提供歌词对位、人声可唱性（音域/大跳/换气）检查，只给提示不改词不改旋律；检查与编辑写入事件日志。
- **配器层次与轨道基础参数（Phase A）**：每个乐段可开启/关闭主旋律/和弦/贝斯/鼓组，轨道可调音量/声像/静音/独奏（实时试听、MIDI 导出与 WAV 导出共用 `barTracks` + `mix`）；版本对比扩展歌词/乐段配器/轨道参数差异。
- **离线 WAV 导出（Phase A）**：`offline-render.js` 复用 `journey-audio.js` 排程与混音参数，用 `OfflineAudioContext` 离线渲染当前工程并编码 PCM 16-bit WAV（含尾音、峰值保护与可追溯元数据事件），纯 JS 生成，不接外部音频库。
- **录音 / 导入音频轨（Phase B + 时间轴自由度增强）**：`audio-track-model.js` 管理音频轨元数据与按小节/1 拍内格切片（`startBar/startStep`），`audio-store.js` 把录音/导入音频 Blob 保存在本地 IndexedDB（不上传，工程 JSON 只存元数据与 `blobKey`）；支持最多 8 条音频轨：浏览器本地录音或导入 WAV/音频文件、8 小节波形时间轴（直接拖动片段移动位置、拖左右手柄裁剪起点/时长，吸附到 1/8 格）、起始小节+格(1–8)/◀1拍▶ 微调、裁剪起点/时长/淡入淡出、复制音轨（共享音频源）、替换音频源、删除（引用计数保护 Blob）；音频轨同样支持在乐段行按乐段开启/关闭（如在副歌才进入）；另有多轨时间轴：所有音频轨共用一条可拖动竖线播放头（点击/拖动标尺或竖线手柄定位到 1/8 格，显示时间与第几小节/拍/格，支持“从竖线处播放/停止/回到开头/添加音轨”），播放时竖线实时移动；录音/导入/编辑/复制/替换/删除/拖动播放头均写事件日志。**软音源轨**：点“＋ 添加音轨”提供内置轻量软音源（钢琴/电钢/吉他/失真吉他/弦乐/铺底/风琴/合成主音/贝斯等）+ 音型（长音铺底/柱式和弦/八分分解/根音脉冲），跟随当前和弦进行生成伴奏声部，可一键添加或自定义、改音色/音型/八度，复用调音台通道与乐段开关，最多 6 条；音频能力保持内置轻量通道条，不引入插件体系。
- **轻量调音台（Phase B）**：每轨（主旋律/和弦/贝斯/鼓组/音频轨）可调音量、声像、静音/独奏、三段 EQ、压缩（开关/阈值/压缩比）、混响/延迟发送；实时播放与离线渲染共用通道条建图，播放时显示每轨实时电平表；混音参数纳入版本对比与 JSON 导入导出。
- **混音诊断与分轨导出（Phase B）**：`mix-diagnosis.js` 复用离线渲染 PCM 与 `audio-analysis.js` 特征，输出峰值/RMS/削波/低频高频占比/动态范围与低频遮蔽启发式提示（不当专业验收），并生成可点击的手动候选项（贝斯/鼓组降音量、和弦低切/高频收敛等，点击才应用、不自动修改）；支持导出含音频轨与调音参数的混音 WAV 以及逐轨分轨 WAV；人声可唱性超标时给出删音留休止的手动候选项。
- **轻量母带与响度反馈（Phase C）**：`mastering-model.js` 提供母带参数模型（总线 EQ/压缩/限制器/目标 LUFS）与近似 BS.1770 响度估算（K-weighting + 400ms/100ms 分块 + -70 LUFS/-10 LU 门限，教学近似非认证响度计）；工程条新增“母带”面板：开关、EQ、压缩、限制器、目标响度、总输出增益（`mix.master.gain`）、参考音频本地分析、外部成品音频本地分析与响度/频段对比；响度检查与成品 WAV 使用相同离线渲染参数（尾音 + 峰值保护），偏差时提示可手动调整的总输出增益（不自动应用）；母带参数进入播放、离线渲染、版本对比、JSON 导入导出与本地数据导出；工程条可编辑速度 BPM 与调性。
- **成品 WAV 与 DAW 交接包（Phase C）**：支持导出含母带总线与音频轨的成品 WAV 并附响度报告；`daw-package.js` 生成 DAW 工程说明 JSON（速度/调性/拍号/小节结构/和弦贝斯鼓组/歌词/配器开关/混音与母带参数/音频轨与软音源轨元数据/分轨清单），并把 MIDI + 分轨 WAV + 说明 JSON 打包为单个无压缩 ZIP（纯 JS 实现，无第三方依赖）一次性下载；支持导回外部成品音频做本地分析与响度对比（音频不上传）。
- **扒谱复刻练习（听原声 → 用现有音源/音轨复刻 → 对比）**：扒谱是用户先听原声、自己判断，再用现有音源动手复刻，不是从 AI 选项里选答案。**当前界面关闭 AI 扒谱**：不输出/展示 Basic Pitch 复音音符、单音旋律提取、和弦估计/和弦排列，也不再用音频分析结果自动预填工程和弦或旋律；本地音频分析只保留时长/速度/调性/频谱/能量/技术/表达候选等只读参考特征。路线规划页“扒谱练习”卡片提供“把这段原声放进音轨实验室并开始扒谱”或直接去音轨实验室；原声保存为 8 小节实验室已有音频轨（`原声参考 · <文件名>`），复用 `audio-track-model.js` / IndexedDB / 时间轴 / 软音源轨 / 钢琴卷帘 / 和弦编辑 / 录音与导入：在音轨实验室循环听原声、写旋律/和弦/贝斯/鼓组、添加内置软音源轨或录/导入自己的复刻音轨，再切换“只听我的复刻 / 原声与复刻一起听”对比修正；`transcription-practice-model.js` 生成隔离播放副本（不改原工程）并统计复刻素材，记录 `transcription_practice_played` 与 `transcription_practice_compared` 事件（`audio_track_imported` 带 `context='transcription_practice'`）；旧 `transcription-model.js` / Basic Pitch 客户端代码保留为后续“多音轨扒谱”接入基础，当前不启用。
- **曲式规划器与作品阶段（Phase 4）**：`song-form-model.js` 定义 8 小节草稿 / 30 秒副歌（16 小节，4 乐段）/ 主歌—副歌短版（36 小节，主歌 1/副歌 1/主歌 2/副歌 2/尾奏 5 乐段）/ 3 分钟完整歌曲（64 小节，主歌/预副歌/副歌×3/桥段/尾奏 8 乐段）曲式模板；8 小节实验室工程条新增“曲式规划器”：一键展开和弦/贝斯/鼓组/旋律与乐段配器（高能量副歌自动开启软音源轨），自动保存“套用曲式「…」前”版本快照，记录 `project_form_applied`；显示乐段能量曲线与下一阶段建议；工程总小节数上限扩到 64，音频轨单段时长上限 300 秒支持完整歌曲长录音；DAW 交接包说明 JSON 记录曲式与乐段能量；学习中心“作品进阶里程碑”按真实工程进度判定 8 小节草稿 → 30 秒副歌 → 3 分钟完整歌。
- **系统学习路径与掌握度**：`learning-model.js` 定义五阶段 15 个技能节点与 38 个检查项（先修关系、证据来自课程完成/工程作品/过程事件），学习中心“五阶段能力路径”面板展示总掌握度、下一步推荐、待加强列表与逐阶段技能卡；下一步动作可真实打开课程/8 小节实验室/路线规划并记录 `learning_next_action_opened`；每个技能/课程提供“听 → 模仿 → 创作 → 达标”四步学习协议，学习面板顶部展示当前课程四步卡与对应技能检查项，学习中心技能卡可展开四步练习法；学习中心支持导出“学习效果报告 JSON”（掌握度/阶段测评/作品里程碑/测验/复习/活动概览，供复盘与用户研究）；另有“今日复习队列”（练习中立即到期、已达标 3 天未练提醒、薄弱技能加权；可对复习项评分“记住了/有点模糊/还不熟”，按 1→3→7→14→30 天递增间隔记录 `state.learning.reviewRecords`）、“随堂测验与错题回顾”（30 题五阶段题库（15 技能每个 ≥2 题），每组 5 题，错题优先+答案解析，记录 `state.learning.quizResults`）、“前测 / 后测独立卷（固定 30 题）”（与随堂测验分开保存在 `state.learning.validationPapers.pretest/posttest`，答完 30 题交卷锁定，两卷都交卷后解锁逐题解析与前后测对比，写入学习效果报告 `validation`）与五阶段“阶段通关测评”（按真实证据判定通过/未通过/缺失原因，点击运行记录 `learning_stage_assessed`）；下一步推荐按薄弱分数自适应；系统路线新增 4 节可交互实践课（`recording` 录音基础、`mixing` 混音基础 EQ/压缩、`mastering` 母带与参考响度、`daw-project` DAW 工程与交接包，checklist 交互并接入课程地图/技能检查项）；推进计划见 [系统学习推进计划](docs/theory/09_systematic_learning_plan.md)。
- **技法学习调度 Agent（只读工具调度）+ 灵感驱动扒谱学习计划**：`agent-contract.js` + `agent-tools.js` + `agent-orchestrator.js` 把平台技法库、课程步骤、教学资产、歌曲案例与当前音频/路线上下文封装为 7 个只读工具（当前上下文 / 相似技法 / 其他音乐案例 / 课程搜索 / 具体学习计划 / 灵感参考乐段检索 / 灵感扒谱学习计划）；根据用户灵感/风格查询相关平台原创合成 CC0 教学乐段与歌曲案例示例，生成“听原声 → 用现有音源/音轨复刻 → 对比原声与复刻 → 技法迁移到 8 小节 → 对照验收”的扒谱复刻学习计划，并可在路线分析页与学习面板直接查看、试听参考乐段或一键载入后把原声放进音轨实验室开始复刻；路线规划第 3 步可直接提问“有哪些相似技法？其他音乐怎么用？我该怎么练？”；有 LLM 时由 LLM 只读规划工具调用并汇总回答（`AgentContract` 校验工具白名单、拒绝写工程/生成音频字段、检查必需工具），无 LLM/校验失败自动回退本地规则调度与确定性回答；结果展示相似技法、其他音乐案例、具体步骤/聆听提示/验收标准/教学片段试听及完整调度轨迹；事件 `agent_run_started` / `agent_tool_called` / `agent_run_completed` / `agent_run_failed` 可追溯；详见 [技法学习调度 Agent](docs/theory/08_skill_agent_orchestration.md)。
- **版权/授权确认与可选训练用途同意**：`consent-model.js` 定义两个独立 scope：`audio_rights`（上传/录音前必须勾选“拥有权利或已获合法授权、仅用于个人学习分析、不公开传播未授权内容”，未勾选会阻止分析并记录 `consent_blocked`）与 `training_use`（可选、默认关闭：允许将去标识化的扒谱结果——调性/BPM/和弦/旋律/置信度，不含原始音频/歌词/个人信息——用于改进模型训练，可随时在扒谱面板或个人中心撤回）；所有同意带 `policyVersion`/`grantedAt`/`revokedAt` 并写 `consent_changed` 事件；详见 [训练数据使用与授权治理](docs/theory/07_training_data_governance.md)。
- 全过程本地追踪：主要行为按 `seq/sessionId/时间/视图/routeId/lessonId/projectId/input/output` 记录，可在个人中心筛选、展开明细并导出 `process-events.json`；另有形成性评估、4EX 阶段、真实歌曲案例与借用和弦课程。
