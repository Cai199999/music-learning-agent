#!/usr/bin/env python3
"""
AI 辅助扒谱（Phase 1 本地 DSP 草稿）端到端测试：

- 打开 demo.html?demo=audio&llm=off，等待示例音频完成本地分析
- 点击“生成 8 小节扒谱草稿” → 校验逐小节草稿、置信度/问题摘要与事件
- 点击“采用到 8 小节工程” → 校验工程 tempo/key/chords/melody 与草稿一致、
  自动保留“采用扒谱草稿前”版本快照、事件可追溯、无 JS 错误

用法：python3 scripts/e2e_transcription.py [--base-url http://127.0.0.1:5183] [--server-cmd]
"""

import argparse
import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from e2e_smoke import ROOT, create_session, free_port, http_ok, wd  # noqa: E402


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

        def click_text(text, selector="button"):
            sync("""
const nodes = Array.from(document.querySelectorAll(%s));
const b = nodes.find(x => x.textContent.trim().includes(%s));
if (!b) throw new Error('找不到: ' + %s);
b.click();
return true;
""" % (json.dumps(selector), json.dumps(text), json.dumps(text)))

        def upload_file(selector, path):
            res = wd(wd_base, "POST", "/element", {"using": "css selector", "value": selector})
            value = res.get("value") or {}
            element_id = value.get("element-6066-11e4-a52e-4f735466cecf") or value.get("ELEMENT")
            if not element_id:
                raise AssertionError("找不到文件输入: %s" % selector)
            wd(wd_base, "POST", "/element/%s/value" % element_id, {"text": str(path), "value": list(str(path))})

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.5)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        # 1. 未勾选版权/授权确认时，上传应被阻止并记录 consent_blocked
        click_text("AI 路线规划", ".demo-nav-btn")
        time.sleep(0.2)
        click_text("我想表达一件事", ".mode-card")
        time.sleep(0.3)
        audio_file = str(ROOT / "prototype" / "samples" / "demo-4536251.wav")
        upload_file(".planner-audio-file-input", audio_file)
        time.sleep(0.6)
        blocked = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const evs = st.events || [];
return {
  hasAnalysis: !!p.audioAnalysis,
  consentGranted: !!(st.consents && st.consents.audio_rights && st.consents.audio_rights.granted),
  blockedEvent: !!evs.filter(e => e.name === 'consent_blocked').slice(-1)[0],
  checkbox: !!document.querySelector('.upload-rights-consent')
};
""")
        if not (blocked["checkbox"] and not blocked["hasAnalysis"] and not blocked["consentGranted"] and blocked["blockedEvent"]):
            raise AssertionError("未勾选授权确认时上传未被阻止: %r" % (blocked,))

        # 2. 勾选授权确认后再次上传 → 本地分析完成
        sync("""
const cb = document.querySelector('.upload-rights-consent');
if (!cb) throw new Error('找不到上传授权确认勾选框');
cb.checked = true;
cb.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.2)
        consent_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'consent_changed' && e.input && e.input.scope === 'audio_rights').slice(-1)[0] || null;
