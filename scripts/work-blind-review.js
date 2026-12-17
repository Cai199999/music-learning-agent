/*
 * 作品盲评评分表与汇总（纯逻辑、无依赖）
 * ------------------------------------------------------------
 * 用于 Phase 5 真实用户实验的“作品质量”人工盲评：
 *   - 3 名评审按 4 个维度（表达清晰/结构完整/听感平衡/完成度）1–5 分评分
 *   - 评分表只使用盲评编号 workId，不包含 participantId；编号对照表单独保存
 *   - 校验 CSV/JSON 记录、汇总各作品维度均值/评审间差异、输出 JSON/Markdown/CSV
 * 评分锚点与维度集中定义在 RUBRIC_CONFIG，模板由同一配置生成。
 */
'use strict';

const BLIND_REVIEW_SCHEMA_VERSION = 1;
const RUBRIC_CONFIG = {
  scaleMin: 1,
  scaleMax: 5,
  requiredReviewers: 3,
  scoreFields: ['expression_clarity', 'structure_completeness', 'balance_listening', 'completion'],
  optionalFields: ['comment', 'reviewedAt'],
  dimensions: [
    {
      id: 'expression_clarity',
      label: '表达清晰',
      anchors: {
        1: '几乎听不出想表达的情绪或画面，素材像随手拼凑',
        2: '有零散想法，但前后不一致或多数乐句偏离主题',
        3: '能听出基本情绪/主题，但部分乐句让人困惑',
        4: '主题或情绪清晰，大部分乐句都服务于表达',
        5: '表达明确统一，听完能准确说出想传达的感受与画面'
      }
    },
    {
      id: 'structure_completeness',
      label: '结构完整',
      anchors: {
        1: '只有零碎片段，听不出起止或乐段关系',
        2: '有开头但缺少展开与收束，结构感弱',
        3: '能分出至少两个乐段或重复关系，但对比/过渡生硬',
        4: '段落层次清楚，有进入、对比和回来',
        5: '结构完整且有清晰的铺垫、对比与收束'
      }
    },
    {
      id: 'balance_listening',
      label: '听感平衡',
      anchors: {
        1: '明显削波、刺耳或低频遮蔽严重，几乎听不清主要内容',
        2: '多轨严重打架或音量失衡，主次不分',
        3: '基本可听，但某频段或某轨偏吵/偏弱',
        4: '各轨音量与频段大体平衡，主要元素清楚',
        5: '平衡自然，空间与动态协调，久听不疲劳'
      }
    },
    {
      id: 'completion',
      label: '完成度',
      anchors: {
        1: '只有草稿/未导出，或关键段落缺失',
        2: '有导出但缺少关键元素（歌词/伴奏/收尾等）',
        3: '基本完整，但仍有明显未处理的细节',
        4: '旋律/歌词/伴奏/混音等主要环节完成，少量瑕疵不影响听感',
        5: '从词曲、编曲到混音母带导出均完整，可直接展示'
      }
    }
  ]
};
const CSV_HEADERS = ['workId', 'reviewerId'].concat(RUBRIC_CONFIG.scoreFields, RUBRIC_CONFIG.optionalFields);
const WORK_KEY_HEADERS = ['workId', 'participantId', 'wavFileName', 'exportedAt', 'notes'];
const TEMPLATE_FILES = {
  scores: 'blind-review-scores-template.csv',
  workKey: 'blind-review-work-key-template.csv'
};

function round(value, digits) {
  const d = digits === undefined ? 2 : digits;
  if (!isFinite(Number(value))) return null;
  const factor = Math.pow(10, d);
  return Math.round(Number(value) * factor) / factor;
}

function mean(values) {
  if (!values || !values.length) return null;
  let sum = 0;
  values.forEach(function (v) { sum += v; });
  return sum / values.length;
}

function sampleStdDev(values) {
  if (!values || values.length < 2) return null;
  const m = mean(values);
  let sum = 0;
  values.forEach(function (v) { sum += (v - m) * (v - m); });
  return Math.sqrt(sum / (values.length - 1));
}

function trimString(value) {
  return typeof value === 'string' ? value.trim() : (value === null || value === undefined ? '' : String(value).trim());
}

function resolveNow(options) {
  const opts = options || {};
  if (typeof opts.generatedAt === 'string' && opts.generatedAt) return opts.generatedAt;
  if (isFinite(Number(opts.now))) return new Date(Number(opts.now)).toISOString();
  return new Date().toISOString();
}

function renderCsvTemplate() {
  return CSV_HEADERS.join(',') + '\n';
}

