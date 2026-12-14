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
        { id: 'recording', title: '录音基础', duration: '10 分钟', outcome: '录一条干净的人声或乐器' },
        { id: 'mixing', title: '混音：EQ / 压缩 / 混响', duration: '12 分钟', outcome: '让每个声音有自己的位置' },
        { id: 'mastering', title: '母带与响度', duration: '8 分钟', outcome: '让作品在不同设备上都能听' },
        { id: 'release', title: '发行与版权', duration: '6 分钟', outcome: '知道怎么把歌发出去' }
      ]
    }
  ];
})(window);
