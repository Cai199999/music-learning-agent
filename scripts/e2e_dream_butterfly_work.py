#!/usr/bin/env python3
"""
以灵感来源“方大同《梦蝴蝶》”（仅文字灵感，不上传版权音频/歌词）为输入，真实 UI 走完整链路：

灵感文字 → 路线分析 → 调度 Agent 匹配相关风格参考乐段 + 5 步扒谱学习计划
→ 载入平台 CC0 参考乐段 → 本地 DSP/Basic Pitch/节拍分析 → 把原声放进 8 小节实验室音轨实验室
→ 听原声并用已有音源/音轨自己复刻（不提供 AI 选项草稿）→ 词曲 → 编曲 → 录音（Mock MediaRecorder）→ 混音 → 母带
→ 成品 WAV / MIDI / JSON / DAW 交接包 → 个人中心数据导出与事件/JS 错误校验

说明：
- 不下载、不上传《梦蝴蝶》原曲音频或歌词；仅以用户灵感文字作为路线输入，参考乐段来自平台原创合成 CC0 教学资产。
- 所有状态变化通过真实 UI 点击/输入触发；结果读取自 localStorage 与事件日志。
- 录音阶段在无头浏览器中用 Mock MediaRecorder 注入平台示例 WAV，验证工程录音保存链路（真实麦克风需用户浏览器授权）。

用法：python3 scripts/e2e_dream_butterfly_work.py --out docs/research/dream-butterfly-work-result.json
"""

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from e2e_smoke import ROOT, create_session, free_port, http_ok, wd  # noqa: E402

INSPIRATION_TEXT = "灵感来自方大同《梦蝴蝶》：想要温柔、梦幻、带一点怀旧 R&B 气质的 8 小节，像夜里蝴蝶飞过。"


def wait_event(sync, name, timeout, fail_name=None):
    fail_name = fail_name or (name + "_failed")
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        result = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
function last(name) {
  const list = evs.filter(e => e.name === name);
  return list.length ? list[list.length - 1] : null;
}
const ok = last(%s);
const fail = last(%s);
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""" % (json.dumps(name), json.dumps(fail_name)))
        if result["fail"]:
            raise AssertionError("%s 失败: %r" % (name, result["fail"]))
        if result["ok"]:
            return result["ok"]
        last = result
        time.sleep(0.4)
    raise AssertionError("%s 在 %s 秒内未出现（%r）" % (name, timeout, last))


def event_count(sync, name):
    return sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return (st.events || []).filter(e => e.name === %s).length;
""" % json.dumps(name))


def wait_new_event(sync, name, min_count, timeout, fail_name=None):
    fail_name = fail_name or (name + "_failed")
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const list = evs.filter(e => e.name === %s);
const failList = evs.filter(e => e.name === %s);
const ok = list.length >= %d ? list[list.length - 1] : null;
const fail = failList.length ? failList[failList.length - 1] : null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""" % (json.dumps(name), json.dumps(fail_name), min_count))
        if state["fail"]:
            raise AssertionError("%s 失败: %r" % (name, state["fail"]))
        if state["ok"]:
            return state["ok"]
        last = state
        time.sleep(0.4)
    raise AssertionError("%s 新事件在 %s 秒内未出现（%r）" % (name, timeout, last))


def run(base_url):
    port = free_port()
    proc, wd_base = create_session("geckodriver", port)
    result = {"inspiration": INSPIRATION_TEXT}
    try:
        def sync(script, args=None):
            res = wd(wd_base, "POST", "/execute/sync", {"script": script, "args": args or []})
            value = res.get("value")
            if isinstance(value, dict) and value.get("__error"):
                raise AssertionError(value["__error"])
            return value

        def click_text(text, selector="button"):
            sync("""
