#!/usr/bin/env python3
"""
轻量本地服务：静态原型 + 只读 LLM 代理 + 本机只读音频模型代理（标准库实现，无额外依赖）

- 静态服务：把 prototype/ 目录挂在 http://127.0.0.1:5183
- GET  /api/llm/health ：返回是否已配置 LLM（不暴露 Key）
- POST /api/llm/chat   ：服务端注入 API Key 后转发到 OpenAI 兼容 Chat Completions 接口
  （浏览器端永远拿不到 Key；提示词/响应仍由前端 LLMContract 做只读校验与回退）
- GET  /api/audio/health ：返回本机 Basic Pitch ONNX 音频模型 worker 是否可用
- POST /api/audio/analyze：接收单声道 PCM16 WAV（请求体），转交 scripts/audio_model_worker.py
  做只读复音音符识别并返回 JSON；音频只在内存中处理、不落盘、不记录内容；worker 不可用时返回 503，
  前端自动回退到浏览器本地 DSP 分析

配置读取项目根目录 `.env`（也支持环境变量覆盖）：
  DEEPSEEK_API_KEY / LLM_API_KEY
  LLM_ENDPOINT（默认 https://api.deepseek.com/chat/completions）
  LLM_MODEL（默认 deepseek-chat）
  AUDIO_MODEL_PYTHON（默认项目 .venv/bin/python，否则当前 python）
  AUDIO_MODEL_PATH（默认 scripts/audio_model/nmp.onnx）
  AUDIO_MODEL_TIMEOUT_MS（默认 45000）

用法：
  python3 scripts/llm_server.py                 # 127.0.0.1:5183
  python3 scripts/llm_server.py --port 5183
"""

import argparse
import json
import os
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROTOTYPE_DIR = ROOT / "prototype"
DEFAULT_ENDPOINT = "https://api.deepseek.com/chat/completions"
DEFAULT_MODEL = "deepseek-chat"
MAX_BODY_BYTES = 64 * 1024
MAX_AUDIO_BODY_BYTES = 16 * 1024 * 1024
AUDIO_MODEL_ENGINE = "basic-pitch-onnx-v1"
AUDIO_MODEL_WORKER = ROOT / "scripts" / "audio_model_worker.py"
DEFAULT_AUDIO_MODEL_PATH = ROOT / "scripts" / "audio_model" / "nmp.onnx"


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
        "LLM_TIMEOUT_MS", "LLM_PROXY_PORT",
        "AUDIO_MODEL_PYTHON", "AUDIO_MODEL_PATH", "AUDIO_MODEL_TIMEOUT_MS", "AUDIO_MODEL_WORKER"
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
    default_audio_python = ROOT / ".venv" / "bin" / "python"
    audio_python = (merged.get("AUDIO_MODEL_PYTHON") or "").strip()
    if not audio_python:
        audio_python = str(default_audio_python) if default_audio_python.is_file() else sys.executable
    def resolve_project_path(value, default_path):
        text = (value or "").strip()
        path = Path(text) if text else Path(default_path)
        if not path.is_absolute():
            path = ROOT / path
        return str(path)

    audio_model_path = resolve_project_path(merged.get("AUDIO_MODEL_PATH"), DEFAULT_AUDIO_MODEL_PATH)
    audio_worker = resolve_project_path(merged.get("AUDIO_MODEL_WORKER"), AUDIO_MODEL_WORKER)
    if audio_python and (os.sep in audio_python or (os.altsep and os.altsep in audio_python)):
        py_path = Path(audio_python)
        if not py_path.is_absolute():
            audio_python = str(ROOT / py_path)
    try:
        audio_timeout_ms = int(float(merged.get("AUDIO_MODEL_TIMEOUT_MS") or 45000))
    except Exception:
        audio_timeout_ms = 45000
    audio_timeout_ms = max(5000, min(120000, audio_timeout_ms))
    return {
        "api_key": api_key.strip(),
        "endpoint": endpoint.strip(),
        "model": model.strip() or DEFAULT_MODEL,
        "timeout_sec": timeout_ms / 1000.0,
        "audio_python": audio_python,
        "audio_worker": audio_worker,
        "audio_model_path": audio_model_path,
        "audio_timeout_sec": audio_timeout_ms / 1000.0,
    }


def run_audio_worker(config, extra_args, input_bytes=None, timeout_sec=10.0):
    """调用本机音频模型 worker（stdin/stdout JSON），不把音频写入磁盘。"""
    cmd = [config["audio_python"], str(config.get("audio_worker") or AUDIO_MODEL_WORKER)]
    if extra_args:
        cmd.extend(extra_args)
    try:
        run_kwargs = {
            "stdout": subprocess.PIPE,
            "stderr": subprocess.DEVNULL,
            "timeout": timeout_sec,
            "check": False,
        }
        if input_bytes is not None:
            run_kwargs["input"] = input_bytes
        else:
            # 健康检查不传音频时关闭子进程 stdin，避免 worker 或测试替身读 stdin 阻塞
            run_kwargs["stdin"] = subprocess.DEVNULL
        proc = subprocess.run(cmd, **run_kwargs)
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": "audio model timeout", "status": 504}
    except Exception as err:
        return {"ok": False, "error": "audio model worker failed: " + str(err)[:200], "status": 503}
    raw_out = (proc.stdout or b"").decode("utf-8", errors="replace").strip()
    try:
        payload = json.loads(raw_out) if raw_out else {}
    except Exception:
        payload = {"ok": False, "error": "worker returned invalid JSON"}
    if proc.returncode != 0 and payload.get("ok") is not False:
        payload = {"ok": False, "error": "worker exited with code %s" % proc.returncode}
    if payload.get("ok") is False:
        payload.setdefault("status", 502)
    return payload


