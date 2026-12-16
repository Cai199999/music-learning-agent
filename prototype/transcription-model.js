/*
 * AI 辅助扒谱草稿模型（Phase 1 MVP，纯逻辑、无 DOM、无 AI 生成音频）
 * ------------------------------------------------------------
 * 把现有本地音频分析结果（audio-analysis.js 的调性/BPM/和弦/实验性单音旋律）
 * 量化成可编辑的 8 小节扒谱草稿：
 *   - buildTranscriptionDraft(analysis, options)：按 BPM 对齐小节/八分格，生成逐小节和弦、旋律与置信度
 *   - buildProjectPatch(draft, options)：转成可写入 8 小节工程的 patch（用户确认后才应用）
 *   - diffDraftWithProject(project, draft)：对比工程与草稿差异
 *   - summarizeDraft(draft)：置信度/问题摘要（供学习反馈）
 *
 * 输出只是“草稿/候选项”，不自动写入工程、不自动改音符、不生成音频；
 * 低置信度位置会被标出，交给用户逐小节对照原音频确认/修改。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TranscriptionModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const STEPS_PER_BAR = 8;
  const DEFAULT_BARS = 8;
  const MIN_TEMPO = 30;
  const MAX_TEMPO = 240;
  const MIN_PITCH = 36;
  const MAX_PITCH = 84;
  const LOW_CHORD_CONFIDENCE = 0.65;
  const LOW_MELODY_CONFIDENCE = 0.45;
  const LOW_KEY_CONFIDENCE = 0.25;
  const LOW_TEMPO_CONFIDENCE = 0.35;

  function clamp(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function clamp01(value) {
    return clamp(value, 0, 1, 0);
  }

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function noteNameFromPitchClass(pc) {
    const value = ((Math.round(pc) % 12) + 12) % 12;
    return NOTE_NAMES[value];
  }

  function parseChordRoot(label) {
    const text = String(label || '').trim();
    const slash = text.indexOf('/');
    if (slash !== -1) {
      const after = text.slice(slash + 1).trim();
      const matchSlash = /^([A-G](?:#|b)?)/.exec(after);
      if (matchSlash) return matchSlash[1];
    }
    const match = /^([A-G](?:#|b)?)/.exec(text);
    return match ? match[1] : '';
  }

  function defaultChordForKey(key) {
    if (!key) return 'C';
    const root = noteNameFromPitchClass(key.tonic || 0);
    if (key.mode === 'minor') return root + 'm';
    return root;
  }

  // 找出与给定时间区间重叠最多的和弦片段，用于按小节而不是按“中点”归属和弦
  function dominantChordInRange(chords, startSec, endSec) {
    if (!Array.isArray(chords) || !chords.length) return null;
    let best = null;
    for (let i = 0; i < chords.length; i += 1) {
      const chord = chords[i];
      if (!chord || typeof chord !== 'object') continue;
      const label = chord.label && chord.label !== 'N' ? String(chord.label) : '';
      if (!label) continue;
      const start = Number(chord.start);
      const end = Number(chord.end);
      if (!isFinite(start) || !isFinite(end)) continue;
      const overlap = Math.max(0, Math.min(end, endSec) - Math.max(start, startSec));
      if (overlap > 0 && (!best || overlap > best.overlap + 1e-9)) {
        best = { chord: chord, label: label, overlap: overlap };
      }
    }
    return best;
  }

  // 从复音音符事件中提取单音“顶线”：把起始时间相近的音符归为一簇，取音高最高者（同音高取置信度更高）
  function extractTopLineNotes(notes, options) {
    const opts = options || {};
    const clusterSec = opts.clusterSec === undefined ? 0.08 : Math.max(0, Number(opts.clusterSec) || 0);
    const input = Array.isArray(notes) ? notes : [];
    const valid = [];
    input.forEach(function (note) {
      if (!note || typeof note !== 'object') return;
      const start = Number(note.start);
      const dur = Number(note.dur);
      const midi = Number(note.midi);
      if (!isFinite(start) || start < 0 || !isFinite(midi)) return;
      const rounded = Math.round(midi);
      if (rounded < MIN_PITCH || rounded > MAX_PITCH) return;
      valid.push({
        start: start,
        dur: isFinite(dur) && dur > 0 ? dur : 0.1,
        midi: rounded,
        confidence: round2(clamp01(note.confidence === undefined ? 0.5 : note.confidence))
      });
    });
    valid.sort(function (a, b) {
      return a.start - b.start || b.midi - a.midi || b.confidence - a.confidence;
    });
    const out = [];
    let cluster = null;
    valid.forEach(function (note) {
      if (!cluster || note.start - cluster.startSec > clusterSec) {
        cluster = { startSec: note.start, note: note };
        out.push(note);
        return;
      }
      const current = cluster.note;
      if (note.midi > current.midi || (note.midi === current.midi && note.confidence > current.confidence)) {
        cluster.note = note;
        const idx = out.indexOf(current);
        if (idx !== -1) out[idx] = note;
      }
    });
    out.sort(function (a, b) { return a.start - b.start || a.midi - b.midi; });
    return out;
  }

  // 单音旋律音符量化到 8 分格；同一格内只保留置信度最高的音高（单音轨），丢弃越界音
  function quantizeMelody(notes, grid, options) {
    const opts = options || {};
    const input = Array.isArray(notes) ? notes : [];
    const bars = grid.bars;
    const stepSec = grid.stepSec;
    const totalSteps = bars * STEPS_PER_BAR;
    const maxNotes = opts.maxNotes || totalSteps;
    const map = {};
    let dropped = 0;
    let mergedPolyphony = 0;
    input.forEach(function (note) {
      if (!note || typeof note !== 'object') return;
      const start = Number(note.start);
      const midi = Number(note.midi);
      if (!isFinite(start) || !isFinite(midi)) {
        dropped += 1;
        return;
      }
      const stepIndex = Math.round(start / stepSec);
      if (stepIndex < 0 || stepIndex >= totalSteps) {
        dropped += 1;
        return;
      }
      const pitch = Math.round(midi);
      if (pitch < MIN_PITCH || pitch > MAX_PITCH) {
        dropped += 1;
        return;
      }
      const bar = Math.floor(stepIndex / STEPS_PER_BAR);
      const step = stepIndex % STEPS_PER_BAR;
      const durStepsRaw = Math.round((Number(note.dur) || 0) / stepSec);
      const len = Math.max(1, Math.min(STEPS_PER_BAR - step, durStepsRaw || 1));
      const confidence = round2(clamp01(note.confidence === undefined ? 0.5 : note.confidence));
      const key = bar + ':' + step + ':' + pitch;
      const slotKey = bar + ':' + step;
      if (!map[slotKey]) map[slotKey] = {};
      const slot = map[slotKey];
      const existing = slot[pitch];
      const item = { bar: bar, step: step, pitch: pitch, len: len, confidence: confidence };
      if (!existing) {
        slot[pitch] = item;
        if (Object.keys(slot).length > 1) mergedPolyphony += 1;
      } else if (confidence > existing.confidence) {
        slot[pitch] = item;
      } else if (existing.len < len) {
        existing.len = len;
      }
    });
    const out = [];
    Object.keys(map).forEach(function (slotKey) {
      const slot = map[slotKey];
      const candidates = Object.keys(slot).map(function (pitchKey) { return slot[pitchKey]; });
      // 同一八分格只保留置信度最高的一个音高；同分按音高从低到高稳定选择
      candidates.sort(function (a, b) {
        return b.confidence - a.confidence || a.pitch - b.pitch;
      });
      out.push(candidates[0]);
    });
    out.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    const trimmed = out.slice(0, maxNotes);
    dropped += Math.max(0, out.length - trimmed.length);
    return { notes: trimmed, dropped: dropped, mergedPolyphony: mergedPolyphony };
  }

  function buildTranscriptionDraft(analysis, options) {
    const opts = options || {};
    const safeAnalysis = analysis && typeof analysis === 'object' ? analysis : {};
    const features = safeAnalysis.features && typeof safeAnalysis.features === 'object' ? safeAnalysis.features : {};
    const bars = Math.max(1, Math.min(16, Math.round(Number(opts.bars) || DEFAULT_BARS)));
    const overrideRaw = Number(opts.tempoOverride);
    const rawBpm = Number(features.bpm);
    const rawDefault = Number(opts.defaultTempo);
    const fallbackTempo = isFinite(rawDefault) && rawDefault > 0 ? rawDefault : 72;
    const modelTx = safeAnalysis.modelTranscription && typeof safeAnalysis.modelTranscription === 'object'
      ? safeAnalysis.modelTranscription
      : null;
    const beatInfo = modelTx && modelTx.beatTracking && typeof modelTx.beatTracking === 'object'
      ? modelTx.beatTracking
      : null;
    const beatBpmRaw = beatInfo ? Number(beatInfo.bpm) : NaN;
    const beatBpm = isFinite(beatBpmRaw) && beatBpmRaw > 0 ? beatBpmRaw : null;
    const beatConf = beatInfo ? round2(clamp01(beatInfo.confidence === undefined ? 0 : beatInfo.confidence)) : 0;
    const dspBpm = isFinite(rawBpm) && rawBpm > 0 ? rawBpm : null;
    const dspConf = round2(clamp01(features.tempoConfidence === undefined ? 0 : features.tempoConfidence));
    let tempo;
    let bpmSource;
    let bpmProvider;
    let bpmConfidence;
    if (isFinite(overrideRaw) && overrideRaw > 0) {
      tempo = Math.round(clamp(overrideRaw, MIN_TEMPO, MAX_TEMPO, fallbackTempo));
      bpmSource = 'manual';
      bpmProvider = 'manual';
      bpmConfidence = 1;
    } else if (dspBpm && (!beatBpm || dspConf >= beatConf)) {
      tempo = Math.round(clamp(dspBpm, MIN_TEMPO, MAX_TEMPO, fallbackTempo));
      bpmSource = 'detected';
      bpmProvider = 'dsp';
      bpmConfidence = dspConf;
    } else if (beatBpm) {
      tempo = Math.round(clamp(beatBpm, MIN_TEMPO, MAX_TEMPO, fallbackTempo));
      bpmSource = 'detected';
      bpmProvider = 'model_beat';
      bpmConfidence = beatConf;
    } else {
      tempo = Math.round(clamp(fallbackTempo, MIN_TEMPO, MAX_TEMPO, 72));
      bpmSource = 'default';
      bpmProvider = 'default';
      bpmConfidence = 0;
    }
    const barSec = (4 * 60) / tempo;
    const stepSec = barSec / STEPS_PER_BAR;
    const grid = { bars: bars, stepsPerBar: STEPS_PER_BAR, tempo: tempo, barSec: round2(barSec), stepSec: Math.round(stepSec * 10000) / 10000 };

    const rawKey = features.key && typeof features.key === 'object' ? features.key : {};
    const tonic = ((Math.round(Number(rawKey.tonic) || 0) % 12) + 12) % 12;
    const mode = rawKey.mode === 'minor' ? 'minor' : 'major';
    const key = {
      tonic: tonic,
      mode: mode,
      label: rawKey.label || (NOTE_NAMES[tonic] + (mode === 'minor' ? ' 小调' : ' 大调')),
      projectKey: NOTE_NAMES[tonic] + ' ' + mode,
      confidence: round2(clamp01(rawKey.confidence === undefined ? 0 : rawKey.confidence))
    };

    const rawChords = Array.isArray(features.chords) ? features.chords : [];
    const chords = [];
    let lastLabel = '';
    for (let bar = 0; bar < bars; bar += 1) {
      const barStart = bar * barSec;
      const barEnd = (bar + 1) * barSec;
      const found = dominantChordInRange(rawChords, barStart, barEnd);
      let label = found ? found.label : '';
      // 置信度同时考虑和弦匹配分数与该和弦在本小节内的覆盖比例
      let confidence = found
        ? round2(clamp01(found.chord.score) * clamp01(found.overlap / Math.max(barSec, 1e-6)))
        : 0.2;
      let source = 'detected';
      if (!label) {
        source = 'inferred';
        label = lastLabel || defaultChordForKey(key);
      }
      lastLabel = label;
      chords.push({
        bar: bar,
        label: label,
        confidence: confidence,
        source: source,
        coverage: found ? round2(clamp01(found.overlap / Math.max(barSec, 1e-6))) : 0,
        startSec: round2(barStart),
        endSec: round2(barEnd)
      });
    }

    const modelNotes = modelTx && Array.isArray(modelTx.notes) ? modelTx.notes : [];
    let melodySource;
    let melodyEngine = 'heuristic-dsp-v1';
    let melodySourceType = 'dsp';
    let polyphonicNoteCount = 0;
    if (modelNotes.length) {
      const topLine = extractTopLineNotes(modelNotes);
      if (topLine.length) {
        melodySource = topLine;
        melodyEngine = modelTx.engine || 'basic-pitch-onnx-v1';
        melodySourceType = 'model';
        polyphonicNoteCount = modelNotes.length;
      }
    }
    if (!melodySource) {
      melodySource = safeAnalysis.melody && Array.isArray(safeAnalysis.melody.notes)
        ? safeAnalysis.melody.notes
        : (Array.isArray(opts.melodyNotes) ? opts.melodyNotes : []);
    }
    const quantized = quantizeMelody(melodySource, grid, { maxNotes: bars * STEPS_PER_BAR });
    const melody = quantized.notes;

    const lowChordBars = [];
    const lowMelodyBars = [];
    chords.forEach(function (chord) {
      if (chord.confidence < LOW_CHORD_CONFIDENCE) lowChordBars.push(chord.bar);
    });
    melody.forEach(function (note) {
      if (note.confidence < LOW_MELODY_CONFIDENCE && lowMelodyBars.indexOf(note.bar) === -1) lowMelodyBars.push(note.bar);
    });
    lowMelodyBars.sort(function (a, b) { return a - b; });
    const lowConfidenceBars = [];
    lowChordBars.forEach(function (bar) { if (lowConfidenceBars.indexOf(bar) === -1) lowConfidenceBars.push(bar); });
    lowMelodyBars.forEach(function (bar) { if (lowConfidenceBars.indexOf(bar) === -1) lowConfidenceBars.push(bar); });
    lowConfidenceBars.sort(function (a, b) { return a - b; });

    const durationSec = Number(features.durationSec) || 0;
    const issues = [];
    if (bpmSource !== 'manual' && bpmConfidence < LOW_TEMPO_CONFIDENCE) {
      issues.push({
        level: 'info',
        code: 'low_tempo_confidence',
        message: bpmSource === 'default'
          ? '未检测到稳定速度，暂按 ' + tempo + ' BPM 生成草稿；请跟着原音频数拍，在下方手动输入速度后重新生成。'
          : (bpmProvider === 'model_beat'
            ? '节拍跟踪置信度较低（' + Math.round(bpmConfidence * 100) + '%），请先跟着原音频数拍确认速度，可手动输入修正。'
            : '速度估算置信度较低（' + Math.round(bpmConfidence * 100) + '%），请先跟着原音频数拍确认速度，可手动输入修正。')
      });
    }
    if (key.confidence < LOW_KEY_CONFIDENCE) {
      issues.push({ level: 'info', code: 'low_key_confidence', message: '调性估算置信度较低（' + Math.round(key.confidence * 100) + '%），请对照原音频确认调性。' });
    }
    if (!rawChords.length || chords.every(function (c) { return c.source === 'inferred'; })) {
      issues.push({ level: 'info', code: 'no_detected_chords', message: '没有识别到稳定和弦，已用主和弦占位；请逐小节听辨修改。' });
    } else if (lowChordBars.length) {
      issues.push({ level: 'info', code: 'low_chord_confidence', message: '第 ' + lowChordBars.map(function (b) { return b + 1; }).join('、') + ' 小节和弦置信度低，建议单独循环听辨确认。' });
    }
    if (!melody.length) {
      issues.push({ level: 'info', code: 'no_melody', message: '没有提取到稳定单音旋律（可能是复音混音或无单音主旋律），可以只采用和弦，或换成清唱/单音乐器再试。' });
    } else if (lowMelodyBars.length) {
      issues.push({ level: 'info', code: 'low_melody_confidence', message: '第 ' + lowMelodyBars.map(function (b) { return b + 1; }).join('、') + ' 小节旋律置信度低，建议对照原音频逐音确认。' });
    }
    if (durationSec > bars * barSec + stepSec) {
      issues.push({ level: 'info', code: 'truncated_to_bars', message: '原音频较长（约 ' + round2(durationSec) + ' 秒），草稿只对齐前 ' + bars + ' 小节（约 ' + round2(bars * barSec) + ' 秒）。' });
    }
    if (quantized.dropped > 0) {
      issues.push({ level: 'info', code: 'melody_dropped', message: '有 ' + quantized.dropped + ' 个旋律音超出 ' + bars + ' 小节范围或无法量化，已忽略。' });
    }
    if (quantized.mergedPolyphony > 0) {
      issues.push({ level: 'info', code: 'melody_polyphony_merged', message: '单音旋律量化时有 ' + quantized.mergedPolyphony + ' 个同格多音被合并（可能是复音或泛音误检），每个八分格只保留置信度最高的一个。' });
    }

    const lowCount = lowConfidenceBars.length;
    const summary = 'AI 扒谱草稿：' + bars + ' 小节 · ' + tempo + ' BPM · ' + key.label +
      ' · 和弦 ' + chords.length + ' 小节 · 旋律 ' + melody.length + ' 音' +
      (lowCount ? ' · ' + lowCount + ' 个低置信度小节待确认' : ' · 置信度良好');
    return {
      schemaVersion: 1,
      engine: safeAnalysis.engine || 'heuristic-dsp-v1',
      sourceName: opts.fileName || '',
      durationSec: round2(durationSec),
      bars: bars,
      grid: grid,
      bpm: { value: tempo, confidence: bpmConfidence, source: bpmSource, provider: bpmProvider },
      beatTracking: beatInfo ? {
        engine: beatInfo.engine || 'numpy-beat-dp-v1',
        bpm: beatBpm,
        confidence: beatConf,
        beatCount: Array.isArray(beatInfo.beats) ? beatInfo.beats.length : (Number(beatInfo.beatCount) || 0),
        downbeatCount: Array.isArray(beatInfo.downbeats) ? beatInfo.downbeats.length : (Number(beatInfo.downbeatCount) || 0),
        timeSignature: beatInfo.timeSignature || '4/4',
        downbeatConfidence: round2(clamp01(beatInfo.downbeatConfidence === undefined ? 0 : beatInfo.downbeatConfidence))
      } : null,
      key: key,
      melodySource: melodySourceType,
      melodyEngine: melodyEngine,
      polyphonicNoteCount: polyphonicNoteCount,
      chords: chords,
      melody: melody,
      lowConfidenceBars: lowConfidenceBars,
      lowChordBars: lowChordBars,
      lowMelodyBars: lowMelodyBars,
      issues: issues,
      summary: summary,
      limitations: [
        melodySourceType === 'model'
          ? '复音音符来自本机只读 Basic Pitch ONNX 模型，单音旋律轨取顶线近似；和弦/速度仍来自本地 DSP，不是完整多声部总谱。'
          : '这是本地规则/DSP 生成的扒谱草稿（调性/BPM/三和弦/实验性单音旋律），不是训练过的多声部扒谱模型。',
        '复音混音、鼓点、人声与伴奏混合时，和弦与旋律准确率会下降；低置信度小节必须由你对照原音频确认。',
        '草稿不会自动写入工程；点击“采用到 8 小节工程”后仍可在钢琴卷帘/和弦编辑器继续修改。'
      ]
    };
  }

  function buildProjectPatch(draft, options) {
    const opts = options || {};
    if (!draft || !Array.isArray(draft.chords)) {
      return { valid: false, reason: '缺少扒谱草稿', patch: null };
    }
    const bars = Math.max(1, Math.min(16, Math.round(Number(draft.bars) || DEFAULT_BARS)));
    const project = opts.project || null;
    const existingChords = project && project.tracks && Array.isArray(project.tracks.chords) ? project.tracks.chords : [];
    const existingBass = project && project.tracks && Array.isArray(project.tracks.bass) ? project.tracks.bass : [];
    const existingMelody = project && project.tracks && Array.isArray(project.tracks.melody) ? project.tracks.melody : [];
    const selectedSet = {};
    if (Array.isArray(opts.selectedBars)) {
      opts.selectedBars.forEach(function (bar) { selectedSet[Math.round(Number(bar))] = true; });
    } else {
      for (let b = 0; b < bars; b += 1) selectedSet[b] = true;
    }
    const chords = [];
    const bass = [];
    let hasBass = typeof opts.bassForChord === 'function';
    const overrides = opts.chordOverrides && typeof opts.chordOverrides === 'object' ? opts.chordOverrides : {};
    for (let bar = 0; bar < bars; bar += 1) {
      const overrideRaw = overrides[bar] !== undefined && overrides[bar] !== null ? String(overrides[bar]).trim() : '';
      const draftChord = overrideRaw || (draft.chords[bar] && draft.chords[bar].label ? draft.chords[bar].label : null);
      const isSelected = !!selectedSet[bar];
      const chord = isSelected && draftChord ? draftChord : (existingChords[bar] || draftChord || 'C');
      chords.push(chord);
      if (isSelected) {
        bass.push(hasBass ? opts.bassForChord(chord) : (existingBass[bar] || null));
      } else {
        bass.push(existingBass[bar] || (hasBass ? opts.bassForChord(chord) : null));
      }
    }
    const melodyExistingOther = existingMelody.filter(function (note) {
      return note && !selectedSet[note.bar];
    }).map(function (note) {
      const item = { bar: note.bar, step: note.step, pitch: note.pitch };
      if ((note.len || 1) > 1) item.len = note.len;
      return item;
    });
    const draftNotes = (draft.melody || []).filter(function (note) {
      return note && selectedSet[note.bar];
    }).map(function (note) {
      const item = { bar: note.bar, step: note.step, pitch: note.pitch };
      if ((note.len || 1) > 1) item.len = note.len;
      return item;
    });
    const melody = melodyExistingOther.concat(draftNotes).filter(function (note) {
      return note.bar >= 0 && note.bar < bars;
    });
    melody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    return {
      valid: true,
      bars: bars,
      selectedBars: Object.keys(selectedSet).map(Number).sort(function (a, b) { return a - b; }),
      patch: {
        tempo: draft.bpm && draft.bpm.value ? draft.bpm.value : null,
        key: draft.key && draft.key.projectKey ? draft.key.projectKey : null,
        chords: chords,
        bass: bass,
        melody: melody
      }
    };
  }

  function melodySignature(notes, maxBars) {
    const limit = isFinite(Number(maxBars)) ? Number(maxBars) : Infinity;
    return (Array.isArray(notes) ? notes : []).filter(function (note) {
      return note && isFinite(Number(note.bar)) && Number(note.bar) >= 0 && Number(note.bar) < limit;
    }).map(function (note) {
      return [Math.round(Number(note.bar) || 0), Math.round(Number(note.step) || 0), Math.round(Number(note.pitch) || 0), Math.max(1, Math.round(Number(note.len) || 1))].join(':');
    }).sort().join('|');
  }

  function diffDraftWithProject(project, draft) {
    const p = project || {};
    const tracks = p.tracks || {};
    const changes = [];
    if (draft && draft.bpm && p.tempo !== draft.bpm.value) {
      changes.push({ field: 'tempo', from: p.tempo, to: draft.bpm.value });
    }
    if (draft && draft.key && draft.key.projectKey && p.key !== draft.key.projectKey) {
      changes.push({ field: 'key', from: p.key, to: draft.key.projectKey });
    }
    const oldChords = Array.isArray(tracks.chords) ? tracks.chords : [];
    const bars = draft && draft.chords ? draft.chords.length : 0;
    for (let bar = 0; bar < bars; bar += 1) {
      const draftChord = draft.chords[bar] && draft.chords[bar].label;
      if (draftChord && oldChords[bar] !== draftChord) {
        changes.push({ field: 'chord', bar: bar, from: oldChords[bar] || '—', to: draftChord });
      }
    }
    const oldMelody = Array.isArray(tracks.melody) ? tracks.melody : [];
    const draftMelody = draft && Array.isArray(draft.melody) ? draft.melody : [];
    const oldMelodyCount = oldMelody.length;
    const draftMelodyCount = draftMelody.length;
    const oldMelodyBars = bars || DEFAULT_BARS;
    const melodyCountChanged = oldMelodyCount !== draftMelodyCount;
    const melodyContentChanged = melodySignature(oldMelody, oldMelodyBars) !== melodySignature(draftMelody, oldMelodyBars);
    const melodyChanged = melodyCountChanged || melodyContentChanged;
    const summaryParts = [
      changes.length ? changes.length + ' 处速度/调性/和弦差异' : '',
      melodyCountChanged ? '旋律 ' + oldMelodyCount + ' → ' + draftMelodyCount + ' 音' : '',
      !melodyCountChanged && melodyContentChanged ? '旋律音符内容有差异' : ''
    ].filter(Boolean);
    return {
      changed: changes.length > 0 || melodyChanged,
      tempoChanged: changes.some(function (c) { return c.field === 'tempo'; }),
      keyChanged: changes.some(function (c) { return c.field === 'key'; }),
      chordChanges: changes.filter(function (c) { return c.field === 'chord'; }),
      melody: {
        from: oldMelodyCount,
        to: draftMelodyCount,
        changed: melodyChanged,
        countChanged: melodyCountChanged,
        contentChanged: melodyContentChanged
      },
      changes: changes,
      summary: summaryParts.length ? summaryParts.join('；') : '与当前工程一致'
    };
  }

  function summarizeDraft(draft) {
    if (!draft) return null;
    return {
      engine: draft.engine || '',
      bars: draft.bars,
      tempo: draft.bpm ? draft.bpm.value : null,
      tempoConfidence: draft.bpm ? draft.bpm.confidence : 0,
      key: draft.key ? draft.key.label : '',
      keyProjectKey: draft.key ? draft.key.projectKey : '',
      keyConfidence: draft.key ? draft.key.confidence : 0,
      chordCount: Array.isArray(draft.chords) ? draft.chords.length : 0,
      melodyCount: Array.isArray(draft.melody) ? draft.melody.length : 0,
      lowConfidenceBars: Array.isArray(draft.lowConfidenceBars) ? draft.lowConfidenceBars.slice() : [],
      issueCount: Array.isArray(draft.issues) ? draft.issues.length : 0,
      summary: draft.summary || ''
    };
  }

  return {
    NOTE_NAMES: NOTE_NAMES,
    STEPS_PER_BAR: STEPS_PER_BAR,
    DEFAULT_BARS: DEFAULT_BARS,
    MIN_TEMPO: MIN_TEMPO,
    MAX_TEMPO: MAX_TEMPO,
    LOW_CHORD_CONFIDENCE: LOW_CHORD_CONFIDENCE,
    LOW_MELODY_CONFIDENCE: LOW_MELODY_CONFIDENCE,
    parseChordRoot: parseChordRoot,
    extractTopLineNotes: extractTopLineNotes,
    quantizeMelody: quantizeMelody,
    buildTranscriptionDraft: buildTranscriptionDraft,
    buildProjectPatch: buildProjectPatch,
    diffDraftWithProject: diffDraftWithProject,
    summarizeDraft: summarizeDraft
  };
});
