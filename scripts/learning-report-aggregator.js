/*
 * 多参与者学习效果报告汇总分析（纯逻辑、无依赖）
 * ------------------------------------------------------------
 * 输入：学习中心导出的 learning-report-*.json（schemaVersion 1/2）或
 *       个人中心导出的完整数据 music-learning-data-*.json（会复用
 *       prototype/learning-model.js 的 buildLearningReport 转换）。
 * 输出：去标识化汇总指标、前后测配对比较（配对 t 检验）、成功标准判定、
 *       数据质量警告与可复现的 Markdown 报告。
 * 不修改输入、不读取音频、不包含原始答卷文本。
 */
'use strict';

const LM = require('../prototype/learning-model.js');

const AGGREGATE_SCHEMA_VERSION = 1;
const ANALYSIS_CONFIG = {
  supportedReportSchemaVersions: [1, 2],
  currentReportSchemaVersion: 2,
  recommendedMinParticipants: 5,
  thresholds: {
    accuracyDeltaPercent: 20,
    posttestAccuracyPercent: 80,
    workCompletedRatePercent: 70,
    masteryPercent: 50,
    masteryParticipantsRatePercent: 60
  }
};

function round(value, digits) {
  const d = digits === undefined ? 2 : digits;
  if (!isFinite(Number(value))) return null;
  const factor = Math.pow(10, d);
  return Math.round(Number(value) * factor) / factor;
}

function num(value, fallback) {
  const n = Number(value);
  return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
}

function mean(values) {
  if (!values || !values.length) return null;
  let sum = 0;
  values.forEach(function (v) { sum += v; });
  return sum / values.length;
}

function median(values) {
  if (!values || !values.length) return null;
  const sorted = values.slice().sort(function (a, b) { return a - b; });
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function sampleStdDev(values) {
  if (!values || values.length < 2) return null;
  const m = mean(values);
  let sum = 0;
  values.forEach(function (v) { sum += (v - m) * (v - m); });
  return Math.sqrt(sum / (values.length - 1));
}

function percent(part, total) {
  if (!total) return 0;
  return round((part / total) * 100, 1);
}

function logGamma(x) {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j += 1) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}

function betaContinuedFraction(a, b, x) {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m += 1) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regularizedIncompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnBeta = logGamma(a + b) - logGamma(a) - logGamma(b) +
    a * Math.log(x) + b * Math.log(1 - x);
  const bt = Math.exp(lnBeta);
  if (x < (a + 1) / (a + b + 2)) {
    return bt * betaContinuedFraction(a, b, x) / a;
  }
  return 1 - bt * betaContinuedFraction(b, a, 1 - x) / b;
}

function studentTTwoSidedP(t, df) {
  if (!isFinite(t) || !isFinite(df) || df <= 0) return null;
  if (t === 0) return 1;
  const x = df / (df + t * t);
  return regularizedIncompleteBeta(x, df / 2, 0.5);
}

function pairedTTest(deltas) {
  const values = (deltas || []).filter(function (v) { return isFinite(Number(v)); }).map(Number);
  const n = values.length;
  if (n < 2) {
    return { n: n, meanDelta: n === 1 ? round(values[0]) : null, sd: null, t: null, df: null, pTwoSided: null, note: '配对样本少于 2，无法计算配对 t 检验' };
  }
  const m = mean(values);
  const sd = sampleStdDev(values);
  const df = n - 1;
  if (sd === null || sd === 0) {
    return {
      n: n, meanDelta: round(m), sd: 0, t: null, df: df, pTwoSided: m === 0 ? 1 : null,
      note: m === 0 ? '所有差值均为 0' : '差值方差为 0，无法计算 t 检验（请同时参考个体值）'
    };
  }
  const se = sd / Math.sqrt(n);
  const t = m / se;
  const p = studentTTwoSidedP(t, df);
  return {
    n: n,
    meanDelta: round(m),
    sd: round(sd),
    t: round(t, 4),
    df: df,
    pTwoSided: p === null ? null : round(p, 4),
    note: n < 5 ? '小样本，p 值与显著性解释需谨慎' : ''
  };
}

function resolveNow(options) {
  const opts = options || {};
  if (typeof opts.generatedAt === 'string' && opts.generatedAt) return opts.generatedAt;
  if (isFinite(Number(opts.now))) return new Date(Number(opts.now)).toISOString();
  return new Date().toISOString();
}

function deriveFallbackParticipantId(fileName, index) {
  const base = String(fileName || '').split(/[\\/]/).pop();
  const m = base.match(/(?:learning-report|music-learning-data)-([A-Za-z0-9_-]+)\.json$/i);
  if (m && m[1] && m[1].toLowerCase() !== 'local') return m[1];
  return 'unassigned-' + (index + 1);
}

function unwrapCandidate(raw) {
  if (raw && typeof raw === 'object' && raw.state && typeof raw.state === 'object' && !raw.overview) {
    return raw.state;
  }
  return raw;
}

