/*
 * 从灵感到第一课 · UI
 * ------------------------------------------------------------
 * 路径：捕获 → AI 分析 → 学习规划 → 上课
 * 所有课程用规则生成，音频用 Web Audio 合成器播放。
 */
(function () {
  'use strict';

  const J = window.JourneyLogic;
  const L = window.MusicLogic;
  if (!J || !L) {
    console.error('JourneyLogic 或 MusicLogic 未加载');
    return;
  }

  const $ = function (id) { return document.getElementById(id); };
  const STORAGE_KEY = 'music-learning-journey-v1';
  const SYSTEM_STORAGE_KEY = 'music-learning-system-v1';
  const SYSTEM_ROUTE = ['emotion-map', 'minor-color', 'space', 'motif', 'low-pulse', 'reverb', 'structure', 'finish'];
  const SYSTEM_CAPTURE = {
    text: '系统学习路线',
    scene: '系统学习',
    feelings: ['孤独'],
    styles: ['氛围电子'],
    level: '完全零基础'
  };
  const SYSTEM_STAGE_TITLES = ['表达地基', '夜路与动机', '低频与空间', '8 小节成品'];
  const SYSTEM_STAGE_SUBTITLES = ['先把感受变成 4 个选择', '让和声、节奏和空间服务意图', '把音色做成你想要的空间', '把 8 小节收成一个作品'];

  const SAMPLES = [
    {
      text: '凌晨下班回家，路灯把影子拉得很长。我想做一首孤独但不悲伤的歌，像在夜里慢慢走。',
      scene: '凌晨回家',
      feelings: ['孤独', '平静'],
      styles: ['氛围电子', '低保真'],
      level: '完全零基础'
    },
    {
      text: '门还没开，心跳很快。我想做一段绷紧的、不解决的音乐，像有人站在门外。',
      scene: '门口',
      feelings: ['紧张'],
      styles: ['电子'],
      level: '完全零基础'
    },
    {
      text: '夏天结束的那天，我们在车站告别。我想做一首温柔但有点舍不得的歌。',
      scene: '夏天结束',
      feelings: ['怀念', '释然'],
      styles: ['城市流行', '电影感'],
      level: '会一点乐器'
    }
  ];

  const els = {
    stepper: $('stepper'),
    resetBtn: $('reset-btn'),
    panels: {
      1: $('panel-capture'),
      2: $('panel-analysis'),
      3: $('panel-plan'),
      4: $('panel-learn')
    },
    inspirationText: $('inspiration-text'),
    sceneInput: $('scene-input'),
    levelSelect: $('level-select'),
    feelingChips: $('feeling-chips'),
    styleChips: $('style-chips'),
    analyzeBtn: $('analyze-btn'),
    exampleBtn: $('example-btn'),
    analysisSummary: $('analysis-summary'),
    keywordList: $('keyword-list'),
    directionGrid: $('direction-grid'),
    analysisNote: $('analysis-note'),
    gapSummary: $('gap-summary'),
    skillList: $('skill-list'),
    planBtn: $('plan-btn'),
    planGoal: $('plan-goal'),
    planTimeline: $('plan-timeline'),
    startFirstBtn: $('start-first-btn'),
    learnTitle: $('learn-title'),
    progressFill: $('progress-fill'),
    progressText: $('progress-text'),
    lessonOutline: $('lesson-outline'),
    lessonStage: $('lesson-stage'),
    coachPanel: $('coach-panel'),
    toast: $('toast')
  };

  const audio = new window.JourneyAudio();

  const state = {
    step: 1,
    systemMode: false,
    storageKey: STORAGE_KEY,
    sampleIndex: 0,
    capture: Object.assign({}, SAMPLES[0]),
    analysis: null,
    plan: null,
    activeLessonId: null,
    progress: { completed: [], currentLessonId: null },
    exercise: null,
    toastTimer: null
  };


  // ============================================================
  // 工具
  // ============================================================

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2600);
  }

  function save() {
    try {
      localStorage.setItem(state.storageKey, JSON.stringify({
        step: state.step,
        capture: state.capture,
        analysis: state.analysis,
        plan: state.plan,
        activeLessonId: state.activeLessonId,
        progress: state.progress,
        exercise: state.exercise
      }));
    } catch (err) {
      console.warn('save failed', err);
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(state.storageKey);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (saved.capture) state.capture = saved.capture;
      if (saved.analysis) state.analysis = saved.analysis;
      if (saved.plan) state.plan = saved.plan;
      if (saved.progress) state.progress = saved.progress;
      if (saved.activeLessonId) state.activeLessonId = saved.activeLessonId;
      if (saved.exercise) state.exercise = saved.exercise;
      state.step = saved.step || 1;
      return true;
    } catch (err) {
      console.warn('load failed', err);
      return false;
    }
  }

  // ============================================================
  // 步骤切换
  // ============================================================

  function maxReached() {
    if (state.activeLessonId || state.progress.currentLessonId) return 4;
    if (state.plan) return 3;
    if (state.analysis) return 2;
    return 1;
  }

  function showStep(step) {
    state.step = step;
    Object.keys(els.panels).forEach(function (key) {
      els.panels[key].hidden = Number(key) !== step;
    });
    Array.from(els.stepper.children).forEach(function (button) {
      button.classList.toggle('active', Number(button.dataset.step) === step);
    });
    audio.stop();
    save();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ============================================================
  // 捕获表单
  // ============================================================

  function fillForm(capture) {
    const safe = J.normalizeCapture(capture);
    els.inspirationText.value = safe.text || SAMPLES[0].text;
    els.sceneInput.value = safe.scene;
    els.levelSelect.value = safe.level;
    state.capture = {
      text: els.inspirationText.value,
      scene: els.sceneInput.value,
      feelings: safe.feelings.slice(),
      styles: safe.styles.length ? safe.styles.slice() : ['氛围电子'],
      level: safe.level
    };
    renderChips();
  }

  function renderChips() {
    Array.from(els.feelingChips.children).forEach(function (chip) {
      chip.classList.toggle('active', state.capture.feelings.indexOf(chip.dataset.feeling) !== -1);
    });
    Array.from(els.styleChips.children).forEach(function (chip) {
      chip.classList.toggle('active', state.capture.styles.indexOf(chip.dataset.style) !== -1);
    });
  }

  function readCapture() {
    return {
      text: els.inspirationText.value.trim(),
      scene: els.sceneInput.value.trim() || '凌晨回家',
      feelings: state.capture.feelings.slice(),
      styles: state.capture.styles.slice(),
      level: els.levelSelect.value
    };
  }

  function bindCapture() {
    Array.from(els.feelingChips.children).forEach(function (chip) {
      chip.addEventListener('click', function () {
        const feeling = chip.dataset.feeling;
        const index = state.capture.feelings.indexOf(feeling);
        if (index !== -1) {
          if (state.capture.feelings.length === 1) {
            toast('至少保留一个感受');
            return;
          }
          state.capture.feelings.splice(index, 1);
        } else {
          if (state.capture.feelings.length >= 2) {
            state.capture.feelings.shift();
          }
          state.capture.feelings.push(feeling);
        }
        renderChips();
        save();
      });
    });

    Array.from(els.styleChips.children).forEach(function (chip) {
      chip.addEventListener('click', function () {
        const style = chip.dataset.style;
        if (style === '不确定') {
          state.capture.styles = ['不确定'];
          renderChips();
          save();
          return;
        }
        const uncertainIndex = state.capture.styles.indexOf('不确定');
        if (uncertainIndex !== -1) state.capture.styles.splice(uncertainIndex, 1);

        const index = state.capture.styles.indexOf(style);
        if (index !== -1) {
          if (state.capture.styles.length === 1) {
            toast('至少保留一个声音方向');
            return;
          }
          state.capture.styles.splice(index, 1);
        } else {
          if (state.capture.styles.length >= 3) state.capture.styles.shift();
          state.capture.styles.push(style);
        }
        renderChips();
        save();
      });
    });

    els.inspirationText.addEventListener('input', function () {
      state.capture.text = els.inspirationText.value;
      save();
    });
    els.sceneInput.addEventListener('input', function () {
      state.capture.scene = els.sceneInput.value;
      save();
    });
    els.levelSelect.addEventListener('change', function () {
      state.capture.level = els.levelSelect.value;
      save();
    });

    els.exampleBtn.addEventListener('click', function () {
      state.sampleIndex = (state.sampleIndex + 1) % SAMPLES.length;
      fillForm(SAMPLES[state.sampleIndex]);
      save();
      toast('换了一个例子，可以直接改');
    });

    els.analyzeBtn.addEventListener('click', analyze);
  }

  // ============================================================
  // 步骤 2：分析
  // ============================================================

  function analyze() {
    const capture = readCapture();
    if (capture.text.length < 4) {
      toast('先写一句话，哪怕只有几个字');
      els.inspirationText.focus();
      return;
    }
    state.capture = capture;
    state.analysis = J.analyzeInspiration(capture);
    state.plan = null;
    state.activeLessonId = null;
    state.progress = { completed: [], currentLessonId: null };
    state.exercise = null;
    renderAnalysis();
    showStep(2);
    toast('AI 读完了。先看它读到了什么。');
  }

  function renderAnalysis() {
    const a = state.analysis;
    if (!a) return;

    els.analysisSummary.textContent = a.summary;
    els.gapSummary.textContent = a.gapSummary;

    clear(els.keywordList);
    a.keywords.forEach(function (word) {
      els.keywordList.appendChild(el('span', 'keyword', word));
    });

    clear(els.directionGrid);
    const directionItems = [
      ['速度', a.direction.tempoText],
      ['调式', a.direction.scaleText],
      ['织体', a.direction.texture],
      ['低频', a.direction.lowEnd],
      ['空间', a.direction.space],
      ['律动', a.direction.rhythm]
    ];
    directionItems.forEach(function (item) {
      const box = el('div', 'direction-item');
      box.appendChild(el('span', '', item[0]));
      box.appendChild(el('b', '', item[1]));
      els.directionGrid.appendChild(box);
    });

    const notes = {
      lonely: '你不需要先学完整乐理。先把速度、调式、密度、空间定下来；小调和留白够你做出第一版。',
      tired: '先把重量落下来：低音区、长音、少动。和声不用复杂。',
      calm: '先让呼吸变慢：慢速、长音、重复。不要急着加鼓。',
      release: '先把旋律抬起来，再打开结尾；和声可以晚一点学。',
      tension: '先把低频和节奏立住，再谈和声。紧张来自持续和错位，不是音多。',
      memory: '先用留白和复古音色把时间感做出来；和声可以简单。'
    };
    clear(els.analysisNote);
    const note = el('div');
    note.appendChild(el('strong', '', 'AI 判断'));
    note.appendChild(document.createTextNode('：' + (notes[a.tone.key] || notes.lonely)));
    els.analysisNote.appendChild(note);

    clear(els.skillList);
    a.skillNeeds.forEach(function (skill) {
      const row = el('div', 'skill-row');
      const body = el('div');
      body.appendChild(el('h3', '', skill.title));
      body.appendChild(el('p', '', skill.why));
      const status = el('span', 'status ' + statusClass(skill.status), skill.status);
      row.append(body, status);
      els.skillList.appendChild(row);
    });
  }

  function statusClass(status) {
    if (status === '必学') return 'core';
    if (status === '选学') return 'optional';
    if (status === '部分具备') return 'partial';
    if (status === '已具备') return 'ready';
    if (status === '复习') return 'partial';
    return 'optional';
  }

  // ============================================================
  // 步骤 3：规划
  // ============================================================

  function makePlan() {
    if (!state.analysis) return;
    state.plan = J.buildLearningPlan(state.analysis, state.capture);
    state.activeLessonId = state.plan.startLessonId;
    state.progress.currentLessonId = state.plan.startLessonId;
    state.exercise = null;
    renderPlan();
    showStep(3);
    toast('规划好了。先学能立刻用上的。');
  }

  function renderPlan() {
    const plan = state.plan;
    if (!plan) return;

    clear(els.planGoal);
    const intro = el('div');
    intro.appendChild(el('span', 'eyebrow', '目标'));
    intro.appendChild(el('h2', '', plan.goal));
    intro.appendChild(el('p', '', plan.why));
    const meta = el('div', 'goal-meta');
    meta.appendChild(el('span', '', '4 个阶段'));
    meta.appendChild(el('span', '', plan.lessons.length + ' 节课'));
    meta.appendChild(el('span', '', '约 ' + plan.totalMinutes + ' 分钟'));
    els.planGoal.append(intro, meta);

    clear(els.planTimeline);
    plan.stages.forEach(function (stage) {
      const block = el('div', 'stage-block');
      const head = el('div', 'stage-head');
      head.appendChild(el('h2', '', stage.title));
      head.appendChild(el('span', '', stage.subtitle));
      block.appendChild(head);

      const lessons = el('div', 'stage-lessons');
      stage.lessons.forEach(function (lesson) {
        const card = el('article', 'plan-lesson' + (lesson.id === plan.startLessonId ? ' first' : ''));
        const top = el('div', 'plan-lesson-top');
        top.appendChild(el('div', 'plan-order', String(lesson.order)));
        top.appendChild(el('h3', '', lesson.title));
        card.appendChild(top);
        card.appendChild(el('div', 'meta', lesson.duration + ' · ' + (lesson.stageTitle || '')));
        card.appendChild(el('p', 'outcome', lesson.outcome));
        const button = el('button', 'ghost small', '开始');
        button.type = 'button';
        button.addEventListener('click', function () { startLesson(lesson.id); });
        card.appendChild(button);
        lessons.appendChild(card);
      });

      block.appendChild(lessons);
      els.planTimeline.appendChild(block);
    });
  }

  // ============================================================
  // 步骤 4：上课
  // ============================================================

  function buildSystemPlan() {
    const analysis = J.analyzeInspiration(SYSTEM_CAPTURE);
    const lessons = SYSTEM_ROUTE.map(function (id, index) {
      const lesson = J.getLesson(id, analysis);
      lesson.order = index + 1;
      lesson.stageIndex = Math.floor(index / 2);
      lesson.stageTitle = SYSTEM_STAGE_TITLES[Math.floor(index / 2)];
      lesson.why = '系统路线第 ' + (index + 1) + ' 课：这一步练的是“' + lesson.title + '”。先做出来，再谈风格。';
      return lesson;
    });
    const stages = [0, 1, 2, 3].map(function (i) {
      return {
        title: SYSTEM_STAGE_TITLES[i],
        subtitle: SYSTEM_STAGE_SUBTITLES[i],
        lessons: lessons.slice(i * 2, i * 2 + 2)
      };
    });
    return {
      goal: '系统学习：从听见一首歌到做出 8 小节',
      totalMinutes: lessons.reduce(function (sum, lesson) { return sum + parseInt(lesson.duration, 10); }, 0),
      stages: stages,
      lessons: lessons,
      startLessonId: lessons[0].id,
      why: '按固定顺序走完基础能力；有想表达的东西时，再用 AI 路线规划。'
    };
  }

  function startLesson(lessonId) {
    if (!state.plan) return;
    const lesson = state.plan.lessons.filter(function (l) { return l.id === lessonId; })[0];
    if (!lesson) return;

    state.activeLessonId = lessonId;
    state.progress.currentLessonId = lessonId;
    state.exercise = createExerciseState(lesson);
    save();
    renderLearn();
    showStep(4);
    toast('第 ' + lesson.order + ' 课：' + lesson.title);
  }

  function createExerciseState(lesson) {
    if (lesson.exerciseType === 'params') {
      return { type: 'params', settings: Object.assign({}, lesson.exercise.defaults), feedback: null };
    }
    if (lesson.exerciseType === 'choice') {
      return { type: 'choice', selected: null, feedback: null };
    }
    if (lesson.exerciseType === 'motif') {
      return { type: 'motif', notes: [], feedback: null };
    }
    if (lesson.exerciseType === 'checklist') {
      return { type: 'checklist', checked: {} };
    }
    return { type: 'none' };
  }

  function renderLearn() {
    renderOutline();
    renderLesson();
    renderCoach();
    renderProgress();
  }

  function renderOutline() {
    const plan = state.plan;
    if (!plan) return;
    clear(els.lessonOutline);

    plan.stages.forEach(function (stage) {
      const block = el('div', 'outline-stage');
      block.appendChild(el('h3', '', stage.title));
      stage.lessons.forEach(function (lesson) {
        const done = state.progress.completed.indexOf(lesson.id) !== -1;
        const active = lesson.id === state.activeLessonId;
        const button = el('button', 'outline-item' + (active ? ' active' : '') + (done ? ' done' : ''));
        button.type = 'button';
        const dot = el('span', 'outline-dot', done ? '✓' : String(lesson.order));
        button.append(dot, el('span', '', lesson.title));
        button.addEventListener('click', function () { startLesson(lesson.id); });
        block.appendChild(button);
      });
      els.lessonOutline.appendChild(block);
    });
  }

  function renderProgress() {
    const total = state.plan ? state.plan.lessons.length : 8;
    const done = state.progress.completed.length;
    els.progressText.textContent = done + ' / ' + total;
    els.progressFill.style.width = Math.round((done / total) * 100) + '%';
    if (state.plan) {
      const lesson = state.plan.lessons.filter(function (l) { return l.id === state.activeLessonId; })[0];
      els.learnTitle.textContent = lesson ? '第 ' + lesson.order + ' 课 · ' + lesson.title : '开始上课';
    }
  }

  function renderLesson() {
    const lesson = state.currentLesson();
    if (!lesson) return;
    clear(els.lessonStage);

    els.lessonStage.appendChild(el('div', 'lesson-kicker', '第 ' + lesson.order + ' 课 · ' + (lesson.stageTitle || '')));
    els.lessonStage.appendChild(el('h2', '', lesson.title));
    els.lessonStage.appendChild(el('p', 'lesson-why', lesson.why));
    els.lessonStage.appendChild(el('p', 'lesson-goal', '本课产出：' + lesson.outcome));

    const exerciseBox = el('div', 'lesson-exercise');
    const titleRow = el('div', 'exercise-title');
    titleRow.appendChild(el('h3', '', '练习'));
    titleRow.appendChild(el('span', '', exerciseLabel(lesson.exerciseType)));
    exerciseBox.appendChild(titleRow);

    if (lesson.exerciseType === 'params') {
      renderParams(exerciseBox, lesson);
    } else if (lesson.exerciseType === 'choice') {
      renderChoice(exerciseBox, lesson);
    } else if (lesson.exerciseType === 'motif') {
      renderMotif(exerciseBox, lesson);
    } else if (lesson.exerciseType === 'checklist') {
      renderChecklist(exerciseBox, lesson);
    }

    els.lessonStage.appendChild(exerciseBox);

    const actions = el('div', 'lesson-actions');
    const playHint = el('span', 'muted', '先试，再改。每个决定都由你做。');
    const completeBtn = el('button', 'primary', state.progress.completed.indexOf(lesson.id) !== -1 ? '再听一次，或进入下一课' : '完成本课');
    completeBtn.type = 'button';
    completeBtn.addEventListener('click', completeLesson);
    actions.append(playHint, completeBtn);
    els.lessonStage.appendChild(actions);

    if (state.progress.completed.length >= state.plan.lessons.length) {
      const done = el('div', 'completion-card');
      done.appendChild(el('h3', '', '8 节课走完了'));
      done.appendChild(el('p', '', '现在去 8 小节工作室，把今天学的手段用回自己的草稿。'));
      const links = el('div', 'exercise-actions');
      const studio = el('a', 'primary', '去 8 小节工作室');
      studio.href = 'index.html';
      studio.style.textDecoration = 'none';
      links.appendChild(studio);
      done.appendChild(links);
      els.lessonStage.appendChild(done);
    }
  }

  function exerciseLabel(type) {
    if (type === 'params') return '调参数，听变化';
    if (type === 'choice') return '听 A/B，再选';
    if (type === 'motif') return '写 3 个音';
    if (type === 'checklist') return '收尾清单';
    return '';
  }

  // ---------- 参数练习 ----------

  function renderParams(container, lesson) {
    const ex = state.exercise;
    if (!ex || ex.type !== 'params') return;
    const settings = ex.settings;
    const controls = lesson.exercise.controls || [];

    const grid = el('div', 'param-grid');

    if (controls.indexOf('tempo') !== -1) {
      grid.appendChild(makeRange('速度', 'tempo', settings.tempo, 60, 110, 1, ' BPM', function (value) {
        settings.tempo = value;
        updateParamsFeedback();
      }));
    }
    if (controls.indexOf('scale') !== -1) {
      grid.appendChild(makeSelect('调式', 'scale', settings.scale, [
        ['A minor', 'A 小调'],
        ['C major', 'C 大调'],
        ['D dorian', 'D 多利亚'],
        ['E minor', 'E 小调']
      ], function (value) {
        settings.scale = value;
        updateParamsFeedback();
      }));
    }
    if (controls.indexOf('density') !== -1) {
      grid.appendChild(makeRange('密度', 'density', settings.density, 1, 6, 1, ' 个音/小节', function (value) {
        settings.density = value;
        updateParamsFeedback();
      }));
    }
    if (controls.indexOf('space') !== -1) {
      grid.appendChild(makeRange('空间', 'space', Math.round((settings.space || 0.3) * 100), 0, 100, 1, '%', function (value) {
        settings.space = value / 100;
        updateParamsFeedback();
      }));
    }
    if (controls.indexOf('bassLevel') !== -1) {
      grid.appendChild(makeRange('低频', 'bassLevel', Math.round((settings.bassLevel || 0.5) * 100), 0, 100, 1, '%', function (value) {
        settings.bassLevel = value / 100;
        updateParamsFeedback();
      }));
    }
    if (controls.indexOf('pulse') !== -1) {
      grid.appendChild(makeSelect('低频脉冲', 'pulse', String(settings.pulse || 1), [
        ['1', '整小节'],
        ['2', '半小节'],
        ['4', '每拍']
      ], function (value) {
        settings.pulse = Number(value);
        updateParamsFeedback();
      }));
    }

    container.appendChild(grid);

    const actions = el('div', 'exercise-actions');
    const playBtn = el('button', 'primary small', '播放我的设置');
    playBtn.type = 'button';
    playBtn.addEventListener('click', function () {
      const loop = J.buildParamsLoop(settings, state.analysis);
      audio.playLoop(loop);
      toast('播放你的设置；再改一个参数，听差异');
    });
    const stopBtn = el('button', 'ghost small', '停止');
    stopBtn.type = 'button';
    stopBtn.addEventListener('click', function () { audio.stop(); });
    actions.append(playBtn, stopBtn);
    container.appendChild(actions);

    updateParamsFeedback();
  }

  function makeRange(label, key, value, min, max, step, unit, onChange) {
    const row = el('div', 'param-row');
    const labelNode = el('label');
    labelNode.appendChild(el('span', '', label));
    const valueNode = el('b', '', value + unit);
    labelNode.appendChild(valueNode);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('input', function () {
      const next = Number(input.value);
      valueNode.textContent = next + unit;
      onChange(next);
      save();
    });
    row.append(labelNode, input);
    return row;
  }

  function makeSelect(label, key, value, options, onChange) {
    const row = el('div', 'param-row');
    const labelNode = el('label');
    labelNode.appendChild(el('span', '', label));
    const select = document.createElement('select');
    options.forEach(function (option) {
      const node = document.createElement('option');
      node.value = option[0];
      node.textContent = option[1];
      select.appendChild(node);
    });
    select.value = value;
    select.addEventListener('change', function () {
      onChange(select.value);
      save();
    });
    row.append(labelNode, select);
    return row;
  }

  function updateParamsFeedback() {
    if (!state.exercise || state.exercise.type !== 'params') return;
    state.exercise.feedback = J.evaluateParams(state.exercise.settings, state.analysis);
    renderCoach();
  }

  // ---------- 选择练习 ----------

  function renderChoice(container, lesson) {
    const ex = state.exercise;
    if (!ex || ex.type !== 'choice') return;
    const options = J.getChoiceOptions(lesson.id, state.analysis);
    const grid = el('div', 'choice-grid');

    options.forEach(function (option) {
      const card = el('div', 'choice-card' + (ex.selected === option.id ? ' selected' : ''));
      card.appendChild(el('h4', '', option.label));
      card.appendChild(el('p', '', option.desc));
      const actions = el('div', 'choice-actions');

      const listen = el('button', 'ghost small', '试听');
      listen.type = 'button';
      listen.addEventListener('click', function () {
        const loop = J.buildChoiceLoop(lesson.id, option.id, state.analysis);
        if (loop) audio.playLoop(loop);
        toast('试听：' + option.label);
      });

      const choose = el('button', 'primary small', ex.selected === option.id ? '已选' : '选这个');
      choose.type = 'button';
      choose.addEventListener('click', function () {
        ex.selected = option.id;
        ex.feedback = J.evaluateChoice(lesson.id, option.id, state.analysis);
        save();
        renderLearn();
      });

      actions.append(listen, choose);
      card.appendChild(actions);
      grid.appendChild(card);
    });

    container.appendChild(grid);
    container.appendChild(el('p', 'muted', '先听，再看它和你的意图合不合。没有唯一正确答案。'));
  }

  // ---------- 动机练习 ----------

  const MOTIF_PITCHES = [69, 67, 65, 64, 62, 60, 59, 57]; // A4 -> A3

  function renderMotif(container, lesson) {
    const ex = state.exercise;
    if (!ex || ex.type !== 'motif') return;

    const shell = el('div', 'mini-roll-shell');
    const labels = el('div', 'mini-pitch-labels');
    MOTIF_PITCHES.forEach(function (pitch) {
      labels.appendChild(el('div', 'mini-pitch-label', L.midiToName(pitch)));
    });
    const grid = el('div', 'mini-roll');

    for (let row = 0; row < MOTIF_PITCHES.length; row += 1) {
      for (let gs = 0; gs < 32; gs += 1) {
        const pitch = MOTIF_PITCHES[row];
        const bar = Math.floor(gs / 8);
        const step = gs % 8;
        const has = ex.notes.some(function (n) {
          return n.bar === bar && n.step === step && n.pitch === pitch;
        });
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'mini-cell' + (has ? ' on' : '') + (bar % 2 === 1 ? ' bar-alt' : '') + (gs % 8 === 0 ? ' bar-start' : '') + (gs % 2 === 0 ? ' beat-start' : '');
        cell.setAttribute('aria-label', '第 ' + (bar + 1) + ' 小节 第 ' + (step + 1) + ' 格');
        cell.addEventListener('click', function () {
          const index = ex.notes.findIndex(function (n) {
            return n.bar === bar && n.step === step && n.pitch === pitch;
          });
          if (index !== -1) {
            ex.notes.splice(index, 1);
          } else {
            ex.notes.push({ bar: bar, step: step, pitch: pitch });
          }
          ex.feedback = null;
          save();
          renderLesson();
          renderCoach();
        });
        grid.appendChild(cell);
      }
    }

    shell.append(labels, grid);
    container.appendChild(shell);
    container.appendChild(el('div', 'mini-labels', '上排音高更高 · 下排更低 · 第 1 小节 · 第 2 小节 · 第 3 小节 · 第 4 小节'));

    const actions = el('div', 'exercise-actions');
    const play = el('button', 'primary small', '播放动机');
    play.type = 'button';
    play.addEventListener('click', function () {
      if (!ex.notes.length) {
        toast('先在网格里点 3 个音');
        return;
      }
      audio.playLoop(J.buildMotifLoop(ex.notes, state.analysis));
      toast('播放你的动机');
    });

    const check = el('button', 'ghost small', '检查动机');
    check.type = 'button';
    check.addEventListener('click', function () {
      ex.feedback = J.evaluateMotif(ex.notes, state.analysis);
      save();
      renderCoach();
    });

    const stop = el('button', 'ghost small', '停止');
    stop.type = 'button';
    stop.addEventListener('click', function () { audio.stop(); });

    actions.append(play, check, stop);
    container.appendChild(actions);
    container.appendChild(el('p', 'muted', '先写 3 个音；把它们重复到第 3 小节。虚线建议不会自动写入。'));
  }

  // ---------- 收尾清单 ----------

  function renderChecklist(container, lesson) {
    const ex = state.exercise;
    if (!ex || ex.type !== 'checklist') return;
    const items = [
      ['export', '去 8 小节工作室导出 MIDI 或 JSON，把草稿拿到别的软件继续做。'],
      ['note', '写一句创作说明：这首 8 小节想表达什么？'],
      ['share', '发给一个朋友听，问他听到了什么。']
    ];
    const list = el('div', 'checklist');
    items.forEach(function (item) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!ex.checked[item[0]];
      input.addEventListener('change', function () {
        ex.checked[item[0]] = input.checked;
        save();
      });
      label.append(input, el('span', '', item[1]));
      list.appendChild(label);
    });
    container.appendChild(list);

    const actions = el('div', 'exercise-actions');
    const studio = el('a', 'ghost small', '打开 8 小节工作室');
    studio.href = 'index.html';
    studio.style.textDecoration = 'none';
    actions.appendChild(studio);
    container.appendChild(actions);

    container.appendChild(el('p', 'muted', '做完这三件事，这一课才算真正完成。'));
  }

  // ---------- 教练 ----------

  function renderCoach() {
    const lesson = state.currentLesson();
    if (!lesson) return;
    clear(els.coachPanel);
    els.coachPanel.appendChild(el('h2', '', 'AI 教练'));

    const why = el('div', 'coach-message');
    why.appendChild(el('span', 'coach-label', '为什么现在学'));
    why.appendChild(document.createTextNode(lesson.why));
    els.coachPanel.appendChild(why);

    const ex = state.exercise;
    if (ex && ex.feedback) {
      if (ex.type === 'params') {
        const box = el('div', 'coach-message ' + (ex.feedback.score >= 3 ? 'good' : ex.feedback.score === 2 ? '' : 'warn'));
        box.appendChild(el('span', 'coach-label', '参数反馈 · 匹配度 ' + '★'.repeat(ex.feedback.score) + '☆'.repeat(3 - ex.feedback.score)));
        const ul = document.createElement('ul');
        ex.feedback.messages.forEach(function (message) {
          ul.appendChild(el('li', '', message));
        });
        box.appendChild(ul);
        els.coachPanel.appendChild(box);
      } else if (ex.type === 'choice') {
        const box = el('div', 'coach-message ' + (ex.feedback.fits ? 'good' : 'warn'));
        box.appendChild(el('span', 'coach-label', '选择反馈'));
        box.appendChild(document.createTextNode(ex.feedback.message));
        els.coachPanel.appendChild(box);
      } else if (ex.type === 'motif') {
        const box = el('div', 'coach-message ' + (ex.feedback.ok ? 'good' : 'warn'));
        box.appendChild(el('span', 'coach-label', '动机反馈'));
        ex.feedback.messages.forEach(function (message, index) {
          if (index > 0) box.appendChild(document.createElement('br'));
          box.appendChild(document.createTextNode(message));
        });
        els.coachPanel.appendChild(box);
      }
    } else {
      const prompt = el('div', 'coach-message');
      prompt.appendChild(el('span', 'coach-label', '先做一步'));
      prompt.appendChild(document.createTextNode(
        lesson.exerciseType === 'params' ? '先动一个参数，再点播放。' :
        lesson.exerciseType === 'choice' ? '先听两个选项，再选。' :
        lesson.exerciseType === 'motif' ? '先在网格里点 3 个音。' :
        '先把清单上的事做一件。'
      ));
      els.coachPanel.appendChild(prompt);
    }

    const output = el('div', 'coach-message');
    output.appendChild(el('span', 'coach-label', '本课产出'));
    output.appendChild(document.createTextNode(lesson.outcome));
    els.coachPanel.appendChild(output);

    const note = el('div', 'coach-note');
    note.appendChild(el('strong', '', '边界'));
    note.appendChild(document.createTextNode('：AI 只指出问题、给候选；不写音符、不生成音频。所有决定由你做。'));
    els.coachPanel.appendChild(note);
  }

  // ============================================================
  // 完成课程
  // ============================================================

  function completeLesson() {
    if (!state.plan || !state.activeLessonId) return;
    if (state.progress.completed.indexOf(state.activeLessonId) === -1) {
      state.progress.completed.push(state.activeLessonId);
    }

    const lessons = state.plan.lessons;
    const index = lessons.findIndex(function (l) { return l.id === state.activeLessonId; });
    const next = lessons[index + 1];

    if (next) {
      state.activeLessonId = next.id;
      state.progress.currentLessonId = next.id;
      state.exercise = createExerciseState(next);
      save();
      renderLearn();
      syncCenterLink();
      toast('完成一课。下一课：' + next.title);
    } else {
      save();
      renderLearn();
      syncCenterLink();
      toast('8 节课走完了。去工作室把草稿做成作品。');
    }
  }

  // ============================================================
  // 事件绑定
  // ============================================================

  function bindNavigation() {
    Array.from(els.stepper.children).forEach(function (button) {
      button.addEventListener('click', function () {
        const step = Number(button.dataset.step);
        if (step > maxReached()) {
          toast('先完成上一步');
          return;
        }
        if (step === 4 && !state.activeLessonId && state.plan) {
          startLesson(state.plan.startLessonId);
          return;
        }
        showStep(step);
      });
    });

    document.querySelectorAll('[data-goto]').forEach(function (button) {
      button.addEventListener('click', function () {
        const step = Number(button.dataset.goto);
        if (step > maxReached()) return;
        showStep(step);
      });
    });

    els.planBtn.addEventListener('click', makePlan);
    els.startFirstBtn.addEventListener('click', function () {
      if (state.plan) startLesson(state.plan.startLessonId);
    });

    els.resetBtn.addEventListener('click', function () {
      if (!window.confirm('重新开始？当前分析和进度会清空。')) return;
      if (state.systemMode) {
        localStorage.removeItem(state.storageKey);
        window.location.reload();
        return;
      }
      localStorage.removeItem(state.storageKey);
      state.step = 1;
      state.sampleIndex = 0;
      state.capture = Object.assign({}, SAMPLES[0]);
      state.analysis = null;
      state.plan = null;
      state.activeLessonId = null;
      state.progress = { completed: [], currentLessonId: null };
      state.exercise = null;
      fillForm(state.capture);
      showStep(1);
      toast('已重新开始');
    });
  }

  // ============================================================
  // 启动
  // ============================================================

  function syncCenterLink() {
    const link = document.querySelector('.topbar-actions a[href^="center.html"]');
    if (!link || !state.capture) return;
    if (state.systemMode) {
      const systemParams = new URLSearchParams({
        system: '1',
        completed: state.progress.completed.join(','),
        active: state.activeLessonId || ''
      });
      link.href = 'center.html?' + systemParams.toString();
      return;
    }
    const params = new URLSearchParams({
      scene: state.capture.scene,
      text: state.capture.text,
      feelings: state.capture.feelings.join(','),
      styles: state.capture.styles.join(','),
      level: state.capture.level,
      completed: state.progress.completed.join(','),
      active: state.activeLessonId || ''
    });
    link.href = 'center.html?' + params.toString();
  }

  function currentLesson() {
    if (!state.plan || !state.activeLessonId) return null;
    return state.plan.lessons.filter(function (l) { return l.id === state.activeLessonId; })[0] || null;
  }

  // 暴露给内部方法
  state.currentLesson = currentLesson;

  function init() {
    const urlParams = new URLSearchParams(window.location.search);
    state.systemMode = urlParams.get('system') === '1';
    state.storageKey = state.systemMode ? SYSTEM_STORAGE_KEY : STORAGE_KEY;
    if (urlParams.get('no-transition') === '1') document.body.classList.add('no-transition');

    const restored = load();
    fillForm(state.capture);
    bindCapture();
    bindNavigation();

    // 系统学习模式：不经过 AI 规划，直接打开固定路线。
    if (state.systemMode) {
      if (!state.plan) {
        state.capture = SYSTEM_CAPTURE;
        state.analysis = J.analyzeInspiration(SYSTEM_CAPTURE);
        state.plan = buildSystemPlan();
        state.activeLessonId = state.plan.startLessonId;
        state.progress = { completed: [], currentLessonId: state.plan.startLessonId };
        state.exercise = null;
        fillForm(state.capture);
        renderAnalysis();
        renderPlan();
      }

      // 学习中心会通过 URL 带回系统进度；它比 localStorage 更可靠。
      if (urlParams.get('completed') !== null) {
        const completedParam = (urlParams.get('completed') || '').split(',').filter(Boolean);
        state.progress = {
          completed: completedParam,
          currentLessonId: state.progress.currentLessonId || state.plan.startLessonId
        };
      }
      const activeParam = urlParams.get('active');
      if (activeParam) state.activeLessonId = activeParam;

      document.body.classList.add('system-mode');
      const brandTitle = document.querySelector('.brand h1');
      const brandSub = document.querySelector('.brand p');
      if (brandTitle) brandTitle.textContent = '系统课程';
      if (brandSub) brandSub.textContent = '按固定路线学习';

      const systemLesson = urlParams.get('lesson');
      const target = systemLesson && state.plan.lessons.some(function (l) { return l.id === systemLesson; })
        ? systemLesson
        : (state.activeLessonId || state.plan.startLessonId);
      startLesson(target);
      return;
    }

    if (state.analysis) renderAnalysis();
    if (state.plan) renderPlan();
    if (state.activeLessonId && state.plan) {
      if (!state.exercise) {
        const lesson = currentLesson();
        if (lesson) state.exercise = createExerciseState(lesson);
      }
      renderLearn();
    }

    if (restored && state.step > 1) {
      showStep(Math.min(state.step, maxReached()));
      toast('已恢复上次进度');
    } else {
      showStep(1);
    }

    // 从学习中心跳转：?from=center 打开当前课；?lesson=<id> 打开指定课
    if (urlParams.get('from') === 'center' && !state.plan && urlParams.get('scene')) {
      const capture = {
        text: urlParams.get('text') || '',
        scene: urlParams.get('scene'),
        feelings: (urlParams.get('feelings') || '孤独').split(',').filter(Boolean),
        styles: (urlParams.get('styles') || '').split(',').filter(Boolean),
        level: urlParams.get('level') || '完全零基础'
      };
      state.capture = capture;
      state.analysis = J.analyzeInspiration(capture);
      state.plan = J.buildLearningPlan(state.analysis, capture);
      state.activeLessonId = state.plan.startLessonId;
      state.progress = { completed: [], currentLessonId: state.plan.startLessonId };
      state.exercise = null;
      fillForm(capture);
      renderAnalysis();
      renderPlan();
      startLesson(state.plan.startLessonId);
    }

    const lessonParam = urlParams.get('lesson');
    if (lessonParam && state.plan) {
      const exists = state.plan.lessons.some(function (l) { return l.id === lessonParam; });
      if (exists) startLesson(lessonParam);
    }
    syncCenterLink();

    // 无头浏览器截图/自测：?demo=analysis / plan / learn / learn-choice / learn-motif
    try {
      const demo = urlParams.get('demo');
      if (demo) {
        document.body.classList.add('no-transition');
        try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
        state.step = 1;
        state.capture = Object.assign({}, SAMPLES[0]);
        state.analysis = null;
        state.plan = null;
        state.activeLessonId = null;
        state.progress = { completed: [], currentLessonId: null };
        state.exercise = null;
        fillForm(state.capture);
      }
      if (demo === 'analysis') analyze();
      if (demo === 'plan') { analyze(); makePlan(); }
      if (demo === 'learn') { analyze(); makePlan(); startLesson(state.plan.startLessonId); }
      if (demo === 'learn-choice') { analyze(); makePlan(); startLesson('minor-color'); }
      if (demo === 'learn-motif') { analyze(); makePlan(); startLesson('motif'); }
      if (demo === 'learn-params') { analyze(); makePlan(); startLesson('emotion-map'); }
      if (demo === 'tense') { fillForm(SAMPLES[1]); analyze(); makePlan(); }
      if (demo === 'complete') { analyze(); makePlan(); startLesson(state.plan.startLessonId); completeLesson(); }
      if (demo === 'choice-selected') {
        analyze(); makePlan(); startLesson('minor-color');
        state.exercise.selected = 'A minor';
        state.exercise.feedback = J.evaluateChoice('minor-color', 'A minor', state.analysis);
        renderLearn();
      }
      if (demo === 'params-bad') {
        analyze(); makePlan(); startLesson('emotion-map');
        state.exercise.settings = { tempo: 102, scale: 'C major', density: 6, space: 0.05, bassLevel: 0.5 };
        updateParamsFeedback();
        renderLearn();
      }
    } catch (err) {
      console.warn('demo skipped', err);
    }
  }

  init();
})();
