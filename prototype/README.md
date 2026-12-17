# 学习中心 · 表达教学原型

学习中心是**系统学习平台**，也是 AI 路线规划调用的课程/能力数据源。AI 路线规划是学习中心里的一个**功能**，目标是“情感表达 + 创作一首歌”；它不改变学习中心的系统课程。

| 入口 | 文件 | 作用 |
|---|---|---|
| 学习中心（主入口） | `center.html` | 系统课程地图 + 零基础系统路线 + AI 路线规划功能入口 |
| 课程播放器 | `journey.html` | 执行系统路线或 AI 路线 |
| 8 小节工作室 | `index.html` | 写 8 小节 + 诊断 + 报告 |

它们都不生成音频，不替用户写音符。所有音乐决定由用户做。

## 需求 Demo（推荐先看）

**[打开 `demo.html`](demo.html)**

这是按最新需求做的单页 Demo，四个视图：

1. **学习中心**：系统路线 + 完整课程地图。
2. **AI 路线规划**：3 种输入模式（我想做一种音乐 / 我想表达一件事 / 我有一个灵感）+ 参考曲/音频/录音输入（支持浏览器本地解码做真实音频特征分析，见下文“真实音频分析”）。
3. **学习面板**：感受 → 对应技法 → 免费示例片段 → 你来用这个技法 → AI 反馈。
4. **个人中心**：路线、作品、反馈、工程版本的持久化列表。

### 不确定与多选

- AI 分析给 2–3 个候选感受和百分比，不强制一个确定标签。
- 可以多选，也可以选“说不清 / 混合”，路线会合并对应技法。
- 额外给出表达轴：明/暗、冷/暖、疏/密、松/紧、近/远、细/粗，而不是只给一个情绪词。

### 新增感受案例

已加入三个感受案例，路线生成改为“感受 → 技法 → 课程”（`TECHNIQUE_LESSONS` + `lessonIdsForIntent`），不再是固定 6 节模板：

- **对不起 / 抱歉**：下行旋律、句尾留白、柔和音色 → 课程“下行 + 句尾留白”
- **受够了 / 愤怒**：短促动机、重复、失真、突然停顿 → 课程“短促动机 + 突然停顿”
- **夏天结束 / 告别**：主歌克制、上行、尾奏留白 → 课程“8 小节：克制 → 抬升 → 留白”

### 轻量工程层

学习面板底部有一个 8 小节工程条：3 轨（旋律 / 和弦 / 贝斯）、每小节和弦与贝斯、旋律音符点。

- 练习会写入工程：调参数更新速度/空间/低频；写动机更新旋律。
- 可以播放工程、检查工程、保存版本、导出 MIDI、导出 JSON、清空工程。
- 个人中心会列出工程版本，可以恢复。
- 定位是教学沙盒，不是 DAW：没有录音、混音、母带、插件。

### 真实音频分析（实验）

`audio-analysis.js` 在浏览器本地用纯 JS 做 DSP 特征提取（不上传服务器、不依赖外部库），再把特征映射到平台技法库：

- **能接真实音频**：上传 `audio/*` 或麦克风录音；用 Web Audio `decodeAudioData` 解码后混合为单声道，前 60 秒参与分析。
- **输出**：
  1. 特征：时长、估算 BPM、调性、和弦走向、频谱重心、频谱平坦度、低频占比、起音密度、安静比例、前后半能量差与亮度变化；
  2. **检测到的技法**：带置信度与证据（暖音色、柔和音色、下行旋律、逐层加入、二段式反差、主歌克制、低频脉冲、失真、固定音型、短促动机等）；
  3. **相似技法**：按平台技法库的亲缘关系给出“本段也检测到 / 同族可替换练习”；
  4. **创作方法**：从和声骨架、能量结构、旋律节奏、音色织体、结尾过渡五步反推；
  5. **表达了什么片段**：多候选百分比 + 表达轴 + 片段结构，不给确定感受；候选可多选。
  6. **单音旋律提取（实验性扒谱）**：YIN 音高跟踪输出音符名/起始/时值/音域，可点击“导出旋律 MIDI”；适合清唱、哼唱、单音乐器旋律。
