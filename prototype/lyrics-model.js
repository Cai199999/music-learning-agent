/*
 * 歌词轨与词曲对位（Phase A / A1）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - normalizeLyrics / addLyricLine / updateLyricLine / removeLyricLine
 *   - countSyllables（中文按字、英文按元音组粗略计数）
 *   - analyzeLyrics：每句对应的 8 小节范围、音节 vs 旋律音数、句尾字/押韵线索
 * 原则：只做检查与提示，不自动改写用户歌词；押韵为启发式线索，需用户朗读确认。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LyricsModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_LINES = 16;
  const MAX_TEXT_LENGTH = 80;
  const RECOMMENDED_SYLLABLES = { min: 3, max: 12 };
  const PUNCTUATION_RE = /[\s，。！？、；：,.!?;:'"“”‘’（）()《》【】\[\]\-—…·]/;
  const CJK_RE = /[㐀-䶿一-鿿]/;

  function clampInt(value, min, max, fallback) {
    const n = Math.round(Number(value));
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function projectBars(project) {
    return Math.max(1, Math.min(64, Math.round(Number(project && project.bars) || 8)));
  }

  function defaultLineBars(project) {
    const bars = projectBars(project);
    const sections = project && Array.isArray(project.sections) ? project.sections : [];
    if (sections.length && sections[0].bars >= 1) {
      return Math.max(1, Math.min(bars, Math.round(sections[0].bars)));
    }
    return Math.max(1, Math.min(bars, Math.max(1, Math.floor(bars / 2))));
  }

  function nextLineId(lines) {
    const used = {};
    (lines || []).forEach(function (line) {
      if (line && line.id) used[line.id] = true;
    });
    let n = (lines || []).length + 1;
    while (used['line-' + n]) n += 1;
    return 'line-' + n;
  }

  function normalizeLyrics(lyrics, barsValue) {
    const bars = Math.max(1, Math.min(64, Math.round(Number(barsValue) || 8)));
    const source = lyrics && Array.isArray(lyrics.lines) ? lyrics.lines : [];
    const out = [];
    source.slice(0, MAX_LINES).forEach(function (raw, index) {
      if (!raw || typeof raw !== 'object') return;
      const startBar = clampInt(raw.startBar, 0, bars - 1, 0);
      const len = clampInt(raw.bars, 1, bars - startBar, 1);
      const text = typeof raw.text === 'string' ? raw.text.trim().slice(0, MAX_TEXT_LENGTH) : '';
      out.push({
        id: raw.id ? String(raw.id) : ('line-' + (index + 1)),
        text: text,
        startBar: startBar,
        bars: len
      });
    });
    out.sort(function (a, b) {
      return a.startBar - b.startBar || a.id.localeCompare(b.id);
    });
    return { lines: out };
  }

  function addLyricLine(lyrics, project, patch) {
    const bars = projectBars(project);
    const current = normalizeLyrics(lyrics, bars);
    if (current.lines.length >= MAX_LINES) {
      return { changed: false, reason: '歌词句数最多 ' + MAX_LINES + ' 句', lyrics: current, line: null };
    }
    const p = patch || {};
    let defaultStart = 0;
    if (current.lines.length) {
      const last = current.lines[current.lines.length - 1];
      defaultStart = Math.min(bars - 1, last.startBar + last.bars);
    }
    const startBar = clampInt(p.startBar, 0, bars - 1, defaultStart);
    const lineBars = clampInt(p.bars, 1, bars - startBar, Math.min(defaultLineBars(project), bars - startBar));
    const line = {
      id: p.id ? String(p.id) : nextLineId(current.lines),
      text: typeof p.text === 'string' ? p.text.trim().slice(0, MAX_TEXT_LENGTH) : '',
      startBar: startBar,
      bars: lineBars
    };
    current.lines.push(line);
    current.lines.sort(function (a, b) {
      return a.startBar - b.startBar || a.id.localeCompare(b.id);
    });
    return { changed: true, lyrics: current, line: line };
  }

  function updateLyricLine(lyrics, lineId, patch, barsValue) {
    const bars = Math.max(1, Math.min(64, Math.round(Number(barsValue) || 8)));
    const current = normalizeLyrics(lyrics, bars);
    const target = current.lines.filter(function (line) { return line.id === lineId; })[0];
    if (!target) return { changed: false, lyrics: current, line: null };
    const p = patch || {};
    const before = JSON.stringify(target);
    if (typeof p.text === 'string') target.text = p.text.trim().slice(0, MAX_TEXT_LENGTH);
    if (p.startBar !== undefined) {
      target.startBar = clampInt(p.startBar, 0, bars - 1, target.startBar);
    }
    if (p.bars !== undefined) {
      target.bars = clampInt(p.bars, 1, bars - target.startBar, target.bars);
    } else if (target.startBar + target.bars > bars) {
      target.bars = Math.max(1, bars - target.startBar);
    }
    current.lines.sort(function (a, b) {
      return a.startBar - b.startBar || a.id.localeCompare(b.id);
    });
    return { changed: before !== JSON.stringify(target), lyrics: current, line: target };
  }

  function removeLyricLine(lyrics, lineId, barsValue) {
    const current = normalizeLyrics(lyrics, barsValue || 8);
    const before = current.lines.length;
    current.lines = current.lines.filter(function (line) { return line.id !== lineId; });
    return { changed: current.lines.length !== before, lyrics: current };
  }

  // 中文按字计数；英文/数字按元音组粗略估算音节数
  function countSyllables(text) {
    const value = String(text || '');
    let count = 0;
    let i = 0;
    while (i < value.length) {
      const ch = value[i];
      if (CJK_RE.test(ch)) {
        count += 1;
        i += 1;
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let word = '';
        while (i < value.length && /[a-zA-Z']/.test(value[i])) {
          word += value[i];
          i += 1;
        }
        const groups = word.toLowerCase().match(/[aeiouy]+/g);
        count += Math.max(1, groups ? groups.length : 1);
        continue;
      }
      i += 1;
    }
    return count;
  }

  function endingChar(text) {
    const chars = Array.from(String(text || '').trim());
    for (let i = chars.length - 1; i >= 0; i -= 1) {
      if (!PUNCTUATION_RE.test(chars[i])) return chars[i];
    }
    return '';
  }

  function melodyNotesForRange(project, startBar, bars) {
    const melody = project && project.tracks && Array.isArray(project.tracks.melody)
      ? project.tracks.melody
      : [];
    const start = Math.round(Number(startBar) || 0);
    const end = start + Math.max(1, Math.round(Number(bars) || 1));
    return melody.filter(function (note) {
      return note && note.bar >= start && note.bar < end;
    });
  }

  function analyzeLyrics(lyrics, project) {
    const bars = projectBars(project);
    const normalized = normalizeLyrics(lyrics, bars);
    const issues = [];
    const enriched = [];
    const endingMap = {};

    normalized.lines.forEach(function (line) {
      const syllables = countSyllables(line.text);
      const notes = melodyNotesForRange(project, line.startBar, line.bars);
      const melodyNoteCount = notes.length;
      const ending = endingChar(line.text);
      if (ending) endingMap[ending] = (endingMap[ending] || 0) + 1;

      if (!line.text) {
        issues.push({ level: 'warn', code: 'empty_line', lineId: line.id, message: '第 ' + (line.startBar + 1) + ' 小节起的歌词句还是空的。' });
      } else if (syllables < RECOMMENDED_SYLLABLES.min) {
        issues.push({ level: 'info', code: 'short_line', lineId: line.id, message: '句「' + line.text + '」只有 ' + syllables + ' 个音节，可以再补一点画面或语气。' });
      } else if (syllables > RECOMMENDED_SYLLABLES.max) {
        issues.push({ level: 'warn', code: 'long_line', lineId: line.id, message: '句「' + line.text + '」有 ' + syllables + ' 个音节，8 小节里一口气可能太长，试试拆成两句。' });
      }

      if (!melodyNoteCount) {
        issues.push({ level: 'info', code: 'no_melody', lineId: line.id, message: '第 ' + (line.startBar + 1) + '–' + (line.startBar + line.bars) + ' 小节还没有旋律音，可先写旋律再检查词曲对位。' });
      } else if (syllables > melodyNoteCount + 2) {
        issues.push({ level: 'warn', code: 'too_many_syllables', lineId: line.id, message: '句「' + line.text + '」有 ' + syllables + ' 个音节，但对应乐段只有 ' + melodyNoteCount + ' 个旋律音，可能来不及唱。' });
      } else if (melodyNoteCount > syllables * 2 + 2) {
        issues.push({ level: 'info', code: 'many_melisma', lineId: line.id, message: '句「' + line.text + '」有 ' + syllables + ' 个音节、' + melodyNoteCount + ' 个旋律音，拖音/一字多音较多，确认是想要的语气即可。' });
      }

      enriched.push({
        id: line.id,
        text: line.text,
        startBar: line.startBar,
        bars: line.bars,
        endBar: line.startBar + line.bars - 1,
        syllables: syllables,
        melodyNoteCount: melodyNoteCount,
        endingChar: ending,
        fitsMelody: melodyNoteCount === 0 ? null : (syllables <= melodyNoteCount + 2)
      });
    });

    enriched.forEach(function (line) {
      line.sameEnding = !!line.endingChar && endingMap[line.endingChar] > 1;
    });

    let repeatedEnding = false;
    enriched.forEach(function (line) {
      if (line.sameEnding) repeatedEnding = true;
    });
    if (enriched.length >= 2 && !repeatedEnding) {
      issues.push({
        level: 'info',
        code: 'check_rhyme',
        lineId: null,
        message: '句尾字不同（' + enriched.map(function (l) { return l.endingChar || '—'; }).join(' / ') + '）；押韵请朗读确认，或让两句句尾形成呼应。'
      });
    } else if (repeatedEnding) {
      issues.push({
        level: 'info',
        code: 'same_ending',
        lineId: null,
        message: '有重复句尾字（' + enriched.filter(function (l) { return l.sameEnding; }).map(function (l) { return l.endingChar; }).join('、') + '），会形成明显呼应。'
      });
    }

    const warnCount = issues.filter(function (item) { return item.level === 'warn'; }).length;
    const totalSyllables = enriched.reduce(function (sum, line) { return sum + line.syllables; }, 0);
    const totalMelodyNotes = enriched.reduce(function (sum, line) { return sum + line.melodyNoteCount; }, 0);
    return {
      lines: enriched,
      lineCount: enriched.length,
      totalSyllables: totalSyllables,
      totalMelodyNotes: totalMelodyNotes,
      issues: issues,
      warnCount: warnCount,
      level: warnCount ? 'warn' : 'ok',
      summary: enriched.length
        ? enriched.length + ' 句 · ' + totalSyllables + ' 音节 · 对应 ' + totalMelodyNotes + ' 个旋律音' +
          (warnCount ? ' · ' + warnCount + ' 条需注意' : '')
        : '还没有歌词句，先写一句能撑起画面的核心句。'
    };
  }

  return {
    MAX_LINES: MAX_LINES,
    MAX_TEXT_LENGTH: MAX_TEXT_LENGTH,
    RECOMMENDED_SYLLABLES: RECOMMENDED_SYLLABLES,
    normalizeLyrics: normalizeLyrics,
    addLyricLine: addLyricLine,
    updateLyricLine: updateLyricLine,
    removeLyricLine: removeLyricLine,
    countSyllables: countSyllables,
    endingChar: endingChar,
    analyzeLyrics: analyzeLyrics
  };
});
