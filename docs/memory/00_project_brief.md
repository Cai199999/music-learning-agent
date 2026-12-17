# 00 · 项目简报（Project Brief）

> 创建日期：2026-12-14
> 状态：调研 / 原型阶段（未完善平台）
>
> **第一版正式定位（2026-12-16，v1.0）**：
> - **总定位**：**面向零基础音乐创作的音乐灵感捕获器和学习平台（类似多邻国）**。详见 `docs/theory/06_platform_positioning_v1.md`。
> - **两大核心支柱**：① **音乐灵感捕获器**：零门槛捕获一句话/画面/情绪、哼唱/短录音、参考音频、真实歌曲案例与每日提示，再转成今天就能做的 8 小节练习或学习路线，并用灵感库沉淀；② **多邻国式学习平台**：技能树/关卡、每日 5–10 分钟小练习、连续学习（streak）、即时反馈、可重试、进度可视化与里程碑。
> - **核心练习场**：**8 小节实验室**贯穿词曲 → 编曲 → 录音 → 混音 → 母带五个阶段，一次只改一个变量，循环试听 + 版本 A/B 对比。
> - **AI 路线规划**：保留为“把一次灵感翻译成个性化学习路径”的功能，不是平台总定义；AI 只读分析/建议/编排，不生成音频、不写音符、不替用户改参数。
> - 历史过渡定位（2026-12-14：学习中心=系统学习平台 + AI 路线规划功能）已被本版取代；早期 `center.html` / `journey.html` / `index.html` 仍为概念原型，后续按 v1.0 收拢。

## 1. 项目名称与目标

- **暂定名**：Music Learning（中文名待定；推荐对外短称：音乐灵感捕获与学习平台）
- **平台目标**：先帮零基础用户捕获音乐灵感，再用像多邻国一样的小步闯关、即时反馈与每日坚持，带用户从一句话/哼唱/画面走到属于自己的 8 小节作品，并理解词曲 → 编曲 → 录音 → 混音 → 母带的基本流程。
- **灵感捕获器目标**：不评判、不丢灵感；捕获（文本/哼唱/录音/上传/参考/案例/每日提示）→ 只读分析候选与技法 → 一键转成学习路线或 8 小节练习 → 存入灵感库可继续/对比。
- **学习平台目标**：每日目标/连续学习/关卡地图/即时检查反馈/可重试/版本对比；游戏化服务于坚持，不做焦虑式断签惩罚、排行榜内卷或单一分数贴标签。
- **AI 路线规划功能目标**：帮用户把**情感、想说的话、想讲的事**变成个性化路线；调用学习平台课程/能力数据，不另造课程。
- **一句话定位**：**面向零基础音乐创作的音乐灵感捕获器 + 类似多邻国的学习平台**；8 小节实验室是核心练习场，AI 路线规划是其中的向导功能；AI 只做分析、建议、路线编排与检查，不生成音频、不替用户创作。
- **核心主张**：
  1. **先捕获，后系统；先声音，后符号**：第一入口先抓住灵感，不要求先学乐理或先选课；
  2. **像多邻国一样小步坚持**：每关 5–10 分钟、一次只改一个变量，连续学习与即时反馈带来进步感；
  3. **教表达，不教软件**：先问“你想表达什么、想让谁听到”，再调用对应课程与练习；
  4. **AI 只教不做**：不生成音频、不自动编曲、不替用户落笔；只做诊断、解释、可视化建议与练习编排；
  5. 所有创作动作由用户完成：写音符、选和弦、编配器、调参数、做混音与母带判断；
  6. 课程与练习强交互、即时反馈，而不是“看视频”；
  7. 8 小节快速迭代，可迁移到完整歌曲与外部 DAW，不绑定某一家 DAW（Ableton / FL Studio / Cubase / Studio One / Logic 都能对接）。

**核心命题（属于 AI 路线规划功能）**：音乐是表达的语言。速度、调式、和声、节奏、音色、动态、空间、结构，都是可以学习的“表达词汇”。路线规划的职责，是把“我有个感觉 / 我想说一句话 / 我想讲一件事”翻译成“我该学哪些课、按什么顺序学”。

### 1.1 AI 的角色与边界（核心设计）

**一句话：AI 是表达教练、裁判、可视化层，不是创作者。**

| 允许 | 禁止 |
|---|---|
| 分析用户工程（MIDI、音频、轨道、效果器参数） | 生成音频文件或歌曲 |
| 指出表达问题：织体太满、节奏太急、终止太圆满、音色太冷 | 自动写 MIDI、自动编曲、自动配器 |
| 指出技术问题：跑调、节奏偏差、和弦冲突、低频浑浊 | 自动混音、自动母带、一键成曲 |
| 分析“你想表达的”和“实际听到的”差在哪 | 替用户判断“你应该有什么感受” |
| 用钢琴卷帘/频谱/时间线/情绪曲线高亮 | 把候选方案直接写入用户工程 |
| 给出 2–3 个表达方案，并解释取舍 | 用生成式音频模型（Suno/Udio/MusicGen 等） |
| 苏格拉底式提问、提示阶梯、复盘 | 用 AI 即时生成“示范曲” |
| 编排练习、调整难度、推荐参考曲 | 替用户做创作决策 |
| 播放课程预置示例（采样/合成器） | 把示例包装成“你的作品” |

**AI 不做情感裁判**：情绪感受是主观的。AI 只指出可观察的音乐特征，并问“这是你想表达的吗”，不替用户定义“正确情绪”。

**交互契约**：AI 只返回 `CoachResponse`，包含 `diagnosis`、`highlight`、`options`、`question`、`next_step`；前端把它渲染成只读图层。用户必须自己落笔，AI 不能调用 `writeMidi` / `renderAudio` / `applySuggestion`。

**提示强度**（用户可选）：
1. 提问：只问“你觉得第 5 小节为什么紧？”
2. 方向：指出“低频和贝斯打架”
3. 选项：给 2–3 个和弦/节奏候选，用户自己画
4. 视觉 ghost：在钢琴卷帘上显示半透明候选，用户拖动后才成为音符

### 1.2 产品面与职责边界

**学习中心（平台面）**
- 职责：课程目录、能力图谱、课节内容、练习、评估、进度。
- 不负责：替用户完成一首歌；不负责情感表达路线。
- 用户：想系统学的人；AI 路线规划功能。
- 对外能力（给路线规划调用）：
  - `getSkillGraph()`
  - `searchLessons({ skill, style, level })`
  - `getLesson(id)`
  - `getPrerequisites(id)`
  - `getAssessment(id)`
  - `getProgress(userId)`

**AI 路线规划（功能面）**
- 职责：捕获情感/想说的话 → 分析 → 调用学习中心的数据 → 生成 `RouteSpec` + `ProjectBrief` → 交给课程播放器。
- 目标：情感表达 + 创作一首歌。
- 不负责：生产课程内容；维护能力图谱；替代学习中心。
- 输出：
  - `RouteSpec`：阶段、`LessonInstance`、风格表达参数、任务、rubric。
  - `ProjectBrief`：歌曲概念、情绪弧线、风格、参考曲、里程碑。

**共享层**
- `Course` / `Stage` / `Lesson` / `Skill` / `Exercise` / `Assessment` / `Progress`。
- 课程播放器执行 `LessonInstance`，写回进度。

**当前阶段**
- 所有页面都是概念原型；`center.html` 目前混合了“系统学习”和“路线规划”两种职责。
- 先确认这条路线：平台面与功能面怎么分、接口怎么定、原型保留哪些。
- 确认后再完善 UI、数据、课程内容和互动练习。

## 2. 目标用户

| 用户 | 痛点 | 平台价值 |
|---|---|---|
| 有想说的话 / 想讲的事的人 | 有表达欲，但不会用音乐说 | 从意图出发，先做 8 小节，再按需学 |
| 16–35 岁纯小白 / 学生 | DAW 界面劝退、术语看不懂、不知道从哪开始 | 引导式路径 + 浏览器沙盒，先做出 8 小节，再做出整首 |
| 自媒体 / 短视频创作者 | 需要原创 BGM，但不会编曲 | 项目制课程，产出可商用原创曲 |
| 业余乐器玩家 | 会弹但不会编、不会混 | 和声/配器/混音模块补短板 |
| 音乐老师 / 培训机构 | 缺可布置、可追踪的互动练习 | 班级模式、进度统计、作业批改 |
| 反感 AI 音乐的人 | 不想用 Suno/Udio 式“一键成曲” | “AI 只教不做”，强调手艺与理解 |

## 3. 市场调研结论（2026-12）

### 3.1 结论先行

**类似平台存在，而且不少；但“中文 + 强交互 + 从表达意图出发 + AI 只教不做”这个交集仍然空缺。**

- 海外已经出现高度贴合的产品：**Ableton Learn**（2026-07 上线，免费、浏览器、零 AI、面向绝对新手）。
- 但 Ableton Learn 是英文优先、围绕 Ableton 生态、目前仍是 preview，课程以基础为主。
- 中文市场主要是**视频课平台**（哎呀音乐、幕后圈、音乐人网、学堂在线等），交互性弱、体系碎片化。
- 中文交互式产品集中在**乐理/视唱练耳**（Musicca、Music Workbook、声艺通），不教完整“做歌”流程。
- 因此差异化空间在：**表达意图教学法 + 中文本地化 + DAW 无关 + AI 只教不做**。

### 3.2 竞品地图

| 产品 | 类型 | 语言 | 交互性 | 是否 AI 生成音频 | 备注 |
|---|---|---|---|---|---|
| **Ableton Learn** (learn.ableton.com) | 浏览器互动课程 + Playground | 英文为主 | ★★★★★ | 否，明确反“prompt 出歌” | 2026-07 上线，免费，preview；最直接竞品 |
| **Ableton Learning Music** | 浏览器互动教程 | 19 种语言，含中文 | ★★★★★ | 否 | 2017 上线；节奏/旋律/和弦/曲式基础，可导出 Live Set |
| **Ableton Learning Synths** | 浏览器互动合成器教程 | 多语言（含中文？以站点为准） | ★★★★★ | 否 | 2019 上线；振荡器/滤波器/包络/LFO |
| **Audible Genius · Building Blocks** | 浏览器互动课程（钢琴卷帘） | 英文 | ★★★★★ | 否 | 订阅 $14.99/月或买断；约 182 视频/179 挑战；偏耳训与作曲，DAW 功能较浅 |
| **Audible Genius · Syntorial** | 合成器听辨训练 | 英文 | ★★★★★ | 否 | 学减法合成与音色设计的经典工具 |
| **Hooktheory / Hookpad** | 乐理分析 + 写歌工具 | 英文 | ★★★★☆ | 部分（Aria 为 AI 写歌助手，可选） | 8 万+ 歌曲分析；适合学和声进行；核心不是“教 DAW” |
| **SoundGym / ToneGym** | 游戏化听感训练 | 英文 | ★★★★★ | 否 | 混音耳训（EQ/压缩/空间）与音高/和弦训练 |
| **Melodics** | 互动演奏训练 App | 英文 | ★★★★★ | 否 | 2000+ 课，教键盘/打击垫/鼓，不是完整制作流程 |
| **Chrome Music Lab** | 免费互动实验 | 多语言 | ★★★★★ | 否 | Song Maker 等；偏启蒙、课堂，不系统 |
| **Musicca** | 免费乐理练习 | 约 20 种语言，含简繁中文 | ★★★★★ | 否 | 月活数百万；乐理/视唱/虚拟乐器，但不教编曲制作 |
| **Coursera / Berklee** | 视频课 + 作业 | 多语言字幕 | ★★☆☆☆ | 否 | 体系完整、权威，但被动学习 |
| **Point Blank / Sonic Academy / Skillshare** | 视频课 | 英文 | ★★☆☆☆ | 否 | 制作向，质量参差 |
| **哎呀音乐** | 中文视频课平台 | 中文 | ★★☆☆☆ | 部分课程涉及 AI 工具 | 编曲/乐器/乐理课多，名师导向，价格 ¥799–¥6800 |
| **幕后圈课堂 / 音乐人网 / 乐球网** | 中文视频课 | 中文 | ★★☆☆☆ | 视课程而定 | 编曲、混音、母带体系课 |
| **学堂在线（西安音乐学院《电子音乐制作》）** | 中文 MOOC | 中文 | ★★☆☆☆ | 否 | 高校课程，系统但仍是视频 |
| **openDAW** | 开源网页 DAW | 多语言 | 工具而非课程 | **明确不生成音乐** | 2.5k stars，AGPL，教育导向；可作技术参考/合作对象 |
| **Two Moons** | 开源互动乐理学习平台 | 中英 | ★★★★☆ | 含 AI 助手（非音频生成） | 243 stars，GPL-3.0；钢琴/和弦/钢琴卷帘/五线谱/练习 |
| **Music Workbook** | 开源中文乐理练习册 | 中文 | ★★★★☆ | 否 | MIT；32 个专题，教程+练习，本地存储 |
| **Suno / Udio / Moises** | AI 生成/处理 | 多语言 | ★☆☆☆☆ | 是 | 与本项目理念相反，可作为“反面参照” |

### 3.3 机会点（Gap）

1. **教表达，而不是教软件**：多数平台教“怎么操作”，很少教“怎么让听众感受到”。
2. **中文 + 交互式表达课**：中文市场几乎只有视频课；Ableton Learn 尚未中文化。
3. **DAW 无关**：多数互动产品绑定自家生态；中国用户大量使用 FL Studio / Cubase / Studio One。
4. **完整链路**：现有互动产品大多只覆盖乐理、耳训或单点技能，缺少“从一种感受到一首作品”的项目制路径。
5. **AI 只教不做的品牌心智**：在 AI 一键成曲泛滥的 2026 年，“AI 当教练、你当作者”本身就是差异化。
6. **课堂/机构场景**：可布置、可追踪、可评分的中文互动课程稀缺。

### 3.4 风险

- Ableton Learn 若快速中文化并开放更多课程，会正面挤压。
- 音乐版权：示例曲、采样、伴奏必须使用可商用/CC0/自制素材。
- 浏览器音频性能与延迟；移动端体验受限。
- 课程研发成本高：需要真正懂制作的教学设计，而不只是把视频搬上线。
- 情感教学容易滑向“鸡汤”或“音乐治疗”，需要明确边界：教表达手段，不做心理治疗。
- 用户付费意愿：需要证明“学完能做出作品”，否则易被免费视频替代。

## 4. 开源参考（GitHub）