- **音频 → 路线闭环**：点击“用音频分析生成路线”会用选中的音频候选感受 + 实测技法（优先映射到 `TECHNIQUE_LESSONS`）生成学习路线；分析页显示“音频实测技法 → 路线课程”，路线页记录来源文件、调性、BPM 与和弦走向；学习面板中途调整感受时保留音频摘要与实测证据。
- **音频 → 8 小节工程**：音频路线进入课程后，8 小节工程会自动预填实测速度、调性、和弦/贝斯进行与单音扒谱得到的旋律（八分音符网格、最多 32 音，超出 8 小节丢弃）；可播放、检查、保存版本、导出 MIDI/JSON 或清空重来。`logic.js` 的和弦/贝斯/音阶表已扩展到 12 个大/小调（含 Eb/Ab/Bb 等降号）。
- **工程调性检查与编辑联动**：工程条显示调性；旋律点可点击删除（悬停显示音名与格位）；相对当前调性的调外音标红。点“检查工程”会指出音频转写旋律里的调外音数量、音名和小节位置；点“把调外音移到调内”会按“优先向下收”就近吸附并去重（用户点击才执行），也可先保存版本再改。
- **编曲检查反馈**：除调外音外，“检查工程”还会检查：旋律音区过低/过高、音域跨度过大、单小节太挤（≥5 音）、旋律集中在少数小节、整段单和弦或连续 ≥5 小节同和弦、贝斯与和弦根音不一致（忽略八度与等音，如 A#2 = Bb2）；干净工程会给出和弦变化数、旋律音域与前后半密度观察。
- **轻量钢琴卷帘编辑**：工程条点“编辑旋律”展开单小节 8 格步进 × 音高网格，可点格子写入/删除音符、切换 1–8 小节、清空当前小节；调外音格与行标红，改动自动保存并与检查/红点联动。编辑器下方还可修改当前小节的和弦与贝斯（改和弦时贝斯自动跟随根音，也可单独改贝斯），工程条同步更新。编辑器提供“试听本小节”与“循环本小节”，工程条提供“循环播放 8 小节工程”；每次循环提前排下一轮，点“停止/停止循环”立即停止并清理定时器；另有按工程 BPM 的**节拍器**开关（强拍 1200Hz / 弱拍 800Hz，独立于播放，切换视图自动停止）；开始播放或每轮循环时会自动把节拍器第 1 拍对齐到播放起点。
- **完成本课前检查**：点击“完成本课”会运行当前工程检查；若已写 ≥3 个旋律音且检查有提醒，会弹出确认框（可取消先去修改，取消时把提醒写入 AI 教练反馈；点确定仍可继续完成）；尚未开始写旋律时不拦截。
- **真实歌曲案例库**：规划入口下方内置 4 个案例（周杰伦《晴天》、Beyond《海阔天空》、方大同《Love Song》、4536251 二段式前奏，来源见 `docs/song-cases.md`，只含文字拆解与平台映射，不内置原曲音频）；点击“用这个案例试一下”直接生成案例路线，分析页显示来源/讲解要点/8 小节练习目标，路线与课程包含对应技法（如《Love Song》的借用和弦课）。
- **点式微理论卡**：`analyzeProject` 返回 `issues` 列表；学习面板工程条下方自动按当前问题折叠展示 1 分钟微理论卡（调外音、贝斯根音、和弦停滞、小节过挤、音域、音区、旋律分布等），每张卡给“是什么 + 现在做”的具体动作。
- **本地过程日志（v2 · 输入/输出追踪）**：`state.events[]` 每条事件含 `id/seq/sessionId/ts/view/routeId/lessonId/projectId/input/output`（最多 1000 条，不存音频原文）。覆盖：会话与视图切换、规划文本提交、完整分析输出（features/chords/techniques/similarTechniques/creationMethod/expression/melody/limitations）、案例、路线生成/确认/调整/重新识别、候选切换、课程打开/完成/完成前检查确认、草稿保存、练习参数调整/播放/检查、动机点音/播放/检查、选择/文本/清单练习、工程创建/编辑/清空/试听/循环/节拍器/检查/调外音吸附/微理论展开、版本保存/恢复、MIDI/JSON 导入导出、探索音/即兴、自评/CAT/哼唱/拍击、展示作品。个人中心“过程记录（本地）”支持按类型筛选、查看每个事件的输入/输出 JSON 明细、导出 `process-events.json`（schemaVersion 2）与清空。
- **学习评估（形成性 · 原型指标）**：个人中心新增评估卡：10 题起点自评（5 维度 × 2 题，1–5 分）、CAT 式作品自评（原创性/技术完成度/审美吸引力 1–7 分）、哼唱音准小测（复用 YIN 提取与参考旋律 C4 D4 E4 G4 E4 C4 比对，输出匹配率与平均音分偏差，支持上传/5 秒录音）、8 拍节奏拍击（4 拍准备 + 8 拍点击，均值/标准差/CoV/1–5 分）、**听辨小测**（基于教学资产库 Layer A：音程/三和弦性质/音阶辨认，随机出题、累计正确率与分类正确率，记录 `ear_test_answered`；音程成绩≥2 题融入雷达“音高”，三和弦/音阶成绩各≥2 题融入“和声”）；输出五维雷达图与最低维度下一步建议。明确非临床、非标准化工具。
- **4EX 阶段条**：学习面板与个人中心显示 探索 → 练习 → 实验 → 展示 阶段条，按路线/课程/工程创作/版本/展示作品行为推断当前阶段。
- **探索与即兴入口**：学习中心新增“先玩一下，不要求好听”音块（C4–E5 八个音，可点击听音，记录本地探索序列），可一键把最近最多 8 个探索音写进工程第 1 小节；另有“开始即兴：做 3 个变体”提示流程。
- **展示作品（Exhibition）**：个人中心新增展示作品卡：从当前工程选择版本、写一句创作说明并冻结快照保存为展示作品；可播放/停止/导出展示 MIDI，显示 CAT 自评平均分；保存后 4EX 阶段进入“展示”。
- **借用和弦与常见进行**：新增技法节点 `borrowedChord`（借用和弦 / 调式交替）及课程“借用和弦：给 8 小节加一次转弯”；音频分析在检测到相对当前调性的调外三和弦时输出 `borrowedChord` 及证据；编辑器可套用常见进行模板（4536251、1645、卡农、6415、2-5-1、C 大调 ♭VI→♭III），替换全曲和弦/贝斯并保留旋律。
- **音符时值（连音/延长）**：编辑器可选“新音符时值”1 / 2 / 4 / 8 格（1 格 = 八分音符），写入音符保存 `len`；工程点按长度变宽并在悬停提示中显示时值；播放、MIDI 导出/导入、音频转写（按音符时长换算）与版本对比均保留时值。
- **MIDI 导入**：工程条点“导入 MIDI”选择 `.mid` / `.midi` 文件（format 0/1，支持 running status），解析速度与音符事件，默认取通道 0（没有时取平均音高最高通道）量化到 8 小节八分音符网格，替换当前旋律轨（最多 32 音，超界/重复音丢弃并提示）。**多轨识别**：自动识别每小节 3 音三和弦轨（≥4 小节）与每小节单根音贝斯轨（≥4 小节），导入到工程和弦/贝斯；识别不到的和弦/贝斯保留当前值（仅检测到和弦轨时贝斯跟随根音）。**自动识别调性**：用 Krumhansl 音级轮廓 + 结尾和弦关系大小调偏向估计调性并更新工程 key（平台内部统一升号规范，如 Eb→D#）。示例：`samples/demo-melody.mid`（仅旋律）、`samples/demo-project.mid`（旋律 + 和弦 + 贝斯完整回环）。
- **自定义乐段与基础配器（钢琴 / 吉他 / 贝斯 / 鼓组）**：工程条底部新增“乐段与配器”区域。工程总小节数可在 **4–64 小节**之间调整（扩展时循环已有和弦/贝斯/鼓组，缩小时截断并移除超界旋律音并提示）；乐段默认 A 段 4 小节 + B 段 4 小节，可改名、调整各段小节数（总小节数不变，自动从其他乐段挪入/挪出）、添加乐段（自动从最后可拆乐段挪 1 小节）与删除乐段（小节并入相邻段），工程小节会显示乐段标签，编辑区与播放/MIDI 均随总小节数更新。每个乐段行提供“上移/下移”（连同该段旋律/和弦/贝斯/鼓组一起与相邻乐段交换顺序并重算小节起点）/“试听”（按该乐段小节单独播放，小节号自动重映射）/“循环”（循环该乐段，点停止结束）/“复制”（把源乐段的和弦/贝斯/鼓组/旋律追加到工程末尾，总小节数上限 64，超出会提示）。主旋律/和弦/贝斯可分别切换基础合成音色（主旋律：钢琴 / 电钢琴 / 吉他 / 失真吉他 / 合成主音 / 弦乐；和弦：钢琴 / 电钢琴 / 吉他 / 铺底 / 风琴 / 弦乐；贝斯：贝斯 / 合成低音 / 拨弦贝斯），鼓组支持 无鼓 / 基础 4/4 / 半速律动 / 四拍底鼓 / 过门 fill / 切分律动；既可在工程条按全曲统一选择，也可在编辑器内按当前小节逐小节设置，工程小节显示鼓组短标签（如“鼓 过门”）。播放、单小节试听与 MIDI 导出同步应用音色/鼓组（鼓组写入 MIDI channel 9）；所有变更写入事件日志（`project_section_changed` / `project_instrument_changed` / `project_drums_changed`），版本快照与 JSON 导出/导入均保留乐段、音色与鼓组；旧工程读取时自动补齐默认值。
- **七和弦与斜杠转位和弦**：`logic.js` 和弦表新增 12 个根音 × `maj7 / m7 / 7` 七和弦，以及常用转位斜杠和弦 `C/E`、`C/G`、`F/A`、`F/C`、`G/B`、`G/D`、`Am/C`、`Am/E`、`Dm/F`、`Em/G`。编辑器当前小节和弦下拉可选七和弦/转位；选择斜杠和弦时贝斯自动跟随斜杠低音（如 `C/E → E3`），检查器按转位低音判断贝斯一致性；播放与 MIDI 导出使用扩展音程（七和弦 4 音），MIDI 导入可识别 4 音和弦轨（如 Cmaj7 / Am7 / Fmaj7 / G7）。
- **版本对比与恢复**：工程条“保存版本”记录快照；点“版本对比”直接在学习面板列出各版本（时间、BPM、调性、旋律音数）及与当前工程的差异摘要（速度、调性、旋律新增/删除、变化的和弦/贝斯小节）；点“恢复此版本”完整恢复轨道、效果、速度、调性与来源（个人中心仍保留版本列表）。
- **分析报告导出与数据隐私**：音频分析报告可点“导出分析报告 JSON”（features/techniques/similarTechniques/creationMethod/expression/melody/limitations，并记录 `analysis_exported`）；个人中心“数据与隐私（本地）”支持设置用户测试编号（participantId）、一键导出全部本地数据（路线/工程/版本/草稿/反馈/评估/展示/事件，文件名带测试编号）与清空全部本地数据。
- **工程 JSON 导入**：工程条“导入 JSON”与“导出 JSON”对称，解析 `.json` 并校验/规范化：旋律小节/格/音高/时值夹取、去重并排序，和弦/贝斯补齐到 8 小节，调性统一为平台内部升号规范（Eb→D#），速度 30–240、效果参数夹取；替换当前工程内容并保留版本历史；示例文件 `samples/demo-project.json`。
- **示例**：本地服务打开 Demo 后，在“AI 路线规划 → 2 说清楚”点“载入示例片段并分析”，或上传 `samples/demo-4536251.wav`（4536251 二段式前奏，17 秒合成示例）；点“载入单音旋律试扒谱”或上传 `samples/demo-monophonic-melody.wav`（C4 D4 E4 G4 E4 C4）可看实验性扒谱与 MIDI 导出。也可用 `?demo=audio` / `?demo=melody`。工程条“导入 MIDI”可用 `samples/demo-melody.mid` 验证。
- **示例实测结果**：C 大调、约 99 BPM、和弦 `F → G → Em → Am → Dm → G → C`、后半能量 +13 dB、频谱重心下降约 61%；检出暖音色 / 柔和音色 / 逐层加入 / 下行旋律 / 主歌克制 / 低频脉冲。单音示例提取出 6 个音符 `C4 D4 E4 G4 E4 C4`，可导出 format 0 MIDI（PPQ 480）。
- **边界**：规则式 DSP 启发式，不是训练过的音频大模型；单声道混音、无法分离人声/乐器、不识别歌词；调性/和弦为估计值；**扒谱仅限实验性单音旋律提取**，复音编曲会跟错声部，不做多声部逐音扒谱；远近/空间感只能粗略估计。旋律音符时值未按拍量化。学习评估为原型形成性指标，不等同于 Gold-MSI / PROMS / CA-BAT 等标准化测验，不作为准入门槛。
- **重新生成示例**：`node prototype/samples/make-demo-4536251.js`、`node prototype/samples/make-demo-melody.js`、`node prototype/samples/make-demo-midi.js`

