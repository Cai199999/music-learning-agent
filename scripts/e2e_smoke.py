#!/usr/bin/env python3
"""
Firefox 无头 E2E 冒烟测试（标准库 + geckodriver，无需 selenium）

用法：
  python3 scripts/e2e_smoke.py                 # 需要本地服务已在运行
  python3 scripts/e2e_smoke.py --base-url http://127.0.0.1:5183
  python3 scripts/e2e_smoke.py --server-cmd    # 自动启动/停止本项目的静态服务（端口 5183）

覆盖主路径：
  打开 demo?demo=audio → 清空本地状态 → 等待示例音频分析
  → 生成音频路线 → 开始第一课 → 校验工程预填
  → 展开编辑器 / 套用常见进行 → 检查工程与点式微理论
  → 个人中心评估卡 / 展示作品卡（不含过程记录 UI）→ 导出事件结构校验
"""

import argparse
import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def http_ok(url, timeout=2):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return resp.status == 200
    except Exception:
        return False


def wd(base, method, path, body=None, timeout=60):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        base + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as err:
        body = err.read().decode(errors="replace")
        raise RuntimeError("WebDriver HTTP %s: %s" % (err.code, body[:500]))


def create_session(geckodriver, port):
    proc = subprocess.Popen(
        [geckodriver, "--port", str(port)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    wd_base = "http://127.0.0.1:%d" % port
    deadline = time.time() + 15
    last_err = None
    while time.time() < deadline:
        try:
            result = wd(
                wd_base,
                "POST",
                "/session",
                {
                    "capabilities": {
                        "alwaysMatch": {"moz:firefoxOptions": {"args": ["-headless"]}}
                    }
                },
                timeout=30,
            )
            sid = result["value"]["sessionId"]
            return proc, wd_base + "/session/" + sid
        except Exception as err:  # geckodriver 可能还没启动完
            last_err = err
            time.sleep(0.4)
    proc.terminate()
    raise RuntimeError("无法创建 WebDriver 会话: %s" % last_err)


def run_checks(base_url):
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
                raise AssertionError("找不到文件输入元素: %s (%r)" % (selector, res))
            wd(wd_base, "POST", "/element/%s/value" % element_id, {"text": str(path), "value": list(str(path))})

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?demo=audio&llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(2.0)
        # 等待示例音频分析完成（.audio-report 出现）
        deadline = time.time() + 15
        while time.time() < deadline:
            ready = sync("return !!document.querySelector('.audio-report');")
            if ready:
                break
            time.sleep(0.3)
        if not sync("return !!document.querySelector('.audio-report');"):
            raise AssertionError("示例音频分析未完成")
        if not sync("return !!Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('导出分析报告 JSON'));"):
            raise AssertionError("音频分析报告导出按钮缺失")
        sync("window.__e2eErrors=[]; window.addEventListener('error', function(e){ window.__e2eErrors.push(e.message); });")

        # 1. 音频分析 → 路线 → 第一课 → 工程预填
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '用音频分析生成学习计划');
if (!b) throw new Error('找不到“用音频分析生成学习计划”');
b.click();
""")
        time.sleep(0.4)
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '生成学习计划');
if (!b) throw new Error('找不到“生成学习计划”');
b.click();
""")
        time.sleep(0.4)
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '开始第一课');
if (!b) throw new Error('找不到“开始第一课”');
b.click();
""")
        time.sleep(0.8)
        project = sync("""
const strip = document.querySelector('.project-strip');
if (!strip) throw new Error('工程条未渲染');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const p = keys.length ? st.projects[keys[0]] : null;
return {
  title: strip.querySelector('h3') ? strip.querySelector('h3').textContent : '',
  meta: Array.from(strip.querySelectorAll('.project-meta span')).map(s => s.textContent),
  dots: p ? p.tracks.melody.length : -1,
  chords: p ? p.tracks.chords.slice() : [],
  hasBarsGrid: !!document.querySelector('.project-bars, .project-bars-details')
};
""")
        if "8 小节" not in project["meta"]:
            raise AssertionError("工程预填缺少 8 小节: %r" % (project,))
        if project["dots"] != 0:
            raise AssertionError("AI 扒谱已关闭，音频工程不应预填旋律音: %r" % (project,))
        if project["chords"] != ["Am", "F", "Dm", "Em", "Am", "F", "Dm", "Em"]:
            raise AssertionError("音频工程应使用默认和弦骨架而非 AI 扒谱和弦排列: %r" % (project["chords"],))
        if project["hasBarsGrid"]:
            raise AssertionError("8 小节格子组件已删除，不应再渲染: %r" % (project,))
        results["project_prefill"] = project
        if not sync("return !!Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '▶ 听原曲');"):
            raise AssertionError("课程页缺少“听原曲”按钮")

        # 2. 编辑旋律 + 套用常见进行
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '编辑旋律');
if (!b) throw new Error('找不到“编辑旋律”');
b.click();
""")
        time.sleep(0.4)
        editor = sync("""
const ed = document.querySelector('.bar-editor');
if (!ed) throw new Error('编辑器未展开');
const sel = ed.querySelector('.bar-progression select');
sel.value = '1645';
sel.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const p = keys.length ? st.projects[keys[0]] : null;
return {
  chords: p ? p.tracks.chords.slice() : [],
  bass: p ? p.tracks.bass.slice() : [],
  toast: document.getElementById('toast').textContent
};
""")
        if editor["chords"][:4] != ["C", "Am", "F", "G"]:
            raise AssertionError("常见进行模板未生效: %r" % (editor,))
        results["progression_template"] = editor

        # 2.5 自定义乐段 / 乐器音色 / 鼓组
        arrangement_setup = sync("""
if (!document.querySelector('.project-arrange')) throw new Error('缺少乐段与配器区域');
const nameInput = document.querySelector('.project-sections .project-section-name');
if (!nameInput) throw new Error('缺少乐段名称输入');
nameInput.value = '主歌';
nameInput.dispatchEvent(new Event('change', { bubbles: true }));
const selects = document.querySelectorAll('.project-instruments select');
if (selects.length < 4) throw new Error('配器下拉项不足: ' + selects.length);
return {
  sectionNameInputs: document.querySelectorAll('.project-sections .project-section-name').length,
  instrumentSelects: selects.length
};
""")
        if arrangement_setup["sectionNameInputs"] != 2 or arrangement_setup["instrumentSelects"] < 4:
            raise AssertionError("乐段/配器区域不完整: %r" % (arrangement_setup,))

        sync("""
const selects = document.querySelectorAll('.project-instruments select');
selects[0].value = 'guitar';
selects[0].dispatchEvent(new Event('change', { bubbles: true }));
""")
        sync("""
const selects = document.querySelectorAll('.project-instruments select');
const drum = selects[selects.length - 1];
drum.value = 'basic';
drum.dispatchEvent(new Event('change', { bubbles: true }));
""")
        sync("""
const addBtn = Array.from(document.querySelectorAll('.project-sections button'))
  .find(b => b.textContent.trim() === '添加乐段');
if (!addBtn) throw new Error('找不到“添加乐段”');
addBtn.click();
""")
        arrangement = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const allSections = Array.from(document.querySelectorAll('.project-sections .project-section-name'))
  .map(i => i.value);