function extractReport(entry, options) {
  const opts = options || {};
  const fileName = entry && entry.fileName ? String(entry.fileName) : 'report.json';
  const warnings = [];
  if (!entry || entry.error) {
    return { ok: false, fileName: fileName, error: entry && entry.error ? String(entry.error) : '空文件条目' };
  }
  let raw = entry.raw;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch (err) {
      return { ok: false, fileName: fileName, error: 'JSON 解析失败: ' + err.message };
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, fileName: fileName, error: '文件顶层不是 JSON 对象' };
  }
  const candidate = unwrapCandidate(raw);
  let report = null;
  let sourceType = 'report';
  if (candidate.overview && candidate.mastery && (candidate.workStages || candidate.quiz || candidate.validation)) {
    report = candidate;
  } else if (Array.isArray(candidate.events) && (candidate.learning || candidate.projects || candidate.routes || candidate.system)) {
    const exportedAt = typeof candidate.exportedAt === 'string' ? candidate.exportedAt : '';
    const nowMs = exportedAt ? Date.parse(exportedAt) : (isFinite(Number(opts.now)) ? Number(opts.now) : Date.now());
    report = LM.buildLearningReport(candidate, { now: isFinite(nowMs) ? nowMs : Date.now() });
    if (exportedAt) report.generatedAt = exportedAt;
    sourceType = 'data-export';
    warnings.push({ code: 'converted_from_data_export', file: fileName, message: '完整数据导出已通过 learning-model.buildLearningReport 转换为学习效果报告' });
  } else {
    return { ok: false, fileName: fileName, error: '无法识别的文件结构（既不是学习效果报告，也不是完整数据导出）' };
  }
  const schemaVersion = isFinite(Number(report.schemaVersion)) ? Number(report.schemaVersion) : 0;
  if (ANALYSIS_CONFIG.supportedReportSchemaVersions.indexOf(schemaVersion) === -1) {
    if (schemaVersion > ANALYSIS_CONFIG.currentReportSchemaVersion) {
      warnings.push({ code: 'newer_report_schema', file: fileName, message: '报告 schemaVersion ' + schemaVersion + ' 高于当前支持版本 ' + ANALYSIS_CONFIG.currentReportSchemaVersion + '，按兼容模式解析' });
    } else {
      warnings.push({ code: 'unknown_report_schema', file: fileName, message: '报告缺少可识别的 schemaVersion，按兼容模式解析' });
    }
  }
  if (schemaVersion === 1 || !report.validation) {
    warnings.push({ code: 'missing_validation_section', file: fileName, message: '报告不含前后测独立卷 validation 字段（旧版报告），前后测指标按未交卷处理' });
  }
  const rawPid = typeof report.participantId === 'string' ? report.participantId.trim() : '';
  let participantId = rawPid;
  if (!participantId || participantId.toLowerCase() === 'local') {
    participantId = deriveFallbackParticipantId(fileName, opts.index || 0);
    warnings.push({ code: 'missing_participant_id', file: fileName, message: '报告缺少有效 participantId，已回退使用 "' + participantId + '"' });
  }
  const generatedAt = typeof report.generatedAt === 'string' && report.generatedAt ? report.generatedAt : '';
  return {
    ok: true,
    fileName: fileName,
    sourceType: sourceType,
    participantId: participantId,
    generatedAt: generatedAt,
    reportSchemaVersion: schemaVersion,
    report: report,
    warnings: warnings
  };
}

function extractByStage(validation, stageId) {
  const v = validation || {};
  const pre = v.pretest && v.pretest.byStage ? v.pretest.byStage[stageId] : null;
  const post = v.posttest && v.posttest.byStage ? v.posttest.byStage[stageId] : null;
  const comp = v.comparison && v.comparison.byStage ? v.comparison.byStage[stageId] : null;
  return {
    pretestAccuracyPercent: pre && pre.answered ? num(pre.accuracyPercent) : null,
    posttestAccuracyPercent: post && post.answered ? num(post.accuracyPercent) : null,
    deltaAccuracyPercent: comp && comp.deltaAccuracyPercent !== null && comp.deltaAccuracyPercent !== undefined
      ? num(comp.deltaAccuracyPercent) : null
  };
}

