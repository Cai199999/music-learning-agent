/*
 * 凌晨回家 · 表达教学原型 UI
 * ------------------------------------------------------------
 * 设计原则：
 * 1. 先问“你想表达什么”，再生成三节课；
 * 2. 课程由“表达卡点”驱动，不按软件功能排章；
 * 3. AI 只给只读建议，所有音符必须用户自己点击写入；
 * 4. 音频只用 Web Audio 合成器 + 课程预置示例，不接生成式音频模型。
 */
(function () {
  'use strict';

  const L = window.MusicLogic;
  if (!L) {
    console.error('MusicLogic 未加载');
    return;
  }

  const CELL_W = 22;
  const ROW_H = 24;
  const TOTAL_STEPS = 64;
  const PITCH_HIGH = 72;
  const PITCH_LOW = 60;

  const $ = function (id) { return document.getElementById(id); };

  const els = {
    stepper: $('stepper'),
    sceneInput: $('scene-input'),
    feelingChips: $('feeling-chips'),
    listenerSelect: $('listener-select'),
    messageInput: $('message-input'),
    generateCourseBtn: $('generate-course'),
    courseCard: $('course-card'),
    courseTitle: $('course-title'),
    intentSummary: $('intent-summary'),
    courseWhy: $('course-why'),
    lessonList: $('lesson-list'),
    exportCourseBtn: $('export-course'),
    studioCard: $('studio-card'),
    playBtn: $('play-btn'),
    stopBtn: $('stop-btn'),
    clearBtn: $('clear-btn'),
    tempoSlider: $('tempo-slider'),
    tempoValue: $('tempo-value'),
    scaleSelect: $('scale-select'),
    playExampleBtn: $('play-example'),
    studioHint: $('studio-hint'),
    rollShell: $('roll-shell'),
    rollLabels: $('roll-labels'),
    rollScroll: $('roll-scroll'),
    rollBars: $('roll-bars'),
    rollGrid: $('roll-grid'),
    playhead: $('playhead'),
    chordBlock: $('chord-block'),
    chordSlots: $('chord-slots'),
    bassBlock: $('bass-block'),
    bassSlots: $('bass-slots'),
    noteCount: $('note-count'),
    spaceCount: $('space-count'),
    coachCard: $('coach-card'),
    coachStatus: $('coach-status'),
    diagnoseBtn: $('diagnose-btn'),
    issueList: $('issue-list'),
    microTitle: $('micro-title'),
    microBody: $('micro-body'),
    showGhostBtn: $('show-ghost'),
    lessonExampleBtn: $('lesson-example'),
    reportBtn: $('report-btn'),
    reportOutput: $('report-output'),
    downloadJsonBtn: $('download-json'),
    downloadMidiBtn: $('download-midi'),
    toast: $('toast')
  };

  // ============================================================
  // 1. 音频引擎：Web Audio 合成器 + 卷积混响
  // ============================================================

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.reverb = null;
    this.wet = null;
    this.sources = [];
  }

  AudioEngine.prototype.ensure = function () {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('浏览器不支持 Web Audio');
      this.ctx = new Ctx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.82;

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 3;
      this.comp.attack.value = 0.01;
      this.comp.release.value = 0.25;

      this.master.connect(this.comp);
      this.comp.connect(this.ctx.destination);

      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this.makeImpulse(2.4, 2.8);
      this.wet = this.ctx.createGain();
      this.wet.gain.value = 0.24;
      this.reverb.connect(this.wet);
      this.wet.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  };

  AudioEngine.prototype.makeImpulse = function (duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  };

  AudioEngine.prototype.scheduleVoice = function (pitch, start, duration, type, peak, filterFreq, pan) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    const dur = Math.max(duration, 0.24);
    const attack = type === 'sawtooth' ? 0.42 : type === 'sine' ? 0.04 : 0.03;
    const release = type === 'sawtooth' ? 1.15 : type === 'sine' ? 0.45 : 0.5;
    const att = Math.min(attack, dur * 0.3);
    const relStart = Math.min(dur - 0.02, Math.max(att + 0.02, dur - Math.min(release, dur * 0.45)));

    osc.type = type;
    osc.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);

    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + att);
    gain.gain.setValueAtTime(Math.max(0.0002, peak * 0.7), start + relStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);

    if (panner) {
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(this.master);
      panner.connect(this.reverb);
    } else {
      gain.connect(this.master);
      gain.connect(this.reverb);
    }

    osc.start(start);
    osc.stop(start + dur + 0.1);
    this.sources.push(osc);
  };

  AudioEngine.prototype.play = function (project) {
    this.stop();
    this.ensure();

    const ctx = this.ctx;
    const beat = 60 / Math.max(30, Math.min(240, project.tempo || 72));
    const stepSec = beat / 2;
    const total = 8 * 4 * beat;
    const start = ctx.currentTime + 0.08;

    // 旋律：三角波，偏软
    (project.melody || []).forEach((n) => {
      const when = start + (n.bar * 8 + n.step) * stepSec;
      this.scheduleVoice(n.pitch, when, stepSec * 1.75, 'triangle', 0.14, 1800, 0.12);
    });

    // 和弦：锯齿波经过低通，铺底
    (project.chords || []).forEach((name, bar) => {
      const chord = L.CHORDS[name];
      if (!chord) return;
      const when = start + bar * 4 * beat;
      chord.intervals.forEach((interval) => {
        this.scheduleVoice(chord.root + interval, when, beat * 4 * 0.96, 'sawtooth', 0.042, 900, -0.12);
      });
    });

    // 贝斯：正弦波，给重量
    (project.bass || []).forEach((name, bar) => {
      const pitch = L.BASS_NOTES[name];
      if (!pitch) return;
      const when = start + bar * 4 * beat;
      this.scheduleVoice(pitch, when, beat * 4 * 0.98, 'sine', 0.16, 400, 0);
    });

    return { start: start, total: total, stepSeconds: stepSec };
  };

  AudioEngine.prototype.stop = function () {
    (this.sources || []).forEach((source) => {
      try { source.stop(); } catch (err) { /* 已经结束的振荡器 */ }
    });
    this.sources = [];
  };

  // ============================================================
  // 2. 状态
  // ============================================================

  const state = {
    intent: {
      scene: '凌晨回家',
      feelings: ['孤独', '疲惫'],
      listener: '自己',
      message: ''
    },
    project: L.createDefaultProject(),
    course: null,
    courseStale: false,
    analysis: null,
    suggestion: null,
    activeLessonId: 'space',
    ghostVisible: false,
    cellMap: new Map(),
    audio: new AudioEngine(),
    playing: false,
    raf: null,
    playTimer: null,
    playInfo: null,
    painting: false,
    paintMode: 'add',
    toastTimer: null
  };

  // ============================================================
  // 3. 小工具
  // ============================================================

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2400);
  }

  function setStep(n) {
    Array.from(els.stepper.children).forEach(function (step) {
      step.classList.toggle('active', Number(step.dataset.step) === n);
    });
  }

  function isBlackKey(pitch) {
    const pc = ((pitch % 12) + 12) % 12;
    return [1, 3, 6, 8, 10].indexOf(pc) !== -1;
  }

  function noteKey(pitch, globalStep) {
    return pitch + '-' + globalStep;
  }

  function globalStepOf(note) {
    return note.bar * 8 + note.step;
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
  }

  // ============================================================
  // 4. 构建界面
  // ============================================================

  function buildScaleSelect() {
    Object.keys(L.SCALES).forEach(function (key) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = L.SCALES[key].label;
      els.scaleSelect.appendChild(option);
    });
    els.scaleSelect.value = state.project.scale;
  }

  function buildPianoRoll() {
    els.rollLabels.innerHTML = '';
    for (let pitch = PITCH_HIGH; pitch >= PITCH_LOW; pitch -= 1) {
      const label = document.createElement('div');
      label.className = 'pitch-label' + (isBlackKey(pitch) ? ' black' : '');
      label.textContent = L.midiToName(pitch);
      els.rollLabels.appendChild(label);
    }

    els.rollBars.innerHTML = '';
    for (let bar = 0; bar < 8; bar += 1) {
      const label = document.createElement('div');
      label.className = 'bar-label';
      label.dataset.bar = bar;
      label.textContent = '第 ' + (bar + 1) + ' 小节';
      els.rollBars.appendChild(label);
    }

    els.rollGrid.innerHTML = '';
    state.cellMap.clear();
    for (let pitch = PITCH_HIGH; pitch >= PITCH_LOW; pitch -= 1) {
      for (let gs = 0; gs < TOTAL_STEPS; gs += 1) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'cell';
        cell.dataset.pitch = pitch;
        cell.dataset.step = gs;
        cell.dataset.bar = Math.floor(gs / 8);
        cell.setAttribute('aria-label', L.midiToName(pitch) + ' 第 ' + (Math.floor(gs / 8) + 1) + ' 小节 第 ' + ((gs % 8) + 1) + ' 格');
        els.rollGrid.appendChild(cell);
        state.cellMap.set(noteKey(pitch, gs), cell);
      }
    }
  }

  function buildSlots() {
    const chordOptions = ['', 'Am', 'F', 'C', 'G', 'Dm', 'Em', 'E', 'A'];
    const bassOptions = ['', 'A2', 'B2', 'C3', 'D3', 'E3', 'F2', 'G2', 'A3'];

    els.chordSlots.innerHTML = '';
    els.bassSlots.innerHTML = '';

    for (let bar = 0; bar < 8; bar += 1) {
      els.chordSlots.appendChild(makeSlot(bar, chordOptions, state.project.chords[bar], function (value) {
        state.project.chords[bar] = value || null;
        onProjectEdited('和弦已更新。点诊断，我再听一遍。');
      }, '和弦'));

      els.bassSlots.appendChild(makeSlot(bar, bassOptions, state.project.bass[bar], function (value) {
        state.project.bass[bar] = value || null;
        onProjectEdited('贝斯已更新。点诊断，我再听一遍。');
      }, '贝斯'));
    }
  }

  function makeSlot(bar, options, value, onChange, kind) {
    const slot = document.createElement('div');
    slot.className = 'slot';

    const label = document.createElement('div');
    label.className = 'slot-label';
    label.textContent = '第 ' + (bar + 1) + ' 小节';

    const select = document.createElement('select');
    select.setAttribute('aria-label', kind + ' 第 ' + (bar + 1) + ' 小节');
    options.forEach(function (optionValue) {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = optionValue || '无';
      select.appendChild(option);
    });
    select.value = value || '';
    select.addEventListener('change', function () {
      onChange(select.value);
    });

    const suggest = document.createElement('div');
    suggest.className = 'slot-suggest';
    suggest.hidden = true;

    slot.append(label, select, suggest);
    return slot;
  }

  function syncSlots() {
    Array.from(els.chordSlots.children).forEach(function (slot, bar) {
      const select = slot.querySelector('select');
      if (select) select.value = state.project.chords[bar] || '';
    });
    Array.from(els.bassSlots.children).forEach(function (slot, bar) {
      const select = slot.querySelector('select');
      if (select) select.value = state.project.bass[bar] || '';
    });
  }

  // ============================================================
  // 5. 渲染
  // ============================================================

  function renderChips() {
    Array.from(els.feelingChips.children).forEach(function (chip) {
      chip.classList.toggle('active', state.intent.feelings.indexOf(chip.dataset.feeling) !== -1);
    });
  }

  function renderGrid() {
    const notes = new Map();
    state.project.melody.forEach(function (note) {
      notes.set(noteKey(note.pitch, globalStepOf(note)), note);
    });

    const ghosts = new Map();
    if (state.ghostVisible && state.suggestion) {
      (state.suggestion.ghostNotes || []).forEach(function (note) {
        ghosts.set(noteKey(note.pitch, note.bar * 8 + note.step), note);
      });
    }

    state.cellMap.forEach(function (cell, key) {
      const pitch = Number(cell.dataset.pitch);
      const gs = Number(cell.dataset.step);
      cell.classList.toggle('in-scale', L.isInScale(pitch, state.project.scale));
      cell.classList.toggle('on', notes.has(key));
      cell.classList.toggle('ghost', !notes.has(key) && ghosts.has(key));
      cell.classList.toggle('beat-start', gs % 2 === 0);
      cell.classList.toggle('bar-start', gs % 8 === 0);
    });

    renderBarHighlights();
  }

  function renderBarHighlights() {
    const bars = state.ghostVisible && state.suggestion ? (state.suggestion.highlightBars || []) : [];
    Array.from(els.rollBars.children).forEach(function (label, bar) {
      label.classList.toggle('suggested', bars.indexOf(bar) !== -1);
    });
  }

  function renderStats() {
    const count = state.project.melody.length;
    els.noteCount.textContent = count + ' 个音符';
    els.spaceCount.textContent = '留白 ' + Math.round((1 - count / TOTAL_STEPS) * 100) + '%';
  }

  function renderCourse() {
    if (!state.course) return;
    els.courseTitle.textContent = state.course.title;
    els.intentSummary.textContent = state.course.intentSummary;
    els.courseWhy.textContent = state.course.why;
    els.lessonList.innerHTML = '';

    state.course.lessons.forEach(function (lesson) {
      const card = document.createElement('article');
      card.className = 'lesson-card' + (lesson.id === state.activeLessonId ? ' active' : '');
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', '开始第 ' + lesson.order + ' 课：' + lesson.title);

      const order = document.createElement('div');
      order.className = 'lesson-order';
      order.textContent = lesson.order;

      const body = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = lesson.title;
      const meta = document.createElement('div');
      meta.className = 'lesson-meta';
      meta.textContent = lesson.duration + ' · ' + lesson.focusLabel;
      const goal = document.createElement('p');
      goal.className = 'lesson-goal';
      goal.textContent = lesson.goal;
      body.append(title, meta, goal);
      card.append(order, body);

      card.addEventListener('click', function () { selectLesson(lesson); });
      card.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectLesson(lesson);
        }
      });

      els.lessonList.appendChild(card);
    });
  }

  function renderCoachEmpty(message) {
    els.issueList.innerHTML = '';
    els.coachStatus.textContent = message || '先写 3 个音，再点诊断。';
    els.microTitle.textContent = '等待诊断';
    els.microBody.textContent = '';
    els.showGhostBtn.disabled = true;
    els.showGhostBtn.textContent = '显示建议';
    els.lessonExampleBtn.disabled = false;
  }

  function renderCoach() {
    const analysis = state.analysis;
    if (!analysis) return;

    els.coachStatus.textContent = analysis.summary;
    els.issueList.innerHTML = '';

    (analysis.issues || []).slice(0, 3).forEach(function (issue, index) {
      const div = document.createElement('div');
      div.className = 'issue ' + (issue.severity >= 3 ? 'high' : issue.severity === 2 ? 'med' : 'low');

      const title = document.createElement('h4');
      title.textContent = issue.title;
      if (index === 0 && analysis.topIssue) {
        const badge = document.createElement('span');
        badge.className = 'priority-badge';
        badge.textContent = '优先';
        title.appendChild(badge);
      }

      const observation = document.createElement('p');
      observation.textContent = issue.observation;
      const evidence = document.createElement('p');
      evidence.className = 'evidence';
      evidence.textContent = issue.evidence;

      div.append(title, observation, evidence);
      els.issueList.appendChild(div);
    });

    const micro = analysis.microLesson;
    els.microTitle.textContent = micro ? micro.title : '等待诊断';
    els.microBody.textContent = micro ? micro.body + (micro.duration ? ' · ' + micro.duration : '') : '';

    const suggestion = state.suggestion;
    const canSuggest = !!(suggestion && (
      (suggestion.ghostNotes || []).length ||
      (suggestion.chordChanges || []).length ||
      suggestion.targetNoteCountPerBar
    ));
    els.showGhostBtn.disabled = !canSuggest;
    els.lessonExampleBtn.disabled = false;

    renderSuggestions();
    renderGrid();
  }

  function renderSuggestions() {
    Array.from(els.chordSlots.children).forEach(function (slot) {
      const suggest = slot.querySelector('.slot-suggest');
      const select = slot.querySelector('select');
      if (suggest) {
        suggest.hidden = true;
        suggest.textContent = '';
      }
      if (select) select.classList.remove('suggested');
    });

    if (!state.ghostVisible || !state.suggestion) {
      renderBarHighlights();
      return;
    }

    (state.suggestion.chordChanges || []).forEach(function (change) {
      const slot = els.chordSlots.children[change.bar];
      if (!slot) return;
      const suggest = slot.querySelector('.slot-suggest');
      const select = slot.querySelector('select');
      if (suggest) {
        suggest.hidden = false;
        suggest.textContent = '建议：' + change.chord;
      }
      if (select) select.classList.add('suggested');
    });

    renderBarHighlights();
  }

  // ============================================================
  // 6. 课程与诊断
  // ============================================================

  function readIntent() {
    return {
      scene: els.sceneInput.value.trim() || '凌晨回家',
      feelings: state.intent.feelings.slice(),
      listener: els.listenerSelect.value,
      message: els.messageInput.value.trim()
    };
  }

  function markCourseStale() {
    if (!state.course) return;
    state.courseStale = true;
    els.courseCard.classList.add('stale');
    els.generateCourseBtn.textContent = '重新生成课程';
  }

  function generateCourse(options) {
    const silent = options && options.silent;
    const intent = readIntent();
    state.intent = intent;
    state.course = L.generateCourse(intent);
    state.courseStale = false;
    state.activeLessonId = state.course.lessons[0].id;
    state.analysis = null;
    state.suggestion = null;
    state.ghostVisible = false;

    els.courseCard.classList.remove('stale');
    els.generateCourseBtn.textContent = '生成我的课程';

    renderCourse();
    renderCoachEmpty('课程已生成。先看第一课，再开始写。');
    showFirstLessonInCoach();
    setStep(2);

    if (!silent) {
      toast('已根据你的意图生成 3 节课');
      if (window.innerWidth < 1180) {
        els.courseCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function ensureCourseFresh() {
    if (!state.course || state.courseStale) {
      generateCourse({ silent: true });
    }
  }

  function showFirstLessonInCoach() {
    if (!state.course || !state.course.lessons.length) return;
    const lesson = state.course.lessons[0];
    els.coachStatus.textContent = '课程已生成。先看第一课：' + lesson.title + '。';
    els.microTitle.textContent = lesson.title;
    els.microBody.textContent = lesson.exercise + ' 听完问自己：' + lesson.listenFor;
    els.showGhostBtn.disabled = true;
    els.lessonExampleBtn.disabled = false;
  }

  function selectLesson(lesson) {
    state.activeLessonId = lesson.id;
    state.analysis = null;
    state.suggestion = null;
    state.ghostVisible = false;
    els.showGhostBtn.textContent = '显示建议';
    els.showGhostBtn.disabled = true;

    renderCourse();
    els.coachStatus.textContent = '当前课：' + lesson.title + '。' + lesson.exercise;
    els.microTitle.textContent = lesson.title;
    els.microBody.textContent = lesson.exercise + ' 听完问自己：' + lesson.listenFor;
    els.issueList.innerHTML = '';
    els.lessonExampleBtn.disabled = false;
    els.studioHint.textContent = '当前课：' + lesson.title + ' — ' + lesson.exercise;

    focusLesson(lesson);
    setStep(3);
    toast('已切换到：' + lesson.title);
  }

  function focusLesson(lesson) {
    const rollFocus = ['space', 'register', 'tempo', 'contour', 'rhythm', 'motif', 'bass'].indexOf(lesson.focus) !== -1;
    els.rollShell.classList.toggle('focus', rollFocus);
    els.chordBlock.classList.toggle('focus', lesson.focus === 'harmony');
    els.bassBlock.classList.toggle('focus', lesson.focus === 'bass');
  }

  function diagnose() {
    ensureCourseFresh();
    if (state.project.melody.length === 0) {
      toast('先写几个音，再诊断');
      setStep(3);
      return;
    }

    stopPlayback();
    state.intent = readIntent();
    state.analysis = L.analyzeProject(state.project, state.intent, state.activeLessonId);
    state.suggestion = state.analysis.suggestion;
    state.ghostVisible = false;
    els.showGhostBtn.textContent = '显示建议';

    renderCoach();
    setStep(4);

    if (state.analysis.empty) {
      toast('素材还不够：先写 3 个音');
    } else if (state.analysis.topIssue) {
      toast('诊断完成：' + state.analysis.topIssue.title);
    } else {
      toast('诊断完成：方向是通的');
    }
  }

  // ============================================================
  // 7. 编辑音符
  // ============================================================

  function findNoteIndex(pitch, globalStep) {
    const bar = Math.floor(globalStep / 8);
    const step = globalStep % 8;
    return state.project.melody.findIndex(function (note) {
      return note.bar === bar && note.step === step && note.pitch === pitch;
    });
  }

  function toggleNote(pitch, globalStep, mode) {
    const index = findNoteIndex(pitch, globalStep);
    const exists = index !== -1;
    const shouldErase = mode === 'erase' || (mode === 'toggle' && exists);

    if (shouldErase) {
      if (!exists) return;
      state.project.melody.splice(index, 1);
    } else {
      if (exists) return;
      state.project.melody.push({
        bar: Math.floor(globalStep / 8),
        step: globalStep % 8,
        pitch: pitch
      });
    }

    state.analysis = null;
    state.suggestion = null;
    state.ghostVisible = false;
    els.showGhostBtn.textContent = '显示建议';
    els.showGhostBtn.disabled = true;
    renderStats();
    renderGrid();
    renderSuggestions();
    renderCoachEmpty('草稿已改。点诊断，我再听一遍。');
    setStep(3);
  }

  function onProjectEdited(message) {
    stopPlayback();
    state.analysis = null;
    state.suggestion = null;
    state.ghostVisible = false;
    els.showGhostBtn.textContent = '显示建议';
    els.showGhostBtn.disabled = true;
    renderStats();
    renderGrid();
    renderSuggestions();
    renderCoachEmpty(message || '草稿已改。点诊断，我再听一遍。');
    setStep(3);
  }

  // ============================================================
  // 8. 播放
  // ============================================================

  function startPlayhead(info) {
    state.playInfo = info;
    state.playing = true;
    els.playBtn.textContent = '■ 停止';
    els.playhead.style.opacity = '1';

    const tick = function () {
      if (!state.playing || !state.playInfo) return;
      const ctx = state.audio.ctx;
      if (!ctx) return;
      const elapsed = Math.max(0, ctx.currentTime - info.start);
      if (elapsed >= info.total) {
        stopPlayback();
        return;
      }
      const ratio = elapsed / info.total;
      const left = ratio * TOTAL_STEPS * CELL_W;
      els.playhead.style.left = left + 'px';
      if (left > els.rollScroll.scrollLeft + els.rollScroll.clientWidth - 60) {
        els.rollScroll.scrollLeft = left - els.rollScroll.clientWidth + 80;
      }
      state.raf = requestAnimationFrame(tick);
    };

    state.raf = requestAnimationFrame(tick);
    state.playTimer = setTimeout(stopPlayback, (info.total + 0.5) * 1000);
  }

  function stopPlayback() {
    state.playing = false;
    state.playInfo = null;
    if (state.raf) {
      cancelAnimationFrame(state.raf);
      state.raf = null;
    }
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = null;
    }
    if (state.audio) state.audio.stop();
    els.playhead.style.opacity = '0';
    els.playBtn.textContent = '▶ 播放';
  }

  function playProject() {
    if (state.playing) {
      stopPlayback();
      return;
    }
    try {
      const info = state.audio.play(state.project);
      startPlayhead(info);
      setStep(3);
    } catch (err) {
      toast('当前浏览器无法播放音频');
      console.error(err);
    }
  }

  function playExample() {
    stopPlayback();
    try {
      const info = state.audio.play(L.COURSE_EXAMPLE);
      startPlayhead(info);
      toast('课程示例：预置素材，不是 AI 生成，也不是你的作品');
      setStep(3);
    } catch (err) {
      toast('当前浏览器无法播放音频');
      console.error(err);
    }
  }

  // ============================================================
  // 9. 报告与导出
  // ============================================================

  function generateReport() {
    ensureCourseFresh();
    if (!state.project.melody.length) {
      toast('先写几个音，再生成报告');
      return;
    }
    if (!state.analysis) {
      state.intent = readIntent();
      state.analysis = L.analyzeProject(state.project, state.intent, state.activeLessonId);
      state.suggestion = state.analysis.suggestion;
      renderCoach();
    }
    els.reportOutput.value = L.buildCreationReport(state.project, state.intent, state.analysis);
    setStep(5);
    toast('报告已生成：你可以改创作说明');
  }

  function exportJson() {
    const payload = {
      prototype: '凌晨回家 · 表达教学原型',
      exportedAt: new Date().toISOString(),
      intent: state.intent,
      project: state.project,
      course: state.course,
      analysis: state.analysis,
      report: els.reportOutput.value
    };
    downloadBlob(
      'lingchen-huijia-draft.json',
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    );
    toast('草稿 JSON 已导出');
  }

  function exportMidi() {
    if (!state.project.melody.length) {
      toast('先写几个音，再导出 MIDI');
      return;
    }
    const bytes = L.buildMidi(state.project);
    downloadBlob(
      'lingchen-huijia.mid',
      new Blob([bytes], { type: 'audio/midi' })
    );
    toast('MIDI 已导出：这是你自己写的音符');
  }

  function exportCourse() {
    if (!state.course) {
      toast('先生成课程');
      return;
    }
    downloadBlob(
      'lingchen-huijia-course.json',
      new Blob([JSON.stringify(state.course, null, 2)], { type: 'application/json' })
    );
    toast('课程 JSON 已导出');
  }

  function clearProject() {
    if (!window.confirm('清空当前草稿？和弦和贝斯也会清空。')) return;
    stopPlayback();
    state.project.melody = [];
    state.project.chords = new Array(8).fill(null);
    state.project.bass = new Array(8).fill(null);
    state.analysis = null;
    state.suggestion = null;
    state.ghostVisible = false;
    els.showGhostBtn.textContent = '显示建议';
    els.showGhostBtn.disabled = true;
    syncSlots();
    renderStats();
    renderGrid();
    renderSuggestions();
    renderCoachEmpty('草稿已清空。先写 3 个音。');
    setStep(3);
    toast('已清空');
  }

  // ============================================================
  // 10. 事件绑定
  // ============================================================

  function bindEvents() {
    // 感受 chips
    Array.from(els.feelingChips.children).forEach(function (chip) {
      chip.addEventListener('click', function () {
        const feeling = chip.dataset.feeling;
        const index = state.intent.feelings.indexOf(feeling);

        if (index !== -1) {
          if (state.intent.feelings.length === 1) {
            toast('至少保留一个感受');
            return;
          }
          state.intent.feelings.splice(index, 1);
        } else {
          if (state.intent.feelings.length >= 2) {
            state.intent.feelings.shift();
          }
          state.intent.feelings.push(feeling);
        }

        renderChips();
        markCourseStale();
      });
    });

    els.sceneInput.addEventListener('input', markCourseStale);
    els.messageInput.addEventListener('input', markCourseStale);
    els.listenerSelect.addEventListener('change', markCourseStale);

    els.generateCourseBtn.addEventListener('click', function () {
      generateCourse();
    });

    els.exportCourseBtn.addEventListener('click', exportCourse);

    // 播放控制
    els.playBtn.addEventListener('click', playProject);
    els.stopBtn.addEventListener('click', stopPlayback);
    els.clearBtn.addEventListener('click', clearProject);
    els.playExampleBtn.addEventListener('click', playExample);

    els.tempoSlider.addEventListener('input', function () {
      state.project.tempo = Number(els.tempoSlider.value);
      els.tempoValue.textContent = els.tempoSlider.value;
      stopPlayback();
    });

    els.scaleSelect.addEventListener('change', function () {
      state.project.scale = els.scaleSelect.value;
      onProjectEdited('调式已改为 ' + L.SCALES[state.project.scale].label + '。点诊断，我再听一遍。');
      toast('调式已改为 ' + L.SCALES[state.project.scale].label);
    });

    // 钢琴卷帘：点击 / 拖拽 / 右键
    els.rollGrid.addEventListener('mousedown', function (event) {
      if (event.button !== 0) return;
      const cell = event.target.closest('.cell');
      if (!cell) return;
      event.preventDefault();
      const pitch = Number(cell.dataset.pitch);
      const gs = Number(cell.dataset.step);
      const exists = findNoteIndex(pitch, gs) !== -1;
      state.painting = true;
      state.paintMode = exists ? 'erase' : 'add';
      toggleNote(pitch, gs, 'toggle');
    });

    els.rollGrid.addEventListener('mouseover', function (event) {
      if (!state.painting) return;
      const cell = event.target.closest('.cell');
      if (!cell) return;
      toggleNote(Number(cell.dataset.pitch), Number(cell.dataset.step), state.paintMode);
    });

    document.addEventListener('mouseup', function () {
      state.painting = false;
    });

    els.rollGrid.addEventListener('contextmenu', function (event) {
      const cell = event.target.closest('.cell');
      if (!cell) return;
      event.preventDefault();
      const pitch = Number(cell.dataset.pitch);
      const gs = Number(cell.dataset.step);
      if (findNoteIndex(pitch, gs) !== -1) {
        toggleNote(pitch, gs, 'erase');
      }
    });

    els.diagnoseBtn.addEventListener('click', diagnose);

    els.showGhostBtn.addEventListener('click', function () {
      if (!state.suggestion) return;
      state.ghostVisible = !state.ghostVisible;
      els.showGhostBtn.textContent = state.ghostVisible ? '隐藏建议' : '显示建议';

      if (state.ghostVisible) {
        if (state.suggestion.targetNoteCountPerBar) {
          els.studioHint.textContent = '建议：把高亮小节删到每小节 ' + state.suggestion.targetNoteCountPerBar + ' 个音。你自己删。';
        } else if ((state.suggestion.chordChanges || []).length) {
          els.studioHint.textContent = '建议：把高亮和弦换成更暗的颜色。你自己改。';
        } else {
          els.studioHint.textContent = state.suggestion.label + '。虚线点击后才成为你的音符。';
        }
      } else {
        els.studioHint.textContent = '点击格子画音符；右键删除。虚线是建议，点击后才成为你的音符。';
      }

      renderGrid();
      renderSuggestions();
    });

    els.lessonExampleBtn.addEventListener('click', playExample);

    els.reportBtn.addEventListener('click', generateReport);
    els.downloadJsonBtn.addEventListener('click', exportJson);
    els.downloadMidiBtn.addEventListener('click', exportMidi);
  }

  // ============================================================
  // 11. 启动
  // ============================================================

  function init() {
    buildScaleSelect();
    buildPianoRoll();
    buildSlots();
    bindEvents();

    state.intent = readIntent();
    generateCourse({ silent: true });
    renderChips();
    syncSlots();
    renderStats();
    renderGrid();
    renderSuggestions();
  }

  init();

  // 仅用于无头浏览器截图和自测：?demo=diagnose / ghost / report
  // 正常打开 index.html 不会触发。
  try {
    const demo = new URLSearchParams(window.location.search).get('demo');
    if (demo) document.body.classList.add('no-transition');
    if (demo === 'diagnose') diagnose();
    if (demo === 'ghost') {
      diagnose();
      els.showGhostBtn.click();
    }
    if (demo === 'report') {
      diagnose();
      generateReport();
    }
    if (demo === 'tense') {
      state.intent.feelings = ['紧张'];
      renderChips();
      generateCourse({ silent: true });
      diagnose();
    }
  } catch (err) {
    console.warn('demo mode skipped', err);
  }
})();