const nodes = Array.from(document.querySelectorAll(%s));
const b = nodes.find(x => x.textContent.trim().includes(%s));
if (!b) throw new Error('找不到: ' + %s);
b.click();
return true;
""" % (json.dumps(selector), json.dumps(text), json.dumps(text)))

        def wait_js(expr, timeout, message):
            deadline = time.time() + timeout
            while time.time() < deadline:
                if sync("return !!(" + expr + ");"):
                    return
                time.sleep(0.3)
            raise AssertionError(message)

        def read_state(extra=""):
            return sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
const route = (st.routes || [])[(st.routes || []).length - 1] || (st.planner ? st.planner.route : null);
""" + extra + """
return { project, evs, route, planner: st.planner || {}, state: st };
""")

        # 0. 打开页面，清空本地状态，注入错误监听与 Mock MediaRecorder 准备
        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(0.8)
        sync("localStorage.clear(); indexedDB.deleteDatabase('music-learning-audio-v1'); location.reload();")
        time.sleep(1.5)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")
        sync("""
window.__dreamMockReady = fetch('/samples/demo-monophonic-melody.wav')
  .then(r => r.arrayBuffer())
  .then(buf => { window.__dreamMockWav = new Uint8Array(buf); return true; });
return true;
""")
        wait_js("window.__dreamMockWav", 10, "示例 WAV 加载失败")
        sync("""
window.__mockMedia = { called: false, started: false, stopped: false, stops: 0 };
try {
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    configurable: true,
    value: function () {
      window.__mockMedia.called = true;
      return Promise.resolve({
        getTracks: function () { return [{ stop: function () { window.__mockMedia.stops += 1; window.__mockMedia.stopped = true; } }]; }
      });
    }
  });
} catch (err) {
  navigator.mediaDevices.getUserMedia = function () {
    window.__mockMedia.called = true;
    return Promise.resolve({ getTracks: function () { return [{ stop: function () { window.__mockMedia.stops += 1; window.__mockMedia.stopped = true; } }]; } });
  };
}
class DreamMockMediaRecorder {
  constructor(stream) {
    this.stream = stream;
    this.state = 'inactive';
    this.mimeType = 'audio/wav';
    this.ondataavailable = null;
    this.onstop = null;
  }
  start() {
    this.state = 'recording';
    window.__mockMedia.started = true;
  }
  stop() {
    this.state = 'inactive';
    if (typeof this.ondataavailable === 'function') {
      this.ondataavailable({ data: new Blob([window.__dreamMockWav], { type: 'audio/wav' }) });
    }
    if (typeof this.onstop === 'function') this.onstop();
  }
}
window.MediaRecorder = DreamMockMediaRecorder;
return true;
""")

        # 1. 灵感入口：我想做一种音乐 → 输入《梦蝴蝶》灵感文字 → 规则只读分析
        click_text("从这里开始", ".demo-nav-btn")
        time.sleep(0.3)
        click_text("说出你的想法", ".mode-card")
        time.sleep(0.3)
        sync("""
const ta = document.querySelector('.planner-form textarea');
if (!ta) throw new Error('找不到灵感文本输入框');
ta.value = %s;
ta.dispatchEvent(new Event('input', { bubbles: true }));
ta.dispatchEvent(new Event('change', { bubbles: true }));
const btn = Array.from(document.querySelectorAll('.planner-form button'))
  .find(b => b.textContent.trim() === '分析我的意图');
if (!btn) throw new Error('找不到分析我的意图按钮');
btn.click();
return true;
""" % json.dumps(INSPIRATION_TEXT, ensure_ascii=False))
        wait_js("document.querySelector('.transcription-plan-card') && document.querySelector('.agent-panel')", 5, "灵感路线分析或扒谱计划卡片未出现")
        analysis = read_state("""
return {
  planner: { step: st.planner ? st.planner.step : null, text: st.planner ? st.planner.text : null,
    routeTitle: st.planner && st.planner.route ? st.planner.route.title : null,
    routeSourceText: st.planner && st.planner.route ? st.planner.route.sourceText : null,
    intentLabel: st.planner && st.planner.route ? st.planner.route.intentLabel : null,
    selectedIntents: st.planner && st.planner.route ? st.planner.route.selectedIntents : null,
    lessons: st.planner && st.planner.route ? st.planner.route.lessons.map(l => l.id) : null },
  planCard: {
    segment: (document.querySelector('.transcription-plan-card .transcription-plan-segment') || {}).textContent || '',
    steps: document.querySelectorAll('.transcription-plan-card .transcription-plan-steps li').length,
    hasLoad: !!document.querySelector('.transcription-plan-card .transcription-plan-load')
  },
  agentPanel: !!document.querySelector('.agent-panel')
};
""")
        if not (analysis["planner"]["step"] == 3
                and analysis["planner"]["routeSourceText"] == INSPIRATION_TEXT
                and analysis["planCard"]["steps"] == 5
                and analysis["planCard"]["hasLoad"] and analysis["agentPanel"]):
            raise AssertionError("灵感路线/扒谱计划初始状态异常: %r" % (analysis,))
        result["route_analysis"] = analysis

        # 2. 调度 Agent：灵感 → 相关风格参考乐段 + 8 小节扒谱学习计划
        sync("""
const chip = Array.from(document.querySelectorAll('.agent-quick-prompts .candidate-chip'))
  .find(b => b.textContent.includes('相关风格乐段'));
if (!chip) throw new Error('找不到灵感扒谱计划快捷问题');
chip.click();
document.querySelector('.agent-run-btn').click();
return true;
""")
        agent_run = None
        deadline = time.time() + 25
        while time.time() < deadline:
            raw = read_state("""
const p = st.planner || {};
const r = p.agentRun || null;
return {
  loading: !!p.agentLoading,
  source: r ? r.source : null,
  answerSource: r ? r.answerSource : null,
  errors: r ? r.errors : [],
  headline: r && r.answer ? r.answer.headline : '',
  tools: r ? r.toolResults.map(x => ({ tool: x.tool, ok: x.ok })) : [],
  planResult: r ? ((r.toolResults || []).find(x => x.tool === 'build_inspiration_transcription_plan' && x.ok) || {}).result || null : null
};
""")
            if not raw["loading"] and raw["source"]:
                agent_run = raw
                break
            time.sleep(0.3)
        if not agent_run or agent_run["source"] != "rules" or agent_run["answerSource"] != "fallback":
            raise AssertionError("Agent 规则调度失败: %r" % (agent_run,))
        tool_names = [t["tool"] for t in agent_run["tools"] if t["ok"]]
        if not ("find_reference_segments_for_inspiration" in tool_names
                and "build_inspiration_transcription_plan" in tool_names
                and agent_run["planResult"]
                and len(agent_run["planResult"].get("steps", [])) == 5):
            raise AssertionError("Agent 未生成灵感扒谱计划: %r" % (agent_run,))
        plan_result = agent_run["planResult"]
        segment = plan_result.get("primarySegment") or {}
        if not (segment.get("title") and segment.get("audioPath") and segment.get("license")):
            raise AssertionError("参考乐段信息缺失: %r" % (segment,))
        agent_dom = sync("""
const runBox = document.querySelector('.agent-run');
return {
  headline: (runBox.querySelector('.agent-answer-headline') || {}).textContent || '',
  planCard: !!runBox.querySelector('.transcription-plan-card'),
  planSteps: runBox.querySelectorAll('.transcription-plan-card .transcription-plan-steps li').length,
  hasLoad: !!runBox.querySelector('.transcription-plan-card .transcription-plan-load')
};
""")
        if not (agent_dom["headline"] == "按灵感安排的扒谱学习计划"
                and agent_dom["planCard"] and agent_dom["planSteps"] == 5 and agent_dom["hasLoad"]):
            raise AssertionError("Agent 扒谱计划面板异常: %r" % (agent_dom,))
        result["agent_plan"] = {
            "query": sync("return (JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}').state || {}).planner.agentQuery || '';"),
            "source": agent_run["source"],
            "answerSource": agent_run["answerSource"],
            "headline": agent_dom["headline"],
            "tools": tool_names,
            "primarySegment": {k: segment.get(k) for k in ("id", "title", "audioPath", "license", "bpm", "key", "bars", "reasons")},
            "steps": [s.get("title") for s in plan_result.get("steps", [])],
            "linkedLessons": [l.get("title") for l in plan_result.get("linkedLessons", [])]
        }

        # 3. 载入参考乐段 → 本地分析（DSP + Basic Pitch + 节拍，如本机模型可用）
        sync("document.querySelector('.agent-run .transcription-plan-load').click(); return true;")
        loaded = None
        deadline = time.time() + 40
        while time.time() < deadline:
            loaded = read_state("""
return {
  step: st.planner ? st.planner.step : null,
  fileName: st.planner ? st.planner.fileName || '' : '',
  analyzing: !!(st.planner && (st.planner.audioAnalyzing || st.planner.audioModelAnalyzing)),
  hasAnalysis: !!(st.planner && st.planner.audioAnalysis),
  error: (st.planner && st.planner.audioError) || '',
  hasBridge: !!document.querySelector('.transcription-practice-bridge'),
  hasSend: !!document.querySelector('.transcription-practice-send'),
  refEvent: (() => { const l = evs.filter(e => e.name === 'transcription_reference_loaded'); return l.length ? { input: l[l.length - 1].input, output: l[l.length - 1].output } : null; })(),
  modelAnalyzed: evs.some(e => e.name === 'audio_model_analyzed'),
  analysis: st.planner && st.planner.audioAnalysis ? {
    durationSec: st.planner.audioAnalysis.features.durationSec,
    bpm: st.planner.audioAnalysis.features.bpm,
    key: st.planner.audioAnalysis.features.key.label,
    techniques: st.planner.audioAnalysis.techniques.map(t => t.id),
    melodyCount: st.planner.audioAnalysis.melody ? st.planner.audioAnalysis.melody.noteCount : 0,
    modelNotes: st.planner.audioAnalysis.modelTranscription ? st.planner.audioAnalysis.modelTranscription.noteCount : 0
  } : null
};
""")
            if loaded["hasAnalysis"] and not loaded["analyzing"] and not loaded["hasSend"]:
                break
            if loaded["error"]:
                break
            time.sleep(0.3)
        if not (loaded and loaded["hasAnalysis"] and not loaded["error"]
                and loaded["step"] == 2 and loaded["fileName"] == segment["title"]
                and loaded["refEvent"] and loaded["refEvent"]["input"].get("audioPath") == segment["audioPath"]
                and not loaded["hasBridge"] and not loaded["hasSend"]):
            raise AssertionError("载入参考乐段失败: %r" % (loaded,))
        result["reference_loaded"] = {
            "fileName": loaded["fileName"],
            "referenceEvent": loaded["refEvent"],
            "modelAnalyzed": loaded["modelAnalyzed"],
            "analysis": loaded["analysis"]
        }

        # 4. 先完成学习计划并开始第一课 → 原声自动带入音轨实验室 → 听原声、对比复刻
        bridge = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const planner = st.planner || {};
