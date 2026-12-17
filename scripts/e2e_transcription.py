#!/usr/bin/env python3
"""
扒谱复刻练习 E2E（真实 UI）：

- 路线规划页上传原声 → 本地分析 → “把这段原声放进音轨实验室并开始扒谱”
- 复用学习页音轨实验室：原声作为独立原声轨（不混入用户自定义音轨），不出现 AI 选项/候选确认面板
- 循环听原声 → 添加内置软音源/导入复刻音轨 → 只听我的复刻 → 原声与复刻一起听
- 校验事件 transcription_practice_played、原声轨/自定义音轨分离、刷新恢复与 0 JS 错误

用法：python3 scripts/e2e_transcription.py [--base-url http://127.0.0.1:5183]
"""

import argparse
import json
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
        click_text("从这里开始", ".demo-nav-btn")
        time.sleep(0.2)
        click_text("说出你的想法", ".mode-card")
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

        # 2. 勾选授权确认后上传 → 本地分析完成
        sync("""
const cb = document.querySelector('.upload-rights-consent');
if (!cb) throw new Error('找不到上传授权确认勾选框');
cb.checked = true;
cb.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.2)
        upload_file(".planner-audio-file-input", audio_file)
        deadline = time.time() + 30
        while time.time() < deadline:
            if sync("return !!document.querySelector('.audio-report');"):
                break
            time.sleep(0.3)
        if not sync("return !!document.querySelector('.audio-report');"):
            raise AssertionError("授权确认后音频分析未出现")

        analysis_ui = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
return {
  hasBridge: !!document.querySelector('.transcription-practice-bridge'),
  hasSend: !!document.querySelector('.transcription-practice-send'),
  hasOldGenerate: !!document.querySelector('.transcription-generate-btn'),
  hasGuided: !!document.querySelector('.guided-bar-card'),
  hasDraft: !!(p.transcriptionDraft),
  reportText: (document.querySelector('.audio-report') || {}).textContent || '',
  reportHasModelSection: !!document.querySelector('.audio-model-section'),
  reportHasMelodySection: !!document.querySelector('.audio-notes'),
  melodyCount: p.audioAnalysis && p.audioAnalysis.melody ? p.audioAnalysis.melody.noteCount : 0,
  modelNotes: p.audioAnalysis && p.audioAnalysis.modelTranscription ? p.audioAnalysis.modelTranscription.noteCount : 0,
  errors: window.__errors || []
};
""")
        if not (not analysis_ui["hasBridge"] and not analysis_ui["hasSend"]
                and not analysis_ui["hasOldGenerate"] and not analysis_ui["hasGuided"] and not analysis_ui["hasDraft"]
                and "复音音符识别" not in analysis_ui["reportText"]
                and "单音旋律提取" not in analysis_ui["reportText"]
                and "和弦估计" not in analysis_ui["reportText"]
                and not analysis_ui["reportHasModelSection"] and not analysis_ui["reportHasMelodySection"]
                and analysis_ui["melodyCount"] == 0 and analysis_ui["modelNotes"] == 0
                and not analysis_ui["errors"]):
            raise AssertionError("未规划路线前不应出现扒谱入口，且分析面板不应输出 AI 扒谱: %r" % (analysis_ui,))

        # 3. 先完成学习路线规划并开始第一课 → 原声自动带入音轨实验室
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
  && !!(project && project.referenceAudio && project.referenceAudio.blobKey && project.referenceAudio.id === 'reference-audio')
  && !!document.querySelector('#view-learn .reference-audio-timeline .audio-clip-wave');
