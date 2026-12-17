#!/usr/bin/env python3
"""
路线规划页“录音 → 本地分析 → 把原声放进音轨实验室开始扒谱复刻”端到端验证（Mock MediaRecorder）

说明：无头浏览器通常没有真实麦克风设备，本脚本把 MediaRecorder/getUserMedia 替换为
返回平台示例 WAV 的 mock，仅验证页面录音交互、授权门控、录音 blob 写入分析链路；
真实麦克风仍需用户在浏览器中授权麦克风后进行（不是本脚本覆盖范围）。

用法：python3 scripts/e2e_planner_recording.py [--base-url http://127.0.0.1:5183]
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

        def click_text(text, selector="button"):
            sync("""
const nodes = Array.from(document.querySelectorAll(%s));
const b = nodes.find(x => x.textContent.trim().includes(%s));
if (!b) throw new Error('找不到: ' + %s);
b.click();
return true;
""" % (json.dumps(selector), json.dumps(text), json.dumps(text)))

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.5)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")
        click_text("从这里开始", ".demo-nav-btn")
        time.sleep(0.2)
        click_text("说出你的想法", ".mode-card")
        time.sleep(0.3)

        # 准备 mock 麦克风与示例 WAV 字节（不访问真实硬件）
        sync("""
window.__mockWavReady = fetch('/samples/demo-monophonic-melody.wav')
  .then(r => r.arrayBuffer())
  .then(buf => { window.__mockWavBuf = new Uint8Array(buf); return true; });
return true;
""")
        deadline = time.time() + 10
        while time.time() < deadline:
            if sync("return !!window.__mockWavBuf;"):
                break
            time.sleep(0.1)
        if not sync("return !!window.__mockWavBuf;"):
            raise AssertionError("无法加载示例 WAV 用于 mock 录音")
        sync("""
window.__mockMedia = { called: false, started: false, stopped: false };
try {
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    configurable: true,
    value: function () {
      window.__mockMedia.called = true;
      return Promise.resolve({
        getTracks: function () { return [{ stop: function () { window.__mockMedia.stopped = true; } }]; }
      });
    }
  });
} catch (err) {
  navigator.mediaDevices.getUserMedia = function () {
    window.__mockMedia.called = true;
    return Promise.resolve({ getTracks: function () { return [{ stop: function () { window.__mockMedia.stopped = true; } }]; } });
  };
}
class MockMediaRecorder {
  constructor(stream) {
    this.stream = stream;
    this.state = 'inactive';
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
      this.ondataavailable({ data: new Blob([window.__mockWavBuf], { type: 'audio/wav' }) });
    }
    if (typeof this.onstop === 'function') this.onstop();
  }
}
window.MediaRecorder = MockMediaRecorder;
return true;
""")

        # 1. 未勾选授权确认时点击录音应被阻止，且不访问麦克风
        click_text("开始录音", ".upload-actions button")
        time.sleep(0.3)
        blocked = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const evs = st.events || [];
return {
  consentBlocked: !!evs.filter(e => e.name === 'consent_blocked' && e.input && e.input.action === 'planner_recording').slice(-1)[0],
  micCalled: !!(window.__mockMedia && window.__mockMedia.called),
  hasAnalysis: !!(st.planner && st.planner.audioAnalysis)
};
""")
        if not (blocked["consentBlocked"] and not blocked["micCalled"] and not blocked["hasAnalysis"]):
            raise AssertionError("未授权时录音未被阻止: %r" % (blocked,))

        # 2. 勾选授权确认 → 录音 → 停止 → 自动进入分析与扒谱
        sync("""
const cb = document.querySelector('.upload-rights-consent');
if (!cb) throw new Error('找不到授权勾选框');
cb.checked = true;
cb.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.2)
        click_text("开始录音", ".upload-actions button")
        deadline = time.time() + 5
        while time.time() < deadline:
            if sync("return !!(window.__mockMedia && window.__mockMedia.started) && !!Array.from(document.querySelectorAll('.upload-actions button')).find(b => b.textContent.trim() === '停止录音');"):
                break
            time.sleep(0.1)
        if not sync("return !!(window.__mockMedia && window.__mockMedia.started);"):
            raise AssertionError("点击开始录音后未调用媒体录音")
        click_text("停止录音", ".upload-actions button")
        deadline = time.time() + 30
        while time.time() < deadline:
            state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
return {
  hasReport: !!document.querySelector('.audio-report'),
  recordingName: p.recordingName || '',
  fileName: p.fileName || '',
  analyzing: !!p.audioAnalyzing,
  error: p.audioError || '',
  stopped: !!(window.__mockMedia && window.__mockMedia.stopped)
};
""")
            if state["hasReport"] or state["error"]:
                break
            time.sleep(0.3)
        if not state["hasReport"] or state["error"]:
            raise AssertionError("录音停止后未完成本地分析: %r" % (state,))
        if not (state["recordingName"].startswith("录音 ") and state["fileName"] == "" and state["stopped"]):
            raise AssertionError("录音名称/流释放异常: %r" % (state,))

        # 录音原声：未规划路线时不出现在扒谱入口；完成规划开始第一课后自动带入音轨实验室
        analysis_ui = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const a = p.audioAnalysis || {};