const events = st.events || [];
const names = {};
events.forEach(e => { names[e.name] = true; });
return {
  sections: project ? project.sections : null,
  sectionNamesUI: allSections,
  totalBars: project ? project.sections.reduce((s, x) => s + x.bars, 0) : 0,
  instruments: project ? project.instruments : null,
  drums: project ? project.tracks.drums : null,
  sectionEvent: !!names.project_section_changed,
  instrumentEvent: !!names.project_instrument_changed,
  drumEvent: !!names.project_drums_changed
};
""")
        if not (arrangement["sections"] and len(arrangement["sections"]) == 3
                and arrangement["totalBars"] == 8
                and arrangement["sections"][0]["name"] == "主歌"
                and arrangement["instruments"]["melody"] == "guitar"
                and all(d == "basic" for d in arrangement["drums"])
                and arrangement["sectionEvent"] and arrangement["instrumentEvent"] and arrangement["drumEvent"]):
            raise AssertionError("乐段/配器交互异常: %r" % (arrangement,))
        results["arrangement"] = arrangement

        # 2.6 逐小节鼓组编辑（编辑器内当前小节）
        bar_drum = sync("""
const sel = document.querySelector('.bar-editor select[aria-label$="小节鼓组节奏"]');
if (!sel) throw new Error('找不到逐小节鼓组选择');
sel.value = 'fill';
sel.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return {
  drums: project ? project.tracks.drums : null,
  bar0: project ? project.tracks.drums[0] : null
};
""")
        if not (bar_drum["bar0"] == "fill"):
            raise AssertionError("逐小节鼓组编辑异常: %r" % (bar_drum,))
        results["bar_drum"] = bar_drum

        # 2.7 自定义工程总小节数（8 → 12）
        custom_bars = sync("""
const input = document.querySelector('.project-total-bars');
if (!input) throw new Error('找不到工程总小节数输入');
input.value = '12';
input.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const ev = (st.events || []).filter(e => e.name === 'project_bars_changed').slice(-1)[0];
return {
  bars: project ? project.bars : 0,
  chords: project ? project.tracks.chords.length : 0,
  bass: project ? project.tracks.bass.length : 0,
  drums: project ? project.tracks.drums.length : 0,
  sectionBars: project ? project.sections.reduce((s, x) => s + x.bars, 0) : 0,
  meta: Array.from(document.querySelectorAll('.project-meta span')).map(n => n.textContent),
  hasEvent: !!ev
};
""")
        if not (custom_bars["bars"] == 12 and custom_bars["chords"] == 12 and custom_bars["bass"] == 12
                and custom_bars["drums"] == 12 and custom_bars["sectionBars"] == 12
                and custom_bars["hasEvent"] and any("12 小节" in m for m in custom_bars["meta"])):
            raise AssertionError("自定义总小节数异常: %r" % (custom_bars,))
        results["custom_bars"] = custom_bars

        # 2.8 乐段复制（12 → 16 小节）与试听/循环按钮存在
        duplicated = sync("""
const firstRow = document.querySelector('.project-section-row');
if (!firstRow) throw new Error('找不到乐段行');
const buttons = Array.from(firstRow.querySelectorAll('button')).map(b => b.textContent.trim());
const copyBtn = Array.from(firstRow.querySelectorAll('button')).find(b => b.textContent.trim() === '复制');
if (!copyBtn) throw new Error('找不到“复制”乐段按钮');
copyBtn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const ev = (st.events || []).filter(e => e.name === 'section_duplicated').slice(-1)[0];
return {
  buttons: buttons,
  bars: project ? project.bars : 0,
  sections: project ? project.sections.length : 0,
  lastSection: project ? project.sections[project.sections.length - 1] : null,
  chords: project ? project.tracks.chords.length : 0,
  melodyCount: project ? project.tracks.melody.length : 0,
  hasEvent: !!ev
};
""")
        if not (all(b in duplicated["buttons"] for b in ["试听", "循环", "复制", "上移", "下移"])
                and duplicated["bars"] == 16 and duplicated["chords"] == 16
                and duplicated["lastSection"]["name"].endswith("副本")
                and duplicated["lastSection"]["startBar"] == 12
                and duplicated["lastSection"]["bars"] == 4
                and duplicated["hasEvent"]):
            raise AssertionError("乐段复制异常: %r" % (duplicated,))
        results["section_duplicate"] = duplicated

        # 2.9 Phase A：歌词轨与词曲检查
        phase_a_lyrics = sync("""