"""):
                break
            time.sleep(0.3)
        practice0 = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const project = st.projects ? st.projects[Object.keys(st.projects)[0]] : null;
const panel = document.querySelector('.transcription-practice');
const evs = st.events || [];
const importEv = evs.filter(e => e.name === 'audio_track_imported' && e.input && e.input.context === 'planner_audio').slice(-1)[0] || null;
return {
  view: st.view,
  audioTracks: project ? project.audioTracks.map(t => ({ id: t.id, name: t.name, source: t.source })) : [],
  referenceAudio: project && project.referenceAudio ? {
    id: project.referenceAudio.id, name: project.referenceAudio.name,
    fileName: project.referenceAudio.fileName, blobKey: project.referenceAudio.blobKey
  } : null,
  refId: panel ? panel.getAttribute('data-reference-track-id') : '',
  refName: panel ? panel.getAttribute('data-reference-name') : '',
  trackCount: panel ? panel.getAttribute('data-track-count') : '',
  listened: panel ? panel.getAttribute('data-listened-reference') : '',
  attemptMaterial: panel ? panel.getAttribute('data-attempt-material') : '',
  hasWaveLane: !!document.querySelector('.reference-audio-timeline .audio-clip-wave'),
  laneLabel: (document.querySelector('.reference-audio-timeline .audio-clip-label') || {}).textContent || '',
  hasRefSelect: !!document.querySelector('.transcription-practice-reference-select'),
  hasAudioRow: !!document.querySelector('#view-learn .audio-track-row'),
  refBeforeCustom: (() => {
    const lab = document.querySelector('.project-audio-tracks');
    const refBox = lab ? lab.querySelector('.transcription-practice') : null;
    const customHead = lab ? Array.from(lab.querySelectorAll('h4')).find(h => h.textContent.includes('我的自定义音轨')) : null;
    return !!(refBox && customHead && (refBox.compareDocumentPosition(customHead) & Node.DOCUMENT_POSITION_FOLLOWING));
  })(),
  refVisible: (() => {
    const box = document.querySelector('.transcription-practice');
    const lane = document.querySelector('.reference-audio-timeline');
    const wave = document.querySelector('.reference-audio-timeline .audio-clip-wave');
    return !!(box && lane && wave && getComputedStyle(box).display !== 'none' && lane.offsetParent !== null);
  })(),
  refPlayheadCount: document.querySelectorAll('.transcription-practice .timeline-playhead').length,
  refAlignedWithBelow: (() => {
    const topRuler = document.querySelector('.reference-audio-ruler');
    const refLane = document.querySelector('.reference-audio-timeline');
    const bottomRuler = document.querySelector('.audio-timeline-board .audio-timeline-ruler');
    if (!topRuler || !refLane || !bottomRuler) return false;
    const a = topRuler.getBoundingClientRect();
    const b = refLane.getBoundingClientRect();
    const c = bottomRuler.getBoundingClientRect();
    return Math.abs(a.left - c.left) <= 1.5 && Math.abs(a.width - c.width) <= 1.5 &&
      Math.abs(b.left - c.left) <= 1.5 && Math.abs(b.width - c.width) <= 1.5;
  })(),
  barsRemoved: !document.querySelector('.project-bars, .project-bars-details'),
  longTextHidden: Array.from(document.querySelectorAll('#view-learn .explain-note, #view-learn .learn-why, #view-learn .learn-intent'))
    .every(n => getComputedStyle(n).display === 'none'),
  hasOldGuided: !!document.querySelector('.guided-bar-card'),
  importEvent: importEv ? { input: importEv.input, output: importEv.output } : null,
  errors: window.__errors || []
};
""")
        if not (practice0["view"] == "learn" and len(practice0["audioTracks"]) == 0
                and practice0["referenceAudio"]
                and practice0["referenceAudio"]["name"] == "demo-4536251.wav"
                and practice0["referenceAudio"]["fileName"] == "demo-4536251.wav"
                and practice0["referenceAudio"]["blobKey"]
                and practice0["refId"] == practice0["referenceAudio"]["id"] == "reference-audio"
                and practice0["refName"] == "demo-4536251.wav"
                and practice0["trackCount"] == "0" and practice0["listened"] == "false"
                and practice0["hasWaveLane"] and "demo-4536251.wav" in practice0["laneLabel"]
                and not practice0["hasRefSelect"]
                and not practice0["hasAudioRow"]
                and practice0["refBeforeCustom"] and practice0["refVisible"]
                and practice0["refPlayheadCount"] >= 2 and practice0["refAlignedWithBelow"]
                and practice0["barsRemoved"] and practice0["longTextHidden"]
                and practice0["importEvent"] and practice0["importEvent"]["input"].get("context") == "planner_audio"
                and practice0["importEvent"]["output"].get("referenceAudioId") == "reference-audio"
                and not practice0["hasOldGuided"] and not practice0["errors"]):
            raise AssertionError("原声未正确成为独立原声轨/自定义音轨区应为空: %r" % (practice0,))

        # 3.5 刷新页面后原声仍从 IndexedDB 恢复为学习页音轨，且音轨实验室始终可见
        sync("location.reload(); return true;")
        time.sleep(1.5)
        deadline = time.time() + 15
        while time.time() < deadline:
            if sync("return !!document.querySelector('#view-learn .reference-audio-timeline .audio-clip-wave');"):
                break
            time.sleep(0.3)
        reloaded = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const lab = document.querySelector('#view-learn .project-audio-tracks');
