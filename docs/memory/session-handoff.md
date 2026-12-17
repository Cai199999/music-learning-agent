# 会话交接摘要（Session Handoff）

更新时间：2026-12-17
最新提交：`1bb9a4a` refactor: 删除曲式规划器界面并折叠乐段配器高级设置，新增竞品调研（本地提交，尚未推送）

## 当前状态
- Phase 0–4 已完成；Phase 5 数据采集与验证工具链全部就绪，真实用户实验待执行
- 顶部导航：从这里开始（原 AI 路线规划 + 灵感捕获；含新手 4 步引导与探索/即兴 4EX）/ 学习中心 / 课程中心 / 个人中心
- 学习中心初始为空状态“还没有学习计划”→跳转从这里开始；有计划后显示学习计划卡（预留规划 Agent 修改入口）+ 掌握度/下一步/复习测评/前后测/作品里程碑；课程中心保留系统路线/完整课程地图/教学片段库
- 扒谱已改为“听原声 → 用现有音源/音轨在音轨实验室复刻 → 对比”：原声保存为本地音频轨，复用钢琴卷帘/和弦/软音源/录音/时间轴；不再提供 AI 选项草稿/一键采用

## 推荐下一步
1. 规划 Agent：让 Agent 读取学习中心掌握度/复习/阶段测评与当前计划，输出只读修改建议并由用户确认更新 `state.planner.route` / `state.routes`
2. 可选：3–5 人小规模试点验证；把 `assessment.earTest` 听辨小测纳入学习报告与汇总；清理 09 计划文档过期条目

## 验证基线
- `npm test`、`npm run check` 通过；`e2e:learning`、`e2e_core_journey`、`e2e_smoke`、`e2e:transcription`、`e2e:planner_recording`、`e2e:llm_intent`、`e2e:skill_agent`、`e2e:song-form`、`e2e:dream-butterfly` 通过
- 需要本机音频模型断言的 E2E 用 `.venv/bin/python scripts/llm_server.py --port 5184 --bind 127.0.0.1` 启动服务

## 已知坑
- 扒谱练习隔离播放由 `TranscriptionPracticeModel.isolateProjectForPractice` 生成工程副本，不要直接改原工程 mix；旧 `transcription-model.js` 仅保留为分析实验模型
- 前后测只存 `state.learning.validationPapers.pretest/posttest`，不要混入 `quizResults`；同 participantId 多份导出按 `generatedAt` 取最新
