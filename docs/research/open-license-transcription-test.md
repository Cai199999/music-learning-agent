# 开放版权音乐扒谱实测（AI 辅助扒谱 Phase 1）

> 2026-12-17 说明：当前学习界面已改为“听原声 → 用现有音源/音轨在音轨实验室复刻 → 对比”的主动扒谱流程，不再提供 AI 草稿选项/一键采用；本文档中的 DSP/Basic Pitch 实测数据保留为 `transcription-model.js` 实验模型与本地分析能力的记录。

日期：2026-12-16
测试入口：`http://127.0.0.1:5183/demo.html?llm=off`（真实无头 Firefox UI 操作，未注入工程状态）

## 1. 测试素材与许可

- 文件：`prototype/samples/open-license/drese-midi.ogg`（Ogg Vorbis，32.5 秒，151,627 字节）
- 曲目：Jesu geh voran，Adam Drese 作曲
- 来源：`librosa/librosa-data` 仓库的 `audio/drese-midi.ogg`，随附元数据 `drese-midi.toml` / `drese-midi.txt`
- 许可：**CC-BY-4.0**（音频条目元数据标注）；要求保留署名，详见 `prototype/samples/open-license/README.md`
- 署名：ChoraleBricks（Balke, Berndt, Müller, TISMIR 2025）；Channels 4/5 由 Brian McFee 合成（Roland SC-88 Pro MIDI Piano / Vital "Synthetic Solo" strings）
- 说明：该目录仅作为测试 fixture，不是平台内置教学资产或产品音乐库。

## 2. “大模型”与本机音频模型实际参与了什么

- 平台接入的文字 LLM（DeepSeek `deepseek-chat`，经 `scripts/llm_server.py` 只读代理）**只处理文字**（文字灵感 → 路线规划/意图分析），**不能听音频，也不参与扒谱**。
- 扒谱链路有两层，均为只读、可解释、不生成音频：
  1. 浏览器本地 DSP：`audio-analysis.js`（引擎 `heuristic-dsp-v1`）提取调性/BPM/三和弦/单音旋律；
  2. 可选本机只读音频模型：`scripts/audio_model_worker.py` 在 127.0.0.1 内存中运行 Basic Pitch ONNX（`basic-pitch-onnx-v1`，Apache-2.0 模型 `scripts/audio_model/nmp.onnx`）输出复音音符事件，并用纯 numpy 节拍器（`numpy-beat-dp-v1`）输出只读 BPM、拍点与 4/4 强拍估计；不可用时前端自动回退 DSP 单音旋律与 DSP 速度估算。
- `transcription-model.js` 按 8 小节 × 8 分格量化成可编辑草稿：模型可用时用复音顶线作为旋律来源（`melodySource=model`），否则用 DSP 单音旋律（`melodySource=dsp`）；速度按“手动覆盖 > DSP BPM（置信度更高时） > 节拍跟踪 BPM（`bpm.provider='model_beat'`） > 默认 72”选择；**和弦与调性仍来自 DSP**，平台未接任何生成式音频模型。

## 3. 本次真实 UI 流程与结果

流程：打开路线规划 → 选择“我想表达一件事” → 勾选版权/授权确认（`audio_rights`）→ 上传 `drese-midi.ogg` → 本地分析 → 生成 8 小节扒谱草稿 → 采用到 8 小节工程。

### 3.1 本地音频分析（`heuristic-dsp-v1`）

| 项目 | 实测结果 |
| --- | --- |
| 时长 | 32.5 秒 |
| 调性 | G 大调，置信度 0.56（相关度 0.659） |
| BPM | `null`，置信度 0（未检测到稳定速度） |
| 和弦片段 | 11 段：G → A → Am → G → Am → G → F# → Em → A → Em → G |
| 单音旋律 | 36 个音符（前 10 个：G4 F#4 G4 A4 G4 A4 B4 A4 G4 B4，逐个带 cents 偏差与置信度） |

### 3.2 本地 DSP 回退路径草稿（`?audioModel=off` 或模型不可用；默认回退 72 BPM）

