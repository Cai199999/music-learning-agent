#!/usr/bin/env python3
"""
本机只读音频模型 worker：Basic Pitch (ICASSP 2022 NMP, ONNX) 复音音符识别

- 由 scripts/llm_server.py 的 /api/audio/analyze 通过 stdin 传入单声道 PCM16 WAV，
  stdout 只输出 JSON；不落盘、不写日志、不修改任何工程/文件。
- 只做“只读识别”：输出复音音符事件（start/dur/midi/confidence），不生成音频、不自动改工程。
- 依赖仅 numpy + onnxruntime（见 scripts/requirements-audio-model.txt）；
  模型文件与音频分窗/音符后处理逻辑参考并移植自 basic-pitch 0.4.0
  （Copyright 2022 Spotify AB，Apache-2.0；许可与 NOTICE 见 scripts/audio_model/）。

用法：
  .venv/bin/python scripts/audio_model_worker.py --health
  .venv/bin/python scripts/audio_model_worker.py --model scripts/audio_model/nmp.onnx < input.wav
"""

import argparse
import io
import json
import math
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ENGINE = "basic-pitch-onnx-v1"
MODEL_VERSION = "basic-pitch-0.4.0-icassp2022-nmp"

# 与 basic_pitch.constants 对齐（避免依赖 entire basic-pitch 包与 TensorFlow）
FFT_HOP = 256
AUDIO_SAMPLE_RATE = 22050
AUDIO_WINDOW_LENGTH = 2
ANNOTATIONS_FPS = AUDIO_SAMPLE_RATE // FFT_HOP
ANNOT_N_FRAMES = ANNOTATIONS_FPS * AUDIO_WINDOW_LENGTH
AUDIO_N_SAMPLES = AUDIO_SAMPLE_RATE * AUDIO_WINDOW_LENGTH - FFT_HOP
MIDI_OFFSET = 21
MAX_FREQ_IDX = 87
MAX_DURATION_SEC = 60.0
MAX_NOTES = 800

# basic_pitch.predict 默认值
ONSET_THRESHOLD = 0.5
FRAME_THRESHOLD = 0.3
MIN_NOTE_LENGTH_MS = 127.70
ENERGY_TOL = 11

# ONNX 模型签名（来自 basic-pitch inference.py）
ONNX_INPUT_NAME = "serving_default_input_2:0"
ONNX_OUTPUT_NAMES = {
    "note": "StatefulPartitionedCall:1",
    "onset": "StatefulPartitionedCall:2",
    "contour": "StatefulPartitionedCall:0",
}


def round3(value):
    return round(float(value), 3)


def clamp01(value):
    try:
        n = float(value)
    except Exception:
        return 0.0
    if not math.isfinite(n):
        return 0.0
    return max(0.0, min(1.0, n))


def read_wav_mono(raw):
    """解析 PCM WAV 为 22050Hz 单声道 float32；只接受 PCM 16-bit。"""
    import numpy as np

    with wave.open(io.BytesIO(raw), "rb") as wav:
        channels = wav.getnchannels()
        sample_width = wav.getsampwidth()
        sample_rate = wav.getframerate()
        frames = wav.getnframes()
        if sample_width != 2:
            raise ValueError("only 16-bit PCM WAV is supported")
        if channels not in (1, 2):
            raise ValueError("only mono/stereo WAV is supported")
        pcm = wav.readframes(frames)
    data = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
    if channels > 1:
        data = data.reshape(-1, channels).mean(axis=1)
    if sample_rate != AUDIO_SAMPLE_RATE:
        if sample_rate <= 0:
            raise ValueError("invalid sample rate")
        target_len = max(1, int(round(len(data) * AUDIO_SAMPLE_RATE / sample_rate)))
        src_t = np.arange(len(data), dtype=np.float64) / sample_rate
        dst_t = np.arange(target_len, dtype=np.float64) / AUDIO_SAMPLE_RATE
        data = np.interp(dst_t, src_t, data).astype(np.float32)
    max_samples = int(AUDIO_SAMPLE_RATE * MAX_DURATION_SEC)
    if len(data) > max_samples:
        data = data[:max_samples]
    return np.ascontiguousarray(data, dtype=np.float32)


