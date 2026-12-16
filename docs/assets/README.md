# 教学音频片段库与素材路线评估

> 日期：2026-12-15
> 关联脚本：`scripts/build-teaching-assets.js`、`scripts/test-teaching-assets.js`
> 产物目录：`prototype/assets/`（`manifest.json`、`audio/*.wav`、`midi/*.mid`）

## 0. 结论：针对“零基础音乐学习 + 创作平台”的素材路线

| 路线 | 适用性 | 建议 |
|---|---|---|
| 1. 自建旋律片段库（MIDI + 程序合成） | **最适合，作为主库** | 版权可控、音高/节拍/标注精确、可循环、可复现；已落地 31 个资产 |
| 2. CC0 / CC-BY 素材平台（如爱给网、淘声网） | **可作补充，但需逐条核验** | 优先 CC0；逐条记录来源/许可/作者；注意聚合站授权条款、NC 限制与再分发限制，不能自动批量抓取 |
| 3. 原创委托 / 付费授权短曲（Layer C） | 用于高阶风格示范 | 需要合同/授权链，成本高；等用户验证后再做 |

---

## 1. 路线 1：自建旋律片段库（已实现首批）

### 1.1 产物分层

| 层级 | 内容 | 时长 | 当前数量 | 生成方式 |
|---|---|---|---|---|
| A 教学原子片段 | 单音、音程（大三度/小三度/纯五度）、音阶（C 大调/A 自然小调）、分解和弦（C 大三/A 小三）、节奏型（八分/四分） | 0.5–3 秒 | 11 | 程序合成（triangle/soft 波形，精确标注） |
| B 旋律动机/乐句 | 4–8 小节可循环，多调式/多速度：C 大调 100 BPM、A 小调 90 BPM、G 大调 120 BPM、C 大调 8 小节 1645 120 BPM、C 大调借用和弦 Ab/Eb 100 BPM，5 个多速度变体（C 大调 70/120 BPM、A 小调 70 BPM、G 大调 90 BPM、C 大调 1645 110 BPM），以及 3/4 华尔兹（2+2+2 八分律动）与 6/8 复拍子（3+3 八分两大拍）动机 | 5–20 秒 | 12 | 程序合成 + 和弦/贝斯 + MIDI 模板 |
| C 风格示范短曲 | 20–60 秒完整 A/B 段、情绪标签 | 20–60 秒 | 0 | 后续自制/委托或付费授权 |

31 个资产全部为**原创程序合成**（无第三方录音/采样），`license: original-synthetic-cc0`，可自由用于本项目教学、演示与评估。

### 1.2 每个资产的交付物

```text
prototype/assets/
  manifest.json          # 总清单（schemaVersion=1，含 layers 与 assets）
  audio/<id>.wav         # 16-bit PCM mono 16kHz，精确到样本
  midi/<id>.mid          # format 0 MIDI（基于 logic.buildMidi，八分音符网格）
```

元数据（manifest 中每条 asset）包含：

- `id / title / layer(A|B) / category(note|interval|scale|arpeggio|rhythm|motif|phrase|phrase)`
- `durationSec / bpm / meter / bars / key / scale`
- `notes[]`：`startSec / durSec / midi / name / bar? / step? / len? / degree?`
- `noteNames[]`（Layer A）、`intervalSemitones` / `rhythm`（对应类别）
- `chords[] / bass[]`（Layer B）
- `loop`：`{ startSec, endSec, startSample, endSample, loopable }`
- `difficulty / instrument / timbre`
- `license / source / tags`
- `audio / midi` 相对路径与字节数

### 1.3 循环与标注约束

- 所有 B 层片段的 `durationSec = bars × beats × (4 / beatUnit) × 60 / bpm`（4/4 即 `bars × 4 × 60 / bpm`），**按采样点精确对齐小节边界**；`loop.startSample = 0`，`loop.endSample = WAV 总帧数`；首尾音符带释放包络，回到零振幅，循环无爆音。
- 所有音符在八分音符网格上（`step` 0–7），MIDI 与音频使用同一份事件表；元数据中的 `startSec` 可由 `(bar*8+step) * 30/bpm` 复核。
- 当前未引入 FluidSynth/SoundFont（需额外依赖与再分发许可确认）；使用内置确定性合成器即可满足“音高清晰、可标注、可复现”。后续接入 SoundFont 时必须记录 SoundFont 名称/版本/许可。

### 1.4 运行与验证

```bash
node scripts/build-teaching-assets.js   # 重新生成 31 个资产与 manifest（npm run sample:assets）
node scripts/test-teaching-assets.js    # 校验 manifest/文件/WAV 头/MIDI/循环点/分层约束（4 项）
```

### 1.5 前端接入（已完成）