function summarizeParticipant(parsed) {
  const report = parsed.report || {};
  const validation = report.validation || {};
  const pre = validation.pretest || {};
  const post = validation.posttest || {};
  const preSubmitted = !!pre.submitted;
  const postSubmitted = !!post.submitted;
  const preAccuracy = preSubmitted ? num(pre.accuracyPercent, null) : null;
  const postAccuracy = postSubmitted ? num(post.accuracyPercent, null) : null;
  const paired = preSubmitted && postSubmitted && preAccuracy !== null && postAccuracy !== null;
  const mastery = report.mastery || {};
  const assessments = report.assessments || {};
  const projects = Array.isArray(report.projects) ? report.projects : [];
  const workStages = Array.isArray(report.workStages) ? report.workStages : [];
  const activity = report.activity || {};
  const review = report.review || {};
  const overview = report.overview || {};
  const stageMap = {};
  workStages.forEach(function (stage) {
    if (stage && stage.id) stageMap[stage.id] = !!stage.achieved;
  });
  const has8BarProject = projects.some(function (p) {
    return p && num(p.bars) >= 8 && num(p.melodyCount) >= 4 && num(p.lyricsLines) >= 1;
  });
  const hasAccompaniment = projects.some(function (p) {
    return p && (num(p.audioTracks) + num(p.synthTracks)) >= 1;
  });
  const hasMixDiagnosis = num(activity.mix_diagnosis_run) > 0;
  const hasFinalWav = num(activity.project_final_wav_exported) > 0;
  const workCompleted = has8BarProject && hasAccompaniment && hasMixDiagnosis && hasFinalWav;
  const outcome = review.outcomes || {};
  const stages = LM.STAGES.map(function (stage) { return stage.id; });
  const byStage = {};
  stages.forEach(function (stageId) { byStage[stageId] = extractByStage(validation, stageId); });
  return {
    participantId: parsed.participantId,
    sourceFile: parsed.fileName,
    sourceType: parsed.sourceType,
    reportSchemaVersion: parsed.reportSchemaVersion,
    generatedAt: parsed.generatedAt || null,
    validation: {
      pretestSubmitted: preSubmitted,
      posttestSubmitted: postSubmitted,
      paired: paired,
      pretestAccuracyPercent: preAccuracy,
      posttestAccuracyPercent: postAccuracy,
      deltaAccuracyPercent: paired ? round(postAccuracy - preAccuracy) : null,
      pretestCorrect: preSubmitted && pre.correct !== undefined ? num(pre.correct) : null,
      posttestCorrect: postSubmitted && post.correct !== undefined ? num(post.correct) : null,
      byStage: byStage
    },
    mastery: {
      percent: num(mastery.percent),
      mastered: num(mastery.mastered),
      totalSkills: num(mastery.totalSkills),
      completedChecks: num(mastery.completedChecks),
      totalChecks: num(mastery.totalChecks),
      checkPercent: num(mastery.checkPercent)
    },
    assessments: {
      passed: num(assessments.passed),
      total: num(assessments.total)
    },
    work: {
      completed: workCompleted,
      criteria: {
        has8BarProject: has8BarProject,
        hasAccompaniment: hasAccompaniment,
        hasMixDiagnosis: hasMixDiagnosis,
        hasFinalWav: hasFinalWav
      },
      projects: projects.length,
      workStagesAchieved: workStages.filter(function (s) { return s && s.achieved; }).length,
      workStages: stageMap
    },
    review: {
      records: num(review.records),
      due: num(review.due),
      upcoming: num(review.upcoming),
      remembered: num(outcome.remembered),
      fuzzy: num(outcome.fuzzy),
      forgot: num(outcome.forgot),
      lapses: num(review.lapses)
    },
    process: {
      lessonsCompleted: num(overview.lessonsCompleted),
      routes: num(overview.routes),
      projects: num(overview.projects),
      sessions: num(overview.sessions),
      eventCount: num(overview.eventCount),
      lastEventAt: overview.lastEventAt || null,
      weakSkills: Array.isArray(mastery.weakSkills) ? mastery.weakSkills.map(function (w) { return w && w.id; }).filter(Boolean) : []
    }
  };
}

function meanMetric(participants, getter) {
  const values = participants.map(getter).filter(function (v) { return v !== null && v !== undefined && isFinite(Number(v)); }).map(Number);
  return values.length ? round(mean(values)) : null;
}

