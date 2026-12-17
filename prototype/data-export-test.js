/*
 * 本地数据导出测试（无依赖）
 * 用法：node prototype/data-export-test.js
 */
'use strict';

const assert = require('assert');
const DE = require('./data-export.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (err) {
    console.error('✗ ' + name);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

check('导出结构：包含全部用户数据，工程只投影白名单字段且跳过空工程', function () {
  const project = {
    id: 'p1',
    title: '8 小节',
    bars: 8,
    tempo: 100,
    key: 'C major',
    source: 'audio',
    formId: null,
    formTitle: null,
    tracks: { melody: [] },
    effects: { reverb: 0.2 },
    sections: [{ id: 'sec-a', name: 'A 段', startBar: 0, bars: 4 }],
    instruments: { melody: 'piano', chords: 'guitar', bass: 'bass' },
    lyrics: { lines: [{ id: 'line-1', text: '夏天的风', startBar: 0, bars: 4 }] },
    mix: { tracks: { melody: { gain: 0.8, pan: 0, mute: false, solo: false } } },
    mastering: { enabled: true, targetLufs: -14 },
    audioTracks: [{ id: 'audio-1', name: '人声', blobKey: 'blob-1', startBar: 0, durationSec: 4 }],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }],
    versions: [{ id: 'v1' }],
    updatedAt: '2026-12-15T00:00:00.000Z',
    runtimeTemp: 'should-not-export'
  };
  const state = {
    participantId: 'U1',
    sessionId: 'sess-1',
    routes: [{ id: 'r1' }],
    projects: { p1: project, empty: null },
    works: [{ id: 'w1' }],
    feedback: [{ id: 'f1' }],
    events: [{ id: 'e1' }, { id: 'e2' }],
    assessment: { earTest: { attempts: 2 } },
    showcase: { versionId: 'v1' },
    exploration: { notes: [60] },
    learning: {
      reviewRecords: { motif: { reps: 1 } },
      quizResults: {},
      validationPapers: { pretest: { answers: { 'q-song-1': 1 }, startedAt: '2026-12-17T09:00:00.000Z', submittedAt: null }, posttest: { answers: {}, startedAt: null, submittedAt: null } }
    },
    system: { completed: ['space'], active: 'motif' }
  };
  const payload = DE.buildUserDataExport(state, { exportedAt: '2026-12-15T01:02:03.000Z' });
  assert.strictEqual(payload.schemaVersion, 1);
  assert.strictEqual(payload.exportedAt, '2026-12-15T01:02:03.000Z');
  assert.strictEqual(payload.participantId, 'U1');
  assert.strictEqual(payload.sessionId, 'sess-1');
  assert.deepStrictEqual(payload.projects.p1, {
    id: 'p1',
    title: '8 小节',
    bars: 8,
    tempo: 100,
    key: 'C major',
    source: 'audio',
    formId: null,
    formTitle: null,
    tracks: { melody: [] },
    effects: { reverb: 0.2 },
    sections: [{ id: 'sec-a', name: 'A 段', startBar: 0, bars: 4 }],
    instruments: { melody: 'piano', chords: 'guitar', bass: 'bass' },
    lyrics: { lines: [{ id: 'line-1', text: '夏天的风', startBar: 0, bars: 4 }] },
    mix: { tracks: { melody: { gain: 0.8, pan: 0, mute: false, solo: false } } },
    mastering: { enabled: true, targetLufs: -14 },
    audioTracks: [{ id: 'audio-1', name: '人声', blobKey: 'blob-1', startBar: 0, durationSec: 4 }],
    synthTracks: [{ id: 'synth-1', name: '弦乐铺底', instrument: 'strings', pattern: 'sustain', octaveOffset: 0 }],
    versions: [{ id: 'v1' }],
    updatedAt: '2026-12-15T00:00:00.000Z'
  });
  assert.ok(!('runtimeTemp' in payload.projects.p1));
  assert.ok(!('empty' in payload.projects));
  assert.deepStrictEqual(payload.routes, [{ id: 'r1' }]);
  assert.deepStrictEqual(payload.events, [{ id: 'e1' }, { id: 'e2' }]);
  assert.deepStrictEqual(payload.showcase, { versionId: 'v1' });
  assert.deepStrictEqual(payload.exploration, { notes: [60] });
  assert.deepStrictEqual(payload.learning, {
    reviewRecords: { motif: { reps: 1 } },
    quizResults: {},
    validationPapers: { pretest: { answers: { 'q-song-1': 1 }, startedAt: '2026-12-17T09:00:00.000Z', submittedAt: null }, posttest: { answers: {}, startedAt: null, submittedAt: null } }
  });
  assert.deepStrictEqual(payload.system, { completed: ['space'], active: 'motif' });
});

