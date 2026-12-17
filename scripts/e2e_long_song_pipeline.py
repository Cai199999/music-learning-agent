#!/usr/bin/env python3
"""
Phase 4 深化：3 分钟完整歌曲（64 小节）端到端混音/母带/导出 E2E（真实 UI）

- 从灵感文字生成路线并进入 8 小节实验室
- 写入旋律、添加软音源轨与鼓组，套用 3 分钟完整歌曲曲式（64 小节/8 乐段）
- 设置 120 BPM（64 小节 ≈ 128 秒）验证长曲离线渲染：
  · 混音诊断（mix_diagnosis_run）
  · 母带响度检查（loudness_checked）
  · 成品 WAV 导出（project_final_wav_exported，含完整时长/字节数校验）
  · DAW 交接包（daw_package_exported：MIDI + 5 条分轨 WAV + 说明 JSON 的 ZIP）
- 校验事件可追溯、0 JS 错误

用法：python3 scripts/e2e_long_song_pipeline.py [--base-url http://127.0.0.1:5183]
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
from e2e_core_journey import wait_for_event  # noqa: E402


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

        def project_state(extra=""):
            return sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
const evs = st.events || [];
""" + extra + """
return { project: project ? {
  id: project.id, bars: project.bars, tempo: project.tempo, formId: project.formId || null, formTitle: project.formTitle || null,
  sections: (project.sections || []).map(s => ({ name: s.name, bars: s.bars, startBar: s.startBar, tracks: s.tracks || {} })),
  chords: project.tracks.chords.slice(), bass: project.tracks.bass.slice(), drums: project.tracks.drums.slice(),
  melodyCount: project.tracks.melody.length,
  synthTracks: (project.synthTracks || []).map(t => ({ id: t.id, name: t.name, instrument: t.instrument, pattern: t.pattern })),
  versions: (project.versions || []).map(v => v.note)
} : null, eventCount: evs.length, eventNames: evs.map(e => e.name) };
""")

        def wait_project(predicate_js, timeout, message):
            deadline = time.time() + timeout
            while time.time() < deadline:
                st = project_state()
                if st["project"] and sync("const p = " + json.dumps(st["project"]) + "; return !!(" + predicate_js + ");"):
                    return st
                time.sleep(0.25)
            raise AssertionError("%s（最后状态: %r）" % (message, project_state()))

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(0.8)
        sync("localStorage.clear(); indexedDB.deleteDatabase('music-learning-audio-v1'); location.reload();")
        time.sleep(1.4)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        # 1. 灵感 → 路线 → 第一课（进入 8 小节实验室）
        click_text("AI 路线规划", ".demo-nav-btn")
        time.sleep(0.3)
        click_text("我想做一种音乐", ".mode-card")
        time.sleep(0.3)
        sync("""
const ta = document.querySelector('.planner-form textarea');
if (!ta) throw new Error('找不到灵感输入框');
ta.value = '想写一首从安静主歌推进到副歌的 3 分钟流行歌，温柔但有前进感';
ta.dispatchEvent(new Event('input', { bubbles: true }));
ta.dispatchEvent(new Event('change', { bubbles: true }));
const btn = Array.from(document.querySelectorAll('.planner-form button')).find(b => b.textContent.trim() === '分析我的意图');
if (!btn) throw new Error('找不到分析我的意图');
btn.click();
return true;
""")
        time.sleep(0.5)
        click_text("生成学习路线", ".planner-footer button")
        time.sleep(0.4)
        click_text("开始第一课", ".planner-footer button")
        time.sleep(0.6)
        deadline = time.time() + 8
        while time.time() < deadline:
            if sync("return !!document.querySelector('.project-form-planner');"):
                break
            time.sleep(0.2)
        if not sync("return !!document.querySelector('.project-form-planner');"):
            raise AssertionError("曲式规划器未出现在 8 小节实验室")

        # 2. 写旋律 + 添加软音源 + 设置鼓组
        click_text("编辑旋律", ".project-actions button")
        time.sleep(0.3)
        added = sync("""
const notes = [
  { bar: 0, step: 0, pitch: 60, name: 'C4' },
  { bar: 1, step: 2, pitch: 64, name: 'E4' },
  { bar: 2, step: 4, pitch: 67, name: 'G4' },
  { bar: 3, step: 6, pitch: 69, name: 'A4' }
];
let count = 0;
for (const note of notes) {
  const tabs = document.querySelectorAll('.bar-editor .bar-tab');
  if (!tabs[note.bar]) throw new Error('找不到小节标签 ' + (note.bar + 1));
  tabs[note.bar].click();
  const prefix = '第 ' + (note.bar + 1) + ' 小节 · 格 ' + (note.step + 1) + ' · ' + note.name;
  const cell = Array.from(document.querySelectorAll('.bar-editor .bar-cell'))
    .find(c => (c.getAttribute('aria-label') || '').indexOf(prefix) === 0);
  if (!cell) throw new Error('找不到音符格: ' + prefix);
  cell.click();
  count += 1;
}
return count;
""")
        time.sleep(0.3)
        sync("""
const quick = Array.from(document.querySelectorAll('.soft-synth-add-block button'))
  .find(b => b.textContent.trim().includes('弦乐铺底'));
if (!quick) throw new Error('找不到“＋ 弦乐铺底”一键软音源按钮');
quick.click();
return true;
""")
        time.sleep(0.3)
        sync("""
const drum = document.querySelector('.project-instruments select[aria-label="鼓组节奏"]');
if (!drum) throw new Error('找不到鼓组节奏下拉');
drum.value = 'basic';
drum.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""")
        time.sleep(0.3)
        setup = project_state()
        if not (added == 4 and setup["project"]["bars"] == 8 and setup["project"]["melodyCount"] == 4
                and len(setup["project"]["synthTracks"]) == 1
                and all(d == "basic" for d in setup["project"]["drums"])):
            raise AssertionError("长曲准备阶段异常: %r / added=%s" % (setup, added))

        # 3. 套用 3 分钟完整歌曲（64 小节 / 8 乐段）
        sync("document.querySelector('.project-form-btn[data-form-id=\"full-song\"]').click(); return true;")
        full = wait_project("p.bars === 64", 10, "工程未扩展到 64 小节")
        time.sleep(0.3)
        expected_sections = ["主歌 1", "预副歌", "副歌 1", "主歌 2", "副歌 2", "桥段", "副歌 3", "尾奏"]
        p = full["project"]
        if not (p["formId"] == "full-song" and p["formTitle"] == "3 分钟完整歌曲"
                and p["bars"] == 64 and len(p["sections"]) == 8
                and [s["name"] for s in p["sections"]] == expected_sections
                and sum(s["bars"] for s in p["sections"]) == 64
                and len(p["chords"]) == 64 and len(p["bass"]) == 64 and len(p["drums"]) == 64
                and p["melodyCount"] >= 16
                and any("套用曲式「3 分钟完整歌曲」前" in v for v in p["versions"])
                and len(p["synthTracks"]) == 1):
            raise AssertionError("3 分钟完整歌曲曲式应用异常: %r" % (full,))

        # 4. 设置 120 BPM：64 小节 ≈ 128 秒（仍满足完整歌曲 ≥120 秒里程碑，同时控制离线渲染耗时）
        tempo_res = sync("""
const input = document.querySelector('.project-tempo-input');
if (!input) throw new Error('找不到工程速度输入框');
input.value = '120';
input.dispatchEvent(new Event('input', { bubbles: true }));
input.dispatchEvent(new Event('change', { bubbles: true }));
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return { tempo: project ? project.tempo : null, events: (st.events || []).filter(e => e.name === 'project_tempo_changed').length };
""")
        if not (tempo_res["tempo"] == 120 and tempo_res["events"] >= 1):
            raise AssertionError("设置长曲速度异常: %r" % (tempo_res,))
        time.sleep(0.3)

        # 5. 混音诊断（64 小节离线渲染）
        click_text("混音诊断", ".project-mix button")
        mix = wait_for_event(sync, "mix_diagnosis_run", 240,
                             extra_check="return !!document.querySelector('.mix-diagnosis');",
                             fail_event="mix_diagnosis_failed")
        mout = mix["output"]
        if not (mix["input"].get("bars") == 64
                and mix["input"].get("tempo") == 120
                and isinstance(mout.get("metrics"), dict)
                and isinstance(mout.get("summary"), str) and len(mout["summary"]) > 0
                and mout.get("level") in ("ok", "info", "warn")):
            raise AssertionError("长曲混音诊断异常: %r" % (mix,))

        # 6. 母带参数 → 响度检查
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
const keys = Object.keys(st.projects || {});
const project = keys.length ? st.projects[keys[0]] : null;
return { mastering: project.mastering };
""")
        if not (mastering["mastering"]["enabled"] is True
                and mastering["mastering"]["targetLufs"] == -16
                and mastering["mastering"]["limiter"]["threshold"] == -1.5):
            raise AssertionError("长曲母带参数设置异常: %r" % (mastering,))

        click_text("检查响度与母带", ".project-mastering button")
        loudness = wait_for_event(sync, "loudness_checked", 240,
                                  extra_check="return !!document.querySelector('.mastering-report');",
                                  fail_event="loudness_check_failed")
        lout = loudness["output"]
        parity = lout.get("renderParity", {})
        if not (loudness["input"].get("bars") == 64
                and loudness["input"].get("tempo") == 120
                and isinstance(lout.get("metrics"), dict)
                and isinstance(lout["metrics"].get("integratedLufs"), (int, float))
                and 128.0 <= parity.get("musicSec", 0) <= 128.1
                and 129.5 <= parity.get("durationSec", 0) <= 130.1):
            raise AssertionError("长曲响度检查异常: %r" % (loudness,))

        # 7. 成品 WAV（64 小节完整时长）
        click_text("导出成品 WAV", ".project-mastering button")
        final_wav = wait_for_event(sync, "project_final_wav_exported", 240, fail_event="project_final_wav_failed")
        fout = final_wav["output"]
        expected_bytes = (128 + 1.8) * 44100 * 2 * 2
        if not (final_wav["input"].get("bars") == 64
                and final_wav["input"].get("tempo") == 120
                and fout.get("fileName", "").endswith(".wav")
                and "final-master" in fout.get("fileName", "")
                and 127.9 <= fout.get("musicSec", 0) <= 128.1
                and 129.5 <= fout.get("durationSec", 0) <= 130.1
                and abs(fout.get("bytes", 0) - expected_bytes) < 200000
                and isinstance(fout.get("loudness", {}).get("integratedLufs"), (int, float))
                and final_wav["input"].get("mastering", {}).get("enabled") is True):
            raise AssertionError("长曲成品 WAV 导出异常: %r" % (final_wav,))

        # 8. DAW 交接包（64 小节 MIDI + 分轨 WAV + 说明 JSON 的 ZIP）
        click_text("导出 DAW 交接包", ".project-mastering button")
        daw = wait_for_event(sync, "daw_package_exported", 420, fail_event="daw_package_failed")
        dout = daw["output"]
        stems = dout.get("stems", [])
        if not (daw["input"].get("bars") == 64
                and daw["input"].get("tempo") == 120
                and dout.get("summary", {}).get("bars") == 64
                and dout.get("summary", {}).get("sections") == 8
                and dout.get("summary", {}).get("melodyNotes", 0) >= 16
                and dout.get("summary", {}).get("synthTracks") == 1
                and dout.get("stemCount", 0) == 5
                and len(stems) == 5
                and all(129.5 <= st.get("durationSec", 0) <= 130.1 for st in stems)
                and all(st.get("bytes", 0) > 20000000 for st in stems)
                and any(st.get("trackId") == "drums" and st.get("peakBefore", 0) > 0 for st in stems)
                and any(st.get("trackId") == "synth-1" and st.get("peakBefore", 0) > 0 for st in stems)
                and dout.get("packageFileName", "").endswith(".zip")
                and dout.get("packageBytes", 0) > 100000000
                and len(dout.get("packageEntries", [])) == 7
                and dout.get("midiBytes", 0) > 0
                and dout.get("notesBytes", 0) > 100
                and daw["input"].get("mastering", {}).get("enabled") is True):
            raise AssertionError("长曲 DAW 交接包异常: %r" % (daw,))

        # 9. 事件可追溯与零 JS 错误
        final_state = project_state("""
