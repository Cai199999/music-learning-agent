# 音乐表达教学平台（调研 / 原型）

面向零基础用户的音乐表达教学平台：以“想表达的东西”为起点，AI 分析，生成学习规划，用户动手完成作品。严格不提供 AI 生成/合成音频。

## 现在有什么

- [项目简报](docs/memory/00_project_brief.md)
- [一页调研](docs/explainer.html)
- [从灵感到第一课原型](prototype/journey.html) — 捕获 → 分析 → 规划 → 上课
- [8 小节工作室](prototype/index.html) — 写 8 小节 + AI 诊断 + 报告
- [原型说明](prototype/README.md)

## 测试

```bash
node prototype/test-logic.js
node prototype/journey-test.js
```

## 边界

- 所有音乐决定由用户做；AI 只给只读建议。
- 不接生成式音频模型。
- 课程示例用 Web Audio 合成器 / 预置素材播放。