const box = document.querySelector('.transcription-practice-bridge');
return {
  hasBridge: !!box,
  hasSend: !!document.querySelector('.transcription-practice-send'),
  hasOldGenerate: !!document.querySelector('.transcription-generate-btn'),
  hasOldGuided: !!document.querySelector('.guided-bar-card'),
  hasDraft: !!planner.transcriptionDraft,
  errors: window.__errors || []
};
""")
        if not (not bridge["hasBridge"] and not bridge["hasSend"] and not bridge["hasOldGenerate"]
                and not bridge["hasOldGuided"] and not bridge["hasDraft"] and not bridge["errors"]):
            raise AssertionError("规划前不应出现扒谱入口/旧选项面板: %r" % (bridge,))

        sync("""
const analyzeBtn = Array.from(document.querySelectorAll('.planner-form button')).find(b => b.textContent.trim().includes('分析我的意图'));
if (!analyzeBtn) throw new Error('找不到分析我的意图按钮');
analyzeBtn.click();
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
return document.querySelector('#view-learn .transcription-practice')
  && !!(project && project.referenceAudio && project.referenceAudio.blobKey)
  && !!document.querySelector('.reference-audio-timeline .audio-clip-wave');
"""):
                break
            time.sleep(0.3)
        click_text("听原声", ".transcription-practice button")
        practice_event = wait_event(sync, "transcription_practice_played", 10)
        time.sleep(0.3)

        project_initial = read_state("""
