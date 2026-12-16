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

        initial = sync("""
const panel = document.querySelector('.learning-path');
return {
  exists: !!panel,
  masteryPercent: panel ? Number(panel.getAttribute('data-mastery-percent')) : -1,
  stages: document.querySelectorAll('.learning-path .learning-stage-card').length,
  skills: document.querySelectorAll('.learning-path .learning-skill').length,
  nextText: (panel && panel.querySelector('.learning-next-card')) ? panel.querySelector('.learning-next-card').textContent : '',
  hasNextBtn: !!document.querySelector('.learning-next-action'),
  pendingChecks: document.querySelectorAll('.learning-path .learning-checks li.pending').length,
  doneChecks: document.querySelectorAll('.learning-path .learning-checks li.done').length,
  protocolDetails: document.querySelectorAll('.learning-path .learning-protocol-details').length,
  reviewBox: !!document.querySelector('.learning-review-box'),
  assessmentCards: document.querySelectorAll('.learning-assessment-card').length,
  hasAssessBtn: !!document.querySelector('.learning-assessment-btn'),
  levelLabels: Array.from(document.querySelectorAll('.learning-path .learning-skill-level')).map(x => x.textContent),
  errors: window.__errors || []
};
""")
        if not (initial["exists"] and initial["masteryPercent"] == 0 and initial["stages"] == 5
                and initial["skills"] == 15 and initial["hasNextBtn"]
                and "灵感转译" in initial["nextText"]
                and initial["pendingChecks"] >= 30 and initial["doneChecks"] == 0
                and initial["protocolDetails"] == 15
                and initial["reviewBox"] and initial["assessmentCards"] == 5 and initial["hasAssessBtn"]
                and any("待先修" in x for x in initial["levelLabels"])
                and not initial["errors"]):
            raise AssertionError("学习路径面板初始状态异常: %r" % (initial,))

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
                and after["event"] and after["event"]["input"].get("skillId") == "inspiration_route"
                and after["event"]["input"].get("lessonId") == "intent-map"
                and not after["errors"]):
            raise AssertionError("学习路径下一步跳转异常: %r" % (after,))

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
  errors: window.__errors || []
};
""")
        if not (back["view"] == "center" and back["panel"] and back["skills"] == 15 and back["nextBtn"]
                and back["protocolDetails"] == 15 and not back["errors"]):
            raise AssertionError("返回学习中心后学习路径面板异常: %r" % (back,))

        # 新补齐的系统课程：从学习中心完整课程地图点击“混音”课程 → 可交互 checklist + 四步协议
        sync("""
const cards = Array.from(document.querySelectorAll('.demo-lesson'));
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
            "stageAssessment": assessed,
            "openedLesson": {"id": after["activeLessonId"], "title": after["lessonTitle"], "event": after["event"], "protocol": after["protocol"]},
            "backToCenter": back["panel"],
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
