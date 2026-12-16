/*
 * 表达 Demo · 需求验证数据
 * ------------------------------------------------------------
 * 设计原则：
 * 1. 不按固定风格组织课程，按“想表达什么 → 对应技法 → 使用技法”组织。
 * 2. 输入支持文字/参考曲段/音频/录音；本 demo 只做输入通路与占位分析。
 * 3. 所有音频片段都是预置示例，不是 AI 生成。
 */
(function (root) {
  'use strict';

  const SongFormModel = (root && root.SongFormModel) || (typeof require === 'function' ? require('./song-form-model.js') : null);

  const TECHNIQUES = {
    space: {
      id: 'space',
      name: '留白',
      why: '让音乐有呼吸',
      use: '把音符删到每小节 1–2 个，留出呼吸。',
      ref: 'lonely-space'
    },
    descending: {
      id: 'descending',
      name: '下行旋律',
      why: '让语气变软、收住',
      use: '把句尾最高的音降 2–3 度。',
      ref: 'lonely-space'
    },
    minorColor: {
      id: 'minorColor',
      name: '小调 / 多利亚',
      why: '暗色但不悲',
      use: '用 A 小调或 D 多利亚，不用大调。',
      ref: 'lonely-space'
    },
    lowPulse: {
      id: 'lowPulse',
      name: '低频脉冲',
      why: '给音乐重量',
      use: '每小节一个低频根音，不要填满。',
      ref: 'lonely-space'
    },
    motif: {
      id: 'motif',
      name: '3 音动机',
      why: '让动机重复',
      use: '写 3 个音，在第 2、4 小节重复。',
      ref: 'lonely-space'
    },
    lift: {
      id: 'lift',
      name: '上行旋律',
      why: '让希望升起',
      use: '把副歌旋律整体升高 3 度。',
      ref: 'hope-lift'
    },
    layer: {
      id: 'layer',
      name: '逐层加入',
      why: '让情绪抬升',
      use: '主歌少，副歌逐层加。',
      ref: 'hope-lift'
    },
    contrast: {
      id: 'contrast',
      name: '二段式反差',
      why: '让前后形成明显对比',
      use: '前半安静/偏高，后半丰满/偏低（或反过来），用音区与能量拉开反差。',
      ref: 'summer-end'
    },
    borrowedChord: {
      id: 'borrowedChord',
      name: '借用和弦 / 调式交替',
      why: '给熟悉的和声加一次转弯',
      use: '在副歌前把常规和弦换成同主音小调借来的和弦，例如 C 大调里的 Ab → Eb（♭VI → ♭III）。',
      ref: 'summer-end'
    },
    openEnd: {
      id: 'openEnd',
      name: '开放结尾',
      why: '让释然打开',
      use: '最后停在 IV 或 V，不解决。',
      ref: 'hope-lift'
    },
    sync: {
      id: 'sync',
      name: '切分 / 错位',
      why: '让身体不安',
      use: '把第 2、4 拍往后挪半拍。',
      ref: 'tension-pulse'
    },
    fixedPattern: {
      id: 'fixedPattern',
      name: '固定音型',
      why: '制造压迫',
      use: '同一音型重复，不变化。',
      ref: 'tension-pulse'
    },
    dissonance: {
      id: 'dissonance',
      name: '不协和音程',
      why: '让和声绷紧',
      use: '在最后和弦加二度音。',
      ref: 'tension-pulse'
    },
    warm: {
      id: 'warm',
      name: '暖音色',
      why: '让温柔落地',
      use: '柔和起音、低通滤波、少打击。',
      ref: 'warm-step'
    },
    stepwise: {
      id: 'stepwise',
      name: '级进旋律',
      why: '让语气像说话',
      use: '相邻音级进，少跳进。',
      ref: 'warm-step'
    },
    endingSpace: {
      id: 'endingSpace',
      name: '句尾留白',
      why: '让话停在半空',
      use: '最后一句不要填满，留半拍。',
      ref: 'apology-fall'
    },
    softTimbre: {
      id: 'softTimbre',
      name: '柔和音色',
      why: '让语气不刺人',
      use: '低通、慢起音、少高频。',
      ref: 'apology-fall'
    },
    shortMotif: {
      id: 'shortMotif',
      name: '短促动机',
      why: '像一句话卡在喉咙',
      use: '2–3 个短音，不要连成句。',
      ref: 'fedup-pulse'
    },
    repeat: {
      id: 'repeat',
      name: '重复',
      why: '让压力累积',
      use: '同一句重复，直到它变成压力。',
      ref: 'fedup-pulse'
    },
    distortion: {
      id: 'distortion',
      name: '失真',
      why: '让音色变粗糙',
      use: '不是更响，是更破。',
      ref: 'fedup-pulse'
    },
    pause: {
      id: 'pause',
      name: '突然停顿',
      why: '让情绪断掉',
      use: '在最高点突然静音半秒。',
      ref: 'fedup-pulse'
    },
    verseRestraint: {
      id: 'verseRestraint',
      name: '主歌克制',
      why: '先收住，副歌才有空间',
      use: '主歌少乐器、低音区、留白。',
      ref: 'summer-end'
    },
    outroSpace: {
      id: 'outroSpace',
      name: '尾奏留白',
      why: '让结束慢慢走远',
      use: '最后 2 小节只留一个音或空白。',
      ref: 'summer-end'
    }
  };

  const INTENTS = {
    lonely: {
      key: 'lonely',
      label: '孤独 / 安静',
      keywords: ['孤独', '孤单', '空', '冷', '安静', '失落', '一个人', '独自', '陌生', '冷清'],
      techniques: ['space', 'descending', 'minorColor', 'lowPulse', 'motif']
    },
    hope: {
      key: 'hope',
      label: '希望 / 释然',
      keywords: ['希望', '期待', '盼', '变好', '光', '亮', '松开', '释然', '重新', '开始', '呼吸'],
      techniques: ['lift', 'layer', 'openEnd', 'motif']
    },
    tension: {
      key: 'tension',
      label: '紧张 / 不安',
      keywords: ['紧张', '心跳', '压', '压力', '不安', '怕', '等', '追', '慌', '七上八下'],
      techniques: ['sync', 'fixedPattern', 'dissonance', 'lowPulse']
    },
    warm: {
      key: 'warm',
      label: '温柔 / 怀念',
      keywords: ['温柔', '暖', '温暖', '柔软', '旧', '照片', '想念', '怀念', '小时候'],
      techniques: ['warm', 'stepwise', 'space', 'minorColor']
    },
    apology: {
      key: 'apology',
      label: '抱歉 / 对不起',
      keywords: ['对不起', '抱歉', '道歉', '原谅', '愧疚', '错了', '冲动', '伤了', '不该'],
      techniques: ['descending', 'motif', 'endingSpace', 'softTimbre']
    },
    fedup: {
      key: 'fedup',
      label: '受够了 / 愤怒',
      keywords: ['受够了', '受够', '够了', '忍不了', '受不了', '烦死', '很烦', '生气', '气死', '爆炸', '炸了', '逼疯'],
      techniques: ['shortMotif', 'repeat', 'distortion', 'pause', 'lowPulse']
    },
    summerEnd: {
      key: 'summerEnd',
      label: '告别 / 夏天结束',
      keywords: ['夏天结束', '毕业', '告别', '结束', '舍不得', '车站', '最后一天', '夏天'],
      techniques: ['verseRestraint', 'lift', 'outroSpace', 'space']
    },
    generic: {
      key: 'generic',
      label: '表达',
      keywords: [],
      techniques: ['motif', 'space', 'layer', 'minorColor']
    },
    uncertain: {
      key: 'uncertain',
      label: '说不清 / 混合',
      keywords: [],
      techniques: ['motif', 'space', 'layer', 'minorColor']
    }
  };

  const FRAGMENTS = {
    'lonely-space': {
      id: 'lonely-space',
      title: '留白片段 A',
      annotation: '0:08 起：留白 + 下行旋律，制造空间。',
      config: {
        bars: 4,
        tempo: 70,
        space: 0.44,
        bassLevel: 0.5,
        pulse: 1,
        melody: [
          { bar: 0, step: 0, pitch: 69 },
          { bar: 0, step: 4, pitch: 67 },
          { bar: 1, step: 2, pitch: 64 },
          { bar: 2, step: 0, pitch: 67 },
          { bar: 2, step: 6, pitch: 65 },
          { bar: 3, step: 2, pitch: 64 }
        ],
        chords: ['Am', 'F', 'Dm', 'Em'],
        bass: ['A2', 'F2', 'D3', 'E3']
      }
    },
    'hope-lift': {
      id: 'hope-lift',
      title: '微光片段 B',
      annotation: '0:12 起：上行 + 逐层加入，让副歌抬起来。',
      config: {
        bars: 4,
        tempo: 84,
        space: 0.3,
        bassLevel: 0.48,
        pulse: 1,
        melody: [
          { bar: 0, step: 0, pitch: 64 },
          { bar: 0, step: 4, pitch: 67 },
          { bar: 1, step: 0, pitch: 69 },
          { bar: 1, step: 4, pitch: 72 },
          { bar: 2, step: 0, pitch: 71 },
          { bar: 2, step: 4, pitch: 72 },
          { bar: 3, step: 0, pitch: 74 },
          { bar: 3, step: 4, pitch: 72 }
        ],
        chords: ['C', 'G', 'Am', 'F'],
        bass: ['C3', 'G2', 'A2', 'F2']
      }
    },
    'tension-pulse': {
      id: 'tension-pulse',
      title: '紧张片段 C',
      annotation: '0:04 起：固定音型 + 切分，让身体不安。',
      config: {
        bars: 4,
        tempo: 104,
        space: 0.16,
        bassLevel: 0.66,
        pulse: 4,
        melody: [
          { bar: 0, step: 0, pitch: 64 },
          { bar: 0, step: 2, pitch: 67 },
          { bar: 0, step: 4, pitch: 64 },
          { bar: 0, step: 6, pitch: 67 },
          { bar: 1, step: 1, pitch: 64 },
          { bar: 1, step: 3, pitch: 67 },
          { bar: 1, step: 5, pitch: 64 },
          { bar: 1, step: 7, pitch: 67 },
          { bar: 2, step: 0, pitch: 64 },
          { bar: 2, step: 2, pitch: 67 },
          { bar: 2, step: 4, pitch: 64 },
          { bar: 2, step: 6, pitch: 67 },
          { bar: 3, step: 1, pitch: 64 },
          { bar: 3, step: 3, pitch: 67 },
          { bar: 3, step: 5, pitch: 64 },
          { bar: 3, step: 7, pitch: 67 }
        ],
        chords: ['Em', 'C', 'Am', 'Em'],
        bass: ['E3', 'C3', 'A2', 'E3']
      }
    },
    'warm-step': {
      id: 'warm-step',
      title: '旧照片片段 D',
      annotation: '0:10 起：级进 + 暖音色，让语气像说话。',
      config: {
        bars: 4,
        tempo: 68,
        space: 0.34,
        bassLevel: 0.46,
        pulse: 1,
        melody: [
          { bar: 0, step: 0, pitch: 65 },
          { bar: 0, step: 4, pitch: 67 },
          { bar: 1, step: 0, pitch: 69 },
          { bar: 1, step: 4, pitch: 67 },
          { bar: 2, step: 0, pitch: 65 },
          { bar: 2, step: 4, pitch: 64 },
          { bar: 3, step: 0, pitch: 65 },
          { bar: 3, step: 4, pitch: 62 }
        ],
        chords: ['F', 'C', 'Dm', 'Am'],
        bass: ['F2', 'C3', 'D3', 'A2']
      }
    },
    'apology-fall': {
      id: 'apology-fall',
      title: '对不起片段 E',
      annotation: '0:00 起：下行旋律 + 句尾留白，像把话收住。',
      config: {
        bars: 4,
        tempo: 64,
        space: 0.38,
        bassLevel: 0.42,
        pulse: 1,
        melody: [
          { bar: 0, step: 0, pitch: 67 },
          { bar: 0, step: 4, pitch: 64 },
          { bar: 1, step: 0, pitch: 62 },
          { bar: 1, step: 6, pitch: 60 },
          { bar: 2, step: 0, pitch: 64 },
          { bar: 2, step: 4, pitch: 62 },
          { bar: 3, step: 0, pitch: 60 }
        ],
        chords: ['Am', 'F', 'C', 'G'],
        bass: ['A2', 'F2', 'C3', 'G2']
      }
    },
    'fedup-pulse': {
      id: 'fedup-pulse',
      title: '受够了片段 F',
      annotation: '0:00 起：短促重复 + 第 4 小节突然停顿。',
      config: {
        bars: 4,
        tempo: 96,
        space: 0.12,
        bassLevel: 0.62,
        pulse: 4,
        melodyType: 'sawtooth',
        melodyFilter: 2600,
        melodyDuration: 0.7,
        melody: [
          { bar: 0, step: 0, pitch: 69 },
          { bar: 0, step: 1, pitch: 69 },
          { bar: 0, step: 3, pitch: 69 },
          { bar: 1, step: 0, pitch: 69 },
          { bar: 1, step: 1, pitch: 69 },
          { bar: 1, step: 3, pitch: 69 },
          { bar: 2, step: 0, pitch: 72 },
          { bar: 2, step: 1, pitch: 72 },
          { bar: 2, step: 3, pitch: 72 }
        ],
        chords: ['Em', 'C', 'Am', 'Em'],
        bass: ['E3', 'C3', 'A2', 'E3']
      }
    },
    'summer-end': {
      id: 'summer-end',
      title: '夏天结束片段 G',
      annotation: '0:00–0:12 主歌克制；0:12 起副歌抬升；最后 2 小节留白。',
      config: {
        bars: 8,
        tempo: 78,
        space: 0.32,
        bassLevel: 0.48,
        pulse: 1,
        melody: [
          { bar: 0, step: 0, pitch: 60 },
          { bar: 0, step: 4, pitch: 64 },
          { bar: 1, step: 0, pitch: 62 },
          { bar: 1, step: 4, pitch: 64 },
          { bar: 2, step: 0, pitch: 67 },
          { bar: 2, step: 2, pitch: 72 },
          { bar: 2, step: 4, pitch: 71 },
          { bar: 3, step: 0, pitch: 69 },
          { bar: 3, step: 4, pitch: 67 },
          { bar: 4, step: 0, pitch: 72 },
          { bar: 4, step: 2, pitch: 76 },
          { bar: 4, step: 4, pitch: 74 },
          { bar: 5, step: 0, pitch: 72 },
          { bar: 5, step: 4, pitch: 71 },
          { bar: 6, step: 0, pitch: 72 }
        ],
        chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C'],
        bass: ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'C3']
      }
    }
  };

  const LESSONS = {
    'intent-map': {
      id: 'intent-map',
      title: '把感受翻译成 4 个选择',
      duration: '6 分钟',
      outcome: '一段 4 小节参数草稿',
      type: 'params',
      techniques: ['space', 'descending'],
      ref: 'lonely-space',
      controls: ['tempo', 'density', 'space'],
      why: '先不学乐理。先把“我想表达的东西”变成速度、密度、空间三个可调的选择。'
    },
    'space-descending': {
      id: 'space-descending',
      title: '留白 + 下行旋律',
      duration: '6 分钟',
      outcome: '一个 3 音动机 + 留白',
      type: 'motif',
      techniques: ['space', 'descending'],
      ref: 'lonely-space',
      why: '留白不是靠音符多，是靠空出来的地方。写 3 个下行音，然后停住。'
    },
    'low-pulse': {
      id: 'low-pulse',
      title: '低频与重量',
      duration: '5 分钟',
      outcome: '一条不抢戏的低频',
      type: 'params',
      techniques: ['lowPulse'],
      ref: 'lonely-space',
      controls: ['bassLevel', 'pulse', 'space'],
      why: '重量来自低频，不是靠音量。先让低频站稳，再让高音留白。'
    },
    motif: {
      id: 'motif',
      title: '3 个音就能成立',
      duration: '6 分钟',
      outcome: '一个能重复的 3 音动机',
      type: 'motif',
      techniques: ['motif'],
      ref: 'lonely-space',
      why: '重复让动机成立。写 3 个音，在第 3 小节重复一次。'
    },
    'lyrics-hook': {
      id: 'lyrics-hook',
      title: '写一句能被记住的话',
      duration: '8 分钟',
      outcome: '一句副歌 hook',
      type: 'text',
      techniques: ['lift', 'layer'],
      ref: 'hope-lift',
      why: '副歌不是解释，是一句能被人带走的话。先写一句，不要写一段。'
    },
    'vocal-melody': {
      id: 'vocal-melody',
      title: '人声旋律的音区',
      duration: '6 分钟',
      outcome: '一句适合人声的旋律',
      type: 'choice',
      techniques: ['lift'],
      ref: 'hope-lift',
      why: '同一句话，放在低音区像自言自语，放在高音区像呼喊。先选音区。'
    },
    arrangement: {
      id: 'arrangement',
      title: '什么时候加，什么时候减',
      duration: '8 分钟',
      outcome: '一个三层编曲草稿',
      type: 'choice',
      techniques: ['layer', 'warm'],
      ref: 'warm-step',
      why: '编曲不是把所有东西都放进去。先决定哪一层先出现，哪一层后出现。'
    },
    mix: {
      id: 'mix',
      title: '让每个声音有自己的位置',
      duration: '8 分钟',
      outcome: '一个能听的混音草稿',
      type: 'params',
      techniques: ['warm'],
      ref: 'warm-step',
      controls: ['bassLevel', 'space'],
      why: '混音先做减法：把打架的低频收掉，把人声/主旋律让出来。'
    },
    structure: {
      id: 'structure',
      title: '8 小节怎么安排',
      duration: '6 分钟',
      outcome: '一个能听懂的结构',
      type: 'choice',
      techniques: ['layer', 'openEnd'],
      ref: 'hope-lift',
      why: '8 小节也要有进入、停留、离开。动机—重复—对比—回来，最容易听懂。'
    },
    feedback: {
      id: 'feedback',
      title: '改 v2：用反馈再表达一次',
      duration: '10 分钟',
      outcome: '一个 v2 版本',
      type: 'checklist',
      techniques: ['stepwise'],
      ref: 'warm-step',
      why: '创作不是一次成型。写 v1、找人听、改 v2，才算真正开始。'
    },
    finish: {
      id: 'finish',
      title: '把草稿变成作品',
      duration: '4 分钟',
      outcome: '导出 + 一句创作说明',
      type: 'checklist',
      techniques: ['stepwise'],
      ref: 'warm-step',
      why: '最后一步不是“再改一点”，是把它发出去。'
    },
    apology: {
      id: 'apology',
      title: '下行 + 句尾留白',
      duration: '6 分钟',
      outcome: '一句收住的“对不起”',
      type: 'motif',
      techniques: ['descending', 'motif', 'endingSpace', 'softTimbre'],
      ref: 'apology-fall',
      why: '对不起不是解释，是把话收住。写 3 个下行音，句尾停住。'
    },
    fedup: {
      id: 'fedup',
      title: '短促动机 + 突然停顿',
      duration: '6 分钟',
      outcome: '一个卡在喉咙里的短句',
      type: 'motif',
      techniques: ['shortMotif', 'repeat', 'distortion', 'pause', 'lowPulse'],
      ref: 'fedup-pulse',
      why: '受够了不是喊得响，是短促、重复，然后突然停。'
    },
    summer: {
      id: 'summer',
      title: '8 小节：克制 → 抬升 → 留白',
      duration: '8 分钟',
      outcome: '一个 8 小节的情绪曲线',
      type: 'choice',
      techniques: ['verseRestraint', 'lift', 'outroSpace', 'space'],
      ref: 'summer-end',
      why: '夏天结束不是一直伤感，是主歌克制、副歌抬升、尾奏留白。'
    },
    borrowed: {
      id: 'borrowed',
      title: '借用和弦：给 8 小节加一次转弯',
      duration: '7 分钟',
      outcome: '在副歌前放一个借用和弦（如 ♭VI → ♭III）',
      type: 'choice',
      techniques: ['borrowedChord', 'warm', 'openEnd'],
      ref: 'summer-end',
      why: '大调也可以借同主音小调的和弦。副歌前放 ♭VI → ♭III，像推开门看见另一种颜色；但用一次就够。'
    },
    recording: {
      id: 'recording',
      title: '录音基础：录下一条干净的声音',
      duration: '8 分钟',
      outcome: '一条干净、位置正确的录音/导入音频轨',
      type: 'checklist',
      techniques: ['softTimbre', 'space'],
      ref: 'warm-step',
      why: '干净的录音先来自环境与距离，不是靠后期补救。先听清、再录好、最后只做必要裁剪。'
    },
    mixing: {
      id: 'mixing',
      title: '混音基础：EQ 与压缩',
      duration: '8 分钟',
      outcome: '一次有依据的 EQ/压缩/发送调整与混音诊断',
      type: 'checklist',
      techniques: ['warm', 'lowPulse'],
      ref: 'warm-step',
      why: '混音先做减法：低频不打架、主旋律让出来，再用压缩与空间把动态和距离稳住。'
    },
    mastering: {
      id: 'mastering',
      title: '母带与参考响度',
      duration: '7 分钟',
      outcome: '设置目标响度与限制器并完成一次响度检查/成品导出',
      type: 'checklist',
      techniques: ['warm', 'softTimbre'],
      ref: 'hope-lift',
      why: '母带不是把歌变响，而是在响度与动态之间做取舍，让作品在不同设备上保持一致。'
    },
    'daw-project': {
      id: 'daw-project',
      title: 'DAW 工程与交接包',
      duration: '7 分钟',
      outcome: '一份可在 DAW 中继续处理的 MIDI + 分轨 + 说明 JSON ZIP',
      type: 'checklist',
      techniques: ['layer', 'stepwise'],
      ref: 'summer-end',
      why: '平台负责 8 小节结构与草稿，外部 DAW 负责精修；能把工程完整交接出去，才算真正掌握工作流。'
    }
  };

  function unique(list) {
    return list.filter(function (item, index) { return list.indexOf(item) === index; });
  }

  function classify(text) {
    const value = String(text || '');
    const SPECIFIC = { apology: 0.5, fedup: 0.5, summerEnd: 0.5 };
    const scored = [];
    Object.keys(INTENTS).forEach(function (key) {
      const intent = INTENTS[key];
      if (!intent.keywords.length) return;
      const hits = intent.keywords.filter(function (word) { return value.indexOf(word) !== -1; }).length;
      if (!hits) return;
      const score = hits + (SPECIFIC[intent.key] ? SPECIFIC[intent.key] : 0);
      scored.push({ intent: intent, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    if (!scored.length) scored.push({ intent: INTENTS.generic, score: 0.5 });
    const total = scored.reduce(function (sum, item) { return sum + item.score; }, 0);
    const candidates = scored.slice(0, 3).map(function (item) {
      return {
        key: item.intent.key,
        label: item.intent.label,
        score: Math.round((item.score / total) * 100)
      };
    });
    const keywords = unique(Object.keys(INTENTS).reduce(function (list, key) {
      return list.concat(INTENTS[key].keywords);
    }, []).filter(function (word) { return value.indexOf(word) !== -1; })).slice(0, 6);
    return {
      intent: scored[0].intent,
      candidates: candidates,
      keywords: keywords.length ? keywords : (scored[0].intent.keywords.length ? scored[0].intent.keywords.slice(0, 3) : ['表达']),
      hits: scored[0].score
    };
  }

  // 课程内容 v1：每节课的 3 步动作、聆听任务与完成标准（短、可执行、以创作为中心）
  const LESSON_CONTENT = {
    'intent-map': {
      steps: ['用一句话写下你想表达的东西', '听一遍示例片段，注意速度、密度、空间', '拖动三个参数，找到最接近你感受的一组'],
      listeningPrompt: '听示例片段时，只注意三件事：它快还是慢、满还是空、听起来离你近还是远。',
      successCriteria: '你能用一句话说明“为什么选这组参数”，而不是只选“好听”。'
    },
    'space-descending': {
      steps: ['听片段，数一数每小节大概有几个音', '在钢琴卷帘写 3 个下行音', '删到每小节 1–2 个音，留出呼吸'],
      listeningPrompt: '听片段时，标出声音停下来的地方：停顿和音符一样重要。',
      successCriteria: '工程里有一段明显留白，且句尾最高音往下收。'
    },
    'low-pulse': {
      steps: ['听片段里的低频，它是不是一直在？', '调“低频”和“脉冲”，让低频站稳', '把高频音符减少一点，避免和低频抢位置'],
      listeningPrompt: '先只听最低的那一层：它是稳定的重量，还是抢戏的噪音？',
      successCriteria: '低频有存在感但不盖过旋律，静音低音后背离感明显。'
    },
    motif: {
      steps: ['在 3 音网格里随便写 3 个音', '把同样的 3 个音搬到第 3 小节', '播放对比：像动机，还是一句没说完的话？'],
      listeningPrompt: '听片段的第一句，然后试着用 3 个音把它“复述”出来。',
      successCriteria: '有一个 3 音动机，并在后面至少重复一次。'
    },
    structure: {
      steps: ['听片段，分一分它在哪几小节变化', '把 8 小节分成“进入—重复—对比—回来”', '在工程里检查每一部分是否有区别'],
      listeningPrompt: '注意片段里“换了一个地方”的瞬间：是音区变了、和弦变了，还是层次变了？',
      successCriteria: '8 小节能听出进入、停留、离开，而不是从头到尾一模一样。'
    },
    finish: {
      steps: ['听一遍完整工程，只记下最想改的 1 件事', '保存版本；在“母带”面板开启限制器与目标响度，点“检查响度与母带”再导出成品 WAV', '需要外部 DAW 继续处理时导出“DAW 交接包”（MIDI + 分轨 + 说明 JSON），最后写一句创作说明'],
      listeningPrompt: '把自己当第一次听的听众：你会记住哪一句？',
      successCriteria: '有一个保存/导出的版本（含成品 WAV 与响度报告）和一句能说清意图的创作说明；需要时已导出 DAW 交接包。'
    },
    apology: {
      steps: ['听片段，注意句尾是怎么停住的', '写 3 个下行音', '最后一句留半拍，不要填满'],
      listeningPrompt: '听片段时，留意“话没说满”的地方：它是停住，还是解释完了？',
      successCriteria: '旋律有下行收束，句尾有明显留白，音色偏柔。'
    },
    fedup: {
      steps: ['写 2–3 个短促音，不要连成句', '重复同一句，让它在 8 小节里累积', '在最满的地方突然停一下'],
      listeningPrompt: '听片段里的重复：它是稳定，还是越来越压？',
      successCriteria: '有短促动机重复，并在中后段出现一次突然停顿。'
    },
    summer: {
      steps: ['前 4 小节少放东西，留住空间', '第 5 小节开始抬高音区或加一层', '最后 2 小节收空，只留一个音或空白'],
      listeningPrompt: '听片段的前后变化：是哪一层先出现，哪一层最后离开？',
      successCriteria: '能听出“克制—抬升—留白”三段变化。'
    },
    borrowed: {
      steps: ['先听一段 C 大调常规进行', '把副歌前和弦换成 Ab → Eb（♭VI→♭III）', '再听回常规进行，比较“转弯”的感觉'],
      listeningPrompt: '听片段里突然“换了颜色”的那个和弦：它从哪来，解决到哪里？',
      successCriteria: '工程里在合适位置用了 1 次借用和弦，并保留后续解决。'
    },
    'lyrics-hook': {
      steps: ['在工程下方“歌词与词曲对位”点“添加歌词句”', '写一句能被记住的话，不要写一段；绑定到副歌所在小节', '删掉形容词，留下名词和动作，点“检查词曲”看音节与旋律音是否匹配'],
      listeningPrompt: '听片段里的旋律起伏，想象哪一句歌词会被放在最高处。',
      successCriteria: '有一句 12 字以内、能说清画面或动作的 hook，且在歌词轨里通过对位检查。'
    },
    'vocal-melody': {
      steps: ['先在钢琴卷帘用低音区写一句', '再整体移高，比较哪一版更像在“说”而不是喊', '点“检查词曲”查看人声可唱性（音域/大跳/换气）并手动改一个音'],
      listeningPrompt: '听片段，判断它更像“说给自己听”还是“对别人喊”。',
      successCriteria: '旋律音域落在人声舒适区内，且与表达意图一致。'
    },
    arrangement: {
      steps: ['在“乐段与配器”决定哪一层先出现（主旋律/和弦/贝斯/鼓组）', '在乐段行勾选/取消轨道，让后半逐层加入', '在“轨道基础参数”调一轨音量或声像，对比前后'],
      listeningPrompt: '听片段，数一数有几种声音层次，它们分别在什么时候进入。',
      successCriteria: '有明确的进入顺序和层次对比，且保存了一版可对比的配器快照。'
    },
    mix: {
      steps: ['在“调音台”每轨调音量/声像，先让主旋律有位置', '展开某轨“EQ / 压缩”调低频切除或压缩，再试混响/延迟发送量', '点“混音诊断”看峰值/削波/低频/动态提示，导出混音 WAV 对比前后'],
      listeningPrompt: '听片段，注意哪个声音最靠前、哪个最靠后；混音前后的差别具体在哪个频段或空间。',
      successCriteria: '旋律清晰、低频不浑浊；有轨道参数修改记录、混音诊断摘要与导出 WAV。'
    },
    feedback: {
      steps: ['把 v1 保存成版本', '找人听，收集具体的“哪里像什么”', '只改 1–2 个点，保存 v2 并对比'],
      listeningPrompt: '听自己的 v1，尽量用具体描述而不是“好听/不好听”。',
      successCriteria: '有 v1 与 v2 两个版本，并能说出改了什么、为什么。'
    },
    recording: {
      steps: ['在“录音 / 导入音频轨”区域选择安静环境并开始录音，或导入你有权使用的音频', '检查波形与起始位置，拖动裁剪并调整淡入淡出', '播放对比：确认声音清楚、没有削波或明显底噪干扰'],
      listeningPrompt: '先听一段干净的人声/乐器录音：它离你近还是远？有没有底噪、爆音或突然的空白？',
      successCriteria: '工程里有一条录音/导入音频轨，能听清、起始位置正确且保存到本机。',
      checklist: [
        { id: 'recorded', label: '已录制或导入一条音频轨，并保存在本机 IndexedDB。' },
        { id: 'trimmed', label: '已在时间轴检查/移动或裁剪音频轨，让起点对齐小节。' },
        { id: 'clean', label: '播放对比：没有明显削波、底噪干扰或突然中断。' }
      ]
    },
    mixing: {
      steps: ['先听工程，找出最靠前与最靠后的声音', '在调音台选择一轨：调一点 EQ 低频/高频、压缩阈值/压缩比或混响发送量', '点“混音诊断”看提示，手动改一轨后再导出混音 WAV 对比前后'],
      listeningPrompt: '先只听低频与主旋律，判断它们有没有打架；再听高频是否刺耳或发闷。',
      successCriteria: '至少改过一轨 EQ/压缩/发送参数并运行过混音诊断，能说出具体的声音变化。',
      checklist: [
        { id: 'balance', label: '已在调音台调整至少一轨音量/声像，让主旋律有位置。' },
        { id: 'dq', label: '已在一轨上调整 EQ 或压缩/发送，并播放对比前后差别。' },
        { id: 'diag', label: '已运行混音诊断，按提示手动改了一处并导出混音 WAV。' }
      ]
    },
    mastering: {
      steps: ['播放参考音频/成品，注意整体响度与峰值', '在母带面板开启母带总线，设置目标响度（如 -16 LUFS）与限制器阈值', '点“检查响度与母带”，根据偏差提示手动调总输出增益后复查并导出成品 WAV'],
      listeningPrompt: '对比两段同样旋律但不同响度的片段：更响的那段真的更清楚吗？动态有没有被压扁？',
      successCriteria: '母带参数已设置并运行过响度检查，成品 WAV 与检查口径一致。',
      checklist: [
        { id: 'params', label: '已开启母带总线并设置目标 LUFS 与限制器阈值。' },
        { id: 'loudness', label: '已运行“检查响度与母带”，并按偏差提示手动调整后复查。' },
        { id: 'export', label: '已导出成品 WAV 并确认与响度检查使用同一渲染口径。' }
      ]
    },
    'daw-project': {
      steps: ['在工程动作区导出 MIDI 与工程 JSON 备份', '在母带面板点击“导出 DAW 交接包”（含分轨 WAV + 说明 JSON）', '解压 ZIP：按说明 JSON 的速度/调性/小节数把分轨对齐到常用 DAW 工程'],
      listeningPrompt: '想象把分轨导入 DAW：如果它们都从第 1 小节 0 秒开始，层次与平台播放是否一致？',
      successCriteria: '导出过 DAW 交接包，并知道 MIDI、说明 JSON 与各分轨 WAV 各自的作用。',
      checklist: [
        { id: 'midi_json', label: '已导出 MIDI 与工程 JSON 备份。' },
        { id: 'package', label: '已导出 DAW 交接包 ZIP，并确认包含分轨 WAV 与说明 JSON。' },
        { id: 'understand', label: '已读懂说明 JSON 的速度/调性/小节结构，知道如何在 DAW 对齐分轨。' }
      ]
    }
  };
  Object.keys(LESSON_CONTENT).forEach(function (id) {
    if (!LESSONS[id]) return;
    Object.assign(LESSONS[id], LESSON_CONTENT[id]);
  });

  // 技法 → 对应课程。新增技法时在这里登记，路线会自动选课。
  const TECHNIQUE_LESSONS = {
    space: 'space-descending',
    descending: 'space-descending',
    minorColor: 'space-descending',
    lowPulse: 'low-pulse',
    motif: 'motif',
    sync: 'motif',
    fixedPattern: 'motif',
    lift: 'structure',
    layer: 'structure',
    contrast: 'summer',
    borrowedChord: 'borrowed',
    openEnd: 'structure',
    dissonance: 'structure',
    warm: 'mix',
    stepwise: 'mix',
    endingSpace: 'apology',
    softTimbre: 'apology',
    shortMotif: 'fedup',
    repeat: 'fedup',
    distortion: 'fedup',
    pause: 'fedup',
    verseRestraint: 'summer',
    outroSpace: 'summer'
  };

  function lessonIdsForIntent(intent, target) {
    const techniqueLessons = [];
    intent.techniques.forEach(function (t) {
      const id = TECHNIQUE_LESSONS[t];
      if (id && id !== 'structure' && id !== 'finish' && techniqueLessons.indexOf(id) === -1) {
        techniqueLessons.push(id);
      }
    });
    ['motif', 'space-descending', 'low-pulse', 'apology', 'fedup', 'summer'].forEach(function (id) {
      if (techniqueLessons.length < 3 && techniqueLessons.indexOf(id) === -1) techniqueLessons.push(id);
    });

    let ids = ['intent-map'].concat(techniqueLessons.slice(0, 3));
    if (target === '完整 3 分钟歌') {
      ids = ids.concat(['lyrics-hook', 'vocal-melody', 'structure', 'feedback', 'finish']);
    } else if (target === '30 秒副歌') {
      ids = ids.concat(['lyrics-hook', 'vocal-melody', 'structure', 'finish']);
    } else if (target === '纯音乐') {
      ids = ids.concat(['arrangement', 'mix', 'structure', 'finish']);
    } else {
      ids = ids.concat(['structure', 'finish']);
    }
    return ids.filter(function (id, index, arr) { return arr.indexOf(id) === index; });
  }

  const TECHNIQUE_AXES = {
    space: { density: -0.8, distance: 0.6 },
    descending: { brightness: -0.6 },
    minorColor: { brightness: -0.4, warmth: -0.2 },
    lowPulse: { density: 0.2, tension: 0.1 },
    motif: { density: 0.3 },
    lift: { brightness: 0.8, energy: 0.7 },
    layer: { density: 0.7, energy: 0.4 },
    contrast: { density: 0.4, tension: 0.15 },
    borrowedChord: { warmth: 0.2, tension: 0.35, brightness: -0.2 },
    openEnd: { tension: 0.4 },
    sync: { tension: 0.8, energy: 0.5 },
    fixedPattern: { tension: 0.7, density: 0.4 },
    dissonance: { tension: 0.9, brightness: -0.3 },
    warm: { warmth: 0.8, brightness: -0.3 },
    stepwise: { energy: -0.2 },
    endingSpace: { density: -0.7, distance: 0.5 },
    softTimbre: { warmth: 0.7, brightness: -0.4 },
    shortMotif: { density: 0.4, energy: 0.8 },
    repeat: { density: 0.5, tension: 0.3 },
    distortion: { roughness: 0.9 },
    pause: { density: -0.7, tension: 0.4 },
    verseRestraint: { density: -0.6, energy: -0.5 },
    outroSpace: { density: -0.7, distance: 0.6 }
  };

  const AXIS_KEYS = ['brightness', 'warmth', 'density', 'tension', 'distance', 'roughness'];

  function axesForTechniques(ids) {
    const sums = {};
    AXIS_KEYS.forEach(function (key) { sums[key] = 0; });
    let count = 0;
    ids.forEach(function (id) {
      const axes = TECHNIQUE_AXES[id];
      if (!axes) return;
      count += 1;
      Object.keys(axes).forEach(function (key) {
        if (sums[key] !== undefined) sums[key] += axes[key];
      });
    });
    const out = {};
    AXIS_KEYS.forEach(function (key) {
      out[key] = count ? Math.max(-1, Math.min(1, sums[key] / count)) : 0;
    });
    return out;
  }

  // 常见和弦进行模板（用于 8 小节工程快速套用；旋律保持不变）
  const PROGRESSION_TEMPLATES = {
    '4536251': {
      label: '4536251（4-5-3-6-2-5-1）',
      chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C']
    },
    '1645': {
      label: '1-6-4-5',
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G']
    },
    canon: {
      label: '卡农进行',
      chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G']
    },
    '6415': {
      label: '6-4-1-5',
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G']
    },
    '251': {
      label: '2-5-1 进行',
      chords: ['Dm', 'G', 'C', 'C', 'Dm', 'G', 'C', 'C']
    },
    'borrowed-cmajor': {
      label: 'C 大调副歌前借用 ♭VI→♭III',
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Ab', 'Eb']
    }
  };

  function applyProgressionTemplate(project, templateId) {
    const template = PROGRESSION_TEMPLATES[templateId];
    if (!template || !project || !project.tracks) {
      return { changed: false, template: null };
    }
    project.tracks.chords = template.chords.slice();
    project.tracks.bass = template.chords.map(bassForChord);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      template: { id: templateId, label: template.label, chords: template.chords.slice() },
      chords: project.tracks.chords.slice(),
      bass: project.tracks.bass.slice()
    };
  }

  function buildRoute(input) {
    const safe = input || {};
    const audioMode = safe.mode === 'audio';
    const caseMode = safe.mode === 'case';
    const audioCandidates = Array.isArray(safe.audioCandidates)
      ? safe.audioCandidates.filter(function (c) { return c && INTENTS[c.key]; }).slice(0, 3).map(function (c) {
        return { key: c.key, label: INTENTS[c.key].label, score: c.score };
      })
      : [];
    const audioTechniques = Array.isArray(safe.audioTechniques)
      ? safe.audioTechniques.filter(function (id) { return TECHNIQUES[id]; })
      : [];
    const extraTechniques = Array.isArray(safe.extraTechniques)
      ? safe.extraTechniques.filter(function (id) { return TECHNIQUES[id]; })
      : [];
    const audioKeywords = Array.isArray(safe.audioKeywords) ? safe.audioKeywords.slice(0, 6) : [];
    const text = String(safe.text || '').trim();
    const caseMeta = caseMode && safe.caseMeta ? safe.caseMeta : null;
    const classified = audioMode
      ? {
        intent: INTENTS[(audioCandidates[0] && audioCandidates[0].key) || 'generic'] || INTENTS.generic,
        candidates: audioCandidates.length ? audioCandidates : classify(text).candidates,
        keywords: audioKeywords.length ? audioKeywords : ['音频实测'],
        hits: 1
      }
      : classify(text);
    const selectedKeys = Array.isArray(safe.selectedIntents) && safe.selectedIntents.length
      ? safe.selectedIntents
      : [classified.intent.key];
    const selectedIntents = selectedKeys.map(function (key) { return INTENTS[key]; }).filter(Boolean);
    // 案例/音频实测技法放在前面：路线优先覆盖“案例或音频真的用到了什么”
    const mergedTechniques = unique(extraTechniques.concat(audioTechniques).concat(selectedIntents.reduce(function (list, intent) {
      return list.concat(intent.techniques);
    }, [])));
    const mergedLabel = selectedIntents.map(function (intent) { return intent.label; }).join(' + ');
    const mergedIntent = {
      key: selectedKeys[0],
      label: mergedLabel,
      keywords: classified.keywords,
      techniques: mergedTechniques
    };
    const lessonIds = lessonIdsForIntent(mergedIntent, safe.target || '8 小节草稿');
    const lessons = lessonIds.map(function (id, index) {
      const template = LESSONS[id];
      return {
        id: template.id,
        title: template.title,
        duration: template.duration,
        outcome: template.outcome,
        type: template.type,
        controls: template.controls || [],
        techniques: template.techniques.map(function (tid) { return TECHNIQUES[tid]; }),
        reference: FRAGMENTS[template.ref],
        why: template.why,
        steps: template.steps || [],
        listeningPrompt: template.listeningPrompt || '',
        successCriteria: template.successCriteria || '',
        order: index + 1
      };
    });

    const modeLabel = safe.mode === 'case' ? '真实歌曲案例'
      : safe.mode === 'audio' ? '一段真实音频'
        : safe.mode === 'make' ? '我想做一种音乐'
          : safe.mode === 'express' ? '我想表达一件事'
            : '我有一个灵感';

    const short = text.length > 14 ? text.slice(0, 14) + '…' : text;
    const title = caseMode && caseMeta && caseMeta.title
      ? '案例：' + caseMeta.title
      : audioMode
        ? '从音频出发：' + (selectedIntents[0] ? selectedIntents[0].label : '一段音频')
        : text
          ? (safe.mode === 'make' ? '做一首「' + short + '」' : '表达「' + short + '」')
          : '我的第一首表达';

    const audioSummary = audioMode && safe.audioSummary ? safe.audioSummary : null;
    let axes = axesForTechniques(mergedTechniques);
    if (audioSummary && audioSummary.axes && typeof audioSummary.axes === 'object') {
      // 音频路线优先使用音频实测的表达轴
      axes = {};
      AXIS_KEYS.forEach(function (key) {
        const value = audioSummary.axes[key];
        axes[key] = typeof value === 'number' ? Math.max(-1, Math.min(1, value)) : 0;
      });
    }
    const caseTechniqueNames = caseMode && caseMeta && Array.isArray(caseMeta.techniques)
      ? caseMeta.techniques.map(function (id) { return TECHNIQUES[id] ? TECHNIQUES[id].name : id; })
      : [];
    const keywords = caseMode && caseMeta && Array.isArray(caseMeta.keyPoints) && caseMeta.keyPoints.length
      ? caseMeta.keyPoints.slice(0, 6)
      : classified.keywords;

    return {
      id: safe.id || 'route-' + Date.now(),
      title: title,
      mode: safe.mode || 'inspiration',
      modeLabel: modeLabel,
      intentLabel: mergedLabel,
      intentKey: selectedKeys[0],
      selectedIntents: selectedKeys,
      candidates: classified.candidates,
      guessedIntent: audioMode
        ? ((classified.candidates[0] && classified.candidates[0].label) || mergedLabel)
        : classified.intent.label,
      axes: axes,
      keywords: keywords,
      sourceText: text,
      audio: audioSummary,
      case: caseMeta ? JSON.parse(JSON.stringify(caseMeta)) : null,
      summary: caseMode && caseMeta
        ? '真实歌曲案例「' + caseMeta.title + '」：' + caseMeta.expression + '。平台拆解为 ' +
          caseTechniqueNames.slice(0, 5).join('、') + '，你可以把它当作一次对照练习；感受仍由你确认。'
        : audioMode
          ? '根据这段音频的实测特征，可能在表达：' + classified.candidates.map(function (c) { return c.label; }).join(' / ') +
            '。你确认的是：' + mergedLabel + '。技法来自音频特征映射，感觉仍由你确认。'
          : '我猜你可能在表达：' + classified.candidates.map(function (c) { return c.label; }).join(' / ') +
            '。你确认的是：' + mergedLabel + '。仍然从感受反推技法，不按固定风格选课。',
      level: safe.level || '完全零基础',
      target: safe.target || '8 小节草稿',
      lessons: lessons,
      createdAt: safe.createdAt || new Date().toISOString()
    };
  }

  // 学习过程中调整感受：保留路线 id、已完成的进度；如果课程结构变了，只保留仍然存在的课。
  function adjustRoute(route, changes) {
    if (!route) return null;
    const safe = changes || {};
    const text = safe.text !== undefined ? String(safe.text || '').trim() : String(route.sourceText || '');
    const selected = Array.isArray(safe.selectedIntents) && safe.selectedIntents.length
      ? safe.selectedIntents.slice()
      : (route.selectedIntents || [route.intentKey]);
    const next = buildRoute({
      id: route.id,
      createdAt: route.createdAt,
      mode: route.mode,
      text: text,
      level: route.level,
      target: route.target,
      selectedIntents: selected,
      // 音频路线在学习中途调整感受时，保留音频实测证据与候选
      audioCandidates: route.audio ? route.audio.candidates : undefined,
      audioTechniques: route.audio && Array.isArray(route.audio.techniques)
        ? route.audio.techniques.map(function (t) { return t.id; })
        : undefined,
      audioKeywords: route.audio ? route.keywords : undefined,
      audioSummary: route.audio || undefined,
      extraTechniques: route.case && Array.isArray(route.case.techniques) ? route.case.techniques : undefined,
      caseMeta: route.case || undefined
    });
    const validIds = next.lessons.map(function (lesson) { return lesson.id; });
    const oldProgress = route.progress || { completed: [], active: null };
    next.progress = {
      completed: (oldProgress.completed || []).filter(function (id) { return validIds.indexOf(id) !== -1; }),
      active: oldProgress.active && validIds.indexOf(oldProgress.active) !== -1 ? oldProgress.active : null
    };
    next.adjustedAt = new Date().toISOString();
    return next;
  }


  // ============================================================
  // 轻量工程层
  // ============================================================

  function repeatTo8(list) {
    const out = [];
    for (let i = 0; i < 8; i += 1) out.push(list[i % list.length]);
    return out;
  }

  // 音频调性中文标签（如 "Eb 小调"）→ MusicLogic.SCALES 的 key（升号规范）
  function audioScaleKey(keyLabel) {
    const text = String(keyLabel || '').trim();
    if (!text) return 'A minor';
    const flatMap = { Eb: 'D#', Ab: 'G#', Bb: 'A#' };
    const tonic = (text.split(/\s+/)[0] || 'A');
    const canonical = flatMap[tonic] || tonic;
    const mode = text.indexOf('小调') !== -1 ? 'minor' : 'major';
    return canonical + ' ' + mode;
  }

  // 和弦根音 → 平台贝斯音符名（与 logic.js 的 BASS_NOTES 对齐）
  const AUDIO_BASS_BY_ROOT = {
    C: 'C3', 'C#': 'C#3', D: 'D3', Eb: 'Eb3', E: 'E3', F: 'F2',
    'F#': 'F#2', G: 'G2', Ab: 'Ab2', A: 'A2', Bb: 'Bb2', B: 'B2'
  };

  function chordRootName(label) {
    const text = String(label || '').trim();
    const match = /^([A-G](?:#|b)?)/.exec(text);
    return match ? match[1] : text;
  }

  function bassForChord(label) {
    const text = String(label || '').trim();
    const slash = text.indexOf('/');
    if (slash !== -1) {
      const slashBass = text.slice(slash + 1).trim();
      if (AUDIO_BASS_BY_ROOT[slashBass]) return AUDIO_BASS_BY_ROOT[slashBass];
    }
    const root = chordRootName(text);
    return AUDIO_BASS_BY_ROOT[root] || 'A2';
  }

  // 实验性单音扒谱结果 → 8 小节工作室的八分音符网格（最多 32 音，超出 8 小节丢弃）
  function audioMelodyToProjectNotes(melodyInfo, tempo) {
    const notes = melodyInfo && Array.isArray(melodyInfo.notes) ? melodyInfo.notes : [];
    if (!notes.length) return [];
    const bpm = tempo || 100;
    const stepSec = 30 / bpm; // 4/4 下一小节 = 8 个八分音符 = 4 拍
    const maxNotes = 32;
    const out = [];
    const seen = {};
    notes.slice().sort(function (a, b) {
      return (a && a.start ? a.start : 0) - (b && b.start ? b.start : 0);
    }).forEach(function (note) {
      if (out.length >= maxNotes || !note || typeof note.midi !== 'number' || typeof note.start !== 'number') return;
      const stepIndex = Math.round(note.start / stepSec);
      if (stepIndex < 0 || stepIndex >= 64) return;
      const pitch = Math.max(36, Math.min(84, Math.round(note.midi)));
      const key = stepIndex + ':' + pitch;
      if (seen[key]) return;
      seen[key] = true;
      const item = { bar: Math.floor(stepIndex / 8), step: stepIndex % 8, pitch: pitch };
      const len = Math.max(1, Math.min(8, Math.round((note.dur || stepSec) / stepSec)));
      if (len > 1) item.len = len;
      out.push(item);
    });
    return out;
  }

  // ============================================================
  // 乐段编排 / 乐器音色 / 鼓组（工程自定义配置）
  // ============================================================

  const INSTRUMENT_OPTIONS = {
    melody: [
      { id: 'piano', label: '钢琴' },
      { id: 'electricPiano', label: '电钢琴' },
      { id: 'guitar', label: '吉他' },
      { id: 'distortionGuitar', label: '失真吉他' },
      { id: 'synth', label: '合成主音' },
      { id: 'strings', label: '弦乐' }
    ],
    chords: [
      { id: 'piano', label: '钢琴' },
      { id: 'electricPiano', label: '电钢琴' },
      { id: 'guitar', label: '吉他' },
      { id: 'pad', label: '铺底' },
      { id: 'organ', label: '风琴' },
      { id: 'strings', label: '弦乐' }
    ],
    bass: [
      { id: 'bass', label: '贝斯' },
      { id: 'synthBass', label: '合成低音' },
      { id: 'pickedBass', label: '拨弦贝斯' }
    ]
  };

  const DRUM_PATTERNS = [
    { id: 'none', label: '无鼓', short: '—' },
    { id: 'basic', label: '基础 4/4（底鼓 1/3 · 军鼓 2/4 · 踩镲八分）', short: '基础' },
    { id: 'halfTime', label: '半速律动（底鼓 1 · 军鼓 3 · 踩镲四分）', short: '半速' },
    { id: 'fourOnFloor', label: '四拍底鼓（底鼓每拍 · 军鼓 2/4 · 踩镲八分）', short: '四拍' },
    { id: 'fill', label: '过门 fill（底鼓 1 · 后半军鼓加密 · 踩镲前半）', short: '过门' },
    { id: 'syncopated', label: '切分律动（底鼓 1/2.5/4 · 军鼓 3/5 步 · 踩镲八分）', short: '切分' }
  ];
  const DRUM_PATTERN_IDS = DRUM_PATTERNS.map(function (item) { return item.id; });
  const DEFAULT_INSTRUMENTS = { melody: 'piano', chords: 'guitar', bass: 'bass' };
  const MIN_PROJECT_BARS = 4;
  const MAX_PROJECT_BARS = 64;

  function instrumentLabel(track, id) {
    const list = INSTRUMENT_OPTIONS[track] || [];
    const found = list.filter(function (item) { return item.id === id; })[0];
    return found ? found.label : id;
  }

  function drumPatternLabel(id) {
    const found = DRUM_PATTERNS.filter(function (item) { return item.id === id; })[0];
    return found ? found.label : id;
  }

  function drumPatternShort(id) {
    const found = DRUM_PATTERNS.filter(function (item) { return item.id === id; })[0];
    return found ? found.short : id;
  }

  function normalizeInstruments(instruments) {
    const source = (instruments && typeof instruments === 'object') ? instruments : {};
    const out = {};
    Object.keys(INSTRUMENT_OPTIONS).forEach(function (track) {
      const allowed = INSTRUMENT_OPTIONS[track].map(function (item) { return item.id; });
      out[track] = allowed.indexOf(source[track]) !== -1 ? source[track] : DEFAULT_INSTRUMENTS[track];
    });
    return out;
  }

  function defaultSections(bars) {
    const total = Math.max(1, Math.round(Number(bars) || 8));
    if (total >= 4) {
      const half = Math.floor(total / 2);
      return [
        { id: 'sec-a', name: 'A 段', startBar: 0, bars: half },
        { id: 'sec-b', name: 'B 段', startBar: half, bars: total - half }
      ];
    }
    return [{ id: 'sec-a', name: 'A 段', startBar: 0, bars: total }];
  }

  function reflowSections(sections) {
    let cursor = 0;
    sections.forEach(function (section) {
      section.startBar = cursor;
      cursor += section.bars;
    });
    return sections;
  }

  function normalizeSections(sections, bars) {
    const total = Math.max(1, Math.round(Number(bars) || 8));
    if (!Array.isArray(sections) || !sections.length) return defaultSections(total);
    const out = [];
    let cursor = 0;
    sections.forEach(function (raw, index) {
      if (cursor >= total) return;
      const item = raw && typeof raw === 'object' ? raw : {};
      const wanted = Math.max(1, Math.round(Number(item.bars) || 1));
      const len = Math.min(wanted, total - cursor);
      const id = item.id ? String(item.id) : ('sec-' + (out.length + 1));
      const name = (typeof item.name === 'string' && item.name.trim()) ? item.name.trim().slice(0, 16) : ('乐段 ' + (out.length + 1));
      const entry = { id: id, name: name, startBar: cursor, bars: len };
      if (item.tracks && typeof item.tracks === 'object') entry.tracks = Object.assign({}, item.tracks);
      if (typeof item.energy === 'number' && isFinite(item.energy)) entry.energy = Math.max(0, Math.min(1, item.energy));
      out.push(entry);
      cursor += len;
    });
    if (!out.length) return defaultSections(total);
    if (cursor < total) {
      out.push({
        id: 'sec-' + (out.length + 1),
        name: '尾段',
        startBar: cursor,
        bars: total - cursor
      });
    }
    return out;
  }

  function normalizeDrumsList(drums, bars) {
    const total = Math.max(1, Math.round(Number(bars) || 8));
    const source = Array.isArray(drums) ? drums : [];
    const out = [];
    for (let i = 0; i < total; i += 1) {
      out.push(DRUM_PATTERN_IDS.indexOf(source[i]) !== -1 ? source[i] : 'none');
    }
    return out;
  }

  // 兼容旧版/残缺工程：补齐乐段、乐器音色、鼓组轨、配器层次、轨道参数与歌词轨
  function ensureProjectDesign(project) {
    if (!project || typeof project !== 'object') return project;
    const bars = Math.max(1, Math.round(Number(project.bars) || 8));
    project.bars = bars;
    if (!project.tracks || typeof project.tracks !== 'object') project.tracks = {};
    if (!Array.isArray(project.tracks.melody)) project.tracks.melody = [];
    if (!Array.isArray(project.tracks.chords)) project.tracks.chords = [];
    if (!Array.isArray(project.tracks.bass)) project.tracks.bass = [];
    project.sections = normalizeSections(project.sections, bars);
    project.instruments = normalizeInstruments(project.instruments);
    project.tracks.drums = normalizeDrumsList(project.tracks.drums, bars);
    project.audioTracks = root.AudioTrackModel
      ? root.AudioTrackModel.normalizeAudioTracks(project.audioTracks, bars)
      : (Array.isArray(project.audioTracks) ? project.audioTracks : []);
    project.synthTracks = root.SoftSynthModel
      ? root.SoftSynthModel.normalizeSynthTracks(project.synthTracks)
      : (Array.isArray(project.synthTracks) ? project.synthTracks : []);
    if (root.MasteringModel) {
      project.mastering = root.MasteringModel.normalizeMastering(project.mastering);
    } else if (!project.mastering) {
      project.mastering = { enabled: false, eq: { low: 0, mid: 0, high: 0 }, comp: { enabled: false, threshold: -18, ratio: 2 }, limiter: { enabled: true, threshold: -1, release: 0.1 }, targetLufs: -14 };
    }
    if (root.MixModel) root.MixModel.ensureProjectMix(project);
    if (root.LyricsModel) {
      project.lyrics = root.LyricsModel.normalizeLyrics(project.lyrics, bars);
    } else if (!project.lyrics || !Array.isArray(project.lyrics.lines)) {
      project.lyrics = { lines: [] };
    }
    return project;
  }

  // 兼容从旧工程读取 audioTracks（实际项目中由 ensureProjectDesign 处理）

  function setProjectTrackMix(project, track, patch) {
    if (!project) return { changed: false };
    ensureProjectDesign(project);
    if (!root.MixModel) return { changed: false, reason: '配器模型未加载' };
    return root.MixModel.setProjectTrackMix(project, track, patch);
  }

  function setProjectSectionTrack(project, sectionIndex, track, enabled) {
    if (!project) return { changed: false };
    ensureProjectDesign(project);
    if (!root.MixModel) return { changed: false, reason: '配器模型未加载' };
    return root.MixModel.setProjectSectionTrack(project, sectionIndex, track, enabled);
  }

  function projectBarTracks(project) {
    if (!project) return [];
    ensureProjectDesign(project);
    if (!root.MixModel) return [];
    const audioIds = (project.audioTracks || []).map(function (track) { return track.id; });
    const synthIds = (project.synthTracks || []).map(function (track) { return track.id; });
    return root.MixModel.buildBarTracks(project.sections, project.mix, project.bars, audioIds.concat(synthIds));
  }

  // 内置软音源轨：按小节范围生成事件（跟随和弦进行；按乐段开关/静音独奏过滤，并重映射 bar 起点）
  function synthLayersForRange(project, rangeStartBar, rangeBars) {
    if (!root.SoftSynthModel) return [];
    const chordMap = (root.MusicLogic && root.MusicLogic.CHORDS) || {};
    const layers = [];
    (project.synthTracks || []).forEach(function (track) {
      if (root.MixModel && !root.MixModel.isTrackAudible(project.mix, track.id)) return;
      const fullEvents = root.SoftSynthModel.buildSynthEvents(track, project, chordMap);
      const events = [];
      fullEvents.forEach(function (ev) {
        if (ev.bar < rangeStartBar || ev.bar >= rangeStartBar + rangeBars) return;
        const sec = sectionAtBar(project, ev.bar);
        if (sec && sec.tracks && sec.tracks[track.id] === false) return;
        events.push({ bar: ev.bar - rangeStartBar, step: ev.step, pitch: ev.pitch, len: ev.len });
      });
      if (events.length) {
        layers.push({
          trackId: track.id,
          instrument: track.instrument,
          pattern: track.pattern,
          octaveOffset: track.octaveOffset,
          events: events
        });
      }
    });
    return layers;
  }

  function addProjectSynthTrack(project, patch) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.SoftSynthModel) return { changed: false, reason: '软音源模型未加载' };
    const res = root.SoftSynthModel.addSynthTrack(project.synthTracks, patch);
    if (!res.changed) return res;
    project.synthTracks = res.synthTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      track: res.track,
      synthTracks: project.synthTracks,
      mix: project.mix ? JSON.parse(JSON.stringify(project.mix)) : null
    };
  }

  function updateProjectSynthTrack(project, trackId, patch) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.SoftSynthModel) return { changed: false, reason: '软音源模型未加载' };
    const res = root.SoftSynthModel.updateSynthTrack(project.synthTracks, trackId, patch);
    if (!res.changed) return res;
    project.synthTracks = res.synthTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      track: res.track,
      before: res.before,
      after: res.after,
      synthTracks: project.synthTracks
    };
  }

  function removeProjectSynthTrack(project, trackId) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.SoftSynthModel) return { changed: false, reason: '软音源模型未加载' };
    const res = root.SoftSynthModel.removeSynthTrack(project.synthTracks, trackId);
    if (!res.changed) return res;
    project.synthTracks = res.synthTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      removed: res.removed,
      synthTracks: project.synthTracks,
      mix: project.mix ? JSON.parse(JSON.stringify(project.mix)) : null
    };
  }

  function audioClipsForRange(project, rangeStartBar, rangeBars) {
    if (!root.AudioTrackModel) return [];
    return root.AudioTrackModel.clipsForConfig(project.audioTracks, {
      tempo: project.tempo,
      rangeStartBar: rangeStartBar,
      rangeBars: rangeBars,
      isTrackAudible: function (id) {
        return root.MixModel ? root.MixModel.isTrackAudible(project.mix, id) : true;
      },
      isBarTrackEnabled: function (bar, trackId) {
        const sec = sectionAtBar(project, bar);
        return !sec || !sec.tracks || sec.tracks[trackId] !== false;
      }
    });
  }

  function addProjectAudioTrack(project, patch) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.AudioTrackModel) return { changed: false, reason: '音频轨模型未加载' };
    const res = root.AudioTrackModel.addAudioTrack(project.audioTracks, patch, project.bars);
    if (!res.changed) return res;
    project.audioTracks = res.audioTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      track: res.track,
      audioTracks: project.audioTracks,
      mix: project.mix ? JSON.parse(JSON.stringify(project.mix)) : null
    };
  }

  function updateProjectAudioTrack(project, trackId, patch) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.AudioTrackModel) return { changed: false, reason: '音频轨模型未加载' };
    const res = root.AudioTrackModel.updateAudioTrack(project.audioTracks, trackId, patch, project.bars);
    if (!res.changed) return res;
    project.audioTracks = res.audioTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      track: res.track,
      before: res.before,
      after: res.after,
      audioTracks: project.audioTracks
    };
  }

  function setProjectMasterGain(project, gain) {
    if (!project) return { changed: false };
    ensureProjectDesign(project);
    if (!root.MixModel) return { changed: false, reason: '配器模型未加载' };
    return root.MixModel.setProjectMasterGain(project, gain);
  }

  // 把 AI 辅助扒谱草稿写入 8 小节工程（只在用户点击采用后调用；保留低置信度提示）
  function applyTranscriptionDraft(project, draft, options) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.TranscriptionModel) return { changed: false, reason: '扒谱模型未加载' };
    const opts = options || {};
    const patchRes = root.TranscriptionModel.buildProjectPatch(draft, {
      project: project,
      selectedBars: opts.selectedBars,
      chordOverrides: opts.chordOverrides,
      bassForChord: opts.bassForChord || bassForChord
    });
    if (!patchRes.valid) return { changed: false, reason: patchRes.reason || '扒谱草稿无效' };
    const before = {
      tempo: project.tempo,
      key: project.key,
      chords: project.tracks.chords.slice(),
      bass: project.tracks.bass.slice(),
      melodyCount: project.tracks.melody.length
    };
    if (patchRes.patch.tempo) project.tempo = patchRes.patch.tempo;
    if (patchRes.patch.key) project.key = normalizeProjectKey(patchRes.patch.key);
    project.tracks.chords = patchRes.patch.chords.slice(0, project.bars);
    project.tracks.bass = patchRes.patch.bass.map(function (note, index) {
      return note || bassForChord(project.tracks.chords[index]);
    }).slice(0, project.bars);
    project.tracks.melody = patchRes.patch.melody.slice();
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: JSON.stringify(before) !== JSON.stringify({
        tempo: project.tempo,
        key: project.key,
        chords: project.tracks.chords,
        bass: project.tracks.bass,
        melodyCount: project.tracks.melody.length
      }),
      before: before,
      after: {
        tempo: project.tempo,
        key: project.key,
        chords: project.tracks.chords.slice(),
        bass: project.tracks.bass.slice(),
        melodyCount: project.tracks.melody.length
      },
      selectedBars: patchRes.selectedBars
    };
  }

  // Phase 4：按曲式模板把当前工程展开为 30 秒副歌（16 小节）或 3 分钟完整歌曲（64 小节）
  function applySongForm(project, formId) {
    if (!project) return { changed: false, reason: '工程不存在' };
    if (!SongFormModel) return { changed: false, reason: '曲式模型未加载' };
    ensureProjectDesign(project);
    const expanded = SongFormModel.expandProject(project, formId);
    if (!expanded || !expanded.valid) {
      return { changed: false, reason: expanded && expanded.reason ? expanded.reason : '无法展开曲式' };
    }
    const before = {
      bars: project.bars,
      formId: project.formId || null,
      chordCount: project.tracks.chords.length,
      melodyCount: project.tracks.melody.length,
      sections: project.sections.map(function (s) { return { name: s.name, bars: s.bars }; })
    };
    project.bars = expanded.bars;
    project.tracks.chords = expanded.tracks.chords.slice();
    project.tracks.bass = expanded.tracks.bass.slice();
    project.tracks.drums = expanded.tracks.drums.slice();
    project.tracks.melody = expanded.tracks.melody.slice();
    project.sections = expanded.sections.map(function (s) { return Object.assign({}, s, { tracks: Object.assign({}, s.tracks) }); });
    project.formId = expanded.formId;
    project.formTitle = expanded.formTitle;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      formId: expanded.formId,
      formTitle: expanded.formTitle,
      bars: expanded.bars,
      durationSec: SongFormModel.estimateDurationSec(expanded.bars, project.tempo),
      sections: project.sections.map(function (s) { return { name: s.name, bars: s.bars, startBar: s.startBar }; }),
      before: before
    };
  }

  function setProjectTempo(project, bpm) {
    if (!project) return { changed: false };
    ensureProjectDesign(project);
    const raw = Number(bpm);
    if (!isFinite(raw)) return { changed: false, tempo: project.tempo };
    const before = project.tempo;
    const next = Math.max(30, Math.min(240, Math.round(raw)));
    const changed = before !== next;
    project.tempo = next;
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, before: before, after: next, tempo: next };
  }

  function setProjectKey(project, keyName) {
    if (!project) return { changed: false };
    ensureProjectDesign(project);
    const before = project.key;
    const next = normalizeProjectKey(keyName);
    const changed = before !== next;
    project.key = next;
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, before: before, after: next, key: next };
  }

  function setProjectMastering(project, patch) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.MasteringModel) return { changed: false, reason: '母带模型未加载' };
    return root.MasteringModel.setProjectMastering(project, patch);
  }

  function removeProjectAudioTrack(project, trackId) {
    if (!project) return { changed: false, reason: '工程不存在' };
    ensureProjectDesign(project);
    if (!root.AudioTrackModel) return { changed: false, reason: '音频轨模型未加载' };
    const res = root.AudioTrackModel.removeAudioTrack(project.audioTracks, trackId, project.bars);
    if (!res.changed) return res;
    project.audioTracks = res.audioTracks;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      removed: res.removed,
      audioTracks: project.audioTracks,
      mix: project.mix ? JSON.parse(JSON.stringify(project.mix)) : null
    };
  }

  function sectionAtBar(project, barIndex) {
    if (!project) return null;
    const bars = Math.max(1, Math.round(Number(project.bars) || 8));
    const sections = normalizeSections(project.sections, bars);
    const bar = Math.max(0, Math.min(bars - 1, Math.round(Number(barIndex) || 0)));
    return sections.filter(function (sec) {
      return bar >= sec.startBar && bar < sec.startBar + sec.bars;
    })[0] || null;
  }

  function setProjectSectionName(project, index, name) {
    ensureProjectDesign(project);
    const idx = Math.round(Number(index));
    if (!isFinite(idx) || idx < 0 || idx >= project.sections.length) {
      return { changed: false, sections: project.sections };
    }
    const nextName = (typeof name === 'string' && name.trim()) ? name.trim().slice(0, 16) : ('乐段 ' + (idx + 1));
    const changed = project.sections[idx].name !== nextName;
    project.sections[idx].name = nextName;
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, sections: project.sections };
  }

  // 修改某个乐段的小节数：保持总小节数不变，从其他乐段挪入/挪出
  function setProjectSectionBars(project, index, barsValue) {
    ensureProjectDesign(project);
    const sections = project.sections;
    const idx = Math.round(Number(index));
    if (!isFinite(idx) || idx < 0 || idx >= sections.length) {
      return { changed: false, sections: sections };
    }
    const total = project.bars;
    const count = sections.length;
    if (count === 1) {
      const changed = sections[0].bars !== total;
      sections[0].bars = total;
      reflowSections(sections);
      if (changed) project.updatedAt = new Date().toISOString();
      return { changed: changed, sections: sections };
    }
    const maxBars = total - (count - 1);
    const desired = Math.max(1, Math.min(maxBars, Math.round(Number(barsValue) || 1)));
    const current = sections[idx].bars;
    if (desired === current) return { changed: false, sections: sections };
    let diff = desired - current;
    if (diff > 0) {
      for (let j = count - 1; j >= 0 && diff > 0; j -= 1) {
        if (j === idx) continue;
        const take = Math.min(diff, sections[j].bars - 1);
        if (take > 0) {
          sections[j].bars -= take;
          diff -= take;
        }
      }
      sections[idx].bars = desired;
    } else {
      const give = -diff;
      const target = idx < count - 1 ? idx + 1 : idx - 1;
      sections[target].bars += give;
      sections[idx].bars = desired;
    }
    reflowSections(sections);
    project.updatedAt = new Date().toISOString();
    return { changed: true, sections: sections };
  }

  function nextSectionId(sections) {
    let n = sections.length + 1;
    let id = 'sec-' + n;
    const used = {};
    sections.forEach(function (sec) { used[sec.id] = true; });
    while (used[id]) {
      n += 1;
      id = 'sec-' + n;
    }
    return id;
  }

  function addProjectSection(project) {
    ensureProjectDesign(project);
    const sections = project.sections;
    if (sections.length >= project.bars) return { changed: false, sections: sections };
    let donor = -1;
    for (let i = sections.length - 1; i >= 0; i -= 1) {
      if (sections[i].bars >= 2) { donor = i; break; }
    }
    if (donor === -1) return { changed: false, sections: sections };
    sections[donor].bars -= 1;
    const added = { id: nextSectionId(sections), name: '新乐段', startBar: 0, bars: 1 };
    sections.push(added);
    reflowSections(sections);
    project.updatedAt = new Date().toISOString();
    return { changed: true, sections: sections, added: added };
  }

  function duplicateProjectSection(project, index) {
    ensureProjectDesign(project);
    const sections = project.sections;
    const idx = Math.round(Number(index));
    if (!isFinite(idx) || idx < 0 || idx >= sections.length) {
      return { changed: false, reason: '乐段不存在' };
    }
    const source = sections[idx];
    const addedBars = source.bars;
    if (project.bars + addedBars > MAX_PROJECT_BARS) {
      return { changed: false, reason: '总小节数最多 ' + MAX_PROJECT_BARS + ' 小节，无法再复制该乐段' };
    }
    const start = source.startBar;
    const end = start + addedBars;
    const newStart = project.bars;
    const nextBars = project.bars + addedBars;
    // 复制源乐段的和弦 / 贝斯 / 鼓组到工程末尾
    project.tracks.chords = project.tracks.chords.concat(project.tracks.chords.slice(start, end));
    project.tracks.bass = project.tracks.bass.concat(project.tracks.bass.slice(start, end));
    project.tracks.drums = project.tracks.drums.concat(project.tracks.drums.slice(start, end));
    // 复制源乐段的旋律并平移到新起点
    const copiedNotes = [];
    (project.tracks.melody || []).forEach(function (n) {
      if (n.bar >= start && n.bar < end) {
        const item = { bar: n.bar - start + newStart, step: n.step, pitch: n.pitch };
        if ((n.len || 1) > 1) item.len = Math.max(1, Math.min(8, Math.round(n.len)));
        copiedNotes.push(item);
      }
    });
    project.tracks.melody = (project.tracks.melody || []).concat(copiedNotes);
    project.tracks.melody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    project.bars = nextBars;
    const added = {
      id: nextSectionId(sections),
      name: source.name + ' 副本',
      startBar: newStart,
      bars: addedBars,
      tracks: source.tracks ? Object.assign({}, source.tracks) : undefined
    };
    sections.push(added);
    reflowSections(sections);
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      bars: nextBars,
      addedBars: addedBars,
      addedSection: added,
      copiedNotes: copiedNotes.length
    };
  }

  // 调整乐段顺序：把 fromIndex 的乐段移动到 toIndex，连同该段的旋律/和弦/贝斯/鼓组一起移动
  function reorderProjectSections(project, fromIndex, toIndex) {
    ensureProjectDesign(project);
    const sections = project.sections;
    const from = Math.round(Number(fromIndex));
    const to = Math.round(Number(toIndex));
    if (!isFinite(from) || !isFinite(to) || from < 0 || from >= sections.length || to < 0 || to >= sections.length || from === to) {
      return { changed: false, sections: sections };
    }
    const segments = sections.map(function (sec) {
      const segment = {
        section: sec,
        chords: [],
        bass: [],
        drums: [],
        melody: []
      };
      for (let offset = 0; offset < sec.bars; offset += 1) {
        const bar = sec.startBar + offset;
        segment.chords.push(project.tracks.chords[bar] !== undefined ? project.tracks.chords[bar] : null);
        segment.bass.push(project.tracks.bass[bar] !== undefined ? project.tracks.bass[bar] : null);
        segment.drums.push(project.tracks.drums[bar] !== undefined ? project.tracks.drums[bar] : 'none');
      }
      (project.tracks.melody || []).forEach(function (n) {
        if (n.bar >= sec.startBar && n.bar < sec.startBar + sec.bars) {
          const item = { bar: n.bar - sec.startBar, step: n.step, pitch: n.pitch };
          if ((n.len || 1) > 1) item.len = Math.max(1, Math.min(8, Math.round(n.len)));
          segment.melody.push(item);
        }
      });
      return segment;
    });
    const moved = segments.splice(from, 1)[0];
    segments.splice(to, 0, moved);
    const nextSections = [];
    const nextChords = [];
    const nextBass = [];
    const nextDrums = [];
    const nextMelody = [];
    let cursor = 0;
    segments.forEach(function (segment) {
      segment.section.startBar = cursor;
      nextSections.push(segment.section);
      nextChords.push.apply(nextChords, segment.chords);
      nextBass.push.apply(nextBass, segment.bass);
      nextDrums.push.apply(nextDrums, segment.drums);
      segment.melody.forEach(function (note) {
        const item = { bar: cursor + note.bar, step: note.step, pitch: note.pitch };
        if ((note.len || 1) > 1) item.len = note.len;
        nextMelody.push(item);
      });
      cursor += segment.section.bars;
    });
    nextMelody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    project.sections = nextSections;
    project.tracks.chords = nextChords;
    project.tracks.bass = nextBass;
    project.tracks.drums = nextDrums;
    project.tracks.melody = nextMelody;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return { changed: true, from: from, to: to, sections: project.sections };
  }

  function moveProjectSection(project, index, delta) {
    const idx = Math.round(Number(index));
    const step = Math.round(Number(delta));
    if (!isFinite(idx) || !isFinite(step) || !step) return { changed: false };
    return reorderProjectSections(project, idx, idx + step);
  }

  function removeProjectSection(project, index) {
    ensureProjectDesign(project);
    const sections = project.sections;
    const idx = Math.round(Number(index));
    if (sections.length <= 1 || !isFinite(idx) || idx < 0 || idx >= sections.length) {
      return { changed: false, sections: sections };
    }
    const removed = sections.splice(idx, 1)[0];
    const target = idx > 0 ? idx - 1 : 0;
    sections[target].bars += removed.bars;
    reflowSections(sections);
    project.updatedAt = new Date().toISOString();
    return { changed: true, sections: sections, removed: removed };
  }

  function setProjectInstrument(project, track, instrumentId) {
    ensureProjectDesign(project);
    const options = INSTRUMENT_OPTIONS[track];
    if (!options) return { changed: false };
    const allowed = options.map(function (item) { return item.id; });
    if (allowed.indexOf(instrumentId) === -1) return { changed: false };
    const changed = project.instruments[track] !== instrumentId;
    project.instruments[track] = instrumentId;
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, track: track, instrument: instrumentId, instruments: Object.assign({}, project.instruments) };
  }

  function setProjectDrumsAll(project, patternId) {
    ensureProjectDesign(project);
    if (DRUM_PATTERN_IDS.indexOf(patternId) === -1) return { changed: false };
    const changed = project.tracks.drums.some(function (p) { return p !== patternId; });
    project.tracks.drums = project.tracks.drums.map(function () { return patternId; });
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, pattern: patternId, drums: project.tracks.drums.slice() };
  }

  function setProjectDrumBar(project, barIndex, patternId) {
    ensureProjectDesign(project);
    if (DRUM_PATTERN_IDS.indexOf(patternId) === -1) return { changed: false };
    const bar = Math.max(0, Math.min(project.bars - 1, Math.round(Number(barIndex) || 0)));
    const changed = project.tracks.drums[bar] !== patternId;
    project.tracks.drums[bar] = patternId;
    if (changed) project.updatedAt = new Date().toISOString();
    return { changed: changed, bar: bar, pattern: patternId, drums: project.tracks.drums.slice() };
  }

  function resizeSequence(list, bars, fallback) {
    const old = Array.isArray(list) ? list : [];
    const base = Array.isArray(fallback) && fallback.length ? fallback : [''];
    const out = [];
    for (let i = 0; i < bars; i += 1) {
      if (i < old.length && old[i] !== undefined && old[i] !== null && old[i] !== '') {
        out.push(old[i]);
      } else if (old.length) {
        const cycled = old[i % old.length];
        out.push(cycled !== undefined && cycled !== null && cycled !== '' ? cycled : base[i % base.length]);
      } else {
        out.push(base[i % base.length]);
      }
    }
    return out;
  }

  // 调整工程总小节数（4–16）：扩展时循环已有和弦/贝斯/鼓组，缩小时截断并清理超界旋律
  function setProjectBars(project, barsValue) {
    ensureProjectDesign(project);
    const requested = Math.round(Number(barsValue));
    if (!isFinite(requested)) return { changed: false, bars: project.bars, removedMelody: 0 };
    const next = Math.max(MIN_PROJECT_BARS, Math.min(MAX_PROJECT_BARS, requested));
    if (next === project.bars) return { changed: false, bars: project.bars, removedMelody: 0 };
    const prev = project.bars;
    const beforeMelody = project.tracks.melody.length;
    project.tracks.melody = project.tracks.melody.filter(function (n) { return n.bar < next; });
    project.tracks.chords = resizeSequence(project.tracks.chords, next, DEFAULT_PROJECT_CHORDS);
    project.tracks.bass = resizeSequence(project.tracks.bass, next, DEFAULT_PROJECT_BASS);
    project.bars = next;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return {
      changed: true,
      from: prev,
      bars: next,
      removedMelody: beforeMelody - project.tracks.melody.length
    };
  }

  function createProject(route) {
    // 音频实测路线：用实测和弦/速度/调性 + 单音扒谱旋律预填 8 小节工程（用户可继续编辑或清空）
    if (route && route.audio) {
      const audio = route.audio;
      const detected = (audio.chordProgression || []).filter(function (name) {
        return typeof name === 'string' && name.trim().length > 0;
      });
      const chords = detected.length ? repeatTo8(detected) : ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'];
      const bass = chords.map(bassForChord);
      const tempo = audio.bpm && audio.bpm > 0
        ? Math.max(50, Math.min(160, Math.round(audio.bpm)))
        : 72;
      const axes = audio.axes || {};
      return ensureProjectDesign({
        id: 'project-' + Date.now(),
        title: route.title,
        bars: 8,
        tempo: tempo,
        key: audioScaleKey(audio.keyLabel),
        tracks: {
          melody: audioMelodyToProjectNotes(audio.melody, tempo),
          chords: chords,
          bass: bass
        },
        effects: {
          space: Math.round(Math.max(0.1, Math.min(0.75, 0.34 + (axes.distance || 0) * 0.25)) * 100) / 100,
          density: Math.max(1, Math.min(5, Math.round(2 + (axes.density || 0) * 1.5))),
          bassLevel: 0.5,
          pulse: 1
        },
        source: 'audio',
        versions: [],
        updatedAt: new Date().toISOString()
      });
    }
    let reference = null;
    if (route && route.lessons && route.lessons.length) {
      const caseLessonId = route.intentKey === 'apology' ? 'apology'
        : route.intentKey === 'fedup' ? 'fedup'
          : route.intentKey === 'summerEnd' ? 'summer' : null;
      const caseLesson = caseLessonId
        ? route.lessons.filter(function (l) { return l.id === caseLessonId; })[0]
        : null;
      const firstLesson = route.lessons.filter(function (l) { return l.id !== 'intent-map'; })[0] || route.lessons[0];
      const chosen = caseLesson || firstLesson;
      reference = chosen && chosen.reference ? chosen.reference.config : null;
    }
    const chords = reference && reference.chords ? repeatTo8(reference.chords) : ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'];
    const bass = reference && reference.bass ? repeatTo8(reference.bass) : ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'E3'];
    const caseKey = route && route.case && route.case.key ? normalizeProjectKey(route.case.key) : 'A minor';
    return ensureProjectDesign({
      id: 'project-' + Date.now(),
      title: route ? route.title : '系统学习工程',
      bars: 8,
      tempo: reference && reference.tempo ? reference.tempo : 70,
      key: caseKey,
      tracks: {
        melody: [],
        chords: chords,
        bass: bass
      },
      effects: {
        space: reference && typeof reference.space === 'number' ? reference.space : 0.34,
        density: 2,
        bassLevel: reference && typeof reference.bassLevel === 'number' ? reference.bassLevel : 0.48,
        pulse: reference && reference.pulse ? reference.pulse : 1
      },
      versions: [],
      updatedAt: new Date().toISOString()
    });
  }

  // 调整感受后同步工程：标题总是跟着路线走；如果用户还没写旋律，和声/速度/音色跟着新感受更新，
  // 一旦写了旋律就不覆盖任何用户内容（只改标题）。
  function syncProjectWithRoute(project, route) {
    if (!project || !route) return project;
    project.title = route.title;
    const hasMelody = project.tracks && Array.isArray(project.tracks.melody) && project.tracks.melody.length > 0;
    if (!hasMelody) {
      const fresh = createProject(route);
      project.bars = fresh.bars;
      project.tempo = fresh.tempo;
      project.key = fresh.key;
      project.tracks.chords = fresh.tracks.chords;
      project.tracks.bass = fresh.tracks.bass;
      project.effects = fresh.effects;
    }
    project.updatedAt = new Date().toISOString();
    return project;
  }

  function applyMotif(project, notes) {
    project.tracks.melody = notes.map(function (n) {
      return { bar: n.bar, step: n.step, pitch: n.pitch };
    });
    project.updatedAt = new Date().toISOString();
    return project;
  }

  function applyParams(project, settings) {
    if (settings.tempo) project.tempo = settings.tempo;
    if (typeof settings.space === 'number') project.effects.space = settings.space;
    if (settings.density) project.effects.density = settings.density;
    if (typeof settings.bassLevel === 'number') project.effects.bassLevel = settings.bassLevel;
    if (settings.pulse) project.effects.pulse = settings.pulse;
    project.updatedAt = new Date().toISOString();
    return project;
  }

  function projectToLoopConfig(project) {
    ensureProjectDesign(project);
    const barTracks = projectBarTracks(project);
    return {
      bars: project.bars || 8,
      tempo: project.tempo,
      space: project.effects.space,
      bassLevel: project.effects.bassLevel,
      pulse: project.effects.pulse || 1,
      melody: project.tracks.melody.slice(),
      chords: project.tracks.chords.slice(),
      bass: project.tracks.bass.slice(),
      drums: project.tracks.drums.slice(),
      instruments: Object.assign({}, project.instruments),
      mix: project.mix ? JSON.parse(JSON.stringify(project.mix)) : null,
      mastering: project.mastering ? JSON.parse(JSON.stringify(project.mastering)) : null,
      barTracks: barTracks,
      audioClips: audioClipsForRange(project, 0, project.bars || 8),
      synthLayers: synthLayersForRange(project, 0, project.bars || 8)
    };
  }

  // 单小节试听配置：把指定小节单独取出，旋律小节号重映射到 0，时值不超过小节末尾
  function projectBarConfig(project, barIndex) {
    const bar = Math.max(0, Math.min((project.bars || 8) - 1, Math.round(barIndex || 0)));
    const base = projectToLoopConfig(project);
    const melody = (project.tracks.melody || []).filter(function (n) {
      return n.bar === bar;
    }).map(function (n) {
      const step = Math.max(0, Math.min(7, Math.round(n.step || 0)));
      const len = Math.max(1, Math.min(8, Math.round(n.len || 1)));
      const clampedLen = Math.min(len, Math.max(1, 8 - step));
      const item = { bar: 0, step: step, pitch: n.pitch };
      if (clampedLen > 1) item.len = clampedLen;
      return item;
    });
    return Object.assign({}, base, {
      bars: 1,
      melody: melody,
      chords: [((project.tracks.chords || [])[bar]) || null],
      bass: [((project.tracks.bass || [])[bar]) || null],
      drums: [((project.tracks.drums || [])[bar]) || 'none'],
      barTracks: base.barTracks && base.barTracks[bar] ? [Object.assign({}, base.barTracks[bar])] : [],
      audioClips: audioClipsForRange(project, bar, 1),
      synthLayers: synthLayersForRange(project, bar, 1)
    });
  }

  // 乐段级试听/循环配置：只取该乐段的小节，小节号重映射到 0
  function projectSectionConfig(project, sectionIndex) {
    ensureProjectDesign(project);
    const sections = project.sections;
    const idx = Math.round(Number(sectionIndex));
    if (!isFinite(idx) || idx < 0 || idx >= sections.length) return null;
    const section = sections[idx];
    const start = section.startBar;
    const end = start + section.bars;
    const base = projectToLoopConfig(project);
    const melody = (project.tracks.melody || []).filter(function (n) {
      return n.bar >= start && n.bar < end;
    }).map(function (n) {
      const step = Math.max(0, Math.min(7, Math.round(n.step || 0)));
      const len = Math.max(1, Math.min(8, Math.round(n.len || 1)));
      const clampedLen = Math.min(len, Math.max(1, 8 - step));
      const item = { bar: n.bar - start, step: step, pitch: n.pitch };
      if (clampedLen > 1) item.len = clampedLen;
      return item;
    });
    return Object.assign({}, base, {
      bars: section.bars,
      melody: melody,
      chords: (base.chords || []).slice(start, end),
      bass: (base.bass || []).slice(start, end),
      drums: (base.drums || []).slice(start, end),
      barTracks: (base.barTracks || []).slice(start, end),
      audioClips: audioClipsForRange(project, start, section.bars),
      synthLayers: synthLayersForRange(project, start, section.bars),
      section: {
        id: section.id,
        name: section.name,
        startBar: start,
        bars: section.bars,
        tracks: section.tracks ? Object.assign({}, section.tracks) : null
      }
    });
  }

  function projectToMidiProject(project) {
    ensureProjectDesign(project);
    const barTracks = projectBarTracks(project);
    function enabled(bar, track) {
      return !barTracks[bar] || barTracks[bar][track] !== false;
    }
    return {
      tempo: project.tempo,
      scale: project.key,
      melody: project.tracks.melody.filter(function (note) {
        return enabled(note.bar, 'melody');
      }).map(function (note) {
        return { bar: note.bar, step: note.step, pitch: note.pitch, len: note.len };
      }),
      chords: project.tracks.chords.map(function (name, bar) {
        return enabled(bar, 'chords') ? name : null;
      }),
      bass: project.tracks.bass.map(function (name, bar) {
        return enabled(bar, 'bass') ? name : null;
      }),
      drums: project.tracks.drums.map(function (pattern, bar) {
        return enabled(bar, 'drums') ? pattern : 'none';
      }),
      synthLayers: synthLayersForRange(project, 0, project.bars)
    };
  }

  // ============================================================
  // 工程检查：调性 / 和弦 / 密度反馈（与音频转写工程联动）
  // ============================================================

  const SCALE_INTERVALS = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10]
  };
  const KEY_ROOTS = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
  };
  const PROJECT_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function scalePitchClasses(keyName) {
    const parts = String(keyName || 'A minor').trim().split(/\s+/);
    const root = KEY_ROOTS[parts[0]] !== undefined ? KEY_ROOTS[parts[0]] : 9;
    const mode = (parts[1] || 'minor').toLowerCase();
    const steps = SCALE_INTERVALS[mode] || SCALE_INTERVALS.minor;
    return steps.map(function (step) { return (root + step) % 12; });
  }

  function isPitchInScale(pitch, keyName) {
    const pc = ((Math.round(pitch) % 12) + 12) % 12;
    return scalePitchClasses(keyName).indexOf(pc) !== -1;
  }

  function nearestScalePitch(pitch, keyName) {
    const pcs = scalePitchClasses(keyName);
    const rounded = Math.round(pitch);
    const pc = ((rounded % 12) + 12) % 12;
    if (pcs.indexOf(pc) !== -1) return rounded;
    // 优先向下找（更符合“收住”），再向上找
    for (let d = 1; d <= 6; d += 1) {
      const down = rounded - d;
      if (pcs.indexOf(((down % 12) + 12) % 12) !== -1) return down;
      const up = rounded + d;
      if (pcs.indexOf(((up % 12) + 12) % 12) !== -1) return up;
    }
    return rounded;
  }

  function noteNameFromMidi(midi) {
    const m = Math.round(midi);
    return PROJECT_NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  }

  function scaleDisplayLabel(keyName) {
    const parts = String(keyName || 'A minor').trim().split(/\s+/);
    const root = parts[0] || 'A';
    const mode = (parts[1] || 'minor').toLowerCase();
    return root + (mode === 'major' ? ' 大调' : mode === 'dorian' ? ' 多利亚' : ' 小调');
  }

  function isMinorChordName(name) {
    const text = String(name || '').trim();
    // Am / Am7 / Am7b5 等；排除 Cmaj7 这类以 ma 开头的和弦
    return /^[A-G](?:#|b)?m(?!aj)/.test(text);
  }

  // 把旋律里的调外音移动到最近的调内音（用户点击才执行，可撤销/覆盖前保存版本）
  function snapProjectToScale(project) {
    const keyName = project.key || 'A minor';
    let changed = 0;
    const moved = [];
    const seen = {};
    const melody = [];
    project.tracks.melody.forEach(function (note) {
      let pitch = note.pitch;
      if (!isPitchInScale(pitch, keyName)) {
        const next = nearestScalePitch(pitch, keyName);
        changed += 1;
        moved.push({
          bar: note.bar,
          step: note.step,
          from: noteNameFromMidi(pitch),
          to: noteNameFromMidi(next)
        });
        pitch = next;
      }
      const dedupeKey = note.bar + ':' + note.step + ':' + pitch;
      if (seen[dedupeKey]) {
        // 同格同音碰撞时保留更长的时值
        const existing = melody[seen[dedupeKey] - 1];
        if (existing && (note.len || 1) > (existing.len || 1)) {
          const nextLen = Math.max(1, Math.min(8, Math.round(note.len || 1)));
          if (nextLen > 1) existing.len = nextLen;
        }
        return;
      }
      const nextNote = { bar: note.bar, step: note.step, pitch: pitch };
      if ((note.len || 1) > 1) nextNote.len = Math.max(1, Math.min(8, Math.round(note.len)));
      melody.push(nextNote);
      seen[dedupeKey] = melody.length;
    });
    project.tracks.melody = melody;
    project.updatedAt = new Date().toISOString();
    return { project: project, changed: changed, moved: moved };
  }

  // 工程旋律编辑：点击网格加入/删除一个音（数值夹取到 8 小节 / 8 格 / 36–84 音域；len 为 1–8 格时值）
  function toggleProjectNote(project, input) {
    const safe = input || {};
    const bar = Math.max(0, Math.min((project.bars || 8) - 1, Math.round(safe.bar || 0)));
    const step = Math.max(0, Math.min(7, Math.round(safe.step || 0)));
    const pitch = Math.max(36, Math.min(84, Math.round(safe.pitch)));
    const len = Math.max(1, Math.min(8, Math.round(safe.len || 1)));
    const melody = project.tracks.melody;
    const index = melody.findIndex(function (n) {
      return n.bar === bar && n.step === step && n.pitch === pitch;
    });
    let added;
    if (index !== -1) {
      melody.splice(index, 1);
      added = false;
    } else {
      const note = { bar: bar, step: step, pitch: pitch };
      if (len > 1) note.len = len;
      melody.push(note);
      added = true;
    }
    melody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    project.updatedAt = new Date().toISOString();
    const resultNote = { bar: bar, step: step, pitch: pitch };
    if (len > 1) resultNote.len = len;
    return { added: added, note: resultNote, count: melody.length };
  }

  // 清空某一小节的旋律音
  function clearProjectBar(project, barIndex) {
    const before = project.tracks.melody.length;
    project.tracks.melody = project.tracks.melody.filter(function (n) {
      return n.bar !== barIndex;
    });
    project.updatedAt = new Date().toISOString();
    return { removed: before - project.tracks.melody.length, count: project.tracks.melody.length };
  }

  // 修改某一小节的和弦：贝斯自动跟随和弦根音
  function setProjectChord(project, barIndex, chordName) {
    const bar = Math.max(0, Math.min((project.bars || 8) - 1, Math.round(barIndex || 0)));
    const chord = String(chordName || '').trim();
    if (!chord) {
      return { bar: bar, chord: project.tracks.chords[bar] || '', bass: project.tracks.bass[bar] || '', changed: false };
    }
    const bass = bassForChord(chord);
    project.tracks.chords[bar] = chord;
    project.tracks.bass[bar] = bass;
    project.updatedAt = new Date().toISOString();
    return { bar: bar, chord: chord, bass: bass, changed: true };
  }

  // 单独修改某一小节的贝斯音
  function setProjectBass(project, barIndex, bassName) {
    const bar = Math.max(0, Math.min((project.bars || 8) - 1, Math.round(barIndex || 0)));
    const bass = String(bassName || '').trim();
    if (!bass) {
      return { bar: bar, bass: project.tracks.bass[bar] || '', changed: false };
    }
    project.tracks.bass[bar] = bass;
    project.updatedAt = new Date().toISOString();
    return { bar: bar, bass: bass, changed: true };
  }

  // ============================================================
  // 工程版本：对比与恢复（纯逻辑，供学习面板版本对比使用）
  // ============================================================

  function compareProjects(current, snapshot) {
    const cur = current || {};
    const old = snapshot || {};
    const curTracks = cur.tracks || {};
    const curBars = Math.max(MIN_PROJECT_BARS, Math.round(Number(cur.bars) || 8));
    const oldBars = Math.max(MIN_PROJECT_BARS, Math.round(Number(old.bars) || 8));
    const oldTracks = old.tracks || {};
    const curMelody = curTracks.melody || [];
    const oldMelody = oldTracks.melody || [];
    const curMap = {};
    const oldMap = {};
    curMelody.forEach(function (n) { curMap[n.bar + ':' + n.step + ':' + n.pitch + ':' + (n.len || 1)] = true; });
    oldMelody.forEach(function (n) { oldMap[n.bar + ':' + n.step + ':' + n.pitch + ':' + (n.len || 1)] = true; });
    let added = 0;
    let removed = 0;
    Object.keys(curMap).forEach(function (k) { if (!oldMap[k]) added += 1; });
    Object.keys(oldMap).forEach(function (k) { if (!curMap[k]) removed += 1; });

    const chordChanges = [];
    const bassChanges = [];
    const compareBars = Math.max(curBars, oldBars, (curTracks.chords || []).length, (oldTracks.chords || []).length);
    for (let bar = 0; bar < compareBars; bar += 1) {
      const curChord = (curTracks.chords || [])[bar] || '—';
      const oldChord = (oldTracks.chords || [])[bar] || '—';
      if (curChord !== oldChord) chordChanges.push({ bar: bar, from: oldChord, to: curChord });
      const curBass = (curTracks.bass || [])[bar] || '—';
      const oldBass = (oldTracks.bass || [])[bar] || '—';
      if (curBass !== oldBass) bassChanges.push({ bar: bar, from: oldBass, to: curBass });
    }
    const tempoChanged = cur.tempo !== old.tempo;
    const keyChanged = cur.key !== old.key;
    const barsChanged = curBars !== oldBars;

    const parts = [];
    if (barsChanged) parts.push('总小节数 ' + oldBars + ' → ' + curBars);
    if (tempoChanged) parts.push('速度 ' + old.tempo + ' → ' + cur.tempo + ' BPM');
    if (keyChanged) parts.push('调性 ' + (old.key || '—') + ' → ' + (cur.key || '—'));
    if (added || removed) {
      parts.push('旋律 ' + oldMelody.length + ' → ' + curMelody.length + ' 音（新增 ' + added + '，删除 ' + removed + '）');
    }
    if (chordChanges.length) {
      const examples = chordChanges.slice(0, 3).map(function (c) {
        return '第 ' + (c.bar + 1) + ' 小节 ' + c.from + ' → ' + c.to;
      }).join('、');
      parts.push('和弦变了 ' + chordChanges.length + ' 小节（' + examples + (chordChanges.length > 3 ? '…' : '') + '）');
    }
    if (bassChanges.length) {
      const examples = bassChanges.slice(0, 3).map(function (c) {
        return '第 ' + (c.bar + 1) + ' 小节 ' + c.from + ' → ' + c.to;
      }).join('、');
      parts.push('贝斯变了 ' + bassChanges.length + ' 小节（' + examples + (bassChanges.length > 3 ? '…' : '') + '）');
    }
    const curSections = normalizeSections(cur.sections, curBars).map(function (sec) {
      if (!root.MixModel) return sec;
      return Object.assign({}, sec, { tracks: root.MixModel.normalizeSectionTracks(sec.tracks) });
    });
    const oldSections = normalizeSections(old.sections, oldBars).map(function (sec) {
      if (!root.MixModel) return sec;
      return Object.assign({}, sec, { tracks: root.MixModel.normalizeSectionTracks(sec.tracks) });
    });
    function sectionLayout(list) {
      return list.map(function (sec) {
        return { id: sec.id, name: sec.name, startBar: sec.startBar, bars: sec.bars };
      });
    }
    const sectionsChanged = JSON.stringify(sectionLayout(curSections)) !== JSON.stringify(sectionLayout(oldSections));
    const audioTrackLabels = {};
    (cur.audioTracks || []).concat(old.audioTracks || []).forEach(function (track) {
      if (track && track.id && track.name) audioTrackLabels[track.id] = track.name;
    });
    const sectionTrackDiff = root.MixModel
      ? root.MixModel.diffSectionTracks(curSections, oldSections, audioTrackLabels)
      : { changed: false, changes: [], summary: '' };
    const curInstruments = normalizeInstruments(cur.instruments);
    const oldInstruments = normalizeInstruments(old.instruments);
    const instrumentChanges = [];
    ['melody', 'chords', 'bass'].forEach(function (track) {
      if (curInstruments[track] !== oldInstruments[track]) {
        instrumentChanges.push({ track: track, from: oldInstruments[track], to: curInstruments[track] });
      }
    });
    if (sectionsChanged) {
      parts.push('乐段变了：' + curSections.map(function (sec) { return sec.name + ' ' + sec.bars + ' 小节'; }).join(' / '));
    }
    if (sectionTrackDiff.changed) {
      parts.push('乐段配器变了：' + sectionTrackDiff.summary);
    }
    if (instrumentChanges.length) {
      parts.push('音色变了：' + instrumentChanges.map(function (c) {
        return c.track + ' ' + instrumentLabel(c.track, c.from) + ' → ' + instrumentLabel(c.track, c.to);
      }).join('、'));
    }
    const curLyrics = root.LyricsModel
      ? root.LyricsModel.normalizeLyrics(cur.lyrics, curBars)
      : { lines: Array.isArray((cur.lyrics || {}).lines) ? cur.lyrics.lines : [] };
    const oldLyrics = root.LyricsModel
      ? root.LyricsModel.normalizeLyrics(old.lyrics, oldBars)
      : { lines: Array.isArray((old.lyrics || {}).lines) ? old.lyrics.lines : [] };
    let lyricsChangedLines = 0;
    const maxLines = Math.max(curLyrics.lines.length, oldLyrics.lines.length);
    for (let i = 0; i < maxLines; i += 1) {
      if (JSON.stringify(curLyrics.lines[i] || null) !== JSON.stringify(oldLyrics.lines[i] || null)) {
        lyricsChangedLines += 1;
      }
    }
    const lyricsChanged = lyricsChangedLines > 0;
    if (lyricsChanged) {
      parts.push('歌词变了：' + oldLyrics.lines.length + ' → ' + curLyrics.lines.length + ' 句（改动 ' + lyricsChangedLines + ' 句）');
    }
    const mixDiff = root.MixModel
      ? root.MixModel.diffMix(cur.mix, old.mix)
      : { changed: false, changes: [], summary: '' };
    if (mixDiff.changed) {
      parts.push('轨道参数变了：' + mixDiff.summary);
    }
    const audioTrackDiff = root.AudioTrackModel
      ? root.AudioTrackModel.diffAudioTracks(cur.audioTracks, old.audioTracks)
      : { changed: false, changes: [], summary: '' };
    if (audioTrackDiff.changed) {
      parts.push('音频轨变了：' + audioTrackDiff.summary);
    }
    const masteringDiff = root.MasteringModel
      ? root.MasteringModel.diffMastering(cur.mastering, old.mastering)
      : { changed: false, changes: [], summary: '' };
    if (masteringDiff.changed) {
      parts.push('母带参数变了：' + masteringDiff.summary);
    }
    const synthTrackDiff = root.SoftSynthModel
      ? root.SoftSynthModel.diffSynthTracks(cur.synthTracks, old.synthTracks)
      : { changed: false, changes: [], summary: '' };
    if (synthTrackDiff.changed) {
      parts.push('软音源轨变了：' + synthTrackDiff.summary);
    }
    const same = !parts.length;
    return {
      same: same,
      summary: same ? '与当前工程相同' : parts.join('；'),
      bars: { changed: barsChanged, from: oldBars, to: curBars },
      tempo: { changed: tempoChanged, from: old.tempo, to: cur.tempo },
      key: { changed: keyChanged, from: old.key, to: cur.key },
      melody: { changed: added > 0 || removed > 0, from: oldMelody.length, to: curMelody.length, added: added, removed: removed },
      chords: chordChanges,
      bass: bassChanges,
      sections: {
        changed: sectionsChanged || sectionTrackDiff.changed,
        from: oldSections,
        to: curSections,
        tracks: sectionTrackDiff
      },
      instruments: { changed: instrumentChanges.length > 0, changes: instrumentChanges },
      lyrics: {
        changed: lyricsChanged,
        from: oldLyrics.lines.length,
        to: curLyrics.lines.length,
        changedLines: lyricsChangedLines
      },
      mix: mixDiff,
      audioTracks: audioTrackDiff,
      synthTracks: synthTrackDiff,
      mastering: masteringDiff
    };
  }

  function applyProjectSnapshot(project, snapshot) {
    if (!project || !snapshot) return project;
    if (snapshot.tracks) project.tracks = JSON.parse(JSON.stringify(snapshot.tracks));
    if (snapshot.effects) project.effects = JSON.parse(JSON.stringify(snapshot.effects));
    if (Array.isArray(snapshot.sections)) project.sections = JSON.parse(JSON.stringify(snapshot.sections));
    if (snapshot.instruments) project.instruments = JSON.parse(JSON.stringify(snapshot.instruments));
    if (snapshot.lyrics) project.lyrics = JSON.parse(JSON.stringify(snapshot.lyrics));
    if (snapshot.mix) project.mix = JSON.parse(JSON.stringify(snapshot.mix));
    if (snapshot.mastering) project.mastering = JSON.parse(JSON.stringify(snapshot.mastering));
    if (snapshot.audioTracks) project.audioTracks = JSON.parse(JSON.stringify(snapshot.audioTracks));
    if (snapshot.synthTracks) project.synthTracks = JSON.parse(JSON.stringify(snapshot.synthTracks));
    if (typeof snapshot.tempo === 'number') project.tempo = snapshot.tempo;
    if (snapshot.key) project.key = snapshot.key;
    if (snapshot.source) project.source = snapshot.source;
    if (typeof snapshot.bars === 'number') project.bars = snapshot.bars;
    ensureProjectDesign(project);
    project.updatedAt = new Date().toISOString();
    return project;
  }

  function chordRootPitchClass(label) {
    const text = String(label || '').trim();
    const slash = text.indexOf('/');
    if (slash !== -1) {
      const slashBass = text.slice(slash + 1).trim();
      if (KEY_ROOTS[slashBass] !== undefined) return KEY_ROOTS[slashBass];
    }
    const root = chordRootName(text);
    return KEY_ROOTS[root] !== undefined ? KEY_ROOTS[root] : null;
  }

  function bassPitchClass(name) {
    const text = String(name || '');
    const match = text.match(/^([A-G](?:#|b)?)/);
    if (!match) return null;
    return KEY_ROOTS[match[1]] !== undefined ? KEY_ROOTS[match[1]] : null;
  }

  // ============================================================
  // 工程 JSON 导入：解析、校验与规范化（与“导出 JSON”对称）
  // ============================================================

  const DEFAULT_PROJECT_CHORDS = ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'];
  const DEFAULT_PROJECT_BASS = ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'E3'];

  function normalizeProjectKey(raw) {
    const parts = String(raw || '').trim().split(/\s+/);
    const root = KEY_ROOTS[parts[0]];
    const mode = (parts[1] || 'minor').toLowerCase();
    if (root === undefined || (mode !== 'major' && mode !== 'minor' && mode !== 'dorian')) return 'A minor';
    return PROJECT_NOTE_NAMES[root] + ' ' + mode;
  }

  function normalizeChordBassList(value, fallback, bars) {
    const total = Math.max(MIN_PROJECT_BARS, Math.min(MAX_PROJECT_BARS, Math.round(Number(bars) || 8)));
    const source = Array.isArray(value) ? value : [];
    const base = Array.isArray(fallback) && fallback.length ? fallback : [''];
    const out = [];
    for (let i = 0; i < total; i += 1) {
      const item = source[i];
      out.push(typeof item === 'string' && item.trim() ? item.trim().slice(0, 16) : base[i % base.length]);
    }
    return out;
  }

  function importProjectJson(text) {
    let raw;
    try {
      raw = JSON.parse(String(text || ''));
    } catch (err) {
      throw new Error('工程 JSON 解析失败：' + err.message);
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('不是有效的工程 JSON：顶层应为对象');
    }
    if (!raw.tracks || typeof raw.tracks !== 'object') {
      throw new Error('不是有效的工程 JSON：缺少 tracks');
    }
    const rawBars = Number(raw.bars);
    const importedBars = isFinite(rawBars)
      ? Math.max(MIN_PROJECT_BARS, Math.min(MAX_PROJECT_BARS, Math.round(rawBars)))
      : 8;
    const melody = [];
    const seen = {};
    const maxMelody = importedBars * 8;
    (Array.isArray(raw.tracks.melody) ? raw.tracks.melody : []).forEach(function (note) {
      if (!note || typeof note !== 'object') return;
      const bar = Number(note.bar);
      const step = Number(note.step);
      const pitch = Number(note.pitch);
      if (!isFinite(bar) || !isFinite(step) || !isFinite(pitch)) return;
      if (melody.length >= maxMelody) return;
      const b = Math.max(0, Math.min(importedBars - 1, Math.round(bar)));
      const s = Math.max(0, Math.min(7, Math.round(step)));
      const p = Math.max(36, Math.min(84, Math.round(pitch)));
      const len = Math.max(1, Math.min(8, Math.round(Number(note.len) || 1)));
      const key = b + ':' + s + ':' + p;
      if (seen[key]) return;
      seen[key] = true;
      const item = { bar: b, step: s, pitch: p };
      if (len > 1) item.len = len;
      melody.push(item);
    });
    melody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });

    const rawEffects = (raw.effects && typeof raw.effects === 'object') ? raw.effects : {};
    const rawTempo = Number(raw.tempo);
    const tempo = isFinite(rawTempo) && rawTempo > 0 ? Math.max(30, Math.min(240, Math.round(rawTempo))) : 72;
    const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 60) : '导入的工程';
    return ensureProjectDesign({
      title: title,
      bars: importedBars,
      tempo: tempo,
      key: normalizeProjectKey(raw.key),
      tracks: {
        melody: melody,
        chords: normalizeChordBassList(raw.tracks.chords, DEFAULT_PROJECT_CHORDS, importedBars),
        bass: normalizeChordBassList(raw.tracks.bass, DEFAULT_PROJECT_BASS, importedBars),
        drums: normalizeDrumsList(raw.tracks.drums, importedBars)
      },
      effects: {
        space: clampNumber(rawEffects.space, 0.1, 0.75, 0.34),
        density: Math.round(clampNumber(rawEffects.density, 1, 6, 2)),
        bassLevel: clampNumber(rawEffects.bassLevel, 0, 1, 0.5),
        pulse: Math.max(1, Math.min(4, Math.round(clampNumber(rawEffects.pulse, 1, 4, 1))))
      },
      sections: normalizeSections(raw.sections, importedBars),
      instruments: normalizeInstruments(raw.instruments),
      lyrics: raw.lyrics,
      mix: raw.mix,
      mastering: raw.mastering,
      audioTracks: raw.audioTracks,
      synthTracks: raw.synthTracks,
      source: raw.source === 'audio' ? 'audio' : 'json',
      formId: typeof raw.formId === 'string' ? raw.formId : undefined,
      formTitle: typeof raw.formTitle === 'string' ? raw.formTitle : undefined,
      versions: []
    });
  }

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  // 完成本课前的工程检查：工程还没开始写（<3 音）时不拦，已写旋律且有提醒时返回报告
  function projectCompletionWarning(project) {
    if (!project || !project.tracks || !Array.isArray(project.tracks.melody)) return null;
    if (project.tracks.melody.length < 3) return null;
    const report = analyzeProject(project);
    return report.level === 'warn' ? report : null;
  }

  function analyzeProject(project) {
    const melody = project.tracks.melody;
    const projectBars = Math.max(MIN_PROJECT_BARS, Math.round(Number(project.bars) || 8));
    const halfBar = Math.floor(projectBars / 2);
    const messages = [];
    const issues = [];
    let level = 'good';
    const keyName = project.key || 'A minor';

    if (melody.length < 3) {
      messages.push('先写 3 个音，让工程有一个可听的动机。');
      issues.push('tooFewNotes');
      level = 'warn';
    }
    if (melody.length > 24) {
      messages.push('音符有点满，试试删掉一半，留出空间。');
      issues.push('tooManyNotes');
      level = 'warn';
    }

    // 调性检查：音频转写旋律最容易出现“复音里跟错声部”导致的调外音
    const outOfScale = melody.filter(function (n) { return !isPitchInScale(n.pitch, keyName); });
    if (outOfScale.length) {
      const examples = outOfScale.slice(0, 3).map(function (n) {
        return noteNameFromMidi(n.pitch) + '（第 ' + (n.bar + 1) + ' 小节）';
      }).join('、');
      messages.push((project.source === 'audio' ? '音频转写旋律里' : '旋律里') + '有 ' +
        outOfScale.length + ' 个调外音（相对 ' + scaleDisplayLabel(keyName) + '）：' + examples + '；可以删掉/改成调内音，或保留作色彩音。');
      issues.push('outOfKey');
      level = 'warn';
    }

    const first = melody.filter(function (n) { return n.bar < halfBar; });
    const second = melody.filter(function (n) { return n.bar >= halfBar; });
    if (first.length && second.length) {
      const avg = function (list) {
        return list.reduce(function (sum, n) { return sum + n.pitch; }, 0) / list.length;
      };
      if (avg(second) - avg(first) > 3) {
        messages.push('旋律整体上行；如果想收住，可以试试下行。');
        issues.push('ascending');
        level = 'warn';
      }
    }

    // 音区与音域检查
    if (melody.length) {
      const pitches = melody.map(function (n) { return n.pitch; });
      const avgPitch = pitches.reduce(function (sum, p) { return sum + p; }, 0) / pitches.length;
      if (avgPitch < 55) {
        messages.push('旋律平均音高偏低（' + noteNameFromMidi(Math.round(avgPitch)) + '），容易和和弦/贝斯挤在低音区；可以试试升高一个八度或提高 4–8 个半音。');
        issues.push('lowRegister');
        level = 'warn';
      } else if (avgPitch > 76) {
        messages.push('旋律平均音高偏高（' + noteNameFromMidi(Math.round(avgPitch)) + '）；降一点会更松弛、更耐听。');
        issues.push('highRegister');
        level = 'warn';
      }
      const span = Math.max.apply(null, pitches) - Math.min.apply(null, pitches);
      if (melody.length >= 4 && span > 24) {
        messages.push('旋律音域跨度 ' + span + ' 个半音，有点大；可以在常用音区里收一收。');
        issues.push('wideRange');
        level = 'warn';
      }
    }

    // 小节分布与拥挤程度
    const barCounts = new Array(projectBars).fill(0);
    melody.forEach(function (n) {
      if (n.bar >= 0 && n.bar < projectBars) barCounts[n.bar] += 1;
    });
    const crowdedBars = [];
    barCounts.forEach(function (count, bar) {
      if (count >= 5) crowdedBars.push({ bar: bar, count: count });
    });
    if (crowdedBars.length) {
      const firstCrowded = crowdedBars[0];
      messages.push('第 ' + (firstCrowded.bar + 1) + ' 小节旋律太挤（' + firstCrowded.count +
        ' 个音）；试试删到 3–4 个音，留出呼吸。');
      issues.push('crowdedBar');
      level = 'warn';
    }
    const emptyBars = barCounts.filter(function (count) { return count === 0; }).length;
    const emptyThreshold = Math.max(2, Math.ceil(projectBars / 2));
    if (melody.length >= 6 && emptyBars >= emptyThreshold && (first.length === 0 || second.length === 0)) {
      messages.push('旋律集中在少数小节，有 ' + emptyBars + ' 小节没有旋律，听感容易断；可以把动机移到后半或补一两句。');
      issues.push('concentratedMelody');
      level = 'warn';
    }

    // 和弦变化与贝斯根音一致性
    const chordList = (project.tracks.chords || []).filter(Boolean);
    const uniqueChords = unique(chordList);
    if (chordList.length && uniqueChords.length <= 1) {
      messages.push('整段几乎只有 ' + uniqueChords[0] + ' 一个和弦，缺少推进；可以给第 5–8 小节换 1–2 个和弦。');
      issues.push('singleChord');
      level = 'warn';
    }
    let runChord = null;
    let runLen = 0;
    let longestRun = { chord: null, len: 0 };
    chordList.forEach(function (chord) {
      if (chord === runChord) runLen += 1;
      else {
        runChord = chord;
        runLen = 1;
      }
      if (runLen > longestRun.len) longestRun = { chord: chord, len: runLen };
    });
    if (chordList.length >= 6 && longestRun.len >= 5) {
      messages.push('和弦连续 ' + longestRun.len + ' 小节停在 ' + longestRun.chord + '；可以提前换和弦，让进行有推动力。');
      issues.push('chordStagnation');
      level = 'warn';
    }
    const bassList = project.tracks.bass || [];
    const bassMismatches = [];
    for (let bar = 0; bar < projectBars; bar += 1) {
      const chord = (project.tracks.chords || [])[bar];
      const bass = bassList[bar];
      if (!chord || !bass) continue;
      const chordPc = chordRootPitchClass(chord);
      const bassPc = bassPitchClass(bass);
      if (chordPc !== null && bassPc !== null && chordPc !== bassPc) {
        bassMismatches.push({ bar: bar, chord: chord, expected: bassForChord(chord), bass: bass });
      }
    }
    if (bassMismatches.length) {
      const firstMismatch = bassMismatches[0];
      messages.push('有 ' + bassMismatches.length + ' 小节贝斯与和弦根音不一致（第 ' + (firstMismatch.bar + 1) +
        ' 小节：和弦 ' + firstMismatch.chord + ' 建议 ' + firstMismatch.expected + '，现在是 ' + firstMismatch.bass +
        '）；可能听起来打架，除非是故意做转位。');
      issues.push('bassMismatch');
      level = 'warn';
    }

    const minor = chordList.filter(isMinorChordName).length;
    const major = chordList.length - minor;
    if (major > minor && chordList.length) {
      messages.push('大和弦偏多；想要更收，可以换 2 个小和弦。');
      issues.push('majorChordBias');
      level = 'warn';
    }

    if (!messages.length) {
      const observations = [];
      if (uniqueChords.length >= 2) observations.push('和弦有 ' + uniqueChords.length + ' 种变化');
      if (melody.length) {
        const pitches = melody.map(function (n) { return n.pitch; });
        observations.push('旋律音域 ' + noteNameFromMidi(Math.min.apply(null, pitches)) + '–' + noteNameFromMidi(Math.max.apply(null, pitches)));
      }
      if (first.length && second.length) {
        observations.push(second.length > first.length ? '后半比前半密' : second.length < first.length ? '后半更收' : '前后半密度均匀');
      }
      messages.push('工程有旋律、和声、低频；' + (observations.length ? observations.join('，') + '。' : '') +
        '下一步只改一个参数，听它怎么变。');
    }
    return { level: level, message: messages.join(' '), issues: issues };
  }

  // ============================================================
  // 点式微理论卡（由工程检查问题触发，1 分钟可读完）
  // ============================================================

  const MICRO_THEORIES = {
    tooFewNotes: {
      title: '先写 3 个音：什么是动机？',
      body: '动机 = 短小、可重复的音型。它不需要复杂，3 个音就能让人记住。',
      action: '在钢琴卷帘里点 3 个音，再在第 3 小节重复一次。'
    },
    tooManyNotes: {
      title: '留白：为什么少反而更有空间？',
      body: '每小节塞满音符会没有呼吸。留白让听众有时间记住动机。',
      action: '删掉一半音符，试着每小节只留 1–2 个重要音。'
    },
    outOfKey: {
      title: '调外音：删掉还是保留？',
      body: '调外音不一定是错。先判断它是故意做色彩，还是音频转写/手滑写错。',
      action: '点红点删掉，或点“把调外音移到调内”；如果故意保留，在创作说明里写清理由。'
    },
    ascending: {
      title: '旋律走向：上行还是收住？',
      body: '后半整体上行会把情绪推高；如果想收住或留一点遗憾，句尾可以往下落。',
      action: '把后半句尾最高的音降 2–3 度，再听一次。'
    },
    lowRegister: {
      title: '旋律和伴奏抢低音区',
      body: '低音区通常留给贝斯和和弦根音；旋律挤进去容易听起来混。',
      action: '把旋律整体提高 4–8 个半音或一个八度。'
    },
    highRegister: {
      title: '旋律太高会累',
      body: '一直待在高音区会缺少对比，听久了会疲劳；副歌抬升前主歌可以低一点。',
      action: '把全段或副歌降低 2–4 个半音试试。'
    },
    wideRange: {
      title: '音域跨度多大合适？',
      body: '跨度太大会让旋律像东跳西跳，听众较难跟住；先在一个舒服的音区里说话。',
      action: '把最高或最低的几个音往中间收 2–4 个半音。'
    },
    crowdedBar: {
      title: '一小节放几个音？',
      body: '一小节 3–4 个音通常最容易听懂；更多音符需要更强的节奏理由。',
      action: '删到 3–4 个音，把多出来的音移到下一小节。'
    },
    concentratedMelody: {
      title: '旋律要分布到前后半吗？',
      body: '8 小节也需要进入、停留、离开；全挤在前两小节会让后面空掉。',
      action: '把第 1 小节的动机复制到第 5 小节，试着重复。'
    },
    singleChord: {
      title: '只用一个和弦会怎样？',
      body: '一个和弦可以营造静态氛围，但如果一直不换，音乐很难有推进。',
      action: '在编辑器下方“套用常见进行”里试 1645 或 4536251。'
    },
    chordStagnation: {
      title: '和弦为什么会停住？',
      body: '同一个和弦连续太久，耳朵会失去方向感。提前换和弦能制造推动。',
      action: '在连续和弦的第 3–4 小节提前换一次，或套用常见进行。'
    },
    bassMismatch: {
      title: '贝斯为什么要跟和弦根音？',
      body: '根音是和弦的地基。贝斯转位/换低音可以制造张力，但如果不是故意的，会听起来打架。',
      action: '用编辑器下方贝斯下拉框改成建议根音；如果是故意转位，写进创作说明。'
    },
    majorChordBias: {
      title: '大和弦偏多怎么办？',
      body: '大和弦明亮开阔，小和弦暗色内收。全是明亮和弦会让“收住/温柔”变难。',
      action: '挑 2 个小节换成小和弦，或试 6415 模板。'
    }
  };

  function microTheoriesForProject(project) {
    const report = analyzeProject(project);
    const seen = {};
    const list = [];
    (report.issues || []).forEach(function (id) {
      if (seen[id] || !MICRO_THEORIES[id]) return;
      seen[id] = true;
      list.push(Object.assign({ id: id }, MICRO_THEORIES[id]));
    });
    return list;
  }

  // 事件日志汇总（过程指标用）
  function summarizeEvents(events) {
    const list = Array.isArray(events) ? events : [];
    const counts = {};
    list.forEach(function (event) {
      if (event && event.name) counts[event.name] = (counts[event.name] || 0) + 1;
    });
    return {
      total: list.length,
      counts: counts,
      recent: list.slice(-10).reverse()
    };
  }

  root.DEMO = {
    TECHNIQUES: TECHNIQUES,
    INTENTS: INTENTS,
    FRAGMENTS: FRAGMENTS,
    LESSONS: LESSONS,
    classify: classify,
    buildRoute: buildRoute,
    adjustRoute: adjustRoute,
    lessonIdsForIntent: lessonIdsForIntent,
    TECHNIQUE_LESSONS: TECHNIQUE_LESSONS,
    PROGRESSION_TEMPLATES: PROGRESSION_TEMPLATES,
    applyProgressionTemplate: applyProgressionTemplate,
    axesForTechniques: axesForTechniques,
    AXIS_KEYS: AXIS_KEYS,
    createProject: createProject,
    syncProjectWithRoute: syncProjectWithRoute,
    applyMotif: applyMotif,
    applyParams: applyParams,
    projectToLoopConfig: projectToLoopConfig,
    projectBarConfig: projectBarConfig,
    projectSectionConfig: projectSectionConfig,
    projectToMidiProject: projectToMidiProject,
    INSTRUMENT_OPTIONS: INSTRUMENT_OPTIONS,
    DRUM_PATTERNS: DRUM_PATTERNS,
    DRUM_PATTERN_IDS: DRUM_PATTERN_IDS,
    instrumentLabel: instrumentLabel,
    drumPatternLabel: drumPatternLabel,
    drumPatternShort: drumPatternShort,
    normalizeInstruments: normalizeInstruments,
    normalizeSections: normalizeSections,
    ensureProjectDesign: ensureProjectDesign,
    sectionAtBar: sectionAtBar,
    setProjectSectionName: setProjectSectionName,
    setProjectSectionBars: setProjectSectionBars,
    addProjectSection: addProjectSection,
    removeProjectSection: removeProjectSection,
    duplicateProjectSection: duplicateProjectSection,
    reorderProjectSections: reorderProjectSections,
    moveProjectSection: moveProjectSection,
    setProjectInstrument: setProjectInstrument,
    setProjectDrumsAll: setProjectDrumsAll,
    setProjectDrumBar: setProjectDrumBar,
    setProjectTrackMix: setProjectTrackMix,
    setProjectSectionTrack: setProjectSectionTrack,
    projectBarTracks: projectBarTracks,
    addProjectAudioTrack: addProjectAudioTrack,
    updateProjectAudioTrack: updateProjectAudioTrack,
    removeProjectAudioTrack: removeProjectAudioTrack,
    addProjectSynthTrack: addProjectSynthTrack,
    updateProjectSynthTrack: updateProjectSynthTrack,
    removeProjectSynthTrack: removeProjectSynthTrack,
    synthLayersForRange: synthLayersForRange,
    setProjectMasterGain: setProjectMasterGain,
    applyTranscriptionDraft: applyTranscriptionDraft,
    setProjectTempo: setProjectTempo,
    setProjectKey: setProjectKey,
    setProjectMastering: setProjectMastering,
    MIN_PROJECT_BARS: MIN_PROJECT_BARS,
    MAX_PROJECT_BARS: MAX_PROJECT_BARS,
    setProjectBars: setProjectBars,
    applySongForm: applySongForm,
    analyzeProject: analyzeProject,
    scalePitchClasses: scalePitchClasses,
    isPitchInScale: isPitchInScale,
    nearestScalePitch: nearestScalePitch,
    noteNameFromMidi: noteNameFromMidi,
    scaleDisplayLabel: scaleDisplayLabel,
    snapProjectToScale: snapProjectToScale,
    toggleProjectNote: toggleProjectNote,
    clearProjectBar: clearProjectBar,
    bassForChord: bassForChord,
    setProjectChord: setProjectChord,
    setProjectBass: setProjectBass,
    compareProjects: compareProjects,
    applyProjectSnapshot: applyProjectSnapshot,
    importProjectJson: importProjectJson,
    projectCompletionWarning: projectCompletionWarning,
    MICRO_THEORIES: MICRO_THEORIES,
    microTheoriesForProject: microTheoriesForProject,
    summarizeEvents: summarizeEvents
  };
})(window);