const strip = () => document.querySelector('.project-strip');
if (!strip().querySelector('.project-lyrics')) throw new Error('缺少歌词与词曲对位区域');
const addBtn = Array.from(strip().querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '添加歌词句');
if (!addBtn) throw new Error('找不到“添加歌词句”');
addBtn.click();
const textInput = strip().querySelector('.lyric-line-text');
if (!textInput) throw new Error('添加歌词句后没有输入框');
textInput.value = '夏天的风吹过车站';
textInput.dispatchEvent(new Event('change', { bubbles: true }));
const checkBtn = Array.from(strip().querySelectorAll('.project-lyrics button')).find(b => b.textContent.trim() === '检查词曲');
if (!checkBtn) throw new Error('找不到“检查词曲”');
checkBtn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
const names = {};
evs.forEach(e => { names[e.name] = (names[e.name] || 0) + 1; });
return {
  lyrics: project ? project.lyrics : null,
  lyricsSummary: document.querySelector('.lyric-check-summary') ? document.querySelector('.lyric-check-summary').textContent : '',
  vocalSummary: document.querySelector('.vocal-check-box') ? document.querySelector('.vocal-check-box').textContent : '',
  editedEvent: names.lyrics_edited || 0,
  lyricCheckEvent: names.lyric_check_run || 0,
  vocalCheckEvent: names.vocal_check_run || 0
};
""")
        if not (phase_a_lyrics["lyrics"] and len(phase_a_lyrics["lyrics"]["lines"]) == 1
                and phase_a_lyrics["lyrics"]["lines"][0]["text"] == "夏天的风吹过车站"
                and phase_a_lyrics["lyrics"]["lines"][0]["startBar"] == 0
                and phase_a_lyrics["editedEvent"] >= 1
                and phase_a_lyrics["lyricCheckEvent"] >= 1
                and phase_a_lyrics["vocalCheckEvent"] >= 1
                and "歌词" in phase_a_lyrics["lyricsSummary"]
                and "人声可唱性" in phase_a_lyrics["vocalSummary"]):
            raise AssertionError("歌词轨/词曲检查异常: %r" % (phase_a_lyrics,))
        results["phase_a_lyrics"] = phase_a_lyrics

        # 2.10 Phase A：乐段配器开关 + 轨道基础参数
        phase_a_mix = sync("""