return {
  record: st.consents ? st.consents.audio_rights : null,
  event: ev ? { input: ev.input, output: ev.output } : null
};
""")
        if not (consent_state["record"] and consent_state["record"]["granted"] is True
                and consent_state["record"]["policyVersion"] and consent_state["event"]):
            raise AssertionError("音频授权确认记录异常: %r" % (consent_state,))
        upload_file(".planner-audio-file-input", audio_file)
        deadline = time.time() + 25
        while time.time() < deadline:
            if sync("return !!document.querySelector('.audio-report');"):
                break
            time.sleep(0.3)
        if not sync("return !!document.querySelector('.audio-report');"):
            raise AssertionError("授权确认后音频分析未完成")
        if not sync("return !!document.querySelector('.transcription-panel button');"):
            raise AssertionError("缺少 AI 辅助扒谱入口")

        try:
            with urllib.request.urlopen(base_url + "/api/audio/health", timeout=5) as resp:
                model_health = json.loads(resp.read().decode("utf-8"))
        except Exception:
            model_health = {"available": False}
        model_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const evs = st.events || [];
const mt = (p.audioAnalysis && p.audioAnalysis.modelTranscription) || null;
const ev = evs.filter(e => e.name === 'audio_model_analyzed').slice(-1)[0] || null;
return {
  modelTranscription: mt ? {
    engine: mt.engine, model: mt.model, noteCount: mt.noteCount,
    notesLength: mt.notes.length,
    sample: mt.notes.slice(0, 8),
    beatTracking: mt.beatTracking ? {
      engine: mt.beatTracking.engine, bpm: mt.beatTracking.bpm,
      confidence: mt.beatTracking.confidence,
      beatCount: mt.beatTracking.beatCount, downbeatCount: mt.beatTracking.downbeatCount,
      timeSignature: mt.beatTracking.timeSignature
    } : null
  } : null,
  event: ev ? { input: ev.input, output: {
    noteCount: ev.output.noteCount, notesLength: (ev.output.notes || []).length,
    beatTracking: ev.output.beatTracking || null
  } } : null,
  statusText: (document.querySelector('.audio-model-status') || {}).textContent || ''
};
""")
        if model_health.get("available"):
            mt = model_state["modelTranscription"]
            bt = mt["beatTracking"] if mt else None
            if not (mt and mt["engine"] == "basic-pitch-onnx-v1" and mt["noteCount"] > 0
                    and mt["notesLength"] == mt["noteCount"]
                    and model_state["event"]
                    and model_state["event"]["output"]["noteCount"] == mt["noteCount"]
                    and "Basic Pitch" in model_state["statusText"]
                    and bt and bt["engine"] == "numpy-beat-dp-v1"
                    and bt["bpm"] is not None and 40 <= bt["bpm"] <= 200
                    and bt["beatCount"] > 0 and bt["timeSignature"] == "4/4"
                    and model_state["event"]["output"]["beatTracking"]
                    and model_state["event"]["output"]["beatTracking"]["bpm"] == bt["bpm"]):
                raise AssertionError("本机音频模型/节拍结果或事件异常: %r / %r" % (model_state, model_health))
        else:
            if model_state["modelTranscription"] is not None:
                raise AssertionError("音频模型不可用时不应出现 modelTranscription: %r" % (model_state,))
            if "未连接" not in model_state["statusText"]:
                raise AssertionError("音频模型不可用时缺少回退状态提示: %r" % (model_state,))

        # 3. 模型训练授权：独立可选项，默认关闭；勾选后写独立 consent 记录
        training_before = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return { granted: !!(st.consents && st.consents.training_use && st.consents.training_use.granted),
  checkboxExists: !!document.querySelector('.training-consent-checkbox'),
  checked: !!(document.querySelector('.training-consent-checkbox') && document.querySelector('.training-consent-checkbox').checked) };
""")
        if not (training_before["checkboxExists"] and training_before["granted"] is False and training_before["checked"] is False):
            raise AssertionError("模型训练授权应默认关闭: %r" % (training_before,))
        sync("""
const cb = document.querySelector('.training-consent-checkbox');
cb.checked = true;
cb.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.2)
        training_after = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'consent_changed' && e.input && e.input.scope === 'training_use').slice(-1)[0] || null;
return {
  record: st.consents ? st.consents.training_use : null,
  audioRightsStillGranted: !!(st.consents && st.consents.audio_rights && st.consents.audio_rights.granted),
  event: ev ? { input: ev.input, output: ev.output } : null
};
""")
        if not (training_after["record"] and training_after["record"]["granted"] is True
                and training_after["event"] and training_after["audioRightsStillGranted"]):
            raise AssertionError("模型训练授权记录异常: %r" % (training_after,))

        gen_click = sync("""
const btn = Array.from(document.querySelectorAll('.transcription-panel button'))
  .find(b => b.textContent.trim() === '生成 8 小节扒谱草稿');
