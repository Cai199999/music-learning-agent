#!/usr/bin/env python3
"""
技法学习调度 Agent 端到端测试（规则只读调度路径，确定性）：

- 打开 demo.html?demo=analysis&llm=off 进入路线分析页（含 8 小节/路线技法上下文）
- 点击快捷问题或输入问题 → 调度 Agent 规划只读工具 → 本地执行工具 → 展示
  相似技法、其他音乐案例、具体学习计划（步骤/聆听提示/验收标准/教学片段）
- 校验只读结果、事件日志（agent_run_started / agent_tool_called / agent_run_completed）与 0 JS 错误

用法：python3 scripts/e2e_skill_agent.py [--base-url http://127.0.0.1:5183]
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

        def wait_agent(query_marker=None, timeout=20):
            deadline = time.time() + timeout
            while time.time() < deadline:
                state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
return {
  loading: !!p.agentLoading,
  run: p.agentRun || null,
  query: p.agentQuery || ''
};
""")
                if not state["loading"] and state["run"] and (query_marker is None or query_marker in state["query"]):
                    return state["run"]
                time.sleep(0.2)
            raise AssertionError("Agent 调度超时（等待 %r）" % (query_marker,))

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?demo=analysis&llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.3)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")
        time.sleep(0.5)

        panel = sync("""
const box = document.querySelector('.agent-panel');
return {
  exists: !!box,
  title: box ? box.querySelector('.agent-title').textContent : '',
  mode: box ? (box.querySelector('.agent-mode-status') || {}).textContent || '' : '',
  promptChips: box ? Array.from(box.querySelectorAll('.agent-quick-prompts .candidate-chip')).map(b => b.textContent.trim()) : [],
  hasInput: !!document.querySelector('.agent-query-input'),
  hasRunBtn: !!document.querySelector('.agent-run-btn'),
  routePlanCard: !!document.querySelector('.transcription-plan-card'),
  routePlanSteps: document.querySelectorAll('.transcription-plan-card .transcription-plan-steps li').length,
  routePlanLoad: !!document.querySelector('.transcription-plan-card .transcription-plan-load'),
  routePlanSegment: (document.querySelector('.transcription-plan-card .transcription-plan-segment') || {}).textContent || ''
};
""")
        if not (panel["exists"] and panel["hasInput"] and panel["hasRunBtn"]
                and "技法学习调度 Agent" in panel["title"]
                and "规则只读调度" in panel["mode"]
                and len(panel["promptChips"]) >= 3
                and panel["routePlanCard"] and panel["routePlanSteps"] == 5
                and panel["routePlanLoad"] and "参考乐段" in panel["routePlanSegment"]):
            raise AssertionError("Agent 面板/路线扒谱计划初始状态异常: %r" % (panel,))

        # 第 1 轮：点击“这段音乐有哪些相似技法？其他音乐里怎么用？”并调度
        sync("""
const chip = Array.from(document.querySelectorAll('.agent-quick-prompts .candidate-chip'))
  .find(b => b.textContent.includes('相似技法'));
if (!chip) throw new Error('找不到相似技法快捷问题');
chip.click();
const btn = document.querySelector('.agent-run-btn');
if (!btn) throw new Error('找不到调度按钮');
btn.click();
return true;
""")
        run1 = wait_agent("相似技法")
        if not (run1.get("readOnly") is True and run1.get("source") in ("rules", "fallback")
                and run1.get("answerSource") == "fallback"
                and run1.get("answer") and run1["answer"].get("practiceSteps")
                and any("只读" in c for c in run1["answer"].get("cautions", []))):
            raise AssertionError("第 1 轮 Agent 只读结果异常: %r" % (run1,))
        tools1 = [r["tool"] for r in run1.get("toolResults", []) if r.get("ok")]
        for expected in ("get_current_analysis_context", "search_similar_techniques",
                         "find_songs_with_technique", "get_technique_learning_plan"):
            if expected not in tools1:
                raise AssertionError("第 1 轮缺少工具调用 %s: %r" % (expected, tools1))

        dom1 = sync("""
const box = document.querySelector('.agent-panel');
return {
  sourceText: (box.querySelector('.agent-run-source') || {}).textContent || '',
  similarItems: box.querySelectorAll('.agent-similar-item').length,
  songItems: box.querySelectorAll('.agent-song-item').length,
  planItems: box.querySelectorAll('.agent-plan-technique').length,
  steps: box.querySelectorAll('.agent-practice-steps li').length,
  trace: !!box.querySelector('.agent-trace'),
  hasWriteControls: !!box.querySelector('input[type="number"], .agent-apply-btn')
};
""")
        if not (dom1["similarItems"] >= 1 and dom1["songItems"] >= 1 and dom1["planItems"] >= 1
                and dom1["steps"] >= 1 and dom1["trace"]
                and "规则只读调度" in dom1["sourceText"] and "只读" in dom1["sourceText"]):
            raise AssertionError("第 1 轮 Agent 面板渲染异常: %r" % (dom1,))

        # 第 2 轮：借用和弦 → 应查询到 Love Song 等歌曲案例并给出练习步骤
        sync("""
const chip = Array.from(document.querySelectorAll('.agent-quick-prompts .candidate-chip'))
  .find(b => b.textContent.includes('借用和弦'));
if (!chip) throw new Error('找不到借用和弦快捷问题');
chip.click();
document.querySelector('.agent-run-btn').click();
return true;
""")
        run2 = wait_agent("借用和弦")
        song_result = [r for r in run2.get("toolResults", []) if r.get("tool") == "find_songs_with_technique" and r.get("ok")]
        if not song_result or not any(s.get("id") == "love-song" for s in song_result[0]["result"].get("songs", [])):
            raise AssertionError("第 2 轮未查询到 Love Song 借用和弦案例: %r" % (run2.get("toolResults"),))
        plan_result = [r for r in run2.get("toolResults", []) if r.get("tool") == "get_technique_learning_plan" and r.get("ok")]
        if not plan_result or not any(t.get("id") == "borrowedChord" for t in plan_result[0]["result"].get("techniques", [])):
            raise AssertionError("第 2 轮未生成借用和弦学习计划: %r" % (plan_result,))
        dom2 = sync("""
const box = document.querySelector('.agent-panel');
return {
  songText: Array.from(box.querySelectorAll('.agent-song-item')).map(x => x.textContent).join(' '),
  planText: Array.from(box.querySelectorAll('.agent-plan-technique')).map(x => x.textContent).join(' '),
  hasAssetButton: box.querySelectorAll('.agent-play-asset').length,
  events: (() => {
    const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
    const st = raw && raw.state ? raw.state : raw;
    const evs = st.events || [];
    return {
      started: evs.filter(e => e.name === 'agent_run_started').length,
      toolCalled: evs.filter(e => e.name === 'agent_tool_called').length,
      completed: evs.filter(e => e.name === 'agent_run_completed').length
    };
  })(),
  errors: window.__errors || []
};
""")
        if not ("Love Song" in dom2["songText"] and "借用和弦" in dom2["planText"]
                and dom2["events"]["started"] >= 2 and dom2["events"]["toolCalled"] >= 4
                and dom2["events"]["completed"] >= 2 and not dom2["errors"]):
            raise AssertionError("第 2 轮 Agent 面板/事件异常: %r" % (dom2,))

        # 第 3 轮：根据灵感查询相关风格乐段并安排扒谱学习计划 → 载入参考乐段 → 把原声放进音轨实验室开始扒谱复刻
        sync("""
const chip = Array.from(document.querySelectorAll('.agent-quick-prompts .candidate-chip'))
  .find(b => b.textContent.includes('相关风格乐段'));
if (!chip) throw new Error('找不到灵感扒谱计划快捷问题');
chip.click();
document.querySelector('.agent-run-btn').click();
return true;
""")
        run3 = wait_agent("相关风格乐段")
        tools3 = [r["tool"] for r in run3.get("toolResults", []) if r.get("ok")]
        if not ("find_reference_segments_for_inspiration" in tools3 and "build_inspiration_transcription_plan" in tools3):
            raise AssertionError("第 3 轮未调用参考乐段/扒谱计划工具: %r" % (tools3,))
        plan3 = [r for r in run3["toolResults"] if r.get("tool") == "build_inspiration_transcription_plan" and r.get("ok")][0]["result"]
        segment = plan3.get("primarySegment") or {}
        if not (run3["answer"]["headline"] == "按灵感安排的扒谱学习计划"
                and len(plan3.get("steps", [])) == 5
                and segment.get("audioPath") and len(plan3.get("referenceSegments", [])) >= 1):
            raise AssertionError("第 3 轮扒谱计划内容异常: %r" % (run3,))
        dom3 = sync("""
const runBox = document.querySelector('.agent-run');
return {
  planCard: !!runBox.querySelector('.transcription-plan-card'),
  steps: runBox.querySelectorAll('.transcription-plan-card .transcription-plan-steps li').length,
  hasLoad: !!runBox.querySelector('.transcription-plan-load'),
  hasPlayAsset: runBox.querySelectorAll('.agent-play-asset').length,
  allPlanCards: document.querySelectorAll('#view-planner .transcription-plan-card').length,
  genericSteps: document.querySelectorAll('#view-planner .agent-run .agent-practice-steps').length
};
""")
        if not (dom3["planCard"] and dom3["steps"] == 5 and dom3["hasLoad"]
                and dom3["allPlanCards"] == 1 and dom3["genericSteps"] == 0):
            raise AssertionError("第 3 轮 Agent 面板未渲染扒谱学习计划或出现重复计划: %r" % (dom3,))

        sync("document.querySelector('.agent-run .transcription-plan-load').click(); return true;")
        deadline = time.time() + 30
        loaded = None
        while time.time() < deadline:
            loaded = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'transcription_reference_loaded').slice(-1)[0] || null;