- 草稿摘要：`AI 扒谱草稿：8 小节 · 72 BPM · G 大调 · 和弦 8 小节 · 旋律 31 音 · 7 个低置信度小节待确认`
- BPM：`{ value: 72, confidence: 0, source: "default" }`；网格 3.33 秒/小节、0.4167 秒/8 分格
- 和弦（逐小节，置信度 = 匹配分 × 小节覆盖率）：G(40%，覆盖 60%) / A(48%，80%) / G(55%，60%) / G(55%，60%) / Am(65%，100%) / G(35%，60%) / F#(33%，60%) / A(36%，60%)
- 低置信度小节：第 1、2、3、4、6、7、8 小节（提示“单独循环听辨确认”）；仅第 5 小节覆盖完整且匹配分达标
- 问题提示：
  - `low_tempo_confidence`：未检测到稳定速度，暂按 72 BPM 生成草稿；请跟着原音频数拍，手动输入速度后重新生成
  - `low_chord_confidence`：第 1、2、3、4、6、7、8 小节和弦置信度低
  - `truncated_to_bars`：原音频约 32.5 秒，草稿只对齐前 8 小节（约 26.67 秒）
  - `melody_dropped`：4 个旋律音超出 8 小节范围或无法量化，已忽略
  - `melody_polyphony_merged`：单音旋律量化时有 1 个同格多音被合并（可能是复音或泛音误检），每个八分格只保留置信度最高的一个
- 采用到工程：tempo 72、key `G major`、8 小节和弦与贝斯根音、31 个旋律音；采用前自动保存版本快照“采用扒谱草稿前”；记录 `transcription_applied` 事件，0 个 JS 错误。

### 3.3 手动速度修正（DSP 回退路径，真实 UI 验证）

在草稿面板速度修正输入框填 60 并点击“按此速度重新生成”：

- 事件 `transcription_tempo_override` 记录 input `{ fileName, engine, tempoOverride: 60 }` 与 output `{ bpm, grid, lowConfidenceBars }`
- 草稿变为：`72→60 BPM（手动指定，置信度 100%）`，4 秒/小节、0.5 秒/8 分格
- 摘要：`8 小节 · 60 BPM · G 大调 · 和弦 8 小节 · 旋律 33 音 · 5 个低置信度小节待确认`
- 和弦：G(34%，覆盖 50%) / A(30%，50%) / G(92%，100%) / Am(65%，100%) / Am(33%，50%) / F#(28%，50%) / A(30%，50%) / G(89%，100%)
- 低置信度小节随网格变化为第 1、2、5、6、7 小节，说明“速度/网格”会直接改变量化与置信度结果，需要人耳数拍确认；第 3、4、8 小节在 4 秒网格下与 2 秒和弦窗口对齐，覆盖完整且置信度恢复。
- 本例选用 60 BPM 仅用于验证手动覆盖链路，不代表该曲真实速度。

### 3.4 接入 Basic Pitch ONNX + 节拍/强拍跟踪后复测（真实 UI，模型可用）

- 本机健康检查：`GET /api/audio/health` → `available=true, engine=basic-pitch-onnx-v1, model=basic-pitch-0.4.0-icassp2022-nmp`。
- 浏览器上传后总耗时约 2.3 秒（本地 DSP + 复音模型 + 节拍跟踪，0 JS 错误）。
- 复音模型结果：**34 个复音音符**（原始 61 个；把同音高首尾相接的碎片合并后 34 个），事件 `audio_model_analyzed` 记录 `noteCount=34` 与前 32 个音符摘要；模型输出中 1 个 D7（midi 98，22.688s，置信度 0.324）超出平台旋律音域 C2–C6，在提取旋律顶线时被丢弃而不会向上夹成假 C6。
- 前 10 个复音音符：G4@0.10–1.00s / F#4@1.00–1.85s / G4@1.85–3.04s / A4@2.66–5.41s / G4@5.47–6.58s / A4@5.84–6.69s / B4@6.30–7.34s / A4@7.12–8.13s / B4@7.57–7.79s / G4@7.91–10.71s（与 DSP 提取的 G-F#-G-A 旋律开头一致，且长音不再被拆成多个同音）。
- 节拍/强拍跟踪（`numpy-beat-dp-v1`，只读启发式）：
  - 估算 **74 BPM，置信度 0.295（显示 30%）**；拍点 39 个（前 10 个：0.128/0.987/1.834/2.647/3.344/4.075/4.865/5.480/6.304/7.117 秒）
  - 4/4 强拍 10 个（前 5 个：0.128/3.344/6.304/9.764/13.038 秒），强拍相位置信度 0.27
  - 因置信度低于阈值 0.35，草稿仍提示 `low_tempo_confidence`：“节拍跟踪置信度较低（30%），请先跟着原音频数拍确认速度，可手动输入修正。”