def get_audio_windows(audio, overlap_len):
    """与 basic_pitch.inference.get_audio_input 相同的补零/分窗逻辑。"""
    import numpy as np

    original_length = int(audio.shape[0])
    hop_size = AUDIO_N_SAMPLES - overlap_len
    padded = np.concatenate([np.zeros((int(overlap_len / 2),), dtype=np.float32), audio])
    for i in range(0, padded.shape[0], hop_size):
        window = padded[i:i + AUDIO_N_SAMPLES]
        if len(window) < AUDIO_N_SAMPLES:
            window = np.pad(window, pad_width=[[0, AUDIO_N_SAMPLES - len(window)]])
        t_start = float(i) / AUDIO_SAMPLE_RATE
        yield window, t_start, original_length


def unwrap_output(output, audio_original_length, n_overlapping_frames):
    import numpy as np

    if len(output.shape) != 3:
        return None
    n_olap = int(0.5 * n_overlapping_frames)
    if n_olap > 0:
        output = output[:, n_olap:-n_olap, :]
    output_shape = output.shape
    n_output_frames_original = int(math.floor(audio_original_length * (ANNOTATIONS_FPS / AUDIO_SAMPLE_RATE)))
    unwrapped_output = output.reshape(output_shape[0] * output_shape[1], output_shape[2])
    return unwrapped_output[:n_output_frames_original, :]


def run_model(audio, model_path):
    import numpy as np
    import onnxruntime as ort

    if not Path(model_path).is_file():
        raise FileNotFoundError("audio model not found: " + str(model_path))
    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    n_overlapping_frames = 30
    overlap_len = n_overlapping_frames * FFT_HOP
    collected = {"note": [], "onset": [], "contour": []}
    windows = 0
    for window, _t_start, original_length in get_audio_windows(audio, overlap_len):
        x = window.astype(np.float32)[None, :, None]
        outputs = session.run(
            [ONNX_OUTPUT_NAMES["note"], ONNX_OUTPUT_NAMES["onset"], ONNX_OUTPUT_NAMES["contour"]],
            {ONNX_INPUT_NAME: x},
        )
        for name, value in zip(["note", "onset", "contour"], outputs):
            collected[name].append(np.asarray(value, dtype=np.float32))
        windows += 1
    if windows == 0:
        raise ValueError("empty audio")
    unwrapped = {}
    for name in ("note", "onset", "contour"):
        concatenated = np.concatenate(collected[name], axis=0)
        unwrapped[name] = unwrap_output(concatenated, original_length, n_overlapping_frames)
        if unwrapped[name] is None:
            raise ValueError("unexpected model output shape for " + name)
    return unwrapped


def argrelmax_axis0(matrix):
    """等价于 scipy.signal.argrelmax(matrix, axis=0)（mode='clip' 的边界不取峰）。"""
    import numpy as np

    if matrix.shape[0] < 3:
        return (np.array([], dtype=int), np.array([], dtype=int))
    prev = np.vstack([matrix[0:1, :], matrix[:-1, :]])
    nxt = np.vstack([matrix[1:, :], matrix[-1:, :]])
    mask = (matrix > prev) & (matrix > nxt)
    # scipy 边界按 clip 比较，首尾不会成为严格峰
    mask[0, :] = False
    mask[-1, :] = False
    return np.where(mask)


def get_inferred_onsets(onsets, frames, n_diff=2):
    import numpy as np

    diffs = []
    for n in range(1, n_diff + 1):
        frames_appended = np.concatenate([np.zeros((n, frames.shape[1]), dtype=frames.dtype), frames], axis=0)
        diffs.append(frames_appended[n:, :] - frames_appended[:-n, :])
    frame_diff = np.min(diffs, axis=0)
    frame_diff[frame_diff < 0] = 0
    frame_diff[:n_diff, :] = 0
    max_frame_diff = float(np.max(frame_diff))
    if max_frame_diff > 0:
        max_onset = float(np.max(onsets))
        frame_diff = max_onset * frame_diff / max_frame_diff
    else:
        frame_diff[:] = 0
    return np.maximum(onsets, frame_diff)


