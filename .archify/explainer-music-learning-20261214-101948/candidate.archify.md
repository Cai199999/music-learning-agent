# 把想说的话变成音乐：AI 表达教学平台的市场空位 {#music-learning-market}

有，但空位不在“教软件”，而在“教表达”：**以表达意图为起点、按需学习、AI 只教不做**。

- 现有平台多教操作与乐理，很少从“你想说什么”开始。
- Ableton Learn 已验证“浏览器互动 + 不替用户生成”，但仍以工具和基础为主。[来源](source:abletonlearn)
- 中文平台以视频课为主，互动产品多做乐理和听感，很少带用户走完表达流程。[来源](source:iyamusic)
- AI 音乐产品大多直接生成成品，教学产品又缺少真正会“诊断表达”的 AI 教练。

@answer scope="公开资料调研 · 截至 2026-12-14 · GitHub 星数为当日快照"
@meta locale=zh-CN
@source abletonlearn title="Ableton Learn" url=https://learn.ableton.com/
@source cdm title="Ableton quietly launched Learn" url=https://cdm.link/ableton-learn/
@source learningmusic title="Ableton Learning Music" url=https://learningmusic.ableton.com/
@source buildingblocks title="Audible Genius · Building Blocks" url=https://audiblegenius.com/buildingblocks
@source hooktheory title="Hooktheory" url=https://www.hooktheory.com/
@source musicca title="Musicca" url=https://www.musicca.com/
@source soundgym title="SoundGym" url=https://www.soundgym.co/
@source iyamusic title="哎呀音乐" url=https://www.iyamusic.com/
@source xuetangx title="学堂在线 · 电子音乐制作" url=https://www.xuetangx.com/course/xacom13051004989/31380979
@source opendaw title="openDAW" url=https://github.com/andremichelle/openDAW
@source twomoons title="Two Moons" url=https://github.com/moayuisuda/two-moons
@source workbook title="Music Workbook" url=https://github.com/glenzli/music-workbook

## 把想说的话变成音乐，到底教什么？ {#express}

不是先教软件，而是先建立“表达意图 → 音乐手段”的映射。

| 入口 | 用户可能说的话 | 音乐上先关注 |
| --- | --- | --- |
| 情绪 / 感受 | “我最近很空” | 速度、调式、织体、空间 |
| 想说的话 | “我想对他说对不起” | 语气、旋律下行、留白、音色 |
| 想讲的事 | “夏天结束的那天” | 结构、段落、动机重复、配器 |
| 画面 / 意象 | “凌晨的霓虹” | 音色、低频脉冲、混响、稀疏度 |

再看几种常见意图的处理方向：

| 想表达 | 常用手段 | 常见误区 |
| --- | --- | --- |
| 孤独 | 慢速、稀疏织体、窄音域、留白、大混响、小调 | 音符太多，只是安静的热闹 |
| 希望 | 上行旋律、大调、明亮音色、逐层加入 | 过早给满，副歌失去抬升 |
| 紧张 | 不协和音程、固定音型、切分、低频持续、突然静音 | 全程都满，听众很快疲劳 |
| 温柔 | 中慢速、级进旋律、温暖音色、柔和起音 | 混响过多，声音变糊 |
| 愤怒 | 强力度、失真、密集鼓、低音重复、突然对比 | 只有响度，没有结构 |
| 自由 | 宽音域、开放和声、不规则节奏、空间感 | 缺少锚点，听起来散 |

@workflow id=express-loop title="表达驱动学习闭环"
| hear | 说清想表达什么 | frontend |
| dissect | 拆一个参数 | backend |
| change | 用户动手改 | frontend |
| create | 写 8 小节 | frontend |
| review | 复盘意图与听感 | backend |
| hear > dissect | |
| dissect > change | |
| change > create | |
| create > review | |

@callout id=no-answer level=note title="评估不做标准答案"
AI 只指出可观察的音乐特征，问“这是你想表达的吗”。最终判断交给用户、同伴和老师。

## 市场上有哪些同类平台？ {#market}