function aggregateValidation(participants, reportsById) {
  const preSubmitted = participants.filter(function (p) { return p.validation.pretestSubmitted; });
  const postSubmitted = participants.filter(function (p) { return p.validation.posttestSubmitted; });
  const pairedParticipants = participants.filter(function (p) { return p.validation.paired; });
  const preScores = preSubmitted.map(function (p) { return num(p.validation.pretestAccuracyPercent); });
  const postScores = postSubmitted.map(function (p) { return num(p.validation.posttestAccuracyPercent); });
  const pairedPre = pairedParticipants.map(function (p) { return num(p.validation.pretestAccuracyPercent); });
  const pairedPost = pairedParticipants.map(function (p) { return num(p.validation.posttestAccuracyPercent); });
  const deltas = pairedParticipants.map(function (p) { return num(p.validation.posttestAccuracyPercent) - num(p.validation.pretestAccuracyPercent); });
  const test = pairedTTest(deltas);
  const improved20 = deltas.filter(function (d) { return d >= ANALYSIS_CONFIG.thresholds.accuracyDeltaPercent; }).length;
  const post80 = pairedParticipants.filter(function (p) {
    return num(p.validation.posttestAccuracyPercent) >= ANALYSIS_CONFIG.thresholds.posttestAccuracyPercent;
  }).length;
  const post80All = postSubmitted.filter(function (p) {
    return num(p.validation.posttestAccuracyPercent) >= ANALYSIS_CONFIG.thresholds.posttestAccuracyPercent;
  }).length;
  const byStage = {};
  LM.STAGES.forEach(function (stage) {
    const preVals = [];
    const postVals = [];
    const deltaVals = [];
    pairedParticipants.forEach(function (p) {
      const st = p.validation.byStage[stage.id] || {};
      if (st.pretestAccuracyPercent !== null && st.posttestAccuracyPercent !== null) {
        preVals.push(num(st.pretestAccuracyPercent));
        postVals.push(num(st.posttestAccuracyPercent));
        deltaVals.push(num(st.posttestAccuracyPercent) - num(st.pretestAccuracyPercent));
      }
    });
    byStage[stage.id] = {
      n: deltaVals.length,
      pretestMeanAccuracyPercent: preVals.length ? round(mean(preVals)) : null,
      posttestMeanAccuracyPercent: postVals.length ? round(mean(postVals)) : null,
      meanDeltaAccuracyPercent: deltaVals.length ? round(mean(deltaVals)) : null
    };
  });
  // 逐题配对分析：报告仅在前后测都交卷时含 items（30 题）
  const itemMap = {};
  pairedParticipants.forEach(function (p) {
    const report = reportsById[p.participantId];
    const items = report && report.validation && report.validation.pretest && report.validation.posttest
      ? { pre: report.validation.pretest.items || [], post: report.validation.posttest.items || [] }
      : null;
    if (!items || !items.pre.length || !items.post.length) return;
    const postByQ = {};
    items.post.forEach(function (it) { if (it && it.questionId) postByQ[it.questionId] = it; });
    items.pre.forEach(function (preIt) {
      if (!preIt || !preIt.questionId) return;
      const postIt = postByQ[preIt.questionId];
      if (!postIt) return;
      if (!itemMap[preIt.questionId]) {
        itemMap[preIt.questionId] = {
          questionId: preIt.questionId,
          stage: preIt.stage || null,
          skillId: preIt.skillId || null,
          n: 0,
          pretestCorrect: 0,
          posttestCorrect: 0
        };
      }
      const bucket = itemMap[preIt.questionId];
      bucket.n += 1;
      if (preIt.correct) bucket.pretestCorrect += 1;
      if (postIt.correct) bucket.posttestCorrect += 1;
    });
  });
  const byQuestion = Object.keys(itemMap).map(function (qid) {
    const b = itemMap[qid];
    const preRate = percent(b.pretestCorrect, b.n);
    const postRate = percent(b.posttestCorrect, b.n);
    return {
      questionId: b.questionId,
      stage: b.stage,
      skillId: b.skillId,
      n: b.n,
      pretestCorrectRatePercent: preRate,
      posttestCorrectRatePercent: postRate,
      deltaPercentPoints: round(postRate - preRate, 1)
    };
  }).sort(function (a, b) {
    const order = LM.QUIZ_QUESTIONS.map(function (q) { return q.id; });
    return order.indexOf(a.questionId) - order.indexOf(b.questionId);
  });
  return {
    participants: participants.length,
    pretestSubmitted: preSubmitted.length,
    posttestSubmitted: postSubmitted.length,
    pairedComplete: pairedParticipants.length,
    unpairedParticipantIds: participants.filter(function (p) { return !p.validation.paired; }).map(function (p) { return p.participantId; }),
    pretestSubmittedMeanAccuracyPercent: preScores.length ? round(mean(preScores)) : null,
    posttestSubmittedMeanAccuracyPercent: postScores.length ? round(mean(postScores)) : null,
    paired: {
      n: pairedParticipants.length,
      pretestMeanAccuracyPercent: pairedPre.length ? round(mean(pairedPre)) : null,
      posttestMeanAccuracyPercent: pairedPost.length ? round(mean(pairedPost)) : null,
      meanDeltaAccuracyPercent: deltas.length ? round(mean(deltas)) : null,
      medianDeltaAccuracyPercent: deltas.length ? round(median(deltas)) : null,
      minDeltaAccuracyPercent: deltas.length ? round(Math.min.apply(null, deltas)) : null,
      maxDeltaAccuracyPercent: deltas.length ? round(Math.max.apply(null, deltas)) : null,
      improvedAtLeast20ppCount: improved20,
      improvedAtLeast20ppPercent: percent(improved20, pairedParticipants.length),
      posttestAtLeast80Count: post80,
      posttestAtLeast80Percent: percent(post80, pairedParticipants.length),
      pairedTTest: test,
      individuals: pairedParticipants.map(function (p) {
        return {
          participantId: p.participantId,
          pretestAccuracyPercent: round(p.validation.pretestAccuracyPercent),
          posttestAccuracyPercent: round(p.validation.posttestAccuracyPercent),
          deltaAccuracyPercent: round(num(p.validation.posttestAccuracyPercent) - num(p.validation.pretestAccuracyPercent))
        };
      })
    },
    posttestAtLeast80AllSubmittedCount: post80All,
    byStage: byStage,
    byQuestion: byQuestion
  };
}