Demo 里明确不做的事：

- 不按固定风格选课；路线由“想表达的东西”反推技法。
- 不生成音频；片段是预置示例。
- 音频分析是本地启发式特征分析，不接音频大模型；只做实验性单音旋律提取，不做多声部扒谱。
- 不接登录/后端；所有数据存 `localStorage`。

Demo 模式：`?demo=center`、`planner`、`form`、`analysis`、`route`、`learn`、`motif`、`route-learn`、`complete`、`personal`、`audio`、`melody`。

### 界面

- [学习中心](screenshots/40-demo-center.png)
- [AI 路线规划：选择输入](screenshots/41-demo-planner.png)
- [AI 分析：感受 → 技法](screenshots/42-demo-analysis.png)
- [学习路线](screenshots/43-demo-route.png)
- [学习面板：感受 → 技法 → 片段 → 练习](screenshots/44-demo-learn.png)
- [动机练习](screenshots/45-demo-motif.png)
- [个人中心：路线/作品/反馈](screenshots/46-demo-personal.png)
- [输入表单：文字 + 参考曲/录音](screenshots/47-demo-form.png)
- [AI 路线进入学习面板](screenshots/48-demo-route-learn.png)
- [完成一课，进度推进](screenshots/49-demo-complete.png)
- [轻量工程条：8 小节 / 3 轨](screenshots/50-demo-project.png)
- [真实音频分析：本地 DSP → 技法/创作方法/表达候选](screenshots/55-demo-audio-analysis.png)
- [音频实测生成的路线](screenshots/56-demo-audio-route.png)
- [单音旋律实验性扒谱与 MIDI 导出](screenshots/57-demo-melody-transcription.png)
- [音频实测预填的 8 小节工程](screenshots/58-demo-audio-project.png)
- [工程调性检查：调外音红点与一键移到调内](screenshots/59-demo-project-scale-check.png)
- [工程旋律编辑器：单小节轻量钢琴卷帘](screenshots/60-demo-project-editor.png)
- [工程导入 MIDI：替换旋律轨并保留和弦/贝斯](screenshots/61-demo-midi-import.png)
- [MIDI 多轨导入：旋律 + 和弦 + 贝斯回环](screenshots/63-demo-midi-multitrack-import.png)
- [MIDI 导入自动识别调性（D 大调示例）](screenshots/65-demo-midi-key-detect.png)
- [工程编辑器：和弦与贝斯修改](screenshots/62-demo-chord-bass-edit.png)
- [学习面板版本对比与恢复](screenshots/64-demo-version-compare.png)
- [音符时值选择与长音显示](screenshots/66-demo-note-duration.png)
- [编曲检查反馈：音域跨度过大 / 贝斯与和弦根音不一致](screenshots/67-demo-arrangement-check.png)
- [编辑器单小节试听](screenshots/68-demo-bar-audition.png)
- [工程 / 单小节循环播放](screenshots/69-demo-loop-playback.png)
- [工程 JSON 导入（D 大调示例）](screenshots/70-demo-json-import.png)
- [工程节拍器开关](screenshots/71-demo-metronome.png)
- [完成本课前的工程检查确认与教练反馈](screenshots/72-demo-completion-check.png)
- [真实歌曲案例库（4 个案例）](screenshots/73-demo-case-library.png)
- [案例路线与常见进行模板套用](screenshots/74-demo-case-progression.png)
- [点式微理论与个人中心过程记录](screenshots/75-demo-process-events.png)
- [形成性学习评估（自评/CAT/哼唱/拍击/雷达图）](screenshots/76-demo-assessment.png)
- [探索音块与展示作品页](screenshots/77-demo-explore-showcase.png)
- [可筛选/可展开输入输出的完整过程追踪](screenshots/78-demo-event-trace.png)
- [个人中心：工程版本](screenshots/51-demo-personal-versions.png)
- [对不起：路线](screenshots/52-demo-apology-route.png)
- [受够了：学习面板](screenshots/53-demo-fedup-learn.png)
- [夏天结束：学习面板](screenshots/54-demo-summer-learn.png)

