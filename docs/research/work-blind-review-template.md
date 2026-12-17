# 作品盲评评分表模板（Phase 5 实验工具）

日期：2026-12-17
适用：`docs/research/learning-validation-plan.md` 中“作品质量”指标（3 名评审 × 4 维度 1–5 分）
配置与校验/汇总实现：`scripts/work-blind-review.js`（纯逻辑）、`scripts/aggregate-blind-reviews.js`（CLI）、`scripts/test-blind-review.js`
空白模板：[blind-review-scores-template.csv](blind-review-scores-template.csv)、[blind-review-work-key-template.csv](blind-review-work-key-template.csv)

## 1. 盲评原则

- **只按作品听感评分**：评分表只写盲评编号 `workId`（如 `W01`、`W02`），不写参与者编号、姓名、班级或任何可识别信息。
- **对照表单独保存**：`workId → participantId → 成品 WAV 文件名` 映射写在 `blind-review-work-key-template.csv`，只由研究负责人保存，不交给评审、不放进评分表。
- **独立评分**：3 名评审各自在安静环境用同一副耳机/监听设备听同一批 WAV，不讨论、不查看彼此评分；建议随机播放顺序。
- **先听再打分**：每个作品至少完整听 1 遍再评分；4 个维度全部填写整数 1–5 分，可附一句可行动评语（不超过 1–2 句，关注作品而非参与者）。
- **记录可追溯**：保留原始评分 CSV/JSON 与汇总输出；匿名化报告只发布 `workId` 级别的结果。

## 2. 评分维度与 1–5 分锚点

量表常量定义于 `scripts/work-blind-review.js` 的 `RUBRIC_CONFIG`，模板列顺序与配置一致；如调整维度/锚点，请同步更新该配置与本文档。

| 维度（字段） | 1 分 | 2 分 | 3 分 | 4 分 | 5 分 |
| --- | --- | --- | --- | --- | --- |
| 表达清晰（`expression_clarity`） | 几乎听不出想表达的情绪或画面，素材像随手拼凑 | 有零散想法，但前后不一致或多数乐句偏离主题 | 能听出基本情绪/主题，但部分乐句让人困惑 | 主题或情绪清晰，大部分乐句都服务于表达 | 表达明确统一，听完能准确说出想传达的感受与画面 |
| 结构完整（`structure_completeness`） | 只有零碎片段，听不出起止或乐段关系 | 有开头但缺少展开与收束，结构感弱 | 能分出至少两个乐段或重复关系，但对比/过渡生硬 | 段落层次清楚，有进入、对比和回来 | 结构完整且有清晰的铺垫、对比与收束 |
| 听感平衡（`balance_listening`） | 明显削波、刺耳或低频遮蔽严重，几乎听不清主要内容 | 多轨严重打架或音量失衡，主次不分 | 基本可听，但某频段或某轨偏吵/偏弱 | 各轨音量与频段大体平衡，主要元素清楚 | 平衡自然，空间与动态协调，久听不疲劳 |
| 完成度（`completion`） | 只有草稿/未导出，或关键段落缺失 | 有导出但缺少关键元素（歌词/伴奏/收尾等） | 基本完整，但仍有明显未处理的细节 | 旋律/歌词/伴奏/混音等主要环节完成，少量瑕疵不影响听感 | 从词曲、编曲到混音母带导出均完整，可直接展示 |

## 3. 记录格式

### 3.1 CSV 评分表（推荐）

生成空白模板：

```bash
node scripts/aggregate-blind-reviews.js --template docs/research
# 或 npm run aggregate:reviews -- --template <输出目录>
```

列定义：

```text
workId,reviewerId,expression_clarity,structure_completeness,balance_listening,completion,comment,reviewedAt
```

示例行（评审填写，1 人 1 作品 1 行）：

```csv
W01,R1,4,4,3,5,"情绪清楚，副歌进入有层次",2026-12-17T10:00:00Z
W01,R2,5,4,4,4,"结构完整，低频略重",2026-12-17T10:08:00Z
```

- 必需列：`workId`、`reviewerId` 与 4 个维度字段；分值为 1–5 整数。
- 可选列：`comment`（可留空，包含逗号/换行时用双引号包裹）、`reviewedAt`（ISO 时间，可留空）。
- 同一 `workId + reviewerId` 重复行会被拒绝；评分表出现 `participantId` / 姓名 / 邮箱 / 电话等列会给出 `possible_unblinded_field` 警告。

### 3.2 JSON 评分表（可选）

```json
{
  "reviews": [
    {
      "workId": "W01",
      "reviewerId": "R1",
      "expression_clarity": 4,
      "structure_completeness": 4,
      "balance_listening": 3,
      "completion": 5,
      "comment": "情绪清楚，副歌进入有层次",
      "reviewedAt": "2026-12-17T10:00:00Z"
    }
  ]
}
```

也接受直接数组 `[{...}]`。

### 3.3 盲评编号对照表（研究负责人保存）

模板：`docs/research/blind-review-work-key-template.csv`

```text
workId,participantId,wavFileName,exportedAt,notes
W01,U01,music-learning-final-U01.wav,2026-12-17T09:00:00Z,导出成品 WAV
```

不要把该文件与评分表一起发给评审。

## 4. 汇总与输出

```bash
# 汇总评分表到指定目录
node scripts/aggregate-blind-reviews.js scores.csv --out reports/
# 或
npm run aggregate:reviews -- scores.csv --out reports/
# 直接输出 JSON / 严格模式（存在被拒绝记录或解析错误时退出码 2）
node scripts/aggregate-blind-reviews.js scores.csv scores.json --format json --strict
```

`--out` 写出三份文件：

- `blind-review-summary.json`：结构化结果（含 `inputs`、`summary`、`works`、`dataQuality`）。
- `blind-review-summary.md`：中文可读报告（总体/维度均值、各作品评分、评语、警告与局限）。
- `blind-review-summary.csv`：每个作品一行（维度均值、总均分、评审极差、评审间标准差），可用 `workId` 与研究负责人的对照表连接后做探索性相关分析。

汇总口径：

- 每个评审的作品总均分 = 4 个维度得分的算术平均（1–5 分）；每个作品总均分 = 该作品各评审总均分的平均；总体均分 = 各作品总均分的平均（作品等权）。
- 维度均值先按作品求平均，再跨作品平均；`reviewerRange` 与 `reviewerSpreadSd` 描述同一作品不同评审之间的差异。
- 少于建议的 3 位评审会给出 `fewer_than_recommended_reviewers` 警告并正常汇总；非法分数、缺失编号、重复评审、非法时间会拒绝该条记录并在 `dataQuality.errors` 说明原因。
- 与平台指标（掌握度/前后测/测评）的相关性只能作为小样本探索性分析，不能据此下因果结论；注意样本量与多重比较。

## 5. 推荐执行清单

1. 收集参与者成品 WAV → 只保留音频文件，按 `W01`… 重命名或另存副本。
2. 研究负责人填写 `blind-review-work-key-template.csv` 并存档。
3. 3 名评审各自填写 `blind-review-scores-template.csv`（可每人一份 CSV，最后统一汇总；汇总时请确保 `reviewerId` 不同）。
4. 运行 `npm run aggregate:reviews -- <评分文件...> --out reports/`，检查 `dataQuality.warnings/errors`。
5. 将汇总结果与方法写入 `learning-validation-report-v1.md`（含评审人数、缺失/拒绝记录与局限说明）。