function renderWorkKeyTemplate() {
  return WORK_KEY_HEADERS.join(',') + '\n';
}

function parseCsvRows(text) {
  const input = String(text === undefined || text === null ? '' : text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === '') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] !== '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(function (r) {
    return r.some(function (cell) { return trimString(cell) !== ''; });
  });
}

function parseReviewCsv(text, meta) {
  const opts = meta || {};
  const fileName = opts.fileName || 'scores.csv';
  const errors = [];
  const warnings = [];
  const rows = parseCsvRows(text);
  if (!rows.length) {
    return { ok: false, headers: [], records: [], errors: [{ file: fileName, code: 'empty_csv', message: '评分表为空' }], warnings: warnings };
  }
  const headers = rows[0].map(function (h) { return trimString(h); });
  const headerIndex = {};
  headers.forEach(function (h, i) { if (h && headerIndex[h] === undefined) headerIndex[h] = i; });
  const required = ['workId', 'reviewerId'].concat(RUBRIC_CONFIG.scoreFields);
  const missing = required.filter(function (h) { return headerIndex[h] === undefined; });
  if (missing.length) {
    errors.push({ file: fileName, code: 'missing_columns', message: 'CSV 缺少必需列: ' + missing.join(', ') });
    return { ok: false, headers: headers, records: [], errors: errors, warnings: warnings };
  }
  const sensitiveHeader = headers.filter(function (h) {
    return /participant|真实姓名|姓名|email|phone/i.test(h);
  });
  if (sensitiveHeader.length) {
    warnings.push({
      code: 'possible_unblinded_field',
      file: fileName,
      message: '评分表出现可能破坏盲评的列: ' + sensitiveHeader.join(', ') + '（请只使用 workId，对照表单独保存）'
    });
  }
  const records = [];
  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const record = {
      _row: r + 1,
      _sourceFile: fileName
    };
    headers.forEach(function (h, i) {
      if (!h) return;
      record[h] = i < row.length ? row[i] : '';
    });
    records.push(record);
  }
  return { ok: true, headers: headers, records: records, errors: errors, warnings: warnings };
}

function parseReviewJson(raw, meta) {
  const opts = meta || {};
  const fileName = opts.fileName || 'scores.json';
  let data = raw;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch (err) {
      return { ok: false, records: [], errors: [{ file: fileName, code: 'invalid_json', message: 'JSON 解析失败: ' + err.message }], warnings: [] };
    }
  }
  let list = null;
  if (Array.isArray(data)) list = data;
  else if (data && typeof data === 'object' && Array.isArray(data.reviews)) list = data.reviews;
  if (!list) {
    return { ok: false, records: [], errors: [{ file: fileName, code: 'invalid_structure', message: 'JSON 需为评分记录数组或包含 reviews 数组的对象' }], warnings: [] };
  }
  const records = list.map(function (item, i) {
    const copy = Object.assign({}, item && typeof item === 'object' ? item : {});
    copy._row = i + 1;
    copy._sourceFile = fileName;
    return copy;
  });
  return { ok: true, records: records, errors: [], warnings: [] };
}

function parseScoreValue(value) {
  if (typeof value === 'number') {
    return isFinite(value) && Math.round(value) === value ? value : NaN;
  }
  const text = trimString(value);
  if (!/^\d+$/.test(text)) return NaN;
  return Number(text);
}