return {
  step: p.step,
  fileName: p.fileName || '',
  analyzing: !!p.audioAnalyzing || !!p.audioModelAnalyzing,
  hasAnalysis: !!p.audioAnalysis,
  error: p.audioError || '',
  event: ev ? { input: ev.input, output: ev.output } : null,
  hasBridge: !!document.querySelector('.transcription-practice-bridge'),
  hasSend: !!document.querySelector('.transcription-practice-send'),
  hasOldGenerate: !!document.querySelector('.transcription-generate-btn')
};
""")
            if loaded["hasAnalysis"] and not loaded["analyzing"] and not loaded["hasSend"]:
                break
            if loaded["error"]:
                break
            time.sleep(0.3)
        if not (loaded and loaded["hasAnalysis"] and not loaded["analyzing"] and not loaded["error"]
                and loaded["step"] == 2 and loaded["fileName"] == segment["title"]
                and loaded["event"] and loaded["event"]["input"].get("audioPath") == segment["audioPath"]
                and not loaded["hasBridge"] and not loaded["hasSend"] and not loaded["hasOldGenerate"]):
            raise AssertionError("载入参考乐段/分析流程异常: %r / segment=%r" % (loaded, segment))

        sync("""
const audioBtn = Array.from(document.querySelectorAll('.planner-form button')).find(b => b.textContent.trim().includes('用音频分析生成学习计划'));
if (!audioBtn) throw new Error('找不到用音频分析生成学习计划按钮');
audioBtn.click();
return true;
""")
        deadline = time.time() + 10
        while time.time() < deadline:
            if sync("return Array.from(document.querySelectorAll('.planner-footer button')).some(b => b.textContent.trim() === '生成学习计划');"):
                break
            time.sleep(0.2)
        sync("""
