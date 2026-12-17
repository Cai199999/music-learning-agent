#!/usr/bin/env python3
"""
第一版定位核心用户旅程 E2E（灵感捕获 → 学习路径 → 8 小节实验室五阶段 → 导出）

用法：
  python3 scripts/e2e_core_journey.py                 # 需要本地服务已在运行
  python3 scripts/e2e_core_journey.py --base-url http://127.0.0.1:5183
  python3 scripts/e2e_core_journey.py --server-cmd    # 自动启动/停止本项目静态服务（端口 5183）

与 scripts/e2e_smoke.py 的区别：
  e2e_smoke.py 覆盖主路径与历史模块回归（从音频分析入口进入）；
  本脚本覆盖平台定位 v1.0 的核心用户旅程（从“灵感捕获/文字入口”开始）：
  1. 新定位文案与本地状态初始化
  2. 灵感捕获器：点“说出你的想法” → 写下一句话 → 分析意图候选 → 生成学习计划
  3. 进入第一课与 8 小节实验室：写音符、套用进行、标题与 8 小节校验
  4. 词曲：添加歌词句、检查词曲/可唱性
  5. 编曲/混音：鼓组、乐段配器开关、轨道音量
  6. 录音/音频轨：导入真实 WAV（IndexedDB 本地持久化）、对齐小节
  7. 混音诊断（离线渲染 + 指标/问题/UI）
  8. 母带/响度：开关母带、目标 LUFS、响度检查、成品 WAV
  9. DAW 交接包（MIDI + 分轨 + 工程说明 JSON）
 10. 个人中心：导出全部本地数据、事件可追溯校验、页面零 JS 错误
"""

import argparse
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from e2e_smoke import ROOT, create_session, free_port, http_ok, wd  # noqa: E402


def storage_state(sync, script_tail):
    """读取 localStorage 存储信封并把 state 传进同步脚本；script_tail 里可直接用 state/project。"""
    return sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const state = raw && raw.state ? raw.state : raw;
const projects = state.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = state.events || [];
const counts = {};
evs.forEach(e => { counts[e.name] = (counts[e.name] || 0) + 1; });
const lastEvent = name => evs.filter(e => e.name === name).slice(-1)[0] || null;
const envelope = { schemaVersion: raw.schemaVersion === 2, hasState: !!raw.state };
""" + script_tail)


def wait_for_event(sync, event_name, timeout_sec, extra_check="", fail_event=None):
    """轮询直到指定事件出现；返回 {input, output, rawStorageOk}。"""
    fail_event = fail_event or (event_name + "_failed")
    deadline = time.time() + timeout_sec
    last = None
    while time.time() < deadline:
        result = storage_state(sync, """
const ok = lastEvent(%s);
const fail = lastEvent(%s);
return {
  ok: ok ? { input: ok.input, output: ok.output } : null,
  fail: fail ? { input: fail.input, output: fail.output } : null,
  extra: (function () { %s })()
};
""" % (json.dumps(event_name), json.dumps(fail_event), extra_check))
        if result["fail"]:
            raise AssertionError("%s 触发失败事件: %r" % (event_name, result["fail"]))
        if result["ok"] and (not extra_check or result["extra"]):
            return result["ok"]
        last = result
        time.sleep(0.4)
    raise AssertionError("%s 在 %s 秒内未完成（最后状态: %r）" % (event_name, timeout_sec, last))


def run_journey(base_url):
    port = free_port()
    proc, wd_base = create_session("geckodriver", port)
    results = {}
    try:
        def sync(script, args=None):
            res = wd(wd_base, "POST", "/execute/sync", {"script": script, "args": args or []})
            value = res.get("value")
            if isinstance(value, dict) and value.get("__error"):
                raise AssertionError(value["__error"])
            return value

        def upload_file(selector, path):
            res = wd(wd_base, "POST", "/element", {"using": "css selector", "value": selector})
            value = res.get("value") or {}
            element_id = value.get("element-6066-11e4-a52e-4f735466cecf") or value.get("ELEMENT")
            if not element_id:
                raise AssertionError("找不到文件输入元素: %s" % selector)
            wd(wd_base, "POST", "/element/%s/value" % element_id, {"text": str(path), "value": list(str(path))})

        def click_text(text, selector="button"):
            script = """
const nodes = Array.from(document.querySelectorAll(%s));
const b = nodes.find(x => x.textContent.trim().includes(%s));
if (!b) throw new Error('找不到按钮: ' + %s);
b.click();
return true;
""" % (json.dumps(selector), json.dumps(text), json.dumps(text))
            sync(script)

        def wait_js(condition_js, timeout_sec, message):
            deadline = time.time() + timeout_sec
            while time.time() < deadline:
                if sync("return !!(" + condition_js + ");"):
                    return
                time.sleep(0.3)
            raise AssertionError(message)

        # ------------------------------------------------------------
        # 0. 打开页面、清空本地存储、记录 JS 错误
        # ------------------------------------------------------------
        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.5)
        sync("window.__e2eErrors=[]; window.addEventListener('error', function(e){ window.__e2eErrors.push(e.message); });")
        positioning = sync("""