const importEv = evs.filter(e => e.name === 'audio_track_imported' && e.input && e.input.context === 'planner_audio').slice(-1)[0] || null;
const panel = document.querySelector('.transcription-practice');
const planCard = document.querySelector('#view-learn .transcription-plan-card');
return {
  project: project ? {
    id: project.id, bars: project.bars, tempo: project.tempo, key: project.key,
    chords: project.tracks.chords.slice(), bass: project.tracks.bass.slice(),
    melodyCount: project.tracks.melody.length,
    versions: (project.versions || []).map(v => v.note), source: project.source || '',
    audioTracks: project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source })),
    referenceAudio: project.referenceAudio ? { id: project.referenceAudio.id, name: project.referenceAudio.name, source: project.referenceAudio.source, blobKey: project.referenceAudio.blobKey } : null
  } : null,
  importEvent: importEv ? { input: importEv.input, output: importEv.output } : null,
  practicePanel: panel ? {
    refId: panel.getAttribute('data-reference-track-id'),
    listened: panel.getAttribute('data-listened-reference')
  } : null,
  route: route ? { id: route.id, title: route.title, sourceText: route.sourceText, intentLabel: route.intentLabel, lessons: route.lessons.map(l => l.id) } : null,
  activeRouteId: st.activeRouteId,
  activeLessonId: st.activeLessonId,
  learnPlanCard: planCard ? {
    steps: planCard.querySelectorAll('.transcription-plan-steps li').length,
    segment: (planCard.querySelector('.transcription-plan-segment') || {}).textContent || '',
    hasLoad: !!planCard.querySelector('.transcription-plan-load')
  } : null,
  view: st.view
};
""")
        if not (project_initial["project"] and len(project_initial["project"]["audioTracks"]) == 0
                and project_initial["project"]["referenceAudio"]
                and project_initial["project"]["referenceAudio"]["id"] == "reference-audio"
                and project_initial["project"]["referenceAudio"]["name"]
                and project_initial["project"]["referenceAudio"]["source"] == "import"
                and project_initial["project"]["referenceAudio"]["blobKey"]
                and project_initial["importEvent"] and project_initial["importEvent"]["input"].get("context") == "planner_audio"
                and project_initial["practicePanel"]
                and project_initial["practicePanel"]["refId"] == project_initial["project"]["referenceAudio"]["id"]
                and project_initial["practicePanel"]["listened"] == "true"
                and practice_event["input"].get("mode") == "reference"
                and practice_event["input"].get("referenceTrackId") == project_initial["project"]["referenceAudio"]["id"]
                and project_initial["view"] == "learn"
                and project_initial["route"]
                and project_initial["route"]["sourceText"] == INSPIRATION_TEXT
                and project_initial["learnPlanCard"]
                and project_initial["learnPlanCard"]["steps"] == 5):
            raise AssertionError("原声进入音轨实验室/扒谱复刻练习初始化异常: %r" % (project_initial,))
        result["practice_initial"] = project_initial

        # 5. 词曲阶段：钢琴卷帘补充旋律 + 歌词/词曲对位/可唱性检查
        click_text("编辑旋律", ".project-actions button")
        time.sleep(0.3)
        existing_notes = read_state("return { melody: project ? project.tracks.melody.slice() : [] };")["melody"]
        occupied = set((n.get("bar"), n.get("step"), n.get("pitch")) for n in existing_notes)
        note_names = {60: "C4", 64: "E4", 67: "G4", 69: "A4", 72: "C5", 74: "D5", 76: "E5"}
        to_add = []
        for bar in range(8):
            chosen = None
            for pitch in [72, 74, 69, 76, 67, 64, 60]:
                for step in [0, 2, 4, 6]:
                    if (bar, step, pitch) not in occupied:
                        chosen = (bar, step, pitch)
                        break
                if chosen:
                    break
            if chosen:
                to_add.append(chosen)
                occupied.add(chosen)
        notes_js = json.dumps([{"bar": b, "step": s, "pitch": p, "name": note_names[p]} for b, s, p in to_add])
        added = sync("""
