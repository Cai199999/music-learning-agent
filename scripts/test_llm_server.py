#!/usr/bin/env python3
"""
llm_server.py 的无外部网络测试（标准库 unittest）：
- 本地 mock OpenAI 兼容上游
- 验证 /api/llm/health 不泄露 Key
- 验证 /api/llm/chat 由服务端注入 Authorization 并转发固定模型/response_format
- 验证上游错误返回 502
用法：python3 scripts/test_llm_server.py
"""

import json
import os
import socket
import subprocess
import sys
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "llm_server.py"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def wait_http(url, timeout=8):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.1)
    return False


class MockUpstream:
    def __init__(self, mode="ok"):
        self.mode = mode
        self.requests = []
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, fmt, *args):
                pass

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length).decode("utf-8")
                body = json.loads(raw)
                outer.requests.append({
                    "path": self.path,
                    "auth": self.headers.get("Authorization", ""),
                    "body": body,
                })
                if outer.mode == "error":
                    payload = b'{"error":"upstream boom"}'
                    self.send_response(500)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(payload)))
                    self.end_headers()
                    self.wfile.write(payload)
                    return
                content = json.dumps({
                    "candidates": [
                        {"key": "warm", "score": 60},
                        {"key": "summerEnd", "score": 40}
                    ],
                    "keywords": ["温柔", "告别"],
                    "axes": {"brightness": 0.1, "warmth": 0.8, "density": 0.2, "tension": 0.1, "distance": 0.3, "roughness": -0.2},
                    "summary": "用户想温柔告别，适合暖音色与级进。",
                    "techniques": ["warm", "softTimbre", "stepwise", "notAllowedTechnique"]
                }, ensure_ascii=False)
                payload = json.dumps({
                    "id": "mock-chatcmpl",
                    "model": body.get("model"),
                    "choices": [{"message": {"role": "assistant", "content": content}}]
                }, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

        self.port = free_port()
        self.server = ThreadingHTTPServer(("127.0.0.1", self.port), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    @property
    def endpoint(self):
        return "http://127.0.0.1:%d/chat/completions" % self.port

    def close(self):
        self.server.shutdown()
        self.server.server_close()


class LlmServerTest(unittest.TestCase):
    def start_server(self, upstream_endpoint, api_key="test-secret-key", extra_env=None):
        port = free_port()
        env = dict(os.environ)
        env.update({
            "DEEPSEEK_API_KEY": api_key,
            "LLM_API_KEY": api_key,
            "LLM_ENDPOINT": upstream_endpoint,
            "LLM_MODEL": "mock-model",
            "LLM_TIMEOUT_MS": "5000",
        })
        if extra_env:
            env.update(extra_env)
        proc = subprocess.Popen(
            [sys.executable, str(SCRIPT), "--port", str(port), "--bind", "127.0.0.1"],
            cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        self.addCleanup(self._stop_proc, proc)
        base = "http://127.0.0.1:%d" % port
        self.assertTrue(wait_http(base + "/api/llm/health"), "llm_server 未就绪")
        return base

    @staticmethod
    def _stop_proc(proc):
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    def test_health_and_chat_proxy(self):
        upstream = MockUpstream("ok")
        self.addCleanup(upstream.close)
        base = self.start_server(upstream.endpoint)

        with urllib.request.urlopen(base + "/api/llm/health", timeout=3) as resp:
            health = json.loads(resp.read().decode("utf-8"))
        self.assertTrue(health["available"])
        self.assertTrue(health["keyConfigured"])
        self.assertEqual(health["model"], "mock-model")
        self.assertEqual(health["mode"], "llm")
        self.assertTrue(health["readOnly"])
        self.assertNotIn("test-secret-key", json.dumps(health))

        payload = {
            "model": "evil-override-model",
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": "只读"},
                {"role": "user", "content": "想温柔地表达喜欢"}
            ],
            "response_format": {"type": "json_object"}
        }
        req = urllib.request.Request(
            base + "/api/llm/chat",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        self.assertEqual(resp.status, 200)
        content = json.loads(data["choices"][0]["message"]["content"])
        self.assertEqual(content["candidates"][0]["key"], "warm")
        # 上游收到服务端固定模型与注入的 Key，不接受客户端覆盖的模型
        self.assertEqual(len(upstream.requests), 1)
        received = upstream.requests[0]
        self.assertEqual(received["auth"], "Bearer test-secret-key")
        self.assertEqual(received["body"]["model"], "mock-model")
        self.assertEqual(received["body"]["messages"][1]["content"], "想温柔地表达喜欢")
        self.assertEqual(received["body"]["response_format"], {"type": "json_object"})

    def test_not_configured_health_and_chat(self):
        upstream = MockUpstream("ok")
        self.addCleanup(upstream.close)
        base = self.start_server(upstream.endpoint, api_key="")
        with urllib.request.urlopen(base + "/api/llm/health", timeout=3) as resp:
            health = json.loads(resp.read().decode("utf-8"))
        self.assertFalse(health["available"])
        self.assertFalse(health["keyConfigured"])
        self.assertEqual(health["mode"], "rules")
        req = urllib.request.Request(
            base + "/api/llm/chat",
            data=json.dumps({"messages": []}).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json"}
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req, timeout=3)
        self.assertEqual(ctx.exception.code, 503)
        self.assertEqual(len(upstream.requests), 0)

    def test_upstream_error_returns_502(self):
        upstream = MockUpstream("error")
        self.addCleanup(upstream.close)
        base = self.start_server(upstream.endpoint)
        req = urllib.request.Request(
            base + "/api/llm/chat",
            data=json.dumps({"messages": [{"role": "user", "content": "x"}]}).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json"}
        )
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(req, timeout=5)
        self.assertEqual(ctx.exception.code, 502)
        body = json.loads(ctx.exception.read().decode("utf-8"))
        self.assertIn("upstream HTTP 500", body["error"])


class AudioModelProxyTest(unittest.TestCase):
    @staticmethod
    def _stop_proc(proc):
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    def start_server(self, upstream_endpoint, api_key="test-secret-key", extra_env=None):
        port = free_port()
        env = dict(os.environ)
        env.update({
            "DEEPSEEK_API_KEY": api_key,
            "LLM_API_KEY": api_key,
            "LLM_ENDPOINT": upstream_endpoint,
            "LLM_MODEL": "mock-model",
            "LLM_TIMEOUT_MS": "5000",
        })
        if extra_env:
            env.update(extra_env)
        proc = subprocess.Popen(
            [sys.executable, str(SCRIPT), "--port", str(port), "--bind", "127.0.0.1"],
            cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        self.addCleanup(self._stop_proc, proc)
        base = "http://127.0.0.1:%d" % port
        self.assertTrue(wait_http(base + "/api/llm/health"), "llm_server 未就绪")
        return base

    def test_audio_health_and_analyze_with_fake_worker(self):
        upstream = MockUpstream("ok")
        self.addCleanup(upstream.close)
        with __import__("tempfile").TemporaryDirectory(dir=str(ROOT)) as tmp:
            fake = Path(tmp) / "fake_worker.py"
            fake.write_text(
                "import json, sys\n"
                "if '--health' in sys.argv:\n"
                "    print(json.dumps({'ok': True, 'available': True, 'engine': 'fake-onnx', 'model': 'fake-model', 'onnxruntime': '0.0', 'reason': ''}))\n"
                "else:\n"
                "    raw = sys.stdin.buffer.read()\n"
                "    if not raw.startswith(b'RIFF'):\n"
                "        print(json.dumps({'ok': False, 'error': 'bad wav'})); sys.exit(1)\n"
                "    print(json.dumps({'ok': True, 'engine': 'fake-onnx', 'model': 'fake-model', 'durationSec': 1.5, 'notes': [\n"
                "        {'start': 0.1, 'dur': 0.4, 'midi': 67, 'confidence': 0.9},\n"
                "        {'start': -1, 'dur': 0.4, 'midi': 60, 'confidence': 0.5},\n"
                "        {'start': 0.2, 'dur': 0.4, 'midi': 999, 'confidence': 0.5}\n"
                "    ], 'notesTruncated': False, 'beatTracking': {\n"
                "        'engine': 'numpy-beat-dp-v1', 'bpm': 104.5, 'confidence': 0.7,\n"
                "        'beats': [0.1, 0.6, -2.0], 'downbeats': [0.1], 'timeSignature': '4/4',\n"
                "        'downbeatConfidence': 0.3, 'reason': ''\n"
                "    }, 'limitations': ['fake']}))\n",
                encoding="utf-8"
            )
            base = self.start_server(upstream.endpoint, extra_env={
                "AUDIO_MODEL_WORKER": str(fake),
                "AUDIO_MODEL_PYTHON": sys.executable,
            })
            with urllib.request.urlopen(base + "/api/audio/health", timeout=10) as resp:
                health = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(health["available"])
            self.assertEqual(health["engine"], "fake-onnx")
            self.assertTrue(health["readOnly"])
            # 空/非 WAV 请求体直接拒绝，不调用 worker
            req_bad = urllib.request.Request(
                base + "/api/audio/analyze", data=b"not a wav", method="POST",
                headers={"Content-Type": "audio/wav"}
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req_bad, timeout=5)
            self.assertEqual(ctx.exception.code, 400)
            # 合法 WAV 头请求：响应只保留合法 note，丢弃越界项
            wav = b"RIFF" + b"\x00" * 40
            req = urllib.request.Request(
                base + "/api/audio/analyze", data=wav, method="POST",
                headers={"Content-Type": "audio/wav"}
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                out = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(out["ok"])
            self.assertTrue(out["readOnly"])
            self.assertEqual(out["engine"], "fake-onnx")
            self.assertEqual(out["noteCount"], 1)
            self.assertEqual(out["notes"][0], {"start": 0.1, "dur": 0.4, "midi": 67, "confidence": 0.9})
            bt = out["beatTracking"]
            self.assertEqual(bt["engine"], "numpy-beat-dp-v1")
            self.assertEqual(bt["bpm"], 104.5)
            self.assertEqual(bt["beats"], [0.1, 0.6])
            self.assertEqual(bt["beatCount"], 2)
            self.assertEqual(bt["downbeats"], [0.1])
            self.assertEqual(bt["timeSignature"], "4/4")
            self.assertTrue(bt["readOnly"])

    def test_audio_health_unavailable_when_worker_missing(self):
        upstream = MockUpstream("ok")
        self.addCleanup(upstream.close)
        base = self.start_server(upstream.endpoint, extra_env={
            "AUDIO_MODEL_WORKER": str(ROOT / "scripts" / "does_not_exist_worker.py"),
        })
        with urllib.request.urlopen(base + "/api/audio/health", timeout=5) as resp:
            health = json.loads(resp.read().decode("utf-8"))
        self.assertFalse(health["available"])
        self.assertEqual(health["reason"], "worker_missing")


if __name__ == "__main__":
    unittest.main(verbosity=2)