return {
  recordingName: p.recordingName,
  analysis: {
    durationSec: a.features ? a.features.durationSec : 0,
    key: a.features && a.features.key ? a.features.key.label : '',
    melodyCount: a.melody ? a.melody.noteCount : 0,
    modelNotes: a.modelTranscription ? a.modelTranscription.noteCount : 0
  },
  hasBridge: !!document.querySelector('.transcription-practice-bridge'),
  hasOldGenerate: !!document.querySelector('.transcription-generate-btn'),
  hasOldGuided: !!document.querySelector('.guided-bar-card'),
  hasDraft: !!(p.transcriptionDraft),
  errors: window.__errors || []
};
""")
        if not (not analysis_ui["hasBridge"] and not analysis_ui["hasOldGenerate"]
                and not analysis_ui["hasOldGuided"] and not analysis_ui["hasDraft"]
                and analysis_ui["analysis"]["durationSec"] > 0 and not analysis_ui["errors"]):
            raise AssertionError("录音分析/未规划前界面异常: %r" % (analysis_ui,))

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
return !!document.querySelector('#view-learn .transcription-practice') && !!document.querySelector('.project-audio-tracks')
  && !!(project && project.referenceAudio && project.referenceAudio.blobKey)
  && !!document.querySelector('.reference-audio-timeline .audio-clip-wave');
"""):
                break
            time.sleep(0.3)
        result = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const panel = document.querySelector('.transcription-practice');
const evs = st.events || [];
const importEv = evs.filter(e => e.name === 'audio_track_imported' && e.input && e.input.context === 'planner_audio').slice(-1)[0] || null;
return {
  recordingName: st.planner ? st.planner.recordingName : '',
  view: st.view,
  audioTracks: project ? project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source })) : [],
  referenceAudio: project && project.referenceAudio ? { id: project.referenceAudio.id, name: project.referenceAudio.name, source: project.referenceAudio.source, blobKey: project.referenceAudio.blobKey } : null,
  refId: panel ? panel.getAttribute('data-reference-track-id') : '',
  trackCount: panel ? panel.getAttribute('data-track-count') : '',
  hasPanel: !!panel,
  hasAudioRow: !!document.querySelector('#view-learn .audio-track-row'),
  importEvent: importEv ? { input: importEv.input, output: importEv.output } : null,
  events: {
    recordStarted: evs.filter(e => e.name === 'audio_track_record_started').length,
    modelAnalyzed: evs.filter(e => e.name === 'audio_model_analyzed').length
  },
  errors: window.__errors || []
};
""")
        if not (result["view"] == "learn" and result["hasPanel"] and len(result["audioTracks"]) == 0
                and result["referenceAudio"] and result["referenceAudio"]["id"] == "reference-audio"
                and result["referenceAudio"]["blobKey"] and result["referenceAudio"]["name"]
                and result["refId"] == result["referenceAudio"]["id"]
                and result["trackCount"] == "0" and not result["hasAudioRow"]
                and result["importEvent"] and result["importEvent"]["input"].get("context") == "planner_audio"
                and not result["errors"]):
            raise AssertionError("录音原声进入音轨实验室异常: %r" % (result,))
        print("PASS: planner recording E2E (mock MediaRecorder)")
        print(json.dumps(result, ensure_ascii=False, indent=2))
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
