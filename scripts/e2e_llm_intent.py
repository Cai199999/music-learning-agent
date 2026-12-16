#!/usr/bin/env python3
"""
LLM 只读路线分析端到端测试（使用本地 mock LLM 上游，不访问外网、不消耗真实 Key）：

启动 mock OpenAI 兼容上游 + scripts/llm_server.py，使用无头 Firefox 驱动真实页面：
1. /api/llm/health → 页面显示“AI：LLM 只读已连接（mock-model）”
2. 灵感捕获文字入口 → 点“分析我的意图（LLM 只读）”
3. 校验 route.ai.source=llm、LLM 候选/摘要展示、技法过滤与只读边界
4. 校验 route_generated / llm_analysis_run 事件与页面 0 JS 错误

用法：python3 scripts/e2e_llm_intent.py
"""

import json
import os
import subprocess
import sys
import time
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from e2e_smoke import free_port, create_session, wd  # noqa: E402
from test_llm_server import MockUpstream  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def wait_http(url, timeout=8):
    import urllib.request
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.1)
    return False


def main():
    upstream = MockUpstream("ok")
    port = free_port()
    env = dict(os.environ)
    env.update({
        "DEEPSEEK_API_KEY": "e2e-test-key",
        "LLM_API_KEY": "e2e-test-key",
        "LLM_ENDPOINT": upstream.endpoint,
        "LLM_MODEL": "mock-model",
        "LLM_TIMEOUT_MS": "5000",
    })
    server = subprocess.Popen(
        [sys.executable, str(ROOT / "scripts" / "llm_server.py"), "--port", str(port)],
        cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    wd_port = free_port()
    proc, wd_base = None, None
    try:
        base = "http://127.0.0.1:%d" % port
        if not wait_http(base + "/api/llm/health"):
            raise AssertionError("llm_server 未就绪")
        proc, wd_base = create_session("geckodriver", wd_port)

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

        wd(wd_base, "POST", "/url", {"url": base + "/demo.html"})
        time.sleep(1.0)
        sync("localStorage.clear(); location.reload();")
        time.sleep(1.2)
        sync("window.__errors=[]; window.addEventListener('error', function(e){ window.__errors.push(e.message); });")

        click_text("AI 路线规划", ".demo-nav-btn")
        time.sleep(0.2)
        # 等待健康检查状态更新（状态徽标在路线规划页头部）
        deadline = time.time() + 10
        badge = ""
        while time.time() < deadline:
            badge = sync("""
const node = document.querySelector('.llm-status');
return node ? node.textContent : '';
""")
            if "LLM 只读已连接" in badge:
                break
            time.sleep(0.3)
        if "LLM 只读已连接" not in badge or "mock-model" not in badge:
            raise AssertionError("页面未显示 LLM 只读连接状态: %r" % (badge,))
        click_text("我想表达一件事", ".mode-card")
        time.sleep(0.2)
        text = "想温柔地表达喜欢，带一点暧昧的转折。"
        sync("""
const ta = document.querySelector('#view-planner textarea');
if (!ta) throw new Error('找不到输入框');
ta.value = %s;
ta.dispatchEvent(new Event('input', { bubbles: true }));
ta.dispatchEvent(new Event('change', { bubbles: true }));
return true;
""" % json.dumps(text, ensure_ascii=False))
        click_text("分析我的意图", ".planner-form button")
        # 等待 step=3 且 route.ai.source=llm
        deadline = time.time() + 15
        state = None
        while time.time() < deadline:
            state = sync("""
const raw = JSON.parse(localStorage.getItem('music-expression-demo-v1') || '{}');
const st = raw && raw.state ? raw.state : raw;
const p = st.planner || {};
const route = p.route || null;
const evs = st.events || [];
const ev = name => { const l = evs.filter(e => e.name === name); return l.length ? l[l.length - 1] : null; };
return {
  step: p.step,
  selectedIntents: p.selectedIntents,
  route: route ? {
    title: route.title,
    intentLabel: route.intentLabel,
    summary: route.summary,
    candidates: route.candidates,
    keywords: route.keywords,
    axes: route.axes,
    lessons: (route.lessons || []).map(l => l.id),
    ai: route.ai || null
  } : null,
  routeGenerated: ev('route_generated') ? { input: ev('route_generated').input, output: ev('route_generated').output } : null,
  llmRun: ev('llm_analysis_run') ? { input: ev('llm_analysis_run').input, output: ev('llm_analysis_run').output } : null,
  pageText: (document.querySelector('#view-planner') || {}).textContent || '',
  errors: window.__errors || []
};
""")
            if state["step"] == 3 and state["route"] and state["route"]["ai"] and state["route"]["ai"]["source"] == "llm":
                break
            time.sleep(0.3)
        if not (state and state["route"] and state["route"]["ai"] and state["route"]["ai"]["source"] == "llm"):
            raise AssertionError("LLM 路线分析未生效: %r" % (state,))
        route = state["route"]
        if not (route["ai"]["model"] == "mock-model"
                and route["ai"]["readOnly"] is True
                and len(route["candidates"]) == 2
                and route["candidates"][0]["key"] == "warm"
                and route["candidates"][0]["score"] == 60
                and route["candidates"][1]["score"] == 40
                and route["candidates"][1]["key"] == "summerEnd"
                and "想温柔告别" in route["ai"]["summary"]
                and any(l for l in route["lessons"])
                and state["selectedIntents"] == ["warm", "summerEnd"]):
            raise AssertionError("LLM 路线结果异常: %r" % (route,))
        if "notAllowedTechnique" in route["ai"]["techniques"]:
            raise AssertionError("未过滤未知技法: %r" % (route["ai"]["techniques"],))
        if not (state["routeGenerated"] and state["routeGenerated"]["input"].get("aiSource") == "llm"
                and state["llmRun"] and state["llmRun"]["output"].get("source") == "llm"
                and isinstance(state["llmRun"]["output"].get("durationMs"), (int, float))):
            raise AssertionError("LLM 事件记录异常: %r / %r" % (state["routeGenerated"], state["llmRun"]))
        if "LLM 只读分析" not in state["pageText"] or "想温柔告别" not in state["pageText"]:
            raise AssertionError("分析页未展示 LLM 来源/摘要")
        if state["errors"]:
            raise AssertionError("页面出现 JS 错误: %r" % (state["errors"],))
        if len(upstream.requests) != 1:
            raise AssertionError("上游收到请求次数异常: %d" % len(upstream.requests))
        upstream_req = upstream.requests[0]
        if upstream_req["auth"] != "Bearer e2e-test-key" or upstream_req["body"].get("model") != "mock-model":
            raise AssertionError("代理转发内容异常: %r" % (upstream_req,))
        print("PASS: LLM read-only intent E2E")
        print(json.dumps({
            "healthBadge": badge,
            "route": {
                "intentLabel": route["intentLabel"],
                "candidates": route["candidates"],
                "lessons": route["lessons"],
                "ai": route["ai"]
            },
            "llmRun": state["llmRun"]["output"],
            "upstreamModel": upstream_req["body"]["model"]
        }, ensure_ascii=False, indent=2))
        return 0
    except Exception as err:
        print("FAIL:", err)
        return 1
    finally:
        try:
            if wd_base:
                wd(wd_base, "DELETE", "")
        except Exception:
            pass
        if proc:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except Exception:
                proc.kill()
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()
        upstream.close()


if __name__ == "__main__":
    sys.exit(main())