def output_to_notes_polyphonic(frames, onsets, onset_thresh, frame_thresh, min_note_len, melodia_trick=True, energy_tol=ENERGY_TOL):
    """移植自 basic_pitch.note_creation.output_to_notes_polyphonic（仅音符事件，不含 pitch bend）。"""
    import numpy as np

    n_frames = frames.shape[0]
    onsets = get_inferred_onsets(onsets, frames)
    peak_thresh_mat = np.zeros(onsets.shape, dtype=onsets.dtype)
    peaks = argrelmax_axis0(onsets)
    peak_thresh_mat[peaks] = onsets[peaks]
    onset_idx = np.where(peak_thresh_mat >= onset_thresh)
    onset_time_idx = onset_idx[0][::-1]
    onset_freq_idx = onset_idx[1][::-1]

    remaining_energy = frames.copy()
    note_events = []
    for note_start_idx, freq_idx in zip(onset_time_idx, onset_freq_idx):
        note_start_idx = int(note_start_idx)
        freq_idx = int(freq_idx)
        if note_start_idx >= n_frames - 1:
            continue
        i = note_start_idx + 1
        k = 0
        while i < n_frames - 1 and k < energy_tol:
            if remaining_energy[i, freq_idx] < frame_thresh:
                k += 1
            else:
                k = 0
            i += 1
        i -= k
        if i - note_start_idx <= min_note_len:
            continue
        remaining_energy[note_start_idx:i, freq_idx] = 0
        if freq_idx < MAX_FREQ_IDX:
            remaining_energy[note_start_idx:i, freq_idx + 1] = 0
        if freq_idx > 0:
            remaining_energy[note_start_idx:i, freq_idx - 1] = 0
        amplitude = float(np.mean(frames[note_start_idx:i, freq_idx]))
        note_events.append((note_start_idx, i, freq_idx + MIDI_OFFSET, amplitude))

    if melodia_trick:
        energy_shape = remaining_energy.shape
        guard = 0
        while float(np.max(remaining_energy)) > frame_thresh and guard < 4096:
            guard += 1
            i_mid, freq_idx = np.unravel_index(np.argmax(remaining_energy), energy_shape)
            i_mid = int(i_mid)
            freq_idx = int(freq_idx)
            remaining_energy[i_mid, freq_idx] = 0
            i = i_mid + 1
            k = 0
            while i < n_frames - 1 and k < energy_tol:
                if remaining_energy[i, freq_idx] < frame_thresh:
                    k += 1
                else:
                    k = 0
                remaining_energy[i, freq_idx] = 0
                if freq_idx < MAX_FREQ_IDX:
                    remaining_energy[i, freq_idx + 1] = 0
                if freq_idx > 0:
                    remaining_energy[i, freq_idx - 1] = 0
                i += 1
            i_end = i - 1 - k
            i = i_mid - 1
            k = 0
            while i > 0 and k < energy_tol:
                if remaining_energy[i, freq_idx] < frame_thresh:
                    k += 1
                else:
                    k = 0
                remaining_energy[i, freq_idx] = 0
                if freq_idx < MAX_FREQ_IDX:
                    remaining_energy[i, freq_idx + 1] = 0
                if freq_idx > 0:
                    remaining_energy[i, freq_idx - 1] = 0
                i -= 1
            i_start = i + 1 + k
            if i_start < 0:
                i_start = 0
            if i_end >= n_frames:
                i_end = n_frames - 1
            if i_end - i_start <= min_note_len:
                continue
            amplitude = float(np.mean(frames[i_start:i_end, freq_idx]))
            note_events.append((i_start, i_end, freq_idx + MIDI_OFFSET, amplitude))
    return note_events


def model_frames_to_time(n_frames):
    import numpy as np

    original_times = np.arange(n_frames, dtype=np.float64) * FFT_HOP / AUDIO_SAMPLE_RATE
    window_numbers = np.floor(np.arange(n_frames) / ANNOT_N_FRAMES)
    window_offset = (FFT_HOP / AUDIO_SAMPLE_RATE) * (ANNOT_N_FRAMES - (AUDIO_N_SAMPLES / FFT_HOP)) + 0.0018
    return original_times - (window_offset * window_numbers)


