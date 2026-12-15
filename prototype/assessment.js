/*
 * 形成性评估纯逻辑（原型指标，非临床 / 非标准化测验）
 * ------------------------------------------------------------
 * - 起点自评：参考 Gold-MSI 维度自建 10 题（5 维度 × 2 题），1–5 分
 * - CAT 式作品自评：原创性 / 技术完成度 / 审美吸引力 1–7 分
 * - 哼唱小测评分：对 YIN 提取旋律与参考音列做序列匹配 + 音分偏差
 * - 8 拍拍击评分：平均偏移 ms、标准差、CoV、1–5 分
 * - 形成性雷达分与下一步建议
 * - 4EX 阶段推断（探索 / 练习 / 实验 / 展示）
 *
 * 说明：这些指标用于产品内的形成性反馈与用户测试，不等同于
 * PROMS / Mini-PROMS / CA-BAT / Gold-MSI 等标准化工具。
 */
(function (root) {
  'use strict';

  const SELF_REPORT_ITEMS = [
    { id: 'pitch-1', dim: 'pitch', text: '我能分辨两个音的高低差别。' },
    { id: 'pitch-2', dim: 'pitch', text: '我能把听到的简单旋律大致哼出来。' },
    { id: 'rhythm-1', dim: 'rhythm', text: '我能跟着节拍稳定地拍手。' },
    { id: 'rhythm-2', dim: 'rhythm', text: '我能感觉到节奏里的停顿和快慢变化。' },
    { id: 'harmony-1', dim: 'harmony', text: '我能听出大调和弦与小调和弦的区别。' },
    { id: 'harmony-2', dim: 'harmony', text: '我能感觉到音乐里的和弦换了。' },
    { id: 'structure-1', dim: 'structure', text: '我能听出一段音乐大致分成几个部分。' },
    { id: 'structure-2', dim: 'structure', text: '我能把一个短动机发展成 8 小节。' },
    { id: 'expression-1', dim: 'expression', text: '我能说清自己想表达什么。' },
    { id: 'expression-2', dim: 'expression', text: '我能用速度、密度或音色改变音乐的情绪。' }
  ];

  const DIM_ORDER = ['pitch', 'rhythm', 'harmony', 'structure', 'expression'];

  const DIM_LABELS = {
    pitch: '音高 / 旋律',
    rhythm: '节奏 / 节拍',
    harmony: '调性 / 和声',
    structure: '结构 / 编排',
    expression: '表达 / 反思'
  };

  const NEXT_STEPS = {
    pitch: '每天 2 分钟哼唱或音高辨别，再用“哼唱小测”复测音分偏差与音高匹配率。',
    rhythm: '用节拍器做 8 拍拍击练习，先把平均偏差和波动降下来，再尝试旋律。',
    harmony: '先练 1645 / 4536251 进行，再试“借用和弦”课里的 ♭VI → ♭III 转弯。',
    structure: '用 8 小节“动机—重复—对比—回来”练习，检查有没有进入、停留、离开。',
    expression: '每次保存版本写一句创作说明，再做 CAT 自评：原创性、技术完成度、审美吸引力。'
  };

  const CAT_ITEMS = [
    { id: 'originality', label: '原创性', desc: '有没有自己的想法/选择，而不是完全套模板？' },
    { id: 'craft', label: '技术完成度', desc: '结构、音高与节奏、可听性是否完整？' },
    { id: 'aesthetic', label: '审美吸引力', desc: '你自己是否愿意再听一遍？' }
  ];

  // 哼唱小测参考音列：C4 D4 E4 G4 E4 C4（do re mi sol mi do）
  const HUM_EXPECTED_MIDI = [60, 62, 64, 67, 64, 60];
  const HUM_EXPECTED_NAMES = ['C4', 'D4', 'E4', 'G4', 'E4', 'C4'];

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function round(value, digits) {
    const factor = Math.pow(10, digits === undefined ? 1 : digits);
    return Math.round(value * factor) / factor;
  }

  // 1. 起点自评（10 题 × 1–5 分，按 5 维度求平均）
  function scoreSelfReport(responses) {
    const safe = responses && typeof responses === 'object' ? responses : {};
    const sums = {};
    const counts = {};
    DIM_ORDER.forEach(function (dim) { sums[dim] = 0; counts[dim] = 0; });
    let answered = 0;
    SELF_REPORT_ITEMS.forEach(function (item) {
      const value = safe[item.id];
      if (value === undefined || value === null || value === '') return;
      const n = clampNumber(value, 1, 5, 3);
      sums[item.dim] += n;
      counts[item.dim] += 1;
      answered += 1;
    });
    const dims = {};
    let overallSum = 0;
    DIM_ORDER.forEach(function (dim) {
      dims[dim] = counts[dim] ? round(sums[dim] / counts[dim], 2) : 3;
      overallSum += dims[dim];
    });
    let lowestDim = DIM_ORDER[0];
    DIM_ORDER.forEach(function (dim) {
      if (dims[dim] < dims[lowestDim]) lowestDim = dim;
    });
    return {
      dims: dims,
      overall: round(overallSum / DIM_ORDER.length, 2),
      lowestDim: lowestDim,
      suggestion: NEXT_STEPS[lowestDim],
      answered: answered,
      totalItems: SELF_REPORT_ITEMS.length,
      scale: [1, 5]
    };
  }

  // 2. CAT 式作品自评（1–7 分）
  function scoreCatRubric(scores) {
    const safe = scores && typeof scores === 'object' ? scores : {};
    const result = {};
    let sum = 0;
    CAT_ITEMS.forEach(function (item) {
      const n = round(clampNumber(safe[item.id], 1, 7, 4), 1);
      result[item.id] = n;
      sum += n;
    });
    return {
      scores: result,
      average: round(sum / CAT_ITEMS.length, 2),
      scale: [1, 7]
    };
  }

  // 3. 哼唱小测评分：YIN 提取音符 vs 参考音列（允许八度差，±1 半音容错）
  function humAlign(expected, notes, shift) {
    let j = 0;
    const matched = [];
    let errorSum = 0;
    expected.forEach(function (expect) {
      const target = expect + shift;
      const limit = Math.min(notes.length, j + 4);
      for (let k = j; k < limit; k += 1) {
        if (Math.abs(notes[k].midi - target) <= 1) {
          const diff = Math.abs(notes[k].midi - target);
          matched.push({ expected: target, midi: notes[k].midi, cents: notes[k].cents || 0, start: notes[k].start || 0, diff: diff });
          errorSum += diff + Math.abs(notes[k].cents || 0) / 100;
          j = k + 1;
          break;
        }
      }
    });
    return { matched: matched, errorSum: errorSum };
  }

  function scoreHumTest(melodyResult, expectedMidi) {
    const expected = Array.isArray(expectedMidi) && expectedMidi.length ? expectedMidi : HUM_EXPECTED_MIDI;
    const notes = melodyResult && Array.isArray(melodyResult.notes) ? melodyResult.notes : [];
    if (!notes.length) {
      return {
        ok: false,
        noteMatchRate: 0,
        matched: 0,
        expectedCount: expected.length,
        extractedCount: 0,
        meanAbsCents: null,
        octaveShift: 0,
        score: 0,
        message: '没有提取到稳定旋律；贴近麦克风、慢一点哼，再试一次。'
      };
    }
    let best = null;
    [-24, -12, 0, 12, 24].forEach(function (shift) {
      const aligned = humAlign(expected, notes, shift);
      if (!best || aligned.matched.length > best.matched.length ||
        (aligned.matched.length === best.matched.length && aligned.errorSum < best.errorSum)) {
        best = { shift: shift, matched: aligned.matched, errorSum: aligned.errorSum };
      }
    });
    const meanAbsCents = notes.reduce(function (sum, n) { return sum + Math.abs(n.cents || 0); }, 0) / notes.length;
    const noteMatchRate = best.matched.length / expected.length;
    const score = round(Math.max(1, Math.min(5, noteMatchRate * 4 + (meanAbsCents < 30 ? 1 : meanAbsCents < 60 ? 0.5 : 0))), 1);
    return {
      ok: true,
      noteMatchRate: round(noteMatchRate, 2),
      matched: best.matched.length,
      expectedCount: expected.length,
      extractedCount: notes.length,
      meanAbsCents: round(meanAbsCents, 1),
      octaveShift: best.shift,
      score: score,
      message: noteMatchRate >= 0.8
        ? '旋律轮廓基本对上；平均音分偏差 ' + round(meanAbsCents, 1) + ' cents。'
        : '匹配到 ' + best.matched.length + '/' + expected.length + ' 个参考音；可以放慢速度、听清每个音再哼。'
    };
  }

  // 4. 8 拍拍击评分
  function scoreTapTest(offsetsOrTaps, bpm, beats) {
    const tempo = clampNumber(bpm, 40, 180, 90);
    const beatMs = 60000 / tempo;
    const count = Math.max(1, Math.round(beats || 8));
    const raw = Array.isArray(offsetsOrTaps) ? offsetsOrTaps : [];
    const offsets = raw.map(function (item) {
      return typeof item === 'number' ? item : (item && item.offsetMs);
    }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
    if (!offsets.length) {
      return {
        ok: false,
        taps: 0,
        beats: count,
        bpm: tempo,
        meanOffsetMs: null,
        meanAbsOffsetMs: null,
        stdMs: null,
        cv: null,
        score: 0,
        message: '还没有拍到拍点；先听 4 拍准备，再跟着 8 拍点击。'
      };
    }
    const mean = offsets.reduce(function (s, v) { return s + v; }, 0) / offsets.length;
    const meanAbs = offsets.reduce(function (s, v) { return s + Math.abs(v); }, 0) / offsets.length;
    const variance = offsets.reduce(function (s, v) { return s + Math.pow(v - mean, 2); }, 0) / offsets.length;
    const std = Math.sqrt(variance);
    const cv = beatMs > 0 ? std / beatMs : 0;
    const score = round(Math.max(1, Math.min(5, 5 - meanAbs / 35 - cv * 2.5)), 1);
    let message;
    if (meanAbs <= 25) message = '拍点很稳（平均偏差 ' + round(meanAbs, 1) + ' ms）。';
    else if (meanAbs <= 60) message = '基本跟上拍点（平均偏差 ' + round(meanAbs, 1) + ' ms）；可以再放松一点。';
    else message = '偏差偏大（平均 ' + round(meanAbs, 1) + ' ms）；先听 4 拍准备，再跟着拍手。';
    return {
      ok: true,
      taps: offsets.length,
      beats: count,
      bpm: tempo,
      meanOffsetMs: round(mean, 1),
      meanAbsOffsetMs: round(meanAbs, 1),
      stdMs: round(std, 1),
      cv: round(cv, 2),
      score: score,
      offsetsMs: offsets.map(function (v) { return round(v, 1); }),
      message: message
    };
  }

  // 5. 形成性雷达分：自评 5 维 + 客观小测/作品评估融合
  function buildRadarScores(assessment) {
    const safe = assessment || {};
    const self = safe.selfReport && safe.selfReport.dims
      ? safe.selfReport.dims
      : { pitch: 3, rhythm: 3, harmony: 3, structure: 3, expression: 3 };
    const dims = {
      pitch: self.pitch,
      rhythm: self.rhythm,
      harmony: self.harmony,
      structure: self.structure,
      expression: self.expression
    };
    const sources = { selfReport: !!(safe.selfReport && safe.selfReport.dims) };
    if (safe.humTest && safe.humTest.ok) {
      const humScore = Math.max(1, Math.min(5, (safe.humTest.noteMatchRate || 0) * 5));
      dims.pitch = round((dims.pitch + humScore) / 2, 2);
      sources.humTest = true;
    }
    if (safe.tapTest && safe.tapTest.ok) {
      const tapScore = Math.max(1, Math.min(5, safe.tapTest.score || 1));
      dims.rhythm = round((dims.rhythm + tapScore) / 2, 2);
      sources.tapTest = true;
    }
    if (Array.isArray(safe.rubrics) && safe.rubrics.length) {
      const latest = safe.rubrics[0];
      const rubricScore = Math.max(1, Math.min(5, (latest.average || 4) / 7 * 5));
      dims.expression = round((dims.expression + rubricScore) / 2, 2);
      sources.rubric = true;
    }
    if (safe.earTest) {
      const ear = summarizeEarTest(safe.earTest);
      const interval = ear.byCategory.interval;
      if (interval && interval.attempts >= 2) {
        const earPitch = Math.max(1, Math.min(5, interval.accuracy * 5));
        dims.pitch = round((dims.pitch + earPitch) / 2, 2);
        sources.earTest = true;
      }
      const harmonyParts = [];
      ['triad', 'scale'].forEach(function (cat) {
        const entry = ear.byCategory[cat];
        if (entry && entry.attempts >= 2) harmonyParts.push(Math.max(1, Math.min(5, entry.accuracy * 5)));
      });
      if (harmonyParts.length) {
        const earHarmony = harmonyParts.reduce(function (s, v) { return s + v; }, 0) / harmonyParts.length;
        dims.harmony = round((dims.harmony + earHarmony) / 2, 2);
        sources.earTest = true;
      }
    }
    let lowestDim = DIM_ORDER[0];
    DIM_ORDER.forEach(function (dim) {
      if (dims[dim] < dims[lowestDim]) lowestDim = dim;
    });
    return {
      dims: dims,
      labels: DIM_LABELS,
      lowestDim: lowestDim,
      suggestion: NEXT_STEPS[lowestDim],
      sources: sources
    };
  }

  // 6. 4EX 阶段推断
  function deriveFourExStage(info) {
    const safe = info || {};
    if (safe.hasExhibition) return { stage: 'exhibition', label: '展示', order: 4 };
    if (safe.hasProjectWork) return { stage: 'experiment', label: '实验', order: 3 };
    if (safe.hasRoute || safe.hasLessons) return { stage: 'practice', label: '练习', order: 2 };
    return { stage: 'explore', label: '探索', order: 1 };
  }

  // 基于自建教学资产库（Layer A）的听辨小测题池
  const EAR_TRAIN_BANK = [
    {
      id: 'interval-major-third',
      category: 'interval',
      prompt: '听两个音，判断它们的音程',
      assetId: 'interval-major-third',
      choices: [
        { id: 'major-third', label: '大三度' },
        { id: 'minor-third', label: '小三度' },
        { id: 'perfect-fifth', label: '纯五度' }
      ],
      answer: 'major-third'
    },
    {
      id: 'interval-minor-third',
      category: 'interval',
      prompt: '听两个音，判断它们的音程',
      assetId: 'interval-minor-third',
      choices: [
        { id: 'major-third', label: '大三度' },
        { id: 'minor-third', label: '小三度' },
        { id: 'perfect-fifth', label: '纯五度' }
      ],
      answer: 'minor-third'
    },
    {
      id: 'interval-perfect-fifth',
      category: 'interval',
      prompt: '听两个音，判断它们的音程',
      assetId: 'interval-perfect-fifth',
      choices: [
        { id: 'major-third', label: '大三度' },
        { id: 'minor-third', label: '小三度' },
        { id: 'perfect-fifth', label: '纯五度' }
      ],
      answer: 'perfect-fifth'
    },
    {
      id: 'arpeggio-c-major-triad',
      category: 'triad',
      prompt: '听分解和弦，判断它的性质',
      assetId: 'arpeggio-c-major-triad',
      choices: [
        { id: 'major', label: '大三和弦' },
        { id: 'minor', label: '小三和弦' }
      ],
      answer: 'major'
    },
    {
      id: 'arpeggio-a-minor-triad',
      category: 'triad',
      prompt: '听分解和弦，判断它的性质',
      assetId: 'arpeggio-a-minor-triad',
      choices: [
        { id: 'major', label: '大三和弦' },
        { id: 'minor', label: '小三和弦' }
      ],
      answer: 'minor'
    },
    {
      id: 'scale-c-major-up',
      category: 'scale',
      prompt: '听音阶，判断它更像大调还是小调',
      assetId: 'scale-c-major-up',
      choices: [
        { id: 'major', label: '大调' },
        { id: 'minor', label: '小调' }
      ],
      answer: 'major'
    },
    {
      id: 'scale-a-natural-minor-up',
      category: 'scale',
      prompt: '听音阶，判断它更像大调还是小调',
      assetId: 'scale-a-natural-minor-up',
      choices: [
        { id: 'major', label: '大调' },
        { id: 'minor', label: '小调' }
      ],
      answer: 'minor'
    }
  ];

  function pickEarQuestion(previousId, rng) {
    const pool = EAR_TRAIN_BANK.filter(function (item) { return item.id !== previousId; });
    const list = pool.length ? pool : EAR_TRAIN_BANK;
    const random = typeof rng === 'function' ? rng() : Math.random();
    const index = Math.max(0, Math.min(list.length - 1, Math.floor(random * list.length)));
    return list[index];
  }

  function getEarQuestion(id) {
    return EAR_TRAIN_BANK.filter(function (item) { return item.id === id; })[0] || null;
  }

  function scoreEarAnswer(question, choiceId) {
    const correct = !!(question && choiceId === question.answer);
    return {
      correct: correct,
      expected: question ? question.answer : null,
      chosen: choiceId || null
    };
  }

  // 纯函数：把一次听辨作答合并进 earTest 状态（不修改入参），供 UI 与测试共用
  function applyEarAnswer(earTest, question, chosenId) {
    const safe = earTest || {};
    const byCategory = {};
    Object.keys(safe.byCategory || {}).forEach(function (category) {
      const entry = safe.byCategory[category] || {};
      byCategory[category] = {
        attempts: Number(entry.attempts) || 0,
        correct: Number(entry.correct) || 0
      };
    });
    const result = scoreEarAnswer(question, chosenId);
    const attempts = (Number(safe.attempts) || 0) + 1;
    const correct = (Number(safe.correct) || 0) + (result.correct ? 1 : 0);
    const category = question && question.category;
    if (category) {
      if (!byCategory[category]) byCategory[category] = { attempts: 0, correct: 0 };
      byCategory[category].attempts += 1;
      if (result.correct) byCategory[category].correct += 1;
    }
    const choices = question && Array.isArray(question.choices) ? question.choices : [];
    const chosenChoice = choices.filter(function (c) { return c.id === chosenId; })[0];
    const expectedChoice = choices.filter(function (c) { return c.id === (question && question.answer); })[0];
    const last = {
      questionId: question ? question.id : null,
      category: category || null,
      chosen: chosenId || null,
      chosenLabel: chosenChoice ? chosenChoice.label : (chosenId || ''),
      expected: question ? question.answer : null,
      expectedLabel: expectedChoice ? expectedChoice.label : (question ? question.answer : ''),
      correct: result.correct,
      ts: new Date().toISOString()
    };
    return {
      earTest: {
        attempts: attempts,
        correct: correct,
        byCategory: byCategory,
        last: last
      },
      result: result,
      expectedLabel: last.expectedLabel,
      chosenLabel: last.chosenLabel
    };
  }

  function summarizeEarTest(earTest) {
    const safe = earTest || {};
    const attempts = Number(safe.attempts) || 0;
    const correct = Number(safe.correct) || 0;
    const byCategory = {};
    Object.keys(safe.byCategory || {}).forEach(function (category) {
      const entry = safe.byCategory[category] || {};
      const total = Number(entry.attempts) || 0;
      const hit = Number(entry.correct) || 0;
      byCategory[category] = {
        attempts: total,
        correct: hit,
        accuracy: total ? Math.round((hit / total) * 100) / 100 : 0
      };
    });
    return {
      attempts: attempts,
      correct: correct,
      accuracy: attempts ? Math.round((correct / attempts) * 100) / 100 : 0,
      byCategory: byCategory
    };
  }

  const STAGE_DEFS = [
    { id: 'explore', label: '探索', desc: '随便听/玩声音，不要求好听' },
    { id: 'practice', label: '练习', desc: '跟着课程与技法做小练习' },
    { id: 'experiment', label: '实验', desc: '在 8 小节工程里试自己的想法' },
    { id: 'exhibition', label: '展示', desc: '保存版本 / 导出 / 写创作说明' }
  ];

  const api = {
    SELF_REPORT_ITEMS: SELF_REPORT_ITEMS,
    DIM_ORDER: DIM_ORDER,
    DIM_LABELS: DIM_LABELS,
    NEXT_STEPS: NEXT_STEPS,
    CAT_ITEMS: CAT_ITEMS,
    HUM_EXPECTED_MIDI: HUM_EXPECTED_MIDI,
    HUM_EXPECTED_NAMES: HUM_EXPECTED_NAMES,
    STAGE_DEFS: STAGE_DEFS,
    EAR_TRAIN_BANK: EAR_TRAIN_BANK,
    pickEarQuestion: pickEarQuestion,
    getEarQuestion: getEarQuestion,
    scoreEarAnswer: scoreEarAnswer,
    applyEarAnswer: applyEarAnswer,
    summarizeEarTest: summarizeEarTest,
    scoreSelfReport: scoreSelfReport,
    scoreCatRubric: scoreCatRubric,
    scoreHumTest: scoreHumTest,
    scoreTapTest: scoreTapTest,
    buildRadarScores: buildRadarScores,
    deriveFourExStage: deriveFourExStage
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Assessment = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