const row = document.querySelector('#view-learn .audio-track-row');
return {
  view: st.view,
  audioTracks: project ? project.audioTracks.map(t => ({ name: t.name, blobKey: t.blobKey })) : [],
  referenceAudio: project && project.referenceAudio ? { id: project.referenceAudio.id, name: project.referenceAudio.name, blobKey: project.referenceAudio.blobKey } : null,
  labVisible: !!lab && !lab.classList.contains('focus-suppressed'),
  rowCount: document.querySelectorAll('#view-learn .audio-track-row').length,
  laneLabel: (document.querySelector('#view-learn .reference-audio-timeline .audio-clip-label') || {}).textContent || '',
  errors: window.__errors || []
};
""")
        if not (reloaded["view"] == "learn" and len(reloaded["audioTracks"]) == 0
                and reloaded["referenceAudio"] and reloaded["referenceAudio"]["id"] == "reference-audio"
                and reloaded["referenceAudio"]["name"] == "demo-4536251.wav"
                and reloaded["referenceAudio"]["blobKey"]
                and reloaded["labVisible"] and reloaded["rowCount"] == 0
                and "demo-4536251.wav" in reloaded["laneLabel"]
                and not reloaded["errors"]):
            raise AssertionError("刷新后学习页原声轨未恢复/音轨实验室未默认显示: %r" % (reloaded,))

        # 4. 只循环听原声（隔离播放）
        sync("document.querySelector('.transcription-practice-listen-reference').click(); return true;")
        time.sleep(0.4)
        listen_ref = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const panel = document.querySelector('.transcription-practice');
const evs = st.events || [];
const ev = evs.filter(e => e.name === 'transcription_practice_played').slice(-1)[0] || null;
return {
  listened: panel ? panel.getAttribute('data-listened-reference') : '',
  mode: panel ? panel.getAttribute('data-active-mode') : '',
  event: ev ? { input: ev.input, output: ev.output } : null,
  errors: window.__errors || []
};
""")
        if not (listen_ref["listened"] == "true" and listen_ref["mode"] == "reference"
                and listen_ref["event"] and listen_ref["event"]["input"].get("mode") == "reference"
                and listen_ref["event"]["input"].get("projectId")
                and not listen_ref["errors"]):
            raise AssertionError("循环听原声事件/状态异常: %r" % (listen_ref,))

        # 5. 使用已有音源复刻：添加内置软音源轨 + 导入一条复刻音频轨
        sync("""
const addBlock = document.querySelector('.soft-synth-add-block');
if (!addBlock) throw new Error('找不到软音源添加区');
const btn = Array.from(document.querySelectorAll('.soft-synth-add-block button')).find(b => b.textContent.trim() === '＋ 电钢分解');
if (!btn) throw new Error('找不到软音源预设 电钢分解');
btn.click();
return true;
""")
        time.sleep(0.4)
        sync("document.querySelector('.transcription-practice-listen-attempt').click(); return true;")
        time.sleep(0.4)
        attempt1 = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const project = st.projects ? st.projects[Object.keys(st.projects)[0]] : null;
