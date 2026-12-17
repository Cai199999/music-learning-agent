#!/usr/bin/env python3
"""
Phase 4 曲式规划器 E2E（真实 UI）：

- 从灵感文字生成路线并进入 8 小节实验室
- 钢琴卷帘写入基础旋律后，在“曲式规划器”套用 30 秒副歌（16 小节/4 乐段）
- 再套用主歌—副歌短版（36 小节/5 乐段）与 3 分钟完整歌曲（64 小节/8 乐段），校验版本快照与 project_form_applied 事件
- 返回学习中心校验“作品进阶里程碑”三项全部达成

用法：python3 scripts/e2e_song_form_work.py [--base-url http://127.0.0.1:5183]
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
  versions: (project.versions || []).map(v => v.note)
} : null, eventCount: evs.length, formEvents: evs.filter(e => e.name === 'project_form_applied').map(e => ({ input: e.input, output: e.output })) };
""")

        def wait_bars(bars, timeout=10):
            deadline = time.time() + timeout
            while time.time() < deadline:
                st = project_state()
                if st["project"] and st["project"]["bars"] == bars:
                    return st
                time.sleep(0.2)
            raise AssertionError("工程未在 %s 秒内扩展到 %s 小节: %r" % (timeout, bars, project_state()))

        wd(wd_base, "POST", "/url", {"url": base_url + "/demo.html?llm=off"})
        time.sleep(0.8)
        sync("localStorage.clear(); indexedDB.deleteDatabase('music-learning-audio-v1'); location.reload();")
        time.sleep(1.4)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        # 1. 灵感 → 路线 → 第一课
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

        # 钢琴卷帘写入 4 个基础旋律音（让后续曲式里程碑有真实旋律素材）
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
        initial_state = project_state()
        initial_dom = sync("""
const planner = document.querySelector('.project-form-planner');
return {
  formButtons: document.querySelectorAll('.project-form-btn').length,
  energyBars: document.querySelectorAll('.project-energy-bar').length,
  status: planner ? (planner.querySelector('.project-form-status') || {}).textContent || '' : '',
  suggest: planner ? (planner.querySelector('.project-form-suggest') || {}).textContent || '' : ''
};
""")
        initial = {
            "project": initial_state["project"],
            "formButtons": initial_dom["formButtons"],
            "energyBars": initial_dom["energyBars"],
            "status": initial_dom["status"],
            "suggest": initial_dom["suggest"]
        }
        if not (added == 4 and initial["project"]["bars"] == 8 and initial["project"]["melodyCount"] == 4
                and initial["formButtons"] == 4 and initial["energyBars"] == 2
                and "8 小节草稿" in initial["status"] and "16 小节" in initial["suggest"]):
            raise AssertionError("曲式规划器初始状态异常: %r / added=%s" % (initial, added))

        # 2. 套用 30 秒副歌（16 小节 / 4 乐段）
        sync("document.querySelector('.project-form-btn[data-form-id=\"chorus-30s\"]').click(); return true;")
        chorus = wait_bars(16)
        time.sleep(0.3)
        chorus_dom = sync("""
const planner = document.querySelector('.project-form-planner');
return {
  status: planner ? (planner.querySelector('.project-form-status') || {}).textContent || '' : '',
  energyBars: document.querySelectorAll('.project-energy-bar').length,
  sectionRows: document.querySelectorAll('.project-section-row').length,
  sectionNames: Array.from(document.querySelectorAll('.project-section-name')).map(x => x.value),
  activeForm: (document.querySelector('.project-form-btn.active') || {}).getAttribute ? document.querySelector('.project-form-btn.active').getAttribute('data-form-id') : ''
};
""")
        p = chorus["project"]
        if not (p["formId"] == "chorus-30s" and p["formTitle"] == "30 秒副歌"
                and p["bars"] == 16 and len(p["sections"]) == 4
                and [s["name"] for s in p["sections"]] == ["副歌 A1", "副歌 A2", "副歌 B", "尾句"]
                and sum(s["bars"] for s in p["sections"]) == 16
                and len(p["chords"]) == 16 and len(p["bass"]) == 16 and len(p["drums"]) == 16
                and p["melodyCount"] >= 8
                and any("套用曲式「30 秒副歌」前" in v for v in p["versions"])
                and len(chorus["formEvents"]) == 1
                and chorus["formEvents"][0]["output"].get("bars") == 16
                and chorus["formEvents"][0]["output"].get("durationSec", 0) >= 20
                and "30 秒副歌" in chorus_dom["status"] and "16 小节" in chorus_dom["status"]
                and chorus_dom["energyBars"] == 4 and chorus_dom["sectionRows"] == 4
                and chorus_dom["activeForm"] == "chorus-30s"):
            raise AssertionError("30 秒副歌曲式应用异常: %r / %r" % (chorus, chorus_dom))

        # 3. 套用主歌—副歌短版（36 小节 / 5 乐段）
        sync("document.querySelector('.project-form-btn[data-form-id=\"verse-chorus-36\"]').click(); return true;")
        short_song = wait_bars(36)
        time.sleep(0.3)
        short_dom = sync("""
const planner = document.querySelector('.project-form-planner');
return {
  status: planner ? (planner.querySelector('.project-form-status') || {}).textContent || '' : '',
  energyBars: document.querySelectorAll('.project-energy-bar').length,
  sectionRows: document.querySelectorAll('.project-section-row').length,
  activeForm: (document.querySelector('.project-form-btn.active') || {}).getAttribute ? document.querySelector('.project-form-btn.active').getAttribute('data-form-id') : '',
  suggest: planner ? (planner.querySelector('.project-form-suggest') || {}).textContent || '' : ''
};
""")
        p = short_song["project"]
        short_sections = ["主歌 1", "副歌 1", "主歌 2", "副歌 2", "尾奏"]
        if not (p["formId"] == "verse-chorus-36" and p["formTitle"] == "主歌—副歌短版"
                and p["bars"] == 36 and len(p["sections"]) == 5
                and [s["name"] for s in p["sections"]] == short_sections
                and sum(s["bars"] for s in p["sections"]) == 36
                and len(p["chords"]) == 36 and len(p["bass"]) == 36 and len(p["drums"]) == 36
                and p["melodyCount"] >= 12
                and any("套用曲式「主歌—副歌短版」前" in v for v in p["versions"])
                and len(short_song["formEvents"]) == 2
                and short_song["formEvents"][1]["output"].get("bars") == 36
                and short_song["formEvents"][1]["output"].get("durationSec", 0) >= 80
                and "主歌—副歌短版" in short_dom["status"] and "36 小节" in short_dom["status"]
                and short_dom["energyBars"] == 5 and short_dom["sectionRows"] == 5
                and short_dom["activeForm"] == "verse-chorus-36"
                and "64 小节" in short_dom["suggest"]):
            raise AssertionError("主歌—副歌短版曲式应用异常: %r / %r" % (short_song, short_dom))

        # 4. 套用 3 分钟完整歌曲（64 小节 / 8 乐段）
        sync("document.querySelector('.project-form-btn[data-form-id=\"full-song\"]').click(); return true;")
        full = wait_bars(64)
        time.sleep(0.4)
        full_dom = sync("""
const planner = document.querySelector('.project-form-planner');
return {
  status: planner ? (planner.querySelector('.project-form-status') || {}).textContent || '' : '',
  energyBars: document.querySelectorAll('.project-energy-bar').length,
  sectionRows: document.querySelectorAll('.project-section-row').length,
  activeForm: (document.querySelector('.project-form-btn.active') || {}).getAttribute ? document.querySelector('.project-form-btn.active').getAttribute('data-form-id') : '',
  suggest: planner ? (planner.querySelector('.project-form-suggest') || {}).textContent || '' : ''
};
""")
        p = full["project"]
        chorus_sections = ["副歌 A1", "副歌 A2", "副歌 B", "尾句"]
        expected_sections = ["主歌 1", "预副歌", "副歌 1", "主歌 2", "副歌 2", "桥段", "副歌 3", "尾奏"]
        if not (p["formId"] == "full-song" and p["formTitle"] == "3 分钟完整歌曲"
                and p["bars"] == 64 and len(p["sections"]) == 8
                and [s["name"] for s in p["sections"]] == expected_sections
                and sum(s["bars"] for s in p["sections"]) == 64
                and len(p["chords"]) == 64 and len(p["bass"]) == 64 and len(p["drums"]) == 64
                and p["melodyCount"] >= 16
                and any("套用曲式「3 分钟完整歌曲」前" in v for v in p["versions"])
                and any("套用曲式「30 秒副歌」前" in v for v in p["versions"])
                and any("套用曲式「主歌—副歌短版」前" in v for v in p["versions"])
                and len(full["formEvents"]) == 3
                and full["formEvents"][2]["output"].get("bars") == 64
                and full["formEvents"][2]["output"].get("durationSec", 0) >= 120
                and "3 分钟完整歌曲" in full_dom["status"] and "64 小节" in full_dom["status"]
                and full_dom["energyBars"] == 8 and full_dom["sectionRows"] == 8
                and full_dom["activeForm"] == "full-song"
                and "完整歌曲曲式长度" in full_dom["suggest"]):
            raise AssertionError("3 分钟完整歌曲曲式应用异常: %r / %r" % (full, full_dom))

        # 5. 返回学习中心：作品进阶里程碑 3 项全部达成
        click_text("学习中心", ".demo-nav-btn")
        time.sleep(0.5)
        work = sync("""
const stages = Array.from(document.querySelectorAll('.learning-work-stage'));
return {
  title: (document.querySelector('.learning-work-stages h4') || {}).textContent || '',
  count: stages.length,
  achieved: stages.filter(x => x.getAttribute('data-achieved') === 'true').map(x => x.getAttribute('data-stage-id')),
  fullText: (stages.find(x => x.getAttribute('data-stage-id') === 'full-song') || {}).textContent || '',
  errors: window.__errors || []
};
""")
        if not (len(work["achieved"]) == 3 and work["count"] == 3
                and work["achieved"] == ["draft-8", "chorus-30s", "full-song"]
                and "64 小节" in work["fullText"] and not work["errors"]):
            raise AssertionError("作品进阶里程碑异常: %r" % (work,))

        print("PASS: song form work E2E")
        print(json.dumps({
            "initial": {"bars": initial["project"]["bars"], "melodyCount": initial["project"]["melodyCount"]},
            "chorus": {"bars": p["bars"] if False else 16, "sections": chorus_sections, "event": chorus["formEvents"][0]["output"]},
            "shortSong": {"bars": 36, "sections": short_sections, "event": short_song["formEvents"][1]["output"]},
            "fullSong": {"bars": 64, "sections": expected_sections, "event": full["formEvents"][2]["output"]},
            "versions": full["project"]["versions"],
            "workStages": {"title": work["title"], "achieved": work["achieved"]},
            "errors": work["errors"]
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