def sanitize_beat_tracking(payload, duration_sec):
    bt = payload.get("beatTracking") if isinstance(payload, dict) else None
    if not isinstance(bt, dict):
        return None
    bpm = bt.get("bpm")
    bpm_value = None
    if bpm is not None:
        try:
            bpm_value = round(float(bpm), 1)
        except Exception:
            bpm_value = None
        if bpm_value is not None and not (30.0 <= bpm_value <= 300.0):
            bpm_value = None
    def clamp01(value):
        try:
            return max(0.0, min(1.0, float(value)))
        except Exception:
            return 0.0
    beats = []
    for item in (bt.get("beats") if isinstance(bt.get("beats"), list) else [])[:4000]:
        try:
            t = round(float(item), 3)
        except Exception:
            continue
        if 0.0 <= t <= max(3600.0, float(duration_sec) + 1.0):
            beats.append(t)
    beats.sort()
    downbeats = []
    for item in (bt.get("downbeats") if isinstance(bt.get("downbeats"), list) else [])[:1000]:
        try:
            t = round(float(item), 3)
        except Exception:
            continue
        if 0.0 <= t <= max(3600.0, float(duration_sec) + 1.0):
            downbeats.append(t)
    downbeats.sort()
    return {
        "engine": str(bt.get("engine") or "numpy-beat-dp-v1")[:64],
        "readOnly": True,
        "bpm": bpm_value,
        "confidence": round(clamp01(bt.get("confidence")), 3),
        "beats": beats,
        "downbeats": downbeats,
        "beatCount": len(beats),
        "downbeatCount": len(downbeats),
        "timeSignature": str(bt.get("timeSignature") or "4/4")[:8],
        "downbeatConfidence": round(clamp01(bt.get("downbeatConfidence")), 3),
        "reason": str(bt.get("reason") or "")[:64],
    }


def sanitize_audio_notes(payload):
    notes = payload.get("notes")
    if not isinstance(notes, list):
        return []
    out = []
    for item in notes[:1000]:
        if not isinstance(item, dict):
            continue
        try:
            start = float(item.get("start"))
            dur = float(item.get("dur"))
            midi = int(round(float(item.get("midi"))))
            confidence = float(item.get("confidence", 0))
        except Exception:
            continue
        if not (0 <= start <= 3600 and 0 < dur <= 3600 and 0 <= midi <= 127):
            continue
        out.append({
            "start": round(start, 3),
            "dur": round(dur, 3),
            "midi": midi,
            "confidence": round(max(0.0, min(1.0, confidence)), 3),
        })
    return out


def make_handler(config):
    audio_lock = threading.Lock()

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

        def _handle_audio_health(self):
            if not Path(config.get("audio_worker") or AUDIO_MODEL_WORKER).is_file():
                self._send_json(200, {
                    "ok": True, "available": False, "engine": AUDIO_MODEL_ENGINE,
                    "reason": "worker_missing", "readOnly": True
                })
                return
            result = run_audio_worker(
                config, ["--health", "--model", config["audio_model_path"]],
                input_bytes=None, timeout_sec=10.0,
            )
            available = bool(result.get("ok") and result.get("available"))
            self._send_json(200, {
                "ok": True,
                "available": available,
                "engine": result.get("engine") or AUDIO_MODEL_ENGINE,
                "model": result.get("model") if available else "",
                "onnxruntime": result.get("onnxruntime", "") if available else "",
                "reason": "" if available else (result.get("reason") or result.get("error") or "unavailable"),
                "readOnly": True,
            })

        def _handle_audio_analyze(self):
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0
            if length <= 0 or length > MAX_AUDIO_BODY_BYTES:
                self._send_json(413, {"ok": False, "error": "audio body too large or empty", "readOnly": True})
                return
            raw = self.rfile.read(length)
            if len(raw) < 44 or raw[:4] != b"RIFF":
                self._send_json(400, {"ok": False, "error": "expected WAV audio body", "readOnly": True})
                return
            with audio_lock:
                result = run_audio_worker(
                    config,
                    ["--model", config["audio_model_path"]],
                    input_bytes=raw,
                    timeout_sec=config["audio_timeout_sec"],
                )
            if not result.get("ok"):
                status = int(result.get("status") or 502)
                if status not in (502, 503, 504):
                    status = 502
                self._send_json(status, {
                    "ok": False,
                    "error": str(result.get("error") or "audio model failed")[:300],
                    "readOnly": True,
                })
                return
            notes = sanitize_audio_notes(result)
            duration_sec = float(result.get("durationSec") or 0)
            self._send_json(200, {
                "ok": True,
                "readOnly": True,
                "engine": result.get("engine") or AUDIO_MODEL_ENGINE,
                "model": result.get("model") or "",
                "sampleRate": result.get("sampleRate") or 22050,
                "durationSec": duration_sec,
                "noteCount": len(notes),
                "notesTruncated": bool(result.get("notesTruncated")),
                "notes": notes,
                "beatTracking": sanitize_beat_tracking(result, duration_sec),
                "limitations": result.get("limitations") if isinstance(result.get("limitations"), list) else [],
            })

        def do_GET(self):
            path_only = self.path.split("?")[0]
            if path_only == "/api/audio/health":
                self._handle_audio_health()
                return
            if path_only == "/api/llm/health":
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
            path_only = self.path.split("?")[0]
            if path_only == "/api/audio/analyze":
                self._handle_audio_analyze()
                return
            if path_only != "/api/llm/chat":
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
    print("Audio model worker:", config["audio_python"], "model=", config["audio_model_path"])
    print("Static dir:", PROTOTYPE_DIR)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