### 测试

```bash
node prototype/demo-test.js
```

当前结果：**73 项通过**。覆盖意图分类、路线分级（6/8/9 节）、表达导向（无固定风格）、技法与预置片段、三种输入模式、轻量工程层与 MIDI 导出、新感受案例、不确定/多选/表达轴、中途调整感受、音频实测 → 路线闭环、音频实测 → 8 小节工程、工程调性检查与调外音修正、轻量钢琴卷帘编辑、和弦/贝斯编辑、版本对比与恢复、音符时值、编曲检查反馈、单小节试听、工程 JSON 导入、二段式反差技法与完成前检查、真实歌曲案例库、借用和弦、常见进行模板、点式微理论、本地过程日志。

## 主入口：学习中心（`center.html`）

### 怎么打开

```bash
firefox prototype/center.html
```

不需要服务器。这是整个原型的主入口。

### 结构

1. **完整课程地图**：6 个基础阶段 + 1 个进阶轨道（作品实战），共 46 节课。基础 23 节是概念/流程；进阶覆盖歌词、人声旋律、DAW 实操、流行曲式、编曲实战、混音母带、反馈迭代。进阶课程目前是地图占位，点击会提示先完成基础路线；下一步按风格包逐个开放。
2. **零基础系统路线**：固定 8 节课（把感受翻译成参数 → 留白/下行 → 低频 → 3 音动机 → 8 小节结构 → 三层编配 → v2 反馈迭代 → 收尾导出），不依赖 AI 规划，带独立进度；每节课都有 3 步动作、聆听任务与完成标准。
3. **AI 路线规划（功能）**：有想表达的东西时，打开灵感捕获弹窗；AI 从同一套课程里选一条 8 节最短路线。
4. **AI 分析**：弹窗里显示关键词、情绪走向、音乐方向、能力清单（必学/选学/部分具备/已具备）。
5. **生成路线**：从分析结果生成 4 阶段、8 节课的路线。
6. **自动跳转**：路线生成后 1.2 秒自动跳到课程播放器，第一课直接打开。

#### 它验证了什么

- 学习中心可以独立系统学习，不依赖 AI 规划；系统路线和 AI 路线各自有进度。
- AI 路线规划是学习中心里的一个功能，调用同一套课程数据，不另造课程。
- 个性化路线来自“想表达的东西 + 当前水平”，不是固定课表。
- 路线生成后，用户不需要再找入口，系统自动把他送到第一课。

### 界面

- [学习中心首页](screenshots/20-center-home.png)
- [灵感捕获弹窗](screenshots/21-center-modal.png)
- [AI 分析](screenshots/22-center-analysis.png)
- [路线生成成功](screenshots/23-center-route-success.png)
- [学习中心里的个人路线](screenshots/24-center-with-route.png)
- [自动跳转后的第一课](screenshots/25-journey-from-center.png)
- [从课程返回学习中心（进度带回）](screenshots/26-center-return.png)
- [进阶轨道：作品实战](screenshots/27-center-advanced.png)
- [学习中心：系统学习首页](screenshots/28-center-system-home.png)
- [系统课程播放器](screenshots/29-journey-system-mode.png)
- [系统学习进度](screenshots/30-center-system-progress.png)
- [系统路线 + AI 路线并存](screenshots/31-center-ai-feature.png)

### demo 模式

`?demo=modal`、`analysis`、`route`、`with-route`、`route-jump`。

## 课程播放器：从灵感到第一课（`journey.html`）

这个页面执行两种路线：
- 系统路线：`journey.html?system=1&lesson=<id>`，不经过 AI 规划，使用独立进度。
- AI 路线：由学习中心的 AI 路线规划生成后自动跳转进入。

这条路是：

