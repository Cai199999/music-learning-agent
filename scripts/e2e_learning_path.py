#!/usr/bin/env python3
"""
系统学习路径与掌握度面板 E2E（真实 UI）：

- 学习中心展示 5 阶段 / 15 技能 / 检查项进度 / 下一步推荐
- 点击下一步推荐可打开对应系统课程（课程别名映射）并记录 learning_next_action_opened 事件
- 面板检查项与技能展开内容渲染正常、无 JS 错误

用法：python3 scripts/e2e_learning_path.py [--base-url http://127.0.0.1:5183]
"""

import argparse
import json
import sys
import time
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from e2e_smoke import create_session, free_port, http_ok, wd  # noqa: E402


def run(base_url):
    port = free_port()
    proc, wd_base = create_session("geckodriver", port)
    try:
        def sync(script):
            res = wd(wd_base, "POST", "/execute/sync", {"script": script, "args": []})
            value = res.get("value")
            if isinstance(value, dict) and value.get("__error"):
                raise AssertionError(value["__error"])
            return value

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(0.8)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.3)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")
        time.sleep(0.3)

        # 初始学习中心为空：显示“还没有学习计划”，点击跳转到“从这里开始”
        empty = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const box = document.querySelector('#view-center .learning-empty');
return {
  view: st.view,
  hasEmpty: !!box,
  emptyText: box ? box.textContent : '',
  hasStart: !!document.querySelector('#view-center .learning-empty-start'),
  hasPanel: !!document.querySelector('#view-center .learning-path'),
  hasHeroArt: !!document.querySelector('#view-center .demo-hero-art'),
  nav: Array.from(document.querySelectorAll('.demo-nav-btn')).map(b => b.textContent.trim()),
  errors: window.__errors || []
};
""")
        if not (empty["view"] == "center" and empty["hasEmpty"] and "还没有学习计划" in empty["emptyText"]
                and empty["hasStart"] and not empty["hasPanel"] and not empty["hasHeroArt"]
                and empty["nav"][:3] == ["从这里开始", "学习中心", "课程中心"] and not empty["errors"]):
            raise AssertionError("学习中心初始空状态/导航异常: %r" % (empty,))

        sync("document.querySelector('.learning-empty-start').click(); return true;")
        time.sleep(0.4)
        started = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  view: st.view,
  plannerStep: st.planner ? st.planner.step : null,
  hasModeCards: document.querySelectorAll('#view-planner .mode-card').length === 1,
  hasStarterGuide: !!document.querySelector('#view-planner .starter-guide'),
  starterSteps: document.querySelectorAll('#view-planner .starter-guide .starter-step').length,
  hasExploreCard: !!document.querySelector('#view-planner .explore-card'),
  exploreButtons: document.querySelectorAll('#view-planner .explore-card .explore-pad-btn').length,
  headerText: (document.querySelector('#view-planner .planner-shell > .demo-section-head h2') || {}).textContent || '',
  headerFirst: !!document.querySelector('#view-planner .planner-shell > .demo-section-head:first-child'),
  guideBeforeEntry: (() => {
    const shell = document.querySelector('#view-planner .planner-shell');
    if (!shell) return false;
    const children = Array.from(shell.children);
    const iStarter = children.findIndex(x => x.classList.contains('starter-guide'));
    const iExplore = children.findIndex(x => x.classList.contains('explore-card'));
    const iMode = children.findIndex(x => x.classList.contains('planner-mode-card'));
    return iStarter >= 0 && iExplore >= 0 && iMode >= 0 && iStarter < iMode && iExplore < iMode;
  })(),
  errors: window.__errors || []
};
""")
        if not (started["view"] == "planner" and started["plannerStep"] == 1 and started["hasModeCards"]
                and started["hasStarterGuide"] and started["starterSteps"] == 4
                and started["hasExploreCard"] and started["exploreButtons"] >= 3
                and started["headerFirst"] and started["guideBeforeEntry"]
                and "学习计划" in started["headerText"] and not started["errors"]):
            raise AssertionError("空状态跳转“从这里开始”或新手引导/探索卡异常: %r" % (started,))

        # 新手 4 步引导前两个按钮应能跳转到入口卡片（滚动可见）
        for idx in (0, 1):
            sync("window.scrollTo(0, 0); const btns = document.querySelectorAll('#view-planner .starter-guide .starter-step button'); if (!btns[%d]) throw new Error('缺少新手按钮'); btns[%d].click(); return true;" % (idx, idx))
            time.sleep(0.6)
            jumped = sync("""
const card = document.querySelector('.planner-mode-card');
const rect = card ? card.getBoundingClientRect() : null;
return {
  scrollY: window.scrollY,
  inView: !!(rect && rect.top < window.innerHeight && rect.bottom > 0),
  errors: window.__errors || []
};
""")
            if not (jumped["scrollY"] > 0 and jumped["inView"] and not jumped["errors"]):
                raise AssertionError("新手引导按钮 %d 未跳转到入口卡片: %r" % (idx + 1, jumped))

        # 未确认学习计划时点击第 3 个按钮“开始第一课”不应直接进入课程
        sync("window.scrollTo(0, 0); const btns = document.querySelectorAll('#view-planner .starter-guide .starter-step button'); if (!btns[2]) throw new Error('缺少开始第一课按钮'); btns[2].click(); return true;")
        time.sleep(0.4)
        blocked_lesson = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  view: st.view,
  activeLessonId: st.activeLessonId || null,
  step: st.planner ? st.planner.step : null,
  toast: (document.getElementById('toast') || {}).textContent || '',
  lessonOpened: (st.events || []).filter(e => e.name === 'lesson_opened').length,
  errors: window.__errors || []
};
""")
        if not (blocked_lesson["view"] == "planner" and blocked_lesson["activeLessonId"] is None
                and blocked_lesson["step"] == 1 and blocked_lesson["lessonOpened"] == 0
                and "学习计划" in blocked_lesson["toast"] and not blocked_lesson["errors"]):
            raise AssertionError("未确认计划时“开始第一课”不应直接跳转课程: %r" % (blocked_lesson,))

        # 个人中心不再展示 4EX 阶段条（截图内容已删除）
        sync("document.querySelector('.demo-nav-btn[data-view=\"personal\"]').click(); return true;")
        time.sleep(0.4)
        personal_clean = sync("""