const firstRow = document.querySelector('.project-section-row');
if (!firstRow) throw new Error('找不到乐段行');
const toggles = Array.from(firstRow.querySelectorAll('.project-section-track-toggle input'));
const baseTracks = ['主旋律', '和弦', '贝斯', '鼓组'];
if (toggles.length !== 4) throw new Error('乐段轨道开关数量不是 4: ' + toggles.length);
if (baseTracks.some(name => !toggles.some(cb => (cb.getAttribute('aria-label') || '').includes(name)))) throw new Error('乐段基础乐器开关缺失');
const drumsToggle = toggles.find(cb => (cb.getAttribute('aria-label') || '').includes('鼓组'));
if (!drumsToggle) throw new Error('找不到乐段鼓组开关');
if (drumsToggle.checked) drumsToggle.click();
const gainInput = document.querySelector('.project-mix-row input[aria-label="主旋律音量"]');
if (!gainInput) throw new Error('找不到主旋律音量滑杆');
gainInput.value = '0.6';
gainInput.dispatchEvent(new Event('input', { bubbles: true }));
gainInput.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
const sectionEv = evs.filter(e => e.name === 'section_instruments_changed').slice(-1)[0] || null;
const mixEv = evs.filter(e => e.name === 'track_mix_changed').slice(-1)[0] || null;
return {
  firstSectionTracks: project ? project.sections[0].tracks : null,
  melodyMix: project ? project.mix.tracks.melody : null,
  sectionEvent: sectionEv ? { input: sectionEv.input, output: sectionEv.output } : null,
  mixEvent: mixEv ? { input: mixEv.input, output: mixEv.output } : null
};
""")
        if not (phase_a_mix["firstSectionTracks"]["drums"] is False
                and abs(phase_a_mix["melodyMix"]["gain"] - 0.6) < 1e-6
                and phase_a_mix["sectionEvent"] and phase_a_mix["sectionEvent"]["input"]["track"] == "drums"
                and phase_a_mix["mixEvent"] and phase_a_mix["mixEvent"]["input"]["field"] == "gain"
                and phase_a_mix["mixEvent"]["output"]["after"]["gain"] == 0.6):
            raise AssertionError("配器开关/轨道参数异常: %r" % (phase_a_mix,))
        results["phase_a_mix"] = phase_a_mix

        # 2.11 Phase A：离线渲染导出 WAV（校验事件元数据）
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '导出 WAV');
if (!b) throw new Error('找不到“导出 WAV”');
b.click();
""")
        wav_event = None
        wav_fail = None
        deadline = time.time() + 30
        while time.time() < deadline:
            wav_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'project_wav_exported').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'project_wav_export_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""")
            if wav_state["fail"]:
                wav_fail = wav_state["fail"]
                break
            if wav_state["ok"]:
                wav_event = wav_state["ok"]
                break
            time.sleep(0.4)
        if wav_fail:
            raise AssertionError("WAV 导出失败事件: %r" % (wav_fail,))
        if not wav_event:
            raise AssertionError("WAV 导出在 30 秒内未完成")
        out = wav_event["output"]
        if not (out["bytes"] > 44 and out["durationSec"] > 0 and out["sampleRate"] == 44100
                and out["channels"] == 2 and out["fileName"].endswith(".wav")
                and out["peakAfter"] <= 0.98 + 1e-4
                and wav_event["input"]["mix"]["tracks"]["melody"]["gain"] == 0.6
                and wav_event["input"]["barTracks"][0]["drums"] is False):
            raise AssertionError("WAV 导出事件元数据异常: %r" % (wav_event,))
        results["phase_a_wav"] = wav_event

        # 2.12 Phase B：音频轨导入（本地 IndexedDB）与编辑
        if not sync("return !!document.querySelector('.project-audio-tracks')"):
            raise AssertionError("缺少录音/导入音频轨区域")
        stems_btn = sync("return !!Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '导出分轨')")
        if not stems_btn:
            raise AssertionError("缺少“导出分轨”按钮")
        ref_only = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return {
  hasReference: !!(project && project.referenceAudio && project.referenceAudio.blobKey),
  audioTrackCount: project && project.audioTracks ? project.audioTracks.length : -1,
  audioRowCount: document.querySelectorAll('.audio-track-row').length
};
""")
        if not (ref_only["hasReference"] and ref_only["audioTrackCount"] == 0 and ref_only["audioRowCount"] == 0):
            raise AssertionError("原声轨不应混入下方自定义音轨的时间轴: %r" % (ref_only,))
        upload_file(".project-audio-file-input", str(ROOT / "prototype" / "assets" / "audio" / "interval-major-third.wav"))
        imported = None
        import_fail = None
        deadline = time.time() + 20
        while time.time() < deadline:
            state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'audio_track_imported').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'audio_track_import_failed').slice(-1)[0] || null;
return {
  audioTracks: project ? project.audioTracks : null,
  mixTrack: project && project.mix && project.mix.tracks ? project.mix.tracks['audio-1'] || null : null,
  ok: ok ? { input: ok.input, output: ok.output } : null,
  fail: fail ? { input: fail.input, output: fail.output } : null
};
""")
            if state["fail"]:
                import_fail = state["fail"]
                break
            if state["ok"] and state["audioTracks"] and len(state["audioTracks"]) >= 1:
                imported = state
                break
            time.sleep(0.3)
        if import_fail:
            raise AssertionError("音频导入失败事件: %r" % (import_fail,))
        if not imported:
            raise AssertionError("音频导入在 20 秒内未完成")
        track = imported["audioTracks"][0]
        if not (track["id"] == "audio-1" and track["name"] == "interval-major-third"
                and track["kind"] == "instrument" and track["source"] == "import"
                and track["blobKey"].startswith("import-") and track["durationSec"] > 0
                and imported["mixTrack"] is not None
                and imported["ok"]["output"]["persisted"] is True
                and imported["ok"]["output"]["audioTrackCount"] == 1):
            raise AssertionError("音频导入结果异常: %r" % (imported,))
        results["phase_b_import"] = imported

        # 2.13 Phase B：音频轨裁剪/对齐 + 调音台 EQ/压缩/发送/音频轨音量
        phase_b_mix = sync("""
function q(sel) { const n = document.querySelector(sel); if (!n) throw new Error('找不到 ' + sel); return n; }
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
let start = q('.audio-track-row input[aria-label$="起始小节"]');
start.value = '2';
fire(start, 'change');
let fade = q('.audio-track-row input[aria-label$="淡入"]');
fade.value = '0.2';
fire(fade, 'change');
const audioGain = q('.project-mix-row[data-track="audio-1"] input[aria-label$="音量"]');
audioGain.value = '0.5';
fire(audioGain, 'input');
fire(audioGain, 'change');
const eqLow = q('input[aria-label="主旋律低频EQ"]');
eqLow.value = '-3';
fire(eqLow, 'change');
const comp = q('input[aria-label="主旋律压缩开关"]');
comp.checked = true;
fire(comp, 'change');
const delaySend = q('input[aria-label="主旋律延迟发送"]');
delaySend.value = '0.1';
fire(delaySend, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
const names = {};
evs.forEach(e => { names[e.name] = (names[e.name] || 0) + 1; });
return {
  track: project ? project.audioTracks[0] : null,
  mix: project ? project.mix : null,
  editedEvents: names.audio_track_edited || 0,
  mixEvents: names.track_mix_changed || 0,
  hasAudioRow: !!document.querySelector('.audio-track-row'),
  hasMeter: !!document.querySelector('.project-mix-meter-fill[data-track="audio-1"]'),
  mixRowCount: document.querySelectorAll('.project-mix-row').length
};
""")
        if not (phase_b_mix["track"]["startBar"] == 1
                and abs(phase_b_mix["track"]["fadeInSec"] - 0.2) < 1e-6
                and phase_b_mix["mix"]["tracks"]["audio-1"]["gain"] == 0.5
                and phase_b_mix["mix"]["tracks"]["melody"]["eq"]["low"] == -3
                and phase_b_mix["mix"]["tracks"]["melody"]["comp"]["enabled"] is True
                and phase_b_mix["mix"]["tracks"]["melody"]["delaySend"] == 0.1
                and phase_b_mix["editedEvents"] >= 2
                and phase_b_mix["mixEvents"] >= 4
                and phase_b_mix["hasAudioRow"] and phase_b_mix["hasMeter"] and phase_b_mix["mixRowCount"] >= 5):
            raise AssertionError("音频轨编辑/调音台参数异常: %r" % (phase_b_mix,))
        results["phase_b_mix"] = phase_b_mix

        # 2.14 Phase B：带音频轨的混音 WAV 导出（确认音频片段实际进入离线渲染）
        sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '导出 WAV');