const gen = Array.from(document.querySelectorAll('.planner-footer button')).find(b => b.textContent.trim() === '生成学习计划');
if (!gen) throw new Error('找不到生成学习计划按钮');
gen.click();
return true;
""")
        deadline = time.time() + 10
        while time.time() < deadline:
            if sync("return Array.from(document.querySelectorAll('.planner-footer button')).some(b => b.textContent.trim() === '开始第一课');"):
                break
            time.sleep(0.2)
        sync("""
const start = Array.from(document.querySelectorAll('.planner-footer button')).find(b => b.textContent.trim() === '开始第一课');
if (!start) throw new Error('找不到开始第一课按钮');
start.click();
return true;
""")
        deadline = time.time() + 20
        while time.time() < deadline:
            if sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return !!document.querySelector('#view-learn .transcription-practice')
  && !!(project && project.referenceAudio && project.referenceAudio.blobKey)
  && !!document.querySelector('.reference-audio-timeline .audio-clip-wave');
"""):
                break
            time.sleep(0.3)
        practice_loaded = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const panel = document.querySelector('.transcription-practice');
const evs = st.events || [];
const importEv = evs.filter(e => e.name === 'audio_track_imported' && e.input && e.input.context === 'planner_audio').slice(-1)[0] || null;
return {
  view: st.view,
  hasPanel: !!panel,
  hasOldGuided: !!document.querySelector('.guided-bar-card'),
  referenceTrackId: panel ? panel.getAttribute('data-reference-track-id') : '',
  referenceAudio: project && project.referenceAudio ? { id: project.referenceAudio.id, name: project.referenceAudio.name, blobKey: project.referenceAudio.blobKey } : null,
  audioTracks: project ? project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source })) : [],
  importEvent: importEv ? { input: importEv.input, output: importEv.output } : null,
  errors: window.__errors || []
};
""")
        if not (practice_loaded["view"] == "learn" and practice_loaded["hasPanel"]
                and not practice_loaded["hasOldGuided"]
                and len(practice_loaded["audioTracks"]) == 0
                and practice_loaded["referenceAudio"] and practice_loaded["referenceAudio"]["id"] == "reference-audio"
                and practice_loaded["referenceAudio"]["name"]
                and practice_loaded["referenceAudio"]["blobKey"]
                and practice_loaded["referenceTrackId"] == practice_loaded["referenceAudio"]["id"]
                and practice_loaded["importEvent"] and practice_loaded["importEvent"]["input"].get("context") == "planner_audio"
                and not practice_loaded["errors"]):
            raise AssertionError("参考乐段进入音轨实验室扒谱练习异常: %r" % (practice_loaded,))

        print("PASS: skill agent E2E")
        print(json.dumps({
            "mode": panel["mode"],
            "round1": {
                "source": run1["source"],
                "tools": tools1,
                "headline": run1["answer"]["headline"],
                "practiceStepCount": len(run1["answer"]["practiceSteps"]),
                "similarRendered": dom1["similarItems"],
                "songsRendered": dom1["songItems"],
                "plansRendered": dom1["planItems"]
            },
            "round2": {
                "query": run2["query"],
                "tools": [r["tool"] for r in run2["toolResults"]],
                "songs": [s["title"] for s in song_result[0]["result"]["songs"]],
                "planTechniques": [t["name"] for t in plan_result[0]["result"]["techniques"]],
                "events": dom2["events"],
                "errors": dom2["errors"]
            },
            "round3": {
                "query": run3["query"],
                "tools": tools3,
                "primarySegment": {"id": segment.get("id"), "title": segment.get("title"), "audioPath": segment.get("audioPath"), "license": segment.get("license")},
                "planSteps": [st["title"] for st in plan3.get("steps", [])],
                "linkedLessons": [l["title"] for l in plan3.get("linkedLessons", [])],
                "referenceEvent": loaded["event"],
                "practice": {
                    "view": practice_loaded["view"],
                    "referenceTrack": practice_loaded["referenceAudio"],
                    "importContext": practice_loaded["importEvent"]["input"].get("context")
                }
            }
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
