# 方大同《Love Song》案例：8 小节作品端到端测试记录

> 测试日期：2026-12-16
> 测试方式：`scripts/e2e_love_song_work.py` 通过无头 Firefox 驱动当前平台真实 UI（点击/输入），不直接注入 `localStorage` 或伪造 state；结果从平台真实保存的工程状态与事件日志读取。
> 说明：平台不使用外部生成式音频模型；播放/导出由平台内置 Web Audio 合成器与离线渲染完成（这是平台既有能力，不是本次测试额外合成或猜测数据）。
> 原始结果证据：`docs/research/love-song-case-work-result.json`

## 1. 结论

- **可以完成**：以案例库中的方大同《Love Song》为入口，能在当前平台的 8 小节实验室里完成一条真实可操作的作品流程：
  案例路线 → 借用和弦课 → 套用 `borrowed-cmajor` 进行（第 7–8 小节 `Ab → Eb`）→ 通过钢琴卷帘逐格写入 29 个旋律音 → 写 2 句歌词并检查 → 配器/内置软音源 → 调音台 + 混音诊断 → 母带/响度检查并按建议手动调总输出增益复检 → 导出成品 WAV / MIDI / JSON / DAW 交接包 → 个人中心导出全部数据。
- **不是 AI 代做**：所有决定由测试脚本通过平台 UI 逐项操作；平台给出的检查只作为反馈与候选项，调整由用户手动完成；最终仍保留未处理的混音/旋律提示（见下），没有自动替用户修改。
- **测试中发现并修复了两个平台问题**（修复后重新跑通全流程）：
  1. 案例《Love Song》文档明确为 C 大调，但案例工程初始 `key` 被默认成 A minor；已为案例补充 `key: 'C major'` 并让 `createProject` 在案例模式下采用案例调性。
  2. DAW 交接包的分轨渲染中，软音源轨（electricPiano/strings）分轨为静音（峰值 0）；原因是分轨构建 `barTracks` 时使用了不含动态软音源通道的默认 mix，导致 `isTrackAudible` 返回 false；已改为用包含全部动态通道的默认 mix 构建，修复后 6 条分轨均有声音。

## 2. 真实操作与结果摘要

| 环节 | 实际输入/操作 | 平台实际返回/状态 |
|---|---|---|
| 案例选择 | 案例库选择「方大同《Love Song》」→ 用这个案例试一下 | 路线标题：`案例：方大同《Love Song》`；感受候选：`温柔 / 怀念`；课程：`intent-map, mix, apology, borrowed, structure, finish` |
| 进入课程 | 生成学习路线 → 开始第一课 → 课程大纲切到「借用和弦」 | 创建 8 小节工程：`tempo=68`，`key=C major`（修复后），初始和弦 `F C Dm Am F C Dm Am`；`route_confirmed`、`lesson_opened(borrowed)` 已记录 |
| 借用和弦 | 编辑器“套用常见进行”选 `borrowed-cmajor` | 和弦变为 `C, Am, F, G, C, Am, Ab, Eb`；贝斯自动变为 `C3, A2, F2, G2, C3, A2, Ab2, Eb3`；写入 `progression_applied` 事件 |
| 旋律 | 钢琴卷帘逐格点击 29 个音符（E4/G4/A4…） | 工程 29 个旋律音，产生 29 条 `note_added` 事件；工程检查实际返回：`警告：音符有点满，试试删掉一半，留出空间。大和弦偏多；想要更收，可以换 2 个小和弦。`（issues: `tooManyNotes`, `majorChordBias`） |
| 歌词与词曲检查 | 添加 2 句歌词：`想温柔地表达喜欢` / `在转身之前留一点暧昧`；点“检查词曲” | 对位结果：`2 句 · 18 音节 · 对应 29 个旋律音`，level=ok；歌词提示：`句尾字不同（欢 / 昧）；押韵请朗读确认…`；人声可唱性：`29 个音 · 音域 60–72 · 音域合适 · 最长乐句 21.5 拍`（1 条 warn：连续乐句过长，建议留休止）；`lyric_check_run`、`vocal_check_run` 已记录 |
| 编曲 | 主旋律/和弦音色改为 `electricPiano`，贝斯 `pickedBass`，鼓组 `halfTime`；添加内置软音源轨 `电钢分解`（electricPiano·arp）与 `弦乐铺底`（strings·sustain）；在 A 段关闭弦乐铺底（只在 B 段进入） | 工程 instruments、8 小节鼓组、2 条 synthTracks、A 段 `synth-2=false` / B 段 `synth-2=true` 已保存；写入 `project_instrument_changed`、`project_drums_changed`、`synth_track_added`×2、`section_instruments_changed` |
| 调音台 | 主旋律 0.85 / 和弦 0.8 / 电钢分解 0.75 / 弦乐铺底 0.65；主旋律混响发送 0.35 / 弦乐铺底混响发送 0.40 | 6 条 `track_mix_changed` 事件；混音诊断实际结果：`峰值 -6.41 dBFS · RMS -20.69 dBFS · 低频 52% · 高频 1%`，1 条 warn `low_heavy`（建议降低贝斯/底鼓或做低切），峰值因数 14.28 dB，动态范围 12.34 dB |
| 母带与响度（第一次） | 开启母带总线；目标响度 `-16 LUFS`；限制器阈值 `-1.5 dB`；点“检查响度与母带” | `综合响度 -17.85 LUFS · 峰值 -5.55 dBFS · 目标 -16 LUFS（偏轻）`，目标差 -1.85 LU（`too_quiet` warn）；平台提示可手动把“总输出增益”调到约 124% 再复查（不自动应用） |
| 母带迭代 | 按提示手动把“总输出增益”从 100% 调到 125%（滑杆吸附）；再次点“检查响度与母带” | 第二次：`综合响度 -16.09 LUFS · 峰值 -4.32 dBFS · 目标 -16 LUFS（接近目标）`，目标差 -0.09 LU（status=ok，平台容差 ±1 LU） |
| 成品 WAV | 点击“导出成品 WAV” | 实际元数据：`案例：方大同《Love-Song》-68bpm-final-master.wav`，`5,298,220` 字节，时长 `30.035s`（音乐 28.235s + 尾音 1.8s），44.1kHz 双声道，`peakBefore/After=0.6084`，未触发峰值保护，成品响度 `-16.09 LUFS`（与复检一致） |
| MIDI / JSON | 点击“导出 MIDI”“导出 JSON” | `midi_exported` 实际 bytes=1553；`json_exported` 记录 versionCount=0（本次未保存版本快照）；页面无错误 |
| DAW 交接包 | 点击“导出 DAW 交接包” | 单次导出 ZIP：`案例：方大同《Love-Song》-daw-handoff.zip`，`31,801,595` 字节，包含 MIDI + 说明 JSON + 6 条分轨 WAV（共 8 个文件）；summary：`bars=8, sections=2, melodyNotes=29, lyricsLines=2, audioTracks=0, synthTracks=2, stems=6`；分轨峰值：melody 0.1423、chords 0.1152、bass 0.1500、drums 0.4506、synth-1 0.0538、synth-2 0.1388（均可听）；notes JSON 8539 字节 |
| 过程数据 | 个人中心“导出全部本地数据” | 导出 `music-learning-data-local.json`；`70` 条事件可追溯（`allSeqSession=true`），页面 JS 错误 `0` |