return {
  hasFourExBar: !!document.querySelector('.four-ex-bar, .four-ex-step'),
  errors: window.__errors || []
};
""")
        if not (not personal_clean["hasFourExBar"] and not personal_clean["errors"]):
            raise AssertionError("个人中心仍残留 4EX 阶段条: %r" % (personal_clean,))
        sync("document.querySelector('.demo-nav-btn[data-view=\"planner\"]').click(); return true;")
        time.sleep(0.4)

        # 通过真实 UI 生成一条学习计划，再回到学习中心
        sync("""
const card = document.querySelector('#view-planner .mode-card');
if (!card) throw new Error('找不到开始描述入口');
card.click();
return true;
""")
        time.sleep(0.2)
        sync("""
const ta = document.querySelector('#view-planner textarea');
if (!ta) throw new Error('找不到输入框');
ta.value = '测试学习计划：安静但有前进感。';
ta.dispatchEvent(new Event('input', { bubbles: true }));
ta.dispatchEvent(new Event('change', { bubbles: true }));
const btn = Array.from(document.querySelectorAll('#view-planner .planner-form button')).find(b => b.textContent.trim().includes('分析我的意图'));
if (!btn) throw new Error('找不到分析我的意图按钮');
btn.click();
return true;
""")
        deadline = time.time() + 10
        while time.time() < deadline:
            if sync("return Array.from(document.querySelectorAll('.planner-footer button')).some(b => b.textContent.trim() === '生成学习计划');"):
                break
            time.sleep(0.2)
        sync("""
const btn = Array.from(document.querySelectorAll('.planner-footer button')).find(b => b.textContent.trim() === '生成学习计划');
if (!btn) throw new Error('找不到生成学习计划按钮');
btn.click();
return true;
""")
        time.sleep(0.4)
        # 计划预览不会自动加入学习中心
        sync("document.querySelector('.demo-nav-btn[data-view=\"center\"]').click(); return true;")
        time.sleep(0.4)
        preview_center = sync("""
return {
  hasEmpty: !!document.querySelector('#view-center .learning-empty'),
  hasPlanCard: !!document.querySelector('#view-center .learning-plan-card'),
  errors: window.__errors || []
};
""")
        if not (preview_center["hasEmpty"] and not preview_center["hasPlanCard"] and not preview_center["errors"]):
            raise AssertionError("未确认的学习计划不应自动进入学习中心: %r" % (preview_center,))
        # 回到从这里开始，由用户显式确认添加到学习中心
        sync("document.querySelector('.demo-nav-btn[data-view=\"planner\"]').click(); return true;")
        time.sleep(0.4)
        sync("document.querySelector('.planner-save-plan').click(); return true;")
        time.sleep(0.5)
        saved_center = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  view: st.view,
  hasPlanCard: !!document.querySelector('#view-center .learning-plan-card'),
  hasAgentNote: !!document.querySelector('#view-center .learning-plan-agent'),
  routes: (st.routes || []).length,
  errors: window.__errors || []
};
""")
        if not (saved_center["view"] == "center" and saved_center["hasPlanCard"] and saved_center["hasAgentNote"]
                and saved_center["routes"] == 1 and not saved_center["errors"]):
            raise AssertionError("确认添加学习计划异常: %r" % (saved_center,))

        initial = sync("""
const panel = document.querySelector('.learning-path');
return {
  exists: !!panel,
  hasPlanCard: !!document.querySelector('.learning-plan-card'),
  hasPlanAgent: !!document.querySelector('.learning-plan-agent'),
  masteryPercent: panel ? Number(panel.getAttribute('data-mastery-percent')) : -1,
  stages: document.querySelectorAll('.learning-path .learning-stage-card').length,
  skills: document.querySelectorAll('.learning-path .learning-skill').length,
  nextText: (panel && panel.querySelector('.learning-next-card')) ? panel.querySelector('.learning-next-card').textContent : '',
  hasNextBtn: !!document.querySelector('.learning-next-action'),
  pendingChecks: document.querySelectorAll('.learning-path .learning-checks li.pending').length,
  doneChecks: document.querySelectorAll('.learning-path .learning-checks li.done').length,
  protocolDetails: document.querySelectorAll('.learning-path .learning-protocol-details').length,
  hasReportExport: !!document.querySelector('.learning-report-export'),
  reviewBox: !!document.querySelector('.learning-review-box'),
  assessmentCards: document.querySelectorAll('.learning-assessment-card').length,
  hasAssessBtn: !!document.querySelector('.learning-assessment-btn'),
  quizItems: document.querySelectorAll('.learning-quiz-item').length,
  quizStages: Array.from(document.querySelectorAll('.learning-quiz-item')).map(x => x.getAttribute('data-stage')).sort(),
  quizHeader: (document.querySelector('.learning-quiz h4') || {}).textContent || '',
  validationCards: Array.from(document.querySelectorAll('.learning-validation-paper')).map(x => ({
    id: x.getAttribute('data-paper-id'),
    submitted: x.getAttribute('data-submitted'),
    answered: x.getAttribute('data-answered')
  })),
  levelLabels: Array.from(document.querySelectorAll('.learning-path .learning-skill-level')).map(x => x.textContent),
  errors: window.__errors || []
};
""")
        if not (initial["exists"] and initial["hasPlanCard"] and initial["hasPlanAgent"] and initial["masteryPercent"] == 0 and initial["stages"] == 5
                and initial["skills"] == 15 and initial["hasNextBtn"]
                and "灵感转译" in initial["nextText"]
                and initial["pendingChecks"] >= 30 and initial["doneChecks"] >= 1
                and initial["protocolDetails"] == 15
                and initial["hasReportExport"]
                and initial["reviewBox"] and initial["assessmentCards"] == 5 and initial["hasAssessBtn"]
                and initial["quizItems"] == 5
                and initial["quizStages"] == ["arrangement", "mastering", "mixing", "recording", "songwriting"]
                and "错题 0" in initial["quizHeader"]
                and initial["validationCards"] == [
                    {"id": "pretest", "submitted": "false", "answered": "0"},
                    {"id": "posttest", "submitted": "false", "answered": "0"}
                ]
                and any("待先修" in x for x in initial["levelLabels"])
                and not initial["errors"]):
            raise AssertionError("学习路径面板初始状态异常: %r" % (initial,))

        # 导出学习效果报告：记录 learning_report_exported 事件
        sync("document.querySelector('.learning-report-export').click(); return true;")
        time.sleep(0.3)
        report_export = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'learning_report_exported').slice(-1)[0] || null;