- 生成草稿（自动采用模型节拍 74 BPM）：
  - 摘要：`AI 扒谱草稿：8 小节 · 74 BPM · G 大调 · 和弦 8 小节 · 旋律 29 音 · 7 个低置信度小节待确认`
  - `bpm = { value: 74, confidence: 0.3, source: 'detected', provider: 'model_beat' }`
  - `melodySource='model'`、`melodyEngine='basic-pitch-onnx-v1'`、`polyphonicNoteCount=34`
  - 和弦（仍来自 DSP，随 74 BPM 网格重算）：G(41%，覆盖 62%) / A(51%，85%) / G(49%，53%) / G(64%，70%) / Am(65%，100%) / Am(36%，55%) / F#(34%，62%) / A(36%，60%)
  - 问题提示：`low_tempo_confidence`、`low_chord_confidence`（第 1、2、3、4、6、7、8 小节）、`low_melody_confidence`（第 3 小节）、`truncated_to_bars`（前 8 小节约 25.95 秒）、`melody_dropped`（4 个越界/越音域音被忽略）
- 手动 60 BPM 重新生成：摘要变为 `8 小节 · 60 BPM · G 大调 · 和弦 8 小节 · 旋律 33 音 · 5 个低置信度小节待确认`，`bpm.provider='manual'`，`melodySource` 仍为 `model`，`transcription_tempo_override` 事件正常记录。
- 对照：在有稳定节拍的合成标注样本上，`numpy-beat-dp-v1` 对 `demo-4536251.wav`（标注 99/100 BPM）估出 99.5 BPM、`eval-g-major-6415.wav`（120）估出 120 BPM、`eval-dminor-slow.wav`（90）估出 90 BPM、`eval-borrowed-cmajor.wav`（100）估出 99.5 BPM、`eval-fmajor-251.wav`（96）估出 96 BPM、`eval-cmajor-251.wav`（84）估出 83.5 BPM；本曲是自由速度圣咏，74 BPM / 30% 属于**低置信提示**而非确定答案。

## 4. 发现并修复的问题

### 4.1 BPM 缺失回退与手动速度修正

- **问题**：分析结果 `features.bpm = null` 时，`Number(null) === 0` 被夹到最小 30 BPM；草稿标为 `source: 'default'` 却按 30 BPM 量化，每小节 8 秒，8 小节覆盖 64 秒，实际只用到前约 32 秒一半素材，后半段无旋律且低置信度失真。
- **修复**：
  - `transcription-model.js` 缺失 BPM 时回退默认 72 BPM（不再夹成 30），返回 `bpm.source ∈ detected|manual|default`；提示按 72 BPM 暂估并引导数拍修正。
  - 新增 `options.tempoOverride` 手动速度覆盖；草稿面板新增 BPM 输入与“按此速度重新生成”，记录 `transcription_tempo_override`；新分析/清空分析时清除覆盖。
  - 新增单测覆盖缺失 BPM 回退与 `tempoOverride`；更新 `event-model-test.js`。
- 修复前实测（保留作对照）：BPM 被错误量化为 30、每小节 8 秒、6 个低置信度小节（第 1、3、5、6、7、8 小节）。

### 4.2 和弦归属、单音旋律与差异对比修复（复测）