return {
  title: document.title,
  subtitle: (document.querySelector('.demo-topbar .brand p') || {}).textContent || '',
  nav: Array.from(document.querySelectorAll('.demo-nav-btn')).map(b => b.textContent.trim()),
  hasCenter: !!document.querySelector('#view-center'),
  hasCourses: !!document.querySelector('#view-courses')
};
""")
        if "音乐灵感捕获" not in positioning["title"] or "捕获灵感" not in positioning["subtitle"]:
            raise AssertionError("第一版定位文案未生效: %r" % (positioning,))
        if not (positioning["hasCenter"] and positioning["hasCourses"]
                and positioning["nav"][:3] == ["从这里开始", "学习中心", "课程中心"]):
            raise AssertionError("顶部导航顺序异常（应为 从这里开始 / 学习中心 / 课程中心）: %r" % (positioning,))
        results["positioning"] = positioning
        print("  ✓ 定位文案与首页加载")

        # ------------------------------------------------------------
        # 1. 灵感捕获器：文字入口 → 分析意图 → 生成学习计划
        # ------------------------------------------------------------
        click_text("从这里开始", ".demo-nav-btn")
        time.sleep(0.2)
        has_quick = sync("""
return Array.from(document.querySelectorAll('#view-planner button')).some(b => b.textContent.trim().includes('没灵感'));
""")
        if not has_quick:
            raise AssertionError("路线规划第 1 步缺少“没灵感？用示例音频体验”快捷按钮")
        # 从第 2 步返回首页，再点“捕获灵感”应总是回到第 1 步入口页（不残留上次步骤）
        click_text("说出你的想法", ".mode-card")
        time.sleep(0.2)
        click_text("学习中心", ".demo-nav-btn")
        time.sleep(0.2)
        click_text("开始规划", ".learning-empty button")
        time.sleep(0.2)
        reset_ok = sync("""
const hasQuick = Array.from(document.querySelectorAll('#view-planner button')).some(b => b.textContent.trim().includes('没灵感'));
const hasModeCards = document.querySelectorAll('#view-planner .mode-card').length === 1;
return !!(hasQuick && hasModeCards);
""")
        if not reset_ok:
            raise AssertionError("点击“捕获灵感”未回到第 1 步入口页")
        click_text("说出你的想法", ".mode-card")
        time.sleep(0.3)
        capture = sync("""
const ta = document.querySelector('#view-planner textarea');
if (!ta) throw new Error('找不到灵感/表达输入框');
ta.value = '夏天结束的那天，我们在车站告别，有点怀念和不舍。';
ta.dispatchEvent(new Event('input', { bubbles: true }));
ta.dispatchEvent(new Event('change', { bubbles: true }));
return { value: ta.value };
""")
        if "车站告别" not in capture["value"]:
            raise AssertionError("灵感捕获文本填写失败: %r" % (capture,))
        click_text("分析我的意图", ".planner-form button")
        time.sleep(0.4)
        analysis = storage_state(sync, """
const rg = lastEvent('route_generated');
return {
  stepText: document.querySelector('#view-planner') ? document.querySelector('#view-planner').textContent : '',
  routeGenerated: rg ? { input: rg.input, output: rg.output } : null,
  plannerStep: state.planner ? state.planner.step : null
};
""")
        if not analysis["routeGenerated"]:
            raise AssertionError("未记录 route_generated 事件: %r" % (analysis,))
        analysis_out = analysis["routeGenerated"]["output"]
        if not analysis_out.get("lessons") or len(analysis_out["lessons"]) < 4:
            raise AssertionError("意图分析路线课程不足: %r" % (analysis,))
        click_text("生成学习计划", ".planner-footer button")
        time.sleep(0.4)
        confirmed = storage_state(sync, """
const rc = lastEvent('route_confirmed');
return { routeConfirmed: rc ? { input: rc.input, output: rc.output } : null };
""")
        if not confirmed["routeConfirmed"]:
            raise AssertionError("未记录 route_confirmed 事件")
        results["inspiration_capture"] = {
            "text": capture["value"],
            "intentLabel": analysis_out.get("intentLabel"),
            "lessonCount": len(analysis_out["lessons"]),
            "lessons": analysis_out["lessons"]
        }
        print("  ✓ 灵感捕获 → 意图分析 → 学习路线")

        # ------------------------------------------------------------
        # 2. 进入第一课与 8 小节实验室
        # ------------------------------------------------------------
        click_text("开始第一课", ".planner-footer button")
        time.sleep(0.6)
        wait_js("document.querySelector('.project-strip')", 10, "进入第一课后未渲染 8 小节工程")
        # 核心旅程覆盖全部五阶段工具：先切到“显示全部工具”（默认按课程聚焦会隐藏无关面板）
        sync("""
const btn = document.querySelector('.project-focus-toggle');
if (btn) btn.click();
return !!document.querySelector('.project-strip');
""")
        time.sleep(0.4)
        project_init = storage_state(sync, """