| 平台 | 形态 | 中文 | 交互 | AI 边界 | 覆盖完整做歌 |
| --- | --- | --- | --- | --- | --- |
| Ableton Learn | 浏览器互动课 + Playground | 否 | {good:强} | 只教不做 | 基础到进阶，preview[](source:abletonlearn) |
| Ableton Learning Music | 浏览器互动教程 | 是 | {good:强} | 无 AI | 否，只讲基础[](source:learningmusic) |
| Audible Genius Building Blocks | 浏览器互动课 | 否 | {good:强} | 无 AI | 部分，偏作曲与耳训[](source:buildingblocks) |
| Hooktheory / Hookpad | 乐理分析 + 写歌工具 | 否 | 较强 | 助手可选 | 部分，偏和声与旋律[](source:hooktheory) |
| Musicca | 乐理与听感练习 | 是 | {good:强} | 无 AI | 否[](source:musicca) |
| SoundGym | 混音耳训游戏 | 否 | {good:强} | 无 AI | 否[](source:soundgym) |
| 哎呀音乐 | 视频课 | 是 | 弱 | 视课程 | 是，但被动[](source:iyamusic) |
| 学堂在线《电子音乐制作》 | 高校 MOOC | 是 | 弱 | 无 AI | 是，但被动[](source:xuetangx) |
| openDAW | 网页 DAW | 多语言 | 工具 | 明确不生成 | 工具，不是课程[](source:opendaw) |
| Two Moons | 开源乐理互动平台 | 是 | {good:强} | 助手可选 | 否[](source:twomoons) |

## 空位到底在哪里？ {#gap}

| 维度 | 现状 | 机会 |
| --- | --- | --- |
| 教学目标 | 课程先行、软件先行 | 表达意图先行、按需学习 |
| 语言 | Ableton Learn 英文优先；中文多为视频课 | 全中文术语、曲例与客服 |
| DAW | 互动课多绑定自家生态 | Ableton、FL、Cubase、Studio One 通用 |
| 链路 | 乐理、耳训、单点技能居多 | 从空白工程走到导出成品 |
| 反馈 | 视频课没有即时判定 | 节奏、音高、和弦实时纠错 |
| AI 角色 | 生成型产品多，教练型产品少 | 只读诊断与可视化建议 |
| 场景 | 个人自学为主 | 教师可布置、可追踪的课堂模式 |
| 理念 | AI 一键成曲产品变多 | “AI 只教不做”的手艺品牌 |

@callout id=window level=warning title="窗口为什么在收窄"
Ableton Learn 已经验证“浏览器互动 + 不替用户生成”的需求。它一旦中文化并扩课，正面竞争会立刻出现。留给新产品的差异，只剩表达意图教学法、本地化和 DAW 无关。

## AI 教练应该做什么，不该做什么？ {#ai-boundary}

把 AI 限制在“只读建议”，是产品与技术共同约束，不是一句口号。

| 环节 | AI 可以做 | AI 不能做 |
| --- | --- | --- |
| 听 | 分析工程、定位问题 | 生成音频 |
| 讲 | 解释概念、提问、给参考 | 替用户做决定 |
| 练 | 出题、评分、调难度 | 自动完成练习 |
| 创 | 给 2–3 个候选、可视化 ghost | 写入 MIDI、自动编曲 |
| 混 | 看频谱、提示冲突 | 自动混音、自动母带 |

@workflow id=coach-loop title="AI 教练闭环"
| user | 用户操作工程 | frontend |
| snapshot | 读取工程快照 | backend |
| analyze | 诊断与乐理分析 | backend |
| overlay | 可视化建议 | frontend |
| commit | 用户自己落笔 | frontend |
| user > snapshot | |
| snapshot > analyze | |
| analyze > overlay | |
| overlay > commit | 用户选择 |

@callout id=readonly level=warning title="关键约束"
AI 的返回只包含 `diagnosis`、`highlight`、`options`、`question`、`next_step`。前端只渲染只读图层；AI 不能调用 `writeMidi`、`renderAudio` 或 `applySuggestion`。

## GitHub 上有哪些可参考的项目？ {#github}