function validateBlindReviews(records) {
  const valid = [];
  const errors = [];
  const warnings = [];
  const seen = {};
  (Array.isArray(records) ? records : []).forEach(function (raw, index) {
    const row = raw && raw._row !== undefined ? raw._row : index + 1;
    const file = raw && raw._sourceFile ? raw._sourceFile : null;
    const recordErrors = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push({ row: row, file: file, code: 'invalid_record', message: '评分记录不是对象' });
      return;
    }
    const workId = trimString(raw.workId);
    const reviewerId = trimString(raw.reviewerId);
    if (!workId) recordErrors.push({ code: 'missing_work_id', message: '缺少 workId' });
    if (!reviewerId) recordErrors.push({ code: 'missing_reviewer_id', message: '缺少 reviewerId' });
    const scores = {};
    RUBRIC_CONFIG.dimensions.forEach(function (dim) {
      const value = parseScoreValue(raw[dim.id]);
      if (!isFinite(value) || value < RUBRIC_CONFIG.scaleMin || value > RUBRIC_CONFIG.scaleMax) {
        recordErrors.push({
          code: 'invalid_score',
          message: dim.label + '（' + dim.id + '）必须是 ' + RUBRIC_CONFIG.scaleMin + '–' + RUBRIC_CONFIG.scaleMax + ' 的整数，当前为 "' + trimString(raw[dim.id]) + '"'
        });
      } else {
        scores[dim.id] = value;
      }
    });
    let reviewedAt = null;
    if (raw.reviewedAt !== undefined && trimString(raw.reviewedAt) !== '') {
      const text = trimString(raw.reviewedAt);
      const ms = Date.parse(text);
      if (!isFinite(ms)) recordErrors.push({ code: 'invalid_reviewed_at', message: 'reviewedAt 不是可解析的时间: "' + text + '"' });
      else reviewedAt = new Date(ms).toISOString();
    }
    const key = workId + '\u0000' + reviewerId;
    if (workId && reviewerId && seen[key]) {
      recordErrors.push({ code: 'duplicate_review', message: '同一作品与评审重复评分: workId=' + workId + ', reviewerId=' + reviewerId });
    }
    const sensitiveKeys = Object.keys(raw).filter(function (k) {
      return k.charAt(0) !== '_' && /participant|真实姓名|姓名|email|phone/i.test(k);
    });
    if (sensitiveKeys.length) {
      warnings.push({
        row: row,
        file: file,
        workId: workId || null,
        reviewerId: reviewerId || null,
        code: 'possible_unblinded_field',
        message: '评分记录包含可能破坏盲评的字段: ' + sensitiveKeys.join(', ')
      });
    }
    if (recordErrors.length) {
      recordErrors.forEach(function (e) {
        errors.push(Object.assign({ row: row, file: file, workId: workId || null, reviewerId: reviewerId || null }, e));
      });
      return;
    }
    seen[key] = true;
    const comment = raw.comment === undefined || raw.comment === null ? '' : String(raw.comment).trim();
    valid.push({
      workId: workId,
      reviewerId: reviewerId,
      scores: scores,
      comment: comment,
      reviewedAt: reviewedAt
    });
  });
  return { validRecords: valid, errors: errors, warnings: warnings };
}