return { event: ev ? { input: ev.input, output: ev.output } : null, errors: window.__errors || [] };
""")
        if not (report_export["event"] and str(report_export["event"]["output"].get("fileName", "")).startswith("learning-report-")
                and report_export["event"]["output"].get("eventCount", 0) >= 1
                and report_export["event"]["output"].get("validationPretestSubmitted") is False
                and report_export["event"]["output"].get("validationPosttestSubmitted") is False
                and not report_export["errors"]):
            raise AssertionError("学习效果报告导出异常: %r" % (report_export,))

        # 阶段通关测评：空状态点击运行应给出未通过原因并记录事件
        sync("""
const card = document.querySelector('.learning-assessment-card[data-stage="songwriting"]');
if (!card) throw new Error('找不到词曲阶段测评卡片');
const btn = card.querySelector('.learning-assessment-btn');
if (!btn) throw new Error('找不到运行阶段测评按钮');
btn.click();
return true;
""")
        time.sleep(0.4)
        assessed = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'learning_stage_assessed').slice(-1)[0] || null;
const card = document.querySelector('.learning-assessment-card[data-stage="songwriting"]');
return {
  event: ev ? { input: ev.input, output: ev.output } : null,
  cardPassed: card ? card.getAttribute('data-passed') : null,
  resultText: card ? (card.querySelector('.learning-assessment-result') || {}).textContent || '' : '',
  missingItems: card ? card.querySelectorAll('.learning-assessment-missing li').length : 0,
  hasNextBtn: !!(card && card.querySelector('.learning-assessment-next')),
  errors: window.__errors || []
};
""")
        if not (assessed["event"] and assessed["event"]["input"].get("stageId") == "songwriting"
                and assessed["event"]["output"].get("passed") is False
                and len(assessed["event"]["output"].get("missing", [])) >= 1
                and assessed["cardPassed"] == "false"
                and "未通过" in assessed["resultText"]
                and assessed["missingItems"] >= 1 and assessed["hasNextBtn"]
                and not assessed["errors"]):
            raise AssertionError("阶段通关测评运行异常: %r" % (assessed,))

        # 随堂测验：先答错 → 错题回顾优先 + 显示解析；再答对 → 从错题回顾移除
        quiz_wrong = sync("""
const item = document.querySelector('.learning-quiz-item');
if (!item) throw new Error('找不到随堂测验题');
const qid = item.getAttribute('data-question-id');
const q = window.LearningModel.QUIZ_QUESTIONS.find(x => x.id === qid);
if (!q) throw new Error('找不到题目配置: ' + qid);
const wrongIndex = q.answerIndex === 0 ? 1 : 0;
const btn = item.querySelector('.learning-quiz-option[data-index="' + wrongIndex + '"]');
if (!btn) throw new Error('找不到错误选项按钮');
btn.click();
return { qid, wrongIndex, correctIndex: q.answerIndex };
""")
        time.sleep(0.4)
        wrong_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'learning_quiz_answered').slice(-1)[0] || null;