const notes = %s;
let added = 0;
for (const note of notes) {
  const tabs = document.querySelectorAll('.bar-editor .bar-tab');
  if (!tabs[note.bar]) throw new Error('找不到小节标签 ' + (note.bar + 1));
  tabs[note.bar].click();
  const prefix = '第 ' + (note.bar + 1) + ' 小节 · 格 ' + (note.step + 1) + ' · ' + note.name;
  const cell = Array.from(document.querySelectorAll('.bar-editor .bar-cell'))
    .find(c => (c.getAttribute('aria-label') || '').indexOf(prefix) === 0);
  if (!cell) throw new Error('找不到音符格: ' + prefix);
  cell.click();
  added += 1;
}
return added;
""" % notes_js)
        time.sleep(0.3)
        melody_state = read_state("""
const check = window.DEMO.analyzeProject(project);
return {
  melodyCount: project ? project.tracks.melody.length : 0,
  noteAddedEvents: evs.filter(e => e.name === 'note_added').length,
  analysisLevel: check.level,
  analysisIssues: check.issues || []
};
""")
        if not (added >= 4 and melody_state["melodyCount"] >= len(existing_notes) + added
                and melody_state["noteAddedEvents"] >= added):
            raise AssertionError("钢琴卷帘写入旋律异常: %r" % (melody_state,))
        lyric_result = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const lines = ['梦里的蝴蝶轻轻飞过', '在夜色里留下一道光'];
for (let i = 0; i < lines.length; i += 1) {
  const addBtn = Array.from(document.querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '添加歌词句');
  if (!addBtn) throw new Error('找不到添加歌词句');
  addBtn.click();
  const inputs = document.querySelectorAll('.project-lyrics .lyric-line-text');
  const input = inputs[inputs.length - 1];
  if (!input) throw new Error('缺少歌词输入框');
  input.value = lines[i];
  fire(input, 'change');
}
const checkBtn = Array.from(document.querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '检查词曲');
if (!checkBtn) throw new Error('找不到检查词曲');
checkBtn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
return {
  lines: project ? project.lyrics.lines.map(l => ({ text: l.text, startBar: l.startBar, bars: l.bars })) : [],
  summary: (document.querySelector('.lyric-check-summary') || {}).textContent || '',
  vocalBox: (document.querySelector('.vocal-check-box') || {}).textContent || '',
  lyricCheck: evs.filter(e => e.name === 'lyric_check_run').length,
  vocalCheck: evs.filter(e => e.name === 'vocal_check_run').length,
  lyricsEdited: evs.filter(e => e.name === 'lyrics_edited').length
};
""")
        if not (len(lyric_result["lines"]) == 2 and lyric_result["lyricsEdited"] >= 2
                and lyric_result["lyricCheck"] >= 1 and lyric_result["vocalCheck"] >= 1):
            raise AssertionError("歌词/词曲检查异常: %r" % (lyric_result,))
        result["songwriting"] = {"melody": melody_state, "notesAddedByClick": added, "lyrics": lyric_result}

        # 6. 编曲阶段：音色/鼓组 + 两条内置软音源轨
        arrange = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const melodyInst = document.querySelector('select[aria-label="主旋律音色"]');
