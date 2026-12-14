/*
 * 从灵感到学习规划 · 纯逻辑
 * ------------------------------------------------------------
 * 这条路是：
 *   快速捕获灵感/感受 → AI 分析 → 生成学习规划 → 开始上课
 *
 * 这里不调用任何模型，先用规则把结构跑通。
 * 浏览器：window.JourneyLogic
 * Node：  require('./journey-logic.js')
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JourneyLogic = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ============================================================
  // 1. 情绪/意图画像
  // ============================================================

  const TONE_PROFILES = {
    孤独: {
      key: 'lonely',
      label: '孤独',
      tempo: [68, 76],
      tempoText: '68–76 BPM',
      scale: 'A minor',
      scaleText: 'A 小调 / D 多利亚',
      texture: '稀疏、留白',
      lowEnd: '低频脉冲',
      space: '宽混响',
      rhythm: '慢、少切分',
      arc: '孤独 → 平静 → 一点释然',
      listener: '一个人走夜路，不急着回家',
      colorWords: ['夜', '冷', '空'],
      defaultStyles: ['氛围电子', '低保真'],
      coreSkills: ['emotionParams', 'minorColor', 'space', 'motif', 'lowPulse', 'reverb', 'structure'],
      optionalSkills: ['mix', 'rhythm'],
      order: ['emotion-map', 'minor-color', 'space', 'motif', 'low-pulse', 'reverb', 'structure', 'finish'],
      stageTitles: ['表达地基', '夜路与动机', '低频与空间', '8 小节成品']
    },
    疲惫: {
      key: 'tired',
      label: '疲惫',
      tempo: [64, 72],
      tempoText: '64–72 BPM',
      scale: 'A minor',
      scaleText: 'A 小调',
      texture: '低音区、长音',
      lowEnd: '持续低音',
      space: '中宽混响',
      rhythm: '拖、少动',
      arc: '累 → 放下 → 空',
      listener: '终于坐下来的那口气',
      colorWords: ['重', '慢', '放下'],
      defaultStyles: ['低保真', '氛围电子'],
      coreSkills: ['emotionParams', 'minorColor', 'space', 'motif', 'lowPulse', 'reverb', 'structure'],
      optionalSkills: ['mix', 'rhythm'],
      order: ['emotion-map', 'minor-color', 'low-pulse', 'space', 'motif', 'reverb', 'structure', 'finish'],
      stageTitles: ['表达地基', '重量与留白', '动机与空间', '8 小节成品']
    },
    平静: {
      key: 'calm',
      label: '平静',
      tempo: [60, 70],
      tempoText: '60–70 BPM',
      scale: 'C major',
      scaleText: 'C 大调 / A 小调',
      texture: '长音、重复',
      lowEnd: '稳定根音',
      space: '自然混响',
      rhythm: '稳定、少变化',
      arc: '呼吸 → 稳定 → 安定',
      listener: '水面很平',
      colorWords: ['水', '平', '呼吸'],
      defaultStyles: ['氛围', '电影感'],
      coreSkills: ['emotionParams', 'minorColor', 'space', 'motif', 'reverb', 'structure', 'mix'],
      optionalSkills: ['lowPulse', 'rhythm'],
      order: ['emotion-map', 'minor-color', 'space', 'motif', 'reverb', 'structure', 'low-pulse', 'finish'],
      stageTitles: ['表达地基', '呼吸与动机', '空间与结构', '8 小节成品']
    },
    释然: {
      key: 'release',
      label: '释然',
      tempo: [78, 88],
      tempoText: '78–88 BPM',
      scale: 'C major',
      scaleText: 'C 大调 / A 小调',
      texture: '逐层打开',
      lowEnd: '温暖根音',
      space: '开阔',
      rhythm: '轻推',
      arc: '紧 → 松开 → 打开',
      listener: '终于呼出一口气',
      colorWords: ['光', '开', '松'],
      defaultStyles: ['城市流行', '电影感'],
      coreSkills: ['emotionParams', 'minorColor', 'motif', 'structure', 'space', 'reverb', 'mix'],
      optionalSkills: ['lowPulse', 'rhythm'],
      order: ['emotion-map', 'minor-color', 'motif', 'structure', 'space', 'reverb', 'low-pulse', 'finish'],
      stageTitles: ['表达地基', '打开旋律', '空间与光', '8 小节成品']
    },
    紧张: {
      key: 'tension',
      label: '紧张',
      tempo: [92, 110],
      tempoText: '92–110 BPM',
      scale: 'E minor',
      scaleText: 'E 小调 / D 弗里吉亚',
      texture: '密集、固定音型',
      lowEnd: '持续低频',
      space: '干、近',
      rhythm: '切分、错位',
      arc: '压 → 绷 → 不解决',
      listener: '心跳快，门还没开',
      colorWords: ['紧', '压', '不安'],
      defaultStyles: ['电子', '电影感'],
      coreSkills: ['emotionParams', 'minorColor', 'rhythm', 'lowPulse', 'space', 'reverb', 'structure'],
      optionalSkills: ['mix', 'motif'],
      order: ['emotion-map', 'minor-color', 'rhythm', 'low-pulse', 'space', 'reverb', 'structure', 'finish'],
      stageTitles: ['表达地基', '绷紧与低频', '干声与留白', '不解决的成品']
    },
    怀念: {
      key: 'memory',
      label: '怀念',
      tempo: [66, 76],
      tempoText: '66–76 BPM',
      scale: 'A minor',
      scaleText: 'A 小调 / D 多利亚',
      texture: '复古、留白',
      lowEnd: '柔和根音',
      space: '磁带混响',
      rhythm: '摇摆',
      arc: '想起 → 停留 → 放下',
      listener: '旧照片的味道',
      colorWords: ['旧', '照片', '时间'],
      defaultStyles: ['低保真', '城市流行'],
      coreSkills: ['emotionParams', 'minorColor', 'space', 'motif', 'reverb', 'structure', 'mix'],
      optionalSkills: ['lowPulse', 'rhythm'],
      order: ['emotion-map', 'minor-color', 'space', 'motif', 'reverb', 'structure', 'low-pulse', 'finish'],
      stageTitles: ['表达地基', '留白与动机', '空间与结构', '8 小节成品']
    }
  };

  // ============================================================
  // 2. 能力库
  // ============================================================

  const SKILLS = {
    emotionParams: {
      title: '把感受翻译成音乐参数',
      why: '先把“孤独但不悲伤”变成速度、调式、密度、空间四个选择。',
      lessonId: 'emotion-map',
      priority: 'core'
    },
    minorColor: {
      title: '小调与调式色彩',
      why: '夜色不是只有悲伤；小调、多利亚、大调各有颜色。',
      lessonId: 'minor-color',
      priority: 'core'
    },
    space: {
      title: '留白与织体',
      why: '夜路需要空出来的地方，音符太满就没有风。',
      lessonId: 'space',
      priority: 'core'
    },
    motif: {
      title: '3 音动机与重复',
      why: '“慢慢走”需要一个能重复的脚步声。',
      lessonId: 'motif',
      priority: 'core'
    },
    lowPulse: {
      title: '低频脉冲与贝斯',
      why: '氛围电子的重量来自低频，不是靠音量。',
      lessonId: 'low-pulse',
      priority: 'core'
    },
    reverb: {
      title: '混响与空间感',
      why: '混响决定听众离你有多远。',
      lessonId: 'reverb',
      priority: 'core'
    },
    rhythm: {
      title: '鼓组与律动',
      why: '如果要走路感或紧张感，需要一点节拍支撑。',
      lessonId: 'rhythm',
      priority: 'core'
    },
    structure: {
      title: '8 小节结构',
      why: '8 小节也要有“进入—停留—离开”。',
      lessonId: 'structure',
      priority: 'core'
    },
    mix: {
      title: '基础混音与导出',
      why: '让草稿能听、能发给别人。',
      lessonId: 'finish',
      priority: 'optional'
    }
  };

  const STYLE_SKILLS = {
    氛围电子: ['lowPulse', 'reverb'],
    低保真: ['reverb', 'mix'],
    城市流行: ['rhythm', 'structure'],
    电影感: ['reverb', 'structure', 'lowPulse'],
    说唱: ['rhythm', 'lowPulse', 'mix'],
    摇滚: ['rhythm', 'mix', 'structure'],
    不确定: []
  };

  const KEYWORD_DICT = [
    '夜', '路灯', '影子', '走', '回家', '雨', '城市', '风', '海', '旧', '照片',
    '告别', '对不起', '受够了', '还在', '孤独', '悲伤', '平静', '释然', '累',
    '空', '温暖', '冷', '凌晨', '末班车', '霓虹', '地铁', '门口', '手机', '窗'
  ];

  // ============================================================
  // 3. 捕获 → 分析
  // ============================================================

  function normalizeCapture(capture) {
    const safe = capture || {};
    const feelings = Array.isArray(safe.feelings) && safe.feelings.length ? safe.feelings : ['孤独'];
    return {
      text: String(safe.text || '').trim(),
      scene: String(safe.scene || '凌晨回家').trim() || '凌晨回家',
      feelings: feelings.slice(0, 3),
      styles: Array.isArray(safe.styles) ? safe.styles.slice(0, 3) : [],
      level: String(safe.level || '完全零基础')
    };
  }

  function unique(list) {
    return list.filter(function (item, index) { return list.indexOf(item) === index; });
  }

  function toneKeyOf(analysis) {
    return analysis && analysis.tone ? analysis.tone.key : (analysis ? analysis.toneKey : 'lonely');
  }

  function extractKeywords(capture, tone) {
    const text = [capture.scene, capture.text, capture.feelings.join(' ')].join(' ');
    const found = KEYWORD_DICT.filter(function (word) {
      return text.indexOf(word) !== -1;
    });
    const fallback = [capture.scene].concat(capture.feelings, tone.colorWords);
    return unique(found.concat(fallback)).slice(0, 6);
  }

  function skillStatusFor(id, level, priority) {
    if (level === '完全零基础') {
      return priority === 'core' ? '必学' : '选学';
    }
    if (level === '会一点乐器') {
      if (id === 'minorColor') return '部分具备';
      return priority === 'core' ? '必学' : '选学';
    }
    if (level === '用过 DAW') {
      if (id === 'emotionParams' || id === 'minorColor' || id === 'mix') return '部分具备';
      return priority === 'core' ? '必学' : '选学';
    }
    // 能独立做歌
    if (['emotionParams', 'minorColor', 'structure', 'mix'].indexOf(id) !== -1) return '已具备';
    if (priority === 'core') return '复习';
    return '选学';
  }

  function buildSkillNeeds(capture, tone) {
    const core = tone.coreSkills.slice();
    const optional = tone.optionalSkills.slice();

    capture.styles.forEach(function (style) {
      (STYLE_SKILLS[style] || []).forEach(function (id) {
        if (core.indexOf(id) === -1 && optional.indexOf(id) === -1) {
          core.push(id);
        }
      });
    });

    const ids = unique(core.concat(optional));
    return ids.map(function (id) {
      const skill = SKILLS[id];
      // 是否“必学”由它是否进入当前意图的核心列表决定，而不是看全局默认。
      const priority = core.indexOf(id) !== -1 ? 'core' : 'optional';
      return {
        id: id,
        title: skill.title,
        why: skill.why,
        lessonId: skill.lessonId,
        priority: priority,
        status: skillStatusFor(id, capture.level, priority)
      };
    });
  }

  function analyzeInspiration(capture) {
    const safe = normalizeCapture(capture);
    const primary = safe.feelings[0];
    const tone = TONE_PROFILES[primary] || TONE_PROFILES['孤独'];
    const styles = safe.styles.length ? safe.styles : tone.defaultStyles;
    const keywords = extractKeywords(safe, tone);
    const skills = buildSkillNeeds(safe, tone);
    const coreCount = skills.filter(function (s) { return s.priority === 'core'; }).length;
    const readyCount = skills.filter(function (s) {
      return s.status === '部分具备' || s.status === '已具备';
    }).length;

    return {
      toneKey: primary,
      toneLabel: primary,
      tone: tone,
      keywords: keywords,
      emotionalArc: tone.arc,
      listenerFeeling: tone.listener,
      styles: styles,
      direction: {
        tempoText: tone.tempoText,
        scaleText: tone.scaleText,
        texture: tone.texture,
        lowEnd: tone.lowEnd,
        space: tone.space,
        rhythm: tone.rhythm
      },
      skillNeeds: skills,
      summary: '你写的是“' + safe.scene + '”。AI 读到：' + keywords.join('、') + '。方向是 ' +
        tone.tempoText + '、' + tone.scaleText + '、' + tone.texture + '、' + tone.space + '。',
      gapSummary: '实现它需要 ' + coreCount + ' 个核心能力；你已经具备或部分具备 ' + readyCount + ' 个。'
    };
  }

  // ============================================================
  // 4. 课程库
  // ============================================================

  const LESSON_LIBRARY = {
    'emotion-map': {
      id: 'emotion-map',
      title: '把感受翻译成 4 个参数',
      duration: '6 分钟',
      outcome: '一段 4 小节参数草稿',
      exerciseType: 'params',
      exercise: { controls: ['tempo', 'scale', 'density', 'space'] }
    },
    'minor-color': {
      id: 'minor-color',
      title: '小调不是悲伤',
      duration: '5 分钟',
      outcome: '选出最贴近意图的调式色彩',
      exerciseType: 'choice'
    },
    space: {
      id: 'space',
      title: '留白比加音更难',
      duration: '5 分钟',
      outcome: '听出“满”和“空”的差别',
      exerciseType: 'choice'
    },
    motif: {
      id: 'motif',
      title: '3 个音就能走路',
      duration: '6 分钟',
      outcome: '写一个 3 音动机，并重复一次',
      exerciseType: 'motif'
    },
    'low-pulse': {
      id: 'low-pulse',
      title: '低频不是越响越好',
      duration: '6 分钟',
      outcome: '给夜路加一条不抢戏的低频',
      exerciseType: 'params',
      exercise: { controls: ['tempo', 'bassLevel', 'pulse', 'space'] }
    },
    reverb: {
      id: 'reverb',
      title: '混响是夜里的空气',
      duration: '5 分钟',
      outcome: '用空间感决定听众离你多远',
      exerciseType: 'params',
      exercise: { controls: ['space', 'density'] }
    },
    rhythm: {
      id: 'rhythm',
      title: '让节奏不安',
      duration: '5 分钟',
      outcome: '听出“稳”和“错位”的差别',
      exerciseType: 'choice'
    },
    structure: {
      id: 'structure',
      title: '8 小节怎么安排',
      duration: '6 分钟',
      outcome: '选一个能听懂的 8 小节结构',
      exerciseType: 'choice'
    },
    finish: {
      id: 'finish',
      title: '把草稿变成作品',
      duration: '4 分钟',
      outcome: '导出、写说明、发给一个人听',
      exerciseType: 'checklist'
    }
  };

  function getLesson(lessonId, analysis) {
    const base = LESSON_LIBRARY[lessonId];
    if (!base) return null;
    const tone = TONE_PROFILES[analysis.toneKey] || TONE_PROFILES['孤独'];
    const defaults = {
      tempo: Math.round((tone.tempo[0] + tone.tempo[1]) / 2),
      scale: tone.scale.indexOf('C major') !== -1 ? 'C major' : tone.scale.indexOf('E minor') !== -1 ? 'E minor' : 'A minor',
      density: tone.key === 'tension' ? 4 : 2,
      space: tone.key === 'tension' ? 0.18 : 0.34,
      bassLevel: tone.key === 'tension' ? 0.62 : 0.54,
      pulse: tone.key === 'tension' ? 4 : 1
    };

    const whyMap = {
      'emotion-map': '你写的是“' + tone.label + '”。先把它翻译成速度、调式、密度、空间四个旋钮。',
      'minor-color': '你的方向是 ' + tone.scaleText + '。先听三种颜色，再选最接近你意图的那个。',
      space: '你的方向是“' + tone.texture + '”。夜路需要空出来的地方。',
      motif: '“' + tone.listener + '”需要一个能重复的脚步声。',
      'low-pulse': '你的方向是“' + tone.lowEnd + '”。低频不是越响越好。',
      reverb: '你的方向是“' + tone.space + '”。混响决定听众离你有多远。',
      rhythm: '你的方向是“' + tone.rhythm + '”。先听“稳”和“错位”的差别。',
      structure: '8 小节也要有进入、停留、离开。动机—重复—对比—回来，最容易听懂。',
      finish: '把草稿变成能发给别人的作品。'
    };

    return Object.assign({}, base, {
      why: whyMap[lessonId] || base.why,
      stageTitle: tone.stageTitles[0],
      exercise: base.exercise ? Object.assign({}, base.exercise, { defaults: defaults }) : base.exercise
    });
  }

  // ============================================================
  // 5. 学习规划
  // ============================================================

  const STAGE_SUBTITLES = [
    '先把感受变成 4 个选择',
    '让和声、节奏和空间服务意图',
    '把音色做成你想要的空间',
    '把 8 小节收成一个作品'
  ];

  function buildLearningPlan(analysis, capture) {
    const safe = normalizeCapture(capture);
    const tone = TONE_PROFILES[analysis.toneKey] || TONE_PROFILES['孤独'];
    const lessons = tone.order.map(function (id) {
      return getLesson(id, analysis);
    }).filter(Boolean);

    // 给每节课补上阶段标题与序号
    lessons.forEach(function (lesson, index) {
      lesson.order = index + 1;
      lesson.stageIndex = Math.floor(index / 2);
      lesson.stageTitle = tone.stageTitles[lesson.stageIndex];
    });

    const stages = [0, 1, 2, 3].map(function (i) {
      return {
        title: tone.stageTitles[i],
        subtitle: STAGE_SUBTITLES[i],
        lessons: lessons.slice(i * 2, i * 2 + 2)
      };
    });

    const totalMinutes = lessons.reduce(function (sum, lesson) {
      return sum + parseInt(lesson.duration, 10);
    }, 0);

    return {
      goal: '做出一段 8 小节的《' + safe.scene + '》' + (analysis.styles[0] || '氛围') + '草稿',
      totalMinutes: totalMinutes,
      stages: stages,
      lessons: lessons,
      startLessonId: lessons[0] ? lessons[0].id : null,
      why: '按这个顺序，先学能立刻用上的能力，不按乐理教材排章。'
    };
  }

  // ============================================================
  // 6. 练习数据
  // ============================================================

  function getChoiceOptions(lessonId, analysis) {
    const toneKey = toneKeyOf(analysis);

    if (lessonId === 'minor-color') {
      return [
        {
          id: 'C major',
          label: 'C 大调',
          desc: '明亮、开放',
          config: { scale: 'C major', tempo: 76, density: 2, space: 0.3 }
        },
        {
          id: 'A minor',
          label: 'A 小调',
          desc: '夜色、内收',
          config: { scale: 'A minor', tempo: 72, density: 2, space: 0.34 }
        },
        {
          id: 'D dorian',
          label: 'D 多利亚',
          desc: '冷静、带一点希望',
          config: { scale: 'D dorian', tempo: 74, density: 2, space: 0.34 }
        }
      ];
    }

    if (lessonId === 'space') {
      return [
        {
          id: 'dense',
          label: '满一点',
          desc: '每小节 5 个音，句子更连续',
          config: { scale: toneKey === 'tension' ? 'E minor' : 'A minor', tempo: 78, density: 5, space: 0.16 }
        },
        {
          id: 'sparse',
          label: '空一点',
          desc: '每小节 1–2 个音，留出夜路',
          config: { scale: toneKey === 'tension' ? 'E minor' : 'A minor', tempo: 68, density: 1, space: 0.42 }
        }
      ];
    }

    if (lessonId === 'rhythm') {
      return [
        {
          id: 'straight',
          label: '稳的拍子',
          desc: '正拍为主，像走路',
          config: { rhythm: 'straight', tempo: 76 }
        },
        {
          id: 'syncopated',
          label: '错位',
          desc: '反拍和切分，身体会不安',
          config: { rhythm: 'syncopated', tempo: 104 }
        },
        {
          id: 'half-time',
          label: '半速',
          desc: '时间被拉长，像累了',
          config: { rhythm: 'half-time', tempo: 66 }
        }
      ];
    }

    if (lessonId === 'structure') {
      return [
        {
          id: 'AABA',
          label: 'A A B A',
          desc: '动机—重复—对比—回来',
          config: { structure: 'AABA' }
        },
        {
          id: 'ABAC',
          label: 'A B A C',
          desc: '更开放，但需要更强的动机',
          config: { structure: 'ABAC' }
        },
        {
          id: 'AAAA',
          label: 'A A A A',
          desc: '静态、冥想，容易没有变化',
          config: { structure: 'AAAA' }
        }
      ];
    }

    return [];
  }

  function evaluateChoice(lessonId, optionId, analysis) {
    const toneKey = toneKeyOf(analysis);

    if (lessonId === 'minor-color') {
      if (optionId === 'A minor') {
        return {
          fits: ['lonely', 'tired', 'memory', 'tension'].indexOf(toneKey) !== -1,
          message: 'A 小调最贴近夜色。它不是“悲伤”，是把情绪收住了。'
        };
      }
      if (optionId === 'D dorian') {
        return {
          fits: ['lonely', 'memory'].indexOf(toneKey) !== -1,
          message: 'D 多利亚更冷、更开阔；它有一点希望，但不亮。'
        };
      }
      return {
        fits: ['release', 'calm'].indexOf(toneKey) !== -1,
        message: 'C 大调更明亮。如果你要“孤独但不悲伤”，它可能太开；如果要“释然”，它刚好。'
      };
    }

    if (lessonId === 'space') {
      if (optionId === 'sparse') {
        return {
          fits: toneKey !== 'tension',
          message: '留白让听众走进去。空出来的地方，就是夜路。'
        };
      }
      return {
        fits: toneKey === 'tension',
        message: '密集适合紧张，但记得留一个突然的停顿，不然听众会疲劳。'
      };
    }

    if (lessonId === 'rhythm') {
      if (optionId === 'syncopated') {
        return {
          fits: toneKey === 'tension',
          message: '错位让身体不安，适合绷紧；如果用在“平静”，会变成打扰。'
        };
      }
      if (optionId === 'half-time') {
        return {
          fits: ['tired', 'memory'].indexOf(toneKey) !== -1,
          message: '半速让时间变慢，适合累和怀念。'
        };
      }
      return {
        fits: ['lonely', 'calm', 'release'].indexOf(toneKey) !== -1,
        message: '稳的拍子像走路，不抢戏。'
      };
    }

    if (lessonId === 'structure') {
      if (optionId === 'AABA') {
        return {
          fits: true,
          message: '动机—重复—对比—回来。8 小节里，这是最容易听懂的结构。'
        };
      }
      if (optionId === 'ABAC') {
        return {
          fits: toneKey === 'release',
          message: '更开放，但需要更强的动机；如果动机不够清楚，会散。'
        };
      }
      return {
        fits: toneKey === 'calm',
        message: '静态适合冥想，但容易没有变化；至少在第 5 小节加一个音色变化。'
      };
    }

    return { fits: false, message: '' };
  }

  // ============================================================
  // 7. 参数反馈
  // ============================================================

  function evaluateParams(settings, analysis) {
    const tone = TONE_PROFILES[analysis.toneKey] || TONE_PROFILES['孤独'];
    const messages = [];
    let score = 3;

    if (settings.tempo < tone.tempo[0] - 4 || settings.tempo > tone.tempo[1] + 4) {
      messages.push('速度有点偏。你的意图是 ' + tone.tempoText + '。');
      score -= 1;
    } else {
      messages.push('速度在 ' + tone.tempoText + ' 附近，和你的意图对得上。');
    }

    if (tone.key === 'lonely' || tone.key === 'tired' || tone.key === 'memory') {
      if (settings.scale === 'C major') {
        messages.push('大调偏亮，试试 A 小调或多利亚，夜色会更收。');
        score -= 1;
      } else {
        messages.push('这个调式能撑住“夜色”，不会太悲。');
      }
    }

    if (tone.key === 'tension') {
      if (settings.density < 3) {
        messages.push('还不够密。紧张需要固定音型，可以再加一点。');
        score -= 1;
      } else {
        messages.push('密度够，紧张感立住了。');
      }
      if (settings.space > 0.45) {
        messages.push('混响太远，紧张感会散。试试 15–25%。');
        score -= 1;
      }
    } else {
      if (settings.density > 3) {
        messages.push('音符有点多，留白会更有空间。');
        score -= 1;
      } else {
        messages.push('密度克制，空间留出来了。');
      }
      if (settings.space < 0.24) {
        messages.push('空间有点干，试试 30–40% 混响。');
        score -= 1;
      }
    }

    if (typeof settings.bassLevel === 'number') {
      if (settings.bassLevel < 0.3) {
        messages.push('低频太弱，夜路会飘。');
        score -= 1;
      } else if (settings.bassLevel > 0.82) {
        messages.push('低频压过旋律了，留一点给高音。');
        score -= 1;
      }
    }

    return {
      score: Math.max(1, Math.min(3, score)),
      messages: messages
    };
  }

  // ============================================================
  // 8. 动机检查
  // ============================================================

  function evaluateMotif(notes, analysis) {
    const list = Array.isArray(notes) ? notes : [];
    const messages = [];

    if (list.length < 3) {
      return {
        ok: false,
        messages: ['先写 3 个音，形成一个动机。不要先写一整段。'],
        suggestion: '选 3 个音，放在第 1 小节。'
      };
    }
    if (list.length > 8) {
      return {
        ok: false,
        messages: ['动机太散了。先留 3–5 个音，重复比堆叠更有用。'],
        suggestion: '删到 5 个音以内，再听一遍。'
      };
    }

    const firstHalf = list.filter(function (n) { return n.bar < 2; });
    const secondHalf = list.filter(function (n) { return n.bar >= 2; });

    if (secondHalf.length === 0) {
      messages.push('动机有了，但还没回来。把第 1 小节的 3 个音搬到第 3 小节。');
    } else {
      messages.push('有重复，动机开始成立了。');
    }

    if (firstHalf.length && secondHalf.length) {
      const avgFirst = firstHalf.reduce(function (s, n) { return s + n.pitch; }, 0) / firstHalf.length;
      const avgSecond = secondHalf.reduce(function (s, n) { return s + n.pitch; }, 0) / secondHalf.length;
      if (avgSecond > avgFirst + 2 && (toneKeyOf(analysis) === 'lonely' || toneKeyOf(analysis) === 'tired')) {
        messages.push('旋律在往上。试试把最后两个音降下来，语气会更软。');
      }
      if (Math.abs(avgSecond - avgFirst) <= 2) {
        messages.push('重复的音区很稳，像走路。');
      }
    }

    return {
      ok: secondHalf.length > 0,
      messages: messages,
      suggestion: secondHalf.length ? '再听一遍：它像脚步，还是像一句没说完的话？' : '把第 1 小节的动机重复到第 3 小节。'
    };
  }

  // ============================================================
  // 9. 生成 4 小节 / 8 小节音频配置
  // ============================================================

  const PROGRESSIONS = {
    lonely: ['Am', 'F', 'Dm', 'Em'],
    tired: ['Am', 'F', 'Dm', 'Em'],
    calm: ['Am', 'F', 'C', 'G'],
    release: ['C', 'G', 'Am', 'F'],
    tension: ['Em', 'C', 'Am', 'Em'],
    memory: ['Am', 'F', 'Dm', 'Em']
  };

  const MOTIFS = {
    'A minor': [69, 72, 71, 67],
    'C major': [72, 74, 76, 74],
    'D dorian': [62, 65, 69, 67],
    'E minor': [64, 67, 71, 69]
  };

  const BASS_FOR_CHORD = {
    Am: 'A2',
    F: 'F2',
    Dm: 'D3',
    Em: 'E3',
    C: 'C3',
    G: 'G2',
    E: 'E3'
  };

  const DENSITY_STEPS = [0, 4, 2, 6, 1, 5];

  function buildParamsLoop(settings, analysis) {
    const tone = TONE_PROFILES[analysis.toneKey] || TONE_PROFILES['孤独'];
    const progression = PROGRESSIONS[tone.key] || PROGRESSIONS.lonely;
    const scale = settings.scale || tone.scale;
    const motif = MOTIFS[scale] || MOTIFS['A minor'];
    const density = Math.max(1, Math.min(6, settings.density || 2));
    const bars = 4;
    const melody = [];

    for (let bar = 0; bar < bars; bar += 1) {
      for (let i = 0; i < density; i += 1) {
        melody.push({
          bar: bar,
          step: DENSITY_STEPS[i % DENSITY_STEPS.length],
          pitch: motif[i % motif.length]
        });
      }
    }

    return {
      bars: bars,
      tempo: settings.tempo || Math.round((tone.tempo[0] + tone.tempo[1]) / 2),
      space: typeof settings.space === 'number' ? settings.space : 0.34,
      bassLevel: typeof settings.bassLevel === 'number' ? settings.bassLevel : 0.54,
      pulse: settings.pulse || 1,
      melody: melody,
      chords: progression,
      bass: progression.map(function (chord) { return BASS_FOR_CHORD[chord] || 'A2'; })
    };
  }

  function buildChoiceLoop(lessonId, optionId, analysis) {
    if (lessonId === 'minor-color') {
      const options = getChoiceOptions(lessonId, analysis);
      const option = options.filter(function (o) { return o.id === optionId; })[0] || options[0];
      return buildParamsLoop({
        tempo: option.config.tempo,
        scale: option.config.scale,
        density: option.config.density,
        space: option.config.space
      }, {
        toneKey: option.config.scale === 'C major' ? 'release' : analysis.toneKey
      });
    }

    if (lessonId === 'space') {
      const options = getChoiceOptions(lessonId, analysis);
      const option = options.filter(function (o) { return o.id === optionId; })[0] || options[0];
      return buildParamsLoop(option.config, analysis);
    }

    if (lessonId === 'rhythm') {
      const options = getChoiceOptions(lessonId, analysis);
      const option = options.filter(function (o) { return o.id === optionId; })[0] || options[0];
      const base = buildParamsLoop({ tempo: option.config.tempo, scale: toneKeyOf(analysis) === 'tension' ? 'E minor' : 'A minor', density: 3, space: 0.24 }, analysis);
      const steps = option.config.rhythm === 'syncopated' ? [1, 3, 5, 7] : option.config.rhythm === 'half-time' ? [0, 6] : [0, 4];
      base.melody = base.melody.map(function (n, i) {
        return { bar: n.bar, step: steps[i % steps.length], pitch: n.pitch };
      });
      return base;
    }

    if (lessonId === 'structure') {
      const options = getChoiceOptions(lessonId, analysis);
      const option = options.filter(function (o) { return o.id === optionId; })[0] || options[0];
      const base = buildParamsLoop({ tempo: 72, scale: toneKeyOf(analysis) === 'tension' ? 'E minor' : 'A minor', density: 2, space: 0.3 }, analysis);
      const motif = MOTIFS[base.scale] || MOTIFS['A minor'];
      const melody = [];

      function addBar(bar, notes, transpose) {
        notes.forEach(function (pitch, i) {
          melody.push({
            bar: bar,
            step: [0, 2, 4][i % 3],
            pitch: pitch + (transpose || 0)
          });
        });
      }

      if (option.id === 'AABA') {
        addBar(0, motif.slice(0, 3), 0);
        addBar(1, motif.slice(0, 3), 0);
        addBar(2, motif.slice(0, 3), -3);
        addBar(3, motif.slice(0, 3), -3);
        addBar(4, motif.slice(0, 3), 3);
        addBar(5, motif.slice(0, 3), 3);
        addBar(6, motif.slice(0, 3), 0);
        addBar(7, motif.slice(0, 3), 0);
      } else if (option.id === 'ABAC') {
        addBar(0, motif.slice(0, 3), 0);
        addBar(1, motif.slice(0, 3), 0);
        addBar(2, motif.slice(0, 3), -3);
        addBar(3, motif.slice(0, 3), -3);
        addBar(4, motif.slice(0, 3), 0);
        addBar(5, motif.slice(0, 3), 0);
        addBar(6, motif.slice(0, 3), 5);
        addBar(7, motif.slice(0, 3), 5);
      } else {
        for (let bar = 0; bar < 8; bar += 1) addBar(bar, motif.slice(0, 3), 0);
      }

      return {
        bars: 8,
        tempo: 72,
        space: 0.3,
        bassLevel: 0.54,
        pulse: 1,
        melody: melody,
        chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'],
        bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'E3']
      };
    }

    return null;
  }

  function buildMotifLoop(notes, analysis) {
    const scale = toneKeyOf(analysis) === 'tension' ? 'E minor' : 'A minor';
    return {
      bars: 4,
      tempo: 72,
      space: 0.34,
      bassLevel: 0.44,
      pulse: 1,
      melody: notes.map(function (n) {
        return { bar: n.bar, step: n.step, pitch: n.pitch };
      }),
      chords: ['Am', 'F', 'Dm', 'Em'],
      bass: ['A2', 'F2', 'D3', 'E3']
    };
  }

  // ============================================================
  // 10. 导出
  // ============================================================

  return {
    TONE_PROFILES: TONE_PROFILES,
    SKILLS: SKILLS,
    LESSON_LIBRARY: LESSON_LIBRARY,
    normalizeCapture: normalizeCapture,
    analyzeInspiration: analyzeInspiration,
    buildLearningPlan: buildLearningPlan,
    getLesson: getLesson,
    getChoiceOptions: getChoiceOptions,
    evaluateChoice: evaluateChoice,
    evaluateParams: evaluateParams,
    evaluateMotif: evaluateMotif,
    buildParamsLoop: buildParamsLoop,
    buildChoiceLoop: buildChoiceLoop,
    buildMotifLoop: buildMotifLoop
  };
});