function aggregateBlindReviews(records, options) {
  const opts = options || {};
  const generatedAt = resolveNow(opts);
  const extraErrors = Array.isArray(opts.extraErrors) ? opts.extraErrors.slice() : [];
  const extraWarnings = Array.isArray(opts.extraWarnings) ? opts.extraWarnings.slice() : [];
  const totalInputRecords = Array.isArray(records) ? records.length : 0;
  const checked = validateBlindReviews(records);
  const errors = extraErrors.concat(checked.errors);
  const warnings = extraWarnings.concat(checked.warnings);
  const workMap = {};
  const reviewerSet = {};
  checked.validRecords.forEach(function (rec) {
    if (!workMap[rec.workId]) workMap[rec.workId] = [];
    workMap[rec.workId].push(rec);
    reviewerSet[rec.reviewerId] = true;
  });
  const workIds = Object.keys(workMap).sort();
  const works = workIds.map(function (workId) {
    const recs = workMap[workId].slice().sort(function (a, b) { return a.reviewerId.localeCompare(b.reviewerId); });
    if (recs.length < RUBRIC_CONFIG.requiredReviewers) {
      warnings.push({
        workId: workId,
        code: 'fewer_than_recommended_reviewers',
        message: '作品 ' + workId + ' 只有 ' + recs.length + ' 位评审评分（建议 ' + RUBRIC_CONFIG.requiredReviewers + ' 位）'
      });
    }
    const dimensions = {};
    RUBRIC_CONFIG.dimensions.forEach(function (dim) {
      const values = recs.map(function (r) { return r.scores[dim.id]; });
      dimensions[dim.id] = {
        label: dim.label,
        mean: round(mean(values)),
        min: Math.min.apply(null, values),
        max: Math.max.apply(null, values),
        sd: values.length >= 2 ? round(sampleStdDev(values)) : null
      };
    });
    const reviewerScores = recs.map(function (rec) {
      const overall = mean(RUBRIC_CONFIG.dimensions.map(function (dim) { return rec.scores[dim.id]; }));
      return {
        reviewerId: rec.reviewerId,
        scores: Object.assign({}, rec.scores),
        overallMean: round(overall),
        comment: rec.comment,
        reviewedAt: rec.reviewedAt
      };
    });
    const overallMeans = reviewerScores.map(function (r) { return r.overallMean; });
    return {
      workId: workId,
      reviewerCount: recs.length,
      dimensions: dimensions,
      overallMean: round(mean(overallMeans)),
      reviewerRange: round(Math.max.apply(null, overallMeans) - Math.min.apply(null, overallMeans)),
      reviewerSpreadSd: overallMeans.length >= 2 ? round(sampleStdDev(overallMeans)) : null,
      reviewers: reviewerScores
    };
  });
  const midpoint = (RUBRIC_CONFIG.scaleMin + RUBRIC_CONFIG.scaleMax) / 2;
  const dimensionMeans = {};
  RUBRIC_CONFIG.dimensions.forEach(function (dim) {
    dimensionMeans[dim.id] = {
      label: dim.label,
      mean: works.length ? round(mean(works.map(function (w) { return w.dimensions[dim.id].mean; }))) : null
    };
  });
  const spreads = works.map(function (w) { return w.reviewerSpreadSd; }).filter(function (v) { return v !== null && v !== undefined; });
  const overallMean = works.length ? round(mean(works.map(function (w) { return w.overallMean; }))) : null;
  return {
    schemaVersion: BLIND_REVIEW_SCHEMA_VERSION,
    generatedAt: generatedAt,
    tool: 'blind-review-aggregator',
    rubric: {
      scaleMin: RUBRIC_CONFIG.scaleMin,
      scaleMax: RUBRIC_CONFIG.scaleMax,
      requiredReviewers: RUBRIC_CONFIG.requiredReviewers,
      dimensions: RUBRIC_CONFIG.dimensions.map(function (d) { return { id: d.id, label: d.label }; })
    },
    inputs: {
      records: totalInputRecords,
      validRecords: checked.validRecords.length,
      rejectedRecords: totalInputRecords - checked.validRecords.length,
      works: works.length,
      reviewers: Object.keys(reviewerSet).length
    },
    summary: {
      overallMean: overallMean,
      midpoint: midpoint,
      worksBelowMidpointCount: works.filter(function (w) { return w.overallMean < midpoint; }).length,
      dimensionMeans: dimensionMeans,
      meanReviewerSpreadSd: spreads.length ? round(mean(spreads)) : null,
      worksAtFullReviewers: works.filter(function (w) { return w.reviewerCount >= RUBRIC_CONFIG.requiredReviewers; }).length
    },
    works: works,
    dataQuality: {
      warnings: warnings,
      errors: errors,
      limitations: [
        '盲评评分只使用 workId，不要与 participantId 或平台指标一起展示给评审；对照表由研究负责人单独保存。',
        '评分表不包含音频二进制；每位评审独立评分后再汇总，避免互相影响。',
        '小样本下评审间差异与均值仅作探索性描述，不替代人工访谈与完整量表信度检验。'
      ]
    }
  };
}

function formatNumber(value, suffix) {
  if (value === null || value === undefined) return '—';
  return String(value) + (suffix || '');
}