if (!btn) throw new Error('找不到“生成 8 小节扒谱草稿”');
btn.click();
return true;
""")
        time.sleep(0.4)
        draft_state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const draft = p.transcriptionDraft || null;
const evs = st.events || [];
const gen = evs.filter(e => e.name === 'transcription_generated').slice(-1)[0] || null;
return {
  draft: draft ? {
    engine: draft.engine, bars: draft.bars, bpm: draft.bpm, key: draft.key,
    melodySource: draft.melodySource, melodyEngine: draft.melodyEngine, polyphonicNoteCount: draft.polyphonicNoteCount,
    chords: draft.chords.map(c => ({ bar: c.bar, label: c.label, confidence: c.confidence, source: c.source })),
    melody: draft.melody,
    lowConfidenceBars: draft.lowConfidenceBars,
    issues: draft.issues.map(i => i.code),
    summary: draft.summary
  } : null,
  event: gen ? { input: gen.input, output: gen.output } : null,
  barsRendered: document.querySelectorAll('.transcription-bar').length,
  hasAudition: !!Array.from(document.querySelectorAll('.transcription-panel button')).find(b => b.textContent.trim() === '试听扒谱草稿'),
  hasAdopt: !!Array.from(document.querySelectorAll('.transcription-panel button')).find(b => b.textContent.trim() === '采用到 8 小节工程'),
  panelText: (document.querySelector('.transcription-panel') || {}).textContent || ''
};
""")
        draft = draft_state["draft"]
        if not draft or not draft_state["event"]:
            raise AssertionError("未生成扒谱草稿或事件: %r" % (draft_state,))
        if draft_state["event"]["output"].get("trainingConsentGranted") is not True:
            raise AssertionError("扒谱生成事件未记录训练授权状态: %r" % (draft_state["event"],))
        if not (draft["bars"] == 8 and len(draft["chords"]) == 8 and draft_state["barsRendered"] == 8
                and draft_state["hasAudition"] and draft_state["hasAdopt"]
                and draft["bpm"]["value"] >= 30 and draft["bpm"]["value"] <= 240
                and draft["key"]["projectKey"]):
            raise AssertionError("扒谱草稿结构异常: %r" % (draft_state,))
        if not (draft["summary"] in draft_state["panelText"] and "AI 辅助扒谱" in draft_state["panelText"]):
            raise AssertionError("扒谱面板未展示草稿摘要")
        mt = model_state["modelTranscription"]
        if mt and mt["noteCount"] > 0:
            if not (draft["melodySource"] == "model" and draft["melodyEngine"] == mt["engine"]
                    and draft["polyphonicNoteCount"] == mt["noteCount"]):
                raise AssertionError("音频模型可用时草稿应使用模型顶线旋律: %r / %r" % (draft, mt))
        elif draft["melodySource"] != "dsp":
            raise AssertionError("无模型音符时草稿应回退 DSP 旋律: %r" % (draft,))
        if mt and mt["beatTracking"]:
            if draft["bpm"].get("provider") not in ("dsp", "model_beat"):
                raise AssertionError("模型节拍可用时草稿速度来源异常: %r" % (draft["bpm"],))
        elif draft["bpm"].get("provider") != "dsp":
            raise AssertionError("无模型节拍且 DSP 有 BPM 时应使用 DSP: %r" % (draft["bpm"],))

        override_state = sync("""
const inp = document.querySelector('.transcription-tempo-override');
if (!inp) throw new Error('找不到手动速度输入框');
inp.value = '96';
inp.dispatchEvent(new Event('input', { bubbles: true }));
inp.dispatchEvent(new Event('change', { bubbles: true }));
const btn = Array.from(document.querySelectorAll('.transcription-panel button'))
  .find(b => b.textContent.trim() === '按此速度重新生成');
if (!btn) throw new Error('找不到“按此速度重新生成”');
btn.click();
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const d = p.transcriptionDraft || null;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'transcription_tempo_override').slice(-1)[0] || null;
return {
  draft: d ? {
    engine: d.engine, bars: d.bars, bpm: d.bpm, key: d.key, grid: d.grid,
    melodySource: d.melodySource, melodyEngine: d.melodyEngine, polyphonicNoteCount: d.polyphonicNoteCount,
    chords: d.chords.map(c => ({ bar: c.bar, label: c.label, confidence: c.confidence, source: c.source })),
    melody: d.melody, lowConfidenceBars: d.lowConfidenceBars,
    issues: d.issues.map(i => i.code), summary: d.summary
  } : null,
  event: ev ? { input: ev.input, output: ev.output } : null
};
""")
        override_draft = override_state["draft"]
        override_ev = override_state["event"]
        if not (override_draft and override_ev
                and override_draft["bpm"]["value"] == 96
                and override_draft["bpm"]["source"] == "manual"
                and override_draft["grid"]["tempo"] == 96
                and override_ev["input"].get("tempoOverride") == 96):
            raise AssertionError("手动速度覆盖异常: %r" % (override_state,))
        draft = override_draft

        adopt_click = sync("""
const btn = Array.from(document.querySelectorAll('.transcription-panel button'))
  .find(b => b.textContent.trim() === '采用到 8 小节工程');
if (!btn) throw new Error('找不到“采用到 8 小节工程”');
btn.click();
return true;
""")
        time.sleep(0.7)
        deadline = time.time() + 10
        while time.time() < deadline:
            if sync("return !!document.querySelector('.project-strip');"):
                break
            time.sleep(0.2)
        applied = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const projects = st.projects || {};