check('导出结构：缺省字段安全兜底，不抛异常', function () {
  const payload = DE.buildUserDataExport({});
  assert.strictEqual(payload.participantId, null);
  assert.strictEqual(payload.sessionId, null);
  assert.deepStrictEqual(payload.routes, []);
  assert.deepStrictEqual(payload.projects, {});
  assert.deepStrictEqual(payload.works, []);
  assert.deepStrictEqual(payload.feedback, []);
  assert.deepStrictEqual(payload.events, []);
  assert.strictEqual(payload.assessment, null);
  assert.strictEqual(payload.showcase, null);
  assert.strictEqual(payload.learning, null);
  assert.deepStrictEqual(payload.exploration, { notes: [] });
  assert.deepStrictEqual(payload.system, { completed: [], active: null });
  assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(payload.exportedAt));
  assert.strictEqual(DE.buildUserDataExport(null).schemaVersion, 1);
});

check('导出文件名：按测试编号清理非法字符，空值回退 local', function () {
  assert.strictEqual(DE.buildExportFileName('U1'), 'music-learning-data-U1.json');
  assert.strictEqual(DE.buildExportFileName('user_test-02'), 'music-learning-data-user_test-02.json');
  assert.strictEqual(DE.buildExportFileName('U 1/../x'), 'music-learning-data-U1x.json');
  assert.strictEqual(DE.buildExportFileName('用户1'), 'music-learning-data-1.json');
  assert.strictEqual(DE.buildExportFileName('用户'), 'music-learning-data-local.json');
  assert.strictEqual(DE.buildExportFileName(''), 'music-learning-data-local.json');
  assert.strictEqual(DE.buildExportFileName(null), 'music-learning-data-local.json');
});

check('导出结果组合：payload / fileName / summary 一致，摘要计数正确', function () {
  const state = {
    participantId: 'U2',
    routes: [{ id: 'r1' }, { id: 'r2' }],
    projects: { p1: { title: 'a' }, p2: { title: 'b' } },
    works: [{ id: 'w1' }],
    feedback: [{ id: 'f1' }, { id: 'f2' }, { id: 'f3' }],
    events: [{ id: 'e1' }],
    showcase: { created: true }
  };
  const result = DE.buildExportResult(state, { exportedAt: '2026-12-15T00:00:00.000Z' });
  assert.strictEqual(result.fileName, 'music-learning-data-U2.json');
  assert.strictEqual(result.payload.participantId, 'U2');
  assert.deepStrictEqual(result.summary, {
    events: 1,
    routes: 2,
    projects: 2,
    works: 1,
    feedback: 3,
    hasShowcase: true
  });
  assert.deepStrictEqual(DE.summarizeExport({}), {
    events: 0, routes: 0, projects: 0, works: 0, feedback: 0, hasShowcase: false
  });
  const noShowcase = DE.buildExportResult({});
  assert.strictEqual(noShowcase.fileName, 'music-learning-data-local.json');
  assert.strictEqual(noShowcase.summary.hasShowcase, false);
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