> **快速捕获灵感和感受 → AI 分析 → 生成学习规划（实现它需要什么知识）→ 开始学习（AI 提供课程）**

### 怎么打开

直接双击 `journey.html`，或在终端运行：

```bash
firefox prototype/journey.html
```

不需要服务器。音频要等用户点“播放”才会启动。

### 四步

1. **捕获**：写一句话/一个画面，选感受和声音方向。
2. **分析**：AI 读出关键词、情绪走向、音乐方向；列出实现它需要的能力，标出必学/选学。
3. **规划**：生成 4 个阶段、8 节课，按“先学能立刻用上的”排序。
4. **学习**：课程播放器，含四种互动练习：
   - 调参数（速度/调式/密度/空间/低频），实时 AI 反馈；
   - 听 A/B 选择（小调/留白/节奏/结构）；
   - 写 3 音动机（迷你钢琴卷帘），AI 检查重复与走向；
   - 收尾清单。
   完成一课进入下一课，进度保存在 `localStorage`。

### 为什么这条路径可行

- 课程不是预先写死的章节，而是从“你想表达的东西”反推能力清单。
- 同一套规则在“孤独/疲惫/平静/释然/紧张/怀念”下生成不同规划。
- 每节课都有可做的动作，不是看视频。
- AI 只给反馈和候选，不写音符、不生成音频。

### 测试

```bash
node prototype/journey-test.js
```

当前结果：**19 项通过**。覆盖分析差异、水平影响能力状态、8 节课规划、选择反馈、参数反馈、动机检查、音频配置。

### 界面

- [捕获](screenshots/10-journey-capture.png)
- [分析](screenshots/11-journey-analysis.png)
- [规划](screenshots/12-journey-plan.png)
- [参数课](screenshots/13-journey-learn-params.png)
- [选择课](screenshots/14-journey-learn-choice.png)
- [动机课](screenshots/15-journey-learn-motif.png)
- [紧张路径](screenshots/16-journey-tense-plan.png)
- [参数反馈](screenshots/17-journey-params-bad.png)
- [完成一课](screenshots/18-journey-complete.png)
- [选择反馈](screenshots/19-journey-choice-selected.png)

### demo 模式

`?demo=analysis`、`plan`、`learn-params`、`learn-choice`、`learn-motif`、`tense`、`params-bad`、`complete`、`choice-selected`。

## 工作室：凌晨回家 8 小节（`index.html`）

这个原型验证“写 8 小节 + AI 诊断 + 再表达”：

> **以“想表达的东西”为起点，生成对应课程，让用户边写边学，最后真的表达出来——这条路是否走得通？**

它不生成音频，不替用户写音符。所有音符都要用户自己点击写入。

### 怎么打开

直接双击 `index.html`，或在终端运行：

```bash
firefox prototype/index.html
```

不需要服务器、不需要安装依赖。音频要等用户点“播放”才会启动，这是浏览器的自动播放限制。

无头浏览器截图模式（仅自测用）：

```bash
firefox --headless --screenshot out.png \
  "file:///home/admin1/Workspace/music-learning/prototype/index.html?demo=diagnose"
```

`demo` 可选：`diagnose`、`ghost`、`report`、`tense`。

### 工作室界面

- [初始：意图与课程](screenshots/01-intent.png)
- [诊断：只指出一个卡点](screenshots/02-diagnose.png)
- [建议：虚线候选，点击才写入](screenshots/03-ghost.png)
- [换感受：课程跟着变](screenshots/04-tense-course.png)
- [表达报告：意图 vs 听感](screenshots/05-report.png)

### 5 分钟怎么用

1. 左侧选感受（“孤独”“疲惫”……），可以写一句“想说的话”，点 **生成我的课程**。
2. 看三节课，点第一课 **让空间说话**。
3. 在钢琴卷帘上点击画音符，右键删除；点 **播放** 听。
4. 点 **诊断我的草稿**，教练只指出一个最关键的卡点。
5. 点 **显示建议**，虚线是候选；点击虚线，它才会变成你的音符。
6. 点 **生成表达报告**，改一改创作说明；导出 JSON 或 MIDI。

### 它验证了什么

### 1. 意图 → 课程

`logic.js` 里的 `generateCourse(intent)` 是规则版课程生成器。换感受，三节课会变：

| 感受 | 第一课 | 第二课 | 第三课 |
|---|---|---|---|
| 孤独 / 疲惫 | 让空间说话 | 让旋律像走路 | 让和声变暗 |
| 紧张 | 让低频持续 | 让节奏不安 | 让和声绷紧 |
| 释然 | 让空间说话 | 让旋律抬起 | 让结尾打开 |
| 平静 | 让呼吸变慢 | 让重复安定 | 让和声稳定 |

课程解释也会跟着变。比如“紧张”会说：先让低频持续，再让节奏错位，最后让和声绷紧。

### 2. 草稿 → 诊断

`analyzeProject(project, intent, activeLesson)` 看这些特征：

- 音符密度与留白
- 平均音区
- 旋律走向（上行 / 下行 / 平缓 / 素材不足）
- 是否在调内
- 大和弦与小和弦的比例
- 反拍比例（走路感）
- 动机重复度

它只给一个最关键的观察，不一次扔十个问题。当前课程会影响优先级：上“和声”课时，先讲和声；上“空间”课时，先讲密度。

### 3. 只读建议

`buildSuggestion(project, issue)` 返回 `ghostNotes`、`highlightBars`、`chordChanges`，但**不修改 project**。

测试里专门验证了：调用建议前后，草稿的 JSON 完全一致。用户必须点击虚线，音符才会进入自己的工程。

### 4. 导出属于用户的作品

`buildMidi(project)` 生成 format 0 MIDI。测试会解析头部、速度事件和 note-on 数量：

- 默认草稿：3 个旋律音 + 8 小节 × 3 个和弦音 + 8 个贝斯音 = 35 个 note-on。

### 测试结果

运行：

```bash
node prototype/test-logic.js
```

当前结果：**17 项通过**。

覆盖：

- 默认草稿有 3 个音，不是白卷
- 课程示例在合法音高/小节范围内
- 孤独/疲惫、紧张、释然、平静生成不同课程
- 少于 3 个音返回“先写 3 个音”
- 密集、明亮、上行的草稿会被指出问题
- 稀疏、下行、小和弦的草稿不会被误判
- 当前课程会改变优先诊断
- 空间课会把“太满”排到最前，并给出每小节目标音符数
- ghost 建议不会写入草稿
- 音区偏高的建议给出更低的音
- 表达报告包含意图、观察与下一步
- MIDI 头部、速度、音符数正确