const keys = Object.keys(projects);
const project = keys.length ? projects[keys[0]] : null;
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'transcription_applied').slice(-1)[0] || null;
return {
  project: project ? {
    id: project.id, tempo: project.tempo, key: project.key,
    chords: project.tracks.chords.slice(),
    bass: project.tracks.bass.slice(),
    melody: project.tracks.melody,
    versions: (project.versions || []).map(v => v.note)
  } : null,
  appliedEvent: ev ? { input: ev.input, output: ev.output } : null,
  view: st.view,
  lessonId: st.activeLessonId,
  hasLearnProject: !!document.querySelector('#view-learn .project-strip'),
  errors: window.__errors || []
};
""")
        project = applied["project"]
        if not project or not applied["appliedEvent"]:
            raise AssertionError("采用扒谱草稿失败: %r" % (applied,))
        expected_chords = [c["label"] for c in draft["chords"]]
        if not (applied["view"] == "learn" and applied["hasLearnProject"]
                and project["tempo"] == draft["bpm"]["value"]
                and project["key"] == draft["key"]["projectKey"]
                and project["chords"] == expected_chords
                and len(project["melody"]) == len(draft["melody"])
                and "采用扒谱草稿前" in project["versions"]
                and applied["appliedEvent"]["output"].get("changed") is True):
            raise AssertionError("采用扒谱草稿后的工程状态异常: %r" % (applied,))
        if applied["errors"]:
            raise AssertionError("页面出现 JS 错误: %r" % (applied["errors"],))
        print("PASS: AI transcription E2E")
        print(json.dumps({
            "consent": {
                "audioRights": consent_state["record"],
                "trainingUse": training_after["record"]
            },
            "audioModel": {
                "health": {"available": bool(model_health.get("available")), "engine": model_health.get("engine", "")},
                "noteCount": (model_state["modelTranscription"] or {}).get("noteCount", 0),
                "beatTracking": (model_state["modelTranscription"] or {}).get("beatTracking"),
                "event": bool(model_state["event"]),
                "draftMelodySource": draft.get("melodySource"),
                "draftMelodyEngine": draft.get("melodyEngine"),
                "draftBpm": draft.get("bpm")
            },
            "draftSummary": draft["summary"],
            "draftIssues": draft["issues"],
            "lowConfidenceBars": draft["lowConfidenceBars"],
            "tempoOverride": {"value": draft["bpm"]["value"], "source": draft["bpm"]["source"], "event": override_ev["input"]},
            "appliedProject": {
                "tempo": project["tempo"],
                "key": project["key"],
                "chords": project["chords"],
                "melodyCount": len(project["melody"]),
                "versions": project["versions"],
                "lessonId": applied["lessonId"]
            },
            "event": applied["appliedEvent"]["output"]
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
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )
            deadline = time.time() + 8
            while time.time() < deadline and not http_ok(base_url + "/demo.html"):
                time.sleep(0.2)
            if not http_ok(base_url + "/demo.html"):
                print("FAIL: 自动启动静态服务失败")
                return 1
        return run(base_url)
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()


if __name__ == "__main__":
    sys.exit(main())
