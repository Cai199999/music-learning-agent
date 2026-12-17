# 会话交接摘要（Session Handoff）

更新时间：2026-12-17
最新提交：`style: 原声轨时间轴补齐竖线播放头并与下方对齐`（已推送 origin/master）

## 当前状态
- Phase 0–5 完成；导航为 从这里开始 / 学习中心 / 课程中心 / 个人中心
- 学习中心初始空态→从这里开始；确认后才有学习计划卡；扒谱=听原声+音轨实验室复刻+原声对比，不提供 AI 扒谱草稿
- 从这里开始未规划前无扒谱入口；上传/录制/示例原声分析时立即写入 IndexedDB（`planner.audioBlobKey`，路线 `route.audio.blobKey`），进入/刷新学习页自动恢复为工程独立原声轨 `referenceAudio`（`audio_track_imported` context=`planner_audio`）；旧 `原声参考 ·` 音频轨自动迁移
- 学习页上方“原声轨”复制下方时间轴结构（标尺+竖线播放头+只读波形泳道，与下方对齐，不进入混音/导出，位于自定义音轨标题之前）；下方“我的自定义音轨”时间轴只含用户 audioTracks 与软音源轨；学习页解释长文加 `.explain-note` 并隐藏；8 小节格子组件已删除（结构编辑走“编辑旋律”/“乐段与配器”）

## 推荐下一步
1. 规划 Agent：读取学习中心掌握度/复习/阶段测评与当前计划，输出只读修改建议并经用户确认更新规划
2. 可选：3–5 人小规模试点；把 `assessment.earTest` 纳入学习报告与汇总

## 验证基线
- `npm test`、`npm run check` 通过；`e2e_smoke`、`e2e_learning_path`、`e2e_core_journey`、`e2e_transcription`、`e2e_planner_recording`、`e2e_skill_agent`、`e2e_dream_butterfly_work` 通过（`e2e_song_form_work` 已随曲式规划器删除）
- 本机音频模型断言类 E2E 用 `.venv/bin/python scripts/llm_server.py --port 5184 --bind 127.0.0.1`

## 已知坑
- 扒谱对比播放由 `isolation` 生成工程副本，不要改原工程 mix；旧 `transcription-model.js` 仅保留分析实验
- 乐段轨道开关包含自动导入音频轨（`section.instruments` 基础 4 轨 + 音频轨），相关 E2E 需按实际工程轨道数断言
- 前后测只存 `state.learning.validationPapers.pretest/posttest`，不混入 `quizResults`