## 3. 测试暴露的待改进点（未隐瞒）

1. **混音低频仍偏多**：混音诊断显示低频占比 52%（warn `low_heavy`）；平台现已提供可点击的手动候选项（如“贝斯音量 100% → 80%”“鼓组音量 100% → 85%”“和弦低频 EQ -2 dB”，点击才会应用、不自动修改），但本次 Love Song 测试没有继续做第二轮混音修正。
2. **旋律/歌词仍有教学提示**：`tooManyNotes`、`majorChordBias`、`long_phrase 21.5 拍`、`majorChordBias`、句尾字不同（欢 / 昧）；这些是合理的修改方向，但零基础用户可能需要更具体的“一次只改一个变量”的操作建议。
3. **响度仍是近似教学值**：`-16.09 LUFS` 来自平台近似 BS.1770 估算，不是认证响度计/True Peak；成品 WAV 峰值 `-4.32 dBFS` 有足够余量，但对外发布前仍建议用独立工具/DAW 复核。
4. **没有音频轨录音参与**：本次作品只使用平台内置合成器音色与软音源轨，未导入/录制音频轨（符合案例练习目标；录音/导入路径已有单独的 Phase B 测试）。
5. **案例结构化字段有限**：本次为《Love Song》补充了文档明确的 `key:'C major'`；其他案例若要自动带调性/速度，需要按文档补齐结构化字段，不能猜测。
6. **本次未保存版本快照**：JSON 导出的 `versionCount=0`，说明测试没有点击“保存版本”；平台本身支持版本对比/恢复，但本次测试未覆盖。

## 4. 相关平台改进（本次迭代附带）

- 工程条新增可编辑 **速度 BPM（30–240）** 与 **调性**（大小调/多利亚）；修改写入 `project_tempo_changed` / `project_key_changed` 事件并进入版本对比/快照。
- 母带面板新增 **总输出增益** 滑杆（对应 `mix.master.gain`，0–150%），修改记录 `mastering_changed` 并进入版本对比摘要。
- “检查响度与母带”与“导出成品 WAV”统一使用相同离线渲染参数（尾音 1.8 秒 + 峰值保护），复检结果与成品 WAV 的响度一致（均为 -16.09 LUFS）。
- 混音诊断新增**手动候选项**（`MixDiagnosis.buildMixSuggestions`）：针对 `low_heavy` / `vocal_masking` / `high_harsh` / `too_loud` 给出具体参数改动按钮，点击才应用、不自动修改，并写 `track_mix_changed` / `mastering_changed` 事件（`input.source='mix_diagnosis_suggestion'`）。
- 人声可唱性新增 **换气候选项**：最长乐句超标时给出“删掉第 X 小节第 Y 格的音留出休止”的具体建议与手动按钮（删音后写 `note_removed` 事件，`source='vocal_breath_suggestion'`）。
- DAW 交接包改为**单个无压缩 ZIP**（纯 JS 实现 CRC32/本地头/中央目录/EOCD，无第三方依赖）：一次下载包含 MIDI + 工程说明 JSON + 全部分轨 WAV，不再触发多次文件下载。

## 5. 复跑命令

```bash
python3 scripts/e2e_love_song_work.py --server-cmd
# 可输出完整 JSON 证据：
python3 scripts/e2e_love_song_work.py --server-cmd --out docs/research/love-song-case-work-result.json
```