def merge_adjacent_same_pitch(notes, gap_tol=0.012):
    """合并同音高、首尾相接（帧级连续）的碎片音符，避免模型把长音拆成多个同音。"""
    groups = {}
    for note in notes:
        groups.setdefault(note["midi"], []).append(dict(note))
    merged = []
    for midi, group in groups.items():
        group.sort(key=lambda n: (n["start"], n["dur"]))
        current = None
        for note in group:
            if current is None:
                current = note
                continue
            current_end = current["start"] + current["dur"]
            note_end = note["start"] + note["dur"]
            if note["start"] <= current_end + gap_tol:
                new_end = max(current_end, note_end)
                total_dur = max(1e-6, new_end - current["start"])
                w_old = max(0.0, current_end - current["start"])
                w_new = max(0.0, new_end - min(note["start"], current_end))
                current["confidence"] = round3(clamp01(
                    (current["confidence"] * w_old + note["confidence"] * w_new) / max(1e-6, w_old + w_new)
                ))
                current["dur"] = round3(new_end - current["start"])
                # 置信度按时间加权后以时长归一，避免长音被碎片平均拉低过度
                if total_dur <= 0:
                    current["dur"] = note["dur"]
            else:
                merged.append(current)
                current = note
        if current is not None:
            merged.append(current)
    merged.sort(key=lambda n: (n["start"], -n["midi"]))
    return merged


def analyze_wav_bytes(raw, model_path):
    import numpy as np

    audio = read_wav_mono(raw)
    duration_sec = len(audio) / float(AUDIO_SAMPLE_RATE)
    output = run_model(audio, model_path)
    min_note_len = int(round(MIN_NOTE_LENGTH_MS / 1000 * (AUDIO_SAMPLE_RATE / FFT_HOP)))
    raw_events = output_to_notes_polyphonic(
        output["note"], output["onset"],
        onset_thresh=ONSET_THRESHOLD, frame_thresh=FRAME_THRESHOLD,
        min_note_len=min_note_len, melodia_trick=True,
    )
    times = model_frames_to_time(output["contour"].shape[0])
    notes = []
    for start_idx, end_idx, pitch, amplitude in raw_events:
        if start_idx < 0 or end_idx <= start_idx or end_idx >= len(times):
            continue
        start = float(times[start_idx])
        end = float(times[end_idx])
        if end <= 0 or start >= duration_sec:
            continue
        start = max(0.0, start)
        end = min(duration_sec, end)
        if end <= start:
            continue
        notes.append({
            "start": round3(start),
            "dur": round3(end - start),
            "midi": int(pitch),
            "confidence": round3(clamp01(amplitude)),
        })
    notes = merge_adjacent_same_pitch(notes)
    notes.sort(key=lambda n: (n["start"], -n["midi"]))
    truncated = len(notes) > MAX_NOTES
    if truncated:
        notes = notes[:MAX_NOTES]
    return {
        "ok": True,
        "readOnly": True,
        "engine": ENGINE,
        "model": MODEL_VERSION,
        "sampleRate": AUDIO_SAMPLE_RATE,
        "durationSec": round3(duration_sec),
        "noteCount": len(notes),
        "notesTruncated": truncated,
        "notes": notes,
        "limitations": [
            "Basic Pitch 为复音音符识别；结果仍可能有八度/和声误检，单音旋律轨会从复音结果提取顶线。",
            "只输出只读音符事件，不生成音频、不自动修改工程；需要你对照原音频确认后采用。",
            "不直接给出调性/和弦/速度；这些仍由本地 DSP 分析或你手动确认提供。",
        ],
    }


def health(model_path):
    import importlib

    result = {
        "ok": True,
        "available": False,
        "engine": ENGINE,
        "model": MODEL_VERSION,
        "modelPresent": Path(model_path).is_file(),
        "onnxruntime": "",
        "reason": "",
    }
    if not result["modelPresent"]:
        result["reason"] = "model_missing"
        return result
    try:
        ort = importlib.import_module("onnxruntime")
        importlib.import_module("numpy")
        result["onnxruntime"] = getattr(ort, "__version__", "")
    except Exception as err:
        result["reason"] = "dependency_missing: " + str(err)[:200]
        return result
    result["available"] = True
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=str(ROOT / "scripts" / "audio_model" / "nmp.onnx"))
    parser.add_argument("--health", action="store_true")
    args = parser.parse_args()
    try:
        if args.health:
            print(json.dumps(health(args.model), ensure_ascii=False))
            return 0
        raw = sys.stdin.buffer.read()
        if not raw:
            raise ValueError("empty audio input")
        result = analyze_wav_bytes(raw, args.model)
        print(json.dumps(result, ensure_ascii=False))
        return 0
    except Exception as err:
        print(json.dumps({"ok": False, "error": str(err)[:500]}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    sys.exit(main())
