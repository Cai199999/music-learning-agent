#!/usr/bin/env python3
"""
以方大同《Love Song》案例为输入，在当前平台真实走完一个 8 小节作品的端到端测试。

- 所有状态变更都通过平台真实 UI 点击/输入触发（不直接注入 localStorage / state 造假）
- 所有结果从页面 localStorage 与事件日志读取，不合成、不猜测
- 流程：案例库 → 案例路线 → 进入课程 → 套用 borrowed-cmajor 进行（第 7–8 小节 Ab→Eb）
  → 写旋律 → 写 2 句歌词并检查 → 配器/软音源 → 调音台/混音诊断 → 母带/响度检查
  → 成品 WAV / MIDI / JSON / DAW 交接包 → 个人中心导出与事件校验

用法：
  python3 scripts/e2e_love_song_work.py --server-cmd
  python3 scripts/e2e_love_song_work.py --base-url http://127.0.0.1:5183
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
    result = {}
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

        def read_project(extra=""):
            return sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
const route = (st.routes || [])[(st.routes || []).length - 1] || null;
""" + extra + """
return { project, evs, route, state: st, raw };
""")

        # 0. 打开页面，清空本地状态
        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html"})
        time.sleep(0.8)
        sync("localStorage.clear(); indexedDB.deleteDatabase('music-learning-audio-v1'); location.reload();")
        time.sleep(1.5)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        # 1. 案例库选择：方大同《Love Song》
        click_text("AI 路线规划", ".demo-nav-btn")
        time.sleep(0.3)
        case_click = sync("""
const cards = Array.from(document.querySelectorAll('.case-card'));
const card = cards.find(c => c.textContent.includes('Love Song'));
if (!card) throw new Error('案例库中找不到 Love Song');
const btn = Array.from(card.querySelectorAll('button')).find(b => b.textContent.includes('用这个案例试一下'));
if (!btn) throw new Error('找不到案例试用按钮');
const before = {
  allCaseTitles: cards.map(c => (c.querySelector('h4') || {}).textContent || ''),
  cardText: card.textContent.slice(0, 300)
};
btn.click();
return before;
""")
        time.sleep(0.4)
        # 2. 读取案例路线分析（不猜测）
        analysis = read_project("""
const a = st.planner ? st.planner.route : null;
return {
  planner: { step: st.planner ? st.planner.step : null, caseId: st.planner ? st.planner.caseId : null,
    text: st.planner ? st.planner.text : null, selectedIntents: st.planner ? st.planner.selectedIntents : null,
    routeTitle: a ? a.title : null, intentLabel: a ? a.intentLabel : null,
    lessons: a ? a.lessons.map(l => ({ id: l.id, title: l.title, techniques: (l.techniques || []).map(t => t.id) })) : [],
    caseMeta: a && a.case ? { id: a.case.id, title: a.case.title, keyPoints: a.case.keyPoints,
      practiceGoal: a.case.practiceGoal, progressionTemplate: a.case.progressionTemplate } : null },
  caseEvent: (function () { const e = evs.filter(x => x.name === 'case_opened').slice(-1)[0]; return e ? e.output : null; })(),
  plannerText: (document.querySelector('#view-planner') || {}).textContent || ''
};
""")
        route_planner = analysis["planner"]
        if not (route_planner["caseId"] == "love-song" and route_planner["routeTitle"] and "Love Song" in route_planner["routeTitle"]
                and any(l["id"] == "borrowed" for l in route_planner["lessons"])):
            raise AssertionError("案例路线分析异常: %r" % (analysis,))
        result["case_selection"] = {
            "routeTitle": route_planner["routeTitle"],
            "intentLabel": route_planner["intentLabel"],
            "lessons": [l["id"] for l in route_planner["lessons"]],
            "caseMeta": route_planner["caseMeta"],
            "caseOpenedEvent": analysis["caseEvent"]
        }
        click_text("生成学习路线", ".planner-footer button")
        time.sleep(0.3)
        click_text("开始第一课", ".planner-footer button")
        time.sleep(0.6)
        wait_js("document.querySelector('.project-strip')", 10, "进入课程后未出现工程")

        # 进入案例对应的“借用和弦”课程
        sync("""
const items = Array.from(document.querySelectorAll('.learn-outline .outline-item'));
const target = items.find(x => x.textContent.includes('借用和弦'));
if (!target) throw new Error('课程列表里找不到“借用和弦”课');
target.click();
return true;
""")
        time.sleep(0.4)
        initial = read_project("""
return {
  projectId: project ? project.id : null,
  title: project ? project.title : null,
  bars: project ? project.bars : null,
  tempo: project ? project.tempo : null,
  key: project ? project.key : null,
  chords: project ? project.tracks.chords.slice() : [],
  bass: project ? project.tracks.bass.slice() : [],
  melodyCount: project ? project.tracks.melody.length : 0,
  activeLessonId: st.activeLessonId,
  routeConfirmed: evs.some(e => e.name === 'route_confirmed'),
  lessonOpened: evs.filter(e => e.name === 'lesson_opened').map(e => e.input && e.input.lessonId)
};
""")
        if not (initial["projectId"] and initial["bars"] == 8 and initial["key"] == "C major"
                and initial["routeConfirmed"] and "borrowed" in initial["lessonOpened"]):
            raise AssertionError("创建 Love Song 8 小节工程失败: %r" % (initial,))
        result["project_initial"] = initial

        # 3. 编辑器：套用案例和弦模板 borrowed-cmajor（前 6 小节常规，第 7–8 小节 Ab→Eb）
        click_text("编辑旋律", ".project-actions button")
        time.sleep(0.3)
        progression = sync("""
const sel = document.querySelector('.bar-progression select');
if (!sel) throw new Error('找不到常见进行模板选择');
sel.value = 'borrowed-cmajor';
sel.dispatchEvent(new Event('change', { bubbles: true }));
return { value: sel.value };
""")
        time.sleep(0.3)
        after_prog = read_project("""
const lastProg = evs.filter(e => e.name === 'progression_applied').slice(-1)[0] || null;
return {
  chords: project ? project.tracks.chords.slice() : [],
  bass: project ? project.tracks.bass.slice() : [],
  progressionEvent: lastProg ? { input: lastProg.input, output: lastProg.output } : null,
  editorVisible: !!document.querySelector('.bar-editor')
};
""")
        expected_chords = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Ab', 'Eb']
        if after_prog["chords"] != expected_chords:
            raise AssertionError("套用 borrowed-cmajor 失败: %r" % (after_prog,))
        if not after_prog["progressionEvent"]:
            raise AssertionError("缺少 progression_applied 事件")
        result["progression"] = {
            "template": progression["value"],
            "chords": after_prog["chords"],
            "bass": after_prog["bass"],
            "event": after_prog["progressionEvent"]
        }

        # 4. 通过钢琴卷帘点击写入 8 小节旋律（真实点击每个音符格）
        melody_notes = [
            (0, 0, 'E4'), (0, 2, 'G4'), (0, 4, 'A4'), (0, 6, 'G4'),
            (1, 0, 'E4'), (1, 2, 'D4'), (1, 4, 'C4'),
            (2, 0, 'C4'), (2, 2, 'E4'), (2, 4, 'G4'), (2, 6, 'E4'),
            (3, 0, 'D4'), (3, 2, 'E4'), (3, 4, 'D4'), (3, 6, 'C4'),
            (4, 0, 'E4'), (4, 2, 'G4'), (4, 4, 'A4'), (4, 6, 'C5'),
            (5, 0, 'B4'), (5, 2, 'G4'), (5, 4, 'E4'), (5, 6, 'D4'),
            (6, 0, 'C4'), (6, 2, 'G4'), (6, 4, 'C5'), (6, 6, 'G4'),
            (7, 0, 'G4'), (7, 2, 'C4')
        ]
        melody_js = """
const notes = %s;
let added = 0;
for (const [bar, step, name] of notes) {
  const tabs = document.querySelectorAll('.bar-editor .bar-tab');
  if (!tabs[bar]) throw new Error('找不到小节标签 ' + (bar + 1));
  tabs[bar].click();
  const prefix = '第 ' + (bar + 1) + ' 小节 · 格 ' + (step + 1) + ' · ' + name;
  const cell = Array.from(document.querySelectorAll('.bar-editor .bar-cell'))
    .find(c => (c.getAttribute('aria-label') || '').indexOf(prefix) === 0);
  if (!cell) throw new Error('找不到音符格: ' + prefix);
  cell.click();
  added += 1;
}
return added;
""" % json.dumps(melody_notes, ensure_ascii=False)
        added_count = sync(melody_js)
        after_melody = read_project("""
const noteEvents = evs.filter(e => e.name === 'note_added').length;
const check = window.DEMO.analyzeProject(project);
return {
  melodyCount: project ? project.tracks.melody.length : 0,
  noteEvents,
  analysis: { level: check.level, message: check.message, issues: check.issues || [] },
  firstNotes: project ? project.tracks.melody.slice(0, 6) : []
};
""")
        if after_melody["melodyCount"] != len(melody_notes):
            raise AssertionError("旋律写入数量不符: %r (expected %s)" % (after_melody, len(melody_notes)))
        result["melody"] = {
            "clickedNotes": added_count,
            "melodyCount": after_melody["melodyCount"],
            "noteAddedEvents": after_melody["noteEvents"],
            "firstNotes": after_melody["firstNotes"],
            "projectAnalysis": after_melody["analysis"]
        }

        # 5. 歌词：写 2 句并对位/可唱性检查
        lyric_result = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const lines = ['想温柔地表达喜欢', '在转身之前留一点暧昧'];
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
  lines: project ? project.lyrics.lines.map(l => ({ id: l.id, text: l.text, startBar: l.startBar, bars: l.bars })) : [],
  summary: (document.querySelector('.lyric-check-summary') || {}).textContent || '',
  vocalBox: (document.querySelector('.vocal-check-box') || {}).textContent || '',
  issues: Array.from(document.querySelectorAll('.check-issues li')).map(li => li.textContent),
  editedEvents: evs.filter(e => e.name === 'lyrics_edited').length,
  lyricCheck: evs.filter(e => e.name === 'lyric_check_run').slice(-1)[0] ? evs.filter(e => e.name === 'lyric_check_run').slice(-1)[0].output : null,
  vocalCheck: evs.filter(e => e.name === 'vocal_check_run').slice(-1)[0] ? evs.filter(e => e.name === 'vocal_check_run').slice(-1)[0].output : null
};
""")
        if not (len(lyric_result["lines"]) == 2 and lyric_result["editedEvents"] >= 2
                and lyric_result["lyricCheck"] and lyric_result["vocalCheck"]):
            raise AssertionError("歌词/词曲检查异常: %r" % (lyric_result,))
        result["lyrics"] = lyric_result

        # 6. 编曲：音色/鼓组 + 2 条内置软音源轨（电钢琴分解 + 弦乐铺底），弦乐铺底只在 B 段启用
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
const cb = Array.from(document.querySelectorAll('.project-section-track-toggle input'))
  .find(x => (x.getAttribute('aria-label') || '').startsWith('A 段 启用弦乐铺底'));
if (cb && cb.checked) cb.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
return {
  instruments: project.instruments,
  drums: project.tracks.drums,
  sections: project.sections.map(s => ({ name: s.name, tracks: s.tracks })),
  synthTracks: project.synthTracks,
  synthEvents: evs.filter(e => e.name === 'synth_track_added' || e.name === 'synth_track_edited').length,
  sectionEvents: evs.filter(e => e.name === 'section_instruments_changed').length
};
""")
        # 上面的 section toggle 选择依赖添加后的名称；再次检查 state 中 A 段弦乐铺底为 false
        if not (len(arrange["synthTracks"]) == 2
                and arrange["instruments"]["melody"] == "electricPiano"
                and arrange["instruments"]["bass"] == "pickedBass"
                and all(d == "halfTime" for d in arrange["drums"])
                and arrange["synthTracks"][1]["name"] == "弦乐铺底"):
            raise AssertionError("编曲/软音源配置异常: %r" % (arrange,))
        # 若 UI 上没点中 A 段弦乐开关，单独纠正（通过真实点击）
        if not arrange["sections"][0]["tracks"].get("synth-2", True) is False:
            sync("""
const cb = Array.from(document.querySelectorAll('.project-section-track-toggle input'))
  .find(x => (x.getAttribute('aria-label') || '') === 'A 段 启用弦乐铺底');
if (cb && cb.checked) cb.click();
return true;
""")
            time.sleep(0.2)
            arrange = read_project("""
return {
  instruments: project.instruments,
  drums: project.tracks.drums,
  sections: project.sections.map(s => ({ name: s.name, tracks: s.tracks })),
  synthTracks: project.synthTracks
};
""")
        result["arrangement"] = arrange

        # 7. 调音台参数 + 混音诊断
        mix = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