- **和弦按小节中点归属**：原实现只取小节中点所在和弦片段，和弦变化恰好跨中点时会误判，且置信度不反映该和弦对整小节的覆盖程度。现改为按小节区间内重叠时长最长的和弦归属，置信度 = 匹配分 × 覆盖率，并在草稿卡片显示“覆盖 XX%”；因此本例 72 BPM 下 7 个小节被诚实标为低置信度（原 4 个），第 5 小节 100% 覆盖仍保持 65%。
- **单音旋律同格多音**：原实现允许同一八分格保留多个不同音高，复音钢琴素材会在单音旋律轨里叠出和弦。现每个八分格只保留置信度最高的音高，并用 `melody_polyphony_merged` 提示合并数量（本例 1 个）。
- **旋律差异误报“一致”**：`diffDraftWithProject` 原先只比较旋律音数，音数相同但音高/位置不同会显示“与当前工程一致”。现比较 `bar/step/pitch/len` 内容并区分 `countChanged` 与 `contentChanged`，附单测。
- **速度范围不一致**：UI 原先允许 30–260 BPM，模型上限却是 240，输入 250 会被静默夹取。现 UI 与输入校验直接复用 `TranscriptionModel.MIN_TEMPO/MAX_TEMPO`（30–240）。

### 4.3 接入本机只读音频模型与旋律质量修复（2026-12-16）

- **接入层**：`scripts/llm_server.py` 新增 `GET /api/audio/health` 与 `POST /api/audio/analyze`；`scripts/audio_model_worker.py` 用 numpy + onnxruntime 运行 Basic Pitch ONNX（无需 TensorFlow，音频仅内存处理、stdin/stdout 不落盘）；`prototype/audio-model-client.js` 负责健康探测、WAV 上传与只读响应校验（拒绝写工程/生成音频字段）。
- **前端回退与可追溯**：`demo.js` 音频分析完成后若模型可用则附加 `analysis.modelTranscription` 并记录 `audio_model_analyzed` 事件，失败记录 `audio_model_failed`；不可用/未连接时自动使用 DSP，面板显示“音高模型：未连接，使用本地 DSP 单音旋律”；`?audioModel=off` 可强制回退。扒谱面板显示旋律来源、复音音符数，分析报告新增复音音符区块。
- **同音碎片合并**：模型把长 G4 拆成 0.104–0.557s 与 0.557–1.01s 两个相邻同音，导致草稿多出重复音；worker 新增 `merge_adjacent_same_pitch` 合并同音高首尾相接碎片（时长加权置信度），复音音符 61→34，草稿旋律更贴近 DSP 提取的开头走向。
- **越界音不再夹取**：`extractTopLineNotes` 与 `quantizeMelody` 对超出旋律音域 36–84 的音高改为丢弃并计数（原先 `clamp` 到一个假 C6），同时从源头避免复音高次泛音污染顶线。
- **边界说明**：模型只输出音符事件，和弦/BPM/调性仍由 DSP 提供；平台仍只写入一条旋律轨（复音顶线近似）和一个和弦轨，不自动写多轨总谱、不生成音频；LLM 仍不参与听音频。

### 4.4 接入只读节拍/强拍跟踪（`numpy-beat-dp-v1`，2026-12-16）

