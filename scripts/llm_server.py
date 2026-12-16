#!/usr/bin/env python3
"""
轻量本地服务：静态原型 + 只读 LLM 代理（标准库实现，无额外依赖）

- 静态服务：把 prototype/ 目录挂在 http://127.0.0.1:5183
- GET  /api/llm/health ：返回是否已配置 LLM（不暴露 Key）
- POST /api/llm/chat   ：服务端注入 API Key 后转发到 OpenAI 兼容 Chat Completions 接口
  （浏览器端永远拿不到 Key；提示词/响应仍由前端 LLMContract 做只读校验与回退）

配置读取项目根目录 `.env`（也支持环境变量覆盖）：
  DEEPSEEK_API_KEY / LLM_API_KEY
  LLM_ENDPOINT（默认 https://api.deepseek.com/chat/completions）
  LLM_MODEL（默认 deepseek-chat）

用法：
  python3 scripts/llm_server.py                 # 127.0.0.1:5183
  python3 scripts/llm_server.py --port 5183
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROTOTYPE_DIR = ROOT / "prototype"
DEFAULT_ENDPOINT = "https://api.deepseek.com/chat/completions"
DEFAULT_MODEL = "deepseek-chat"
MAX_BODY_BYTES = 64 * 1024


def load_env_file(path):
    """读取简单 KEY=VALUE .env；不覆盖已有进程环境变量；不打印任何值。"""
    env = {}
    try:
        text = Path(path).read_text(encoding="utf-8")
    except Exception:
        return env
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        if key:
            env[key] = value
    return env


def resolve_config(env_override=None):
    file_env = load_env_file(ROOT / ".env")
    merged = dict(file_env)
    merged.update({k: v for k, v in os.environ.items() if k in (
        "DEEPSEEK_API_KEY", "LLM_API_KEY", "LLM_ENDPOINT", "LLM_MODEL",
        "LLM_TIMEOUT_MS", "LLM_PROXY_PORT"
    )})
    if env_override:
        merged.update(env_override)
    api_key = merged.get("LLM_API_KEY") or merged.get("DEEPSEEK_API_KEY") or ""
    endpoint = merged.get("LLM_ENDPOINT") or DEFAULT_ENDPOINT
    model = merged.get("LLM_MODEL") or DEFAULT_MODEL
    try:
        timeout_ms = int(float(merged.get("LLM_TIMEOUT_MS") or 20000))
    except Exception:
        timeout_ms = 20000
    timeout_ms = max(2000, min(60000, timeout_ms))
    return {
        "api_key": api_key.strip(),
        "endpoint": endpoint.strip(),
        "model": model.strip() or DEFAULT_MODEL,
        "timeout_sec": timeout_ms / 1000.0,
    }


def make_handler(config):
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(PROTOTYPE_DIR), **kwargs)

        def log_message(self, fmt, *args):
            # 只记录请求行，不打印请求体/密钥
            sys.stderr.write("[llm_server] " + (fmt % args) + "\n")

        def _send_json(self, status, payload):
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path.split("?")[0] == "/api/llm/health":
                key_ok = bool(config["api_key"])
                self._send_json(200, {
                    "ok": True,
                    "available": key_ok and bool(config["endpoint"]),
                    "keyConfigured": key_ok,
                    "endpointConfigured": bool(config["endpoint"]),
                    "model": config["model"] if key_ok else "",
                    "mode": "llm" if key_ok else "rules",
                    "readOnly": True,
                })
                return
            super().do_GET()

        def do_POST(self):
            if self.path.split("?")[0] != "/api/llm/chat":
                self._send_json(404, {"error": "not found"})
                return
            if not config["api_key"]:
                self._send_json(503, {"error": "LLM not configured"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0
            if length <= 0 or length > MAX_BODY_BYTES:
                self._send_json(413, {"error": "request body too large or empty"})
                return
            try:
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception as err:
                self._send_json(400, {"error": "invalid JSON: " + str(err)})
                return
            if not isinstance(payload, dict) or not isinstance(payload.get("messages"), list):
                self._send_json(400, {"error": "messages array is required"})
                return
            # 服务端固定模型/endpoint，避免客户端滥用；透传只读提示词与 response_format
            upstream_payload = {
                "model": config["model"],
                "temperature": payload.get("temperature", 0.2),
                "messages": payload["messages"],
                "response_format": {"type": "json_object"},
            }
            data = json.dumps(upstream_payload, ensure_ascii=False).encode("utf-8")
            req = urllib.request.Request(
                config["endpoint"],
                data=data,
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + config["api_key"],
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=config["timeout_sec"]) as resp:
                    raw = resp.read().decode("utf-8")
                    self.send_response(resp.status)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("Content-Length", str(len(raw.encode("utf-8"))))
                    self.end_headers()
                    self.wfile.write(raw.encode("utf-8"))
            except urllib.error.HTTPError as err:
                detail = ""
                try:
                    detail = err.read().decode("utf-8", errors="replace")[:300]
                except Exception:
                    detail = ""
                self._send_json(502, {"error": "upstream HTTP %s" % err.code, "detail": detail})
            except Exception as err:
                self._send_json(502, {"error": "upstream request failed", "detail": str(err)[:300]})

    return Handler


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=int(os.environ.get("LLM_PROXY_PORT", "5183")))
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()
    config = resolve_config()
    server = ThreadingHTTPServer((args.bind, args.port), make_handler(config))
    key_state = "configured" if config["api_key"] else "not configured (rules fallback)"
    print("LLM server listening: http://%s:%d (model=%s, key=%s)" % (args.bind, args.port, config["model"], key_state))
    print("Static dir:", PROTOTYPE_DIR)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
