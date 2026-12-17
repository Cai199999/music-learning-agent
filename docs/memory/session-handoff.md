# 会话交接摘要（Session Handoff）

更新时间：2026-12-17
最新提交：`a8889f1` feat: 扒谱改为复用音轨实验室的听原声→用音源复刻→对比练习（本地提交，尚未推送）

## 当前状态
- Phase 0–4 已完成；Phase 5 数据采集与验证工具链全部就绪，真实用户实验待执行
- 扒谱已改为“听原声 → 用现有音源/音轨在音轨实验室复刻 → 对比”：不再提供 AI 选项草稿/一键采用；原声保存为本地音频轨，复用钢琴卷帘/和弦/软音源/录音/时间轴
- 顶部导航顺序：从这里开始（原 AI 路线规划 + 灵感捕获）/ 学习中心 / 课程中心 / 个人中心；学习中心初始为空状态“还没有学习计划”→跳转从这里开始；有计划后显示学习计划卡（预留规划 Agent 修改入口）+ 掌握度/下一步/复习测评/前后测/作品里程碑；课程中心保留全部非定制化内容

## 推荐下一步
1. 先做 3–5 人小规模试点：前测 → 4–6 周路径 → 后测/盲评，按汇总报告定位卡点，再决定迭代方向（不要继续盲目堆功能）
2. 试点前小修：把 `state.assessment.earTest` 听辨小测纳入学习报告与汇总脚本；清理 `docs/theory/09_systematic_learning_plan.md` 中重复/过期的“仍待继续”与 Phase 0 旧计数；补验证报告骨架/去标识化 manifest 模板
3. 可选：64 小节长曲真实音频轨（300 秒）E2E、长曲歌词句数上限评估

## 验证基线
- `npm test`、`npm run check` 通过；`e2e:learning` 通过；`aggregate:learning` 与 `aggregate:reviews` CLI 可用
- 需要本机音频模型断言的 E2E 用 `.venv/bin/python scripts/llm_server.py --port 5184 --bind 127.0.0.1` 启动服务

## 已知坑
- 扒谱练习隔离播放由 `TranscriptionPracticeModel.isolateProjectForPractice` 生成工程副本，不要直接改原工程 mix；旧 `transcription-model.js` 仅保留为分析实验模型
- 前后测只存 `state.learning.validationPapers.pretest/posttest`，不要混入 `quizResults`；逐题解析两卷都交卷才显示
- 同 participantId 多份导出按 `generatedAt` 取最新；盲评评分表只用 `workId`，编号对照表仅研究负责人保存