const targetQid = %s;
const item = Array.from(document.querySelectorAll('.learning-quiz-item')).find(x => x.getAttribute('data-question-id') === targetQid);
return {
  record: st.learning && st.learning.quizResults ? st.learning.quizResults[%s] || null : null,
  event: ev ? { input: ev.input, output: ev.output } : null,
  resultText: item ? (item.querySelector('.learning-quiz-result') || {}).textContent || '' : '',
  resultClass: item && item.querySelector('.learning-quiz-result') ? item.querySelector('.learning-quiz-result').className : '',
  header: (document.querySelector('.learning-quiz h4') || {}).textContent || '',
  firstQuestionId: (document.querySelector('.learning-quiz-item') || {}).getAttribute ? document.querySelector('.learning-quiz-item').getAttribute('data-question-id') : '',
  errors: window.__errors || []
};
""" % (json.dumps(quiz_wrong["qid"]), json.dumps(quiz_wrong["qid"])))
        if not (wrong_state["record"] and wrong_state["record"]["lastCorrect"] is False
                and wrong_state["event"] and wrong_state["event"]["output"].get("correct") is False
                and wrong_state["event"]["input"].get("questionId") == quiz_wrong["qid"]
                and wrong_state["firstQuestionId"] == quiz_wrong["qid"]
                and "回答错误" in wrong_state["resultText"] and "正确答案" in wrong_state["resultText"]
                and "wrong" in wrong_state["resultClass"]
                and "错题 1" in wrong_state["header"]
                and not wrong_state["errors"]):
            raise AssertionError("随堂测验答错/错题回顾异常: %r" % (wrong_state,))

        sync("""
const targetQid = %s;
const item = Array.from(document.querySelectorAll('.learning-quiz-item')).find(x => x.getAttribute('data-question-id') === targetQid);
if (!item) throw new Error('错题未保留在测验中');
const btn = item.querySelector('.learning-quiz-option[data-index="%s"]');
if (!btn) throw new Error('找不到正确选项按钮');
btn.click();
return true;
""" % (json.dumps(quiz_wrong["qid"]), json.dumps(quiz_wrong["correctIndex"])))
        time.sleep(0.4)
        right_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const list = evs.filter(e => e.name === 'learning_quiz_answered');
return {
  record: st.learning && st.learning.quizResults ? st.learning.quizResults[%s] || null : null,
  eventCount: list.length,
  lastEvent: list.length ? { input: list[list.length - 1].input, output: list[list.length - 1].output } : null,
  header: (document.querySelector('.learning-quiz h4') || {}).textContent || '',
  errors: window.__errors || []
};
""" % json.dumps(quiz_wrong["qid"]))
        if not (right_state["record"] and right_state["record"]["lastCorrect"] is True
                and right_state["record"]["attempts"] == 2
                and right_state["eventCount"] >= 2
                and right_state["lastEvent"] and right_state["lastEvent"]["output"].get("correct") is True
                and "错题 0" in right_state["header"]
                and not right_state["errors"]):
            raise AssertionError("随堂测验答对/错题移除异常: %r" % (right_state,))

        # 前测/后测独立卷：固定 30 题；前测答 24 对 6 错并交卷锁定；后测全对后解锁逐题解析与前后测对比
        sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
if (!card) throw new Error('找不到前测独立卷卡片');
const btn = card.querySelector('.learning-validation-open');
if (!btn) throw new Error('找不到开始前测按钮');
btn.click();
return true;
""")
        time.sleep(0.4)
        pre_open = sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
return {
  items: card ? card.querySelectorAll('.learning-validation-item').length : 0,
  submitDisabled: (card && card.querySelector('.learning-validation-submit')) ? card.querySelector('.learning-validation-submit').disabled : null,
  results: card ? card.querySelectorAll('.learning-validation-result').length : -1,
  errors: window.__errors || []
};
""")
        if not (pre_open["items"] == 30 and pre_open["submitDisabled"] is True
                and pre_open["results"] == 0 and not pre_open["errors"]):
            raise AssertionError("前测独立卷打开异常: %r" % (pre_open,))

        answered_pre = sync("""
const qs = window.LearningModel.QUIZ_QUESTIONS;
let clicks = 0;
for (let i = 0; i < qs.length; i++) {
  const q = qs[i];
  const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
  if (!card) throw new Error('前测卡片消失');
  const item = card.querySelector('.learning-validation-item[data-question-id="' + q.id + '"]');
  if (!item) throw new Error('找不到前测题目: ' + q.id);
  const idx = i < 24 ? q.answerIndex : (q.answerIndex === 0 ? 1 : 0);
  const btn = item.querySelector('.learning-validation-option[data-index="' + idx + '"]');
  if (!btn) throw new Error('找不到前测选项: ' + q.id);
  btn.click();
  clicks += 1;
}
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const paper = st.learning && st.learning.validationPapers ? st.learning.validationPapers.pretest : null;
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
return {
  clicks,
  answered: paper ? Object.keys(paper.answers || {}).length : 0,
  submittedAt: paper ? paper.submittedAt : null,
  otherPaperAnswers: st.learning && st.learning.validationPapers && st.learning.validationPapers.posttest
    ? Object.keys(st.learning.validationPapers.posttest.answers || {}).length : -1,
  submitDisabled: (card && card.querySelector('.learning-validation-submit')) ? card.querySelector('.learning-validation-submit').disabled : null,
  results: card ? card.querySelectorAll('.learning-validation-result').length : -1,
  events: (st.events || []).filter(e => e.name === 'learning_validation_answered').length,
  errors: window.__errors || []
};
""")
        if not (answered_pre["clicks"] == 30 and answered_pre["answered"] == 30
                and answered_pre["submittedAt"] is None and answered_pre["otherPaperAnswers"] == 0
                and answered_pre["submitDisabled"] is False and answered_pre["results"] == 0
                and answered_pre["events"] == 30 and not answered_pre["errors"]):
            raise AssertionError("前测独立卷作答异常: %r" % (answered_pre,))

        sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
