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

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?demo=audio&llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.5)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        deadline = time.time() + 20
        while time.time() < deadline:
            if sync("return !!document.querySelector('.audio-report');"):
                break
            time.sleep(0.3)
        if not sync("return !!document.querySelector('.audio-report');"):
            raise AssertionError("示例音频分析未完成")
        if not sync("return !!document.querySelector('.transcription-panel button');"):
            raise AssertionError("缺少 AI 辅助扒谱入口")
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
        if not (draft["bars"] == 8 and len(draft["chords"]) == 8 and draft_state["barsRendered"] == 8
                and draft_state["hasAudition"] and draft_state["hasAdopt"]
                and draft["bpm"]["value"] >= 30 and draft["bpm"]["value"] <= 240
                and draft["key"]["projectKey"]):
            raise AssertionError("扒谱草稿结构异常: %r" % (draft_state,))
        if not (draft["summary"] in draft_state["panelText"] and "AI 辅助扒谱" in draft_state["panelText"]):
            raise AssertionError("扒谱面板未展示草稿摘要")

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
            "draftSummary": draft["summary"],
            "draftIssues": draft["issues"],
            "lowConfidenceBars": draft["lowConfidenceBars"],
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