const keyEvents = ['project_form_applied', 'project_tempo_changed', 'mix_diagnosis_run', 'mastering_changed',
  'loudness_checked', 'project_final_wav_exported', 'daw_package_exported'];
return {
  missing: keyEvents.filter(name => !(st.events || []).some(e => e.name === name)),
  formEvent: (st.events || []).filter(e => e.name === 'project_form_applied').slice(-1)[0] || null,
  finalEvent: (st.events || []).filter(e => e.name === 'project_final_wav_exported').slice(-1)[0] || null
};
""")
        errors = sync("return window.__errors || [];")
        if (final_state["missing"] or not final_state["formEvent"] or not final_state["finalEvent"] or errors):
            raise AssertionError("长曲事件/错误校验异常: %r / errors=%r" % (final_state, errors))

        print("PASS: long song pipeline E2E")
        print(json.dumps({
            "form": {"bars": p["bars"], "sections": expected_sections, "tempo": 120},
            "mix": {"level": mout.get("level"), "summary": mout.get("summary")},
            "loudness": {"integratedLufs": lout["metrics"].get("integratedLufs"), "durationSec": parity.get("durationSec")},
            "finalWav": {"fileName": fout["fileName"], "bytes": fout["bytes"], "durationSec": fout["durationSec"], "lufs": fout["loudness"]["integratedLufs"]},
            "dawPackage": {
                "packageFileName": dout["packageFileName"],
                "packageBytes": dout["packageBytes"],
                "stems": [{"trackId": st.get("trackId"), "bytes": st.get("bytes"), "durationSec": st.get("durationSec"), "peakBefore": st.get("peakBefore")} for st in stems],
                "summary": dout["summary"]
            },
            "errors": errors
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