const btn = card ? card.querySelector('.learning-validation-submit') : null;
if (!btn || btn.disabled) throw new Error('前测交卷按钮不可用');
btn.click();
return true;
""")
        time.sleep(0.4)
        pre_submitted = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const paper = st.learning.validationPapers.pretest;
const ev = (st.events || []).filter(e => e.name === 'learning_validation_submitted').slice(-1)[0] || null;
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
return {
  submittedAt: paper.submittedAt,
  answered: Object.keys(paper.answers || {}).length,
  event: ev ? { input: ev.input, output: ev.output } : null,
  scoreText: card ? (card.querySelector('.learning-validation-score') || {}).textContent || '' : '',
  lockedText: card ? (card.querySelector('.learning-validation-review-locked') || {}).textContent || '' : '',
  optionsDisabled: card ? Array.from(card.querySelectorAll('.learning-validation-option')).every(b => b.disabled) : false,
  results: card ? card.querySelectorAll('.learning-validation-result').length : -1,
  hasSubmit: !!(card && card.querySelector('.learning-validation-submit')),
  comparison: !!document.querySelector('.learning-validation-comparison'),
  errors: window.__errors || []
};
""")
        if not (pre_submitted["submittedAt"] and pre_submitted["answered"] == 30
                and pre_submitted["event"] and pre_submitted["event"]["input"].get("paperId") == "pretest"
                and pre_submitted["event"]["output"].get("correct") == 24
                and pre_submitted["event"]["output"].get("wrong") == 6
                and pre_submitted["event"]["output"].get("accuracyPercent") == 80
                and "24 / 30" in pre_submitted["scoreText"] and "80%" in pre_submitted["scoreText"]
                and "后测" in pre_submitted["lockedText"]
                and pre_submitted["optionsDisabled"] is True and pre_submitted["results"] == 0
                and pre_submitted["hasSubmit"] is False and pre_submitted["comparison"] is False
                and not pre_submitted["errors"]):
            raise AssertionError("前测交卷/锁定异常: %r" % (pre_submitted,))

        sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="posttest"]');
if (!card) throw new Error('找不到后测独立卷卡片');
const btn = card.querySelector('.learning-validation-open');
if (!btn) throw new Error('找不到开始后测按钮');
btn.click();
return true;
""")
        time.sleep(0.4)
        answered_post = sync("""
const qs = window.LearningModel.QUIZ_QUESTIONS;
for (let i = 0; i < qs.length; i++) {
  const q = qs[i];
  const card = document.querySelector('.learning-validation-paper[data-paper-id="posttest"]');
  if (!card) throw new Error('后测卡片消失');
  const item = card.querySelector('.learning-validation-item[data-question-id="' + q.id + '"]');
  if (!item) throw new Error('找不到后测题目: ' + q.id);
  const btn = item.querySelector('.learning-validation-option[data-index="' + q.answerIndex + '"]');
  if (!btn) throw new Error('找不到后测正确选项: ' + q.id);
  btn.click();
}
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  answered: Object.keys(st.learning.validationPapers.posttest.answers || {}).length,
  errors: window.__errors || []
};
""")
        if not (answered_post["answered"] == 30 and not answered_post["errors"]):
            raise AssertionError("后测独立卷作答异常: %r" % (answered_post,))

        sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="posttest"]');
const btn = card ? card.querySelector('.learning-validation-submit') : null;
if (!btn || btn.disabled) throw new Error('后测交卷按钮不可用');
btn.click();
return true;
""")
        time.sleep(0.4)
        post_submitted = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const report = window.LearningModel.buildLearningReport(st);