return {
  bars: project ? project.bars : 0,
  chordCount: project ? project.tracks.chords.length : 0,
  bassCount: project ? project.tracks.bass.length : 0,
  hasLyrics: !!(project && project.lyrics),
  hasMix: !!(project && project.mix),
  hasMastering: !!(project && project.mastering),
  projectCreated: !!lastEvent('project_created'),
  lessonOpened: !!lastEvent('lesson_opened')
};
""")
        if not (project_init["bars"] == 8 and project_init["chordCount"] == 8 and project_init["bassCount"] == 8
                and project_init["hasLyrics"] and project_init["hasMix"] and project_init["hasMastering"]
                and project_init["projectCreated"] and project_init["lessonOpened"]):
            raise AssertionError("8 小节工程初始化异常: %r" % (project_init,))
        results["project_init"] = project_init
        print("  ✓ 进入第一课并创建 8 小节工程")

        # 2.1 工程基础参数可直接编辑：速度 BPM + 调性
        basic_edit = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const keySel = document.querySelector('select[aria-label="工程调性"]');
if (!keySel) throw new Error('找不到工程调性选择');
keySel.value = 'C major';
fire(keySel, 'change');
const tempoInput = document.querySelector('input[aria-label="工程速度 BPM"]');
if (!tempoInput) throw new Error('找不到工程速度输入');
tempoInput.value = '72';
fire(tempoInput, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
return {
  key: project ? project.key : '',
  tempo: project ? project.tempo : 0,
  keyEvent: evs.some(e => e.name === 'project_key_changed'),
  tempoEvent: evs.some(e => e.name === 'project_tempo_changed')
};
""")
        if not (basic_edit["key"] == "C major" and basic_edit["tempo"] == 72
                and basic_edit["keyEvent"] and basic_edit["tempoEvent"]):
            raise AssertionError("工程速度/调性编辑异常: %r" % (basic_edit,))
        results["basic_edit"] = basic_edit
        print("  ✓ 工程基础参数：可编辑速度 BPM 与调性")

        # ------------------------------------------------------------
        # 3. 词曲：写音符、套用进行、歌词与可唱性检查
        # ------------------------------------------------------------
        click_text("编辑旋律", ".project-actions button")
        time.sleep(0.3)
        edit = sync("""
const cell = document.querySelector('.bar-editor .bar-cell');
if (!cell) throw new Error('找不到钢琴卷帘音符格');
cell.click();
const sel = document.querySelector('.bar-progression select');
if (!sel) throw new Error('找不到常见进行模板下拉');
sel.value = '1645';
sel.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.3)
        lyric = sync("""
function fresh() {
  const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
  const st = raw && raw.state ? raw.state : raw;
  const projects = st.projects || {};
  const keys = Object.keys(projects);
  const evs = st.events || [];
  const has = name => evs.some(e => e.name === name);
  return { st, project: keys.length ? projects[keys[0]] : null, evs, has };
}
const addBtn = Array.from(document.querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '添加歌词句');
if (!addBtn) throw new Error('找不到“添加歌词句”');
addBtn.click();
const input = document.querySelector('.project-lyrics .lyric-line-text');
if (!input) throw new Error('添加歌词句后没有输入框');
input.value = '夏天的风吹过车站';
input.dispatchEvent(new Event('change', { bubbles: true }));
const checkBtn = Array.from(document.querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '检查词曲');
if (!checkBtn) throw new Error('找不到“检查词曲”');
checkBtn.click();
const f = fresh();
return {
  melody: f.project.tracks.melody.length,
  chords: f.project.tracks.chords.slice(0, 4),
  lyrics: f.project.lyrics.lines.map(l => ({ text: l.text, startBar: l.startBar, bars: l.bars })),
  noteAdded: f.has('note_added'),
  progressionApplied: f.has('progression_applied'),
  lyricsEdited: f.has('lyrics_edited'),
  lyricCheck: f.has('lyric_check_run'),
  vocalCheck: f.has('vocal_check_run'),
  summary: (document.querySelector('.lyric-check-summary') || {}).textContent || '',
  hasVocalBox: !!document.querySelector('.vocal-check-box')
};
""")
        if not (lyric["melody"] >= 1 and lyric["chords"] == ["C", "Am", "F", "G"]
                and len(lyric["lyrics"]) == 1 and lyric["lyrics"][0]["text"] == "夏天的风吹过车站"
                and lyric["noteAdded"] and lyric["progressionApplied"]
                and lyric["lyricsEdited"] and lyric["lyricCheck"] and lyric["vocalCheck"]
                and "歌词" in lyric["summary"] and lyric["hasVocalBox"]):
            raise AssertionError("词曲关卡结果异常: %r" % (lyric,))
        results["lyrics_stage"] = {
            "melodyNotes": lyric["melody"],
            "chords": lyric["chords"],
            "lyricSummary": lyric["summary"],
            "hasVocalBox": lyric["hasVocalBox"]
        }
        print("  ✓ 词曲：写音符/套用进行/歌词对位/可唱性检查")

        # ------------------------------------------------------------
        # 4. 编曲：鼓组 + 乐段配器开关 + 轨道音量
        # ------------------------------------------------------------
        arrange = sync("""
function fresh() {
  const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
  const st = raw && raw.state ? raw.state : raw;
  const projects = st.projects || {};
  const keys = Object.keys(projects);
  const evs = st.events || [];
  const has = name => evs.some(e => e.name === name);
  return { st, project: keys.length ? projects[keys[0]] : null, evs, has };
}
const drum = document.querySelector('.project-instruments select[aria-label="鼓组节奏"]');
if (!drum) throw new Error('找不到鼓组节奏下拉');
drum.value = 'basic';
drum.dispatchEvent(new Event('change', { bubbles: true }));
const firstRow = document.querySelector('.project-section-row');
const toggles = Array.from(firstRow.querySelectorAll('.project-section-track-toggle input'));
const drumsToggle = toggles.find(cb => (cb.getAttribute('aria-label') || '').includes('鼓组'));
if (!drumsToggle) throw new Error('找不到乐段鼓组开关');
if (drumsToggle.checked) drumsToggle.click();
const gainInput = document.querySelector('input[aria-label="主旋律音量"]');
if (!gainInput) throw new Error('找不到主旋律音量滑杆');
gainInput.value = '0.7';
gainInput.dispatchEvent(new Event('input', { bubbles: true }));
gainInput.dispatchEvent(new Event('change', { bubbles: true }));
const f = fresh();
return {
  drums: f.project.tracks.drums.slice(0, 4),
  firstSectionDrums: f.project.sections[0].tracks.drums,
  melodyGain: f.project.mix.tracks.melody.gain,
  drumEvent: f.has('project_drums_changed'),
  sectionEvent: f.has('section_instruments_changed'),
  mixEvent: f.has('track_mix_changed')
};
""")
        if not (all(d == "basic" for d in arrange["drums"]) and arrange["firstSectionDrums"] is False
                and abs(arrange["melodyGain"] - 0.7) < 1e-6
                and arrange["drumEvent"] and arrange["sectionEvent"] and arrange["mixEvent"]):
            raise AssertionError("编曲/轨道参数结果异常: %r" % (arrange,))
        results["arrangement_stage"] = {
            "drums": arrange["drums"],
            "firstSectionDrums": arrange["firstSectionDrums"],
            "melodyGain": arrange["melodyGain"]
        }
        print("  ✓ 编曲：鼓组/乐段配器开关/轨道音量")

        # ------------------------------------------------------------
        # 5. 录音/音频轨：导入真实 WAV → IndexedDB 本地保存 → 对齐小节
        # ------------------------------------------------------------
        upload_file(".project-audio-file-input", str(ROOT / "prototype" / "assets" / "audio" / "interval-major-third.wav"))
        imported = wait_for_event(sync, "audio_track_imported", 20)
        imported_track = storage_state(sync, """
return { track: project ? project.audioTracks[0] || null : null };
""")["track"]
        if not (imported["output"].get("persisted") is True
                and imported_track and imported_track["id"] == "audio-1"
                and imported_track["name"] == "interval-major-third"
                and imported_track["source"] == "import"
                and imported_track["blobKey"].startswith("import-")
                and imported_track["durationSec"] > 0):
            raise AssertionError("音频轨导入/IndexedDB 持久化异常: %r / %r" % (imported, imported_track))
        aligned = sync("""
function fresh() {
  const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
  const st = raw && raw.state ? raw.state : raw;
  const projects = st.projects || {};
  const keys = Object.keys(projects);
  const evs = st.events || [];
  return { project: keys.length ? projects[keys[0]] : null, evs, has: name => evs.some(e => e.name === name) };
}
const start = document.querySelector('.audio-track-row input[aria-label$="起始小节"]');
if (!start) throw new Error('找不到音频轨起始小节输入');
start.value = '2';
start.dispatchEvent(new Event('change', { bubbles: true }));
const stepInput = document.querySelector('.audio-track-row input[aria-label$="小节内位置"]');
if (!stepInput) throw new Error('找不到音频轨小节内位置输入');
stepInput.value = '5';
stepInput.dispatchEvent(new Event('change', { bubbles: true }));
const rightBtn = document.querySelector('button[aria-label="第 1 条音频轨右移1拍"]');
if (!rightBtn) throw new Error('找不到音频轨右移按钮');
rightBtn.click();
const leftBtn = document.querySelector('button[aria-label="第 1 条音频轨左移1拍"]');
if (!leftBtn) throw new Error('找不到音频轨左移按钮');
leftBtn.click();
let f = fresh();
return {
  startBar: f.project.audioTracks[0].startBar,
  startStep: f.project.audioTracks[0].startStep,
  editedEvent: f.has('audio_track_edited'),
  audioTag: !!document.querySelector('.project-audio-tag'),
  hasWaveCanvas: !!document.querySelector('.audio-clip-wave'),
  hasHandles: document.querySelectorAll('.audio-clip-handle').length >= 2
};
""")
        if not (aligned["startBar"] == 1 and aligned["startStep"] == 4 and aligned["editedEvent"]
                and aligned["audioTag"] and aligned["hasWaveCanvas"] and aligned["hasHandles"]):
            raise AssertionError("音频轨对齐/拍内对齐/拖动控件异常: %r" % (aligned,))

        # 复制音轨（共享 blobKey）→ 删除副本 → 替换音频源
        dup = sync("""
function fresh() {
  const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
  const st = raw && raw.state ? raw.state : raw;
  const projects = st.projects || {};
  const keys = Object.keys(projects);
  const evs = st.events || [];
  return { project: keys.length ? projects[keys[0]] : null, evs, has: name => evs.some(e => e.name === name) };
}
const dupBtn = document.querySelector('button[aria-label="第 1 条音频轨复制"]');
if (!dupBtn) throw new Error('找不到复制音轨按钮');
dupBtn.click();
let f = fresh();
const tracks = f.project.audioTracks;
const dupInfo = {
  count: tracks.length,
  sharedBlob: tracks.length === 2 && tracks[0].blobKey === tracks[1].blobKey,
  dupId: tracks.length === 2 ? tracks[1].id : '',
  hasEvent: f.has('audio_track_duplicated'),
  rows: document.querySelectorAll('.audio-track-row').length
};
const delBtn = Array.from(document.querySelectorAll('.audio-track-row[data-track-id="audio-2"] button'))
  .find(b => b.textContent.trim() === '删除');
if (!delBtn) throw new Error('找不到副本删除按钮');
delBtn.click();
f = fresh();
return Object.assign(dupInfo, {
  afterDeleteCount: f.project.audioTracks.length,
  remainingId: f.project.audioTracks[0] ? f.project.audioTracks[0].id : '',
  removeEvent: f.has('audio_track_removed')
});
""")
        if not (dup["count"] == 2 and dup["sharedBlob"] and dup["dupId"] == "audio-2" and dup["hasEvent"]
                and dup["rows"] == 2 and dup["afterDeleteCount"] == 1 and dup["remainingId"] == "audio-1"
                and dup["removeEvent"]):
            raise AssertionError("音频轨复制/删除异常: %r" % (dup,))

        upload_file('.audio-track-row[data-track-id="audio-1"] .audio-track-replace-input',
                    str(ROOT / "prototype" / "assets" / "audio" / "interval-major-third.wav"))
        replaced = wait_for_event(sync, "audio_track_replaced", 20, fail_event="audio_track_replace_failed")
        replaced_track = storage_state(sync, "return { track: project ? project.audioTracks[0] || null : null };")["track"]
        if not (replaced["output"].get("changed") is True
                and replaced["output"]["before"]["blobKey"] != replaced["output"]["after"]["blobKey"]
                and replaced["output"].get("oldBlobDeleted") is True
                and replaced_track and replaced_track["blobKey"] == replaced["output"]["after"]["blobKey"]
                and replaced_track["startBar"] == 1 and replaced_track["startStep"] == 4
                and replaced_track["durationSec"] > 0):
            raise AssertionError("音频轨替换异常: %r / %r" % (replaced, replaced_track,))
        results["recording_stage"] = {
            "trackId": imported_track["id"],
            "durationSec": imported_track["durationSec"],
            "persisted": imported["output"]["persisted"],
            "alignedStartBar": aligned["startBar"] + 1,
            "startStep": aligned["startStep"],
            "duplicatedSharedBlob": dup["sharedBlob"],
            "replacedNewBlob": replaced_track["blobKey"] != imported_track["blobKey"]
        }
        print("  ✓ 录音/音频轨：导入 WAV（IndexedDB）、拍内对齐、拖动控件、复制/删除、替换音频")

        # 2.20 多轨时间轴：竖线播放头 + 拖动竖线定位 + 添加音轨/从竖线播放按钮
        timeline = sync("""
const board = document.querySelector('.audio-timeline-board');
const ruler = document.querySelector('.audio-timeline-ruler');
if (!board || !ruler) throw new Error('缺少多轨时间轴/标尺');
const buttons = Array.from(board.querySelectorAll('button')).map(b => b.textContent.trim());
const hasPlayBtn = buttons.includes('▶ 从竖线处播放');
const hasAddBtn = buttons.includes('＋ 添加音轨');
const hasHomeBtn = buttons.includes('↺ 回到开头');
const playheadCount = document.querySelectorAll('.timeline-playhead').length;
const lanes = document.querySelectorAll('.audio-track-timeline').length;
const rect = ruler.getBoundingClientRect();
const firstLane = document.querySelector('.audio-track-timeline');
const laneRect = firstLane.getBoundingClientRect();
const stacked = Math.abs(rect.bottom - laneRect.top) <= 1.5;
const aligned = Math.abs(rect.left - laneRect.left) <= 1.5 && Math.abs(rect.width - laneRect.width) <= 1.5;
const stackHasAll = !!document.querySelector('.audio-timeline-stack > .audio-timeline-ruler-row') &&
  !!document.querySelector('.audio-timeline-stack > .audio-track-row');
const x = rect.left + rect.width * 0.5;
const y = rect.top + rect.height / 2;
function firePointer(type, target, cx, cy) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, clientX: cx, clientY: cy,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', isPrimary: true
  }));
}
firePointer('pointerdown', ruler, x, y);
firePointer('pointermove', window, x, y);
firePointer('pointerup', window, x, y);
const posAfterDrag = Number(board.getAttribute('data-playhead-sec'));
const readoutAfterDrag = (document.querySelector('.timeline-time-readout') || {}).textContent || '';
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const movedEvent = (st.events || []).some(e => e.name === 'timeline_playhead_moved');
const homeBtn = Array.from(board.querySelectorAll('button')).find(b => b.textContent.trim() === '↺ 回到开头');
homeBtn.click();
const posAfterHome = Number(document.querySelector('.audio-timeline-board').getAttribute('data-playhead-sec'));
return { hasPlayBtn, hasAddBtn, hasHomeBtn, playheadCount, lanes, stacked, aligned, stackHasAll, posAfterDrag, readoutAfterDrag, movedEvent, posAfterHome };
""")
        if not (timeline["hasPlayBtn"] and timeline["hasAddBtn"] and timeline["hasHomeBtn"]
                and timeline["playheadCount"] >= 2 and timeline["lanes"] == 1
                and timeline["stacked"] and timeline["aligned"] and timeline["stackHasAll"]
                and timeline["posAfterDrag"] > 5 and "/" in timeline["readoutAfterDrag"]
                and "小节" in timeline["readoutAfterDrag"] and timeline["movedEvent"]
                and timeline["posAfterHome"] == 0):
            raise AssertionError("多轨时间轴/竖线播放头交互异常: %r" % (timeline,))
        results["timeline_stage"] = timeline
        print("  ✓ 多轨时间轴：竖线播放头可拖动定位、回到开头、添加音轨/从竖线播放按钮")

        # ------------------------------------------------------------
        # 6 前：添加内置软音源轨（不导入音频）
        synth_stage = sync("""