### 这个原型故意不做什么

- **不接 LLM**：课程文本是规则生成，先验证结构。正式版可换 LLM，但输出仍必须是只读的 `CoachResponse`。
- **不接音频生成模型**：没有 Suno / Udio / MusicGen。
- **不做真实 DAW**：只有 8 小节、旋律/和弦/贝斯三轨、固定音源；正式版可换更复杂的 Tone.js / Web Audio 引擎。
- **不做账号、社区、支付、课堂**。
- **不判断“正确情绪”**：只指出可观察的音乐特征，最终判断交给用户、同伴和老师。

### 设计判断

- **先给 3 个音**：空白网格会劝退新手；给一个可改的动机，比给一张白纸容易开始。
- **一次只指出一个卡点**：新手同时听到五个问题会关掉页面。
- **课程和教练是两套镜头**：课程给路径，教练对当前草稿说话；两者不强制同步，用户可以自己选。
- **AI 只读是数据约束，不是提示词约束**：`buildSuggestion` 返回的对象里没有 `apply`、没有 `writeMidi`、没有 `renderAudio`。正式版也要把写权限从 API 层拿掉。

## 下一步

- 用 3–5 个零基础用户做 20 分钟测试，记录：
  - 第一次落笔时间
  - 8 小节完成时间
  - 能不能说清“我想表达什么”
  - 觉得课程是否相关
  - 是否觉得作品是自己的
- 把规则课程生成换成 LLM + 课程知识库，保留只读契约。
- 继续增加更多感受案例，例如“第一次离家 / 好久不见 / 雨停之后”。
- 学习面板已支持“学习中途调整感受”（多选 / 说不清 / 换一句话重新识别，进度与已写旋律保留）。
- 更细的钢琴卷帘（时值/拖拽）、和弦/贝斯编辑、版本对比、鼓组、录音。

## 运行全部测试

```bash
node prototype/test-logic.js
node prototype/journey-test.js
node prototype/demo-test.js
node prototype/audio-analysis-test.js
node prototype/assessment-test.js
node prototype/event-model-test.js
node prototype/state-model-test.js
node prototype/radar-view-test.js
node prototype/audio-report-test.js
node prototype/asset-catalog-test.js
node prototype/data-export-test.js
node prototype/editor-options-test.js
node prototype/planner-model-test.js
node prototype/storage-adapter-test.js
```

当前结果：项目完整性检查（51 个 JS 文件）+ 资产一致性 5 项 + 音频基线回归 8 例 + 工作室 33 项、课程播放器 19 项、需求 Demo 89 项、真实音频分析 15 项、形成性评估 11 项、事件模型 3 项、状态模型 5 项、雷达视图 4 项、音频报告 4 项、资产目录 4 项、数据导出 4 项、编辑器选项 4 项、规划模型 6 项、存储适配 5 项、LLM 契约 7 项、LLM 客户端 7 项通过（共 220 项）。四个入口都是纯静态页面，不需要安装依赖。

存储适配层（`storage-adapter.js`）：`createAdapter({ key, backend })` 暴露 `load/save/clear/isPersistent`，默认包装浏览器 `localStorage` 并写入 `{ schemaVersion, savedAt, state }` 信封，兼容旧版裸 state；localStorage 不可用或写入失败时退回内存并暴露 `getLastError()`；`demo.js` 已全部切换到该适配器。

状态模型（`state-model.js`）：`createDefaultState()` 生成默认状态；`normalizeState(saved)` 合并旧/残缺数据、清理刷新后不可恢复的音频临时字段、事件裁剪至最近 1000 条、修复 assessment/earTest/exploration 等嵌套结构；`demo.js` 的 `load()` 与 `defaultState()` 已委托给该模块，可脱离 DOM 单测。

雷达视图（`radar-view.js`）：`createRadarGeometry(dims, options)` 计算 5 维雷达网格/轴/标签/点（分数夹取 0–5，支持自定义维度顺序与标签）；`renderRadarSvg(doc, dims, options)` 通过传入的 document 构建 SVG，`demo.js` 的 `renderRadarSvg` 仅保留一行委托，几何可在 Node 中单测。

音频报告（`audio-report.js`）：`compactSummary` 生成可存本地/路线的紧凑摘要（和弦截 8 个、旋律音符截 120 个）；`buildAnalysisReport` 生成导出 JSON 结构；`buildMetricRows` 统一分析面板指标文案，`demo.js` 三处已改为委托。

资产目录（`asset-catalog.js`）：`LESSON_ASSET_IDS` 课程→资产映射、`findAsset/assetForLesson` 查询、`groupByLayer/layerCount` 分层、`assetMetaLine/lessonAssetLine` 文案；`demo.js` 的资产库卡片渲染、Layer A 计数与课程聆听资产查找已改为委托。

数据导出（`data-export.js`）：`buildUserDataExport(state)` 生成完整导出 JSON（工程按白名单字段投影、跳过空工程）；`buildExportFileName(participantId)` 清理测试编号并兜底 local；`summarizeExport` / `buildExportResult` 生成事件日志所需数量摘要，`demo.js` 一键导出已委托。

编辑器选项（`editor-options.js`）：`computePitchRange` 计算音高行范围（至少 C4–C5 并留 2 半音边距、夹取 36–84）；`orderedChordOptions/orderedBassOptions` 常用项优先、其余排序、未知当前值置顶；`noteLengthOptions/progressionOptions` 生成时值与常见进行下拉项；`renderProjectEditor` 已改为委托。

规划模型（`planner-model.js`）：`findCase`、`resolveSelectedIntents`（显式意图 > planner.selectedIntents > audioSelectedIntents，返回副本）、`uniqueTechniques`（跨课程去重保序）、`buildCaseRouteInput`、`buildAudioRouteInput`、`saveRouteToState`（补 progress、按 id 去重、重置 planner）；`demo.js` 的案例/音频路线构造、技法去重与 `saveRoute` 已改为委托。

## 真实音频分析测试

```bash
node prototype/audio-analysis-test.js
```