- `prototype/assets/manifest.js` 由生成脚本自动产出，随 `demo.html` 加载为 `window.TEACHING_ASSETS`（file:// 直接打开也可用）。
- 学习中心新增“教学片段库 · 自建合成”卡片：
  - Layer B（17 个可循环动机/乐句，含 5 个多速度变体、3/4、6/8 拍号、多利亚/F 大调 2-5-1/主歌-副歌对比/动态响度对比）直接展示；
  - Layer A（14 个原子片段）折叠展示；每个资产含 `style` / `difficulty` / `skillIds` 元数据，15 个技能各有 ≥2 个练习素材；
  - 每个卡片显示时长/BPM/调性/音数，支持播放/停止，播放写入过程事件 `teaching_asset_played`。
- 学习面板：每节课示例片段下方显示对应资产库聆听片段标题与“播放资产库片段”按钮（课程映射见 `demo.js` 的 `LESSON_ASSET_IDS`）。
- 个人中心评估卡“听辨小测”：使用 Layer A 的大三度/小三度/纯五度音程、C 大三/A 小三分解和弦、C 大调/A 自然小调音阶资产随机出题，记录累计正确率与分类正确率（事件 `ear_test_answered`）；音程成绩（≥2 题）按准确率×5 融合进雷达“音高”，三和弦/音阶成绩（各 ≥2 题）融合进“和声”，`sources.earTest=true`。
- E2E smoke 已校验：课程页存在资产库聆听按钮；学习中心存在 ≥23 个资产卡片与 Layer A/B 分组（当前 31 个）。

### 1.6 后续扩展建议

- 已扩充 B 层多速度变体（70/90/110/120 BPM）与 3/4、6/8 拍号（共 12 个 B 层资产）；`buildMidi`/`parseMidi` 已支持拍号元事件与每小节 6/8 格网格。下一步：Layer C 示范短曲（需授权素材或更长程序编曲）。
- A 层用于音高/音程/节奏测评与探索音块素材；B 层用于项目预置与听辨练习。
- 增加“素材导入规则”：第三方素材必须通过校验清单（见下）。

---

## 2. 路线 2：CC0 / CC-BY 平台（补充路线，需逐条核验）

### 2.1 可以考虑的平台

- 爱给网 `aigei.com`：配乐、游戏音乐、旋律 loop、音效，部分 CC 专区。
- 淘声网 `tosound.cn`：聚合 Freesound / Looperman / 耳聆等，可按授权、BPM、时长筛选。

### 2.2 使用规则（建议写入团队规范）

1. **优先 CC0**；CC-BY 必须记录作者与署名，产品内提供 attribution 展示位。
2. **逐条回原站核对**：聚合站的“CC 专区”不等于每条都可商用/可再分发；以原始页面许可为准（Freesound/Looperman 原页面）。
3. **NC（非商业）素材不进入商业版本**：若后续有付费/机构授权，NC 素材只能用于内部验证。
4. **禁止把素材作为“可下载素材库”再分发**：平台只能内嵌播放/教学使用；导出功能不应导出第三方音频文件。
5. **不要使用商业歌曲录音/扒带音频**：词曲版权与录音版权分开；不内置原曲音频。
6. **不自动爬取**：遵守平台 ToS 与频率限制，人工挑选并登记。
7. **统一入库元数据**（必须字段）：

```json
{
  "id": "cc-001",
  "sourceType": "cc0|cc-by|cc-by-nc|original|commissioned",
  "sourceUrl": "原页面 URL",
  "author": "作者/UP",
  "license": "CC0 1.0 / CC-BY 4.0 / ...",
  "licenseUrl": "...",
  "attribution": "需展示的署名字符串",
  "commercialAllowed": true,
  "shareAlike": false,
  "noDerivatives": false,
  "downloadedAt": "2026-12-15",
  "processed": "未修改 / 剪辑 / 响度归一 / 转码",
  "checksumSha256": "...",
  "notes": "用途与限制"
}
```

### 2.3 当前限制

- 本环境访问 Wikimedia / Archive.org 等站点超时（见 `docs/eval/README.md`），且不应自动抓取；因此本批次**未引入任何第三方音频**，主库全部为自建合成。
- 若后续人工提供已授权音频文件，可按上述字段登记并接入评估/教学。

---

## 3. 路线 3：原创委托 / 付费授权（Layer C）

- 用于 20–60 秒风格示范短曲（流行、摇滚、电子、爵士等你希望覆盖的风格）。
- 需要明确合同：是否可商用、是否可剪辑、是否可转授权、署名方式、AI 训练/评估使用范围。
- 在用户测试验证风格需求前，不建议先投入制作。

---

## 4. 工程化与质量门禁

- `scripts/test-teaching-assets.js` 已纳入 `npm test`：校验 manifest、WAV 头/采样率/帧数、MIDI 头、A 层时长/音程/音名、B 层小节/循环点/网格。
- 新增第三方素材时建议增加同类校验：`license` 不为空、`sourceUrl` 可追溯、`checksumSha256` 与文件一致。
- 任何素材进入平台前必须完成“许可 + 音质 + 标注”三项检查。
