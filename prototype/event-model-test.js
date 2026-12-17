/*
 * 事件模型模块测试（Node 直接运行）
 * 用法：node prototype/event-model-test.js
 */
'use strict';

const assert = require('assert');
const M = require('./event-model.js');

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

check('事件标签覆盖所有实验/评估/会话事件', function () {
  [
    'analysis_started', 'analysis_finished', 'analysis_failed', 'audio_model_analyzed', 'audio_model_failed', 'transcription_generated', 'transcription_auditioned',
    'transcription_applied', 'transcription_tempo_override', 'transcription_hint_revealed', 'transcription_bar_auditioned', 'transcription_bar_confirmed', 'agent_run_started', 'agent_tool_called', 'agent_run_completed', 'agent_run_failed', 'transcription_reference_loaded', 'transcription_practice_played', 'transcription_practice_compared', 'learning_next_action_opened', 'learning_stage_assessed', 'learning_review_rated', 'learning_quiz_answered', 'learning_validation_answered', 'learning_validation_submitted', 'learning_report_exported', 'route_generated', 'route_confirmed',
    'lesson_completed', 'completion_warning_prompted', 'project_checked', 'version_saved', 'version_restored',
    'midi_imported', 'json_imported', 'midi_exported', 'json_exported',
    'practice_params_changed', 'practice_motif_toggled', 'practice_choice_selected',
    'self_report_submitted', 'rubric_submitted', 'hum_test_submitted', 'tap_test_submitted',
    'showcase_saved', 'exploration_note', 'view_changed', 'session_started', 'consent_changed', 'consent_blocked',
    'micro_theory_opened', 'user_data_exported', 'analysis_exported', 'teaching_asset_played',
    'project_section_changed', 'project_instrument_changed', 'project_drums_changed', 'project_bars_changed', 'project_form_applied',
    'lyrics_edited', 'lyric_check_run', 'vocal_check_run', 'section_instruments_changed', 'track_mix_changed',
    'project_wav_exported', 'project_wav_export_failed', 'project_stems_exported', 'project_stems_export_failed',
    'llm_analysis_run', 'project_tempo_changed', 'project_key_changed',
    'audio_track_record_started', 'audio_track_recorded', 'audio_track_record_failed',
    'audio_track_imported', 'audio_track_import_failed', 'audio_track_edited', 'audio_track_duplicated',
    'audio_track_replaced', 'audio_track_replace_failed', 'audio_track_removed',
    'synth_track_added', 'synth_track_edited', 'synth_track_removed', 'timeline_playhead_moved',
    'mix_diagnosis_run', 'mix_diagnosis_failed',
    'mastering_changed', 'loudness_checked', 'loudness_check_failed',
    'project_final_wav_exported', 'project_final_wav_failed',
    'reference_audio_loaded', 'reference_audio_load_failed',
    'external_audio_analyzed', 'external_audio_analysis_failed',
    'daw_package_exported', 'daw_package_failed',
    'section_auditioned', 'section_looped', 'section_duplicated'
  ].forEach(function (name) {
    assert.ok(M.EVENT_LABELS[name], '缺少标签: ' + name);
    assert.ok(M.eventCategory(name), '缺少分类: ' + name);
  });
});