15 项通过：安静小调片段（小调/逐层/下行/柔和/二段式反差）、噪声短促片段（失真/短促动机/固定音型）、4536251 和弦进行（C 大调、`F G Em Am Dm G C`）、48kHz 重采样一致性、只读不改 PCM、单音旋律 6 音提取、噪声不误报、48kHz 旋律一致性、MIDI 导出（format 0 / 速度 / 音符数 / 结束标记）、借用和弦检测（C 大调中加入 Ab）、空音频报错。

## 自建教学音频资产库（路线 1）

`prototype/assets/` 下已生成首批 23 个原创合成教学片段（`license: original-synthetic-cc0`，无第三方录音）：

- **Layer A（11 个，0.5–3 秒）**：单音 C4/A4、大三度/小三度/纯五度音程、C 大调/A 自然小调音阶、C 大三/A 小三分解和弦、八分/四分节奏型
- **Layer B（12 个，5–20 秒，4–8 小节可循环）**：C 大调 100 BPM、A 小调 90 BPM、G 大调 6-4-1-5 120 BPM、C 大调 8 小节 1645 120 BPM、C 大调借用和弦 Ab/Eb 100 BPM；5 个多速度变体（C 大调 70/120 BPM、A 小调 70 BPM、G 大调 90 BPM、C 大调 1645 110 BPM）；以及 3/4 华尔兹动机与 6/8 复拍子动机
- 每个资产含：`audio/<id>.wav`（16-bit mono 16kHz，按采样点对齐小节与循环点）、`midi/<id>.mid`（format 0）、manifest 元数据（bpm/调性/音阶/拍号/小节/音级序列/难度/乐器/循环点/license）
- 生成与测试：`node scripts/build-teaching-assets.js`（`npm run sample:assets`）、`node scripts/test-teaching-assets.js`（5 项一致性测试）
- **已接入前端**：学习中心“教学片段库”卡片按 Layer B（可循环动机/乐句）与 Layer A（折叠原子片段）展示 23 个资产，支持播放/停止，播放写入过程事件 `teaching_asset_played`；学习面板每节课示例片段下方增加“播放资产库聆听片段”按钮与对应资产说明
- 素材路线评估与 CC0/CC-BY 使用规则见 `docs/assets/README.md`

## LLM 只读契约（Phase 2 准备）

`llm-contract.js` 定义未来接 LLM 时的结构化只读契约：

- `buildIntentPrompt(input, { intents, techniques })`：系统约束（只读、多候选、JSON）+ 允许集合 + schema
- `validateIntentResponse(raw, options)`：支持 code fence JSON；强制 2–4 候选并归一化 100；校验 intent / 轴夹取 [-1,1] / 技法过滤；发现 `writeMidi / writeNotes / apply / renderAudio / audio / midi / notes / projectPatch` 等写入字段直接拒绝
- `toRouteInput(value, baseInput)`：生成 `DEMO.buildRoute` 输入，不含工程写入字段
- 校验失败由调用方回退规则分类；`llm-contract-test.js` 7 项测试通过
- 客户端适配器 `llm-client.js`：调用 OpenAI 兼容 Chat Completions（默认 DeepSeek endpoint，可配 endpoint/model/key/timeout），响应必须过 `validateIntentResponse`；超时/HTTP/非法 JSON/越权字段/未知 intent 自动 fallback；`llm-client-test.js` 7 项 mock fetch 测试通过；运行 `node prototype/eval-intent.js --llm` 可做真实对比（未配置 Key 时会跳过）

## 课程内容 v1

核心课程（系统 6 节 + 技法/案例课）补充了结构化学习内容：

- **本课 3 步**：每节课给出 3 个可直接执行的动作（看/听/做）
- **聆听任务**：附在示例片段下方，引导用户带着目的听（如标出停顿、听层次进入）
- **完成标准**：明确本课做成什么样算完成
- 系统路线、AI 路线生成的课程都会继承 `steps / listeningPrompt / successCriteria`，学习面板直接展示。

## 评估基线（Phase 2 起步）

```bash
node prototype/eval-audio.js    # 音频分析回归基线
node prototype/eval-intent.js   # 文本意图规则分类基线
```

- `eval-audio.js`：读取 16-bit WAV，对比调性/BPM/和弦序列/技法/单音旋律标注，输出 `docs/eval/audio-baseline.json`；当前 8 个合成样本全部命中（4536251、单音旋律、G 大调 6415、D 小调慢歌、C 大调借用 Ab、噪声短促动机、F 大调 2-5-1、C 大调 2-5-1），并驱动了 chroma 谱峰插值、小数 lag 速度估计 + 倍速纠偏、Pearson 调性 + 和弦拟合校正等分析器改进。`scripts/test-eval-baseline.js` 已作为回归门禁纳入 `npm test`。仅作回归基线，不代表商业原曲准确率。
- `eval-intent.js`：46 条中文表达 → 期望意图，输出 `docs/eval/intent-baseline.json`；补充同义词后当前 Top-1 100%。数据集为自建，后续需用真实用户语料扩充并与 LLM 对比。
- 解析器健壮性：MIDI 随机/截断字节 60 组测试与 JSON 异常字段类型/超长旋律测试已加入（`test-logic.js` / `demo-test.js`）。
- `eval-sample` 生成器：`node prototype/samples/make-eval-samples.js`（生成 eval-g-major-6415 / eval-dminor-slow / eval-borrowed-cmajor / eval-fedup-noise 四个合成 WAV）。
- 外部标注案例：复制 `samples/eval-cases.example.json` 为 `samples/eval-cases.json` 填写授权/公共领域音频标注，或运行 `node prototype/eval-audio.js --cases <file>`。

## 文件