const ev = (st.events || []).filter(e => e.name === 'learning_validation_submitted').slice(-1)[0] || null;
const card = document.querySelector('.learning-validation-paper[data-paper-id="posttest"]');
return {
  submitted: !!(st.learning.validationPapers.posttest.submittedAt),
  event: ev ? { input: ev.input, output: ev.output } : null,
  results: card ? card.querySelectorAll('.learning-validation-result').length : -1,
  selectedCorrect: card ? card.querySelectorAll('.learning-validation-option.selected.correct').length : -1,
  comparisonText: (document.querySelector('.learning-validation-comparison') || {}).textContent || '',
  quizResultsCount: Object.keys(st.learning.quizResults || {}).length,
  report: {
    schemaVersion: report.schemaVersion,
    pretestCorrect: report.validation.pretest.correct,
    posttestCorrect: report.validation.posttest.correct,
    pretestSubmitted: report.validation.pretest.submitted,
    posttestSubmitted: report.validation.posttest.submitted,
    comparison: report.validation.comparison.accuracyDeltaPercent,
    pretestItems: report.validation.pretest.items.length,
    posttestItems: report.validation.posttest.items.length,
    quizAnswered: report.quiz.answered
  },
  errors: window.__errors || []
};
""")
        if not (post_submitted["submitted"] and post_submitted["event"]
                and post_submitted["event"]["input"].get("paperId") == "posttest"
                and post_submitted["event"]["output"].get("correct") == 30
                and post_submitted["event"]["output"].get("accuracyPercent") == 100
                and post_submitted["results"] == 30 and post_submitted["selectedCorrect"] == 30
                and "80%" in post_submitted["comparisonText"] and "100%" in post_submitted["comparisonText"]
                and "+20 个百分点" in post_submitted["comparisonText"]
                and post_submitted["quizResultsCount"] == 1
                and post_submitted["report"]["schemaVersion"] == 2
                and post_submitted["report"]["pretestCorrect"] == 24
                and post_submitted["report"]["posttestCorrect"] == 30
                and post_submitted["report"]["pretestSubmitted"] is True
                and post_submitted["report"]["posttestSubmitted"] is True
                and post_submitted["report"]["comparison"] == 20
                and post_submitted["report"]["pretestItems"] == 30
                and post_submitted["report"]["posttestItems"] == 30
                and post_submitted["report"]["quizAnswered"] == 1
                and not post_submitted["errors"]):
            raise AssertionError("后测交卷/对比/报告异常: %r" % (post_submitted,))

        sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
const btn = card ? card.querySelector('.learning-validation-open') : null;
if (!btn) throw new Error('找不到查看前测按钮');
btn.click();
return true;
""")
        time.sleep(0.4)
        pre_review = sync("""
const card = document.querySelector('.learning-validation-paper[data-paper-id="pretest"]');
return {
  results: card ? card.querySelectorAll('.learning-validation-result').length : -1,
  selectedCorrect: card ? card.querySelectorAll('.learning-validation-option.selected.correct').length : -1,
  selectedWrong: card ? card.querySelectorAll('.learning-validation-option.selected.wrong').length : -1,
  locked: !!(card && card.querySelector('.learning-validation-review-locked')),
  errors: window.__errors || []
};
""")
        if not (pre_review["results"] == 30 and pre_review["selectedCorrect"] == 24
                and pre_review["selectedWrong"] == 6 and pre_review["locked"] is False
                and not pre_review["errors"]):
            raise AssertionError("前后测都交卷后前测解析解锁异常: %r" % (pre_review,))

        # 再次导出学习效果报告：事件输出包含前测/后测已交卷标记
        sync("document.querySelector('.learning-report-export').click(); return true;")
        time.sleep(0.3)
        report_export2 = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const ev = (st.events || []).filter(e => e.name === 'learning_report_exported').slice(-1)[0] || null;
return { event: ev ? { input: ev.input, output: ev.output } : null, errors: window.__errors || [] };
""")
        if not (report_export2["event"]
                and report_export2["event"]["output"].get("validationPretestSubmitted") is True
                and report_export2["event"]["output"].get("validationPosttestSubmitted") is True
                and not report_export2["errors"]):
            raise AssertionError("前后测后报告导出异常: %r" % (report_export2,))

        # 点击下一步推荐 → 打开对应系统课程（intent-map 模板映射到 emotion-map 系统课）
        sync("document.querySelector('.learning-next-action').click(); return true;")
        time.sleep(0.6)
        after = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'learning_next_action_opened').slice(-1)[0] || null;
return {
  view: st.view,
  activeLessonId: st.activeLessonId,
  activeRouteId: st.activeRouteId,
  lessonTitle: (document.querySelector('#view-learn h2') || {}).textContent || '',
  protocol: {
    exists: !!document.querySelector('.lesson-protocol'),
    phases: Array.from(document.querySelectorAll('.lesson-protocol .lesson-protocol-phase')).map(x => x.getAttribute('data-phase')),
    stepTexts: Array.from(document.querySelectorAll('.lesson-protocol .lesson-protocol-step')).map(x => x.textContent),
    skillText: (document.querySelector('.lesson-protocol-skill') || {}).textContent || '',
    checks: document.querySelectorAll('.lesson-protocol .lesson-skill-checks li').length
  },
  event: ev ? { input: ev.input, output: ev.output } : null,
  layout: {
    hasAudioBar: !!document.querySelector('.learn-audio-bar'),
    hasListenOriginal: !!document.querySelector('.learn-listen-original'),
    hasListenOutput: !!document.querySelector('.learn-listen-output'),
    hasWorkspace: !!document.querySelector('.project-strip'),
    hasMoreDetails: !!document.querySelector('.learn-more-details'),
    hasCoach: !!document.querySelector('.learn-coach.coach-chat'),
    hasCoachInput: !!document.querySelector('.coach-input'),
    hasCoachSend: !!document.querySelector('.coach-send')
  },
  errors: window.__errors || []
};
""")
        if not (after["view"] == "learn" and after["activeLessonId"] == "emotion-map"
                and after["activeRouteId"] is None
                and "把感受翻译成" in after["lessonTitle"]
                and after["protocol"]["exists"] and after["protocol"]["phases"] == ["listen", "imitate", "create", "accept"]
                and len(after["protocol"]["stepTexts"]) == 4
                and "本课对应技能：灵感转译" in after["protocol"]["skillText"]
                and after["protocol"]["checks"] >= 1
                and after["layout"]["hasAudioBar"] and after["layout"]["hasListenOriginal"]
                and after["layout"]["hasListenOutput"] and after["layout"]["hasWorkspace"]
                and after["layout"]["hasMoreDetails"] and after["layout"]["hasCoach"]
                and after["layout"]["hasCoachInput"] and after["layout"]["hasCoachSend"]
                and after["event"] and after["event"]["input"].get("skillId") == "inspiration_route"
                and after["event"]["input"].get("lessonId") == "intent-map"
                and not after["errors"]):
            raise AssertionError("学习路径下一步跳转/学习页布局异常: %r" % (after,))

        # AI 辅助教练交流：点击快捷问题后应出现教练回复，不报 JS 错误
        sync("document.querySelector('.learn-coach .coach-quick-btn').click(); return true;")
        deadline = time.time() + 8
        coach_reply = None
        while time.time() < deadline:
            coach_reply = sync("""
return {
  count: document.querySelectorAll('.learn-coach .coach-thread .coach-msg.coach').length,
  loading: !!document.querySelector('.learn-coach .coach-loading'),
  text: (document.querySelector('.learn-coach .coach-thread .coach-msg.coach') || {}).textContent || '',
  hasUser: !!document.querySelector('.learn-coach .coach-thread .coach-msg.user'),
  errors: window.__errors || []
};
""")
            if coach_reply["count"] >= 1 and not coach_reply["loading"]:
                break
            time.sleep(0.25)
        if not (coach_reply and coach_reply["count"] >= 1 and coach_reply["hasUser"]
                and len(coach_reply["text"].strip()) > 4 and not coach_reply["errors"]):
            raise AssertionError("AI 教练交流异常: %r" % (coach_reply,))

        # 左侧课程切换应真正切换右侧工作区与练习工程（按课程聚焦 + 系统课程独立工程）
        sync("""
const item = Array.from(document.querySelectorAll('.learn-outline .outline-item')).find(x => x.textContent.includes('混音基础'));
if (!item) throw new Error('找不到混音基础课程');
item.click();
return true;
""")
        time.sleep(0.5)
        switch_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const strip = document.querySelector('#view-learn .project-strip');
