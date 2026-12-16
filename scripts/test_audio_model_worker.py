#!/usr/bin/env python3
"""
audio_model_worker.py 实测（本地模型，无需网络）：
- 若项目 .venv 已安装 onnxruntime/numpy 且模型存在，则用合成音频验证 ONNX 复音音符识别链路；
- 依赖未安装时打印 SKIP 并返回 0，保持 npm test 在未初始化音频模型的环境也能通过。
用法：python3 scripts/test_audio_model_worker.py
"""

import io
import json
import math
import struct
import subprocess
import sys
import unittest
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKER = ROOT / "scripts" / "audio_model_worker.py"
MODEL = ROOT / "scripts" / "audio_model" / "nmp.onnx"
VENV_PYTHON = ROOT / ".venv" / "bin" / "python"


def resolve_python():
    candidates = []
    if VENV_PYTHON.is_file():
        candidates.append(str(VENV_PYTHON))
    candidates.append(sys.executable)
    for candidate in candidates:
        try:
            proc = subprocess.run(
                [candidate, "-c", "import onnxruntime, numpy; print('ok')"],
                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=20, check=False,
            )
            if proc.returncode == 0:
                return candidate
        except Exception:
            continue
    return None


def make_wav(freqs, duration_sec=2.0, sample_rate=22050):
    frames = int(duration_sec * sample_rate)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        data = bytearray()
        for i in range(frames):
            t = i / sample_rate
            env = min(1.0, t / 0.01) * min(1.0, max(0.0, (duration_sec - t) / 0.05))
            sample = sum(math.sin(2 * math.pi * f * t) for f in freqs) / max(1, len(freqs))
            sample *= 0.5 * env
            data.extend(struct.pack("<h", int(max(-1.0, min(1.0, sample)) * 32767)))
        wav.writeframes(bytes(data))
    return buf.getvalue()


class AudioModelWorkerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.python = resolve_python()
        if not cls.python or not MODEL.is_file():
            print("SKIP: 未安装 .venv 音频模型依赖（numpy/onnxruntime）或缺少模型文件")
            raise unittest.SkipTest("audio model dependencies unavailable")

    def run_worker(self, payload=None, args=None):
        cmd = [self.python, str(WORKER), "--model", str(MODEL)] + (args or [])
        proc = subprocess.run(cmd, input=payload, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=60, check=False)
        return proc.returncode, json.loads(proc.stdout.decode("utf-8"))

    def test_health(self):
        code, payload = self.run_worker(None, ["--health"])
        self.assertEqual(code, 0)
        self.assertTrue(payload["ok"])
        self.assertTrue(payload["available"])
        self.assertEqual(payload["engine"], "basic-pitch-onnx-v1")

    def test_sine_note_recognized(self):
        code, payload = self.run_worker(make_wav([440.0], 2.0))
        self.assertEqual(code, 0, payload)
        self.assertTrue(payload["ok"])
        self.assertTrue(payload["readOnly"])
        self.assertEqual(payload["engine"], "basic-pitch-onnx-v1")
        midis = [n["midi"] for n in payload["notes"]]
        self.assertIn(69, midis, "A4 440Hz 应被识别为 MIDI 69，实际 %r" % (midis,))
        note = next(n for n in payload["notes"] if n["midi"] == 69)
        self.assertLess(abs(note["start"] - 0.05), 0.25)
        self.assertGreater(note["confidence"], 0.2)

    def test_merge_adjacent_same_pitch(self):
        import sys as _sys
        _sys.path.insert(0, str(ROOT / "scripts"))
        import audio_model_worker as worker
        merged = worker.merge_adjacent_same_pitch([
            {"start": 0.1, "dur": 0.4, "midi": 67, "confidence": 0.6},
            {"start": 0.5, "dur": 0.5, "midi": 67, "confidence": 0.8},
            {"start": 0.5, "dur": 0.5, "midi": 72, "confidence": 0.9},
            {"start": 1.2, "dur": 0.3, "midi": 67, "confidence": 0.7},
        ])
        self.assertEqual(len(merged), 3)
        first = next(n for n in merged if n["midi"] == 67 and n["start"] == 0.1)
        self.assertEqual(first["dur"], 0.9)
        self.assertAlmostEqual(first["confidence"], 0.71, places=2)

    def test_invalid_wav_rejected(self):
        code, payload = self.run_worker(b"not a wav")
        self.assertNotEqual(code, 0)
        self.assertFalse(payload["ok"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