if (melodyInst) { melodyInst.value = 'electricPiano'; fire(melodyInst, 'change'); }
const chordInst = document.querySelector('select[aria-label="和弦音色"]');
if (chordInst) { chordInst.value = 'electricPiano'; fire(chordInst, 'change'); }
const bassInst = document.querySelector('select[aria-label="贝斯音色"]');
if (bassInst) { bassInst.value = 'pickedBass'; fire(bassInst, 'change'); }
const drumInst = document.querySelector('select[aria-label="鼓组节奏"]');
if (drumInst) { drumInst.value = 'halfTime'; fire(drumInst, 'change'); }
const addBlock = document.querySelector('.soft-synth-add-block');
if (!addBlock) throw new Error('找不到软音源添加区');
const addPreset = name => {
  const btn = Array.from(document.querySelectorAll('.soft-synth-add-block button')).find(b => b.textContent.trim() === '＋ ' + name);
  if (!btn) throw new Error('找不到软音源预设: ' + name);
  btn.click();
};
addPreset('电钢分解');
addPreset('弦乐铺底');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
return {
  instruments: project.instruments,
  drums: project.tracks.drums,
  synthTracks: project.synthTracks,
  synthEvents: evs.filter(e => e.name === 'synth_track_added').length,
  instrumentEvents: evs.filter(e => e.name === 'project_instrument_changed' || e.name === 'project_drums_changed').length
};
""")
        if not (len(arrange["synthTracks"]) == 2
                and arrange["instruments"]["melody"] == "electricPiano"
                and arrange["instruments"]["bass"] == "pickedBass"
                and all(d == "halfTime" for d in arrange["drums"])
                and arrange["synthEvents"] >= 2):
            raise AssertionError("编曲/软音源配置异常: %r" % (arrange,))
        result["arrangement"] = arrange

        # 7. 录音阶段：工程内 Mock MediaRecorder 录音 → 保存到本地音频轨
        rec_before = event_count(sync, "audio_track_recorded")
        sync("""
const box = document.querySelector('.project-audio-tracks');
if (!box) throw new Error('找不到录音/音频轨面板');
const btn = Array.from(box.querySelectorAll('button')).find(b => b.textContent.trim() === '开始录音');
if (!btn) throw new Error('找不到开始录音按钮');
btn.click();
return true;
""")
        deadline = time.time() + 5
        while time.time() < deadline:
            if sync("return !!(window.__mockMedia && window.__mockMedia.started) && !!Array.from(document.querySelectorAll('.project-audio-tracks button')).find(b => b.textContent.trim() === '停止录音');"):
                break
            time.sleep(0.1)
        sync("""
const box = document.querySelector('.project-audio-tracks');
const btn = Array.from(box.querySelectorAll('button')).find(b => b.textContent.trim() === '停止录音');
if (!btn) throw new Error('找不到停止录音按钮');
btn.click();
return true;
""")
        recorded = wait_new_event(sync, "audio_track_recorded", rec_before + 1, 30)
        rec_state = read_state("""
return {
  audioTracks: project ? project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source, kind: t.kind, durationSec: t.durationSec, blobKey: t.blobKey })) : [],
  audioTrackRows: document.querySelectorAll('.project-audio-tracks .audio-track-row').length,
  timelineStacks: document.querySelectorAll('.audio-timeline-stack').length
};
""")
        rec_tracks = [t for t in rec_state["audioTracks"] if t["source"] == "recording"]
        if not (len(rec_state["audioTracks"]) == 1 and len(rec_tracks) == 1
                and rec_tracks[0]["blobKey"] and recorded["output"].get("audioTrackCount") == 1
                and rec_state["audioTrackRows"] >= 1):
            raise AssertionError("工程录音阶段异常: %r" % (rec_state,))
        result["recording"] = {"event": recorded, "state": rec_state}

        # 8. 混音阶段：调音台参数 + 混音诊断
        mix = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
function setRange(label, value) {
  const el = document.querySelector('input[aria-label="' + label + '"]');
  if (!el) return false;
  el.value = String(value);
  fire(el, 'input');
  fire(el, 'change');
  return true;
}
setRange('主旋律音量', 0.85);
setRange('和弦音量', 0.8);
setRange('电钢分解音量', 0.75);
setRange('弦乐铺底音量', 0.65);
setRange('主旋律混响发送', 0.35);
setRange('弦乐铺底混响发送', 0.4);
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
return {
  mix: project.mix,
  mixEvents: evs.filter(e => e.name === 'track_mix_changed').length,
  mixRows: document.querySelectorAll('.project-mix-row').length
};
""")
        click_text("混音诊断", ".project-mix button")
        mix_diag = wait_event(sync, "mix_diagnosis_run", 60)
        result["mixing"] = {
            "mix": mix["mix"],
            "trackMixChangedEvents": mix["mixEvents"],
            "mixerRows": mix["mixRows"],
            "diagnosisSummary": mix_diag["output"]["summary"],
            "diagnosisMetrics": mix_diag["output"]["metrics"],
            "diagnosisIssues": mix_diag["output"]["issues"]
        }

        # 9. 母带阶段：母带参数 → 响度检查 → 成品 WAV
        mastering = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const enabled = document.querySelector('input[aria-label="母带总线开关"]');