function fresh() {
  const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
  const st = raw && raw.state ? raw.state : raw;
  const projects = st.projects || {};
  const keys = Object.keys(projects);
  const evs = st.events || [];
  return { project: keys.length ? projects[keys[0]] : null, evs, has: name => evs.some(e => e.name === name) };
}
const panel = document.querySelector('.project-audio-tracks');
if (!panel) throw new Error('缺少轨道/时间轴面板');
const addBlock = panel.querySelector('.soft-synth-add-block');
if (!addBlock) throw new Error('时间轴下方缺少添加音轨区');
const quick = Array.from(addBlock.querySelectorAll('button')).find(b => b.textContent.trim() === '＋ 弦乐铺底');
if (!quick) throw new Error('缺少“＋ 弦乐铺底”一键软音源按钮');
quick.click();
let f = fresh();
const added = f.project.synthTracks[0] || null;
const addedInfo = {
  count: f.project.synthTracks.length,
  id: added ? added.id : '',
  instrument: added ? added.instrument : '',
  pattern: added ? added.pattern : '',
  mixChannel: !!(added && f.project.mix.tracks[added.id]),
  sectionToggle: !!(added && f.project.sections[0].tracks[added.id] !== false),
  addedEvent: f.has('synth_track_added'),
  hasRow: !!document.querySelector('.synth-track-row[data-track-id="synth-1"]'),
  hasInlineLane: !!document.querySelector('.synth-track-row[data-track-id="synth-1"] .synth-track-timeline'),
  inlineInAudioPanel: !!document.querySelector('.project-audio-tracks .synth-track-row[data-track-id="synth-1"]'),
  noSeparateSynthPanel: !document.querySelector('.project-synth-tracks'),
  sameTrackList: document.querySelectorAll('.audio-timeline-stack > .audio-track-row').length >= 2,
  seamlessLanes: (function () {
    const lines = Array.from(document.querySelectorAll('.project-audio-tracks .audio-track-timeline'));
    if (lines.length < 2) return false;
    for (let i = 1; i < lines.length; i += 1) {
      if (Math.abs(lines[i - 1].getBoundingClientRect().bottom - lines[i].getBoundingClientRect().top) > 1.5) return false;
    }
    return true;
  })()
};
const patSel = document.querySelector('select[aria-label="第 1 条软音源轨音型"]');
if (!patSel) throw new Error('找不到软音源轨音型选择');
patSel.value = 'arp';
patSel.dispatchEvent(new Event('change', { bubbles: true }));
const instSel = document.querySelector('select[aria-label="第 1 条软音源轨音色"]');
if (!instSel) throw new Error('找不到软音源轨音色选择');
instSel.value = 'synth';
instSel.dispatchEvent(new Event('change', { bubbles: true }));
f = fresh();
return Object.assign(addedInfo, {
  patternAfter: f.project.synthTracks[0].pattern,
  instrumentAfter: f.project.synthTracks[0].instrument,
  editedEvents: f.evs.filter(e => e.name === 'synth_track_edited').length
});
""")
        if not (synth_stage["count"] == 1 and synth_stage["id"] == "synth-1"
                and synth_stage["instrument"] == "strings" and synth_stage["pattern"] == "sustain"
                and synth_stage["mixChannel"] and synth_stage["sectionToggle"]
                and synth_stage["addedEvent"] and synth_stage["hasRow"]
                and synth_stage["hasInlineLane"] and synth_stage["inlineInAudioPanel"]
                and synth_stage["noSeparateSynthPanel"] and synth_stage["sameTrackList"] and synth_stage["seamlessLanes"]
                and synth_stage["patternAfter"] == "arp" and synth_stage["instrumentAfter"] == "synth"
                and synth_stage["editedEvents"] >= 2):
            raise AssertionError("内置软音源轨添加/编辑异常: %r" % (synth_stage,))
        results["synth_stage"] = synth_stage
        print("  ✓ 添加内置软音源轨：弦乐铺底 → 编辑音型/音色（不导入音频）")

        # 6. 混音：调音台参数 + 混音诊断
        # ------------------------------------------------------------
        audio_mix = sync("""