const mix = document.querySelector('#view-learn .project-mix');
const arrange = document.querySelector('#view-learn .project-arrange');
const audioLab = document.querySelector('#view-learn .project-audio-tracks');
const title = strip ? (strip.querySelector('.project-head h3') || {}).textContent || '' : '';
return {
  activeLessonId: st.activeLessonId,
  lessonTitle: (document.querySelector('#view-learn h2') || {}).textContent || '',
  focus: strip ? strip.getAttribute('data-focus') : '',
  projectTitle: title,
  mixSuppressed: !!(mix && mix.classList.contains('focus-suppressed')),
  arrangeSuppressed: !!(arrange && arrange.classList.contains('focus-suppressed')),
  labPresent: !!audioLab,
  labSuppressed: !!(audioLab && audioLab.classList.contains('focus-suppressed')),
  projectKeys: Object.keys(st.projects || {}),
  errors: window.__errors || []
};
""")
        if not (switch_state["activeLessonId"] == "mixing" and "混音基础" in switch_state["lessonTitle"]
                and switch_state["focus"] == "mix"
                and switch_state["labPresent"] and not switch_state["labSuppressed"]
                and not switch_state["mixSuppressed"] and switch_state["arrangeSuppressed"]
                and "system" in switch_state["projectKeys"]
                and not switch_state["errors"]):
            raise AssertionError("课程切换未切换右侧工作区: %r" % (switch_state,))
        # 切回原课程，验证右侧工作区随之恢复
        sync("""