if (!enabled) throw new Error('找不到母带总线开关');
enabled.checked = true;
fire(enabled, 'change');
const target = document.querySelector('input[aria-label="目标响度"]');
target.value = '-16';
fire(target, 'input');
fire(target, 'change');
const limiter = document.querySelector('input[aria-label="限制器阈值"]');
limiter.value = '-1.5';
fire(limiter, 'input');
fire(limiter, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return { mastering: project.mastering };
""")
        click_text("检查响度与母带", ".project-mastering button")
        loudness1 = wait_event(sync, "loudness_checked", 60)
        first_target = loudness1["output"]["target"]
        gain_tuning = None
        loudness = loudness1
        if first_target and first_target.get("status") in ("quiet", "loud") and isinstance(first_target.get("deltaLu"), (int, float)):
            gain_tuning = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const raw0 = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st0 = raw0 && raw0.state ? raw0.state : raw0;
const keys0 = Object.keys(st0.projects || {});
const project0 = keys0.length ? st0.projects[keys0[0]] : null;
const currentGain = project0 && project0.mix && project0.mix.master ? project0.mix.master.gain : 1;
const suggested = Math.max(0, Math.min(1.5, Math.round(currentGain * Math.pow(10, -%s / 20) * 100) / 100));
const slider = document.querySelector('input[aria-label="总输出增益"]');
if (slider) {
  slider.value = String(suggested);
  fire(slider, 'input');
  fire(slider, 'change');
}
return { beforeGain: currentGain, suggestedGain: suggested };
""" % json.dumps(first_target["deltaLu"]))
            before_count = event_count(sync, "loudness_checked")
            click_text("检查响度与母带", ".project-mastering button")
            loudness = wait_new_event(sync, "loudness_checked", before_count + 1, 60)
        click_text("导出成品 WAV", ".project-mastering button")
        final_wav = wait_event(sync, "project_final_wav_exported", 60)
        result["mastering"] = {
            "masteringParams": mastering["mastering"],
            "loudnessCheckFirst": {
                "summary": loudness1["output"].get("summary", ""),
                "metrics": loudness1["output"].get("metrics", {}),
                "target": loudness1["output"].get("target", {}),
                "issues": loudness1["output"].get("issues", [])
            },
            "gainTuning": gain_tuning,
            "loudnessCheck": {
                "summary": loudness["output"].get("summary", ""),
                "metrics": loudness["output"].get("metrics", {}),
                "target": loudness["output"].get("target", {}),
                "issues": loudness["output"].get("issues", [])
            },
            "finalWav": final_wav["output"]
        }

        # 10. 导出 MIDI / JSON / DAW 交接包
        click_text("导出 MIDI", ".project-actions button")
        time.sleep(0.2)
        click_text("导出 JSON", ".project-actions button")
        time.sleep(0.2)
        exports = read_state("""
function last(name) { const l = evs.filter(e => e.name === name); return l.length ? l[l.length - 1] : null; }
return {
  midi: last('midi_exported') ? last('midi_exported').output : null,
  json: last('json_exported') ? last('json_exported').output : null
};
""")
        click_text("导出 DAW 交接包", ".project-mastering button")
        daw = wait_event(sync, "daw_package_exported", 120)
        handoff = {
            "summary": daw["output"]["summary"],
            "packageFileName": daw["output"].get("packageFileName", ""),
            "packageBytes": daw["output"].get("packageBytes", 0),
            "packageEntries": daw["output"].get("packageEntries", []),
            "midiFileName": daw["output"].get("midiFileName", ""),
            "midiBytes": daw["output"].get("midiBytes", 0),
            "notesFileName": daw["output"].get("notesFileName", ""),
            "notesBytes": daw["output"].get("notesBytes", 0),
            "stems": daw["output"]["stems"]
        }
        silent = [s["trackId"] for s in handoff["stems"] if not (s.get("peakBefore", 0) > 0)]
        if silent:
            raise AssertionError("DAW 分轨存在静音轨: %r" % (silent,))
        if not (handoff["packageFileName"].endswith(".zip") and handoff["packageBytes"] > 10000
                and len(handoff["packageEntries"]) == handoff["summary"]["stems"] + 2):
            raise AssertionError("DAW 交接包元数据异常: %r" % (handoff,))
        result["exports"] = {"midi": exports["midi"], "json": exports["json"], "dawHandoff": handoff}

        # 11. 个人中心导出 + 事件完整性 + 最终工程快照
        click_text("个人中心", ".demo-nav-btn")
        time.sleep(0.4)
        click_text("导出全部本地数据", ".privacy-card button")
        time.sleep(0.4)
        final = read_state("""
function last(name) { const l = evs.filter(e => e.name === name); return l.length ? l[l.length - 1] : null; }
return {
  project: project ? {
    id: project.id, title: project.title, bars: project.bars, tempo: project.tempo, key: project.key,
    chords: project.tracks.chords.slice(), bass: project.tracks.bass.slice(),
    melodyCount: project.tracks.melody.length,
    lyrics: project.lyrics,
    instruments: project.instruments,
    drums: project.tracks.drums,
    synthTracks: project.synthTracks.map(s => ({ id: s.id, name: s.name, instrument: s.instrument, pattern: s.pattern })),
    audioTracks: project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source, blobKey: t.blobKey, startBar: t.startBar, durationSec: t.durationSec })),
    referenceAudio: project.referenceAudio ? { id: project.referenceAudio.id, name: project.referenceAudio.name, blobKey: project.referenceAudio.blobKey, durationSec: project.referenceAudio.durationSec } : null,
    mastering: project.mastering,
    sections: project.sections.map(s => ({ name: s.name, bars: s.bars, tracks: s.tracks }))
  } : null,
  eventCount: evs.length,
  eventNames: Array.from(new Set(evs.map(e => e.name))),
  allSeqSession: evs.every(e => typeof e.seq === 'number' && !!e.sessionId),
  exportEvent: last('user_data_exported') ? { input: last('user_data_exported').input, output: last('user_data_exported').output } : null,
  errors: window.__errors || []
};
""")
        if final["errors"]:
            raise AssertionError("页面出现 JS 错误: %r" % (final["errors"],))
        required_events = [
            "route_generated", "transcription_reference_loaded", "transcription_practice_played",
            "agent_run_started", "agent_tool_called", "agent_run_completed", "audio_track_imported",
            "note_added", "lyrics_edited", "lyric_check_run", "vocal_check_run", "synth_track_added",
            "audio_track_recorded", "track_mix_changed", "mix_diagnosis_run", "mastering_changed",
            "loudness_checked", "project_final_wav_exported", "midi_exported", "json_exported",
            "daw_package_exported", "user_data_exported"
        ]
        missing = [name for name in required_events if name not in final["eventNames"]]
        if missing:
            raise AssertionError("缺少关键事件: %r" % (missing,))
        if not final["allSeqSession"] or not final["exportEvent"]:
            raise AssertionError("事件可追溯/导出异常: %r" % (final,))
        result["final_project"] = final["project"]
        result["traceability"] = {
            "eventCount": final["eventCount"],
            "eventNames": final["eventNames"],
            "allSeqSession": final["allSeqSession"],
            "exportEvent": final["exportEvent"],
            "jsErrors": final["errors"]
        }
        return result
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
    parser.add_argument("--server-cmd", action="store_true")
    parser.add_argument("--out", default="")
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")
    server = None
    try:
        if not http_ok(base_url + "/demo.html"):
            if not args.server_cmd:
                print("FAIL: 无法访问 %s/demo.html，请先启动本地服务或加 --server-cmd" % base_url)
                return 1
            port = int(base_url.rsplit(":", 1)[-1])
            server = subprocess.Popen(
                [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(ROOT / "prototype")],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            deadline = time.time() + 8
            while time.time() < deadline and not http_ok(base_url + "/demo.html"):
                time.sleep(0.2)
            if not http_ok(base_url + "/demo.html"):
                print("FAIL: 自动启动静态服务失败")
                return 1
        print("E2E：灵感来源“方大同《梦蝴蝶》”完整作品链路（真实 UI，无版权音频上传）")
        data = run(base_url)
        text = json.dumps(data, ensure_ascii=False, indent=2)
        if args.out:
            Path(args.out).write_text(text + "\n", encoding="utf-8")
            print("结果已写入:", args.out)
        print("PASS: Dream Butterfly work test")
        print(text)
        return 0
    except Exception as err:
        print("FAIL:", err)
        return 1
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()


if __name__ == "__main__":
    sys.exit(main())
