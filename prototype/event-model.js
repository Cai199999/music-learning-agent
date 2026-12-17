/*
 * 事件模型与时间格式化（Phase 2 模块化第 1 步）
 * ------------------------------------------------------------
 * 从 demo.js 抽出的纯逻辑：事件中文标签、事件分类、时间格式化。
 * 不依赖 DOM，可在浏览器与 Node 测试中共用。
 */
(function (root) {
  'use strict';

  const EVENT_LABELS = {
    analysis_started: '开始分析',
    analysis_finished: '分析完成',
    analysis_failed: '分析失败',
    audio_model_analyzed: '本机音频模型识别完成',
    audio_model_failed: '本机音频模型识别失败（已回退本地 DSP）',
    transcription_generated: '生成 AI 扒谱草稿',
    transcription_auditioned: '试听 AI 扒谱草稿',
    transcription_applied: '采用 AI 扒谱草稿到工程',
    transcription_tempo_override: '手动修正扒谱速度并重新生成',
    transcription_hint_revealed: '查看 AI 扒谱提示',
    transcription_bar_auditioned: '循环试听原音频小节',
    transcription_bar_confirmed: '确认/修改/跳过扒谱小节',
    agent_run_started: '开始调度技法学习 Agent',
    agent_tool_called: 'Agent 调用只读工具',
    agent_run_completed: 'Agent 调度完成',
    agent_run_failed: 'Agent 调度失败',
    transcription_reference_loaded: '载入扒谱计划参考乐段',
    transcription_practice_played: '播放扒谱复刻练习（原声/复刻/对比）',
    transcription_practice_compared: '对比原声与自己的复刻',
    learning_next_action_opened: '从学习路径打开下一步',
    learning_stage_assessed: '运行阶段通关测评',
    learning_review_rated: '记录技能复习结果',
    learning_quiz_answered: '完成随堂测验题',
    learning_validation_answered: '完成前测/后测独立卷题目',
    learning_validation_submitted: '交卷前测/后测独立卷',
    learning_report_exported: '导出学习效果报告',
    case_opened: '打开真实歌曲案例',
    route_generated: '生成路线候选',
    route_confirmed: '生成学习路线',
    intent_toggled: '调整感受候选',
    lesson_opened: '打开课程',
    lesson_completed: '完成课程',
    completion_blocked: '完成前检查拦截',
    project_created: '创建工程',
    note_added: '写入旋律音',
    note_removed: '删除旋律音',
    chord_changed: '修改和弦',
    bass_changed: '修改贝斯',
    bar_cleared: '清空小节',
    progression_applied: '套用常见进行',
    project_section_changed: '调整乐段',
    project_instrument_changed: '切换乐器音色',
    project_drums_changed: '切换鼓组节奏',
    project_bars_changed: '调整工程总小节数',
    project_form_applied: '套用曲式模板',
    lyrics_edited: '编辑歌词',
    lyric_check_run: '检查歌词对位',
    vocal_check_run: '检查人声可唱性',
    section_instruments_changed: '调整乐段配器开关',
    track_mix_changed: '调整轨道参数',
    project_tempo_changed: '修改工程速度',
    project_key_changed: '修改工程调性',
    project_wav_exported: '导出工程 WAV',
    project_wav_export_failed: '导出工程 WAV 失败',
    project_stems_exported: '导出分轨 WAV',
    project_stems_export_failed: '导出分轨 WAV 失败',
    audio_track_record_started: '开始录音',
    audio_track_recorded: '完成录音并加入音频轨',
    audio_track_record_failed: '录音失败',
    audio_track_imported: '导入音频轨',
    audio_track_import_failed: '导入音频轨失败',
    audio_track_edited: '编辑音频轨',
    audio_track_duplicated: '复制音频轨',
    audio_track_replaced: '替换音频轨源',
    audio_track_replace_failed: '替换音频轨源失败',
    audio_track_removed: '删除音频轨',
    synth_track_added: '添加软音源轨',
    synth_track_edited: '编辑软音源轨',
    synth_track_removed: '删除软音源轨',
    timeline_playhead_moved: '拖动时间轴播放头',
    mix_diagnosis_run: '运行混音诊断',
    mix_diagnosis_failed: '混音诊断失败',
    mastering_changed: '调整母带参数',
    loudness_checked: '检查响度与母带',
    loudness_check_failed: '响度检查失败',
    project_final_wav_exported: '导出成品 WAV',
    project_final_wav_failed: '导出成品 WAV 失败',
    reference_audio_loaded: '载入参考音频（本地）',
    reference_audio_load_failed: '载入参考音频失败',
    external_audio_analyzed: '分析外部成品音频（本地）',
    external_audio_analysis_failed: '分析外部音频失败',
    daw_package_exported: '导出 DAW 交接包',
    daw_package_failed: '导出 DAW 交接包失败',
    section_auditioned: '试听乐段',
    section_looped: '循环乐段',
    section_duplicated: '复制乐段',
    scale_snapped: '调外音移到调内',
    bar_auditioned: '试听小节',
    bar_loop_toggled: '单小节循环',
    loop_toggled: '工程循环播放',
    metronome_toggled: '节拍器开关',
    project_played: '播放工程',
    project_checked: '检查工程',
    version_saved: '保存版本',
    version_restored: '恢复版本',
    midi_imported: '导入 MIDI',
    json_imported: '导入 JSON',
    midi_exported: '导出 MIDI',
    json_exported: '导出 JSON',
    project_reset: '清空工程',
    self_report_submitted: '提交起点自评',
    rubric_submitted: '提交作品自评',
    hum_test_submitted: '完成哼唱小测',
    tap_test_submitted: '完成节奏拍击',
    exploration_note: '探索：点击音块',
    exploration_imported: '探索音写入工程',
    improv_started: '开始即兴变体',
    showcase_saved: '保存展示作品',
    session_started: '会话开始',
    view_changed: '切换视图',
    consent_changed: '变更授权/同意',
    consent_blocked: '未授权阻止音频输入',
    planner_text_committed: '填写规划文本',
    route_adjusted: '调整路线感受',
    llm_analysis_run: 'LLM 只读分析尝试',
    adjust_text_reclassified: '重新识别调整文本',
    practice_params_changed: '调整练习参数',
    practice_params_played: '播放练习参数',
    practice_params_checked: '检查练习参数',
    practice_motif_toggled: '动机练习点音',
    practice_motif_played: '播放动机练习',
    practice_motif_checked: '检查动机练习',
    practice_choice_selected: '选择练习选项',
    practice_text_committed: '填写练习文本',
    practice_text_checked: '检查练习文本',
    practice_checklist_toggled: '勾选收尾清单',
    draft_saved: '保存草稿',
    completion_warning_prompted: '完成前检查确认',
    micro_theory_opened: '展开点式微理论',
    adjust_intent_toggled: '调整感受候选',
    event_detail_opened: '查看事件明细',
    events_exported: '导出过程日志',
    user_data_exported: '导出全部本地数据',
    user_data_cleared: '清空全部本地数据',
    participant_id_set: '设置测试编号',
    analysis_exported: '导出音频分析报告',
    teaching_asset_played: '播放教学资产片段',
    ear_test_answered: '完成听辨小测题目',
    ear_test_cleared: '清空听辨小测答题记录'
  };

const EVENT_CATEGORIES = [
    ['all', '全部'],
    ['analysis', '分析与路线'],
    ['lesson', '课程与练习'],
    ['project', '工程编辑与播放'],
    ['check', '检查/版本/微理论'],
    ['io', '导入导出'],
    ['assessment', '评估与展示'],
    ['system', '会话与视图']
  ];

  function eventCategory(name) {
    if (['analysis_started', 'analysis_finished', 'analysis_failed', 'audio_model_analyzed', 'audio_model_failed', 'transcription_generated', 'transcription_auditioned',
      'transcription_tempo_override', 'transcription_hint_revealed', 'transcription_bar_auditioned', 'transcription_bar_confirmed', 'agent_run_started', 'agent_tool_called', 'agent_run_completed', 'agent_run_failed', 'transcription_reference_loaded', 'case_opened',
      'route_generated', 'route_confirmed', 'intent_toggled', 'route_adjusted', 'llm_analysis_run',
      'adjust_text_reclassified', 'adjust_intent_toggled', 'planner_text_committed'].indexOf(name) !== -1) return 'analysis';
    if (['lesson_opened', 'lesson_completed', 'completion_blocked', 'completion_warning_prompted',
      'draft_saved', 'teaching_asset_played', 'learning_next_action_opened', 'learning_review_rated', 'transcription_practice_played', 'transcription_practice_compared'].indexOf(name) !== -1 || name.indexOf('practice_') === 0) return 'lesson';
    if (['project_created', 'note_added', 'note_removed', 'chord_changed', 'bass_changed',
      'bar_cleared', 'progression_applied', 'project_section_changed', 'project_instrument_changed',
      'project_drums_changed', 'project_bars_changed', 'project_form_applied', 'lyrics_edited', 'section_instruments_changed',
      'track_mix_changed', 'mastering_changed', 'project_tempo_changed', 'project_key_changed', 'transcription_applied', 'audio_track_record_started', 'audio_track_recorded', 'audio_track_record_failed',
      'audio_track_imported', 'audio_track_import_failed', 'audio_track_edited', 'audio_track_duplicated',
      'audio_track_replaced', 'audio_track_replace_failed', 'audio_track_removed',
      'synth_track_added', 'synth_track_edited', 'synth_track_removed', 'timeline_playhead_moved',
      'section_auditioned', 'section_looped',
      'section_duplicated', 'scale_snapped', 'project_played',
      'loop_toggled', 'bar_auditioned', 'bar_loop_toggled', 'metronome_toggled',
      'project_reset'].indexOf(name) !== -1) return 'project';
    if (['project_checked', 'lyric_check_run', 'vocal_check_run', 'mix_diagnosis_run', 'mix_diagnosis_failed', 'loudness_checked', 'loudness_check_failed', 'external_audio_analyzed', 'external_audio_analysis_failed', 'version_saved', 'version_restored', 'micro_theory_opened'].indexOf(name) !== -1) return 'check';
    if (['midi_imported', 'json_imported', 'midi_exported', 'json_exported', 'learning_report_exported', 'project_wav_exported', 'project_wav_export_failed', 'project_stems_exported', 'project_stems_export_failed', 'project_final_wav_exported', 'project_final_wav_failed', 'reference_audio_loaded', 'reference_audio_load_failed', 'daw_package_exported', 'daw_package_failed'].indexOf(name) !== -1) return 'io';
    if (['self_report_submitted', 'rubric_submitted', 'hum_test_submitted', 'tap_test_submitted', 'learning_stage_assessed', 'learning_quiz_answered',
      'learning_validation_answered', 'learning_validation_submitted',
      'showcase_saved', 'exploration_note', 'exploration_imported', 'improv_started',
      'ear_test_answered', 'ear_test_cleared'].indexOf(name) !== -1) return 'assessment';
    if (['session_started', 'view_changed', 'consent_changed', 'consent_blocked'].indexOf(name) !== -1) return 'system';
    return 'system';
  }

  function buildUserDataExport() {
    const projects = {};
    Object.keys(state.projects || {}).forEach(function (key) {
      const project = state.projects[key];
      if (!project) return;
      projects[key] = {
        id: project.id,
        title: project.title,
        bars: project.bars,
        tempo: project.tempo,
        key: project.key,
        source: project.source || null,
        tracks: project.tracks,
        effects: project.effects,
        versions: project.versions || [],
        updatedAt: project.updatedAt || null
      };
    });
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      participantId: state.participantId || null,
      sessionId: state.sessionId || null,
      routes: state.routes || [],
      projects: projects,
      works: state.works || [],
      feedback: state.feedback || [],
      events: state.events || [],
      assessment: state.assessment || null,
      showcase: state.showcase || null,
      exploration: state.exploration || { notes: [] },
      system: state.system || { completed: [], active: null }
    };
  }

  function exportAllData() {
    const payload = buildUserDataExport();
    const baseName = state.participantId ? state.participantId.replace(/[^a-zA-Z0-9_-]/g, '') : 'local';
    const fileName = 'music-learning-data-' + (baseName || 'local') + '.json';
    downloadBlob(fileName, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    logEvent('user_data_exported', {
      input: { participantId: state.participantId || null },
      output: {
        fileName: fileName,
        events: payload.events.length,
        routes: payload.routes.length,
        projects: Object.keys(payload.projects).length,
        works: payload.works.length,
        feedback: payload.feedback.length,
        hasShowcase: !!payload.showcase
      }
    });
    toast('已导出全部本地数据：' + fileName);
  }

  function clearAllData() {
    if (!window.confirm('清空本机全部 Demo 数据？路线、工程、版本、过程事件与评估结果都会删除，且无法恢复。')) return;
    localStorage.removeItem(STORAGE_KEY);
    audio.stop();
    audio.stopMetronome();
    audio.stopTapTask();
    audioJobId += 1;
    state = defaultState();
    showView('center');
    toast('本机 Demo 数据已清空');
  }

  function renderPrivacyCard(root) {
    const card = el('section', 'demo-card personal-card privacy-card');
    card.appendChild(el('h2', '', '数据与隐私（本地）'));
    card.appendChild(el('p', 'demo-fine', '当前 Demo 的全部数据只保存在本机浏览器 localStorage，不上传服务器；导出的 JSON 可用于用户测试复盘，清空后无法恢复。'));

    const idField = el('label', 'field');
    idField.appendChild(el('span', '', '用户测试编号（可选，如 U1）'));
    const idInput = document.createElement('input');
    idInput.type = 'text';
    idInput.maxLength = 20;
    idInput.placeholder = '例如 U1';
    idInput.value = state.participantId || '';
    idInput.addEventListener('change', function () {
      const value = idInput.value.trim().slice(0, 20);
      state.participantId = value;
      save();
      logEvent('participant_id_set', { input: { participantId: value }, output: {} });
      toast(value ? '测试编号已设为 ' + value : '已清空测试编号');
    });
    idField.appendChild(idInput);
    card.appendChild(idField);

    const actions = el('div', 'practice-actions');
    const exportBtn = el('button', 'primary small', '导出全部本地数据');
    exportBtn.type = 'button';
    exportBtn.addEventListener('click', exportAllData);
    const clearBtn = el('button', 'ghost small', '清空全部本地数据');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', clearAllData);
    actions.append(exportBtn, clearBtn);
    card.appendChild(actions);
    root.appendChild(card);
  }

function formatDateTime(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return (date.getMonth() + 1) + '月' + date.getDate() + '日 ' + hh + ':' + mm;
  }

  const api = {
    EVENT_LABELS: EVENT_LABELS,
    EVENT_CATEGORIES: EVENT_CATEGORIES,
    eventCategory: eventCategory,
    formatDateTime: formatDateTime
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EventModel = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