function aggregateLearningReports(entries, options) {
  const opts = options || {};
  const generatedAt = resolveNow(opts);
  const list = Array.isArray(entries) ? entries : [];
  const errors = [];
  const warnings = [];
  const parsedEntries = [];
  list.forEach(function (entry, index) {
    const parsed = extractReport(entry, {
      now: isFinite(Number(opts.now)) ? Number(opts.now) : Date.parse(generatedAt),
      index: index
    });
    if (!parsed.ok) {
      errors.push({ file: parsed.fileName, message: parsed.error });
      return;
    }
    parsed.warnings.forEach(function (w) { warnings.push(w); });
    parsedEntries.push(parsed);
  });

  // 同一 participantId 只保留最新导出的一份报告（按 generatedAt，其次按文件名稳定排序）
  const sorted = parsedEntries.slice().sort(function (a, b) {
    return String(a.fileName).localeCompare(String(b.fileName));
  });
  const byPid = {};
  const chosenOrder = [];
  sorted.forEach(function (parsed) {
    const pid = parsed.participantId;
    const existing = byPid[pid];
    if (!existing) {
      byPid[pid] = parsed;
      chosenOrder.push(pid);
      return;
    }
    const oldTime = Date.parse(existing.generatedAt) || 0;
    const newTime = Date.parse(parsed.generatedAt) || 0;
    const takeNew = newTime >= oldTime;
    const kept = takeNew ? parsed : existing;
    const ignored = takeNew ? existing : parsed;
    warnings.push({
      code: 'duplicate_participant',
      participantId: pid,
      file: kept.fileName,
      ignoredFile: ignored.fileName,
      message: '同一 participantId 存在多份导出，已保留最新报告 "' + kept.fileName + '"，忽略 "' + ignored.fileName + '"'
    });
    byPid[pid] = kept;
  });
  const selected = chosenOrder.map(function (pid) { return byPid[pid]; }).sort(function (a, b) {
    return String(a.participantId).localeCompare(String(b.participantId));
  });
  const participants = selected.map(summarizeParticipant);
  const reportsById = {};
  selected.forEach(function (parsed) { reportsById[parsed.participantId] = parsed.report; });

  if (participants.length > 0 && participants.length < ANALYSIS_CONFIG.recommendedMinParticipants) {
    warnings.push({
      code: 'sample_below_recommended_min',
      file: null,
      message: '有效参与者 ' + participants.length + ' 人，低于验证方案建议的最少 ' + ANALYSIS_CONFIG.recommendedMinParticipants + ' 人；统计结果仅作探索'
    });
  }
  const validation = aggregateValidation(participants, reportsById);

  const masteryPercents = participants.map(function (p) { return p.mastery.percent; });
  const masteryAtLeast50 = participants.filter(function (p) {
    return p.mastery.percent >= ANALYSIS_CONFIG.thresholds.masteryPercent;
  }).length;
  const checksCompleted = participants.map(function (p) { return p.mastery.completedChecks; });
  const checksPercent = participants.map(function (p) { return p.mastery.checkPercent; });
  const assessmentsPassed = participants.map(function (p) { return p.assessments.passed; });
  const assessmentsTotal = participants.length ? participants[0].assessments.total : 0;

  const workCompleted = participants.filter(function (p) { return p.work.completed; }).length;
  const criteriaKeys = ['has8BarProject', 'hasAccompaniment', 'hasMixDiagnosis', 'hasFinalWav'];
  const workCriteria = {};
  criteriaKeys.forEach(function (key) {
    const count = participants.filter(function (p) { return p.work.criteria[key]; }).length;
    workCriteria[key] = { count: count, percent: percent(count, participants.length) };
  });
  const stageIds = LM.WORK_STAGES_CONFIG.map(function (s) { return s.id; });
  const workStages = {};
  stageIds.forEach(function (id) {
    const count = participants.filter(function (p) { return p.work.workStages[id]; }).length;
    workStages[id] = { count: count, percent: percent(count, participants.length) };
  });
  const workStagesAchieved = participants.map(function (p) { return p.work.workStagesAchieved; });

  const reviewRecords = participants.map(function (p) { return p.review.records; });
  const reviewLapses = participants.map(function (p) { return p.review.lapses; });
  const reviewOutcomes = {
    remembered: participants.reduce(function (s, p) { return s + p.review.remembered; }, 0),
    fuzzy: participants.reduce(function (s, p) { return s + p.review.fuzzy; }, 0),
    forgot: participants.reduce(function (s, p) { return s + p.review.forgot; }, 0)
  };

  const lessonsCompleted = participants.map(function (p) { return p.process.lessonsCompleted; });
  const eventCounts = participants.map(function (p) { return p.process.eventCount; });
  const sessions = participants.map(function (p) { return p.process.sessions; });
  const projectsCount = participants.map(function (p) { return p.process.projects; });

  const thresholds = ANALYSIS_CONFIG.thresholds;
  const paired = validation.paired;
  const accuracyCriterion = paired.n > 0 && (
    (paired.meanDeltaAccuracyPercent !== null && paired.meanDeltaAccuracyPercent >= thresholds.accuracyDeltaPercent) ||
    (paired.posttestMeanAccuracyPercent !== null && paired.posttestMeanAccuracyPercent >= thresholds.posttestAccuracyPercent)
  );
  const workCriterion = participants.length > 0 && percent(workCompleted, participants.length) >= thresholds.workCompletedRatePercent;
  const masteryCriterion = participants.length > 0 && percent(masteryAtLeast50, participants.length) >= thresholds.masteryParticipantsRatePercent;
  const criteria = {
    accuracyImproved20ppOrPosttest80: {
      met: accuracyCriterion,
      value: paired.meanDeltaAccuracyPercent !== null ? paired.meanDeltaAccuracyPercent + ' 个百分点' : null,
      posttestMeanAccuracyPercent: paired.posttestMeanAccuracyPercent,
      threshold: '平均提升 ≥' + thresholds.accuracyDeltaPercent + ' 个百分点 或 后测平均 ≥' + thresholds.posttestAccuracyPercent + '%',
      note: paired.n === 0 ? '缺少前后测配对数据，无法判定' : ''
    },
    workCompletedRateAtLeast70: {
      met: workCriterion,
      value: percent(workCompleted, participants.length) + '%',
      count: workCompleted,
      threshold: '≥' + thresholds.workCompletedRatePercent + '% 参与者完成 8 小节作品并导出成品 WAV'
    },
    masteryAtLeast50RateAtLeast60: {
      met: masteryCriterion,
      value: percent(masteryAtLeast50, participants.length) + '%',
      count: masteryAtLeast50,
      threshold: '≥' + thresholds.masteryParticipantsRatePercent + '% 参与者技能掌握率达到 ' + thresholds.masteryPercent + '% 以上'
    }
  };

  return {
    schemaVersion: AGGREGATE_SCHEMA_VERSION,
    generatedAt: generatedAt,
    tool: 'learning-report-aggregator',
    config: ANALYSIS_CONFIG,
    inputs: {
      fileCount: list.length,
      acceptedFiles: selected.length,
      rejectedFiles: errors.length,
      participants: participants.length
    },
    aggregate: {
      validation: validation,
      mastery: {
        meanPercent: meanMetric(participants, function (p) { return p.mastery.percent; }),
        medianPercent: masteryPercents.length ? round(median(masteryPercents)) : null,
        meanMastered: meanMetric(participants, function (p) { return p.mastery.mastered; }),
        totalSkills: participants.length ? participants[0].mastery.totalSkills : 0,
        atLeast50Count: masteryAtLeast50,
        atLeast50Percent: percent(masteryAtLeast50, participants.length)
      },
      checks: {
        meanCompleted: meanMetric(participants, function (p) { return p.mastery.completedChecks; }),
        meanPercent: meanMetric(participants, function (p) { return p.mastery.checkPercent; }),
        totalChecks: participants.length ? participants[0].mastery.totalChecks : 0
      },
      assessments: {
        meanPassed: meanMetric(participants, function (p) { return p.assessments.passed; }),
        total: assessmentsTotal
      },
      work: {
        completedCount: workCompleted,
        completedRatePercent: percent(workCompleted, participants.length),
        criteria: workCriteria,
        meanProjects: meanMetric(participants, function (p) { return p.work.projects; }),
        meanWorkStagesAchieved: meanMetric(participants, function (p) { return p.work.workStagesAchieved; }),
        workStages: workStages
      },
      review: {
        meanRecords: meanMetric(participants, function (p) { return p.review.records; }),
        meanLapses: meanMetric(participants, function (p) { return p.review.lapses; }),
        totalRecords: reviewRecords.reduce(function (s, v) { return s + v; }, 0),
        totalLapses: reviewLapses.reduce(function (s, v) { return s + v; }, 0),
        outcomes: reviewOutcomes
      },
      process: {
        meanLessonsCompleted: meanMetric(participants, function (p) { return p.process.lessonsCompleted; }),
        meanEventCount: meanMetric(participants, function (p) { return p.process.eventCount; }),
        meanSessions: meanMetric(participants, function (p) { return p.process.sessions; }),
        meanProjects: meanMetric(participants, function (p) { return p.process.projects; }),
        totalLessonsCompleted: lessonsCompleted.reduce(function (s, v) { return s + v; }, 0),
        totalEvents: eventCounts.reduce(function (s, v) { return s + v; }, 0),
        totalSessions: sessions.reduce(function (s, v) { return s + v; }, 0),
        totalProjects: projectsCount.reduce(function (s, v) { return s + v; }, 0)
      }
    },
    successCriteria: criteria,
    participants: participants,
    dataQuality: {
      warnings: warnings,
      errors: errors,
      limitations: [
        '统计结果基于参与者本机导出的报告 JSON，未包含音频二进制或原始答卷文本。',
        '小样本（5–10 人）下 p 值仅作参考，应同时报告个体值与质性访谈。',
        '作品完成判定使用报告中的工程摘要与事件计数（8 小节、旋律、歌词、伴奏轨、混音诊断、成品 WAV 导出）。',
        '事件活跃天数/逐日轨迹需结合完整数据导出 events 另行分析；本汇总使用报告聚合字段。'
      ]
    }
  };
}

