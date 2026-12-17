/*
 * 系统学习路径与掌握度模型测试（无依赖）
 * 用法：node prototype/learning-model-test.js
 */
'use strict';

const assert = require('assert');
const LM = require('./learning-model.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

function emptyState() {
  return {
    events: [],
    routes: [],
    projects: {},
    system: { completed: [], active: null }
  };
}

function projectWith(overrides) {
  return Object.assign({
    id: 'p1',
    bars: 8,
    tracks: { melody: [], chords: [], bass: [] },
    lyrics: { lines: [] },
    synthTracks: [],
    audioTracks: []
  }, overrides || {});
}

function buildMasteredState() {
  const state = emptyState();
  const lessons = {};
  const events = {};
  const project = projectWith();
  LM.SKILLS.forEach(function (skill) {
    skill.checks.forEach(function (c) {
      if (c.type === 'lessonAny') {
        (c.lessons || []).forEach(function (id) { lessons[id] = true; });
      } else if (c.type === 'event') {
        events[c.event] = true;
      } else if (c.type === 'eventAny') {
        if (c.events && c.events[0]) events[c.events[0]] = true;
      } else if (c.type === 'projectCheck') {
        if (c.check === 'melodyAtLeast4') {
          project.tracks.melody = [{ bar: 0, step: 0, pitch: 60 }, { bar: 1, step: 0, pitch: 62 }, { bar: 2, step: 0, pitch: 64 }, { bar: 3, step: 0, pitch: 67 }];
        } else if (c.check === 'hasLyrics') {
          project.lyrics.lines = [{ id: 'l1', text: '测试歌词', startBar: 0, bars: 4 }];
        } else if (c.check === 'hasSynthTrack') {
          project.synthTracks = [{ id: 'synth-1', name: '弦乐铺底' }];
        } else if (c.check === 'hasAudioTrack') {
          project.audioTracks = [{ id: 'audio-1', name: '录音 1' }];
        }
      }
    });
  });
  state.system.completed = Object.keys(lessons);
  state.events = Object.keys(events).map(function (name, i) { return { name: name, seq: i + 1, sessionId: 's' }; });
  state.projects = { p1: project };
  return state;
}

check('空状态：15 个技能、五阶段结构完整，默认先修锁定与下一步推荐正确', function () {
  assert.strictEqual(LM.STAGES.length, 5);
  assert.strictEqual(LM.SKILLS.length, 15);
  const profile = LM.buildLearningProfile(emptyState());
  assert.strictEqual(profile.schemaVersion, 1);
  assert.strictEqual(profile.stages.length, 5);
  assert.strictEqual(profile.summary.totalSkills, 15);
  assert.strictEqual(profile.summary.mastered, 0);
  assert.strictEqual(profile.summary.percent, 0);
  const first = profile.skills.filter(function (s) { return s.id === 'inspiration_route'; })[0];
  assert.strictEqual(first.level, 'not_started');
  assert.strictEqual(first.prerequisitesMet, true);
  const dependent = profile.skills.filter(function (s) { return s.id === 'melody_motif'; })[0];
  assert.strictEqual(dependent.level, 'locked');
  assert.strictEqual(dependent.prerequisitesMet, false);
  assert.strictEqual(profile.nextSkill.id, 'inspiration_route');
  assert.strictEqual(profile.nextAction.skillId, 'inspiration_route');
  assert.strictEqual(profile.nextAction.lessonId, 'intent-map');
  assert.ok(profile.milestones.length === 5);
  assert.strictEqual(profile.summary.allMastered, false);
});

check('课程别名：完成系统课 emotion-map 计入 intent-map 课程证据', function () {
  const state = emptyState();
  state.system.completed = ['emotion-map'];
  const evidence = LM.collectEvidence(state);
  assert.strictEqual(evidence.completedLessons['intent-map'], true);
  assert.strictEqual(LM.evaluateCheck({ type: 'lessonAny', lessons: ['intent-map'] }, evidence), true);
  const profile = LM.buildLearningProfile(state);
  const first = profile.skills.filter(function (s) { return s.id === 'inspiration_route'; })[0];
  assert.strictEqual(first.doneCount, 1);
  assert.strictEqual(first.level, 'practicing');
});

check('技能掌握：灵感转译达成后进入下一技能推荐（旋律与动机）', function () {
  const state = emptyState();
  state.system.completed = ['emotion-map'];
  state.events = [
    { name: 'route_generated', seq: 1, sessionId: 's' },
    { name: 'analysis_finished', seq: 2, sessionId: 's' }
  ];
  const profile = LM.buildLearningProfile(state);
  const first = profile.skills.filter(function (s) { return s.id === 'inspiration_route'; })[0];
  assert.strictEqual(first.level, 'mastered');
  assert.strictEqual(first.progress, 100);
  assert.strictEqual(profile.summary.mastered, 1);
  assert.ok(profile.milestones[0].mastered === 1 && profile.milestones[0].achieved === false);
  assert.strictEqual(profile.nextSkill.id, 'melody_motif');
  assert.strictEqual(profile.nextAction.lessonId, 'motif');
  assert.ok(profile.nextAction.label.length > 0);
});

check('项目/事件混合证据：歌词与可唱性、录音轨、混音与母带技能按真实状态计算', function () {
  const state = emptyState();
  state.projects = {
    p1: projectWith({
      tracks: { melody: [{}, {}, {}, {}], chords: [], bass: [] },
      lyrics: { lines: [{ id: 'l1', text: '歌词', startBar: 0, bars: 4 }] },
      audioTracks: [{ id: 'audio-1' }],
      synthTracks: [{ id: 'synth-1' }]
    })
  };
  state.events = [
    { name: 'lyric_check_run' }, { name: 'vocal_check_run' },
    { name: 'audio_track_recorded' }, { name: 'audio_track_edited' }, { name: 'timeline_playhead_moved' },
    { name: 'track_mix_changed' }, { name: 'mix_diagnosis_run' }, { name: 'project_wav_exported' },
    { name: 'mastering_changed' }, { name: 'loudness_checked' }, { name: 'project_final_wav_exported' }, { name: 'daw_package_exported' },
    { name: 'version_saved' }
  ];
  state.system.completed = ['lyrics-hook', 'mix', 'mixing', 'recording', 'mastering', 'daw-project', 'feedback'];
  const profile = LM.buildLearningProfile(state);
  const byId = {};
  profile.skills.forEach(function (s) { byId[s.id] = s; });
  assert.strictEqual(byId.lyrics_vocal.level, 'mastered');
  assert.strictEqual(byId.audio_capture.level, 'mastered');
  assert.strictEqual(byId.timeline_edit.level, 'mastered');
  assert.strictEqual(byId.mix_balance.level, 'mastered');
  assert.strictEqual(byId.mix_diagnosis.level, 'mastered');
  assert.strictEqual(byId.mastering_loudness.level, 'mastered');
  assert.strictEqual(byId.final_export.level, 'mastered');
  assert.strictEqual(byId.version_review.level, 'mastered');
  // 未完成先修不影响已收集证据的技能本身达标，但会体现在先修/锁定状态
  assert.strictEqual(byId.audio_capture.prerequisitesMet, false);
  assert.strictEqual(byId.audio_capture.level, 'mastered');
});

check('待加强列表：只列练习中技能，并给出下一项未完成检查', function () {
  const state = emptyState();
  state.projects = { p1: projectWith({ lyrics: { lines: [{ id: 'l1', text: '词' }] } }) };
  state.events = [{ name: 'lyric_check_run' }];
  const profile = LM.buildLearningProfile(state);
  const weak = profile.weakSkills.filter(function (w) { return w.id === 'lyrics_vocal'; })[0];
  assert.ok(weak);
  assert.strictEqual(weak.doneCount, 2);
  assert.strictEqual(weak.totalChecks, 3);
  assert.ok(weak.nextCheck.indexOf('可唱性') !== -1); // 未完成的是 vocal_check_run
  assert.ok(weak.action && weak.action.skillId === 'lyrics_vocal');
});

check('全技能达成：所有阶段里程碑通过且不修改输入 state', function () {
  const state = buildMasteredState();
  const before = JSON.stringify(state);
  const profile = LM.buildLearningProfile(state);
  assert.strictEqual(profile.summary.mastered, 15);
  assert.strictEqual(profile.summary.percent, 100);
  assert.strictEqual(profile.summary.allMastered, true);
  assert.strictEqual(profile.nextSkill, null);
  assert.strictEqual(profile.nextAction, null);
  assert.strictEqual(profile.weakSkills.length, 0);
  assert.ok(profile.milestones.every(function (m) { return m.achieved; }));
  assert.strictEqual(JSON.stringify(state), before);
});

check('异常输入容错：null/空对象/缺字段不抛异常', function () {
  const a = LM.buildLearningProfile(null);
  const b = LM.buildLearningProfile({});
  assert.strictEqual(a.summary.totalSkills, 15);
  assert.strictEqual(b.summary.totalSkills, 15);
  assert.strictEqual(a.nextSkill.id, 'inspiration_route');
  assert.strictEqual(LM.buildLearningProfile({ projects: { p: null }, events: [null, { name: 1 }] }).summary.mastered, 0);
});

check('四步学习协议：15 个技能都有听/模仿/创作/达标四阶段，课程协议优先使用课程内容', function () {
  assert.strictEqual(LM.PROTOCOL_PHASES.length, 4);
  assert.deepStrictEqual(LM.PROTOCOL_PHASES.map(function (p) { return p.label; }), ['听', '模仿', '创作', '达标']);
  LM.SKILLS.forEach(function (skill) {
    const protocol = LM.getSkillProtocol(skill.id);
    assert.ok(protocol && protocol.phases.length === 4, '缺少技能四步协议: ' + skill.id);
    protocol.phases.forEach(function (phase) {
      assert.ok(phase.key && phase.label && phase.text.length > 0, skill.id + ' 协议阶段为空');
    });
  });
  const lesson = {
    id: 'borrowed',
    title: '借用和弦：给 8 小节加一次转弯',
    listeningPrompt: '听片段里突然“换了颜色”的那个和弦',
    steps: ['先听常规进行', '换副歌前和弦为 Ab → Eb', '对比听回常规进行'],
    successCriteria: '工程里在合适位置用了 1 次借用和弦'
  };
  const lp = LM.buildLessonProtocol(lesson);
  assert.strictEqual(lp.skillId, 'harmony_skeleton');
  assert.strictEqual(lp.phases.length, 4);
  assert.strictEqual(lp.phases[0].key, 'listen');
  assert.ok(lp.phases[0].text.indexOf('换了颜色') !== -1);
  assert.ok(lp.phases[1].text.indexOf('先听常规进行') !== -1);
  assert.ok(lp.phases[2].text.indexOf('Ab') !== -1);
  assert.strictEqual(lp.phases[3].text, '工程里在合适位置用了 1 次借用和弦');
  assert.ok(lp.relatedSkillIds.includes('harmony_skeleton'));
  assert.strictEqual(LM.buildLessonProtocol(null), null);
  assert.strictEqual(LM.getSkillProtocol('unknown'), null);
});

check('缺失课程的技能（录音/混音/母带等）也有四步协议与对应实验区动作', function () {
  ['audio_capture', 'timeline_edit', 'mix_diagnosis', 'mastering_loudness', 'final_export'].forEach(function (id) {
    const protocol = LM.getSkillProtocol(id);
    assert.ok(protocol && protocol.phases.length === 4, id + ' 缺少协议');
    const skill = LM.SKILLS.filter(function (s) { return s.id === id; })[0];
    assert.ok(skill && skill.checks.some(function (c) { return c.action && c.action.selector && c.action.selector.indexOf('.project-') === 0; }), id + ' 缺少实验区动作');
  });
  assert.strictEqual(Object.keys(LM.LESSON_PRIMARY_SKILL).length, 19);
  ['recording', 'mixing', 'mastering', 'daw-project'].forEach(function (lid) {
    const lp = LM.buildLessonProtocol({ id: lid, title: lid, steps: ['步骤一', '步骤二'], listeningPrompt: '听', successCriteria: '达标' });
    assert.ok(lp && lp.phases.length === 4, '新课程四步协议缺失: ' + lid);
  });
});

check('复习队列：练习中技能立即到期，已达标技能间隔 3 天到期并给出 upcoming/actions', function () {
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const state = emptyState();
  // 灵感转译已达标，最近练习于 2026-12-10（超过 3 天）
  state.system.completed = ['emotion-map'];
  state.events = [
    { name: 'route_generated', ts: '2026-12-10T10:00:00.000Z' },
    { name: 'analysis_finished', ts: '2026-12-10T10:01:00.000Z' },
    // 歌词技能练习中（缺 vocal_check_run）
    { name: 'lyric_check_run', ts: '2026-12-15T10:00:00.000Z' }
  ];
  state.projects = { p1: projectWith({ lyrics: { lines: [{ id: 'l1', text: '词' }] } }) };
  const profile = LM.buildLearningProfile(state, { now: now });
  assert.strictEqual(profile.reviewQueue.totalDue >= 2, true);
  // 练习中歌词技能优先级高，排在最前
  assert.strictEqual(profile.reviewQueue.due[0].skillId, 'lyrics_vocal');
  assert.ok(profile.reviewQueue.due[0].reason.indexOf('练习中') !== -1);
  assert.ok(profile.reviewQueue.due[0].action);
  const insp = profile.reviewQueue.due.filter(function (x) { return x.skillId === 'inspiration_route'; })[0];
  assert.ok(insp && insp.reason.indexOf('超过 3 天') !== -1);
  assert.strictEqual(profile.summary.reviewsDue, profile.reviewQueue.totalDue);
  // 近期刚练过的已达标技能进入 upcoming 而不是 due
  const recent = emptyState();
  recent.system.completed = ['emotion-map'];
  recent.events = [
    { name: 'route_generated', ts: '2026-12-16T09:00:00.000Z' },
    { name: 'analysis_finished', ts: '2026-12-16T09:01:00.000Z' }
  ];
  const p2 = LM.buildLearningProfile(recent, { now: now });
  assert.strictEqual(p2.reviewQueue.due.length, 0);
  assert.ok(p2.reviewQueue.upcoming.some(function (x) { return x.skillId === 'inspiration_route'; }));
});

check('薄弱加权：扒谱低置信度与响度偏离目标提高对应技能优先级', function () {
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const state = emptyState();
  state.events = [
    { name: 'transcription_practice_played', ts: '2026-12-16T09:00:00.000Z', input: { mode: 'reference' }, output: {} },
    { name: 'mastering_changed', ts: '2026-12-16T09:00:00.000Z' },
    { name: 'loudness_checked', ts: '2026-12-16T09:05:00.000Z', output: { target: { status: 'loud', deltaLu: 3.5 } } }
  ];
  const profile = LM.buildLearningProfile(state, { now: now });
  const byId = {};
  profile.skills.forEach(function (s) { byId[s.id] = s; });
  // listening_transcription: 1/3 完成 (practicing)，待加强优先级高于未开始技能
  assert.ok(byId.listening_transcription.weaknessScore > 4);
  assert.ok(byId.mastering_loudness.weaknessScore > 4);
  // 两者都在待加强/复习队列中；未开始的其他练习中技能优先级较低
  assert.ok(profile.reviewQueue.due.some(function (x) { return x.skillId === 'listening_transcription'; }));
});

check('阶段通关测评：空状态 5 个阶段均未通过并给出缺失原因；全达标状态 5 个全通过', function () {
  const emptyProfile = LM.buildLearningProfile(emptyState());
  assert.strictEqual(emptyProfile.assessments.length, 5);
  assert.strictEqual(emptyProfile.summary.assessmentsPassed, 0);
  const sw = emptyProfile.assessments.filter(function (a) { return a.stageId === 'songwriting'; })[0];
  assert.strictEqual(sw.passed, false);
  assert.strictEqual(sw.totalCriteria, 5);
  assert.ok(sw.missing.length >= 1);
  assert.ok(sw.criteria.every(function (c) { return c.label && Array.isArray(c.missing); }));
  assert.ok(sw.nextAction && sw.nextAction.skillId);

  const fullProfile = LM.buildLearningProfile(buildMasteredState());
  assert.strictEqual(fullProfile.summary.assessmentsPassed, 5);
  fullProfile.assessments.forEach(function (a) {
    assert.strictEqual(a.passed, true, a.id + ' 应通过');
    assert.strictEqual(a.score, 100);
    assert.strictEqual(a.missing.length, 0);
  });
});

check('间隔复习记录：记住了间隔递增，模糊/忘记缩短间隔并累计 lapses，不修改入参', function () {
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const empty = {};
  const r1 = LM.updateReviewRecord(empty, 'melody_motif', 'remembered', { now: now });
  assert.strictEqual(r1.changed, true);
  assert.strictEqual(r1.after.reps, 1);
  assert.strictEqual(r1.after.intervalDays, 1);
  assert.strictEqual(r1.after.lastOutcome, 'remembered');
  assert.strictEqual(r1.after.nextDueAt, new Date(now + 86400000).toISOString());
  assert.deepStrictEqual(empty, {});
  const r2 = LM.updateReviewRecord(r1.records, 'melody_motif', 'remembered', { now: now });
  assert.strictEqual(r2.after.reps, 2);
  assert.strictEqual(r2.after.intervalDays, 3);
  assert.ok(r2.after.ease > r1.after.ease);
  const rForget = LM.updateReviewRecord(r2.records, 'melody_motif', 'forgot', { now: now });
  assert.strictEqual(rForget.after.reps, 0);
  assert.strictEqual(rForget.after.intervalDays, 1);
  assert.strictEqual(rForget.after.lapses, 1);
  assert.ok(rForget.after.ease < r2.after.ease);
  const rFuzzy = LM.updateReviewRecord(rForget.records, 'melody_motif', 'fuzzy', { now: now });
  assert.strictEqual(rFuzzy.after.intervalDays, 1);
  assert.strictEqual(rFuzzy.after.lastOutcome, 'fuzzy');
  assert.strictEqual(rFuzzy.after.lapses, 1);
  const invalid = LM.updateReviewRecord(r1.records, 'melody_motif', 'unknown', { now: now });
  assert.strictEqual(invalid.changed, false);
});

check('复习队列读取复习记录：未到 nextDueAt 不进到期队列，到期的按记录原因出现', function () {
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const state = emptyState();
  state.system.completed = ['emotion-map'];
  state.events = [
    { name: 'route_generated', ts: '2026-12-16T09:00:00.000Z' },
    { name: 'analysis_finished', ts: '2026-12-16T09:01:00.000Z' }
  ];
  state.learning = {
    reviewRecords: {
      inspiration_route: {
        reps: 1, ease: 2.6, intervalDays: 3, lastReviewedAt: '2026-12-16T10:00:00.000Z',
        nextDueAt: '2026-12-19T10:00:00.000Z', lastOutcome: 'remembered', lapses: 0
      }
    }
  };
  const profile = LM.buildLearningProfile(state, { now: now });
  assert.strictEqual(profile.reviewQueue.due.length, 0);
  assert.ok(profile.reviewQueue.upcoming.some(function (x) { return x.skillId === 'inspiration_route'; }));
  // 把记录改到已到期（忘记后 1 天），应进入 due 且说明原因
  state.learning.reviewRecords.inspiration_route.nextDueAt = '2026-12-15T10:00:00.000Z';
  state.learning.reviewRecords.inspiration_route.lastOutcome = 'forgot';
  const p2 = LM.buildLearningProfile(state, { now: now });
  const due = p2.reviewQueue.due.filter(function (x) { return x.skillId === 'inspiration_route'; })[0];
  assert.ok(due);
  assert.ok(due.reason.indexOf('还不熟') !== -1);
  assert.strictEqual(due.intervalDays, 3);
});

check('随堂测验：5 阶段各出 1 题、不泄露答案、答错进入错题优先与统计', function () {
  assert.strictEqual(LM.QUIZ_QUESTIONS.length, 30);
  LM.SKILLS.forEach(function (skill) {
    const qs = LM.QUIZ_QUESTIONS.filter(function (q) { return q.skillId === skill.id; });
    assert.ok(qs.length >= 2, skill.id + ' 随堂测验题不足 2 道（实际 ' + qs.length + '）');
  });
  const state = emptyState();
  const set = LM.buildQuizSet(state);
  assert.strictEqual(set.length, 5);
  assert.deepStrictEqual(set.map(function (q) { return q.stage; }).sort(), ['arrangement', 'mastering', 'mixing', 'recording', 'songwriting']);
  assert.ok(set.every(function (q) { return !('answerIndex' in q) && !('explanation' in q); }));
  const first = set[0];
  const graded = LM.gradeQuizAnswer(first.id, 0);
  assert.strictEqual(graded.ok, true);
  assert.strictEqual(typeof graded.correct, 'boolean');
  assert.ok(graded.explanation.length > 0);
  assert.strictEqual(LM.gradeQuizAnswer('none', 0).ok, false);
  assert.strictEqual(LM.gradeQuizAnswer(first.id, 99).ok, false);
  // 找出该题正确/错误选项，记录一次答错
  const correctIdx = LM.gradeQuizAnswer(first.id, LM.QUIZ_QUESTIONS.filter(function (q) { return q.id === first.id; })[0].answerIndex).correctIndex;
  const wrongIdx = correctIdx === 0 ? 1 : 0;
  const wrong = LM.recordQuizAnswer({}, first.id, wrongIdx, { now: Date.parse('2026-12-16T12:00:00.000Z') });
  assert.strictEqual(wrong.changed, true);
  assert.strictEqual(wrong.after.lastCorrect, false);
  assert.strictEqual(wrong.after.wrongCount, 1);
  state.learning = { quizResults: wrong.results };
  const set2 = LM.buildQuizSet(state);
  assert.strictEqual(set2[0].id, first.id, '错题应优先出现在下一组测验');
  assert.strictEqual(set2[0].lastResult.lastCorrect, false);
  const right = LM.recordQuizAnswer(wrong.results, first.id, correctIdx);
  assert.strictEqual(right.after.lastCorrect, true);
  assert.strictEqual(right.after.wrongCount, 1);
  assert.strictEqual(right.after.attempts, 2);
  const summary = LM.summarizeQuizResults(wrong.results);
  assert.strictEqual(summary.answered, 1);
  assert.strictEqual(summary.wrong, 1);
});

check('前测/后测独立卷：固定 30 题同卷、两卷独立、不泄露答案，可记录/交卷/评分并比较', function () {
  assert.deepStrictEqual(LM.VALIDATION_PAPERS.map(function (p) { return p.id; }), ['pretest', 'posttest']);
  assert.strictEqual(LM.VALIDATION_PAPER_CONFIG.questionCount, 30);
  const paper = LM.buildValidationPaper('pretest');
  assert.strictEqual(paper.id, 'pretest');
  assert.strictEqual(paper.totalQuestions, 30);
  assert.strictEqual(paper.questions.length, 30);
  assert.deepStrictEqual(paper.questions.map(function (q) { return q.id; }), LM.QUIZ_QUESTIONS.map(function (q) { return q.id; }));
  assert.ok(paper.questions.every(function (q) { return !('answerIndex' in q) && !('explanation' in q); }));
  assert.strictEqual(LM.buildValidationPaper('unknown'), null);

  const now = Date.parse('2026-12-17T09:00:00.000Z');
  let pre = { answers: {}, startedAt: null, submittedAt: null };
  let post = { answers: {}, startedAt: null, submittedAt: null };
  const total = LM.QUIZ_QUESTIONS.length;
  LM.QUIZ_QUESTIONS.forEach(function (q, i) {
    const wrongIdx = q.answerIndex === 0 ? 1 : 0;
    const preIdx = i < 24 ? q.answerIndex : wrongIdx;
    const r = LM.recordValidationPaperAnswer(pre, q.id, preIdx, { now: now + i });
    assert.strictEqual(r.changed, true);
    pre = r.paper;
    const same = LM.recordValidationPaperAnswer(pre, q.id, preIdx, { now: now + i });
    assert.strictEqual(same.changed, false);
    assert.strictEqual(same.reason, 'same');
    const r2 = LM.recordValidationPaperAnswer(post, q.id, q.answerIndex, { now: now + 100 + i });
    assert.strictEqual(r2.changed, true);
    post = r2.paper;
  });
  assert.strictEqual(Object.keys(pre.answers).length, 30);
  assert.strictEqual(pre.startedAt, '2026-12-17T09:00:00.000Z');
  assert.strictEqual(pre.submittedAt, null);
  assert.strictEqual(LM.recordValidationPaperAnswer(pre, 'none', 0).changed, false);
  assert.strictEqual(LM.recordValidationPaperAnswer(pre, LM.QUIZ_QUESTIONS[0].id, 99).changed, false);

  const incomplete = { answers: Object.assign({}, pre.answers), startedAt: pre.startedAt, submittedAt: null };
  delete incomplete.answers[LM.QUIZ_QUESTIONS[0].id];
  const failSubmit = LM.submitValidationPaper(incomplete, { now: now });
  assert.strictEqual(failSubmit.ok, false);
  assert.strictEqual(failSubmit.remaining, 1);
  assert.ok(failSubmit.error.indexOf('1 题未作答') !== -1);

  const preBefore = JSON.stringify(pre);
  const preSubmit = LM.submitValidationPaper(pre, { now: now + 5000 });
  assert.strictEqual(JSON.stringify(pre), preBefore, '交卷不得修改入参');
  assert.strictEqual(preSubmit.ok, true);
  assert.strictEqual(preSubmit.paper.submittedAt, '2026-12-17T09:00:05.000Z');
  assert.strictEqual(preSubmit.result.answered, 30);
  assert.strictEqual(preSubmit.result.correct, 24);
  assert.strictEqual(preSubmit.result.wrong, 6);
  assert.strictEqual(preSubmit.result.accuracyPercent, 80);
  assert.strictEqual(preSubmit.result.byStage.songwriting.total, 10);
  assert.strictEqual(preSubmit.result.byStage.mastering.total, 6);
  assert.strictEqual(preSubmit.result.bySkill.melody_motif.total, 2);
  assert.strictEqual(LM.submitValidationPaper(preSubmit.paper).ok, false);
  assert.strictEqual(LM.recordValidationPaperAnswer(preSubmit.paper, LM.QUIZ_QUESTIONS[0].id, 0).changed, false);

  // 只有前测交卷时：可看前测分数，但不生成逐题结果/对比
  const onlyPre = LM.summarizeValidationPapers({ pretest: preSubmit.paper, posttest: post });
  assert.strictEqual(onlyPre.pretest.submitted, true);
  assert.strictEqual(onlyPre.pretest.correct, 24);
  assert.strictEqual(onlyPre.pretest.items.length, 0);
  assert.strictEqual(onlyPre.comparison.available, false);
  assert.strictEqual(onlyPre.comparison.accuracyDeltaPercent, null);

  const postSubmit = LM.submitValidationPaper(post, { now: now + 10000 });
  assert.strictEqual(postSubmit.ok, true);
  assert.strictEqual(postSubmit.result.correct, 30);
  assert.strictEqual(postSubmit.result.accuracyPercent, 100);
  const both = LM.summarizeValidationPapers({ pretest: preSubmit.paper, posttest: postSubmit.paper });
  assert.strictEqual(both.comparison.available, true);
  assert.strictEqual(both.comparison.pretestAccuracyPercent, 80);
  assert.strictEqual(both.comparison.posttestAccuracyPercent, 100);
  assert.strictEqual(both.comparison.accuracyDeltaPercent, 20);
  assert.strictEqual(both.comparison.correctDelta, 6);
  assert.strictEqual(both.comparison.byStage.songwriting.deltaAccuracyPercent >= 0, true);
  assert.strictEqual(both.pretest.items.length, 30);
  assert.strictEqual(both.pretest.items.filter(function (it) { return it.correct; }).length, 24);
  assert.strictEqual(both.posttest.items.filter(function (it) { return it.correct; }).length, 30);
  // 随堂测验结果独立：不应被前测/后测写入或覆盖
  assert.deepStrictEqual(preSubmit.paper.answers[LM.QUIZ_QUESTIONS[0].id], LM.QUIZ_QUESTIONS[0].answerIndex);
});

check('学习效果报告：包含前测/后测独立卷汇总且与随堂测验分开', function () {
  const now = Date.parse('2026-12-17T10:00:00.000Z');
  const state = emptyState();
  state.learning = {
    quizResults: { 'q-song-1': { attempts: 1, lastCorrect: true } },
    reviewRecords: {},
    validationPapers: { pretest: { answers: {}, startedAt: null, submittedAt: null }, posttest: { answers: {}, startedAt: null, submittedAt: null } }
  };
  LM.QUIZ_QUESTIONS.forEach(function (q) {
    state.learning.validationPapers.pretest.answers[q.id] = q.answerIndex;
  });
  state.learning.validationPapers.pretest.startedAt = '2026-12-17T09:00:00.000Z';
  state.learning.validationPapers.pretest.submittedAt = '2026-12-17T09:10:00.000Z';
  state.events = [{ name: 'learning_validation_answered', ts: '2026-12-17T09:05:00.000Z', sessionId: 's1' },
    { name: 'learning_validation_submitted', ts: '2026-12-17T09:10:00.000Z', sessionId: 's1' }];
  const report = LM.buildLearningReport(state, { now: now });
  assert.strictEqual(report.schemaVersion, 2);
  assert.strictEqual(report.quiz.answered, 1);
  assert.strictEqual(report.validation.pretest.submitted, true);
  assert.strictEqual(report.validation.pretest.correct, 30);
  assert.strictEqual(report.validation.posttest.submitted, false);
  assert.strictEqual(report.validation.comparison.available, false);
  assert.strictEqual(report.activity.learning_validation_answered, 1);
  assert.strictEqual(report.activity.learning_validation_submitted, 1);
  assert.ok(report.evidenceNotes.some(function (n) { return n.indexOf('前测/后测') !== -1; }));
});

check('自适应下一步：有练习中的已解锁技能时优先于未开始的后续技能', function () {
  const state = emptyState();
  state.system.completed = ['emotion-map'];
  state.events = [
    { name: 'route_generated' }, { name: 'analysis_finished' },
    { name: 'transcription_practice_played' }, { name: 'transcription_practice_compared' }
  ];
  state.projects = { p1: projectWith() };
  const profile = LM.buildLearningProfile(state);
  const listening = profile.skills.filter(function (s) { return s.id === 'listening_transcription'; })[0];
  assert.strictEqual(listening.level, 'practicing');
  assert.strictEqual(listening.prerequisitesMet, true);
  assert.strictEqual(profile.nextSkill.id, 'listening_transcription');
  assert.strictEqual(profile.nextAction.skillId, 'listening_transcription');
});

check('作品进阶里程碑：8 小节草稿 → 30 秒副歌 → 3 分钟完整歌按工程真实进度判定', function () {
  const state = emptyState();
  const emptyProfile = LM.buildLearningProfile(state);
  assert.strictEqual(emptyProfile.workStages.length, 3);
  assert.strictEqual(emptyProfile.summary.workStagesAchieved, 0);
  assert.ok(emptyProfile.workStages.every(function (w) { return w.achieved === false && w.action; }));

  state.projects = {
    p1: projectWith({
      bars: 8,
      tempo: 100,
      tracks: { melody: [{ bar: 0 }, { bar: 1 }, { bar: 2 }, { bar: 3 }], chords: [], bass: [] },
      sections: [{ name: 'A', bars: 4 }, { name: 'B', bars: 4 }]
    })
  };
  let profile = LM.buildLearningProfile(state);
  assert.strictEqual(profile.workStages.filter(function (w) { return w.achieved; }).map(function (w) { return w.id; }).join(','), 'draft-8');

  state.projects.p1.bars = 16;
  state.projects.p1.sections = [{ name: '副歌 A1', bars: 4 }, { name: '副歌 A2', bars: 4 }, { name: '副歌 B', bars: 4 }, { name: '尾句', bars: 4 }];
  profile = LM.buildLearningProfile(state);
  assert.ok(profile.workStages.filter(function (w) { return w.id === 'chorus-30s'; })[0].achieved);
  assert.strictEqual(profile.summary.workStagesAchieved, 2);

  state.projects.p1.bars = 64;
  state.projects.p1.tempo = 84;
  state.projects.p1.sections = ['主歌 1', '预副歌', '副歌 1', '主歌 2', '副歌 2', '桥段', '副歌 3', '尾奏'].map(function (name, i) {
    return { name: name, bars: [8, 4, 8, 8, 8, 8, 8, 12][i] };
  });
  profile = LM.buildLearningProfile(state);
  assert.strictEqual(profile.summary.workStagesAchieved, 3);
  assert.ok(profile.workStages.every(function (w) { return w.achieved; }));
});

check('学习效果报告：汇总概览/掌握度/测评/作品阶段/测验/复习/活动指标且可复现', function () {
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const empty = LM.buildLearningReport(emptyState(), { now: now });
  assert.strictEqual(empty.schemaVersion, 2);
  assert.strictEqual(empty.generatedAt, '2026-12-16T12:00:00.000Z');
  assert.strictEqual(empty.overview.eventCount, 0);
  assert.strictEqual(empty.overview.lessonsCompleted, 0);
  assert.strictEqual(empty.mastery.totalSkills, 15);
  assert.strictEqual(empty.mastery.mastered, 0);
  assert.strictEqual(empty.assessments.total, 5);
  assert.strictEqual(empty.assessments.passed, 0);
  assert.strictEqual(empty.workStages.length, 3);
  assert.strictEqual(empty.quiz.accuracyPercent, 0);
  assert.strictEqual(empty.review.records, 0);
  assert.ok(empty.evidenceNotes.length >= 2);

  const state = emptyState();
  state.participantId = 'U07';
  state.system.completed = ['emotion-map', 'motif'];
  state.routes = [{ id: 'r1', progress: { completed: ['intent-map', 'mix'] } }];
  state.events = [
    { name: 'route_generated', ts: '2026-12-16T09:00:00.000Z', sessionId: 's1' },
    { name: 'lesson_completed', ts: '2026-12-16T09:05:00.000Z', sessionId: 's1', input: { lessonId: 'motif' } },
    { name: 'note_added', ts: '2026-12-16T09:10:00.000Z', sessionId: 's2' },
    { name: 'project_form_applied', ts: '2026-12-16T09:15:00.000Z', sessionId: 's2' },
    { name: 'learning_quiz_answered', ts: '2026-12-16T09:20:00.000Z', sessionId: 's2' },
    { name: 'learning_review_rated', ts: '2026-12-16T09:25:00.000Z', sessionId: 's2' }
  ];
  state.projects = {
    p1: projectWith({
      bars: 16, tempo: 90, formId: 'chorus-30s', formTitle: '30 秒副歌',
      tracks: { melody: [{ bar: 0 }, { bar: 1 }, { bar: 2 }, { bar: 3 }], chords: [], bass: [] },
      sections: [{ name: '副歌 A1', bars: 4 }, { name: '副歌 A2', bars: 4 }, { name: '副歌 B', bars: 4 }, { name: '尾句', bars: 4 }],
      lyrics: { lines: [{ id: 'l1', text: '词' }] },
      audioTracks: [{ id: 'audio-1' }],
      synthTracks: [{ id: 'synth-1' }],
      versions: [{ id: 'v1' }, { id: 'v2' }]
    })
  };
  state.learning = {
    quizResults: {
      'q-song-1': { attempts: 1, lastCorrect: true },
      'q-song-2': { attempts: 2, lastCorrect: false },
      'q-arr-1': { attempts: 1, lastCorrect: true }
    },
    reviewRecords: {
      melody_motif: { reps: 2, ease: 2.7, intervalDays: 3, nextDueAt: '2026-12-15T00:00:00.000Z', lastOutcome: 'remembered', lapses: 0 },
      lyrics_vocal: { reps: 0, ease: 2.3, intervalDays: 1, nextDueAt: '2026-12-15T00:00:00.000Z', lastOutcome: 'forgot', lapses: 2 }
    }
  };
  const before = JSON.stringify(state);
  const report = LM.buildLearningReport(state, { now: now });
  assert.strictEqual(JSON.stringify(state), before);
  assert.strictEqual(report.participantId, 'U07');
  assert.strictEqual(report.overview.sessions, 2);
  assert.strictEqual(report.overview.eventCount, 6);
  assert.strictEqual(report.overview.lessonsCompleted, 4); // emotion-map/motif/intent-map/mix
  assert.strictEqual(report.overview.projects, 1);
  assert.strictEqual(report.overview.firstEventAt, '2026-12-16T09:00:00.000Z');
  assert.strictEqual(report.overview.lastEventAt, '2026-12-16T09:25:00.000Z');
  assert.strictEqual(report.projects[0].bars, 16);
  assert.strictEqual(report.projects[0].durationSec, 42.67);
  assert.strictEqual(report.projects[0].formTitle, '30 秒副歌');
  assert.strictEqual(report.projects[0].sections, 4);
  assert.strictEqual(report.projects[0].versions, 2);
  assert.strictEqual(report.quiz.answered, 3);
  assert.strictEqual(report.quiz.correct, 2);
  assert.strictEqual(report.quiz.wrong, 1);
  assert.strictEqual(report.quiz.accuracyPercent, 67);
  assert.strictEqual(report.quiz.byStage.songwriting.answered, 2);
  assert.strictEqual(report.quiz.byStage.arrangement.correct, 1);
  assert.strictEqual(report.review.records, 2);
  assert.strictEqual(report.review.outcomes.remembered, 1);
  assert.strictEqual(report.review.outcomes.forgot, 1);
  assert.strictEqual(report.review.lapses, 2);
  assert.ok(report.review.due >= 2);
  assert.strictEqual(report.workStages.filter(function (w) { return w.achieved; }).length, 2);
  assert.strictEqual(report.activity.project_form_applied, 1);
  assert.strictEqual(report.activity.learning_quiz_answered, 1);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