| 项目 | Stars | 许可证 | 可借鉴 |
| --- | ---: | --- | --- |
| openDAW[](source:opendaw) | 2.5k | AGPL-3.0 | 网页 DAW 架构、音频引擎、教育定位 |
| Two Moons[](source:twomoons) | 243 | GPL-3.0 | 钢琴、和弦编辑器、钢琴卷帘、五线谱 |
| Learning Music with Strudel | 374 | 未标注 | 用 Strudel 教零基础做 Beat 的课程结构 |
| Music Workbook[](source:workbook) | 4 | MIT | 中文乐理练习册的题型与复习机制 |
| music-theory-room | 0 | PolyForm NC | 离线乐理练习的题型组织 |
| artiphishle/daw | 6 | MIT | Tone.js + React 的 Web DAW 雏形 |

@callout id=license level=note title="许可证要先看"
openDAW 用 AGPL-3.0，Two Moons 用 GPL-3.0。直接改代码可能带来开源义务。更稳的做法是借鉴架构与交互，自己实现教学层。

## 做一首歌需要哪些工具？ {#what-it-takes}

先决定想表达什么，再选工具；下面这些是手段，不是目的。

@workflow id=song-pipeline title="从动机到发行"
| lane ideate | 构思 |
| lane write | 写作 |
| lane produce | 制作 |
| lane post | 后期 |
| lane ship | 发行 |
| idea | 动机与参考曲 | external | ideate |
| chord | 和弦进行 | backend | write |
| rhythm | 鼓组律动 | backend | write |
| melody | 旋律 hook | backend | write |
| arrange | 配器与结构 | backend | produce |
| record | 录音与编辑 | backend | produce |
| mix | 混音 | backend | post |
| master | 母带 | backend | post |
| release | 发行 | external | ship |
| idea > chord | |
| chord > rhythm | 铺底 |
| rhythm > melody | |
| melody > arrange | |
| arrange > record | |
| record > mix | |
| mix > master | |
| master > release | |

| 类别 | 最低配置 | 说明 |
| --- | --- | --- |
| 硬件 | 电脑 + 耳机 | 声卡、MIDI 键盘、话筒可以后加 |
| 软件 | 一款 DAW | 免费可选 GarageBand、Cakewalk、LMMS、BandLab |
| 音源 | DAW 自带 + 免费音源 | 鼓、贝斯、钢琴、合成器够用 |
| 知识 | 节拍、音程、和弦、曲式 | 先学够用的部分，不必先啃完整乐理 |
| 耳朵 | 听辨节奏、音高、音色 | 每天练 10 分钟 |
| 素材 | 可商用采样与循环 | 保留授权记录，避免下架 |
| 发行 | 分发平台与版权登记 | 网易云音乐人、QQ 音乐人、DistroKid |

## 第一版应该先做什么？ {#mvp}

@steps id=mvp-steps
| course | 一个表达任务的三节课 | 说清意图 → 8 小节草稿 → 按需微课；先选“凌晨回家”或“想对一个人说对不起”。 |
| sandbox | 浏览器沙盒 | 鼓机、钢琴卷帘、两轨，外加速度/调式/音色/空间。 |
| coach | AI 表达教练 | 诊断、高亮、2–3 个候选、提示强度；不写工程。 |
| judge | 实时判定 | 判节奏偏差与音高，指出错在第几拍。 |
| account | 账号与作品集 | 保存作品、创作说明、连续学习、错题复习。 |
| export | 导出 MIDI | 用户拿走自己写的旋律，进任何 DAW 继续做。 |
| brand | AI 只教不做 | 写清“AI 不替你创作”，把立场变成记忆点。 |

- [ ] 确认首发表达任务：一种情绪、一句想说的话，还是一个故事
- [ ] 确认首发用户：完全小白，还是会一点乐器的人
- [ ] 确认 DAW 策略：通用教学，还是选一款做深度
- [ ] 确认 AI 边界：只读建议，绝不写入工程
- [ ] 确认评估方式：自评、同伴、老师各占多少
- [ ] 确认课程来源：自研、签约老师，还是 UGC
- [ ] 确认素材版权：逐条登记来源与授权
- [ ] 确认商业模式：免费加订阅、买断，还是机构授权