function formatNumber(value, suffix) {
  if (value === null || value === undefined) return '—';
  return String(value) + (suffix || '');
}

function renderMarkdown(result) {
  const r = result || {};
  const agg = r.aggregate || {};
  const val = agg.validation || {};
  const paired = val.paired || {};
  const lines = [];
  lines.push('# 系统学习效果验证汇总报告');
  lines.push('');
  lines.push('- 生成时间：' + (r.generatedAt || ''));
  lines.push('- 汇总工具：' + (r.tool || 'learning-report-aggregator') + '（schemaVersion ' + (r.schemaVersion || 1) + '）');
  lines.push('- 输入文件：' + ((r.inputs && r.inputs.fileCount) || 0) + ' 份；有效参与者：' + ((r.inputs && r.inputs.participants) || 0) + ' 人；拒绝文件：' + ((r.inputs && r.inputs.rejectedFiles) || 0) + ' 份');
  lines.push('- 注意：去标识化汇总，不含音频、不含原始答卷文本；小样本结论需结合个体值与访谈。');
  lines.push('');
  lines.push('## 1. 成功标准判定');
  lines.push('');
  lines.push('| 标准 | 结果 | 当前值 | 门槛 | 说明 |');
  lines.push('| --- | --- | --- | --- | --- |');
  const criteria = r.successCriteria || {};
  Object.keys(criteria).forEach(function (key) {
    const c = criteria[key];
    lines.push('| ' + key + ' | ' + (c.met ? '通过' : '未通过') + ' | ' +
      (c.value === null || c.value === undefined ? '—' : c.value) + ' | ' + (c.threshold || '') + ' | ' + (c.note || '') + ' |');
  });
  lines.push('');
  lines.push('## 2. 前后测独立卷（固定 30 题）');
  lines.push('');
  lines.push('- 前测交卷：' + (val.pretestSubmitted || 0) + ' 人；后测交卷：' + (val.posttestSubmitted || 0) + ' 人；配对完整：' + (val.pairedComplete || 0) + ' 人');
  lines.push('- 前测平均正确率（已交卷）：' + formatNumber(val.pretestSubmittedMeanAccuracyPercent, '%') +
    '；后测平均正确率（已交卷）：' + formatNumber(val.posttestSubmittedMeanAccuracyPercent, '%'));
  lines.push('- 配对样本：n=' + (paired.n || 0) + '，前测均值 ' + formatNumber(paired.pretestMeanAccuracyPercent, '%') +
    ' → 后测均值 ' + formatNumber(paired.posttestMeanAccuracyPercent, '%') + '（平均变化 ' +
    formatNumber(paired.meanDeltaAccuracyPercent, ' 个百分点') + '，中位数 ' + formatNumber(paired.medianDeltaAccuracyPercent, ' 个百分点') + '）');
  const test = paired.pairedTTest || {};
  lines.push('- 配对 t 检验：t=' + formatNumber(test.t) + '，df=' + formatNumber(test.df) +
    '，双侧 p=' + formatNumber(test.pTwoSided) + (test.note ? '（' + test.note + '）' : ''));
  lines.push('- 提升 ≥20 个百分点：' + (paired.improvedAtLeast20ppCount || 0) + ' 人（' + formatNumber(paired.improvedAtLeast20ppPercent, '%') +
    '）；后测 ≥80%：' + (paired.posttestAtLeast80Count || 0) + ' 人（' + formatNumber(paired.posttestAtLeast80Percent, '%') + '）');
  if (val.unpairedParticipantIds && val.unpairedParticipantIds.length) {
    lines.push('- 未完成前后测配对：' + val.unpairedParticipantIds.join('、'));
  }
  lines.push('');
  lines.push('### 分阶段正确率');
  lines.push('');
  lines.push('| 阶段 | n | 前测均值 | 后测均值 | 平均变化 |');
  lines.push('| --- | --- | --- | --- | --- |');
  const byStage = val.byStage || {};
  LM.STAGES.forEach(function (stage) {
    const s = byStage[stage.id] || {};
    lines.push('| ' + stage.label + '（' + stage.id + '） | ' + (s.n || 0) + ' | ' +
      formatNumber(s.pretestMeanAccuracyPercent, '%') + ' | ' + formatNumber(s.posttestMeanAccuracyPercent, '%') + ' | ' +
      formatNumber(s.meanDeltaAccuracyPercent, ' 个百分点') + ' |');
  });
  lines.push('');
  if (val.byQuestion && val.byQuestion.length) {
    lines.push('### 逐题正确率（两卷均交卷者）');
    lines.push('');
    lines.push('| 题目 | 阶段 | 技能 | n | 前测 | 后测 | 变化 |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    val.byQuestion.forEach(function (q) {
      lines.push('| ' + q.questionId + ' | ' + q.stage + ' | ' + q.skillId + ' | ' + q.n + ' | ' +
        formatNumber(q.pretestCorrectRatePercent, '%') + ' | ' + formatNumber(q.posttestCorrectRatePercent, '%') + ' | ' +
        formatNumber(q.deltaPercentPoints, ' pp') + ' |');
    });
    lines.push('');
  }
  lines.push('## 3. 掌握度、测评与作品');
  lines.push('');
  lines.push('| 指标 | 汇总值 |');
  lines.push('| --- | --- |');
  const mastery = agg.mastery || {};
  const checks = agg.checks || {};
  const assessments = agg.assessments || {};
  lines.push('| 技能掌握率均值 | ' + formatNumber(mastery.meanPercent, '%') + ' |');
  lines.push('| 技能掌握率中位数 | ' + formatNumber(mastery.medianPercent, '%') + ' |');
  lines.push('| 平均达标技能数 | ' + formatNumber(mastery.meanMastered) + ' / ' + (mastery.totalSkills || 15) + ' |');
  lines.push('| 掌握率 ≥50% 参与者 | ' + (mastery.atLeast50Count || 0) + ' 人（' + formatNumber(mastery.atLeast50Percent, '%') + '） |');
  lines.push('| 检查项完成率均值 | ' + formatNumber(checks.meanPercent, '%') + '（平均 ' + formatNumber(checks.meanCompleted) + ' / ' + (checks.totalChecks || 38) + '） |');
  lines.push('| 阶段测评平均通过数 | ' + formatNumber(assessments.meanPassed) + ' / ' + (assessments.total || 5) + ' |');
  const work = agg.work || {};
  lines.push('| 完成 8 小节作品并导出成品 WAV | ' + (work.completedCount || 0) + ' 人（' + formatNumber(work.completedRatePercent, '%') + '） |');
  lines.push('| 平均作品阶段里程碑达成数 | ' + formatNumber(work.meanWorkStagesAchieved) + ' / 3 |');
  const stageLabels = {};
  LM.WORK_STAGES_CONFIG.forEach(function (s) { stageLabels[s.id] = s.label; });
  Object.keys(work.workStages || {}).forEach(function (id) {
    const st = work.workStages[id];
    lines.push('| 里程碑：' + (stageLabels[id] || id) + ' | ' + st.count + ' 人（' + formatNumber(st.percent, '%') + '） |');
  });
  if (work.criteria) {
    lines.push('| 作品条件：8 小节/旋律/歌词 | ' + work.criteria.has8BarProject.count + ' 人 |');
    lines.push('| 作品条件：伴奏轨 | ' + work.criteria.hasAccompaniment.count + ' 人 |');
    lines.push('| 作品条件：混音诊断 | ' + work.criteria.hasMixDiagnosis.count + ' 人 |');
    lines.push('| 作品条件：成品 WAV 导出 | ' + work.criteria.hasFinalWav.count + ' 人 |');
  }
  lines.push('');
  lines.push('## 4. 复习与过程');
  lines.push('');
  const review = agg.review || {};
  const process = agg.process || {};
  lines.push('- 复习记录：总 ' + (review.totalRecords || 0) + ' 条（均值 ' + formatNumber(review.meanRecords) + '）；记住/模糊/忘记 = ' +
    ((review.outcomes && review.outcomes.remembered) || 0) + ' / ' + ((review.outcomes && review.outcomes.fuzzy) || 0) + ' / ' +
    ((review.outcomes && review.outcomes.forgot) || 0) + '；lapses 总数 ' + (review.totalLapses || 0));
  lines.push('- 过程：平均完成课程 ' + formatNumber(process.meanLessonsCompleted) + ' 节；平均事件 ' + formatNumber(process.meanEventCount) +
    ' 条；平均会话 ' + formatNumber(process.meanSessions) + ' 次；平均工程 ' + formatNumber(process.meanProjects) + ' 个');
  lines.push('');
  lines.push('## 5. 参与者个体值');
  lines.push('');
  lines.push('| participantId | 前测 | 后测 | 变化 | 掌握率 | 测评通过 | 作品完成 | 作品阶段 | 事件数 | 来源文件 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  (r.participants || []).forEach(function (p) {
    const v = p.validation;
    lines.push('| ' + p.participantId + ' | ' + formatNumber(v.pretestAccuracyPercent, '%') + ' | ' +
      formatNumber(v.posttestAccuracyPercent, '%') + ' | ' + formatNumber(v.deltaAccuracyPercent, ' pp') + ' | ' +
      formatNumber(p.mastery.percent, '%') + ' | ' + p.assessments.passed + '/' + p.assessments.total + ' | ' +
      (p.work.completed ? '是' : '否') + ' | ' + p.work.workStagesAchieved + '/3 | ' + p.process.eventCount + ' | ' + p.sourceFile + ' |');
  });
  lines.push('');
  lines.push('## 6. 数据质量与局限');
  lines.push('');
  const dq = r.dataQuality || {};
  if (dq.errors && dq.errors.length) {
    lines.push('### 拒绝文件');
    lines.push('');
    dq.errors.forEach(function (e) { lines.push('- ' + e.file + '：' + e.message); });
    lines.push('');
  }
  if (dq.warnings && dq.warnings.length) {
    lines.push('### 警告');
    lines.push('');
    dq.warnings.forEach(function (w) {
      lines.push('- [' + w.code + ']' + (w.file ? '（' + w.file + '）' : '') + ' ' + w.message);
    });
    lines.push('');
  } else {
    lines.push('- 无数据质量警告。');
    lines.push('');
  }
  lines.push('### 已知局限与下一步');
  lines.push('');
  (dq.limitations || []).forEach(function (l) { lines.push('- ' + l); });
  lines.push('');
  return lines.join('\n');
}

module.exports = {
  AGGREGATE_SCHEMA_VERSION: AGGREGATE_SCHEMA_VERSION,
  ANALYSIS_CONFIG: ANALYSIS_CONFIG,
  extractReport: extractReport,
  summarizeParticipant: summarizeParticipant,
  pairedTTest: pairedTTest,
  studentTTwoSidedP: studentTTwoSidedP,
  aggregateLearningReports: aggregateLearningReports,
  renderMarkdown: renderMarkdown
};
