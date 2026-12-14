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
    }
  };

  const INTENTS = {
    lonely: {
      key: 'lonely',
      label: '孤独 / 安静',
      keywords: ['孤独', '空', '冷', '安静', '失落', '一个人'],
      techniques: ['space', 'descending', 'minorColor', 'lowPulse', 'motif']
    },
    hope: {
      key: 'hope',
      label: '希望 / 释然',
      keywords: ['希望', '光', '亮', '松开', '释然', '重新', '开始', '呼吸'],
      techniques: ['lift', 'layer', 'openEnd', 'motif']
    },
    tension: {
      key: 'tension',
      label: '紧张 / 不安',
      keywords: ['紧张', '心跳', '压', '不安', '怕', '等', '追'],
      techniques: ['sync', 'fixedPattern', 'dissonance', 'lowPulse']
    },
    warm: {
      key: 'warm',
      label: '温柔 / 怀念',
      keywords: ['温柔', '暖', '旧', '照片', '想念', '告别', '夏天', '车站'],
      techniques: ['warm', 'stepwise', 'space', 'minorColor']
    },
    generic: {
      key: 'generic',
      label: '表达',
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
    }
  };

  function unique(list) {
    return list.filter(function (item, index) { return list.indexOf(item) === index; });
  }

  function classify(text) {
    const value = String(text || '');
    let best = INTENTS.generic;
    let bestHits = 0;
    Object.keys(INTENTS).forEach(function (key) {
      const intent = INTENTS[key];
      if (!intent.keywords.length) return;
      const hits = intent.keywords.filter(function (word) { return value.indexOf(word) !== -1; }).length;
      if (hits > bestHits) {
        best = intent;
        bestHits = hits;
      }
    });
    const keywords = unique(INTENTS.lonely.keywords.concat(
      INTENTS.hope.keywords,
      INTENTS.tension.keywords,
      INTENTS.warm.keywords
    ).filter(function (word) { return value.indexOf(word) !== -1; })).slice(0, 6);
    return {
      intent: best,
      keywords: keywords.length ? keywords : (best.keywords.length ? best.keywords.slice(0, 3) : ['表达']),
      hits: bestHits
    };
  }

  function routeLessonsForTarget(target) {
    const base = ['intent-map', 'space-descending', 'low-pulse', 'motif'];
    if (target === '完整 3 分钟歌') {
      return base.concat(['lyrics-hook', 'vocal-melody', 'structure', 'feedback', 'finish']);
    }
    if (target === '30 秒副歌') {
      return base.concat(['lyrics-hook', 'vocal-melody', 'structure', 'finish']);
    }
    if (target === '纯音乐') {
      return base.concat(['arrangement', 'mix', 'structure', 'finish']);
    }
    return base.concat(['structure', 'finish']);
  }

  function buildRoute(input) {
    const safe = input || {};
    const text = String(safe.text || '').trim();
    const classified = classify(text);
    const lessonIds = routeLessonsForTarget(safe.target || '8 小节草稿');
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
        order: index + 1
      };
    });

    const modeLabel = safe.mode === 'make' ? '我想做一种音乐'
      : safe.mode === 'express' ? '我想表达一件事'
      : '我有一个灵感';

    const short = text.length > 14 ? text.slice(0, 14) + '…' : text;
    const title = text
      ? (safe.mode === 'make' ? '做一首「' + short + '」' : '表达「' + short + '」')
      : '我的第一首表达';

    return {
      id: 'route-' + Date.now(),
      title: title,
      mode: safe.mode || 'inspiration',
      modeLabel: modeLabel,
      intentLabel: classified.intent.label,
      intentKey: classified.intent.key,
      keywords: classified.keywords,
      summary: 'AI 读到：' + classified.keywords.join('、') + '。不再按固定风格选课，而是从这些感受反推技法。',
      level: safe.level || '完全零基础',
      target: safe.target || '8 小节草稿',
      lessons: lessons,
      createdAt: new Date().toISOString()
    };
  }


  // ============================================================
  // 轻量工程层
  // ============================================================

  function createProject(route) {
    return {
      id: 'project-' + Date.now(),
      title: route ? route.title : '系统学习工程',
      bars: 8,
      tempo: 70,
      key: 'A minor',
      tracks: {
        melody: [],
        chords: ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'Dm', 'Em'],
        bass: ['A2', 'F2', 'D3', 'E3', 'A2', 'F2', 'D3', 'E3']
      },
      effects: { space: 0.34, density: 2, bassLevel: 0.48, pulse: 1 },
      versions: [],
      updatedAt: new Date().toISOString()
    };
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
    return {
      bars: 8,
      tempo: project.tempo,
      space: project.effects.space,
      bassLevel: project.effects.bassLevel,
      pulse: project.effects.pulse || 1,
      melody: project.tracks.melody.slice(),
      chords: project.tracks.chords.slice(),
      bass: project.tracks.bass.slice()
    };
  }

  function projectToMidiProject(project) {
    return {
      tempo: project.tempo,
      scale: project.key,
      melody: project.tracks.melody.slice(),
      chords: project.tracks.chords.slice(),
      bass: project.tracks.bass.slice()
    };
  }

  function analyzeProject(project) {
    const melody = project.tracks.melody;
    const messages = [];
    let level = 'good';

    if (melody.length < 3) {
      messages.push('先写 3 个音，让工程有一个可听的动机。');
      level = 'warn';
    }
    if (melody.length > 24) {
      messages.push('音符有点满，试试删掉一半，留出空间。');
      level = 'warn';
    }

    const first = melody.filter(function (n) { return n.bar < 4; });
    const second = melody.filter(function (n) { return n.bar >= 4; });
    if (first.length && second.length) {
      const avg = function (list) {
        return list.reduce(function (sum, n) { return sum + n.pitch; }, 0) / list.length;
      };
      if (avg(second) - avg(first) > 3) {
        messages.push('旋律整体上行；如果想收住，可以试试下行。');
        level = 'warn';
      }
    }

    const chords = project.tracks.chords.filter(Boolean);
    const minor = chords.filter(function (c) { return ['Am', 'Dm', 'Em'].indexOf(c) !== -1; }).length;
    const major = chords.length - minor;
    if (major > minor && chords.length) {
      messages.push('大和弦偏多；想要更收，可以换 2 个小和弦。');
      level = 'warn';
    }

    if (!messages.length) {
      messages.push('工程有旋律、和声、低频；下一步只改一个参数，听它怎么变。');
    }
    return { level: level, message: messages.join(' ') };
  }

  root.DEMO = {
    TECHNIQUES: TECHNIQUES,
    INTENTS: INTENTS,
    FRAGMENTS: FRAGMENTS,
    LESSONS: LESSONS,
    classify: classify,
    buildRoute: buildRoute,
    createProject: createProject,
    applyMotif: applyMotif,
    applyParams: applyParams,
    projectToLoopConfig: projectToLoopConfig,
    projectToMidiProject: projectToMidiProject,
    analyzeProject: analyzeProject
  };
})(window);
