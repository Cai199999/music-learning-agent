/* 自动生成：由 scripts/build-teaching-assets.js 从 manifest.json 生成，请勿手改 */
(function (root) {
  var manifest = {
  "schemaVersion": 1,
  "generatedAt": "2026-12-16T08:51:38.228Z",
  "title": "自建教学音频片段库（路线 1：MIDI + 程序合成）",
  "licenseNote": "所有音频与 MIDI 均由本脚本程序合成，不含第三方录音/采样；标记 original-synthetic-cc0。",
  "sampleRate": 16000,
  "format": "wav-16bit-mono",
  "layers": {
    "A": {
      "description": "教学原子片段：单音/音程/音阶/分解和弦/节奏型，0.5–3 秒",
      "count": 14
    },
    "B": {
      "description": "旋律动机/乐句：4–8 小节可循环，5–20 秒，含 4/4、3/4 与 6/8 拍",
      "count": 17
    },
    "C": {
      "description": "风格示范短曲：20–60 秒，后续手工/授权制作，未包含在本批次",
      "count": 0
    }
  },
  "assets": [
    {
      "id": "single-c4",
      "layer": "A",
      "title": "单音 C4",
      "category": "note",
      "description": "一个清晰的 C4 单音（1 秒），用于音高与音色辨认。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 4,
          "degree": null
        }
      ],
      "noteNames": [
        "C4"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/single-c4.wav",
      "midi": "midi/single-c4.mid",
      "audioBytes": 32044,
      "midiBytes": 50,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "inspiration_route",
        "audio_capture",
        "listening_transcription"
      ],
      "tags": [
        "single-note",
        "c4"
      ]
    },
    {
      "id": "single-a4",
      "layer": "A",
      "title": "单音 A4",
      "category": "note",
      "description": "标准音 A4（440Hz）单音，用于音高参考。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "A 小调",
      "scale": "A minor",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1,
          "midi": 69,
          "name": "A4",
          "step": 0,
          "len": 4,
          "degree": null
        }
      ],
      "noteNames": [
        "A4"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/single-a4.wav",
      "midi": "midi/single-a4.mid",
      "audioBytes": 32044,
      "midiBytes": 50,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "inspiration_route",
        "audio_capture",
        "listening_transcription"
      ],
      "tags": [
        "single-note",
        "a4"
      ]
    },
    {
      "id": "interval-major-third",
      "layer": "A",
      "title": "大三度 C4 → E4",
      "category": "interval",
      "description": "先 C4 后 E4，相邻音程 4 个半音。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 64,
          "name": "E4",
          "step": 2,
          "len": 2,
          "degree": "3"
        }
      ],
      "noteNames": [
        "C4",
        "E4"
      ],
      "intervalSemitones": 4,
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/interval-major-third.wav",
      "midi": "midi/interval-major-third.mid",
      "audioBytes": 32044,
      "midiBytes": 59,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "listening_transcription"
      ],
      "tags": [
        "interval",
        "major-third"
      ]
    },
    {
      "id": "interval-minor-third",
      "layer": "A",
      "title": "小三度 C4 → Eb4",
      "category": "interval",
      "description": "先 C4 后 Eb4，相邻音程 3 个半音。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 63,
          "name": "D#4",
          "step": 2,
          "len": 2,
          "degree": "b3"
        }
      ],
      "noteNames": [
        "C4",
        "D#4"
      ],
      "intervalSemitones": 3,
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/interval-minor-third.wav",
      "midi": "midi/interval-minor-third.mid",
      "audioBytes": 32044,
      "midiBytes": 59,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "listening_transcription",
        "lyrics_vocal"
      ],
      "tags": [
        "interval",
        "minor-third"
      ]
    },
    {
      "id": "interval-perfect-fifth",
      "layer": "A",
      "title": "纯五度 C4 → G4",
      "category": "interval",
      "description": "先 C4 后 G4，相邻音程 7 个半音。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "step": 2,
          "len": 2,
          "degree": "5"
        }
      ],
      "noteNames": [
        "C4",
        "G4"
      ],
      "intervalSemitones": 7,
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/interval-perfect-fifth.wav",
      "midi": "midi/interval-perfect-fifth.mid",
      "audioBytes": 32044,
      "midiBytes": 59,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton"
      ],
      "tags": [
        "interval",
        "perfect-fifth"
      ]
    },
    {
      "id": "scale-c-major-up",
      "layer": "A",
      "title": "C 大调音阶上行",
      "category": "scale",
      "description": "C4 到 C5 的 C 大调自然音阶（上行）。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 1,
          "degree": "1"
        },
        {
          "startSec": 0.25,
          "durSec": 0.25,
          "midi": 62,
          "name": "D4",
          "step": 1,
          "len": 1,
          "degree": "2"
        },
        {
          "startSec": 0.5,
          "durSec": 0.25,
          "midi": 64,
          "name": "E4",
          "step": 2,
          "len": 1,
          "degree": "3"
        },
        {
          "startSec": 0.75,
          "durSec": 0.25,
          "midi": 65,
          "name": "F4",
          "step": 3,
          "len": 1,
          "degree": "4"
        },
        {
          "startSec": 1,
          "durSec": 0.25,
          "midi": 67,
          "name": "G4",
          "step": 4,
          "len": 1,
          "degree": "5"
        },
        {
          "startSec": 1.25,
          "durSec": 0.25,
          "midi": 69,
          "name": "A4",
          "step": 5,
          "len": 1,
          "degree": "6"
        },
        {
          "startSec": 1.5,
          "durSec": 0.25,
          "midi": 71,
          "name": "B4",
          "step": 6,
          "len": 1,
          "degree": "7"
        },
        {
          "startSec": 1.75,
          "durSec": 0.25,
          "midi": 72,
          "name": "C5",
          "step": 7,
          "len": 1,
          "degree": "8"
        }
      ],
      "noteNames": [
        "C4",
        "D4",
        "E4",
        "F4",
        "G4",
        "A4",
        "B4",
        "C5"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/scale-c-major-up.wav",
      "midi": "midi/scale-c-major-up.mid",
      "audioBytes": 64044,
      "midiBytes": 113,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton",
        "final_export"
      ],
      "tags": [
        "scale",
        "c-major"
      ]
    },
    {
      "id": "scale-a-natural-minor-up",
      "layer": "A",
      "title": "A 自然小调音阶上行",
      "category": "scale",
      "description": "A3 到 A4 的 A 自然小调音阶（上行）。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "A 小调",
      "scale": "A minor",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.25,
          "midi": 57,
          "name": "A3",
          "step": 0,
          "len": 1,
          "degree": "1"
        },
        {
          "startSec": 0.25,
          "durSec": 0.25,
          "midi": 59,
          "name": "B3",
          "step": 1,
          "len": 1,
          "degree": "2"
        },
        {
          "startSec": 0.5,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 2,
          "len": 1,
          "degree": "3"
        },
        {
          "startSec": 0.75,
          "durSec": 0.25,
          "midi": 62,
          "name": "D4",
          "step": 3,
          "len": 1,
          "degree": "4"
        },
        {
          "startSec": 1,
          "durSec": 0.25,
          "midi": 64,
          "name": "E4",
          "step": 4,
          "len": 1,
          "degree": "5"
        },
        {
          "startSec": 1.25,
          "durSec": 0.25,
          "midi": 65,
          "name": "F4",
          "step": 5,
          "len": 1,
          "degree": "6"
        },
        {
          "startSec": 1.5,
          "durSec": 0.25,
          "midi": 67,
          "name": "G4",
          "step": 6,
          "len": 1,
          "degree": "7"
        },
        {
          "startSec": 1.75,
          "durSec": 0.25,
          "midi": 69,
          "name": "A4",
          "step": 7,
          "len": 1,
          "degree": "8"
        }
      ],
      "noteNames": [
        "A3",
        "B3",
        "C4",
        "D4",
        "E4",
        "F4",
        "G4",
        "A4"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/scale-a-natural-minor-up.wav",
      "midi": "midi/scale-a-natural-minor-up.mid",
      "audioBytes": 64044,
      "midiBytes": 113,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton",
        "version_review"
      ],
      "tags": [
        "scale",
        "a-minor"
      ]
    },
    {
      "id": "arpeggio-c-major-triad",
      "layer": "A",
      "title": "C 大三和弦分解",
      "category": "arpeggio",
      "description": "C4 → E4 → G4 → C5 的分解和弦。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 64,
          "name": "E4",
          "step": 2,
          "len": 2,
          "degree": "3"
        },
        {
          "startSec": 1,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "step": 4,
          "len": 2,
          "degree": "5"
        },
        {
          "startSec": 1.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "step": 6,
          "len": 2,
          "degree": "8"
        }
      ],
      "noteNames": [
        "C4",
        "E4",
        "G4",
        "C5"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/arpeggio-c-major-triad.wav",
      "midi": "midi/arpeggio-c-major-triad.mid",
      "audioBytes": 64044,
      "midiBytes": 77,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "harmony_skeleton",
        "arrangement_layers"
      ],
      "tags": [
        "arpeggio",
        "c-major"
      ]
    },
    {
      "id": "arpeggio-a-minor-triad",
      "layer": "A",
      "title": "A 小三和弦分解",
      "category": "arpeggio",
      "description": "A3 → C4 → E4 → A4 的分解和弦。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "A 小调",
      "scale": "A minor",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 57,
          "name": "A3",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 2,
          "len": 2,
          "degree": "b3"
        },
        {
          "startSec": 1,
          "durSec": 0.5,
          "midi": 64,
          "name": "E4",
          "step": 4,
          "len": 2,
          "degree": "5"
        },
        {
          "startSec": 1.5,
          "durSec": 0.5,
          "midi": 69,
          "name": "A4",
          "step": 6,
          "len": 2,
          "degree": "8"
        }
      ],
      "noteNames": [
        "A3",
        "C4",
        "E4",
        "A4"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/arpeggio-a-minor-triad.wav",
      "midi": "midi/arpeggio-a-minor-triad.mid",
      "audioBytes": 64044,
      "midiBytes": 77,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "harmony_skeleton",
        "arrangement_layers"
      ],
      "tags": [
        "arpeggio",
        "a-minor"
      ]
    },
    {
      "id": "rhythm-eighths-c4",
      "layer": "A",
      "title": "八分音符节奏型（C4）",
      "category": "rhythm",
      "description": "每小节 8 个均匀八分音符，用于节奏与拍点辨认。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 0.25,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 1,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 0.5,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 2,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 0.75,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 3,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 4,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1.25,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 5,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1.5,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 6,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1.75,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 7,
          "len": 1,
          "degree": null
        }
      ],
      "noteNames": [
        "C4",
        "C4",
        "C4",
        "C4",
        "C4",
        "C4",
        "C4",
        "C4"
      ],
      "rhythm": "eighth",
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/rhythm-eighths-c4.wav",
      "midi": "midi/rhythm-eighths-c4.mid",
      "audioBytes": 64044,
      "midiBytes": 113,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "rhythm_groove",
        "timeline_edit"
      ],
      "tags": [
        "rhythm",
        "eighth"
      ]
    },
    {
      "id": "rhythm-quarters-c4",
      "layer": "A",
      "title": "四分音符节奏型（C4）",
      "category": "rhythm",
      "description": "每小节 4 个均匀四分音符（每音占 2 个八分格）。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": null
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 2,
          "len": 2,
          "degree": null
        },
        {
          "startSec": 1,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 4,
          "len": 2,
          "degree": null
        },
        {
          "startSec": 1.5,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 6,
          "len": 2,
          "degree": null
        }
      ],
      "noteNames": [
        "C4",
        "C4",
        "C4",
        "C4"
      ],
      "rhythm": "quarter",
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/rhythm-quarters-c4.wav",
      "midi": "midi/rhythm-quarters-c4.mid",
      "audioBytes": 64044,
      "midiBytes": 77,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "rhythm_groove",
        "timeline_edit"
      ],
      "tags": [
        "rhythm",
        "quarter"
      ]
    },
    {
      "id": "motif-c-major-100bpm-4bars",
      "layer": "B",
      "title": "C 大调 4 小节动机（C–Am–F–G，100 BPM）",
      "category": "motif",
      "description": "4 小节可循环乐句：主旋律 + 柔和和弦 + 低音根音；适合练习动机重复与和弦感知。",
      "durationSec": 9.6,
      "bpm": 100,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.6,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.6,
          "durSec": 0.6,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.2,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 1.8,
          "durSec": 0.6,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 2.4,
          "durSec": 1.2,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 3.6,
          "durSec": 0.6,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 4.2,
          "durSec": 0.6,
          "midi": 64,
          "name": "E4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 4.8,
          "durSec": 0.6,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 5.4,
          "durSec": 0.6,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 6.6,
          "durSec": 0.6,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 7.2,
          "durSec": 0.6,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 7.8,
          "durSec": 0.6,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 8.4,
          "durSec": 1.2,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 9.6,
        "startSample": 0,
        "endSample": 153600,
        "loopable": true
      },
      "audio": "audio/motif-c-major-100bpm-4bars.wav",
      "midi": "midi/motif-c-major-100bpm-4bars.mid",
      "audioBytes": 307244,
      "midiBytes": 295,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "inspiration_route",
        "song_sections",
        "final_export"
      ],
      "tags": [
        "motif",
        "loop",
        "c-major",
        "1645"
      ]
    },
    {
      "id": "motif-a-minor-90bpm-4bars",
      "layer": "B",
      "title": "A 小调 4 小节动机（Am–F–C–G，90 BPM）",
      "category": "motif",
      "description": "较慢的 A 小调 4 小节循环乐句，适合练习留白、下行与情绪收束。",
      "durationSec": 10.667,
      "bpm": 90,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "A 小调",
      "scale": "A minor",
      "chords": [
        "Am",
        "F",
        "C",
        "G"
      ],
      "bass": [
        "A2",
        "F2",
        "C3",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1.333,
          "midi": 69,
          "name": "A4",
          "bar": 0,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 1.333,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 2,
          "durSec": 0.667,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 2.667,
          "durSec": 1.333,
          "midi": 65,
          "name": "F4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 4,
          "durSec": 0.667,
          "midi": 64,
          "name": "E4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 4.667,
          "durSec": 0.667,
          "midi": 62,
          "name": "D4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 64,
          "name": "E4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 1.333,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.667,
          "durSec": 0.667,
          "midi": 69,
          "name": "A4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.333,
          "durSec": 1.333,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 10.667,
        "startSample": 0,
        "endSample": 170667,
        "loopable": true
      },
      "audio": "audio/motif-a-minor-90bpm-4bars.wav",
      "midi": "midi/motif-a-minor-90bpm-4bars.mid",
      "audioBytes": 341378,
      "midiBytes": 277,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "lyrics_vocal",
        "version_review"
      ],
      "tags": [
        "motif",
        "loop",
        "a-minor",
        "slow"
      ]
    },
    {
      "id": "motif-g-major-120bpm-4bars",
      "layer": "B",
      "title": "G 大调 6-4-1-5 动机（120 BPM）",
      "category": "motif",
      "description": "G 大调 4 小节循环：Em–C–G–D 进行，对应《晴天》类 6-4-1-5 循环的练习模板。",
      "durationSec": 8,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "G 大调",
      "scale": "G major",
      "chords": [
        "Em",
        "C",
        "G",
        "D"
      ],
      "bass": [
        "E3",
        "C3",
        "G2",
        "D3"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1,
          "durSec": 1,
          "midi": 76,
          "name": "E5",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2,
          "durSec": 0.5,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 2.5,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 3.5,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 4.5,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 5,
          "durSec": 1,
          "midi": 79,
          "name": "G5",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 6,
          "durSec": 0.5,
          "midi": 78,
          "name": "F#5",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6.5,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 7,
          "durSec": 1,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 8,
        "startSample": 0,
        "endSample": 128000,
        "loopable": true
      },
      "audio": "audio/motif-g-major-120bpm-4bars.wav",
      "midi": "midi/motif-g-major-120bpm-4bars.mid",
      "audioBytes": 256044,
      "midiBytes": 286,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton",
        "version_review"
      ],
      "tags": [
        "motif",
        "loop",
        "g-major",
        "6415"
      ]
    },
    {
      "id": "phrase-c-major-1645-120bpm-8bars",
      "layer": "B",
      "title": "C 大调 8 小节乐句（1645，120 BPM）",
      "category": "motif",
      "description": "8 小节可循环乐句，C–Am–F–G 进行重复两次，适合练习 8 小节结构与段落。",
      "durationSec": 16,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 8,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G",
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2",
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1,
          "durSec": 1,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2,
          "durSec": 0.5,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 2.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3,
          "durSec": 1,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 4,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 4.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 5,
          "durSec": 1,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 6,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6.5,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 7,
          "durSec": 1,
          "midi": 64,
          "name": "E4",
          "bar": 3,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 4,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.5,
          "durSec": 0.5,
          "midi": 76,
          "name": "E5",
          "bar": 4,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9,
          "durSec": 1,
          "midi": 79,
          "name": "G5",
          "bar": 4,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 10,
          "durSec": 0.5,
          "midi": 76,
          "name": "E5",
          "bar": 5,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 10.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 5,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 11,
          "durSec": 1,
          "midi": 69,
          "name": "A4",
          "bar": 5,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 12,
          "durSec": 0.5,
          "midi": 69,
          "name": "A4",
          "bar": 6,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 12.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 13,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 6,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 13.5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 14,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 7,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 14.5,
          "durSec": 0.5,
          "midi": 74,
          "name": "D5",
          "bar": 7,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 15,
          "durSec": 1,
          "midi": 72,
          "name": "C5",
          "bar": 7,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 16,
        "startSample": 0,
        "endSample": 256000,
        "loopable": true
      },
      "audio": "audio/phrase-c-major-1645-120bpm-8bars.wav",
      "midi": "midi/phrase-c-major-1645-120bpm-8bars.mid",
      "audioBytes": 512044,
      "midiBytes": 522,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "song_sections",
        "arrangement_layers",
        "lyrics_vocal",
        "final_export"
      ],
      "tags": [
        "phrase",
        "loop",
        "c-major",
        "8-bars",
        "1645"
      ]
    },
    {
      "id": "motif-borrowed-cmajor-100bpm-4bars",
      "layer": "B",
      "title": "C 大调借用和弦动机（C–Am–Ab–Eb，100 BPM）",
      "category": "motif",
      "description": "4 小节循环：第 3–4 小节借用同主音小调和弦 Ab（♭VI）与 Eb（♭III），用于借用和弦课示例。",
      "durationSec": 9.6,
      "bpm": 100,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "Ab",
        "Eb"
      ],
      "bass": [
        "C3",
        "A2",
        "Ab2",
        "Eb3"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1.2,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 1.2,
          "durSec": 1.2,
          "midi": 76,
          "name": "E5",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.4,
          "durSec": 0.6,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 3,
          "durSec": 0.6,
          "midi": 74,
          "name": "D5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3.6,
          "durSec": 1.2,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 4.8,
          "durSec": 0.6,
          "midi": 75,
          "name": "D#5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 5.4,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 1.2,
          "midi": 68,
          "name": "G#4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 7.2,
          "durSec": 0.6,
          "midi": 70,
          "name": "A#4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 7.8,
          "durSec": 0.6,
          "midi": 75,
          "name": "D#5",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 8.4,
          "durSec": 1.2,
          "midi": 72,
          "name": "C5",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 9.6,
        "startSample": 0,
        "endSample": 153600,
        "loopable": true
      },
      "audio": "audio/motif-borrowed-cmajor-100bpm-4bars.wav",
      "midi": "midi/motif-borrowed-cmajor-100bpm-4bars.mid",
      "audioBytes": 307244,
      "midiBytes": 268,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "harmony_skeleton",
        "song_sections",
        "mix_diagnosis"
      ],
      "tags": [
        "motif",
        "loop",
        "c-major",
        "borrowed-chord"
      ]
    },
    {
      "id": "motif-c-major-waltz-3-4-90bpm-4bars",
      "layer": "B",
      "title": "C 大调 3/4 华尔兹动机（C–Am–F–G，90 BPM）",
      "category": "motif",
      "description": "3/4 拍 4 小节循环乐句：每小节 3 拍（6 个八分格），适合感知三拍子律动与强-弱-弱。",
      "durationSec": 8,
      "bpm": 90,
      "meter": "3/4",
      "stepsPerBar": 6,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.667,
          "durSec": 0.667,
          "midi": 76,
          "name": "E5",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.333,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 2,
          "durSec": 0.667,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 2.667,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3.333,
          "durSec": 0.667,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 0.667,
          "midi": 77,
          "name": "F5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 4.667,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 7.333,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 3,
          "step": 4,
          "len": 2
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 8,
        "startSample": 0,
        "endSample": 128000,
        "loopable": true
      },
      "audio": "audio/motif-c-major-waltz-3-4-90bpm-4bars.wav",
      "midi": "midi/motif-c-major-waltz-3-4-90bpm-4bars.mid",
      "audioBytes": 256044,
      "midiBytes": 277,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "rhythm_groove",
        "melody_motif"
      ],
      "tags": [
        "motif",
        "loop",
        "c-major",
        "waltz",
        "3-4"
      ]
    },
    {
      "id": "motif-a-minor-6-8-100bpm-4bars",
      "layer": "B",
      "title": "A 小调 6/8 动机（Am–F–C–G，100 BPM）",
      "category": "motif",
      "description": "6/8 拍 4 小节循环乐句：每小节 6 个八分音符按 3+3 分成两大拍（附点四分音符律动），与 3/4 的 2+2+2 形成对比。",
      "durationSec": 7.2,
      "bpm": 100,
      "meter": "6/8",
      "stepsPerBar": 6,
      "bars": 4,
      "key": "A 小调",
      "scale": "A minor",
      "chords": [
        "Am",
        "F",
        "C",
        "G"
      ],
      "bass": [
        "A2",
        "F2",
        "C3",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.9,
          "midi": 69,
          "name": "A4",
          "bar": 0,
          "step": 0,
          "len": 3
        },
        {
          "startSec": 0.9,
          "durSec": 0.9,
          "midi": 76,
          "name": "E5",
          "bar": 0,
          "step": 3,
          "len": 3
        },
        {
          "startSec": 1.8,
          "durSec": 0.9,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 0,
          "len": 3
        },
        {
          "startSec": 2.7,
          "durSec": 0.9,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 3,
          "len": 3
        },
        {
          "startSec": 3.6,
          "durSec": 0.9,
          "midi": 64,
          "name": "E4",
          "bar": 2,
          "step": 0,
          "len": 3
        },
        {
          "startSec": 4.5,
          "durSec": 0.9,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 3,
          "len": 3
        },
        {
          "startSec": 5.4,
          "durSec": 0.9,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 3
        },
        {
          "startSec": 6.3,
          "durSec": 0.9,
          "midi": 69,
          "name": "A4",
          "bar": 3,
          "step": 3,
          "len": 3
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 7.2,
        "startSample": 0,
        "endSample": 115200,
        "loopable": true
      },
      "audio": "audio/motif-a-minor-6-8-100bpm-4bars.wav",
      "midi": "midi/motif-a-minor-6-8-100bpm-4bars.mid",
      "audioBytes": 230444,
      "midiBytes": 241,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "rhythm_groove",
        "melody_motif"
      ],
      "tags": [
        "motif",
        "loop",
        "a-minor",
        "6-8",
        "compound"
      ]
    },
    {
      "id": "interval-major-second",
      "layer": "A",
      "title": "大二度 C4 → D4",
      "category": "interval",
      "description": "先 C4 后 D4，相邻音程 2 个半音，适合级进旋律听辨。",
      "durationSec": 1,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "零基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 2,
          "degree": "1"
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 62,
          "name": "D4",
          "step": 2,
          "len": 2,
          "degree": "2"
        }
      ],
      "noteNames": [
        "C4",
        "D4"
      ],
      "intervalSemitones": 2,
      "loop": {
        "startSec": 0,
        "endSec": 1,
        "startSample": 0,
        "endSample": 16000,
        "loopable": true
      },
      "audio": "audio/interval-major-second.wav",
      "midi": "midi/interval-major-second.mid",
      "audioBytes": 32044,
      "midiBytes": 59,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "listening_transcription",
        "melody_motif"
      ],
      "tags": [
        "interval",
        "major-second"
      ]
    },
    {
      "id": "scale-g-major-up",
      "layer": "A",
      "title": "G 大调音阶上行",
      "category": "scale",
      "description": "G3 到 G4 的 G 大调自然音阶（上行），用于 F# 音级与 G 大调色彩听辨。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "G 大调",
      "scale": "G major",
      "difficulty": "基础",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.25,
          "midi": 55,
          "name": "G3",
          "step": 0,
          "len": 1,
          "degree": "1"
        },
        {
          "startSec": 0.25,
          "durSec": 0.25,
          "midi": 57,
          "name": "A3",
          "step": 1,
          "len": 1,
          "degree": "2"
        },
        {
          "startSec": 0.5,
          "durSec": 0.25,
          "midi": 59,
          "name": "B3",
          "step": 2,
          "len": 1,
          "degree": "3"
        },
        {
          "startSec": 0.75,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 3,
          "len": 1,
          "degree": "4"
        },
        {
          "startSec": 1,
          "durSec": 0.25,
          "midi": 62,
          "name": "D4",
          "step": 4,
          "len": 1,
          "degree": "5"
        },
        {
          "startSec": 1.25,
          "durSec": 0.25,
          "midi": 64,
          "name": "E4",
          "step": 5,
          "len": 1,
          "degree": "6"
        },
        {
          "startSec": 1.5,
          "durSec": 0.25,
          "midi": 66,
          "name": "F#4",
          "step": 6,
          "len": 1,
          "degree": "7"
        },
        {
          "startSec": 1.75,
          "durSec": 0.25,
          "midi": 67,
          "name": "G4",
          "step": 7,
          "len": 1,
          "degree": "8"
        }
      ],
      "noteNames": [
        "G3",
        "A3",
        "B3",
        "C4",
        "D4",
        "E4",
        "F#4",
        "G4"
      ],
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/scale-g-major-up.wav",
      "midi": "midi/scale-g-major-up.mid",
      "audioBytes": 64044,
      "midiBytes": 113,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton"
      ],
      "tags": [
        "scale",
        "g-major"
      ]
    },
    {
      "id": "rhythm-syncopation-c4",
      "layer": "A",
      "title": "切分节奏型（C4）",
      "category": "rhythm",
      "description": "带休止与切分的八分音符型（第 2、4 拍错位），适合切分/律动感知与时间轴节奏对齐。",
      "durationSec": 2,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 1,
      "key": "C 大调",
      "scale": "C major",
      "difficulty": "进阶",
      "instrument": "synth-triangle",
      "timbre": "triangle",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 0,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 0.25,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 1,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 0.75,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 3,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 4,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1.5,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 6,
          "len": 1,
          "degree": null
        },
        {
          "startSec": 1.75,
          "durSec": 0.25,
          "midi": 60,
          "name": "C4",
          "step": 7,
          "len": 1,
          "degree": null
        }
      ],
      "noteNames": [
        "C4",
        "C4",
        "C4",
        "C4",
        "C4",
        "C4"
      ],
      "rhythm": "syncopation",
      "loop": {
        "startSec": 0,
        "endSec": 2,
        "startSample": 0,
        "endSample": 32000,
        "loopable": true
      },
      "audio": "audio/rhythm-syncopation-c4.wav",
      "midi": "midi/rhythm-syncopation-c4.mid",
      "audioBytes": 64044,
      "midiBytes": 97,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "syncopated",
      "skillIds": [
        "rhythm_groove",
        "timeline_edit"
      ],
      "tags": [
        "rhythm",
        "syncopation",
        "offbeat"
      ]
    },
    {
      "id": "motif-d-dorian-90bpm-4bars",
      "layer": "B",
      "title": "D 多利亚 4 小节动机（Dm–G–Dm–C，90 BPM）",
      "category": "motif",
      "description": "4 小节多利亚调式循环（D 小调带自然 6 级 B），适合对比小调/多利亚色彩与留白。",
      "durationSec": 10.667,
      "bpm": 90,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "D 多利亚",
      "scale": "D dorian",
      "chords": [
        "Dm",
        "G",
        "Dm",
        "C"
      ],
      "bass": [
        "D3",
        "G2",
        "D3",
        "C3"
      ],
      "difficulty": "进阶",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1.333,
          "midi": 62,
          "name": "D4",
          "bar": 0,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 1.333,
          "durSec": 0.667,
          "midi": 65,
          "name": "F4",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 2,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 2.667,
          "durSec": 1.333,
          "midi": 71,
          "name": "B4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 4,
          "durSec": 1.333,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 1.333,
          "midi": 62,
          "name": "D4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.667,
          "midi": 64,
          "name": "E4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.667,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.333,
          "durSec": 1.333,
          "midi": 62,
          "name": "D4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 10.667,
        "startSample": 0,
        "endSample": 170667,
        "loopable": true
      },
      "audio": "audio/motif-d-dorian-90bpm-4bars.wav",
      "midi": "midi/motif-d-dorian-90bpm-4bars.mid",
      "audioBytes": 341378,
      "midiBytes": 268,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "dorian",
      "skillIds": [
        "listening_transcription",
        "melody_motif",
        "harmony_skeleton"
      ],
      "tags": [
        "motif",
        "loop",
        "dorian",
        "modal",
        "slow"
      ]
    },
    {
      "id": "phrase-f-major-251-96bpm-8bars",
      "layer": "B",
      "title": "F 大调 8 小节 2-5-1 乐句（Gm–C–F–Dm，96 BPM）",
      "category": "motif",
      "description": "8 小节 2-5-1 进行乐句（Gm–C–F–Dm 两遍，末尾停留在 F），适合练习级数功能与和声解决。",
      "durationSec": 20,
      "bpm": 96,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 8,
      "key": "F 大调",
      "scale": "F major",
      "chords": [
        "Gm",
        "C",
        "F",
        "Dm",
        "Gm",
        "C",
        "F",
        "F"
      ],
      "bass": [
        "G2",
        "C3",
        "F2",
        "D3",
        "G2",
        "C3",
        "F2",
        "F2"
      ],
      "difficulty": "进阶",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.625,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.625,
          "durSec": 0.625,
          "midi": 70,
          "name": "A#4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.25,
          "durSec": 1.25,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.5,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 3.125,
          "durSec": 0.625,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3.75,
          "durSec": 1.25,
          "midi": 74,
          "name": "D5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 5,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 5.625,
          "durSec": 0.625,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.25,
          "durSec": 1.25,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 7.5,
          "durSec": 0.625,
          "midi": 69,
          "name": "A4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.125,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 8.75,
          "durSec": 1.25,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 10,
          "durSec": 0.625,
          "midi": 67,
          "name": "G4",
          "bar": 4,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 10.625,
          "durSec": 0.625,
          "midi": 70,
          "name": "A#4",
          "bar": 4,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 11.25,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 4,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 11.875,
          "durSec": 0.625,
          "midi": 74,
          "name": "D5",
          "bar": 4,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 12.5,
          "durSec": 1.25,
          "midi": 76,
          "name": "E5",
          "bar": 5,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 13.75,
          "durSec": 1.25,
          "midi": 72,
          "name": "C5",
          "bar": 5,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 15,
          "durSec": 0.625,
          "midi": 69,
          "name": "A4",
          "bar": 6,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 15.625,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 16.25,
          "durSec": 1.25,
          "midi": 77,
          "name": "F5",
          "bar": 6,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 17.5,
          "durSec": 0.625,
          "midi": 76,
          "name": "E5",
          "bar": 7,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 18.125,
          "durSec": 0.625,
          "midi": 72,
          "name": "C5",
          "bar": 7,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 18.75,
          "durSec": 1.25,
          "midi": 65,
          "name": "F4",
          "bar": 7,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 20,
        "startSample": 0,
        "endSample": 320000,
        "loopable": true
      },
      "audio": "audio/phrase-f-major-251-96bpm-8bars.wav",
      "midi": "midi/phrase-f-major-251-96bpm-8bars.mid",
      "audioBytes": 640044,
      "midiBytes": 513,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "gospel-folk",
      "skillIds": [
        "song_sections",
        "harmony_skeleton",
        "listening_transcription",
        "lyrics_vocal"
      ],
      "tags": [
        "phrase",
        "loop",
        "f-major",
        "251",
        "8-bars",
        "progression"
      ]
    },
    {
      "id": "phrase-c-major-verse-chorus-100bpm-8bars",
      "layer": "B",
      "title": "C 大调 8 小节主歌-副歌对比（100 BPM）",
      "category": "motif",
      "description": "前 4 小节克制（较低音区、较少音符），后 4 小节抬升并加密；适合练习 A/B 乐段、配器层次与二段式反差。",
      "durationSec": 19.2,
      "bpm": 100,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 8,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G",
        "F",
        "G",
        "C",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2",
        "F2",
        "G2",
        "C3",
        "G2"
      ],
      "difficulty": "基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1.2,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 1.2,
          "durSec": 1.2,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.4,
          "durSec": 1.2,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 3.6,
          "durSec": 1.2,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 4.8,
          "durSec": 1.2,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 6,
          "durSec": 1.2,
          "midi": 64,
          "name": "E4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 7.2,
          "durSec": 1.2,
          "midi": 62,
          "name": "D4",
          "bar": 3,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 8.4,
          "durSec": 1.2,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 9.6,
          "durSec": 0.6,
          "midi": 69,
          "name": "A4",
          "bar": 4,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 10.2,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 4,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 10.8,
          "durSec": 0.6,
          "midi": 77,
          "name": "F5",
          "bar": 4,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 11.4,
          "durSec": 0.6,
          "midi": 76,
          "name": "E5",
          "bar": 4,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 12,
          "durSec": 0.6,
          "midi": 74,
          "name": "D5",
          "bar": 5,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 12.6,
          "durSec": 0.6,
          "midi": 71,
          "name": "B4",
          "bar": 5,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 13.2,
          "durSec": 0.6,
          "midi": 74,
          "name": "D5",
          "bar": 5,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 13.8,
          "durSec": 0.6,
          "midi": 79,
          "name": "G5",
          "bar": 5,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 14.4,
          "durSec": 0.6,
          "midi": 76,
          "name": "E5",
          "bar": 6,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 15,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 15.6,
          "durSec": 0.6,
          "midi": 67,
          "name": "G4",
          "bar": 6,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 16.2,
          "durSec": 0.6,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 16.8,
          "durSec": 0.6,
          "midi": 74,
          "name": "D5",
          "bar": 7,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 17.4,
          "durSec": 0.6,
          "midi": 71,
          "name": "B4",
          "bar": 7,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 18,
          "durSec": 1.2,
          "midi": 67,
          "name": "G4",
          "bar": 7,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 19.2,
        "startSample": 0,
        "endSample": 307200,
        "loopable": true
      },
      "audio": "audio/phrase-c-major-verse-chorus-100bpm-8bars.wav",
      "midi": "midi/phrase-c-major-verse-chorus-100bpm-8bars.mid",
      "audioBytes": 614444,
      "midiBytes": 504,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "pop-ballad",
      "skillIds": [
        "song_sections",
        "arrangement_layers",
        "mix_balance",
        "lyrics_vocal",
        "listening_transcription"
      ],
      "tags": [
        "phrase",
        "loop",
        "c-major",
        "8-bars",
        "contrast",
        "layers",
        "warm"
      ]
    },
    {
      "id": "reference-dynamic-soft-90bpm-4bars",
      "layer": "B",
      "title": "C 大调动态参考（柔和低峰值版，90 BPM）",
      "category": "motif",
      "description": "与高动态版同旋律同速度，但峰值/整体能量更低；用于对比响度、动态与混音电平的听感差异（非成品母带）。",
      "durationSec": 10.667,
      "bpm": 90,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "进阶",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.667,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.333,
          "durSec": 1.333,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.667,
          "durSec": 0.667,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 3.333,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 1.333,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 1.333,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.667,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.333,
          "durSec": 1.333,
          "midi": 64,
          "name": "E4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 10.667,
        "startSample": 0,
        "endSample": 170667,
        "loopable": true
      },
      "audio": "audio/reference-dynamic-soft-90bpm-4bars.wav",
      "midi": "midi/reference-dynamic-soft-90bpm-4bars.mid",
      "audioBytes": 341378,
      "midiBytes": 277,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "reference",
      "skillIds": [
        "mix_balance",
        "mix_diagnosis",
        "mastering_loudness"
      ],
      "tags": [
        "reference",
        "dynamic",
        "loudness",
        "c-major",
        "compare"
      ]
    },
    {
      "id": "reference-dynamic-loud-90bpm-4bars",
      "layer": "B",
      "title": "C 大调动态参考（高能量峰值版，90 BPM）",
      "category": "motif",
      "description": "与柔和版同旋律同速度，但峰值/整体能量更高；用于对比响度与动态差异（非成品母带）。",
      "durationSec": 10.667,
      "bpm": 90,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "进阶",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.667,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.333,
          "durSec": 1.333,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.667,
          "durSec": 0.667,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 3.333,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 1.333,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 1.333,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.667,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.333,
          "durSec": 1.333,
          "midi": 64,
          "name": "E4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 10.667,
        "startSample": 0,
        "endSample": 170667,
        "loopable": true
      },
      "audio": "audio/reference-dynamic-loud-90bpm-4bars.wav",
      "midi": "midi/reference-dynamic-loud-90bpm-4bars.mid",
      "audioBytes": 341378,
      "midiBytes": 277,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "reference",
      "skillIds": [
        "mix_balance",
        "mix_diagnosis",
        "mastering_loudness"
      ],
      "tags": [
        "reference",
        "dynamic",
        "loudness",
        "c-major",
        "compare"
      ]
    },
    {
      "id": "motif-c-major-70bpm-4bars",
      "layer": "B",
      "title": "C 大调 4 小节动机（70 BPM 慢速版）",
      "category": "motif",
      "description": "4 小节可循环乐句：主旋律 + 柔和和弦 + 低音根音；适合练习动机重复与和弦感知。（70 BPM 变速版）",
      "durationSec": 13.714,
      "bpm": 70,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.857,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.857,
          "durSec": 0.857,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.714,
          "durSec": 0.857,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 2.571,
          "durSec": 0.857,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 3.429,
          "durSec": 1.714,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 5.143,
          "durSec": 0.857,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.857,
          "midi": 64,
          "name": "E4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 6.857,
          "durSec": 0.857,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 7.714,
          "durSec": 0.857,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 8.571,
          "durSec": 0.857,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 9.429,
          "durSec": 0.857,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 10.286,
          "durSec": 0.857,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 11.143,
          "durSec": 0.857,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 12,
          "durSec": 1.714,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 13.714,
        "startSample": 0,
        "endSample": 219429,
        "loopable": true
      },
      "audio": "audio/motif-c-major-70bpm-4bars.wav",
      "midi": "midi/motif-c-major-70bpm-4bars.mid",
      "audioBytes": 438902,
      "midiBytes": 295,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "inspiration_route",
        "song_sections",
        "final_export"
      ],
      "tags": [
        "motif",
        "loop",
        "c-major",
        "1645",
        "tempo-variant"
      ]
    },
    {
      "id": "motif-c-major-120bpm-4bars",
      "layer": "B",
      "title": "C 大调 4 小节动机（120 BPM 快速版）",
      "category": "motif",
      "description": "4 小节可循环乐句：主旋律 + 柔和和弦 + 低音根音；适合练习动机重复与和弦感知。（120 BPM 变速版）",
      "durationSec": 8,
      "bpm": 120,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.5,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.5,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 1.5,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 2,
          "durSec": 1,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 3,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 3.5,
          "durSec": 0.5,
          "midi": 64,
          "name": "E4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 0.5,
          "midi": 65,
          "name": "F4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 4.5,
          "durSec": 0.5,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 5,
          "durSec": 0.5,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 5.5,
          "durSec": 0.5,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.5,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6.5,
          "durSec": 0.5,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 7,
          "durSec": 1,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 8,
        "startSample": 0,
        "endSample": 128000,
        "loopable": true
      },
      "audio": "audio/motif-c-major-120bpm-4bars.wav",
      "midi": "midi/motif-c-major-120bpm-4bars.mid",
      "audioBytes": 256044,
      "midiBytes": 295,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "inspiration_route",
        "song_sections",
        "final_export"
      ],
      "tags": [
        "motif",
        "loop",
        "c-major",
        "1645",
        "tempo-variant"
      ]
    },
    {
      "id": "motif-a-minor-70bpm-4bars",
      "layer": "B",
      "title": "A 小调 4 小节动机（70 BPM 慢速版）",
      "category": "motif",
      "description": "较慢的 A 小调 4 小节循环乐句，适合练习留白、下行与情绪收束。（70 BPM 变速版）",
      "durationSec": 13.714,
      "bpm": 70,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "A 小调",
      "scale": "A minor",
      "chords": [
        "Am",
        "F",
        "C",
        "G"
      ],
      "bass": [
        "A2",
        "F2",
        "C3",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 1.714,
          "midi": 69,
          "name": "A4",
          "bar": 0,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 1.714,
          "durSec": 0.857,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 2.571,
          "durSec": 0.857,
          "midi": 64,
          "name": "E4",
          "bar": 0,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 3.429,
          "durSec": 1.714,
          "midi": 65,
          "name": "F4",
          "bar": 1,
          "step": 0,
          "len": 4
        },
        {
          "startSec": 5.143,
          "durSec": 0.857,
          "midi": 64,
          "name": "E4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.857,
          "midi": 62,
          "name": "D4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 6.857,
          "durSec": 0.857,
          "midi": 64,
          "name": "E4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 7.714,
          "durSec": 0.857,
          "midi": 67,
          "name": "G4",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 8.571,
          "durSec": 1.714,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 10.286,
          "durSec": 0.857,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 11.143,
          "durSec": 0.857,
          "midi": 69,
          "name": "A4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 12,
          "durSec": 1.714,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 13.714,
        "startSample": 0,
        "endSample": 219429,
        "loopable": true
      },
      "audio": "audio/motif-a-minor-70bpm-4bars.wav",
      "midi": "midi/motif-a-minor-70bpm-4bars.mid",
      "audioBytes": 438902,
      "midiBytes": 277,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "lyrics_vocal",
        "version_review"
      ],
      "tags": [
        "motif",
        "loop",
        "a-minor",
        "slow",
        "tempo-variant"
      ]
    },
    {
      "id": "motif-g-major-90bpm-4bars",
      "layer": "B",
      "title": "G 大调 6-4-1-5 动机（90 BPM 中速版）",
      "category": "motif",
      "description": "G 大调 4 小节循环：Em–C–G–D 进行，对应《晴天》类 6-4-1-5 循环的练习模板。（90 BPM 变速版）",
      "durationSec": 10.667,
      "bpm": 90,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 4,
      "key": "G 大调",
      "scale": "G major",
      "chords": [
        "Em",
        "C",
        "G",
        "D"
      ],
      "bass": [
        "E3",
        "C3",
        "G2",
        "D3"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.667,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.333,
          "durSec": 1.333,
          "midi": 76,
          "name": "E5",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.667,
          "durSec": 0.667,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 3.333,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 4,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 1,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 4.667,
          "durSec": 0.667,
          "midi": 67,
          "name": "G4",
          "bar": 1,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 5.333,
          "durSec": 0.667,
          "midi": 71,
          "name": "B4",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 6,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 6.667,
          "durSec": 1.333,
          "midi": 79,
          "name": "G5",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8,
          "durSec": 0.667,
          "midi": 78,
          "name": "F#5",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 8.667,
          "durSec": 0.667,
          "midi": 74,
          "name": "D5",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.333,
          "durSec": 1.333,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 10.667,
        "startSample": 0,
        "endSample": 170667,
        "loopable": true
      },
      "audio": "audio/motif-g-major-90bpm-4bars.wav",
      "midi": "midi/motif-g-major-90bpm-4bars.mid",
      "audioBytes": 341378,
      "midiBytes": 286,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "melody_motif",
        "harmony_skeleton",
        "version_review"
      ],
      "tags": [
        "motif",
        "loop",
        "g-major",
        "6415",
        "tempo-variant"
      ]
    },
    {
      "id": "phrase-c-major-1645-110bpm-8bars",
      "layer": "B",
      "title": "C 大调 8 小节乐句（1645，110 BPM）",
      "category": "motif",
      "description": "8 小节可循环乐句，C–Am–F–G 进行重复两次，适合练习 8 小节结构与段落。（110 BPM 变速版）",
      "durationSec": 17.455,
      "bpm": 110,
      "meter": "4/4",
      "stepsPerBar": 8,
      "bars": 8,
      "key": "C 大调",
      "scale": "C major",
      "chords": [
        "C",
        "Am",
        "F",
        "G",
        "C",
        "Am",
        "F",
        "G"
      ],
      "bass": [
        "C3",
        "A2",
        "F2",
        "G2",
        "C3",
        "A2",
        "F2",
        "G2"
      ],
      "difficulty": "零基础",
      "instrument": "synth+chord-pad",
      "notes": [
        {
          "startSec": 0,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 0,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 0.545,
          "durSec": 0.545,
          "midi": 71,
          "name": "B4",
          "bar": 0,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 1.091,
          "durSec": 1.091,
          "midi": 67,
          "name": "G4",
          "bar": 0,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 2.182,
          "durSec": 0.545,
          "midi": 69,
          "name": "A4",
          "bar": 1,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 2.727,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 1,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 3.273,
          "durSec": 1.091,
          "midi": 76,
          "name": "E5",
          "bar": 1,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 4.364,
          "durSec": 0.545,
          "midi": 74,
          "name": "D5",
          "bar": 2,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 4.909,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 2,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 5.455,
          "durSec": 1.091,
          "midi": 69,
          "name": "A4",
          "bar": 2,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 6.545,
          "durSec": 0.545,
          "midi": 71,
          "name": "B4",
          "bar": 3,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 7.091,
          "durSec": 0.545,
          "midi": 67,
          "name": "G4",
          "bar": 3,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 7.636,
          "durSec": 1.091,
          "midi": 64,
          "name": "E4",
          "bar": 3,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 8.727,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 4,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 9.273,
          "durSec": 0.545,
          "midi": 76,
          "name": "E5",
          "bar": 4,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 9.818,
          "durSec": 1.091,
          "midi": 79,
          "name": "G5",
          "bar": 4,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 10.909,
          "durSec": 0.545,
          "midi": 76,
          "name": "E5",
          "bar": 5,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 11.455,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 5,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 12,
          "durSec": 1.091,
          "midi": 69,
          "name": "A4",
          "bar": 5,
          "step": 4,
          "len": 4
        },
        {
          "startSec": 13.091,
          "durSec": 0.545,
          "midi": 69,
          "name": "A4",
          "bar": 6,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 13.636,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 14.182,
          "durSec": 0.545,
          "midi": 74,
          "name": "D5",
          "bar": 6,
          "step": 4,
          "len": 2
        },
        {
          "startSec": 14.727,
          "durSec": 0.545,
          "midi": 72,
          "name": "C5",
          "bar": 6,
          "step": 6,
          "len": 2
        },
        {
          "startSec": 15.273,
          "durSec": 0.545,
          "midi": 71,
          "name": "B4",
          "bar": 7,
          "step": 0,
          "len": 2
        },
        {
          "startSec": 15.818,
          "durSec": 0.545,
          "midi": 74,
          "name": "D5",
          "bar": 7,
          "step": 2,
          "len": 2
        },
        {
          "startSec": 16.364,
          "durSec": 1.091,
          "midi": 72,
          "name": "C5",
          "bar": 7,
          "step": 4,
          "len": 4
        }
      ],
      "loop": {
        "startSec": 0,
        "endSec": 17.455,
        "startSample": 0,
        "endSample": 279273,
        "loopable": true
      },
      "audio": "audio/phrase-c-major-1645-110bpm-8bars.wav",
      "midi": "midi/phrase-c-major-1645-110bpm-8bars.mid",
      "audioBytes": 558590,
      "midiBytes": 522,
      "license": "original-synthetic-cc0",
      "source": "scripts/build-teaching-assets.js",
      "style": "core",
      "skillIds": [
        "song_sections",
        "arrangement_layers",
        "lyrics_vocal",
        "final_export"
      ],
      "tags": [
        "phrase",
        "loop",
        "c-major",
        "8-bars",
        "1645",
        "tempo-variant"
      ]
    }
  ]
};
  if (typeof module !== 'undefined' && module.exports) module.exports = manifest;
  if (root) root.TEACHING_ASSETS = manifest;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
