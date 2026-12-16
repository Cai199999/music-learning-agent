/*
 * 凌晨回家 · 表达原型核心逻辑
 * ------------------------------------------------------------
 * 这里只放“可测试”的纯逻辑：意图 → 课程、草稿 → 诊断、建议 → ghost、导出 MIDI。
 * 不依赖 DOM，也不调用任何 AI 音频模型。
 *
 * 浏览器：window.MusicLogic
 * Node：  require('./logic.js')
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MusicLogic = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ============================================================
  // 1. 音乐基础数据
  // ============================================================

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // 音阶：notes 是 pitch class（0–11），用于判断“是否在调内”
  const SCALES = {
    'A minor': {
      label: 'A 小调',
      notes: [9, 11, 0, 2, 4, 5, 7],
      color: '夜色、内收'
    },
    'C major': {
      label: 'C 大调',
      notes: [0, 2, 4, 5, 7, 9, 11],
      color: '明亮、开放'
    },
    'D dorian': {
      label: 'D 多利亚',
      notes: [2, 4, 5, 7, 9, 11, 0],
      color: '冷静、带一点希望'
    },
    'E minor': {
      label: 'E 小调',
      notes: [4, 6, 7, 9, 11, 0, 2],
      color: '沉、紧'
    }
  };

  // 补齐 12 个音的大调 / 小调音阶，供真实音频分析识别任意调性时使用
  const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
  const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];
  NOTE_NAMES.forEach(function (name, root) {
    const majorKey = name + ' major';
    if (!SCALES[majorKey]) {
      SCALES[majorKey] = {
        label: name + ' 大调',
        notes: MAJOR_STEPS.map(function (step) { return (root + step) % 12; }),
        color: '明亮 / 开放'
      };
    }
    const minorKey = name + ' minor';
    if (!SCALES[minorKey]) {
      SCALES[minorKey] = {
        label: name + ' 小调',
        notes: MINOR_STEPS.map(function (step) { return (root + step) % 12; }),
        color: '暗色 / 内收'
      };
    }
  });

  // 和弦：root 是 MIDI 音高，intervals 是半音结构
  const CHORDS = {
    Am: { label: 'Am', root: 57, intervals: [0, 3, 7], quality: 'minor' },
    F: { label: 'F', root: 53, intervals: [0, 4, 7], quality: 'major' },
    C: { label: 'C', root: 48, intervals: [0, 4, 7], quality: 'major' },
    G: { label: 'G', root: 43, intervals: [0, 4, 7], quality: 'major' },
    Dm: { label: 'Dm', root: 50, intervals: [0, 3, 7], quality: 'minor' },
    Em: { label: 'Em', root: 52, intervals: [0, 3, 7], quality: 'minor' },
    E: { label: 'E', root: 52, intervals: [0, 4, 7], quality: 'major' },
    A: { label: 'A', root: 57, intervals: [0, 4, 7], quality: 'major' }
  };

  // 补齐 12 个根音的大三和弦 / 小三和弦（命名与音频分析输出一致，含 Eb/Ab/Bb 等降号）
  [
    ['C', 0], ['C#', 1], ['D', 2], ['Eb', 3], ['E', 4], ['F', 5],
    ['F#', 6], ['G', 7], ['Ab', 8], ['A', 9], ['Bb', 10], ['B', 11]
  ].forEach(function (pair) {
    const rootName = pair[0];
    const pc = pair[1];
    if (!CHORDS[rootName]) {
      CHORDS[rootName] = { label: rootName, root: 48 + pc, intervals: [0, 4, 7], quality: 'major' };
    }
    const minorLabel = rootName + 'm';
    if (!CHORDS[minorLabel]) {
      CHORDS[minorLabel] = { label: minorLabel, root: 48 + pc, intervals: [0, 3, 7], quality: 'minor' };
    }
  });

  // 七和弦：12 个根音 × maj7 / m7 / 属七；quality 仍归入 major/minor 家族，兼容既有检查逻辑
  const SEVENTH_CHORD_DEFS = [
    { suffix: 'maj7', intervals: [0, 4, 7, 11], quality: 'major' },
    { suffix: 'm7', intervals: [0, 3, 7, 10], quality: 'minor' },
    { suffix: '7', intervals: [0, 4, 7, 10], quality: 'major' }
  ];
  [
    ['C', 0], ['C#', 1], ['D', 2], ['Eb', 3], ['E', 4], ['F', 5],
    ['F#', 6], ['G', 7], ['Ab', 8], ['A', 9], ['Bb', 10], ['B', 11]
  ].forEach(function (pair) {
    const rootName = pair[0];
    const pc = pair[1];
    SEVENTH_CHORD_DEFS.forEach(function (def) {
      const label = rootName + def.suffix;
      if (!CHORDS[label]) {
        CHORDS[label] = {
          label: label,
          root: 48 + pc,
          intervals: def.intervals.slice(),
          quality: def.quality,
          seventh: true
        };
      }
    });
  });

  // 常用转位（斜杠和弦）：和弦本体与三和弦一致，贝斯/低音走斜杠后的音
  [
    ['C/E', 'C', 'E'], ['C/G', 'C', 'G'],
    ['F/A', 'F', 'A'], ['F/C', 'F', 'C'],
    ['G/B', 'G', 'B'], ['G/D', 'G', 'D'],
    ['Am/C', 'Am', 'C'], ['Am/E', 'Am', 'E'],
    ['Dm/F', 'Dm', 'F'], ['Em/G', 'Em', 'G']
  ].forEach(function (item) {
    const base = CHORDS[item[1]];
    if (!base || CHORDS[item[0]]) return;
    CHORDS[item[0]] = {
      label: item[0],
      root: base.root,
      intervals: base.intervals.slice(),
      quality: base.quality,
      slashBass: item[2]
    };
  });

  // 贝斯音高（用八度写清楚，避免“根音”含糊）
  const BASS_NOTES = {
    A2: 45,
    B2: 47,
    C3: 48,
    D3: 50,
    E3: 52,
    F2: 41,
    G2: 43,
    A3: 57,
    'C#3': 49,
    'Eb3': 51,
    'F#2': 42,
    'Ab2': 44,
    'Bb2': 46,
    // 升号别名，方便其他模块传入
    'D#3': 51,
    'G#2': 44,
    'A#2': 46
  };

  const TOTAL_BARS = 8;
  const STEPS_PER_BAR = 8; // 八分音符网格，够表达“慢”和“留白”
  const TOTAL_STEPS = TOTAL_BARS * STEPS_PER_BAR;

  // 拍号 → 每小节拍数、拍单位、八分音符网格数（供 MIDI 导出/导入与教学资产使用）
  // 工程主网格仍以 4/4 的 8 格为准；3/4 与 6/8 各为 6 个八分格，用于教学片段与 MIDI 回环。
  const METERS = {
    '4/4': { label: '4/4', beats: 4, beatUnit: 4, stepsPerBar: 8 },
    '3/4': { label: '3/4', beats: 3, beatUnit: 4, stepsPerBar: 6 },
    '6/8': { label: '6/8', beats: 6, beatUnit: 8, stepsPerBar: 6 }
  };

  // MIDI 鼓组：channel 9（GM 打击乐），step 为八分网格（每小节最多 8 步）
  const DRUM_MIDI_PATTERNS = {
    basic: { kick: [0, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
    halfTime: { kick: [0], snare: [4], hat: [0, 2, 4, 6] },
    fourOnFloor: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
    fill: { kick: [0], snare: [2, 4, 5, 6, 7], hat: [0, 1, 2, 3] },
    syncopated: { kick: [0, 3, 6], snare: [2, 5], hat: [0, 1, 2, 3, 4, 5, 6, 7] }
  };
  const DRUM_MIDI_NOTES = { kick: 36, snare: 38, hat: 42 };
  const DRUM_MIDI_VELOCITY = { kick: 100, snare: 92, hat: 56 };

  function parseMeter(input) {
    if (input && typeof input === 'object' && input.beats && input.beatUnit) {
      const label = input.label || (input.beats + '/' + input.beatUnit);
      return {
        label: label,
        beats: Number(input.beats),
        beatUnit: Number(input.beatUnit),
        stepsPerBar: Math.max(1, Math.round(Number(input.stepsPerBar) || (Number(input.beats) * 8 / Number(input.beatUnit))))
      };
    }
    const text = String(input || '4/4').trim();
    if (METERS[text]) return Object.assign({}, METERS[text]);
    const match = /^(\d+)\s*\/\s*(\d+)$/.exec(text);
    if (match) {
      const beats = Number(match[1]);
      const beatUnit = Number(match[2]);
      if (beats > 0 && beatUnit > 0 && (beatUnit & (beatUnit - 1)) === 0) {
        return {
          label: beats + '/' + beatUnit,
          beats: beats,
          beatUnit: beatUnit,
          stepsPerBar: Math.max(1, Math.round(beats * 8 / beatUnit))
        };
      }
    }
    return Object.assign({}, METERS['4/4']);
  }

  // ============================================================
  // 2. 工具函数
  // ============================================================

  function midiToName(midi) {
    const n = Math.round(midi);
    return NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  }

  function isInScale(midi, scaleKey) {
    const scale = SCALES[scaleKey] || SCALES['A minor'];
    return scale.notes.indexOf(((midi % 12) + 12) % 12) !== -1;
  }

  function nearestScalePitch(midi, scaleKey) {
    const scale = SCALES[scaleKey] || SCALES['A minor'];
    for (let d = 0; d <= 6; d += 1) {
      if (scale.notes.indexOf(((midi - d) % 12 + 12) % 12) !== -1) return midi - d;
      if (scale.notes.indexOf(((midi + d) % 12 + 12) % 12) !== -1) return midi + d;
    }
    return midi;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function average(nums) {
    if (!nums.length) return 0;
    return nums.reduce(function (sum, n) { return sum + n; }, 0) / nums.length;
  }

  function uniq(arr) {
    return arr.filter(function (v, i) { return arr.indexOf(v) === i; });
  }

  // ============================================================
  // 3. 默认草稿
  // ============================================================

  function createDefaultProject() {
    // 不交白卷：先给 3 个音，用户改它们，比面对空网格容易。
    return {
      tempo: 72,
      scale: 'A minor',
      melody: [
        { bar: 0, step: 0, pitch: 69 }, // A4
        { bar: 0, step: 4, pitch: 67 }, // G4
        { bar: 1, step: 2, pitch: 64 }  // E4
      ],
      chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Am'],
      bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'A2']
    };
  }

  // 课程示例：预置素材，不是 AI 生成，也不是用户作品。
  const COURSE_EXAMPLE = {
    title: '课程示例 · 凌晨回家',
    tempo: 68,
    scale: 'A minor',
    melody: [
      { bar: 0, step: 0, pitch: 69 },
      { bar: 0, step: 4, pitch: 72 },
      { bar: 1, step: 2, pitch: 71 },
      { bar: 2, step: 0, pitch: 67 },
      { bar: 2, step: 6, pitch: 69 },
      { bar: 3, step: 4, pitch: 64 },
      { bar: 4, step: 0, pitch: 69 },
      { bar: 4, step: 4, pitch: 72 },
      { bar: 5, step: 2, pitch: 71 },
      { bar: 6, step: 0, pitch: 67 },
      { bar: 6, step: 4, pitch: 65 },
      { bar: 7, step: 0, pitch: 64 }
    ],
    chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Am'],
    bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'A2']
  };

  // ============================================================
  // 4. 意图 → 课程
  // ============================================================

  // 每节课是一块“表达工具”，不是一章理论。
  const LESSONS = {
    space: {
      id: 'space',
      title: '让空间说话',
      focus: 'space',
      focusLabel: '留白 / 音区',
      goal: '用留白和低音区表达“空”',
      duration: '4 分钟',
      exercise: '只留 3 个音；把速度降到 70 以下；听空出来的部分。',
      listenFor: '你听到的是空，还是冷？',
      steps: ['先听 30 秒课程示例', '删到每小节不超过 2 个音', '听留白有没有变大']
    },
    low: {
      id: 'low',
      title: '让重量落下来',
      focus: 'register',
      focusLabel: '低音区',
      goal: '把旋律和贝斯放到低音区',
      duration: '4 分钟',
      exercise: '把旋律整体降 5 度；贝斯每小节只留一个根音。',
      listenFor: '重量落下来了，还是只是变闷了？',
      steps: ['听一遍自己的版本', '把旋律降 5 度', '只留一个贝斯根音']
    },
    breath: {
      id: 'breath',
      title: '让呼吸变慢',
      focus: 'tempo',
      focusLabel: '速度 / 长音',
      goal: '用慢速和长音表达平静',
      duration: '3 分钟',
      exercise: '速度降到 64；每个音至少持续两拍。',
      listenFor: '呼吸变慢了吗？',
      steps: ['速度降到 64', '把短音改成长音', '听句子有没有呼吸']
    },
    pulse: {
      id: 'pulse',
      title: '让低频持续',
      focus: 'bass',
      focusLabel: '低频 / 持续',
      goal: '用持续低音制造不安',
      duration: '4 分钟',
      exercise: '每小节加一个低音持续音；不要填满高音。',
      listenFor: '是不安，还是只是低音很响？',
      steps: ['选一个低音', '让它持续整小节', '高音留白']
    },
    motif: {
      id: 'motif',
      title: '让旋律像走路',
      focus: 'motif',
      focusLabel: '动机 / 重复',
      goal: '用 3 音动机和重复表达脚步',
      duration: '4 分钟',
      exercise: '写一个 3 音动机，重复 3 次；第二次只改一个音。',
      listenFor: '像不像脚步声？',
      steps: ['写 3 个音', '在第 2、4 小节重复', '只改一个音']
    },
    repeat: {
      id: 'repeat',
      title: '让重复安定',
      focus: 'motif',
      focusLabel: '重复 / 稳定',
      goal: '用重复建立安全感',
      duration: '3 分钟',
      exercise: '同一动机出现 4 次；每次只改变音色或力度。',
      listenFor: '重复是安定，还是无聊？',
      steps: ['选 3 个音', '重复 4 次', '只改音色或力度']
    },
    lift: {
      id: 'lift',
      title: '让旋律抬起',
      focus: 'contour',
      focusLabel: '上行 / 明亮',
      goal: '用上行和明亮音色表达希望',
      duration: '4 分钟',
      exercise: '把第 3 小节的旋律整体升高 3 度；加入一个高八度。',
      listenFor: '是希望，还是用力过猛？',
      steps: ['找到第 3 小节', '整体升高 3 度', '加一个高八度']
    },
    sync: {
      id: 'sync',
      title: '让节奏不安',
      focus: 'rhythm',
      focusLabel: '切分 / 错位',
      goal: '用切分和错位制造紧张',
      duration: '4 分钟',
      exercise: '把第 2、4 拍的音往后挪半拍；保持底鼓不变。',
      listenFor: '是紧张，还是只是不准？',
      steps: ['找到第 2、4 拍', '往后挪半拍', '保持底鼓稳定']
    },
    minor: {
      id: 'minor',
      title: '让和声变暗',
      focus: 'harmony',
      focusLabel: '小和弦 / 夜色',
      goal: '用小和弦和未解决结尾表达夜色',
      duration: '4 分钟',
      exercise: '把 2 个和弦换成 Am 或 Dm；最后一个和弦停在 Am，不解决。',
      listenFor: '夜色出来了吗？',
      steps: ['选 2 个和弦', '换成 Am 或 Dm', '最后一个不解决']
    },
    tense: {
      id: 'tense',
      title: '让和声绷紧',
      focus: 'harmony',
      focusLabel: '不协和 / 未解决',
      goal: '用不协和音程和未解决结尾制造紧张',
      duration: '4 分钟',
      exercise: '在最后一个和弦上加一个二度音；不要让结尾回到主和弦。',
      listenFor: '是绷紧，还是只是难听？',
      steps: ['找到最后一个和弦', '加一个二度音', '不要解决']
    },
    stable: {
      id: 'stable',
      title: '让和声稳定',
      focus: 'harmony',
      focusLabel: '稳定 / 开放',
      goal: '用稳定进行和开放排列表达安定',
      duration: '3 分钟',
      exercise: '把和弦换成 Am–F–C–G；每个和弦保持两小节。',
      listenFor: '安定，还是停滞？',
      steps: ['选 4 个和弦', '每个保持两小节', '听低音是否稳']
    },
    open: {
      id: 'open',
      title: '让结尾打开',
      focus: 'harmony',
      focusLabel: '打开 / 释然',
      goal: '用上行、大调和开放结尾表达释然',
      duration: '4 分钟',
      exercise: '最后两小节换成 C 大调和弦；旋律向上解决。',
      listenFor: '是松开，还是突然变甜？',
      steps: ['最后两小节换 C', '旋律向上', '留一点空间']
    }
  };

  // 情绪 → 三节课的配方
  const TONE_RULES = {
    孤独: { lesson1: 'space', lesson2: 'motif', lesson3: 'minor', why: '先把空间拉大，再让脚步重复，最后让和声变暗。' },
    疲惫: { lesson1: 'low', lesson2: 'motif', lesson3: 'minor', why: '先让重量落下来，再让动作变慢，最后把和声收住。' },
    平静: { lesson1: 'breath', lesson2: 'repeat', lesson3: 'stable', why: '先让呼吸变慢，再让重复安定，最后让和声稳定。' },
    释然: { lesson1: 'space', lesson2: 'lift', lesson3: 'open', why: '先让空间打开，再让旋律抬起，最后让结尾松开。' },
    紧张: { lesson1: 'pulse', lesson2: 'sync', lesson3: 'tense', why: '先让低频持续，再让节奏错位，最后让和声绷紧。' },
    怀念: { lesson1: 'space', lesson2: 'repeat', lesson3: 'minor', why: '先让留白变多，再让动机重复，最后把和声带回过去。' }
  };

  function normalizeIntent(intent) {
    const safe = intent || {};
    const feelings = Array.isArray(safe.feelings) && safe.feelings.length ? safe.feelings : ['孤独'];
    return {
      scene: String(safe.scene || '凌晨回家').trim() || '凌晨回家',
      feelings: feelings,
      listener: String(safe.listener || '自己').trim() || '自己',
      message: String(safe.message || '').trim()
    };
  }

  function generateCourse(intent) {
    const safe = normalizeIntent(intent);
    const primary = safe.feelings[0];
    const rule = TONE_RULES[primary] || TONE_RULES['孤独'];
    const lessons = [LESSONS[rule.lesson1], LESSONS[rule.lesson2], LESSONS[rule.lesson3]]
      .filter(Boolean)
      .map(function (lesson, index) {
        return Object.assign({}, lesson, { order: index + 1 });
      });

    const feelText = safe.feelings.join('、');
    const messageText = safe.message ? '你写下了“' + safe.message + '”。' : '';
    return {
      title: safe.scene + ' · 3 节表达课',
      intentSummary: '你选了“' + feelText + '”，想让“' + safe.listener + '”听到。' + messageText,
      why: '这不是先学完乐理再创作。' + rule.why + ' 每一步都回到你的 8 小节草稿。',
      lessons: lessons
    };
  }

  // ============================================================
  // 5. 草稿 → 诊断
  // ============================================================

  function analyzeProject(project, intent, activeLessonId) {
    const safeProject = project || createDefaultProject();
    const safeIntent = normalizeIntent(intent);
    const melody = Array.isArray(safeProject.melody) ? safeProject.melody : [];
    const chords = Array.isArray(safeProject.chords) ? safeProject.chords : [];
    const scaleKey = safeProject.scale || 'A minor';
    const scale = SCALES[scaleKey] || SCALES['A minor'];

    const notesPerBar = new Array(TOTAL_BARS).fill(0);
    melody.forEach(function (n) {
      if (n.bar >= 0 && n.bar < TOTAL_BARS) notesPerBar[n.bar] += 1;
    });

    const emptyRatio = 1 - melody.length / TOTAL_STEPS;
    const avgPitch = average(melody.map(function (n) { return n.pitch; }));
    const firstHalf = melody.filter(function (n) { return n.bar < 4; });
    const secondHalf = melody.filter(function (n) { return n.bar >= 4; });
    const hasBothHalves = firstHalf.length > 0 && secondHalf.length > 0;
    const delta = hasBothHalves
      ? average(secondHalf.map(function (n) { return n.pitch; })) - average(firstHalf.map(function (n) { return n.pitch; }))
      : 0;
    const contour = hasBothHalves ? (delta > 2 ? '上行' : delta < -2 ? '下行' : '平缓') : '素材不足';
    const outOfScale = melody.filter(function (n) { return !isInScale(n.pitch, scaleKey); });
    const chordList = chords.filter(Boolean);
    const minorCount = chordList.filter(function (c) { return CHORDS[c] && CHORDS[c].quality === 'minor'; }).length;
    const majorCount = chordList.filter(function (c) { return CHORDS[c] && CHORDS[c].quality === 'major'; }).length;
    const offbeat = melody.filter(function (n) { return n.step % 2 === 1; }).length;
    const syncopation = melody.length ? offbeat / melody.length : 0;
    const uniquePitchClasses = uniq(melody.map(function (n) { return ((n.pitch % 12) + 12) % 12; })).length;
    const repetition = melody.length ? 1 - uniquePitchClasses / melody.length : 0;

    const stats = {
      noteCount: melody.length,
      notesPerBar: notesPerBar,
      emptyRatio: emptyRatio,
      avgPitch: avgPitch,
      avgPitchName: melody.length ? midiToName(avgPitch) : '—',
      contour: contour,
      delta: delta,
      scaleLabel: scale.label,
      scaleColor: scale.color,
      outOfScaleCount: outOfScale.length,
      minorCount: minorCount,
      majorCount: majorCount,
      syncopation: syncopation,
      repetition: repetition
    };

    if (melody.length < 3) {
      return {
        empty: true,
        stats: stats,
        issues: [],
        topIssue: null,
        microLesson: {
          title: '先写 3 个音',
          duration: '2 分钟',
          body: '不用先想完整旋律。选 3 个音，放在第 1 小节；好听不好听都行。写完再点诊断。',
          action: '写 3 个音'
        },
        suggestion: buildSuggestion(safeProject, null, activeLessonId),
        summary: '素材还不够。先写 3 个音，再让我听。'
      };
    }

    const issues = [];
    const feels = safeIntent.feelings;

    if (emptyRatio < 0.55) {
      const busiest = notesPerBar.indexOf(Math.max.apply(null, notesPerBar));
      issues.push({
        id: 'too-dense',
        title: '有点满',
        observation: '音符把空间填得太满，听众没有地方“走进去”。',
        evidence: melody.length + ' 个音符 / ' + TOTAL_STEPS + ' 个格子，留白只占 ' + Math.round(emptyRatio * 100) + '%。',
        severity: feels.indexOf('紧张') !== -1 ? 2 : 3,
        lessonId: 'space',
        highlightBars: [Math.max(0, busiest - 1), busiest]
      });
    }

    if (avgPitch > 68.5) {
      issues.push({
        id: 'too-high',
        title: '音区偏高',
        observation: '旋律一直在中高音区，听起来更亮、更飘，不容易落地。',
        evidence: '平均音高 ' + midiToName(avgPitch) + '。',
        severity: 2,
        lessonId: 'register',
        highlightBars: rangeBars(0, 7)
      });
    }

    if (contour === '上行' && delta > 3) {
      issues.push({
        id: 'ascending',
        title: '旋律一直往上',
        observation: '旋律整体上行。它更像希望、追问或辩解，不太像“走回家”。',
        evidence: '后半段平均音高比前半段高 ' + delta.toFixed(1) + ' 个半音。',
        severity: 3,
        lessonId: 'contour',
        highlightBars: rangeBars(4, 7)
      });
    }

    if (majorCount > minorCount && chordList.length >= 4 && (feels.indexOf('孤独') !== -1 || feels.indexOf('疲惫') !== -1 || feels.indexOf('怀念') !== -1 || feels.indexOf('紧张') !== -1)) {
      issues.push({
        id: 'too-bright',
        title: '和声偏亮',
        observation: '大和弦比小和弦多，整体颜色偏亮，和“凌晨”的冷不太一致。',
        evidence: majorCount + ' 个大和弦 vs ' + minorCount + ' 个小和弦。',
        severity: 3,
        lessonId: 'harmony',
        highlightBars: barsWithMajorChords(chords)
      });
    }

    if (melody.length >= 4 && outOfScale.length / melody.length > 0.2) {
      issues.push({
        id: 'out-of-scale',
        title: '有音出调',
        observation: '有几个音不在当前调里。它可能是故意的颜色，也可能是手滑。',
        evidence: outOfScale.length + ' / ' + melody.length + ' 个音不在 ' + scale.label + '。',
        severity: 2,
        lessonId: 'harmony',
        highlightBars: uniq(outOfScale.map(function (n) { return n.bar; }))
      });
    }

    if (melody.length >= 6 && syncopation < 0.15) {
      issues.push({
        id: 'too-square',
        title: '节奏太方正',
        observation: '音符大多落在正拍上，走路感不足，听起来更像站着。',
        evidence: '只有 ' + Math.round(syncopation * 100) + '% 的音在反拍。',
        severity: feels.indexOf('紧张') !== -1 ? 3 : 2,
        lessonId: 'rhythm',
        highlightBars: [1, 3, 5, 7]
      });
    }

    if (melody.length >= 8 && repetition < 0.2) {
      issues.push({
        id: 'no-motif',
        title: '动机不够清楚',
        observation: '音高变化很多，但没有一个反复出现的“记忆点”。',
        evidence: melody.length + ' 个音里有 ' + uniquePitchClasses + ' 个不同音高。',
        severity: 2,
        lessonId: 'motif',
        highlightBars: [0, 1, 4, 5]
      });
    }

    if (melody.length < 6) {
      issues.push({
        id: 'too-sparse',
        title: '素材还少',
        observation: '现在的音可以是一个动机，但还不足以判断整段。先再写 2–3 个音。',
        evidence: '当前只有 ' + melody.length + ' 个音符。',
        severity: 1,
        lessonId: 'motif',
        highlightBars: [0, 1, 2]
      });
    }

    // 按“当前课程 + 意图”排序，先讲最相关的一个
    issues.forEach(function (issue) {
      issue.score = issue.severity;
      if (activeLessonId && issue.lessonId === activeLessonId) issue.score += 6;
      if (feels.indexOf('孤独') !== -1 && ['too-dense', 'too-high', 'too-bright'].indexOf(issue.id) !== -1) issue.score += 2;
      if (feels.indexOf('紧张') !== -1 && ['too-square', 'too-bright'].indexOf(issue.id) !== -1) issue.score += 2;
    });
    issues.sort(function (a, b) { return b.score - a.score; });

    const topIssue = issues[0] || null;
    const microLesson = topIssue ? MICRO_LESSONS[topIssue.id] : {
      title: '方向对了',
      duration: '2 分钟',
      body: '空间、音区、和声都在支撑你的意图。下一步只改一个参数，听它怎么变。',
      action: '做一个小实验'
    };

    return {
      empty: false,
      stats: stats,
      issues: issues,
      topIssue: topIssue,
      microLesson: microLesson,
      suggestion: buildSuggestion(safeProject, topIssue, activeLessonId),
      summary: topIssue
        ? '我先只指出一个最关键的：' + topIssue.observation
        : '方向对了。下一步可以只改一个参数，听它怎么变。'
    };
  }

  function rangeBars(start, end) {
    const bars = [];
    for (let i = start; i <= end; i += 1) bars.push(i);
    return bars;
  }

  function barsWithMajorChords(chords) {
    const bars = [];
    chords.forEach(function (c, i) {
      if (CHORDS[c] && CHORDS[c].quality === 'major') bars.push(i);
    });
    return bars.length ? bars : [0];
  }

  // ============================================================
  // 6. 微课 + ghost 建议
  // ============================================================

  const MICRO_LESSONS = {
    'too-dense': {
      title: '留白实验',
      duration: '3 分钟',
      body: '把高亮小节的音符删到每小节 2 个。先不要加新音，听空出来的部分。',
      action: '减音符'
    },
    'too-high': {
      title: '低音区实验',
      duration: '3 分钟',
      body: '把整段旋律降 5 度。听重量有没有落下来，而不是只变闷。',
      action: '降 5 度'
    },
    ascending: {
      title: '下行实验',
      duration: '3 分钟',
      body: '把第 5–8 小节最高的音降 2–3 度。听语气有没有变软。',
      action: '降 2 度'
    },
    'too-bright': {
      title: '变暗实验',
      duration: '4 分钟',
      body: '把 2 个大和弦换成 Am 或 Dm；最后一个和弦停在 Am，不解决。',
      action: '换小和弦'
    },
    'out-of-scale': {
      title: '调内实验',
      duration: '3 分钟',
      body: '把出调的音移到最近的调内音。听紧张感是消失，还是保留。',
      action: '移回调内'
    },
    'too-square': {
      title: '走路实验',
      duration: '3 分钟',
      body: '把第 2、4 拍的音往后挪半拍。保持底鼓不变，听有没有脚步感。',
      action: '挪半拍'
    },
    'no-motif': {
      title: '重复实验',
      duration: '4 分钟',
      body: '选 3 个音作为动机，在第 3、5、7 小节重复；每次只改一个音。',
      action: '重复动机'
    },
    'too-sparse': {
      title: '动机实验',
      duration: '3 分钟',
      body: '把现有的 3 个音当作动机，在第 2、4 小节重复；再听它像不像脚步。',
      action: '重复动机'
    }
  };

  /**
   * 生成“只读建议”。ghostNotes 不会写进 project；
   * 用户必须在界面里点击，才会变成自己的音符。
   */
  function buildSuggestion(project, issue, activeLessonId) {
    const safeProject = project || createDefaultProject();
    const melody = safeProject.melody || [];
    const suggestion = {
      ghostNotes: [],
      highlightBars: [],
      chordChanges: [],
      targetNoteCountPerBar: null,
      label: ''
    };

    if (!issue) {
      // 没有问题时，给一个“最小实验”：在空小节放一个动机
      suggestion.label = '试一个最小动机';
      suggestion.ghostNotes = [
        { bar: 2, step: 0, pitch: 69, reason: '动机起点' },
        { bar: 2, step: 2, pitch: 72, reason: '动机上行' },
        { bar: 2, step: 4, pitch: 71, reason: '动机回落' }
      ];
      return suggestion;
    }

    suggestion.highlightBars = issue.highlightBars || [];

    if (issue.id === 'too-dense') {
      suggestion.label = '目标：每小节 2 个音';
      suggestion.targetNoteCountPerBar = 2;
      return suggestion;
    }

    if (issue.id === 'too-high') {
      suggestion.label = '虚线是低 5 度的候选';
      suggestion.ghostNotes = melody.slice(0, 8).map(function (n) {
        return { bar: n.bar, step: n.step, pitch: clamp(n.pitch - 5, 60, 72), reason: '低 5 度' };
      });
      return suggestion;
    }

    if (issue.id === 'ascending') {
      suggestion.label = '虚线是下行的候选';
      suggestion.ghostNotes = melody
        .filter(function (n) { return n.bar >= 4; })
        .slice(0, 5)
        .map(function (n) {
          return { bar: n.bar, step: n.step, pitch: clamp(nearestScalePitch(n.pitch - 2, safeProject.scale), 60, 72), reason: '降 2 度' };
        });
      return suggestion;
    }

    if (issue.id === 'too-bright') {
      suggestion.label = '高亮的是可以换暗的和弦槽；你自己改';
      (safeProject.chords || []).forEach(function (c, i) {
        if (CHORDS[c] && CHORDS[c].quality === 'major') {
          suggestion.chordChanges.push({ bar: i, chord: i % 2 === 0 ? 'Am' : 'Dm', reason: '换成小和弦' });
        }
      });
      return suggestion;
    }

    if (issue.id === 'out-of-scale') {
      suggestion.label = '虚线是最近的调内音';
      suggestion.ghostNotes = melody
        .filter(function (n) { return !isInScale(n.pitch, safeProject.scale); })
        .slice(0, 6)
        .map(function (n) {
          return { bar: n.bar, step: n.step, pitch: nearestScalePitch(n.pitch, safeProject.scale), reason: '移回调内' };
        });
      return suggestion;
    }

    if (issue.id === 'too-square') {
      suggestion.label = '虚线是反拍候选';
      [1, 3, 5, 7].forEach(function (bar) {
        suggestion.ghostNotes.push({ bar: bar, step: 3, pitch: 69, reason: '反拍' });
      });
      return suggestion;
    }

    if (issue.id === 'no-motif' || issue.id === 'too-sparse') {
      suggestion.label = '虚线是把前 3 个音重复到后面';
      const motif = melody.slice(0, 3);
      [4, 6].forEach(function (bar) {
        motif.forEach(function (n, i) {
          suggestion.ghostNotes.push({
            bar: bar,
            step: i * 2,
            pitch: n.pitch,
            reason: '重复动机'
          });
        });
      });
      return suggestion;
    }

    return suggestion;
  }

  // ============================================================
  // 7. 表达报告
  // ============================================================

  function buildCreationReport(project, intent, analysis) {
    const safeProject = project || createDefaultProject();
    const safeIntent = normalizeIntent(intent);
    const result = analysis || analyzeProject(safeProject, safeIntent);
    const chordText = (safeProject.chords || []).filter(Boolean).join(' – ') || '还没有和弦';
    const stats = result.stats;
    const issueText = result.topIssue
      ? result.topIssue.observation
      : '暂时没有明显卡点，方向是通的。';
    const nextText = result.microLesson
      ? result.microLesson.title + '：' + result.microLesson.body
      : '只改一个参数，听表达怎么变。';

    return [
      '《' + safeIntent.scene + '》· 8 小节草稿',
      '',
      '我想表达：' + safeIntent.feelings.join('、') + '。',
      '想让谁听到：' + safeIntent.listener + '。',
      safeIntent.message ? '我想说：' + safeIntent.message : '我想说的是：' + safeIntent.scene + ' 这一刻。',
      '',
      '我用了：' + safeProject.tempo + ' BPM、' + (SCALES[safeProject.scale] ? SCALES[safeProject.scale].label : 'A 小调') +
        '、' + stats.noteCount + ' 个音符、留白 ' + Math.round(stats.emptyRatio * 100) + '%。',
      '和弦：' + chordText + '。',
      '旋律走向：' + stats.contour + '；平均音高：' + stats.avgPitchName + '。',
      '',
      '教练观察：' + issueText,
      '下一次实验：' + nextText,
      '',
      '创作说明（可以改成你自己的话）：',
      '这首 8 小节想表达的是……',
      '我用了……因为……',
      '下次我想试……'
    ].join('\n');
  }

  // ============================================================
  // 8. MIDI 导出（用户自己的草稿，不是 AI 生成音频）
  // ============================================================

  function vlq(value) {
    let buffer = value & 0x7f;
    const bytes = [];
    while ((value >>= 7)) {
      buffer <<= 8;
      buffer |= ((value & 0x7f) | 0x80);
    }
    while (true) {
      bytes.push(buffer & 0xff);
      if (buffer & 0x80) buffer >>= 8;
      else break;
    }
    return bytes;
  }

  function buildMidi(project) {
    const safe = project || createDefaultProject();
    const division = 480;
    const ticksPerStep = division / 2; // 八分音符
    const meter = parseMeter(safe.meter);
    const stepsPerBar = Math.max(1, Math.round(safe.stepsPerBar || meter.stepsPerBar));
    const ticksPerBar = Math.round(division * meter.beats * 4 / meter.beatUnit);
    const events = [];

    function addEvent(tick, order, bytes) {
      events.push({ tick: tick, order: order, bytes: bytes });
    }

    // Tempo meta 与拍号 meta（默认 4/4；3/4、6/8 写入对应拍号）
    const usPerQuarter = Math.round(60000000 / clamp(safe.tempo || 72, 30, 240));
    addEvent(0, 0, [0xff, 0x51, 0x03, (usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff]);
    const beatPow = Math.round(Math.log(meter.beatUnit) / Math.log(2));
    addEvent(0, 0, [0xff, 0x58, 0x04, meter.beats, beatPow, 24, 8]);

    // 旋律（len = 时值格数，1 格 = 八分音符，缺省 1）
    (safe.melody || []).forEach(function (n) {
      const len = Math.max(1, Math.min(stepsPerBar, Math.round(n.len || 1)));
      const tick = (n.bar * stepsPerBar + n.step) * ticksPerStep;
      addEvent(tick, 1, [0x90, n.pitch, 96]);
      addEvent(tick + ticksPerStep * len, 0, [0x80, n.pitch, 0]);
    });

    // 和弦（每小节一个长音）
    (safe.chords || []).forEach(function (name, bar) {
      const chord = CHORDS[name];
      if (!chord) return;
      const tick = bar * ticksPerBar;
      chord.intervals.forEach(function (interval) {
        const pitch = chord.root + interval;
        addEvent(tick, 1, [0x91, pitch, 70]);
        addEvent(tick + ticksPerBar - 10, 0, [0x81, pitch, 0]);
      });
    });

    // 贝斯（每小节一个根音）
    (safe.bass || []).forEach(function (name, bar) {
      const pitch = BASS_NOTES[name];
      if (!pitch) return;
      const tick = bar * ticksPerBar;
      addEvent(tick, 1, [0x92, pitch, 84]);
      addEvent(tick + ticksPerBar - 10, 0, [0x82, pitch, 0]);
    });

    // 内置软音源轨（可选）：每条软音源写入独立 MIDI 通道（3/4/5/6/7/8，最多 6 条）
    (safe.synthLayers || []).forEach(function (layer, layerIndex) {
      if (!layer || !Array.isArray(layer.events)) return;
      const channel = 3 + (layerIndex % 6);
      const statusOn = 0x90 | channel;
      const statusOff = 0x80 | channel;
      layer.events.forEach(function (ev) {
        if (!ev || !isFinite(Number(ev.pitch))) return;
        const pitch = Math.max(0, Math.min(127, Math.round(Number(ev.pitch))));
        const len = Math.max(1, Math.min(stepsPerBar, Math.round(Number(ev.len) || 1)));
        const tick = (ev.bar * stepsPerBar + ev.step) * ticksPerStep;
        addEvent(tick, 1, [statusOn, pitch, 80]);
        addEvent(tick + ticksPerStep * len, 0, [statusOff, pitch, 0]);
      });
    });

    // 鼓组（每小节一个 pattern id，channel 9；只处理当前小节的 8 分网格内）
    (safe.drums || []).forEach(function (patternId, bar) {
      const pattern = DRUM_MIDI_PATTERNS[patternId];
      if (!pattern) return;
      const hitTicks = Math.max(20, Math.round(ticksPerStep * 0.5));
      ['kick', 'snare', 'hat'].forEach(function (kind) {
        const pitch = DRUM_MIDI_NOTES[kind];
        (pattern[kind] || []).forEach(function (step) {
          if (step >= stepsPerBar) return;
          const tick = (bar * stepsPerBar + step) * ticksPerStep;
          addEvent(tick, 1, [0x99, pitch, DRUM_MIDI_VELOCITY[kind]]);
          addEvent(tick + hitTicks, 0, [0x89, pitch, 0]);
        });
      });
    });

    events.sort(function (a, b) {
      if (a.tick !== b.tick) return a.tick - b.tick;
      return a.order - b.order;
    });

    const track = [];
    let lastTick = 0;
    events.forEach(function (event) {
      const delta = event.tick - lastTick;
      lastTick = event.tick;
      track.push.apply(track, vlq(delta));
      track.push.apply(track, event.bytes);
    });
    track.push.apply(track, [0x00, 0xff, 0x2f, 0x00]);

    function u32(n) {
      return [(n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
    }
    function u16(n) {
      return [(n >> 8) & 0xff, n & 0xff];
    }

    const header = [].concat(
      Array.from('MThd').map(function (c) { return c.charCodeAt(0); }),
      u32(6),
      u16(0),       // format 0
      u16(1),       // one track
      u16(division)
    );
    const trackHeader = [].concat(
      Array.from('MTrk').map(function (c) { return c.charCodeAt(0); }),
      u32(track.length)
    );

    return new Uint8Array(header.concat(trackHeader, track));
  }

  // ============================================================
  // 8.5 MIDI 导入（format 0/1；解析速度与音符事件，取主旋律到 8 小节网格）
  // ============================================================

  function parseMidi(input) {
    let bytes;
    if (input instanceof Uint8Array) bytes = input;
    else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
    else if (Array.isArray(input)) bytes = new Uint8Array(input);
    else if (input && input.buffer instanceof ArrayBuffer) {
      bytes = new Uint8Array(input.buffer, input.byteOffset || 0, input.byteLength || input.length);
    } else {
      throw new Error('不是有效的 MIDI 文件：数据格式不支持');
    }

    function fail(message) {
      throw new Error('不是有效的 MIDI 文件：' + message);
    }
    function u16(b, o) {
      return (b[o] << 8) | b[o + 1];
    }
    function u32(b, o) {
      return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
    }
    function vlq(b, start) {
      let value = 0;
      let pos = start;
      let guard = 0;
      let byte;
      do {
        if (pos >= b.length) fail('变长数值被截断');
        byte = b[pos];
        pos += 1;
        value = (value << 7) | (byte & 0x7f);
        guard += 1;
        if (guard > 4) fail('变长数值过长');
      } while (byte & 0x80);
      return { value: value, pos: pos };
    }

    if (bytes.length < 14) fail('长度不足');
    if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'MThd') fail('缺少 MThd 头');
    const headerLen = u32(bytes, 4);
    if (headerLen < 6) fail('头部长度异常');
    const format = u16(bytes, 8);
    const trackCount = u16(bytes, 10);
    const division = u16(bytes, 12);
    if (division & 0x8000) fail('暂不支持 SMPTE 时间基准');
    if (!division) fail('时间基准为 0');

    const notes = [];
    const active = {};
    let tempoMicros = null;
    let timeSignatureMeta = null;
    let pos = 8 + headerLen;
    let trackIndex = 0;
    const totalTracks = Math.max(trackCount, 1);

    while (pos + 8 <= bytes.length && trackIndex < totalTracks) {
      // 跳过非 MTrk 块
      while (pos + 8 <= bytes.length &&
        !(bytes[pos] === 0x4d && bytes[pos + 1] === 0x54 && bytes[pos + 2] === 0x72 && bytes[pos + 3] === 0x6b)) {
        const skipLen = u32(bytes, pos + 4);
        pos += 8 + skipLen;
      }
      if (pos + 8 > bytes.length) break;
      const trackLen = u32(bytes, pos + 4);
      let p = pos + 8;
      const end = Math.min(bytes.length, p + trackLen);
      pos = end;
      let tick = 0;
      let runningStatus = null;

      while (p < end) {
        const delta = vlq(bytes, p);
        p = delta.pos;
        tick += delta.value;
        if (p >= end) break;
        let status = bytes[p];
        if (status & 0x80) {
          p += 1;
        } else {
          if (runningStatus === null) fail('缺少状态字节');
          status = runningStatus;
        }

        if (status === 0xff) {
          if (p >= end) break;
          const metaType = bytes[p];
          p += 1;
          const metaLen = vlq(bytes, p);
          p = metaLen.pos;
          if (metaType === 0x51 && metaLen.value === 3 && p + 2 < end) {
            const us = (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2];
            if (us > 0) tempoMicros = us;
          }
          if (metaType === 0x58 && metaLen.value === 4 && p + 3 < end) {
            const numerator = bytes[p];
            const denominator = Math.pow(2, bytes[p + 1]);
            if (numerator > 0 && denominator > 0) {
              timeSignatureMeta = { numerator: numerator, denominator: denominator };
            }
          }
          p += metaLen.value;
          if (metaType === 0x2f) break;
        } else if (status === 0xf0 || status === 0xf7) {
          const len = vlq(bytes, p);
          p = len.pos + len.value;
          runningStatus = null;
        } else if (status >= 0xf0) {
          if (status === 0xf1 || status === 0xf3) p += 1;
          else if (status === 0xf2) p += 2;
        } else {
          runningStatus = status;
          const type = status & 0xf0;
          const channel = status & 0x0f;
          if (type === 0xc0 || type === 0xd0) {
            p += 1;
          } else if (type === 0x80 || type === 0x90 || type === 0xa0 || type === 0xb0 || type === 0xe0) {
            if (p + 1 >= end) break;
            const d1 = bytes[p];
            const d2 = bytes[p + 1];
            p += 2;
            if (type === 0x90 && d2 > 0) {
              const key = channel + ':' + d1;
              if (!active[key]) active[key] = [];
              active[key].push({ tick: tick, velocity: d2, track: trackIndex });
            } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
              const key = channel + ':' + d1;
              const stack = active[key];
              if (stack && stack.length) {
                const start = stack.shift();
                notes.push({
                  midi: d1,
                  channel: channel,
                  track: start.track,
                  startTick: start.tick,
                  endTick: tick,
                  durTicks: Math.max(0, tick - start.tick),
                  velocity: start.velocity
                });
              }
            }
          } else {
            p += 2;
          }
        }
      }
      trackIndex += 1;
    }

    notes.sort(function (a, b) {
      return a.startTick - b.startTick || a.midi - b.midi;
    });
    const tempo = tempoMicros ? Math.round(60000000 / tempoMicros) : 100;
    const meterLabel = timeSignatureMeta
      ? (timeSignatureMeta.numerator + '/' + timeSignatureMeta.denominator)
      : '4/4';
    const meter = parseMeter(meterLabel);
    return {
      format: format,
      trackCount: trackCount,
      division: division,
      tempo: tempo,
      tempoMicros: tempoMicros,
      meter: meter.label,
      stepsPerBar: meter.stepsPerBar,
      timeSignature: timeSignatureMeta,
      notes: notes,
      noteCount: notes.length,
      durationTicks: notes.reduce(function (max, n) { return Math.max(max, n.endTick); }, 0)
    };
  }

  // 从解析后的 MIDI 里选一条主旋律，量化到 8 小节 × 8 格网格（最多 32 音）
  function midiToProjectNotes(parsed, options) {
    const safe = parsed || {};
    const opts = options || {};
    const division = safe.division || 480;
    const notes = Array.isArray(safe.notes) ? safe.notes : [];
    const byChannel = {};
    notes.forEach(function (note) {
      const key = String(note.channel === undefined ? 0 : note.channel);
      if (!byChannel[key]) byChannel[key] = [];
      byChannel[key].push(note);
    });
    const channels = Object.keys(byChannel).filter(function (c) { return byChannel[c].length > 0; });
    let chosen = null;
    if (channels.indexOf('0') !== -1) {
      chosen = '0';
    } else if (channels.length) {
      // 没有 0 通道时，取平均音高最高的一条，通常是旋律
      chosen = channels.slice().sort(function (a, b) {
        const avg = function (list) {
          return list.reduce(function (sum, n) { return sum + n.midi; }, 0) / list.length;
        };
        return avg(byChannel[b]) - avg(byChannel[a]);
      })[0];
    }
    if (!chosen) {
      return {
        notes: [],
        sourceNotes: 0,
        usedChannel: null,
        channelCount: 0,
        dropped: 0,
        tempo: safe.tempo || null
      };
    }
    const ticksPerStep = opts.ticksPerStep || (division / 2); // 八分音符网格
    const maxNotes = opts.maxNotes || 32;
    const source = byChannel[chosen].slice().sort(function (a, b) {
      return a.startTick - b.startTick || a.midi - b.midi;
    });
    const out = [];
    const seen = {};
    let dropped = 0;
    source.forEach(function (note) {
      if (out.length >= maxNotes) {
        dropped += 1;
        return;
      }
      const stepIndex = Math.round((note.startTick || 0) / ticksPerStep);
      if (stepIndex < 0 || stepIndex >= 64) {
        dropped += 1;
        return;
      }
      const pitch = Math.max(36, Math.min(84, Math.round(note.midi)));
      const key = stepIndex + ':' + pitch;
      if (seen[key]) {
        dropped += 1;
        return;
      }
      seen[key] = true;
      const item = { bar: Math.floor(stepIndex / 8), step: stepIndex % 8, pitch: pitch };
      const len = Math.max(1, Math.min(8, Math.round((note.durTicks || ticksPerStep) / ticksPerStep)));
      if (len > 1) item.len = len;
      out.push(item);
    });
    return {
      notes: out,
      sourceNotes: source.length,
      usedChannel: Number(chosen),
      channelCount: channels.length,
      dropped: dropped,
      tempo: safe.tempo || null
    };
  }

  // 从 MIDI 音符直方图估计调性（Krumhansl-Schmuckler），再用结尾和弦偏向关系大/小调
  const KRUH_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const KRUH_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  function pearsonCorrelation(a, b) {
    let meanA = 0;
    let meanB = 0;
    for (let i = 0; i < 12; i += 1) {
      meanA += a[i];
      meanB += b[i];
    }
    meanA /= 12;
    meanB /= 12;
    let num = 0;
    let denA = 0;
    let denB = 0;
    for (let i = 0; i < 12; i += 1) {
      const da = a[i] - meanA;
      const db = b[i] - meanB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    if (denA <= 1e-12 || denB <= 1e-12) return 0;
    return num / Math.sqrt(denA * denB);
  }

  function detectKeyFromMidi(parsed, lastChordLabel) {
    const safe = parsed || {};
    const notes = Array.isArray(safe.notes) ? safe.notes : [];
    if (!notes.length) return null;
    const histogram = new Array(12).fill(0);
    notes.forEach(function (note) {
      const pc = ((Math.round(note.midi) % 12) + 12) % 12;
      histogram[pc] += 1;
    });
    let best = null;
    let second = -2;
    [['major', KRUH_MAJOR], ['minor', KRUH_MINOR]].forEach(function (entry) {
      for (let root = 0; root < 12; root += 1) {
        const rotated = new Array(12);
        for (let pc = 0; pc < 12; pc += 1) {
          rotated[pc] = entry[1][(pc - root + 12) % 12];
        }
        const corr = pearsonCorrelation(histogram, rotated);
        if (!best || corr > best.corr) {
          if (best) second = Math.max(second, best.corr);
          best = { tonic: root, mode: entry[0], corr: corr };
        } else if (corr > second) {
          second = corr;
        }
      }
    });
    if (!best) return null;
    let tonic = best.tonic;
    let mode = best.mode;
    // 结尾和弦偏向关系大小调：C 大调 vs A 小调共享音列时用落点判断
    if (lastChordLabel && CHORDS[lastChordLabel]) {
      const chord = CHORDS[lastChordLabel];
      const chordRootPc = chord.root % 12;
      if (mode === 'minor' && chord.quality === 'major' && chordRootPc === (tonic + 3) % 12) {
        tonic = (tonic + 3) % 12;
        mode = 'major';
      } else if (mode === 'major' && chord.quality === 'minor' && chordRootPc === (tonic + 9) % 12) {
        tonic = (tonic + 9) % 12;
        mode = 'minor';
      }
    }
    const confidence = Math.max(0, Math.min(1, (best.corr - Math.max(second, 0)) / 0.35 + 0.5));
    return {
      key: NOTE_NAMES[tonic] + ' ' + mode,
      tonic: tonic,
      mode: mode,
      confidence: Math.round(confidence * 100) / 100,
      correlation: Math.round(best.corr * 1000) / 1000
    };
  }

  // 从多轨 MIDI 中额外识别和弦轨（每小节 3 音三和弦）与贝斯轨（每小节 1 个根音）
  function extractProjectFromMidi(parsed, options) {
    const safe = parsed || {};
    const division = safe.division || 480;
    const notes = Array.isArray(safe.notes) ? safe.notes : [];
    const melody = midiToProjectNotes(safe, options);
    const melodyChannel = melody.usedChannel;
    const meter = parseMeter(safe.meter);
    const barTicks = Math.round(division * meter.beats * 4 / meter.beatUnit);
    const tolerance = Math.max(10, division / 8);

    const byChannel = {};
    notes.forEach(function (note) {
      const channel = note.channel === undefined ? 0 : note.channel;
      if (!byChannel[channel]) byChannel[channel] = [];
      byChannel[channel].push(note);
    });

    // 归组每小节起点附近的 note-on
    function barStartNotes(list) {
      const grouped = {};
      list.forEach(function (note) {
        const bar = Math.floor(note.startTick / barTicks);
        if (bar < 0 || bar >= 8) return;
        const pos = note.startTick - bar * barTicks;
        if (pos < 0 || pos > tolerance) return;
        if (!grouped[bar]) grouped[bar] = [];
        grouped[bar].push(note);
      });
      return grouped;
    }

    // 和弦模板签名：3 个音级排序后的串 → 和弦名
    const chordSig = {};
    Object.keys(CHORDS).forEach(function (label) {
      const chord = CHORDS[label];
      const pcs = chord.intervals.map(function (i) { return (chord.root + i) % 12; })
        .sort(function (a, b) { return a - b; });
      const sig = pcs.join(',');
      if (!chordSig[sig]) chordSig[sig] = label;
    });
    const bassByPitch = {};
    Object.keys(BASS_NOTES).forEach(function (name) {
      const pitch = BASS_NOTES[name];
      if (bassByPitch[pitch] === undefined) bassByPitch[pitch] = name;
    });

    let chordChannel = null;
    let chordHits = {};
    let bassChannel = null;
    let bassHits = {};

    Object.keys(byChannel).forEach(function (channelKey) {
      const channel = Number(channelKey);
      // 鼓组通道（channel 9）与旋律通道不作为和弦/贝斯轨重复识别
      if (channel === 9) return;
      if (melodyChannel !== null && channel === melodyChannel) return;
      const grouped = barStartNotes(byChannel[channelKey]);
      const bars = Object.keys(grouped);

      if (chordChannel === null) {
        const hits = {};
        bars.forEach(function (barKey) {
          const group = grouped[barKey];
          if (group.length !== 3 && group.length !== 4) return;
          const pcs = group.map(function (n) { return ((n.midi % 12) + 12) % 12; })
            .sort(function (a, b) { return a - b; });
          const unique = pcs.filter(function (v, i) { return i === 0 || v !== pcs[i - 1]; });
          if (unique.length !== 3 && unique.length !== 4) return;
          const label = chordSig[unique.join(',')];
          if (label) hits[barKey] = label;
        });
        if (Object.keys(hits).length >= 4) {
          chordChannel = channel;
          chordHits = hits;
        }
      }

      if (bassChannel === null) {
        const hits = {};
        bars.forEach(function (barKey) {
          const group = grouped[barKey];
          if (group.length !== 1) return;
          const name = bassByPitch[group[0].midi];
          if (name) hits[barKey] = name;
        });
        if (Object.keys(hits).length >= 4) {
          bassChannel = channel;
          bassHits = hits;
        }
      }
    });

    function toBars(hits) {
      const arr = new Array(8).fill(null);
      Object.keys(hits).forEach(function (barKey) { arr[Number(barKey)] = hits[barKey]; });
      return arr;
    }

    // 结尾和弦：用于大小调关系偏向
    let lastChordLabel = null;
    if (chordChannel !== null) {
      let lastBar = -1;
      Object.keys(chordHits).forEach(function (barKey) {
        if (Number(barKey) > lastBar) {
          lastBar = Number(barKey);
          lastChordLabel = chordHits[barKey];
        }
      });
    }
    const keyInfo = detectKeyFromMidi(safe, lastChordLabel);

    return {
      melody: melody.notes,
      melodySourceNotes: melody.sourceNotes,
      usedMelodyChannel: melody.usedChannel,
      droppedMelodyNotes: melody.dropped,
      channelCount: melody.channelCount,
      chords: chordChannel !== null ? toBars(chordHits) : null,
      usedChordChannel: chordChannel,
      chordBars: chordChannel !== null ? Object.keys(chordHits).length : 0,
      bass: bassChannel !== null ? toBars(bassHits) : null,
      usedBassChannel: bassChannel,
      bassBars: bassChannel !== null ? Object.keys(bassHits).length : 0,
      key: keyInfo ? keyInfo.key : null,
      keyConfidence: keyInfo ? keyInfo.confidence : 0,
      tempo: safe.tempo || null
    };
  }

  // ============================================================
  // 9. 导出
  // ============================================================

  return {
    NOTE_NAMES: NOTE_NAMES,
    SCALES: SCALES,
    CHORDS: CHORDS,
    BASS_NOTES: BASS_NOTES,
    parseMidi: parseMidi,
    midiToProjectNotes: midiToProjectNotes,
    extractProjectFromMidi: extractProjectFromMidi,
    detectKeyFromMidi: detectKeyFromMidi,
    TOTAL_BARS: TOTAL_BARS,
    STEPS_PER_BAR: STEPS_PER_BAR,
    METERS: METERS,
    parseMeter: parseMeter,
    DRUM_MIDI_PATTERNS: DRUM_MIDI_PATTERNS,
    COURSE_EXAMPLE: COURSE_EXAMPLE,
    createDefaultProject: createDefaultProject,
    normalizeIntent: normalizeIntent,
    generateCourse: generateCourse,
    analyzeProject: analyzeProject,
    buildSuggestion: buildSuggestion,
    buildCreationReport: buildCreationReport,
    buildMidi: buildMidi,
    midiToName: midiToName,
    isInScale: isInScale,
    nearestScalePitch: nearestScalePitch
  };
});
