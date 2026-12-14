# 音乐表达教学平台（调研 / 原型）

面向零基础用户的音乐表达教学平台：以“想表达的东西”为起点，AI 分析，生成学习规划，用户动手完成作品。严格不提供 AI 生成/合成音频。

## 主入口

**[学习中心](prototype/center.html)** — 6 个创作阶段、23 节课；灵感捕获是其中的一个功能，生成路线后自动跳到课程播放器。

## 现在有什么

- [项目简报](docs/memory/00_project_brief.md)
- [一页调研](docs/explainer.html)
- [学习中心（主入口）](prototype/center.html) — 完整课程地图 + 灵感捕获 + 路线规划
- [课程播放器](prototype/journey.html) — 执行个性化路线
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