| 项目 | Stars | License | 可借鉴点 |
|---|---:|---|---|
| [andremichelle/openDAW](https://github.com/andremichelle/openDAW) | 2.5k | AGPL-3.0 | 网页 DAW 架构、音频引擎、教育定位、明确的“不生成音乐”AI 政策 |
| [terryds/learning-music-production-with-strudel](https://github.com/terryds/learning-music-production-with-strudel) | 374 | 未标注 | 用 Strudel 在浏览器教零基础做 Beat 的课程结构 |
| [moayuisuda/two-moons](https://github.com/moayuisuda/two-moons) | 243 | GPL-3.0 | 钢琴、和弦编辑器、钢琴卷帘、五线谱、练习模块的前端实现 |
| [glenzli/music-workbook](https://github.com/glenzli/music-workbook) | 4 | MIT | 中文乐理练习册的题型设计、教程+练习双模式 |
| [mathsmatics/music-theory-room](https://github.com/mathsmatics/music-theory-room) | 0 | PolyForm NC | 离线乐理练习的 40 种题型组织方式 |
| [artiphishle/daw](https://github.com/artiphishle/daw) | 6 | MIT | 带 eLearning 愿景的 Web DAW 雏形（Tone.js + React） |
| [Tonejs/Tone.js](https://github.com/Tonejs/Tone.js) | 15k | MIT | 浏览器音频合成/调度基础设施 |
| [tidalcycles/strudel](https://github.com/tidalcycles/strudel) | 3k | AGPL-3.0 | 浏览器 live coding / 模式音乐引擎（已迁至 Codeberg） |
| [Chrome Music Lab](https://musiclab.chromeexperiments.com/) | — | 开源代码可查 | Song Maker 等极简创作交互 |

> 结论：**不建议从零造 DAW 引擎**。优先基于 Tone.js / Web Audio 做“教学沙盒”，复杂音频能力可参考 openDAW 的架构，但注意 AGPL 传染性。

## 5. 产品功能模块（建议）

### 5.0 教学范式：表达意图先行 → 按需学习 → 表达完成

**顺序不能反**：不是“先学音乐，再用音乐表达”，而是“先有想表达的东西，想表达，遇到不会，才去学”。

**三层逻辑**：
1. **第一导向：表达意图**。它可以是一种情绪、一句想说的话、一个想讲的故事、一个画面、一段关系。平台先问“你想表达什么”，不先问“你想学什么软件”。
2. **学习：为了能表达**。学习由表达卡点触发，只学当下最需要的那个手段。
3. **最终：表达**。每节课的产出是一段能传达意图的作品，不是一份知识清单。

**表达意图的四种入口**：

| 入口 | 用户可能说的话 | 音乐上先关注 |
|---|---|---|
| 情绪 / 感受 | “我最近很空” | 速度、调式、织体、空间 |
| 想说的话 | “我想对他说对不起” | 语气、旋律下行、留白、音色 |
| 想讲的事 | “夏天结束的那天” | 结构、段落、动机重复、配器 |
| 画面 / 意象 | “凌晨的霓虹” | 音色、低频脉冲、混响、稀疏度 |

**表达驱动学习闭环**：

1. **起点**：用情绪卡、句子卡、故事卡、参考曲，帮用户说清“我想表达什么、想让谁听到、想让他感受到/明白什么”。
2. **意图**：这段音乐的重点是什么？情绪怎么走？哪一句话/哪一个画面必须被听见？
3. **尝试**：用户先用现有能力做 8 小节草稿，不完美也行。
4. **卡点**：AI 诊断“想表达的”和“实际听到的”差在哪。
5. **微学习**：只学解决这个卡点的 3–5 分钟互动课。
6. **再表达**：立刻把新手段用回自己的草稿。
7. **完成/分享**：作品 + 一句创作说明，进入作品集。

**课程结构：技能地图，不是线性章节**
- 每个微课按“表达功能”打标签：让它更孤独、让这句话更有分量、让这个故事更完整、让这个画面更近。
- 用户从任意入口进入；AI 推荐一条最短表达路径，但用户可以改。
- 先给“最小可用表达”，再逐步加词汇；不要求先学完乐理。
- 同一手段会在不同表达任务里复现，形成迁移，而不是背定义。

**表达主题库**：
- 情绪：孤独、希望、紧张、温柔、愤怒、怀念、自由、荒诞、释然、心动。
- 想说的话：对不起、我还在、别走、我受够了、谢谢你、好久不见。
- 想讲的事：夏天结束、凌晨回家、第一次离家、和一个人告别、一座城市的变化。
- 画面/意象：雨、旧照片、河、霓虹、空房间、末班车。

**表达意图 → 音乐语汇映射**：

| 想表达 | 常用手段 | 常见误区 |
|---|---|---|
| 孤独 | 慢速、稀疏织体、窄音域、留白、大混响、小调或多利亚 | 音符太多，听起来只是安静的热闹 |
| 希望 | 上行旋律、大调、明亮音色、逐层加入、IV–I 终止 | 过早给满，副歌失去抬升 |
| 紧张 | 不协和音程、固定音型、切分、加速、低频持续、突然静音 | 全程都满，听众很快疲劳 |
| 温柔 | 中慢速、级进旋律、温暖音色、柔和起音、少打击 | 混响过多，声音变糊 |
| 愤怒 | 强力度、失真、密集鼓、低音重复、突然对比 | 只有响度，没有结构 |
| 怀念 | 大小调交替、复古音色、摇摆、旋律重复、留白 | 符号堆砌，变成套路 |
| 自由 | 宽音域、开放和声、不规则节奏、空间感 | 缺少锚点，听起来散 |
| 荒诞 | 错位节奏、非常规配器、音高滑移、拼贴 | 变成无序，而不是有意为之 |

**想说的话 / 想讲的事 → 音乐处理**：

| 想表达的内容 | 可以先试的音乐处理 |
|---|---|
| “对不起” | 慢速、下行旋律、柔和音色、句尾留白 |
| “我受够了” | 短促动机、重复、失真、突然停顿 |
| “我还在” | 低音持续、逐渐加入层次、结尾不解决 |
| 夏天结束 | 主歌克制、副歌抬升、尾奏留白 |
| 凌晨回家 | 低频脉冲、宽混响、稀疏高音 |
| 告别 | 动机先出现、再变形、最后只留一个音 |

**评估标准**（不做“标准答案”）：
- 表达意图清晰：想说什么、想让谁听到？
- 手段一致：音乐选择是否支撑这个意图？
- 对比与变化：有没有紧张/释放、疏/密、明/暗？
- 个人声音：有没有属于自己的选择？
- 完成度：听起来是否像一个完整的表达？

AI 可以指出证据、提问、给实验建议；最终判断交给用户、同伴和老师。

### 5.1 表达语汇与工具（技术模块）

技术模块是表达工具箱，不是课程目的。每个模块都要回到一个表达任务；学到哪一项，由当前卡点决定，不按顺序强制。

1. **听见音乐**：节拍、速度、音高、音色、动态；先学会说“我听到了什么”。
2. **乐理地基**：音程、大小调、五声音阶、和弦色彩；知道哪种颜色对应哪种情绪。
3. **节奏与鼓组**：4/4、backbeat、hi-hat 律动、swing、fill；用律动表达推进、犹豫、松弛。
4. **和弦与和声**：I–V–vi–IV、ii–V–I、转位、借用和弦；用紧张与释放讲故事。
5. **旋律写作**：动机、重复、模进、问答句、hook；让旋律像说话一样有语气。
6. **贝斯与低频**：根音、律动、与底鼓的关系；给音乐重量和稳定感。
7. **音色设计**：减法合成、采样器、包络、滤波、LFO；用冷暖、明暗、粗糙/柔滑表达质感。
8. **编曲与结构**：Intro–Verse–Pre–Chorus–Bridge–Outro；用疏密、层次、留白控制情绪曲线。
9. **录音与编辑**：话筒、声卡、监听、latency、comping；保留真实感和亲密感。
10. **混音**：增益分级、声像、EQ、压缩、混响/延迟；决定听众先听到什么、感受到多近。
11. **母带与响度**：LUFS、limiter、动态范围；让作品在不同设备上保持同样的情绪力度。
12. **发行与版权**：平台分发、ISRC、采样授权、封面与元数据；让表达抵达听众。

### 5.2 交互能力

- 虚拟钢琴 / MIDI 键盘输入（Web MIDI）
- 步进音序器 + 钢琴卷帘 + 鼓机
- 多轨编排与简易混音台（音量/声像/静音/独奏）
- 实时判定：音高、时值、和弦、节奏准确度
- 情绪曲线：张力、能量、密度随时间的走势
- 参数实验室：速度、调式、音色、空间 A/B 对比
- 参考曲拆解：标注“哪一秒、哪个手段、造成什么感受”
- 课程关卡：听辨 → 拆解 → 改写 → 自由创作
- 作品保存 / 导出 MIDI / 导出音频（用户自己做的，不是 AI 生成）
- 创作说明与作品集：记录“我想表达什么”
- 学习统计、连续学习、错题复习

### 5.3 教学模式

- **表达引导**：先问“你想表达什么、想让谁听到”，再选音乐手段
- **实验模式**：一次只改一个参数，听表达怎么变
- **评估模式**：对比“意图”和“听感”，找差距
- **跟做模式**：高亮下一步、限制可选操作，降低认知负荷
- **纠错模式**：指出“第 3 拍早了 40ms”“这个音不在调内”
- **项目模式**：每章产出一个 8/16/32 小节情绪小品，最终拼成完整曲
- **课堂模式**：教师布置作业、查看班级进度

### 5.4 课程体系 v2：基础地图 + 风格表达 + 作品实战

现有 6 阶段、23 节、约 2h50 的课程，定位是“概念启蒙 + 流程覆盖”。它能让用户做出 8 小节草稿，但不足以独立完成一首 3 分钟流行歌。不能把 7 个缺口简单塞进线性课表，否则会变成 8–10 小时，完课率会崩。

**分成四层：**

| 层 | 内容 | 时长 | 作用 |
|---|---|---|---|
| 基础地图 | 现有 6 阶段 23 节 | 约 2h50 | 建立概念与全流程认知 |
| 风格表达包 | 每个风格 6–8 节（城市流行、氛围电子、R&B、说唱、摇滚、民谣、影视配乐） | 1.5–2h/包 | 学“这个风格怎么表达” |
| 作品实战 | 3–5 版迭代 + 反馈 | 3–5h | 真正做完一首歌 |
| 工具轨道 | DAW 实操（Ableton / FL / Cubase / Studio One） | 1–2h/软件 | 把想法落地 |

**7 个缺口的归属：**

| 缺口 | 放在哪 | 最小课节 |
|---|---|---|
| 歌词写作 | 风格表达包 + 作品实战 | 主题/叙事；押韵/语气；hook/副歌记忆点；改词 |
| 人声旋律与演唱 | 风格表达包 + 录音模块 | 音区/呼吸；咬字/情绪；录音/comping |
| DAW 实操 | 工具轨道 | 工程/轨道；MIDI/自动化；音频剪辑/修音；总线/导出 |
| 流行曲式深度 | 基础地图扩展 + 作品实战 | Verse/Pre/Chorus；Bridge/Outro/Hook 重复；3 分钟能量图 |
| 编曲实战 | 风格表达包 + 作品实战 | 参考曲拆解；三层法/频率空间；同一段改 3 版 |
| 混音母带深度 | 工具轨道 + 作品实战 | 增益/声场/总线；EQ/压缩；空间/自动化；参考/响度/限制器 |
| 反馈迭代 | 作品实战工作流 | 写 v1；找人听；改 v2/v3；版本对比 |

**关键：反馈迭代不是一节课，是工作流。** 用户不是“学完再创作”，而是“写 v1 → 收反馈 → 改 v2 → 再听 → 定稿”。AI 在每个版本给 rubric 和具体修改点，但不改文件。

### 5.5 课程级表达规格（StyleExpressionSpec）

AI 不能只输出“第 1 课：小调不是悲伤”。它要输出一个 **CourseSpec**，把每节课实例化成“风格 + 表达目标 + 参数 + 任务 + 评估”。

```json
{
  "target": "3 分钟 city pop，表达下班后的失落与释然",
  "style": "city-pop",
  "lessons": [
    {
      "template": "minor-color",
      "styleVariant": "city-pop-night",
      "expressionGoal": "用大七和弦和副属和弦做出'夜色但不悲'",
      "parameters": {
        "tempo": "96–108 BPM",
        "harmony": ["maj7", "secondary dominant"],
        "instrumentation": ["electric piano", "slap bass", "chorus guitar"],
        "vocal": "soft chest voice, doubled chorus",
        "lyrics": ["城市", "夜", "下班", "没说出口的话"]
      },
      "task": "写 8 小节 verse + 8 小节 chorus",
      "reference": ["城市流行参考曲 A", "城市流行参考曲 B"],
      "rubric": ["意图清晰", "风格一致", "副歌抬升", "个人声音"]
    }
  ]
}
```

每节课的 `StyleExpressionSpec` 至少包含：

- 表达目标：让听众感到什么。
- 风格参数：速度、律动、和声、配器、音色、人声、歌词主题、制作质感。
- 参考曲：2–3 首，标明“听哪一段、听什么”。
- 任务：一段可交付的音乐/文字。
- 评估：4–5 条 rubric，AI 只给证据，不替用户判断。
- 常见误区：这个风格最容易做错的地方。

**课程库不是一条线，而是一个矩阵：**

- 行：能力（和声、旋律、歌词、编曲、混音……）
- 列：风格（city pop、氛围电子、R&B、说唱、摇滚、民谣、影视配乐）
- 单元格：同一能力在不同风格下的“表达变体”

AI 规划时先问“你要做到什么程度”，再选轨道：

| 目标 | 路线 | 预计 |
|---|---|---|
| 8 小节草稿 | 基础地图 8 节 | 约 45 分钟 |
| 30 秒副歌 | 基础 + 歌词 hook + 人声旋律 + 副歌曲式 | 3–4 小时 |
| 完整 3 分钟歌 | 基础 + 风格包 + 曲式 + 编曲 + 混音 + 反馈 | 8–12 小时 |
| 纯音乐 | 基础 + 风格包 + 编曲 + 混音 | 6–8 小时 |

**优先级：**

1. 歌词 + 人声旋律 + 流行曲式：决定“有没有一首歌”。
2. 反馈迭代：决定“能不能做完”。
3. DAW 实操：决定“能不能落地”。
4. 编曲/混音母带深度：决定“好不好听”。

先做一个风格包（建议城市流行或氛围电子）端到端跑通，再横向复制到其他风格。

### 5.6 感受库与案例扩展

**能加，而且应该继续加；但加的不是“风格案例”，而是“感受案例”。**

一个感受案例 = 一个“想表达的东西” + 2–4 个对应技法 + 1–3 个免费示例片段（标注用了什么）+ 一个练习 + 反馈标准 + 常见误区。风格只作为片段里的参考色彩，不是案例的组织单位。

**当前 Demo 的扩展方式：**

- `demo-data.js` 是数据驱动的：`INTENTS`（感受 → 技法）、`TECHNIQUES`、`FRAGMENTS`、`LESSONS`。
- 新增感受 / 技法 / 片段，分析页会立刻识别和显示。
- 路线生成已改为“按感受选技法 → 按技法选课”：`TECHNIQUE_LESSONS` 把技法映射到课程，`lessonIdsForIntent` 选出路线。
- 已加入三个感受案例：对不起 / 受够了 / 夏天结束。

**案例字段：**

- 感受名称 / 用户可能怎么说（关键词）
- 音乐方向（速度、调式、织体、低频、空间、律动）
- 2–4 个技法（为什么对应这个感受）
- 1–3 个免费/CC0 片段（片段位置 + 用了什么 + 造成什么感受）
- 8 小节练习
- 反馈 rubric
- 常见误区

**建议先做的感受族：**

- 孤独 / 安静 / 空
- 想念 / 温柔 / 暖
- 希望 / 释然 / 松开
- 紧张 / 不安 / 压
- 愤怒 / 不甘 / 受够了
- 疲惫 / 放下 / 空
- 感谢 / 抱歉 / 想说的话
- 欢迎 / 心动 / 自由

每个感受族先做 2–3 个案例，每个案例 1–3 个片段；先做 12–20 个核心案例，再扩到 50+。版权上，现在用免费/CC0/自制；后续版权音频付费。

## 6. 技术栈建议（待确认）

- **前端**：Next.js / React + TypeScript；Tone.js + Web Audio API；Web MIDI；Canvas/WebGL 可视化。
- **后端**：Java Spring Boot（用户、课程、作业、进度、支付）+ Python FastAPI（AI 编排、符号音乐分析、RAG）；不接入任何音频生成模型。
- **AI 层**：LLM 负责解释、提问、计划与复盘；music21 / librosa 等做确定性乐理与音频分析；输出只读建议，不写工程。
- **数据**：MySQL 独立新库（**不得写入 `geo_ai_db`**）、Redis 独立 DB/前缀、MinIO 独立 bucket。
- **部署**：业务端口必须先查 `~/Workspace/RESOURCES.md` 并 `ss -ltn` 复核，先登记再启动。
- **内容**：课程 JSON/MDX + 自制音频示例 + CC0/已授权采样；严禁未经授权抓取商业歌曲。

## 7. MVP 范围（建议 6–8 周）

- [ ] 一个表达任务（如“凌晨回家”或“想对一个人说对不起”）的 3 节互动课：说清意图 → 8 小节草稿 → 按需微课
- [ ] 浏览器沙盒：鼓机 + 钢琴卷帘 + 2 轨 + 速度/调式/音色/空间 4 个参数
- [ ] AI 表达教练：提问 + 高亮 + 2–3 个候选 + 提示强度 + 卡点诊断
- [ ] 情绪曲线与“意图 vs 听感”对比
- [ ] 用户系统 + 作品集 + 创作说明
- [ ] 作品导出 MIDI
- [ ] “AI 只教不做”品牌页与内容规范

### 7.1 原型验证（2026-12-14）

已做出可打开的 [`prototype/index.html`](../../prototype/index.html)，验证“表达意图 → 课程 → 草稿 → 诊断 → 再表达”的闭环。

- **入口**：选“孤独 / 疲惫 / 平静 / 释然 / 紧张 / 怀念”，或写一句想说的话。
- **课程生成**：规则版生成 3 节课；换感受会换课（如“紧张” → 低频持续 / 节奏不安 / 和声绷紧）。
- **草稿**：8 小节钢琴卷帘 + 8 个和弦槽 + 8 个贝斯槽，Web Audio 播放。
- **诊断**：密度、音区、走向、调内、和弦明暗、切分、动机重复；一次只讲一个卡点。
- **建议**：ghost 图层只读，点击后才写入；API 层没有写工程能力。
- **输出**：表达报告 + JSON + MIDI。

测试：`node prototype/test-logic.js`，17 项通过。覆盖意图 → 课程差异、诊断误判、ghost 只读、MIDI 头与音符数。

**结论：结构可行。** 课程生成不需要先接 LLM 也能跑通；LLM 只负责把规则文本说得更好，不改变只读建议的契约。

待验证：零基础用户是否能在 20 分钟内完成 8 小节；课程相关性是否够高；是否产生“作品是我的”的感觉。

### 7.2 从灵感到第一课（2026-12-14）

新增 [`prototype/journey.html`](../../prototype/journey.html)，验证完整主路径：

> 快速捕获灵感/感受 → AI 分析 → 生成学习规划（实现它需要什么知识）→ 开始学习（AI 提供课程）

- **捕获**：一句话/一个画面 + 感受 + 声音方向 + 当前水平。
- **分析**：关键词、情绪走向、音乐方向（速度/调式/织体/低频/空间/律动），以及实现它需要的能力清单（必学/选学/部分具备/已具备）。
- **规划**：按意图生成 4 阶段、8 节课，排序原则是“先学能立刻用上的”，不是乐理教材顺序。
- **学习**：课程播放器，4 种练习：调参数、A/B 选择、3 音动机、收尾清单；每课有 AI 反馈和产出。
- **持久化**：进度保存在 `localStorage`，可以关掉页面再回来。

测试：`node prototype/journey-test.js`，19 项通过。覆盖：孤独/紧张分析差异、水平改变能力状态、8 节课规划、选择反馈、参数反馈、动机检查、音频配置。

**结论：这条路径在结构上跑得通。** 课程确实可以由“想表达的东西 + 当前水平”反推出来，而不是预先写死。

待验证：真人测试中，用户是否觉得“分析说中了我”；规划是否过短/过长；8 节课是否真的能在 40 分钟内走完；课程播放器的练习是否足以支撑“做出来”。

### 7.3 学习中心（主入口，2026-12-14）

新增 [`prototype/center.html`](../../prototype/center.html)，把产品结构改成“学习中心为主、灵感捕获为功能”：

- **完整课程地图**：6 个阶段、23 节课，覆盖听见与感受 → 乐理与和声 → 节奏与律动 → 旋律与结构 → 音色与编曲 → 录音/混音/发行。
- **我的路线**：个性化路线显示在课程地图上方，标出已完成、学习中、下一课；完整课程里对应的课节显示“路线”徽标。
- **灵感捕获**：学习中心里的弹窗功能，不是独立产品入口。填一句话/感受/声音方向，AI 分析，生成 8 节路线。
- **自动跳转**：路线生成后 1.2 秒自动跳到 `journey.html` 的第一课；也支持从学习中心点击任意路线课节直接打开。
- **状态传递**：因为 `file://` 下跨页面 `localStorage` 不稳定，学习中心把 capture 参数写进 URL，课程播放器据此重建分析与路线；返回学习中心时再带回 `completed` 和 `active` 参数。

结构上，`center.html` 是主入口，`journey.html` 是课程播放器，`index.html` 是 8 小节工作室。

**结论：信息架构成立。** 用户不再需要先进入“灵感捕获”这个独立流程；他先看到完整学习地图，再从地图里的一个功能生成个人路线，系统自动把他送到第一课。

待验证：用户是否会在没有灵感时直接逛完整课程；个人路线是否会被误认为“唯一正确路径”；自动跳转会不会太急（1.2 秒是否够看完路线摘要）。

**拆分后的原型状态（2026-12-14）**：

- 学习中心新增“零基础系统路线”：固定 8 节，不依赖 AI 规划，进度存 `music-learning-system-v1`。
- AI 路线规划保留为功能：进度存 `music-learning-journey-v1`，生成后自动跳到课程播放器。
- 课程播放器支持 `?system=1` 系统模式：品牌显示“系统课程”，隐藏捕获/分析步骤，使用系统路线与系统进度。
- 课程地图同时标出“系统”和“AI 路线”徽标；重叠课节显示“系统 + AI”。
- 学习中心仍是原型，不继续完善平台；先确认这条“平台面 / 功能面”拆分路线。

### 7.4 需求 Demo（2026-12-14）

新增 [`prototype/demo.html`](../../prototype/demo.html)，按最新需求做一个单页 Demo，四个视图：

- **学习中心**：系统路线 + 完整课程地图。
- **AI 路线规划**：3 种输入模式（想做一种音乐 / 想表达一件事 / 有一个灵感）；支持参考曲段/音频/录音输入，Demo 只接收，不做真实分析。
- **学习面板**：感受 → 对应技法 → 免费示例片段 → 你来用这个技法 → AI 反馈。
- **个人中心**：路线、作品、反馈、工程版本的持久化列表。
- **不确定与多选**：分析给 2–3 个候选感受和百分比；可多选、可选“说不清 / 混合”；用表达轴（明/暗、冷/暖、疏/密、松/紧、近/远、细/粗）而不是单一标签。
- **轻量工程层**：学习面板底部的 8 小节 / 3 轨工程条；练习写入工程，可播放、检查、保存版本、导出 MIDI/JSON、清空；个人中心可恢复版本。
- **学习中途调整感受**（2026-12-15）：学习面板路线模式下提供“写着写着发现不是这个感受？”入口。可多选候选/更多感受/“说不清”，也可换一句话重新识别；更新路线时保留路线 id、创建时间和仍然存在的已完成进度。工程标题跟随新路线；还没写旋律时和声/速度/音效跟随新感受更新，已写下的旋律不被覆盖。

**Demo 的原则：**

- 不按固定风格选课；路线由意图反推技法。
- 不生成音频；片段是预置示例。
- 没有后端/登录；数据存 `localStorage`。
- 分级：当前水平 × 目标产出 → 6/8/9 节课。
- Demo 文案不绑定固定场景：默认示例改为中性的“温柔但有前进感”，技法/片段标题也去掉“走夜路”元素；用户输入什么，路线才生成什么。

测试：`node prototype/demo-test.js`，33 项通过。覆盖意图分类、路线分级、无固定风格、技法/片段、3 种输入模式、轻量工程层与 MIDI 导出、新感受案例、不确定/多选/表达轴、学习中途调整感受。

**这个 Demo 验证的是信息架构和表达闭环，不是完整平台。** 真实音频分析、LLM 文案、版权曲库、账号系统都还没接。

下一步：用 Demo 做 5–8 个零基础用户测试，重点看：

- 三种输入模式是否都说得清；
- “感受 → 技法”是否比“选风格”更像表达；
- 学习面板的片段 + 练习是否能支撑理解；
- 个人中心是否让人想回来继续。

## 8. 待决问题

1. 中文名与品牌调性？
2. 首发表达任务选哪个：一种情绪、一句想说的话，还是一个故事？
3. 首发面向“完全小白”还是“会一点乐器的人”？
4. 是否绑定某个 DAW 做深度教学，还是保持 DAW 无关？
5. 情感评估的主观性如何处理：自评、同伴、老师，各占多少？
6. AI 提示强度默认档位：提问、方向、选项，还是 ghost？
7. 商业模式：免费+订阅、课程买断、机构授权？
8. 课程内容由谁生产：自研、签约老师、UGC？

## 9. 资源与边界

- 当前仅在本项目目录 `/home/admin1/Workspace/music-learning` 内工作。
- 不修改 `~/Workspace` 下其他同级项目；共享 MySQL/Redis/MinIO 只连接使用，不重启、不清理。
- 新建数据库/端口/bucket 前先登记 `~/Workspace/RESOURCES.md`。

## 10. 阶段进展（2026-12-15）

- 已实现**浏览器本地真实音频分析原型**（`prototype/audio-analysis.js`）：Web Audio 解码 → 单声道 PCM → 纯 JS FFT/DSP 特征（BPM、调性、和弦走向、起音密度、频谱重心/平坦度、低频占比、前后半能量差、安静比例、切分/规律性、和声稳定度）。
- 输出：检测到的技法（带置信度与证据）、相似技法（平台技法库亲缘关系）、五步创作方法、表达候选（3 个多候选百分比）、表达轴、片段结构、局限说明。
- 接入需求 Demo 的“AI 路线规划 → 2 说清楚”：上传音频/录音/载入示例片段（`?demo=audio`）即本地分析；候选感受可点击填入文本框；不上传服务器。
- 新增示例音频 `prototype/samples/demo-4536251.wav`（合成 4536251 二段式前奏，17 秒）与生成脚本；实测检出 C 大调、约 99 BPM、`F → G → Em → Am → Dm → G → C`、后半能量 +13.3 dB、暖音色/柔和音色/逐层加入/下行旋律/主歌克制/低频脉冲。
- 测试：`node prototype/audio-analysis-test.js` 10 项通过。
- 明确边界：规则式 DSP 启发式，不是音频大模型；不能分离乐器/人声、不识别歌词、**不输出逐音 MIDI（不扒谱）**；高采样率（44.1/48kHz）统一重采样到 22050Hz 保证频率分辨率与跨环境一致。

### 2026-12-15 追加：音频 → 路线闭环

- 音频分析候选支持多选；点击“用音频分析生成路线”后，`buildRoute({ mode: 'audio', ... })` 把音频实测技法排在路线技法前面，通过 `TECHNIQUE_LESSONS` 生成课程，并把来源文件、调性、BPM、和弦走向与表达轴写入 `route.audio`。
- 分析页显示“音频实测技法 → 路线课程”；路线页显示音频实测摘要；学习面板中途调整感受时 `adjustRoute` 保留 `route.audio` 证据与候选。
- 需求 Demo 测试增至 37 项（新增音频候选过滤、多选合并、adjustRoute 保留音频证据）。

### 2026-12-15 追加：实验性单音扒谱（哼唱 → 音符 → MIDI）

- `audio-analysis.js` 新增 `extractMelody`：YIN 音高跟踪（CMND、抛物线插值、3 帧中值平滑、静音门限、同音合并），输出 `{notes:[{start,dur,midi,note,freq,cents,confidence}], range, limitations}`；`buildMelodyMidi` 导出 format 0 MIDI（PPQ 480，含速度/拍号/钢琴音色）。
- 需求 Demo 上传/录音/示例分析时同步生成 `analysis.melody`，在分析报告新增“单音旋律提取（实验性扒谱）”区块，展示音名/起始/时值/音域和“导出旋律 MIDI”按钮；新增 `?demo=melody` 与 `samples/demo-monophonic-melody.wav`（C4 D4 E4 G4 E4 C4）。
- 边界：只适合清唱/哼唱/单音乐器；复音混音会跟错声部，不做多声部逐音扒谱；时值未按拍量化。
- 测试：`audio-analysis-test.js` 增至 14 项（单音提取 6 音、噪声不误报、48kHz 一致、MIDI 解析校验）。

### 2026-12-15 追加：音频实测 → 8 小节可编辑工程

- `DEMO.createProject(route)` 在 `route.audio` 存在时自动用实测结果预填：BPM（50–160 夹取）、调性（映射到扩展音阶表）、和弦进行（重复/截断到 8 小节）、贝斯根音、单音扒谱旋律（按 8 分网格映射，最多 32 音，超出 8 小节丢弃）、空间/密度参数；工程标记 `source: 'audio'`。
- `logic.js` 扩展 `SCALES` 到 12 个大/小调、`CHORDS` 到 12 个根音的大/小三和弦（含 C#/Eb/F#/Ab/Bb 命名）、`BASS_NOTES` 补齐缺失根音；MIDI 导出与播放可直接使用音频识别出的和弦。
- 音频路线在路线页提示“开始课程后预填工程”；学习面板工程条显示“音频转写”标记与说明，仍可播放/检查/保存版本/导出/清空。
- 测试：需求 Demo 41 项、工作室逻辑 18 项通过；无头 Firefox 验证 `?demo=audio` → 生成路线 → 开始第一课，工程预填 F→G→Em→Am→Dm→G→C→F、99 BPM、17 个旋律音。

### 2026-12-15 追加：工程调性检查与调外音修正

- `demo-data.js` 新增音阶/音高标准工具（支持 12 大/小调与 D 多利亚、降号/升号根音）：`scalePitchClasses`、`isPitchInScale`、`nearestScalePitch`（优先向下收）、`noteNameFromMidi`、`scaleDisplayLabel`、`snapProjectToScale`。
- `analyzeProject` 新增调性检查：列出音频转写旋律里的调外音数量、音名与小节位置；小和弦判断改为按和弦名尾缀，修复 Bbm/Abm 等降号小和弦被误判为大和弦的问题。
- 学习面板工程条：显示调性；旋律点可点击删除（含音名/格位提示）；调外音标红；有调外音时出现“把调外音移到调内”按钮（用户点击才执行，去重并保持幂等）。
- 测试：需求 Demo 45 项通过；无头 Firefox 验证红点标出 11 个调外音、AI 教练反馈具体音名/小节、一键移到调内后调外音归零。

### 2026-12-15 追加：工程旋律轻量钢琴卷帘编辑器

- `demo-data.js` 新增 `toggleProjectNote(project, {bar, step, pitch})`（加入/删除、数值夹取到 8 小节 / 8 格 / 36–84、排序、返回结果）与 `clearProjectBar(project, bar)`。
- 学习面板工程条新增“编辑旋律”开关：展开单小节 8 格步进 × 音高网格（音域自动覆盖现有旋律与 C4–C5，最多 8 小节可切换），点格子写入/删除，支持清空本小节；调外音格子与行标签标红，改动自动保存并同步红点/检查/AI 教练反馈；播放工程、导出 MIDI、保存版本保持可用。
- 测试：需求 Demo 48 项通过（新增 3 项音符切换、越界夹取、清空小节与调外音联动）；无头 Firefox 验证写入/删除 E4、写入 C#4 标红并出现“移到调内”、清空第 2 小节（4 个音）。

### 2026-12-15 追加：MIDI 导入（8 小节工程）

- `logic.js` 新增 `parseMidi`（format 0/1，支持 running status、tempo/metas、多轨多通道，按通道收集 note on/off）与 `midiToProjectNotes`（默认通道 0，缺失时取平均音高最高通道；按 division/2 八分网格量化到 8 小节，最多 32 音，超界/重复丢弃并计数）。
- 学习面板工程条新增“导入 MIDI”：选择 `.mid` 替换旋律轨，保留和弦/贝斯；若 MIDI 带速度则同步工程 BPM；自动保存并刷新红点/检查/编辑器；解析失败给出明确 toast。
- 新增示例 `samples/demo-melody.mid`（C4 D4 E4 G4 E4 C4，90 BPM）与生成脚本 `make-demo-midi.js`。
- 测试：工作室逻辑 23 项通过（新增导出→解析回环、running status、截断去重、通道选择、非法数据）；无头 Firefox 验证导入后 6 音、90 BPM、和弦保留、编辑器同步显示。

### 2026-12-15 追加：工程和弦 / 贝斯编辑

- `demo-data.js` 新增 `setProjectChord(project, bar, chord)`（改和弦并自动把贝斯设为根音，越界小节夹取）与 `setProjectBass(project, bar, bass)`（单独改贝斯），并导出 `bassForChord`。
- 学习面板编辑器下方加入“第 N 小节和弦 / 贝斯”下拉框（选项来自 `MusicLogic.CHORDS` / `BASS_NOTES`），切换小节标签时显示对应小节值；改动即时保存并同步工程条上和弦/贝斯显示与播放。
- 测试：需求 Demo 50 项通过（新增和弦跟随贝斯、越界夹取、贝斯独立修改、空值不改变）；无头 Firefox 验证第 1 小节 F/F2 → 改 C 后贝斯 C3 → 单改贝斯 E3 → 第 2 小节仍 G/G2。

### 2026-12-15 追加：MIDI 多轨导入（旋律 / 和弦 / 贝斯回环）

- `logic.js` 新增 `extractProjectFromMidi(parsed)`：先按现有规则提旋律（通道 0 / 最高平均音高），跳过旋律通道；对其余通道按小节线附近 note-on 分组识别和弦轨（每小节恰好 3 个音且音级集合匹配 `CHORDS` 三和弦，≥4 小节）与贝斯轨（每小节 1 个音且音高命中 `BASS_NOTES`，≥4 小节），返回 8 小节 chords/bass 数组（未识别小节为 null）与统计。
- 工程条“导入 MIDI”改用 `extractProjectFromMidi`：有旋律则替换旋律轨，有和弦/贝斯则按小节写入（无贝斯轨时贝斯跟随新和弦根音），识别不到的部分保留当前值；toast 列出导入的旋律音/和弦小节/贝斯小节数。
- 示例脚本新增 `samples/demo-project.mid`（旋律 + 和弦 + 贝斯，96 BPM）；`samples/demo-melody.mid` 仍为仅旋律。
- 测试：工作室逻辑 27 项通过（新增完整多轨回环、无和弦/贝斯不误判、不足 4 小节不识别、旋律通道低音不误判贝斯）；无头 Firefox 验证导入后 8 音、96 BPM、和弦 Am→F→C→G→Am→F→C→G、贝斯 A2→F2→C3→G2…；再导入仅旋律 MIDI 时和弦/贝斯保留。

### 2026-12-15 追加：学习面板版本对比与恢复

- `demo-data.js` 新增 `compareProjects(current, snapshot)`（对比速度、调性、旋律新增/删除、和弦/贝斯变化小节，生成可读摘要）与 `applyProjectSnapshot(project, snapshot)`（完整恢复轨道/效果/速度/调性/来源）。
- 学习面板工程条新增“版本对比”开关（按钮显示版本数）：展开面板列出每个版本名、时间、基线 BPM/调性/旋律音数与“当前工程 vs 该版本”差异摘要；点“恢复此版本”原地恢复（无需去个人中心）。修复个人中心恢复未还原调性/来源的问题。
- 测试：需求 Demo 52 项通过（新增对比摘要与快照恢复测试）；无头 Firefox 验证保存版本 → 导入多轨 MIDI 后差异摘要正确 → 恢复后回到 17 音/99 BPM/F→G→Em…，面板显示“与当前工程相同”。

### 2026-12-15 追加：MIDI 导入自动识别调性

- `logic.js` 新增 `detectKeyFromMidi(parsed, lastChordLabel)`：Krumhansl-Schmuckler 大/小调轮廓对 12 个调做 Pearson 相关；结合结尾和弦偏向关系大小调（如 C 大调 / A 小调共享音列时按落点裁定）；输出平台内部升号规范 key（如 `D# major`）。
- `extractProjectFromMidi` 返回 `key` / `keyConfidence`；工程条“导入 MIDI”同步更新 `project.key`，toast 显示识别到的调性，避免新调 MIDI 被旧调性误标调外音。
- 测试：工作室逻辑 29 项通过（C 大调、D 大调、A 小调、Eb→D# 大调、仅旋律 D 大调、空音符）；无头 Firefox 验证导入 D 大调 MIDI 后 108 BPM、D 大调、和弦 D→G→A→D、0 个调外音。

### 2026-12-15 追加：音符时值（连音 / 延长）

- 旋律音符新增可选字段 `len`（1–8 格，1 格 = 八分音符；默认 1 不写入字段以保持兼容）：`toggleProjectNote` 支持输入 len 并夹取；`snapProjectToScale` 保留 len 且同格去重保留更长时值；`compareProjects` 把时值纳入差异签名；`audioMelodyToProjectNotes` 按音符时长换算出 len；`logic.js` 的 `buildMidi` 按 `len * ticksPerStep` 写入音符时长，`midiToProjectNotes` 从 `durTicks` 反推 len；`journey-audio.js` 播放按 len 延长音符。
- 编辑器新增“新音符时值”下拉框（1/2/4/8 格）；工程点按时值变宽、悬停显示时值、长音符格加内描边。
- 测试：需求 Demo 55 项（时值夹取、音频转写时值、版本差异与调内吸附保留时值）、工作室逻辑 30 项（MIDI 导出/导入时值回环）。

### 2026-12-15 追加：编曲检查反馈增强

- `DEMO.analyzeProject` 新增检查项：旋律平均音高过低（<55）/过高（>76）、音域跨度 >24 半音、单小节 ≥5 音过挤、旋律集中在少数小节（≥6 音且 ≥4 空小节且前半或后半全空）、整段仅 1 个和弦、连续 ≥5 小节同一和弦、贝斯与和弦根音音级不一致（忽略八度与等音 A#2/Bb2 用 `chordRootPitchClass` / `bassPitchClass` 比较）。
- 干净工程的通过文案补充观察：和弦变化数量、旋律音域、后半比前半更密/更收/均匀。
- 测试：需求 Demo 60 项通过（新增 5 项编曲检查测试）；无头 Firefox 验证示例工程提示音域跨度 43 半音与大和弦偏多，改第 1 小节贝斯为 A2 后新增“和弦 F 建议 F2，现在是 A2”提示。

### 2026-12-15 追加：单小节试听

- `demo-data.js` 新增 `projectBarConfig(project, barIndex)`：只取目标小节的和弦/贝斯与旋律，旋律重映射到第 0 小节，越过小节末尾的 `len` 自动夹取，保留原 effects 参数；越界小节夹取到首尾。
- 学习面板编辑器操作栏新增“试听本小节”与“停止”按钮，调用 `JourneyAudio.playLoop(projectBarConfig(...))`，可边改边听当前小节。
- 测试：需求 Demo 62 项通过（新增 2 项单小节配置测试）；无头 Firefox 验证切换到第 2 小节点击试听 → toast 提示且无 JS 报错。

### 2026-12-15 追加：循环播放与单小节循环

- `JourneyAudio` 拆分出 `scheduleLoop(config, start)`；新增 `playLooping(config)` / `isLooping()`：每轮提前排好下一轮并设置定时器，`stop()` 会清理定时器、重置状态并停止全部音源；`scheduleVoice` 的 `osc.onended` 自动清理 sources，避免循环时累积。
- 工程条新增“循环播放”开关按钮；编辑器操作栏新增“循环本小节”；切换小节或修改工程时会停止当前播放，避免听到旧版本。
- 无头 Firefox 验证：工程循环开始/停止按钮文案与 toast 正常；单小节循环跨越一轮（2.8s > 1 小节时长）无 JS 报错，停止后恢复按钮文案。

### 2026-12-15 追加：工程 JSON 导入（与导出对称）

- `demo-data.js` 新增 `importProjectJson(text)`：解析并校验顶层对象与 `tracks`；旋律音符夹取到 8 小节 / 8 格 / 36–84 / len 1–8、去重排序、最多 64 音；和弦/贝斯按 8 小节补齐（缺失槽/非数组用默认进行）；调性用 `normalizeProjectKey` 统一为内部升号规范（Eb→D#，支持 major/minor/dorian，非法回退 A minor）；速度夹取 30–240；效果参数夹取；标题兜底“导入的工程”；保留 source（audio 或 json）。
- 工程条新增“导入 JSON”按钮与隐藏 file input，导入后替换当前工程内容并保留版本历史，停止当前播放并刷新工程条；非法 JSON/缺 tracks 给出明确错误提示。
- 新增示例 `samples/demo-project.json`（D 大调 8 小节，88 BPM，含时值）。
- 测试：需求 Demo 65 项通过（新增导出→导入回环、脏数据规范化、非法输入报错）；无头 Firefox 验证导入后 7 旋律音、88 BPM、D 大调、0 调外音、时值提示正确。

### 2026-12-15 追加：节拍器

- `JourneyAudio` 新增 `startMetronome(bpm, options)` / `stopMetronome()` / `isMetronomeOn()`：Web Audio 合成 click（强拍 1200Hz / 弱拍 800Hz，方波短包络），40ms 轮询提前 150ms 排程，stop 清理定时器与未结束振荡器；独立于 `playLoop`，切换视图时 `showView` 会调用 `stopMetronome`。
- 工程条新增“节拍器”开关按钮（按工程 BPM 启动/停止），点“停止”同时关闭节拍器并复位按钮文案。
- 无头 Firefox 验证：节拍器开 → 按钮“停止节拍器”、toast“节拍器开：99 BPM”；关 → 按钮“节拍器”、toast“节拍器已关闭”；无 JS 报错。

### 2026-12-15 追加：节拍器对齐 / 完成前检查 / 二段式反差技法

- 节拍器对齐：`JourneyAudio` 新增 `alignMetronome(startTime)`，`playLoop` / `playLooping` 开始时（循环每轮开头）重置节拍器下一拍与拍序号，使第 1 拍与播放起点对齐。
- 完成前检查：`demo-data.js` 新增 `projectCompletionWarning(project)`（旋律 <3 音不拦；否则运行 `analyzeProject`，warn 时返回报告）；点击“完成本课”若报告为 warning 则弹出确认，取消时把提醒写入 AI 教练反馈并留在本课，确定则照常完成。
- 新技法节点 `contrast`（二段式反差）：`demo-data.js` 添加技法定义/课程映射 `summer`/表达轴；`audio-analysis.js` 在时长 ≥4s、前后半段能量差 ≥2dB 且频谱重心变化 ≥10% 时输出，并加入名称/相似技法/用途；示例音频检出 contrast:1。
- 测试：需求 Demo 67 项（新增技法映射与完成前检查）、真实音频分析 14 项（softMinor 增加 contrast 断言）；无头 Firefox 验证节拍器+循环播放无报错、完成本课取消/确认两条路径正确。

## 11. 理论基础与差距分析（2026-12-15）

- 已固化用户提供的理论调研原文：`docs/theory/00_theory_basis_user_input.md`（非正式学习、建构主义创作教学、先声音后符号、4EX、乐感多维量化工具与证据强度说明）。
- 已形成平台对照分析：`docs/theory/01_platform_theory_and_gaps.md`，结论：该调研可作为平台 v0.1 理论基础（设计假设，非已验证标准课程），采纳五条原则：先声音后符号、在创作中学（AI 只读）、感觉 7 理论 3 螺旋、4EX/Kratus 阶段、多维形成性评估。
- 已对齐：低门槛入口、多候选感受/表达轴、技法→课程、8 小节工程编辑、检查反馈、版本/导出、约束降低门槛、AI 不代写。
- 主要缺口：
  1. 4EX 阶段未显式落地（探索/即兴/展示缺失）；学段约束阶梯不足（始终 8 小节 3 轨）；聆听模仿任务化不足。
  2. 最小理论五项不全（功能/和声/常见进行/借用和弦缺失；进阶课程仍占位；缺少点式微理论卡）。
  3. 评估缺失：无前测/后测、无过程事件日志、无 CAT 作品评价/盲评、无形成性雷达/复测、无哼唱音准与节奏拍击测试；需区分 aptitude / sophistication / creativity。
  4. 无用户研究方案/同意与伦理、无标准化量表授权方案。
- P0 建议（纯前端）：过程日志、4EX 阶段与展示、自评 + CAT 式作品评价、复用 YIN 的哼唱 cents 测评与节奏拍击、点式微理论 + `borrowedChord` 节点 + 常见进行模板、5 人用户测试 v0。

### 2026-12-15 追加：平台演进计划固化

- 新增 `docs/theory/02_evolution_plan.md`，整合理论调研、差距分析、4 个真实歌曲/编曲案例，形成四阶段演进计划：
  - Phase 0 已完成基线（音频分析→路线→8 小节工程→检查/编辑/导入导出/循环/节拍器/理论文档）
  - Phase 1（P0 纯前端 1–2 周）：真实歌曲案例库 UI、borrowedChord 技法与常见进行模板、点式微理论、本地事件日志、形成性评估（自评/CAT/哼唱 cents/节奏拍击/雷达图）、4EX 阶段与展示、5 人用户测试 v0；测试目标 >=140
  - Phase 2（P1 2–4 周）：20–30 段标注音频评估集、50 条文本/LLM 评估、课程内容 v1、前端模块化+TS/构建/E2E
  - Phase 3（P2 后端 MVP）：账号/进度/工程版本/事件/评估持久化与最小 API，前提为 Phase 1 通过且契约冻结
  - Phase 4（P3 研究验证）：2–4 周复测、CAT 盲评一致性、准实验、授权标准量表、纵向与规模化
- 明确能证明/不能证明边界、事件与评估数据结构草案、风险表与下一个 Sprint 清单。

### 2026-12-15 Phase 1 进展：真实歌曲案例库 / borrowedChord / 常见进行模板

- 新增 `prototype/song-cases-data.js`（4 个案例：晴天、海阔天空、Love Song、4536251 二段式前奏），规划入口下方新增案例库卡片，点击“用这个案例试一下”生成 `mode:'case'` 路线；分析页显示案例来源、讲解要点、8 小节练习目标与案例技法；`adjustRoute` 保留 `route.case` 与案例技法。
- 新增技法 `borrowedChord` 与课程 `borrowed`（借用和弦：给 8 小节加一次转弯），映射 `TECHNIQUE_LESSONS.borrowedChord = 'borrowed'`；音频分析在调性可信时检测调外三和弦并输出 `borrowedChord` + 证据（C 大调加入 Ab 测试通过）。
- 新增 `DEMO.PROGRESSION_TEMPLATES` 与 `applyProgressionTemplate`：4536251、1645、卡农、6415、2-5-1、borrowed-cmajor；编辑器新增“套用常见进行”下拉，替换和弦/贝斯并保留旋律。
- 测试：Demo 71 项、音频分析 15 项、工作室 30 项、课程播放器 19 项全部通过；无头 Firefox 验证案例库 4 卡片、Love Song 生成路线含借用和弦课、套用 borrowed-cmajor 后和弦 C→Am→F→G→C→Am→Ab→Eb、贝斯同步、旋律保留。


### 2026-12-15 Phase 1 进展：点式微理论卡与本地过程日志

- `demo-data.js`：`analyzeProject` 增加 `issues`（tooFewNotes/tooManyNotes/outOfKey/ascending/lowRegister/highRegister/wideRange/crowdedBar/concentratedMelody/singleChord/chordStagnation/bassMismatch/majorChordBias）；新增 `MICRO_THEORIES`、`microTheoriesForProject(project)`、`summarizeEvents(events)`。
- 学习面板工程条下方按当前 issue 展示折叠“点式微理论”卡；个人中心新增“过程记录（本地）”卡片（事件统计、最近 10 条、导出 `process-events.json`、清空）。
- `state.events[]` + `logEvent` 记录 30 类事件（分析开始/完成/失败、案例、路线生成/确认、候选切换、开课/完成课、完成前检查拦截、工程创建/编辑/和弦/贝斯/常见进行/调外音吸附/试听/循环/节拍器/检查/版本/导入导出/清空），最多 1000 条，只存行为摘要。
- 测试：Demo 73 项通过（新增 issue→微理论映射与事件汇总测试）；无头 Firefox 验证检查工程产生 2 条微理论卡，事件写入 localStorage，个人中心显示 6 条事件及最近记录。


### 2026-12-15 Phase 1 进展：形成性评估模块 / 4EX 阶段 / 用户测试 v0 执行包

- 新增 `prototype/assessment.js`（UMD 纯逻辑）与 `assessment-test.js`（7 项）：
  - 起点自评 10 题（pitch/rhythm/harmony/structure/expression 各 2 题，1–5 分）
  - CAT 式作品自评（原创性/技术完成度/审美吸引力 1–7 分）
  - 哼唱小测：参考 C4 D4 E4 G4 E4 C4，YIN 提取后序列匹配（允许八度差、±1 半音），输出匹配率、平均 |cents|、1–5 分
  - 8 拍节奏拍击：平均偏移 ms、标准差、CoV、1–5 分
  - 形成性雷达分（自评融合哼唱/拍击/CAT）与最低维度下一步建议
  - 4EX 阶段推断（explore/practice/experiment/exhibition）
- `JourneyAudio` 新增 `startTapTask/recordTap/getTapTaskState/stopTapTask`（4 拍预备 + 8 拍点击，AudioContext 时间记录偏移，可取消/结束并评分）；`showView` 清理重复任务。
- 个人中心新增“学习评估（形成性 · 原型指标）”卡片：雷达 SVG、起点自评表单/重填、CAT 自评、哼唱参考播放 + 上传/5 秒录音、8 拍拍击按钮与结果；状态持久化 `state.assessment`（selfReport/rubrics/humTest/tapTest/history），并写入事件日志。
- 学习面板与个人中心显示 4EX 阶段条（探索→练习→实验→展示），按当前路线/课程/工程/版本导出推断当前阶段。
- 新增 `docs/research/user-test-v0.md`：知情同意要点、参与者标准、前测/后测、20–30 分钟任务脚本、成功标准、访谈提纲、观察记录模板、数据分析与伦理提醒。
- 测试：评估逻辑 7 项；Demo 73 项、音频分析 15 项、工作室 30 项、课程播放器 19 项全部通过（总计 144 项）。无头 Firefox E2E 验证自评、CAT（5/7）、哼唱上传（6/6，0.6 cents，5/5）、节奏拍击（7 拍，结果持久化）、雷达图与 4EX 阶段条。


### 2026-12-15 Phase 1 收尾：探索/即兴入口与展示作品页

- 学习中心新增“探索与即兴（4EX）”卡片：8 个音块（C4–E5）点击播放单音（`JourneyAudio.playNote`），记录本地 `state.exploration.notes`（最多 24 条，事件 `exploration_note`）；可清空；可把最近 ≤8 个音写入当前工程第 1 小节（替换旋律并跳转系统第一课，事件 `exploration_imported`）；“开始即兴：做 3 个变体”给出变体提示并进入工程（事件 `improv_started`）。
- 个人中心新增“展示作品（Exhibition）”卡：选择当前工程版本（或当前状态）+ 一句创作说明 → 冻结快照保存到 `state.showcase`（事件 `showcase_saved`）；可播放/停止/导出展示 MIDI，展示 CAT 平均分与 BPM/调性/旋律音数；4EX 阶段推断将 showcase 视为“展示”。
- 测试：原有 144 项全部通过；无头 Firefox 验证探索 3 音写入工程第 1 小节（C4/E4/G4）、展示作品冻结与播放无报错。Phase 1 工程侧全部完成，剩余为按 `docs/research/user-test-v0.md` 执行 5 人真实用户测试。


### 2026-12-15 完整输入/输出过程追踪（事件日志 v2）

- `logEvent` 统一事件结构：`id/seq/sessionId/ts/view/routeId/lessonId/projectId/input/output`（兼容旧扁平 `payload`）；`state.sessionId` 持久化；`showView` 记录 `view_changed`；`init` 记录 `session_started`。
- 补齐此前缺失的步骤级记录：
  - 规划文本提交（change 事件）、路线生成/确认/候选切换/调整面板多选/重新识别/更新路线
  - 完整分析输出（features/key/chords/techniques/similarTechniques/creationMethod/expression/melody/limitations）与输入文件元数据（名称/大小/MIME，不存音频内容）
  - 课程：打开/完成/完成前检查确认（含用户确认结果）/草稿保存
  - 练习：参数改动（change 提交）、播放/检查、动机点音/播放/检查、选择选项、练习文本提交/检查、清单勾选
  - 工程：创建、音符增删、和弦/贝斯修改、清空小节、常见进行、调外音吸附、试听/循环/节拍器、播放、检查（输入工程摘要 + 输出 level/message/issues）、版本保存/恢复（含工程摘要）、MIDI/JSON 导入导出（文件元数据 + 结果摘要）、清空
  - 微理论展开、探索音/写入工程/即兴、自评/CAT/哼唱/节拍拍击、展示作品保存（输入说明/版本 + 输出快照摘要）
- 个人中心过程记录 UI：8 类筛选（分析路线/课程练习/工程编辑/检查版本/导入导出/评估展示/会话视图）、最近 30 条、每条可展开查看 input/output JSON 明细（展开动作也记录 `event_detail_opened`）、导出 schemaVersion 2 完整 JSON（记录 `events_exported`）。
- 验证：原有 144 项测试全部通过；无头 Firefox E2E 验证事件字段齐全（seq/sessionId/input/output）、分析完整输出 7 个顶层字段、检查事件输入/输出齐全、筛选与明细展开正常。


### 2026-12-15 Phase 2 起步：音频与文本意图评估基线

- 新增 `prototype/eval-audio.js`（WAV 16-bit PCM 解析 + 调性/BPM/和弦/技法/单音旋律标注对比）与 `docs/eval/audio-baseline.json`：2 个合成示例全部命中（demo-4536251：C 大调/99 BPM/和弦 exact F1=1/6 技法 F1=1；demo-monophonic-melody：A 小调命中允许集合/60 BPM/旋律 6/6、0.6 cents）。明确仅回归基线，不代表商业原曲。
- 新增 `prototype/eval-intent-data.js`（46 条中文表达，7 类意图 + generic）与 `prototype/eval-intent.js`、`docs/eval/intent-baseline.json`：初版规则 Top-1 83%，补充常见同义词（孤单/怀念/期待/慌/炸了 等）后 100%。
- 新增 `package.json` npm 脚本 `test / eval:audio / eval:intent / sample:audio / sample:midi`（无依赖），新增 `docs/eval/README.md` 说明基线与缺口。
- 测试：全部 144 项通过；评估脚本可重复运行。


### 2026-12-15 Phase 2 进展：音频评估集扩充、分析器修复与 E2E 冒烟入库

- 新增 `prototype/samples/make-eval-samples.js` 生成 4 个合成评估样本（G 大调 6415 / D 小调慢歌 / C 大调借用 Ab / 噪声短促动机），`eval-audio.js` 扩展到 6 个案例，`docs/eval/audio-baseline.json` 全部命中（调性/BPM 误差 ≤1/和弦 exact F1=1/技法/单音旋律）。
- 评估驱动修复 `audio-analysis.js`：
  1. chroma 改为谱峰 + 抛物线插值 + 分数半音权重，修复低采样率下 C→Em、D→F#m 等低音误映射；
  2. 速度估计改为小数 lag 插值 + 倍速纠偏，修复 120 BPM 被判成 60 BPM；
  3. 调性检测改为 Pearson 相关 + 结尾和弦/和弦拟合校正，修复 C 大调 4536251 被判成 G 大调。
- 新增 `scripts/e2e_smoke.py`（标准库 + geckodriver，无 selenium）：自动/复用本地服务，跑通音频分析→路线→第一课→工程预填→编辑器套用 1645→检查/微理论→个人中心评估/展示/事件日志校验；`npm run e2e` 通过。
- `package.json` 增加 `e2e` 脚本；文档 `docs/eval/README.md`、`prototype/README.md`、`README.md`、演进计划同步。


### 2026-12-15 Phase 2 进展：课程内容 v1 起步 & 外部音频评估标注接入

- `demo-data.js` 新增 `LESSON_CONTENT`：为 15 节核心课程补充 `steps`（3 步动作）、`listeningPrompt`（聆听任务）、`successCriteria`（完成标准）；`buildRoute` 生成的课程继承这些字段；`SYSTEM_LESSONS` 同步。
- 学习面板新增“本课 N 步”卡片、完成标准高亮、示例片段下方“聆听任务”提示；新增相应 CSS。
- `eval-audio.js` 支持加载外部标注：默认读取 `prototype/samples/eval-cases.json`（或 `--cases <file>`），与 6 个内置合成案例合并评估；新增模板 `prototype/samples/eval-cases.example.json` 与 `docs/eval/README.md` 使用说明（授权/公共领域 16-bit PCM WAV）。
- 测试：Demo 74 项通过（新增课程内容字段与路线继承测试）；全部 145 项通过；E2E smoke 继续通过。


### 2026-12-15 Phase 2 进展：LLM 只读契约与后端契约草案

- 新增 `prototype/llm-contract.js` + `llm-contract-test.js`（7 项）：
  - `buildIntentPrompt`：只读系统提示 + 允许 intent/technique + 6 轴响应 schema；
  - `validateIntentResponse`：code fence 解析、2–4 候选归一化 100、未知 intent 拒绝、轴夹取 [-1,1]、技法过滤；任何写音符/工程/音频字段（writeMidi/writeNotes/apply/renderAudio/audio/midi/melody/notes/projectPatch）直接拒绝；
  - `toRouteInput`：转成 `DEMO.buildRoute` 只读输入。
- 新增 `docs/theory/03_backend_contract_draft.md`：最小实体表（users/routes/project/version/events/feedback/assessments/showcases/可选 audio_assets）、API 草案（auth/routes/progress/projects/events batch/assessments/showcases）、事件 v2 后端映射、乐观锁与游客迁移、隐私合规、Phase 3 最小落地顺序与待决策问题。
- `package.json` test 脚本加入 llm-contract-test；README/prototype README/演进计划同步。


### 2026-12-15 Phase 2 进展：数据隐私导出与音频分析报告导出

- 个人中心新增“数据与隐私（本地）”卡：设置 `participantId`（用户测试编号）、导出全部本地数据 `music-learning-data-<U1|local>.json`（routes/projects/versions/works/feedback/events/assessment/showcase/exploration/system，记录 `user_data_exported`）、清空全部本地数据（含停止音频与清理任务，记录 reset 前状态清理）。
- 音频分析报告新增“导出分析报告 JSON”按钮（features/techniques/similarTechniques/creationMethod/expression/melody/limitations，记录 `analysis_exported`）。
- `docs/research/user-test-v0.md` 更新：测试者填写 participantId、导出全部本地数据作为测试复盘包、测试后清空本地数据。
- E2E smoke 增加分析报告导出按钮与隐私卡检查并保持通过；全部 152 项测试通过。


### 2026-12-15 Phase 2 进展：LLM 客户端适配器与自动回退

- 新增 `prototype/llm-client.js`：`normalizeConfig` / `callChat` / `analyzeIntent`；构造只读 prompt、调用 OpenAI 兼容 Chat Completions（默认 DeepSeek endpoint，可配 endpoint/model/apiKey/timeout）、强制走 `LLMContract.validateIntentResponse` 校验；任何失败自动 fallback 到规则分类；不内置 Key。
- 新增 `prototype/llm-client-test.js`（7 项，全部 mock fetch，无真实网络）：合法响应归一化+只读 routeInput、越权字段 fallback、HTTP 500 fallback/error、网络异常/缺 content、code fence、未知 intent invalid。
- `eval-intent.js` 支持 `--llm [--limit N]`：无 Key 时安全跳过；有 Key 输出 `docs/eval/intent-llm.json`（llm/fallback/error 计数、Top1/Top3、失败样本）；`package.json` 增加 `eval:intent:llm` 并更新 `test`。


### 2026-12-15 Phase 2 进展：系统路线扩到 8 节 + 项目完整性检查

- `SYSTEM_IDS` 扩为 8 节：emotion-map → space → low-pulse → motif → structure → arrangement → feedback → finish（每节继承 3 步/聆听任务/完成标准）。
- 新增 `scripts/check_project.js`（无需依赖）：检查 prototype/scripts 全部 JS 语法（node --check）、demo.html 静态资源引用与关键脚本顺序、package.json script 引用的本地文件存在；`package.json` 增加 `check` 并置于 `test` 之前。
- 测试：新增检查脚本后 `npm test` 仍全套通过（159 项 + 完整性检查）；E2E smoke 通过。


### 2026-12-15 Phase 2 进展：模块化第 1 步与解析器健壮性

- 从 `demo.js` 抽出 `prototype/event-model.js`（EVENT_LABELS / EVENT_CATEGORIES / eventCategory / formatDateTime），`demo.html` 加载顺序与 `scripts/check_project.js` 校验同步；新增 `event-model-test.js`（3 项）。
- 修复 `formatDateTime` 对空/null 输入返回空字符串；恢复并保留个人中心隐私/导出函数（E2E smoke 重新通过）。
- 新增健壮性测试：`test-logic.js` 随机/截断 MIDI 字节 60 组不崩溃且只抛明确错误；`demo-test.js` JSON 导入异常字段类型回退默认值、200 音旋律截断到 64。
- 测试总计 164 项（31+19+75+15+7+3+7+7）+ 项目完整性检查；E2E smoke 通过。


### 2026-12-15 教学音频资产库（路线 1）与素材路线评估

- 新增 `scripts/build-teaching-assets.js` 生成 16 个原创合成教学资产到 `prototype/assets/`（A 层 11 个：单音/音程/音阶/分解/节奏，0.5–3s；B 层 5 个：4–8 小节可循环动机/乐句，5–20s，含 C 大调 1645 8 小节与借用和弦 Ab/Eb 示例），每个资产含 16kHz 16-bit WAV、format 0 MIDI、完整 manifest 元数据（bpm/调性/音阶/拍数/音符网格/循环点/难度/乐器/license=original-synthetic-cc0）。
- 新增 `scripts/test-teaching-assets.js`（4 项）校验分层/文件/WAV 头/时长/循环点/MIDI/A 层音程/ B 层网格，并纳入 `npm test`。
- 新增 `docs/assets/README.md`：三条素材路线评估（1 自建推荐/2 CC0-CC-BY 补充规则/3 委托与付费 Layer C）、元数据 schema、授权登记字段与风控规则；当前不引入第三方音频。
- LLM Key 配置：新增 `.env.example` / `.env`（gitignored）与 `eval-intent.js` .env 读取；复制 `.env.example` 为 `.env` 填 `DEEPSEEK_API_KEY` 后运行 `npm run eval:intent:llm -- --limit 10`。


### 2026-12-15 教学资产库接入前端

- `build-teaching-assets.js` 额外生成 `prototype/assets/manifest.js`（window.TEACHING_ASSETS，file:// 可用）；`demo.html` 加载顺序与 `check_project.js` 同步。
- 学习中心新增“教学片段库”卡片：Layer B 直接展示、Layer A 折叠，16 个资产可播放/停止，播放记录 `teaching_asset_played`（归入 lesson 类事件）。
- 学习面板每节课示例片段下方增加资产库聆听片段说明与“播放资产库片段”按钮（LESSON_ASSET_IDS 映射 15 节课程）。
- E2E smoke 增加课程资产按钮与学习中心 16 张资产卡校验，全部通过；测试仍 164 项 + 完整性/资产检查。


### 2026-12-15 Layer A 听辨小测接入

- `assessment.js` 新增 `EAR_TRAIN_BANK`（7 题：3 音程 + 2 分解和弦性质 + 2 音阶调性）、`pickEarQuestion`（避免连续同题）、`getEarQuestion`、`scoreEarAnswer`、`summarizeEarTest`；新增测试 2 项（评估测试 7→9）。
- 个人中心评估卡新增“5. 听辨小测（基于教学资产库 Layer A）”：播放资产片段→选择答案→反馈与累计正确率/分类正确率；状态存于 `assessment.earTest`，事件 `ear_test_answered`（归入 assessment 类）。
- E2E 冒烟检查评估卡含听辨小测区域；手动 E2E 验证抽题/作答/累计/错误反馈正常。总测试 166 项 + 资产 4 项 + 完整性检查。

### 2026-12-15 教学资产多速度变体与听辨雷达融合

- 教学资产库扩充到 21 个（Layer A 11 + Layer B 10）：B 层新增 5 个同旋律多速度变体——`motif-c-major-70bpm-4bars`、`motif-c-major-120bpm-4bars`、`motif-a-minor-70bpm-4bars`、`motif-g-major-90bpm-4bars`、`phrase-c-major-1645-110bpm-8bars`；每项仍输出 16kHz 16-bit WAV、format 0 MIDI 并写入 manifest。
- `assessment.js` 的 `buildRadarScores` 融合听辨小测：音程类样本 ≥2 题时按 `accuracy × 5` 与自评“音高”取均值；三和弦/音阶类样本各 ≥2 题时取均值融入“和声”，并设置 `sources.earTest = true`；样本不足不融合，保持雷达可解释性。
- 新增评估测试 1 项（总评估 10 项、全套 167 项）；E2E smoke 资产卡片断言更新为 ≥21。
- 说明：3/4 拍与 6/8 拍资产需先扩展工程节拍网格与 MIDI 导出逻辑，留作后续。

### 2026-12-15 3/4 与 6/8 拍教学资产 + MIDI 拍号支持

- `logic.js` 新增 `METERS` / `parseMeter`，`buildMidi` 写入拍号元事件（FF 58）并按 `beats × 4 / beatUnit` 计算小节 tick；`parseMidi` 解析拍号并返回 `meter`、`stepsPerBar`、`timeSignature`；`extractProjectFromMidi` 按解析出的拍号计算小节边界。
- 教学资产库扩至 23 个（Layer A 11 + Layer B 12）：新增 `motif-c-major-waltz-3-4-90bpm-4bars`（3/4）与 `motif-a-minor-6-8-100bpm-4bars`（6/8），每小节 6 个八分格，BPM 以四分音符计；前端资产卡显示拍号。
- 测试：`test-logic.js` 新增拍号导出/解析回环测试（32 项）；`test-teaching-assets.js` 新增拍号资产与 MIDI 元数据一致性检查（5 项）；总单测 168 项 + 资产 5 项，E2E 资产卡断言更新为 ≥23。

### 2026-12-15 存储适配层（Phase 2 前端工程化）+ 6/8 乐句重排

- 新增 `prototype/storage-adapter.js`（UMD）：`createAdapter({ key, backend })` 提供 `load/save/clear/isPersistent/getLastError`；默认使用 localStorage，写入 `{ schemaVersion: 2, savedAt, state }` 信封，兼容读取旧版裸 state；损坏 JSON 返回 null 并记录错误；localStorage 不可用/配额失败时退回内存后端，`kind` 标识 `localStorage | custom | memory`。
- `demo.js` 全部持久化操作（load/save/清空全部数据/重置）切换到适配器；隐私卡根据 `isPersistent()` 显示“本地存储 localStorage”或“仅当前内存”；`defaultState` 增加 `schemaVersion: 2`。
- 新增 `prototype/storage-adapter-test.js`（5 项：信封读写、旧数据兼容、损坏数据、清空隔离、写入失败/内存降级），接入 `npm test`；`demo.html` 在 `event-model.js` 后加载适配器；E2E 事件校验兼容存储信封（`raw.state || raw`）。
- 6/8 资产 `motif-a-minor-6-8-100bpm-4bars` 的旋律改为 3+3 八分音符分组（每小节两个附点四分音符大拍），与 3/4 每小节 3 个四分律动形成可听辨对比；重新生成资产。
- 测试：项目完整性 36 个 JS 文件通过；资产一致性 5 项；单测 173 项（32+19+75+15+10+3+5+7+7）；E2E smoke 通过（资产卡 23 张、事件 12 条）。

### 2026-12-15 状态模型抽离（Phase 2 模块化第 3 步）

- 新增 `prototype/state-model.js`（UMD）：`createDefaultState()` 与 `normalizeState(saved, { schemaVersion })`；从 `demo.js` 迁出默认状态工厂、旧/残缺数据合并、刷新后音频临时字段清理（audioUrl/audioAnalysis/audioAnalyzing/audioError/audioSelectedIntents）、音频路线 `routeSource` 回退 text、事件裁剪到最近 1000 条、assessment/earTest/exploration/practice/planner 嵌套补齐、sessionId/participantId 兼容。
- `demo.js`：`defaultState()` 与 `load()` 改为委托 `window.StateModel`；`demo.html` 在 `storage-adapter.js` 后加载 `state-model.js`。
- 新增 `prototype/state-model-test.js`（5 项：默认状态独立性、空/非法输入、路线/工程保留、音频临时字段清理与部分 planner 回填、事件裁剪与嵌套修复），接入 `npm test`。
- 测试：项目完整性 38 个 JS 文件通过；资产一致性 5 项；单测 178 项（32+19+75+15+10+3+5+5+7+7）；E2E smoke 通过。

### 2026-12-15 雷达视图抽离（Phase 2 模块化第 4 步）

- 新增 `prototype/radar-view.js`（UMD）：`createRadarGeometry(dims, { order, labels, cx, cy, radius })` 输出 viewBox、5 层网格、轴、标签、值多边形与点（分数夹取 0–5，非法值按 0）；`renderRadarSvg(doc, dims, options)` 用传入 document 构建 SVG 节点，不直接依赖全局 document。
- `demo.js` 的 `renderRadarSvg(dims)` 精简为调用 `RadarView.renderRadarSvg(document, dims, { order: ASSESS.DIM_ORDER })`；`demo.html` 在 `state-model.js` 后加载 `radar-view.js`。
- 新增 `prototype/radar-view-test.js`（4 项：几何数量/标签、角度与夹取、自定义维度/半径、伪 DOM 渲染 SVG 属性与文本），接入 `npm test`。
- 测试：项目完整性 40 个 JS 文件通过；资产一致性 5 项；单测 182 项（32+19+75+15+10+3+5+4+5+7+7）；E2E smoke 通过。

### 2026-12-15 音频报告逻辑抽离（Phase 2 模块化第 5 步）

- 新增 `prototype/audio-report.js`（UMD）：`compactSummary(analysis, fileName)`（路由/本地摘要：和弦前 8、技法精简、旋律前 120 音，残缺对象不抛异常）、`buildAnalysisReport(result, meta)`（导出 JSON 结构，支持传入 exportedAt/fileName）、`buildMetricRows(features)`（8 行分析面板指标文案：时长截断提示、速度置信度、调性低置信、和弦 10 项截断）。`demo.js` 的 `compactAudioSummary`、`exportAudioAnalysisReport`、分析面板指标渲染改为委托。
- 新增 `prototype/audio-report-test.js`（4 项）并接入 `npm test`；`demo.html` 在 `radar-view.js` 后加载 `audio-report.js`。
- 测试：项目完整性 42 个 JS 文件通过；资产一致性 5 项；单测 186 项（32+19+75+15+10+3+5+4+4+5+7+7）；E2E smoke 通过。

### 2026-12-15 教学资产目录抽离（Phase 2 模块化第 6 步）

- 新增 `prototype/asset-catalog.js`（UMD）：`LESSON_ASSET_IDS`（从 demo.js 迁出）、`findAsset`、`assetForLesson`、`groupByLayer`、`layerCount`、`assetMetaLine`、`lessonAssetLine`；manifest 由调用方传入，不依赖 DOM。
- `demo.js` 资产库卡片渲染、Layer A 折叠计数、课程内“资产库聆听片段”查找与文案改为委托 `AssetCatalog`；`demo.html` 在 `assets/manifest.js` 前加载 `asset-catalog.js`。
- 新增 `prototype/asset-catalog-test.js`（4 项：查找/空输入、分层计数与顺序、卡片元数据文案、课程映射完整性），接入 `npm test`。
- 测试：项目完整性 44 个 JS 文件通过；资产一致性 5 项；单测 190 项（32+19+75+15+10+3+5+4+4+4+5+7+7）；E2E smoke 通过（23 张资产卡）。

### 2026-12-15 本地数据导出抽离（Phase 2 模块化第 7 步）

- 新增 `prototype/data-export.js`（UMD）：`buildUserDataExport(state, { exportedAt })`（工程白名单投影、跳过空工程、缺省兜底）、`buildExportFileName(participantId)`（非法字符清理、中文/空值回退 local）、`summarizeExport(payload)`（events/routes/projects/works/feedback/hasShowcase 计数）、`buildExportResult(state)`（组合 payload/fileName/summary）。
- `demo.js` 的 `buildUserDataExport()` 与 `exportAllData()` 改为委托 `DataExport`；事件 `user_data_exported` 输出字段保持 `fileName + 摘要`；`demo.html` 在 `asset-catalog.js` 后加载 `data-export.js`。
- 新增 `prototype/data-export-test.js`（4 项），接入 `npm test`。
- 测试：项目完整性 46 个 JS 文件通过；资产一致性 5 项；单测 194 项（32+19+75+15+10+3+5+4+4+4+4+5+7+7）；E2E smoke 通过。

### 2026-12-15 听辨作答纯函数 + E2E 覆盖扩展（Phase 2）

- `assessment.js` 新增 `applyEarAnswer(earTest, question, chosenId)` 纯函数：不修改入参，累计 attempts/correct/byCategory/last 并返回 result/expectedLabel/chosenLabel；`demo.js` 听辨选项点击逻辑改为调用该函数；`assessment-test.js` 新增 1 项（总 11 项，全套 195 项）。
- `scripts/e2e_smoke.py` 扩展：
  - 个人中心抽听辨题→点击选项→校验 attempts=1、last、分类与“已答 1 题”汇总；
  - 点击“导出全部本地数据”→校验 `user_data_exported` 事件（input/output/fileName）与存储信封 `schemaVersion=2 + state`；
  - 事件校验增加 `ear_test_answered`、`user_data_exported`、`envelopeOk`；
  - 资产库校验增加 3/4、6/8 卡片元数据与播放按钮、多速度变体卡片（>=4）、全部卡片有播放按钮。
- 验证：项目完整性 46 个 JS 文件；资产一致性 5 项；单测 195 项（32+19+75+15+11+3+5+4+4+4+4+5+7+7）；E2E smoke 通过（23 卡、15 条事件）。

### 2026-12-15 工程编辑器选项抽离（Phase 2 模块化第 8 步）

- 新增 `prototype/editor-options.js`（UMD）：`computePitchRange(project)`（空工程默认 C4–C5+2 半音边距即 58–74；随旋律扩展并夹取 36–84，忽略非法 pitch）、`orderedChordOptions` / `orderedBassOptions`（常用项固定顺序优先、其余排序、当前值不在列表时置顶）、`noteLengthOptions`、`progressionOptions`。
- `demo.js` 的 `renderProjectEditor` 中音高范围、和弦/贝斯下拉排序、新音符时值选项、常见进行选项改为委托 `EditorOptions`；`demo.html` 在 `data-export.js` 后加载 `editor-options.js`。
- 新增 `prototype/editor-options-test.js`（4 项），接入 `npm test`。
- 测试：项目完整性 48 个 JS 文件通过；资产一致性 5 项；单测 199 项（32+19+75+15+11+3+5+4+4+4+4+4+5+7+7）；E2E smoke 通过。

### 2026-12-15 路线规划逻辑抽离（Phase 2 模块化第 9 步）

- 新增 `prototype/planner-model.js`（UMD）：`findCase(cases,id)`、`resolveSelectedIntents`、`uniqueTechniques`、`buildCaseRouteInput(planner, caseData, selectedIntents)`、`buildAudioRouteInput(planner, selectedIntents, summary)`、`saveRouteToState(state, route)`；全部纯逻辑、不依赖 DOM。
- `demo.js` 的 `findSongCase`、`buildCaseRoute`、`buildPlannerRoute`（意图选择/音频分支）、`uniqueTechniques`、`saveRoute` 改为委托；`demo.html` 在 `editor-options.js` 后加载 `planner-model.js`。
- 新增 `prototype/planner-model-test.js`（6 项），接入 `npm test`。
- 测试：项目完整性 50 个 JS 文件通过；资产一致性 5 项；单测 205 项（32+19+75+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E smoke 通过。

### 2026-12-15 音频评估基线扩充到 8 例并纳入测试门禁

- `prototype/samples/make-eval-samples.js` 新增 `eval-fmajor-251.wav`（F 大调 96 BPM，Gm-C-F-Dm 两遍）与 `eval-cmajor-251.wav`（C 大调 84 BPM，Dm-G-C-Am 两遍），补充降号调与 2-5-1 进行覆盖；生成 2 个新 WAV。
- `prototype/eval-audio.js` CASE 增至 8 个；注：末小节主和弦持续两小节会被和弦段合并，期望序列按 7 个和弦段标注；`summary.caveat` 改为动态案例数。重新运行后 8 例全部命中（F 大调：key HIT、BPM 94 vs 96、和弦 exact；C 大调：key HIT、BPM 85 vs 84、和弦 exact）。
- 新增 `scripts/test-eval-baseline.js`（无依赖）：对内置 8 例断言调性/BPM/和弦精确序列/技法 recall 与 F1/旋律精确序列，纳入 `npm test` 开头；`docs/eval/audio-baseline.json` 重新生成。
- 验证：项目完整性 51 个 JS 文件；资产一致性 5 项；音频基线回归 8 例；单测 205 项（32+19+75+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E smoke 通过。

### 2026-12-15 工程化前收口（Phase 2 就绪评估）

- 新增 `docs/theory/04_pre_engineering_readiness.md`：模块化盘点、质量门禁实测（51 个 JS 文件 / 资产 5 项 / 音频基线 8 例 / 单测 205 项 / E2E / eval:audio 8 例 / eval:intent 46 条 100%）、Phase 2 出口条件对照、工程化前必须/建议事项、Phase 3 建议顺序与明确不做项。
- 结论：纯前端原型与可替换存储/状态/纯逻辑模块已收口，可做 Phase 3 技术准备；正式启动后端前仍建议完成 5 人用户测试、资源登记与真实评估数据补齐（LLM 对比、真实授权音频标注集）。
- `README.md` 与 `02_evolution_plan.md` 已加入链接；`npm run eval:intent` 复跑输出写入 `docs/eval/intent-baseline.json`（46 条 Top-1 100%）。
- 至此 Phase 2 可落地前端/评估项已全部推进到工程化前；剩余事项均需要真人、API Key、授权音频或后端资源决策。

### 2026-12-15 自定义乐段与基础配器（钢琴/吉他/贝斯/鼓组）

- `demo-data.js` 新增工程配器模型：`sections`（默认 A 段 4 + B 段 4，`normalizeSections`/`sectionAtBar`/`setProjectSectionName`/`setProjectSectionBars`/`addProjectSection`/`removeProjectSection`，总 8 小节不变）、`instruments`（主旋律 piano/guitar/synth；和弦 piano/guitar/pad；贝斯 bass/synthBass）、`tracks.drums`（每小节 pattern：none/basic/halfTime/fourOnFloor；`setProjectInstrument`/`setProjectDrumsAll`/`setProjectDrumBar`）；`ensureProjectDesign` 兼容旧工程与 JSON 导入；`projectToLoopConfig/projectBarConfig/projectToMidiProject` 输出配器与鼓组；`compareProjects/applyProjectSnapshot` 纳入乐段/音色/鼓组。
- `journey-audio.js`：`scheduleVoice` 增加乐器预设（钢琴/吉他/铺底/贝斯/合成低音/合成主音）与 `scheduleDrum`（kick/snare/hat 噪声与振荡器合成），`scheduleLoop` 按 `instruments`/`drums` 排程。
- `logic.js`：`buildMidi` 支持 `drums` 写入 channel 9（底鼓 36 / 军鼓 38 / 踩镲 42，8 分网格），`extractProjectFromMidi` 跳过 channel 9 避免误判和弦/贝斯；新增 MIDI 鼓组导出测试（logic 33 项）。
- `demo.js` 工程条新增“乐段与配器”UI：乐段改名/调小节数/添加/删除，主旋律/和弦/贝斯音色下拉，全曲鼓组下拉；小节显示乐段标签；事件 `project_section_changed` / `project_instrument_changed` / `project_drums_changed` 加入 `event-model.js` 与分类；`data-export.js` 导出补充 sections/instruments。
- E2E 新增：乐段改名、乐器切吉他、鼓组切 basic、添加乐段（3 段合计 8 小节）与事件/状态校验；`scripts/e2e_smoke.py` 通过（19 条事件）。
- 测试：项目完整性 51 个 JS 文件；资产 5 项；音频基线 8 例；单测 211 项（33+19+80+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E smoke 通过。

### 2026-12-15 逐小节鼓组 / fill / 自定义总小节数（4–16）

- `demo-data.js`：`DRUM_PATTERNS` 新增 `fill` 与 `short` 短标签（`drumPatternShort`）；新增 `setProjectBars(project, bars)`（4–16 小节：扩展循环已有和弦/贝斯/鼓组，缩小截断并移除超界旋律并返回 `removedMelody`；`compareProjects` 对比总小节数；`applyProjectSnapshot` 恢复 `bars`；`analyzeProject` 改为按 `project.bars` 计算前后半/小节密度/贝斯冲突；`importProjectJson` 支持 `raw.bars` 并规范化旋律/和弦/贝斯/鼓组/乐段长度）。
- `demo.js` 工程条新增“工程总小节数（4–16）”数字输入，事件 `project_bars_changed`；编辑器内新增“第 N 小节鼓组”逐小节选择（`setProjectDrumBar`），工程小节显示鼓组短标签（如“鼓 过门”）；JSON 导入同步 `bars/sections/instruments`；展示作品快照保留原总小节数。
- `logic.js` 与 `journey-audio.js` 鼓组 pattern 同步加入 `fill`（底鼓 1 · 军鼓 2/4/5/6/7 · 踩镲 0–3）；MIDI 鼓组导出测试扩到 28 个 channel-9 音符。
- 测试：`test-logic.js` 33 项、`demo-test.js` 82 项，总单测 213 项；E2E 增加逐小节鼓组 fill 与总小节数 8→12 校验（21 条事件），全部通过。

### 2026-12-15 乐段复制与段落级试听/循环

- `demo-data.js` 新增 `projectSectionConfig(project, sectionIndex)`（只取该乐段小节并把旋律小节号重映射到 0、切片 chords/bass/drums、附带 instruments/section 信息；越界返回 null）与 `duplicateProjectSection(project, index)`（复制源乐段和弦/贝斯/鼓组/旋律并追加到工程末尾，总小节数不超 16；超出返回原因且不修改；返回 addedBars/copiedNotes/addedSection）。
- 工程条“乐段与配器”每段新增按钮：试听（`audio.playLoop(sectionCfg)`，事件 `section_auditioned`）、循环（`audio.playLooping`，事件 `section_looped`）、复制（事件 `section_duplicated`）；新增事件标签与项目分类。
- 测试：`demo-test.js` 新增 `projectSectionConfig` 与 `duplicateProjectSection` 2 项（共 84 项，总单测 215 项）；E2E 新增乐段按钮存在性 + 复制 12→16 小节校验（全部通过）。

### 2026-12-15 七和弦与斜杠转位和弦

- `logic.js`：`CHORDS` 扩展 12 根音 × maj7/m7/属七（12 音程 `[0,4,7,11] / [0,3,7,10] / [0,4,7,10]`，quality 仍归 major/minor 家族），并加入常用转位斜杠和弦 `C/E,C/G,F/A,F/C,G/B,G/D,Am/C,Am/E,Dm/F,Em/G`（保留本体音程 + `slashBass`）；MIDI 导入和弦轨允许 3 或 4 音分组（支持七和弦四音轨识别）。
- `demo-data.js`：新增 `chordRootName`；`bassForChord` 与 `chordRootPitchClass` 支持斜杠转位低音（`C/E → E3`，检查器按转位低音比对）；`isMinorChordName` 支持 `Am7` 并排除 `Cmaj7`；七和弦/转位参与工程播放、MIDI 导出导入与检查。
- 测试：`demo-test.js` 新增 3 项（共 87 项，总单测 218 项）；验证七和弦音程、斜杠低音与检查器、MIDI 四音和弦轨回环。

### 2026-12-15 扩展合成音色与切分鼓组

- `demo-data.js` `INSTRUMENT_OPTIONS` 扩充：主旋律新增 electricPiano / distortionGuitar / strings；和弦新增 electricPiano / organ / strings；贝斯新增 pickedBass；`DRUM_PATTERNS` 新增 `syncopated`（切分律动，底鼓 0/3/6、军鼓 2/5、踩镲八分）。
- `journey-audio.js` `INSTRUMENT_PRESETS` 同步新增 5 个音色预设（电钢琴、失真吉他、弦乐、风琴、拨弦贝斯），鼓组 pattern map 加入 syncopated；`logic.js` DRUM_MIDI_PATTERNS 同步加入 syncopated。
- 测试：`demo-test.js` 新增扩展音色/切分鼓组配置测试（共 88 项，总单测 219 项）；`test-logic.js` 鼓组 MIDI 断言扩到 syncopated（13 个 channel-9 音符）；mock AudioContext 验证 Cmaj7/C/E + 新音色 + syncopated/fill 排程正常；E2E 通过。

### 2026-12-15 乐段重排与用户测试/后端契约同步

- `demo-data.js` 新增 `reorderProjectSections(project, fromIndex, toIndex)` 与 `moveProjectSection(project, index, delta)`：按乐段切分旋律/和弦/贝斯/鼓组并随乐段整体搬移，重建数组与 startBar（支持不同长度乐段互换），越界不变；工程条每段新增“上移/下移”按钮（首/尾禁用），事件复用 `project_section_changed`（action=move）。
- 测试：`demo-test.js` 新增乐段重排 1 项（共 89 项，总单测 220 项）；E2E 乐段按钮断言加入上移/下移并通过。
- 文档同步：`docs/research/user-test-v0.md` 补充新功能可选观察项与“4–16 小节（默认 8）”口径；`docs/theory/03_backend_contract_draft.md` 补充工程 JSON 扩展字段（bars/sections/instruments/tracks.drums、新事件）字段说明。

### 2026-12-16 歌曲制作五阶段演进计划（8 小节学习闭环）

- 新增 `docs/theory/05_song_production_evolution_plan.md`：以“词曲 → 编曲 → 录音 → 混音 → 母带”为五阶段目标，明确学习阶段固定 8 小节（默认 A/B 各 4 小节，4–16 仅进阶实验），同一工程贯穿五阶段、每课只改一个变量、版本快照 A/B 快速迭代。
- 现状盘点：作词 L1（仅占位课）、作曲 L2、编曲 L2、录音 L0（仅测评录音）、混音 L0、母带 L1；缺口包括歌词轨与对位/可唱性检查、段落级配器开关与轨道基础参数、离线 WAV 导出、音频轨录音/导入、轻量调音台与混音诊断、母带总线/响度反馈与 DAW 交接包。
- 路线：Phase A（P0）词曲+编曲 8 小节闭环与离线 WAV；Phase B（P1）音频轨录音/导入、轻量调音台、混音诊断与导出；Phase C（P2）轻量母带、成品 WAV 与 DAW 交接包；完整歌拼接、云端音频与专业母带放后续 Phase D。
- 文档给出工程数据模型扩展（lyrics/audioTracks/mix/sections.role）、新纯函数模块划分（lyrics-model/vocal-check/mix-model/audio-track-model/offline-render/loudness）、教学模板、质量门禁、风险与里程碑；README 已加入入口链接。

### 2026-12-16 固化项目级开发原则（CLAUDE.md）

- 新增项目根目录 `CLAUDE.md`：每次会话自动加载，固化三条强制原则——①数据库禁用物理外键（只用逻辑 ID + 应用层/事务保证一致性）；②所有环节可量化、可追溯、可测试、可检测；③不硬编码、先复用现有架构层次、禁止重复造轮子。
- 同一原则已写入 `docs/theory/05_song_production_evolution_plan.md` 第 10 节，约束 Phase A/B/C/D 的实现与测试。

### 2026-12-16 补充技术栈与轻后端策略

- `docs/theory/05_song_production_evolution_plan.md` 新增 3.4 节：前端沿用原生 HTML/CSS/JS（UMD、零构建依赖）；音频用 Web Audio / OfflineAudioContext / MediaRecorder / IndexedDB；Phase A–C 纯本地、不依赖后端；后端按需再从单个最小 FastAPI + SQLAlchemy ORM 服务起步（独立 MySQL 库、禁止物理外键、Redis/MinIO/Java BFF 按需且逻辑隔离，不做微服务拆分，不改共享中间件）。
- `CLAUDE.md` 项目约定速查同步技术栈与轻后端约束。

### 2026-12-16 Phase A（P0）落地：8 小节词曲/编曲闭环与离线 WAV 导出

- 新增纯逻辑模块：`lyrics-model.js`（歌词轨增删改、中文按字/英文按元音组音节计数、与旋律音数量/句尾字分析）、`vocal-check.js`（舒适音域 A3–E5 可配置、>12 半音大跳、>8 拍连续乐句换气提示）、`mix-model.js`（乐段级 `tracks` 开关 + 工程级 `mix.tracks.{gain,pan,mute,solo}`，`buildBarTracks` 合并 Mute/Solo，diff 摘要）、`offline-render.js`（渲染计划、PCM16 WAV 编码、峰值保护、可注入 `OfflineContextCtor`/engine 的 `renderWav`、文件名安全化）。
- `journey-audio.js` 重构：抽出 `buildGraph` / `initWithContext`，离线用确定性脉冲，新增四轨通道条（音量/声像）与 `barTracks` 逐小节开关；实时播放、乐段/单小节试听、离线 WAV 共用排程与建图逻辑；`stop()` 断开轨道通道条。
- `demo-data.js`：`ensureProjectDesign` 补齐 `lyrics`/`mix`/乐段 `tracks`；`projectToLoopConfig` 输出 `mix` + `barTracks`；`projectSectionConfig`/`projectBarConfig` 切片 `barTracks`；`projectToMidiProject` 遵循配器开关与 Solo/Mute；`compareProjects`/`applyProjectSnapshot`/`importProjectJson`/`duplicateProjectSection` 纳入歌词、混音与乐段轨道开关；新增 `setProjectTrackMix`/`setProjectSectionTrack`/`projectBarTracks`；课程步骤（lyrics-hook/vocal-melody/arrangement/mix/finish）更新为 8 小节可操作任务。
- `demo.js`：工程条新增“歌词与词曲对位”“轨道基础参数”“导出 WAV”；新增事件 `lyrics_edited`/`lyric_check_run`/`vocal_check_run`/`section_instruments_changed`/`track_mix_changed`/`project_wav_exported`/`project_wav_export_failed`；`data-export.js` 导出 `lyrics`/`mix`；`demo.html` 脚本顺序与 `scripts/check_project.js` 同步。
- 测试：项目完整性 60 个 JS 文件；单测 247 项（33+19+92+5+6+4+6+3+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E 通过，新增歌词编辑/检查、乐段鼓组开关 + 主旋律音量 0.6、真实浏览器离线导出 WAV 事件元数据（bars/mix/barTracks/bytes/durationSec/sampleRate/channels/peakGuard）校验。
- 文档同步：`docs/theory/03_backend_contract_draft.md` 第 9 节字段与事件、`docs/research/user-test-v0.md` 可选观察项、`README.md` 能力说明、`docs/theory/05_song_production_evolution_plan.md` 第 11 节进度。

### 2026-12-16 Phase B（P1）落地：音频轨录音/导入、轻量调音台、混音诊断与分轨

- 新增 `prototype/audio-track-model.js`：音频轨元数据白名单规范化、增删改（最多 4 条）、按全曲/乐段/单小节切片 `clipsForConfig`（含裁剪/淡入淡出/相对起点）、`diffAudioTracks` 版本摘要；`prototype/audio-store.js`：IndexedDB 音频 Blob 存储适配器（可注入 backend、无 IndexedDB 退回内存）；`prototype/mix-diagnosis.js`：纯函数通道测量（峰值/RMS/峰值因数/削波）与混音诊断（低频/高频占比、动态、音频轨低频遮蔽启发式）。
- `mix-model.js` 扩展每轨 EQ（low/mid/high）、压缩（enabled/threshold/ratio）、reverbSend/delaySend，并支持动态音频轨通道与跨全部轨道 Solo；`journey-audio.js` 通道条加入三段 EQ/可选压缩/混响与延迟发送/实时 analyser 电平表，新增 `scheduleAudioClips`（srcOffset/时长/淡入淡出）与 `getTrackLevels()`；`offline-render.js` 拆分 `renderPcm` 与 `renderWav`。
- `demo-data.js` 工程纳入 `audioTracks`，`ensureProjectDesign` 规范化并注册调音通道；`projectToLoopConfig`/`projectSectionConfig`/`projectBarConfig` 输出 `audioClips` 与含音频轨的 `barTracks`；新增 `addProjectAudioTrack`/`updateProjectAudioTrack`/`removeProjectAudioTrack`；版本对比/快照恢复/JSON 导入纳入音频轨；`data-export.js` 导出 `audioTracks` 元数据（不含 Blob）。
- `demo.js` 新增：录音/导入音频轨面板（本地录音按钮、文件导入、起始小节/裁剪起点/时长/淡入淡出/类型/删除、工程小节音频标记）、调音台面板（每轨音量/声像/混响/延迟/静音/独奏/EQ/压缩/电平表/混音诊断结果）、混音 WAV 导出（预解码 IndexedDB 音频轨）、导出分轨（逐轨渲染，保留乐段配器与轨道参数）、混音诊断（离线 PCM → `audio-analysis` → `mix-diagnosis`）；播放/乐段试听/单小节试听/展示作品播放统一走 `attachAudioBuffers` 异步预解码；隐私卡说明音频存 IndexedDB 不上传；清除/重置同步清空 IndexedDB。
- 事件：新增 `audio_track_record_started/recorded/failed`、`audio_track_imported/import_failed`、`audio_track_edited`、`audio_track_removed`、`mix_diagnosis_run/failed`、`project_stems_exported/failed` 并接入事件分类与测试。
- 测试：项目完整性 66 个 JS 文件；单测 268 项（33+19+95+5+6+5+7+5+5+4+5+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E 通过，新增真实 WAV 文件导入→IndexedDB 持久化→音频轨对齐/淡入→调音台参数（音频轨音量 0.5、主旋律 EQ 低频 -3 dB、压缩开启、延迟发送 0.1）→带音频轨混音 WAV（audioClipsRendered=1）→混音诊断（metrics/issues/UI）校验。
- 文档同步：README、`03_backend_contract_draft.md`、`user-test-v0.md`、`05_song_production_evolution_plan.md` 第 11 节进度。

### 2026-12-16 Phase C（P2）落地：轻量母带、响度检查、成品 WAV 与 DAW 交接包

- 新增 `prototype/mastering-model.js`：母带参数规范化/`setProjectMastering`/`diffMastering`；近似 BS.1770 响度测量 `measureLoudness`（K-weighting 高架+高通、400ms 块/100ms 步进、-70 LUFS 绝对门限与 -10 LU 相对门限、峰值/削波/近似响度范围）；`compareToTarget` / `compareToReference` / `diagnoseMastering`。
- 新增 `prototype/daw-package.js`：`buildProjectNotes`（`music-learning-daw-handoff` v1，含工程/小节/和弦贝斯鼓组/歌词/混音/母带/音频轨元数据/分轨与 MIDI 清单/交接说明，不含音频二进制与 blobKey）、`buildDawPackageFileName`、`summarizeHandoff`。
- `journey-audio.js` 主链路：master → 母带三段 EQ → 母带压缩 → 限制器 → destination；`configureMastering` 按 `config.mastering` 配置，关闭时 EQ 0 dB/压缩默认/限制器 ratio=1 透明；实时与离线共用。
- `offline-render.js` `renderWav` 支持 `includeChannels` 返回最终声道；`demo-data.js` 工程纳入 `mastering`（ensure/播放配置/版本对比/快照/JSON 导入），`data-export.js` 导出 `mastering`。
- `demo.js` 新增母带面板：母带开关/EQ/压缩/限制器/目标响度；“检查响度与母带”“导出成品 WAV”“导出 DAW 交接包”“载入参考音频”“分析外部成品音频”；参考音频与外部音频仅在本地解码分析（不保存 Blob/不上传）；修复 Phase B 中 `decodeAudioBlob` 名称冲突（原音频分析函数保留，新增原始解码 `decodeAudioBufferFromBlob` 供音频轨/参考/外部音频使用）。
- 事件：新增 `mastering_changed`、`loudness_checked/failed`、`project_final_wav_exported/failed`、`reference_audio_loaded/load_failed`、`external_audio_analyzed/analysis_failed`、`daw_package_exported/failed`；`finish` 课程步骤更新为母带/成品/DAW 交接。
- 测试：项目完整性 70 个 JS 文件；单测 278 项（33+19+96+5+6+5+7+6+5+4+5+5+3+15+11+3+5+4+4+4+4+4+6+5+7+7）；E2E 通过，新增母带参数、参考/外部音频本地分析、响度检查、成品 WAV（final-master + 响度报告）、DAW 交接包（MIDI+5 分轨+说明 JSON）校验。
- 文档同步：README、`03_backend_contract_draft.md`、`user-test-v0.md`、`05_song_production_evolution_plan.md` 第 11 节进度。

### 2026-12-16 正式修正第一版平台定位（v1.0）

- 新增 `docs/theory/06_platform_positioning_v1.md`：第一版正式定位为**面向零基础音乐创作的音乐灵感捕获器和学习平台（类似多邻国）**。
- 两大核心支柱：① **音乐灵感捕获器**（捕获一句话/画面/情绪、哼唱/短录音、参考/上传音频、真实歌曲案例与每日提示，转成今日 8 小节练习或学习路线，并用灵感库沉淀）；② **多邻国式学习平台**（技能树/关卡、每日 5–10 分钟、连续学习、即时反馈、可重试、版本对比、里程碑；不做焦虑式游戏化）。
- 明确 8 小节实验室为核心练习场（贯穿词曲→编曲→录音→混音→母带），AI 路线规划保留为“灵感→学习路径”的功能而非平台总定义；确认 v1 范围/非目标、体验原则、信息架构方向、成功指标口径、命名口径与变更记录。
- 同步更新：`README.md` 标题/简介/主入口与入口链接、`docs/memory/00_project_brief.md` 顶部定位与第 1 节目标、`docs/theory/02_evolution_plan.md` North Star/边界、`docs/theory/05_song_production_evolution_plan.md` 顶部定位说明、`prototype/demo.html` 与 `prototype/center.html` 对外文案、`prototype/llm-contract.js` 助手名称；旧 2026-12-14 过渡定位标记为历史表述不再用于对外定位。

### 2026-12-16 新增第一版定位核心旅程 E2E 脚本

- 新增 `scripts/e2e_core_journey.py`（npm script `e2e:journey`）：复用 `e2e_smoke.py` 的 WebDriver/geckodriver 基础设施，覆盖 v1.0 定位核心用户旅程：定位文案校验 → 灵感捕获（文字入口/意图分析/路线确认）→ 第一课 8 小节工程 → 词曲（写音符/套用 1645/歌词对位/可唱性）→ 编曲（鼓组/乐段配器开关/主旋律音量）→ 音频轨导入（IndexedDB 持久化 + 对齐小节）→ 调音台参数 + 混音诊断 → 母带参数/响度检查/成品 WAV → DAW 交接包（MIDI+5 分轨+说明 JSON）→ 个人中心数据导出/关键事件/无 JS 错误；支持 `--base-url` 与 `--server-cmd`，输出 PASS 与 JSON 摘要。
- 脚本发现并修复可追溯性缺口：`demo.js` 从路线页点击“开始第一课”或路线课程卡片进入学习时补记 `lesson_opened` 事件。
- 验证：新 E2E 通过（30 条关键事件可追溯，页面 0 JS 错误）；README 测试说明同步。

### 2026-12-16 明确 v1.0 使用路径与新手引导 UI

- `demo.js` 首页新增“第一次用？按这 4 步走”引导卡（捕获灵感 → 生成学习路线 → 进入 8 小节实验室 → 试听/检查/导出），hero 文案改为灵感捕获 + 闯关学习定位，并在有进度时显示“继续上次”入口；路线规划页显示当前处于“灵感捕获 → 学习路线”并增加“没灵感？用示例音频体验”快捷入口；学习面板新增路径说明与速跳按钮（8 小节实验室 / 歌词 / 录音 / 调音台 / 母带），工程条顶部补充面板顺序说明。
- 验证：`npm test`、`scripts/e2e_core_journey.py`、`scripts/e2e_smoke.py` 全部通过。

- 修复“点击捕获灵感后看不到没灵感按钮”：新增 `openPlannerStart()`，首页/引导卡的捕获入口总是把 `planner.step` 重置为 1（`demo.js`）；路线规划第 1 步保留“没灵感？用示例音频体验”，第 2 步的示例按钮改为“没灵感？载入示例片段并分析”，并在第 2–4 步头部新增“重新选择灵感入口”按钮；导航点击 AI 路线规划且尚无路线时同样进入第 1 步。核心 E2E 增加“从第 2 步返回首页再点捕获灵感仍回到第 1 步且有没灵感按钮”的回归断言，全部测试通过。


### 2026-12-16 音频轨操作自由度增强（时间轴/波形/拍内对齐/复制/替换）

- `audio-track-model.js`：`MAX_AUDIO_TRACKS` 4→8；新增 `startStep`（0–7，小节内 1/8 格）并在规范化/增删改/`clipsForConfig`/`trackSpanBars`/`diffAudioTracks` 中支持。
- `demo.js` 音频轨面板：新增 8 小节时间轴与波形 canvas（`getAudioTrackWaveform` 缓存峰值 / `drawAudioClipWaveform` 按裁剪区间绘制）、拖动片段移动位置与左右手柄裁剪（`attachAudioClipDrag`，吸附 1/8 格）、`格(1–8)` 输入与 `◀ 1 拍 / 1 拍 ▶` 微调、复制音轨（共享 blobKey）、替换音频源（`replaceAudioTrackSource`，保留位置/淡入淡出，按引用计数清理旧 Blob）、删除引用计数保护（`isBlobKeyReferenced` 检查当前工程/版本/展示作品快照）。
- 事件：新增 `audio_track_duplicated` / `audio_track_replaced` / `audio_track_replace_failed` 并接入分类与测试。
- 测试：模型测试更新到 8 条上限与 `startStep` 切片；核心 E2E 增加拍内对齐/左右移 1 拍/复制删除副本/替换音频源断言，全部通过；同步 README、契约文档与演进计划。


### 2026-12-16 轻量原则 + 音频轨乐段级启用开关

- 用户明确方向：音频能力做轻量内置，不做插件加载/插件市场/第三方效果器体系；已写入 `CLAUDE.md` 项目约定。
- `mix-model.js`：`normalizeSectionTracks` 支持基础四轨 + 动态音频轨 id（按当前 `audioTracks` 严格同步并清理孤立键），`setProjectSectionTrack` 放开音频轨 id，`diffSectionTracks` 纳入音频轨并支持标签；`ensureProjectMix` 为乐段补齐音频轨开关，删除音频轨时自动清理。
- `audio-track-model.js`：`clipsForConfig` 新增 `isBarTrackEnabled(bar, trackId)`，按小节/乐段开关把音频片段切成连续可播段并重算相对起点/源偏移/淡入淡出；`demo-data.js` 在播放/乐段/单小节/导出配置中传入乐段开关；`demo.js` 乐段行复选框扩展到音频轨（如在副歌才打开某条人声）。
- 测试：新增 `audio-track-model` 乐段开关切片、`mix-model` 音频轨乐段开关、`demo-data` 乐段开关播放/对比集成测试；`npm test`、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。


### 2026-12-16 多轨时间轴 + 可拖动竖线播放头

- `journey-audio.js`：`scheduleLoop` / `playLoop` / `playLooping` 支持 `config.startOffsetSec`（从工程第 N 秒播放）：旋律/和弦/贝斯按与播放头交集裁剪，鼓点跳过之前事件，音频片段按播放头裁剪源偏移/时长；`playLooping` 首轮从偏移播到结尾后循环整段；返回值新增 `offsetSec/remaining`。
- `demo.js` 音频轨面板新增 `.audio-timeline-board`：工具条（▶ 从竖线处播放 / ⏹ 停止 / ↺ 回到开头 / ＋ 添加音轨 / 时间与小节拍读数和）、小节标尺与可拖动竖线播放头（标尺或手柄 pointer 拖动吸附 1/8 格，写入 `timeline_playhead_moved`），每条音频轨泳道共用同一竖线；播放时用 requestAnimationFrame 跟随 AudioContext 时间更新竖线、时间读数和 `data-playhead-sec`；工程播放/循环均从竖线位置开始；重置/清空同步重置播放头。
- 事件：新增 `timeline_playhead_moved`（project 分类）。
- 测试：`audio-engine-test` 新增 startOffsetSec 排程测试（旋律/和弦裁剪、鼓点跳过、音频片段源偏移/时长裁剪、返回 remaining）；核心 E2E 新增时间轴/标尺/竖线拖动定位/回到开头/按钮与事件断言；`npm test`、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。


### 2026-12-16 “＋ 添加音轨”改为内置软音源轨（轻量，无插件）

- 新增 `prototype/soft-synth-model.js`：内置软音源列表（钢琴/电钢/吉他/失真吉他/弦乐/铺底/风琴/合成主音/贝斯/合成贝斯/拨弦贝斯）、4 种轻量伴奏音型（长音铺底/柱式和弦/八分分解/根音脉冲）、一键组合 presets、规范化/增删改/diff、`buildSynthEvents` 跟随工程和弦生成事件（最多 6 条软音源轨）。
- 工程模型：`synthTracks` 纳入 `demo-data.js` ensure/播放配置（`synthLayers` 全曲/乐段/单小节切片 + 乐段与静音独奏过滤）/版本对比/快照/JSON 导入；`logic.js` MIDI 导出把软音源写入独立通道 3+；`daw-package.js` 说明 JSON 增加 `synthTracks` 与分轨映射；`data-export.js` 导出 `synthTracks`；`journey-audio.js` 复用合成器/通道条排程 `synthLayers`；`mix-model.js` 自动注册软音源调音通道与乐段开关。
- UI：时间轴“＋ 添加音轨”不再触发文件导入，改为滚动到“软音源轨（内置音色 + 自动伴奏）”面板；提供 5 个 `＋ 一键添加`（钢琴和弦/电钢分解/弦乐铺底/合成分解/贝斯脉冲）与自定义音色/音型/八度/名称添加，已有软音源轨可改名/换音色/换音型/换八度/删除；导入音频仍保留上方“导入音频文件”按钮。
- 事件：新增 `synth_track_added/edited/removed`；核心 E2E 新增一键添加弦乐铺底→改音型 arp/音色 synth 校验，并更新 DAW 交接包含 synthTracks=1 与 6 条分轨；`npm test`（单测 287 项，含资产 5 项共 292）、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。

### 2026-12-16 软音源轨内联到时间轴下方（不新开面板）

- `demo.js`：移除独立的“软音源轨”面板调用，把软音源添加区与已有软音源轨直接渲染在 `renderAudioTracksPanel` 的时间轴音频轨泳道下方（`.project-synth-tracks.synth-inline-section`）；每条软音源轨也有自己的 `.synth-track-timeline` 泳道，按音型把生成音符画成时间轴小块，并共用同一条标尺/竖线播放头；添加区仍含 5 个一键组合与自定义音色/音型/八度。
- `demo.css`：软音源泳道/音符块样式与内联布局；E2E 增加断言：软音源轨位于 `.synth-inline-section` 内且有 `.synth-track-timeline` 泳道；`npm test`、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。

### 2026-12-16 音轨组件合并：音频轨与软音源轨共用同一个轨道组件/时间轴

- 用户要求“不要做两个组件”：移除独立软音源面板与 `renderSoftSynthPanel`，在 `renderAudioTracksPanel` 内用同一个 `.audio-track-row` 轨道组件（controls + 共用标尺/竖线的 `.audio-track-timeline` 泳道）依次渲染音频轨与软音源轨；软音源轨以生成音符块画在同一条时间轴上，时间轴下方统一提供 `renderAddTrackControls`（内置软音源一键组合 + 自定义）。
- 说明：当前前端不是 React，而是原生 HTML/CSS/JS（UMD 纯逻辑模块 + 单一 `demo.js` 视图层，零构建）；本轮以合并组件/复用现有层次解决重复问题，不引入 React/构建链。
- 测试：核心 E2E 更新为校验软音源轨在 `.project-audio-tracks` 同一轨道列表中、无独立 `.project-synth-tracks` 面板；`npm test`、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。

### 2026-12-16 多轨时间轴标尺与泳道无缝贴合（竖线连续）

- `demo.js`：标尺与所有音频轨/软音源轨泳道放入同一个 `.audio-timeline-stack` 容器；标尺行与轨道行采用同一左右两列网格（左列轨道参数、右列时间轴），标尺与泳道左右边界完全对齐、上下零间距，竖线播放头在标尺与各泳道之间连续无断开。
- `demo.css`：移除标尺/泳道之间的横线与上下间隙，统一堆叠背景与左右分隔；E2E 新增几何断言：标尺底边与首个泳道顶边距离 ≤1.5px、左右/宽度对齐 ≤1.5px、多个泳道上下相邻无缝隙；`npm test`、`e2e_core_journey.py`、`e2e_smoke.py` 全部通过。

### 2026-12-16 方大同《Love Song》案例作品端到端实战测试

- 新增 `scripts/e2e_love_song_work.py`（npm script `e2e:love-song`）：以案例库 Love Song 为入口，通过真实 UI 操作完成 8 小节作品全流程（案例路线→借用和弦课→borrowed-cmajor 进行→钢琴卷帘逐格写入 29 音→2 句歌词与检查→配器/内置软音源→调音台与混音诊断→母带/响度检查→成品 WAV/MIDI/JSON/DAW 交接包→个人中心导出）；不注入 localStorage/不伪造状态，结果来自真实浏览器状态与事件日志。
- 测试中发现并修复：① Love Song 案例补 `key:'C major'` 并让 `createProject` 案例工程采用案例调性（原先默认 A minor）；② `renderProjectStems` 使用含全部动态通道的默认 mix 构建 `barTracks`，修复软音源轨分轨静音（峰值 0）问题，6 条分轨现在均有音频。
- 实测结果：和弦 `C Am F G C Am Ab Eb`、贝斯 `C3 A2 F2 G2 C3 A2 Ab2 Eb3`、29 个旋律音、2 句歌词 18 音节、2 条软音源轨（弦乐仅 B 段）、混音诊断 `低频 52%` 提示、响度 `-17.85 LUFS`（目标 -16，偏轻 1.85 LU）、成品 WAV 5,298,220 字节/30.035s、DAW 交接 6 分轨均有峰值、67–68 条事件可追溯、页面 0 JS 错误。
- 证据：`docs/research/love-song-case-work-result.json`、`docs/research/love-song-case-work-test.md`（含未解决提示与待改进点，不隐瞒）；`npm test`、两套 E2E 与 Love Song 测试全部通过。


### 2026-12-16 补齐工程速度/调性与母带总输出增益，响度检查与成品同口径

- `mix-model.js` 新增 `setProjectMasterGain` 并把 `master.gain` 纳入 `diffMix`；`demo-data.js` 新增 `setProjectTempo` / `setProjectKey` / `setProjectMasterGain` 包装；新增事件 `project_tempo_changed` / `project_key_changed` 并接入事件分类与测试。
- `demo.js`：工程条“乐段与配器”新增可编辑速度 BPM（30–240）与调性（大小调/多利亚）；母带面板新增“总输出增益”滑杆（0–150%）；响度检查改用与成品 WAV 相同的离线渲染参数（尾音 1.8s + 峰值保护 + includeChannels），在报告中给出可手动调整的总输出增益提示（不自动应用）。
- 重新运行 Love Song 实战测试：第一次响度 `-17.85 LUFS`（偏轻 1.85 LU）→ 按提示手动把总输出增益调到 125% → 复检 `-16.09 LUFS`（目标 -16，差 -0.09 LU，status=ok），成品 WAV 均为 `-16.09 LUFS`、峰值 `-4.32 dBFS`，6 条分轨均有峰值；70 条事件可追溯、0 JS 错误。更新 `docs/research/love-song-case-work-result.json` 与 `love-song-case-work-test.md`。
- 测试：`npm test`（单测 100 项 demo-data 等 + 全套）、`e2e_core_journey.py`（新增速度/调性编辑校验）、`e2e_love_song_work.py`、`e2e_smoke.py` 全部通过。


### 2026-12-16 混音/换气手动候选项 + DAW 交接包 ZIP 打包

- `mix-diagnosis.js` 新增 `buildMixSuggestions`：针对 low_heavy/vocal_masking/high_harsh/too_loud 生成具体参数候选项（贝斯 -20%、鼓组 -15%、和弦低频 -2dB、高频 -2dB、总输出增益约 -1dB 等）；`demo.js` 混音诊断面板显示候选项按钮，点击手动应用并写 `track_mix_changed`/`mastering_changed`（`source='mix_diagnosis_suggestion'`），不自动修改。
- `vocal-check.js` 新增长乐句换气候选项 `breath.suggestions`（具体小节/格/音高）；`renderLyricsPanel` 显示“试试：删掉第 X 小节第 Y 格的音…”按钮，点击才删除该音并写 `note_removed`（`source='vocal_breath_suggestion'`）。
- `daw-package.js` 新增纯 JS 无压缩 ZIP 实现 `buildZip` + `crc32` + `buildDawZipFileName`（UTF-8 文件名、store 模式、本地头/中央目录/EOCD）；`demo.js` 的 `exportDawHandoff` 改为单次导出 `*-daw-handoff.zip`（MIDI + 说明 JSON + 全部分轨 WAV，不再多次下载），事件补充 `packageFileName/packageBytes/packageEntries`；`renderProjectStems` 支持 `includeWav`。
- 测试：mix-diagnosis 新增候选项测试；daw-package 新增 ZIP 结构与 CRC32 测试；核心 E2E 增加“点击混音诊断候选项降低贝斯音量并记录 source”与 ZIP 包元数据断言；重跑 Love Song 测试生成 31,801,595 字节 ZIP（8 个条目）并更新证据 JSON/报告；`npm test`、`e2e_core_journey.py`、`e2e_love_song_work.py`、`e2e_smoke.py` 全部通过。


### 2026-12-16 运行时接入 LLM 只读路线分析（轻量本地代理）

- 新增 `scripts/llm_server.py`（Python 标准库）：静态服务 `prototype/` + `GET /api/llm/health` + `POST /api/llm/chat`（从 `.env` 读取 `DEEPSEEK_API_KEY`/`LLM_API_KEY`，固定 `LLM_ENDPOINT`/`LLM_MODEL` 转发，Key 不下发浏览器）。
- `demo.html` 加载 `llm-contract.js`/`llm-client.js`；`demo.js` 增加 LLM 健康探测与状态徽标（`AI：LLM 只读已连接（模型）` / `规则模式`）；文字入口“分析我的意图”优先调用 LLM 并走 `LLMContract.validateIntentResponse` 只读校验（2–4 候选、技法过滤、拒绝写工程/音频字段），失败/超时/未配置自动回退规则；新增 `routeFromLlmValue` / `analyzePlannerText`，事件新增 `llm_analysis_run`（analysis 分类），`route_generated` 写入 `aiSource`/`ai` 摘要；分析页/路线页显示 LLM 来源与只读说明。
- 修复 `llm-client.js` 浏览器默认 `fetch` 未绑定 `this` 导致的 Illegal invocation（改为绑定 window/globalThis）。
- 测试：新增 `scripts/test_llm_server.py`（mock 上游验证 health 不泄露 Key、固定模型/注入 Authorization、503/502 行为，纳入 `npm test`）；新增 `scripts/e2e_llm_intent.py`（mock 上游 + llm_server + 无头 Firefox 走通 LLM 路线并校验候选/技法过滤/事件/0 JS 错误）；真实 Key 下通过本地代理实测 `/api/llm/chat` HTTP 200（0.64s）并在浏览器实测路线 `route.ai.source=llm`、3 个候选（warm 45 / uncertain 30 / hope 25）、791ms、只读徽标展示正常。
- 当前 AI 参与边界：运行时 LLM 只接在“文字灵感→路线规划”的只读意图分析；音频分析、歌词/可唱性、混音诊断、母带响度仍为确定性规则/DSP；无生成式音频模型。


### 2026-12-16 AI 辅助扒谱 Phase 1（本地 DSP 8 小节草稿 + 置信度 + 学习化采用流程）

- 新增 `prototype/transcription-model.js`（纯逻辑）：`buildTranscriptionDraft(analysis, options)` 把 audio-analysis 的 BPM/调性/和弦/实验性单音旋律量化到 8 小节 × 8 分格草稿，输出逐小节和弦（检测/推断 + 置信度）、旋律（bar/step/pitch/len/confidence）、低置信度小节/问题/局限；`buildProjectPatch` 生成 tempo/key/chords/bass/melody patch 并支持 selectedBars；`diffDraftWithProject` / `summarizeDraft`。全部不自动写入工程、不生成音频。
- `demo-data.js` 新增 `applyTranscriptionDraft(project, draft, { selectedBars, bassForChord })`；`demo.js` 在音频分析结果下方新增“AI 辅助扒谱（8 小节草稿）”面板：生成草稿、速度/调性/引擎/低置信度摘要、逐小节和弦置信度/旋律音/`待确认` 标记、问题与局限、`试听扒谱草稿`、`采用到 8 小节工程`（采用前自动保存“采用扒谱草稿前”版本快照并切到学习页，之后可继续用钢琴卷帘/和弦编辑器修改/对比）；新音频分析开始时清空旧草稿。
- 事件新增 `transcription_generated` / `transcription_auditioned`（analysis）/ `transcription_applied`（project）并接入分类与测试。
- 测试：`transcription-model-test.js` 5 项（量化/置信度/低置信度提示/按小节 patch/差异摘要）接入 `npm test`；demo-data 新增 1 项集成测试；新增 `scripts/e2e_transcription.py`（示例音频→生成草稿→8 小节面板→采用到工程→校验 tempo/key/chords/melody/版本/事件/0 JS 错误），实测草稿摘要 `8 小节 · 100 BPM · C 大调 · 和弦 8 小节 · 旋律 17 音 · 1 个低置信度小节待确认（第 8 小节）`，采用后自动保留 `采用扒谱草稿前` 快照。


### 2026-12-16 版权/授权确认 + 可选模型训练用途同意（consent_model）

- 新增 `prototype/consent-model.js`（`POLICY_VERSION='2026-12-16-v1'`）：`audio_rights`（上传/录音版权与授权确认）与 `training_use`（去标识化扒谱结果用于改进模型训练，可选、默认关闭、可撤回）两个独立 scope；记录 `grantedAt/revokedAt/policyVersion`；`setConsent` 不可变、`hasConsent` 校验 policyVersion、`normalizeConsents` 兼容旧/损坏数据。
- `state-model.js` 默认状态增加 `consents` 并兼容旧数据（自动 require/注入 ConsentModel）；`data-export.js` 导出 consents；`event-model.js` 新增 `consent_changed` / `consent_blocked`（system 分类）。
- `demo.js`：路线规划上传/录音区增加必选授权确认勾选框 `.upload-rights-consent`、版权与授权说明折叠面板 `buildPolicyDetails()`；未勾选时阻止 `startAudioAnalysis`/录音并记录 `consent_blocked`（平台原创合成示例音频走 `platformSample` 例外）；扒谱面板（生成前即可见）与个人中心隐私卡增加可选 `.training-consent-checkbox` / `.privacy-training-consent-checkbox` 用于授予/撤回 `training_use`；`transcription_generated`/`transcription_applied` 事件写入 `trainingConsentGranted` 与 `policyVersion`；个人中心展示同意状态/时间与政策说明。
- 新增 `docs/theory/07_training_data_governance.md`：明确训练数据范围（仅去标识化扒谱结果，默认排除原始音频/歌词/个人信息）、数据集导出需筛选有效 `training_use` 同意、撤回联动删除/排除、版权与审计要求；README/`03_backend_contract_draft.md` 同步。
- 测试：新增 `consent-model-test.js`（3 项）与 state-model consents 测试，纳入 `npm test`；`e2e_transcription.py` 扩展为：未勾选授权确认上传被阻止并记录 `consent_blocked` → 勾选后上传分析成功 → 训练授权默认关闭且独立授予 → 生成草稿事件带 `trainingConsentGranted` → 采用工程；全部通过。

### 2026-12-16 开放版权音乐扒谱实测 + 缺失 BPM 回退/手动速度修正

- 实测素材：CC-BY-4.0 的 `prototype/samples/open-license/drese-midi.ogg`（Jesu geh voran，Adam Drese，ChoraleBricks，32.5 秒），附 `README.md` 署名与原始 `toml/txt` 许可元数据，仅作测试 fixture，非平台内置教学资产。
- 真实 UI 实测：本地 DSP `heuristic-dsp-v1` 输出 G 大调（0.56）、BPM `null`（0）、11 段和弦、36 个单音旋律；草稿默认 72 BPM 下为 8 小节 / 32 旋律音 / 低置信度第 2、6、7、8 小节；采用后保留“采用扒谱草稿前”快照，0 JS 错误。当前平台 LLM（DeepSeek）仅处理文字路线，不参与本次听音扒谱。
- 修复：缺失 BPM 时不再把 `Number(null)=0` 夹成 30 BPM，改为回退默认 72 BPM 并提示数拍；`transcription-model.js` 支持 `options.tempoOverride` 并返回 `bpm.source ∈ detected|manual|default`；草稿面板新增 BPM 输入与“按此速度重新生成”（限制 30–260 BPM），记录 `transcription_tempo_override` 事件；新分析/清空分析/采用后清除覆盖。
- 测试：`transcription-model-test.js` 新增缺失 BPM 回退与手动 `tempoOverride` 用例（6 项）；`event-model-test.js` 同步新事件；真实 UI 验证手动 60 BPM 重新生成（事件/网格/低置信度变化正确）。
- 报告：`docs/research/open-license-transcription-test.md` 记录素材许可、LLM 边界、可学习点、实测数据、修复前后对照与局限；README/`03_backend_contract_draft.md` 同步。

### 2026-12-16 扒谱草稿准确性修复（和弦覆盖、单音去重、旋律差异、速度范围）

- `transcription-model.js`：
  - 和弦由“小节中点命中”改为按小节区间重叠最长的片段归属，置信度 = 匹配分 × 小节覆盖率，新增 `coverage` 字段；`demo.js` 逐小节卡片显示“覆盖 XX%”。
  - `quantizeMelody` 每个八分格只保留置信度最高的音高（单音轨），合并同格多音并输出 `melody_polyphony_merged` 提示。
  - `diffDraftWithProject` 比较旋律 `bar/step/pitch/len` 内容，新增 `melody.countChanged/contentChanged`，音数相同但内容不同不再误报“一致”。
  - 导出 `MIN_TEMPO`/`MAX_TEMPO`，`demo.js` 速度输入与校验复用模型常量（30–240），修复 UI 允许 260 但模型静默夹到 240 的不一致。
- 测试：`transcription-model-test.js` 扩展至 9 项；开放版权 `drese-midi.ogg` 复测：72 BPM 默认草稿 31 旋律音 / 7 个低置信度小节 / 1 个同格多音合并；手动 60 BPM 为 33 旋律音 / 5 个低置信度小节；报告与 README 同步。

### 2026-12-16 接入本机只读 Basic Pitch ONNX 音频模型（复音音符辅助扒谱）

- 新增 `scripts/audio_model_worker.py`（numpy + onnxruntime，不依赖 TensorFlow）：stdin 读取单声道 PCM16 WAV（≤60 秒），运行 Basic Pitch 0.4.0 ICASSP 2022 NMP ONNX（`scripts/audio_model/nmp.onnx`，Apache-2.0，附 LICENSE/NOTICE/README），只读输出复音音符事件 `{start,dur,midi,confidence}`；音频仅内存处理、不落盘、不输出日志。移植 basic-pitch 分窗与音符后处理；新增 `merge_adjacent_same_pitch` 合并同音高首尾相接碎片（长音不再被拆成多个同音）。
- `scripts/llm_server.py` 新增 `GET /api/audio/health`（检查 worker/模型/依赖，不可用返回 available=false）与 `POST /api/audio/analyze`（≤16MB WAV，过滤越界音符后返回只读 JSON）；配置 `AUDIO_MODEL_PYTHON`/`AUDIO_MODEL_PATH`/`AUDIO_MODEL_TIMEOUT_MS`/`AUDIO_MODEL_WORKER`，相对路径按项目根目录解析；`scripts/requirements-audio-model.txt`（numpy+onnxruntime）、`.env.example` 同步。
- 新增 `prototype/audio-model-client.js`（健康探测、WAV POST、`validateAnalyzeResponse` 只读契约：强制 readOnly/合法音符并拒绝 patch/project/write/apply/generatedAudio 等字段）；`demo.html`/`check_project.js` 接入脚本顺序。
- `demo.js`：音频分析完成后若模型可用则把原始音频重采样为 22050Hz 单声道 WAV 发到本机服务，附加 `analysis.modelTranscription` 并记录 `audio_model_analyzed`（失败记 `audio_model_failed`）；模型不可用/失败自动回退 DSP；分析报告新增复音音符区块与“仅本机处理，不上传云端”提示；上传/授权说明同步本机模型处理范围；扒谱面板显示音高模型状态与旋律来源；`?audioModel=off` 强制回退；`p.audioModelAnalyzing` 在分析中/清空/刷新时正确重置。
- `transcription-model.js`：新增 `extractTopLineNotes` 从复音音符按起始簇取最高音高（同音高取高置信）作为单音旋律顶线，记录 `melodySource`（model/dsp）、`melodyEngine`、`polyphonicNoteCount`；超出旋律音域 36–84 的音改为丢弃（不再夹取成假 C6）；无模型音符时回退 DSP melody。
- 事件：新增 `audio_model_analyzed` / `audio_model_failed`（analysis 分类），`event-model` 与测试同步；`audio-report.js` 紧凑摘要/导出报告保留模型摘要（音符截断 120/全量）；`docs/theory/03_backend_contract_draft.md`、`07_training_data_governance.md`、README 同步。
- 测试：`audio-model-client-test.js`（5 项 mock fetch/只读契约/回退）、`test_audio_model_worker.py`（4 项真实 ONNX 健康/正弦 A4 识别/同音合并/非法 WAV；无依赖时 SKIP）、`test_llm_server.py` 扩展（fake worker 健康/analyze/越界过滤/worker 缺失）；`transcription-model-test.js` 10 项；`e2e_transcription.py` 根据 `/api/audio/health` 校验模型路径（本机可用时：示例音频识别 47 个复音音符、草稿 `melodySource=model`、`audio_model_analyzed` 事件）与不可用回退路径，并校验手动 96 BPM 覆盖；全部 `npm test`、`npm run check`、5 个 E2E 通过。
- 开放版权 `drese-midi.ogg` 复测：本机服务 2.16s 完成，复音模型识别 34 个音符（合并碎片后；1 个越界 D7 被忽略），草稿 `melodySource=model`、72 BPM 下 30 旋律音 / 7 个低置信度小节，手动 60 BPM 下 33 旋律音 / 5 个低置信度小节；报告 `docs/research/open-license-transcription-test.md` 更新。

### 2026-12-16 接入只读节拍/强拍跟踪（numpy-beat-dp-v1）

- `scripts/audio_model_worker.py`：新增纯 numpy 节拍器（无新增依赖）：STFT 谱通量 + Basic Pitch 音符起音合成 onset 包络 → 自相关估速（50–180 BPM、常见速度先验、半速/倍速纠偏）→ Ellis 式动态规划拍点跟踪 → 低频能量/起音重音估计 4/4 强拍相位；放在同一 `/api/audio/analyze` 响应 `beatTracking` 中，只读、不落盘。代码注释与依赖说明同步。
- 服务端/客户端契约：`llm_server.py` 新增 `sanitize_beat_tracking`（校验 bpm 30–300、置信度、拍点/强拍数量与范围，越界丢弃并返回只读封装）；`audio-model-client.js` 校验 `beatTracking`（可选，非法值拒绝）；`audio_report.js` 紧凑摘要保留前 128 拍/64 强拍，导出报告保留完整拍点。
- 扒谱模型：`transcription-model.js` 在 DSP 无 BPM 或模型节拍置信度更高时采用 `beatTracking.bpm`，新增 `bpm.provider ∈ dsp|model_beat|manual|default` 与草稿 `beatTracking` 摘要；模型节拍置信度阈值 0.35 并在低置信时提示“节拍跟踪置信度较低…可手动输入修正”；手动覆盖仍最高优先。
- UI/事件：`demo.js` 分析报告新增节拍跟踪行（BPM/置信度/拍点数/4/4 强拍数/强拍置信度/引擎，无速度时显示原因）与拍点预览；扒谱面板速度来源区分“节拍跟踪检测”；`audio_model_analyzed` / `analysis_finished` 事件记录节拍摘要（不存音频原文）；面板文案与隐私说明同步。
- 验证：worker 合成 120 BPM 强拍 click 识别 120 BPM/强拍间隔 ≈2s；标注合成样本 `demo-4536251`(标注 99→99.5)、`eval-g-major-6415`(120→120)、`eval-dminor-slow`(90→90)、`eval-borrowed-cmajor`(100→99.5)、`eval-fmajor-251`(96→96)、`eval-cmajor-251`(84→83.5) 误差均 ≤0.5；开放版权圣咏 `drese-midi.ogg` 估出 74 BPM（置信度 0.295、39 拍、10 强拍、强拍置信度 0.27），因低于阈值仍提示手动确认；草稿自动采用 74 BPM（`provider=model_beat`，29 旋律音，7 个低置信度小节），手动 60 BPM 仍为 33 旋律音/5 个低置信度小节。
- 测试：`test_audio_model_worker.py` 5 项（含 click track 与标注样本节拍）、`audio-model-client-test.js` 6 项、`transcription-model-test.js` 11 项、`test_llm_server.py` 同步 beatTracking 过滤断言；`e2e_transcription.py` 在模型可用时断言 beatTracking/事件/草稿 provider；报告 `docs/research/open-license-transcription-test.md` 与 README/03/07 同步。

### 2026-12-16 测试排查与修复（节拍 DP 起始边界 / 刷新后草稿残留）

- 全量回归（`npm test`、`npm run check`、5 个 E2E、`eval:audio`、`eval:intent`）均通过；回归中额外定位并修复两处问题：
  - **节拍 DP 起始边界**：`_track_beats` 仅在 `best_prev > 0` 时连接前一拍，导致合成 click track 开头 0s 拍点被丢弃（15 拍/3 强拍）；改为标准的最大化递推（允许负过渡分），实测 click track 恢复 16 拍/4 强拍（含 0s 强拍），6 个标注样本 BPM 结果不变；补充静音/纯正弦不误报节拍测试。
  - **刷新后扒谱草稿残留**：`state-model.js` 刷新时清空不可恢复的 `audioAnalysis`，但 `transcriptionDraft` 与 `transcriptionTempoOverride` 仍留在 localStorage；现一并清空并补状态测试。
  - **健康检查子进程 stdin 阻塞（偶发）**：`llm_server.py` 调用音频 worker `--health` 时 `input=None` 会继承服务进程 stdin；在 `npm test` 管道 stdin 未 EOF 时 worker 读取 stdin 阻塞，导致 `/api/audio/health` 10 秒超时，测试偶发失败。现健康检查显式 `stdin=subprocess.DEVNULL`，并在真实 worker 与测试替身中避免 `--health` 前读取 stdin；连续 5 次服务代理测试与全量回归稳定通过。
- `test_audio_model_worker.py` 增至 6 项、`state-model-test.js` 同步；E2E 与报告同步。

### 2026-12-16 辅助扒谱人机交互（默认引导练习，不替代用户扒谱）+ 录音链路 E2E

- 需求：用户问“能录一段音频扒谱吗”，并强调 AI 不能替代用户扒谱、只能辅助；据此重做扒谱交互，避免“一次摊开全部答案 + 一键采用整首”。
- `state-model.js`：planner 新增 `transcriptionMode`（默认 `guided`，可选 `quick`）、`guidedBar`、`guidedGuesses`、`guidedRevealedBars`、`guidedDecisions`；刷新时清空草稿及引导进度。
- `demo.js`：
  - 扒谱面板新增交互模式切换：默认 `引导练习（先听再揭示）`，可选 `快速草稿（直接看全部结果）`（明确 opt-in，仍不自动写工程）。
  - 引导模式一次只展示一个小节：循环试听原音频当前小节（按估算 BPM 计算时间段，使用原上传/录音 blob URL；记录 `transcription_bar_auditioned`）；用户先写“我的判断”（可选）；点击“看 AI 提示”才揭示当前小节 AI 候选和弦/置信度/覆盖/旋律线索（记录 `transcription_hint_revealed`）；每节可选“确认采用 AI 候选 / 按我改的和弦采用 / 跳过 / 重新听辨”（记录 `transcription_bar_confirmed`）；进度条显示各小节状态；只有确认/修改的小节进入采用（按钮显示已确认数量，未确认禁用；采用前仍保存“采用扒谱草稿前”快照）。
  - `adoptTranscriptionDraft` 支持 `selectedBars` + `chordOverrides`，事件 `transcription_applied` 记录 mode/selectedBars/confirmedBars/customBars/skippedBars；快速模式保留原有一次查看全部结果/整首采用流程。
  - 速度手动覆盖行抽成 `appendTempoOverrideRow` 供两种模式复用；切换/离开视图/新分析/采用时停止引导原声音频循环；上传移除时清空引导状态。
  - 引导模式同时折叠/隐藏上方分析报告中的答案线索：指标行的估算速度/调性/和弦估计显示“引导练习：先自己听辨”，单音旋律与复音音符/节拍线索折叠进 `analysis-answer-details`（默认收起，可展开但提示先自己听）；切到快速草稿时恢复完整分析报告，避免一边“先听再揭示”一边在报告里泄露全部答案。
- `transcription-model.js` / `demo-data.js`：`buildProjectPatch` 支持 `chordOverrides`（仅对选中且提供覆盖的小节生效，贝斯跟随自定义和弦；未选小节保留工程原值）。
- 事件模型新增 `transcription_hint_revealed` / `transcription_bar_auditioned` / `transcription_bar_confirmed`（analysis）并接入测试。
- 录音验证：新增 `scripts/e2e_planner_recording.py`（`npm run e2e:recording`）：用 Mock MediaRecorder/getUserMedia 注入示例 WAV，验证未授权勾选时录音被阻止并记 `consent_blocked`、授权后 `开始录音→停止录音` 生成“录音 …”名称与 blob、自动本地 DSP + Basic Pitch + 节拍分析并生成引导草稿；真实麦克风仍需浏览器授权（无头测试不覆盖真实硬件）。
- 测试：`e2e_transcription.py` 改测默认引导模式（不提前显示全部答案、逐节揭示/自定义/确认/跳过、仅采用 2 个小节、事件与未选小节保持不变、手动速度覆盖后重置引导进度）并保留快速模式与模型/节拍断言；`transcription-model-test.js` 11 项、`demo-test.js` 101 项、`state-model-test.js` 7 项通过；README/03 同步。

### 2026-12-16 接入只读技法学习调度 Agent（相似技法查询 + 具体学习计划）

- 新增 `prototype/agent-tools.js`：5 个纯只读工具（`get_current_analysis_context`、`search_similar_techniques`、`find_songs_with_technique`、`search_lessons`、`get_technique_learning_plan`），读取现有技法库、`AudioAnalysis.TECHNIQUE_SIMILAR`、课程步骤/聆听提示/验收标准、教学资产、歌曲文字案例与当前分析/路线上下文；支持按关键词/技法查询同族、其他音乐案例、具体练习步骤与教学片段。
- 新增 `prototype/agent-contract.js`：调度提示词/响应校验（1–4 个白名单只读工具、参数类型、递归拒绝写工程/生成音频字段、检查必需工具）、回答提示词/响应校验（规范化 headline/explanation/practiceSteps/cautions/citations）；非法/越权响应拒绝并回退。
- 新增 `prototype/agent-orchestrator.js`：LLM 只读规划 → 执行工具 → LLM 组织回答（两次调用现有 `/api/llm/chat`，服务端 Key 仍不外泄）；无 LLM/失败/校验拒绝时按规则调度同一组工具并生成确定性回答；隔离工具异常、记录调度轨迹与错误。
- 新增 UI 面板（路线规划第 3 步）：快捷问题、问题输入、调度来源（LLM 只读规划/规则回退/规则只读）、练习步骤、注意事项、引用、相似技法、其他音乐案例、学习计划（课程步骤/聆听提示/验收标准/参考片段/教学资产试听按钮）、调度轨迹逐项展示；事件 `agent_run_started` / `agent_tool_called` / `agent_run_completed` / `agent_run_failed` 可追溯。
- 配置/文档：`prototype/demo.html` 加载顺序与 `check_project.js`、`state-model.js` planner agent 字段、README、`docs/theory/03_backend_contract_draft.md`、新增 `docs/theory/08_skill_agent_orchestration.md`。
- 测试：`agent-tools-test.js`（6 项）、`agent-contract-test.js`（4 项）、`agent-orchestrator-test.js`（7 项，含 LLM 成功/越权回退/遗漏必需工具回退/回答失败回退/空问题）、`e2e_skill_agent.py`（规则路径两轮：相似技法→4 工具→面板渲染，借用和弦→命中《Love Song》+ 借用和弦学习计划+事件）；真实 DeepSeek 实测 `source=llm, answerSource=llm`（第一轮规划 3 工具；第二轮“具体练习步骤”规划 `get_current_analysis_context` + `get_technique_learning_plan` 并生成 8 条练习步骤）；`npm test`、`npm run check`、全部 7 个 E2E 通过。

### 2026-12-16 灵感驱动的扒谱学习计划（参考乐段检索 + 计划进入学习面板）

- 需求：用户指出“扒谱应放到学习计划中：用户说灵感 xxx，AI 应查询相关风格音乐乐段并安排扒谱计划”；据此扩展只读调度 Agent 与学习链路。
- `prototype/agent-tools.js`：新增 2 个只读工具（共 7 个）：
  - `find_reference_segments_for_inspiration`：根据灵感原文/技法/意图从平台教学资产 manifest（原创合成 CC0）+ 歌曲案例示例音频（平台合成）检索相关风格乐段，按课程-资产映射、标签/调性/关键词匹配、Layer B/4+ 小节/可循环等评分，返回标题/调性/速度/小节/时长/许可/匹配原因/audioPath，不使用未授权商业音频。
  - `build_inspiration_transcription_plan`：灵感→参考乐段 + 5 步扒谱学习计划（listen 先听辨→guided_transcribe 引导模式逐小节扒谱→confirm 证据与不确定→transfer 技法迁移到 8 小节→review 对照原乐段验收），关联课程/验收标准、provides actions（载入参考乐段/打开课程）与 cautions。
- `agent-contract.js` / `agent-orchestrator.js`：契约提示词与必需工具检查新增 `build_inspiration_transcription_plan`（灵感/风格乐段/扒谱计划类问题必须调用）；规则调度新增 `transcriptionPlan` 意图，安排 context → find_reference_segments → build_plan；确定性回答汇总参考乐段与计划步骤、引用资产/课程、附带 cautions。
- `demo.js`：
  - 重构 Agent 上下文 `makeAgentContext`，加入灵感原文 `inspirationText`、意图 key `intentKeys`、当前课程 `currentLessonId`；`buildInspirationTranscriptionPlanFor(route, lesson)` 复用工具生成计划。
  - 路线分析第 3 步与学习面板均自动渲染“扒谱学习计划（按灵感匹配参考乐段）”卡片：匹配乐段（含速度/调性/小节/许可/原因）、技法、5 步步骤、关联课程、试听按钮与“载入参考乐段开始引导扒谱”按钮；载入调用 `loadSampleAudio(audioPath, title)` 进入本地分析 + 默认引导扒谱，记录 `transcription_reference_loaded` 事件（新增事件模型）。
  - Agent 面板快捷问题新增“根据我的灵感查询相关风格乐段，并安排 8 小节扒谱学习计划”；Agent 结果渲染参考乐段/扒谱计划卡片；`loadSampleAudio` 支持显示标题。
- 测试/文档：`agent-tools-test.js` 8 项、`agent-orchestrator-test.js` 9 项（新增灵感检索/计划与 LLM 遗漏计划工具回退）；`e2e_skill_agent.py` 扩展到第 3 轮：灵感提示→调用参考乐段/计划工具→生成 5 步计划→点击载入参考乐段→等待本地分析→生成 8 小节引导草稿（实测匹配 `A 小调 4 小节动机（Am–F–C–G，90 BPM）`，载入后引导草稿 11 个旋律音，0 JS 错误）；真实 DeepSeek 实测灵感计划问题 `source=llm, answerSource=llm, errors=[]`，规划调用 `find_reference_segments_for_inspiration` + `build_inspiration_transcription_plan`，命中同一参考乐段并生成 8 条练习步骤；README/03/08 同步。

### 2026-12-16 灵感来源完整作品测试（方大同《梦蝴蝶》文字灵感）

- 新增 `scripts/e2e_dream_butterfly_work.py`（`npm run e2e:dream-butterfly`）与测试报告/结果 `docs/research/dream-butterfly-work-test.md`、`dream-butterfly-work-result.json`；输入仅为用户灵感文字（“灵感来自方大同《梦蝴蝶》：想要温柔、梦幻、带一点怀旧 R&B 气质的 8 小节，像夜里蝴蝶飞过。”），不上传/不下载版权音频或歌词，`?llm=off` 确定性规则路径 + Mock MediaRecorder 工程录音。
- 完整链路实测通过：路线命中 `warm`（温柔 / 怀念）；Agent 规则调度调用上下文/参考乐段/扒谱计划工具，匹配 CC0 参考乐段 `C 大调 4 小节动机（C–Am–F–G，100 BPM）` 并生成 5 步计划；载入参考乐段后 100 BPM（模型节拍）、Basic Pitch 30 复音音符、DSP 13 单音旋律；引导确认 2 小节 + 自定义 1 小节后采用（`selectedBars=[0,1,2]`，版本快照）；五阶段实测：词曲（补 8 旋律音共 20、2 句歌词 18 音节、对位/可唱性检查）、编曲（电钢/pickedBass/halfTime + 2 软音源轨）、录音（Mock 6.6 秒 WAV → audio-1，IndexedDB persisted=true）、混音（8 通道行、6 参数变更、诊断 `峰值 -2.54 dBFS · RMS -15.68 dBFS`）、母带（首检 -12.49 LUFS 偏响 → 手动增益 0.67 → -15.23 LUFS 接近 -16；成品 WAV 5,156,040 字节 / 29.229 秒）、导出（DAW ZIP 36,104,962 字节 / 9 条目 / 7 分轨均非静音）、个人中心 65 事件 / 35 种事件名全部可追溯、0 JS 错误。
- 测试观察：DSP 对 C 大调参考动机输出 A 小调（相对大小调歧义，置信度 0.41）；4 小节参考乐段生成 8 小节草稿时后 4 小节为低置信推断；歌词对位 18 音节/20 音提示 1 条需注意；报告记录为后续改进点。

### 2026-12-16 系统学习推进计划 Phase 0：五阶段技能树与掌握度面板

- 新增 `docs/theory/09_systematic_learning_plan.md`：从“能走通流程”到“系统学会创作”的分阶段推进计划（Phase 0 技能树与掌握度基础 → Phase 1 每课听-仿-创-验与补齐课程 → Phase 2 复习/薄弱项/阶段测评 → Phase 3 内容库扩充 → Phase 4 8 小节到 30 秒副歌/3 分钟完整歌 → Phase 5 真实用户学习验证），每阶段含量化验收标准。
- 新增 `prototype/learning-model.js`（纯逻辑）：五阶段（词曲/编曲/录音/混音/母带）× 3 = 15 个技能节点、35 个检查项、先修关系；证据从现有 `system.completed`/`routes[].progress.completed`（含 `emotion-map→intent-map`、`space→space-descending` 别名）、工程作品状态与事件日志收集；输出每项状态（未开始/待先修/练习中/已达标）、检查项完成度、下一步动作/建议课程或实验区、待加强列表（最多 3 项）、阶段里程碑与总掌握度；不修改 state。
- 学习中心新增“系统学习 · 掌握度 / 五阶段能力路径”面板：总进度条、检查项 x/35、下一步推荐卡（按钮真实跳转课程/8 小节实验室/路线规划）、待加强列表、五阶段技能卡（可展开查看目标与检查项，未完成动作按钮）；新增事件 `learning_next_action_opened`（lesson 分类）；`learning-model.js` 接入 `demo.html` 脚本顺序、`check_project.js`、`npm test`。
- 测试：`learning-model-test.js` 7 项（空状态/课程别名/技能推进/项目与事件证据/待加强/全达标与不修改 state/异常输入）；新增 `scripts/e2e_learning_path.py`（`npm run e2e:learning`）真实 UI 校验 5 阶段/15 技能/35 待完成检查项、下一步打开系统课 `emotion-map`（对应 `intent-map`）并记录事件、返回学习中心无 JS 错误；README 同步。

### 2026-12-16 系统学习推进计划 Phase 1 首步：每课/每技能四步学习协议（听 → 模仿 → 创作 → 达标）

- `prototype/learning-model.js`：新增 `SKILL_PROTOCOLS`（15 个技能各四段：listen/imitate/create/accept）、`LESSON_PRIMARY_SKILL`（15 个课程模板 → 主技能）、`skillsForLesson`、`getSkillProtocol`、`buildLessonProtocol`（课程协议优先使用课程已有 `listeningPrompt / steps[0] / steps[1..] / successCriteria`，缺省回退技能协议）；录音/混音诊断/母带/成品导出/时间轴编辑等暂无独立课程的技能也具备四步协议与 `.project-*` 实验区动作。
- `prototype/demo.js`：学习面板每课新增“本课四步：听 → 模仿 → 创作 → 达标”卡片（4 个阶段卡 + 本课对应技能/掌握度/检查项/下一步按钮）；学习中心技能卡新增可展开“四步练习法：听 → 模仿 → 创作 → 达标”。样式补 `.lesson-protocol*` / `.learning-protocol-*`。
- 测试：`learning-model-test.js` 增至 9 项（协议 4 阶段齐全、课程内容优先、缺失课程技能协议与实验区动作）；`e2e_learning_path.py` 增至校验技能卡 15 个协议详情、打开课程后四步卡 listen/imitate/create/accept 与技能检查项、返回学习中心正常；全量 `npm test` / `npm run check` / 9 个 E2E 通过。
- 下一步（Phase 1 继续）：补齐录音基础、混音 EQ/压缩、母带参考、DAW 工程等独立课程模板与更多示例练习素材。

### 2026-12-16 系统学习 Phase 1 继续：补齐录音/混音/母带/DAW 四节系统实践课

- `demo-data.js` / `center-data.js`：新增 4 个可交互课程模板并加入系统路线（`SYSTEM_IDS` 由 8 节扩为 12 节，学习中心完整课程地图对应卡片变为可点击系统课）：`recording` 录音基础：录下一条干净的声音、`mixing` 混音基础：EQ 与压缩、`mastering` 母带与参考响度、`daw-project` DAW 工程与交接包；均含 `steps/listeningPrompt/successCriteria/checklist`（每课 3 项可勾选验收项），`renderChecklist` 支持课程自定义 checklist 项（缺省回退原 finish 清单）。
- `learning-model.js`：`LESSON_PRIMARY_SKILL` 扩为 19（新增 recording→audio_capture、mixing→mix_balance、mastering→mastering_loudness、daw-project→final_export）；技能检查项增至 38：`audio_capture` 增加完成 recording 课检查、`mix_balance` 接受 mix/mixing、`mastering_loudness` 增加 mastering 课检查、`final_export` 增加 daw-project 课检查；四步协议继续覆盖 19 个课程模板。
- 测试：`learning-model-test.js` 9 项同步（19 课程映射、4 个新课程四步协议、混合证据含新课程完成）；`e2e_learning_path.py` 扩展为从完整课程地图点击新增“混音基础：EQ 与压缩”课程 → 进入学习面板 → 校验四步协议与 3 项 checklist、对应技能显示、0 JS 错误；全量 `npm test` / `npm run check` / 9 个 E2E 通过。

### 2026-12-16 系统学习 Phase 2 首步：复习队列、薄弱加权与阶段通关测评

- `learning-model.js`：新增 `REVIEW_CONFIG`（limit 3、已达标间隔 3 天、upcoming 7 天）、`WEAKNESS_CONFIG`、`PROJECT_CHECK_PRACTICE_EVENTS`、`FAILURE_EVENT_SKILLS`、`STAGE_ASSESSMENTS`（五阶段小综合任务：词曲 5 条/编曲 3 条/录音 2 条/混音 2 条/母带 3 条 criteria，复用现有可能检查项如 lesson/路由/音符/歌词/音频轨/诊断/母带/导出等）；新增 `computeLastPracticeAt`（事件时间戳 + lesson_completed 别名过滤）、`computeWeaknessScore`（练习中/未开始基础权重 + 扒谱低置信度小节/响度偏离目标/失败事件/久未复习加权）、`buildReviewQueue`、`buildAssessments`；`buildLearningProfile(state, {now})` 输出每技能 `lastPracticedAt/weaknessScore`、`reviewQueue{due,upcoming,totalDue,totalUpcoming}`、`assessments[{passed,score,criteria,missing,nextAction}]` 与 summary 的 reviewsDue/assessmentsPassed/Total；待加强列表按 weaknessScore 排序。
- `demo.js`：学习中心新增“今日复习队列（X 项到期）”卡片（到期原因 + “去复习”按钮，事件 `learning_next_action_opened` 带 source='review'）、五阶段“阶段通关测评”卡片（达标项/得分/缺失原因/“运行阶段测评”按钮/去补第一项）；运行测评由 `runStageAssessment` 记录 `learning_stage_assessed`（assessment 分类）并显示本次结果；新增事件模型标签/分类测试。
- 测试：`learning-model-test.js` 增至 12 项（复习队列到期/upcoming、低置信与响度偏离加权、空状态/全达标阶段测评）；`e2e_learning_path.py` 增加复习队列/5 个测评卡校验与点击词曲阶段测评验证未通过原因/事件；全量 `npm test` / `npm run check` / 9 个 E2E 通过。

### 2026-12-16 系统学习 Phase 2 继续：间隔复习记录、随堂测验与自适应下一步

- `learning-model.js`：新增 `REVIEW_RECORD_CONFIG`（ease/间隔 1/3/7/14/30 天）、`QUIZ_QUESTIONS`（10 题五阶段各 2 题，含选项/答案/解析）、`updateReviewRecord`（记住了/有点模糊/还不熟，返回新 records 不修改入参）、`buildQuizSet`（每阶段先出 1 题共 5 题，错题优先、不返回答案）、`gradeQuizAnswer`、`recordQuizAnswer`、`summarizeQuizResults`；`buildReviewQueue` 支持读取 `state.learning.reviewRecords.nextDueAt`（未到期不入 due，到期按记录原因）；下一步推荐改为先修满足的未达标技能中按 `weaknessScore` 自适应选择；`STAGE_ASSESSMENTS`/复习队列/阶段测评继续有效。
- `state-model.js`：新增 `state.learning = {reviewRecords:{}, quizResults:{}}` 默认与迁移（忽略损坏数据），同步 `state-model-test.js`（8 项）。
- `demo.js`：学习中心“今日复习队列”条目新增“记住了/有点模糊/还不熟”按钮调用 `rateLearningReview` 写 `state.learning.reviewRecords` 并记录 `learning_review_rated`；新增“随堂测验与错题回顾”区（每组 5 题，点击选项调用 `answerLearningQuiz`，显示对/错、正确答案与解析，答错优先留在下一组，记录 `learning_quiz_answered`）；事件模型新增两事件及分类测试。
- 文档：`docs/theory/09_systematic_learning_plan.md` 标记 Phase 2 完成；README、`docs/theory/03_backend_contract_draft.md` 新增 4.3 学习路径/复习/测验状态与事件契约。
- 测试：`learning-model-test.js` 16 项（含间隔复习递增/忘记/模糊、队列读取记录、测验 5 题/错题优先/解析、自适应下一步）；`e2e_learning_path.py` 扩展随堂测验先答错后答对与复习/测评断言；全量 `npm test` / `npm run check` / 9 个 E2E 通过。

### 2026-12-16 系统学习 Phase 3 首步：教学资产扩充到 31 个并补齐风格/技能元数据

- `scripts/build-teaching-assets.js`：生成资产 23→31（Layer A 14 + Layer B 17），新增 8 个原创合成 CC0 素材：`interval-major-second`、`scale-g-major-up`、`rhythm-syncopation-c4`、`motif-d-dorian-90bpm-4bars`、`phrase-f-major-251-96bpm-8bars`、`phrase-c-major-verse-chorus-100bpm-8bars`、`reference-dynamic-soft-90bpm-4bars`、`reference-dynamic-loud-90bpm-4bars`（动态/响度对比参考，注明非成品母带）；`atomicAsset/layeredAsset` 支持 `peakTarget/style/skillIds` 元数据；tempo 变体继承 style/skillIds；`ASSET_SKILL_MAP` 将原有资产映射到技能，重新生成 `prototype/assets/manifest.json` 与 `manifest.js`（含全部 WAV/MIDI 文件）。
- 元数据覆盖：所有资产均有 `style`（core/syncopated/dorian/gospel-folk/pop-ballad/reference）、`difficulty`、`skillIds`；15 个技能每个至少 2 个练习素材（`audio_capture`、`mastering_loudness` 2 个，其余 ≥3）。
- `agent-tools.js` 参考乐段检索纳入 `style` 搜索与 `style/skillIds` 输出，便于 Agent 按风格/技能检索新素材。
- 测试：`scripts/test-teaching-assets.js` 新增元数据与技能覆盖检查（15 技能 × ≥2 素材、≥30 资产、含 dorian/reference 风格）；全部既有资产测试、`npm test`、`npm run check`、9 个 E2E 通过；README/09 计划同步。

### 2026-12-16 系统学习 Phase 3 完成：题库扩到 30 题、案例扩到 7 个

- `learning-model.js`：`QUIZ_QUESTIONS` 从 10 题扩到 30 题，15 个技能每个至少 2 题（新增灵感转译/和弦骨架/歌词可唱性/节奏律动/版本复盘等此前缺失技能题目）；`learning-model-test.js` 断言 30 题与每技能 ≥2 题。
- `song-cases-data.js`：新增 3 个明确标注 `kind: 'platform_study'`、source='平台原创合成教学案例（非真实歌曲）' 的学习案例：`study-dorian-motif`（D 多利亚动机，关联 `motif-d-dorian-90bpm-4bars`）、`study-f-major-251`（F 大调 2-5-1，关联 `phrase-f-major-251-96bpm-8bars`）、`study-verse-chorus-contrast`（主歌—副歌对比，关联 `phrase-c-major-verse-chorus-100bpm-8bars`），均含 practiceGoal/productionNote/sampleAudio；`demo.js` 案例库标题改为“歌曲 / 平台学习案例”并说明真实歌曲拆解 vs 平台学习案例；`demo-test.js` 更新为 7 个案例并校验 3 个 platform_study。
- 文档：`docs/theory/03_backend_contract_draft.md` 题库数量、README、`docs/theory/09_systematic_learning_plan.md`（Phase 3 标记完成，下一步 Phase 4）。
- 测试：`npm test`、`npm run check`、9 个 E2E 通过。

### 2026-12-16 系统学习 Phase 4 核心：曲式规划器（8 小节 → 30 秒副歌 → 3 分钟完整歌）

- 新增 `prototype/song-form-model.js`：`FORMS` 三阶段模板（draft-8 8 小节 / chorus-30s 16 小节 4 乐段 / full-song 64 小节 8 乐段），`expandProject`（纯函数，不修改入参）、`estimateDurationSec/formatDuration`、`analyzeProjectForm`、`suggestNextForm`、`energyCurve`。
- `demo-data.js`：`MAX_PROJECT_BARS` 16→64；`normalizeSections` 保留 `energy`；新增 `applySongForm(project, formId)` 按模板展开和弦/贝斯/鼓组/旋律/乐段配器（高能量段开启软音源轨，主歌/尾奏关闭鼓组/软音源），写入 `formId/formTitle`；`importProjectJson` 保留 formId/formTitle；测试更新到 64 上限并新增 applySongForm 用例。
- `demo.js`：8 小节实验室工程条新增“曲式规划器（作品阶段）”：当前曲式/小节/预计时长、3 个模板按钮（含预计时长）、下一阶段建议、乐段能量曲线；套用前自动保留“套用曲式「…」前”版本快照并记录 `project_form_applied`（project 分类）；学习中心“五阶段能力路径”新增“作品进阶里程碑”3 项（按真实工程 bars/sections/duration/melody 判定，含一键去曲式规划器）。
- 测试/文档：`song-form-model-test.js` 4 项、`learning-model-test.js` 17 项、`demo-test.js` 102 项；新增 `scripts/e2e_song_form_work.py`（`npm run e2e:song-form`）真实 UI：写入 4 音符 → 套用 30 秒副歌（16 小节 4 乐段）→ 套用 3 分钟完整歌曲（64 小节 8 乐段）→ 校验版本快照/事件/能量曲线/学习中心里程碑 3/3，0 JS 错误；全量 `npm test` / `npm run check` / 10 个 E2E 通过；README/03/09 同步。

### 2026-12-16 系统学习 Phase 5 起步：学习效果报告导出与真实用户验证方案

- `learning-model.js`：新增 `buildLearningReport(state, {now})`（schemaVersion 1，纯逻辑不改入参）：overview（sessions/eventCount/first-lastEventAt/lessonsCompleted/routes/projects）、mastery（五阶段掌握度/检查项/下一步/待加强）、assessments（5 阶段通过/得分/缺失）、workStages（8 小节/30 秒/3 分钟里程碑及达成工程）、quiz（answered/correct/wrong/accuracyPercent/byStage）、review（due/upcoming/records/outcomes/lapses）、projects 摘要（bars/tempo/durationSec/formId/formTitle/sections/melodyCount/lyricsLines/audioTracks/synthTracks/versions）、activity（关键事件计数）与 evidenceNotes。
- `demo.js` / `event-model.js`：学习中心“五阶段能力路径”头部新增“导出学习效果报告 JSON”按钮（文件名 `learning-report-<participantId|local>.json`），事件 `learning_report_exported`（io 分类）；`data-export.js` 完整导出新增 `learning`（reviewRecords/quizResults）与工程 `formId/formTitle`。
- 方案文档：新增 `docs/research/learning-validation-plan.md`（招募 5–10 名零基础用户、4–6 周时间线、前测/后测、作品盲评、指标定义、分析方法、成功标准与导出方式）。
- 测试：`learning-model-test.js` 增至 18 项（报告汇总字段/会话/课程/测验/复习/作品里程碑/不改入参）；`data-export-test.js` 4 项同步；`e2e_learning_path.py` 增加点击导出报告并校验 `learning_report_exported` 事件；全量 `npm test` / `npm run check` / 10 个 E2E 通过；README/03/09 同步。


### 2026-12-17 系统学习 Phase 4 深化：主歌—副歌短版曲式、64 小节长曲链路 E2E 与录音/导出上限

- `song-form-model.js`：新增 `verse-chorus-36`（主歌 1 8 / 副歌 1 8 / 主歌 2 8 / 副歌 2 8 / 尾奏 4，共 36 小节，高能量副歌开启鼓组与软音源）；`FORM_ORDER` 四模板；`findFormByBars` 优先精确匹配模板小节数、否则取不超过当前小节数的最大模板；`suggestNextForm` 按模板升序给出下一阶段（8→16→36→64）。
- `audio-track-model.js`：`MAX_CLIP_SEC` 120→300 秒（5 分钟，支持 3 分钟完整歌曲长录音）；补充长录音单测。
- `demo.js`：修复混音诊断/响度检查/成品 WAV/分轨/DAW 导出/播放/试听/检查工程前隐式调用 `applyParams(project, state.practice.settings)` 覆盖工程速度的问题——工程速度与参数以工程自身为准，练习参数只在“播放我的设置/检查”显式应用；长曲 E2E 验证 120 BPM 工程导出不再被回退到 70 BPM。
- `daw-package.js`：工程说明 JSON 的 `project` 增加 `formId/formTitle`，`sections[]` 增加 `energy`（如有）。
- 测试：`song-form-model-test.js` 5 项、`demo-test.js` 102 项、`audio-track-model-test.js` 7 项、`daw-package-test.js` 4 项；`e2e_song_form_work.py` 覆盖 30 秒副歌 → 主歌—副歌短版 → 完整歌曲；新增 `scripts/e2e_long_song_pipeline.py`（`npm run e2e:long-song`）真实 UI 验证 64 小节/120 BPM 混音诊断、响度检查、成品 WAV（129.8 秒/约 22.9 MB）与 DAW 交接包（MIDI + 5 条分轨 + 说明 JSON，114.5 MB ZIP），全程 0 JS 错误；全量 `npm test`、`npm run check` 与核心 E2E 回归通过；README/03/09 同步。

### 2026-12-17 系统学习 Phase 5 实验工具：固定 30 题前测/后测独立卷

- `learning-model.js`：新增 `VALIDATION_PAPERS`（`pretest`/`posttest`）与 `VALIDATION_PAPER_CONFIG`，以及 `buildValidationPaper`（固定 30 题、不含答案/解析）、`recordValidationPaperAnswer`（不可变、已交卷拒绝修改、返回已答数不泄露对错）、`scoreValidationPaper`（answered/unanswered/correct/wrong/accuracyPercent/byStage/bySkill）、`submitValidationPaper`（需 30 题全答完，交卷写入 submittedAt 并计算分数）、`summarizeValidationPapers`（前测/后测汇总；两卷都交卷后才附带逐题 `items`、`comparison` 准确率差值与分阶段差值）；`buildLearningReport` 升级 schemaVersion 2，新增 `validation` 字段与 `learning_validation_answered/submitted` 活动计数，`quiz` 仍只统计随堂测验，evidenceNotes 说明前后测独立与防泄露。
- `state-model.js`：`state.learning` 新增 `validationPapers: {pretest, posttest}` 默认与迁移（校验 answers 为有效整数选项索引、时间字段字符串或 null，忽略损坏/额外字段）；`data-export.js` 随 `learning` 整体导出前后测数据。
- `event-model.js`：新增 `learning_validation_answered`（assessment，记录独立卷作答但不对错）与 `learning_validation_submitted`（assessment，记录交卷分数），标签/分类测试同步。
- `demo.js` / `demo.css`：学习中心新增“前测 / 后测独立卷（固定 30 题）”卡片：两卷各自状态（未开始/进行中/已交卷）、展开后 30 题选项、进度与交卷按钮（不满 30 题禁用）、交卷后锁定答案并显示得分/分阶段正确率；两卷都交卷后解锁逐题解析（对/错+正确答案+解析）与“前后测对比”行；前测单独交卷仅显示分数并提示逐题解析待后测交卷后显示。学习报告导出事件输出新增 `validationPretestSubmitted/validationPosttestSubmitted`。
- 测试：`learning-model-test.js` 增至 20 项（固定卷结构/不泄露答案/记录与交卷锁定/评分/两卷独立/前后测对比/报告 validation schemaVersion 2）；`state-model-test.js` 8 项与 `data-export-test.js` 4 项同步验证迁移与导出；`event-model-test.js` 覆盖新事件；`e2e_learning_path.py` 扩展真实 UI：前测答 24 对 6 错交卷锁定（80%）→ 后测全对交卷（100%）→ 对比 +20 个百分点 → 前测逐题解析解锁 → 报告 validation/quiz 分离校验，0 JS 错误。
- 文档：`docs/research/learning-validation-plan.md`、`docs/theory/03_backend_contract_draft.md`、`docs/theory/09_systematic_learning_plan.md`、`README.md` 同步。

### 2026-12-17 系统学习 Phase 5 实验工具：多参与者学习报告汇总分析脚本

- 新增 `scripts/learning-report-aggregator.js`（纯逻辑、无依赖）：
  - 输入解析：支持 `learning-report-*.json`（schemaVersion 1/2）与 `music-learning-data-*.json` 完整数据导出（复用 `learning-model.buildLearningReport` 转换，保留 exportedAt 作为 generatedAt），缺 participantId/旧版无 validation 给出明确警告；同一 participantId 多份导出按 generatedAt 保留最新并记录 `duplicate_participant`。
  - 汇总：`aggregate.validation`（前测/后测交卷人数、配对样本均值/中位/最小最大变化、提升 ≥20pp 与后测 ≥80% 人数占比、配对 t 检验 mean/sd/t/df/双侧 p（内置正则化不完全 Beta 实现 Student-t 双侧 p，样本 <2/方差 0 等安全回退）、分阶段正确率、两卷都交卷后的逐题 30 题正确率对比）；`aggregate.mastery/checks/assessments/work/review/process`；作品完成按 8 小节+旋律+歌词+伴奏轨+混音诊断+成品 WAV 导出的可核查条件判定；`successCriteria` 三条达门槛判定；`dataQuality.warnings/errors/limitations`（含有效参与者 <5 人小样本警告、损坏文件列入 errors）。
  - `renderMarkdown` 输出可复现中文报告（成功标准、前后测、分阶段/逐题、掌握度/作品、复习过程、参与者个体值、数据质量与局限）。
- 新增 CLI `scripts/aggregate-learning-reports.js`：位置参数支持文件或目录（目录扫描 .json 并跳过 `learning-validation-aggregate.json`），`--out <目录>` 写出 `learning-validation-aggregate.json` + `learning-validation-report-v1.md`，`--format md|json` 输出 stdout，`--strict` 存在拒绝文件返回退出码 2，无有效报告返回 1；`package.json` 新增 `aggregate:learning` 并把聚合单测接入 `npm test`。
- 测试：新增 `scripts/test-learning-report-aggregator.js` 5 项（配对 t 检验与已知 p 值/异常样本、报告与完整导出解析/损坏结构/旧版/缺 participantId、多参与者去重与全部汇总指标/逐题/警告、成功标准达标与 Markdown 章节、CLI 目录扫描/写文件/--strict/错误退出码）。
- 文档：`docs/research/learning-validation-plan.md` 新增第 8 节脚本用法与口径，`docs/theory/09_systematic_learning_plan.md`、`README.md` 同步。

### 2026-12-17 系统学习 Phase 5 实验工具：作品盲评评分表模板与汇总

- 新增 `docs/research/work-blind-review-template.md`、空白模板 `docs/research/blind-review-scores-template.csv`、编号对照表模板 `docs/research/blind-review-work-key-template.csv`：3 名评审 × 4 维度（表达清晰/结构完整/听感平衡/完成度）1–5 分锚点、盲评流程（只用 workId、对照表仅研究负责人保存、独立评分、先听后打）、CSV/JSON 记录格式与汇总口径。
- 新增 `scripts/work-blind-review.js`（纯逻辑）：`RUBRIC_CONFIG` 集中定义维度/锚点/分值范围/建议评审数与 CSV 表头；`parseReviewCsv`（支持引号内逗号/换行、CRLF、缺失列报错、敏感列警告）、`parseReviewJson`、`validateBlindReviews`（1–5 整数校验、缺失编号、重复 workId+reviewerId、时间校验；含 participantId/姓名/邮箱等字段给出 `possible_unblinded_field` 警告）、`aggregateBlindReviews`（作品等权的总均分、维度均值/最小最大/SD、评审极差与评审间 SD、少于 3 位评审警告、数据质量错误/局限）、`renderCsvTemplate/renderWorkKeyTemplate/renderBlindReviewMarkdown/renderSummaryCsv`。
- 新增 CLI `scripts/aggregate-blind-reviews.js`：`--template <目录>` 由同一配置生成空白评分表与对照表；输入 CSV/JSON 汇总，`--out <目录>` 写出 `blind-review-summary.json/.md/.csv`，`--format md|json`、`--strict` 存在被拒绝记录/解析错误返回 2，无有效记录返回 1；`package.json` 新增 `aggregate:reviews` 并把 `scripts/test-blind-review.js` 接入 `npm test`。
- 测试：`scripts/test-blind-review.js` 6 项（量表与模板文件一致性、CSV/JSON 解析与敏感列警告、校验错误分类、汇总均分/SD/评语/Markdown/CSV、异常空结果、CLI 模板生成/写文件/JSON 输入/strict 与错误退出码）。
- 文档：`docs/research/learning-validation-plan.md` 新增第 9 节，`docs/theory/09_systematic_learning_plan.md`、`README.md` 同步。

### 2026-12-17 扒谱范式修正：复用音轨实验室的“听原声 → 用音源复刻 → 对比”

- 问题：旧“AI 辅助扒谱”把扒谱做成“生成 AI 草稿 + 选项确认/一键采用”，用户指出扒谱应是“先听原声，再用已有音源/音轨自己复刻”，并应复用已有音轨实验室，而不是独立的上传/选项面板。
- 新增 `prototype/transcription-practice-model.js`（纯逻辑、接入 demo.html/check_project/npm test）及其 4 项单测：解析原声参考音频轨、`summarizeAttempt` 统计复刻素材（非参考音频轨/软音源/旋律/和弦/贝斯/鼓组）、`isolateProjectForPractice` 生成“只听原声/只听我的复刻/一起听”隔离播放工程副本（不改原工程、清除 solo/mute 保证隔离）、练习步骤状态评估。
- `demo.js`：路线规划页移除旧 AI 引导选项/快速草稿/一键采用面板，改为“扒谱练习”入口：可把已分析原声保存为本地音频轨（IndexedDB，名称 `原声参考 · …`，事件 `audio_track_imported` 带 `context='transcription_practice'`）并进入 8 小节实验室，或直接去音轨实验室。`renderAudioTracksPanel` 改名“音轨实验室（录音 / 导入音频轨 · 扒谱复刻 · 时间轴编辑）”，顶部新增“扒谱复刻练习”面板：选原声参考轨、循环听原声、只听我的复刻、原声与复刻一起听、停止、3 步清单（听原声/用音源复刻/对比修正）与复刻素材摘要；复用现有钢琴卷帘/和弦/软音源轨/录音/导入/时间轴。新增事件 `transcription_practice_played`（lesson）与 `transcription_practice_compared`（lesson，首次在听原声后听复刻/一起听时记录）。
- `learning-model.js`：`listening_transcription` 技能改名“听辨与扒谱复刻”，3 个检查项改为 `listen`（transcription_practice_played）/`replicate`（note_added/chord_changed/progression_applied/synth_track_added/audio_track_recorded/audio_track_imported/audio_track_edited）/`compare`（transcription_practice_compared），四步协议、词曲阶段测评与随堂测验 q-song-2 同步；报告 activity 增加 `transcription_practice_compared`。
- `agent-tools.js` / `agent-orchestrator.js`：灵感扒谱计划 5 步改为 listen → replicate（载入参考乐段后把原声放进音轨实验室，用现有音源复刻）→ compare（只听我的复刻/一起听对比修正）→ transfer → review，按钮文案与 cautions 同步。
- 测试：`e2e_transcription.py` 重写为真实 UI 验证上传→分析→练习入口（无旧选项面板/草稿）→原声进音轨实验室→循环听原声→加软音源/导入复刻音轨→只听我的复刻→一起听→事件/状态/0 JS 错误；`e2e_planner_recording.py`、`e2e_skill_agent.py`、`e2e_dream_butterfly_work.py` 同步并全部通过；重新生成 `docs/research/dream-butterfly-work-result.json` 与 `dream-butterfly-work-test.md`；全量 `npm test`、`npm run check` 通过。

### 2026-12-17 导航信息架构：新增课程中心并迁移非定制化内容

- `demo.html`：顶部导航在“学习中心”右侧新增“课程中心”（`data-view="courses"`，`#view-courses`）；`els.views` 与 `renderActive` 新增 `courses` 视图（`renderCourses`）。
- `demo.js`：从 `renderCenter` 迁出非定制化内容到 `renderCourses`：新手 4 步引导、零基础系统路线（12 节系统课）、探索与即兴 4EX 工具、教学片段库（Layer A/B）、完整课程地图（`CURRICULUM`）；学习中心保留 hero（按钮改为“去课程中心看系统课程”）、五阶段能力路径/复习/测评/随堂测验/前后测/作品里程碑等个性化内容，并新增“打开课程中心”桥接卡片 `.center-open-courses`。
- 测试：`e2e_learning_path.py` 校验学习中心不含已迁移模块且含课程中心入口、课程中心展示系统路线 12 项/课程地图 ≥19 项/教学片段库/探索卡/新手引导并从地图打开混音实践课；`e2e_smoke.py` 教学片段库改在课程中心校验且确认学习中心已清空非定制内容；`e2e_core_journey.py` 校验导航前两项为“学习中心 / 课程中心”；`npm test`、`npm run check`、3 个相关 E2E 通过。
- 文档：`README.md`、`docs/theory/06_platform_positioning_v1.md` 同步导航信息架构。

### 2026-12-17 导航与学习中心改版：从这里开始 / 空状态 / 计划卡

- `demo.html`：顶部导航顺序改为 **从这里开始（`data-view="planner"`）→ 学习中心 → 课程中心 → 个人中心**，删除独立“AI 路线规划”入口标签；`#view-planner` aria-label 改为“从这里开始”。
- `demo.js` 学习中心：删除 hero 右侧 `.demo-hero-art` 示例要点图；新增 `resolveLearningCenterPlan()`（识别 activeRoute/planner.route/routes/系统路线），无计划时只显示 `.learning-empty` 空状态“还没有学习计划”+ `.learning-empty-start`“开始规划”按钮（跳转 `openPlannerStart()`，即从这里开始第 1 步）；有计划时新增 `.learning-plan-card`（显示路线标题/摘要/元信息、继续学习按钮、调整计划去从这里开始；系统路线显示进度与继续系统课程）、`.learning-plan-agent` 预留“规划 Agent（后续接入）可根据掌握度/复习/阶段测评反馈修改这份学习计划”说明，之后继续渲染五阶段能力路径等个性化面板与课程中心桥接卡。
- `demo.js` 从这里开始（原 AI 路线规划）：头部/步骤/文案改为“从这里开始 · 灵感捕获 × 学习规划”，统一说明灵感捕获（文字/画面/哼唱录音/参考音频/真实歌曲案例）与学习规划；步骤改为 选择起点 → 说清想法 → 分析意图 → 生成学习计划；按钮改为“生成学习计划”“保存学习计划到学习中心”“用音频分析生成学习计划”，路线页增加后续规划 Agent 修改学习计划提示；其他“AI 路线规划”文案同步改为“从这里开始/学习计划”。
- 测试：`e2e_learning_path.py` 增加学习中心空状态→跳转从这里开始→通过真实 UI 生成学习计划→回学习中心校验计划卡/Agent 提示；`e2e_core_journey.py` 校验导航前三项为 从这里开始/学习中心/课程中心；其余 E2E 同步导航与按钮文案；`npm test`、`npm run check` 与核心 E2E（learning_path/core_journey/smoke/transcription/planner_recording/llm_intent/skill_agent/song_form/dream_butterfly）通过。
- 文档：`README.md`、`docs/theory/06_platform_positioning_v1.md` 同步。

### 2026-12-17 从这里开始：迁入新手 4 步引导与探索/即兴 4EX

- `demo.js`：把 `renderCourses` 中的“第一次用？按这 4 步走”新手引导（`.starter-guide`）与“探索与即兴 · 4EX”音块（`.explore-card`）抽成 `renderStarterGuideCard()` / `renderExploreCard()`，改为只在“从这里开始”`renderPlanner` 第 1 步（选择起点）渲染；课程中心仅保留零基础系统路线、教学片段库与完整课程地图。
- 测试：`e2e_learning_path.py` 校验“从这里开始”第 1 步最顶部（页面第一块）为 4 步新手引导、其下为探索音块（≥3 个）再进入页面标题与入口卡片、课程中心不再含这两块，并校验新手引导前两个按钮点击后滚动跳转到入口卡片 `.planner-mode-card`；`npm test`、`npm run check`、`e2e:learning`、`e2e_core_journey`、`e2e_smoke` 通过。
- 修复：新手引导前两个按钮（去捕获灵感/去从这里开始规划）原先调用 `openPlannerStart()`，在已处于从这里开始页面时表现为无反应；新增 `jumpToPlannerEntry()`：必要时回到从这里开始第 1 步，并平滑滚动到入口卡片 `.planner-mode-card`。
- 文档：`README.md`、`docs/theory/06_platform_positioning_v1.md` 同步。

### 2026-12-17 从这里开始页面精简重排（解决视觉杂乱）

- `demo.js`：从这里开始页面顺序改为 **页面标题与步骤条 → 紧凑新手 4 步引导 → 紧凑探索与即兴 4EX → 入口卡片（3 种起点 + 折叠案例库）**；标题说明压缩为一行；新手引导去掉大标题/长说明与重复平台介绍，4 步卡片缩短描述、缩小间距；探索卡去掉大标题/长段落，只保留标题条、音块、状态与操作；歌曲/平台学习案例收进默认折叠 `<details class="case-library-details">`（`summary` 显示数量）。
- `demo.css`：新增 `.starter-guide-compact` / `.explore-card-compact` / `.case-library-details` 紧凑样式与窄屏两列回退。
- 测试：`e2e_learning_path.py` 适配新顺序校验（标题为首块、引导/探索位于入口卡片之前）；`npm test`、`npm run check`、`e2e:learning`、`e2e_core_journey`、`e2e_love_song` 通过。

### 2026-12-17 学习计划只允许显式确认/添加，修复预览/案例自动出现计划

- 问题：学习中心计划解析曾把 `state.planner.route`（从这里开始的计划预览，如点过方大同案例/分析后尚未确认）当作已有计划，导致未确认的内容自动出现在学习中心。
- 修复 `resolveLearningCenterPlan()`：只承认已保存到 `state.routes` 的计划（用户点击“确认并添加到学习中心”/“开始第一课”/路线课程）或用户主动开始的系统课程（`state.system.active/completed`），不再把 `planner.route` 预览当作学习计划。
- `demo.js`：路线页文案改为“计划预览（尚未添加）”；保存按钮改为 primary `.planner-save-plan`“确认并添加到学习中心”，点击后保存路线、设为 activeRouteId 并跳转学习中心；空状态说明改为“学习计划不会自动添加”，新增“去课程中心选课”入口 `.learning-empty-courses`。
- 测试：`e2e_learning_path.py` 增加校验——生成计划预览后回学习中心仍为空、不出现计划卡；回到从这里开始点击 `.planner-save-plan` 后才出现计划卡与规划 Agent 提示、routes=1；`npm test`、`npm run check`、`e2e:learning`、`e2e_core_journey` 通过。

### 2026-12-17 学习中心空状态彻底清空：仅显式添加的计划可见

- 用户反馈“没规划/设置，学习中心仍有一堆内容”。根因：`resolveLearningCenterPlan` 仍把系统课程记录（`state.system.active/completed`，如点过新手引导“开始第一课”）或任意已存在 routes 当作计划；且无计划时渲染了整块 hero。
- 修复：`saveRoute(route)` 为显式确认/开始课程保存的计划写入 `addedToCenter: true` + `addedToCenterAt`；`resolveLearningCenterPlan()` 只返回带 `addedToCenter` 的已保存计划（优先 activeRouteId 对应计划，否则最近确认的计划），不再识别系统课程浏览/未确认预览；无计划时学习中心只渲染单个 `.learning-empty` 空状态卡（不再渲染 hero），提供“开始规划”和“去课程中心选课”两个按钮；计划卡新增“移除学习计划”按钮（确认后从 `state.routes` 移除、清空 activeRouteId 与对应 activeLessonId，不删工程）。
- 测试：`e2e_learning_path.py` 校验未确认预览不进学习中心、确认添加后显示计划卡、系统课程跳转后计划仍保留；`e2e_core_journey.py` 适配空状态按钮；`npm test`、`npm run check`、`e2e:learning`、`e2e_core_journey` 通过。

### 2026-12-17 从这里开始：未确认学习计划时“开始第一课”不再直接进入课程

- 问题：从这里开始顶部新手引导第 3 步“③ 开始第一课”原先直接 `openSystemLesson(SYSTEM_IDS[0])`，用户尚未规划/确认学习计划就被带入系统课程。
- 修复：点击第 3 步先检查 `resolveLearningCenterPlan()`；没有已确认学习计划时滚动到入口卡片并提示“还没有确认的学习计划：先在上面选一个起点生成并确认学习计划，再开始第一课”，不写 `activeLessonId`/不记 `lesson_opened`；已有确认计划时继续该计划当前/第一节课程。
- 测试：`e2e_learning_path.py` 新增校验——未确认计划点击第 3 个引导按钮仍停留在从这里开始第 1 步、无 activeLessonId、无 lesson_opened 事件、出现提示；`npm test`、`npm run check`、`e2e:learning` 通过。

### 2026-12-17 修复个人中心 4EX 阶段条“探索”无故打勾

- 问题：个人中心 4EX 阶段条（探索/练习/实验/展示）把 `state.planner.route`、`state.planner.step > 1`、旧 `state.routes` 与仅打开的 `activeLessonId` 当作已进入“练习”，导致用户尚未规划/学习时“探索”被打勾、练习高亮。
- 修复 `currentFourExInfo()`：`hasRoute` 仅认已确认添加的计划（`state.routes` 中 `addedToCenter`）；`hasLessons` 仅认 `system.completed`、路线 progress.completed 或 `lesson_completed` 事件，不再把仅打开课程/预览算作学习；无进度时阶段条停留在第 1 步“探索”（高亮但不打勾）。
- 测试：`e2e_learning_path.py` 新增校验空状态个人中心 4EX 首个“探索”无 done 类、序号为 1、当前高亮为探索；`npm test`、`npm run check`、`e2e:learning` 通过。

### 2026-12-17 个人中心移除“过程记录（本地）”开发式日志卡

- 用户反馈过程记录属于开发阶段内容，不应出现在个人中心。移除 `renderEventsCard(root)` UI 调用、函数实现及个人中心事件筛选状态/相关未用常量；事件日志本身继续在内部记录（`state.events`），供学习效果报告、Phase 5 验证与“导出全部本地数据”追溯使用。
- 测试：`e2e_smoke.py` 个人中心断言改为确认 `.event-log-card` 已不存在（`hasEventLogRemoved`）；`npm test`、`npm run check`、`e2e_smoke` 通过。
- 文档：`docs/theory/06_platform_positioning_v1.md`、`prototype/README.md` 同步。

### 2026-12-17 移除 4EX 阶段条界面

- 按用户截图要求删除页面中的 4EX 阶段条（探索/练习/实验/展示）：移除学习面板与个人中心的 `renderFourExBar()` 调用及 `currentFourExInfo()`/`renderFourExBar()` 实现；`assessment.js` 中 `deriveFourExStage` 纯逻辑与单测保留（可用于后续需要时），但不再在界面展示该阶段条。
- 测试：`e2e_learning_path.py` 改为校验个人中心不存在 `.four-ex-bar/.four-ex-step`；`npm test`、`npm run check`、`e2e:learning` 通过。

### 2026-12-17 听辨记录可清空 / 删除路线分析冗余块 / AI 助手去重

- **听辨小测可清空**：个人中心“5. 听辨小测”在有累计或上一题记录时显示 `.ear-train-clear`“清空听辨记录”按钮；确认后重置 `state.assessment.earTest = {attempts:0, correct:0, byCategory:{}, last:null}`，移除 `assessment.history` 中 `type='earTest'` 条目并清空当前待答题，记录事件 `ear_test_cleared`（assessment，input 含 previousAttempts/previousCorrect）。事件模型/测试与 `docs/theory/03_backend_contract_draft.md` 同步。
- **删除路线分析两个冗余区块**：从 `renderPlannerAnalysis` 移除“路线分级”（level × target → 节数/反推技法文案）与“真实歌曲案例/音频实测技法 → 路线课程”卡片列表（含“路线课程还会覆盖…”）；保留意图候选、表达轴、扒谱计划与 Agent 面板。
- **AI 助手重复生成去重**：`renderPlannerAnalysis` 在 `p.agentRun` 已包含 `build_inspiration_transcription_plan` 结果时不再额外渲染自动扒谱计划卡；`renderAgentRun` 在已有扒谱计划卡时跳过通用 `answer.practiceSteps` 列表，避免同一份 5 步计划重复显示两次；`e2e_skill_agent.py` 断言 `#view-planner .transcription-plan-card` 总数=1 且 `.agent-run .agent-practice-steps`=0。
- 测试：`e2e_smoke.py` 新增清空听辨记录流程校验（attempts=0、last=null、history earTest 清空、按钮消失、事件记录）；`npm test`、`npm run check`、`e2e_smoke`、`e2e_skill_agent`、`e2e_dream_butterfly`、`e2e_learning_path` 通过。

### 2026-12-17 关闭 AI 扒谱输出：移除音符/和弦排列展示与自动预填

- 按用户要求“要不就不 AI 扒谱，要不就给出多音轨扒谱”：当前先彻底关闭 AI 扒谱（无多音轨能力前不输出单音/复音/和弦排列）。
- `demo.js`：`decodeAudioBlob` 不再提取单音旋律（`analysis.melody = null`），`startAudioAnalysis` 不再调用 Basic Pitch 模型（`modelTranscription` 不产生）；移除 `renderAudioAnalysisBlock` 中“复音音符识别（Basic Pitch ONNX，只读）”与“单音旋律提取（实验性扒谱）/导出旋律 MIDI”整块；移除“载入单音旋律试扒谱”与上传说明中的模型复音识别文案；移除路线分析中音频和弦/旋律展示；计划创建音频路线工程时不再用 chordProgression/melody 预填（用默认 Am/F/Dm/Em 骨架构与空旋律，保留速度/调性/表达轴起点）。
- `audio-report.js`：`compactSummary` 与 `buildAnalysisReport` 移除 `chordProgression`/`melody`/`modelTranscription`（报告 features 同时剔除 `chords`/`chordProgression`）；`buildMetricRows` 移除“和弦估计”行；`audio-analysis.js` 创作方法不再输出“和弦窗口约 …”，限制说明改为“当前版本不做 AI 扒谱（不输出和弦排列/单音旋律/复音音符）”。
- 测试：`audio-report-test.js` 与 `demo-test.js` 同步（紧凑摘要/报告不含扒谱字段、指标 7 行、音频路线工程不预填和弦/旋律、手工构造内容测试版本对比）；`e2e_smoke.py` 校验音频工程不再预填旋律且和弦为默认骨架；`e2e_transcription.py` 校验分析面板无复音/旋律/和弦估计输出且 `melody/modelTranscription` 为空；`npm test`、`npm run check`、`e2e_smoke`、`e2e_transcription`、`e2e_planner_recording`、`e2e_dream_butterfly` 通过。
- 文档：`README.md`、`docs/theory/03_backend_contract_draft.md` 同步。

### 2026-12-17 从这里开始入口精简：去掉顶部说明行，三个起点按钮合并为一个

- `demo.js`：`renderPlannerMode` 删除顶部“从这里开始：先选一个灵感入口…”说明段落；原三张模式卡（我想做一种音乐 / 我想表达一件事 / 我有一个灵感）合并为单个 `.mode-card.mode-card-merged`“说出你的想法”（描述：一句想说的话、一个画面、一种氛围，或上传/录制一段参考音频都可以），点击进入第 2 步并统一使用 `mode='inspiration'`；第 2 步输入标签/占位文案统一为通用“你的想法 / 灵感是什么？”，不再按旧模式切换；保留“没灵感？用示例音频体验”与折叠案例库。
- `demo.css`：新增 `.mode-grid-single`（单列）与 `.mode-card-merged`（横向卡片）样式。
- 测试：相关 E2E（learning_path / core_journey / transcription / llm_intent / planner_recording / dream_butterfly / song_form / long_song）同步改为点击“.mode-card / 说出你的想法”并断言 `.mode-card` 只有 1 个；`npm test`、`npm run check`、`e2e_learning_path`、`e2e_core_journey`、`e2e_transcription` 通过。

### 2026-12-17 学习面板改版：以音轨编辑/听原曲/听输出为主 + 侧边 AI 教练交流

- `demo.js` `renderLearn` 重构为工作区导向：
  - 中间主区：紧凑课程标题/一行 why → **听感对比栏**（`.learn-audio-bar`：`▶ 听原曲` 播放本课教学资产或预置参考片段、`▶ 听输出` 循环播放当前 8 小节工程输出、`⏹ 停止`）→ **音轨编辑主工作区**（`renderProjectStrip` 直接置于听感栏下方，不再被大段文字压到页面深处）→ 保存草稿/完成本课按钮。
  - 文字内容收进默认折叠的 `.learn-more-details`（本课技法卡、步骤、四步协议 `.lesson-protocol`、扒谱学习计划卡、聆听任务/参考说明、练习清单 `.practice-box`），保留测试与按需查看，不再首屏堆满文案；删除旧的 `.learn-path-guide` 与独立 fragment 卡片。
  - 右侧 `.learn-coach.coach-chat` 由静态提示升级为可交流的 AI 教练：初始/反馈消息 + `.coach-thread` 对话线程 + 快捷问题（我现在该做什么 / 帮我检查当前工程问题 / 给我一个最小改动建议）+ `.coach-input` + `.coach-send`；`runCoachQuery` 复用 `makeAgentContext` + `AGENT_TOOLS` + `AGENT_ORCHESTRATOR`（LLM 可用时走只读 LLM，否则规则调度），附带当前工程检查摘要，消息线程按 lessonId 存内存（不写 localStorage）。
  - CSS：`.learn-grid` 在 ≤1100px 仍保持“课程列表 / 工作区 / AI 教练”三列（180px / 1fr / 250px），≤820px 才单列；新增听感栏、折叠说明、教练线程/输入框样式。
  - 工程 meta 中音频来源标签由“音频转写”改为“音频起点”。
- 测试：`e2e_learning_path.py` 增加学习页布局校验（听原曲/听输出按钮、音轨工作区、折叠说明、AI 教练输入框）并实际点击快捷问题验证教练回复；`e2e_smoke.py` 改为校验“▶ 听原曲”按钮；`npm test`、`npm run check`、`e2e_learning_path`、`e2e_smoke`、`e2e_core_journey`、`e2e_love_song`、`e2e_dream_butterfly` 通过。

### 2026-12-17 学习页课程切换真正切换右侧：按课程聚焦工作区 + 系统课程独立练习工程

- 问题：左侧 12 节课程切换时右侧始终是同一个“系统学习工程”，只有标题变化，课程列表失去意义。采用两条结合的方法：
  1. **系统路线按课程独立工程**：`currentProjectKey()` 对无路线学习改为 `system::<lessonId>`，`createSystemLessonProject(lesson)` 依据该课 `reference.config` 定制标题（`<课程名> · 练习工程`）、速度、和弦、贝斯、空间/低频等起始参数（不预填旋律/歌词/软音源/音频轨，避免冒充用户作品或误触发掌握度工程检查）；切换课程即切换到不同工程状态。已确认的 AI/学习计划仍共享同一份路由工程以贯穿五阶段，但右侧工作区会随课程聚焦变化并显示“灵感输入 / 规划输出 / 本课”横幅。
  2. **按课程聚焦右侧工具**：`WORKSPACE_FOCUS` 定义 plan/melody/bass/lyrics/structure/arrangement/audio/mix/mastering/export/review 等焦点（`lessonWorkspaceFocusKey` 按课程映射），`renderProjectStrip` 给非本课面板加 `.focus-suppressed`（保留 DOM 但默认隐藏）；顶部 `.project-focus-banner` 显示“本课聚焦 + 描述 + 本课示例/灵感输入与规划输出”，并提供 `.project-focus-toggle`“显示全部工具/只显示本课工具”切换；切换课程会重置为聚焦模式。
- 测试：`e2e_learning_path.py` 新增课程切换断言——切换到“混音基础”后 `data-focus=mix`、混音面板可见/配器面板收起、工程标题含混音基础且生成独立 `system::mixing` 工程；切回“把感受翻译成”恢复 plan 聚焦与 `system::emotion-map` 工程；`e2e_core_journey.py` 进入课程后先点“显示全部工具”覆盖全五阶段工具；`npm test`、`npm run check`、`e2e_learning_path`、`e2e_core_journey`、`e2e_smoke`、`e2e_love_song`、`e2e_dream_butterfly` 通过。

### 2026-12-17 修复课程切换后音轨消失：恢复共享工程并兼容迁移

- 问题：上一轮为了让课程切换改变右侧，将系统课程工程改为 `system::<lessonId>` 独立工程；用户已在工程里导入的音频轨因此“消失”，且部分课程焦点会隐藏音频轨面板。
- 修复：`currentProjectKey()` 恢复为 `state.activeRouteId || 'system'`（已确认计划与系统路线共享同一份 8 小节工程，音轨/编辑跨课程保留）；新增 `migrateSystemLessonProjects()` 在无 activeRoute 时把 `system::*` 旧数据合并回 `system`，优先选择含真实编辑/音频轨/软音源/旋律/版本且最近更新的工程，避免空练习工程覆盖用户数据；工作区聚焦时若工程已有音频轨或软音源轨，`.project-audio-tracks` 面板强制保持可见，不被 `.focus-suppressed` 隐藏。
- 课程切换差异化保留：右侧仍按课程切换 `data-focus` 聚焦面板（如混音课显示调音台、配器收起），并显示本课聚焦/路线灵感横幅与“显示全部工具”开关。
- 测试：`e2e_learning_path.py` 课程切换断言改为校验焦点切换与共享 `system` 工程（不再要求独立 `system::*` 工程）；`npm test`、`e2e_learning_path` 通过。

### 2026-12-17 音轨左侧收拢为“属性”下拉菜单

- `demo.js`：音频轨行左侧只保留名称输入框 + `.audio-track-props` 下拉（summary“属性”），原平铺的类型、起始小节/格、◀1拍/1拍▶、裁剪起点、时长、淡入、淡出、复制音轨、替换音频、删除、元信息全部收进 `.audio-track-props-panel` 浮层；软音源轨行同样收拢为名称 + “属性”下拉（音色/音型/八度/删除/元信息）。
- `demo.css`：多轨时间轴左列宽度由 `minmax(200px,260px)` 缩到 `minmax(160px,190px)`，名称输入缩窄；属性面板改为绝对定位浮层（宽 380px、可浮在时间轴上方，不把行撑宽），`.audio-timeline-stack` 允许浮层溢出。
- 测试：既有音频轨/软音源轨 E2E（属性隐藏在下拉内仍可被脚本操作）通过：`npm test`、`npm run check`、`e2e_core_journey`、`e2e_smoke`、`e2e_transcription`。

### 2026-12-17 删除曲式规划器 UI、折叠乐段与配器高级设置，并新增竞品调研

- `demo.js`：移除 `renderProjectFormPlanner` 与 `applyProjectSongForm` UI 逻辑及工程条调用（曲式模型 `song-form-model.js`/`DEMO.applySongForm` 保留供底层数据/学习里程碑兼容，但界面不再显示曲式规划器与能量曲线）；乐段与配器区块包进默认折叠的 `<details class="project-arrange-details">`（摘要“乐段与配器（高级设置：速度/调性/小节数/乐段/音色/鼓组）”），不再占用普通 8 小节迭代首屏。
- 脚本/测试：删除 `scripts/e2e_song_form_work.py` 并移除 `package.json` 的 `e2e:song-form`；`e2e_long_song_pipeline.py` 改为通过工程总小节数输入扩展到 64 小节（断言 3 乐段/4 旋律音/长曲混音母带 WAV/DAW 链路）；`docs/research/competitor-research-2026-12-17.md` 新增竞品调研；`npm test`、`npm run check`、`e2e_core_journey`、`e2e_learning_path`、`e2e_smoke`、`e2e_long_song_pipeline` 通过。
- 文档：README 删除曲式规划器 E2E/功能描述并加入竞品调研链接；`docs/memory/00_project_brief.md` 记录变更。

### 2026-12-17 明确平台差异化：不是 AI 生成音乐，而是轻量零基础音乐教学与日常素养培养

- 用户明确核心差异化：平台不是 AI 生成音乐平台，而是**轻量化的零基础音乐教学平台**，将**音乐学习与音乐素养培养（听辨、节奏、和声、表达、创作习惯）融入日常**。
- 同步更新 `docs/theory/06_platform_positioning_v1.md`（一页结论/Why/变更记录新增差异化对比表：vs 生成式 AI、vs 乐器陪练、vs 乐理工具、vs 云 DAW）、`docs/research/competitor-research-2026-12-17.md`（定位基准与结论新增“轻量日常化”判断及日常化产品建议）、`README.md` 顶部定位与 `docs/memory/session-handoff.md`。

### 2026-12-17 删除“本课聚焦”提示横幅，精简“原声对比”面板

- 删除工程区顶部 `.project-focus-banner`（本课聚焦标签/说明/示例行），将“全部工具/只看本课工具”开关 `.project-focus-toggle` 收入工程标题行，按课程聚焦逻辑保留但不再占一整块。
- “扒谱复刻练习”功能保留（听原声→用音源/音轨复刻→对比是轻量音乐素养教学的核心动作），但精简为紧凑“原声对比（听原声 / 我的复刻 / 一起听）”一条：保留原声参考轨选择与 `听原声 / 听我的复刻 / 一起听 / 停止` 按钮及 data 属性，删除长说明、3 步清单、素材统计与底部操作提示文字；无音轨时仅显示一行导入/录音提示。
- 测试：`e2e_transcription.py`、`e2e_dream_butterfly_work.py` 移除对旧清单/步骤数量的断言，`e2e_learning_path` / `e2e_core_journey` 继续通过；`npm test`、`npm run check` 通过。

### 2026-12-17 修复规划前出现扒谱入口、原声音轨未带入学习页

- 问题：路线规划页（从这里开始）尚未完成路线时就显示“扒谱练习”入口与一大段说明；且从音频生成路线进入学习页后，上传/录制的原声没有进入音轨实验室，看起来像两个割裂页面。
- 修复 `demo.js`：移除规划页/路线页的 `renderTranscriptionPracticeBridge` 入口及对应长说明（删除 bridge/openTranscriptionPractice 辅助函数）；新增 `maybeImportPlannerAudioTrack(project, route)`，当从音频路线开始第一课/进入学习工程时自动把 planner 的上传/录制/示例原声写入 IndexedDB 并加入工程音频轨（`audio_track_imported` 的 `context='planner_audio'`），同时设为首选原声参考，学习页直接显示音轨标签与音轨实验室/原声对比；音频分析“分析说明与局限”折叠为 `<details>`，不再平铺长文；移除分析区“扒谱练习”旧长文案。
- 测试：`e2e_transcription.py` 重写主流程为上传分析 → 规划路线（分析→生成学习计划→开始第一课）→ 自动导入原声音轨 → 原声对比/复刻；`e2e_planner_recording.py`、`e2e_skill_agent.py`、`e2e_dream_butterfly_work.py` 同步（未规划前断言无 bridge/send；`planner_audio` 导入事件）；`npm test`、`npm run check`、`e2e_transcription`、`e2e_planner_recording`、`e2e_skill_agent`、`e2e_dream_butterfly` 通过。

### 2026-12-17 学习页音轨实验室始终可见 + 原声音频跨刷新持久化

- 问题：只把原声懒导入 `getProject()` 依赖内存 `planner.audioUrl` 与 `audioAnalysis`；刷新后 `state-model.normalizeState` 清空两者，旧流程里上传/录制/示例原声也从未写入 IndexedDB，导致学习页看不到原声音轨；同时非录音课程会按 focus 隐藏音轨实验室。
- 修复 `demo.js`：`startAudioAnalysis` 先把原声写入 IndexedDB（`persistPlannerAudioBlob` 生成 `planner-*` blobKey，并清理不再被工程/路线引用的旧原声），`buildPlannerRoute` 把 `blobKey` 写入 `route.audio`；`maybeImportPlannerAudioTrack` 优先按 `route.audio.blobKey` 从 IndexedDB 恢复、兼容 `planner.audioBlobKey`/内存 `audioUrl`，以 `project.plannerAudioImportedKey` 与 `原声参考 ·` 轨去重；`isBlobKeyReferenced` 增加扫描路线 `audio.blobKey` 防止误删仍被计划引用的原声；清理 planner 原声时同步清空 `audioBlobKey`。
- 布局：`renderProjectStrip` 中音轨实验室移到工程小节概览之后、`乐段与配器` 之前，且 `addSectionNode` 不再对 `audio` 应用 `focus-suppressed`，所有课程都默认显示音轨实验室。
- 状态：`state-model.js` 增加 `planner.audioBlobKey` 默认值并在 normalize 保留（空值/非字符串回退 `''`）；单测 `state-model-test.js` 覆盖。
- 测试：`e2e_transcription.py` 增加刷新后从 IndexedDB 恢复原声音轨与音轨实验室可见断言；`e2e_learning_path.py` 增加课程切换时音轨实验室不被折叠断言；`npm test`、`npm run check`、`e2e_transcription`、`e2e_learning_path`、`e2e_planner_recording`、`e2e_skill_agent`、`e2e_dream_butterfly_work`、`e2e_smoke`、`e2e_core_journey` 通过。

### 2026-12-17 原声轨与用户自定义音轨分离

- 问题：上方的“原声对比”和下方时间轴都在播放同一条原声，原声被混在 `project.audioTracks` 里，和用户自定义音轨/软音源/混音/导出混在一起。
- 数据模型：`transcription-practice-model.js` 改为读取工程独立原声轨 `project.referenceAudio`（`id='reference-audio'`，带 `name/fileName/blobKey/durationSec`），不再从 `audioTracks` 解析参考轨；`summarizeAttempt`/`isolateProjectForPractice` 只把 `audioTracks` 当作用户自定义复刻；`reference`/`both` 隔离副本临时把 `referenceAudio` 注入副本的 `audioTracks` 并补默认混音通道，`attempt` 只保留自定义音轨，原工程不被修改。
- 持久化与迁移：`maybeImportPlannerAudioTrack` 进入学习页时把规划页原声写入 `project.referenceAudio`（不再 `addProjectAudioTrack`），事件 `audio_track_imported` 仍带 `input.context='planner_audio'`，output 增加 `referenceAudioId/trackId/referenceName`；`ensureProjectReferenceAudio` 把旧数据里名称 `原声参考 · ` 或匹配 `plannerAudioImportedKey` 的音频轨迁移到 `referenceAudio` 并清理其混音/乐段通道；`isBlobKeyReferenced` 扫描 `referenceAudio`/快照引用；`applyProjectSnapshot` 同步恢复 `referenceAudio`。
- 界面：上方 `renderTranscriptionPracticePanel` 标题改为“原声轨（听原声 / 听我的复刻 / 一起听）”，下拉显示原声文件名与时长（单条），仅作为原声轨；下方 `renderAudioTracksPanel` 标题明确为“我的自定义音轨”，时间轴只列 `audioTracks`/`synthTracks`，空态提示可录音/导入/添加软音源；原声轨不进入工程小节 `♪` 标签、乐段轨道开关、调音台或成品导出。
- 测试：`transcription-practice-model-test.js` 重写为新模型；`e2e_transcription.py` 校验原声在 `referenceAudio`、下方 `.audio-track-row` 为 0、刷新恢复；`e2e_planner_recording.py`、`e2e_skill_agent.py`、`e2e_dream_butterfly_work.py`、`e2e_smoke.py` 同步（冒烟断言乐段开关恢复为 4 软音源轨、原声不进下方时间轴、上传自定义轨为 audio-1）；全部通过。

### 2026-12-17 学习页隐藏解释长文、折叠小节概览并固定原声轨位置

- 学习页 `#view-learn`：新增 `.explain-note` 标记并隐藏全部解释性长段（音轨实验室说明、工程编辑/歌词/混音/软音源/母带操作说明、调参说明、调外音说明、工程底部功能清单、调整感受说明、教练边界说明等）；`learn-why`（本课原因）与 `learn-intent`（路线总结长文）同样隐藏，保留“调整感受”按钮。说明性长文仅保留折叠区或短状态/空态文案。
- 原声轨位置：`renderAudioTracksPanel` 改为先渲染上方独立“原声轨”面板（`renderTranscriptionPracticePanel`），再渲染下方“我的自定义音轨（录音 / 导入 / 软音源 · 时间轴编辑）”标题与操作/时间轴，确保上方原声优先可见；空原声态文案缩短为一行提示。
- 8 小节格子：它是只读工程概览（每小节显示乐段标签、旋律点、和弦、贝斯、鼓组与自定义音频轨标签；用于快速看结构，编辑在“编辑旋律/乐段与配器/时间轴”），改为默认折叠的 `<details class="project-bars-details">`，DOM 中保留 `.project-bars/.project-chord/.project-bass/.project-dot` 等供测试与展开查看。
- 旧数据迁移落盘：`getProject()` 在 `ensureProjectReferenceAudio` 迁移旧 `原声参考 ·` 音频轨后立即 `save()`，避免仅内存迁移；刷新后原声仍在。
- 测试：`e2e_transcription.py` 增加原声面板位于自定义音轨标题之前且可见、8 小节概览默认折叠、`.explain-note/.learn-why/.learn-intent` 已隐藏断言；`e2e_smoke`、`e2e_learning_path`、`e2e_core_journey`、`e2e_dream_butterfly_work` 回归通过。

### 2026-12-17 删除学习页 8 小节格子组件

- 评估：只读 8 小节格子（乐段标签/旋律点/和弦/贝斯/鼓组/自定义音频轨标签）与编辑器/时间轴重复，且在截图里占据首屏。
- 删除 `renderProjectStrip` 中整个 `.project-bars` / `.project-bars-details` 渲染及相关调外音红点说明；保留 `.project-bars-field`/`.project-total-bars`（乐段与配器里的总小节数设置）和 `.project-actions` 的“把调外音移到调内”按钮。和弦/贝斯/逐小节鼓组编辑仍通过“编辑旋律”编辑器，音频轨仍在时间轴，听原声/听输出保留。
- 测试：`e2e_smoke.py` 改为从 localStorage 工程状态断言预填旋律/和弦、常见进行模板、逐小节鼓组与音频行；`e2e_core_journey.py` 用 `.audio-track-row` 替代 `.project-audio-tag`；`e2e_transcription.py` 断言 `.project-bars` 不再渲染；全部通过。

### 2026-12-17 原声轨改为波形音轨样式

- 问题：原声轨区域之前只有下拉/文件名（`select` 显示 `demo-4536251.wav（17 秒）`），不像下方自定义音轨那样的真实音轨。
- 修复 `renderTranscriptionPracticePanel`：移除下拉选择器，改为与下方时间轴一致的只读音轨泳道 `.reference-audio-timeline`（小节网格刻度 + `.audio-clip.reference-audio-clip` 波形画布 + 文件名/时长标签），复用 `getAudioTrackWaveform`/`drawAudioClipWaveform`；上方保留“听原声 / 听我的复刻 / 一起听 / 停止”按钮与原声文件名/时长。原声轨仍独立于 `audioTracks`，不参与混音/导出。
- 测试：`e2e_transcription.py` 断言原声波形轨道存在、标签含文件名、无下拉选择器且刷新后仍恢复；`e2e_planner_recording`、`e2e_skill_agent`、`e2e_dream_butterfly_work`、`e2e_smoke` 同步等待条件并通过。

### 2026-12-17 原声轨时间轴补齐标尺/竖线播放头并与下方对齐

- 问题：原声轨虽有波形但缺少竖线播放头，且与下方自定义音轨时间轴横向不对齐。
- 修复 `renderTranscriptionPracticePanel`：原声轨改为复制下方时间轴结构（`.audio-timeline-stack.reference-audio-stack` = 标尺行 `.reference-audio-ruler` + 原声行 `.reference-audio-row` 左侧名称/时长列 + 右侧波形 `.reference-audio-timeline` 泳道），包含标尺播放头 `.timeline-playhead.ruler-playhead`（可拖动）与泳道竖线 `.timeline-playhead.lane-playhead`；通过全局 `updateTimelinePlayheadDom` 与下方竖线同步。
- 对齐：`.transcription-practice-compact` padding 调整为与 `.audio-timeline-board` 相同的 8px（边框同为 1px），原声行与下方轨道行共用 `minmax(160px,190px) minmax(0,1fr)` 列宽，使原声标尺/泳道与下方标尺/用户音轨泳道左右边界一致。
- 测试：`e2e_transcription.py` 增加原声标尺/泳道竖线数量与上下左右宽度对齐断言；`e2e_smoke`、`e2e_core_journey`、`e2e_learning_path`、`e2e_dream_butterfly_work`、`e2e_planner_recording`、`e2e_skill_agent` 回归通过。