if (!b) throw new Error('找不到“导出 WAV”');
b.click();
""")
        wav_event = None
        wav_fail = None
        deadline = time.time() + 45
        while time.time() < deadline:
            wav_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'project_wav_exported' && e.input && e.input.audioTrackCount === 1 && e.input.mix && e.input.mix.tracks && e.input.mix.tracks['audio-1'] && e.input.mix.tracks['audio-1'].gain === 0.5).slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'project_wav_export_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""")
            if wav_state["fail"]:
                wav_fail = wav_state["fail"]
                break
            if wav_state["ok"]:
                wav_event = wav_state["ok"]
                break
            time.sleep(0.4)
        if wav_fail:
            raise AssertionError("带音频轨 WAV 导出失败: %r" % (wav_fail,))
        if not wav_event:
            raise AssertionError("带音频轨 WAV 导出超时")
        out = wav_event["output"]
        if not (out["bytes"] > 44 and out["audioClipsRendered"] == 1
                and wav_event["input"]["audioTrackCount"] == 1
                and wav_event["input"]["mix"]["tracks"]["audio-1"]["gain"] == 0.5
                and wav_event["input"]["mix"]["tracks"]["melody"]["eq"]["low"] == -3):
            raise AssertionError("带音频轨 WAV 导出元数据异常: %r" % (wav_event,))
        results["phase_b_wav"] = wav_event

        # 2.15 Phase B：混音诊断
        sync("""
const b = Array.from(document.querySelectorAll('.project-mix button')).find(x => x.textContent.trim() === '混音诊断');
if (!b) throw new Error('找不到“混音诊断”');
b.click();
""")
        diagnosis = None
        diagnosis_fail = None
        deadline = time.time() + 60
        while time.time() < deadline:
            diag_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'mix_diagnosis_run').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'mix_diagnosis_failed').slice(-1)[0] || null;
return {
  ok: ok ? { input: ok.input, output: ok.output } : null,
  fail: fail ? { input: fail.input, output: fail.output } : null,
  hasBox: !!document.querySelector('.mix-diagnosis')
};
""")
            if diag_state["fail"]:
                diagnosis_fail = diag_state["fail"]
                break
            if diag_state["ok"]:
                diagnosis = diag_state
                break
            time.sleep(0.5)
        if diagnosis_fail:
            raise AssertionError("混音诊断失败: %r" % (diagnosis_fail,))
        if not diagnosis:
            raise AssertionError("混音诊断在 60 秒内未完成")
        dout = diagnosis["ok"]["output"]
        if not (diagnosis["hasBox"]
                and isinstance(dout["metrics"], dict) and "peakDb" in dout["metrics"]
                and isinstance(dout["issues"], list)
                and "峰值" in dout["summary"]
                and dout["audioClipsRendered"] == 1
                and diagnosis["ok"]["input"]["audioTrackCount"] == 1):
            raise AssertionError("混音诊断结果异常: %r" % (diagnosis,))
        results["phase_b_diagnosis"] = diagnosis

        # 2.16 Phase C：母带面板参数与参考/外部音频本地分析
        mastering_params = sync("""
function q(sel) { const n = document.querySelector(sel); if (!n) throw new Error('找不到 ' + sel); return n; }
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
if (!document.querySelector('.project-mastering')) throw new Error('缺少母带面板');
const enabled = q('input[aria-label="母带总线开关"]');
enabled.checked = true;
fire(enabled, 'change');
const target = q('input[aria-label="目标响度"]');
target.value = '-16';
fire(target, 'input');
fire(target, 'change');
const limiterThreshold = q('input[aria-label="限制器阈值"]');
limiterThreshold.value = '-2';
fire(limiterThreshold, 'input');
fire(limiterThreshold, 'change');
const comp = q('input[aria-label="母带压缩开关"]');
comp.checked = true;
fire(comp, 'change');
const eqLow = q('input[aria-label="母带低频EQ"]');
eqLow.value = '1';
fire(eqLow, 'input');
fire(eqLow, 'change');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const events = (st.events || []).filter(e => e.name === 'mastering_changed');
return {
  mastering: project ? project.mastering : null,
  changeEvents: events.length,
  hasReferenceBtn: !!Array.from(document.querySelectorAll('.project-mastering button')).find(b => b.textContent.trim() === '载入参考音频'),
  hasExternalBtn: !!Array.from(document.querySelectorAll('.project-mastering button')).find(b => b.textContent.trim() === '分析外部成品音频'),
  hasDawBtn: !!Array.from(document.querySelectorAll('.project-mastering button')).find(b => b.textContent.trim() === '导出 DAW 交接包')
};
""")
        if not (mastering_params["mastering"]["enabled"] is True
                and mastering_params["mastering"]["targetLufs"] == -16
                and mastering_params["mastering"]["limiter"]["threshold"] == -2
                and mastering_params["mastering"]["comp"]["enabled"] is True
                and mastering_params["mastering"]["eq"]["low"] == 1
                and mastering_params["changeEvents"] >= 4
                and mastering_params["hasReferenceBtn"] and mastering_params["hasExternalBtn"] and mastering_params["hasDawBtn"]):
            raise AssertionError("母带参数交互异常: %r" % (mastering_params,))
        results["phase_c_mastering"] = mastering_params

        # 2.17 载入参考音频（本地分析）+ 外部成品音频分析
        upload_file(".mastering-reference-input", str(ROOT / "prototype" / "assets" / "audio" / "interval-major-third.wav"))
        reference_event = None
        deadline = time.time() + 20
        while time.time() < deadline:
            ref_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'reference_audio_loaded').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'reference_audio_load_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null, hasInfo: !!document.querySelector('.mastering-reference-info') };
""")
            if ref_state["fail"]:
                raise AssertionError("参考音频载入失败: %r" % (ref_state["fail"],))
            if ref_state["ok"]:
                reference_event = ref_state
                break
            time.sleep(0.3)
        if not reference_event:
            raise AssertionError("参考音频载入超时")
        if not (reference_event["hasInfo"]
                and isinstance(reference_event["ok"]["output"]["integratedLufs"], (int, float))
                and reference_event["ok"]["output"]["integratedLufs"] > -60
                and reference_event["ok"]["output"]["persisted"] is False):
            raise AssertionError("参考音频载入结果异常: %r" % (reference_event,))
        results["phase_c_reference"] = reference_event

        upload_file(".external-audio-input", str(ROOT / "prototype" / "assets" / "audio" / "interval-major-third.wav"))
        external_event = None
        deadline = time.time() + 25
        while time.time() < deadline:
            ext_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'external_audio_analyzed').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'external_audio_analysis_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null, hasBox: !!document.querySelector('.external-audio-report') };