const gain = document.querySelector('.project-mix-row[data-track="audio-1"] input[aria-label$="音量"]');
if (!gain) throw new Error('找不到音频轨音量滑杆');
gain.value = '0.6';
gain.dispatchEvent(new Event('input', { bubbles: true }));
gain.dispatchEvent(new Event('change', { bubbles: true }));
const eq = document.querySelector('input[aria-label="主旋律低频EQ"]');
if (!eq) throw new Error('找不到主旋律低频 EQ');
eq.value = '-3';
eq.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
return {
  audioGain: project.mix.tracks['audio-1'].gain,
  melodyEqLow: project.mix.tracks.melody.eq.low,
  mixEventCount: evs.filter(e => e.name === 'track_mix_changed').length,
  hasMeter: !!document.querySelector('.project-mix-meter-fill[data-track="audio-1"]')
};
""")
        if not (abs(audio_mix["audioGain"] - 0.6) < 1e-6 and audio_mix["melodyEqLow"] == -3
                and audio_mix["mixEventCount"] >= 2 and audio_mix["hasMeter"]):
            raise AssertionError("调音台参数异常: %r" % (audio_mix,))
        click_text("混音诊断", ".project-mix button")
        diagnosis = wait_for_event(sync, "mix_diagnosis_run", 60,
                                   extra_check="return !!document.querySelector('.mix-diagnosis');")
        dout = diagnosis["output"]
        if not (isinstance(dout.get("metrics"), dict) and "peakDb" in dout["metrics"]
                and isinstance(dout.get("issues"), list)
                and "峰值" in dout.get("summary", "")
                and dout.get("audioClipsRendered") == 1):
            raise AssertionError("混音诊断结果异常: %r" % (diagnosis,))
        # 混音诊断候选项（点击才应用，不自动修改）
        mix_suggestion = sync("""
