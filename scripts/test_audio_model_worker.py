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

    def test_beat_tracker_click_and_labeled_sample(self):
        import sys as _sys
        _sys.path.insert(0, str(ROOT / "scripts"))
        import audio_model_worker as worker
        import numpy as np
        sr = 22050
        dur = 8.0
        bpm = 120.0
        beat = 60.0 / bpm
        buf = np.zeros(int(sr * dur), dtype=np.float32)
        for i in range(int(dur / beat)):
            start = int(i * beat * sr)
            n = min(int(0.03 * sr), len(buf) - start)
            if n <= 0:
                continue
            k = np.arange(n, dtype=np.float32)
            freq = 880.0 if i % 4 == 0 else 440.0
            amp = 0.9 if i % 4 == 0 else 0.5
            buf[start:start + n] += amp * np.sin(2 * np.pi * freq * k / sr) * np.exp(-k / (0.01 * sr))
        bt = worker.analyze_beats(buf, sr, None)
        self.assertAlmostEqual(bt["bpm"], 120.0, delta=2.0)
        self.assertGreater(bt["confidence"], 0.3)
        self.assertGreaterEqual(bt["beatCount"], 15)
        self.assertLess(bt["beats"][0], 0.1)  # 应覆盖开头 0s 的拍点
        self.assertEqual(bt["timeSignature"], "4/4")
        self.assertGreaterEqual(bt["downbeatCount"], 3)
        # 强拍间隔应为 4 拍 ≈ 2 秒
        if len(bt["downbeats"]) >= 2:
            self.assertAlmostEqual(bt["downbeats"][1] - bt["downbeats"][0], 2.0, delta=0.15)
        # 已有 100 BPM 标注的合成示例：节拍速度应在容差内
        code, payload = self.run_worker((ROOT / "prototype" / "samples" / "demo-4536251.wav").read_bytes())
        self.assertEqual(code, 0, payload)
        self.assertTrue(payload["ok"])
        bt2 = payload["beatTracking"]
        self.assertIsNotNone(bt2["bpm"])
        self.assertAlmostEqual(bt2["bpm"], 99.0, delta=4.0)
        self.assertGreater(bt2["beatCount"], 20)
        self.assertGreater(bt2["downbeatCount"], 4)

    def test_beat_tracker_silence_and_sine_no_false_tempo(self):
        import sys as _sys
        _sys.path.insert(0, str(ROOT / "scripts"))
        import audio_model_worker as worker
        import numpy as np
        sr = 22050
        silent = worker.analyze_beats(np.zeros(sr * 2, dtype=np.float32), sr, None)
        self.assertIsNone(silent["bpm"])
        self.assertEqual(silent["beats"], [])
        self.assertIn(silent["reason"], ("no_onset", "no_stable_tempo"))
        t = np.arange(sr * 2) / sr
        sine = (0.5 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
        bt = worker.analyze_beats(sine, sr, None)
        self.assertIsNone(bt["bpm"])
        self.assertEqual(bt["beats"], [])

    def test_invalid_wav_rejected(self):
        code, payload = self.run_worker(b"not a wav")
        self.assertNotEqual(code, 0)
        self.assertFalse(payload["ok"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
