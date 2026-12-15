# 评估基线（Phase 2 起步）

本目录保存可重复运行的评估报告，用于对比后续模型/规则改动，不代表对商业原曲或真实用户分布的准确率。

## 运行

```bash
node prototype/eval-audio.js    # 或 npm run eval:audio
node prototype/eval-intent.js   # 或 npm run eval:intent
```

## 当前基线

### 1. 音频分析（`audio-baseline.json`）

当前仅评估 2 个平台自带合成示例（无商业原曲音频）：

| 案例 | 调性 | BPM | 和弦/旋律 | 技法 |
|---|---|---|---|---|
| `samples/demo-4536251.wav` | C 大调 HIT | 99 (err 0) HIT | `F→G→Em→Am→Dm→G→C` exact，F1=1 | 6 个期望技法 F1=1 |
| `samples/demo-monophonic-melody.wav` | A 小调（期望 C/A 小调）HIT | 60 (err 0) HIT | 单音旋律 `C4 D4 E4 G4 E4 C4` 6/6，平均 0.6 cents | — |

**边界**：这是回归基线，只能防止已有能力退化；不能证明对鼓、人声、混响、复杂和弦/商业混音准确。后续需按 `docs/theory/02_evolution_plan.md` Phase 2.1 收集 20–30 段授权/公共领域音频并人工标注。

### 2. 文本意图规则分类（`intent-baseline.json`）

- 数据集：`prototype/eval-intent-data.js`，46 条中文表达（7 类意图 + generic，每类 4–6 条，含口语化/换词表达）。
- 初版基线：Top-1 83%（8 条因缺少同义词落回 generic）。
- 补充常见同义词后：Top-1 100%、Top-3 100%（该数据集由项目自建，用于回归；真实分布需后续用用户语料扩充）。
- 后续接 LLM 时可在同一数据集上对比命中率、JSON 合法率、时延与成本。

## 已知缺口

- 音频评估集缺少真实乐器/人声/混音样本与技法标注。
- 文本评估集由项目成员编写，存在过拟合风险；需要从真实用户测试 v0 收集匿名表达文本扩充。
- 尚未量化分析耗时/主线程阻塞；Phase 2/前端工程化阶段补性能基准。
