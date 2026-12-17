/*
 * 曲式规划与作品阶段模型（纯逻辑、无 DOM、不修改入参）
 * ------------------------------------------------------------
 * Phase 4：8 小节草稿 → 30 秒副歌 → 3 分钟完整歌曲
 *   - FORMS：作品阶段与曲式模板（小节数/乐段结构/各段能量与配器开关）
 *   - estimateDurationSec / formatDuration
 *   - expandProject(project, formId)：把当前 8 小节素材按曲式模板展开为 16/64 小节新工程数据
 *   - analyzeProjectForm / suggestNextForm / energyCurve
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SongFormModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_FORM_BARS = 64;
  const DEFAULT_MELODY_TRACKS = { melody: true, chords: true, bass: true, drums: true };
  const VERSE_TRACKS = { melody: true, chords: true, bass: true, drums: false };
  const BUILD_TRACKS = { melody: true, chords: true, bass: true, drums: true };

  const FORMS = {
    'draft-8': {
      id: 'draft-8',
      stage: 1,
      title: '8 小节草稿',
      description: '8 小节学习草稿：动机 + 重复 + 对比 + 回来。',
      bars: 8,
      targetDurationSec: null,
      minDurationSec: 0,
      sections: [
        { name: 'A 段', bars: 4, sourceStartBar: 0, energy: 0.45, tracks: VERSE_TRACKS },
        { name: 'B 段', bars: 4, sourceStartBar: 0, energy: 0.7, tracks: DEFAULT_MELODY_TRACKS }
      ]
    },
    'chorus-30s': {
      id: 'chorus-30s',
      stage: 2,
      title: '30 秒副歌',
      description: '16 小节副歌：副歌主题重复 + B 句变化 + 句尾收束，按当前速度约 25–40 秒。',
      bars: 16,
      targetDurationSec: 30,
      minDurationSec: 20,
      sections: [
        { name: '副歌 A1', bars: 4, sourceStartBar: 0, energy: 0.68, tracks: DEFAULT_MELODY_TRACKS },
        { name: '副歌 A2', bars: 4, sourceStartBar: 0, energy: 0.78, tracks: DEFAULT_MELODY_TRACKS },
        { name: '副歌 B', bars: 4, sourceStartBar: 4, energy: 0.9, tracks: BUILD_TRACKS },
        { name: '尾句', bars: 4, sourceStartBar: 4, energy: 0.55, tracks: VERSE_TRACKS }
      ]
    },
    'verse-chorus-36': {
      id: 'verse-chorus-36',
      stage: 2,
      title: '主歌—副歌短版',
      description: '36 小节短版：主歌 1 / 副歌 1 / 主歌 2 / 副歌 2 / 尾奏简版，按当前速度约 1:40–2:10。',
      bars: 36,
      targetDurationSec: 120,
      minDurationSec: 80,
      sections: [
        { name: '主歌 1', bars: 8, sourceStartBar: 0, energy: 0.38, tracks: VERSE_TRACKS },
        { name: '副歌 1', bars: 8, sourceStartBar: 4, energy: 0.82, tracks: BUILD_TRACKS },
        { name: '主歌 2', bars: 8, sourceStartBar: 0, energy: 0.45, tracks: VERSE_TRACKS },
        { name: '副歌 2', bars: 8, sourceStartBar: 4, energy: 0.9, tracks: BUILD_TRACKS },
        { name: '尾奏', bars: 4, sourceStartBar: 4, energy: 0.32, tracks: VERSE_TRACKS }
      ]
    },
    'full-song': {
      id: 'full-song',
      stage: 3,
      title: '3 分钟完整歌曲',
      description: '64 小节完整曲式：主歌/预副歌/副歌 ×3/桥段/尾奏，按当前速度约 2:30–3:15。',
      bars: 64,
      targetDurationSec: 180,
      minDurationSec: 120,
      sections: [
        { name: '主歌 1', bars: 8, sourceStartBar: 0, energy: 0.35, tracks: VERSE_TRACKS },
        { name: '预副歌', bars: 4, sourceStartBar: 4, energy: 0.55, tracks: DEFAULT_MELODY_TRACKS },
        { name: '副歌 1', bars: 8, sourceStartBar: 0, energy: 0.82, tracks: BUILD_TRACKS },
        { name: '主歌 2', bars: 8, sourceStartBar: 0, energy: 0.4, tracks: VERSE_TRACKS },
        { name: '副歌 2', bars: 8, sourceStartBar: 4, energy: 0.9, tracks: BUILD_TRACKS },
        { name: '桥段', bars: 8, sourceStartBar: 0, energy: 0.5, tracks: VERSE_TRACKS },
        { name: '副歌 3', bars: 8, sourceStartBar: 4, energy: 0.96, tracks: BUILD_TRACKS },
        { name: '尾奏', bars: 12, sourceStartBar: 4, energy: 0.32, tracks: VERSE_TRACKS }
      ]
    }
  };

  const FORM_ORDER = ['draft-8', 'chorus-30s', 'verse-chorus-36', 'full-song'];

  function clamp(value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function getForm(formId) {
    const form = FORMS[String(formId || '')];
    return form ? JSON.parse(JSON.stringify(form)) : null;
  }

  function listForms() {
    return FORM_ORDER.map(function (id) { return getForm(id); });
  }

  function estimateDurationSec(bars, tempo) {
    const safeBars = Math.max(1, Math.round(Number(bars) || 8));
    const safeTempo = clamp(tempo, 30, 240, 72);
    return Math.round((safeBars * 4 * 60 / safeTempo) * 100) / 100;
  }

  function formatDuration(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const m = Math.floor(safe / 60);
    const s = Math.round(safe % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function formSectionsValid(form) {
    if (!form || !Array.isArray(form.sections)) return false;
    return form.sections.reduce(function (sum, s) { return sum + (Number(s.bars) || 0); }, 0) === form.bars;
  }

  // 把当前工程素材按曲式模板展开（纯函数：不修改入参 project，返回展开后的工程数据）
  function expandProject(project, formId) {
    const form = getForm(formId);
    if (!form) return { valid: false, reason: '未知曲式模板: ' + formId };
    if (!formSectionsValid(form)) return { valid: false, reason: '曲式模板小节数不一致' };
    const src = project && typeof project === 'object' ? project : {};
    const tracks = src.tracks && typeof src.tracks === 'object' ? src.tracks : {};
    const baseBars = Math.max(1, Math.round(Number(src.bars) || 8));
    const baseChords = Array.isArray(tracks.chords) && tracks.chords.length ? tracks.chords : ['Am', 'F', 'C', 'G'];
    const baseBass = Array.isArray(tracks.bass) && tracks.bass.length ? tracks.bass : ['A2', 'F2', 'C3', 'G2'];
    const baseDrums = Array.isArray(tracks.drums) && tracks.drums.length ? tracks.drums : new Array(baseBars).fill('none');
    const baseMelody = Array.isArray(tracks.melody) ? tracks.melody : [];
    const originalSections = Array.isArray(src.sections) && src.sections.length ? src.sections : null;
    const synthIds = Array.isArray(src.synthTracks) ? src.synthTracks.map(function (s) { return s && s.id ? s.id : ''; }).filter(Boolean) : [];
    const chords = [];
    const bass = [];
    const drums = [];
    const melody = [];
    const sections = [];
    let cursor = 0;
    form.sections.forEach(function (def, index) {
      const sectionTracks = {};
      const baseFlags = def.tracks && typeof def.tracks === 'object' ? def.tracks : DEFAULT_MELODY_TRACKS;
      Object.keys(baseFlags).forEach(function (k) { sectionTracks[k] = !!baseFlags[k]; });
      // 动态软音源轨：高能量段（副歌/预副歌）开启，主歌/尾奏关闭；没有配置的轨保持默认开启
      synthIds.forEach(function (sid) {
        sectionTracks[sid] = (Number(def.energy) || 0) >= 0.7;
      });
      const sectionStart = cursor;
      const sourceStart = Math.max(0, Math.round(Number(def.sourceStartBar) || 0));
      for (let offset = 0; offset < def.bars; offset += 1) {
        const newBar = sectionStart + offset;
        const srcBar = (sourceStart + offset) % baseBars;
        chords[newBar] = baseChords[srcBar % baseChords.length];
        bass[newBar] = baseBass[srcBar % baseBass.length];
        drums[newBar] = baseDrums[srcBar % baseDrums.length] || 'none';
        baseMelody.forEach(function (note) {
          if (!note || Math.round(Number(note.bar)) !== srcBar) return;
          const item = { bar: newBar, step: note.step, pitch: note.pitch };
          if ((note.len || 1) > 1) item.len = note.len;
          melody.push(item);
        });
      }
      const section = {
        id: 'form-sec-' + (index + 1),
        name: def.name,
        startBar: sectionStart,
        bars: def.bars,
        energy: Number(def.energy) || 0,
        tracks: sectionTracks
      };
      sections.push(section);
      cursor += def.bars;
    });
    melody.sort(function (a, b) {
      return a.bar - b.bar || a.step - b.step || a.pitch - b.pitch;
    });
    return {
      valid: true,
      formId: form.id,
      formTitle: form.title,
      bars: form.bars,
      sections: sections,
      tracks: { chords: chords, bass: bass, drums: drums, melody: melody },
      baseBars: baseBars,
      sourceSectionCount: originalSections ? originalSections.length : null
    };
  }

  function projectDurationSec(project) {
    const p = project || {};
    return estimateDurationSec(p.bars, p.tempo);
  }

  function findFormByBars(bars) {
    const n = Math.round(Number(bars) || 0);
    let exact = null;
    FORM_ORDER.forEach(function (id) {
      if (FORMS[id].bars === n) exact = id;
    });
    if (exact) return exact;
    let best = 'draft-8';
    FORM_ORDER.forEach(function (id) {
      const form = FORMS[id];
      if (form.bars <= n && form.bars >= FORMS[best].bars) best = id;
    });
    return best;
  }

  function analyzeProjectForm(project) {
    const p = project || {};
    const bars = Math.max(1, Math.round(Number(p.bars) || 8));
    const formId = p.formId && FORMS[p.formId] && FORMS[p.formId].bars === bars ? p.formId : findFormByBars(bars);
    const form = FORMS[formId];
    return {
      formId: formId,
      formTitle: form ? form.title : '自定义',
      bars: bars,
      tempo: clamp(p.tempo, 30, 240, 72),
      durationSec: projectDurationSec(p),
      durationLabel: formatDuration(projectDurationSec(p)),
      matchesTemplate: !!form && form.bars === bars,
      sections: (Array.isArray(p.sections) ? p.sections : []).map(function (s) {
        return { name: s.name, startBar: s.startBar, bars: s.bars, energy: s.energy };
      })
    };
  }

  function suggestNextForm(project) {
    const bars = Math.round(Number(project && project.bars) || 8);
    for (let i = 0; i < FORM_ORDER.length; i += 1) {
      const form = FORMS[FORM_ORDER[i]];
      if (form.bars > bars) return getForm(form.id);
    }
    return null;
  }

  function estimateSectionEnergy(project, section, index) {
    if (!section) return 0;
    if (typeof section.energy === 'number' && isFinite(section.energy)) {
      return Math.max(0, Math.min(1, section.energy));
    }
    const p = project || {};
    const tracks = p.tracks || {};
    const start = Math.max(0, Math.round(Number(section.startBar) || 0));
    const bars = Math.max(1, Math.round(Number(section.bars) || 1));
    let melodyNotes = 0;
    (Array.isArray(tracks.melody) ? tracks.melody : []).forEach(function (n) {
      if (n && n.bar >= start && n.bar < start + bars) melodyNotes += 1;
    });
    const density = Math.min(1, melodyNotes / Math.max(1, bars * 4));
    const drumsOn = Array.isArray(tracks.drums) && tracks.drums.slice(start, start + bars).some(function (d) { return d && d !== 'none'; });
    const sectionTracks = section.tracks && typeof section.tracks === 'object' ? section.tracks : {};
    const activeBase = ['melody', 'chords', 'bass', 'drums'].filter(function (k) {
      return sectionTracks[k] !== false;
    }).length;
    let synthEnabled = 0;
    const synthIds = Array.isArray(p.synthTracks) ? p.synthTracks.map(function (s) { return s && s.id; }).filter(Boolean) : [];
    synthIds.forEach(function (sid) { if (sectionTracks[sid] !== false) synthEnabled += 1; });
    const score = 0.15 + density * 0.35 + (drumsOn ? 0.18 : 0) + (activeBase / 4) * 0.17 + Math.min(1, synthEnabled / 2) * 0.15;
    return Math.round(Math.max(0, Math.min(1, score)) * 100) / 100;
  }

  function energyCurve(project) {
    const p = project || {};
    const sections = Array.isArray(p.sections) ? p.sections : [];
    return sections.map(function (section, index) {
      return {
        name: section.name,
        startBar: section.startBar,
        bars: section.bars,
        energy: estimateSectionEnergy(p, section, index)
      };
    });
  }

  return {
    MAX_FORM_BARS: MAX_FORM_BARS,
    FORMS: FORMS,
    FORM_ORDER: FORM_ORDER,
    getForm: getForm,
    listForms: listForms,
    formSectionsValid: formSectionsValid,
    estimateDurationSec: estimateDurationSec,
    formatDuration: formatDuration,
    expandProject: expandProject,
    projectDurationSec: projectDurationSec,
    findFormByBars: findFormByBars,
    analyzeProjectForm: analyzeProjectForm,
    suggestNextForm: suggestNextForm,
    estimateSectionEnergy: estimateSectionEnergy,
    energyCurve: energyCurve
  };
});