check('eventCategory 把事件归类到 8 个类别', function () {
  const valid = M.EVENT_CATEGORIES.map(function (pair) { return pair[0]; });
  assert.strictEqual(M.EVENT_CATEGORIES.length, 8);
  assert.strictEqual(M.eventCategory('analysis_finished'), 'analysis');
  assert.strictEqual(M.eventCategory('route_confirmed'), 'analysis');
  assert.strictEqual(M.eventCategory('practice_params_changed'), 'lesson');
  assert.strictEqual(M.eventCategory('completion_blocked'), 'lesson');
  assert.strictEqual(M.eventCategory('note_added'), 'project');
  assert.strictEqual(M.eventCategory('project_section_changed'), 'project');
  assert.strictEqual(M.eventCategory('project_instrument_changed'), 'project');
  assert.strictEqual(M.eventCategory('project_drums_changed'), 'project');
  assert.strictEqual(M.eventCategory('project_bars_changed'), 'project');
  assert.strictEqual(M.eventCategory('section_auditioned'), 'project');
  assert.strictEqual(M.eventCategory('section_duplicated'), 'project');
  assert.strictEqual(M.eventCategory('metronome_toggled'), 'project');
  assert.strictEqual(M.eventCategory('project_checked'), 'check');
  assert.strictEqual(M.eventCategory('version_saved'), 'check');
  assert.strictEqual(M.eventCategory('lyrics_edited'), 'project');
  assert.strictEqual(M.eventCategory('section_instruments_changed'), 'project');
  assert.strictEqual(M.eventCategory('track_mix_changed'), 'project');
  assert.strictEqual(M.eventCategory('lyric_check_run'), 'check');
  assert.strictEqual(M.eventCategory('vocal_check_run'), 'check');
  assert.strictEqual(M.eventCategory('project_wav_exported'), 'io');
  assert.strictEqual(M.eventCategory('project_wav_export_failed'), 'io');
  assert.strictEqual(M.eventCategory('project_stems_exported'), 'io');
  assert.strictEqual(M.eventCategory('audio_track_recorded'), 'project');
  assert.strictEqual(M.eventCategory('audio_track_edited'), 'project');
  assert.strictEqual(M.eventCategory('audio_track_duplicated'), 'project');
  assert.strictEqual(M.eventCategory('audio_track_replaced'), 'project');
  assert.strictEqual(M.eventCategory('timeline_playhead_moved'), 'project');
  assert.strictEqual(M.eventCategory('synth_track_added'), 'project');
  assert.strictEqual(M.eventCategory('synth_track_edited'), 'project');
  assert.strictEqual(M.eventCategory('mix_diagnosis_run'), 'check');
  assert.strictEqual(M.eventCategory('mastering_changed'), 'project');
  assert.strictEqual(M.eventCategory('llm_analysis_run'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_generated'), 'analysis');
  assert.strictEqual(M.eventCategory('audio_model_analyzed'), 'analysis');
  assert.strictEqual(M.eventCategory('audio_model_failed'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_applied'), 'project');
  assert.strictEqual(M.eventCategory('transcription_practice_played'), 'lesson');
  assert.strictEqual(M.eventCategory('transcription_practice_compared'), 'lesson');
  assert.strictEqual(M.eventCategory('transcription_tempo_override'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_hint_revealed'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_bar_auditioned'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_bar_confirmed'), 'analysis');
  assert.strictEqual(M.eventCategory('agent_run_started'), 'analysis');
  assert.strictEqual(M.eventCategory('agent_tool_called'), 'analysis');
  assert.strictEqual(M.eventCategory('agent_run_completed'), 'analysis');
  assert.strictEqual(M.eventCategory('agent_run_failed'), 'analysis');
  assert.strictEqual(M.eventCategory('transcription_reference_loaded'), 'analysis');
  assert.strictEqual(M.eventCategory('learning_next_action_opened'), 'lesson');
  assert.strictEqual(M.eventCategory('learning_stage_assessed'), 'assessment');
  assert.strictEqual(M.eventCategory('learning_review_rated'), 'lesson');
  assert.strictEqual(M.eventCategory('learning_quiz_answered'), 'assessment');
  assert.strictEqual(M.eventCategory('learning_report_exported'), 'io');
  assert.strictEqual(M.eventCategory('ear_test_cleared'), 'assessment');
  assert.strictEqual(M.eventCategory('learning_validation_answered'), 'assessment');
  assert.strictEqual(M.eventCategory('learning_validation_submitted'), 'assessment');
  assert.strictEqual(M.eventCategory('project_tempo_changed'), 'project');
  assert.strictEqual(M.eventCategory('project_form_applied'), 'project');
  assert.strictEqual(M.eventCategory('project_key_changed'), 'project');
  assert.strictEqual(M.eventCategory('loudness_checked'), 'check');
  assert.strictEqual(M.eventCategory('external_audio_analyzed'), 'check');
  assert.strictEqual(M.eventCategory('project_final_wav_exported'), 'io');
  assert.strictEqual(M.eventCategory('daw_package_exported'), 'io');
  assert.strictEqual(M.eventCategory('reference_audio_loaded'), 'io');
  assert.strictEqual(M.eventCategory('midi_imported'), 'io');
  assert.strictEqual(M.eventCategory('self_report_submitted'), 'assessment');
  assert.strictEqual(M.eventCategory('showcase_saved'), 'assessment');
  assert.strictEqual(M.eventCategory('view_changed'), 'system');
  assert.strictEqual(M.eventCategory('consent_changed'), 'system');
  assert.strictEqual(M.eventCategory('consent_blocked'), 'system');
  assert.strictEqual(M.eventCategory('unknown_event'), 'system');
  ['analysis_finished', 'note_added', 'project_checked', 'self_report_submitted'].forEach(function (name) {
    assert.ok(valid.indexOf(M.eventCategory(name)) !== -1);
  });
});

check('formatDateTime 格式化与非法输入兜底', function () {
  const out = M.formatDateTime('2026-12-15T10:05:00');
  assert.ok(/12月15日 \d{2}:\d{2}/.test(out), out);
  assert.strictEqual(M.formatDateTime('not-a-date'), '');
  assert.strictEqual(M.formatDateTime(''), '');
  assert.strictEqual(M.formatDateTime(null), '');
});

console.log('\n共 ' + passed + ' 项通过');
if (process.exitCode) process.exit(process.exitCode);