""")
            if ext_state["fail"]:
                raise AssertionError("外部音频分析失败: %r" % (ext_state["fail"],))
            if ext_state["ok"]:
                external_event = ext_state
                break
            time.sleep(0.4)
        if not external_event:
            raise AssertionError("外部音频分析超时")
        eout = external_event["ok"]["output"]
        if not (external_event["hasBox"]
                and isinstance(eout["loudness"]["integratedLufs"], (int, float))
                and eout["target"]["targetLufs"] == -16
                and eout["reference"]["available"] is True
                and abs(eout["reference"]["deltaLu"]) < 0.01
                and isinstance(eout["features"]["lowEnergyRatio"], (int, float))):
            raise AssertionError("外部音频分析结果异常: %r" % (external_event,))
        results["phase_c_external"] = external_event

        # 2.18 响度检查 → 导出成品 WAV（含母带与响度报告）
        sync("""
const b = Array.from(document.querySelectorAll('.project-mastering button')).find(x => x.textContent.trim() === '检查响度与母带');
if (!b) throw new Error('找不到“检查响度与母带”');
b.click();
""")
        loudness_event = None
        deadline = time.time() + 60
        while time.time() < deadline:
            lstate = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'loudness_checked').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'loudness_check_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null, hasReport: !!document.querySelector('.mastering-report') };
""")
            if lstate["fail"]:
                raise AssertionError("响度检查失败: %r" % (lstate["fail"],))
            if lstate["ok"]:
                loudness_event = lstate
                break
            time.sleep(0.5)
        if not loudness_event:
            raise AssertionError("响度检查超时")
        lout = loudness_event["ok"]["output"]
        if not (loudness_event["hasReport"]
                and isinstance(lout["metrics"]["integratedLufs"], (int, float))
                and isinstance(lout["metrics"]["peakDb"], (int, float))
                and lout["target"]["targetLufs"] == -16
                and lout["reference"]["available"] is True
                and isinstance(lout["reference"]["deltaLu"], (int, float))
                and lout["reference"]["referenceLufs"] == reference_event["ok"]["output"]["integratedLufs"]
                and loudness_event["ok"]["input"]["mastering"]["enabled"] is True
                and lout["audioClipsRendered"] == 1):
            raise AssertionError("响度检查结果异常: %r" % (loudness_event,))
        results["phase_c_loudness"] = loudness_event

        sync("""
const b = Array.from(document.querySelectorAll('.project-mastering button')).find(x => x.textContent.trim() === '导出成品 WAV');
if (!b) throw new Error('找不到“导出成品 WAV”');
b.click();
""")
        final_event = None
        final_fail = None
        deadline = time.time() + 60
        while time.time() < deadline:
            fstate = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'project_final_wav_exported').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'project_final_wav_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""")
            if fstate["fail"]:
                final_fail = fstate["fail"]
                break
            if fstate["ok"]:
                final_event = fstate["ok"]
                break
            time.sleep(0.5)
        if final_fail:
            raise AssertionError("成品 WAV 导出失败: %r" % (final_fail,))
        if not final_event:
            raise AssertionError("成品 WAV 导出超时")
        fout = final_event["output"]
        if not (fout["bytes"] > 44 and fout["fileName"].endswith(".wav") and "final-master" in fout["fileName"]
                and isinstance(fout["loudness"]["integratedLufs"], (int, float))
                and fout["masteringReport"]["target"]["targetLufs"] == -16
                and fout["audioClipsRendered"] == 1
                and fout["peakAfter"] <= 0.98 + 1e-4
                and final_event["input"]["mastering"]["enabled"] is True
                and final_event["input"]["mastering"]["limiter"]["threshold"] == -2
                and final_event["input"]["mastering"]["eq"]["low"] == 1
                and final_event["input"]["mastering"]["comp"]["enabled"] is True):
            raise AssertionError("成品 WAV 导出元数据异常: %r" % (final_event,))
        results["phase_c_final_wav"] = final_event

        # 2.19 导出 DAW 交接包（MIDI + 分轨 + 说明 JSON）
        sync("""
const b = Array.from(document.querySelectorAll('.project-mastering button')).find(x => x.textContent.trim() === '导出 DAW 交接包');
if (!b) throw new Error('找不到“导出 DAW 交接包”');
b.click();
""")
        daw_event = None
        daw_fail = None
        deadline = time.time() + 120
        while time.time() < deadline:
            dstate = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ok = evs.filter(e => e.name === 'daw_package_exported').slice(-1)[0] || null;
const fail = evs.filter(e => e.name === 'daw_package_failed').slice(-1)[0] || null;
return { ok: ok ? { input: ok.input, output: ok.output } : null, fail: fail ? { input: fail.input, output: fail.output } : null };
""")
            if dstate["fail"]:
                daw_fail = dstate["fail"]
                break
            if dstate["ok"]:
                daw_event = dstate["ok"]
                break
            time.sleep(0.5)
        if daw_fail:
            raise AssertionError("DAW 交接包导出失败: %r" % (daw_fail,))
        if not daw_event:
            raise AssertionError("DAW 交接包导出超时")
        dout = daw_event["output"]
        if not (dout["midiFileName"].endswith(".mid") and dout["midiBytes"] > 0
                and dout["notesFileName"].endswith(".json") and dout["notesBytes"] > 100
                and dout["stemCount"] >= 1 and len(dout["stems"]) == dout["stemCount"]
                and dout["summary"]["audioTracks"] == 1
                and dout["summary"]["stems"] == dout["stemCount"]
                and daw_event["input"]["mastering"]["enabled"] is True
                and "midi" in daw_event["input"]["formats"]):
            raise AssertionError("DAW 交接包结果异常: %r" % (daw_event,))
        results["phase_c_daw"] = daw_event

        # 3. 检查工程 + 点式微理论
        check = sync("""