const panel = document.querySelector('.transcription-practice');
const ev = (st.events || []).filter(e => e.name === 'transcription_practice_played').slice(-1)[0] || null;
return {
  synthTracks: project ? project.synthTracks.length : 0,
  mode: panel ? panel.getAttribute('data-active-mode') : '',
  compared: panel ? panel.getAttribute('data-compared') : '',
  event: ev ? { input: ev.input, output: ev.output } : null,
  errors: window.__errors || []
};
""")
        if not (attempt1["synthTracks"] == 1 and attempt1["mode"] == "attempt" and attempt1["compared"] == "true"
                and attempt1["event"] and attempt1["event"]["input"].get("mode") == "attempt"
                and attempt1["event"]["output"].get("synthTracks") == 1
                and attempt1["event"]["output"].get("attemptAudioTracks") == 0
                and not attempt1["errors"]):
            raise AssertionError("只听我的复刻异常: %r" % (attempt1,))

        # 6. 再导入一条复刻音频轨 → 原声与复刻一起听（非参考音频轨计入复刻素材）
        upload_file(".project-audio-file-input", audio_file)
        deadline = time.time() + 25
        while time.time() < deadline:
            if sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const p = keys.length ? st.projects[keys[0]] : null;
return !!(p && p.audioTracks && p.audioTracks.length >= 1);
"""):
                break
            time.sleep(0.3)
        sync("document.querySelector('.transcription-practice-listen-both').click(); return true;")
        time.sleep(0.4)
        both = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const panel = document.querySelector('.transcription-practice');
const ev = (st.events || []).filter(e => e.name === 'transcription_practice_played').slice(-1)[0] || null;
return {
  audioTracks: project ? project.audioTracks.length : 0,
  trackCount: panel ? panel.getAttribute('data-track-count') : '',
  mode: panel ? panel.getAttribute('data-active-mode') : '',
  event: ev ? { input: ev.input, output: ev.output } : null,
  errors: window.__errors || []
};
""")
        if not (both["audioTracks"] == 1 and both["trackCount"] == "1" and both["mode"] == "both"
                and both["event"] and both["event"]["input"].get("mode") == "both"
                and both["event"]["output"].get("attemptAudioTracks") == 1
                and both["event"]["output"].get("synthTracks") == 1
                and not both["errors"]):
            raise AssertionError("原声与复刻一起听异常: %r" % (both,))

        # 停止播放并确认无 JS 错误
        sync("document.querySelector('.transcription-practice-stop').click(); return true;")
        time.sleep(0.2)
        final = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
return {
  practiceEvents: (st.events || []).filter(e => e.name === 'transcription_practice_played').length,
  hasGuided: !!document.querySelector('.guided-bar-card'),
  errors: window.__errors || []
};
""")
        if not (final["practiceEvents"] >= 3 and not final["hasGuided"] and not final["errors"]):
            raise AssertionError("扒谱复刻练习收尾异常: %r" % (final,))

        print("PASS: transcription practice E2E")
        print(json.dumps({
            "plannerAnalysis": {"bridgeRemoved": True, "melodyCount": analysis_ui["melodyCount"]},
            "practice": {
                "reference": practice0["referenceAudio"],
                "listenReference": listen_ref["event"]["input"],
                "listenAttempt": attempt1["event"]["output"],
                "listenBoth": both["event"]["output"],
                "practiceEvents": final["practiceEvents"]
            },
            "errors": final["errors"]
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