function setRange(label, value) {
  const el = document.querySelector('input[aria-label="' + label + '"]');
  if (!el) throw new Error('找不到调音台滑杆: ' + label);
  el.value = String(value);
  fire(el, 'input');
  fire(el, 'change');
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
            "diagnosisInput": mix_diag["input"],
            "diagnosisSummary": mix_diag["output"]["summary"],
            "diagnosisMetrics": mix_diag["output"]["metrics"],
            "diagnosisIssues": mix_diag["output"]["issues"]
        }

        # 8. 母带参数 → 响度检查 → 成品 WAV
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
            # 按平台给出的方向性提示，手动调整“总输出增益”再复查（不自动应用）
            gain_tuning = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const raw0 = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st0 = raw0 && raw0.state ? raw0.state : raw0;
const keys0 = Object.keys(st0.projects || {});
const project0 = keys0.length ? st0.projects[keys0[0]] : null;
const currentGain = project0 && project0.mix && project0.mix.master ? project0.mix.master.gain : 1;
const delta = %s;
const suggested = Math.max(0, Math.min(1.5, Math.round(currentGain * Math.pow(10, -delta / 20) * 100) / 100));
const slider = document.querySelector('input[aria-label="总输出增益"]');
if (!slider) throw new Error('找不到总输出增益滑杆');
slider.value = String(suggested);
fire(slider, 'input');
fire(slider, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
return { beforeGain: currentGain, suggestedGain: suggested, afterGain: project.mix.master.gain,
  masteringEvents: evs.filter(e => e.name === 'mastering_changed').length };
""" % json.dumps(first_target["deltaLu"]))
            before_count = event_count(sync, "loudness_checked")
            click_text("检查响度与母带", ".project-mastering button")
            loudness = wait_new_event(sync, "loudness_checked", before_count + 1, 60)
        click_text("导出成品 WAV", ".project-mastering button")
        final_wav = wait_event(sync, "project_final_wav_exported", 60)
        result["mastering"] = {
            "masteringParams": mastering["mastering"],
            "loudnessCheckFirst": {
                "input": loudness1["input"],
                "summary": loudness1["output"]["summary"],
                "metrics": loudness1["output"]["metrics"],
                "target": loudness1["output"]["target"],
                "issues": loudness1["output"]["issues"]
            },
            "gainTuning": gain_tuning,
            "loudnessCheck": {
                "input": loudness["input"],
                "summary": loudness["output"]["summary"],
                "metrics": loudness["output"]["metrics"],
                "target": loudness["output"]["target"],
                "issues": loudness["output"]["issues"]
            },
            "finalWav": final_wav["output"]
        }

        # 9. 导出 MIDI / JSON / DAW 交接包
        click_text("导出 MIDI", ".project-actions button")
        time.sleep(0.2)
        click_text("导出 JSON", ".project-actions button")
        time.sleep(0.2)
        exports = read_project("""
function last(name) { const l = evs.filter(e => e.name === name); return l.length ? l[l.length - 1] : null; }
return {
  midi: last('midi_exported') ? last('midi_exported').output : null,
  json: last('json_exported') ? last('json_exported').output : null
};
""")
        click_text("导出 DAW 交接包", ".project-mastering button")
        daw = wait_event(sync, "daw_package_exported", 120)
        result["exports"] = {
            "midi": exports["midi"],
            "json": exports["json"],
            "dawHandoff": {
                "summary": daw["output"]["summary"],
                "packageFileName": daw["output"].get("packageFileName", ""),
                "packageBytes": daw["output"].get("packageBytes", 0),
                "packageEntries": daw["output"].get("packageEntries", []),
                "midiFileName": daw["output"]["midiFileName"],
                "midiBytes": daw["output"]["midiBytes"],
                "notesFileName": daw["output"]["notesFileName"],
                "notesBytes": daw["output"]["notesBytes"],
                "stems": daw["output"]["stems"]
            }
        }

        # 10. 个人中心导出 + 事件完整性 + 最终工程快照
        click_text("个人中心", ".demo-nav-btn")
        time.sleep(0.4)
        click_text("导出全部本地数据", ".privacy-card button")
        time.sleep(0.3)
        final = read_project("""
function last(name) { const l = evs.filter(e => e.name === name); return l.length ? l[l.length - 1] : null; }
return {
  project: project ? {
    id: project.id, title: project.title, bars: project.bars, tempo: project.tempo, key: project.key,
    chords: project.tracks.chords, bass: project.tracks.bass,
    melodyCount: project.tracks.melody.length,
    lyrics: project.lyrics,
    instruments: project.instruments,
    drums: project.tracks.drums,
    synthTracks: project.synthTracks,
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
        result["final_project"] = final["project"]
        result["traceability"] = {
            "eventCount": final["eventCount"],
            "eventNames": final["eventNames"],
            "allSeqSession": final["allSeqSession"],
            "exportEvent": final["exportEvent"],
            "jsErrors": final["errors"]
        }
        if final["errors"]:
            raise AssertionError("页面出现 JS 错误: %r" % (final["errors"],))
        stems = result["exports"]["dawHandoff"]["stems"]
        silent = [s["trackId"] for s in stems if not (s.get("peakBefore", 0) > 0)]
        if silent:
            raise AssertionError("DAW 分轨存在静音轨（无音频）: %r" % (silent,))
        handoff = result["exports"]["dawHandoff"]
        if not (handoff["packageFileName"].endswith(".zip") and handoff["packageBytes"] > 10000
                and len(handoff["packageEntries"]) == handoff["summary"]["stems"] + 2):
            raise AssertionError("DAW ZIP 交接包元数据异常: %r" % (handoff,))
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
    parser.add_argument("--server-cmd", action="store_true", help="自动启动/停止 5183 静态服务")
    parser.add_argument("--out", default="", help="可选：把完整结果 JSON 写到文件")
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
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            deadline = time.time() + 8
            while time.time() < deadline and not http_ok(base_url + "/demo.html"):
                time.sleep(0.2)
            if not http_ok(base_url + "/demo.html"):
                print("FAIL: 自动启动静态服务失败")
                return 1
        print("E2E：以方大同《Love Song》案例完成 8 小节作品（真实 UI 操作，无注入）")
        data = run(base_url)
        text = json.dumps(data, ensure_ascii=False, indent=2)
        if args.out:
            Path(args.out).write_text(text + "\n", encoding="utf-8")
            print("结果已写入:", args.out)
        print("PASS: Love Song work test")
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
