# 开放版权音乐扒谱实测（AI 辅助扒谱 Phase 1）

日期：2026-12-16
测试入口：`http://127.0.0.1:5183/demo.html?llm=off`（真实无头 Firefox UI 操作，未注入工程状态）

## 1. 测试素材与许可

- 文件：`prototype/samples/open-license/drese-midi.ogg`（Ogg Vorbis，32.5 秒，151,627 字节）
- 曲目：Jesu geh voran，Adam Drese 作曲
- 来源：`librosa/librosa-data` 仓库的 `audio/drese-midi.ogg`，随附元数据 `drese-midi.toml` / `drese-midi.txt`
- 许可：**CC-BY-4.0**（音频条目元数据标注）；要求保留署名，详见 `prototype/samples/open-license/README.md`
- 署名：ChoraleBricks（Balke, Berndt, Müller, TISMIR 2025）；Channels 4/5 由 Brian McFee 合成（Roland SC-88 Pro MIDI Piano / Vital "Synthetic Solo" strings）
- 说明：该目录仅作为测试 fixture，不是平台内置教学资产或产品音乐库。

## 2. 当前“大模型”实际参与了什么

- 平台当前接入的 LLM（DeepSeek `deepseek-chat`，经 `scripts/llm_server.py` 只读代理）**只处理文字**（文字灵感 → 路线规划/意图分析），**不能听音频，也不参与本次扒谱**。
- 本次扒谱完全由浏览器本地 DSP 完成：`audio-analysis.js`（引擎 `heuristic-dsp-v1`）提取调性/BPM/三和弦/单音旋律，再由 `transcription-model.js` 按 8 小节 × 8 分格量化成可编辑草稿。
- 因此这是“可解释的本地信号处理 + 置信度”，不是音频大模型；平台也未接任何生成式音频模型。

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

### 3.2 生成草稿（默认回退 72 BPM）

- 草稿摘要：`AI 扒谱草稿：8 小节 · 72 BPM · G 大调 · 和弦 8 小节 · 旋律 32 音 · 4 个低置信度小节待确认`
- BPM：`{ value: 72, confidence: 0, source: "default" }`；网格 3.33 秒/小节、0.4167 秒/8 分格
- 和弦（逐小节）：G(67%) / A(60%) / G(92%) / G(92%) / Am(65%) / G(58%) / F#(55%) / A(60%)
- 低置信度小节：第 2、6、7、8 小节（提示“单独循环听辨确认”）
- 问题提示：
  - `low_tempo_confidence`：未检测到稳定速度，暂按 72 BPM 生成草稿；请跟着原音频数拍，手动输入速度后重新生成
  - `low_chord_confidence`：第 2、6、7、8 小节和弦置信度低
  - `truncated_to_bars`：原音频约 32.5 秒，草稿只对齐前 8 小节（约 26.67 秒）
  - `melody_dropped`：4 个旋律音超出 8 小节范围或无法量化，已忽略
- 采用到工程：tempo 72、key `G major`、8 小节和弦与贝斯根音、32 个旋律音；采用前自动保存版本快照“采用扒谱草稿前”；记录 `transcription_applied` 事件，0 个 JS 错误。

### 3.3 手动速度修正（真实 UI 验证）

在草稿面板速度修正输入框填 60 并点击“按此速度重新生成”：

- 事件 `transcription_tempo_override` 记录 input `{ fileName, engine, tempoOverride: 60 }` 与 output `{ bpm, grid, lowConfidenceBars }`
- 草稿变为：`72→60 BPM（手动指定，置信度 100%）`，4 秒/小节、0.5 秒/8 分格
- 摘要：`8 小节 · 60 BPM · G 大调 · 和弦 8 小节 · 旋律 36 音 · 5 个低置信度小节待确认`
- 低置信度小节随网格变化为第 1、2、5、6、7 小节，说明“速度/网格”会直接改变量化与置信度结果，需要人耳数拍确认。
- 本例选用 60 BPM 仅用于验证手动覆盖链路，不代表该曲真实速度。

## 4. 发现并修复的问题

- **问题**：分析结果 `features.bpm = null` 时，`Number(null) === 0` 被夹到最小 30 BPM；草稿标为 `source: 'default'` 却按 30 BPM 量化，每小节 8 秒，8 小节覆盖 64 秒，实际只用到前约 32 秒一半素材，后半段无旋律且低置信度失真。
- **修复**：
  - `transcription-model.js` 缺失 BPM 时回退默认 72 BPM（不再夹成 30），返回 `bpm.source ∈ detected|manual|default`；提示按 72 BPM 暂估并引导数拍修正。
  - 新增 `options.tempoOverride` 手动速度覆盖；草稿面板新增 BPM 输入与“按此速度重新生成”，记录 `transcription_tempo_override`；新分析/清空分析时清除覆盖。
  - 新增单测覆盖缺失 BPM 回退与 `tempoOverride`；更新 `event-model-test.js`。
- 修复前实测（保留作对照）：BPM 被错误量化为 30、每小节 8 秒、6 个低置信度小节（第 1、3、5、6、7、8 小节）。

## 5. 当前扒谱能学习什么

1. **调性听辨**：拿到“G 大调（置信度 56%）”这样的候选结论，再对照原曲听主音与音阶色彩，学习证据不足时如何保留疑问。
2. **和弦与功能听辨**：逐小节看 G/A/Am/F#/Em 等和弦标签与置信度，循环原音频核对；低置信度小节就是听辨练习重点（转位、复音、弱拍和声会降低置信度）。
3. **速度与数拍**：当 BPM 缺失时，学习自己跟着音乐数拍、手动输入速度看网格如何变化——这是节奏学习而非“AI 给答案”。
4. **旋律量化与节奏读法**：把连续演奏映射为“第几小节第几格、音名、时值”，直观看到八分音符网格和量化误差；可试听草稿与原音频对照。
5. **置信度与证据意识**：每个结论都带置信度、来源（detected/inferred/manual/default）与问题提示，学习区分“测到的”“暂估的”“推断的”。
6. **可编辑与可追溯**：采用只是写入草稿，之后可在钢琴卷帘/和弦编辑器修改，保留采用前版本可对比/回退，事件日志记录生成/试听/手动速度/采用全过程，可继续编曲、混音、母带与导出 DAW 分轨。

## 6. 当前局限与下一步

- **复音钢琴/混音素材**：单音旋律提取在复音下会混入非旋律音或同格多音；和弦片段只有稀疏三和弦匹配，置信度普遍不高（本例多小节 55%–67%）。适合作为学习草稿与听辨线索，不能当成准确总谱。
- **BPM 检测**：本例无稳定打击乐/节拍线索，DSP 输出 `null`；已改为诚实回退 + 手动修正，而不是伪造高置信度。
- **LLM 边界**：当前 LLM 不提供音频听辨能力；若要更准的复音扒谱/节拍跟踪，需引入只读音频专用模型服务（如 Basic Pitch、beat/downbeat tracker），仍保持“只读草稿 + 置信度 + 用户确认后采用”的边界，不让 LLM 直接生成音符或音频。
- **测试素材治理**：保留的开放版权 fixture 已附 `README.md` 与原始 `toml/txt` 许可元数据；对外分发需保留 CC-BY-4.0 署名。