const box = document.querySelector('.mix-diagnosis-suggestions');
if (!box) throw new Error('缺少混音诊断候选项区域');
const btn = Array.from(box.querySelectorAll('button')).find(b => b.textContent.includes('贝斯音量'));
if (!btn) throw new Error('缺少贝斯音量候选按钮');
btn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'track_mix_changed' && e.input && e.input.source === 'mix_diagnosis_suggestion').slice(-1)[0] || null;
return {
  bassGain: project ? project.mix.tracks.bass.gain : null,
  suggestionEvent: ev ? { input: ev.input, output: ev.output } : null,
  stillDiagnosisVisible: !!document.querySelector('.mix-diagnosis')
};
""")
        if not (mix_suggestion["bassGain"] is not None and mix_suggestion["bassGain"] < 1
                and mix_suggestion["suggestionEvent"]
                and mix_suggestion["suggestionEvent"]["input"].get("source") == "mix_diagnosis_suggestion"
                and mix_suggestion["stillDiagnosisVisible"]):
            raise AssertionError("混音诊断候选项应用异常: %r" % (mix_suggestion,))
        results["mix_stage"] = {
            "audioGain": audio_mix["audioGain"],
            "melodyEqLow": audio_mix["melodyEqLow"],
            "diagnosisSummary": dout["summary"],
            "suggestionApplied": mix_suggestion
        }
        print("  ✓ 混音：调音台参数 + 混音诊断 + 手动应用候选项")

        # ------------------------------------------------------------
        # 7. 母带：参数 → 响度检查 → 成品 WAV
        # ------------------------------------------------------------
        mastering = sync("""
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
const enabled = document.querySelector('input[aria-label="母带总线开关"]');
if (!enabled) throw new Error('找不到母带总线开关');
enabled.checked = true;
fire(enabled, 'change');
const target = document.querySelector('input[aria-label="目标响度"]');
if (!target) throw new Error('找不到目标响度');
target.value = '-16';
fire(target, 'input');
fire(target, 'change');
const limiter = document.querySelector('input[aria-label="限制器阈值"]');
if (!limiter) throw new Error('找不到限制器阈值');
limiter.value = '-1.5';
fire(limiter, 'input');
fire(limiter, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
return {
  mastering: project.mastering,
  masteringEvents: evs.filter(e => e.name === 'mastering_changed').length
};
""")
        if not (mastering["mastering"]["enabled"] is True
                and mastering["mastering"]["targetLufs"] == -16
                and mastering["mastering"]["limiter"]["threshold"] == -1.5
                and mastering["masteringEvents"] >= 2):
            raise AssertionError("母带参数设置异常: %r" % (mastering,))
        click_text("检查响度与母带", ".project-mastering button")
        loudness = wait_for_event(sync, "loudness_checked", 60,
                                  extra_check="return !!document.querySelector('.mastering-report');")
        lout = loudness["output"]
        if not (isinstance(lout.get("metrics"), dict)
                and isinstance(lout["metrics"].get("integratedLufs"), (int, float))
                and lout.get("target", {}).get("targetLufs") == -16
                and loudness["input"].get("mastering", {}).get("enabled") is True):
            raise AssertionError("响度检查异常: %r" % (loudness,))
        click_text("导出成品 WAV", ".project-mastering button")
        final_wav = wait_for_event(sync, "project_final_wav_exported", 60)
        fout = final_wav["output"]
        if not (fout.get("bytes", 0) > 44 and fout.get("fileName", "").endswith(".wav")
                and "final-master" in fout.get("fileName", "")
                and isinstance(fout.get("loudness", {}).get("integratedLufs"), (int, float))
                and fout.get("audioClipsRendered") == 1
                and final_wav["input"].get("mastering", {}).get("enabled") is True):
            raise AssertionError("成品 WAV 导出异常: %r" % (final_wav,))
        results["mastering_stage"] = {
            "targetLufs": mastering["mastering"]["targetLufs"],
            "loudnessSummary": lout["summary"],
            "finalWav": {
                "fileName": fout["fileName"],
                "bytes": fout["bytes"],
                "lufs": fout["loudness"]["integratedLufs"],
                "audioClipsRendered": fout["audioClipsRendered"]
            }
        }
        print("  ✓ 母带：参数 → 响度检查 → 成品 WAV")

        # ------------------------------------------------------------
        # 8. DAW 交接包（MIDI + 分轨 + 工程说明 JSON）
        # ------------------------------------------------------------
        click_text("导出 DAW 交接包", ".project-mastering button")
        daw = wait_for_event(sync, "daw_package_exported", 90)
        dout = daw["output"]
        if not (dout.get("midiFileName", "").endswith(".mid") and dout.get("midiBytes", 0) > 0
                and dout.get("notesFileName", "").endswith(".json") and dout.get("notesBytes", 0) > 100
                and dout.get("stemCount", 0) >= 1 and len(dout.get("stems", [])) == dout["stemCount"]
                and dout.get("summary", {}).get("audioTracks") == 1
                and dout.get("summary", {}).get("synthTracks") == 1
                and any(st.get("trackId") == "synth-1" and st.get("peakBefore", 0) > 0 for st in dout.get("stems", []))
                and dout.get("packageFileName", "").endswith(".zip")
                and dout.get("packageBytes", 0) > 10000
                and len(dout.get("packageEntries", [])) == dout.get("stemCount", 0) + 2
                and daw["input"].get("mastering", {}).get("enabled") is True):
            raise AssertionError("DAW 交接包异常: %r" % (daw,))
        results["daw_handoff"] = dout["summary"]
        print("  ✓ DAW 交接包：MIDI + 分轨 + 说明 JSON")

        # ------------------------------------------------------------
        # 9. 个人中心：数据导出 + 事件可追溯校验
        # ------------------------------------------------------------
        click_text("个人中心", ".demo-nav-btn")
        time.sleep(0.4)
        export_btn = sync("""
const b = Array.from(document.querySelectorAll('.privacy-card button')).find(x => x.textContent.trim() === '导出全部本地数据');
if (!b) throw new Error('找不到“导出全部本地数据”');
b.click();
return true;
""")
        time.sleep(0.3)
        summary = storage_state(sync, """
const exported = lastEvent('user_data_exported');
const keyEvents = [
  'planner_text_committed', 'route_generated', 'route_confirmed', 'lesson_opened',
  'project_created', 'project_key_changed', 'project_tempo_changed', 'note_added', 'progression_applied', 'lyrics_edited',
  'lyric_check_run', 'vocal_check_run', 'project_drums_changed',
  'section_instruments_changed', 'track_mix_changed', 'audio_track_imported',
  'audio_track_edited', 'timeline_playhead_moved', 'synth_track_added', 'synth_track_edited', 'mix_diagnosis_run', 'mastering_changed',
  'loudness_checked', 'project_final_wav_exported', 'daw_package_exported',
  'user_data_exported'
];
const missing = keyEvents.filter(name => !counts[name]);
return {
  missing: missing,
  eventCount: evs.length,
  allSeqSession: evs.every(e => typeof e.seq === 'number' && !!e.sessionId),
  allInputOutput: evs.filter(e => e.name.indexOf('project_') === 0 || e.name.indexOf('audio_track_') === 0 || e.name.indexOf('mix_') === 0 || e.name.indexOf('mastering_') === 0 || e.name === 'loudness_checked' || e.name === 'daw_package_exported' || e.name === 'user_data_exported' || e.name === 'lyrics_edited' || e.name === 'lyric_check_run' || e.name === 'vocal_check_run' || e.name === 'track_mix_changed' || e.name === 'section_instruments_changed').every(e => e.input !== undefined || e.output !== undefined),
  exported: exported ? { input: exported.input, output: exported.output } : null,
  envelope: envelope,
  errors: window.__e2eErrors || [],
  hasProjectLyrics: !!(project && project.lyrics && project.lyrics.lines && project.lyrics.lines.length === 1),
  hasAudioTrack: !!(project && project.audioTracks && project.audioTracks.length === 1),
  masteringEnabled: !!(project && project.mastering && project.mastering.enabled)
};
""")
        if summary["missing"]:
            raise AssertionError("关键流程事件缺失: %r" % (summary["missing"],))
        if not (summary["allSeqSession"] and summary["allInputOutput"] and summary["exported"]
                and summary["envelope"]["schemaVersion"] and summary["envelope"]["hasState"]
                and summary["hasProjectLyrics"] and summary["hasAudioTrack"] and summary["masteringEnabled"]):
            raise AssertionError("过程记录/数据导出校验失败: %r" % (summary,))
        if summary["errors"]:
            raise AssertionError("页面出现 JS 错误: %r" % (summary["errors"],))
        results["traceability"] = {
            "eventCount": summary["eventCount"],
            "allSeqSession": summary["allSeqSession"],
            "allInputOutput": summary["allInputOutput"],
            "envelopeOk": summary["envelope"]["schemaVersion"] and summary["envelope"]["hasState"],
            "exportedFileName": summary["exported"]["output"].get("fileName") if summary["exported"] else "",
            "jsErrors": summary["errors"]
        }
        print("  ✓ 个人中心数据导出 / 事件可追溯 / 无 JS 错误")
        return results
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
        print("E2E 核心用户旅程：灵感捕获 → 学习路线 → 8 小节实验室 → 母带/DAW 交接")
        results = run_journey(base_url)
        print("PASS: E2E core journey")
        print(json.dumps(results, ensure_ascii=False, indent=2))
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
