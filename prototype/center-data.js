/*
 * 学习中心 · 完整课程地图
 * ------------------------------------------------------------
 * 6 个阶段，覆盖“从听见一首歌到发行一首歌”的全过程。
 * 其中 9 节课与“从灵感到第一课”的个性化路线共用同一套 lesson id。
 */
(function (root) {
  'use strict';

  root.CENTER_CURRICULUM = [
    {
      id: 'listen',
      title: '听见与感受',
      subtitle: '先学会听，再开始做',
      lessons: [
        { id: 'emotion-map', title: '情绪与音乐参数', duration: '6 分钟', outcome: '把感受翻译成速度、调式、密度、空间' },
        { id: 'space', title: '留白与织体', duration: '5 分钟', outcome: '听出“满”和“空”的差别' },
        { id: 'listen-cues', title: '听辨：节奏、音高、音色', duration: '8 分钟', outcome: '能说出你听到的三个线索' },
        { id: 'reference', title: '参考曲拆解', duration: '8 分钟', outcome: '从一首歌里拆出一个可学的技巧' }
      ]
    },
    {
      id: 'theory',
      title: '乐理与和声',
      subtitle: '知道颜色，才能选颜色',
      lessons: [
        { id: 'minor-color', title: '小调不是悲伤', duration: '5 分钟', outcome: '选出最贴近意图的调式' },
        { id: 'intervals', title: '音程与音阶', duration: '8 分钟', outcome: '听出距离，也看懂距离' },
        { id: 'chords', title: '和弦与级数', duration: '9 分钟', outcome: '用 I–V–vi–IV 说话' },
        { id: 'modes', title: '调式色彩', duration: '9 分钟', outcome: '用多利亚、弗里吉亚改变颜色' }
      ]
    },
    {
      id: 'rhythm',
      title: '节奏与律动',
      subtitle: '让身体先动起来',
      lessons: [
        { id: 'rhythm', title: '让节奏不安', duration: '5 分钟', outcome: '听出“稳”和“错位”的差别' },
        { id: 'groove', title: '鼓组与 groove', duration: '8 分钟', outcome: '做出一个不僵硬的鼓组' },
        { id: 'syncopation', title: '切分与 swing', duration: '8 分钟', outcome: '让时间有一点点歪' }
      ]
    },
    {
      id: 'melody',
      title: '旋律与结构',
      subtitle: '让一句话有开头和结尾',
      lessons: [
        { id: 'motif', title: '3 个音就能走路', duration: '6 分钟', outcome: '写一个 3 音动机并重复' },
        { id: 'melody-contour', title: '旋律走向与呼吸', duration: '8 分钟', outcome: '让旋律像说话一样有语气' },
        { id: 'structure', title: '8 小节怎么安排', duration: '6 分钟', outcome: '选一个能听懂的结构' }
      ]
    },
    {
      id: 'texture',
      title: '音色与编曲',
      subtitle: '把空间做成你想要的空气',
      lessons: [
        { id: 'low-pulse', title: '低频不是越响越好', duration: '6 分钟', outcome: '给夜路加一条不抢戏的低频' },
        { id: 'reverb', title: '混响是夜里的空气', duration: '5 分钟', outcome: '用空间感决定听众离你多远' },
        { id: 'synth', title: '合成器基础', duration: '10 分钟', outcome: '用振荡器、滤波器、包络做一个音色' },
        { id: 'arrangement', title: '配器与层次', duration: '9 分钟', outcome: '知道什么时候加、什么时候减' }
      ]
    },
    {
      id: 'finish',
      title: '录音、混音与发行',
      subtitle: '把草稿变成作品',
      lessons: [
        { id: 'finish', title: '把草稿变成作品', duration: '4 分钟', outcome: '导出、写说明、发给一个人听' },
        { id: 'recording', title: '录音基础：录下一条干净的声音', duration: '8 分钟', outcome: '一条干净、位置正确的录音/导入音频轨' },
        { id: 'mixing', title: '混音基础：EQ 与压缩', duration: '8 分钟', outcome: '一次有依据的 EQ/压缩/发送调整与混音诊断' },
        { id: 'mastering', title: '母带与参考响度', duration: '7 分钟', outcome: '设置目标响度与限制器并完成一次响度检查/成品导出' },
        { id: 'release', title: '发行与版权', duration: '6 分钟', outcome: '知道怎么把歌发出去' }
      ]
    },
    {
      id: 'project',
      title: '作品实战（进阶）',
      subtitle: '从 8 小节走到完整流行歌',
      advanced: true,
      lessons: [
        // 歌词写作
        { id: 'lyrics-theme', title: '歌词：主题与叙事', duration: '10 分钟', outcome: '写出一句能撑起整首歌的核心句' },
        { id: 'lyrics-rhyme', title: '歌词：押韵与语气', duration: '10 分钟', outcome: '让词唱起来不别扭' },
        { id: 'lyrics-hook', title: '歌词：Hook 与副歌记忆点', duration: '12 分钟', outcome: '写出一个能被记住的副歌句' },

        // 人声旋律与演唱
        { id: 'vocal-melody', title: '人声旋律：音区与呼吸', duration: '10 分钟', outcome: '写出适合人声的旋律线' },
        { id: 'vocal-diction', title: '咬字、语气与情绪', duration: '10 分钟', outcome: '让一句话听起来像在说，而不是在念' },
        { id: 'vocal-recording', title: '人声录音与 comping', duration: '12 分钟', outcome: '录一条可用的人声主唱' },

        // DAW 实操
        { id: 'daw-project', title: 'DAW 工程与交接包', duration: '7 分钟', outcome: '一份可在 DAW 中继续处理的 MIDI + 分轨 + 说明 JSON ZIP' },
        { id: 'daw-midi', title: 'DAW：MIDI 编辑与自动化', duration: '12 分钟', outcome: '用自动化做出变化' },
        { id: 'daw-audio', title: 'DAW：音频剪辑与人声修音', duration: '14 分钟', outcome: '剪出干净的段落与人声' },
        { id: 'daw-bus', title: 'DAW：总线与导出', duration: '10 分钟', outcome: '知道总线、发送和导出怎么设' },

        // 流行曲式深度
        { id: 'form-verses', title: '曲式：Verse / Pre / Chorus', duration: '12 分钟', outcome: '写出主歌到副歌的抬升' },
        { id: 'form-bridge', title: '曲式：Bridge / Outro / Hook 重复', duration: '12 分钟', outcome: '让 3 分钟不塌' },
        { id: 'form-energy', title: '曲式：3 分钟能量图', duration: '10 分钟', outcome: '画出整首歌的紧张与释放' },

        // 编曲实战
        { id: 'arrange-reference', title: '编曲：参考曲拆解', duration: '14 分钟', outcome: '从一首歌拆出 3 个可复用的编曲手段' },
        { id: 'arrange-layers', title: '编曲：三层法与频率空间', duration: '12 分钟', outcome: '知道什么时候加、什么时候减' },
        { id: 'arrange-rewrite', title: '编曲：同一段改 3 版', duration: '15 分钟', outcome: '用同一段素材做出 3 种情绪' },

        // 混音母带深度
        { id: 'mix-gain', title: '混音：增益、声场与总线', duration: '12 分钟', outcome: '建立稳定的混音起点' },
        { id: 'mix-eq-comp', title: '混音：EQ 与压缩', duration: '14 分钟', outcome: '让人声和伴奏各就各位' },
        { id: 'mix-space', title: '混音：混响、延迟与自动化', duration: '12 分钟', outcome: '用空间和变化撑住情绪' },
        { id: 'master-reference', title: '母带：参考、响度与限制器', duration: '12 分钟', outcome: '让作品在不同设备上站得住' },

        // 反馈迭代
        { id: 'feedback-v1', title: '反馈：写 v1 并说清意图', duration: '10 分钟', outcome: '拿到第一版可听的草稿' },
        { id: 'feedback-listen', title: '反馈：找人听，收集具体意见', duration: '10 分钟', outcome: '把“好听/不好听”变成可改的点' },
        { id: 'feedback-revise', title: '反馈：改 v2 / v3 并对比', duration: '15 分钟', outcome: '用版本对比证明自己改对了' }
      ]
    }
  ];
})(window);
