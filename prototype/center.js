/*
 * 学习中心 · 主入口
 * ------------------------------------------------------------
 * 结构：
 *   学习中心（完整 6 阶段课程地图）
 *     └─ 灵感捕获（功能）→ AI 分析 → 生成学习路线 → 自动跳转到课程播放器
 *
 * AI 只做分析和路线规划；不写音符、不生成音频。
 */
(function () {
  'use strict';

  const J = window.JourneyLogic;
  const CURRICULUM = window.CENTER_CURRICULUM;
  const STORAGE_KEY = 'music-learning-journey-v1';
  const SYSTEM_STORAGE_KEY = 'music-learning-system-v1';

  // 系统学习路线：固定顺序，不依赖 AI 规划。
  const SYSTEM_ROUTE = ['emotion-map', 'minor-color', 'space', 'motif', 'low-pulse', 'reverb', 'structure', 'finish'];
  const SYSTEM_CAPTURE = {
    text: '系统学习路线',
    scene: '系统学习',
    feelings: ['孤独'],
    styles: ['氛围电子'],
    level: '完全零基础'
  };
  const SYSTEM_ANALYSIS = J.analyzeInspiration(SYSTEM_CAPTURE);
  const SYSTEM_STAGE_TITLES = ['表达地基', '夜路与动机', '低频与空间', '8 小节成品'];
  const SYSTEM_LESSONS = SYSTEM_ROUTE.map(function (id, index) {
    const lesson = J.getLesson(id, SYSTEM_ANALYSIS);
    lesson.order = index + 1;
    lesson.stageIndex = Math.floor(index / 2);
    lesson.stageTitle = SYSTEM_STAGE_TITLES[Math.floor(index / 2)];
    return lesson;
  });
  const SYSTEM_MINUTES = SYSTEM_LESSONS.reduce(function (sum, lesson) {
    return sum + parseInt(lesson.duration, 10);
  }, 0);

  if (!J || !CURRICULUM) {
    console.error('JourneyLogic 或 CENTER_CURRICULUM 未加载');
    return;
  }

  const $ = function (id) { return document.getElementById(id); };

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
    topAiRoute: $('top-ai-route'),
    heroSystem: $('hero-system'),
    heroAiRoute: $('hero-ai-route'),
    systemList: $('system-list'),
    systemProgressFill: $('system-progress-fill'),
    systemProgressText: $('system-progress-text'),
    routeTitle: $('route-title'),
    routeContent: $('route-content'),
    routeReplan: $('route-replan'),
    curriculumMeta: $('curriculum-meta'),
    stageList: $('stage-list'),
    progressTitle: $('progress-title'),
    progressFill: $('progress-fill'),
    progressSummary: $('progress-summary'),
    modal: $('capture-modal'),
    closeCapture: $('close-capture'),
    captureStep: $('capture-step'),
    analysisStep: $('analysis-step'),
    routeStep: $('route-step'),
    inspirationText: $('inspiration-text'),
    sceneInput: $('scene-input'),
    levelSelect: $('level-select'),
    feelingChips: $('feeling-chips'),
    styleChips: $('style-chips'),
    analyzeBtn: $('analyze-inspiration'),
    exampleBtn: $('example-btn'),
    modalSummary: $('modal-summary'),
    modalKeywords: $('modal-keywords'),
    modalDirection: $('modal-direction'),
    modalSkills: $('modal-skills'),
    generateRouteBtn: $('generate-route'),
    backToCapture: $('back-to-capture'),
    captureTitle: $('capture-title'),
    routeSuccessText: $('route-success-text'),
    routeSuccessMeta: $('route-success-meta'),
    startNow: $('start-now'),
    toast: $('toast')
  };

  const state = {
    saved: loadSaved(),
    system: null,
    capture: Object.assign({}, SAMPLES[0]),
    sampleIndex: 0,
    analysis: null,
    plan: null,
    routeTimer: null,
    demoMode: false,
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

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (!saved || !saved.plan || !saved.plan.lessons) return null;
      return saved;
    } catch (err) {
      console.warn('load saved failed', err);
      return null;
    }
  }

  function loadSystem() {
    try {
      const raw = localStorage.getItem(SYSTEM_STORAGE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (!saved || !saved.plan) return null;
      return {
        completed: saved.progress && Array.isArray(saved.progress.completed) ? saved.progress.completed : [],
        active: saved.activeLessonId || (saved.progress && saved.progress.currentLessonId) || null
      };
    } catch (err) {
      console.warn('load system failed', err);
      return null;
    }
  }

  function systemFromUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('system') !== '1') return null;
    const completed = (params.get('completed') || '').split(',').filter(Boolean);
    return {
      completed: completed,
      active: params.get('active') || null
    };
  }

  function savePayload(payload) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      state.saved = payload;
      return true;
    } catch (err) {
      console.warn('save payload failed', err);
      toast('浏览器没有保存权限，路线只在本次有效');
      state.saved = payload;
      return false;
    }
  }

  function plan() {
    return state.saved && state.saved.plan ? state.saved.plan : null;
  }

  function routeLessons() {
    const p = plan();
    return p ? p.lessons : [];
  }

  function completedIds() {
    return state.saved && state.saved.progress && Array.isArray(state.saved.progress.completed)
      ? state.saved.progress.completed
      : [];
  }

  function activeId() {
    if (state.saved && state.saved.activeLessonId) return state.saved.activeLessonId;
    if (state.saved && state.saved.progress && state.saved.progress.currentLessonId) {
      return state.saved.progress.currentLessonId;
    }
    return null;
  }

  function captureQuery(capture) {
    return new URLSearchParams({
      from: 'center',
      scene: capture.scene,
      text: capture.text,
      feelings: capture.feelings.join(','),
      styles: capture.styles.join(','),
      level: capture.level
    }).toString();
  }

  function routeFromUrl() {
    const params = new URLSearchParams(window.location.search);
    if (!params.get('scene')) return null;
    const capture = {
      text: params.get('text') || '',
      scene: params.get('scene'),
      feelings: (params.get('feelings') || '孤独').split(',').filter(Boolean),
      styles: (params.get('styles') || '').split(',').filter(Boolean),
      level: params.get('level') || '完全零基础'
    };
    const analysis = J.analyzeInspiration(capture);
    const plan = J.buildLearningPlan(analysis, capture);
    const completed = (params.get('completed') || '').split(',').filter(Boolean);
    const active = params.get('active') || plan.startLessonId;
    return {
      step: 4,
      capture: capture,
      analysis: analysis,
      plan: plan,
      activeLessonId: active,
      progress: { completed: completed, currentLessonId: active },
      exercise: null
    };
  }

  function goToLesson(lessonId) {
    const params = new URLSearchParams(captureQuery(state.capture));
    params.set('lesson', lessonId);
    window.location.href = 'journey.html?' + params.toString();
  }

  function goToJourney() {
    if (state.routeTimer) {
      clearTimeout(state.routeTimer);
      state.routeTimer = null;
    }
    window.location.href = 'journey.html?' + captureQuery(state.capture);
  }

  // ============================================================
  // 学习中心渲染
  // ============================================================

  function renderAll() {
    renderSystem();
    renderRoute();
    renderCurriculum();
    renderProgress();
  }

  function systemState() {
    return state.system || { completed: [], active: null };
  }

  function systemCompleted() {
    return systemState().completed || [];
  }

  function systemActive() {
    return systemState().active || null;
  }

  function goToSystemLesson(lessonId) {
    const params = new URLSearchParams({
      system: '1',
      lesson: lessonId,
      completed: systemCompleted().join(','),
      active: systemActive() || ''
    });
    window.location.href = 'journey.html?' + params.toString();
  }

  function renderSystem() {
    clear(els.systemList);
    const done = systemCompleted();
    const active = systemActive();

    SYSTEM_LESSONS.forEach(function (lesson) {
      const isDone = done.indexOf(lesson.id) !== -1;
      const isActive = lesson.id === active;
      const item = el('button', 'system-item' + (isDone ? ' done' : '') + (isActive ? ' active' : ''));
      item.type = 'button';
      item.appendChild(el('span', 'system-order', '第 ' + lesson.order + ' 课'));
      item.appendChild(el('h4', '', lesson.title));
      item.appendChild(el('span', '', lesson.duration + (isDone ? ' · 已完成' : isActive ? ' · 学习中' : '')));
      item.addEventListener('click', function () { goToSystemLesson(lesson.id); });
      els.systemList.appendChild(item);
    });

    const total = SYSTEM_LESSONS.length;
    els.systemProgressFill.style.width = Math.round((done.length / total) * 100) + '%';
    els.systemProgressText.textContent = done.length + ' / ' + total;
  }

  function renderRoute() {
    const p = plan();
    clear(els.routeContent);
    els.routeReplan.textContent = p ? '重新规划' : '从灵感开始';

    if (!p) {
      els.routeTitle.textContent = 'AI 路线规划';
      const empty = el('div', 'route-empty');
      const text = el('div');
      text.appendChild(el('p', '', '有想表达的东西？写一句话、一个画面或一种感觉。AI 会从完整课程里选一条 8 节课的最短路线，目标是帮你完成一次表达。'));
      const button = el('button', 'primary small', '从灵感开始');
      button.type = 'button';
      button.addEventListener('click', openCapture);
      empty.append(text, button);
      els.routeContent.appendChild(empty);
      return;
    }

    els.routeTitle.textContent = '我的 AI 路线';

    const done = completedIds();
    const meta = el('div', 'route-meta');
    meta.appendChild(el('span', '', p.goal));
    meta.appendChild(el('span', '', p.lessons.length + ' 节课'));
    meta.appendChild(el('span', '', '约 ' + p.totalMinutes + ' 分钟'));
    meta.appendChild(el('span', '', '已完成 ' + done.length + ' / ' + p.lessons.length));
    els.routeContent.appendChild(meta);

    const list = el('div', 'route-list');
    p.lessons.forEach(function (lesson, index) {
      const isDone = done.indexOf(lesson.id) !== -1;
      const isActive = lesson.id === activeId();
      const item = el('button', 'route-item' + (isDone ? ' done' : '') + (isActive ? ' active' : ''));
      item.type = 'button';
      item.appendChild(el('span', 'route-order', '第 ' + (index + 1) + ' 课'));
      item.appendChild(el('h4', '', lesson.title));
      item.appendChild(el('span', '', lesson.duration + (isDone ? ' · 已完成' : isActive ? ' · 学习中' : '')));
      item.addEventListener('click', function () { goToLesson(lesson.id); });
      list.appendChild(item);
    });
    els.routeContent.appendChild(list);

    const actions = el('div', 'route-actions');
    const current = p.lessons.filter(function (l) { return l.id === activeId(); })[0] || p.lessons[0];
    if (current) {
      const resume = el('button', 'primary small', done.length === p.lessons.length ? '路线完成，去工作室' : '继续：' + current.title);
      resume.type = 'button';
      resume.addEventListener('click', function () {
        if (done.length === p.lessons.length) {
          window.location.href = 'index.html';
        } else {
          goToLesson(current.id);
        }
      });
      actions.appendChild(resume);
    }
    const viewAll = el('a', 'ghost small', '查看完整课程');
    viewAll.href = '#curriculum';
    actions.appendChild(viewAll);
    els.routeContent.appendChild(actions);
  }

  function renderCurriculum() {
    clear(els.stageList);
    const p = plan();
    const aiIds = p ? p.lessons.map(function (l) { return l.id; }) : [];
    const aiDone = completedIds();
    const aiActive = activeId();
    const sysDone = systemCompleted();
    const sysActive = systemActive();
    const sysIds = SYSTEM_ROUTE;
    let total = 0;

    CURRICULUM.forEach(function (stage, stageIndex) {
      total += stage.lessons.length;
      const block = el('div', 'stage-block' + (stage.advanced ? ' advanced' : ''));
      if (stage.advanced) block.id = 'advanced-track';
      const header = el('div', 'stage-header');
      header.appendChild(el('div', 'stage-index', String(stageIndex + 1)));
      const headText = el('div');
      headText.appendChild(el('h3', '', stage.title));
      headText.appendChild(el('p', '', stage.subtitle));
      header.appendChild(headText);
      if (stage.advanced) header.appendChild(el('span', 'stage-badge', '进阶'));
      block.appendChild(header);

      const lessons = el('div', 'stage-lessons');
      stage.lessons.forEach(function (lesson) {
        const inSystem = sysIds.indexOf(lesson.id) !== -1;
        const inAI = aiIds.indexOf(lesson.id) !== -1;
        const isDone = (inSystem && sysDone.indexOf(lesson.id) !== -1) || (inAI && aiDone.indexOf(lesson.id) !== -1);
        const isActive = (inSystem && lesson.id === sysActive) || (inAI && lesson.id === aiActive);
        const card = el('div', 'curriculum-lesson' +
          (inSystem || inAI ? ' is-route' : '') +
          (isDone ? ' is-done' : '') +
          (isActive ? ' is-active' : ''));
        card.appendChild(el('h4', '', lesson.title));
        card.appendChild(el('div', 'lesson-meta', lesson.duration));
        card.appendChild(el('p', 'lesson-outcome', lesson.outcome));

        if (isDone) {
          card.appendChild(el('span', 'lesson-badge done', '已完成'));
        } else if (isActive) {
          card.appendChild(el('span', 'lesson-badge active', '学习中'));
        } else if (inSystem && inAI) {
          card.appendChild(el('span', 'lesson-badge route', '系统 + AI'));
        } else if (inSystem) {
          card.appendChild(el('span', 'lesson-badge route', '系统'));
        } else if (inAI) {
          card.appendChild(el('span', 'lesson-badge ai', 'AI 路线'));
        } else if (stage.advanced) {
          card.appendChild(el('span', 'lesson-badge advanced', '进阶'));
        }

        if (inSystem) {
          card.addEventListener('click', function () { goToSystemLesson(lesson.id); });
        } else if (inAI) {
          card.addEventListener('click', function () { goToLesson(lesson.id); });
        } else if (stage.advanced) {
          card.addEventListener('click', function () {
            toast('这节属于进阶轨道。先完成基础路线，或从灵感开始生成包含它的目标路线。');
          });
        } else {
          card.addEventListener('click', function () {
            toast('这节属于完整课程。先用系统路线，或从灵感开始生成一条 AI 路线。');
          });
        }
        lessons.appendChild(card);
      });
      block.appendChild(lessons);
      els.stageList.appendChild(block);
    });

    els.curriculumMeta.textContent = CURRICULUM.length + ' 个阶段 · ' + total + ' 节课（含进阶）';
  }

  function renderProgress() {
    const sysDone = systemCompleted();
    const sysTotal = SYSTEM_LESSONS.length;
    const current = SYSTEM_LESSONS.filter(function (l) { return l.id === systemActive(); })[0] ||
      SYSTEM_LESSONS.filter(function (l) { return sysDone.indexOf(l.id) === -1; })[0] ||
      SYSTEM_LESSONS[0];

    els.progressTitle.textContent = sysDone.length >= sysTotal ? '系统路线完成' : '系统学习进度';
    els.progressFill.style.width = Math.round((sysDone.length / sysTotal) * 100) + '%';

    let summary = sysDone.length >= sysTotal
      ? '8 节系统路线走完了。可以继续进阶轨道。'
      : '已完成 ' + sysDone.length + ' / ' + sysTotal + ' 节。下一节：' + current.title + '。';
    if (plan()) {
      summary += ' AI 路线：' + completedIds().length + ' / ' + plan().lessons.length + '。';
    } else {
      summary += ' 有想表达的东西时，再用 AI 路线规划。';
    }
    els.progressSummary.textContent = summary;
  }

  // ============================================================
  // 灵感捕获弹窗
  // ============================================================

  function openCapture() {
    els.captureTitle.textContent = '60 秒，先把灵感抓住';
    fillForm(state.capture);
    els.captureStep.hidden = false;
    els.analysisStep.hidden = true;
    els.routeStep.hidden = true;
    els.modal.hidden = false;
    setTimeout(function () { els.inspirationText.focus(); }, 50);
  }

  function closeCapture() {
    if (state.routeTimer) {
      clearTimeout(state.routeTimer);
      state.routeTimer = null;
    }
    els.modal.hidden = true;
  }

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
          if (state.capture.feelings.length >= 2) state.capture.feelings.shift();
          state.capture.feelings.push(feeling);
        }
        renderChips();
      });
    });

    Array.from(els.styleChips.children).forEach(function (chip) {
      chip.addEventListener('click', function () {
        const style = chip.dataset.style;
        if (style === '不确定') {
          state.capture.styles = ['不确定'];
          renderChips();
          return;
        }
        const uncertain = state.capture.styles.indexOf('不确定');
        if (uncertain !== -1) state.capture.styles.splice(uncertain, 1);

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
      });
    });

    els.exampleBtn.addEventListener('click', function () {
      state.sampleIndex = (state.sampleIndex + 1) % SAMPLES.length;
      fillForm(SAMPLES[state.sampleIndex]);
      toast('换了一个例子，可以直接改');
    });

    els.analyzeBtn.addEventListener('click', analyzeCapture);
    els.generateRouteBtn.addEventListener('click', generateRoute);
    els.backToCapture.addEventListener('click', function () {
      els.captureStep.hidden = false;
      els.analysisStep.hidden = true;
    });
    els.closeCapture.addEventListener('click', closeCapture);
    els.startNow.addEventListener('click', goToJourney);

    els.modal.addEventListener('click', function (event) {
      if (event.target === els.modal) closeCapture();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !els.modal.hidden) closeCapture();
    });
  }

  function analyzeCapture() {
    const capture = readCapture();
    if (capture.text.length < 4) {
      toast('先写一句话，哪怕只有几个字');
      els.inspirationText.focus();
      return;
    }

    state.capture = capture;
    state.analysis = J.analyzeInspiration(capture);
    state.plan = J.buildLearningPlan(state.analysis, capture);

    els.captureTitle.textContent = 'AI 读到的';
    renderAnalysis();
    els.captureStep.hidden = true;
    els.analysisStep.hidden = false;
    els.routeStep.hidden = true;
  }

  function renderAnalysis() {
    const a = state.analysis;
    if (!a) return;

    els.modalSummary.textContent = a.summary;

    clear(els.modalKeywords);
    a.keywords.forEach(function (word) {
      els.modalKeywords.appendChild(el('span', 'keyword', word));
    });

    clear(els.modalDirection);
    const direction = [
      ['速度', a.direction.tempoText],
      ['调式', a.direction.scaleText],
      ['织体', a.direction.texture],
      ['低频', a.direction.lowEnd],
      ['空间', a.direction.space],
      ['律动', a.direction.rhythm]
    ];
    direction.forEach(function (item) {
      const box = el('div', 'direction-item');
      box.appendChild(el('span', '', item[0]));
      box.appendChild(el('b', '', item[1]));
      els.modalDirection.appendChild(box);
    });

    clear(els.modalSkills);
    a.skillNeeds.slice(0, 6).forEach(function (skill) {
      const row = el('div', 'skill-row');
      const body = el('div');
      body.appendChild(el('h4', '', skill.title));
      body.appendChild(el('p', '', skill.why));
      const status = el('span', 'skill-status ' + statusClass(skill.status), skill.status);
      row.append(body, status);
      els.modalSkills.appendChild(row);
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

  function generateRoute() {
    if (!state.analysis || !state.plan) {
      analyzeCapture();
    }
    if (!state.plan) return;

    const payload = {
      step: 4,
      capture: state.capture,
      analysis: state.analysis,
      plan: state.plan,
      activeLessonId: state.plan.startLessonId,
      progress: { completed: [], currentLessonId: state.plan.startLessonId },
      exercise: null
    };
    savePayload(payload);

    renderAll();

    els.captureTitle.textContent = '路线已生成';
    const first = state.plan.lessons[0];
    els.routeSuccessText.textContent = '已为《' + state.capture.scene + '》生成一条 ' +
      state.plan.lessons.length + ' 节课的路线，约 ' + state.plan.totalMinutes + ' 分钟。';
    clear(els.routeSuccessMeta);
    els.routeSuccessMeta.appendChild(el('span', '', state.plan.lessons.length + ' 节课'));
    els.routeSuccessMeta.appendChild(el('span', '', '约 ' + state.plan.totalMinutes + ' 分钟'));
    els.routeSuccessMeta.appendChild(el('span', '', '第一课：' + first.title));

    els.captureStep.hidden = true;
    els.analysisStep.hidden = true;
    els.routeStep.hidden = false;

    if (!state.demoMode) {
      state.routeTimer = setTimeout(goToJourney, 1200);
    }
  }

  // ============================================================
  // 启动
  // ============================================================

  function bindStatic() {
    [els.topAiRoute, els.heroAiRoute, els.routeReplan].forEach(function (button) {
      button.addEventListener('click', openCapture);
    });
    if (els.heroSystem) {
      els.heroSystem.addEventListener('click', function () {
        const system = document.getElementById('system');
        if (system) system.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    bindCapture();
  }

  function init() {
    bindStatic();
    state.system = systemFromUrl() || loadSystem() || { completed: [], active: null };
    const fromUrl = routeFromUrl();
    if (fromUrl) {
      state.saved = fromUrl;
      state.capture = fromUrl.capture;
    }
    fillForm(state.capture);
    renderAll();

    // 无头浏览器截图 / 自测
    try {
      const demo = new URLSearchParams(window.location.search).get('demo');
      if (demo) document.body.classList.add('no-transition');
      if (demo === 'modal') openCapture();
      if (demo === 'analysis') { openCapture(); analyzeCapture(); }
      if (demo === 'route') {
        openCapture();
        analyzeCapture();
        state.demoMode = true;
        generateRoute();
      }
      if (demo === 'with-route') {
        const analysis = J.analyzeInspiration(SAMPLES[0]);
        const plan = J.buildLearningPlan(analysis, SAMPLES[0]);
        state.saved = {
          step: 4,
          capture: SAMPLES[0],
          analysis: analysis,
          plan: plan,
          activeLessonId: plan.lessons[1].id,
          progress: { completed: [plan.lessons[0].id], currentLessonId: plan.lessons[1].id },
          exercise: null
        };
        renderAll();
      }
      if (demo === 'advanced') {
        const analysis = J.analyzeInspiration(SAMPLES[0]);
        const plan = J.buildLearningPlan(analysis, SAMPLES[0]);
        state.saved = {
          step: 4,
          capture: SAMPLES[0],
          analysis: analysis,
          plan: plan,
          activeLessonId: plan.lessons[1].id,
          progress: { completed: [plan.lessons[0].id], currentLessonId: plan.lessons[1].id },
          exercise: null
        };
        renderAll();
        const hero = document.querySelector('.center-hero');
        const routeCard = document.querySelector('.route-card');
        if (hero) hero.style.display = 'none';
        if (routeCard) routeCard.style.display = 'none';
        Array.from(document.querySelectorAll('.stage-block')).forEach(function (block) {
          if (block.id !== 'advanced-track') block.style.display = 'none';
        });
        window.scrollTo(0, 0);
      }
      if (demo === 'route-jump') {
        openCapture();
        analyzeCapture();
        state.demoMode = true;
        generateRoute();
        goToJourney();
      }
    } catch (err) {
      console.warn('demo skipped', err);
    }
  }

  init();
})();