| 文件 | 作用 |
|---|---|
| `demo.html` / `demo.css` / `demo.js` | 需求 Demo：学习中心 + AI 路线规划 + 学习面板 + 个人中心 |
| `demo-data.js` | 意图分类、技法库、预置片段、路线分级、常见进行模板与工程逻辑 |
| `song-cases-data.js` | 4 个真实歌曲 / 编曲案例数据（文字拆解与平台映射，不含原曲音频） |
| `assessment.js` | 形成性评估纯逻辑：自评、CAT 作品评分、哼唱匹配、拍击评分、雷达分、4EX 阶段推断 |
| `assessment-test.js` | 形成性评估逻辑测试（11 项，含 `applyEarAnswer` 纯合并） |
| `llm-contract.js` / `llm-contract-test.js` | LLM 只读输出契约、校验器与 7 项测试 |
| `llm-client.js` / `llm-client-test.js` | LLM 客户端适配器（OpenAI 兼容接口 + 自动回退）与 7 项 mock 测试 |
| `audio-model-client.js` / `audio-model-client-test.js` | 本机只读音频模型客户端（Basic Pitch ONNX + 节拍/强拍代理健康检查/上传/只读契约校验）与 6 项 mock 测试 |
| `agent-tools.js` / `agent-contract.js` / `agent-orchestrator.js` 及对应测试 | 只读技法学习调度 Agent：7 个只读工具、LLM 规划/回答契约、规则回退编排与 mock 测试 |
| `learning-model.js` / `learning-model-test.js` | 系统学习路径与掌握度模型：五阶段 15 技能 / 35 检查项、先修关系、证据评估、下一步与待加强列表 |
| `event-model.js` / `event-model-test.js` | 事件标签/分类/时间格式化抽离模块（Phase 2 模块化第 1 步）与 3 项测试 |
| `planner-model.js` / `planner-model-test.js` | 路线规划纯逻辑（案例查找、意图优先级、技法去重、案例/音频路线输入构造、保存路线状态更新）与 6 项测试 |
| `editor-options.js` / `editor-options-test.js` | 工程编辑器音高范围、和弦/贝斯排序、时值与进行选项纯逻辑与 4 项测试 |
| `data-export.js` / `data-export-test.js` | 本地数据导出结构、文件名清理与摘要（隐私/用户测试复盘）与 4 项测试 |
| `asset-catalog.js` / `asset-catalog-test.js` | 教学资产目录纯逻辑（课程映射/查找/分层/卡片与课程文案）与 4 项测试 |
| `audio-report.js` / `audio-report-test.js` | 音频分析紧凑摘要、导出报告结构与指标文案纯逻辑（Phase 2 分析 UI 抽离）与 4 项测试 |
| `radar-view.js` / `radar-view-test.js` | 形成性雷达图几何计算与 SVG 渲染模块（Phase 2 评估 UI 抽离）与 4 项测试 |
| `state-model.js` / `state-model-test.js` | 演示状态工厂与旧数据迁移纯逻辑（schemaVersion、音频临时字段清理、事件裁剪、嵌套结构修复）与 5 项测试 |
| `storage-adapter.js` / `storage-adapter-test.js` | 可替换存储适配层（localStorage 信封 + 旧数据兼容 + 内存降级 + 损坏数据兜底）与 5 项测试；后续接后端同步可替换实现 |
| `eval-audio.js` | 音频分析评估基线脚本（WAV 标注对比 → `docs/eval/audio-baseline.json`） |
| `eval-intent.js` / `eval-intent-data.js` | 文本意图规则分类评估基线脚本与 46 条数据集 |
| `package.json` | npm 脚本：`test` / `eval:audio` / `eval:intent` / `e2e` / `sample:audio` / `sample:midi`（无额外依赖） |
| `samples/make-eval-samples.js` | 生成 4 个评估用合成 WAV |
| `samples/eval-cases.example.json` | 外部/真实授权音频评估标注模板 |
| `../scripts/e2e_smoke.py` | 无头 Firefox E2E 冒烟脚本（标准库 + geckodriver；需本地服务或 `--server-cmd`）：主路径 + 自评雷达 + 听辨小测抽答 + 数据导出事件 + 存储信封 + 3/4、6/8 拍资产卡校验 + 乐段改名/添加、乐器切换、全曲与逐小节鼓组切换、总小节数 8→12 与乐段复制 12→16 校验 |
| `../scripts/check_project.js` | 无依赖完整性检查（JS 语法 / demo.html 资源与脚本顺序 / package scripts 引用） |
| `../scripts/test-eval-baseline.js` | 音频评估基线回归门禁（8 个合成案例的调性/BPM/和弦/技法/旋律断言） |
| `../scripts/build-teaching-assets.js` / `test-teaching-assets.js` | 自建教学音频资产生成与一致性测试（Layer A/B） |
| `assets/` | 自建教学音频资产库（manifest.json / audio/*.wav / midi/*.mid） |
| `demo-test.js` | 需求 Demo 的纯逻辑测试 |
| `audio-analysis.js` | 浏览器本地音频分析：FFT/特征提取 + 规则映射技法、相似技法、创作方法、表达候选；实验性单音扒谱（YIN）与 MIDI 导出 |
| `audio-analysis-test.js` | 音频分析逻辑测试（15 项） |
| `samples/demo-4536251.wav` | 4536251 二段式前奏示例音频（合成，17 秒） |
| `samples/make-demo-4536251.js` | 重新生成示例 WAV |
| `samples/demo-monophonic-melody.wav` | 单音旋律示例（C4 D4 E4 G4 E4 C4，6.6 秒） |
| `samples/make-demo-melody.js` | 重新生成单音旋律示例 WAV |
| `samples/demo-melody.mid` | 仅旋律的示例 MIDI（C4 D4 E4 G4 E4 C4，90 BPM） |
| `samples/demo-project.mid` | 多轨示例 MIDI（旋律 + 和弦 + 贝斯，96 BPM） |
| `samples/make-demo-midi.js` | 重新生成两个示例 MIDI |
| `samples/demo-project.json` | 可导入工程的示例 JSON（D 大调 8 小节，88 BPM） |
| `center.html` / `center.css` / `center.js` | 上一版学习中心：完整课程地图、灵感捕获弹窗、路线规划、自动跳转 |
| `center-data.js` | 7 个阶段、46 节课的完整课程地图 |
| `journey.html` / `journey.css` / `journey.js` | 课程播放器：捕获、分析、规划、上课 |
| `journey-logic.js` | 意图分析、学习规划、练习反馈、音频配置 |
| `journey-audio.js` | Web Audio 播放 |
| `journey-test.js` | 路径逻辑测试 |
| `index.html` / `styles.css` / `app.js` | 8 小节工作室 |
| `logic.js` | 课程生成、诊断、ghost 建议、表达报告、MIDI 导出 |
| `test-logic.js` | 工作室逻辑测试 |