const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '检查工程');
if (!b) throw new Error('找不到“检查工程”');
b.click();
const card = document.querySelector('.micro-theory');
return {
  hasMicroTheory: !!card,
  microTitles: card ? Array.from(card.querySelectorAll('.micro-card h5')).map(n => n.textContent) : [],
  coach: Array.from(document.querySelectorAll('.coach-msg')).map(n => n.textContent)
};
""")
        if not check["hasMicroTheory"]:
            raise AssertionError("检查后未出现点式微理论卡")
        results["project_check"] = check

        # 4. 个人中心：评估卡 / 展示作品（过程记录 UI 已移除）
        sync("""
document.querySelectorAll('.demo-nav-btn').forEach(b => {
  if (b.textContent.trim() === '个人中心') b.click();
});
""")
        time.sleep(0.5)
        personal = sync("""
return {
  hasAssessment: !!document.querySelector('.assessment-card'),
  hasShowcase: !!document.querySelector('.showcase-card'),
  hasEventLogRemoved: !document.querySelector('.event-log-card'),
  hasPrivacy: !!document.querySelector('.privacy-card'),
  hasEarTrain: !!document.querySelector('.ear-train-section'),
  radar: !!document.querySelector('.radar-svg'),
  fourExSteps: document.querySelectorAll('.four-ex-step').length
};
""")
        if not (personal["hasAssessment"] and personal["hasShowcase"] and personal["hasEventLogRemoved"] and personal["hasPrivacy"] and personal["hasEarTrain"]):
            raise AssertionError("个人中心卡片缺失: %r" % (personal,))
        results["personal_cards"] = personal

        # 5. 自评提交 → 雷达
        self_report = sync("""
const selects = Array.from(document.querySelectorAll('.self-report-form select'));
if (!selects.length) throw new Error('自评表单未渲染');
selects.forEach((sel, i) => { sel.value = i % 2 === 0 ? '4' : '3'; });
const btn = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '提交起点自评');
if (!btn) throw new Error('找不到提交自评按钮');
btn.click();
return {hasRadar: !!document.querySelector('.radar-svg')};
""")
        if not self_report["hasRadar"]:
            raise AssertionError("提交自评后未生成雷达图")
        results["self_report"] = self_report

        # 5.5 听辨小测：抽题 → 选择答案 → 累计与 last 持久化
        ear = sync("""
const startBtn = Array.from(document.querySelectorAll('.ear-train-section button'))
  .find(b => b.textContent.trim() === '出一道听辨题');
if (!startBtn) throw new Error('找不到“出一道听辨题”');
startBtn.click();
const chip = document.querySelector('.ear-train-section .candidate-chip');
if (!chip) throw new Error('听辨题选项未渲染');
chip.click();
const summary = document.querySelector('.ear-train-section .repeat-context');
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const earState = st.assessment && st.assessment.earTest;
return {
  attempts: earState ? earState.attempts : 0,
  correct: earState ? earState.correct : 0,
  categoryKeys: earState && earState.byCategory ? Object.keys(earState.byCategory) : [],
  hasLast: !!(earState && earState.last && earState.last.questionId),
  summaryText: summary ? summary.textContent : ''
};
""")
        if not (ear["attempts"] == 1 and ear["hasLast"] and ear["categoryKeys"] and "已答 1 题" in ear["summaryText"]):
            raise AssertionError("听辨小测流程异常: %r" % (ear,))
        results["ear_test"] = ear

        # 5.5.1 清空听辨小测记录：累计/上一题/历史记录与按钮状态重置
        cleared = sync("""
window.__origConfirm = window.confirm;
window.confirm = function () { return true; };
const btn = document.querySelector('.ear-train-section .ear-train-clear');
if (!btn) throw new Error('找不到清空听辨记录按钮');
btn.click();
window.confirm = window.__origConfirm;
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const earState = st.assessment && st.assessment.earTest;
const ev = (st.events || []).filter(e => e.name === 'ear_test_cleared').slice(-1)[0] || null;
return {
  attempts: earState ? earState.attempts : -1,
  correct: earState ? earState.correct : -1,
  last: earState ? earState.last : 'bad',
  hasClearBtn: !!document.querySelector('.ear-train-clear'),
  historyEar: ((st.assessment && st.assessment.history) || []).filter(h => h && h.type === 'earTest').length,
  clearedEvent: ev ? { input: ev.input, output: ev.output } : null,
  summaryText: (document.querySelector('.ear-train-section .repeat-context') || {}).textContent || ''
};
""")
        if not (cleared["attempts"] == 0 and cleared["correct"] == 0 and cleared["last"] is None
                and not cleared["hasClearBtn"] and cleared["historyEar"] == 0
                and cleared["clearedEvent"] and cleared["clearedEvent"]["input"].get("previousAttempts") == 1
                and "累计" not in cleared["summaryText"]):
            raise AssertionError("清空听辨小测记录异常: %r" % (cleared,))
        results["ear_clear"] = cleared

        # 5.6 一键导出数据：触发 user_data_exported 事件，保留存储信封结构
        exported = sync("""
const btn = Array.from(document.querySelectorAll('.privacy-card button'))
  .find(b => b.textContent.trim() === '导出全部本地数据');
