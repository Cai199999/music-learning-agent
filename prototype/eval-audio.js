/*
 * 音频分析评估基线（Phase 2.1 起步）
 * ------------------------------------------------------------
 * 用法：node prototype/eval-audio.js
 * - 读取 WAV（16-bit PCM）
 * - 用当前 audio-analysis.js 跑分析
 * - 与标注（调性/BPM/和弦/技法/单音旋律）对比
 * - 输出 docs/eval/audio-baseline.json 与简要报告
 *
 * 注意：当前评估集只有 2 个合成示例（非商业原曲音频），结果仅用于
 * 回归基线与流程验证；不能代表对真实商业混音的准确率。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const AA = require('./audio-analysis.js');

function readWav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('不是有效的 WAV 文件: ' + filePath);
  }
  let pos = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14)
      };
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = Math.min(size, buf.length - body);
      break;
    }
    pos = body + size + (size % 2);
  }
  if (!fmt || dataOffset < 0) throw new Error('WAV 缺少 fmt/data: ' + filePath);
  if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
    throw new Error('仅支持 16-bit PCM WAV');
  }
  const bytesPerSample = 2;
  const frameBytes = bytesPerSample * fmt.channels;
  const frames = Math.floor(dataSize / frameBytes);
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let ch = 0; ch < fmt.channels; ch += 1) {
      sum += buf.readInt16LE(dataOffset + i * frameBytes + ch * bytesPerSample) / 32768;
    }
    pcm[i] = sum / fmt.channels;
  }
  return { pcm: pcm, sampleRate: fmt.sampleRate, channels: fmt.channels, duration: frames / fmt.sampleRate };
}

function lcsLength(a, b) {
  const dp = Array.from({ length: a.length + 1 }, function () { return new Array(b.length + 1).fill(0); });
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function round(v, d) {
  const f = Math.pow(10, d === undefined ? 2 : d);
  return Math.round(v * f) / f;
}

const SAMPLES_DIR = path.join(__dirname, 'samples');
const CASES = [
  {
    id: 'demo-4536251',
    file: 'demo-4536251.wav',
    note: '合成 4536251 二段式前奏（多和弦 + 二段式反差）',
    expected: {
      keyOptions: ['C 大调'],
      bpm: 99,
      bpmTolerance: 4,
      chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C'],
      techniques: ['contrast', 'warm', 'softTimbre', 'layer', 'descending', 'verseRestraint']
    }
  },
  {
    id: 'demo-monophonic-melody',
    file: 'demo-monophonic-melody.wav',
    note: '合成单音旋律 C4 D4 E4 G4 E4 C4',
    expected: {
      keyOptions: ['C 大调', 'A 小调'],
      bpm: 60,
      bpmTolerance: 4,
      melody: ['C4', 'D4', 'E4', 'G4', 'E4', 'C4']
    }
  },
  {
    id: 'eval-g-major-6415',
    file: 'eval-g-major-6415.wav',
    note: '合成 G 大调 120 BPM 6-4-1-5（Em-C-G-D 两遍）',
    expected: {
      keyOptions: ['G 大调'],
      bpm: 120,
      bpmTolerance: 4,
      chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D']
    }
  },
  {
    id: 'eval-dminor-slow',
    file: 'eval-dminor-slow.wav',
    note: '合成 D 小调 90 BPM Dm-Bb-F-C 进行（结尾回 Dm）',
    expected: {
      keyOptions: ['D 小调'],
      bpm: 90,
      bpmTolerance: 4,
      chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'Dm']
    }
  },
  {
    id: 'eval-borrowed-cmajor',
    file: 'eval-borrowed-cmajor.wav',
    note: '合成 C 大调 100 BPM，第 7 小节借用 Ab（♭VI）',
    expected: {
      keyOptions: ['C 大调'],
      bpm: 100,
      bpmTolerance: 4,
      chords: ['C', 'F', 'C', 'G', 'C', 'F', 'Ab', 'C'],
      techniques: ['borrowedChord'],
      techniquesIncomplete: true
    }
  },
  {
    id: 'eval-fedup-noise',
    file: 'eval-fedup-noise.wav',
    note: '合成噪声短促重复动机（失真/短促/固定音型/重复）',
    expected: {
      techniques: ['distortion', 'shortMotif', 'fixedPattern', 'repeat', 'dissonance']
    }
  },
  {
    id: 'eval-fmajor-251',
    file: 'eval-fmajor-251.wav',
    note: '合成 F 大调 96 BPM 2-5-1（Gm-C-F-Dm 两遍，末小节 F 持续两小节合并为一个和弦段）',
    expected: {
      keyOptions: ['F 大调'],
      bpm: 96,
      bpmTolerance: 4,
      chords: ['Gm', 'C', 'F', 'Dm', 'Gm', 'C', 'F']
    }
  },
  {
    id: 'eval-cmajor-251',
    file: 'eval-cmajor-251.wav',
    note: '合成 C 大调 84 BPM 2-5-1（Dm-G-C-Am 两遍，末小节 C 持续两小节合并为一个和弦段）',
    expected: {
      keyOptions: ['C 大调'],
      bpm: 84,
      bpmTolerance: 4,
      chords: ['Dm', 'G', 'C', 'Am', 'Dm', 'G', 'C']
    }
  }
];

function evaluateCase(testCase) {
  const wav = readWav(path.join(SAMPLES_DIR, testCase.file));
  const result = AA.analyzePcm(wav.pcm, wav.sampleRate);
  const melody = AA.extractMelody(wav.pcm, wav.sampleRate);
  const exp = testCase.expected;
  const report = {
    id: testCase.id,
    file: testCase.file,
    note: testCase.note,
    durationSec: round(wav.duration, 2),
    metrics: {}
  };

  if (exp.keyOptions) {
    const actualKey = result.features.key.label;
    report.metrics.key = {
      expected: exp.keyOptions,
      actual: actualKey,
      hit: exp.keyOptions.indexOf(actualKey) !== -1
    };
  }
  if (typeof exp.bpm === 'number') {
    const actualBpm = result.features.bpm;
    const err = actualBpm === null ? null : Math.abs(actualBpm - exp.bpm);
    report.metrics.bpm = {
      expected: exp.bpm,
      actual: actualBpm,
      error: err === null ? null : round(err, 1),
      hit: err !== null && err <= (exp.bpmTolerance || 3)
    };
  }
  if (exp.chords) {
    const actualChords = result.features.chordProgression;
    const exactSequence = actualChords.join(' ') === exp.chords.join(' ');
    const matchedExpected = exp.chords.filter(function (c) { return actualChords.indexOf(c) !== -1; }).length;
    const precision = actualChords.length
      ? actualChords.filter(function (c) { return exp.chords.indexOf(c) !== -1; }).length / actualChords.length
      : 0;
    const recall = matchedExpected / exp.chords.length;
    report.metrics.chords = {
      expected: exp.chords,
      actual: actualChords,
      exactSequence: exactSequence,
      lcs: lcsLength(exp.chords, actualChords),
      expectedCount: exp.chords.length,
      precision: round(precision, 2),
      recall: round(recall, 2),
      f1: round(precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0, 2)
    };
  }
  if (exp.techniques) {
    const actualIds = result.techniques.map(function (t) { return t.id; });
    const hits = exp.techniques.filter(function (id) { return actualIds.indexOf(id) !== -1; });
    const precision = actualIds.length ? hits.length / actualIds.length : 0;
    const recall = hits.length / exp.techniques.length;
    report.metrics.techniques = {
      expected: exp.techniques,
      actual: actualIds,
      hits: hits,
      missing: exp.techniques.filter(function (id) { return actualIds.indexOf(id) === -1; }),
      recallOnly: !!exp.techniquesIncomplete,
      precision: exp.techniquesIncomplete ? null : round(precision, 2),
      recall: round(recall, 2),
      f1: exp.techniquesIncomplete ? null : round(precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0, 2)
    };
  }
  if (exp.melody) {
    const actualMelody = melody.notes.map(function (n) { return n.note; });
    const exact = actualMelody.join(' ') === exp.melody.join(' ');
    const matched = lcsLength(exp.melody, actualMelody);
    report.metrics.melody = {
      expected: exp.melody,
      actual: actualMelody,
      extracted: melody.noteCount,
      exactSequence: exact,
      matchedNotes: matched,
      noteAccuracy: round(matched / exp.melody.length, 2),
      meanAbsCents: melody.notes.length
        ? round(melody.notes.reduce(function (s, n) { return s + Math.abs(n.cents || 0); }, 0) / melody.notes.length, 1)
        : null
    };
  }
  return report;
}

function loadCustomCases() {
  const argIndex = process.argv.indexOf('--cases');
  const candidate = argIndex !== -1 && process.argv[argIndex + 1]
    ? path.resolve(process.argv[argIndex + 1])
    : path.join(SAMPLES_DIR, 'eval-cases.json');
  if (!fs.existsSync(candidate)) return { file: null, cases: [] };
  const raw = JSON.parse(fs.readFileSync(candidate, 'utf8'));
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw.cases) ? raw.cases : []);
  const valid = list.filter(function (c) {
    return c && c.id && c.file && c.expected && typeof c.expected === 'object';
  });
  return { file: candidate, cases: valid };
}

function main() {
  const custom = loadCustomCases();
  const allCases = CASES.concat(custom.cases);
  const reports = allCases.map(function (testCase) {
    try {
      return evaluateCase(testCase);
    } catch (err) {
      return {
        id: testCase.id,
        file: testCase.file,
        note: testCase.note || '',
        error: String(err && err.message ? err.message : err),
        metrics: {}
      };
    }
  });
  const summary = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    caveat: custom.cases.length
      ? '包含平台合成示例与外部标注案例（' + (custom.file ? path.relative(process.cwd(), custom.file) : 'eval-cases.json') + '）；外部案例准确率取决于标注与音频质量，需人工复核。'
      : '当前仅评估平台自带/生成的合成示例（' + reports.length + ' 个 WAV），只能作为回归基线，不能代表商业原曲准确率。真实音频标注集仍待补充（20–30 段授权/公共领域片段）。',
    caseCount: reports.length,
    cases: reports.map(function (r) {
      return {
        id: r.id,
        keyHit: r.metrics.key ? r.metrics.key.hit : null,
        bpmHit: r.metrics.bpm ? r.metrics.bpm.hit : null,
        chordsF1: r.metrics.chords ? r.metrics.chords.f1 : null,
        techniquesF1: r.metrics.techniques ? r.metrics.techniques.f1 : null,
        techniquesRecall: r.metrics.techniques ? r.metrics.techniques.recall : null,
        melodyNoteAccuracy: r.metrics.melody ? r.metrics.melody.noteAccuracy : null
      };
    })
  };
  const outDir = path.join(__dirname, '..', 'docs', 'eval');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'audio-baseline.json');
  fs.writeFileSync(outFile, JSON.stringify({ summary: summary, reports: reports }, null, 2));
  console.log('Audio evaluation baseline');
  console.log('Caveat: ' + summary.caveat);
  reports.forEach(function (r) {
    console.log('\n[' + r.id + '] ' + r.file + '  (' + r.note + ')');
    Object.keys(r.metrics).forEach(function (name) {
      const m = r.metrics[name];
      if (name === 'key') console.log('  key: expected ' + m.expected.join('/') + ', actual ' + m.actual + ' -> ' + (m.hit ? 'HIT' : 'MISS'));
      else if (name === 'bpm') console.log('  bpm: expected ' + m.expected + ', actual ' + m.actual + ' (err ' + m.error + ') -> ' + (m.hit ? 'HIT' : 'MISS'));
      else if (name === 'chords') console.log('  chords: expected ' + m.expected.join('→') + ', actual ' + m.actual.join('→') + ' | exact=' + m.exactSequence + ' LCS=' + m.lcs + '/' + m.expectedCount + ' F1=' + m.f1);
      else if (name === 'techniques') console.log('  techniques: recall=' + m.recall + (m.recallOnly ? ' (annotated subset)' : ' F1=' + m.f1 + ' precision=' + m.precision) + ' missing=[' + m.missing.join(',') + ']');
      else if (name === 'melody') console.log('  melody: expected ' + m.expected.join(' ') + ', actual ' + m.actual.join(' ') + ' | accuracy=' + m.noteAccuracy + ' meanCents=' + m.meanAbsCents);
    });
  });
  console.log('\nWrote ' + path.relative(process.cwd(), outFile));
}

if (require.main === module) main();
module.exports = { readWav: readWav, evaluateCase: evaluateCase, CASES: CASES };