- **实现**：`scripts/audio_model_worker.py` 新增纯 numpy 节拍器（无新增依赖）：谱通量 + Basic Pitch 音符起音合成 onset 包络 → 自相关估速（50–180 BPM，带常见速度先验与半速/倍速纠偏）→ Ellis 式动态规划跟踪拍点 → 按拍点低频能量/起音重音估计 4/4 强拍相位；同时输出 BPM、置信度、拍点、强拍、强拍相位置信度，音频仍只在内存中处理。
- **契约**：`/api/audio/analyze` 响应新增 `beatTracking{engine,readOnly,bpm,confidence,beats,downbeats,beatCount,downbeatCount,timeSignature,downbeatConfidence,reason}`；服务端过滤越界/超量拍点，`audio-model-client.js` 校验 `bpm 30–300`、置信度 0–1、拍点数组范围并拒绝非法值。
- **扒谱衔接**：`transcription-model.js` 的 `bpm` 新增 `provider ∈ dsp|model_beat|manual|default`：手动覆盖优先；DSP 与模型节拍都在时取置信度更高者；DSP 无 BPM 时采用模型节拍（本例 74 BPM）；草稿记录 `beatTracking` 摘要；模型节拍置信度 < 0.35 时给出“节拍跟踪置信度较低”提示；`audio-beat-info` 在分析报告显示 BPM/拍点/强拍与引擎。
- **可追溯**：`audio_model_analyzed` 与 `analysis_finished` 事件只记录节拍摘要（BPM/置信度/拍点数/强拍数/拍号/强拍置信度），不存音频；`audio-report.js` 紧凑摘要保留前 128 拍/64 强拍，导出报告保留完整拍点。
- **验证**：worker 合成 120 BPM 强拍 click track 识别 120 BPM、16 个拍点（含开头 0s）与 4 个强拍；修复 DP 起始边界 `best_prev > 0` 导致开头拍点丢失的问题；6 个标注合成样本 BPM 误差 ≤0.5（其中标注 99 的 `demo-4536251.wav` 为 99.5，仍在 ±4 容差内）；自由速度圣咏低置信度如实提示，不伪装成确定结果。

## 5. 当前扒谱能学习什么

1. **调性听辨**：拿到“G 大调（置信度 56%）”这样的候选结论，再对照原曲听主音与音阶色彩，学习证据不足时如何保留疑问。
2. **和弦与功能听辨**：逐小节看 G/A/Am/F#/Em 等和弦标签、置信度与“覆盖 XX%”，循环原音频核对；低置信度或覆盖不足的小节就是听辨练习重点（转位、复音、弱拍和声、和弦在小节内变化会降低置信度）。
3. **速度、拍点与强拍/数拍**：查看只读节拍跟踪给出的 BPM、拍点与 4/4 强拍及置信度；有稳定节拍时可对照拍点练习打拍与找小节第一拍，自由速度素材（如本例圣咏 74 BPM/30%）则学习自己数拍、手动修正看网格如何变化——这是节奏学习而非“AI 给答案”。
4. **旋律量化与节奏读法**：把连续演奏映射为“第几小节第几格、音名、时值”，直观看到八分音符网格和量化误差；可试听草稿与原音频对照。
5. **置信度与证据意识**：每个结论都带置信度、来源（detected/inferred/manual/default）与问题提示，学习区分“测到的”“暂估的”“推断的”。
6. **可编辑与可追溯**：采用只是写入草稿，之后可在钢琴卷帘/和弦编辑器修改，保留采用前版本可对比/回退，事件日志记录生成/试听/手动速度/采用全过程，可继续编曲、混音、母带与导出 DAW 分轨。

## 6. 当前局限与下一步

- **复音钢琴/混音素材**：单音旋律提取在复音下会混入非旋律音或同格多音；和弦片段只有稀疏三和弦匹配，置信度普遍不高（本例多小节 55%–67%）。适合作为学习草稿与听辨线索，不能当成准确总谱。
- **BPM 检测**：本例无稳定打击乐/节拍线索，DSP 输出 `null`；已改为诚实回退 + 手动修正，而不是伪造高置信度。
- **模型边界**：已接入本机只读 Basic Pitch ONNX 复音音符识别（`basic-pitch-onnx-v1`）与纯 numpy 只读节拍/强拍跟踪（`numpy-beat-dp-v1`，非神经网络强拍模型，默认 4/4）；和弦与调性仍来自 DSP 启发式。自由速度/弱节拍素材（如本例圣咏）的节拍会低置信提示并支持手动修正，不能当作确定 BPM。LLM 仍只处理文字，不参与听音频；继续保持“只读草稿 + 置信度 + 用户确认后采用”的边界。
- **测试素材治理**：保留的开放版权 fixture 已附 `README.md` 与原始 `toml/txt` 许可元数据；对外分发需保留 CC-BY-4.0 署名。