if (!btn) throw new Error('找不到“导出全部本地数据”');
btn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const ev = (st.events || []).filter(e => e.name === 'user_data_exported').slice(-1)[0] || null;
return {
  hasEvent: !!ev,
  fileName: ev && ev.output ? ev.output.fileName : '',
  eventCount: ev && ev.output ? ev.output.events : -1,
  hasInputOutput: !!(ev && ev.input && ev.output),
  envelopeOk: raw.schemaVersion === 2 && !!raw.state
};
""")
        if not (exported["hasEvent"] and exported["hasInputOutput"] and exported["envelopeOk"] and exported["fileName"].endswith(".json")):
            raise AssertionError("数据导出流程异常: %r" % (exported,))
        results["data_export"] = exported

        # 6. 事件日志结构校验
        events = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const state = raw && raw.state ? raw.state : raw;
const evs = state.events || [];
const byName = {};
evs.forEach(e => { byName[e.name] = e; });
return {
  count: evs.length,
  allSeqSession: evs.every(e => typeof e.seq === 'number' && !!e.sessionId),
  analysisEvent: byName.analysis_finished ? {
    hasInput: !!byName.analysis_finished.input,
    hasOutput: !!byName.analysis_finished.output
  } : null,
  checked: !!byName.project_checked,
  progression: !!byName.progression_applied,
  selfReport: !!byName.self_report_submitted,
  earAnswered: !!byName.ear_test_answered,
  exported: !!byName.user_data_exported,
  envelopeOk: raw.schemaVersion === 2 && !!raw.state,
  errors: window.__e2eErrors || []
};
""")
        if not events["allSeqSession"]:
            raise AssertionError("事件缺少 seq/sessionId")
        if not (events["analysisEvent"] and events["analysisEvent"]["hasInput"] and events["analysisEvent"]["hasOutput"]):
            raise AssertionError("analysis_finished 缺少 input/output: %r" % (events,))
        if not (events["checked"] and events["progression"] and events["selfReport"] and events["earAnswered"] and events["exported"] and events["envelopeOk"]):
            raise AssertionError("关键事件缺失: %r" % (events,))
        if events["errors"]:
            raise AssertionError("页面 JS 错误: %r" % (events["errors"],))
        results["events"] = events

        # 7. 课程中心教学片段库（非定制化内容已从学习中心移到课程中心）
        sync("""
document.querySelectorAll('.demo-nav-btn').forEach(b => {
  if (b.textContent.trim() === '课程中心') b.click();
});
""")
        time.sleep(0.4)
        asset_lib = sync("""
const cards = Array.from(document.querySelectorAll('.asset-card')).map(c => ({
  title: (c.querySelector('h4') || {}).textContent || '',
  meta: (c.querySelector('.asset-meta') || {}).textContent || '',
  hasPlay: !!Array.from(c.querySelectorAll('button')).find(b => b.textContent.trim() === '播放')
}));
const waltz = cards.find(c => c.title.indexOf('3/4') !== -1);
const six = cards.find(c => c.title.indexOf('6/8') !== -1);
return {
  hasAssetLibrary: !!document.querySelector('.asset-library-card'),
  assetCards: cards.length,
  hasLayerB: !!Array.from(document.querySelectorAll('.asset-group h3')).find(h => h.textContent.indexOf('Layer B') !== -1),
  hasLayerA: !!document.querySelector('.asset-details'),
  waltzOk: !!waltz && waltz.meta.indexOf('3/4 拍') !== -1 && waltz.hasPlay,
  sixEightOk: !!six && six.meta.indexOf('6/8 拍') !== -1 && six.hasPlay,
  tempoVariantCards: cards.filter(c => /慢速版|快速版|中速版/.test(c.title)).length,
  allHavePlay: cards.every(c => c.hasPlay)
};
""")
        asset_lib["centerClean"] = sync("""
return document.querySelectorAll('#view-center .asset-library-card, #view-center .demo-lesson, #view-center .demo-system, #view-center .explore-card, #view-center .starter-guide').length;
""")
        if not (asset_lib["hasAssetLibrary"] and asset_lib["hasLayerB"] and asset_lib["hasLayerA"]
                and asset_lib["assetCards"] >= 23 and asset_lib["waltzOk"] and asset_lib["sixEightOk"]
                and asset_lib["tempoVariantCards"] >= 4 and asset_lib["allHavePlay"]
                and asset_lib["centerClean"] == 0):
            raise AssertionError("教学片段库卡片缺失或学习中心仍残留非定制内容: %r" % (asset_lib,))
        results["asset_library"] = asset_lib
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
        results = run_checks(base_url)
        print("PASS: E2E smoke")
        print(json.dumps({
            "project": results["project_prefill"]["title"],
            "meta": results["project_prefill"]["meta"],
            "chords_after_1645": results["progression_template"]["chords"],
            "arrangement": results["arrangement"],
            "bar_drum": results["bar_drum"],
            "custom_bars": results["custom_bars"],
            "section_duplicate": results["section_duplicate"],
            "micro_theories": results["project_check"]["microTitles"],
            "personal": results["personal_cards"],
            "ear_test": results["ear_test"],
            "data_export": results["data_export"],
            "phase_b_mix": {
                "audioTrack": results["phase_b_import"]["audioTracks"][0],
                "mixEvents": results["phase_b_mix"]["mixEvents"],
                "wavClipsRendered": results["phase_b_wav"]["output"]["audioClipsRendered"],
                "diagnosisSummary": results["phase_b_diagnosis"]["ok"]["output"]["summary"]
            },
            "phase_c": {
                "mastering": results["phase_c_mastering"]["mastering"],
                "referenceLufs": results["phase_c_reference"]["ok"]["output"]["integratedLufs"],
                "loudnessSummary": results["phase_c_loudness"]["ok"]["output"]["summary"],
                "finalWav": {
                    "fileName": results["phase_c_final_wav"]["output"]["fileName"],
                    "lufs": results["phase_c_final_wav"]["output"]["loudness"]["integratedLufs"],
                    "peakAfter": results["phase_c_final_wav"]["output"]["peakAfter"]
                },
                "dawPackage": results["phase_c_daw"]["output"]["summary"]
            },
            "events": results["events"],
            "asset_library": results["asset_library"]
        }, ensure_ascii=False, indent=2))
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