function renderBlindReviewMarkdown(result) {
  const r = result || {};
  const summary = r.summary || {};
  const lines = [];
  lines.push('# 作品盲评汇总报告');
  lines.push('');
  lines.push('- 生成时间：' + (r.generatedAt || ''));
  lines.push('- 量表：' + ((r.rubric && r.rubric.scaleMin) || 1) + '–' + ((r.rubric && r.rubric.scaleMax) || 5) +
    ' 分；建议评审人数：' + ((r.rubric && r.rubric.requiredReviewers) || 3) + ' 人');
  lines.push('- 输入记录：' + ((r.inputs && r.inputs.records) || 0) + ' 条；有效 ' + ((r.inputs && r.inputs.validRecords) || 0) +
    ' 条；作品 ' + ((r.inputs && r.inputs.works) || 0) + ' 个；评审 ' + ((r.inputs && r.inputs.reviewers) || 0) + ' 人'); 
  lines.push('- 说明：按 workId 去标识化汇总，不包含 participantId/音频；评审应独立盲评。');
  lines.push('');
  lines.push('## 1. 总体与维度均值');
  lines.push('');
  lines.push('| 指标 | 值 |');
  lines.push('| --- | --- |');
  lines.push('| 作品总均分（1–5，按作品等权） | ' + formatNumber(summary.overallMean) + ' |');
  const dims = summary.dimensionMeans || {};
  Object.keys(dims).forEach(function (id) {
    lines.push('| 维度：' + dims[id].label + ' | ' + formatNumber(dims[id].mean) + ' |');
  });
  lines.push('| 评审间总体均分标准差均值 | ' + formatNumber(summary.meanReviewerSpreadSd) + ' |');
  lines.push('| 低于中点（< ' + (summary.midpoint || 3) + '）作品数 | ' + (summary.worksBelowMidpointCount || 0) + ' |');
  lines.push('');
  lines.push('## 2. 各作品评分');
  lines.push('');
  const dimDefs = (r.rubric && r.rubric.dimensions) || RUBRIC_CONFIG.dimensions.map(function (d) { return { id: d.id, label: d.label }; });
  lines.push('| workId | 评审数 | ' + dimDefs.map(function (d) { return d.label; }).join(' | ') + ' | 总均分 | 评审极差 | 评审间SD |');
  lines.push('| --- | --- | ' + dimDefs.map(function () { return '---'; }).join(' | ') + ' | --- | --- | --- |');
  (r.works || []).forEach(function (w) {
    lines.push('| ' + w.workId + ' | ' + w.reviewerCount + ' | ' +
      dimDefs.map(function (d) { return formatNumber(w.dimensions[d.id].mean); }).join(' | ') + ' | ' +
      formatNumber(w.overallMean) + ' | ' + formatNumber(w.reviewerRange) + ' | ' + formatNumber(w.reviewerSpreadSd) + ' |');
  });
  lines.push('');
  const withComments = (r.works || []).filter(function (w) {
    return w.reviewers.some(function (rv) { return rv.comment; });
  });
  if (withComments.length) {
    lines.push('### 质性评语（按作品与评审编号）');
    lines.push('');
    withComments.forEach(function (w) {
      lines.push('- **' + w.workId + '**');
      w.reviewers.forEach(function (rv) {
        if (rv.comment) lines.push('  - ' + rv.reviewerId + '：' + rv.comment);
      });
    });
    lines.push('');
  }
  lines.push('## 3. 数据质量与局限');
  lines.push('');
  const dq = r.dataQuality || {};
  if (dq.errors && dq.errors.length) {
    lines.push('### 被拒绝的记录/解析错误');
    lines.push('');
    dq.errors.forEach(function (e) {
      lines.push('- ' + (e.file ? e.file + ' ' : '') + (e.row ? '第 ' + e.row + ' 行 ' : '') + '[' + e.code + '] ' + e.message);
    });
    lines.push('');
  }
  if (dq.warnings && dq.warnings.length) {
    lines.push('### 警告');
    lines.push('');
    dq.warnings.forEach(function (w) {
      lines.push('- ' + (w.workId ? '[' + w.workId + '] ' : '') + (w.file ? '（' + w.file + '）' : '') + '[' + w.code + '] ' + w.message);
    });
    lines.push('');
  } else if (!dq.errors || !dq.errors.length) {
    lines.push('- 无数据质量警告。');
    lines.push('');
  }
  lines.push('### 已知局限');
  lines.push('');
  (dq.limitations || []).forEach(function (l) { lines.push('- ' + l); });
  lines.push('');
  return lines.join('\n');
}

function renderSummaryCsv(result) {
  const dims = RUBRIC_CONFIG.dimensions;
  const headers = ['workId', 'reviewerCount']
    .concat(dims.map(function (d) { return d.id + '_mean'; }))
    .concat(['overallMean', 'reviewerRange', 'reviewerSpreadSd']);
  const lines = [headers.join(',')];
  (result && result.works ? result.works : []).forEach(function (w) {
    const row = [w.workId, w.reviewerCount]
      .concat(dims.map(function (d) { return w.dimensions[d.id].mean; }))
      .concat([w.overallMean, w.reviewerRange, w.reviewerSpreadSd === null ? '' : w.reviewerSpreadSd]);
    lines.push(row.join(','));
  });
  return lines.join('\n') + '\n';
}

module.exports = {
  BLIND_REVIEW_SCHEMA_VERSION: BLIND_REVIEW_SCHEMA_VERSION,
  RUBRIC_CONFIG: RUBRIC_CONFIG,
  CSV_HEADERS: CSV_HEADERS,
  WORK_KEY_HEADERS: WORK_KEY_HEADERS,
  TEMPLATE_FILES: TEMPLATE_FILES,
  parseCsvRows: parseCsvRows,
  parseReviewCsv: parseReviewCsv,
  parseReviewJson: parseReviewJson,
  validateBlindReviews: validateBlindReviews,
  aggregateBlindReviews: aggregateBlindReviews,
  renderCsvTemplate: renderCsvTemplate,
  renderWorkKeyTemplate: renderWorkKeyTemplate,
  renderBlindReviewMarkdown: renderBlindReviewMarkdown,
  renderSummaryCsv: renderSummaryCsv
};
