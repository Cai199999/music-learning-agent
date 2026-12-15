# 评估基线（Phase 2 起步）

本目录保存可重复运行的评估报告，用于对比后续模型/规则改动，不代表对商业原曲或真实用户分布的准确率。

## 运行

```bash
node prototype/eval-audio.js    # 或 npm run eval:audio
node prototype/eval-intent.js   # 或 npm run eval:intent
```

## 当前基线

### 1. 音频分析（`audio-baseline.json`）

当前评估 8 个平台自带/生成的合成示例（无商业原曲音频），并由 `scripts/test-eval-baseline.js` 纳入 `npm test` 回归：

| 案例 | 调性 | BPM | 和弦/旋律 | 技法 |
|---|---|---|---|---|
| `demo-4536251.wav` | C 大调 HIT | 100 (期望 99，err 1) HIT | `F→G→Em→Am→Dm→G→C` exact，F1=1 | 6 个期望技法 F1=1 |
| `demo-monophonic-melody.wav` | C 大调（期望 C/A 小调）HIT | 60 (err 0) HIT | 单音旋律 `C4 D4 E4 G4 E4 C4` 6/6，平均 0.6 cents | — |
| `eval-g-major-6415.wav` | G 大调 HIT | 121 (期望 120，err 1) HIT | `Em→C→G→D` 两遍 exact，F1=1 | — |
| `eval-dminor-slow.wav` | D 小调 HIT | 90 (err 0) HIT | `Dm→Bb→F→C→Dm→Bb→F→Dm` exact，F1=1 | — |
| `eval-borrowed-cmajor.wav` | C 大调 HIT | 99 (期望 100，err 1) HIT | `C→F→C→G→C→F→Ab→C` exact，F1=1 | `borrowedChord` recall=1 |
| `eval-fedup-noise.wav` | —（噪声） | — | — | 失真/短促/固定音型/重复/不协和 F1=1 |
| `eval-fmajor-251.wav` | F 大调 HIT | 94 (期望 96，err 2) HIT | `Gm→C→F→Dm→Gm→C→F` exact，F1=1（末小节 F 持续两小节合并） | — |
| `eval-cmajor-251.wav` | C 大调 HIT | 85 (期望 84，err 1) HIT | `Dm→G→C→Am→Dm→G→C` exact，F1=1（末小节 C 持续两小节合并） | — |

**本次评估驱动的分析器改进**：
- chroma 改为基于谱峰 + 抛物线频率插值 + 分数半音权重，修复低采样率下低音被映射到相邻错误音级的问题（此前 C 三和弦会误判为 Em、D 会误判为 F#m）。
- 速度估计改为小数 lag 插值自相关 + 倍速纠偏，避免帧量化相位漂移和慢速倍频误判（120 不再被稳定判成 60）。
- 调性检测改为 Pearson 相关 + 结尾和弦/和弦拟合辅助校正（C 大调 4536251 不再被误判为 G 大调）。

**边界**：这是回归基线，只能防止已有能力退化；样本均为合成音频，不能证明对鼓、人声、混响、复杂和弦/商业混音准确。真实音频标注集仍待按 `docs/theory/02_evolution_plan.md` Phase 2.1 收集 20–30 段授权/公共领域音频。

### 2. 文本意图规则分类（`intent-baseline.json`）

- 数据集：`prototype/eval-intent-data.js`，46 条中文表达（7 类意图 + generic，每类 4–6 条，含口语化/换词表达）。
- 初版基线：Top-1 83%（8 条因缺少同义词落回 generic）。
- 补充常见同义词后：Top-1 100%、Top-3 100%（该数据集由项目自建，用于回归；真实分布需后续用用户语料扩充）。
- 后续接 LLM 时可在同一数据集上对比命中率、JSON 合法率、时延与成本。

### 3. LLM 意图分析对比（可选，需自备 API Key）

```bash
# 未配置 Key 时安全跳过
node prototype/eval-intent.js --llm

# 配置 DeepSeek 或任意 OpenAI 兼容接口
LLM_API_KEY=sk-... node prototype/eval-intent.js --llm --limit 10
# 也可设置 LLM_ENDPOINT / LLM_MODEL / DEEPSEEK_API_KEY
```

- 客户端适配器：`prototype/llm-client.js`（不发请求除非显式运行；测试使用 mock fetch）
- 响应必须通过 `prototype/llm-contract.js` 校验（只读、多候选、禁止写字段）；非法/超时/HTTP 错误自动回退规则分类
- 输出：`docs/eval/intent-llm.json`（llm/fallback/error 计数、Top-1/Top-3、失败样本）
- 当前环境未配置密钥/网络，尚未运行真实 LLM 对比；契约与回退已用 7 项 mock 测试覆盖

## 添加外部/真实音频评估案例

1. 准备**已获授权或公共领域**的 8–60 秒音频，转为 16-bit PCM WAV（可先用 ffmpeg：`ffmpeg -i clip.mp3 -ac 1 -ar 16000 -sample_fmt s16 clip.wav`），放入 `prototype/samples/`。
2. 复制 `prototype/samples/eval-cases.example.json` 为 `prototype/samples/eval-cases.json`，按格式填写标注（`keyOptions` / `bpm` / `chords` / `techniques` / `melody`，不完整的技法标注可加 `techniquesIncomplete: true`）。
3. 运行 `node prototype/eval-audio.js`（或 `--cases 自定义路径`），报告会合并内置 8 个合成案例与外部案例，写入 `docs/eval/audio-baseline.json`。
4. 记录来源、许可与标注人；不要放入未授权商业歌曲完整音频。

## 已知缺口

- 音频评估集缺少真实乐器/人声/混音样本与技法标注。
- 文本评估集由项目成员编写，存在过拟合风险；需要从真实用户测试 v0 收集匿名表达文本扩充。
- 尚未量化分析耗时/主线程阻塞；Phase 2/前端工程化阶段补性能基准。
