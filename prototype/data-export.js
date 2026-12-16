/*
 * 本地数据导出（Phase 2 模块化：隐私/用户测试数据）
 * ------------------------------------------------------------
 * 从 demo.js 抽离：
 *   - buildUserDataExport(state, options): 生成完整导出 JSON 结构（工程投影白名单字段）
 *   - buildExportFileName(participantId): 生成带测试编号的安全文件名
 *   - summarizeExport(payload): 生成事件日志/提示用的数量摘要
 *   - buildExportResult(state, options): 组合 payload / fileName / summary
 * 不依赖 DOM / Blob / localStorage，便于单测。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DataExport = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function buildUserDataExport(state, options) {
    const safe = state || {};
    const opts = options || {};
    const projects = {};
    Object.keys(safe.projects || {}).forEach(function (key) {
      const project = safe.projects[key];
      if (!project) return;
      projects[key] = {
        id: project.id,
        title: project.title,
        bars: project.bars,
        tempo: project.tempo,
        key: project.key,
        source: project.source || null,
        formId: project.formId || null,
        formTitle: project.formTitle || null,
        tracks: project.tracks,
        effects: project.effects,
        sections: Array.isArray(project.sections) ? project.sections : [],
        instruments: project.instruments || null,
        lyrics: project.lyrics || { lines: [] },
        mix: project.mix || null,
        mastering: project.mastering || null,
        audioTracks: Array.isArray(project.audioTracks) ? project.audioTracks : [],
        synthTracks: Array.isArray(project.synthTracks) ? project.synthTracks : [],
        versions: project.versions || [],
        updatedAt: project.updatedAt || null
      };
    });
    return {
      schemaVersion: 1,
      exportedAt: opts.exportedAt || new Date().toISOString(),
      participantId: safe.participantId || null,
      sessionId: safe.sessionId || null,
      routes: safe.routes || [],
      projects: projects,
      works: safe.works || [],
      feedback: safe.feedback || [],
      events: safe.events || [],
      assessment: safe.assessment || null,
      consents: safe.consents || null,
      learning: safe.learning || null,
      showcase: safe.showcase || null,
      exploration: safe.exploration || { notes: [] },
      system: safe.system || { completed: [], active: null }
    };
  }

  function buildExportFileName(participantId) {
    const baseName = participantId ? String(participantId).replace(/[^a-zA-Z0-9_-]/g, '') : 'local';
    return 'music-learning-data-' + (baseName || 'local') + '.json';
  }

  function summarizeExport(payload) {
    const safe = payload || {};
    return {
      events: (safe.events || []).length,
      routes: (safe.routes || []).length,
      projects: Object.keys(safe.projects || {}).length,
      works: (safe.works || []).length,
      feedback: (safe.feedback || []).length,
      hasShowcase: !!safe.showcase
    };
  }

  function buildExportResult(state, options) {
    const safe = state || {};
    const payload = buildUserDataExport(safe, options);
    return {
      payload: payload,
      fileName: buildExportFileName(safe.participantId),
      summary: summarizeExport(payload)
    };
  }

  return {
    buildUserDataExport: buildUserDataExport,
    buildExportFileName: buildExportFileName,
    summarizeExport: summarizeExport,
    buildExportResult: buildExportResult
  };
});
