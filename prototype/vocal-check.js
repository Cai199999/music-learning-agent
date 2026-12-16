/*
 * 人声可唱性检查（Phase A / A2）
 * ------------------------------------------------------------
 * 纯逻辑、可脱离 DOM 单测：
 *   - analyzeVocal(melody, options)：
 *       1) 音域：音符是否落在设定的人声舒适音域内（默认 A3–E5，可配置）
 *       2) 大跳：相邻旋律音的音程是否超过阈值（默认 > 12 半音）
 *       3) 呼吸/句长：连续无休止的乐句是否过长（默认 > 8 拍）
 * 只给可解释提示，不自动改动用户旋律。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.VocalCheck = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_COMFORT_RANGE = { low: 57, high: 76 }; // A3–E5（零基础人声舒适区）
  const DEFAULT_LARGE_LEAP = 12; // 半音；超过八度提示
  const DEFAULT_MAX_PHRASE_BEATS = 8; // 连续乐句最长拍数
  const STEPS_PER_BAR = 8;

  function numberOr(value, fallback) {
    const n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function clampRange(options) {
    const opts = options || {};
    const low = Math.round(numberOr(opts.low, DEFAULT_COMFORT_RANGE.low));
    const high = Math.round(numberOr(opts.high, DEFAULT_COMFORT_RANGE.high));
    if (high < low) return { low: high, high: low };
    return { low: low, high: high };
  }

  function notePosition(note) {
    const bar = Math.max(0, Math.round(numberOr(note.bar, 0)));
    const step = Math.max(0, Math.min(7, Math.round(numberOr(note.step, 0))));
    return bar * STEPS_PER_BAR + step;
  }

  function noteLengthSteps(note) {
    return Math.max(1, Math.min(8, Math.round(numberOr(note.len, 1))));
  }

  function collectPhrases(sorted) {
    const phrases = [];
    let current = null;
    sorted.forEach(function (note) {
      const pos = notePosition(note);
      const end = pos + noteLengthSteps(note);
      if (!current) {
        current = { start: pos, end: end, notes: [note] };
        return;
      }
      // 相邻音符间隔在 2 个八分格（1 拍）以内视为同一连续乐句
      if (pos - current.end <= 2) {
        current.end = Math.max(current.end, end);
        current.notes.push(note);
      } else {
        phrases.push(current);
        current = { start: pos, end: end, notes: [note] };
      }
    });
    if (current) phrases.push(current);
    return phrases.map(function (phrase) {
      const beats = Math.round(((phrase.end - phrase.start) / 2) * 100) / 100;
      return {
        startBar: Math.floor(phrase.start / STEPS_PER_BAR) + 1,
        noteCount: phrase.notes.length,
        beats: beats,
        startStep: phrase.start % STEPS_PER_BAR,
        notePositions: phrase.notes.map(function (note) {
          return { bar: Math.round(numberOr(note.bar, 0)), step: Math.round(numberOr(note.step, 0)), pitch: Math.round(Number(note.pitch)) };
        })
      };
    });
  }

  function analyzeVocal(melody, options) {
    const opts = options || {};
    const range = clampRange(opts);
    const leapLimit = numberOr(opts.largeLeap, DEFAULT_LARGE_LEAP);
    const maxPhraseBeats = numberOr(opts.maxPhraseBeats, DEFAULT_MAX_PHRASE_BEATS);
    const source = Array.isArray(melody) ? melody.filter(function (note) {
      return note && typeof note === 'object' && isFinite(Number(note.pitch));
    }) : [];

    const sorted = source.slice().sort(function (a, b) {
      return notePosition(a) - notePosition(b) || Number(a.pitch) - Number(b.pitch);
    });
    if (!sorted.length) {
      return {
        ok: true,
        noteCount: 0,
        range: { low: range.low, high: range.high, min: null, max: null, within: true, outOfRange: [] },
        leaps: { threshold: leapLimit, count: 0, items: [] },
        breath: { maxPhraseBeats: maxPhraseBeats, longestBeats: 0, phrases: [] },
        issues: [{ level: 'info', code: 'empty_melody', message: '还没有旋律音，先写 3 个音再检查可唱性。' }],
        summary: '还没有旋律音'
      };
    }

    const issues = [];
    const pitches = sorted.map(function (note) { return Math.round(Number(note.pitch)); });
    const min = Math.min.apply(null, pitches);
    const max = Math.max.apply(null, pitches);
    const outOfRange = [];
    sorted.forEach(function (note) {
      const pitch = Math.round(Number(note.pitch));
      if (pitch < range.low || pitch > range.high) {
        outOfRange.push({
          bar: Math.max(0, Math.round(numberOr(note.bar, 0))),
          step: Math.max(0, Math.min(7, Math.round(numberOr(note.step, 0)))),
          pitch: pitch,
          direction: pitch < range.low ? 'low' : 'high'
        });
      }
    });
    if (outOfRange.length) {
      const lowCount = outOfRange.filter(function (item) { return item.direction === 'low'; }).length;
      const highCount = outOfRange.length - lowCount;
      const parts = [];
      if (lowCount) parts.push(lowCount + ' 个偏低');
      if (highCount) parts.push(highCount + ' 个偏高');
      issues.push({
        level: 'warn',
        code: 'out_of_range',
        message: '有 ' + outOfRange.length + ' 个音超出舒适音域（' + parts.join('、') + '），可以整体移动八度或改写句尾。'
      });
    }

    const leapItems = [];
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = Math.round(Number(sorted[i - 1].pitch));
      const cur = Math.round(Number(sorted[i].pitch));
      const semitones = Math.abs(cur - prev);
      if (semitones > leapLimit) {
        leapItems.push({
          bar: Math.max(0, Math.round(numberOr(sorted[i].bar, 0))),
          step: Math.max(0, Math.min(7, Math.round(numberOr(sorted[i].step, 0)))),
          from: prev,
          to: cur,
          semitones: semitones
        });
      }
    }
    if (leapItems.length) {
      issues.push({
        level: 'info',
        code: 'large_leap',
        message: '有 ' + leapItems.length + ' 处超过 ' + leapLimit + ' 半音的大跳，确认是想要的情绪推力，否则可加经过音。'
      });
    }

    const phrases = collectPhrases(sorted);
    let longest = 0;
    phrases.forEach(function (phrase) {
      if (phrase.beats > longest) longest = phrase.beats;
    });
    const breathSuggestions = [];
    if (longest > maxPhraseBeats) {
      issues.push({
        level: 'warn',
        code: 'long_phrase',
        message: '有一段连续 ' + longest + ' 拍的乐句（建议 ≤ ' + maxPhraseBeats + ' 拍），中间留半拍到一拍休止更方便换气。'
      });
      const longestPhrase = phrases.filter(function (phrase) { return phrase.beats === longest; })[0];
      if (longestPhrase && longestPhrase.notePositions && longestPhrase.notePositions.length >= 3) {
        const middle = longestPhrase.notePositions[Math.floor(longestPhrase.notePositions.length / 2)];
        breathSuggestions.push({
          code: 'insert_rest',
          bar: middle.bar,
          step: middle.step,
          pitch: middle.pitch,
          message: '试试删掉第 ' + (middle.bar + 1) + ' 小节第 ' + (middle.step + 1) + ' 格的音，留出半拍到一拍休止再复查换气。'
        });
      }
    }

    const warnCount = issues.filter(function (item) { return item.level === 'warn'; }).length;
    return {
      ok: warnCount === 0,
      noteCount: sorted.length,
      range: {
        low: range.low,
        high: range.high,
        min: min,
        max: max,
        within: outOfRange.length === 0,
        outOfRange: outOfRange
      },
      leaps: { threshold: leapLimit, count: leapItems.length, items: leapItems },
      breath: { maxPhraseBeats: maxPhraseBeats, longestBeats: longest, phrases: phrases, suggestions: breathSuggestions },
      issues: issues,
      warnCount: warnCount,
      summary: sorted.length + ' 个音 · 音域 ' + min + '–' + max +
        (outOfRange.length ? ' · ' + outOfRange.length + ' 个超舒适区' : ' · 音域合适') +
        (leapItems.length ? ' · ' + leapItems.length + ' 处大跳' : '') +
        (longest > maxPhraseBeats ? ' · 最长乐句 ' + longest + ' 拍' : '')
    };
  }

  return {
    DEFAULT_COMFORT_RANGE: DEFAULT_COMFORT_RANGE,
    DEFAULT_LARGE_LEAP: DEFAULT_LARGE_LEAP,
    DEFAULT_MAX_PHRASE_BEATS: DEFAULT_MAX_PHRASE_BEATS,
    analyzeVocal: analyzeVocal
  };
});