const item = Array.from(document.querySelectorAll('.learn-outline .outline-item')).find(x => x.textContent.includes('把感受翻译成'));
if (!item) throw new Error('找不到原课程');
item.click();
return true;
""")
        time.sleep(0.5)
        switch_back = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const strip = document.querySelector('#view-learn .project-strip');
const mix = document.querySelector('#view-learn .project-mix');
const arrange = document.querySelector('#view-learn .project-arrange');
const audioLab = document.querySelector('#view-learn .project-audio-tracks');
return {
  activeLessonId: st.activeLessonId,
  focus: strip ? strip.getAttribute('data-focus') : '',
  mixSuppressed: !!(mix && mix.classList.contains('focus-suppressed')),
  arrangeSuppressed: !!(arrange && arrange.classList.contains('focus-suppressed')),
  labPresent: !!audioLab,
  labSuppressed: !!(audioLab && audioLab.classList.contains('focus-suppressed')),
  errors: window.__errors || []
};
""")
        if not (switch_back["activeLessonId"] == "emotion-map" and switch_back["focus"] == "plan"
                and switch_back["labPresent"] and not switch_back["labSuppressed"]
                and switch_back["mixSuppressed"] and not switch_back["arrangeSuppressed"]
                and not switch_back["errors"]):
            raise AssertionError("切回课程后右侧工作区未恢复: %r" % (switch_back,))

        # 回到学习中心：面板仍在；通过真实 UI 完成本课不应破坏面板
        sync("document.querySelector('.demo-nav-btn[data-view=\"center\"]').click(); return true;")
        time.sleep(0.4)
        back = sync("""
return {
  view: (JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}').state || JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}')).view,
  panel: !!document.querySelector('.learning-path'),
  skills: document.querySelectorAll('.learning-path .learning-skill').length,
  nextBtn: !!document.querySelector('.learning-next-action'),
  protocolDetails: document.querySelectorAll('.learning-path .learning-protocol-details').length,
  movedCount: document.querySelectorAll('#view-center .asset-library-card, #view-center .demo-lesson, #view-center .demo-system, #view-center .explore-card, #view-center .starter-guide').length,
  hasBridge: !!document.querySelector('#view-center .center-open-courses'),
  hasPlanCard: !!document.querySelector('#view-center .learning-plan-card'),
  errors: window.__errors || []
};
""")
        if not (back["view"] == "center" and back["panel"] and back["skills"] == 15 and back["nextBtn"]
                and back["protocolDetails"] == 15 and back["movedCount"] == 0 and back["hasBridge"]
                and back["hasPlanCard"] and not back["errors"]):
            raise AssertionError("返回学习中心后学习路径面板异常或非定制内容未移走: %r" % (back,))

        # 课程中心：核对非定制化内容已集中到这里
        sync("document.querySelector('.demo-nav-btn[data-view=\"courses\"]').click(); return true;")
        time.sleep(0.4)
        courses = sync("""
const root = document.querySelector('#view-courses');
return {
  view: (JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}').state || JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}')).view,
  hasRoot: !!root,
  systemItems: root ? root.querySelectorAll('.demo-system-item').length : 0,
  lessons: root ? root.querySelectorAll('.demo-lesson').length : 0,
  assetLibrary: !!(root && root.querySelector('.asset-library-card')),
  exploreCard: !!(root && root.querySelector('.explore-card')),
  starterGuide: !!(root && root.querySelector('.starter-guide')),
  errors: window.__errors || []
};
""")
        if not (courses["view"] == "courses" and courses["hasRoot"] and courses["systemItems"] == 12
                and courses["lessons"] >= 19 and courses["assetLibrary"]
                and not courses["exploreCard"] and not courses["starterGuide"]
                and not courses["errors"]):
            raise AssertionError("课程中心内容异常（新手引导/探索卡应已移到从这里开始）: %r" % (courses,))

        # 新补齐的系统课程：从课程中心完整课程地图点击“混音”课程 → 可交互 checklist + 四步协议
        sync("""
const cards = Array.from(document.querySelectorAll('#view-courses .demo-lesson'));
const card = cards.find(c => c.textContent.includes('混音基础'));
if (!card) throw new Error('找不到混音课程卡片');
if (!card.classList.contains('clickable')) throw new Error('混音课程卡片不是可点击系统课');
card.click();
return true;
""")
        time.sleep(0.5)
        new_lesson = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  view: st.view,
  activeLessonId: st.activeLessonId,
  title: (document.querySelector('#view-learn h2') || {}).textContent || '',
  protocolPhases: Array.from(document.querySelectorAll('.lesson-protocol .lesson-protocol-phase')).map(x => x.getAttribute('data-phase')),
  checklistItems: document.querySelectorAll('.practice-box .checklist-row').length,
  checklistLabels: Array.from(document.querySelectorAll('.practice-box .checklist-row')).map(x => x.textContent),
  skillText: (document.querySelector('.lesson-protocol-skill') || {}).textContent || '',
  errors: window.__errors || []
};
""")
        if not (new_lesson["view"] == "learn" and new_lesson["activeLessonId"] == "mixing"
                and "混音基础" in new_lesson["title"]
                and new_lesson["protocolPhases"] == ["listen", "imitate", "create", "accept"]
                and new_lesson["checklistItems"] == 3
                and any("EQ" in x for x in new_lesson["checklistLabels"])
                and "本课对应技能：" in new_lesson["skillText"]
                and not new_lesson["errors"]):
            raise AssertionError("新增混音课程交互/协议异常: %r" % (new_lesson,))

        print("PASS: learning path E2E")
        print(json.dumps({
            "initial": {
                "stages": initial["stages"],
                "skills": initial["skills"],
                "pendingChecks": initial["pendingChecks"],
                "masteryPercent": initial["masteryPercent"]
            },
            "nextAction": initial["nextText"].strip()[:120],
            "learningReportExport": report_export["event"],
            "stageAssessment": assessed,
            "quiz": {"questionId": quiz_wrong["qid"], "wrongResult": wrong_state["resultText"][:80], "afterCorrect": right_state["record"], "eventCount": right_state["eventCount"]},
            "validation": {
                "pretest": {"correct": pre_submitted["event"]["output"].get("correct"), "accuracyPercent": pre_submitted["event"]["output"].get("accuracyPercent")},
                "posttest": {"correct": post_submitted["event"]["output"].get("correct"), "accuracyPercent": post_submitted["event"]["output"].get("accuracyPercent")},
                "comparison": post_submitted["comparisonText"],
                "report": post_submitted["report"]
            },
            "openedLesson": {"id": after["activeLessonId"], "title": after["lessonTitle"], "event": after["event"], "protocol": after["protocol"]},
            "backToCenter": back["panel"],
            "courses": courses,
            "newLesson": new_lesson,
            "errors": after["errors"] + back["errors"] + new_lesson["errors"]
        }, ensure_ascii=False, indent=2))
        return 0
    except Exception as err:
        print("FAIL:", err)
        return 1
    finally:
        try:
            wd(wd_base, "DELETE", "")
        except Exception:
            pass
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:5183")
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")
    if not http_ok(base_url + "/demo.html"):
        print("FAIL: 无法访问 %s/demo.html，请先启动本地服务" % base_url)
        return 1
    return run(base_url)


if __name__ == "__main__":
    sys.exit(main())
