/*
 * 表达 Demo · 单页应用
 * ------------------------------------------------------------
 * 四个视图：学习中心 / AI 路线规划 / 学习面板 / 个人中心
 * 所有数据持久化在 localStorage；所有音频是预置片段或用户设置，不是 AI 生成。
 */
(function () {
  'use strict';

  const DEMO = window.DEMO;
  const CURRICULUM = window.CENTER_CURRICULUM;
  const ASSESS = window.Assessment;
  const TEACHING_ASSETS = window.TEACHING_ASSETS || null;
  const EVENT_MODEL = window.EventModel;
  const STATE_MODEL = window.StateModel;
  const RADAR_VIEW = window.RadarView;
  const AUDIO_REPORT = window.AudioReport;
  const ASSET_CATALOG = window.AssetCatalog;
  const DATA_EXPORT = window.DataExport;
  const EDITOR_OPTIONS = window.EditorOptions;
  const PLANNER_MODEL = window.PlannerModel;
  const LYRICS_MODEL = window.LyricsModel;
  const VOCAL_CHECK = window.VocalCheck;
  const MIX_MODEL = window.MixModel;
  const AUDIO_TRACK_MODEL = window.AudioTrackModel;
  const SOFT_SYNTH_MODEL = window.SoftSynthModel;
  const MIX_DIAGNOSIS = window.MixDiagnosis;
  const AUDIO_STORE_MODULE = window.AudioStore;
  const MASTERING_MODEL = window.MasteringModel;
  const DAW_PACKAGE = window.DawPackage;
  const TRANSCRIPTION_MODEL = window.TranscriptionModel || null;
  const LEARNING_MODEL = window.LearningModel || null;
  const SONG_FORM_MODEL = window.SongFormModel || null;
  const CONSENT_MODEL = window.ConsentModel || null;
  const LLM_CONTRACT = window.LLMContract || null;
  const LLM_CLIENT = window.LLMClient || null;
  const AUDIO_MODEL_CLIENT = window.AudioModelClient || null;
  const AGENT_CONTRACT = window.AgentContract || null;
  const AGENT_TOOLS = window.AgentTools || null;
  const AGENT_ORCHESTRATOR = window.AgentOrchestrator || null;
  const OFFLINE_RENDER = window.OfflineRender;
  const AUDIO_STORE = AUDIO_STORE_MODULE ? AUDIO_STORE_MODULE.createAudioStore() : null;
  const EVENT_LABELS = EVENT_MODEL.EVENT_LABELS;
  const EVENT_CATEGORIES = EVENT_MODEL.EVENT_CATEGORIES;
  const eventCategory = EVENT_MODEL.eventCategory;
  const formatDateTime = EVENT_MODEL.formatDateTime;
  const audio = new window.JourneyAudio();
  const STORAGE_KEY = 'music-expression-demo-v1';
  const AUDIO_FILE_ACCEPT = 'audio/*,video/mp4,.m4a,.mp4,.mp3,.wav,.ogg,.flac';
  const STORAGE = window.StorageAdapter
    ? window.StorageAdapter.createAdapter({ key: STORAGE_KEY })
    : {
      kind: 'memory',
      isPersistent: function () { return false; },
      load: function () { return null; },
      save: function () { return false; },
      clear: function () { return false; },
      getLastError: function () { return null; }
    };

  if (!DEMO || !CURRICULUM || !STATE_MODEL || !RADAR_VIEW || !AUDIO_REPORT || !ASSET_CATALOG || !DATA_EXPORT || !EDITOR_OPTIONS || !PLANNER_MODEL || !TRANSCRIPTION_MODEL || !CONSENT_MODEL || !LYRICS_MODEL || !VOCAL_CHECK || !MIX_MODEL || !AUDIO_TRACK_MODEL || !SOFT_SYNTH_MODEL || !MIX_DIAGNOSIS || !AUDIO_STORE_MODULE || !MASTERING_MODEL || !DAW_PACKAGE || !OFFLINE_RENDER) {
    console.error('DEMO、CENTER_CURRICULUM、StateModel、RadarView、AudioReport、AssetCatalog、DataExport、EditorOptions、PlannerModel、LyricsModel、VocalCheck、MixModel、AudioTrackModel、SoftSynthModel、MixDiagnosis、AudioStore、MasteringModel、DawPackage 或 OfflineRender 未加载');
    return;
  }

  const $ = function (id) { return document.getElementById(id); };
  const SYSTEM_IDS = ['emotion-map', 'space', 'low-pulse', 'motif', 'structure', 'arrangement', 'recording', 'mixing', 'mastering', 'daw-project', 'feedback', 'finish'];
  const TEMPLATE_MAP = { 'emotion-map': 'intent-map', 'space': 'space-descending' };
  const SYSTEM_MINUTES = SYSTEM_IDS.reduce(function (sum, id) {
    const template = DEMO.LESSONS[TEMPLATE_MAP[id] || id];
    return sum + parseInt(template.duration, 10);
  }, 0);
  const TOTAL_LESSONS = CURRICULUM.reduce(function (sum, stage) { return sum + stage.lessons.length; }, 0);
  const SYSTEM_LESSONS = SYSTEM_IDS.map(function (id, index) {
    const template = DEMO.LESSONS[TEMPLATE_MAP[id] || id];
    return {
      id: id,
      title: template.title,
      duration: template.duration,
      outcome: template.outcome,
      type: template.type,
      controls: template.controls || [],
      techniques: template.techniques.map(function (tid) { return DEMO.TECHNIQUES[tid]; }),
      reference: DEMO.FRAGMENTS[template.ref],
      why: template.why,
      steps: template.steps || [],
      listeningPrompt: template.listeningPrompt || '',
      successCriteria: template.successCriteria || '',
      checklist: Array.isArray(template.checklist) ? template.checklist : null,
      order: index + 1
    };
  });

  const els = {
    nav: $('demo-nav'),
    toast: $('toast'),
    reset: $('reset-demo'),
    views: {
      center: $('view-center'),
      planner: $('view-planner'),
      learn: $('view-learn'),
      personal: $('view-personal')
    }
  };

  let state = load() || defaultState();
  let recorder = null;
  // 音频分析任务序号：新上传/移除/重置时递增，避免旧任务结果覆盖新状态
  let audioJobId = 0;
  // 8 小节工程旋律编辑器状态（只存在内存，不持久化）
  let projectEditor = null;
  // 工程版本对比面板开关（只存在内存）
  let projectVersionsOpen = null;
  // 评估 UI 临时状态（只存在内存）
  let selfReportFormOpen = false;
  let assessRecorder = null;
  let assessHumTimer = null;
  let eventFilter = 'all';
  let lastStageAssessment = null;
  // 学习中心前测/后测独立卷当前展开的试卷（只存在内存，不持久化）
  let activeValidationPaperId = '';
  let assetAudio = null;
  let earCurrentQuestion = null;
  // 学习面板里“调整感受”的临时草稿（不持久化；只针对当前路线）
  let adjustState = null;
  // Phase B：混音诊断结果（按工程 id 临时保存在内存）与电平表定时器
  let mixDiagnosisState = null;
  let mixMeterTimer = null;
  // Phase C：母带响度报告、参考音频与外部成品音频分析（仅内存，不存音频二进制）
  let masteringReportState = null;
  let masteringReference = null;
  let externalAudioState = null;
  // Phase B：工程音频轨录音/解码临时状态
  let projectRecorder = null;
  let projectRecordStream = null;
  let projectRecordChunks = [];
  let projectRecordStartedAt = 0;
  let decodeAudioCtx = null;
  const audioWaveformCache = {};
  // 时间轴播放头状态：positionSec 为停止/拖动位置；播放时由 requestAnimationFrame 更新 DOM
  let timelinePlayhead = { positionSec: 0, playing: false, rafId: null };
  // 引导扒谱：当前循环播放的原音频小节
  let guidedPlayback = { el: null, bar: null, end: 0 };
  // LLM 只读分析状态（由本地 /api/llm/health 探测；未连接时自动使用规则分类）
  let llmStatus = { checked: false, available: false, model: '', mode: 'rules', error: '' };

  function llmStatusText() {
    if (!llmStatus.checked) return 'AI：检测 LLM 服务中…';
    if (llmStatus.available) return 'AI：LLM 只读已连接' + (llmStatus.model ? '（' + llmStatus.model + '）' : '');
    return 'AI：规则模式（LLM 未连接/未配置，自动回退规则）';
  }

  function updateLlmStatusDom() {
    document.querySelectorAll('.llm-status').forEach(function (node) {
      node.textContent = llmStatusText();
      node.className = 'llm-status ' + (llmStatus.available ? 'llm-on' : 'llm-off');
      node.title = llmStatus.available
        ? 'LLM 只做灵感/路线只读分析；提示词与响应受 LLMContract 校验，不生成音频、不写工程'
        : '当前使用本地规则分析；启动 scripts/llm_server.py 并配置 Key 后自动启用 LLM 只读分析';
    });
  }

  function checkLlmHealth() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('llm') === 'off') {
      llmStatus = { checked: true, available: false, model: '', mode: 'rules', error: 'llm disabled by query' };
      updateLlmStatusDom();
      return;
    }
    if (typeof fetch !== 'function') {
      llmStatus.checked = true;
      updateLlmStatusDom();
      return;
    }
    fetch('/api/llm/health', { cache: 'no-store' }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (data) {
      llmStatus = {
        checked: true,
        available: !!(data && data.available),
        model: data && data.model ? String(data.model) : '',
        mode: data && data.mode ? String(data.mode) : 'rules',
        error: ''
      };
    }).catch(function (err) {
      llmStatus = { checked: true, available: false, model: '', mode: 'rules', error: err && err.message ? err.message : 'health check failed' };
    }).then(function () {
      updateLlmStatusDom();
    });
  }

  // 本机只读音高模型（Basic Pitch ONNX）状态；未连接时自动回退本地 DSP 单音旋律
  let audioModelStatus = { checked: false, available: false, engine: '', model: '', reason: '', error: '' };

  function audioModelStatusText() {
    if (!audioModelStatus.checked) return '音高模型：检测本机音频模型服务中…';
    if (audioModelStatus.available) {
      return '音高模型：Basic Pitch ONNX 只读已连接（复音音符辅助，仅本机内存处理）';
    }
    return '音高模型：未连接，使用本地 DSP 单音旋律' + (audioModelStatus.reason ? '（' + audioModelStatus.reason + '）' : '');
  }

  function updateAudioModelStatusDom() {
    document.querySelectorAll('.audio-model-status').forEach(function (node) {
      node.textContent = audioModelStatusText();
      node.className = 'audio-model-status ' + (audioModelStatus.available ? 'llm-on' : 'llm-off');
      node.title = audioModelStatus.available
        ? '本机只读 Basic Pitch ONNX 复音音符识别；只返回音符事件，不写工程、不生成音频'
        : '未连接本机音频模型服务时，扒谱继续使用浏览器本地 DSP 单音旋律';
    });
  }

  function checkAudioModelHealth() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('audioModel') === 'off' || !AUDIO_MODEL_CLIENT) {
      audioModelStatus = {
        checked: true, available: false, engine: '', model: '',
        reason: params.get('audioModel') === 'off' ? 'disabled_by_query' : 'client_missing', error: ''
      };
      updateAudioModelStatusDom();
      return Promise.resolve(audioModelStatus);
    }
    return AUDIO_MODEL_CLIENT.checkHealth().then(function (status) {
      audioModelStatus = status || { checked: true, available: false, engine: '', model: '', reason: 'unavailable', error: '' };
      updateAudioModelStatusDom();
      return audioModelStatus;
    });
  }

  function encodeAudioBufferForModel(blob) {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) return Promise.reject(new Error('浏览器不支持离线重采样'));
    return decodeAudioBufferFromBlob(blob).then(function (buffer) {
      const targetRate = 22050;
      const maxSamples = 60 * targetRate;
      const frames = Math.max(1, Math.min(Math.ceil(buffer.duration * targetRate), maxSamples));
      const ctx = new OfflineCtx(1, frames, targetRate);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
      return new Promise(function (resolve, reject) {
        let settled = false;
        const ok = function (rendered) { if (!settled) { settled = true; resolve(rendered); } };
        const fail = function (err) { if (!settled) { settled = true; reject(err || new Error('离线重采样失败')); } };
        try {
          const maybe = ctx.startRendering();
          if (maybe && typeof maybe.then === 'function') maybe.then(ok, fail);
          else ok(maybe);
        } catch (err) { fail(err); }
      });
    }).then(function (rendered) {
      const mono = rendered.getChannelData(0);
      return OFFLINE_RENDER.encodeWavPcm16([mono], 22050);
    });
  }

  function requestAudioModel(blob) {
    if (!AUDIO_MODEL_CLIENT) {
      return Promise.resolve({ source: 'unavailable', errors: ['client_missing'], value: null });
    }
    const statusPromise = audioModelStatus.checked ? Promise.resolve(audioModelStatus) : checkAudioModelHealth();
    return statusPromise.then(function (status) {
      if (!status || !status.available) {
        return { source: 'unavailable', errors: [status && status.reason ? status.reason : 'unavailable'], value: null };
      }
      return encodeAudioBufferForModel(blob).then(function (wavBytes) {
        return AUDIO_MODEL_CLIENT.analyzeWav(wavBytes);
      });
    }).catch(function (err) {
      return { source: 'error', errors: [err && err.message ? err.message : String(err)], value: null };
    });
  }

  function getDecodeAudioContext() {
    if (!decodeAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('浏览器不支持音频解码');
      decodeAudioCtx = new Ctx();
    }
    return decodeAudioCtx;
  }

  function decodeAudioBufferFromBlob(blob) {
    if (!blob) return Promise.reject(new Error('缺少音频数据'));
    let ctx;
    try {
      ctx = getDecodeAudioContext();
    } catch (err) {
      return Promise.reject(err);
    }
    return blob.arrayBuffer().then(function (arrayBuffer) {
      return new Promise(function (resolve, reject) {
        let settled = false;
        const ok = function (buffer) { if (!settled) { settled = true; resolve(buffer); } };
        const fail = function (err) { if (!settled) { settled = true; reject(err || new Error('音频解码失败')); } };
        try {
          const maybe = ctx.decodeAudioData(arrayBuffer, ok, fail);
          if (maybe && typeof maybe.then === 'function') maybe.then(ok, fail);
        } catch (err) {
          fail(err);
        }
      });
    });
  }

  // 播放/离线渲染前，把音频轨的 IndexedDB Blob 解码并挂到 config.audioClips[].buffer
  // 注意：带 buffer 的 config 只能传给音频引擎/离线渲染，绝不能写入事件日志或 localStorage
  function attachAudioBuffers(config) {
    const clips = Array.isArray(config.audioClips) ? config.audioClips : [];
    if (!clips.length || !AUDIO_STORE) {
      return Promise.resolve(Object.assign({}, config, { audioClips: [] }));
    }
    const tasks = clips.map(function (clip) {
      if (!clip || !clip.blobKey) return Promise.resolve(null);
      return AUDIO_STORE.get(clip.blobKey).then(function (blob) {
        if (!blob) return null;
        return decodeAudioBufferFromBlob(blob).then(function (buffer) {
          return Object.assign({}, clip, { buffer: buffer });
        });
      }).catch(function () {
        return null;
      });
    });
    return Promise.all(tasks).then(function (list) {
      return Object.assign({}, config, { audioClips: list.filter(Boolean) });
    });
  }

  function getProjectTotalSec(project) {
    const tempo = Math.max(30, Math.min(240, Number(project && project.tempo) || 72));
    const bars = Math.max(1, Math.round(Number(project && project.bars) || 8));
    return (bars * 4 * 60) / tempo;
  }

  function formatTimelineClock(sec) {
    const value = Math.max(0, Number(sec) || 0);
    const minutes = Math.floor(value / 60);
    const rest = value - minutes * 60;
    return (minutes < 10 ? '0' : '') + minutes + ':' + (rest < 10 ? '0' : '') + rest.toFixed(1);
  }

  function timelineBarBeatLabel(project, sec) {
    const tempo = Math.max(30, Math.min(240, Number(project && project.tempo) || 72));
    const bars = Math.max(1, Math.round(Number(project && project.bars) || 8));
    const barSec = 240 / tempo;
    const beatSec = 60 / tempo;
    const total = (bars * 4 * 60) / tempo;
    const clamped = Math.max(0, Math.min(total - 0.001, Number(sec) || 0));
    const bar = Math.min(bars - 1, Math.floor(clamped / barSec));
    const inBar = clamped - bar * barSec;
    const beatIndex = Math.min(4, Math.floor(inBar / beatSec) + 1);
    const stepIndex = Math.min(8, Math.floor(inBar / (beatSec / 2)) + 1);
    return '第 ' + (bar + 1) + ' 小节 · 第 ' + beatIndex + ' 拍（格 ' + stepIndex + '）';
  }

  function updateTimelinePlayheadDom(project) {
    const total = project ? getProjectTotalSec(project) : 1;
    const pos = Math.max(0, Math.min(total, timelinePlayhead.positionSec || 0));
    const pct = total > 0 ? Math.max(0, Math.min(100, (pos / total) * 100)) : 0;
    document.querySelectorAll('.timeline-playhead').forEach(function (node) {
      node.style.left = pct + '%';
    });
    document.querySelectorAll('.timeline-time-readout').forEach(function (node) {
      node.textContent = formatTimelineClock(pos) + ' / ' + formatTimelineClock(total) +
        ' · ' + timelineBarBeatLabel(project || {}, pos);
    });
    document.querySelectorAll('.audio-timeline-board').forEach(function (node) {
      node.setAttribute('data-playhead-sec', String(Math.round(pos * 1000) / 1000));
    });
  }

  function stopTimelinePlayhead(project) {
    timelinePlayhead.playing = false;
    if (timelinePlayhead.rafId) {
      cancelAnimationFrame(timelinePlayhead.rafId);
      timelinePlayhead.rafId = null;
    }
    if (project) updateTimelinePlayheadDom(project);
  }

  function setTimelinePlayhead(project, sec) {
    const total = getProjectTotalSec(project);
    timelinePlayhead.positionSec = Math.max(0, Math.min(Math.max(0, total - 0.005), Number(sec) || 0));
    updateTimelinePlayheadDom(project);
  }

  function startTimelinePlayhead(project, info, looping) {
    if (!info) return;
    stopTimelinePlayhead(null);
    timelinePlayhead.playing = true;
    const total = info.total || getProjectTotalSec(project);
    const offset = info.offsetSec || 0;
    const startCtx = info.start || 0;
    function frame() {
      if (!timelinePlayhead.playing) return;
      const ctx = audio.ctx;
      if (!ctx) return;
      const elapsed = Math.max(0, ctx.currentTime - startCtx);
      let pos;
      if (looping) {
        pos = (offset + elapsed) % total;
      } else {
        pos = offset + elapsed;
        if (pos >= total) {
          timelinePlayhead.playing = false;
          timelinePlayhead.rafId = null;
          timelinePlayhead.positionSec = 0;
          updateTimelinePlayheadDom(project);
          return;
        }
      }
      timelinePlayhead.positionSec = pos;
      updateTimelinePlayheadDom(project);
      timelinePlayhead.rafId = requestAnimationFrame(frame);
    }
    timelinePlayhead.rafId = requestAnimationFrame(frame);
    updateTimelinePlayheadDom(project);
  }

  function playPreparedConfig(config, looping, options) {
    const opts = options || {};
    let runConfig = config;
    if (opts.fromPlayhead && opts.project) {
      const total = getProjectTotalSec(opts.project);
      let pos = Number(timelinePlayhead.positionSec) || 0;
      if (pos >= total - 0.02 || pos < 0) pos = 0;
      timelinePlayhead.positionSec = pos;
      if (pos > 0.005) {
        runConfig = Object.assign({}, config, { startOffsetSec: pos });
      }
    } else {
      stopTimelinePlayhead(opts.project || null);
    }
    return attachAudioBuffers(runConfig).then(function (prepared) {
      const info = looping ? audio.playLooping(prepared) : audio.playLoop(prepared);
      if (opts.fromPlayhead && opts.project && info) {
        startTimelinePlayhead(opts.project, info, !!looping);
      }
      return prepared;
    }).catch(function (err) {
      toast('播放失败：' + (err && err.message ? err.message : '未知错误'));
      return null;
    });
  }

  // 播放当前工程（可选从时间轴竖线处开始）；页面底部播放/循环与时间轴工具条共用
  function triggerProjectPlay(project, looping) {
    save();
    const cfg = DEMO.projectToLoopConfig(project);
    const startOffsetSec = Math.max(0, Number(timelinePlayhead.positionSec) || 0);
    playPreparedConfig(cfg, looping, { project: project, fromPlayhead: true });
    if (looping) {
      logEvent('loop_toggled', {
        input: { on: true },
        output: { tempo: project.tempo, bars: project.bars, audioClipCount: (cfg.audioClips || []).length, startOffsetSec: startOffsetSec }
      });
    } else {
      logEvent('project_played', {
        input: { tempo: project.tempo, key: project.key, bars: project.bars, startOffsetSec: startOffsetSec },
        output: { config: cfg, audioClipCount: (cfg.audioClips || []).length }
      });
    }
    return cfg;
  }

  // 授权与同意（版权确认 / 可选模型训练用途）：独立 scope、带 policyVersion、可撤回、写事件
  function updateConsent(scope, granted, source) {
    if (!CONSENT_MODEL) return { changed: false };
    const res = CONSENT_MODEL.setConsent(state.consents, scope, granted);
    if (res.changed) {
      state.consents = res.consents;
      logEvent('consent_changed', {
        input: { scope: scope, granted: !!granted, policyVersion: CONSENT_MODEL.POLICY_VERSION, source: source || 'ui' },
        output: { changed: true, before: res.before, after: res.after }
      });
      save();
    }
    return res;
  }

  function hasConsent(scope) {
    return !!(CONSENT_MODEL && CONSENT_MODEL.hasConsent(state.consents, scope));
  }

  function ensureAudioRightsConsent(action) {
    if (hasConsent('audio_rights')) return true;
    logEvent('consent_blocked', {
      input: { scope: 'audio_rights', action: action || 'audio_input', policyVersion: CONSENT_MODEL ? CONSENT_MODEL.POLICY_VERSION : '' },
      output: { blocked: true, reason: 'rights_consent_required' }
    });
    toast('请先勾选确认：你有权上传/录制该音频，且仅用于个人学习分析，不公开传播未授权内容');
    return false;
  }

  function buildPolicyDetails() {
    const details = document.createElement('details');
    details.className = 'policy-details';
    const summary = document.createElement('summary');
    summary.textContent = '版权与授权说明 / 数据处理说明（' + (CONSENT_MODEL ? CONSENT_MODEL.POLICY_VERSION : 'v1') + '）';
    details.appendChild(summary);
    const body = el('div', 'policy-body');
    [
      '仅上传/录制你本人创作、本人演唱演奏、已获合法授权、公共领域或 CC 许可的音频；不得上传未授权版权音频用于公开传播、再发行或商业使用。',
      '本平台不做“绕过版权”宣传或规避技术措施；收到有效侵权通知将依法处理。',
      '音频默认只在浏览器本地解码/分析；启用本机只读音频模型服务（Basic Pitch ONNX）时，仅在本机 127.0.0.1 内存中处理、不落盘、不上传云端；页面内示例音频为平台原创合成素材。',
      '扒谱草稿只是学习辅助草稿（含置信度），低置信度内容需你对照原音频确认；默认私有，不主动公开传播。',
      '模型训练用途为单独可选授权：仅在你额外勾选后，才允许将去标识化的扒谱结果（调性/BPM/和弦/旋律/置信度，不含原始音频、歌词或个人信息）用于改进模型；未勾选不影响任何功能，可随时在个人中心撤回。',
      '撤回方式：个人中心取消“扒谱结果用于模型训练”勾选；清空本地数据会同时清除本地同意记录（后续接入后端时需同步撤回并删除相关训练贡献数据）。'
    ].forEach(function (text) {
      body.appendChild(el('p', 'policy-item', '· ' + text));
    });
    details.appendChild(body);
    return details;
  }

  function mixTrackLabelForProject(project, track) {
    if (MIX_MODEL.TRACK_LABELS[track]) return MIX_MODEL.TRACK_LABELS[track];
    const audioFound = (project.audioTracks || []).filter(function (item) { return item.id === track; })[0];
    if (audioFound) return audioFound.name;
    const synthFound = (project.synthTracks || []).filter(function (item) { return item.id === track; })[0];
    return synthFound ? synthFound.name : track;
  }

  // ============================================================
  // 工具
  // ============================================================

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2600);
  }

  function defaultState() {
    return STATE_MODEL.createDefaultState({ schemaVersion: STORAGE.schemaVersion });
  }

  function load() {
    const saved = STORAGE.load();
    if (!saved) return null;
    try {
      return STATE_MODEL.normalizeState(saved, { schemaVersion: STORAGE.schemaVersion });
    } catch (err) {
      console.warn('load demo failed', err);
      return null;
    }
  }

  function save() {
    if (!STORAGE.save(state)) {
      console.warn('save demo failed', STORAGE.getLastError() || 'storage unavailable');
    }
  }

  // 本地过程日志：记录行为的输入/输出摘要，不存音频原文；最多保留 1000 条
  // payload 约定：{ input: ..., output: ... }；旧调用可继续传扁平 payload
  function logEvent(name, payload, extra) {
    if (!name) return;
    if (!Array.isArray(state.events)) state.events = [];
    state.eventSeq = (state.eventSeq || 0) + 1;
    const p = state.planner || {};
    const projectKey = state.activeRouteId || 'system';
    const activeProject = state.projects && state.projects[projectKey];
    const ctx = extra || {};
    const now = new Date();
    const hasIO = payload && typeof payload === 'object' &&
      (Object.prototype.hasOwnProperty.call(payload, 'input') || Object.prototype.hasOwnProperty.call(payload, 'output'));
    const event = {
      id: 'evt-' + now.getTime() + '-' + state.eventSeq,
      seq: state.eventSeq,
      sessionId: state.sessionId || null,
      name: name,
      ts: now.toISOString(),
      view: state.view || null,
      routeId: ctx.routeId !== undefined ? ctx.routeId : (state.activeRouteId || (p.route && p.route.id) || null),
      lessonId: ctx.lessonId !== undefined ? ctx.lessonId : (state.activeLessonId || null),
      projectId: ctx.projectId !== undefined ? ctx.projectId : (activeProject ? activeProject.id : null)
    };
    if (hasIO) {
      event.input = payload.input !== undefined ? payload.input : undefined;
      event.output = payload.output !== undefined ? payload.output : undefined;
    } else if (payload !== undefined) {
      event.payload = payload;
    }
    state.events.push(event);
    if (state.events.length > 1000) state.events = state.events.slice(-1000);
    save();
  }

  function freshPractice(lesson) {
    const settings = {};
    lesson.controls.forEach(function (key) {
      if (key === 'tempo') settings.tempo = lesson.reference.config.tempo;
      if (key === 'density') settings.density = 2;
      if (key === 'space') settings.space = lesson.reference.config.space;
      if (key === 'bassLevel') settings.bassLevel = lesson.reference.config.bassLevel;
      if (key === 'pulse') settings.pulse = lesson.reference.config.pulse;
    });
    return { notes: [], settings: settings, choice: null, text: '', checks: {} };
  }

  function getProject() {
    const key = state.activeRouteId || 'system';
    if (!state.projects[key]) {
      const context = activeContext();
      const route = context.type === 'route' ? context.route : null;
      state.projects[key] = DEMO.createProject(route);
      logEvent('project_created', {
        input: { source: route && route.audio ? 'audio' : route && route.case ? 'case' : 'default', routeId: route ? route.id : null },
        output: { projectId: state.projects[key].id, title: state.projects[key].title, chords: state.projects[key].tracks.chords.slice() }
      });
    }
    DEMO.ensureProjectDesign(state.projects[key]);
    return state.projects[key];
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
  }

  function findTeachingAsset(id) {
    return ASSET_CATALOG.findAsset(TEACHING_ASSETS, id);
  }

  function stopAssetClip() {
    if (assetAudio) {
      try {
        assetAudio.pause();
        assetAudio.currentTime = 0;
      } catch (err) { /* 忽略 */ }
      assetAudio = null;
    }
  }

  function playAssetClip(asset) {
    if (!asset) return;
    stopAssetClip();
    audio.stop();
    audio.stopMetronome();
    const player = new window.Audio('assets/' + asset.audio);
    assetAudio = player;
    player.addEventListener('ended', function () {
      if (assetAudio === player) assetAudio = null;
    });
    player.play().then(function () {
      toast('正在播放：' + asset.title);
    }).catch(function (err) {
      toast('播放失败：' + (err && err.message ? err.message : '浏览器限制'));
    });
    logEvent('teaching_asset_played', {
      input: { assetId: asset.id, layer: asset.layer, title: asset.title },
      output: { audio: asset.audio, durationSec: asset.durationSec, bpm: asset.bpm, key: asset.key }
    });
  }

  // ============================================================
  // 视图
  // ============================================================

  // v1.0：从首页/引导卡进入“捕获灵感”时，总是回到路线规划第 1 步（选择入口）并显示示例入口
  function openPlannerStart() {
    if (!state.planner || typeof state.planner !== 'object') state.planner = {};
    state.planner.step = 1;
    showView('planner');
    save();
  }

  function showView(view) {
    const previousView = state.view;
    if (view === 'learn' && !state.activeLessonId) {
      state.activeLessonId = SYSTEM_IDS[0];
      state.system.active = SYSTEM_IDS[0];
      state.activeRouteId = null;
      state.practice = freshPractice(SYSTEM_LESSONS[0]);
    }
    state.view = view;
    Object.keys(els.views).forEach(function (key) {
      els.views[key].hidden = key !== view;
    });
    Array.from(els.nav.children).forEach(function (button) {
      button.classList.toggle('active', button.dataset.view === view);
    });
    if (view !== 'learn') adjustState = null;
    audio.stop();
    audio.stopMetronome();
    audio.stopTapTask();
    stopGuidedBarAudio();
    stopAssetClip();
    renderActive();
    save();
    if (previousView !== view) {
      logEvent('view_changed', {
        input: { from: previousView, to: view },
        output: { routeId: state.activeRouteId || null, lessonId: state.activeLessonId || null }
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderActive() {
    if (state.view === 'center') renderCenter();
    else if (state.view === 'planner') renderPlanner();
    else if (state.view === 'learn') renderLearn();
    else renderPersonal();
  }

  // ============================================================
  // 学习中心
  // ============================================================

  function openLearningLesson(lessonId) {
    if (!lessonId) return false;
    const template = DEMO.LESSONS ? DEMO.LESSONS[lessonId] : null;
    const sysLesson = SYSTEM_LESSONS.filter(function (l) {
      return l.id === lessonId || (template && l.title === template.title);
    })[0];
    if (sysLesson) {
      openSystemLesson(sysLesson.id);
      return true;
    }
    function findInRoute(route) {
      if (!route || !Array.isArray(route.lessons)) return null;
      return route.lessons.filter(function (l) {
        return l.id === lessonId || (template && l.title === template.title);
      })[0] || null;
    }
    const routes = Array.isArray(state.routes) ? state.routes : [];
    for (let i = 0; i < routes.length; i += 1) {
      const lesson = findInRoute(routes[i]);
      if (!lesson) continue;
      if (!routes[i].progress) routes[i].progress = { completed: [], active: null };
      state.activeRouteId = routes[i].id;
      state.activeLessonId = lesson.id;
      routes[i].progress.active = lesson.id;
      state.practice = freshPractice(lesson);
      logEvent('lesson_opened', {
        input: { lessonId: lesson.id, title: lesson.title, contextType: 'route' },
        output: { order: lesson.order, type: lesson.type, techniques: (lesson.techniques || []).map(function (t) { return t.id; }) }
      });
      save();
      showView('learn');
      return true;
    }
    if (state.planner && state.planner.route) {
      const lesson = findInRoute(state.planner.route);
      if (lesson) {
        const route = state.planner.route;
        if (!route.progress) route.progress = { completed: [], active: null };
        route.progress.active = lesson.id;
        saveRoute(route);
        state.activeRouteId = route.id;
        state.activeLessonId = lesson.id;
        state.practice = freshPractice(lesson);
        logEvent('lesson_opened', {
          input: { lessonId: lesson.id, title: lesson.title, contextType: 'route' },
          output: { order: lesson.order, type: lesson.type, techniques: (lesson.techniques || []).map(function (t) { return t.id; }) }
        });
        save();
        showView('learn');
        return true;
      }
    }
    toast('这节课还没有出现在当前路线里：可先在 AI 路线规划选择对应感受再生成路线');
    return false;
  }

  function handleLearningAction(action, skillId, source) {
    if (!action) return;
    const targetLesson = action.lessonId || action.suggestedLessonId || '';
    logEvent('learning_next_action_opened', {
      input: {
        skillId: skillId || action.skillId || '',
        view: action.view || '',
        lessonId: targetLesson,
        selector: action.selector || '',
        source: source || 'next'
      },
      output: { label: action.label || '' }
    });
    if (action.view === 'lesson') {
      if (targetLesson) openLearningLesson(targetLesson);
      return;
    }
    if (action.view === 'planner') {
      showView('planner');
      state.planner.step = state.planner.route ? 3 : 1;
      renderActive();
      save();
      if (action.selector) {
        setTimeout(function () {
          const target = document.querySelector(action.selector);
          if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
      return;
    }
    if (!state.activeLessonId) {
      state.activeRouteId = null;
      state.activeLessonId = SYSTEM_IDS[0];
      state.system.active = SYSTEM_IDS[0];
      state.practice = freshPractice(SYSTEM_LESSONS[0]);
    }
    showView('learn');
    if (action.selector) {
      setTimeout(function () {
        const target = document.querySelector(action.selector);
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }

  function ensureLearningState() {
    if (!state.learning || typeof state.learning !== 'object' || Array.isArray(state.learning)) {
      state.learning = { reviewRecords: {}, quizResults: {}, validationPapers: {} };
    }
    if (!state.learning.reviewRecords || typeof state.learning.reviewRecords !== 'object' || Array.isArray(state.learning.reviewRecords)) {
      state.learning.reviewRecords = {};
    }
    if (!state.learning.quizResults || typeof state.learning.quizResults !== 'object' || Array.isArray(state.learning.quizResults)) {
      state.learning.quizResults = {};
    }
    if (!state.learning.validationPapers || typeof state.learning.validationPapers !== 'object' || Array.isArray(state.learning.validationPapers)) {
      state.learning.validationPapers = {};
    }
    ['pretest', 'posttest'].forEach(function (paperId) {
      const raw = state.learning.validationPapers[paperId];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        state.learning.validationPapers[paperId] = { answers: {}, startedAt: null, submittedAt: null };
      } else {
        if (!raw.answers || typeof raw.answers !== 'object' || Array.isArray(raw.answers)) raw.answers = {};
        if (typeof raw.startedAt !== 'string') raw.startedAt = null;
        if (typeof raw.submittedAt !== 'string') raw.submittedAt = null;
      }
    });
    return state.learning;
  }

  function rateLearningReview(skillId, outcome) {
    if (!LEARNING_MODEL) return;
    const learning = ensureLearningState();
    const res = LEARNING_MODEL.updateReviewRecord(learning.reviewRecords, skillId, outcome);
    if (!res.changed && !res.after) {
      toast('复习记录无效');
      return;
    }
    learning.reviewRecords = res.records;
    logEvent('learning_review_rated', {
      input: { skillId: skillId, outcome: outcome },
      output: {
        reps: res.after.reps,
        intervalDays: res.after.intervalDays,
        nextDueAt: res.after.nextDueAt,
        ease: res.after.ease,
        lapses: res.after.lapses
      }
    });
    save();
    renderActive();
    const label = outcome === 'remembered' ? '已记住，下次复习间隔 ' + res.after.intervalDays + ' 天'
      : (outcome === 'fuzzy' ? '有点模糊，明天再巩固' : '还不熟，明天再复习');
    toast(label);
  }

  function answerLearningQuiz(questionId, answerIndex) {
    if (!LEARNING_MODEL) return;
    const learning = ensureLearningState();
    const res = LEARNING_MODEL.recordQuizAnswer(learning.quizResults, questionId, answerIndex);
    if (!res.changed) {
      toast(res.graded && res.graded.error ? res.graded.error : '题目无效');
      return;
    }
    learning.quizResults = res.results;
    const graded = res.graded;
    logEvent('learning_quiz_answered', {
      input: {
        questionId: questionId,
        skillId: graded.question.skillId,
        stage: graded.question.stage,
        answerIndex: graded.answerIndex,
        selectedOption: graded.question.options[graded.answerIndex]
      },
      output: {
        correct: graded.correct,
        correctIndex: graded.correctIndex,
        attempts: res.after.attempts,
        wrongCount: res.after.wrongCount
      }
    });
    save();
    renderActive();
    toast(graded.correct ? '回答正确：' + graded.explanation : '回答错误，已加入错题回顾');
  }

  function runStageAssessment(assessment) {
    if (!LEARNING_MODEL || !assessment) return;
    const freshProfile = LEARNING_MODEL.buildLearningProfile(state);
    const fresh = freshProfile.assessments.filter(function (a) {
      return a.id === assessment.id || a.stageId === assessment.stageId;
    })[0];
    if (!fresh) return;
    lastStageAssessment = {
      assessmentId: fresh.id,
      stageId: fresh.stageId,
      title: fresh.title,
      passed: fresh.passed,
      score: fresh.score,
      doneCount: fresh.doneCount,
      totalCriteria: fresh.totalCriteria,
      missing: fresh.missing.slice()
    };
    logEvent('learning_stage_assessed', {
      input: { stageId: fresh.stageId, assessmentId: fresh.id },
      output: {
        passed: fresh.passed,
        score: fresh.score,
        doneCount: fresh.doneCount,
        totalCriteria: fresh.totalCriteria,
        missing: fresh.missing.slice()
      }
    });
    save();
    renderActive();
    toast(fresh.passed
      ? '阶段测评通过：' + fresh.title
      : '阶段测评未通过：还缺 ' + fresh.missing.length + ' 项（已列出原因）');
  }

  function openValidationPaper(paperId) {
    if (!LEARNING_MODEL || !LEARNING_MODEL.VALIDATION_PAPERS.some(function (p) { return p.id === paperId; })) return;
    activeValidationPaperId = paperId;
    renderActive();
  }

  function answerValidationPaper(paperId, questionId, answerIndex) {
    if (!LEARNING_MODEL) return;
    const learning = ensureLearningState();
    const res = LEARNING_MODEL.recordValidationPaperAnswer(learning.validationPapers[paperId], questionId, answerIndex);
    if (!res.changed) {
      if (res.error) toast(res.error);
      return;
    }
    learning.validationPapers[paperId] = res.paper;
    logEvent('learning_validation_answered', {
      input: {
        paperId: paperId,
        questionId: questionId,
        skillId: res.question.skillId,
        stage: res.question.stage,
        answerIndex: res.answerIndex,
        selectedOption: res.question.options[res.answerIndex]
      },
      output: {
        answeredCount: res.answeredCount,
        totalQuestions: res.totalQuestions
      }
    });
    save();
    renderActive();
  }

  function submitValidationPaper(paperId) {
    if (!LEARNING_MODEL) return;
    const learning = ensureLearningState();
    const res = LEARNING_MODEL.submitValidationPaper(learning.validationPapers[paperId]);
    if (!res.ok) {
      toast(res.error || '暂不能交卷');
      return;
    }
    learning.validationPapers[paperId] = res.paper;
    logEvent('learning_validation_submitted', {
      input: { paperId: paperId },
      output: {
        answered: res.result.answered,
        correct: res.result.correct,
        wrong: res.result.wrong,
        accuracyPercent: res.result.accuracyPercent,
        submittedAt: res.paper.submittedAt
      }
    });
    save();
    renderActive();
    toast('已交卷：答对 ' + res.result.correct + ' / ' + res.result.totalQuestions +
      '（' + res.result.accuracyPercent + '%）');
  }

  function exportLearningReport() {
    if (!LEARNING_MODEL || typeof LEARNING_MODEL.buildLearningReport !== 'function') {
      toast('学习报告模块未加载');
      return;
    }
    const report = LEARNING_MODEL.buildLearningReport(state, { now: Date.now() });
    const pid = state.participantId ? String(state.participantId).replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const fileName = 'learning-report-' + (pid || 'local') + '.json';
    downloadBlob(fileName, new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    logEvent('learning_report_exported', {
      input: { participantId: state.participantId || null },
      output: {
        fileName: fileName,
        eventCount: report.overview.eventCount,
        mastered: report.mastery.mastered,
        workStagesAchieved: report.workStages.filter(function (w) { return w.achieved; }).length,
        validationPretestSubmitted: !!(report.validation && report.validation.pretest && report.validation.pretest.submitted),
        validationPosttestSubmitted: !!(report.validation && report.validation.posttest && report.validation.posttest.submitted)
      }
    });
    toast('已导出学习效果报告 JSON（供复盘/用户研究，不含音频二进制）');
  }

  function renderLearningPathPanel() {
    if (!LEARNING_MODEL) return el('section', 'demo-card learning-path');
    const profile = LEARNING_MODEL.buildLearningProfile(state);
    const card = el('section', 'demo-card learning-path');
    card.setAttribute('data-mastery-percent', String(profile.summary.percent));
    const head = el('div', 'demo-section-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '系统学习 · 掌握度'));
    title.appendChild(el('h2', '', '五阶段能力路径'));
    head.appendChild(title);
    const headActions = el('div', 'learning-path-head-actions');
    headActions.appendChild(el('span', 'demo-muted', '已达标 ' + profile.summary.mastered + ' / ' + profile.summary.totalSkills +
      ' 技能 · 检查项 ' + profile.summary.completedChecks + ' / ' + profile.summary.totalChecks));
    if (LEARNING_MODEL && typeof LEARNING_MODEL.buildLearningReport === 'function') {
      const exportBtn = el('button', 'ghost small learning-report-export', '导出学习效果报告 JSON');
      exportBtn.type = 'button';
      exportBtn.title = '导出学习概览/掌握度/阶段测评/作品里程碑/测验/复习/活动指标，用于复盘或用户研究（不含音频二进制）';
      exportBtn.addEventListener('click', function () { exportLearningReport(); });
      headActions.appendChild(exportBtn);
    }
    head.appendChild(headActions);
    card.appendChild(head);
    card.appendChild(el('p', 'demo-muted', '掌握度来自真实学习证据：课程完成、8 小节工程作品与过程事件，不是自评分数。每个技能列出可核验的检查项与下一步动作。'));
    const progress = el('div', 'demo-progress learning-progress');
    const bar = el('div', 'bar');
    const fill = el('span');
    fill.style.width = profile.summary.percent + '%';
    bar.appendChild(fill);
    progress.append(bar, el('span', '', profile.summary.mastered + ' / ' + profile.summary.totalSkills + ' 技能达标'));
    card.appendChild(progress);

    if (profile.summary.allMastered) {
      card.appendChild(el('p', 'learning-all-done', '五阶段 15 项技能已全部达标：继续用 8 小节实验室做完整作品，并尝试把同一动机写成 30 秒副歌与完整歌曲。'));
    } else if (profile.nextAction) {
      const next = el('div', 'learning-next-card');
      const stageLabel = (profile.stages.filter(function (st) { return st.id === profile.nextSkill.stage; })[0] || {}).label || '';
      next.appendChild(el('h4', '', '下一步推荐：' + profile.nextSkill.title + (stageLabel ? '（' + stageLabel + '）' : '')));
      next.appendChild(el('p', '', profile.nextAction.label));
      const btn = el('button', 'primary small learning-next-action', '去完成这一步');
      btn.type = 'button';
      btn.addEventListener('click', function () { handleLearningAction(profile.nextAction, profile.nextSkill.id); });
      next.appendChild(btn);
      card.appendChild(next);
    }

    if (profile.weakSkills.length) {
      const weakBox = el('div', 'learning-weak-box');
      weakBox.appendChild(el('h4', '', '待加强（已开始但未达标）'));
      const list = el('div', 'learning-weak-list');
      profile.weakSkills.forEach(function (weak) {
        const item = el('div', 'learning-weak-item');
        item.setAttribute('data-skill-id', weak.id);
        item.appendChild(el('span', '', weak.title + ' · ' + weak.doneCount + '/' + weak.totalChecks + ' 检查项'));
        item.appendChild(el('span', 'demo-fine', '下一项：' + weak.nextCheck));
        if (weak.action) {
          const btn = el('button', 'ghost small learning-weak-action', weak.action.label || '继续练习');
          btn.type = 'button';
          btn.addEventListener('click', function () { handleLearningAction(weak.action, weak.id); });
          item.appendChild(btn);
        }
        list.appendChild(item);
      });
      weakBox.appendChild(list);
      card.appendChild(weakBox);
    }

    const reviewQueue = profile.reviewQueue || { due: [], upcoming: [], totalDue: 0, totalUpcoming: 0 };
    const reviewBox = el('div', 'learning-review-box');
    reviewBox.appendChild(el('h4', '', '今日复习队列（' + reviewQueue.totalDue + ' 项到期）'));
    if (reviewQueue.due.length) {
      const list = el('div', 'learning-review-list');
      reviewQueue.due.forEach(function (item) {
        const row = el('div', 'learning-review-item');
        row.setAttribute('data-skill-id', item.skillId);
        row.appendChild(el('span', 'learning-review-title', item.title));
        row.appendChild(el('span', 'demo-fine', item.reason));
        if (item.action) {
          const btn = el('button', 'ghost small learning-review-action', '去复习：' + (item.action.label || '继续练习'));
          btn.type = 'button';
          btn.addEventListener('click', function () { handleLearningAction(item.action, item.skillId, 'review'); });
          row.appendChild(btn);
        }
        const rateRow = el('span', 'learning-review-rate');
        [['remembered', '记住了'], ['fuzzy', '有点模糊'], ['forgot', '还不熟']].forEach(function (pair) {
          const rateBtn = el('button', 'ghost small learning-review-rate-btn', pair[1]);
          rateBtn.type = 'button';
          rateBtn.setAttribute('data-outcome', pair[0]);
          rateBtn.addEventListener('click', function () { rateLearningReview(item.skillId, pair[0]); });
          rateRow.appendChild(rateBtn);
        });
        row.appendChild(rateRow);
        list.appendChild(row);
      });
      reviewBox.appendChild(list);
    } else {
      reviewBox.appendChild(el('p', 'demo-fine', '暂无到期复习：练习中未达标的技能会立即进入，已达标技能超过 ' +
        LEARNING_MODEL.REVIEW_CONFIG.masteredIntervalDays + ' 天未练会再次提醒。'));
    }
    if (reviewQueue.upcoming.length) {
      reviewBox.appendChild(el('p', 'demo-fine', '即将到期：' + reviewQueue.upcoming.map(function (item) {
        return item.title + '（' + item.reason + '）';
      }).join('；')));
    }
    card.appendChild(reviewBox);

    const workStages = profile.workStages || [];
    if (workStages.length) {
      const workBox = el('div', 'learning-work-stages');
      workBox.appendChild(el('h4', '', '作品进阶里程碑（' + profile.summary.workStagesAchieved + ' / ' + profile.summary.workStagesTotal + '）'));
      workBox.appendChild(el('p', 'demo-fine', '从 8 小节草稿 → 30 秒副歌 → 3 分钟完整歌曲：在 8 小节实验室的“曲式规划器”里展开，套用前自动保留版本快照。'));
      const workGrid = el('div', 'learning-work-stage-grid');
      workStages.forEach(function (stage) {
        const item = el('div', 'learning-work-stage' + (stage.achieved ? ' achieved' : ''));
        item.setAttribute('data-stage-id', stage.id);
        item.setAttribute('data-achieved', String(stage.achieved));
        item.appendChild(el('h5', '', (stage.achieved ? '✓ ' : '') + stage.label));
        item.appendChild(el('p', 'demo-fine', stage.description));
        if (stage.bestProject) {
          item.appendChild(el('p', 'demo-fine', '已达成工程：' + stage.bestProject.bars + ' 小节 · ' + stage.bestProject.sections +
            ' 乐段 · 约 ' + (SONG_FORM_MODEL ? SONG_FORM_MODEL.formatDuration(stage.bestProject.durationSec) : stage.bestProject.durationSec + 's')));
        }
        if (!stage.achieved && stage.action) {
          const btn = el('button', 'ghost small learning-work-stage-action', stage.action.label || '去曲式规划器');
          btn.type = 'button';
          btn.addEventListener('click', function () { handleLearningAction(stage.action, 'work-' + stage.id, 'work-stage'); });
          item.appendChild(btn);
        }
        workGrid.appendChild(item);
      });
      workBox.appendChild(workGrid);
      card.appendChild(workBox);
    }

    const grid = el('div', 'learning-stage-grid');
    profile.stages.forEach(function (stage) {
      const stageCard = el('div', 'learning-stage-card' + (stage.achieved ? ' achieved' : ''));
      stageCard.setAttribute('data-stage', stage.id);
      const stageHead = el('div', 'learning-stage-head');
      stageHead.appendChild(el('h4', '', stage.label + (stage.achieved ? ' ✓' : '')));
      stageHead.appendChild(el('span', 'demo-muted', stage.mastered + ' / ' + stage.total));
      stageCard.appendChild(stageHead);
      stageCard.appendChild(el('p', 'demo-fine', stage.description));
      stage.skills.forEach(function (skill) {
        const det = document.createElement('details');
        det.className = 'learning-skill ' + skill.level;
        det.setAttribute('data-skill-id', skill.id);
        if (skill.id === (profile.nextSkill && profile.nextSkill.id) || skill.level === 'practicing') det.open = true;
        const sum = document.createElement('summary');
        sum.appendChild(el('span', 'learning-skill-title', skill.title));
        sum.appendChild(el('span', 'learning-skill-level', skill.levelLabel + ' · ' + skill.doneCount + '/' + skill.totalChecks));
        det.appendChild(sum);
        det.appendChild(el('p', 'demo-fine', skill.objective));
        const checks = document.createElement('ul');
        checks.className = 'learning-checks';
        skill.checks.forEach(function (check) {
          checks.appendChild(el('li', check.done ? 'done' : 'pending', (check.done ? '✓ ' : '○ ') + check.label));
        });
        det.appendChild(checks);
        if (LEARNING_MODEL.getSkillProtocol) {
          const proto = LEARNING_MODEL.getSkillProtocol(skill.id);
          if (proto) {
            const pDet = document.createElement('details');
            pDet.className = 'learning-protocol-details';
            const pSum = document.createElement('summary');
            pSum.textContent = '四步练习法：听 → 模仿 → 创作 → 达标';
            pDet.appendChild(pSum);
            const pOl = document.createElement('ol');
            pOl.className = 'learning-protocol-steps';
            proto.phases.forEach(function (phase) {
              pOl.appendChild(el('li', '', phase.label + '（' + phase.title + '）：' + phase.text));
            });
            pDet.appendChild(pOl);
            det.appendChild(pDet);
          }
        }
        if (skill.nextAction) {
          const btn = el('button', 'ghost small learning-skill-action', skill.nextAction.label || '继续练习');
          btn.type = 'button';
          btn.addEventListener('click', function () { handleLearningAction(skill.nextAction, skill.id); });
          det.appendChild(btn);
        }
        stageCard.appendChild(det);
      });
      grid.appendChild(stageCard);
    });
    card.appendChild(grid);

    const assessments = profile.assessments || [];
    if (assessments.length) {
      const assessBox = el('div', 'learning-assessments');
      assessBox.appendChild(el('h4', '', '阶段通关测评（点击运行，给出通过/未通过原因）'));
      assessBox.appendChild(el('p', 'demo-fine', '每个阶段用小综合任务检查真实证据；通过表示这一阶段能力达标，可继续下一阶段（不强制锁死课程）。已通过 ' +
        profile.summary.assessmentsPassed + ' / ' + profile.summary.assessmentsTotal + ' 个阶段测评。'));
      const assessGrid = el('div', 'learning-assessment-grid');
      assessments.forEach(function (assessment) {
        const box = el('div', 'learning-assessment-card' + (assessment.passed ? ' passed' : ''));
        box.setAttribute('data-stage', assessment.stageId);
        box.setAttribute('data-analysis-id', assessment.id);
        box.setAttribute('data-passed', String(assessment.passed));
        box.appendChild(el('h5', '', assessment.title));
        box.appendChild(el('p', 'demo-fine', assessment.objective));
        box.appendChild(el('p', 'learning-assessment-progress', '达标项 ' + assessment.doneCount + ' / ' + assessment.totalCriteria +
          ' · ' + assessment.score + '% · ' + (assessment.passed ? '已通过' : '未通过')));
        if (assessment.missing.length) {
          const ul = document.createElement('ul');
          ul.className = 'learning-assessment-missing';
          assessment.missing.slice(0, 4).forEach(function (line) { ul.appendChild(el('li', '', line)); });
          box.appendChild(ul);
        }
        const runBtn = el('button', (assessment.passed ? 'ghost small learning-assessment-btn' : 'primary small learning-assessment-btn'),
          assessment.passed ? '重新测评' : '运行阶段测评');
        runBtn.type = 'button';
        runBtn.addEventListener('click', function () { runStageAssessment(assessment); });
        box.appendChild(runBtn);
        if (lastStageAssessment && lastStageAssessment.assessmentId === assessment.id) {
          const resultLine = lastStageAssessment.passed
            ? '本次测评通过：' + lastStageAssessment.doneCount + '/' + lastStageAssessment.totalCriteria + ' 项达标。'
            : '本次测评未通过：缺少 ' + lastStageAssessment.missing.slice(0, 3).join('；');
          box.appendChild(el('p', 'learning-assessment-result ' + (lastStageAssessment.passed ? 'passed' : 'failed'), resultLine));
        }
        if (!assessment.passed && assessment.nextAction) {
          const nextBtn = el('button', 'ghost small learning-assessment-next', '去补第一项：' + (assessment.nextAction.label || '继续练习'));
          nextBtn.type = 'button';
          nextBtn.addEventListener('click', function () {
            handleLearningAction(assessment.nextAction, assessment.nextAction.skillId, 'assessment');
          });
          box.appendChild(nextBtn);
        }
        assessGrid.appendChild(box);
      });
      assessBox.appendChild(assessGrid);
      card.appendChild(assessBox);
    }

    const learningState = ensureLearningState();
    const quizSet = LEARNING_MODEL.buildQuizSet ? LEARNING_MODEL.buildQuizSet(state, { profile: profile }) : [];
    if (quizSet.length) {
      const quizSummary = LEARNING_MODEL.summarizeQuizResults ? LEARNING_MODEL.summarizeQuizResults(learningState.quizResults) : { answered: 0, wrong: 0, totalQuestions: 0 };
      const quizBox = el('div', 'learning-quiz');
      quizBox.appendChild(el('h4', '', '随堂测验与错题回顾（已完成 ' + quizSummary.answered + ' / ' + quizSummary.totalQuestions +
        ' · 错题 ' + quizSummary.wrong + '）'));
      quizBox.appendChild(el('p', 'demo-fine', '每组 5 题覆盖五个阶段；答错的题会优先进入下一组测验，答对后从错题回顾移除。'));
      const quizList = el('div', 'learning-quiz-list');
      quizSet.forEach(function (question) {
        const item = el('div', 'learning-quiz-item');
        item.setAttribute('data-question-id', question.id);
        item.setAttribute('data-stage', question.stage);
        item.appendChild(el('p', 'learning-quiz-prompt', question.question));
        const optionRow = el('div', 'learning-quiz-options');
        const lastResult = question.lastResult;
        question.options.forEach(function (optionText, index) {
          const btn = el('button', 'learning-quiz-option' +
            (lastResult && lastResult.lastAnswerIndex === index ? (lastResult.lastCorrect ? ' selected correct' : ' selected wrong') : ''),
            String.fromCharCode(65 + index) + '. ' + optionText);
          btn.type = 'button';
          btn.setAttribute('data-index', String(index));
          btn.addEventListener('click', function () { answerLearningQuiz(question.id, index); });
          optionRow.appendChild(btn);
        });
        item.appendChild(optionRow);
        if (lastResult) {
          const graded = LEARNING_MODEL.gradeQuizAnswer(question.id, lastResult.lastAnswerIndex);
          const resultText = lastResult.lastCorrect
            ? '✓ 回答正确：' + graded.explanation
            : '✗ 回答错误，正确答案：' + (graded.question ? graded.question.options[graded.correctIndex] : '') + '。' + graded.explanation;
          item.appendChild(el('p', 'learning-quiz-result ' + (lastResult.lastCorrect ? 'correct' : 'wrong'), resultText));
        }
        quizList.appendChild(item);
      });
      quizBox.appendChild(quizList);
      card.appendChild(quizBox);
    }

    if (LEARNING_MODEL.buildValidationPaper && LEARNING_MODEL.summarizeValidationPapers) {
      const validationSummary = LEARNING_MODEL.summarizeValidationPapers(learningState.validationPapers);
      const canReview = !!(validationSummary.comparison && validationSummary.comparison.available);
      const validationBox = el('div', 'learning-validation');
      validationBox.appendChild(el('h4', '', '前测 / 后测独立卷（固定 30 题）'));
      validationBox.appendChild(el('p', 'demo-fine',
        '前测与后测使用同一套固定 30 题概念卷，答案与交卷时间独立于随堂测验保存；每卷需答完 30 题后交卷，交卷后锁定。' +
        '为避免前后测互相影响，逐题答案与解析在前测、后测都交卷后统一显示。'));
      LEARNING_MODEL.VALIDATION_PAPERS.forEach(function (def) {
        const paper = LEARNING_MODEL.buildValidationPaper(def.id, learningState.validationPapers[def.id]);
        const summary = validationSummary[def.id];
        const paperCard = el('div', 'learning-validation-paper' +
          (activeValidationPaperId === def.id ? ' active' : '') + (summary.submitted ? ' submitted' : ''));
        paperCard.setAttribute('data-paper-id', def.id);
        paperCard.setAttribute('data-submitted', String(summary.submitted));
        paperCard.setAttribute('data-answered', String(summary.answered));
        const head = el('div', 'learning-validation-head');
        head.appendChild(el('strong', '', def.label + ' · ' + (summary.submitted ? '已交卷' : (summary.answered ? '进行中' : '未开始'))));
        head.appendChild(el('span', 'demo-fine', '已答 ' + summary.answered + ' / ' + summary.totalQuestions +
          (summary.submitted ? ' · 答对 ' + summary.correct + '（' + summary.accuracyPercent + '%）' : '')));
        paperCard.appendChild(head);
        paperCard.appendChild(el('p', 'demo-fine', def.description));
        if (activeValidationPaperId !== def.id) {
          const openBtn = el('button', 'ghost small learning-validation-open',
            summary.submitted ? '查看' + def.label : (summary.answered ? '继续' + def.label : '开始' + def.label));
          openBtn.type = 'button';
          openBtn.addEventListener('click', function () { openValidationPaper(def.id); });
          paperCard.appendChild(openBtn);
          validationBox.appendChild(paperCard);
          return;
        }
        if (summary.submitted) {
          const stageLine = LEARNING_MODEL.STAGES.map(function (stage) {
            const st = summary.byStage[stage.id] || { answered: 0, correct: 0, accuracyPercent: 0 };
            return stage.label + ' ' + st.correct + '/' + st.answered + '（' + st.accuracyPercent + '%）';
          }).join(' · ');
          paperCard.appendChild(el('p', 'learning-validation-score', '得分：答对 ' + summary.correct + ' / ' + summary.totalQuestions +
            '（' + summary.accuracyPercent + '%） · 交卷时间 ' + String(summary.submittedAt || '').slice(0, 10)));
          paperCard.appendChild(el('p', 'demo-fine learning-validation-stages', stageLine));
          if (!canReview) {
            paperCard.appendChild(el('p', 'learning-validation-review-locked',
              '已锁定答案。为避免影响后测，逐题答案与解析将在后测交卷后统一显示。'));
          }
        } else {
          const submitBtn = el('button', 'primary small learning-validation-submit',
            '交卷（已答 ' + summary.answered + '/' + summary.totalQuestions + '）');
          submitBtn.type = 'button';
          submitBtn.disabled = summary.answered < summary.totalQuestions;
          submitBtn.title = summary.answered < summary.totalQuestions ? '答完 30 题后才能交卷' : '交卷后答案锁定，不能修改';
          submitBtn.addEventListener('click', function () { submitValidationPaper(def.id); });
          paperCard.appendChild(submitBtn);
        }
        const list = el('div', 'learning-validation-list');
        paper.questions.forEach(function (question, index) {
          const item = el('div', 'learning-validation-item');
          item.setAttribute('data-question-id', question.id);
          item.setAttribute('data-stage', question.stage);
          item.appendChild(el('p', 'learning-validation-prompt', (index + 1) + '. ' + question.question));
          const selectedIndex = paper.answers[question.id];
          const graded = summary.submitted && canReview ? LEARNING_MODEL.gradeQuizAnswer(question.id, selectedIndex) : null;
          const optionRow = el('div', 'learning-validation-options');
          question.options.forEach(function (optionText, optIndex) {
            let cls = 'learning-validation-option';
            if (selectedIndex === optIndex) {
              cls += ' selected';
              if (graded) cls += graded.correct ? ' correct' : ' wrong';
            }
            const btn = el('button', cls, String.fromCharCode(65 + optIndex) + '. ' + optionText);
            btn.type = 'button';
            btn.setAttribute('data-index', String(optIndex));
            btn.disabled = summary.submitted;
            btn.addEventListener('click', function () { answerValidationPaper(def.id, question.id, optIndex); });
            optionRow.appendChild(btn);
          });
          item.appendChild(optionRow);
          if (graded) {
            const resultText = graded.correct
              ? '✓ 回答正确：' + graded.explanation
              : '✗ 回答错误，正确答案：' + (graded.question ? graded.question.options[graded.correctIndex] : '') + '。' + graded.explanation;
            item.appendChild(el('p', 'learning-validation-result ' + (graded.correct ? 'correct' : 'wrong'), resultText));
          }
          list.appendChild(item);
        });
        paperCard.appendChild(list);
        validationBox.appendChild(paperCard);
      });
      if (validationSummary.comparison && validationSummary.comparison.available) {
        const comp = validationSummary.comparison;
        const deltaText = (comp.accuracyDeltaPercent >= 0 ? '+' : '') + comp.accuracyDeltaPercent + ' 个百分点';
        validationBox.appendChild(el('p', 'learning-validation-comparison',
          '前后测对比：前测 ' + comp.pretestAccuracyPercent + '% → 后测 ' + comp.posttestAccuracyPercent + '%（' + deltaText + '）'));
      }
      card.appendChild(validationBox);
    }
    return card;
  }

  function renderCenter() {
    const root = els.views.center;
    clear(root);

    const hero = el('section', 'demo-hero');
    const copy = el('div');
    copy.appendChild(el('span', 'eyebrow', '音乐灵感捕获器 · 多邻国式闯关学习'));
    copy.appendChild(el('h1', '', '抓住灵感，像闯关一样学创作。'));
    copy.appendChild(el('p', '', '先捕获一句话、画面、哼唱或一段参考音频；再用 5–10 分钟小步关卡，在 8 小节实验室里从词曲 → 编曲 → 录音 → 混音 → 母带，一步步做出自己的作品。'));
    const actions = el('div', 'demo-actions');
    const plan = el('button', 'primary', '① 捕获灵感 / 生成学习路线');
    plan.type = 'button';
    plan.addEventListener('click', function () { openPlannerStart(); });
    const start = el('button', 'ghost', '② 直接走系统路线');
    start.type = 'button';
    start.addEventListener('click', function () {
      openSystemLesson(SYSTEM_IDS[0]);
    });
    actions.append(plan, start);
    if (state.activeLessonId) {
      const resume = el('button', 'ghost', '继续上次：' + (activeLesson() ? activeLesson().title : state.activeLessonId));
      resume.type = 'button';
      resume.addEventListener('click', function () {
        if (state.activeRouteId) showView('learn');
        else showView('personal');
      });
      actions.appendChild(resume);
    }
    copy.appendChild(actions);
    copy.appendChild(el('p', 'demo-fine', 'AI 只做分析、路线与反馈，不生成音频；所有音乐决定由你来做。'));

    const art = el('div', 'demo-hero-art');
    [
      ['感受', '孤独 / 想说的话 / 一个画面'],
      ['技法', '留白、下行旋律、低频脉冲……'],
      ['片段', '听一段免费示例，标注用了什么'],
      ['练习', '自己动手，AI 只给反馈']
    ].forEach(function (item) {
      const line = el('div', 'art-line');
      line.appendChild(el('div', 'art-dot'));
      line.appendChild(el('b', '', item[0]));
      line.appendChild(el('span', '', item[1]));
      art.appendChild(line);
    });
    hero.append(copy, art);
    root.appendChild(hero);

    // v1.0 新手 4 步路径：让“从哪里开始、下一步去哪”一眼可见
    const starter = el('section', 'demo-card starter-guide');
    starter.appendChild(el('div', 'demo-section-head'));
    const starterTitle = starter.querySelector('.demo-section-head');
    const starterTitleText = el('div');
    starterTitleText.appendChild(el('span', 'eyebrow', '第一次用？按这 4 步走'));
    starterTitleText.appendChild(el('h2', '', '从这里开始，不需要先懂乐理'));
    starterTitle.appendChild(starterTitleText);
    starter.appendChild(el('p', 'demo-muted', '平台 = 音乐灵感捕获器 + 像多邻国的闯关学习平台；8 小节实验室是核心练习场。每课只改一个变量，循环试听 + 版本对比。'));
    const starterGrid = el('div', 'starter-steps');
    [
      {
        n: '1', title: '捕获灵感', desc: '写一句话/一个画面，或上传音频、载入示例音频、选真实歌曲案例；AI 只给候选与方向。',
        btn: '① 去捕获灵感', run: function () { openPlannerStart(); }
      },
      {
        n: '2', title: '生成学习路线', desc: '选一个入口 → 写清楚想表达什么 → 分析意图 → 生成学习路线（也可以直接走系统路线）。',
        btn: '② 打开 AI 路线规划', run: function () { openPlannerStart(); }
      },
      {
        n: '3', title: '进入 8 小节实验室', desc: '每课 5–10 分钟：听示例 → 在工程里动手（词曲/编曲/录音音频轨/混音/母带从上到下）→ 完成本课。',
        btn: '③ 开始第一课', run: function () { openSystemLesson(SYSTEM_IDS[0]); }
      },
      {
        n: '4', title: '试听、检查、导出', desc: '播放/循环试听 → 检查工程/词曲/混音诊断/响度 → 保存版本对比 → 导出 MIDI/JSON/WAV/分轨/DAW 交接包。',
        btn: '④ 我的进度与导出', run: function () { showView('personal'); }
      }
    ].forEach(function (step) {
      const card = el('div', 'starter-step');
      card.appendChild(el('span', 'starter-num', step.n));
      card.appendChild(el('h4', '', step.title));
      card.appendChild(el('p', '', step.desc));
      const btn = el('button', 'ghost small', step.btn);
      btn.type = 'button';
      btn.addEventListener('click', step.run);
      card.appendChild(btn);
      starterGrid.appendChild(card);
    });
    starter.appendChild(starterGrid);
    root.appendChild(starter);
    if (LEARNING_MODEL) root.appendChild(renderLearningPathPanel());

    const system = el('section', 'demo-card');
    const systemHead = el('div', 'demo-section-head');
    const systemTitle = el('div');
    systemTitle.appendChild(el('span', 'eyebrow', '系统学习'));
    systemTitle.appendChild(el('h2', '', '零基础系统路线'));
    systemHead.appendChild(systemTitle);
    systemHead.appendChild(el('span', 'demo-muted', SYSTEM_LESSONS.length + ' 节 · 约 ' + SYSTEM_MINUTES + ' 分钟'));
    system.appendChild(systemHead);
    system.appendChild(el('p', 'demo-muted', '不依赖 AI 规划，按固定顺序走完基础能力。想按自己的表达目标走，再用 AI 路线规划。'));

    const list = el('div', 'demo-system');
    SYSTEM_LESSONS.forEach(function (lesson) {
      const done = state.system.completed.indexOf(lesson.id) !== -1;
      const active = state.system.active === lesson.id;
      const item = el('button', 'demo-system-item' + (done ? ' done' : '') + (active ? ' active' : ''));
      item.type = 'button';
      item.appendChild(el('span', 'order', '第 ' + lesson.order + ' 课'));
      item.appendChild(el('h4', '', lesson.title));
      item.appendChild(el('span', '', lesson.duration + (done ? ' · 已完成' : active ? ' · 学习中' : '')));
      item.addEventListener('click', function () { openSystemLesson(lesson.id); });
      list.appendChild(item);
    });
    system.appendChild(list);

    const progress = el('div', 'demo-progress');
    const bar = el('div', 'bar');
    const fill = el('span');
    fill.style.width = Math.round((state.system.completed.length / SYSTEM_LESSONS.length) * 100) + '%';
    bar.appendChild(fill);
    progress.append(bar, el('span', '', state.system.completed.length + ' / ' + SYSTEM_LESSONS.length));
    system.appendChild(progress);
    root.appendChild(system);

    // 探索与即兴（4EX：Exploration / Improvisation）
    const exploreCard = el('section', 'demo-card explore-card');
    const exploreHead = el('div', 'demo-section-head');
    const exploreTitle = el('div');
    exploreTitle.appendChild(el('span', 'eyebrow', '探索与即兴 · 4EX'));
    exploreTitle.appendChild(el('h2', '', '先玩一下，不要求好听'));
    exploreHead.appendChild(exploreTitle);
    exploreHead.appendChild(el('span', 'demo-muted', '不评分 · 不打断'));
    exploreCard.appendChild(exploreHead);
    exploreCard.appendChild(el('p', 'demo-muted', '点几个音听听看，或者把当前动机连续改 3 个变体。探索和即兴是创作的起点，不需要先懂乐理。'));

    const pad = el('div', 'explore-pad');
    const exploreNotes = [
      { name: 'C4', midi: 60 }, { name: 'D4', midi: 62 }, { name: 'E4', midi: 64 }, { name: 'G4', midi: 67 },
      { name: 'A4', midi: 69 }, { name: 'C5', midi: 72 }, { name: 'D5', midi: 74 }, { name: 'E5', midi: 76 }
    ];
    const exploreStatus = el('p', 'demo-fine', '');
    function updateExploreStatus() {
      const notes = state.exploration.notes || [];
      exploreStatus.textContent = notes.length
        ? '已探索 ' + notes.length + ' 个音：' + notes.slice(-10).map(function (n) { return n.name; }).join(' · ')
        : '还没有点音。随便点，不需要好听。';
    }
    exploreNotes.forEach(function (note) {
      const btn = el('button', 'explore-pad-btn', note.name);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        audio.playNote(note.midi, { duration: 0.45 });
        if (!state.exploration || !Array.isArray(state.exploration.notes)) state.exploration = { notes: [] };
        state.exploration.notes.push({ name: note.name, midi: note.midi, ts: new Date().toISOString() });
        if (state.exploration.notes.length > 24) state.exploration.notes = state.exploration.notes.slice(-24);
        logEvent('exploration_note', {
          input: { midi: note.midi, name: note.name },
          output: { total: state.exploration.notes.length, sequence: state.exploration.notes.map(function (n) { return n.name; }) }
        });
        updateExploreStatus();
      });
      pad.appendChild(btn);
    });
    exploreCard.appendChild(pad);
    exploreCard.appendChild(exploreStatus);
    updateExploreStatus();

    const exploreActions = el('div', 'practice-actions');
    const exploreClear = el('button', 'ghost small', '清空探索');
    exploreClear.type = 'button';
    exploreClear.addEventListener('click', function () {
      state.exploration = { notes: [] };
      save();
      updateExploreStatus();
    });
    const exploreToProject = el('button', 'primary small', '把探索音写进工程第 1 小节');
    exploreToProject.type = 'button';
    exploreToProject.addEventListener('click', function () {
      const notes = (state.exploration && state.exploration.notes) || [];
      if (!notes.length) {
        toast('先点几个音，再去工程里听');
        return;
      }
      const taken = notes.slice(-8);
      const project = getProject();
      project.tracks.melody = taken.map(function (note, index) {
        return { bar: 0, step: index, pitch: note.midi };
      });
      project.updatedAt = new Date().toISOString();
      logEvent('exploration_imported', {
        input: { notes: taken.map(function (n) { return { name: n.name, midi: n.midi }; }) },
        output: { projectId: project.id, melody: project.tracks.melody.slice() }
      });
      save();
      openSystemLesson(SYSTEM_IDS[0]);
      toast('已把 ' + taken.length + ' 个探索音放进工程第 1 小节');
    });
    const improv = el('button', 'ghost small', '开始即兴：做 3 个变体');
    improv.type = 'button';
    improv.addEventListener('click', function () {
      logEvent('improv_started', {
        input: { source: 'center_improv_prompt' },
        output: { openedLessonId: SYSTEM_IDS[0], hint: '同一动机连续改 3 个变体' }
      });
      openSystemLesson(SYSTEM_IDS[0]);
      toast('提示：在工程里把当前动机连续改 3 个版本（原样 / 换一个音 / 改节奏），每次保存版本');
    });
    exploreActions.append(exploreToProject, improv, exploreClear);
    exploreCard.appendChild(exploreActions);
    root.appendChild(exploreCard);

    // 自建教学片段库（Layer A 原子 / Layer B 可循环动机）
    if (TEACHING_ASSETS && Array.isArray(TEACHING_ASSETS.assets) && TEACHING_ASSETS.assets.length) {
      const libCard = el('section', 'demo-card asset-library-card');
      const libHead = el('div', 'demo-section-head');
      const libTitle = el('div');
      libTitle.appendChild(el('span', 'eyebrow', '教学片段库 · 自建合成'));
      libTitle.appendChild(el('h2', '', '清晰、可循环、版权可控的聆听素材'));
      libHead.appendChild(libTitle);
      const libActions = el('div', 'asset-lib-actions');
      libActions.appendChild(el('span', 'demo-muted', TEACHING_ASSETS.assets.length + ' 个 · WAV + MIDI'));
      const stopAsset = el('button', 'ghost small', '停止播放');
      stopAsset.type = 'button';
      stopAsset.addEventListener('click', stopAssetClip);
      libActions.appendChild(stopAsset);
      libHead.appendChild(libActions);
      libCard.appendChild(libHead);
      libCard.appendChild(el('p', 'demo-muted', '全部为程序合成的原创教学片段（original-synthetic-cc0），不含第三方录音；每个片段带音高/节拍/调性/循环点元数据。'));

      function renderAssetGroup(layer, heading) {
        const list = ASSET_CATALOG.groupByLayer(TEACHING_ASSETS)[layer] || [];
        if (!list.length) return null;
        const grid = el('div', 'asset-grid');
        list.forEach(function (asset) {
          const item = el('div', 'asset-card');
          item.appendChild(el('h4', '', asset.title));
          item.appendChild(el('p', 'asset-meta', ASSET_CATALOG.assetMetaLine(asset)));
          item.appendChild(el('p', 'demo-fine', asset.description || ''));
          const play = el('button', 'ghost small', '播放');
          play.type = 'button';
          play.addEventListener('click', function () { playAssetClip(asset); });
          item.appendChild(play);
          grid.appendChild(item);
        });
        const wrap = el('div', 'asset-group');
        wrap.appendChild(el('h3', '', heading + '（' + list.length + '）'));
        wrap.appendChild(grid);
        return wrap;
      }

      const bGroup = renderAssetGroup('B', 'Layer B · 4–8 小节可循环动机 / 乐句');
      if (bGroup) libCard.appendChild(bGroup);
      const aGroup = renderAssetGroup('A', 'Layer A · 教学原子片段（单音 / 音程 / 音阶 / 分解 / 节奏）');
      if (aGroup) {
        const details = document.createElement('details');
        details.className = 'asset-details';
        const summary = document.createElement('summary');
        summary.textContent = '展开 Layer A 教学原子片段（' + ASSET_CATALOG.layerCount(TEACHING_ASSETS, 'A') + ' 个）';
        details.appendChild(summary);
        details.appendChild(aGroup);
        libCard.appendChild(details);
      }
      root.appendChild(libCard);
    }

    const curriculum = el('section', 'demo-card');
    const curriculumHead = el('div', 'demo-section-head');
    const curriculumTitle = el('div');
    curriculumTitle.appendChild(el('span', 'eyebrow', '完整课程'));
    curriculumTitle.appendChild(el('h2', '', '全部创作阶段'));
    curriculumHead.appendChild(curriculumTitle);
    curriculumHead.appendChild(el('span', 'demo-muted', CURRICULUM.length + ' 个阶段 · ' + TOTAL_LESSONS + ' 节课'));
    curriculum.appendChild(curriculumHead);

    CURRICULUM.forEach(function (stage, index) {
      const block = el('div', 'demo-stage');
      const head = el('div', 'demo-stage-head');
      head.appendChild(el('div', 'demo-stage-index', String(index + 1)));
      const text = el('div');
      text.appendChild(el('h3', '', stage.title));
      text.appendChild(el('p', '', stage.subtitle));
      head.appendChild(text);
      if (stage.advanced) head.appendChild(el('span', 'demo-badge advanced', '进阶'));
      block.appendChild(head);

      const lessons = el('div', 'demo-lessons');
      stage.lessons.forEach(function (lesson) {
        const isSystem = SYSTEM_IDS.indexOf(lesson.id) !== -1;
        const card = el('div', 'demo-lesson' + (isSystem ? ' clickable' : ''));
        card.appendChild(el('h4', '', lesson.title));
        card.appendChild(el('span', '', lesson.duration));
        card.appendChild(el('p', '', lesson.outcome));
        if (isSystem) {
          card.appendChild(el('span', 'demo-badge system', '系统'));
          card.addEventListener('click', function () { openSystemLesson(lesson.id); });
        } else if (stage.advanced) {
          card.appendChild(el('span', 'demo-badge advanced', '进阶'));
          card.addEventListener('click', function () {
            toast('进阶课在 Demo 里先展示地图；正式版按风格/目标开放。');
          });
        } else {
          card.addEventListener('click', function () {
            toast('先用系统路线或 AI 路线规划；完整课程后续开放。');
          });
        }
        lessons.appendChild(card);
      });
      block.appendChild(lessons);
      curriculum.appendChild(block);
    });
    root.appendChild(curriculum);
  }

  function openSystemLesson(lessonId) {
    state.activeRouteId = null;
    state.activeLessonId = lessonId;
    state.system.active = lessonId;
    const lesson = SYSTEM_LESSONS.filter(function (l) { return l.id === lessonId; })[0] || SYSTEM_LESSONS[0];
    state.practice = freshPractice(lesson);
    showView('learn');
  }

  // ============================================================
  // AI 路线规划
  // ============================================================

  function renderPlanner() {
    const root = els.views.planner;
    clear(root);
    const p = state.planner;
    if (!p.step) p.step = 1;

    const shell = el('div', 'planner-shell');
    const head = el('div', 'demo-section-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '① 灵感捕获 → ② 学习路线'));
    title.appendChild(el('h2', '', '从你想表达的东西出发'));
    title.appendChild(el('p', 'demo-muted', '在这里捕获一次灵感并生成路线；下一步会进入 8 小节实验室。AI 只给候选与路线，不生成音频。'));
    head.appendChild(title);
    const headActions = el('div', 'planner-head-actions');
    if (p.step > 1) {
      const restart = el('button', 'ghost small', '重新选择灵感入口');
      restart.type = 'button';
      restart.addEventListener('click', function () {
        p.step = 1;
        renderActive();
        save();
      });
      headActions.appendChild(restart);
    }
    const back = el('button', 'ghost small', '回学习中心');
    back.type = 'button';
    back.addEventListener('click', function () { showView('center'); });
    headActions.appendChild(back);
    headActions.appendChild(el('span', 'llm-status ' + (llmStatus.available ? 'llm-on' : 'llm-off'), llmStatusText()));
    head.appendChild(headActions);
    shell.appendChild(head);

    const steps = el('div', 'planner-steps');
    ['1 选择输入', '2 说清楚', '3 AI 分析', '4 学习路线'].forEach(function (label, index) {
      steps.appendChild(el('span', 'planner-step' + (p.step === index + 1 ? ' active' : ''), label));
    });
    shell.appendChild(steps);

    if (p.step === 1) renderPlannerMode(shell);
    else if (p.step === 2) renderPlannerForm(shell);
    else if (p.step === 3) renderPlannerAnalysis(shell);
    else renderPlannerRoute(shell);

    root.appendChild(shell);
  }

  function renderPlannerMode(shell) {
    const p = state.planner;
    const card = el('div', 'demo-card');
    card.appendChild(el('p', 'demo-muted', '第 1 步：选一个灵感入口（三个都可以，点完在下一步写一句话）→ 分析意图 → 生成学习路线 → 进入 8 小节实验室。'));
    const quickRow = el('div', 'planner-quick');
    const quickSample = el('button', 'ghost small', '没灵感？用示例音频体验');
    quickSample.type = 'button';
    quickSample.addEventListener('click', function () {
      p.mode = 'express';
      p.step = 2;
      renderActive();
      loadSampleAudio();
    });
    const quickCase = el('span', 'demo-fine', '或者直接点下方任意一个真实歌曲/平台学习案例。');
    quickRow.append(quickSample, quickCase);
    card.appendChild(quickRow);
    const grid = el('div', 'mode-grid');
    [
      { id: 'make', icon: '♪', title: '我想做一种音乐', desc: '描述你想要的音乐：氛围、场景、感觉。' },
      { id: 'express', icon: '…', title: '我想表达一件事', desc: '一句想说的话、一个故事、一种情绪。' },
      { id: 'inspiration', icon: '✦', title: '我有一个灵感', desc: '一个画面、一段参考曲、一段录音。' }
    ].forEach(function (mode) {
      const button = el('button', 'mode-card' + (p.mode === mode.id ? ' selected' : ''));
      button.type = 'button';
      button.appendChild(el('div', 'mode-icon', mode.icon));
      button.appendChild(el('h3', '', mode.title));
      button.appendChild(el('p', '', mode.desc));
      button.addEventListener('click', function () {
        p.mode = mode.id;
        p.routeSource = 'text';
        p.caseId = '';
        p.step = 2;
        renderActive();
        save();
      });
      grid.appendChild(button);
    });
    card.appendChild(grid);

    // 真实歌曲案例库（只含文字拆解 + 平台映射，不内置原曲音频）
    const cases = window.SONG_CASES || [];
    if (cases.length) {
      const library = el('div', 'case-library');
      library.appendChild(el('h3', '', '歌曲 / 平台学习案例'));
      library.appendChild(el('p', 'demo-muted', '真实歌曲拆解（B 站公开讲解整理）与平台原创合成学习案例（非真实歌曲）；均只含文字拆解与映射，不内置原曲音频。'));
      const caseGrid = el('div', 'case-grid');
      cases.forEach(function (caseData) {
        const item = el('div', 'case-card');
        item.appendChild(el('span', 'eyebrow', caseData.source));
        item.appendChild(el('h4', '', caseData.title));
        item.appendChild(el('p', 'case-expression', caseData.expression));
        const techRow = el('div', 'keyword-row');
        caseData.techniques.slice(0, 4).forEach(function (tid) {
          const tech = DEMO.TECHNIQUES[tid];
          techRow.appendChild(el('span', 'keyword', tech ? tech.name : tid));
        });
        if (caseData.techniques.length > 4) techRow.appendChild(el('span', 'keyword', '+' + (caseData.techniques.length - 4)));
        item.appendChild(techRow);
        item.appendChild(el('p', 'demo-fine', '8 小节练习：' + caseData.practiceGoal));
        const useBtn = el('button', 'primary small', '用这个案例试一下');
        useBtn.type = 'button';
        useBtn.addEventListener('click', function () { applySongCase(caseData); });
        item.appendChild(useBtn);
        caseGrid.appendChild(item);
      });
      library.appendChild(caseGrid);
      card.appendChild(library);
    }
    shell.appendChild(card);
  }

  function findSongCase(caseId) {
    return PLANNER_MODEL.findCase(window.SONG_CASES || [], caseId);
  }

  function buildCaseRoute(caseData, selectedIntents) {
    return DEMO.buildRoute(PLANNER_MODEL.buildCaseRouteInput(state.planner, caseData, selectedIntents));
  }

  function applySongCase(caseData) {
    const p = state.planner;
    p.mode = 'case';
    p.routeSource = 'case';
    p.caseId = caseData.id;
    p.text = caseData.inputText;
    p.level = p.level || '完全零基础';
    p.target = '8 小节草稿';
    p.selectedIntents = caseData.intents.slice();
    p.route = buildCaseRoute(caseData, p.selectedIntents);
    p.route.progress = { completed: [], active: null };
    p.step = 3;
    audio.stop();
    audio.stopMetronome();
    logEvent('case_opened', {
      input: { caseId: caseData.id, title: caseData.title, source: caseData.source, inputText: caseData.inputText },
      output: { routeId: p.route.id, modeLabel: p.route.modeLabel, lessons: p.route.lessons.map(function (l) { return l.id; }) }
    });
    renderActive();
    save();
    toast('已载入真实歌曲案例：' + caseData.title);
  }

  // ============================================================
  // 真实音频分析（浏览器本地解码 + DSP 启发式，不上传服务器）
  // ============================================================

  function decodeAudioBlob(blob) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return Promise.reject(new Error('当前浏览器不支持 Web Audio 解码'));
    if (!window.AudioAnalysis) return Promise.reject(new Error('音频分析模块未加载'));
    return blob.arrayBuffer().then(function (arrayBuffer) {
      const ctx = new AudioCtx();
      const closeCtx = function () { try { ctx.close(); } catch (e) {} };
      return new Promise(function (resolve, reject) {
        let settled = false;
        const ok = function (buffer) { if (settled) return; settled = true; closeCtx(); resolve(buffer); };
        const fail = function (err) { if (settled) return; settled = true; closeCtx(); reject(err || new Error('音频解码失败')); };
        try {
          const maybe = ctx.decodeAudioData(arrayBuffer, ok, fail);
          if (maybe && typeof maybe.then === 'function') maybe.then(ok, fail);
        } catch (err) { fail(err); }
      });
    }).then(function (buffer) {
      // 多声道混合成单声道，做只读特征提取
      const channels = buffer.numberOfChannels;
      const length = buffer.length;
      const mono = new Float32Array(length);
      for (let ch = 0; ch < channels; ch += 1) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
      }
      const analysis = window.AudioAnalysis.analyzePcm(mono, buffer.sampleRate, { maxDurationSec: 60 });
      // 实验性单音扒谱：和主分析共用同一段单声道 PCM
      try {
        analysis.melody = window.AudioAnalysis.extractMelody(mono, buffer.sampleRate, { maxDurationSec: 60 });
      } catch (err) {
        analysis.melody = null;
      }
      return analysis;
    });
  }

  function startAudioAnalysis(blob, options) {
    const opts = options || {};
    if (!opts.platformSample && !ensureAudioRightsConsent('planner_analysis')) return;
    const p = state.planner;
    const jobId = ++audioJobId;
    stopGuidedBarAudio();
    p.audioAnalyzing = true;
    p.audioModelAnalyzing = false;
    p.audioError = '';
    p.audioAnalysis = null;
    p.transcriptionDraft = null;
    p.transcriptionTempoOverride = null;
    p.audioSelectedIntents = [];
    p.routeSource = 'text';
    logEvent('analysis_started', {
      input: {
        fileName: p.fileName || p.recordingName || '',
        sizeBytes: blob && blob.size ? blob.size : null,
        mimeType: blob && blob.type ? blob.type : null
      },
      output: {}
    });
    renderActive();
    save();
    decodeAudioBlob(blob).then(function (result) {
      if (jobId !== audioJobId) return null;
      if (!AUDIO_MODEL_CLIENT) return { analysis: result, model: null };
      p.audioModelAnalyzing = true;
      renderActive();
      save();
      return requestAudioModel(blob).then(function (modelResult) {
        if (jobId !== audioJobId) return null;
        p.audioModelAnalyzing = false;
        if (modelResult && modelResult.source === 'model' && modelResult.value) {
          result.modelTranscription = modelResult.value;
          logEvent('audio_model_analyzed', {
            input: {
              fileName: p.recordingName || p.fileName || '',
              engine: modelResult.value.engine,
              model: modelResult.value.model,
              durationSec: modelResult.value.durationSec
            },
            output: {
              noteCount: modelResult.value.noteCount,
              notesTruncated: modelResult.value.notesTruncated,
              notes: modelResult.value.notes.slice(0, 32),
              beatTracking: modelResult.value.beatTracking ? {
                engine: modelResult.value.beatTracking.engine,
                bpm: modelResult.value.beatTracking.bpm,
                confidence: modelResult.value.beatTracking.confidence,
                beatCount: modelResult.value.beatTracking.beatCount,
                downbeatCount: modelResult.value.beatTracking.downbeatCount,
                timeSignature: modelResult.value.beatTracking.timeSignature,
                downbeatConfidence: modelResult.value.beatTracking.downbeatConfidence,
                reason: modelResult.value.beatTracking.reason
              } : null
            }
          });
        } else if (modelResult && modelResult.source !== 'unavailable') {
          logEvent('audio_model_failed', {
            input: { fileName: p.recordingName || p.fileName || '' },
            output: { source: modelResult.source, errors: (modelResult.errors || []).slice(0, 3) }
          });
        }
        return { analysis: result, model: modelResult };
      });
    }).then(function (out) {
      if (!out || jobId !== audioJobId) return;
      const result = out.analysis;
      p.audioAnalyzing = false;
      p.audioModelAnalyzing = false;
      p.audioError = '';
      p.audioAnalysis = result;
      p.audioSelectedIntents = result.expression.candidates.length ? [result.expression.candidates[0].key] : [];
      logEvent('analysis_finished', {
        input: {
          fileName: p.fileName || p.recordingName || '',
          sizeBytes: blob && blob.size ? blob.size : null,
          mimeType: blob && blob.type ? blob.type : null
        },
        output: {
          features: {
            durationSec: result.features.durationSec,
            truncated: result.features.truncated,
            bpm: result.features.bpm,
            tempoConfidence: result.features.tempoConfidence,
            key: result.features.key,
            chords: result.features.chords,
            chordProgression: result.features.chordProgression,
            onsetDensity: result.features.onsetDensity,
            rmsDb: result.features.rmsDb,
            dynamicRangeDb: result.features.dynamicRangeDb,
            spectralCentroidHz: result.features.spectralCentroidHz,
            spectralFlatness: result.features.spectralFlatness,
            lowEnergyRatio: result.features.lowEnergyRatio,
            highEnergyRatio: result.features.highEnergyRatio,
            energyDeltaDb: result.features.energyDeltaDb,
            brightnessChangePct: result.features.brightnessChangePct,
            segments: result.features.segments
          },
          techniques: result.techniques,
          similarTechniques: result.similarTechniques,
          creationMethod: result.creationMethod,
          expression: result.expression,
          melody: result.melody ? {
            method: result.melody.method,
            noteCount: result.melody.noteCount,
            range: result.melody.range,
            notes: (result.melody.notes || []).slice(0, 32)
          } : null,
          modelTranscription: result.modelTranscription ? {
            engine: result.modelTranscription.engine,
            model: result.modelTranscription.model,
            noteCount: result.modelTranscription.noteCount,
            notesTruncated: result.modelTranscription.notesTruncated,
            notes: (result.modelTranscription.notes || []).slice(0, 32),
            beatTracking: result.modelTranscription.beatTracking ? {
              engine: result.modelTranscription.beatTracking.engine,
              bpm: result.modelTranscription.beatTracking.bpm,
              confidence: result.modelTranscription.beatTracking.confidence,
              beatCount: result.modelTranscription.beatTracking.beatCount,
              downbeatCount: result.modelTranscription.beatTracking.downbeatCount,
              timeSignature: result.modelTranscription.beatTracking.timeSignature,
              downbeatConfidence: result.modelTranscription.beatTracking.downbeatConfidence,
              reason: result.modelTranscription.beatTracking.reason
            } : null
          } : null,
          limitations: result.limitations
        }
      });
      renderActive();
      save();
      toast('音频分析完成：' + result.techniques.slice(0, 3).map(function (t) { return t.name; }).join(' / '));
    }).catch(function (err) {
      if (jobId !== audioJobId) return;
      p.audioAnalyzing = false;
      p.audioModelAnalyzing = false;
      p.audioError = (err && err.message) ? err.message : '音频解码失败（试试 MP3 / WAV / OGG / M4A / MP4 AAC）';
      logEvent('analysis_failed', {
        input: { fileName: p.fileName || p.recordingName || '', sizeBytes: blob && blob.size ? blob.size : null },
        output: { error: p.audioError }
      });
      renderActive();
      save();
    });
  }

  // 导出实验性单音扒谱结果为 MIDI 文件（用户点击才下载）
  function exportMelodyMidi(melody) {
    if (!melody || !melody.notes || !melody.notes.length) {
      toast('没有可导出的旋律音符');
      return;
    }
    const p = state.planner;
    const bpm = (p.audioAnalysis && p.audioAnalysis.features && p.audioAnalysis.features.bpm) || 100;
    const bytes = window.AudioAnalysis.buildMelodyMidi(melody.notes, bpm);
    const blob = new Blob([bytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const baseName = (p.fileName || p.recordingName || 'clip').replace(/\.[^.]+$/, '');
    link.href = url;
    link.download = 'melody-' + baseName + '.mid';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出旋律 MIDI：' + melody.notes.length + ' 个音符（约 ' + bpm + ' BPM）');
  }

  // 只保留能存进 localStorage 的紧凑音频摘要（挂在 route.audio 上）
  function compactAudioSummary(analysis, fileName) {
    return AUDIO_REPORT.compactSummary(analysis, fileName);
  }

  function collectRouteTechniqueIds(route) {
    return (route && route.lessons ? route.lessons.reduce(function (list, lesson) {
      return list.concat((lesson.techniques || []).map(function (t) { return t.id; }));
    }, []) : []).filter(function (id, index, arr) { return arr.indexOf(id) === index; });
  }

  // 把 LLMContract 校验后的只读结果转为可展示路线（不写工程、不生成音频）
  function routeFromLlmValue(value, baseInput) {
    const safe = baseInput || {};
    const routeInput = LLM_CONTRACT.toRouteInput(value, {
      mode: safe.mode || 'express',
      text: safe.text || '',
      level: safe.level || '完全零基础',
      target: safe.target || '8 小节草稿'
    });
    const route = DEMO.buildRoute(routeInput);
    const candidates = Array.isArray(value.candidates) && value.candidates.length ? value.candidates : route.candidates;
    const labelOf = {};
    candidates.forEach(function (cand) {
      labelOf[cand.key] = cand.label || (DEMO.INTENTS[cand.key] && DEMO.INTENTS[cand.key].label) || cand.key;
    });
    const keys = candidates.map(function (cand) { return cand.key; });
    route.candidates = candidates;
    route.selectedIntents = keys;
    route.intentKey = keys[0] || route.intentKey;
    route.intentLabel = keys.map(function (key) { return labelOf[key] || key; }).join(' + ');
    if (Array.isArray(value.keywords) && value.keywords.length) route.keywords = value.keywords.slice();
    if (value.axes && typeof value.axes === 'object') route.axes = value.axes;
    if (typeof value.summary === 'string' && value.summary.trim()) {
      route.summary = 'LLM 只读分析（仅供参考，可改可多选）：' + value.summary.trim();
    }
    route.ai = {
      source: 'llm',
      model: llmStatus.model || 'llm',
      candidates: JSON.parse(JSON.stringify(candidates)),
      summary: value.summary || '',
      techniques: Array.isArray(value.techniques) ? value.techniques.slice() : [],
      readOnly: true
    };
    return route;
  }

  // 文字入口分析：LLM 可用时走只读 LLM（失败/超时/非法响应自动回退规则）；所有结果写事件日志
  function analyzePlannerText() {
    const p = state.planner;
    const input = {
      mode: p.mode || 'express',
      text: p.text,
      level: p.level,
      target: p.target
    };
    const startedAt = Date.now();
    function useRules(sourceLabel, errors) {
      const route = DEMO.buildRoute(p);
      route.ai = {
        source: sourceLabel,
        model: llmStatus.model || '',
        errors: Array.isArray(errors) ? errors.slice(0, 4) : [],
        readOnly: true
      };
      p.route = route;
      p.selectedIntents = [route.intentKey];
      p.route.progress = { completed: [], active: null };
      p.step = 3;
      p.analyzing = false;
      logEvent('llm_analysis_run', {
        input: { text: p.text, model: llmStatus.model || '', available: !!llmStatus.available },
        output: { source: sourceLabel, errors: route.ai.errors, candidateKeys: (route.candidates || []).map(function (c) { return c.key; }) }
      });
      logEvent('route_generated', {
        input: { source: 'text', text: p.text, mode: p.mode, level: p.level, target: p.target, aiSource: sourceLabel, model: llmStatus.model || '' },
        output: {
          routeId: route.id,
          intentLabel: route.intentLabel,
          selectedIntents: p.selectedIntents.slice(),
          candidates: route.candidates,
          lessons: route.lessons.map(function (l) { return l.id; }),
          techniques: collectRouteTechniqueIds(route),
          ai: route.ai
        }
      });
      renderActive();
      save();
      if (sourceLabel === 'fallback' || sourceLabel === 'error') toast('LLM 未返回有效结果，已自动回退到规则分析');
    }
    if (!llmStatus.available || !LLM_CLIENT || !LLM_CONTRACT) {
      useRules('rules', llmStatus.error ? [llmStatus.error] : []);
      return;
    }
    p.analyzing = true;
    renderActive();
    const config = {
      endpoint: '/api/llm/chat',
      model: llmStatus.model || 'deepseek-chat',
      timeoutMs: 20000
    };
    LLM_CLIENT.analyzeIntent(input, { intents: DEMO.INTENTS, techniques: DEMO.TECHNIQUES }, config).then(function (result) {
      const durationMs = Date.now() - startedAt;
      if (result && result.source === 'llm' && result.value) {
        const route = routeFromLlmValue(result.value, input);
        route.ai.durationMs = durationMs;
        p.route = route;
        p.selectedIntents = route.selectedIntents.slice();
        p.route.progress = { completed: [], active: null };
        p.step = 3;
        p.analyzing = false;
        logEvent('llm_analysis_run', {
          input: { text: p.text, model: llmStatus.model || '' },
          output: {
            source: 'llm',
            durationMs: durationMs,
            candidateKeys: route.candidates.map(function (c) { return c.key; }),
            techniques: route.ai.techniques,
            errors: []
          }
        });
        logEvent('route_generated', {
          input: { source: 'text', text: p.text, mode: p.mode, level: p.level, target: p.target, aiSource: 'llm', model: llmStatus.model || '' },
          output: {
            routeId: route.id,
            intentLabel: route.intentLabel,
            selectedIntents: p.selectedIntents.slice(),
            candidates: route.candidates,
            lessons: route.lessons.map(function (l) { return l.id; }),
            techniques: collectRouteTechniqueIds(route),
            ai: { source: route.ai.source, model: route.ai.model, durationMs: durationMs, candidateKeys: route.candidates.map(function (c) { return c.key; }) }
          }
        });
        renderActive();
        save();
        toast('LLM 只读分析完成：可修改/多选候选，决定仍由你确认');
      } else {
        useRules('fallback', result && result.errors ? result.errors : ['LLM 响应未通过只读契约校验']);
      }
    }).catch(function (err) {
      useRules('error', [err && err.message ? err.message : String(err)]);
    });
  }

  // 统一路线构造：音频来源路线带实测技法/候选/摘要，案例路线带案例拆解，文字来源走原有分类
  function buildPlannerRoute(selectedIntents) {
    const p = state.planner;
    const selected = PLANNER_MODEL.resolveSelectedIntents(selectedIntents, p);
    if (p.routeSource === 'case' && p.caseId) {
      const caseData = findSongCase(p.caseId);
      if (caseData) {
        const route = buildCaseRoute(caseData, selected);
        if (p.route) {
          route.id = p.route.id;
          route.createdAt = p.route.createdAt;
        }
        return route;
      }
    }
    if (p.routeSource === 'audio' && p.audioAnalysis) {
      return DEMO.buildRoute(PLANNER_MODEL.buildAudioRouteInput(
        p,
        selected,
        compactAudioSummary(p.audioAnalysis, p.recordingName || p.fileName)
      ));
    }
    return DEMO.buildRoute(Object.assign({}, p, { selectedIntents: selected }));
  }

  function loadSampleAudio(sampleFile, displayTitle) {
    const p = state.planner;
    const file = sampleFile || 'samples/demo-4536251.wav';
    toast('正在载入示例片段…');
    fetch(file).then(function (res) {
      if (!res.ok) throw new Error('示例文件加载失败（' + res.status + '）');
      return res.blob();
    }).then(function (blob) {
      p.fileName = displayTitle || file.split('/').pop();
      p.audioUrl = URL.createObjectURL(blob);
      p.recordingName = '';
      startAudioAnalysis(blob, { platformSample: true });
    }).catch(function (err) {
      toast(err && err.message ? err.message : '示例文件加载失败');
    });
  }

  function exportAudioAnalysisReport(result) {
    if (!result) {
      toast('还没有可导出的分析结果');
      return;
    }
    const p = state.planner || {};
    const payload = AUDIO_REPORT.buildAnalysisReport(result, {
      fileName: p.recordingName || p.fileName || ''
    });
    downloadBlob('audio-analysis-report.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    logEvent('analysis_exported', {
      input: { fileName: payload.fileName },
      output: {
        techniqueCount: (result.techniques || []).length,
        candidateCount: result.expression && result.expression.candidates ? result.expression.candidates.length : 0,
        hasMelody: !!(result.melody && result.melody.noteCount),
        modelNoteCount: result.modelTranscription ? result.modelTranscription.noteCount : 0
      }
    });
    toast('音频分析报告已导出');
  }

  function renderAudioAnalysisBlock(result, options) {
    const opts = options || {};
    const concealAnswers = !!opts.concealAnswers;
    const block = el('div', 'audio-report');
    const head = el('div', 'demo-section-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '真实音频分析（实验）'));
    title.appendChild(el('h4', '', '本地 DSP 特征 → 平台技法库（只读候选）'));
    head.appendChild(title);
    const headActions = el('div', 'audio-report-actions');
    headActions.appendChild(el('span', 'demo-muted', '仅本机处理，不上传云端'));
    if (opts.onExportAnalysis) {
      const exportBtn = el('button', 'ghost small', '导出分析报告 JSON');
      exportBtn.type = 'button';
      exportBtn.addEventListener('click', function () { opts.onExportAnalysis(result); });
      headActions.appendChild(exportBtn);
    }
    head.appendChild(headActions);
    block.appendChild(head);

    const f = result.features;
    const metrics = el('div', 'audio-metrics');
    AUDIO_REPORT.buildMetricRows(f).forEach(function (pair) {
      const item = el('div', 'audio-metric');
      const concealed = concealAnswers && (pair[0] === '估算速度' || pair[0] === '调性' || pair[0] === '和弦估计');
      item.appendChild(el('span', '', pair[0]));
      item.appendChild(el('b', '', concealed ? '引导练习：先自己听辨' : pair[1]));
      metrics.appendChild(item);
    });
    block.appendChild(metrics);
    if (concealAnswers) {
      block.appendChild(el('p', 'demo-fine audio-conceal-note', '引导练习模式：速度/调性/和弦/旋律/节拍线索已折叠或隐藏，先听原声自己判断；切换到“快速草稿”可查看完整分析报告。'));
    }

    const techSection = el('div', 'audio-section');
    techSection.appendChild(el('h4', '', '检测到的技法'));
    const techList = el('div', 'tech-list');
    result.techniques.forEach(function (tech) {
      const row = el('div', 'audio-tech-row');
      const headRow = el('div', 'audio-tech-head');
      headRow.appendChild(el('b', '', tech.name));
      headRow.appendChild(el('span', 'audio-conf', Math.round(tech.confidence * 100) + '%'));
      row.appendChild(headRow);
      row.appendChild(el('p', 'demo-fine', tech.evidence));
      techList.appendChild(row);
    });
    techSection.appendChild(techList);
    block.appendChild(techSection);

    const simSection = el('div', 'audio-section');
    simSection.appendChild(el('h4', '', '相似使用了何种技法（平台技法库对照）'));
    const simRow = el('div', 'keyword-row');
    result.similarTechniques.forEach(function (item) {
      const tag = el('span', 'keyword', item.name + ' · ' + item.relation + '（来自「' + item.from + '」）');
      tag.title = item.use || '';
      simRow.appendChild(tag);
    });
    if (!result.similarTechniques.length) simRow.appendChild(el('span', 'demo-fine', '暂无可对照的相似技法'));
    simSection.appendChild(simRow);
    block.appendChild(simSection);

    const methodSection = el('div', 'audio-section');
    methodSection.appendChild(el('h4', '', '创作方法（从特征反推的步骤）'));
    const steps = el('ol', 'audio-steps');
    result.creationMethod.forEach(function (step) {
      const li = document.createElement('li');
      const strong = document.createElement('b');
      strong.textContent = step.title + '：';
      li.appendChild(strong);
      li.appendChild(document.createTextNode(step.detail));
      steps.appendChild(li);
    });
    methodSection.appendChild(steps);
    block.appendChild(methodSection);

    const exprSection = el('div', 'audio-section');
    exprSection.appendChild(el('h4', '', '表达了什么片段（多候选，不是定论）'));
    const candRow = el('div', 'candidate-row');
    const selectedKeys = opts.selectedKeys || [];
    result.expression.candidates.forEach(function (cand) {
      if (opts.onToggle) {
        const selected = selectedKeys.indexOf(cand.key) !== -1;
        const btn = el('button', 'candidate-chip' + (selected ? ' selected' : ''));
        btn.type = 'button';
        btn.appendChild(el('span', '', cand.label));
        btn.appendChild(el('b', '', cand.score + '%'));
        btn.addEventListener('click', function () { opts.onToggle(cand); });
        candRow.appendChild(btn);
      } else {
        const tag = el('span', 'candidate-chip');
        tag.appendChild(el('span', '', cand.label));
        tag.appendChild(el('b', '', cand.score + '%'));
        candRow.appendChild(tag);
      }
    });
    exprSection.appendChild(candRow);
    exprSection.appendChild(el('p', 'demo-fine', result.expression.summary));

    const axisDefs = [
      ['brightness', '暗', '明'],
      ['warmth', '冷', '暖'],
      ['density', '疏', '密'],
      ['tension', '松', '紧'],
      ['distance', '近', '远'],
      ['roughness', '细', '粗']
    ];
    const axisGrid = el('div', 'axis-grid');
    axisDefs.forEach(function (def) {
      const value = typeof result.expression.axes[def[0]] === 'number' ? result.expression.axes[def[0]] : 0;
      const row = el('div', 'axis-row');
      row.appendChild(el('span', 'axis-label', def[1]));
      const bar = el('div', 'axis-bar');
      const dot = el('i', 'axis-dot');
      dot.style.left = Math.round(((value + 1) / 2) * 100) + '%';
      bar.appendChild(dot);
      row.appendChild(bar);
      row.appendChild(el('span', 'axis-label', def[2]));
      axisGrid.appendChild(row);
    });
    exprSection.appendChild(axisGrid);
    block.appendChild(exprSection);

    const segSection = el('div', 'audio-section');
    segSection.appendChild(el('h4', '', '片段结构'));
    segSection.appendChild(el('p', 'demo-fine', result.segments.map(function (seg) {
      return seg.start + '–' + seg.end + ' 秒 ' + seg.label + '（' + seg.energyDb + ' dB，' + seg.onsetDensity + ' 次/秒）';
    }).join(' · ')));
    block.appendChild(segSection);

    if (result.modelTranscription) {
      const mt = result.modelTranscription;
      const modelSection = el('div', 'audio-section audio-model-section');
      modelSection.appendChild(el('h4', '', '复音音符识别（Basic Pitch ONNX，只读）'));
      let modelContent = modelSection;
      if (concealAnswers) {
        modelSection.appendChild(el('p', 'demo-fine', '识别到 ' + mt.noteCount + ' 个复音音符（引导练习：音符与节拍线索已折叠，先听原声） · 引擎 ' + mt.engine +
          (mt.model ? '（' + mt.model + '）' : '') + ' · 仅本机只读分析'));
        const det = document.createElement('details');
        det.className = 'analysis-answer-details';
        const sumNode = document.createElement('summary');
        sumNode.textContent = '展开复音音符/节拍线索（建议先自己听）';
        det.appendChild(sumNode);
        modelSection.appendChild(det);
        modelContent = det;
      }
      if (mt.notes && mt.notes.length) {
        let minMidi = 127;
        let maxMidi = 0;
        mt.notes.forEach(function (note) {
          if (note.midi < minMidi) minMidi = note.midi;
          if (note.midi > maxMidi) maxMidi = note.midi;
        });
        if (!concealAnswers) {
          modelContent.appendChild(el('p', 'demo-fine', '识别到 ' + mt.noteCount + ' 个复音音符（' +
            DEMO.noteNameFromMidi(minMidi) + '–' + DEMO.noteNameFromMidi(maxMidi) + '） · 引擎 ' + mt.engine +
            (mt.model ? '（' + mt.model + '）' : '') + ' · 仅本机只读分析' + (mt.notesTruncated ? ' · 已截断' : '')));
        }
        const preview = mt.notes.slice(0, 20).map(function (note) {
          return DEMO.noteNameFromMidi(note.midi) + '@' + Number(note.start).toFixed(2) + 's/' + Number(note.dur).toFixed(2) + 's';
        }).join('  ');
        modelContent.appendChild(el('p', 'audio-notes', preview + (mt.notes.length > 20 ? ' …（共 ' + mt.notes.length + ' 个）' : '')));
      } else {
        modelContent.appendChild(el('p', 'demo-fine', '模型未识别到稳定音符，可继续参考本地 DSP 分析或换清晰片段。'));
      }
      (mt.limitations || []).forEach(function (line) {
        modelSection.appendChild(el('p', 'demo-fine', '· ' + line));
      });
      if (mt.beatTracking) {
        const bt = mt.beatTracking;
        if (bt.bpm) {
          modelContent.appendChild(el('p', 'demo-fine audio-beat-info', '节拍跟踪：约 ' + bt.bpm + ' BPM（置信度 ' +
            Math.round((bt.confidence || 0) * 100) + '%） · 拍点 ' + bt.beatCount + ' 个 · ' +
            (bt.timeSignature || '4/4') + ' 强拍 ' + bt.downbeatCount + ' 个（相位置信度 ' +
            Math.round((bt.downbeatConfidence || 0) * 100) + '%） · 引擎 ' + (bt.engine || 'numpy-beat-dp-v1')));
          if (bt.beats && bt.beats.length) {
            const beatPreview = bt.beats.slice(0, 12).map(function (t) { return Number(t).toFixed(2) + 's'; }).join('  ');
            modelContent.appendChild(el('p', 'demo-fine', '拍点预览：' + beatPreview + (bt.beats.length > 12 ? ' …' : '')));
          }
        } else {
          modelContent.appendChild(el('p', 'demo-fine audio-beat-info', '节拍跟踪：未检测到稳定速度（' + (bt.reason || 'no_stable_tempo') + '），可在扒谱草稿里手动输入 BPM。'));
        }
      }
      block.appendChild(modelSection);
    } else if (audioModelStatus.checked && !audioModelStatus.available) {
      block.appendChild(el('p', 'demo-fine audio-model-status ' + (audioModelStatus.available ? 'llm-on' : 'llm-off'), audioModelStatusText()));
    }

    if (result.melody) {
      const melSection = el('div', 'audio-section');
      melSection.appendChild(el('h4', '', '单音旋律提取（实验性扒谱）'));
      if (result.melody.notes && result.melody.notes.length) {
        const rangeText = result.melody.range
          ? result.melody.range.minNote + '–' + result.melody.range.maxNote
          : '—';
        const noteLine = result.melody.notes.slice(0, 24).map(function (note) {
          return note.note + '@' + note.start.toFixed(2) + 's/' + note.dur.toFixed(2) + 's';
        }).join('  ');
        const notesBox = el('p', 'audio-notes', noteLine + (result.melody.notes.length > 24 ? ' …（共 ' + result.melody.notes.length + ' 个）' : ''));
        const detailMeta = el('p', 'demo-fine', '提取到 ' + result.melody.noteCount + ' 个音符 · 音域 ' + rangeText +
          ' · 当前 BPM ' + (f.bpm || '未确定') + '（MIDI 未按拍量化）');
        let melTarget = melSection;
        if (concealAnswers) {
          melSection.appendChild(el('p', 'demo-fine', '提取到 ' + result.melody.noteCount + ' 个音符（引导练习：旋律音符已折叠，先听原声）'));
          const det = document.createElement('details');
          det.className = 'analysis-answer-details';
          const sumNode = document.createElement('summary');
          sumNode.textContent = '展开查看单音旋律线索（建议先自己听）';
          det.appendChild(sumNode);
          melSection.appendChild(det);
          melTarget = det;
        }
        melTarget.appendChild(detailMeta);
        melTarget.appendChild(notesBox);
        if (opts.onExportMelody) {
          const exportBtn = el('button', 'ghost small', '导出旋律 MIDI（' + result.melody.notes.length + ' 个音）');
          exportBtn.type = 'button';
          exportBtn.addEventListener('click', function () { opts.onExportMelody(result.melody); });
          melTarget.appendChild(exportBtn);
        }
      } else {
        melSection.appendChild(el('p', 'demo-fine', '没有提取到稳定的单音旋律（复音混音 / 噪声 / 节奏较密时不可靠）；上面的和弦与技法分析仍然可用。'));
      }
      (result.melody.limitations || []).forEach(function (line) {
        melSection.appendChild(el('p', 'demo-fine', '· ' + line));
      });
      block.appendChild(melSection);
    }

    const limitList = el('ul', 'audio-limits');
    result.limitations.forEach(function (line) {
      limitList.appendChild(el('li', '', line));
    });
    block.appendChild(limitList);

    const hint = opts.onToggle
      ? '点击上面的候选感受可多选；然后点底部“用音频分析生成路线”。分析结果只读，不会自动改你的文本路线。'
      : '以上结果只读，不会自动改路线；它是对这段音频特征的可解释说明，不是确定感受。';
    block.appendChild(el('p', 'demo-fine', hint));
    return block;
  }

  // AI 辅助扒谱：用本地音频分析结果生成可编辑的 8 小节草稿（不自动写工程）
  function ensureGuidedState(p) {
    if (p.transcriptionMode !== 'quick') p.transcriptionMode = 'guided';
    if (!isFinite(Number(p.guidedBar))) p.guidedBar = 0;
    if (!p.guidedGuesses || typeof p.guidedGuesses !== 'object' || Array.isArray(p.guidedGuesses)) p.guidedGuesses = {};
    if (!p.guidedRevealedBars || typeof p.guidedRevealedBars !== 'object' || Array.isArray(p.guidedRevealedBars)) p.guidedRevealedBars = {};
    if (!p.guidedDecisions || typeof p.guidedDecisions !== 'object' || Array.isArray(p.guidedDecisions)) p.guidedDecisions = {};
  }

  function resetGuidedState(p) {
    p.guidedBar = 0;
    p.guidedGuesses = {};
    p.guidedRevealedBars = {};
    p.guidedDecisions = {};
  }

  function buildGuidedSelection(p) {
    const draft = p.transcriptionDraft;
    const bars = draft && draft.bars ? draft.bars : 8;
    const decisions = p.guidedDecisions || {};
    const selectedBars = [];
    const chordOverrides = {};
    let confirmed = 0;
    let custom = 0;
    let skipped = 0;
    for (let bar = 0; bar < bars; bar += 1) {
      const decision = decisions[bar] || decisions[String(bar)];
      if (!decision) continue;
      if (decision.status === 'confirmed') {
        selectedBars.push(bar);
        confirmed += 1;
      } else if (decision.status === 'custom' && decision.chord) {
        selectedBars.push(bar);
        chordOverrides[bar] = decision.chord;
        custom += 1;
      } else if (decision.status === 'skipped') {
        skipped += 1;
      }
    }
    return { selectedBars: selectedBars, chordOverrides: chordOverrides, confirmed: confirmed, custom: custom, skipped: skipped };
  }

  function stopGuidedBarAudio() {
    if (guidedPlayback.el) {
      try { guidedPlayback.el.pause(); } catch (err) { /* ignore */ }
      try { guidedPlayback.el.removeAttribute('src'); } catch (err) { /* ignore */ }
    }
    guidedPlayback = { el: null, bar: null, end: 0 };
  }

  function playGuidedBarAudio(p, barIndex, draft) {
    const alreadyPlaying = guidedPlayback.el && guidedPlayback.bar === barIndex && !guidedPlayback.el.paused;
    stopGuidedBarAudio();
    if (alreadyPlaying) return false;
    if (!p.audioUrl) {
      toast('没有可播放的原音频');
      return false;
    }
    const tempo = draft.bpm && draft.bpm.value ? draft.bpm.value : 72;
    const barSec = 240 / tempo;
    const start = barIndex * barSec;
    const end = start + barSec;
    const duration = p.audioAnalysis && p.audioAnalysis.features ? Number(p.audioAnalysis.features.durationSec) : 0;
    if (duration > 0 && start >= duration) {
      toast('第 ' + (barIndex + 1) + ' 小节超出原音频长度');
      return false;
    }
    const audioEl = new Audio();
    audioEl.preload = 'auto';
    const startAt = function () {
      try { audioEl.currentTime = start; } catch (err) { /* ignore */ }
      const attempt = audioEl.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(function (err) {
          toast('播放原音频失败：' + (err && err.message ? err.message : '浏览器限制'));
        });
      }
    };
    const onReady = function () {
      audioEl.removeEventListener('loadedmetadata', onReady);
      startAt();
    };
    audioEl.addEventListener('loadedmetadata', onReady);
    audioEl.addEventListener('timeupdate', function () {
      if (guidedPlayback.el !== audioEl) return;
      if (audioEl.currentTime >= end || audioEl.currentTime < start - 0.05) {
        try { audioEl.currentTime = start; } catch (err) { /* ignore */ }
      }
    });
    audioEl.src = p.audioUrl;
    guidedPlayback = { el: audioEl, bar: barIndex, end: end };
    logEvent('transcription_bar_auditioned', {
      input: {
        bar: barIndex,
        startSec: Math.round(start * 100) / 100,
        endSec: Math.round(Math.min(end, duration > 0 ? duration : end) * 100) / 100,
        tempo: tempo,
        source: 'original_audio'
      },
      output: { loop: true }
    });
    if (audioEl.readyState >= 1) onReady();
    return true;
  }

  function advanceGuidedBar(p, fromBar, bars) {
    for (let offset = 1; offset <= bars; offset += 1) {
      const bar = (fromBar + offset) % bars;
      const decision = p.guidedDecisions[bar] || p.guidedDecisions[String(bar)];
      if (!decision) {
        p.guidedBar = bar;
        return;
      }
    }
    p.guidedBar = fromBar;
  }

  function recordGuidedDecision(p, draft, barIndex, decision) {
    ensureGuidedState(p);
    const aiChord = draft.chords[barIndex] ? draft.chords[barIndex].label : '';
    const userGuess = (p.guidedGuesses[barIndex] || p.guidedGuesses[String(barIndex)] || '').trim();
    const record = { status: decision.status, at: new Date().toISOString() };
    if (decision.status === 'custom') record.chord = decision.chord;
    else if (decision.status === 'confirmed') record.chord = aiChord;
    p.guidedDecisions[barIndex] = record;
    logEvent('transcription_bar_confirmed', {
      input: {
        bar: barIndex,
        decision: decision.status,
        userGuess: userGuess,
        aiChord: aiChord,
        aiConfidence: draft.chords[barIndex] ? draft.chords[barIndex].confidence : 0,
        mode: p.transcriptionMode
      },
      output: {
        status: decision.status,
        chord: record.chord || ''
      }
    });
    stopGuidedBarAudio();
    advanceGuidedBar(p, barIndex, draft.bars || 8);
    save();
    renderActive();
  }

  function generateTranscriptionDraft(tempoOverride) {
    const p = state.planner;
    ensureGuidedState(p);
    if (!p.audioAnalysis) {
      toast('先上传/载入音频并等待本地分析完成');
      return null;
    }
    if (!TRANSCRIPTION_MODEL) {
      toast('扒谱模型未加载');
      return null;
    }
    const overrideNumber = tempoOverride === undefined || tempoOverride === null || tempoOverride === ''
      ? NaN
      : Number(tempoOverride);
    const override = isFinite(overrideNumber) && overrideNumber > 0 ? overrideNumber : null;
    if (override !== null) p.transcriptionTempoOverride = override;
    const draft = TRANSCRIPTION_MODEL.buildTranscriptionDraft(p.audioAnalysis, {
      bars: 8,
      fileName: p.recordingName || p.fileName || '',
      tempoOverride: p.transcriptionTempoOverride || null
    });
    p.transcriptionDraft = draft;
    resetGuidedState(p);
    stopGuidedBarAudio();
    if (override !== null) {
      logEvent('transcription_tempo_override', {
        input: { fileName: draft.sourceName, engine: draft.engine, tempoOverride: override },
        output: { bpm: draft.bpm, grid: draft.grid, lowConfidenceBars: draft.lowConfidenceBars }
      });
    }
    const summary = TRANSCRIPTION_MODEL.summarizeDraft(draft);
    logEvent('transcription_generated', {
      input: {
        fileName: draft.sourceName,
        engine: draft.engine,
        bars: draft.bars,
        tempoOverride: draft.bpm.source === 'manual' ? draft.bpm.value : null,
        mode: p.transcriptionMode === 'quick' ? 'quick' : 'guided'
      },
      output: {
        summary: draft.summary,
        bpm: draft.bpm,
        key: { label: draft.key.label, projectKey: draft.key.projectKey, confidence: draft.key.confidence },
        chordCount: summary.chordCount,
        melodyCount: summary.melodyCount,
        lowConfidenceBars: draft.lowConfidenceBars,
        issueCodes: draft.issues.map(function (i) { return i.code; }),
        trainingConsentGranted: hasConsent('training_use'),
        policyVersion: CONSENT_MODEL ? CONSENT_MODEL.POLICY_VERSION : ''
      }
    });
    save();
    renderActive();
    toast(p.transcriptionMode === 'quick'
      ? '已生成扒谱草稿（先看置信度，确认后再采用）'
      : '已生成辅助草稿：请逐小节先听原声、再揭示 AI 提示并确认');
    return draft;
  }

  function draftToLoopConfig(draft) {
    const bars = draft.bars || 8;
    const chords = draft.chords.map(function (c) { return c.label || 'C'; });
    const bass = chords.map(function (chord) { return DEMO.bassForChord(chord); });
    const melody = draft.melody.map(function (note) {
      const item = { bar: note.bar, step: note.step, pitch: note.pitch };
      if ((note.len || 1) > 1) item.len = note.len;
      return item;
    });
    return {
      bars: bars,
      tempo: draft.bpm.value,
      space: 0.3,
      bassLevel: 0.48,
      pulse: 1,
      melody: melody,
      chords: chords,
      bass: bass,
      drums: new Array(bars).fill('none'),
      instruments: { melody: 'piano', chords: 'piano', bass: 'bass' }
    };
  }

  function adoptTranscriptionDraft() {
    const p = state.planner;
    ensureGuidedState(p);
    const draft = p.transcriptionDraft;
    if (!draft) {
      toast('还没有扒谱草稿');
      return;
    }
    const mode = p.transcriptionMode === 'quick' ? 'quick' : 'guided';
    const guidedSelection = mode === 'guided' ? buildGuidedSelection(p) : null;
    if (mode === 'guided' && !guidedSelection.selectedBars.length) {
      toast('至少先听辨并确认 1 个小节，再采用到工程（AI 不会替你直接写工程）');
      return;
    }
    p.routeSource = 'audio';
    if (!Array.isArray(p.selectedIntents) || !p.selectedIntents.length) {
      p.selectedIntents = (p.audioSelectedIntents && p.audioSelectedIntents.length)
        ? p.audioSelectedIntents.slice()
        : ['warm'];
    }
    let route = p.route;
    if (!route || !route.audio) {
      route = buildPlannerRoute(p.selectedIntents);
      saveRoute(route);
      p.route = route;
    }
    state.activeRouteId = route.id;
    if (!state.activeLessonId || !route.lessons.some(function (l) { return l.id === state.activeLessonId; })) {
      state.activeLessonId = route.lessons[0].id;
      state.practice = freshPractice(route.lessons[0]);
    }
    const project = getProject();
    // 采用前自动保留一版快照，便于版本对比/回退
    project.versions.unshift({
      id: 'ver-' + Date.now(),
      note: '采用扒谱草稿前',
      snapshot: JSON.parse(JSON.stringify(project)),
      createdAt: new Date().toISOString()
    });
    const res = DEMO.applyTranscriptionDraft(project, draft, {
      bassForChord: DEMO.bassForChord,
      selectedBars: guidedSelection ? guidedSelection.selectedBars : null,
      chordOverrides: guidedSelection ? guidedSelection.chordOverrides : null
    });
    logEvent('transcription_applied', {
      input: {
        fileName: draft.sourceName,
        engine: draft.engine,
        bars: draft.bars,
        mode: mode,
        selectedBars: res.selectedBars || [],
        confirmedBars: guidedSelection ? guidedSelection.confirmed : null,
        customBars: guidedSelection ? guidedSelection.custom : null,
        skippedBars: guidedSelection ? guidedSelection.skipped : null,
        lowConfidenceBars: draft.lowConfidenceBars,
        trainingConsentGranted: hasConsent('training_use'),
        policyVersion: CONSENT_MODEL ? CONSENT_MODEL.POLICY_VERSION : ''
      },
      output: {
        changed: res.changed,
        projectId: project.id,
        before: res.before,
        after: res.after
      }
    });
    stopGuidedBarAudio();
    p.transcriptionDraft = null;
    p.transcriptionTempoOverride = null;
    resetGuidedState(p);
    save();
    showView('learn');
    toast(mode === 'guided'
      ? '已把确认的 ' + guidedSelection.selectedBars.length + ' 个小节写入工程（已保留采用前版本，可继续修改/对比）'
      : '已把扒谱草稿写入 8 小节工程（已保留采用前版本，可继续修改/对比）');
  }

  function renderTranscriptionBlock(p) {
    const draft = p.transcriptionDraft;
    const box = el('div', 'transcription-panel');
    ensureGuidedState(p);
    box.appendChild(el('h4', 'transcription-title', 'AI 辅助扒谱（8 小节草稿）'));
    box.appendChild(el('p', 'demo-fine', 'AI 只做辅助，不替代你听辨，也不会自动写工程。引导练习默认逐小节先听原声、再揭示候选并由你确认；快速草稿可一次查看全部识别结果。'));
    box.appendChild(el('p', 'demo-fine audio-model-status ' + (audioModelStatus.available ? 'llm-on' : 'llm-off'), audioModelStatusText()));
    box.appendChild(renderTranscriptionModeRow(p));
    const trainingLabel = el('label', 'consent-check training-consent-row');
    const trainingInput = document.createElement('input');
    trainingInput.type = 'checkbox';
    trainingInput.className = 'training-consent-checkbox';
    trainingInput.setAttribute('aria-label', '允许将扒谱结果用于模型训练');
    trainingInput.checked = hasConsent('training_use');
    trainingInput.addEventListener('change', function () {
      updateConsent('training_use', trainingInput.checked, 'transcription_panel');
      toast(trainingInput.checked ? '已允许将去标识化扒谱结果用于改进模型（可随时在个人中心撤回）' : '已关闭扒谱结果用于模型训练');
    });
    trainingLabel.appendChild(trainingInput);
    trainingLabel.appendChild(document.createTextNode('可选：允许将本次扒谱结果（调性/BPM/和弦/旋律/置信度，不含原始音频、歌词或个人信息）用于改进模型训练；不勾选不影响使用，可随时在个人中心撤回。'));
    box.appendChild(trainingLabel);

    if (!draft) {
      box.appendChild(el('p', 'demo-fine', p.transcriptionMode === 'quick'
        ? '快速草稿：一次展示 AI 识别出的全部和弦/旋律候选，适合复习、赶时间或只想要参考稿；仍不会自动写工程。'
        : '引导练习：生成后一次只看一个小节——先循环听原声、写下你的判断，再揭示 AI 候选，由你决定确认/修改/跳过；AI 不会自动替你把整首写完。'));
      const gen = el('button', 'primary small transcription-generate-btn', '生成 8 小节扒谱草稿');
      gen.type = 'button';
      gen.addEventListener('click', function () { generateTranscriptionDraft(); });
      box.appendChild(gen);
      return box;
    }
    if (p.transcriptionMode !== 'quick') {
      return renderGuidedBlock(p, draft, box);
    }
    const summary = TRANSCRIPTION_MODEL.summarizeDraft(draft);
    box.appendChild(el('div', 'transcription-summary', summary.summary));
    const meta = el('div', 'transcription-meta');
    const bpmSourceText = draft.bpm.source === 'manual'
      ? '手动指定'
      : (draft.bpm.source === 'default'
        ? '未检测到稳定速度，暂用默认'
        : (draft.bpm.provider === 'model_beat' ? '节拍跟踪检测' : '检测'));
    meta.appendChild(el('span', '', '速度：' + draft.bpm.value + ' BPM（' + bpmSourceText + '，置信度 ' + Math.round(draft.bpm.confidence * 100) + '%）'));
    meta.appendChild(el('span', '', '调性：' + draft.key.label + '（置信度 ' + Math.round(draft.key.confidence * 100) + '%）'));
    meta.appendChild(el('span', '', '引擎：' + draft.engine));
    const melodyEngineText = draft.melodySource === 'model'
      ? '复音模型顶线（' + (draft.polyphonicNoteCount || 0) + ' 复音音符 → ' + draft.melody.length + ' 旋律音）'
      : '本地 DSP 单音旋律';
    meta.appendChild(el('span', '', '旋律来源：' + melodyEngineText));
    if (draft.beatTracking && draft.beatTracking.bpm) {
      meta.appendChild(el('span', '', '节拍跟踪：' + draft.beatTracking.bpm + ' BPM · ' + draft.beatTracking.beatCount + ' 拍 · ' +
        (draft.beatTracking.timeSignature || '4/4') + ' 强拍 ' + draft.beatTracking.downbeatCount + ' 个'));
    }
    meta.appendChild(el('span', '', '低置信度小节：' + (draft.lowConfidenceBars.length ? draft.lowConfidenceBars.map(function (b) { return '第 ' + (b + 1) + ' 小节'; }).join('、') : '无')));
    box.appendChild(meta);

    const actions = el('div', 'transcription-actions');
    const audition = el('button', 'ghost small', '试听扒谱草稿');
    audition.type = 'button';
    audition.addEventListener('click', function () {
      audio.playLoop(draftToLoopConfig(draft));
      logEvent('transcription_auditioned', {
        input: { engine: draft.engine, tempo: draft.bpm.value, chords: draft.chords.map(function (c) { return c.label; }) },
        output: { melodyCount: draft.melody.length }
      });
      toast('播放扒谱草稿（钢琴/和弦/贝斯示意，可对照原音频）');
    });
    const adopt = el('button', 'primary small', '采用到 8 小节工程');
    adopt.type = 'button';
    adopt.title = '采用前会自动保留一版工程快照；写入后仍可在钢琴卷帘/和弦编辑器修改';
    adopt.addEventListener('click', function () { adoptTranscriptionDraft(); });
    const regen = el('button', 'ghost small', '重新分析生成');
    regen.type = 'button';
    regen.addEventListener('click', function () { generateTranscriptionDraft(); });
    actions.append(audition, adopt, regen);
    box.appendChild(actions);

    appendTempoOverrideRow(box, p, draft);

    const barsGrid = el('div', 'transcription-bars');
    draft.chords.forEach(function (chord, bar) {
      const low = draft.lowConfidenceBars.indexOf(bar) !== -1;
      const row = el('div', 'transcription-bar' + (low ? ' low' : ''));
      row.setAttribute('data-bar', String(bar));
      const head = el('div', 'transcription-bar-head');
      head.appendChild(el('b', '', '第 ' + (bar + 1) + ' 小节'));
      head.appendChild(el('span', 'transcription-chord', chord.label));
      const coverageText = chord.source === 'detected' && typeof chord.coverage === 'number'
        ? ' · 覆盖 ' + Math.round(chord.coverage * 100) + '%'
        : '';
      head.appendChild(el('span', 'transcription-conf', '和弦置信度 ' + Math.round(chord.confidence * 100) + '%' + coverageText + (chord.source === 'inferred' ? '（推断）' : '')));
      if (low) head.appendChild(el('span', 'transcription-low-tag', '待确认'));
      row.appendChild(head);
      const notesInBar = draft.melody.filter(function (n) { return n.bar === bar; });
      const noteText = notesInBar.length
        ? notesInBar.map(function (n) {
          return DEMO.noteNameFromMidi(n.pitch) + '@格' + (n.step + 1) + (n.confidence < 0.45 ? '?' : '');
        }).join(' ')
        : '（无旋律音）';
      row.appendChild(el('div', 'transcription-notes', '旋律：' + noteText));
      barsGrid.appendChild(row);
    });
    box.appendChild(barsGrid);

    if (draft.issues && draft.issues.length) {
      const list = el('ul', 'check-issues');
      draft.issues.forEach(function (item) {
        list.appendChild(el('li', item.level === 'warn' ? 'warn' : 'info', item.message));
      });
      box.appendChild(list);
    }
    const limit = el('p', 'demo-fine', draft.limitations.join(' '));
    box.appendChild(limit);
    return box;
  }

  function renderTranscriptionModeRow(p) {
    ensureGuidedState(p);
    const row = el('div', 'transcription-mode-row');
    row.appendChild(el('span', 'demo-muted', '交互模式：'));
    [['guided', '引导练习（先听再揭示）', '先循环听原声、自己判断，再逐小节揭示 AI 候选并决定是否采用'],
      ['quick', '快速草稿（直接看全部结果）', '一次展示全部识别候选，适合复习或赶时间']].forEach(function (def) {
      const active = p.transcriptionMode === def[0];
      const btn = el('button', 'mode-chip transcription-mode-' + def[0] + (active ? ' selected' : ''), def[1]);
      btn.type = 'button';
      btn.title = def[2];
      btn.addEventListener('click', function () {
        if (p.transcriptionMode === def[0]) return;
        stopGuidedBarAudio();
        p.transcriptionMode = def[0];
        save();
        renderActive();
      });
      row.appendChild(btn);
    });
    return row;
  }

  function appendTempoOverrideRow(box, p, draft) {
    const tempoRow = el('div', 'transcription-tempo-row');
    tempoRow.appendChild(el('span', '', '速度不对？跟着原音频数拍后手动修正：'));
    const tempoInput = document.createElement('input');
    tempoInput.type = 'number';
    tempoInput.min = String(TRANSCRIPTION_MODEL.MIN_TEMPO);
    tempoInput.max = String(TRANSCRIPTION_MODEL.MAX_TEMPO);
    tempoInput.step = '1';
    tempoInput.className = 'transcription-tempo-override';
    tempoInput.setAttribute('aria-label', '手动输入扒谱速度（BPM）');
    tempoInput.placeholder = 'BPM';
    tempoInput.value = draft.bpm.source === 'manual' ? String(draft.bpm.value) : '';
    const tempoApply = el('button', 'ghost small', '按此速度重新生成');
    tempoApply.type = 'button';
    tempoApply.addEventListener('click', function () {
      const value = Number(tempoInput.value);
      if (!isFinite(value) || value < TRANSCRIPTION_MODEL.MIN_TEMPO || value > TRANSCRIPTION_MODEL.MAX_TEMPO) {
        toast('请输入 ' + TRANSCRIPTION_MODEL.MIN_TEMPO + '–' + TRANSCRIPTION_MODEL.MAX_TEMPO + ' 之间的 BPM');
        return;
      }
      generateTranscriptionDraft(value);
    });
    tempoRow.append(tempoInput, tempoApply);
    box.appendChild(tempoRow);
  }

  function renderGuidedBlock(p, draft, box) {
    ensureGuidedState(p);
    const bars = draft.bars || 8;
    const currentBar = Math.max(0, Math.min(bars - 1, Number(p.guidedBar) || 0));
    const decision = p.guidedDecisions[currentBar] || p.guidedDecisions[String(currentBar)] || null;
    const revealed = !!p.guidedRevealedBars[currentBar] || !!p.guidedRevealedBars[String(currentBar)];
    const selection = buildGuidedSelection(p);
    const chord = draft.chords[currentBar] || { label: '', confidence: 0, source: 'inferred' };
    const low = draft.lowConfidenceBars.indexOf(currentBar) !== -1;
    const notesInBar = draft.melody.filter(function (n) { return n.bar === currentBar; });

    box.appendChild(el('p', 'demo-fine guided-intro', '引导练习：一次只处理一个小节。先循环听原声、写下你的判断，再揭示 AI 候选；最终只把你确认或修改的小节写入工程，AI 不替你决定。'));

    const nav = el('div', 'guided-bar-nav');
    for (let bar = 0; bar < bars; bar += 1) {
      const d = p.guidedDecisions[bar] || p.guidedDecisions[String(bar)];
      const status = d ? d.status : '';
      const mark = status === 'confirmed' ? '✓' : (status === 'custom' ? '✎' : (status === 'skipped' ? '↷' : ''));
      const chip = el('button', 'guided-bar-chip' + (bar === currentBar ? ' active' : '') + (status ? ' ' + status : ''),
        '第 ' + (bar + 1) + ' 小节' + (mark ? ' ' + mark : ''));
      chip.type = 'button';
      chip.setAttribute('data-bar', String(bar));
      chip.addEventListener('click', function () {
        stopGuidedBarAudio();
        p.guidedBar = bar;
        save();
        renderActive();
      });
      nav.appendChild(chip);
    }
    box.appendChild(nav);

    const card = el('div', 'guided-bar-card');
    card.setAttribute('data-bar', String(currentBar));
    const cardHead = el('div', 'guided-bar-head');
    cardHead.appendChild(el('h5', '', '第 ' + (currentBar + 1) + ' 小节 · 先听后确认'));
    const tempo = draft.bpm && draft.bpm.value ? draft.bpm.value : 72;
    const barSec = 240 / tempo;
    const startSec = currentBar * barSec;
    const endSec = Math.min(startSec + barSec, (p.audioAnalysis && p.audioAnalysis.features && p.audioAnalysis.features.durationSec) || startSec + barSec);
    cardHead.appendChild(el('span', 'demo-muted', '约 ' + startSec.toFixed(2) + '–' + endSec.toFixed(2) + ' 秒（按 ' + tempo + ' BPM 估算）'));
    card.appendChild(cardHead);

    const listenRow = el('div', 'guided-listen-row');
    const loopBtn = el('button', 'ghost small guided-loop-btn', '循环听第 ' + (currentBar + 1) + ' 小节原声');
    loopBtn.type = 'button';
    loopBtn.title = '循环播放原音频中对应小节的时间段，便于对照听辨';
    loopBtn.addEventListener('click', function () {
      const playing = playGuidedBarAudio(p, currentBar, draft);
      loopBtn.textContent = playing ? '停止循环试听' : '循环听第 ' + (currentBar + 1) + ' 小节原声';
    });
    listenRow.appendChild(loopBtn);
    card.appendChild(listenRow);

    const guessRow = el('div', 'guided-guess-row');
    guessRow.appendChild(el('span', '', '你的判断（可选）：'));
    const guessInput = document.createElement('input');
    guessInput.type = 'text';
    guessInput.className = 'guided-chord-guess';
    guessInput.placeholder = '先写下你听到的和弦，如 G / Am / Cmaj7';
    guessInput.maxLength = 16;
    guessInput.value = p.guidedGuesses[currentBar] || p.guidedGuesses[String(currentBar)] || '';
    guessInput.addEventListener('input', function () {
      p.guidedGuesses[currentBar] = guessInput.value;
      save();
    });
    guessRow.appendChild(guessInput);
    card.appendChild(guessRow);

    if (!revealed) {
      const actions = el('div', 'guided-actions');
      const revealBtn = el('button', 'primary small guided-reveal-btn', '看 AI 提示');
      revealBtn.type = 'button';
      revealBtn.addEventListener('click', function () {
        p.guidedRevealedBars[currentBar] = true;
        logEvent('transcription_hint_revealed', {
          input: { bar: currentBar, userGuess: (p.guidedGuesses[currentBar] || '').trim(), mode: 'guided' },
          output: {
            aiChord: chord.label,
            aiConfidence: chord.confidence,
            melodyCount: notesInBar.length,
            lowConfidence: low
          }
        });
        save();
        renderActive();
      });
      const skipBtn = el('button', 'ghost small guided-skip-btn', '跳过这节');
      skipBtn.type = 'button';
      skipBtn.addEventListener('click', function () {
        recordGuidedDecision(p, draft, currentBar, { status: 'skipped' });
      });
      actions.append(revealBtn, skipBtn);
      card.appendChild(actions);
    } else {
      const candidate = el('div', 'guided-ai-candidate');
      const coverageText = chord.source === 'detected' && typeof chord.coverage === 'number'
        ? ' · 覆盖 ' + Math.round(chord.coverage * 100) + '%'
        : '';
      candidate.appendChild(el('p', 'guided-candidate-line', 'AI 候选和弦：' + chord.label + '（置信度 ' +
        Math.round((chord.confidence || 0) * 100) + '%' + coverageText + (chord.source === 'inferred' ? ' · 推断' : '') + '）' +
        (low ? ' · 待确认' : '')));
      const noteText = notesInBar.length
        ? notesInBar.map(function (n) {
          return DEMO.noteNameFromMidi(n.pitch) + '@格' + (n.step + 1) + (n.confidence < 0.45 ? '?' : '');
        }).join(' ')
        : '（无旋律音）';
      candidate.appendChild(el('p', 'transcription-notes', 'AI 旋律线索：' + noteText));
      const guessValue = (p.guidedGuesses[currentBar] || '').trim();
      if (guessValue) {
        candidate.appendChild(el('p', 'demo-fine', '你的判断：' + guessValue + ' · 请对照原声判断 AI 候选是否可用；不一致时以你听到的为准并可修改。'));
      } else {
        candidate.appendChild(el('p', 'demo-fine', '低置信度时请多听几遍原声；AI 候选只是线索，不是标准答案。'));
      }
      card.appendChild(candidate);

      const customRow = el('div', 'guided-custom-row');
      customRow.appendChild(el('span', '', '我修改的和弦：'));
      const customInput = document.createElement('input');
      customInput.type = 'text';
      customInput.className = 'guided-custom-chord';
      customInput.maxLength = 16;
      customInput.value = guessValue || chord.label || 'C';
      customRow.appendChild(customInput);
      card.appendChild(customRow);

      const actions = el('div', 'guided-actions');
      const confirmBtn = el('button', 'primary small guided-confirm-btn', '确认采用 AI 候选');
      confirmBtn.type = 'button';
      confirmBtn.addEventListener('click', function () {
        recordGuidedDecision(p, draft, currentBar, { status: 'confirmed' });
      });
      const customBtn = el('button', 'ghost small guided-custom-btn', '按我改的和弦采用');
      customBtn.type = 'button';
      customBtn.addEventListener('click', function () {
        const value = customInput.value.trim();
        if (!value) {
          toast('先写下你确认的和弦');
          return;
        }
        recordGuidedDecision(p, draft, currentBar, { status: 'custom', chord: value });
      });
      const skipBtn = el('button', 'ghost small guided-skip-btn', '跳过这节');
      skipBtn.type = 'button';
      skipBtn.addEventListener('click', function () {
        recordGuidedDecision(p, draft, currentBar, { status: 'skipped' });
      });
      const redoBtn = el('button', 'ghost small guided-redo-btn', '重新听辨');
      redoBtn.type = 'button';
      redoBtn.addEventListener('click', function () {
        delete p.guidedRevealedBars[currentBar];
        delete p.guidedRevealedBars[String(currentBar)];
        delete p.guidedDecisions[currentBar];
        delete p.guidedDecisions[String(currentBar)];
        stopGuidedBarAudio();
        save();
        renderActive();
      });
      actions.append(confirmBtn, customBtn, skipBtn, redoBtn);
      card.appendChild(actions);
    }
    box.appendChild(card);

    appendTempoOverrideRow(box, p, draft);

    const summaryRow = el('div', 'guided-summary');
    summaryRow.appendChild(el('p', 'demo-fine', '已确认 ' + (selection.confirmed + selection.custom) + ' 个小节' +
      '（采用 AI 候选 ' + selection.confirmed + ' · 你修改 ' + selection.custom + ' · 跳过 ' + selection.skipped + '）。' +
      '只有你确认/修改的小节会被写入，其余小节保持工程原样。'));
    const adoptBtn = el('button', 'primary small guided-adopt-btn',
      '采用已确认的 ' + selection.selectedBars.length + ' 个小节到 8 小节工程');
    adoptBtn.type = 'button';
    adoptBtn.disabled = selection.selectedBars.length === 0;
    adoptBtn.title = '仅写入已确认/修改的小节；采用前自动保存“采用扒谱草稿前”版本快照';
    adoptBtn.addEventListener('click', function () { adoptTranscriptionDraft(); });
    summaryRow.appendChild(adoptBtn);
    const regenBtn = el('button', 'ghost small', '重新生成辅助草稿');
    regenBtn.type = 'button';
    regenBtn.addEventListener('click', function () { generateTranscriptionDraft(); });
    summaryRow.appendChild(regenBtn);
    box.appendChild(summaryRow);
    return box;
  }

  const AGENT_QUICK_PROMPTS = [
    '根据我的灵感查询相关风格乐段，并安排 8 小节扒谱学习计划',
    '这段音乐有哪些相似技法？其他音乐里怎么用？',
    '给我一份具体练习步骤和验收标准',
    '哪些歌用了借用和弦？我该怎么练？'
  ];

  function makeAgentContext(options) {
    const opts = options || {};
    const route = opts.route || null;
    const analysis = opts.analysis || null;
    const lesson = opts.lesson || null;
    const draft = opts.draft || null;
    const routeTechs = route ? uniqueTechniques(route).map(function (t) {
      return { id: t.id, name: t.name, why: t.why || '', use: t.use || '', confidence: 1 };
    }) : [];
    const lessonTechs = lesson && Array.isArray(lesson.techniques)
      ? lesson.techniques.map(function (t) {
        if (typeof t === 'string') return { id: t, name: DEMO.TECHNIQUES[t] ? DEMO.TECHNIQUES[t].name : t, confidence: 1 };
        return { id: t.id, name: t.name || (DEMO.TECHNIQUES[t.id] ? DEMO.TECHNIQUES[t.id].name : t.id), why: t.why || '', use: t.use || '', confidence: 1 };
      })
      : [];
    const detected = analysis && Array.isArray(analysis.techniques) && analysis.techniques.length
      ? analysis.techniques.map(function (t) { return { id: t.id, name: t.name, confidence: t.confidence }; })
      : (routeTechs.length ? routeTechs : lessonTechs);
    const techNames = detected.map(function (t) {
      return t.name || (DEMO.TECHNIQUES[t.id] ? DEMO.TECHNIQUES[t.id].name : t.id);
    });
    const inspirationText = opts.inspirationText !== undefined
      ? String(opts.inspirationText || '')
      : ((route && route.sourceText) || (lesson && lesson.title) || '');
    const intentKeys = opts.intentKeys !== undefined
      ? opts.intentKeys
      : (route && Array.isArray(route.selectedIntents) ? route.selectedIntents.slice() : []);
    return {
      techniques: DEMO.TECHNIQUES,
      lessons: DEMO.LESSONS,
      fragments: DEMO.FRAGMENTS,
      techniqueLessons: DEMO.TECHNIQUE_LESSONS,
      songCases: window.SONG_CASES || [],
      assetsManifest: TEACHING_ASSETS,
      assetCatalog: ASSET_CATALOG,
      similarMap: window.AudioAnalysis && window.AudioAnalysis.TECHNIQUE_SIMILAR ? window.AudioAnalysis.TECHNIQUE_SIMILAR : {},
      analysis: {
        source: analysis ? 'audio' : (route && route.case ? 'case' : (route ? 'route' : (lesson ? 'lesson' : 'none'))),
        fileName: opts.fileName || '',
        intentLabel: route && route.intentLabel ? route.intentLabel : '',
        inspirationText: inspirationText,
        intentKeys: intentKeys,
        bpm: analysis && analysis.features ? analysis.features.bpm : null,
        keyLabel: analysis && analysis.features && analysis.features.key ? analysis.features.key.label : '',
        techniques: detected,
        techniqueNames: techNames,
        lowConfidenceBars: draft && Array.isArray(draft.lowConfidenceBars) ? draft.lowConfidenceBars.slice() : [],
        melodySource: draft ? draft.melodySource : '',
        currentLessonId: lesson ? lesson.id : ''
      }
    };
  }

  function buildAgentContext(p) {
    return makeAgentContext({
      route: p && p.route ? p.route : null,
      analysis: p && p.audioAnalysis ? p.audioAnalysis : null,
      draft: p && p.transcriptionDraft ? p.transcriptionDraft : null,
      fileName: p ? (p.recordingName || p.fileName || '') : ''
    });
  }

  function buildInspirationTranscriptionPlanFor(route, lesson) {
    if (!AGENT_TOOLS) return null;
    const ctx = makeAgentContext({ route: route || null, lesson: lesson || null });
    const tools = AGENT_TOOLS.createAgentTools(ctx);
    const query = ctx.analysis.inspirationText || '';
    const techniqueIds = (ctx.analysis.techniques || []).map(function (t) { return t.id; }).slice(0, 4);
    return tools.call('build_inspiration_transcription_plan', {
      query: query,
      techniqueIds: techniqueIds,
      intentKeys: ctx.analysis.intentKeys || [],
      bars: 8
    });
  }

  function loadLearningReferenceSegment(audioPath, title, segmentId) {
    if (!audioPath) {
      toast('这个参考乐段没有可载入的音频');
      return;
    }
    const p = state.planner;
    p.step = 2;
    p.mode = p.mode || 'express';
    p.audioError = '';
    p.recordingName = '';
    stopGuidedBarAudio();
    logEvent('transcription_reference_loaded', {
      input: { audioPath: audioPath, title: title || '', segmentId: segmentId || '' },
      output: { source: 'platform_teaching_asset' }
    });
    save();
    showView('planner');
    renderActive();
    loadSampleAudio(audioPath, title || '');
  }

  function renderTranscriptionLearningPlanCard(plan, options) {
    if (!plan || !plan.primarySegment) return null;
    const opts = options || {};
    const seg = plan.primarySegment;
    const box = el('div', 'transcription-plan-card');
    box.setAttribute('data-segment-id', seg.id || '');
    box.appendChild(el('h4', 'transcription-plan-title', opts.heading || '扒谱学习计划（按灵感匹配参考乐段）'));
    const insp = String(plan.inspiration || '').trim();
    if (insp) box.appendChild(el('p', 'demo-fine', '灵感/风格线索：' + insp.slice(0, 120)));
    const metaParts = [];
    if (seg.bpm) metaParts.push('约 ' + seg.bpm + ' BPM');
    if (seg.key) metaParts.push(seg.key);
    if (seg.bars) metaParts.push(seg.bars + ' 小节');
    if (seg.durationSec) metaParts.push(seg.durationSec + ' 秒');
    if (seg.license) metaParts.push('许可：' + seg.license);
    box.appendChild(el('p', 'transcription-plan-segment', '匹配参考乐段：《' + seg.title + '》' +
      (metaParts.length ? '（' + metaParts.join(' · ') + '）' : '')));
    if (seg.reasons && seg.reasons.length) {
      box.appendChild(el('p', 'demo-fine', '匹配原因：' + seg.reasons.slice(0, 3).join('；')));
    }
    if (plan.techniqueNames && plan.techniqueNames.length) {
      box.appendChild(el('p', 'demo-fine', '围绕技法：' + plan.techniqueNames.join('、') + ' · 目标前 ' + plan.targetBars + ' 小节'));
    }
    const steps = plan.steps || [];
    if (steps.length) {
      const ol = document.createElement('ol');
      ol.className = 'transcription-plan-steps';
      steps.forEach(function (step) {
        const li = document.createElement('li');
        li.appendChild(el('b', '', step.title + '：'));
        li.appendChild(document.createTextNode(step.detail));
        ol.appendChild(li);
      });
      box.appendChild(ol);
    }
    const actions = el('div', 'transcription-plan-actions');
    if (seg.audioPath) {
      const loadBtn = el('button', 'primary small transcription-plan-load', '载入参考乐段开始引导扒谱');
      loadBtn.type = 'button';
      loadBtn.title = '载入平台教学参考乐段到路线规划页，分析后按引导模式逐小节扒谱';
      loadBtn.addEventListener('click', function () {
        loadLearningReferenceSegment(seg.audioPath, seg.title, seg.id);
      });
      actions.appendChild(loadBtn);
      const asset = findTeachingAsset(seg.id);
      if (asset) {
        const playBtn = el('button', 'ghost small transcription-plan-play', '试听参考乐段');
        playBtn.type = 'button';
        playBtn.addEventListener('click', function () { playAssetClip(asset); });
        actions.appendChild(playBtn);
      }
    }
    box.appendChild(actions);
    if (plan.linkedLessons && plan.linkedLessons.length) {
      box.appendChild(el('p', 'demo-fine', '关联课程：' + plan.linkedLessons.map(function (l) { return l.title + '（' + (l.duration || '') + '）'; }).join('、')));
    }
    if (plan.cautions && plan.cautions.length) {
      box.appendChild(el('p', 'demo-fine transcription-plan-caution', plan.cautions[0]));
    }
    return box;
  }

  function buildAgentContextSummary(p, context) {
    const ctx = context || buildAgentContext(p);
    const a = ctx.analysis || {};
    const names = (a.techniques || []).map(function (t) {
      return t.name || (DEMO.TECHNIQUES[t.id] ? DEMO.TECHNIQUES[t.id].name : t.id);
    });
    const parts = [];
    if (a.inspirationText) parts.push('灵感原文：' + String(a.inspirationText).slice(0, 160));
    if (a.intentKeys && a.intentKeys.length) parts.push('感受 key：' + a.intentKeys.join(','));
    if (a.intentLabel) parts.push('路线意图：' + a.intentLabel);
    if (a.fileName) parts.push('当前音频：' + a.fileName);
    if (a.keyLabel) parts.push('调性候选：' + a.keyLabel);
    if (a.bpm) parts.push('速度：' + a.bpm + ' BPM');
    parts.push('当前技法：' + (names.length ? names.join('、') : '暂无'));
    if (a.lowConfidenceBars && a.lowConfidenceBars.length) {
      parts.push('扒谱低置信度小节：第 ' + a.lowConfidenceBars.map(function (b) { return Number(b) + 1; }).join('、') + ' 小节');
    }
    return parts.join('；');
  }

  function summarizeAgentToolResult(tool, result) {
    if (!result || typeof result !== 'object') return {};
    if (tool === 'get_current_analysis_context') {
      return {
        source: result.source || 'none',
        detectedTechniques: (result.detectedTechniques || []).map(function (t) { return t.name; })
      };
    }
    if (tool === 'search_similar_techniques') {
      return {
        seeds: (result.seeds || []).map(function (s) { return s.name; }),
        similar: (result.similar || []).map(function (s) { return s.name; }),
        total: result.total || 0
      };
    }
    if (tool === 'find_songs_with_technique') {
      return {
        songs: (result.songs || []).map(function (s) { return s.title; }),
        total: result.total || 0
      };
    }
    if (tool === 'search_lessons') {
      return {
        lessons: (result.lessons || []).map(function (l) { return l.title; }),
        total: result.total || 0
      };
    }
    if (tool === 'get_technique_learning_plan') {
      return {
        techniqueIds: result.techniqueIds || [],
        techniques: (result.techniques || []).map(function (t) { return t.name; }),
        lessonCount: (result.techniques || []).reduce(function (sum, t) { return sum + (t.lessons ? t.lessons.length : 0); }, 0)
      };
    }
    return { total: result.total || 0 };
  }

  function runAgentForPlanner() {
    if (!AGENT_TOOLS || !AGENT_ORCHESTRATOR || !AGENT_CONTRACT) {
      toast('技法调度 Agent 模块未加载');
      return;
    }
    const p = state.planner;
    const input = document.querySelector('.agent-query-input');
    const query = String((input ? input.value : p.agentQuery) || '').trim();
    if (!query) {
      toast('先写下你想问的技法问题，例如“有哪些相似技法？其他音乐里怎么用？我该怎么练？”');
      return;
    }
    if (p.agentLoading) return;
    p.agentQuery = query;
    p.agentLoading = true;
    p.agentRun = null;
    renderActive();
    save();
    const context = buildAgentContext(p);
    const tools = AGENT_TOOLS.createAgentTools(context);
    const contextSummary = buildAgentContextSummary(p, context);
    const useLlm = !!(llmStatus.available && LLM_CLIENT);
    const callLlm = useLlm ? function (prompt) {
      return LLM_CLIENT.callChat(prompt, {
        endpoint: '/api/llm/chat',
        model: llmStatus.model || 'deepseek-chat',
        timeoutMs: 25000
      });
    } : null;
    logEvent('agent_run_started', {
      input: {
        query: query,
        llmAvailable: useLlm,
        techniqueIds: (context.analysis.techniques || []).map(function (t) { return t.id; })
      },
      output: {}
    });
    AGENT_ORCHESTRATOR.run(query, {
      tools: tools,
      context: context,
      contextSummary: contextSummary,
      llmAvailable: useLlm,
      callLlm: callLlm,
      onToolCall: function (entry) {
        logEvent('agent_tool_called', {
          input: { tool: entry.tool, args: entry.args || {} },
          output: entry.ok
            ? { ok: true, summary: summarizeAgentToolResult(entry.tool, entry.result) }
            : { ok: false, error: entry.error || '' }
        });
      }
    }).then(function (run) {
      const current = state.planner;
      current.agentLoading = false;
      if (current.agentQuery !== query) return;
      current.agentRun = run;
      logEvent('agent_run_completed', {
        input: { query: query, llmRequested: run.llmRequested },
        output: {
          source: run.source,
          answerSource: run.answerSource,
          tools: (run.toolResults || []).map(function (r) { return { tool: r.tool, ok: r.ok }; }),
          errors: (run.errors || []).slice(0, 4),
          headline: run.answer ? run.answer.headline : ''
        }
      });
      save();
      renderActive();
      toast('调度完成：' + (run.answer && run.answer.headline ? run.answer.headline : '已生成建议'));
    }).catch(function (err) {
      const current = state.planner;
      current.agentLoading = false;
      const message = err && err.message ? err.message : String(err);
      logEvent('agent_run_failed', { input: { query: query }, output: { error: message } });
      save();
      renderActive();
      toast('调度失败：' + message);
    });
  }

  function renderAgentRun(run) {
    const box = el('div', 'agent-run');
    const sourceText = run.source === 'llm'
      ? 'LLM 只读规划'
      : (run.source === 'fallback' ? '规则回退调度（LLM 规划失败/未通过只读校验）' : '规则只读调度（LLM 未连接）');
    const answerText = run.answerSource === 'llm' ? 'LLM 只读汇总' : '确定性汇总';
    box.appendChild(el('p', 'demo-fine agent-run-source', '调度来源：' + sourceText + ' · 回答来源：' + answerText + ' · 全程只读'));
    if (run.errors && run.errors.length) {
      box.appendChild(el('p', 'demo-fine agent-errors', '回退/校验记录：' + run.errors.slice(0, 3).join('；')));
    }
    const answer = run.answer || {};
    box.appendChild(el('h5', 'agent-answer-headline', answer.headline || '调度结果'));
    box.appendChild(el('p', 'agent-answer-explanation', answer.explanation || ''));
    if (answer.practiceSteps && answer.practiceSteps.length) {
      box.appendChild(el('h5', '', '具体练习步骤（需要你自己动手完成）'));
      const ol = document.createElement('ol');
      ol.className = 'agent-practice-steps';
      answer.practiceSteps.forEach(function (step) { ol.appendChild(el('li', '', step)); });
      box.appendChild(ol);
    }
    if (answer.cautions && answer.cautions.length) {
      const ul = document.createElement('ul');
      ul.className = 'agent-cautions';
      answer.cautions.forEach(function (line) { ul.appendChild(el('li', '', line)); });
      box.appendChild(ul);
    }
    if (answer.citations && answer.citations.length) {
      const cites = el('div', 'keyword-row agent-citations');
      answer.citations.forEach(function (cite) {
        cites.appendChild(el('span', 'keyword', cite.type + '：' + cite.name));
      });
      box.appendChild(cites);
    }

    const results = run.toolResults || [];
    const contextRes = results.filter(function (r) { return r.tool === 'get_current_analysis_context' && r.ok; })[0];
    const similarRes = results.filter(function (r) { return r.tool === 'search_similar_techniques' && r.ok; })[0];
    const songRes = results.filter(function (r) { return r.tool === 'find_songs_with_technique' && r.ok; })[0];
    const planRes = results.filter(function (r) { return r.tool === 'get_technique_learning_plan' && r.ok; })[0];
    const lessonRes = results.filter(function (r) { return r.tool === 'search_lessons' && r.ok; })[0];
    const refsRes = results.filter(function (r) { return r.tool === 'find_reference_segments_for_inspiration' && r.ok; })[0];
    const txPlanRes = results.filter(function (r) { return r.tool === 'build_inspiration_transcription_plan' && r.ok; })[0];

    if (contextRes && contextRes.result.detectedTechniques && contextRes.result.detectedTechniques.length) {
      const row = el('div', 'keyword-row agent-context-row');
      row.appendChild(el('span', 'demo-muted', '当前上下文技法：'));
      contextRes.result.detectedTechniques.forEach(function (t) {
        row.appendChild(el('span', 'keyword', t.name + (t.confidence !== null && t.confidence !== undefined ? ' ' + Math.round(t.confidence * 100) + '%' : '')));
      });
      box.appendChild(row);
    }

    if (txPlanRes && txPlanRes.result && txPlanRes.result.primarySegment) {
      const sec = el('div', 'agent-section');
      const planCard = renderTranscriptionLearningPlanCard(txPlanRes.result, { heading: '扒谱学习计划（按灵感匹配参考乐段）' });
      if (planCard) sec.appendChild(planCard);
      box.appendChild(sec);
    } else if (refsRes && refsRes.result && refsRes.result.segments && refsRes.result.segments.length) {
      const sec = el('div', 'agent-section');
      sec.appendChild(el('h5', '', '相关风格参考乐段（平台 CC0/示例音频）'));
      const list = el('div', 'agent-similar-list');
      refsRes.result.segments.forEach(function (seg) {
        const row = el('div', 'agent-similar-item');
        row.appendChild(el('p', 'agent-item-title', '《' + seg.title + '》' + (seg.bpm ? ' · ' + seg.bpm + ' BPM' : '') + (seg.key ? ' · ' + seg.key : '') + (seg.bars ? ' · ' + seg.bars + ' 小节' : '')));
        if (seg.description) row.appendChild(el('p', 'demo-fine', seg.description));
        if (seg.reasons && seg.reasons.length) row.appendChild(el('p', 'demo-fine', '匹配原因：' + seg.reasons.join('；')));
        if (seg.audioPath) {
          const playBtn = el('button', 'ghost small', '试听参考乐段');
          playBtn.type = 'button';
          playBtn.addEventListener('click', function () { loadLearningReferenceSegment(seg.audioPath, seg.title, seg.id); });
          row.appendChild(playBtn);
        }
        list.appendChild(row);
      });
      sec.appendChild(list);
      box.appendChild(sec);
    }

    if (similarRes) {
      const sec = el('div', 'agent-section');
      sec.appendChild(el('h5', '', '相似 / 可替换技法（平台技法库）'));
      const list = el('div', 'agent-similar-list');
      (similarRes.result.similar || []).forEach(function (item) {
        const row = el('div', 'agent-similar-item');
        row.appendChild(el('p', 'agent-item-title', item.name + ' · ' + item.relation + (item.from ? '（来自「' + item.from + '」）' : '')));
        row.appendChild(el('p', 'demo-fine', item.why + ' · ' + item.use));
        if (item.lessons && item.lessons.length) {
          row.appendChild(el('p', 'demo-fine', '对应课程：' + item.lessons.map(function (l) { return l.title; }).join('、')));
        }
        if (item.songCases && item.songCases.length) {
          row.appendChild(el('p', 'demo-fine', '其他音乐：' + item.songCases.map(function (s) { return s.title; }).join('、')));
        }
        list.appendChild(row);
      });
      if (!list.children.length) list.appendChild(el('p', 'demo-fine', similarRes.result.note || '暂无相似技法'));
      sec.appendChild(list);
      box.appendChild(sec);
    }

    if (songRes) {
      const sec = el('div', 'agent-section');
      sec.appendChild(el('h5', '', '其他音乐里的相似用法（文字案例）'));
      const list = el('div', 'agent-song-list');
      (songRes.result.songs || []).forEach(function (song) {
        const row = el('div', 'agent-song-item');
        row.appendChild(el('p', 'agent-item-title', song.title + (song.source ? ' · ' + song.source : '') + (song.expression ? ' · ' + song.expression : '')));
        if (song.matchedTechniques && song.matchedTechniques.length) {
          row.appendChild(el('p', 'demo-fine', '命中技法：' + song.matchedTechniques.map(function (t) { return t.name; }).join('、')));
        }
        if (song.keyPoints && song.keyPoints.length) row.appendChild(el('p', 'demo-fine', '要点：' + song.keyPoints.join(' / ')));
        if (song.practiceGoal) row.appendChild(el('p', 'demo-fine', '可练目标：' + song.practiceGoal));
        if (song.productionNote) row.appendChild(el('p', 'demo-fine', '制作提示：' + song.productionNote));
        list.appendChild(row);
      });
      if (!list.children.length) list.appendChild(el('p', 'demo-fine', songRes.result.note || '暂无匹配案例'));
      sec.appendChild(list);
      box.appendChild(sec);
    }

    function appendLessonCard(container, lesson) {
      const card = el('div', 'agent-plan-lesson');
      card.setAttribute('data-lesson-id', lesson.id || '');
      card.appendChild(el('p', 'agent-item-title', lesson.title + (lesson.duration ? ' · ' + lesson.duration : '') + (lesson.outcome ? ' · 目标：' + lesson.outcome : '')));
      if (lesson.why) card.appendChild(el('p', 'demo-fine', lesson.why));
      if (lesson.steps && lesson.steps.length) {
        const ol = document.createElement('ol');
        ol.className = 'agent-lesson-steps';
        lesson.steps.forEach(function (step) { ol.appendChild(el('li', '', step)); });
        card.appendChild(ol);
      }
      if (lesson.listeningPrompt) card.appendChild(el('p', 'demo-fine', '聆听提示：' + lesson.listeningPrompt));
      if (lesson.successCriteria) card.appendChild(el('p', 'demo-fine', '完成标准：' + lesson.successCriteria));
      if (lesson.asset) {
        const assetObj = findTeachingAsset(lesson.asset.id);
        if (assetObj) {
          const playBtn = el('button', 'ghost small agent-play-asset', '试听教学片段：' + lesson.asset.title);
          playBtn.type = 'button';
          playBtn.addEventListener('click', function () { playAssetClip(assetObj); });
          card.appendChild(playBtn);
        }
      }
      container.appendChild(card);
    }

    if (planRes && planRes.result.techniques && planRes.result.techniques.length) {
      const sec = el('div', 'agent-section');
      sec.appendChild(el('h5', '', '具体学习计划（课程步骤 + 聆听提示 + 验收标准）'));
      planRes.result.techniques.forEach(function (tech) {
        const item = el('div', 'agent-plan-technique');
        item.setAttribute('data-technique-id', tech.id);
        item.appendChild(el('p', 'agent-item-title', tech.name + ' · ' + tech.why));
        item.appendChild(el('p', 'demo-fine', '做法：' + tech.use));
        if (tech.refFragment) {
          item.appendChild(el('p', 'demo-fine', '参考片段：' + tech.refFragment.title + (tech.refFragment.annotation ? ' · ' + tech.refFragment.annotation : '')));
        }
        if (tech.practiceSteps && tech.practiceSteps.length) {
          const ol = document.createElement('ol');
          ol.className = 'agent-practice-steps';
          tech.practiceSteps.forEach(function (step) { ol.appendChild(el('li', '', step)); });
          item.appendChild(ol);
        }
        if (tech.listeningPrompt) item.appendChild(el('p', 'demo-fine', '聆听提示：' + tech.listeningPrompt));
        if (tech.successCriteria) item.appendChild(el('p', 'demo-fine', '完成标准：' + tech.successCriteria));
        (tech.lessons || []).forEach(function (lesson) { appendLessonCard(item, lesson); });
        if (tech.songCases && tech.songCases.length) {
          item.appendChild(el('p', 'demo-fine', '其他音乐：' + tech.songCases.map(function (s) { return s.title; }).join('、')));
        }
        sec.appendChild(item);
      });
      box.appendChild(sec);
    } else if (lessonRes && lessonRes.result.lessons && lessonRes.result.lessons.length) {
      const sec = el('div', 'agent-section');
      sec.appendChild(el('h5', '', '匹配到的课程'));
      lessonRes.result.lessons.forEach(function (lesson) { appendLessonCard(sec, lesson); });
      box.appendChild(sec);
    }

    const trace = document.createElement('details');
    trace.className = 'agent-trace';
    const summary = document.createElement('summary');
    summary.textContent = '查看调度轨迹（' + results.length + ' 个只读工具调用）';
    trace.appendChild(summary);
    const pre = document.createElement('pre');
    pre.textContent = JSON.stringify({
      planSource: run.plan ? run.plan.source : run.source,
      toolCalls: (run.plan ? run.plan.toolCalls : []).map(function (c) { return { tool: c.tool, args: c.args, reason: c.reason }; }),
      toolResults: results.map(function (r) {
        return {
          tool: r.tool,
          ok: r.ok,
          error: r.error || '',
          summary: r.ok ? summarizeAgentToolResult(r.tool, r.result) : null
        };
      }),
      errors: run.errors || []
    }, null, 2);
    trace.appendChild(pre);
    box.appendChild(trace);
    return box;
  }

  function renderAgentPanel(p) {
    const box = el('div', 'agent-panel');
    box.appendChild(el('h4', 'agent-title', '技法学习调度 Agent（只读工具调度）'));
    box.appendChild(el('p', 'demo-fine', '把当前音频/路线检测到的技法作为起点：查询其他音乐里的相似技法，并调度平台课程步骤、聆听提示、验收标准和教学片段。所有工具只读，不会修改工程/参数或生成音频。'));
    const loaded = !!(AGENT_CONTRACT && AGENT_TOOLS && AGENT_ORCHESTRATOR);
    const modeText = !loaded
      ? '调度 Agent 模块未加载'
      : (llmStatus.available
        ? '调度模式：LLM 只读规划（只能选择白名单只读工具；越权/失败自动回退规则调度）'
        : '调度模式：规则只读调度（LLM 未连接；同一组只读工具，结果可追溯）');
    box.appendChild(el('p', 'demo-fine agent-mode-status ' + (llmStatus.available && loaded ? 'llm-on' : 'llm-off'), modeText));
    const prompts = el('div', 'keyword-row agent-quick-prompts');
    AGENT_QUICK_PROMPTS.forEach(function (text) {
      const chip = el('button', 'candidate-chip', text);
      chip.type = 'button';
      chip.addEventListener('click', function () {
        p.agentQuery = text;
        const input = document.querySelector('.agent-query-input');
        if (input) input.value = text;
        save();
      });
      prompts.appendChild(chip);
    });
    box.appendChild(prompts);
    const row = el('div', 'agent-query-row');
    const textarea = document.createElement('textarea');
    textarea.className = 'agent-query-input';
    textarea.rows = 2;
    textarea.placeholder = '例如：这段音乐有哪些相似技法？其他音乐里怎么用？我具体该怎么练？';
    textarea.value = p.agentQuery || '';
    textarea.addEventListener('input', function () {
      p.agentQuery = textarea.value;
      save();
    });
    row.appendChild(textarea);
    const runBtn = el('button', 'primary small agent-run-btn', p.agentLoading ? '调度中…' : '调度技法助手');
    runBtn.type = 'button';
    runBtn.disabled = !loaded || !!p.agentLoading;
    runBtn.addEventListener('click', function () { runAgentForPlanner(); });
    row.appendChild(runBtn);
    box.appendChild(row);
    if (p.agentLoading) box.appendChild(el('p', 'demo-fine agent-loading', '正在调度只读工具…'));
    if (p.agentRun) box.appendChild(renderAgentRun(p.agentRun));
    return box;
  }

  function renderPlannerForm(shell) {
    const p = state.planner;
    const card = el('div', 'demo-card planner-form');

    const textField = el('label', 'field');
    const audioSource = p.routeSource === 'audio' && p.audioAnalysis;
    textField.appendChild(el('span', '', audioSource
      ? '补充一句你想表达什么（可选）'
      : (p.mode === 'make' ? '你想要的音乐是什么样？' : p.mode === 'express' ? '你想表达什么？' : '你的灵感是什么？')));
    const textarea = document.createElement('textarea');
    textarea.value = p.text;
    textarea.placeholder = audioSource
      ? '音频分析已经给出候选；也可以补充一句话，帮助细化课程。'
      : (p.mode === 'make'
        ? '例如：我想要一种温柔但有前进感的电子氛围，慢一点。'
        : p.mode === 'express'
          ? '例如：我想对一个人说对不起，但不想太直接。'
          : '例如：我有一段 10 秒的哼唱 / 一张雨天的照片 / 一句“我还在”。');
    textarea.addEventListener('input', function () {
      p.text = textarea.value;
      save();
    });
    textarea.addEventListener('change', function () {
      logEvent('planner_text_committed', {
        input: { text: textarea.value, mode: p.mode, level: p.level, target: p.target },
        output: {}
      });
    });
    textField.appendChild(textarea);
    card.appendChild(textField);

    const row = el('div', 'form-row');
    row.appendChild(makePlannerSelect('你现在的水平', p.level, ['完全零基础', '会一点乐器', '用过 DAW', '能独立做歌'], function (value) {
      p.level = value;
      save();
    }));
    row.appendChild(makePlannerSelect('你想做到什么程度', p.target, ['8 小节草稿', '30 秒副歌', '完整 3 分钟歌', '纯音乐'], function (value) {
      p.target = value;
      save();
    }));
    card.appendChild(row);

    const upload = el('div', 'upload-box');
    upload.appendChild(el('p', 'demo-muted', '可选：参考曲段 / 音频 / 录音。上传或录音后会在浏览器本地解码做真实音频特征分析；若本机只读音频模型服务可用，会额外在本机内存中做复音音符识别；音频不会上传云端。'));
    // 版权与授权确认（上传/录音前必须勾选；可选模型训练授权为独立 scope，默认关闭）
    const consentBox = el('div', 'upload-consent-box');
    const rightsLabel = el('label', 'consent-check');
    const rightsInput = document.createElement('input');
    rightsInput.type = 'checkbox';
    rightsInput.className = 'upload-rights-consent';
    rightsInput.setAttribute('aria-label', '音频上传/录音版权与授权确认');
    rightsInput.checked = hasConsent('audio_rights');
    rightsInput.addEventListener('change', function () {
      updateConsent('audio_rights', rightsInput.checked, 'planner_upload');
      toast(rightsInput.checked ? '已确认仅上传/录制你有权使用的音频，仅用于个人学习分析' : '已取消音频上传/录音授权确认');
    });
    rightsLabel.appendChild(rightsInput);
    rightsLabel.appendChild(document.createTextNode('我确认：对该音频拥有权利或已获得合法授权；仅用于个人学习分析，不公开传播未授权内容。'));
    consentBox.appendChild(rightsLabel);
    consentBox.appendChild(buildPolicyDetails());
    upload.appendChild(consentBox);
    const uploadActions = el('div', 'upload-actions');

    const fileLabel = el('label', 'ghost small', '上传参考曲/音频');
    fileLabel.style.cursor = 'pointer';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = AUDIO_FILE_ACCEPT;
    fileInput.className = 'planner-audio-file-input';
    fileInput.style.position = 'absolute';
    fileInput.style.left = '-9999px';
    fileInput.style.width = '1px';
    fileInput.style.height = '1px';
    fileInput.style.opacity = '0';
    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!ensureAudioRightsConsent('planner_upload')) {
        fileInput.value = '';
        return;
      }
      if (file.size > 40 * 1024 * 1024) {
        toast('文件太大（上限 40MB），剪一个 60 秒以内的片段');
        fileInput.value = '';
        return;
      }
      p.fileName = file.name;
      p.audioUrl = URL.createObjectURL(file);
      p.recordingName = '';
      p.audioError = '';
      startAudioAnalysis(file);
    });
    fileLabel.appendChild(fileInput);
    uploadActions.appendChild(fileLabel);

    const sampleBtn = el('button', 'ghost small', '没灵感？载入示例片段并分析（平台合成素材）');
    sampleBtn.title = '平台原创合成示例音频（非商业歌曲），无需上传授权';
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', function () { loadSampleAudio(); });
    uploadActions.appendChild(sampleBtn);

    const melodySampleBtn = el('button', 'ghost small', '载入单音旋律试扒谱');
    melodySampleBtn.type = 'button';
    melodySampleBtn.addEventListener('click', function () { loadSampleAudio('samples/demo-monophonic-melody.wav'); });
    uploadActions.appendChild(melodySampleBtn);

    const recordBtn = el('button', 'ghost small', recorder && recorder.mediaRecorder && recorder.mediaRecorder.state === 'recording' ? '停止录音' : '开始录音');
    recordBtn.type = 'button';
    recordBtn.addEventListener('click', toggleRecording);
    uploadActions.appendChild(recordBtn);

    if (p.fileName || p.recordingName) {
      const name = p.recordingName || p.fileName;
      const clearBtn = el('button', 'ghost small', '移除');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', function () {
        stopGuidedBarAudio();
        audioJobId += 1;
        p.fileName = '';
        p.recordingName = '';
        p.audioUrl = '';
        p.audioAnalysis = null;
        p.audioAnalyzing = false;
        p.audioModelAnalyzing = false;
        p.audioError = '';
        p.transcriptionDraft = null;
        p.transcriptionTempoOverride = null;
        resetGuidedState(p);
        p.audioSelectedIntents = [];
        if (p.routeSource === 'audio') p.routeSource = 'text';
        renderActive();
        save();
      });
      uploadActions.appendChild(clearBtn);
      upload.appendChild(el('div', 'upload-status', '已接收：' + name + (p.audioAnalyzing ? '（正在本地分析…）' : '（已在本地解码分析）')));
      if (p.audioError) upload.appendChild(el('div', 'upload-status audio-error', '分析失败：' + p.audioError));
      if (p.audioUrl) {
        const player = document.createElement('audio');
        player.controls = true;
        player.src = p.audioUrl;
        player.style.width = '100%';
        player.style.marginTop = '8px';
        upload.appendChild(player);
      }
    }
    upload.appendChild(uploadActions);
    card.appendChild(upload);

    if (p.audioAnalysis) {
      card.appendChild(renderAudioAnalysisBlock(p.audioAnalysis, {
        selectedKeys: p.audioSelectedIntents,
        concealAnswers: p.transcriptionMode === 'guided',
        onExportMelody: exportMelodyMidi,
        onExportAnalysis: exportAudioAnalysisReport,
        onToggle: function (cand) {
          const index = p.audioSelectedIntents.indexOf(cand.key);
          if (index !== -1) {
            if (p.audioSelectedIntents.length === 1) {
              toast('至少保留一个音频候选感受；也可以移除音频改用文字');
              return;
            }
            p.audioSelectedIntents.splice(index, 1);
          } else {
            p.audioSelectedIntents.push(cand.key);
          }
          renderActive();
          save();
        }
      }));
      card.appendChild(renderTranscriptionBlock(p));
    }

    const footer = el('div', 'planner-footer');
    const back = el('button', 'ghost small', '上一步');
    back.type = 'button';
    back.addEventListener('click', function () { p.step = 1; renderActive(); save(); });
    const analyzeLabel = p.analyzing
      ? 'AI 分析中…'
      : (llmStatus.available && !p.audioAnalysis ? '分析我的意图（LLM 只读）' : '分析我的意图');
    const analyze = el('button', p.audioAnalysis ? 'ghost small' : 'primary', analyzeLabel);
    analyze.type = 'button';
    analyze.disabled = !!p.analyzing;
    analyze.addEventListener('click', function () {
      if (p.analyzing) return;
      if (p.text.trim().length < 4) {
        toast('先写一句话，哪怕只有几个字');
        textarea.focus();
        return;
      }
      p.text = textarea.value.trim();
      p.routeSource = 'text';
      p.caseId = '';
      analyzePlannerText();
    });
    footer.appendChild(back);
    footer.appendChild(analyze);
    if (p.audioAnalysis) {
      const audioRouteBtn = el('button', 'primary', '用音频分析生成路线');
      audioRouteBtn.type = 'button';
      audioRouteBtn.addEventListener('click', function () {
        if (!p.audioSelectedIntents.length) {
          toast('先点选至少一个音频候选感受');
          return;
        }
        p.routeSource = 'audio';
        p.selectedIntents = p.audioSelectedIntents.slice();
        p.route = buildPlannerRoute(p.selectedIntents);
        p.route.progress = { completed: [], active: null };
        p.step = 3;
        logEvent('route_generated', {
          input: {
            source: 'audio',
            fileName: p.fileName || p.recordingName || '',
            analysis: p.audioAnalysis ? {
              bpm: p.audioAnalysis.features.bpm,
              key: p.audioAnalysis.features.key.label,
              chordProgression: p.audioAnalysis.features.chordProgression,
              topTechniques: p.audioAnalysis.techniques.slice(0, 5).map(function (t) { return t.id; }),
              candidates: p.audioAnalysis.expression.candidates
            } : null,
            selectedIntents: p.selectedIntents.slice(),
            level: p.level,
            target: p.target
          },
          output: {
            routeId: p.route.id,
            intentLabel: p.route.intentLabel,
            lessons: p.route.lessons.map(function (l) { return l.id; })
          }
        });
        renderActive();
        save();
      });
      footer.appendChild(audioRouteBtn);
    }
    card.appendChild(footer);
    shell.appendChild(card);
  }

  function makePlannerSelect(label, value, options, onChange) {
    const field = el('label', 'field');
    field.appendChild(el('span', '', label));
    const select = document.createElement('select');
    options.forEach(function (option) {
      const node = document.createElement('option');
      node.value = option;
      node.textContent = option;
      select.appendChild(node);
    });
    select.value = value;
    select.addEventListener('change', function () { onChange(select.value); });
    field.appendChild(select);
    return field;
  }

  function renderPlannerAnalysis(shell) {
    const p = state.planner;
    const route = p.route;
    if (!route) { p.step = 2; renderActive(); return; }
    if (!Array.isArray(p.selectedIntents) || !p.selectedIntents.length) {
      p.selectedIntents = (route.selectedIntents || [route.intentKey]).slice();
    }

    const card = el('div', 'demo-card');
    const head = el('div', 'demo-section-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '我先猜一猜'));
    title.appendChild(el('h2', '', route.intentLabel));
    head.appendChild(title);
    const headMeta = el('div', 'analysis-head-meta');
    headMeta.appendChild(el('span', 'demo-muted', route.modeLabel));
    if (route.ai && route.ai.source === 'llm') {
      headMeta.appendChild(el('span', 'llm-badge llm-on', 'LLM 只读分析' + (route.ai.model ? ' · ' + route.ai.model : '')));
    } else if (route.ai && route.ai.source) {
      headMeta.appendChild(el('span', 'llm-badge llm-off', '规则分析（' + (route.ai.source === 'rules' ? 'LLM 未连接' : 'LLM 回退') + '）'));
    }
    head.appendChild(headMeta);
    card.appendChild(head);

    if (route.case) {
      const caseBox = el('div', 'analysis-block case-banner');
      caseBox.appendChild(el('h4', '', '真实歌曲案例：' + route.case.title + '（' + route.case.source + '）'));
      caseBox.appendChild(el('p', '', '核心表达：' + route.case.expression + ' · 讲解要点：' + (route.case.keyPoints || []).join(' / ')));
      caseBox.appendChild(el('p', 'demo-fine', '8 小节练习：' + route.case.practiceGoal +
        (route.case.progressionTemplate ? '（进入课程后可在编辑器“套用常见进行”里选对应模板）' : '')));
      card.appendChild(caseBox);
    }

    const grid = el('div', 'analysis-grid');
    const read = el('div', 'analysis-block');
    read.appendChild(el('h4', '', '我猜你可能在表达'));
    read.appendChild(el('p', '', route.summary));
    const keywords = el('div', 'keyword-row');
    route.keywords.forEach(function (word) { keywords.appendChild(el('span', 'keyword', word)); });
    read.appendChild(keywords);
    read.appendChild(el('p', 'demo-fine', '不一定准。你可以改，也可以多选。'));
    grid.appendChild(read);

    const candidatesBlock = el('div', 'analysis-block');
    candidatesBlock.appendChild(el('h4', '', '更像哪一个？'));
    const candidateRow = el('div', 'candidate-row');
    const options = (route.candidates || []).concat([{ key: 'uncertain', label: '说不清 / 混合', score: null }]);
    options.forEach(function (cand) {
      const selected = p.selectedIntents.indexOf(cand.key) !== -1;
      const chip = el('button', 'candidate-chip' + (selected ? ' selected' : ''));
      chip.type = 'button';
      chip.appendChild(el('span', '', cand.label));
      if (cand.score !== null && cand.score !== undefined) chip.appendChild(el('b', '', cand.score + '%'));
      chip.addEventListener('click', function () {
        const index = p.selectedIntents.indexOf(cand.key);
        if (index !== -1) {
          if (p.selectedIntents.length === 1) {
            toast('至少保留一个感受；也可以选“说不清”');
            return;
          }
          p.selectedIntents.splice(index, 1);
        } else {
          p.selectedIntents.push(cand.key);
        }
        p.route = buildPlannerRoute(p.selectedIntents);
        p.route.progress = { completed: [], active: null };
        logEvent('intent_toggled', {
          input: { intent: cand.key, previousSelected: p.selectedIntents.filter(function (k) { return k !== cand.key; }) },
          output: { selectedIntents: p.selectedIntents.slice(), routeId: p.route.id, lessons: p.route.lessons.map(function (l) { return l.id; }) }
        });
        renderActive();
        save();
      });
      candidateRow.appendChild(chip);
    });
    candidatesBlock.appendChild(candidateRow);
    candidatesBlock.appendChild(el('p', 'demo-fine', '多选会合并对应的技法；选“说不清”会走更通用的路线。'));
    grid.appendChild(candidatesBlock);
    card.appendChild(grid);

    const axesBlock = el('div', 'analysis-block');
    axesBlock.appendChild(el('h4', '', '表达轴（不是标签）'));
    const axes = route.axes || {};
    const axisDefs = [
      ['brightness', '暗', '明'],
      ['warmth', '冷', '暖'],
      ['density', '疏', '密'],
      ['tension', '松', '紧'],
      ['distance', '近', '远'],
      ['roughness', '细', '粗']
    ];
    const axisGrid = el('div', 'axis-grid');
    axisDefs.forEach(function (def) {
      const value = typeof axes[def[0]] === 'number' ? axes[def[0]] : 0;
      const row = el('div', 'axis-row');
      row.appendChild(el('span', 'axis-label', def[1]));
      const bar = el('div', 'axis-bar');
      const dot = el('i', 'axis-dot');
      dot.style.left = Math.round(((value + 1) / 2) * 100) + '%';
      bar.appendChild(dot);
      row.appendChild(bar);
      row.appendChild(el('span', 'axis-label', def[2]));
      axisGrid.appendChild(row);
    });
    axesBlock.appendChild(axisGrid);
    axesBlock.appendChild(el('p', 'demo-fine', '同一个感受可以同时偏冷、偏疏、偏紧；它不是单选题。'));
    card.appendChild(axesBlock);

    const grade = el('div', 'analysis-block');
    grade.appendChild(el('h4', '', '路线分级'));
    grade.appendChild(el('p', '', route.level + ' × ' + route.target + ' → ' + route.lessons.length + ' 节课。'));
    grade.appendChild(el('p', '', '不按固定风格选课，按你想表达的东西反推技法。'));
    card.appendChild(grade);

    const audioTechs = route.audio && Array.isArray(route.audio.techniques) ? route.audio.techniques : [];
    const caseTechs = route.case && Array.isArray(route.case.techniques)
      ? route.case.techniques.map(function (id) { return DEMO.TECHNIQUES[id]; }).filter(Boolean)
      : [];
    const techBlock = el('div', 'analysis-block');
    techBlock.appendChild(el('h4', '', audioTechs.length
      ? '音频实测技法 → 路线课程'
      : caseTechs.length ? '真实歌曲案例 → 技法 → 路线课程' : '感受 → 技法'));
    const techList = el('div', 'tech-list');
    if (audioTechs.length) {
      audioTechs.slice(0, 5).forEach(function (item) {
        const def = DEMO.TECHNIQUES[item.id];
        if (!def) return;
        const row = el('div', 'tech-row');
        row.appendChild(el('h5', '', def.name + ' · ' + Math.round(item.confidence * 100) + '%'));
        row.appendChild(el('p', '', def.why + ' · ' + def.use));
        techList.appendChild(row);
      });
      techBlock.appendChild(techList);
      techBlock.appendChild(el('p', 'demo-fine', '路线课程还会覆盖：' + uniqueTechniques(route).slice(0, 5).map(function (t) { return t.name; }).join('、')));
    } else if (caseTechs.length) {
      caseTechs.slice(0, 6).forEach(function (tech) {
        const row = el('div', 'tech-row');
        row.appendChild(el('h5', '', tech.name));
        row.appendChild(el('p', '', tech.why + ' · ' + tech.use));
        techList.appendChild(row);
      });
      techBlock.appendChild(techList);
      techBlock.appendChild(el('p', 'demo-fine', '路线课程还会覆盖：' + uniqueTechniques(route).slice(0, 5).map(function (t) { return t.name; }).join('、')));
    } else {
      uniqueTechniques(route).slice(0, 6).forEach(function (tech) {
        const row = el('div', 'tech-row');
        row.appendChild(el('h5', '', tech.name));
        row.appendChild(el('p', '', tech.why + ' · ' + tech.use));
        techList.appendChild(row);
      });
      techBlock.appendChild(techList);
    }
    card.appendChild(techBlock);

    if (AGENT_TOOLS) {
      const plan = buildInspirationTranscriptionPlanFor(route, null);
      const planCard = renderTranscriptionLearningPlanCard(plan, { heading: '本路线的扒谱学习计划（按灵感匹配参考乐段）' });
      if (planCard) card.appendChild(planCard);
    }

    if (p.audioAnalysis) {
      card.appendChild(renderAudioAnalysisBlock(p.audioAnalysis, {
        selectedKeys: p.audioSelectedIntents,
        concealAnswers: p.transcriptionMode === 'guided',
        onExportMelody: exportMelodyMidi,
        onExportAnalysis: exportAudioAnalysisReport
      }));
      card.appendChild(renderTranscriptionBlock(p));
    }
    if (AGENT_CONTRACT && AGENT_TOOLS && AGENT_ORCHESTRATOR) {
      card.appendChild(renderAgentPanel(p));
    }

    const footer = el('div', 'planner-footer');
    const back = el('button', 'ghost small', '改一改');
    back.type = 'button';
    back.addEventListener('click', function () { p.step = 2; renderActive(); save(); });
    const next = el('button', 'primary', '生成学习路线');
    next.type = 'button';
    next.addEventListener('click', function () {
      p.route = buildPlannerRoute(p.selectedIntents);
      p.route.progress = { completed: [], active: null };
      p.step = 4;
      logEvent('route_confirmed', {
        input: { source: p.route.mode, selectedIntents: p.selectedIntents.slice(), text: p.text, level: p.level, target: p.target },
        output: {
          routeId: p.route.id,
          intentLabel: p.route.intentLabel,
          lessons: p.route.lessons.map(function (l) { return l.id; })
        }
      });
      renderActive();
      save();
    });
    footer.append(back, next);
    card.appendChild(footer);
    shell.appendChild(card);
  }

  function renderPlannerRoute(shell) {
    const p = state.planner;
    const route = p.route;
    if (!route) { p.step = 2; renderActive(); return; }
    const card = el('div', 'demo-card');
    const head = el('div', 'route-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '学习路线'));
    title.appendChild(el('h2', '', route.title));
    title.appendChild(el('p', 'demo-muted', route.summary));
    head.appendChild(title);
    const restart = el('button', 'ghost small', '重新规划');
    restart.type = 'button';
    restart.addEventListener('click', function () {
      p.step = 1;
      p.mode = null;
      p.text = '';
      p.caseId = '';
      p.routeSource = 'text';
      p.route = null;
      renderActive();
      save();
    });
    head.appendChild(restart);
    card.appendChild(head);

    const meta = el('div', 'route-meta');
    meta.appendChild(el('span', '', route.intentLabel));
    meta.appendChild(el('span', '', route.level));
    meta.appendChild(el('span', '', route.target));
    meta.appendChild(el('span', '', route.lessons.length + ' 节课'));
    card.appendChild(meta);
    if (route.ai && route.ai.source === 'llm') {
      card.appendChild(el('p', 'demo-fine', '本路线由 LLM 只读分析生成（模型：' + (route.ai.model || 'LLM') +
        '；只给候选/解释/技法建议，不写工程、不生成音频；最终选择由你确认）。'));
    } else if (route.ai && route.ai.source) {
      card.appendChild(el('p', 'demo-fine', '本路线使用本地规则分析' +
        (route.ai.errors && route.ai.errors.length ? '（LLM 回退原因：' + route.ai.errors[0] + '）' : '') + '。'));
    }

    if (route.audio) {
      const audioParts = [];
      if (route.audio.fileName) audioParts.push('来源 ' + route.audio.fileName);
      if (route.audio.keyLabel) audioParts.push(route.audio.keyLabel);
      if (route.audio.bpm) audioParts.push('约 ' + route.audio.bpm + ' BPM');
      if (route.audio.chordProgression && route.audio.chordProgression.length) {
        audioParts.push('和弦 ' + route.audio.chordProgression.join(' → '));
      }
      card.appendChild(el('p', 'demo-fine', '音频实测：' + audioParts.join(' · ')));
      if (route.audio.melody && route.audio.melody.noteCount) {
        card.appendChild(el('p', 'demo-fine', '开始课程后，8 小节工程会预填实测和弦、速度与提取到的 ' +
          route.audio.melody.noteCount + ' 个旋律音（可自由修改或清空）。'));
      }
    }
    if (route.case) {
      card.appendChild(el('p', 'demo-fine', '真实歌曲案例：' + route.case.title + ' · ' + route.case.source +
        ' · 核心表达：' + route.case.expression + ' · 8 小节练习：' + route.case.practiceGoal));
    }

    const list = el('div', 'route-lessons');
    route.lessons.forEach(function (lesson) {
      const item = el('div', 'route-lesson');
      item.appendChild(el('div', 'num', String(lesson.order)));
      const body = el('div');
      body.appendChild(el('h4', '', lesson.title));
      body.appendChild(el('p', '', lesson.techniques.map(function (t) { return t.name; }).join(' · ') + ' · ' + lesson.duration));
      item.appendChild(body);
      item.addEventListener('click', function () {
        saveRoute(route);
        state.activeRouteId = route.id;
        state.activeLessonId = lesson.id;
        state.practice = freshPractice(lesson);
        logEvent('lesson_opened', {
          input: { lessonId: lesson.id, title: lesson.title, contextType: 'route' },
          output: { order: lesson.order, type: lesson.type, techniques: lesson.techniques.map(function (t) { return t.id; }) }
        });
        showView('learn');
      });
      list.appendChild(item);
    });
    card.appendChild(list);

    const footer = el('div', 'planner-footer');
    const saveBtn = el('button', 'ghost', '保存到个人中心');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      saveRoute(route);
      toast('已保存到个人中心');
      save();
    });
    const start = el('button', 'primary', '开始第一课');
    start.type = 'button';
    start.addEventListener('click', function () {
      saveRoute(route);
      state.activeRouteId = route.id;
      state.activeLessonId = route.lessons[0].id;
      state.practice = freshPractice(route.lessons[0]);
      const firstLesson = route.lessons[0];
      logEvent('lesson_opened', {
        input: { lessonId: firstLesson.id, title: firstLesson.title, contextType: 'route' },
        output: { order: firstLesson.order, type: firstLesson.type, techniques: firstLesson.techniques.map(function (t) { return t.id; }) }
      });
      showView('learn');
    });
    footer.append(saveBtn, start);
    card.appendChild(footer);
    shell.appendChild(card);
  }

  function uniqueTechniques(route) {
    return PLANNER_MODEL.uniqueTechniques(route);
  }

  function saveRoute(route) {
    PLANNER_MODEL.saveRouteToState(state, route);
    save();
  }

  // ============================================================
  // 学习面板
  // ============================================================

  function activeContext() {
    if (state.activeRouteId) {
      const route = state.routes.filter(function (r) { return r.id === state.activeRouteId; })[0];
      if (route) {
        if (!route.progress) route.progress = { completed: [], active: null };
        return { type: 'route', title: route.title, lessons: route.lessons, completed: route.progress.completed, route: route };
      }
    }
    return { type: 'system', title: '零基础系统路线', lessons: SYSTEM_LESSONS, completed: state.system.completed };
  }

  function activeLesson() {
    const context = activeContext();
    return context.lessons.filter(function (l) { return l.id === state.activeLessonId; })[0] || context.lessons[0];
  }

  function renderLessonProtocol(lesson) {
    if (!LEARNING_MODEL || typeof LEARNING_MODEL.buildLessonProtocol !== 'function') return null;
    const protocol = LEARNING_MODEL.buildLessonProtocol(lesson);
    if (!protocol) return null;
    const box = el('div', 'lesson-protocol');
    box.setAttribute('data-skill-id', protocol.skillId);
    box.appendChild(el('h4', '', '本课四步：听 → 模仿 → 创作 → 达标'));
    const grid = el('div', 'lesson-protocol-grid');
    protocol.phases.forEach(function (phase, index) {
      const card = el('div', 'lesson-protocol-phase');
      card.setAttribute('data-phase', phase.key);
      card.appendChild(el('span', 'lesson-protocol-step', (index + 1) + ' · ' + phase.label));
      card.appendChild(el('b', '', phase.title));
      card.appendChild(el('p', 'demo-fine', phase.text));
      grid.appendChild(card);
    });
    box.appendChild(grid);

    if (LEARNING_MODEL.buildLearningProfile) {
      const profile = LEARNING_MODEL.buildLearningProfile(state);
      const related = protocol.relatedSkillIds.map(function (sid) {
        return profile.skills.filter(function (skill) { return skill.id === sid; })[0];
      }).filter(Boolean);
      if (related.length) {
        const primary = related.filter(function (skill) { return skill.id === protocol.skillId; })[0] || related[0];
        box.appendChild(el('p', 'demo-fine lesson-protocol-skill', '本课对应技能：' + primary.title + ' · ' + primary.levelLabel +
          ' · ' + primary.doneCount + '/' + primary.totalChecks + ' 检查项（掌握度由课程/作品/事件自动判定）'));
        const list = el('ul', 'learning-checks lesson-skill-checks');
        primary.checks.forEach(function (check) {
          list.appendChild(el('li', check.done ? 'done' : 'pending', (check.done ? '✓ ' : '○ ') + check.label));
        });
        box.appendChild(list);
        if (primary.nextAction) {
          const btn = el('button', 'ghost small lesson-protocol-action', primary.nextAction.label || '继续练习');
          btn.type = 'button';
          btn.addEventListener('click', function () { handleLearningAction(primary.nextAction, primary.id); });
          box.appendChild(btn);
        }
      }
    }
    return box;
  }

  function renderLearn() {
    const root = els.views.learn;
    clear(root);
    const context = activeContext();
    const lesson = activeLesson();
    if (!lesson) {
      root.appendChild(el('p', 'demo-muted', '还没有选择课程。'));
      return;
    }
    if (state.activeLessonId !== lesson.id) {
      state.activeLessonId = lesson.id;
      state.practice = freshPractice(lesson);
    }

    const grid = el('div', 'learn-grid');

    const outline = el('aside', 'demo-card learn-outline');
    outline.appendChild(el('h3', '', context.type === 'route' ? 'AI 路线' : '系统路线'));
    const progress = el('div', 'demo-progress');
    const bar = el('div', 'bar');
    const fill = el('span');
    fill.style.width = Math.round((context.completed.length / context.lessons.length) * 100) + '%';
    bar.appendChild(fill);
    progress.append(bar, el('span', '', context.completed.length + ' / ' + context.lessons.length));
    outline.appendChild(progress);

    context.lessons.forEach(function (item) {
      const done = context.completed.indexOf(item.id) !== -1;
      const active = item.id === lesson.id;
      const button = el('button', 'outline-item' + (active ? ' active' : '') + (done ? ' done' : ''));
      button.type = 'button';
      button.appendChild(el('span', 'outline-dot', done ? '✓' : String(item.order)));
      button.appendChild(el('span', '', item.title));
      button.addEventListener('click', function () { openLesson(item.id); });
      outline.appendChild(button);
    });

    const stage = el('section', 'demo-card learn-stage');
    stage.appendChild(el('div', 'learn-kicker', (context.type === 'route' ? 'AI 路线' : '系统路线') + ' · 第 ' + lesson.order + ' 课'));
    if (ASSESS) stage.appendChild(renderFourExBar());
    stage.appendChild(el('h2', '', lesson.title));
    stage.appendChild(el('p', 'demo-muted', lesson.why));
    if (context.type === 'route') {
      if (adjustState && adjustState.routeId !== context.route.id) adjustState = null;
      const intentRow = el('div', 'learn-intent-row');
      intentRow.appendChild(el('div', 'learn-intent', context.route.summary));
      const adjustToggle = el('button', 'ghost small adjust-toggle', adjustState ? '收起调整' : '写着写着发现不是这个感受？');
      adjustToggle.type = 'button';
      adjustToggle.addEventListener('click', function () {
        if (adjustState) {
          adjustState = null;
        } else {
          adjustState = {
            routeId: context.route.id,
            text: context.route.sourceText || '',
            selected: (context.route.selectedIntents || [context.route.intentKey]).slice(),
            candidates: (context.route.candidates || []).slice()
          };
        }
        renderActive();
      });
      intentRow.appendChild(adjustToggle);
      stage.appendChild(intentRow);
      if (adjustState) stage.appendChild(renderAdjustPanel(context.route));
    } else {
      stage.appendChild(el('div', 'learn-intent', '系统学习：先把“感受 → 技法 → 使用技法”练成习惯。'));
    }

    const techs = el('div', 'tech-cards');
    lesson.techniques.forEach(function (tech) {
      const card = el('div', 'tech-card');
      card.appendChild(el('h4', '', tech.name));
      card.appendChild(el('p', '', tech.why + ' · ' + tech.use));
      techs.appendChild(card);
    });
    stage.appendChild(techs);

    if (lesson.steps && lesson.steps.length) {
      const stepsBox = el('div', 'lesson-steps');
      stepsBox.appendChild(el('h4', '', '本课 ' + lesson.steps.length + ' 步'));
      const ol = document.createElement('ol');
      lesson.steps.forEach(function (stepText) {
        ol.appendChild(el('li', '', stepText));
      });
      stepsBox.appendChild(ol);
      if (lesson.successCriteria) {
        stepsBox.appendChild(el('p', 'lesson-criteria', '完成标准：' + lesson.successCriteria));
      }
      stage.appendChild(stepsBox);
    }

    const protocolBox = renderLessonProtocol(lesson);
    if (protocolBox) stage.appendChild(protocolBox);

    if (AGENT_TOOLS) {
      const planRoute = context.type === 'route' ? context.route : (state.planner && state.planner.route && state.planner.route.sourceText ? state.planner.route : null);
      const learnPlan = buildInspirationTranscriptionPlanFor(planRoute, lesson);
      const learnPlanCard = renderTranscriptionLearningPlanCard(learnPlan, {
        heading: context.type === 'route' ? '本路线的扒谱学习计划（按灵感匹配参考乐段）' : '本课推荐扒谱练习（参考乐段）'
      });
      if (learnPlanCard) stage.appendChild(learnPlanCard);
    }

    // 学习路径提示：让用户知道本页从上到下的操作顺序与速跳入口
    const learnGuide = el('div', 'learn-path-guide');
    learnGuide.appendChild(el('p', 'demo-fine', '本页路径：① 听示例片段 → ② 在下方“当前工程（8 小节实验室）”从上到下动手（编曲 → 歌词 → 录音/音频轨 → 调音台混音 → 母带）→ ③ 点“完成本课”进入下一关。每课只改一个变量。'));
    const jumps = el('div', 'learn-path-jumps');
    [
      ['跳到 8 小节实验室', '.project-strip'],
      ['歌词与词曲对位', '.project-lyrics'],
      ['录音 / 导入音频轨', '.project-audio-tracks'],
      ['调音台 / 混音诊断', '.project-mix'],
      ['母带 / 响度 / 导出', '.project-mastering']
    ].forEach(function (pair) {
      const btn = el('button', 'ghost small', pair[0]);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        const target = document.querySelector(pair[1]);
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else toast('这一课还没有这个区域，继续往下看');
      });
      jumps.appendChild(btn);
    });
    learnGuide.appendChild(jumps);
    stage.appendChild(learnGuide);

    const fragment = el('div', 'fragment');
    const fragmentBody = el('div');
    fragmentBody.appendChild(el('h4', '', lesson.reference.title));
    fragmentBody.appendChild(el('p', '', lesson.reference.annotation + '（免费示例片段，Demo 占位）'));
    if (lesson.listeningPrompt) {
      fragmentBody.appendChild(el('p', 'lesson-listening', '聆听任务：' + lesson.listeningPrompt));
    }
    fragment.appendChild(fragmentBody);
    const playFrag = el('button', 'primary small', '播放片段');
    playFrag.type = 'button';
    playFrag.addEventListener('click', function () {
      audio.playLoop(lesson.reference.config);
      toast('播放预置示例片段，不是 AI 生成');
    });
    const stopFrag = el('button', 'ghost small', '停止');
    stopFrag.type = 'button';
    stopFrag.addEventListener('click', function () { audio.stop(); });
    fragment.append(playFrag, stopFrag);
    const lessonAsset = ASSET_CATALOG.assetForLesson(lesson.id, TEACHING_ASSETS);
    if (lessonAsset) {
      fragmentBody.appendChild(el('p', 'demo-fine', '资产库聆听片段：' + ASSET_CATALOG.lessonAssetLine(lessonAsset)));
      const playAsset = el('button', 'ghost small', '播放资产库片段');
      playAsset.type = 'button';
      playAsset.addEventListener('click', function () { playAssetClip(lessonAsset); });
      fragment.appendChild(playAsset);
    }
    stage.appendChild(fragment);

    stage.appendChild(renderPractice(lesson));
    stage.appendChild(renderProjectStrip(lesson, context));

    const actions = el('div', 'learn-actions');
    const saveWorkBtn = el('button', 'ghost small', '保存草稿');
    saveWorkBtn.type = 'button';
    saveWorkBtn.addEventListener('click', function () {
      saveWork(lesson, context);
      toast('草稿已保存到个人中心');
    });
    const complete = el('button', 'primary', context.completed.indexOf(lesson.id) !== -1 ? '已完成，进入下一课' : '完成本课');
    complete.type = 'button';
    complete.addEventListener('click', function () {
      const project = getProject();
      const warning = DEMO.projectCompletionWarning(project);
      if (warning) {
        const confirmed = window.confirm('工程检查还有提示：\n' + warning.message + '\n\n可以点“取消”先在工程里修改；点“确定”仍然完成本课。');
        logEvent('completion_warning_prompted', {
          input: { lessonId: lesson.id, title: lesson.title, projectId: project.id, issues: warning.issues || [], message: warning.message },
          output: { confirmed: confirmed }
        });
        if (!confirmed) {
          logEvent('completion_blocked', {
            input: { lessonId: lesson.id, issues: warning.issues || [] },
            output: { action: 'stay_on_lesson', feedback: '完成前检查：' + warning.message }
          });
          addFeedback(lesson, 'warn', '完成前检查：' + warning.message);
          renderActive();
          return;
        }
      }
      completeLesson(context, lesson);
    });
    actions.append(saveWorkBtn, complete);
    stage.appendChild(actions);

    const coach = el('aside', 'demo-card learn-coach');
    coach.appendChild(el('h2', '', 'AI 教练'));
    const feedback = state.feedback.filter(function (f) {
      return f.lessonId === lesson.id && (context.type === 'system' ? !f.routeId : f.routeId === context.route.id);
    })[0];
    if (feedback) {
      coach.appendChild(coachMessage(feedback.level, '反馈', feedback.message));
    } else {
      coach.appendChild(coachMessage('', '先做一步', practicePrompt(lesson.type)));
    }
    coach.appendChild(coachMessage('', '本课产出', lesson.outcome));
    const note = el('div', 'coach-note');
    note.appendChild(el('strong', '', '边界'));
    note.appendChild(document.createTextNode('：AI 只指出问题、给候选；不写音符、不生成音频。所有决定由你做。'));
    coach.appendChild(note);

    grid.append(outline, stage, coach);
    root.appendChild(grid);
  }

  // 学习中途重选感受：可以多选、可以说“说不清”，也可以换一句话重新识别。
  function renderAdjustPanel(route) {
    const panel = el('div', 'adjust-panel');
    let textarea = null;
    const syncDraftText = function () {
      if (textarea) adjustState.text = textarea.value;
    };
    const head = el('div', 'adjust-head');
    head.appendChild(el('h4', '', '调整感受'));
    head.appendChild(el('p', 'demo-fine', '路线会按新感受重新选技法；已完成且仍然存在的课会保留。已经写下的旋律不会动；还没写旋律时，工程的和声/速度会跟着新感受更新。'));
    panel.appendChild(head);

    // 候选 + 已选 + 说不清，保证当前选中的感受一定可见
    const optionMap = {};
    const addOption = function (item) {
      if (!item || optionMap[item.key]) return;
      optionMap[item.key] = item;
    };
    (adjustState.candidates || []).forEach(addOption);
    adjustState.selected.forEach(function (key) {
      if (DEMO.INTENTS[key]) addOption({ key: key, label: DEMO.INTENTS[key].label, score: null });
    });
    addOption({ key: 'uncertain', label: '说不清 / 混合', score: null });

    const toggleIntent = function (key) {
      syncDraftText();
      const previous = adjustState.selected.slice();
      const index = adjustState.selected.indexOf(key);
      if (index !== -1) {
        if (adjustState.selected.length === 1) {
          toast('至少保留一个感受；也可以选“说不清”');
          return;
        }
        adjustState.selected.splice(index, 1);
      } else {
        adjustState.selected.push(key);
      }
      logEvent('adjust_intent_toggled', {
        input: { intent: key, previousSelected: previous },
        output: { selectedIntents: adjustState.selected.slice(), routeId: route.id }
      });
      renderActive();
    };

    const row = el('div', 'candidate-row adjust-chips');
    Object.keys(optionMap).forEach(function (key) {
      const cand = optionMap[key];
      const selected = adjustState.selected.indexOf(cand.key) !== -1;
      const chip = el('button', 'candidate-chip' + (selected ? ' selected' : ''));
      chip.type = 'button';
      chip.appendChild(el('span', '', cand.label));
      if (cand.score !== null && cand.score !== undefined) chip.appendChild(el('b', '', cand.score + '%'));
      chip.addEventListener('click', function () { toggleIntent(cand.key); });
      row.appendChild(chip);
    });
    panel.appendChild(row);

    // 其余感受折叠起来，避免把人限定在第一次的候选里
    const otherKeys = Object.keys(DEMO.INTENTS).filter(function (key) {
      return key !== 'generic' && !optionMap[key];
    });
    if (otherKeys.length) {
      const more = document.createElement('details');
      more.className = 'adjust-more';
      const summary = document.createElement('summary');
      summary.textContent = '更多感受（' + otherKeys.length + '）';
      more.appendChild(summary);
      const moreRow = el('div', 'candidate-row adjust-chips');
      otherKeys.forEach(function (key) {
        const intent = DEMO.INTENTS[key];
        const selected = adjustState.selected.indexOf(key) !== -1;
        const chip = el('button', 'candidate-chip' + (selected ? ' selected' : ''));
        chip.type = 'button';
        chip.textContent = intent.label;
        chip.addEventListener('click', function () { toggleIntent(key); });
        moreRow.appendChild(chip);
      });
      more.appendChild(moreRow);
      panel.appendChild(more);
    }

    const textField = el('label', 'field adjust-text');
    textField.appendChild(el('span', '', '或者换一句话描述现在的感受'));
    textarea = document.createElement('textarea');
    textarea.value = adjustState.text;
    textarea.rows = 2;
    textarea.placeholder = '例如：写到一半发现，其实我不是难过，是有点生气。';
    textField.appendChild(textarea);
    panel.appendChild(textField);

    const actions = el('div', 'adjust-actions');
    const reclassify = el('button', 'ghost small', '重新识别这句话');
    reclassify.type = 'button';
    reclassify.addEventListener('click', function () {
      const value = textarea.value.trim();
      if (value.length < 4) {
        toast('先写一句完整一点的话');
        return;
      }
      const result = DEMO.classify(value);
      adjustState.text = value;
      adjustState.candidates = result.candidates.slice();
      adjustState.selected = result.candidates.length ? [result.candidates[0].key] : ['uncertain'];
      logEvent('adjust_text_reclassified', {
        input: { routeId: route.id, text: value },
        output: { candidates: result.candidates, selectedIntents: adjustState.selected.slice() }
      });
      renderActive();
      toast('已重新识别；可以继续多选或修改');
    });
    const cancel = el('button', 'ghost small', '取消');
    cancel.type = 'button';
    cancel.addEventListener('click', function () {
      adjustState = null;
      renderActive();
    });
    const apply = el('button', 'primary small', '按新感受更新路线');
    apply.type = 'button';
    apply.addEventListener('click', function () {
      const newText = textarea.value.trim();
      if (newText.length < 4 && newText !== (route.sourceText || '')) {
        toast('先写一句完整一点的话');
        return;
      }
      const index = state.routes.map(function (r) { return r.id; }).indexOf(route.id);
      if (index === -1) {
        toast('当前路线还没保存，先回到路线页开始学习');
        return;
      }
      const adjusted = DEMO.adjustRoute(route, {
        text: newText,
        selectedIntents: adjustState.selected.slice()
      });
      state.routes[index] = adjusted;
      if (state.projects[route.id]) DEMO.syncProjectWithRoute(state.projects[route.id], adjusted);
      const stillExists = adjusted.lessons.some(function (l) { return l.id === state.activeLessonId; });
      if (!stillExists) {
        state.activeLessonId = adjusted.lessons[0].id;
        state.practice = freshPractice(adjusted.lessons[0]);
      }
      logEvent('route_adjusted', {
        input: { routeId: route.id, text: newText, selectedIntents: adjustState.selected.slice() },
        output: {
          intentLabel: adjusted.intentLabel,
          lessons: adjusted.lessons.map(function (l) { return l.id; }),
          keptCurrentLesson: stillExists,
          projectSynced: !!state.projects[route.id]
        }
      });
      adjustState = null;
      save();
      renderActive();
      toast('路线已按新感受更新；已写下的旋律保留不动');
    });
    actions.append(reclassify, cancel, apply);
    panel.appendChild(actions);
    return panel;
  }

  function openLesson(lessonId) {
    adjustState = null;
    const context = activeContext();
    const lesson = context.lessons.filter(function (l) { return l.id === lessonId; })[0];
    if (!lesson) return;
    state.activeLessonId = lesson.id;
    state.practice = freshPractice(lesson);
    if (context.type === 'system') state.system.active = lesson.id;
    else if (context.route) context.route.progress.active = lesson.id;
    logEvent('lesson_opened', {
      input: { lessonId: lesson.id, title: lesson.title, contextType: context.type },
      output: { order: lesson.order, type: lesson.type, techniques: lesson.techniques.map(function (t) { return t.id; }) }
    });
    renderActive();
    save();
  }

  function renderPractice(lesson) {
    const box = el('div', 'practice-box');
    const head = el('div', 'practice-head');
    head.appendChild(el('h3', '', '你来用这个技法'));
    head.appendChild(el('span', '', practiceLabel(lesson.type)));
    box.appendChild(head);

    if (lesson.type === 'params') box.appendChild(renderParams(lesson));
    else if (lesson.type === 'motif') box.appendChild(renderMotif(lesson));
    else if (lesson.type === 'choice') box.appendChild(renderChoice(lesson));
    else if (lesson.type === 'text') box.appendChild(renderText(lesson));
    else if (lesson.type === 'checklist') box.appendChild(renderChecklist(lesson));
    else box.appendChild(el('p', 'demo-muted', '这一课的练习类型在 Demo 里暂未实现。'));
    return box;
  }

  function renderProjectEditor(project, editorState) {
    const bar = Math.max(0, Math.min(project.bars - 1, editorState.bar || 0));
    const wrap = el('div', 'bar-editor');
    const head = el('div', 'bar-editor-head');
    head.appendChild(el('h4', '', '编辑旋律：第 ' + (bar + 1) + ' 小节'));
    const tabs = el('div', 'bar-tabs');
    for (let b = 0; b < project.bars; b += 1) {
      const tab = el('button', 'bar-tab' + (b === bar ? ' active' : ''), String(b + 1));
      tab.type = 'button';
      tab.title = '编辑第 ' + (b + 1) + ' 小节';
      tab.addEventListener('click', function () {
        audio.stop();
        editorState.bar = b;
        renderActive();
      });
      tabs.appendChild(tab);
    }
    head.appendChild(tabs);
    wrap.appendChild(head);

    // 音高范围：覆盖现有旋律并至少包含 C4–C5，留 2 个半音边距
    const pitchRange = EDITOR_OPTIONS.computePitchRange(project);
    const low = pitchRange.low;
    const high = pitchRange.high;

    const grid = el('div', 'bar-roll-grid');
    grid.appendChild(el('span', 'bar-row-label', '音高'));
    for (let step = 0; step < 8; step += 1) {
      grid.appendChild(el('span', 'bar-step-head' + (step % 2 === 0 ? ' beat-start' : ''), String(step + 1)));
    }
    for (let pitch = high; pitch >= low; pitch -= 1) {
      const inScale = DEMO.isPitchInScale(pitch, project.key);
      grid.appendChild(el('span', 'bar-row-label' + (inScale ? '' : ' off-key'), DEMO.noteNameFromMidi(pitch)));
      for (let step = 0; step < 8; step += 1) {
        const existing = project.tracks.melody.filter(function (n) {
          return n.bar === bar && n.step === step && n.pitch === pitch;
        })[0];
        const has = !!existing;
        const existingLen = existing ? Math.max(1, Math.min(8, Math.round(existing.len || 1))) : 1;
        const cell = el('button', 'bar-cell' +
          (step % 2 === 0 ? ' beat-start' : '') +
          (has ? ' on' : '') +
          (has && existingLen > 1 ? ' long' : '') +
          (has && !inScale ? ' off-key' : ''));
        cell.type = 'button';
        const noteName = DEMO.noteNameFromMidi(pitch);
        cell.title = '第 ' + (bar + 1) + ' 小节 · 格 ' + (step + 1) + ' · ' + noteName +
          (has && existingLen > 1 ? ' · 时值 ' + existingLen + ' 格' : '') +
          (inScale ? '' : '（调外音）');
        cell.setAttribute('aria-label', cell.title);
        cell.addEventListener('click', function () {
          const result = DEMO.toggleProjectNote(project, {
            bar: bar,
            step: step,
            pitch: pitch,
            len: editorState.noteLen || 1
          });
          audio.stop();
          const len = result.note.len || 1;
          logEvent(result.added ? 'note_added' : 'note_removed', {
            input: { bar: bar, step: step, pitch: pitch, len: len },
            output: { melodyCount: project.tracks.melody.length, note: result.note }
          });
          save();
          renderActive();
          toast(result.added
            ? '已写入 ' + noteName + '（第 ' + (bar + 1) + ' 小节 格 ' + (step + 1) + '，' + len + ' 格）'
            : '已删除 ' + noteName);
        });
        grid.appendChild(cell);
      }
    }
    const shell = el('div', 'bar-roll-shell');
    shell.appendChild(grid);
    wrap.appendChild(shell);

    // 当前小节的和弦 / 贝斯编辑
    const harmony = el('div', 'bar-harmony');
    const chordNames = window.MusicLogic && window.MusicLogic.CHORDS
      ? Object.keys(window.MusicLogic.CHORDS)
      : EDITOR_OPTIONS.COMMON_CHORDS;
    const chordChoice = EDITOR_OPTIONS.orderedChordOptions(project, bar, chordNames);
    const orderedChords = chordChoice.options;
    const currentChord = chordChoice.current;

    const chordField = el('label', 'field');
    chordField.appendChild(el('span', '', '第 ' + (bar + 1) + ' 小节和弦'));
    const chordSelect = document.createElement('select');
    orderedChords.forEach(function (name) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      chordSelect.appendChild(option);
    });
    chordSelect.value = currentChord;
    chordSelect.addEventListener('change', function () {
      const result = DEMO.setProjectChord(project, bar, chordSelect.value);
      audio.stop();
      logEvent('chord_changed', {
        input: { bar: bar, chord: result.chord },
        output: { chords: project.tracks.chords.slice(), bass: project.tracks.bass.slice() }
      });
      save();
      renderActive();
      toast('第 ' + (bar + 1) + ' 小节和弦改为 ' + result.chord + '，贝斯跟随 ' + result.bass);
    });
    chordField.appendChild(chordSelect);
    harmony.appendChild(chordField);

    const bassNames = window.MusicLogic && window.MusicLogic.BASS_NOTES
      ? Object.keys(window.MusicLogic.BASS_NOTES)
      : EDITOR_OPTIONS.COMMON_BASS;
    const bassChoice = EDITOR_OPTIONS.orderedBassOptions(project, bar, bassNames);
    const orderedBass = bassChoice.options;
    const currentBass = bassChoice.current;

    const bassField = el('label', 'field');
    bassField.appendChild(el('span', '', '第 ' + (bar + 1) + ' 小节贝斯'));
    const bassSelect = document.createElement('select');
    orderedBass.forEach(function (name) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      bassSelect.appendChild(option);
    });
    bassSelect.value = currentBass;
    bassSelect.addEventListener('change', function () {
      const result = DEMO.setProjectBass(project, bar, bassSelect.value);
      audio.stop();
      logEvent('bass_changed', {
        input: { bar: bar, bass: result.bass },
        output: { chords: project.tracks.chords.slice(), bass: project.tracks.bass.slice() }
      });
      save();
      renderActive();
      toast('第 ' + (bar + 1) + ' 小节贝斯改为 ' + result.bass);
    });
    bassField.appendChild(bassSelect);
    harmony.appendChild(bassField);

    // 当前小节鼓组节奏（逐小节编辑；全曲统一设置仍在工程条“乐段与配器”）
    const drumBarField = el('label', 'field');
    drumBarField.appendChild(el('span', '', '第 ' + (bar + 1) + ' 小节鼓组'));
    const drumBarSelect = document.createElement('select');
    DEMO.DRUM_PATTERNS.forEach(function (opt) {
      const option = document.createElement('option');
      option.value = opt.id;
      option.textContent = opt.short + ' · ' + opt.label;
      drumBarSelect.appendChild(option);
    });
    drumBarSelect.value = (project.tracks.drums || [])[bar] || 'none';
    drumBarSelect.setAttribute('aria-label', '第 ' + (bar + 1) + ' 小节鼓组节奏');
    drumBarSelect.addEventListener('change', function () {
      const result = DEMO.setProjectDrumBar(project, bar, drumBarSelect.value);
      audio.stop();
      logEvent('project_drums_changed', {
        input: { bar: bar, pattern: result.pattern || drumBarSelect.value },
        output: { changed: result.changed, drums: (project.tracks.drums || []).slice() }
      });
      save();
      renderActive();
      toast('第 ' + (bar + 1) + ' 小节鼓组：' + DEMO.drumPatternLabel(drumBarSelect.value));
    });
    drumBarField.appendChild(drumBarSelect);
    harmony.appendChild(drumBarField);

    const lenField = el('label', 'field');
    lenField.appendChild(el('span', '', '新音符时值'));
    const lenSelect = document.createElement('select');
    EDITOR_OPTIONS.noteLengthOptions().forEach(function (pair) {
      const option = document.createElement('option');
      option.value = pair[0];
      option.textContent = pair[1];
      lenSelect.appendChild(option);
    });
    lenSelect.value = String(editorState.noteLen || 1);
    lenSelect.addEventListener('change', function () {
      editorState.noteLen = parseInt(lenSelect.value, 10) || 1;
    });
    lenField.appendChild(lenSelect);
    harmony.appendChild(lenField);
    wrap.appendChild(harmony);

    const progressionField = el('label', 'field bar-progression');
    progressionField.appendChild(el('span', '', '套用常见进行（替换全曲和弦 / 贝斯，保留旋律）'));
    const progressionSelect = document.createElement('select');
    EDITOR_OPTIONS.progressionOptions(DEMO.PROGRESSION_TEMPLATES).forEach(function (item) {
      const option = document.createElement('option');
      option.value = item.value;
      option.textContent = item.label;
      progressionSelect.appendChild(option);
    });
    progressionSelect.value = '';
    progressionSelect.addEventListener('change', function () {
      const templateId = progressionSelect.value;
      if (!templateId) return;
      const result = DEMO.applyProgressionTemplate(project, templateId);
      if (!result.changed) return;
      audio.stop();
      logEvent('progression_applied', {
        input: { templateId: templateId },
        output: { chords: result.chords.slice(), bass: result.bass.slice(), melodyPreserved: project.tracks.melody.length }
      });
      save();
      renderActive();
      toast('已套用 ' + result.template.label + '，旋律保持不变');
    });
    progressionField.appendChild(progressionSelect);
    wrap.appendChild(progressionField);

    const actions = el('div', 'bar-actions');
    const audition = el('button', 'primary small', '试听本小节');
    audition.type = 'button';
    audition.addEventListener('click', function () {
      const cfg = DEMO.projectBarConfig(project, bar);
      playPreparedConfig(cfg, false);
      logEvent('bar_auditioned', { input: { bar: bar }, output: { config: cfg, audioClipCount: (cfg.audioClips || []).length } });
      loopBar.textContent = '循环本小节';
      toast('试听第 ' + (bar + 1) + ' 小节（只播放本小节）');
    });
    const loopBar = el('button', 'ghost small', '循环本小节');
    loopBar.type = 'button';
    loopBar.addEventListener('click', function () {
      if (audio.isLooping()) {
        audio.stop();
        logEvent('bar_loop_toggled', { input: { bar: bar, on: false }, output: {} });
        loopBar.textContent = '循环本小节';
        toast('已停止循环');
        return;
      }
      playPreparedConfig(DEMO.projectBarConfig(project, bar), true);
      logEvent('bar_loop_toggled', { input: { bar: bar, on: true }, output: {} });
      loopBar.textContent = '停止循环';
      toast('循环播放第 ' + (bar + 1) + ' 小节（再点停止）');
    });
    const stopBar = el('button', 'ghost small', '停止');
    stopBar.type = 'button';
    stopBar.addEventListener('click', function () {
      audio.stop();
      loopBar.textContent = '循环本小节';
    });
    const clearBar = el('button', 'ghost small', '清空本小节');
    clearBar.type = 'button';
    clearBar.addEventListener('click', function () {
      const result = DEMO.clearProjectBar(project, bar);
      if (!result.removed) {
        toast('本小节本来就没有旋律音');
        return;
      }
      audio.stop();
      logEvent('bar_cleared', {
        input: { bar: bar },
        output: { removed: result.removed, melodyCount: result.count, melody: project.tracks.melody.slice() }
      });
      save();
      renderActive();
      toast('已清空第 ' + (bar + 1) + ' 小节（' + result.removed + ' 个音）');
    });
    const close = el('button', 'ghost small', '收起编辑');
    close.type = 'button';
    close.addEventListener('click', function () {
      projectEditor = null;
      renderActive();
    });
    actions.append(audition, loopBar, stopBar, clearBar, close);
    wrap.appendChild(actions);
    wrap.appendChild(el('p', 'demo-fine', '点空格按“新音符时值”写入，点已有音符删除（想改时值：先选时值，删掉再写一次）；红格是相对当前调性的调外音；下方可改当前小节的和弦 / 贝斯（改和弦时贝斯自动跟随根音）。改完自动保存，可随时点“播放工程”听。'));
    return wrap;
  }

  // 歌词轨与词曲对位（Phase A）：编辑歌词句、查看音节/旋律音与可唱性检查
  function renderLyricsPanel(project, lesson) {
    const wrap = el('div', 'project-lyrics');
    wrap.appendChild(el('h4', '', '歌词与词曲对位（8 小节）'));
    wrap.appendChild(el('p', 'demo-fine', '每句绑定到起始小节与持续小节。系统只检查音节数、句尾字与旋律音数量，不会自动改词；押韵请朗读确认。'));

    const report = LYRICS_MODEL.analyzeLyrics(project.lyrics, project);
    const vocal = VOCAL_CHECK.analyzeVocal(project.tracks.melody);
    const lineInfo = {};
    report.lines.forEach(function (item) { lineInfo[item.id] = item; });

    const linesBox = el('div', 'project-lyrics-lines');
    project.lyrics.lines.forEach(function (line, index) {
      const row = el('div', 'lyric-line-row');
      const textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.className = 'lyric-line-text';
      textInput.value = line.text;
      textInput.maxLength = LYRICS_MODEL.MAX_TEXT_LENGTH;
      textInput.placeholder = '写一句歌词，例如：夏天的风吹过车站';
      textInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 句歌词');
      textInput.addEventListener('change', function () {
        const res = LYRICS_MODEL.updateLyricLine(project.lyrics, line.id, { text: textInput.value }, project.bars);
        if (!res.changed) return;
        project.lyrics = res.lyrics;
        project.updatedAt = new Date().toISOString();
        const nextReport = LYRICS_MODEL.analyzeLyrics(project.lyrics, project);
        logEvent('lyrics_edited', {
          input: { action: 'text', lineId: line.id, text: res.line.text, startBar: res.line.startBar, bars: res.line.bars },
          output: { lineCount: res.lyrics.lines.length, summary: nextReport.summary, warnCount: nextReport.warnCount }
        });
        save();
        renderActive();
      });
      row.appendChild(textInput);

      const startLabel = el('label', 'lyric-line-field');
      startLabel.appendChild(el('span', '', '起始'));
      const startInput = document.createElement('input');
      startInput.type = 'number';
      startInput.className = 'lyric-line-start';
      startInput.min = '1';
      startInput.max = String(project.bars);
      startInput.value = String(line.startBar + 1);
      startInput.title = '歌词句起始小节（1–' + project.bars + '）';
      startInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 句起始小节');
      startInput.addEventListener('change', function () {
        const res = LYRICS_MODEL.updateLyricLine(project.lyrics, line.id, { startBar: Number(startInput.value) - 1 }, project.bars);
        if (!res.changed) return;
        project.lyrics = res.lyrics;
        project.updatedAt = new Date().toISOString();
        const nextReport = LYRICS_MODEL.analyzeLyrics(project.lyrics, project);
        logEvent('lyrics_edited', {
          input: { action: 'move', lineId: line.id, text: res.line.text, startBar: res.line.startBar, bars: res.line.bars },
          output: { lineCount: res.lyrics.lines.length, summary: nextReport.summary }
        });
        save();
        renderActive();
      });
      startLabel.appendChild(startInput);
      row.appendChild(startLabel);

      const barsLabel = el('label', 'lyric-line-field');
      barsLabel.appendChild(el('span', '', '持续'));
      const barsInput = document.createElement('input');
      barsInput.type = 'number';
      barsInput.className = 'lyric-line-bars';
      barsInput.min = '1';
      barsInput.max = String(Math.max(1, project.bars - line.startBar));
      barsInput.value = String(line.bars);
      barsInput.title = '这一句覆盖的小节数';
      barsInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 句持续小节');
      barsInput.addEventListener('change', function () {
        const res = LYRICS_MODEL.updateLyricLine(project.lyrics, line.id, { bars: Number(barsInput.value) }, project.bars);
        if (!res.changed) return;
        project.lyrics = res.lyrics;
        project.updatedAt = new Date().toISOString();
        const nextReport = LYRICS_MODEL.analyzeLyrics(project.lyrics, project);
        logEvent('lyrics_edited', {
          input: { action: 'resize', lineId: line.id, text: res.line.text, startBar: res.line.startBar, bars: res.line.bars },
          output: { lineCount: res.lyrics.lines.length, summary: nextReport.summary }
        });
        save();
        renderActive();
      });
      barsLabel.appendChild(barsInput);
      barsLabel.appendChild(el('span', '', '小节'));
      row.appendChild(barsLabel);

      const info = lineInfo[line.id];
      if (info) {
        row.appendChild(el('span', 'lyric-line-meta',
          info.syllables + ' 音节 · ' + info.melodyNoteCount + ' 旋律音' +
          (info.endingChar ? ' · 句尾「' + info.endingChar + '」' : '')));
      }
      const remove = el('button', 'ghost small', '删除句');
      remove.type = 'button';
      remove.addEventListener('click', function () {
        const res = LYRICS_MODEL.removeLyricLine(project.lyrics, line.id, project.bars);
        if (!res.changed) return;
        project.lyrics = res.lyrics;
        project.updatedAt = new Date().toISOString();
        logEvent('lyrics_edited', {
          input: { action: 'remove', lineId: line.id },
          output: { lineCount: res.lyrics.lines.length }
        });
        save();
        renderActive();
      });
      row.appendChild(remove);
      linesBox.appendChild(row);
    });
    if (!project.lyrics.lines.length) {
      linesBox.appendChild(el('p', 'demo-fine', '还没有歌词句。先写一句能撑起整段画面的核心句，再拆成 2 句。'));
    }
    wrap.appendChild(linesBox);

    const lyricsActions = el('div', 'project-lyrics-actions');
    const addLine = el('button', 'ghost small', '添加歌词句');
    addLine.type = 'button';
    addLine.disabled = project.lyrics.lines.length >= LYRICS_MODEL.MAX_LINES;
    addLine.addEventListener('click', function () {
      const res = LYRICS_MODEL.addLyricLine(project.lyrics, project, {});
      if (!res.changed) {
        toast(res.reason || '无法再添加歌词句');
        return;
      }
      project.lyrics = res.lyrics;
      project.updatedAt = new Date().toISOString();
      logEvent('lyrics_edited', {
        input: { action: 'add', lineId: res.line.id, startBar: res.line.startBar, bars: res.line.bars },
        output: { lineCount: res.lyrics.lines.length }
      });
      save();
      renderActive();
      toast('已添加歌词句：第 ' + (res.line.startBar + 1) + ' 小节起 ' + res.line.bars + ' 小节');
    });
    const runCheck = el('button', 'ghost small', '检查词曲');
    runCheck.type = 'button';
    runCheck.title = '运行歌词对位与人声可唱性检查，并记录到过程日志';
    runCheck.addEventListener('click', function () {
      const freshLyrics = LYRICS_MODEL.analyzeLyrics(project.lyrics, project);
      const freshVocal = VOCAL_CHECK.analyzeVocal(project.tracks.melody);
      logEvent('lyric_check_run', {
        input: { projectId: project.id, lineCount: freshLyrics.lineCount, totalSyllables: freshLyrics.totalSyllables },
        output: { level: freshLyrics.level, warnCount: freshLyrics.warnCount, summary: freshLyrics.summary, issues: freshLyrics.issues }
      });
      logEvent('vocal_check_run', {
        input: { projectId: project.id, melodyCount: freshVocal.noteCount },
        output: {
          ok: freshVocal.ok,
          warnCount: freshVocal.warnCount,
          summary: freshVocal.summary,
          range: { low: freshVocal.range.low, high: freshVocal.range.high, min: freshVocal.range.min, max: freshVocal.range.max, within: freshVocal.range.within },
          leaps: freshVocal.leaps.count,
          longestBeats: freshVocal.breath.longestBeats,
          issues: freshVocal.issues
        }
      });
      const warn = freshLyrics.level === 'warn' || !freshVocal.ok;
      addFeedback(lesson, warn ? 'warn' : 'good', '词曲检查：' + freshLyrics.summary + '；可唱性：' + freshVocal.summary);
      save();
      renderActive();
      toast('检查完成：' + freshLyrics.summary + '；' + freshVocal.summary);
    });
    lyricsActions.append(addLine, runCheck);
    wrap.appendChild(lyricsActions);

    const summary = el('div', 'lyric-check-summary' + (report.level === 'warn' ? ' warn' : ''));
    summary.appendChild(el('strong', '', '歌词：'));
    summary.appendChild(document.createTextNode(report.summary));
    wrap.appendChild(summary);

    const vocalBox = el('div', 'vocal-check-box' + (vocal.ok ? '' : ' warn'));
    vocalBox.appendChild(el('strong', '', '人声可唱性：'));
    vocalBox.appendChild(document.createTextNode(
      vocal.noteCount
        ? vocal.summary + '（舒适音域 ' + DEMO.noteNameFromMidi(vocal.range.low) + '–' + DEMO.noteNameFromMidi(vocal.range.high) + '）'
        : vocal.summary
    ));
    wrap.appendChild(vocalBox);

    const allIssues = report.issues.concat(vocal.issues);
    if (allIssues.length) {
      const list = el('ul', 'check-issues');
      allIssues.slice(0, 6).forEach(function (item) {
        list.appendChild(el('li', item.level === 'warn' ? 'warn' : 'info', item.message));
      });
      wrap.appendChild(list);
    }
    const vocalSuggestions = (vocal.breath && vocal.breath.suggestions) || [];
    if (vocalSuggestions.length) {
      const sugBox = el('div', 'vocal-suggestions');
      sugBox.appendChild(el('strong', '', '可选的下一步（点击才会应用，不自动修改）：'));
      vocalSuggestions.forEach(function (suggestion) {
        const btn = el('button', 'ghost small', '试试：' + suggestion.message);
        btn.type = 'button';
        btn.title = '手动删掉这个音，留出换气空间；删除后请再点“检查词曲”复查';
        btn.addEventListener('click', function () {
          const target = project.tracks.melody.filter(function (n) {
            return n.bar === suggestion.bar && n.step === suggestion.step && Math.round(n.pitch) === Math.round(suggestion.pitch);
          })[0];
          if (!target) {
            toast('这个音已不在原位置，请重新点“检查词曲”');
            return;
          }
          const len = Math.max(1, Math.min(8, Math.round(target.len || 1)));
          const result = DEMO.toggleProjectNote(project, {
            bar: suggestion.bar,
            step: suggestion.step,
            pitch: suggestion.pitch,
            len: len
          });
          logEvent('note_removed', {
            input: { bar: suggestion.bar, step: suggestion.step, pitch: suggestion.pitch, len: len, source: 'vocal_breath_suggestion' },
            output: { melodyCount: project.tracks.melody.length, added: result.added, note: result.note }
          });
          save();
          renderActive();
          toast('已手动删除该音，试听并点“检查词曲”复查换气');
        });
        sugBox.appendChild(btn);
      });
      wrap.appendChild(sugBox);
    }
    return wrap;
  }

  // 轨道基础参数（Phase A）：音量/声像/静音/独奏，实时试听与离线 WAV 共用
  function appendRangeControl(parent, options) {
    const field = el('label', 'project-mix-field');
    field.appendChild(el('span', '', options.label));
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(options.min);
    input.max = String(options.max);
    input.step = String(options.step);
    input.value = String(options.value);
    input.setAttribute('aria-label', options.ariaLabel);
    const valueSpan = el('span', 'project-mix-value', options.format(Number(options.value)));
    input.addEventListener('input', function () {
      valueSpan.textContent = options.format(Number(input.value));
    });
    input.addEventListener('change', function () {
      options.onChange(Number(input.value));
    });
    field.append(input, valueSpan);
    parent.appendChild(field);
    return input;
  }

  function appendToggleControl(parent, options) {
    const label = el('label', 'project-mix-toggle');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!options.checked;
    checkbox.title = options.title || '';
    checkbox.setAttribute('aria-label', options.ariaLabel);
    checkbox.addEventListener('change', function () {
      options.onChange(checkbox.checked);
    });
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(options.label));
    parent.appendChild(label);
    return checkbox;
  }

  function startMixMeterLoop() {
    if (mixMeterTimer) return;
    mixMeterTimer = setInterval(function () {
      const fills = document.querySelectorAll('.project-mix-meter-fill');
      if (!fills.length) {
        clearInterval(mixMeterTimer);
        mixMeterTimer = null;
        return;
      }
      const levels = audio.getTrackLevels ? audio.getTrackLevels() : {};
      Array.prototype.forEach.call(fills, function (fill) {
        const track = fill.getAttribute('data-track');
        const peak = levels[track] ? levels[track].peak : 0;
        fill.style.width = Math.round(Math.max(0, Math.min(1, peak)) * 100) + '%';
      });
    }, 150);
  }

  // 轨道混音面板（Phase B）：每轨可调音量/声像/静音/独奏/三段 EQ/压缩/混响延迟发送 + 电平表 + 混音诊断
  function renderMixPanel(project, lesson) {
    const wrap = el('div', 'project-mix');
    wrap.appendChild(el('h4', '', '调音台（实时试听、离线 WAV 与混音诊断共用）'));
    wrap.appendChild(el('p', 'demo-fine', '每个参数修改都会记录前后值；任一轨独奏时其它轨自动静音。电平表需播放工程时查看。'));

    function commitMix(track, patch, field, value, toastText, source) {
      const res = DEMO.setProjectTrackMix(project, track, patch);
      const input = { track: track, field: field, value: value };
      if (source) input.source = source;
      logEvent('track_mix_changed', {
        input: input,
        output: {
          changed: res.changed,
          before: res.before,
          after: res.after,
          audible: MIX_MODEL.isTrackAudible(project.mix, track),
          barTracks: DEMO.projectBarTracks(project)
        }
      });
      save();
      renderActive();
      if (toastText && res.changed) toast(toastText);
    }

    function applyMixSuggestion(suggestion) {
      if (!suggestion) return;
      if (suggestion.track === 'master') {
        const res = DEMO.setProjectMasterGain(project, suggestion.patch.gain);
        logEvent('mastering_changed', {
          input: { projectId: project.id, field: 'master.gain', value: suggestion.patch.gain, source: 'mix_diagnosis_suggestion' },
          output: { changed: res.changed, before: res.before, after: res.after }
        });
        save();
        renderActive();
        if (res.changed) toast('已手动应用：' + suggestion.label + '；可再点“混音诊断”复查');
        return;
      }
      commitMix(suggestion.track, suggestion.patch, suggestion.field, suggestion.value,
        '已手动应用：' + suggestion.label + '；可再点“混音诊断”复查', 'mix_diagnosis_suggestion');
    }

    const trackIds = MIX_MODEL.allTrackIds(project.mix);
    trackIds.forEach(function (track) {
      const current = MIX_MODEL.getTrackMix(project.mix, track);
      const label = mixTrackLabelForProject(project, track);
      const row = el('div', 'project-mix-row');
      row.setAttribute('data-track', track);
      row.appendChild(el('span', 'project-mix-track', label));
      const meter = el('span', 'project-mix-meter');
      meter.title = label + '实时电平（播放时显示）';
      const meterFill = el('i', 'project-mix-meter-fill');
      meterFill.setAttribute('data-track', track);
      meter.appendChild(meterFill);
      row.appendChild(meter);

      appendRangeControl(row, {
        label: '音量', ariaLabel: label + '音量',
        min: MIX_MODEL.LIMITS.gainMin, max: MIX_MODEL.LIMITS.gainMax, step: 0.05,
        value: current.gain, format: MIX_MODEL.formatGainLabel,
        onChange: function (value) {
          commitMix(track, { gain: value }, 'gain', value, label + '音量：' + MIX_MODEL.formatGainLabel(value));
        }
      });
      appendRangeControl(row, {
        label: '声像', ariaLabel: label + '声像',
        min: MIX_MODEL.LIMITS.panMin, max: MIX_MODEL.LIMITS.panMax, step: 0.05,
        value: current.pan, format: MIX_MODEL.formatPanLabel,
        onChange: function (value) {
          commitMix(track, { pan: value }, 'pan', value, label + '声像：' + MIX_MODEL.formatPanLabel(value));
        }
      });
      appendRangeControl(row, {
        label: '混响', ariaLabel: label + '混响发送',
        min: MIX_MODEL.LIMITS.sendMin, max: MIX_MODEL.LIMITS.sendMax, step: 0.05,
        value: current.reverbSend, format: MIX_MODEL.formatSendLabel,
        onChange: function (value) {
          commitMix(track, { reverbSend: value }, 'reverbSend', value, label + '混响发送：' + MIX_MODEL.formatSendLabel(value));
        }
      });
      appendRangeControl(row, {
        label: '延迟', ariaLabel: label + '延迟发送',
        min: MIX_MODEL.LIMITS.sendMin, max: MIX_MODEL.LIMITS.sendMax, step: 0.05,
        value: current.delaySend, format: MIX_MODEL.formatSendLabel,
        onChange: function (value) {
          commitMix(track, { delaySend: value }, 'delaySend', value, label + '延迟发送：' + MIX_MODEL.formatSendLabel(value));
        }
      });
      appendToggleControl(row, {
        label: '静音', ariaLabel: label + '静音', checked: current.mute,
        title: '该轨静音（播放与导出都不发声）',
        onChange: function (checked) {
          commitMix(track, { mute: checked }, 'mute', checked, label + (checked ? '已静音' : '取消静音'));
        }
      });
      appendToggleControl(row, {
        label: '独奏', ariaLabel: label + '独奏', checked: current.solo,
        title: '只播放独奏轨（其它轨自动静音）',
        onChange: function (checked) {
          commitMix(track, { solo: checked }, 'solo', checked, label + (checked ? '独奏' : '取消独奏'));
        }
      });

      const more = document.createElement('details');
      more.className = 'project-mix-more';
      const summary = document.createElement('summary');
      summary.textContent = 'EQ / 压缩';
      more.appendChild(summary);
      ['low', 'mid', 'high'].forEach(function (band) {
        const bandLabel = { low: '低频', mid: '中频', high: '高频' }[band];
        appendRangeControl(more, {
          label: bandLabel + ' EQ', ariaLabel: label + bandLabel + 'EQ',
          min: MIX_MODEL.LIMITS.eqMin, max: MIX_MODEL.LIMITS.eqMax, step: 1,
          value: current.eq[band], format: MIX_MODEL.formatDbLabel,
          onChange: function (value) {
            const patch = { eq: {} };
            patch.eq[band] = value;
            commitMix(track, patch, 'eq.' + band, value, label + bandLabel + ' EQ：' + MIX_MODEL.formatDbLabel(value));
          }
        });
      });
      appendToggleControl(more, {
        label: '启用压缩', ariaLabel: label + '压缩开关', checked: current.comp.enabled,
        title: '对该轨启用压缩器',
        onChange: function (checked) {
          commitMix(track, { comp: { enabled: checked } }, 'comp.enabled', checked, label + '压缩' + (checked ? '开启' : '关闭'));
        }
      });
      appendRangeControl(more, {
        label: '压缩阈值', ariaLabel: label + '压缩阈值',
        min: MIX_MODEL.LIMITS.compThresholdMin, max: MIX_MODEL.LIMITS.compThresholdMax, step: 1,
        value: current.comp.threshold, format: function (v) { return Math.round(v) + ' dB'; },
        onChange: function (value) {
          commitMix(track, { comp: { threshold: value } }, 'comp.threshold', value, label + '压缩阈值：' + value + ' dB');
        }
      });
      appendRangeControl(more, {
        label: '压缩比', ariaLabel: label + '压缩比',
        min: MIX_MODEL.LIMITS.compRatioMin, max: MIX_MODEL.LIMITS.compRatioMax, step: 0.5,
        value: current.comp.ratio, format: function (v) { return v + ':1'; },
        onChange: function (value) {
          commitMix(track, { comp: { ratio: value } }, 'comp.ratio', value, label + '压缩比：' + value + ':1');
        }
      });
      row.appendChild(more);
      wrap.appendChild(row);
    });

    const actions = el('div', 'project-mix-actions');
    const diagnoseBtn = el('button', 'ghost small', '混音诊断');
    diagnoseBtn.type = 'button';
    diagnoseBtn.title = '离线渲染当前混音，分析峰值/削波/响度/频段/动态并给出可操作提示';
    diagnoseBtn.addEventListener('click', function () { runMixDiagnosis(project, lesson); });
    actions.appendChild(diagnoseBtn);

    if (mixDiagnosisState && mixDiagnosisState.projectId === project.id) {
      const report = mixDiagnosisState.report;
      const box = el('div', 'mix-diagnosis' + (report.ok ? '' : ' warn'));
      box.appendChild(el('strong', '', '最近一次混音诊断：'));
      box.appendChild(document.createTextNode(report.summary));
      if (report.issues && report.issues.length) {
        const list = el('ul', 'check-issues');
        report.issues.forEach(function (item) {
          list.appendChild(el('li', item.level === 'warn' ? 'warn' : 'info', item.message));
        });
        box.appendChild(list);
      }
      const suggestions = MIX_DIAGNOSIS.buildMixSuggestions(report, project.mix);
      if (suggestions.length) {
        const sugBox = el('div', 'mix-diagnosis-suggestions');
        sugBox.appendChild(el('strong', '', '可选的下一步（点击才会应用，不自动修改）：'));
        suggestions.forEach(function (suggestion) {
          const btn = el('button', 'ghost small', suggestion.label);
          btn.type = 'button';
          btn.title = suggestion.reason || '';
          btn.addEventListener('click', function () { applyMixSuggestion(suggestion); });
          sugBox.appendChild(btn);
        });
        box.appendChild(sugBox);
      }
      box.appendChild(el('p', 'demo-fine', report.limitations.join(' ')));
      actions.appendChild(box);
    }
    wrap.appendChild(actions);
    setTimeout(startMixMeterLoop, 0);
    return wrap;
  }

  function stopProjectRecording() {
    if (projectRecorder && projectRecorder.state === 'recording') {
      try { projectRecorder.stop(); } catch (err) { /* 忽略 */ }
    }
  }

  function finishRecordedBlob(project, blob, elapsedSec, mimeType) {
    decodeAudioBufferFromBlob(blob).then(function (buffer) {
      return buffer.duration || elapsedSec;
    }).catch(function () {
      return elapsedSec || 1;
    }).then(function (durationSec) {
      const safeDuration = Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, Math.min(AUDIO_TRACK_MODEL.MAX_CLIP_SEC, durationSec || 1));
      const blobKey = AUDIO_STORE_MODULE.createBlobKey('rec');
      return AUDIO_STORE.put(blobKey, blob).then(function () {
        const res = DEMO.addProjectAudioTrack(project, {
          name: '录音 ' + ((project.audioTracks ? project.audioTracks.length : 0) + 1),
          kind: 'vocal',
          source: 'recording',
          blobKey: blobKey,
          mimeType: mimeType,
          sourceDurationSec: safeDuration,
          durationSec: safeDuration,
          startBar: 0
        });
        if (!res.changed) throw new Error(res.reason || '无法添加音频轨');
        logEvent('audio_track_recorded', {
          input: { projectId: project.id, durationSec: safeDuration, mimeType: mimeType, bytes: blob.size },
          output: {
            trackId: res.track.id,
            audioTrackCount: project.audioTracks.length,
            blobKey: blobKey,
            persisted: AUDIO_STORE.isPersistent()
          }
        });
        save();
        renderActive();
        toast('录音已加入音频轨：' + safeDuration.toFixed(2) + ' 秒（本地保存）');
      });
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '保存录音失败');
      logEvent('audio_track_record_failed', {
        input: { projectId: project.id, phase: 'save' },
        output: { error: message }
      });
      toast('保存录音失败：' + message);
    });
  }

  function startProjectRecording(project) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast('当前浏览器不支持录音；可以改用“导入音频文件”');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      projectRecordStream = stream;
      const chunks = [];
      projectRecordChunks = chunks;
      const mr = new window.MediaRecorder(stream);
      projectRecorder = mr;
      projectRecordStartedAt = Date.now();
      mr.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      mr.onstop = function () {
        const elapsed = (Date.now() - projectRecordStartedAt) / 1000;
        const mimeType = mr.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        projectRecordChunks = [];
        projectRecorder = null;
        if (projectRecordStream) {
          try { projectRecordStream.getTracks().forEach(function (track) { track.stop(); }); } catch (err) { /* 忽略 */ }
          projectRecordStream = null;
        }
        // 用户可能在录音期间切换了视图：以当前激活工程为准，找不到则仍写回原工程
        finishRecordedBlob(project, blob, elapsed, mimeType);
      };
      mr.start();
      logEvent('audio_track_record_started', {
        input: { projectId: project.id, bars: project.bars, tempo: project.tempo },
        output: { mimeType: mr.mimeType || '' }
      });
      renderActive();
      toast('开始录音（可点“循环播放”跟唱），再点“停止录音”');
    }).catch(function (err) {
      const message = err && err.message ? err.message : '无法访问麦克风';
      logEvent('audio_track_record_failed', {
        input: { projectId: project.id, phase: 'getUserMedia' },
        output: { error: message }
      });
      toast('录音失败：' + message);
    });
  }

  // 录音 / 导入音频轨面板（Phase B / B1）：音频只存 IndexedDB，工程内可裁剪/对齐/淡入淡出
  // 音频轨波形缓存与绘制（只存峰值数组，不存解码后的完整 AudioBuffer）
  function getAudioTrackWaveform(blobKey) {
    if (!blobKey) return Promise.resolve(null);
    if (audioWaveformCache[blobKey]) return Promise.resolve(audioWaveformCache[blobKey]);
    if (!AUDIO_STORE) return Promise.resolve(null);
    return AUDIO_STORE.get(blobKey).then(function (blob) {
      if (!blob) return null;
      return decodeAudioBufferFromBlob(blob);
    }).then(function (buffer) {
      if (!buffer) return null;
      const channels = Math.min(2, buffer.numberOfChannels || 1);
      const length = buffer.length;
      const bucketCount = 180;
      const peaks = new Float32Array(bucketCount);
      const bucketSize = length / bucketCount;
      const stride = Math.max(1, Math.floor(bucketSize / 64));
      for (let b = 0; b < bucketCount; b += 1) {
        const from = Math.floor(b * bucketSize);
        const to = Math.min(length, Math.floor((b + 1) * bucketSize));
        let max = 0;
        for (let ch = 0; ch < channels; ch += 1) {
          const data = buffer.getChannelData(ch);
          for (let i = from; i < to; i += stride) {
            const abs = Math.abs(data[i] || 0);
            if (abs > max) max = abs;
          }
        }
        peaks[b] = max;
      }
      const info = { peaks: peaks, sourceDurationSec: buffer.duration || 1 };
      audioWaveformCache[blobKey] = info;
      return info;
    }).catch(function () {
      return null;
    });
  }

  function drawAudioClipWaveform(canvas, info, offsetSec, durationSec) {
    if (!canvas || !canvas.getContext || !info) return;
    const ctx2d = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx2d.clearRect(0, 0, w, h);
    if (!w || !h) return;
    const peaks = info.peaks;
    const total = info.sourceDurationSec || 1;
    const startRatio = Math.max(0, Math.min(1, offsetSec / total));
    const endRatio = Math.max(startRatio, Math.min(1, (offsetSec + durationSec) / total));
    const startIdx = Math.floor(startRatio * peaks.length);
    const endIdx = Math.max(startIdx + 1, Math.min(peaks.length, Math.ceil(endRatio * peaks.length)));
    const count = Math.max(1, endIdx - startIdx);
    const barWidth = w / count;
    ctx2d.fillStyle = 'rgba(158, 193, 255, 0.85)';
    for (let i = 0; i < count; i += 1) {
      const idx = Math.min(peaks.length - 1, startIdx + i);
      const p = Math.max(0, Math.min(1, peaks[idx]));
      const bh = Math.max(1, p * (h - 4));
      ctx2d.fillRect(i * barWidth, (h - bh) / 2, Math.max(1, barWidth - 0.5), bh);
    }
  }

  // 删除音频轨时只删除没有任何工程/版本/展示作品再引用的 Blob（复制音轨会共享 blobKey）
  function isBlobKeyReferenced(blobKey) {
    if (!blobKey) return false;
    let found = false;
    function scanTracks(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        if (item && item.blobKey === blobKey) found = true;
      });
    }
    Object.keys(state.projects || {}).forEach(function (key) {
      const p = state.projects[key];
      if (!p || found) return;
      scanTracks(p.audioTracks);
      (p.versions || []).forEach(function (version) {
        if (version && version.snapshot) scanTracks(version.snapshot.audioTracks);
      });
    });
    if (state.showcase && state.showcase.snapshot) scanTracks(state.showcase.snapshot.audioTracks);
    return found;
  }

  // 时间轴拖动：移动片段位置 / 左柄裁剪起点+偏移 / 右柄裁剪时长，全部吸附到 1/8 格
  function attachAudioClipDrag(clip, handleLeft, handleRight, project, track, barSec, stepSec, totalSec) {
    function beginDrag(event, mode) {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const lane = clip.parentNode;
      const rect = lane.getBoundingClientRect();
      if (!rect.width) return;
      const startX = event.clientX;
      const stepsPerPx = (project.bars * 8) / rect.width;
      const orig = {
        startBar: track.startBar,
        startStep: track.startStep,
        offsetSec: track.offsetSec,
        durationSec: track.durationSec,
        sourceDurationSec: track.sourceDurationSec
      };
      const origStartSec = ((orig.startBar * 8 + orig.startStep) / 8) * barSec;
      let lastPatch = null;
      let lastSpec = null;

      function onMove(ev) {
        const deltaSteps = Math.round((ev.clientX - startX) * stepsPerPx);
        if (mode === 'move') {
          const totalSteps = Math.max(0, Math.min(project.bars * 8 - 1, orig.startBar * 8 + orig.startStep + deltaSteps));
          lastPatch = { startBar: Math.floor(totalSteps / 8), startStep: totalSteps % 8 };
          lastSpec = { startSec: (totalSteps / 8) * barSec, offsetSec: orig.offsetSec, durationSec: orig.durationSec };
        } else if (mode === 'left') {
          let nextTotalSteps = Math.max(0, Math.min(project.bars * 8 - 1, orig.startBar * 8 + orig.startStep + deltaSteps));
          let nextStartSec = (nextTotalSteps / 8) * barSec;
          let minStartSec = Math.max(0, origStartSec - orig.offsetSec);
          let maxStartSec = origStartSec + orig.durationSec - AUDIO_TRACK_MODEL.MIN_CLIP_SEC;
          nextStartSec = Math.max(minStartSec, Math.min(maxStartSec, nextStartSec));
          nextTotalSteps = Math.round(nextStartSec / stepSec);
          nextStartSec = nextTotalSteps * stepSec;
          const deltaSec = nextStartSec - origStartSec;
          const nextOffset = Math.max(0, orig.offsetSec + deltaSec);
          const nextDuration = Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, orig.durationSec - deltaSec);
          lastPatch = {
            startBar: Math.floor(nextTotalSteps / 8),
            startStep: nextTotalSteps % 8,
            offsetSec: Math.round(nextOffset * 1000) / 1000,
            durationSec: Math.round(nextDuration * 1000) / 1000
          };
          lastSpec = { startSec: nextStartSec, offsetSec: nextOffset, durationSec: nextDuration };
        } else if (mode === 'right') {
          const maxDur = Math.max(
            AUDIO_TRACK_MODEL.MIN_CLIP_SEC,
            Math.min(orig.sourceDurationSec - orig.offsetSec, Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, totalSec - origStartSec))
          );
          const nextDur = Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, Math.min(maxDur, orig.durationSec + deltaSteps * stepSec));
          lastPatch = { durationSec: Math.round(nextDur * 1000) / 1000 };
          lastSpec = { startSec: origStartSec, offsetSec: orig.offsetSec, durationSec: nextDur };
        }
        if (lastSpec) {
          const leftPct = Math.max(0, Math.min(100, (lastSpec.startSec / totalSec) * 100));
          const widthPct = Math.max(2, Math.min(100 - leftPct, (lastSpec.durationSec / totalSec) * 100));
          clip.style.left = leftPct + '%';
          clip.style.width = widthPct + '%';
          const label = clip.querySelector('.audio-clip-label');
          if (label) {
            label.textContent = track.name + ' · ' + AUDIO_TRACK_MODEL.formatSeconds(lastSpec.durationSec);
          }
        }
      }

      function onUp() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (!lastPatch) return;
        const res = DEMO.updateProjectAudioTrack(project, track.id, lastPatch);
        if (!res.changed) return;
        logEvent('audio_track_edited', {
          input: {
            trackId: track.id,
            field: mode === 'move' ? 'position' : (mode === 'left' ? 'trimLeft' : 'trimRight'),
            value: lastPatch
          },
          output: { changed: true, before: res.before, after: res.after, audioTrackCount: project.audioTracks.length }
        });
        save();
        renderActive();
        toast('已更新音频轨：' + track.name);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }
    clip.addEventListener('pointerdown', function (event) { beginDrag(event, 'move'); });
    handleLeft.addEventListener('pointerdown', function (event) { beginDrag(event, 'left'); });
    handleRight.addEventListener('pointerdown', function (event) { beginDrag(event, 'right'); });
  }

  function replaceAudioTrackSource(project, track, file) {
    decodeAudioBufferFromBlob(file).then(function (buffer) {
      const newDuration = Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, Math.min(AUDIO_TRACK_MODEL.MAX_CLIP_SEC, buffer.duration || 1));
      const newBlobKey = AUDIO_STORE_MODULE.createBlobKey('replace');
      return AUDIO_STORE.put(newBlobKey, file).then(function () {
        const oldBlobKey = track.blobKey;
        const res = DEMO.updateProjectAudioTrack(project, track.id, {
          blobKey: newBlobKey,
          mimeType: file.type || 'audio/*',
          fileName: file.name,
          source: 'import',
          sourceDurationSec: newDuration,
          offsetSec: 0,
          durationSec: newDuration,
          fadeInSec: Math.min(track.fadeInSec, newDuration / 2),
          fadeOutSec: Math.min(track.fadeOutSec, newDuration / 2)
        });
        if (!res.changed) throw new Error(res.reason || '无法替换音频');
        delete audioWaveformCache[oldBlobKey];
        delete audioWaveformCache[newBlobKey];
        const oldStillReferenced = isBlobKeyReferenced(oldBlobKey);
        if (oldBlobKey && !oldStillReferenced && AUDIO_STORE) {
          AUDIO_STORE.delete(oldBlobKey).catch(function () { /* 忽略清理失败 */ });
        }
        logEvent('audio_track_replaced', {
          input: { trackId: track.id, fileName: file.name, sizeBytes: file.size, mimeType: file.type || '' },
          output: {
            changed: true,
            before: { blobKey: oldBlobKey, sourceDurationSec: track.sourceDurationSec, durationSec: track.durationSec },
            after: { blobKey: newBlobKey, sourceDurationSec: newDuration, durationSec: newDuration },
            oldBlobDeleted: !oldStillReferenced
          }
        });
        save();
        renderActive();
        toast('已替换音频轨：' + track.name + '（' + newDuration.toFixed(2) + ' 秒）');
      });
    }).catch(function (err) {
      const message = err && err.message ? err.message : '音频替换失败';
      logEvent('audio_track_replace_failed', {
        input: { trackId: track.id, fileName: file.name, sizeBytes: file.size },
        output: { error: message }
      });
      toast('替换音频失败：' + message);
    });
  }

  // 拖动时间轴标尺/竖线手柄调整播放位置（吸附到 1/8 格；拖动时停止播放，之后可从竖线处播放）
  function attachTimelineScrub(project, ruler, handleEl) {
    function positionFromEvent(ev) {
      const rect = ruler.getBoundingClientRect();
      const ratio = rect.width > 0 ? (ev.clientX - rect.left) / rect.width : 0;
      const total = getProjectTotalSec(project);
      const tempo = Math.max(30, Math.min(240, Number(project.tempo) || 72));
      const stepSec = (240 / tempo) / 8;
      const raw = Math.max(0, Math.min(1, ratio)) * total;
      const snapped = Math.round(raw / stepSec) * stepSec;
      return Math.max(0, Math.min(Math.max(0, total - 0.005), snapped));
    }
    function begin(ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (timelinePlayhead.playing) {
        audio.stop();
        stopTimelinePlayhead(project);
      }
      setTimelinePlayhead(project, positionFromEvent(ev));
      function onMove(e) {
        setTimelinePlayhead(project, positionFromEvent(e));
      }
      function onUp() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        logEvent('timeline_playhead_moved', {
          input: { projectId: project.id, positionSec: Math.round(timelinePlayhead.positionSec * 1000) / 1000 },
          output: { barBeat: timelineBarBeatLabel(project, timelinePlayhead.positionSec) }
        });
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }
    ruler.addEventListener('pointerdown', begin);
    if (handleEl) handleEl.addEventListener('pointerdown', begin);
    // 兼容只派发鼠标事件的旧浏览器/测试环境
    ruler.addEventListener('mousedown', function (ev) {
      if (typeof PointerEvent === 'undefined') begin(ev);
    });
  }

  // 录音 / 导入音频轨面板（Phase B / B1 + 时间轴自由度增强）
  function renderAudioTracksPanel(project, lesson) {
    const wrap = el('div', 'project-audio-tracks');
    wrap.appendChild(el('h4', '', '录音 / 导入音频轨（本地保存 · 时间轴编辑）'));
    wrap.appendChild(el('p', 'demo-fine', '音频二进制只保存在本机浏览器 IndexedDB，不上传；工程 JSON 只保存元数据与 blobKey。可录音/导入最多 ' + AUDIO_TRACK_MODEL.MAX_AUDIO_TRACKS + ' 条音频轨，然后直接拖动波形移动位置、拖动左右手柄裁剪，或微调起始小节/格、裁剪起点/时长/淡入淡出；在上方乐段行还能按乐段开启/关闭该音频轨，并可在调音台里混音；所有音频轨与软音源轨都在同一条时间轴/竖线上，按添加顺序上下排列；需要“添加音轨”时在时间轴下方直接选择内置软音源轨（不导入音频）。'));

    const actions = el('div', 'project-audio-actions');
    const recording = !!(projectRecorder && projectRecorder.state === 'recording');
    const recordBtn = el('button', recording ? 'primary small' : 'ghost small', recording ? '停止录音' : '开始录音');
    recordBtn.type = 'button';
    recordBtn.title = '浏览器本地录音：开始后可先循环播放工程跟唱，再点停止';
    recordBtn.addEventListener('click', function () {
      if (projectRecorder && projectRecorder.state === 'recording') {
        stopProjectRecording();
      } else {
        startProjectRecording(project);
      }
    });
    actions.appendChild(recordBtn);

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = AUDIO_FILE_ACCEPT;
    fileInput.className = 'project-audio-file-input';
    fileInput.style.position = 'absolute';
    fileInput.style.left = '-9999px';
    fileInput.style.width = '1px';
    fileInput.style.height = '1px';
    fileInput.style.opacity = '0';
    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      decodeAudioBufferFromBlob(file).then(function (buffer) {
        const durationSec = Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, Math.min(AUDIO_TRACK_MODEL.MAX_CLIP_SEC, buffer.duration || 1));
        const blobKey = AUDIO_STORE_MODULE.createBlobKey('import');
        return AUDIO_STORE.put(blobKey, file).then(function () {
          const res = DEMO.addProjectAudioTrack(project, {
            name: file.name.replace(/\.[^.]+$/, '').slice(0, AUDIO_TRACK_MODEL.MAX_NAME_LENGTH) || '导入音频',
            kind: 'instrument',
            source: 'import',
            blobKey: blobKey,
            mimeType: file.type || 'audio/*',
            fileName: file.name,
            sourceDurationSec: durationSec,
            durationSec: durationSec,
            startBar: 0,
            startStep: 0
          });
          if (!res.changed) throw new Error(res.reason || '无法添加音频轨');
          logEvent('audio_track_imported', {
            input: { projectId: project.id, fileName: file.name, sizeBytes: file.size, mimeType: file.type || '' },
            output: {
              trackId: res.track.id,
              durationSec: durationSec,
              audioTrackCount: project.audioTracks.length,
              blobKey: blobKey,
              persisted: AUDIO_STORE.isPersistent()
            }
          });
          save();
          renderActive();
          toast('已导入音频轨：' + file.name + '（' + durationSec.toFixed(2) + ' 秒）');
        });
      }).catch(function (err) {
        const message = err && err.message ? err.message : '音频导入失败';
        logEvent('audio_track_import_failed', {
          input: { projectId: project.id, fileName: file.name, sizeBytes: file.size },
          output: { error: message }
        });
        toast('导入失败：' + message);
      }).then(function () {
        fileInput.value = '';
      });
    });
    const importBtn = el('button', 'ghost small', '导入音频文件');
    importBtn.type = 'button';
    importBtn.addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    actions.append(importBtn, fileInput);
    actions.appendChild(el('span', 'demo-fine', AUDIO_STORE && AUDIO_STORE.isPersistent()
      ? '存储：IndexedDB（本机） · 最多 ' + AUDIO_TRACK_MODEL.MAX_AUDIO_TRACKS + ' 条'
      : '存储：内存（刷新会丢失） · 最多 ' + AUDIO_TRACK_MODEL.MAX_AUDIO_TRACKS + ' 条'));
    wrap.appendChild(actions);

    // 多轨时间轴工具条 + 标尺 + 可拖动播放头（竖线）：所有音频轨共用一条竖线，横向排列各自轨道
    const board = el('div', 'audio-timeline-board');
    const toolbar = el('div', 'audio-timeline-toolbar');
    const playHeadBtn = el('button', 'primary small', '▶ 从竖线处播放');
    playHeadBtn.type = 'button';
    playHeadBtn.title = '从竖线当前位置开始播放当前工程（一次性播放到结尾）';
    playHeadBtn.addEventListener('click', function () {
      triggerProjectPlay(project, false);
      toast('从竖线位置播放工程');
    });
    const stopHeadBtn = el('button', 'ghost small', '⏹ 停止');
    stopHeadBtn.type = 'button';
    stopHeadBtn.addEventListener('click', function () {
      audio.stop();
      audio.stopMetronome();
      stopTimelinePlayhead(project);
      toast('已停止播放');
    });
    const homeBtn = el('button', 'ghost small', '↺ 回到开头');
    homeBtn.type = 'button';
    homeBtn.title = '把竖线/播放头移回第 1 小节第 1 拍';
    homeBtn.addEventListener('click', function () {
      setTimelinePlayhead(project, 0);
    });
    const addLaneBtn = el('button', 'ghost small', '＋ 添加音轨');
    addLaneBtn.type = 'button';
    addLaneBtn.title = '添加内置软音源轨（钢琴/电钢/弦乐/合成/贝斯等）；需要导入音频文件请点上方“导入音频文件”';
    addLaneBtn.addEventListener('click', function () {
      const target = document.querySelector('.soft-synth-add-block');
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('在时间轴下方选择内置软音源与音型添加音轨；导入音频请用上方“导入音频文件”');
    });
    const readout = el('span', 'timeline-time-readout', '');
    toolbar.append(playHeadBtn, stopHeadBtn, homeBtn, addLaneBtn, readout);
    toolbar.appendChild(el('span', 'demo-fine', '拖动标尺或竖线手柄调整播放位置（吸附 1/8 格）'));
    board.appendChild(toolbar);

    const ruler = el('div', 'audio-timeline-ruler');
    for (let b = 0; b < project.bars; b += 1) {
      const mark = el('span', 'audio-timeline-ruler-mark', '小节 ' + (b + 1));
      mark.style.left = ((b / project.bars) * 100) + '%';
      mark.style.width = (100 / project.bars) + '%';
      ruler.appendChild(mark);
    }
    const rulerPlayhead = el('span', 'timeline-playhead ruler-playhead');
    const rulerHandle = el('span', 'timeline-playhead-handle');
    rulerHandle.title = '拖动竖线调整当前位置（吸附 1/8 格）';
    rulerHandle.setAttribute('aria-label', '时间轴播放头手柄');
    rulerPlayhead.appendChild(rulerHandle);
    ruler.appendChild(rulerPlayhead);
    // 标尺与所有轨道泳道放进同一个无缝堆叠容器：左列放轨道参数，右列共用同一条标尺/竖线/背景
    const timelineStack = el('div', 'audio-timeline-stack');
    const rulerRow = el('div', 'audio-timeline-ruler-row');
    rulerRow.appendChild(el('div', 'audio-timeline-label-spacer', '轨道参数 / 标尺'));
    rulerRow.appendChild(ruler);
    timelineStack.appendChild(rulerRow);
    board.appendChild(timelineStack);
    attachTimelineScrub(project, ruler, rulerHandle);
    wrap.appendChild(board);

    const list = project.audioTracks || [];
    if (!list.length) {
      wrap.appendChild(el('p', 'demo-fine', '还没有音频轨。可以先“开始录音”或“导入音频文件”；导入后会出现波形时间轴，可拖动、裁剪、复制、替换音频源。'));
    }
    const barSec = AUDIO_TRACK_MODEL.barSeconds(project.tempo);
    const stepSec = barSec / 8;
    const totalSec = Math.max(0.001, project.bars * barSec);
    list.forEach(function (track, index) {
      const row = el('div', 'audio-track-row');
      row.setAttribute('data-track-id', track.id);
      const controls = el('div', 'audio-track-controls');
      row.appendChild(controls);

      function logEdit(field, value, res) {
        logEvent('audio_track_edited', {
          input: { trackId: track.id, field: field, value: value },
          output: { changed: res.changed, before: res.before, after: res.after, audioTrackCount: project.audioTracks.length }
        });
        save();
        renderActive();
        if (res.changed) toast('已更新音频轨：' + track.name);
      }

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'audio-track-name';
      nameInput.value = track.name;
      nameInput.maxLength = AUDIO_TRACK_MODEL.MAX_NAME_LENGTH;
      nameInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨名称');
      nameInput.addEventListener('change', function () {
        const res = DEMO.updateProjectAudioTrack(project, track.id, { name: nameInput.value });
        logEdit('name', nameInput.value, res);
      });
      controls.appendChild(nameInput);

      const kindSelect = document.createElement('select');
      kindSelect.className = 'audio-track-kind';
      kindSelect.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨类型');
      AUDIO_TRACK_MODEL.KINDS.forEach(function (kind) {
        const option = document.createElement('option');
        option.value = kind.id;
        option.textContent = kind.label;
        kindSelect.appendChild(option);
      });
      kindSelect.value = track.kind;
      kindSelect.addEventListener('change', function () {
        const res = DEMO.updateProjectAudioTrack(project, track.id, { kind: kindSelect.value });
        logEdit('kind', kindSelect.value, res);
      });
      controls.appendChild(kindSelect);

      appendAudioNumber(controls, {
        label: '起始小节', ariaLabel: '第 ' + (index + 1) + ' 条音频轨起始小节',
        min: 1, max: project.bars, step: 1, value: track.startBar + 1,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { startBar: value - 1 });
          logEdit('startBar', value - 1, res);
        }
      });
      appendAudioNumber(controls, {
        label: '格(1–8)', ariaLabel: '第 ' + (index + 1) + ' 条音频轨小节内位置',
        min: 1, max: 8, step: 1, value: track.startStep + 1,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { startStep: value - 1 });
          logEdit('startStep', value - 1, res);
        }
      });

      function nudgePosition(deltaSteps) {
        const totalSteps = Math.max(0, Math.min(project.bars * 8 - 1, track.startBar * 8 + track.startStep + deltaSteps));
        const nextBar = Math.floor(totalSteps / 8);
        const nextStep = totalSteps % 8;
        if (nextBar === track.startBar && nextStep === track.startStep) return;
        const res = DEMO.updateProjectAudioTrack(project, track.id, { startBar: nextBar, startStep: nextStep });
        logEdit('position', { startBar: nextBar, startStep: nextStep }, res);
      }
      const nudgeLeft = el('button', 'ghost small', '◀ 1 拍');
      nudgeLeft.type = 'button';
      nudgeLeft.title = '左移 1 拍（2 个八分格，吸附网格）';
      nudgeLeft.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨左移1拍');
      nudgeLeft.addEventListener('click', function () { nudgePosition(-2); });
      const nudgeRight = el('button', 'ghost small', '1 拍 ▶');
      nudgeRight.type = 'button';
      nudgeRight.title = '右移 1 拍（2 个八分格，吸附网格）';
      nudgeRight.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨右移1拍');
      nudgeRight.addEventListener('click', function () { nudgePosition(2); });
      controls.append(nudgeLeft, nudgeRight);

      appendAudioNumber(controls, {
        label: '裁剪起点(秒)', ariaLabel: '第 ' + (index + 1) + ' 条音频轨裁剪起点',
        min: 0, max: Math.max(0, track.sourceDurationSec - AUDIO_TRACK_MODEL.MIN_CLIP_SEC), step: 0.05, value: track.offsetSec,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { offsetSec: value });
          logEdit('offsetSec', value, res);
        }
      });
      appendAudioNumber(controls, {
        label: '时长(秒)', ariaLabel: '第 ' + (index + 1) + ' 条音频轨时长',
        min: AUDIO_TRACK_MODEL.MIN_CLIP_SEC,
        max: Math.max(AUDIO_TRACK_MODEL.MIN_CLIP_SEC, track.sourceDurationSec - track.offsetSec),
        step: 0.05, value: track.durationSec,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { durationSec: value });
          logEdit('durationSec', value, res);
        }
      });
      appendAudioNumber(controls, {
        label: '淡入(秒)', ariaLabel: '第 ' + (index + 1) + ' 条音频轨淡入',
        min: 0, max: Math.max(0, track.durationSec / 2), step: 0.05, value: track.fadeInSec,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { fadeInSec: value });
          logEdit('fadeInSec', value, res);
        }
      });
      appendAudioNumber(controls, {
        label: '淡出(秒)', ariaLabel: '第 ' + (index + 1) + ' 条音频轨淡出',
        min: 0, max: Math.max(0, track.durationSec / 2), step: 0.05, value: track.fadeOutSec,
        onChange: function (value) {
          const res = DEMO.updateProjectAudioTrack(project, track.id, { fadeOutSec: value });
          logEdit('fadeOutSec', value, res);
        }
      });

      const duplicateBtn = el('button', 'ghost small', '复制音轨');
      duplicateBtn.type = 'button';
      duplicateBtn.title = '复制当前音频轨（共享同一本地音频源，可再拖动/裁剪成新片段）';
      duplicateBtn.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨复制');
      duplicateBtn.addEventListener('click', function () {
        const res = DEMO.addProjectAudioTrack(project, {
          name: (track.name + ' 副本').slice(0, AUDIO_TRACK_MODEL.MAX_NAME_LENGTH),
          kind: track.kind,
          source: track.source,
          blobKey: track.blobKey,
          mimeType: track.mimeType,
          fileName: track.fileName,
          sourceDurationSec: track.sourceDurationSec,
          offsetSec: track.offsetSec,
          durationSec: track.durationSec,
          startBar: track.startBar,
          startStep: track.startStep,
          fadeInSec: track.fadeInSec,
          fadeOutSec: track.fadeOutSec
        });
        if (!res.changed) {
          toast(res.reason || '无法复制音频轨');
          return;
        }
        logEvent('audio_track_duplicated', {
          input: { sourceTrackId: track.id, name: track.name },
          output: {
            newTrackId: res.track.id,
            audioTrackCount: project.audioTracks.length,
            sharedBlobKey: track.blobKey,
            startBar: res.track.startBar,
            startStep: res.track.startStep
          }
        });
        save();
        renderActive();
        toast('已复制音频轨：' + track.name + '（可拖动/裁剪新片段）');
      });
      controls.appendChild(duplicateBtn);

      const replaceInput = makeHiddenAudioInput('audio-track-replace-input');
      replaceInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 条音频轨替换音频输入');
      replaceInput.addEventListener('change', function () {
        const file = replaceInput.files && replaceInput.files[0];
        if (file) replaceAudioTrackSource(project, track, file);
        replaceInput.value = '';
      });
      const replaceBtn = el('button', 'ghost small', '替换音频');
      replaceBtn.type = 'button';
      replaceBtn.title = '保留位置与淡入淡出参数，替换这一轨的音频源';
      replaceBtn.addEventListener('click', function () {
        replaceInput.value = '';
        replaceInput.click();
      });
      controls.append(replaceBtn, replaceInput);

      const span = AUDIO_TRACK_MODEL.trackSpanBars(track, project.tempo);
      controls.appendChild(el('span', 'audio-track-meta',
        AUDIO_TRACK_MODEL.kindLabel(track.kind) + ' · 第 ' + (span.startBar + 1) + ' 小节第 ' + (track.startStep + 1) +
        ' 格起 · 覆盖第 ' + (span.startBar + 1) + '–' + (span.endBar + 1) + ' 小节 · 源 ' +
        AUDIO_TRACK_MODEL.formatSeconds(track.sourceDurationSec) + ' · ' + track.source));

      const removeBtn = el('button', 'ghost small', '删除');
      removeBtn.type = 'button';
      removeBtn.addEventListener('click', function () {
        const removed = DEMO.removeProjectAudioTrack(project, track.id);
        if (!removed.changed) return;
        let blobDeleted = false;
        if (track.blobKey && AUDIO_STORE && !isBlobKeyReferenced(track.blobKey)) {
          blobDeleted = true;
          AUDIO_STORE.delete(track.blobKey).catch(function () { /* 删除 Blob 失败不影响元数据清理 */ });
        }
        logEvent('audio_track_removed', {
          input: { trackId: track.id, name: track.name, blobKey: track.blobKey },
          output: { audioTrackCount: project.audioTracks.length, mixChannels: Object.keys(project.mix.tracks), blobDeleted: blobDeleted }
        });
        save();
        renderActive();
        toast('已删除音频轨：' + track.name);
      });
      controls.appendChild(removeBtn);

      // 8 小节时间轴：小节网格 + 可拖动/裁剪波形片段
      const lane = el('div', 'audio-track-timeline');
      for (let b = 0; b < project.bars; b += 1) {
        const mark = el('span', 'audio-track-bar-mark', String(b + 1));
        mark.style.left = ((b / project.bars) * 100) + '%';
        mark.style.width = (100 / project.bars) + '%';
        mark.title = '第 ' + (b + 1) + ' 小节';
        lane.appendChild(mark);
      }
      const startSteps = track.startBar * 8 + track.startStep;
      const startSec = (startSteps / 8) * barSec;
      const leftPct = Math.max(0, Math.min(100, (startSec / totalSec) * 100));
      const widthPct = Math.max(2, Math.min(100 - leftPct, (track.durationSec / totalSec) * 100));
      const clip = el('div', 'audio-clip');
      clip.style.left = leftPct + '%';
      clip.style.width = widthPct + '%';
      clip.setAttribute('data-track-id', track.id);
      clip.title = '拖动片段移动位置；拖动左右手柄裁剪起止（吸附到 1/8 格）';
      const canvas = document.createElement('canvas');
      canvas.className = 'audio-clip-wave';
      canvas.width = 480;
      canvas.height = 44;
      const clipLabel = el('span', 'audio-clip-label', track.name + ' · ' + AUDIO_TRACK_MODEL.formatSeconds(track.durationSec));
      const handleL = el('span', 'audio-clip-handle left');
      handleL.title = '拖动裁剪左边界（保留时间线上的位置，修改裁剪起点/时长）';
      const handleR = el('span', 'audio-clip-handle right');
      handleR.title = '拖动裁剪右边界（修改播放时长）';
      clip.append(canvas, clipLabel, handleL, handleR);
      lane.appendChild(clip);
      const lanePlayhead = el('span', 'timeline-playhead lane-playhead');
      lane.appendChild(lanePlayhead);
      row.appendChild(lane);
      getAudioTrackWaveform(track.blobKey).then(function (info) {
        if (info) drawAudioClipWaveform(canvas, info, track.offsetSec, track.durationSec);
      });
      attachAudioClipDrag(clip, handleL, handleR, project, track, barSec, stepSec, totalSec);
      timelineStack.appendChild(row);
    });
    // 同一条时间轴里继续渲染软音源轨（与音频轨同一个轨道组件/泳道，不新开面板）
    (project.synthTracks || []).forEach(function (synthTrack, index) {
      timelineStack.appendChild(renderSynthTrackRow(project, synthTrack, index));
    });
    wrap.appendChild(renderAddTrackControls(project));
    updateTimelinePlayheadDom(project);
    return wrap;
  }

  function addSynthTrackWithLog(project, patch) {
    const res = DEMO.addProjectSynthTrack(project, patch);
    if (!res.changed) {
      toast(res.reason || '无法添加软音源轨');
      return res;
    }
    logEvent('synth_track_added', {
      input: {
        projectId: project.id,
        name: res.track.name,
        instrument: res.track.instrument,
        pattern: res.track.pattern,
        octaveOffset: res.track.octaveOffset
      },
      output: {
        trackId: res.track.id,
        synthTrackCount: project.synthTracks.length,
        mixChannel: !!(project.mix && project.mix.tracks && project.mix.tracks[res.track.id]),
        sectionTracks: project.sections.map(function (sec) { return sec.tracks ? sec.tracks[res.track.id] : null; })
      }
    });
    save();
    renderActive();
    toast('已添加软音源轨：' + res.track.name + '（' + SOFT_SYNTH_MODEL.instrumentLabel(res.track.instrument) +
      ' · ' + SOFT_SYNTH_MODEL.patternLabel(res.track.pattern) + '）');
    return res;
  }

  // 统一轨道组件 - 软音源轨行：与音频轨同一 DOM 结构（controls + 共用标尺/竖线的 .audio-track-timeline 泳道）
  function renderSynthTrackRow(project, track, index) {
    const row = el('div', 'synth-track-row audio-track-row');
    row.setAttribute('data-track-id', track.id);
    const controls = el('div', 'audio-track-controls');
    row.appendChild(controls);

    function logEdit(field, value, res) {
      logEvent('synth_track_edited', {
        input: { trackId: track.id, field: field, value: value },
        output: { changed: res.changed, before: res.before, after: res.after, synthTrackCount: project.synthTracks.length }
      });
      save();
      renderActive();
      if (res.changed) toast('已更新软音源轨：' + track.name);
    }

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'soft-synth-name';
    nameInput.value = track.name;
    nameInput.maxLength = SOFT_SYNTH_MODEL.MAX_NAME_LENGTH;
    nameInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 条软音源轨名称');
    nameInput.addEventListener('change', function () {
      const res = DEMO.updateProjectSynthTrack(project, track.id, { name: nameInput.value });
      logEdit('name', nameInput.value, res);
    });
    controls.appendChild(nameInput);

    const instSelect = document.createElement('select');
    instSelect.className = 'soft-synth-instrument';
    instSelect.setAttribute('aria-label', '第 ' + (index + 1) + ' 条软音源轨音色');
    SOFT_SYNTH_MODEL.INSTRUMENTS.forEach(function (item) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      instSelect.appendChild(opt);
    });
    instSelect.value = track.instrument;
    instSelect.addEventListener('change', function () {
      const res = DEMO.updateProjectSynthTrack(project, track.id, { instrument: instSelect.value });
      logEdit('instrument', instSelect.value, res);
    });
    controls.appendChild(instSelect);

    const patSelect = document.createElement('select');
    patSelect.className = 'soft-synth-pattern';
    patSelect.setAttribute('aria-label', '第 ' + (index + 1) + ' 条软音源轨音型');
    SOFT_SYNTH_MODEL.PATTERNS.forEach(function (item) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      patSelect.appendChild(opt);
    });
    patSelect.value = track.pattern;
    patSelect.addEventListener('change', function () {
      const res = DEMO.updateProjectSynthTrack(project, track.id, { pattern: patSelect.value });
      logEdit('pattern', patSelect.value, res);
    });
    controls.appendChild(patSelect);

    const octSelect = document.createElement('select');
    octSelect.className = 'soft-synth-octave';
    octSelect.setAttribute('aria-label', '第 ' + (index + 1) + ' 条软音源轨八度');
    for (let oct = SOFT_SYNTH_MODEL.OCTAVE_MIN; oct <= SOFT_SYNTH_MODEL.OCTAVE_MAX; oct += 1) {
      const opt = document.createElement('option');
      opt.value = String(oct);
      opt.textContent = oct === 0 ? '原八度' : ((oct > 0 ? '+' : '') + oct + ' 八度');
      octSelect.appendChild(opt);
    }
    octSelect.value = String(track.octaveOffset);
    octSelect.addEventListener('change', function () {
      const res = DEMO.updateProjectSynthTrack(project, track.id, { octaveOffset: Number(octSelect.value) || 0 });
      logEdit('octaveOffset', Number(octSelect.value) || 0, res);
    });
    controls.appendChild(octSelect);

    controls.appendChild(el('span', 'audio-track-meta',
      '软音源 · ' + SOFT_SYNTH_MODEL.instrumentLabel(track.instrument) + ' · ' +
      SOFT_SYNTH_MODEL.patternLabel(track.pattern) + ' · 跟随和弦自动伴奏'));

    const removeBtn = el('button', 'ghost small', '删除');
    removeBtn.type = 'button';
    removeBtn.addEventListener('click', function () {
      const removed = DEMO.removeProjectSynthTrack(project, track.id);
      if (!removed.changed) return;
      logEvent('synth_track_removed', {
        input: { trackId: track.id, name: track.name, instrument: track.instrument, pattern: track.pattern },
        output: { synthTrackCount: project.synthTracks.length, mixChannels: Object.keys(project.mix.tracks) }
      });
      save();
      renderActive();
      toast('已删除软音源轨：' + track.name);
    });
    controls.appendChild(removeBtn);

    const totalSteps = project.bars * 8;
    const lane = el('div', 'audio-track-timeline synth-track-timeline');
    for (let b = 0; b < project.bars; b += 1) {
      const mark = el('span', 'audio-track-bar-mark', String(b + 1));
      mark.style.left = ((b / project.bars) * 100) + '%';
      mark.style.width = (100 / project.bars) + '%';
      mark.title = '第 ' + (b + 1) + ' 小节';
      lane.appendChild(mark);
    }
    const chordMap = (window.MusicLogic && window.MusicLogic.CHORDS) || {};
    const events = SOFT_SYNTH_MODEL.buildSynthEvents(track, project, chordMap);
    events.forEach(function (ev) {
      const leftPct = Math.max(0, Math.min(100, ((ev.bar * 8 + ev.step) / totalSteps) * 100));
      const widthPct = Math.max(0.7, Math.min(100 - leftPct, ((ev.len || 1) / totalSteps) * 100));
      const block = el('span', 'synth-note-block pattern-' + track.pattern);
      block.style.left = leftPct + '%';
      block.style.width = widthPct + '%';
      block.title = '第 ' + (ev.bar + 1) + ' 小节 · ' + DEMO.noteNameFromMidi(ev.pitch) +
        ' · ' + SOFT_SYNTH_MODEL.instrumentLabel(track.instrument) + ' · ' + SOFT_SYNTH_MODEL.patternLabel(track.pattern);
      lane.appendChild(block);
    });
    const lanePlayhead = el('span', 'timeline-playhead lane-playhead');
    lane.appendChild(lanePlayhead);
    row.appendChild(lane);
    return row;
  }

  // 统一添加音轨区（时间轴下方；软音源为默认内置，不弹导入窗口）
  function renderAddTrackControls(project) {
    const list = project.synthTracks || [];
    const atMax = list.length >= SOFT_SYNTH_MODEL.MAX_SYNTH_TRACKS;
    if (atMax) {
      return el('p', 'demo-fine', '已达到 ' + SOFT_SYNTH_MODEL.MAX_SYNTH_TRACKS + ' 条软音源轨上限，删除不需要的轨道后可继续添加。');
    }
    const addBox = el('div', 'soft-synth-add-block');
    addBox.appendChild(el('div', 'soft-synth-add-title', '＋ 添加音轨（内置软音源，不需要导入音频）'));
    addBox.appendChild(el('p', 'demo-fine', '一键添加常用组合，或自定义音色/音型/八度；添加后会直接插入到上方时间轴轨道中，共用同一条竖线播放头。'));

    const presetsRow = el('div', 'soft-synth-presets');
    presetsRow.appendChild(el('span', 'demo-fine', '一键添加：'));
    SOFT_SYNTH_MODEL.PRESETS.forEach(function (preset) {
      const btn = el('button', 'ghost small', '＋ ' + preset.name);
      btn.type = 'button';
      btn.title = '一键添加软音源轨：' + SOFT_SYNTH_MODEL.instrumentLabel(preset.instrument) + ' · ' + SOFT_SYNTH_MODEL.patternLabel(preset.pattern);
      btn.addEventListener('click', function () {
        addSynthTrackWithLog(project, {
          name: preset.name,
          instrument: preset.instrument,
          pattern: preset.pattern,
          octaveOffset: preset.octaveOffset
        });
      });
      presetsRow.appendChild(btn);
    });
    addBox.appendChild(presetsRow);

    const custom = el('div', 'soft-synth-add-row');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'soft-synth-name';
    nameInput.placeholder = '名称（可选）';
    nameInput.maxLength = SOFT_SYNTH_MODEL.MAX_NAME_LENGTH;
    nameInput.setAttribute('aria-label', '新软音源轨名称');
    custom.appendChild(nameInput);

    const instrumentSelect = document.createElement('select');
    instrumentSelect.className = 'soft-synth-instrument';
    instrumentSelect.setAttribute('aria-label', '新软音源轨音色');
    SOFT_SYNTH_MODEL.INSTRUMENTS.forEach(function (item) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      instrumentSelect.appendChild(opt);
    });
    instrumentSelect.value = 'piano';
    custom.appendChild(instrumentSelect);

    const patternSelect = document.createElement('select');
    patternSelect.className = 'soft-synth-pattern';
    patternSelect.setAttribute('aria-label', '新软音源轨音型');
    SOFT_SYNTH_MODEL.PATTERNS.forEach(function (item) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      patternSelect.appendChild(opt);
    });
    patternSelect.value = 'block';
    custom.appendChild(patternSelect);

    const octaveSelect = document.createElement('select');
    octaveSelect.className = 'soft-synth-octave';
    octaveSelect.setAttribute('aria-label', '新软音源轨八度');
    for (let oct = SOFT_SYNTH_MODEL.OCTAVE_MIN; oct <= SOFT_SYNTH_MODEL.OCTAVE_MAX; oct += 1) {
      const opt = document.createElement('option');
      opt.value = String(oct);
      opt.textContent = oct === 0 ? '原八度' : ((oct > 0 ? '+' : '') + oct + ' 八度');
      octaveSelect.appendChild(opt);
    }
    octaveSelect.value = '0';
    custom.appendChild(octaveSelect);

    const addBtn = el('button', 'primary small', '添加软音源轨');
    addBtn.type = 'button';
    addBtn.addEventListener('click', function () {
      const instrument = instrumentSelect.value;
      const pattern = patternSelect.value;
      const fallbackName = SOFT_SYNTH_MODEL.instrumentLabel(instrument) + '·' + SOFT_SYNTH_MODEL.patternLabel(pattern);
      addSynthTrackWithLog(project, {
        name: nameInput.value.trim() || fallbackName,
        instrument: instrument,
        pattern: pattern,
        octaveOffset: Number(octaveSelect.value) || 0
      });
    });
    custom.appendChild(addBtn);
    addBox.appendChild(custom);
    return addBox;
  }

  function appendAudioNumber(parent, options) {
    const field = el('label', 'audio-track-field');
    field.appendChild(el('span', '', options.label));
    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(options.min);
    input.max = String(options.max);
    input.step = String(options.step);
    input.value = String(options.value);
    input.className = 'audio-track-number';
    input.setAttribute('aria-label', options.ariaLabel);
    input.addEventListener('change', function () {
      options.onChange(Number(input.value));
    });
    field.appendChild(input);
    parent.appendChild(field);
    return input;
  }

  function applyProjectSongForm(project, formId) {
    if (!SONG_FORM_MODEL || !DEMO.applySongForm) {
      toast('曲式模型未加载');
      return;
    }
    const form = SONG_FORM_MODEL.getForm(formId);
    if (!form) {
      toast('未知曲式模板');
      return;
    }
    const snapshot = JSON.parse(JSON.stringify(project));
    const res = DEMO.applySongForm(project, formId);
    if (!res.changed) {
      toast(res.reason || '无法套用曲式模板');
      return;
    }
    project.versions.unshift({
      id: 'ver-' + Date.now(),
      note: '套用曲式「' + form.title + '」前',
      snapshot: snapshot,
      createdAt: new Date().toISOString()
    });
    logEvent('project_form_applied', {
      input: { projectId: project.id, formId: formId, fromBars: snapshot.bars, tempo: project.tempo },
      output: {
        changed: true,
        formId: res.formId,
        formTitle: res.formTitle,
        bars: res.bars,
        durationSec: res.durationSec,
        sections: res.sections,
        versionNote: '套用曲式「' + form.title + '」前'
      }
    });
    save();
    renderActive();
    toast('已套用曲式模板：' + form.title + '（' + res.bars + ' 小节 · 约 ' + SONG_FORM_MODEL.formatDuration(res.durationSec) + '，已保留套用前版本）');
  }

  function renderProjectFormPlanner(project) {
    if (!SONG_FORM_MODEL) return null;
    const analyze = SONG_FORM_MODEL.analyzeProjectForm(project);
    const wrap = el('div', 'project-form-planner');
    wrap.appendChild(el('h4', '', '曲式规划器（作品阶段）'));
    wrap.appendChild(el('p', 'demo-fine project-form-status', '当前：' + analyze.formTitle + ' · ' + analyze.bars +
      ' 小节 · 约 ' + analyze.durationLabel + '（' + analyze.tempo + ' BPM）' +
      (analyze.matchesTemplate ? '' : ' · 自定义小节数')));
    wrap.appendChild(el('p', 'demo-fine', '套用曲式模板会按当前素材展开/循环和弦、贝斯、鼓组、旋律与乐段配器，并自动保留“套用曲式前”版本快照；之后仍可手动编辑每个小节。'));
    const options = el('div', 'project-form-options');
    SONG_FORM_MODEL.listForms().forEach(function (form) {
      const sec = SONG_FORM_MODEL.estimateDurationSec(form.bars, project.tempo);
      const active = analyze.formId === form.id && analyze.matchesTemplate;
      const btn = el('button', 'ghost small project-form-btn' + (active ? ' active' : ''), form.title + '（' + form.bars + ' 小节 · 约 ' + SONG_FORM_MODEL.formatDuration(sec) + '）');
      btn.type = 'button';
      btn.setAttribute('data-form-id', form.id);
      btn.title = form.description;
      btn.addEventListener('click', function () { applyProjectSongForm(project, form.id); });
      options.appendChild(btn);
    });
    wrap.appendChild(options);
    const suggested = SONG_FORM_MODEL.suggestNextForm(project);
    if (suggested) {
      wrap.appendChild(el('p', 'demo-fine project-form-suggest', '建议下一阶段：' + suggested.title + '（' + suggested.bars + ' 小节，约 ' +
        SONG_FORM_MODEL.formatDuration(SONG_FORM_MODEL.estimateDurationSec(suggested.bars, project.tempo)) + '）—— 点击上方按钮即可展开。'));
    } else {
      wrap.appendChild(el('p', 'demo-fine project-form-suggest', '已达到完整歌曲曲式长度，可以继续精修编曲、歌词、混音与母带。'));
    }
    const curve = SONG_FORM_MODEL.energyCurve(project);
    if (curve.length) {
      const curveBox = el('div', 'project-energy-curve');
      curveBox.appendChild(el('span', 'demo-muted', '乐段能量曲线：'));
      curve.forEach(function (point) {
        const bar = el('span', 'project-energy-bar');
        bar.style.setProperty('--energy', String(Math.max(0.12, point.energy)));
        bar.title = point.name + '（第 ' + (point.startBar + 1) + '–' + (point.startBar + point.bars) + ' 小节）· 能量 ' +
          Math.round(point.energy * 100) + '%';
        bar.appendChild(el('i', '', point.name));
        curveBox.appendChild(bar);
      });
      wrap.appendChild(curveBox);
    }
    return wrap;
  }

  function renderProjectStrip(lesson, context) {
    const project = getProject();
    DEMO.ensureProjectDesign(project);
    const strip = el('div', 'project-strip');
    const editing = projectEditor && projectEditor.projectId === project.id ? projectEditor : null;

    const head = el('div', 'project-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '当前工程'));
    title.appendChild(el('h3', '', project.title));
    head.appendChild(title);
    const meta = el('div', 'project-meta');
    meta.appendChild(el('span', '', project.bars + ' 小节'));
    meta.appendChild(el('span', '', project.tempo + ' BPM'));
    meta.appendChild(el('span', '', DEMO.scaleDisplayLabel(project.key)));
    meta.appendChild(el('span', '', project.tracks.melody.length + ' 个旋律音'));
    meta.appendChild(el('span', '', (project.lyrics && project.lyrics.lines ? project.lyrics.lines.length : 0) + ' 句词'));
    if (project.source === 'audio') meta.appendChild(el('span', '', '音频转写'));
    head.appendChild(meta);
    strip.appendChild(head);
    strip.appendChild(el('p', 'demo-fine project-guide', '8 小节实验室从上到下：编曲与乐段 → 歌词与词曲对位 → 录音/音频轨 → 调音台（EQ/压缩/发送/混音诊断）→ 母带（限制器/响度/成品 WAV/DAW 交接包）；底部是播放、检查与导出按钮。'));

    const offKeyCount = project.tracks.melody.filter(function (n) {
      return !DEMO.isPitchInScale(n.pitch, project.key);
    }).length;

    const bars = el('div', 'project-bars');
    for (let bar = 0; bar < project.bars; bar += 1) {
      const cell = el('div', 'project-bar');
      const barSection = DEMO.sectionAtBar(project, bar);
      if (barSection && barSection.startBar === bar && project.sections.length > 1) {
        cell.appendChild(el('span', 'project-section-tag', barSection.name));
      }
      cell.appendChild(el('span', 'project-bar-num', '第 ' + (bar + 1) + ' 小节'));
      const melody = el('div', 'project-melody');
      const notes = project.tracks.melody.filter(function (n) { return n.bar === bar; }).slice().sort(function (a, b) {
        return a.step - b.step || a.pitch - b.pitch;
      });
      if (notes.length) {
        notes.forEach(function (note) {
          const inScale = DEMO.isPitchInScale(note.pitch, project.key);
          const label = DEMO.noteNameFromMidi(note.pitch);
          const noteLen = Math.max(1, Math.min(8, Math.round(note.len || 1)));
          const dot = el('button', 'project-dot' + (inScale ? '' : ' off-key'));
          dot.type = 'button';
          if (noteLen > 1) dot.style.width = Math.min(24, 7 + (noteLen - 1) * 3) + 'px';
          dot.title = label + ' · 第 ' + (note.step + 1) + ' 格' +
            (noteLen > 1 ? ' · 时值 ' + noteLen + ' 格' : '') +
            (inScale ? '' : '（调外音）') + ' · 点击删除';
          dot.setAttribute('aria-label', dot.title);
          dot.addEventListener('click', function (event) {
            event.stopPropagation();
            project.tracks.melody = project.tracks.melody.filter(function (n) {
              return !(n.bar === note.bar && n.step === note.step && n.pitch === note.pitch);
            });
            project.updatedAt = new Date().toISOString();
            save();
            renderActive();
            toast('已删除旋律音 ' + label);
          });
          melody.appendChild(dot);
        });
      } else {
        melody.appendChild(el('span', 'project-empty', '—'));
      }
      cell.appendChild(melody);
      cell.appendChild(el('div', 'project-chord', project.tracks.chords[bar] || '—'));
      cell.appendChild(el('div', 'project-bass', project.tracks.bass[bar] || '—'));
      const barDrum = (project.tracks.drums || [])[bar] || 'none';
      if (barDrum !== 'none') {
        const drumTag = el('div', 'project-drum', '鼓 ' + DEMO.drumPatternShort(barDrum));
        drumTag.title = DEMO.drumPatternLabel(barDrum);
        cell.appendChild(drumTag);
      }
      (project.audioTracks || []).forEach(function (audioTrack) {
        if (audioTrack.startBar !== bar) return;
        const span = AUDIO_TRACK_MODEL.trackSpanBars(audioTrack, project.tempo);
        const audioTag = el('div', 'project-audio-tag', '♪ ' + audioTrack.name);
        audioTag.title = AUDIO_TRACK_MODEL.kindLabel(audioTrack.kind) + ' · 第 ' + (span.startBar + 1) + '–' + (span.endBar + 1) +
          ' 小节 · ' + AUDIO_TRACK_MODEL.formatSeconds(audioTrack.durationSec);
        cell.appendChild(audioTag);
      });
      bars.appendChild(cell);
    }
    strip.appendChild(bars);

    // 自定义乐段 + 乐器音色 + 鼓组节奏
    const arrange = el('div', 'project-arrange');
    arrange.appendChild(el('h4', '', '乐段与配器'));
    function sectionSnapshot() {
      return project.sections.map(function (sec) {
        return {
          id: sec.id,
          name: sec.name,
          startBar: sec.startBar,
          bars: sec.bars,
          tracks: sec.tracks ? Object.assign({}, sec.tracks) : null
        };
      });
    }
    const basicFields = el('div', 'project-basic-fields');
    const tempoField = el('label', 'field');
    tempoField.appendChild(el('span', '', '速度 BPM（30–240）'));
    const tempoInput = document.createElement('input');
    tempoInput.type = 'number';
    tempoInput.className = 'project-tempo-input';
    tempoInput.min = '30';
    tempoInput.max = '240';
    tempoInput.value = String(project.tempo);
    tempoInput.setAttribute('aria-label', '工程速度 BPM');
    tempoInput.addEventListener('change', function () {
      const res = DEMO.setProjectTempo(project, tempoInput.value);
      logEvent('project_tempo_changed', {
        input: { projectId: project.id, from: res.before, value: Number(tempoInput.value) },
        output: { changed: res.changed, before: res.before, after: res.after }
      });
      save();
      renderActive();
      if (res.changed) toast('工程速度：' + res.after + ' BPM');
    });
    tempoField.appendChild(tempoInput);
    basicFields.appendChild(tempoField);

    const keyField = el('label', 'field');
    keyField.appendChild(el('span', '', '调性'));
    const keySelect = document.createElement('select');
    keySelect.className = 'project-key-select';
    keySelect.setAttribute('aria-label', '工程调性');
    const keyRoots = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const rootLabels = { 'C#': 'C# / Db', 'D#': 'D# / Eb', 'F#': 'F# / Gb', 'G#': 'G# / Ab', 'A#': 'A# / Bb' };
    const modeLabels = { major: '大调', minor: '小调', dorian: '多利亚' };
    let keyFound = false;
    ['major', 'minor', 'dorian'].forEach(function (mode) {
      keyRoots.forEach(function (root) {
        const opt = document.createElement('option');
        const value = root + ' ' + mode;
        opt.value = value;
        opt.textContent = (rootLabels[root] || root) + ' ' + modeLabels[mode];
        if (value === project.key) keyFound = true;
        keySelect.appendChild(opt);
      });
    });
    if (!keyFound && project.key) {
      const custom = document.createElement('option');
      custom.value = project.key;
      custom.textContent = project.key;
      keySelect.appendChild(custom);
    }
    keySelect.value = project.key;
    keySelect.addEventListener('change', function () {
      const res = DEMO.setProjectKey(project, keySelect.value);
      logEvent('project_key_changed', {
        input: { projectId: project.id, from: res.before, value: keySelect.value },
        output: { changed: res.changed, before: res.before, after: res.after }
      });
      save();
      renderActive();
      if (res.changed) toast('工程调性：' + DEMO.scaleDisplayLabel(res.after));
    });
    keyField.appendChild(keySelect);
    basicFields.appendChild(keyField);
    arrange.appendChild(basicFields);

    const barsField = el('label', 'field project-bars-field');
    barsField.appendChild(el('span', '', '工程总小节数（' + DEMO.MIN_PROJECT_BARS + '–' + DEMO.MAX_PROJECT_BARS + '）'));
    const totalBarsInput = document.createElement('input');
    totalBarsInput.type = 'number';
    totalBarsInput.className = 'project-total-bars';
    totalBarsInput.min = String(DEMO.MIN_PROJECT_BARS);
    totalBarsInput.max = String(DEMO.MAX_PROJECT_BARS);
    totalBarsInput.value = String(project.bars);
    totalBarsInput.title = '调整总小节数（扩展会循环已有和弦/贝斯/鼓组，缩小时会移除超出范围的旋律音）';
    totalBarsInput.setAttribute('aria-label', '工程总小节数');
    totalBarsInput.addEventListener('change', function () {
      const beforeBars = project.bars;
      const res = DEMO.setProjectBars(project, totalBarsInput.value);
      logEvent('project_bars_changed', {
        input: { from: beforeBars, bars: Number(totalBarsInput.value) },
        output: {
          changed: res.changed,
          bars: res.bars,
          removedMelody: res.removedMelody || 0,
          sections: sectionSnapshot()
        }
      });
      save();
      renderActive();
      if (res.changed) {
        toast('总小节数改为 ' + res.bars + ' 小节' + (res.removedMelody ? '（移除 ' + res.removedMelody + ' 个超界旋律音）' : ''));
      }
    });
    barsField.appendChild(totalBarsInput);
    arrange.appendChild(barsField);

    const formPlanner = renderProjectFormPlanner(project);
    if (formPlanner) arrange.appendChild(formPlanner);

    const sectionsRow = el('div', 'project-sections');
    project.sections.forEach(function (sec, index) {
      const row = el('div', 'project-section-row');
      row.appendChild(el('span', 'project-section-range', '第 ' + (sec.startBar + 1) +
        (sec.bars > 1 ? '–' + (sec.startBar + sec.bars) : '') + ' 小节'));
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'project-section-name';
      nameInput.value = sec.name;
      nameInput.maxLength = 16;
      nameInput.title = '乐段名称（最多 16 字）';
      nameInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 个乐段名称');
      nameInput.addEventListener('change', function () {
        const res = DEMO.setProjectSectionName(project, index, nameInput.value);
        logEvent('project_section_changed', {
          input: { action: 'rename', index: index, name: nameInput.value },
          output: { changed: res.changed, sections: sectionSnapshot() }
        });
        save();
        renderActive();
      });
      row.appendChild(nameInput);
      const barsInput = document.createElement('input');
      barsInput.type = 'number';
      barsInput.className = 'project-section-bars';
      barsInput.min = '1';
      barsInput.max = String(project.bars - (project.sections.length - 1));
      barsInput.value = String(sec.bars);
      barsInput.title = '该乐段小节数（总小节数不变，自动从其他乐段挪入/挪出）';
      barsInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 个乐段小节数');
      barsInput.addEventListener('change', function () {
        const res = DEMO.setProjectSectionBars(project, index, barsInput.value);
        logEvent('project_section_changed', {
          input: { action: 'resize', index: index, bars: Number(barsInput.value) },
          output: { changed: res.changed, sections: sectionSnapshot() }
        });
        save();
        renderActive();
      });
      row.appendChild(barsInput);
      row.appendChild(el('span', 'project-section-unit', '小节'));
      const moveUp = el('button', 'ghost small', '上移');
      moveUp.type = 'button';
      moveUp.disabled = index === 0;
      moveUp.title = '把该乐段及其中内容上移一位';
      moveUp.addEventListener('click', function () {
        const res = DEMO.moveProjectSection(project, index, -1);
        if (!res.changed) return;
        logEvent('project_section_changed', {
          input: { action: 'move', index: index, direction: -1 },
          output: { changed: true, sections: sectionSnapshot() }
        });
        save();
        renderActive();
        toast('已上移乐段：' + project.sections[index - 1].name);
      });
      row.appendChild(moveUp);
      const moveDown = el('button', 'ghost small', '下移');
      moveDown.type = 'button';
      moveDown.disabled = index === project.sections.length - 1;
      moveDown.title = '把该乐段及其中内容下移一位';
      moveDown.addEventListener('click', function () {
        const res = DEMO.moveProjectSection(project, index, 1);
        if (!res.changed) return;
        logEvent('project_section_changed', {
          input: { action: 'move', index: index, direction: 1 },
          output: { changed: true, sections: sectionSnapshot() }
        });
        save();
        renderActive();
        toast('已下移乐段：' + project.sections[index + 1].name);
      });
      row.appendChild(moveDown);
      const auditionSec = el('button', 'ghost small', '试听');
      auditionSec.type = 'button';
      auditionSec.title = '试听该乐段（' + sec.bars + ' 小节）';
      auditionSec.addEventListener('click', function () {
        const cfg = DEMO.projectSectionConfig(project, index);
        if (!cfg) return;
        playPreparedConfig(cfg, false);
        logEvent('section_auditioned', {
          input: { index: index, sectionId: sec.id, name: sec.name, startBar: sec.startBar, bars: sec.bars },
          output: { bars: cfg.bars, melodyCount: cfg.melody.length, drums: cfg.drums, audioClipCount: (cfg.audioClips || []).length }
        });
        toast('试听乐段：' + sec.name + '（' + sec.bars + ' 小节）');
      });
      row.appendChild(auditionSec);
      const loopSec = el('button', 'ghost small', '循环');
      loopSec.type = 'button';
      loopSec.title = '循环播放该乐段（点停止结束）';
      loopSec.addEventListener('click', function () {
        const cfg = DEMO.projectSectionConfig(project, index);
        if (!cfg) return;
        playPreparedConfig(cfg, true);
        logEvent('section_looped', {
          input: { index: index, sectionId: sec.id, name: sec.name, startBar: sec.startBar, bars: sec.bars },
          output: { bars: cfg.bars, melodyCount: cfg.melody.length, audioClipCount: (cfg.audioClips || []).length }
        });
        toast('循环乐段：' + sec.name + '（点“停止”结束）');
      });
      row.appendChild(loopSec);
      const duplicateSec = el('button', 'ghost small', '复制');
      duplicateSec.type = 'button';
      duplicateSec.title = '把该乐段复制追加到工程末尾（总小节数最多 ' + DEMO.MAX_PROJECT_BARS + '）';
      duplicateSec.addEventListener('click', function () {
        const res = DEMO.duplicateProjectSection(project, index);
        if (!res.changed) {
          toast(res.reason || '无法复制乐段');
          return;
        }
        logEvent('section_duplicated', {
          input: { index: index, sectionId: sec.id, name: sec.name },
          output: {
            bars: res.bars,
            addedBars: res.addedBars,
            addedSection: res.addedSection,
            copiedNotes: res.copiedNotes
          }
        });
        save();
        renderActive();
        toast('已复制乐段「' + sec.name + '」：+' + res.addedBars + ' 小节（共 ' + res.bars + ' 小节）');
      });
      row.appendChild(duplicateSec);
      if (project.sections.length > 1) {
        const removeSec = el('button', 'ghost small', '删除');
        removeSec.type = 'button';
        removeSec.title = '删除该乐段并把小节并入相邻乐段';
        removeSec.addEventListener('click', function () {
          const res = DEMO.removeProjectSection(project, index);
          if (!res.changed) return;
          logEvent('project_section_changed', {
            input: { action: 'remove', index: index },
            output: { changed: true, sections: sectionSnapshot() }
          });
          save();
          renderActive();
          toast('已删除乐段，小节已并入相邻乐段');
        });
        row.appendChild(removeSec);
      }
      const trackToggles = el('div', 'project-section-tracks');
      const sectionTrackIds = MIX_MODEL.TRACKS
        .concat((project.audioTracks || []).map(function (t) { return t.id; }))
        .concat((project.synthTracks || []).map(function (t) { return t.id; }));
      sectionTrackIds.forEach(function (track) {
        const trackLabel = mixTrackLabelForProject(project, track);
        const label = el('label', 'project-section-track-toggle');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = !sec.tracks || sec.tracks[track] !== false;
        checkbox.title = '该乐段是否启用' + trackLabel + '（8 小节配器层次）';
        checkbox.setAttribute('aria-label', sec.name + ' 启用' + trackLabel);
        checkbox.addEventListener('change', function () {
          const res = DEMO.setProjectSectionTrack(project, index, track, checkbox.checked);
          logEvent('section_instruments_changed', {
            input: { index: index, sectionId: sec.id, track: track, enabled: checkbox.checked },
            output: {
              changed: res.changed,
              before: res.before,
              after: res.after,
              tracks: res.tracks || null,
              barTracks: DEMO.projectBarTracks(project).slice(sec.startBar, sec.startBar + sec.bars)
            }
          });
          save();
          renderActive();
          toast((checkbox.checked ? '已开启' : '已关闭') + '「' + sec.name + '」' + trackLabel);
        });
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(trackLabel));
        trackToggles.appendChild(label);
      });
      row.appendChild(trackToggles);
      sectionsRow.appendChild(row);
    });
    const addSec = el('button', 'ghost small', '添加乐段');
    addSec.type = 'button';
    addSec.disabled = project.sections.length >= project.bars;
    addSec.addEventListener('click', function () {
      const res = DEMO.addProjectSection(project);
      if (!res.changed) {
        toast('无法再添加乐段（至少每段 1 小节）');
        return;
      }
      logEvent('project_section_changed', {
        input: { action: 'add' },
        output: { changed: true, sections: sectionSnapshot() }
      });
      save();
      renderActive();
      toast('已添加乐段（自动从其他乐段挪 1 小节）');
    });
    sectionsRow.appendChild(addSec);
    arrange.appendChild(sectionsRow);

    const instRow = el('div', 'project-instruments');
    [['melody', '主旋律'], ['chords', '和弦'], ['bass', '贝斯']].forEach(function (pair) {
      const track = pair[0];
      const field = el('label', 'field');
      field.appendChild(el('span', '', pair[1] + '音色'));
      const select = document.createElement('select');
      (DEMO.INSTRUMENT_OPTIONS[track] || []).forEach(function (opt) {
        const option = document.createElement('option');
        option.value = opt.id;
        option.textContent = opt.label;
        select.appendChild(option);
      });
      select.value = project.instruments[track];
      select.setAttribute('aria-label', pair[1] + '音色');
      select.addEventListener('change', function () {
        const res = DEMO.setProjectInstrument(project, track, select.value);
        logEvent('project_instrument_changed', {
          input: { track: track, instrument: select.value },
          output: { changed: res.changed, instruments: res.instruments }
        });
        save();
        renderActive();
        toast('已切换' + pair[1] + '音色：' + DEMO.instrumentLabel(track, select.value));
      });
      field.appendChild(select);
      instRow.appendChild(field);
    });
    const drumField = el('label', 'field');
    drumField.appendChild(el('span', '', '鼓组节奏'));
    const drumSelect = document.createElement('select');
    const firstDrum = project.tracks.drums[0] || 'none';
    const allSameDrum = project.tracks.drums.every(function (p) { return p === firstDrum; });
    if (!allSameDrum) {
      const mixed = document.createElement('option');
      mixed.value = '';
      mixed.textContent = '（各小节不同）';
      drumSelect.appendChild(mixed);
    }
    DEMO.DRUM_PATTERNS.forEach(function (opt) {
      const option = document.createElement('option');
      option.value = opt.id;
      option.textContent = opt.label;
      drumSelect.appendChild(option);
    });
    drumSelect.value = allSameDrum ? firstDrum : '';
    drumSelect.setAttribute('aria-label', '鼓组节奏');
    drumSelect.addEventListener('change', function () {
      if (!drumSelect.value) return;
      const res = DEMO.setProjectDrumsAll(project, drumSelect.value);
      logEvent('project_drums_changed', {
        input: { pattern: drumSelect.value },
        output: { changed: res.changed, drums: res.drums }
      });
      save();
      renderActive();
      toast('鼓组节奏：' + DEMO.drumPatternLabel(drumSelect.value));
    });
    drumField.appendChild(drumSelect);
    instRow.appendChild(drumField);
    arrange.appendChild(instRow);
    strip.appendChild(arrange);
    strip.appendChild(renderLyricsPanel(project, lesson));
    strip.appendChild(renderAudioTracksPanel(project, lesson));
    strip.appendChild(renderMixPanel(project, lesson));
    strip.appendChild(renderMasteringPanel(project, lesson));

    if (offKeyCount > 0) {
      strip.appendChild(el('p', 'demo-fine', '有 ' + offKeyCount + ' 个调外音（红点）：点击红点可删除，或点“把调外音移到调内”；也可以先保存版本再改。'));
    }

    const actions = el('div', 'project-actions');
    const play = el('button', 'primary small', '播放工程');
    play.type = 'button';
    play.title = '从时间轴竖线当前位置开始播放当前工程';
    play.addEventListener('click', function () {
      triggerProjectPlay(project, false);
      loopPlay.textContent = '循环播放';
      toast('从竖线位置播放工程');
    });
    const loopPlay = el('button', 'ghost small', '循环播放');
    loopPlay.type = 'button';
    loopPlay.addEventListener('click', function () {
      if (audio.isLooping()) {
        audio.stop();
        stopTimelinePlayhead(project);
        logEvent('loop_toggled', { input: { on: false }, output: {} });
        loopPlay.textContent = '循环播放';
        toast('已停止循环播放');
        return;
      }
      triggerProjectPlay(project, true);
      loopPlay.textContent = '停止循环';
      toast('循环播放 8 小节工程（再点停止）');
    });
    const stop = el('button', 'ghost small', '停止');
    stop.type = 'button';
    stop.addEventListener('click', function () {
      audio.stop();
      audio.stopMetronome();
      stopTimelinePlayhead(project);
      loopPlay.textContent = '循环播放';
      metro.textContent = '节拍器';
    });
    const metro = el('button', 'ghost small', '节拍器');
    metro.type = 'button';
    metro.title = '按当前工程 BPM 播放节拍提示（强拍 / 弱拍）';
    metro.addEventListener('click', function () {
      if (audio.isMetronomeOn()) {
        audio.stopMetronome();
        logEvent('metronome_toggled', { input: { on: false }, output: {} });
        metro.textContent = '节拍器';
        toast('节拍器已关闭');
        return;
      }
      audio.startMetronome(project.tempo);
      logEvent('metronome_toggled', { input: { on: true, bpm: project.tempo }, output: {} });
      metro.textContent = '停止节拍器';
      toast('节拍器开：' + project.tempo + ' BPM');
    });
    const check = el('button', 'ghost small', '检查工程');
    check.type = 'button';
    check.addEventListener('click', function () {
      const feedback = DEMO.analyzeProject(project);
      logEvent('project_checked', {
        input: {
          projectId: project.id,
          tempo: project.tempo,
          key: project.key,
          melodyCount: project.tracks.melody.length,
          chords: project.tracks.chords.slice(),
          bass: project.tracks.bass.slice()
        },
        output: { level: feedback.level, message: feedback.message, issues: feedback.issues || [] }
      });
      addFeedback(lesson, feedback.level, feedback.message);
      renderActive();
    });
    const saveVer = el('button', 'ghost small', '保存版本');
    saveVer.type = 'button';
    saveVer.addEventListener('click', function () { saveVersion(project); });
    const versionOpen = projectVersionsOpen && projectVersionsOpen.projectId === project.id ? projectVersionsOpen : null;
    const versionBtn = el('button', versionOpen ? 'primary small' : 'ghost small',
      versionOpen ? '收起版本' : (project.versions.length ? '版本对比（' + project.versions.length + '）' : '版本对比'));
    versionBtn.type = 'button';
    versionBtn.addEventListener('click', function () {
      if (versionOpen) {
        projectVersionsOpen = null;
      } else {
        projectVersionsOpen = { projectId: project.id };
      }
      renderActive();
    });
    const midi = el('button', 'ghost small', '导出 MIDI');
    midi.type = 'button';
    midi.addEventListener('click', function () { exportProjectMidi(project); });
    const json = el('button', 'ghost small', '导出 JSON');
    json.type = 'button';
    json.addEventListener('click', function () { exportProjectJson(project); });
    const wav = el('button', 'ghost small', '导出 WAV');
    wav.type = 'button';
    wav.title = '离线渲染当前工程为 WAV（含音频轨、调音台参数与尾音，浏览器本地生成）';
    wav.addEventListener('click', function () { exportProjectWav(project); });
    const stems = el('button', 'ghost small', '导出分轨');
    stems.type = 'button';
    stems.title = '逐轨离线渲染为 WAV 分轨（保留乐段配器与轨道参数，不受静音/独奏影响）';
    stems.addEventListener('click', function () { exportProjectStems(project); });
    const edit = el('button', (editing ? 'primary' : 'ghost') + ' small', editing ? '收起编辑' : '编辑旋律');
    edit.type = 'button';
    edit.addEventListener('click', function () {
      if (editing) {
        projectEditor = null;
      } else {
        projectEditor = { projectId: project.id, bar: 0 };
      }
      renderActive();
    });

    // MIDI 导入：读取 .mid 文件 → 选主旋律通道 → 量化到 8 小节网格（替换旋律轨，和弦/贝斯保留）
    const midiInput = document.createElement('input');
    midiInput.type = 'file';
    midiInput.accept = '.mid,.midi,audio/midi';
    midiInput.style.display = 'none';
    midiInput.addEventListener('change', function () {
      const file = midiInput.files && midiInput.files[0];
      if (!file) return;
      if (!window.MusicLogic || !window.MusicLogic.parseMidi) {
        toast('MIDI 模块未加载');
        return;
      }
      file.arrayBuffer().then(function (buffer) {
        const parsed = window.MusicLogic.parseMidi(new Uint8Array(buffer));
        const result = window.MusicLogic.extractProjectFromMidi(parsed);
        const hasMelody = result.melody && result.melody.length;
        const hasChords = result.chords && result.chords.some(Boolean);
        const hasBass = result.bass && result.bass.some(Boolean);
        if (!hasMelody && !hasChords && !hasBass) {
          toast('MIDI 里没有可导入的音符');
          return;
        }
        const imported = [];
        if (hasMelody) {
          project.tracks.melody = result.melody;
          imported.push(result.melody.length + ' 个旋律音');
        }
        if (hasChords) {
          let chordBars = 0;
          for (let bar = 0; bar < project.bars; bar += 1) {
            if (!result.chords[bar]) continue;
            project.tracks.chords[bar] = result.chords[bar];
            if (!hasBass) project.tracks.bass[bar] = DEMO.bassForChord(result.chords[bar]);
            chordBars += 1;
          }
          imported.push(chordBars + ' 小节和弦');
        }
        if (hasBass) {
          let bassBars = 0;
          for (let bar = 0; bar < project.bars; bar += 1) {
            if (!result.bass[bar]) continue;
            project.tracks.bass[bar] = result.bass[bar];
            bassBars += 1;
          }
          imported.push(bassBars + ' 小节贝斯');
        }
        if (result.tempo && result.tempo >= 30 && result.tempo <= 240) {
          project.tempo = Math.round(result.tempo);
        }
        if (result.key) {
          project.key = result.key;
          imported.push('调性 ' + DEMO.scaleDisplayLabel(result.key));
        }
        project.updatedAt = new Date().toISOString();
        logEvent('midi_imported', {
          input: { fileName: file.name, sizeBytes: file.size },
          output: {
            melodyNotes: hasMelody ? result.melody.length : 0,
            chordBars: hasChords ? result.chordBars : 0,
            bassBars: hasBass ? result.bassBars : 0,
            usedMelodyChannel: result.usedMelodyChannel,
            usedChordChannel: result.usedChordChannel,
            usedBassChannel: result.usedBassChannel,
            tempo: project.tempo,
            key: result.key || project.key,
            detectedKey: result.key || null,
            droppedMelodyNotes: result.droppedMelodyNotes || 0
          }
        });
        save();
        renderActive();
        let message = '已从 ' + file.name + ' 导入：' + imported.join('、');
        if (result.droppedMelodyNotes) message += '（丢弃 ' + result.droppedMelodyNotes + ' 个网格外/重复旋律音）';
        toast(message);
      }).catch(function (err) {
        toast(err && err.message ? err.message : 'MIDI 解析失败');
      });
    });
    const importMidi = el('button', 'ghost small', '导入 MIDI');
    importMidi.type = 'button';
    importMidi.title = '导入 .mid：自动识别旋律 / 和弦 / 贝斯轨；识别不到的和弦或贝斯会保留当前值';
    importMidi.addEventListener('click', function () {
      midiInput.value = '';
      midiInput.click();
    });

    // 工程 JSON 导入：替换当前工程的旋律/和弦/贝斯/速度/调性/效果（保留版本历史）
    const jsonInput = document.createElement('input');
    jsonInput.type = 'file';
    jsonInput.accept = '.json,application/json';
    jsonInput.style.display = 'none';
    jsonInput.addEventListener('change', function () {
      const file = jsonInput.files && jsonInput.files[0];
      if (!file) return;
      file.text().then(function (text) {
        const imported = DEMO.importProjectJson(text);
        project.title = imported.title;
        project.bars = imported.bars || 8;
        project.tracks = imported.tracks;
        project.effects = imported.effects;
        project.sections = imported.sections;
        project.instruments = imported.instruments;
        project.lyrics = imported.lyrics || { lines: [] };
        project.mix = imported.mix || null;
        project.mastering = imported.mastering || null;
        project.audioTracks = imported.audioTracks || [];
        project.synthTracks = imported.synthTracks || [];
        project.tempo = imported.tempo;
        project.key = imported.key;
        project.source = imported.source;
        DEMO.ensureProjectDesign(project);
        project.updatedAt = new Date().toISOString();
        audio.stop();
        logEvent('json_imported', {
          input: { fileName: file.name, sizeBytes: file.size },
          output: {
            title: imported.title,
            melodyNotes: imported.tracks.melody.length,
            chords: imported.tracks.chords.slice(),
            bass: imported.tracks.bass.slice(),
            lyricsLines: imported.lyrics && imported.lyrics.lines ? imported.lyrics.lines.length : 0,
            hasMix: !!imported.mix,
            hasMastering: !!imported.mastering,
            audioTracks: (imported.audioTracks || []).length,
            synthTracks: (imported.synthTracks || []).length,
            tempo: imported.tempo,
            key: imported.key,
            effects: imported.effects
          }
        });
        save();
        renderActive();
        toast('已从 ' + file.name + ' 导入工程：' + imported.tracks.melody.length + ' 个旋律音 · ' +
          imported.tempo + ' BPM · ' + DEMO.scaleDisplayLabel(imported.key));
      }).catch(function (err) {
        toast(err && err.message ? err.message : '工程 JSON 导入失败');
      });
    });
    const importJson = el('button', 'ghost small', '导入 JSON');
    importJson.type = 'button';
    importJson.title = '导入工程 JSON（与“导出 JSON”对称，导入时校验并规范化）';
    importJson.addEventListener('click', function () {
      jsonInput.value = '';
      jsonInput.click();
    });

    const reset = el('button', 'ghost small', '清空工程');
    reset.type = 'button';
    reset.addEventListener('click', function () { resetProject(project); });
    actions.append(play, loopPlay, stop, metro, check, edit, saveVer, versionBtn, importMidi, importJson, midi, json, wav, stems);
    if (offKeyCount > 0) {
      const snap = el('button', 'ghost small', '把调外音移到调内');
      snap.type = 'button';
      snap.addEventListener('click', function () {
        const result = DEMO.snapProjectToScale(project);
        logEvent('scale_snapped', {
          input: { changed: result.changed, key: project.key },
          output: { moved: result.moved, melody: project.tracks.melody.slice() }
        });
        save();
        renderActive();
        toast('已移动 ' + result.changed + ' 个调外音到最近的调内音');
      });
      actions.appendChild(snap);
    }
    actions.appendChild(reset);
    strip.appendChild(actions);
    strip.appendChild(midiInput);
    strip.appendChild(jsonInput);
    strip.appendChild(el('p', 'demo-fine', project.source === 'audio'
      ? '音频转写工程：已按音频实测预填和弦 / 速度 / 旋律，你可以继续修改、保存版本或清空工程。8 小节、4 轨（旋律 / 和弦 / 贝斯 / 鼓组）+ 歌词 + 内置软音源轨 + 录音/导入音频轨 + 调音台（EQ/压缩/混响延迟/电平表/诊断），可导出 MIDI / JSON / 混音 WAV / 分轨。'
      : '8 小节、4 轨（旋律 / 和弦 / 贝斯 / 鼓组）+ 歌词 + 内置软音源轨（钢琴/电钢/弦乐/合成/贝斯等自动伴奏）+ 录音/导入音频轨（本地 IndexedDB）+ 调音台；可导出 MIDI / JSON / 混音 WAV / 分轨 / 成品 WAV / DAW 交接包。'));
    if (editing) strip.appendChild(renderProjectEditor(project, editing));
    if (versionOpen) strip.appendChild(renderProjectVersions(project));

    // 点式微理论：由当前工程检查问题自动映射，折叠展示
    const theories = DEMO.microTheoriesForProject ? DEMO.microTheoriesForProject(project) : [];
    if (theories.length) {
      const details = document.createElement('details');
      details.className = 'micro-theory';
      const summary = document.createElement('summary');
      summary.textContent = '点式微理论（' + theories.length + ' 条 · 每条 1 分钟）';
      details.appendChild(summary);
      details.addEventListener('toggle', function () {
        if (!details.open) return;
        logEvent('micro_theory_opened', {
          input: { projectId: project.id, issues: (DEMO.analyzeProject(project).issues || []) },
          output: { theories: theories.map(function (t) { return t.id; }) }
        });
      });
      theories.forEach(function (theory) {
        const card = el('div', 'micro-card');
        card.appendChild(el('h5', '', theory.title));
        card.appendChild(el('p', '', theory.body));
        card.appendChild(el('p', 'micro-action', '现在做：' + theory.action));
        details.appendChild(card);
      });
      strip.appendChild(details);
    }
    return strip;
  }



  function renderProjectVersions(project) {
    const panel = el('div', 'version-panel');
    panel.appendChild(el('h4', '', '版本对比（以保存的版本为基线）'));
    if (!project.versions.length) {
      panel.appendChild(el('p', 'demo-fine', '还没有保存版本。先点“保存版本”记录一版，修改后再回来对比差异或恢复。'));
      return panel;
    }
    project.versions.forEach(function (version) {
      const item = el('div', 'version-item');
      const info = el('div', 'version-info');
      const titleRow = el('div', 'version-title');
      titleRow.appendChild(el('b', '', version.note));
      titleRow.appendChild(el('span', 'version-time', formatDateTime(version.createdAt)));
      info.appendChild(titleRow);
      const snapshot = version.snapshot || {};
      const diff = DEMO.compareProjects(project, snapshot);
      info.appendChild(el('p', 'demo-fine' + (diff.same ? '' : ' version-diff'), diff.summary));
      const stats = el('div', 'version-stats');
      stats.appendChild(el('span', '', (snapshot.tempo || '—') + ' BPM'));
      stats.appendChild(el('span', '', DEMO.scaleDisplayLabel(snapshot.key || 'A minor')));
      stats.appendChild(el('span', '', (((snapshot.tracks && snapshot.tracks.melody) || []).length) + ' 个旋律音'));
      stats.appendChild(el('span', '', (((snapshot.lyrics && snapshot.lyrics.lines) || []).length) + ' 句词'));
      info.appendChild(stats);
      item.appendChild(info);
      const actions = el('div', 'version-actions');
      const restore = el('button', 'ghost small', '恢复此版本');
      restore.type = 'button';
      restore.addEventListener('click', function () {
        const key = state.activeRouteId || 'system';
        restoreVersion(key, version);
      });
      actions.appendChild(restore);
      item.appendChild(actions);
      panel.appendChild(item);
    });
    return panel;
  }

  function saveVersion(project) {
    const note = window.prompt('这一版想记录什么？', 'v' + (project.versions.length + 1) + ' 草稿');
    if (note === null) return;
    const versionId = 'ver-' + Date.now();
    project.versions.unshift({
      id: versionId,
      note: note || '草稿',
      snapshot: JSON.parse(JSON.stringify(project)),
      createdAt: new Date().toISOString()
    });
    logEvent('version_saved', {
      input: { note: note || '草稿', projectId: project.id },
      output: {
        versionId: versionId,
        versionCount: project.versions.length,
        summary: {
          tempo: project.tempo,
          key: project.key,
          melodyCount: project.tracks.melody.length,
          lyricsLines: project.lyrics && project.lyrics.lines ? project.lyrics.lines.length : 0,
          chords: project.tracks.chords.slice(),
          bass: project.tracks.bass.slice(),
          drums: project.tracks.drums.slice(),
          mix: JSON.parse(JSON.stringify(project.mix || {})),
          sections: project.sections.map(function (sec) {
            return { name: sec.name, bars: sec.bars, tracks: sec.tracks };
          })
        }
      }
    });
    save();
    renderActive();
    toast('版本已保存');
  }

  function exportProjectMidi(project) {
    if (!window.MusicLogic) {
      toast('MIDI 模块未加载');
      return;
    }
    const bytes = window.MusicLogic.buildMidi(DEMO.projectToMidiProject(project));
    downloadBlob('expression-project.mid', new Blob([bytes], { type: 'audio/midi' }));
    logEvent('midi_exported', {
      input: { projectId: project.id, melodyNotes: project.tracks.melody.length, tempo: project.tempo, key: project.key },
      output: { bytes: bytes.length }
    });
    toast('MIDI 已导出：这是你自己的音符');
  }

  function exportProjectJson(project) {
    downloadBlob(
      'expression-project.json',
      new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
    );
    logEvent('json_exported', {
      input: { projectId: project.id, melodyNotes: project.tracks.melody.length, tempo: project.tempo, key: project.key },
      output: { versionCount: (project.versions || []).length }
    });
    toast('工程 JSON 已导出');
  }

  // 离线渲染 8 小节工程为 WAV：与实时播放共用 journey-audio 排程与混音参数
  function exportProjectWav(project) {
    if (!OFFLINE_RENDER) {
      toast('离线导出模块未加载');
      return;
    }
    const config = DEMO.projectToLoopConfig(project);
    const inputSummary = {
      projectId: project.id,
      bars: config.bars,
      tempo: config.tempo,
      key: project.key,
      melodyCount: config.melody.length,
      audioTrackCount: (project.audioTracks || []).length,
      audioClipCount: (config.audioClips || []).length,
      mix: config.mix,
      barTracks: config.barTracks
    };
    toast('正在离线渲染混音 WAV…');
    let renderedClipCount = 0;
    attachAudioBuffers(config).then(function (prepared) {
      renderedClipCount = (prepared.audioClips || []).length;
      return OFFLINE_RENDER.renderWav(prepared, {
        sampleRate: OFFLINE_RENDER.DEFAULT_SAMPLE_RATE,
        tailSec: OFFLINE_RENDER.DEFAULT_TAIL_SEC,
        channels: OFFLINE_RENDER.DEFAULT_CHANNELS
      });
    }).then(function (result) {
      const fileName = OFFLINE_RENDER.buildWavFileName(project);
      downloadBlob(fileName, new Blob([result.wav], { type: 'audio/wav' }));
      logEvent('project_wav_exported', {
        input: inputSummary,
        output: {
          fileName: fileName,
          bytes: result.meta.bytes,
          durationSec: result.meta.durationSec,
          musicSec: result.meta.musicSec,
          tailSec: result.meta.tailSec,
          sampleRate: result.meta.sampleRate,
          channels: result.meta.channels,
          frames: result.meta.frames,
          peakBefore: result.meta.peakBefore,
          peakAfter: result.meta.peakAfter,
          peakGuardApplied: result.meta.peakGuardApplied,
          audioClipsRendered: renderedClipCount
        }
      });
      toast('已导出 WAV：' + fileName + '（' + result.meta.durationSec + ' 秒）');
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('project_wav_export_failed', {
        input: inputSummary,
        output: { error: message }
      });
      toast('WAV 导出失败：' + message);
    });
  }

  // 混音诊断：离线渲染当前混音 → 复用 audio-analysis 特征 → MixDiagnosis 教学提示
  function runMixDiagnosis(project, lesson) {
    if (!window.AudioAnalysis) {
      toast('音频分析模块未加载');
      return;
    }
    const baseConfig = DEMO.projectToLoopConfig(project);
    const activeAudioCount = (project.audioTracks || []).filter(function (track) {
      return MIX_MODEL.isTrackAudible(project.mix, track.id);
    }).length;
    toast('正在离线渲染并诊断混音…');
    let renderedClipCount = 0;
    attachAudioBuffers(baseConfig).then(function (prepared) {
      renderedClipCount = (prepared.audioClips || []).length;
      return OFFLINE_RENDER.renderPcm(prepared, {
        sampleRate: OFFLINE_RENDER.DEFAULT_SAMPLE_RATE,
        tailSec: 0.5,
        channels: OFFLINE_RENDER.DEFAULT_CHANNELS
      });
    }).then(function (rendered) {
      const channels = rendered.channels || [];
      const frames = channels[0] ? channels[0].length : 0;
      const mono = new Float32Array(frames);
      const channelCount = Math.max(1, channels.length);
      for (let i = 0; i < frames; i += 1) {
        let sum = 0;
        for (let ch = 0; ch < channels.length; ch += 1) sum += channels[ch][i] || 0;
        mono[i] = sum / channelCount;
      }
      const analysis = window.AudioAnalysis.analyzePcm(mono, rendered.meta.sampleRate, { maxDurationSec: 60 });
      const report = MIX_DIAGNOSIS.diagnoseMix({
        channels: channels,
        sampleRate: rendered.meta.sampleRate,
        analysis: analysis,
        audioTrackCount: activeAudioCount
      });
      mixDiagnosisState = { projectId: project.id, report: report, createdAt: new Date().toISOString() };
      logEvent('mix_diagnosis_run', {
        input: {
          projectId: project.id,
          bars: project.bars,
          tempo: project.tempo,
          audioTrackCount: activeAudioCount,
          audioClipCount: (baseConfig.audioClips || []).length,
          mix: baseConfig.mix,
          barTracks: baseConfig.barTracks
        },
        output: {
          level: report.level,
          ok: report.ok,
          warnCount: report.warnCount,
          summary: report.summary,
          metrics: report.metrics,
          issues: report.issues,
          audioClipsRendered: renderedClipCount
        }
      });
      if (lesson) {
        addFeedback(lesson, report.ok ? 'good' : 'warn', '混音诊断：' + report.summary + (report.issues.length ? '；' + report.issues[0].message : ''));
      }
      save();
      renderActive();
      toast('混音诊断完成：' + report.summary);
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('mix_diagnosis_failed', {
        input: { projectId: project.id },
        output: { error: message }
      });
      toast('混音诊断失败：' + message);
    });
  }

  // 导出分轨：每条轨道单独离线渲染（保留 Section 开关与轨道参数，不受当前静音/独奏影响）
  // 逐轨离线渲染分轨（保留乐段配器与轨道参数，不受当前静音/独奏影响；默认不含母带总线）
  function renderProjectStems(project, options) {
    const opts = options || {};
    if (!OFFLINE_RENDER) return Promise.reject(new Error('离线导出模块未加载'));
    const baseConfig = DEMO.projectToLoopConfig(project);
    const audioIds = (project.audioTracks || []).map(function (track) { return track.id; });
    const synthIds = (project.synthTracks || []).map(function (track) { return track.id; });
    const clipTrackIds = {};
    (baseConfig.audioClips || []).forEach(function (clip) { clipTrackIds[clip.trackId] = true; });
    const stemIds = MIX_MODEL.TRACKS.filter(function (track) {
      return track !== 'drums' || (project.tracks.drums || []).some(function (p) { return p && p !== 'none'; });
    }).concat(audioIds.filter(function (id) { return clipTrackIds[id]; })).concat(synthIds);
    if (!stemIds.length) return Promise.resolve([]);
    return attachAudioBuffers(baseConfig).then(function (prepared) {
      const results = [];
      let chain = Promise.resolve();
      stemIds.forEach(function (trackId) {
        chain = chain.then(function () {
          const mixClone = JSON.parse(JSON.stringify(prepared.mix || MIX_MODEL.createDefaultMix()));
          Object.keys(mixClone.tracks).forEach(function (id) {
            mixClone.tracks[id].mute = id !== trackId;
            mixClone.tracks[id].solo = false;
          });
          const allExtraIds = audioIds.concat(synthIds);
          const sectionMix = MIX_MODEL.syncMixChannels(MIX_MODEL.createDefaultMix(), allExtraIds);
          const sectionRows = MIX_MODEL.buildBarTracks(project.sections, sectionMix, project.bars, allExtraIds);
          const stemBarTracks = sectionRows.map(function (row) {
            const next = {};
            MIX_MODEL.TRACKS.forEach(function (baseTrack) {
              next[baseTrack] = baseTrack === trackId ? row[baseTrack] : false;
            });
            allExtraIds.forEach(function (id) { next[id] = id === trackId ? row[id] : false; });
            return next;
          });
          const stemConfig = Object.assign({}, prepared, {
            mix: mixClone,
            mastering: Object.assign({}, prepared.mastering || {}, { enabled: false }),
            barTracks: stemBarTracks,
            audioClips: audioIds.indexOf(trackId) !== -1
              ? prepared.audioClips.filter(function (clip) { return clip.trackId === trackId; })
              : [],
            synthLayers: synthIds.indexOf(trackId) !== -1
              ? (prepared.synthLayers || []).filter(function (layer) { return layer.trackId === trackId; })
              : []
          });
          return OFFLINE_RENDER.renderWav(stemConfig, {
            sampleRate: OFFLINE_RENDER.DEFAULT_SAMPLE_RATE,
            tailSec: OFFLINE_RENDER.DEFAULT_TAIL_SEC,
            channels: OFFLINE_RENDER.DEFAULT_CHANNELS
          }).then(function (result) {
            const label = mixTrackLabelForProject(project, trackId).replace(/[\\/:*?"<>|\s]+/g, '-');
            const fileName = OFFLINE_RENDER.buildWavFileName(project, { stamp: 'stem-' + trackId + '-' + label });
            if (opts.download !== false) {
              downloadBlob(fileName, new Blob([result.wav], { type: 'audio/wav' }));
            }
            const item = {
              trackId: trackId,
              label: label,
              fileName: fileName,
              bytes: result.meta.bytes,
              durationSec: result.meta.durationSec,
              peakBefore: result.meta.peakBefore,
              peakAfter: result.meta.peakAfter
            };
            if (opts.includeWav) item.wav = result.wav;
            results.push(item);
          });
        });
      });
      return chain.then(function () { return results; });
    });
  }

  function exportProjectStems(project) {
    toast('正在离线渲染分轨…');
    renderProjectStems(project, { download: true }).then(function (results) {
      if (!results.length) {
        toast('当前工程没有可导出的分轨');
        return;
      }
      logEvent('project_stems_exported', {
        input: { projectId: project.id, bars: project.bars, tempo: project.tempo, trackIds: results.map(function (r) { return r.trackId; }), mix: DEMO.projectToLoopConfig(project).mix },
        output: { count: results.length, stems: results }
      });
      toast('已导出 ' + results.length + ' 条分轨 WAV');
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('project_stems_export_failed', {
        input: { projectId: project.id },
        output: { error: message }
      });
      toast('分轨导出失败：' + message);
    });
  }

  function referenceForProject(project) {
    if (!masteringReference) return null;
    return masteringReference.projectId === project.id ? masteringReference : null;
  }

  function runLoudnessCheck(project, lesson) {
    const baseConfig = DEMO.projectToLoopConfig(project);
    const reference = referenceForProject(project);
    toast('正在离线渲染并检查响度…');
    let renderedClipCount = 0;
    attachAudioBuffers(baseConfig).then(function (prepared) {
      renderedClipCount = (prepared.audioClips || []).length;
      // 与“导出成品 WAV”使用同一离线渲染参数（尾音/峰值保护），保证检查与成品口径一致
      return OFFLINE_RENDER.renderWav(prepared, {
        sampleRate: OFFLINE_RENDER.DEFAULT_SAMPLE_RATE,
        tailSec: OFFLINE_RENDER.DEFAULT_TAIL_SEC,
        channels: OFFLINE_RENDER.DEFAULT_CHANNELS,
        includeChannels: true
      });
    }).then(function (rendered) {
      const metrics = MASTERING_MODEL.measureLoudness(rendered.channels, rendered.meta.sampleRate);
      const report = MASTERING_MODEL.diagnoseMastering(metrics, project.mastering, reference ? reference.metrics : null);
      masteringReportState = { projectId: project.id, report: report, createdAt: new Date().toISOString() };
      logEvent('loudness_checked', {
        input: {
          projectId: project.id,
          bars: project.bars,
          tempo: project.tempo,
          mastering: baseConfig.mastering,
          audioTrackCount: (project.audioTracks || []).length,
          audioClipCount: (baseConfig.audioClips || []).length,
          reference: reference ? { fileName: reference.fileName, integratedLufs: reference.metrics.integratedLufs } : null
        },
        output: {
          ok: report.ok,
          level: report.level,
          warnCount: report.warnCount,
          summary: report.summary,
          metrics: metrics,
          target: report.target,
          reference: report.reference,
          issues: report.issues,
          audioClipsRendered: renderedClipCount,
          renderParity: {
            durationSec: rendered.meta.durationSec,
            musicSec: rendered.meta.musicSec,
            tailSec: rendered.meta.tailSec,
            peakBefore: rendered.meta.peakBefore,
            peakAfter: rendered.meta.peakAfter,
            peakGuardApplied: rendered.meta.peakGuardApplied
          }
        }
      });
      if (lesson) addFeedback(lesson, report.ok ? 'good' : 'warn', '响度检查：' + report.summary + (report.issues.length ? '；' + report.issues[0].message : ''));
      save();
      renderActive();
      toast('响度检查完成：' + report.summary);
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('loudness_check_failed', {
        input: { projectId: project.id },
        output: { error: message }
      });
      toast('响度检查失败：' + message);
    });
  }

  function exportProjectFinalWav(project, lesson) {
    const baseConfig = DEMO.projectToLoopConfig(project);
    const reference = referenceForProject(project);
    const inputSummary = {
      projectId: project.id,
      bars: baseConfig.bars,
      tempo: baseConfig.tempo,
      key: project.key,
      melodyCount: baseConfig.melody.length,
      mastering: baseConfig.mastering,
      mix: baseConfig.mix,
      audioTrackCount: (project.audioTracks || []).length,
      audioClipCount: (baseConfig.audioClips || []).length
    };
    toast('正在离线渲染成品 WAV…');
    let renderedClipCount = 0;
    attachAudioBuffers(baseConfig).then(function (prepared) {
      renderedClipCount = (prepared.audioClips || []).length;
      return OFFLINE_RENDER.renderWav(prepared, {
        sampleRate: OFFLINE_RENDER.DEFAULT_SAMPLE_RATE,
        tailSec: OFFLINE_RENDER.DEFAULT_TAIL_SEC,
        channels: OFFLINE_RENDER.DEFAULT_CHANNELS,
        includeChannels: true
      });
    }).then(function (result) {
      const metrics = MASTERING_MODEL.measureLoudness(result.channels, result.meta.sampleRate);
      const report = MASTERING_MODEL.diagnoseMastering(metrics, project.mastering, reference ? reference.metrics : null);
      masteringReportState = { projectId: project.id, report: report, createdAt: new Date().toISOString() };
      const mastered = !!(project.mastering && project.mastering.enabled);
      const fileName = OFFLINE_RENDER.buildWavFileName(project, { stamp: mastered ? 'final-master' : 'final' });
      downloadBlob(fileName, new Blob([result.wav], { type: 'audio/wav' }));
      logEvent('project_final_wav_exported', {
        input: inputSummary,
        output: {
          fileName: fileName,
          bytes: result.meta.bytes,
          durationSec: result.meta.durationSec,
          musicSec: result.meta.musicSec,
          tailSec: result.meta.tailSec,
          sampleRate: result.meta.sampleRate,
          channels: result.meta.channels,
          frames: result.meta.frames,
          peakBefore: result.meta.peakBefore,
          peakAfter: result.meta.peakAfter,
          peakGuardApplied: result.meta.peakGuardApplied,
          audioClipsRendered: renderedClipCount,
          loudness: metrics,
          masteringReport: {
            ok: report.ok,
            level: report.level,
            warnCount: report.warnCount,
            summary: report.summary,
            target: report.target,
            reference: report.reference,
            issues: report.issues
          }
        }
      });
      if (lesson) addFeedback(lesson, report.ok ? 'good' : 'warn', '成品导出：' + report.summary);
      save();
      renderActive();
      toast('已导出成品 WAV：' + fileName + '（' + metrics.integratedLufs + ' LUFS）');
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('project_final_wav_failed', { input: inputSummary, output: { error: message } });
      toast('成品 WAV 导出失败：' + message);
    });
  }

  function loadMasteringReference(project, file) {
    decodeAudioBufferFromBlob(file).then(function (buffer) {
      const channels = [];
      const count = Math.min(2, buffer.numberOfChannels || 1);
      for (let ch = 0; ch < count; ch += 1) channels.push(buffer.getChannelData(ch));
      const metrics = MASTERING_MODEL.measureLoudness(channels, buffer.sampleRate);
      let features = null;
      if (window.AudioAnalysis) {
        const mono = new Float32Array(channels[0].length);
        for (let i = 0; i < mono.length; i += 1) {
          let sum = 0;
          for (let ch = 0; ch < channels.length; ch += 1) sum += channels[ch][i] || 0;
          mono[i] = sum / channels.length;
        }
        const analysis = window.AudioAnalysis.analyzePcm(mono, buffer.sampleRate, { maxDurationSec: 60 });
        features = {
          lowEnergyRatio: analysis.features.lowEnergyRatio,
          highEnergyRatio: analysis.features.highEnergyRatio,
          dynamicRangeDb: analysis.features.dynamicRangeDb,
          rmsDb: analysis.features.rmsDb,
          bpm: analysis.features.bpm,
          keyLabel: analysis.features.key ? analysis.features.key.label : null
        };
      }
      masteringReference = {
        projectId: project.id,
        fileName: file.name,
        metrics: metrics,
        features: features,
        createdAt: new Date().toISOString()
      };
      logEvent('reference_audio_loaded', {
        input: { projectId: project.id, fileName: file.name, sizeBytes: file.size },
        output: {
          integratedLufs: metrics.integratedLufs,
          peakDb: metrics.peakDb,
          durationSec: metrics.durationSec,
          lowEnergyRatio: features ? features.lowEnergyRatio : null,
          highEnergyRatio: features ? features.highEnergyRatio : null,
          dynamicRangeDb: features ? features.dynamicRangeDb : null,
          persisted: false
        }
      });
      renderActive();
      toast('参考音频已载入（仅本地分析）：' + file.name + ' · ' + metrics.integratedLufs + ' LUFS');
    }).catch(function (err) {
      const message = err && err.message ? err.message : '参考音频读取失败';
      logEvent('reference_audio_load_failed', {
        input: { projectId: project.id, fileName: file.name, sizeBytes: file.size },
        output: { error: message }
      });
      toast('参考音频加载失败：' + message);
    });
  }

  function analyzeExternalAudio(project, file) {
    decodeAudioBufferFromBlob(file).then(function (buffer) {
      const channels = [];
      const count = Math.min(2, buffer.numberOfChannels || 1);
      for (let ch = 0; ch < count; ch += 1) channels.push(buffer.getChannelData(ch));
      const metrics = MASTERING_MODEL.measureLoudness(channels, buffer.sampleRate);
      let features = null;
      if (window.AudioAnalysis) {
        const mono = new Float32Array(channels[0].length);
        for (let i = 0; i < mono.length; i += 1) {
          let sum = 0;
          for (let ch = 0; ch < channels.length; ch += 1) sum += channels[ch][i] || 0;
          mono[i] = sum / channels.length;
        }
        const analysis = window.AudioAnalysis.analyzePcm(mono, buffer.sampleRate, { maxDurationSec: 60 });
        features = {
          lowEnergyRatio: analysis.features.lowEnergyRatio,
          highEnergyRatio: analysis.features.highEnergyRatio,
          dynamicRangeDb: analysis.features.dynamicRangeDb,
          rmsDb: analysis.features.rmsDb,
          bpm: analysis.features.bpm,
          keyLabel: analysis.features.key ? analysis.features.key.label : null
        };
      }
      const reference = referenceForProject(project);
      const target = MASTERING_MODEL.compareToTarget(metrics, project.mastering.targetLufs);
      const referenceCompare = MASTERING_MODEL.compareToReference(metrics, reference ? reference.metrics : null);
      externalAudioState = {
        projectId: project.id,
        fileName: file.name,
        metrics: metrics,
        features: features,
        target: target,
        reference: referenceCompare,
        createdAt: new Date().toISOString()
      };
      logEvent('external_audio_analyzed', {
        input: { projectId: project.id, fileName: file.name, sizeBytes: file.size },
        output: {
          durationSec: metrics.durationSec,
          loudness: {
            integratedLufs: metrics.integratedLufs,
            peakDb: metrics.peakDb,
            rmsDb: metrics.rmsDb,
            clippingFrames: metrics.clippingFrames,
            loudnessRangeApproxLu: metrics.loudnessRangeApproxLu
          },
          target: target,
          reference: referenceCompare,
          features: features
        }
      });
      renderActive();
      toast('外部音频分析完成：' + metrics.integratedLufs + ' LUFS');
    }).catch(function (err) {
      const message = err && err.message ? err.message : '外部音频读取失败';
      logEvent('external_audio_analysis_failed', {
        input: { projectId: project.id, fileName: file.name, sizeBytes: file.size },
        output: { error: message }
      });
      toast('外部音频分析失败：' + message);
    });
  }

  function exportDawHandoff(project, lesson) {
    if (!window.MusicLogic) {
      toast('MIDI 模块未加载');
      return;
    }
    toast('正在渲染 DAW 交接包（ZIP：MIDI + 分轨 WAV + 说明 JSON）…');
    renderProjectStems(project, { download: false, includeWav: true }).then(function (results) {
      const stemsMeta = results.map(function (item) {
        return {
          trackId: item.trackId,
          label: item.label,
          fileName: item.fileName,
          bytes: item.bytes,
          durationSec: item.durationSec,
          peakBefore: item.peakBefore,
          peakAfter: item.peakAfter
        };
      });
      const midiFileName = DAW_PACKAGE.safeFilePart(project.title || 'expression-project') + '.mid';
      const notesFileName = DAW_PACKAGE.buildDawPackageFileName(project);
      const midiBytes = window.MusicLogic.buildMidi(DEMO.projectToMidiProject(project));
      const notes = DAW_PACKAGE.buildProjectNotes(project, {
        stems: stemsMeta,
        midiFileName: midiFileName,
        notesFileName: notesFileName
      });
      const notesText = JSON.stringify(notes, null, 2);
      const entries = [
        { name: midiFileName, data: midiBytes },
        { name: notesFileName, data: notesText }
      ];
      results.forEach(function (item) {
        if (item.wav) entries.push({ name: item.fileName, data: item.wav });
      });
      const zipBytes = DAW_PACKAGE.buildZip(entries);
      const zipFileName = DAW_PACKAGE.buildDawZipFileName(project);
      downloadBlob(zipFileName, new Blob([zipBytes], { type: 'application/zip' }));
      const summary = DAW_PACKAGE.summarizeHandoff(notes);
      logEvent('daw_package_exported', {
        input: {
          projectId: project.id,
          bars: project.bars,
          tempo: project.tempo,
          key: project.key,
          formats: ['midi', 'stems', 'json', 'zip'],
          trackIds: stemsMeta.map(function (r) { return r.trackId; }),
          mastering: project.mastering
        },
        output: {
          packageFileName: zipFileName,
          packageBytes: zipBytes.length,
          packageEntries: entries.map(function (entry) { return entry.name; }),
          midiFileName: midiFileName,
          midiBytes: midiBytes.length,
          notesFileName: notesFileName,
          notesBytes: notesText.length,
          stemCount: stemsMeta.length,
          stems: stemsMeta,
          summary: summary
        }
      });
      if (lesson) addFeedback(lesson, 'good', 'DAW 交接包：已打包 ZIP（MIDI + ' + stemsMeta.length + ' 条分轨 + 工程说明 JSON）。');
      save();
      renderActive();
      toast('已导出 DAW 交接包 ZIP：' + zipFileName + '（MIDI + ' + stemsMeta.length + ' 条分轨 + 说明 JSON）');
    }).catch(function (err) {
      const message = err && err.message ? err.message : String(err || '未知错误');
      logEvent('daw_package_failed', {
        input: { projectId: project.id, bars: project.bars },
        output: { error: message }
      });
      toast('DAW 交接包导出失败：' + message);
    });
  }

  function makeHiddenAudioInput(className) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = AUDIO_FILE_ACCEPT;
    input.className = className;
    input.style.position = 'absolute';
    input.style.left = '-9999px';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    return input;
  }

  // 母带面板（Phase C）：轻量母带总线、响度检查、参考匹配、成品 WAV 与 DAW 交接包
  function renderMasteringPanel(project, lesson) {
    const wrap = el('div', 'project-mastering');
    wrap.appendChild(el('h4', '', '母带（轻量总线与响度反馈）'));
    wrap.appendChild(el('p', 'demo-fine', '母带总线默认关闭；开启后实时试听与导出成品 WAV 生效。响度为近似 BS.1770 教学估算（非认证响度计），只给方向性提示，不自动调参。'));

    function commitMastering(patch, field, value, toastText) {
      const res = DEMO.setProjectMastering(project, patch);
      logEvent('mastering_changed', {
        input: { projectId: project.id, field: field, value: value },
        output: { changed: res.changed, before: res.before, after: res.after }
      });
      save();
      renderActive();
      if (toastText && res.changed) toast(toastText);
    }

    const current = project.mastering;
    const row = el('div', 'project-mix-row mastering-row');
    appendToggleControl(row, {
      label: '启用母带总线', ariaLabel: '母带总线开关', checked: current.enabled,
      title: '开启母带 EQ/压缩/限制器（关闭时保持普通混音导出链路）',
      onChange: function (checked) {
        commitMastering({ enabled: checked }, 'enabled', checked, '母带总线' + (checked ? '开启' : '关闭'));
      }
    });
    appendRangeControl(row, {
      label: '目标响度', ariaLabel: '目标响度',
      min: MASTERING_MODEL.LIMITS.targetLufsMin, max: MASTERING_MODEL.LIMITS.targetLufsMax, step: 1,
      value: current.targetLufs, format: function (v) { return Math.round(v) + ' LUFS'; },
      onChange: function (value) {
        commitMastering({ targetLufs: value }, 'targetLufs', value, '目标响度：' + value + ' LUFS');
      }
    });
    const masterGainValue = project.mix && project.mix.master ? project.mix.master.gain : 1;
    appendRangeControl(row, {
      label: '总输出增益', ariaLabel: '总输出增益',
      min: 0, max: 1.5, step: 0.05,
      value: masterGainValue,
      format: function (v) { return Math.round(v * 100) + '%'; },
      onChange: function (value) {
        const res = DEMO.setProjectMasterGain(project, value);
        logEvent('mastering_changed', {
          input: { projectId: project.id, field: 'master.gain', value: value },
          output: { changed: res.changed, before: res.before, after: res.after }
        });
        save();
        renderActive();
        if (res.changed) toast('总输出增益：' + Math.round(res.after * 100) + '%');
      }
    });
    appendToggleControl(row, {
      label: '限制器', ariaLabel: '限制器开关', checked: current.limiter.enabled,
      title: '母带总线限制器（防止峰值越界）',
      onChange: function (checked) {
        commitMastering({ limiter: { enabled: checked } }, 'limiter.enabled', checked, '限制器' + (checked ? '开启' : '关闭'));
      }
    });
    appendRangeControl(row, {
      label: '阈值', ariaLabel: '限制器阈值',
      min: MASTERING_MODEL.LIMITS.limiterThresholdMin, max: MASTERING_MODEL.LIMITS.limiterThresholdMax, step: 0.5,
      value: current.limiter.threshold, format: function (v) { return v + ' dB'; },
      onChange: function (value) {
        commitMastering({ limiter: { threshold: value } }, 'limiter.threshold', value, '限制器阈值：' + value + ' dB');
      }
    });
    appendRangeControl(row, {
      label: '释放', ariaLabel: '限制器释放',
      min: MASTERING_MODEL.LIMITS.limiterReleaseMin, max: MASTERING_MODEL.LIMITS.limiterReleaseMax, step: 0.01,
      value: current.limiter.release, format: function (v) { return v + ' 秒'; },
      onChange: function (value) {
        commitMastering({ limiter: { release: value } }, 'limiter.release', value, '限制器释放：' + value + ' 秒');
      }
    });
    wrap.appendChild(row);

    const more = document.createElement('details');
    more.className = 'project-mix-more';
    const summary = document.createElement('summary');
    summary.textContent = '母带 EQ / 压缩';
    more.appendChild(summary);
    ['low', 'mid', 'high'].forEach(function (band) {
      const bandLabel = { low: '低频', mid: '中频', high: '高频' }[band];
      appendRangeControl(more, {
        label: '母带' + bandLabel + ' EQ', ariaLabel: '母带' + bandLabel + 'EQ',
        min: MASTERING_MODEL.LIMITS.eqMin, max: MASTERING_MODEL.LIMITS.eqMax, step: 1,
        value: current.eq[band], format: function (v) { return (v > 0 ? '+' : '') + v + ' dB'; },
        onChange: function (value) {
          const patch = { eq: {} };
          patch.eq[band] = value;
          commitMastering(patch, 'eq.' + band, value, '母带' + bandLabel + ' EQ：' + value + ' dB');
        }
      });
    });
    appendToggleControl(more, {
      label: '启用母带压缩', ariaLabel: '母带压缩开关', checked: current.comp.enabled,
      title: '母带总线压缩（混合胶水感）',
      onChange: function (checked) {
        commitMastering({ comp: { enabled: checked } }, 'comp.enabled', checked, '母带压缩' + (checked ? '开启' : '关闭'));
      }
    });
    appendRangeControl(more, {
      label: '压缩阈值', ariaLabel: '母带压缩阈值',
      min: MASTERING_MODEL.LIMITS.compThresholdMin, max: MASTERING_MODEL.LIMITS.compThresholdMax, step: 1,
      value: current.comp.threshold, format: function (v) { return Math.round(v) + ' dB'; },
      onChange: function (value) {
        commitMastering({ comp: { threshold: value } }, 'comp.threshold', value, '母带压缩阈值：' + value + ' dB');
      }
    });
    appendRangeControl(more, {
      label: '压缩比', ariaLabel: '母带压缩比',
      min: MASTERING_MODEL.LIMITS.compRatioMin, max: MASTERING_MODEL.LIMITS.compRatioMax, step: 0.5,
      value: current.comp.ratio, format: function (v) { return v + ':1'; },
      onChange: function (value) {
        commitMastering({ comp: { ratio: value } }, 'comp.ratio', value, '母带压缩比：' + value + ':1');
      }
    });
    wrap.appendChild(more);

    const actions = el('div', 'project-mastering-actions');
    const checkBtn = el('button', 'ghost small', '检查响度与母带');
    checkBtn.type = 'button';
    checkBtn.addEventListener('click', function () { runLoudnessCheck(project, lesson); });
    const finalBtn = el('button', 'primary small', '导出成品 WAV');
    finalBtn.type = 'button';
    finalBtn.title = '离线渲染成品 WAV（含母带设置与音频轨），并生成近似 LUFS 响度报告';
    finalBtn.addEventListener('click', function () { exportProjectFinalWav(project, lesson); });
    const dawBtn = el('button', 'ghost small', '导出 DAW 交接包');
    dawBtn.type = 'button';
    dawBtn.title = '导出 MIDI + 分轨 WAV + 工程说明 JSON，便于在外部 DAW 继续重录/混音/母带';
    dawBtn.addEventListener('click', function () { exportDawHandoff(project, lesson); });

    const referenceInput = makeHiddenAudioInput('mastering-reference-input');
    referenceInput.addEventListener('change', function () {
      const file = referenceInput.files && referenceInput.files[0];
      if (file) loadMasteringReference(project, file);
      referenceInput.value = '';
    });
    const referenceBtn = el('button', 'ghost small', '载入参考音频');
    referenceBtn.type = 'button';
    referenceBtn.title = '仅在浏览器本地分析参考音频响度/频段，不上传';
    referenceBtn.addEventListener('click', function () { referenceInput.value = ''; referenceInput.click(); });

    const externalInput = makeHiddenAudioInput('external-audio-input');
    externalInput.addEventListener('change', function () {
      const file = externalInput.files && externalInput.files[0];
      if (file) analyzeExternalAudio(project, file);
      externalInput.value = '';
    });
    const externalBtn = el('button', 'ghost small', '分析外部成品音频');
    externalBtn.type = 'button';
    externalBtn.title = '导回外部 DAW 成品音频做本地分析/响度对比，不上传';
    externalBtn.addEventListener('click', function () { externalInput.value = ''; externalInput.click(); });

    actions.append(checkBtn, finalBtn, dawBtn, referenceBtn, externalBtn, referenceInput, externalInput);
    wrap.appendChild(actions);

    const reference = referenceForProject(project);
    if (reference) {
      wrap.appendChild(el('div', 'mastering-reference-info',
        '参考音频（本地分析）：' + reference.fileName + ' · ' + reference.metrics.integratedLufs + ' LUFS · 峰值 ' +
        reference.metrics.peakDb + ' dBFS · ' + reference.metrics.durationSec + ' 秒' +
        (reference.features
          ? ' · 低频 ' + Math.round(reference.features.lowEnergyRatio * 100) + '% · 高频 ' + Math.round(reference.features.highEnergyRatio * 100) + '%'
          : '')));
    }

    if (masteringReportState && masteringReportState.projectId === project.id) {
      const report = masteringReportState.report;
      const box = el('div', 'mastering-report' + (report.ok ? '' : ' warn'));
      box.appendChild(el('strong', '', '母带/响度报告：'));
      box.appendChild(document.createTextNode(report.summary));
      box.appendChild(el('div', 'demo-fine', report.target.message));
      if (report.target && typeof report.target.deltaLu === 'number' && report.target.status !== 'ok') {
        const curGain = project.mix && project.mix.master ? project.mix.master.gain : 1;
        const suggested = Math.max(0, Math.min(1.5, Math.round(curGain * Math.pow(10, -report.target.deltaLu / 20) * 100) / 100));
        box.appendChild(el('div', 'demo-fine',
          '手动调整提示：可把“总输出增益”调到约 ' + Math.round(suggested * 100) + '% 再重新检查（平台不会自动改参数）。'));
      }
      if (report.reference && report.reference.available) {
        box.appendChild(el('div', 'demo-fine', report.reference.message));
      }
      if (report.issues && report.issues.length) {
        const list = el('ul', 'check-issues');
        report.issues.forEach(function (item) {
          list.appendChild(el('li', item.level === 'warn' ? 'warn' : 'info', item.message));
        });
        box.appendChild(list);
      }
      box.appendChild(el('p', 'demo-fine', report.limitations.join(' ')));
      wrap.appendChild(box);
    }

    if (externalAudioState && externalAudioState.projectId === project.id) {
      const ext = externalAudioState;
      const box = el('div', 'external-audio-report');
      box.appendChild(el('strong', '', '外部音频分析：'));
      box.appendChild(document.createTextNode(ext.fileName + ' · ' + ext.metrics.integratedLufs + ' LUFS · 峰值 ' + ext.metrics.peakDb + ' dBFS · ' + ext.metrics.durationSec + ' 秒'));
      box.appendChild(el('div', 'demo-fine', ext.target.message));
      if (ext.reference && ext.reference.available) box.appendChild(el('div', 'demo-fine', ext.reference.message));
      if (ext.features) {
        box.appendChild(el('div', 'demo-fine',
          '低频 ' + Math.round(ext.features.lowEnergyRatio * 100) + '% · 高频 ' + Math.round(ext.features.highEnergyRatio * 100) + '% · 动态范围 ' + ext.features.dynamicRangeDb + ' dB' +
          (ext.features.bpm ? ' · 约 ' + ext.features.bpm + ' BPM' : '') +
          (ext.features.keyLabel ? ' · ' + ext.features.keyLabel : '')));
      }
      wrap.appendChild(box);
    }
    return wrap;
  }

  function resetProject(project) {
    if (!window.confirm('清空当前 8 小节工程？')) return;
    const key = state.activeRouteId || 'system';
    const context = activeContext();
    projectEditor = null;
    projectVersionsOpen = null;
    audio.stop();
    stopTimelinePlayhead(null);
    timelinePlayhead.positionSec = 0;
    state.projects[key] = DEMO.createProject(context.type === 'route' ? context.route : null);
    logEvent('project_reset', { input: { key: key }, output: {} });
    save();
    renderActive();
    toast('工程已清空');
  }

  function practiceLabel(type) {
    if (type === 'params') return '调参数，听变化';
    if (type === 'motif') return '写 3 个音';
    if (type === 'choice') return '听/选';
    if (type === 'text') return '写一句';
    if (type === 'checklist') return '收尾清单';
    return '';
  }

  function practicePrompt(type) {
    if (type === 'params') return '先动一个参数，再点“播放我的设置”。';
    if (type === 'motif') return '先在网格里点 3 个音，再点“检查”。';
    if (type === 'choice') return '先听/看两个选项，再选。';
    if (type === 'text') return '先写一句能被记住的话，不要写一段。';
    return '先把清单上的事做一件。';
  }

  function coachMessage(level, label, text) {
    const box = el('div', 'coach-msg' + (level ? ' ' + level : ''));
    box.appendChild(el('span', 'coach-label', label));
    box.appendChild(document.createTextNode(text));
    return box;
  }

  // ---------- 参数练习 ----------

  function renderParams(lesson) {
    const wrap = el('div');
    const settings = state.practice.settings;
    lesson.controls.forEach(function (key) {
      function commitParam(control, value) {
        save();
        logEvent('practice_params_changed', {
          input: { lessonId: lesson.id, control: control, value: value },
          output: { settings: JSON.parse(JSON.stringify(settings)) }
        });
      }
      if (key === 'tempo') {
        wrap.appendChild(makeRange('速度', settings.tempo, 60, 110, 1, ' BPM', function (value) {
          settings.tempo = value;
          save();
        }, function (value) { commitParam('tempo', value); }));
      }
      if (key === 'density') {
        wrap.appendChild(makeRange('密度', settings.density, 1, 6, 1, ' 个音/小节', function (value) {
          settings.density = value;
          save();
        }, function (value) { commitParam('density', value); }));
      }
      if (key === 'space') {
        wrap.appendChild(makeRange('空间', Math.round(settings.space * 100), 0, 100, 1, '%', function (value) {
          settings.space = value / 100;
          save();
        }, function (value) { commitParam('space', value / 100); }));
      }
      if (key === 'bassLevel') {
        wrap.appendChild(makeRange('低频', Math.round(settings.bassLevel * 100), 0, 100, 1, '%', function (value) {
          settings.bassLevel = value / 100;
          save();
        }, function (value) { commitParam('bassLevel', value / 100); }));
      }
      if (key === 'pulse') {
        wrap.appendChild(makeSelect('低频脉冲', String(settings.pulse), ['1', '2', '4'], function (value) {
          settings.pulse = Number(value);
          save();
          commitParam('pulse', Number(value));
        }));
      }
    });

    const actions = el('div', 'practice-actions');
    const play = el('button', 'primary small', '播放我的设置');
    play.type = 'button';
    play.addEventListener('click', function () {
      DEMO.applyParams(getProject(), settings);
      save();
      const cfg = buildPracticeConfig(lesson, settings);
      logEvent('practice_params_played', {
        input: { lessonId: lesson.id, settings: JSON.parse(JSON.stringify(settings)) },
        output: { tempo: cfg.tempo, melodyNotes: (cfg.melody || []).length, chords: (cfg.chords || []).length }
      });
      audio.playLoop(cfg);
      toast('播放你的设置');
    });
    const stop = el('button', 'ghost small', '停止');
    stop.type = 'button';
    stop.addEventListener('click', function () { audio.stop(); });
    const check = el('button', 'ghost small', '检查');
    check.type = 'button';
    check.addEventListener('click', function () {
      DEMO.applyParams(getProject(), settings);
      const feedback = evaluateParams(lesson, settings);
      logEvent('practice_params_checked', {
        input: { lessonId: lesson.id, settings: JSON.parse(JSON.stringify(settings)) },
        output: { level: feedback.level, message: feedback.message }
      });
      addFeedback(lesson, feedback.level, feedback.message);
      renderActive();
    });
    actions.append(play, stop, check);
    wrap.appendChild(actions);
    return wrap;
  }

  function makeRange(label, value, min, max, step, unit, onChange, onCommit) {
    const row = el('div', 'param-row');
    const labelNode = el('label');
    labelNode.appendChild(el('span', '', label));
    const valueNode = el('b', '', value + unit);
    labelNode.appendChild(valueNode);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('input', function () {
      const next = Number(input.value);
      valueNode.textContent = next + unit;
      onChange(next);
    });
    input.addEventListener('change', function () {
      if (onCommit) onCommit(Number(input.value));
    });
    row.append(labelNode, input);
    return row;
  }

  function makeSelect(label, value, options, onChange) {
    const row = el('div', 'param-row');
    const labelNode = el('label');
    labelNode.appendChild(el('span', '', label));
    const select = document.createElement('select');
    options.forEach(function (option) {
      const node = document.createElement('option');
      node.value = option;
      node.textContent = option;
      select.appendChild(node);
    });
    select.value = value;
    select.addEventListener('change', function () { onChange(select.value); });
    row.append(labelNode, select);
    return row;
  }

  function buildPracticeConfig(lesson, settings) {
    const config = JSON.parse(JSON.stringify(lesson.reference.config));
    if (settings.tempo) config.tempo = settings.tempo;
    if (typeof settings.space === 'number') config.space = settings.space;
    if (typeof settings.bassLevel === 'number') config.bassLevel = settings.bassLevel;
    if (settings.pulse) config.pulse = settings.pulse;
    if (settings.density) {
      const every = settings.density >= 3 ? 1 : settings.density === 2 ? 2 : 3;
      config.melody = config.melody.filter(function (note, index) { return index % every === 0; });
    }
    return config;
  }

  function evaluateParams(lesson, settings) {
    const messages = [];
    let level = 'good';
    const hasSpace = lesson.techniques.some(function (t) { return t.id === 'space'; });
    const hasBass = lesson.techniques.some(function (t) { return t.id === 'lowPulse'; });
    if (hasSpace && settings.density > 3) {
      messages.push('音符有点多。留白会更有空间。');
      level = 'warn';
    }
    if (hasSpace && settings.space < 0.24) {
      messages.push('空间有点干，试试 30–40% 混响。');
      level = 'warn';
    }
    if (hasBass && settings.bassLevel < 0.3) {
      messages.push('低频太弱，音乐会飘。');
      level = 'warn';
    }
    if (settings.tempo > 92) {
      messages.push('速度有点急；如果你想表达“安静、克制”，可以降到 70 左右。');
      level = 'warn';
    }
    if (!messages.length) messages.push('方向对了：密度、空间、速度都在支撑你的表达。');
    return { level: level, message: messages.join(' ') };
  }

  // ---------- 动机练习 ----------

  const MOTIF_PITCHES = [69, 67, 65, 64, 62, 60, 59, 57];

  function renderMotif(lesson) {
    const wrap = el('div');
    const shell = el('div', 'mini-roll-shell');
    const grid = el('div', 'mini-roll');
    for (let row = 0; row < MOTIF_PITCHES.length; row += 1) {
      for (let gs = 0; gs < 32; gs += 1) {
        const pitch = MOTIF_PITCHES[row];
        const bar = Math.floor(gs / 8);
        const step = gs % 8;
        const has = state.practice.notes.some(function (n) {
          return n.bar === bar && n.step === step && n.pitch === pitch;
        });
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'mini-cell' + (has ? ' on' : '') + (gs % 8 === 0 ? ' bar-start' : '') + (gs % 2 === 0 ? ' beat-start' : '');
        cell.addEventListener('click', function () {
          const index = state.practice.notes.findIndex(function (n) {
            return n.bar === bar && n.step === step && n.pitch === pitch;
          });
          let added;
          if (index !== -1) {
            state.practice.notes.splice(index, 1);
            added = false;
          } else {
            state.practice.notes.push({ bar: bar, step: step, pitch: pitch });
            added = true;
          }
          DEMO.applyMotif(getProject(), state.practice.notes);
          logEvent('practice_motif_toggled', {
            input: { lessonId: lesson.id, bar: bar, step: step, pitch: pitch, added: added },
            output: { practiceNoteCount: state.practice.notes.length, projectMelodyCount: getProject().tracks.melody.length }
          });
          save();
          renderActive();
        });
        grid.appendChild(cell);
      }
    }
    shell.appendChild(grid);
    wrap.appendChild(shell);
    wrap.appendChild(el('p', 'demo-muted', '上排音高更高，下排更低。先写 3 个音，再把它们重复到第 3 小节。'));

    const actions = el('div', 'practice-actions');
    const play = el('button', 'primary small', '播放动机');
    play.type = 'button';
    play.addEventListener('click', function () {
      if (!state.practice.notes.length) {
        toast('先点 3 个音');
        return;
      }
      DEMO.applyMotif(getProject(), state.practice.notes);
      save();
      const cfg = buildMotifConfig(lesson);
      logEvent('practice_motif_played', {
        input: { lessonId: lesson.id, notes: JSON.parse(JSON.stringify(state.practice.notes)) },
        output: { melodyNotes: (cfg.melody || []).length }
      });
      audio.playLoop(cfg);
      toast('播放你的动机');
    });
    const stop = el('button', 'ghost small', '停止');
    stop.type = 'button';
    stop.addEventListener('click', function () { audio.stop(); });
    const check = el('button', 'ghost small', '检查动机');
    check.type = 'button';
    check.addEventListener('click', function () {
      DEMO.applyMotif(getProject(), state.practice.notes);
      const feedback = evaluateMotif();
      logEvent('practice_motif_checked', {
        input: { lessonId: lesson.id, notes: JSON.parse(JSON.stringify(state.practice.notes)) },
        output: { level: feedback.level, message: feedback.message }
      });
      addFeedback(lesson, feedback.level, feedback.message);
      renderActive();
    });
    actions.append(play, stop, check);
    wrap.appendChild(actions);
    return wrap;
  }

  function buildMotifConfig(lesson) {
    const config = JSON.parse(JSON.stringify(lesson.reference.config));
    config.melody = state.practice.notes.map(function (n) {
      return { bar: n.bar, step: n.step, pitch: n.pitch };
    });
    return config;
  }

  function evaluateMotif() {
    const notes = state.practice.notes;
    if (notes.length < 3) return { level: 'warn', message: '先写 3 个音，形成一个动机。' };
    if (notes.length > 8) return { level: 'warn', message: '动机太散；先留 3–5 个音，重复比堆叠更有用。' };
    const secondHalf = notes.filter(function (n) { return n.bar >= 2; });
    if (!secondHalf.length) return { level: 'warn', message: '动机有了，但还没回来。把第 1 小节的音搬到第 3 小节。' };
    return { level: 'good', message: '有重复，动机开始成立了。再听一遍：它像一个动机，还是像一句没说完的话？' };
  }

  // ---------- 选择 / 文本 / 清单 ----------

  function renderChoice(lesson) {
    const wrap = el('div');
    const options = choiceOptions(lesson.id);
    const grid = el('div', 'tech-cards');
    options.forEach(function (option) {
      const card = el('button', 'tech-card' + (state.practice.choice === option.id ? ' selected' : ''));
      card.type = 'button';
      card.appendChild(el('h4', '', option.label));
      card.appendChild(el('p', '', option.desc));
      card.addEventListener('click', function () {
        state.practice.choice = option.id;
        logEvent('practice_choice_selected', {
          input: { lessonId: lesson.id, choice: option.id, label: option.label },
          output: { feedback: option.feedback }
        });
        addFeedback(lesson, 'good', option.feedback);
        save();
        renderActive();
      });
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    wrap.appendChild(el('p', 'demo-muted', '没有唯一正确答案；先选一个，再听它和你的意图合不合。'));
    return wrap;
  }

  function choiceOptions(lessonId) {
    if (lessonId === 'vocal-melody') {
      return [
        { id: 'low', label: '低音区', desc: '像自言自语', feedback: '低音区更近、更私密；适合“说给自己听”。' },
        { id: 'mid', label: '中音区', desc: '像说话', feedback: '中音区最像说话；适合叙事。' },
        { id: 'high', label: '高音区', desc: '像呼喊', feedback: '高音区更有呼喊感；适合副歌，但别整首都在高处。' }
      ];
    }
    if (lessonId === 'summer') {
      return [
        { id: 'AABA', label: '克制—重复—抬升—回来', desc: '主歌克制，副歌抬升，最后回到主歌', feedback: '最像“夏天结束”：先收住，再抬起来，最后回来。' },
        { id: 'ABAC', label: '更开放', desc: '主歌—对比—主歌—新段', feedback: '更开放，但需要更强的动机，不然会散。' },
        { id: 'AAAA', label: '一直克制', desc: '从头到尾都收着', feedback: '一直克制会变成静态；至少在中间抬一次。' }
      ];
    }
    if (lessonId === 'structure') {
      return [
        { id: 'AABA', label: 'A A B A', desc: '动机—重复—对比—回来', feedback: '最容易听懂的结构；8 小节先这样。' },
        { id: 'ABAC', label: 'A B A C', desc: '更开放', feedback: '更开放，但需要更强的动机，不然会散。' },
        { id: 'AAAA', label: 'A A A A', desc: '静态', feedback: '静态适合冥想；至少在第 5 小节加一个音色变化。' }
      ];
    }
    if (lessonId === 'borrowed') {
      return [
        { id: 'bvi-biii', label: '副歌前放 ♭VI → ♭III（如 Ab → Eb）', desc: '借用同主音小调和弦制造转折', feedback: '好：在 C 大调里 Ab→Eb 来自 C 小调，像推开门看见另一种颜色。用一次就够。' },
        { id: 'iv6', label: '用 iv 小六（如 Fm）', desc: '把四级换成小四级', feedback: 'iv 小六更柔、更苦，适合副歌前收一下；它同样来自同主音小调借用。' },
        { id: 'none', label: '这次不借用', desc: '保持调内进行', feedback: '保持调内也可以；先听熟调内进行，再试借用和弦，差异会更明显。' }
      ];
    }
    return [
      { id: 'drums', label: '先鼓后和声', desc: '先立节奏', feedback: '先鼓后和声，能让身体先动起来；但注意别把低频填满。' },
      { id: 'vocal', label: '先人声后伴奏', desc: '先让话成立', feedback: '先人声后伴奏，适合歌词/语气优先的表达。' },
      { id: 'together', label: '一起进', desc: '更有冲击', feedback: '一起进更有冲击；但 8 小节里容易没有层次。' }
    ];
  }

  function renderText(lesson) {
    const wrap = el('div');
    const area = document.createElement('textarea');
    area.value = state.practice.text;
    area.placeholder = '写一句能被记住的话，例如：雨停了，我还站在这里。';
    area.addEventListener('input', function () {
      state.practice.text = area.value;
      save();
    });
    area.addEventListener('change', function () {
      logEvent('practice_text_committed', {
        input: { lessonId: lesson.id, text: area.value },
        output: {}
      });
    });
    wrap.appendChild(area);
    const actions = el('div', 'practice-actions');
    const check = el('button', 'primary small', '检查这句话');
    check.type = 'button';
    check.addEventListener('click', function () {
      const text = state.practice.text.trim();
      let level = 'good';
      let message = '';
      if (text.length < 6) {
        level = 'warn';
        message = '太短了；再具体一点，让听众看见一个画面。';
      } else if (text.length < 12) {
        level = 'warn';
        message = '有方向了；试试加一个具体的名词或动作。';
      } else {
        message = '这句话有画面。下一步把它放到副歌第一句，唱一遍听听顺不顺。';
      }
      logEvent('practice_text_checked', {
        input: { lessonId: lesson.id, text: text, length: text.length },
        output: { level: level, message: message }
      });
      addFeedback(lesson, level, message);
      renderActive();
    });
    actions.appendChild(check);
    wrap.appendChild(actions);
    return wrap;
  }

  function renderChecklist(lesson) {
    const wrap = el('div');
    const defaultItems = [
      ['export', '导出/保存一版草稿。'],
      ['note', '写一句创作说明：这首想表达什么？'],
      ['share', '发给一个朋友听，问他听到了什么。']
    ];
    const customItems = lesson && Array.isArray(lesson.checklist) && lesson.checklist.length
      ? lesson.checklist.map(function (item) {
        return Array.isArray(item) ? item : [item.id, item.label || item.id];
      })
      : null;
    const items = customItems || defaultItems;
    items.forEach(function (item) {
      const label = document.createElement('label');
      label.className = 'checklist-row';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!state.practice.checks[item[0]];
      input.addEventListener('change', function () {
        state.practice.checks[item[0]] = input.checked;
        logEvent('practice_checklist_toggled', {
          input: { lessonId: lesson.id, item: item[0], label: item[1], checked: input.checked },
          output: { checks: JSON.parse(JSON.stringify(state.practice.checks)) }
        });
        save();
      });
      label.append(input, el('span', '', item[1]));
      wrap.appendChild(label);
    });
    return wrap;
  }

  function addFeedback(lesson, level, message) {
    const context = activeContext();
    const entry = {
      id: 'fb-' + Date.now(),
      routeId: context.type === 'route' ? context.route.id : null,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      level: level,
      message: message,
      createdAt: new Date().toISOString()
    };
    state.feedback = state.feedback.filter(function (f) {
      return !(f.lessonId === lesson.id && f.routeId === entry.routeId);
    });
    state.feedback.unshift(entry);
    save();
  }

  function saveWork(lesson, context) {
    const work = {
      id: 'work-' + Date.now(),
      routeId: context.type === 'route' ? context.route.id : null,
      routeTitle: context.title,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      practice: JSON.parse(JSON.stringify(state.practice)),
      createdAt: new Date().toISOString()
    };
    state.works.unshift(work);
    logEvent('draft_saved', {
      input: {
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        practice: {
          notes: work.practice.notes.length,
          choice: work.practice.choice,
          textLength: (work.practice.text || '').length,
          checks: work.practice.checks
        }
      },
      output: { workId: work.id, worksCount: state.works.length }
    });
    save();
  }

  function completeLesson(context, lesson) {
    const list = context.type === 'route' ? context.route.progress.completed : state.system.completed;
    if (list.indexOf(lesson.id) === -1) list.push(lesson.id);
    const index = context.lessons.findIndex(function (l) { return l.id === lesson.id; });
    const next = context.lessons[index + 1];
    logEvent('lesson_completed', {
      input: { lessonId: lesson.id, title: lesson.title, type: lesson.type, contextType: context.type },
      output: {
        nextLessonId: next ? next.id : null,
        totalCompleted: list.length,
        totalLessons: context.lessons.length,
        routeCompleted: !next
      }
    });
    if (next) {
      state.activeLessonId = next.id;
      state.practice = freshPractice(next);
      if (context.type === 'system') state.system.active = next.id;
      else context.route.progress.active = next.id;
      toast('完成一课。下一课：' + next.title);
    } else {
      toast('路线完成。去个人中心看看你的作品和反馈。');
    }
    save();
    renderActive();
  }

  // ============================================================
  // 个人中心
  // ============================================================

  function renderPersonal() {
    const root = els.views.personal;
    clear(root);
    const head = el('div', 'demo-section-head');
    const title = el('div');
    title.appendChild(el('span', 'eyebrow', '个人中心'));
    title.appendChild(el('h2', '', '你的路线、作品和反馈'));
    head.appendChild(title);
    const back = el('button', 'ghost small', '回学习中心');
    back.type = 'button';
    back.addEventListener('click', function () { showView('center'); });
    head.appendChild(back);
    root.appendChild(head);
    if (ASSESS) root.appendChild(renderFourExBar());

    const grid = el('div', 'personal-grid');

    const routesCard = el('section', 'demo-card personal-card');
    routesCard.appendChild(el('h2', '', '我的路线'));
    const routesList = el('div', 'personal-list');
    if (!state.routes.length) {
      routesList.appendChild(el('div', 'empty', '还没有路线。去“AI 路线规划”生成一条，或从学习中心开始系统路线。'));
    } else {
      state.routes.forEach(function (route) {
        const done = route.progress ? route.progress.completed.length : 0;
        const item = el('div', 'personal-item');
        item.appendChild(el('h4', '', route.title));
        item.appendChild(el('p', '', route.intentLabel + ' · ' + route.level + ' × ' + route.target));
        const meta = el('div', 'meta');
        meta.appendChild(el('span', '', done + ' / ' + route.lessons.length + ' 节'));
        meta.appendChild(el('span', '', formatDate(route.createdAt)));
        item.appendChild(meta);
        const open = el('button', 'ghost small', done >= route.lessons.length ? '复习' : '继续');
        open.type = 'button';
        open.addEventListener('click', function () {
          state.activeRouteId = route.id;
          state.activeLessonId = route.progress && route.progress.active ? route.progress.active : route.lessons[0].id;
          const activeLesson = route.lessons.filter(function (l) { return l.id === state.activeLessonId; })[0] || route.lessons[0];
          state.activeLessonId = activeLesson.id;
          state.practice = freshPractice(activeLesson);
          showView('learn');
        });
        item.appendChild(open);
        routesList.appendChild(item);
      });
    }
    routesCard.appendChild(routesList);
    grid.appendChild(routesCard);

    const worksCard = el('section', 'demo-card personal-card');
    worksCard.appendChild(el('h2', '', '我的作品'));
    const worksList = el('div', 'personal-list');
    if (!state.works.length) {
      worksList.appendChild(el('div', 'empty', '还没有保存的草稿。学习面板里点“保存草稿”会出现在这里。'));
    } else {
      state.works.slice(0, 6).forEach(function (work) {
        const item = el('div', 'personal-item');
        item.appendChild(el('h4', '', work.lessonTitle));
        item.appendChild(el('p', '', work.routeTitle));
        const meta = el('div', 'meta');
        meta.appendChild(el('span', '', formatDate(work.createdAt)));
        item.appendChild(meta);
        worksList.appendChild(item);
      });
    }
    worksCard.appendChild(worksList);
    grid.appendChild(worksCard);

    const feedbackCard = el('section', 'demo-card personal-card');
    feedbackCard.appendChild(el('h2', '', '反馈记录'));
    const feedbackList = el('div', 'personal-list');
    if (!state.feedback.length) {
      feedbackList.appendChild(el('div', 'empty', '还没有反馈。学习面板里点“检查”会出现在这里。'));
    } else {
      state.feedback.slice(0, 8).forEach(function (fb) {
        const item = el('div', 'personal-item');
        item.appendChild(el('h4', '', fb.lessonTitle));
        item.appendChild(el('p', '', fb.message));
        const meta = el('div', 'meta');
        meta.appendChild(el('span', '', formatDate(fb.createdAt)));
        item.appendChild(meta);
        feedbackList.appendChild(item);
      });
    }
    feedbackCard.appendChild(feedbackList);
    grid.appendChild(feedbackCard);

    root.appendChild(grid);
    renderVersionsCard(root);
    renderShowcaseCard(root);
    renderAssessmentCard(root);
    renderEventsCard(root);
    renderPrivacyCard(root);
  }

  function renderVersionsCard(root) {
    const versions = [];
    Object.keys(state.projects || {}).forEach(function (key) {
      const project = state.projects[key];
      (project.versions || []).forEach(function (version) {
        versions.push({ key: key, project: project, version: version });
      });
    });
    versions.sort(function (a, b) {
      return new Date(b.version.createdAt) - new Date(a.version.createdAt);
    });

    const card = el('section', 'demo-card personal-card project-versions');
    card.appendChild(el('h2', '', '工程版本'));
    const list = el('div', 'personal-list');
    if (!versions.length) {
      list.appendChild(el('div', 'empty', '还没有工程版本。学习面板的“保存版本”会出现在这里。'));
    } else {
      versions.slice(0, 10).forEach(function (item) {
        const version = item.version;
        const row = el('div', 'personal-item');
        row.appendChild(el('h4', '', item.project.title));
        row.appendChild(el('p', '', version.note));
        const meta = el('div', 'meta');
        meta.appendChild(el('span', '', formatDate(version.createdAt)));
        meta.appendChild(el('span', '', item.project.tracks.melody.length + ' 个旋律音'));
        row.appendChild(meta);
        const restore = el('button', 'ghost small', '恢复');
        restore.type = 'button';
        restore.addEventListener('click', function () {
          restoreVersion(item.key, version);
        });
        row.appendChild(restore);
        list.appendChild(row);
      });
    }
    card.appendChild(list);
    root.appendChild(card);
  }

  function buildUserDataExport() {
    return DATA_EXPORT.buildUserDataExport(state);
  }

  function exportAllData() {
    const result = DATA_EXPORT.buildExportResult(state);
    downloadBlob(result.fileName, new Blob([JSON.stringify(result.payload, null, 2)], { type: 'application/json' }));
    logEvent('user_data_exported', {
      input: { participantId: state.participantId || null },
      output: Object.assign({ fileName: result.fileName }, result.summary)
    });
    toast('已导出全部本地数据：' + result.fileName);
  }

  function clearAllData() {
    if (!window.confirm('清空本机全部 Demo 数据？路线、工程、版本、过程事件与评估结果都会删除，且无法恢复。')) return;
    STORAGE.clear();
    if (AUDIO_STORE) AUDIO_STORE.clear().catch(function () { /* 清理失败不影响重置 */ });
    audio.stop();
    audio.stopMetronome();
    audio.stopTapTask();
    mixDiagnosisState = null;
    masteringReportState = null;
    masteringReference = null;
    externalAudioState = null;
    stopTimelinePlayhead(null);
    timelinePlayhead.positionSec = 0;
    audioJobId += 1;
    state = defaultState();
    showView('center');
    toast('本机 Demo 数据已清空');
  }

  function renderPrivacyCard(root) {
    const card = el('section', 'demo-card personal-card privacy-card');
    card.appendChild(el('h2', '', '数据与隐私（本地）'));
    card.appendChild(el('p', 'demo-fine', STORAGE.isPersistent()
      ? '当前 Demo 的路线/工程/事件等保存在本机 localStorage；录音/导入音频保存在本地 IndexedDB（' + (AUDIO_STORE && AUDIO_STORE.isPersistent() ? '持久化' : '当前仅内存') + '），均不上传服务器。导出的 JSON 只含音频轨元数据、不含音频二进制；清空后无法恢复。'
      : '当前浏览器本地存储不可用，数据仅保存在本页内存中，刷新会丢失；请先导出 JSON 保存复盘数据。'));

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

    const consentSection = el('div', 'privacy-consents');
    consentSection.appendChild(el('h3', '', '授权与同意'));
    const consentSummary = CONSENT_MODEL ? CONSENT_MODEL.summarizeConsents(state.consents) : null;
    consentSection.appendChild(el('p', 'demo-fine',
      '音频上传/录音授权确认：' + (hasConsent('audio_rights') ? '已确认' : '未确认') +
      ' · 当前政策版本：' + (CONSENT_MODEL ? CONSENT_MODEL.POLICY_VERSION : '—')));
    const privacyTrainingLabel = el('label', 'consent-check privacy-training-consent');
    const privacyTrainingInput = document.createElement('input');
    privacyTrainingInput.type = 'checkbox';
    privacyTrainingInput.className = 'privacy-training-consent-checkbox';
    privacyTrainingInput.setAttribute('aria-label', '个人中心：允许将扒谱结果用于模型训练');
    privacyTrainingInput.checked = hasConsent('training_use');
    privacyTrainingInput.addEventListener('change', function () {
      updateConsent('training_use', privacyTrainingInput.checked, 'personal_privacy');
      renderActive();
      toast(privacyTrainingInput.checked ? '已允许将去标识化扒谱结果用于改进模型' : '已撤回扒谱结果用于模型训练的授权');
    });
    privacyTrainingLabel.appendChild(privacyTrainingInput);
    privacyTrainingLabel.appendChild(document.createTextNode('允许将去标识化的扒谱结果（不含原始音频、歌词或个人信息）用于改进模型训练（可选，可随时撤回）'));
    consentSection.appendChild(privacyTrainingLabel);
    consentSection.appendChild(el('p', 'demo-fine', consentSummary && consentSummary.training_use.grantedAt
      ? '训练用途授权时间：' + consentSummary.training_use.grantedAt + (consentSummary.training_use.revokedAt ? ' · 撤回时间：' + consentSummary.training_use.revokedAt : '')
      : '训练用途：未授权'));
    consentSection.appendChild(buildPolicyDetails());
    card.appendChild(consentSection);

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

  function renderEventsCard(root) {
    const events = Array.isArray(state.events) ? state.events : [];
    const summary = DEMO.summarizeEvents(events);
    const card = el('section', 'demo-card personal-card event-log-card');
    card.appendChild(el('h2', '', '过程记录（本地）'));
    card.appendChild(el('p', 'demo-fine', '记录主要操作行为的输入/输出摘要（seq + sessionId + 时间 + 路由/课程/工程上下文），只保存在本机浏览器，不存音频原文、不上传。'));
    const stats = el('div', 'event-stats');
    stats.appendChild(el('span', 'event-stat-total', '共 ' + summary.total + ' 条事件'));
    Object.keys(summary.counts).sort(function (a, b) {
      return summary.counts[b] - summary.counts[a];
    }).slice(0, 8).forEach(function (name) {
      stats.appendChild(el('span', 'event-stat', (EVENT_LABELS[name] || name) + ' ' + summary.counts[name]));
    });
    card.appendChild(stats);

    const filterRow = el('div', 'event-filter-row');
    const filterLabel = el('label', 'field');
    filterLabel.appendChild(el('span', '', '筛选事件类型'));
    const filterSelect = document.createElement('select');
    EVENT_CATEGORIES.forEach(function (pair) {
      const option = document.createElement('option');
      option.value = pair[0];
      option.textContent = pair[1] + (pair[0] === 'all' ? '（' + events.length + '）' : '');
      filterSelect.appendChild(option);
    });
    filterSelect.value = eventFilter;
    filterSelect.addEventListener('change', function () {
      eventFilter = filterSelect.value;
      renderActive();
    });
    filterLabel.appendChild(filterSelect);
    filterRow.appendChild(filterLabel);
    card.appendChild(filterRow);

    const filtered = events.filter(function (event) {
      return eventFilter === 'all' || eventCategory(event.name) === eventFilter;
    }).slice(-30).reverse();
    const list = el('div', 'personal-list event-list');
    if (!filtered.length) {
      list.appendChild(el('div', 'empty', '当前筛选下还没有过程事件。'));
    } else {
      filtered.forEach(function (event) {
        const row = el('div', 'personal-item event-item');
        const title = el('h4', '', '#' + (event.seq || '—') + ' ' + (EVENT_LABELS[event.name] || event.name));
        row.appendChild(title);
        const contextParts = [];
        if (event.view) contextParts.push('view=' + event.view);
        if (event.routeId) contextParts.push('route=' + event.routeId);
        if (event.lessonId) contextParts.push('lesson=' + event.lessonId);
        if (event.projectId) contextParts.push('project=' + event.projectId);
        if (event.sessionId) contextParts.push('session=' + event.sessionId);
        row.appendChild(el('p', '', formatDateTime(event.ts) + (contextParts.length ? ' · ' + contextParts.join(' · ') : '')));
        const hasDetail = event.input !== undefined || event.output !== undefined || event.payload !== undefined;
        if (hasDetail) {
          const detail = document.createElement('details');
          detail.className = 'event-detail';
          const summaryNode = document.createElement('summary');
          summaryNode.textContent = '查看输入 / 输出';
          detail.appendChild(summaryNode);
          const pre = document.createElement('pre');
          pre.textContent = JSON.stringify({
            input: event.input,
            output: event.output,
            payload: event.payload
          }, null, 2);
          detail.appendChild(pre);
          detail.addEventListener('toggle', function () {
            if (!detail.open) return;
            logEvent('event_detail_opened', {
              input: { eventId: event.id, eventName: event.name },
              output: {}
            });
          });
          row.appendChild(detail);
        }
        list.appendChild(row);
      });
    }
    card.appendChild(list);
    const actions = el('div', 'practice-actions');
    const exportBtn = el('button', 'ghost small', '导出完整过程 JSON');
    exportBtn.type = 'button';
    exportBtn.addEventListener('click', function () {
      downloadBlob(
        'process-events.json',
        new Blob([JSON.stringify({
          schemaVersion: 2,
          exportedAt: new Date().toISOString(),
          sessionId: state.sessionId || null,
          summary: DEMO.summarizeEvents(events),
          events: events
        }, null, 2)], { type: 'application/json' })
      );
      logEvent('events_exported', {
        input: { count: events.length, filter: eventFilter },
        output: { fileName: 'process-events.json' }
      });
      toast('完整过程记录已导出');
    });
    const clearBtn = el('button', 'ghost small', '清空过程日志');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', function () {
      if (!window.confirm('清空本地过程日志？不影响路线、工程和作品。')) return;
      state.events = [];
      save();
      renderActive();
      toast('过程日志已清空');
    });
    actions.append(exportBtn, clearBtn);
    card.appendChild(actions);
    root.appendChild(card);
  }

  function getActiveOrLatestProject() {
    const activeKey = state.activeRouteId || 'system';
    if (state.projects && state.projects[activeKey]) {
      return { key: activeKey, project: state.projects[activeKey] };
    }
    const keys = Object.keys(state.projects || {});
    if (!keys.length) return null;
    keys.sort(function (a, b) {
      return new Date(state.projects[b].updatedAt || 0) - new Date(state.projects[a].updatedAt || 0);
    });
    return { key: keys[0], project: state.projects[keys[0]] };
  }

  function currentFourExInfo() {
    const hasProjectWork = Object.keys(state.projects || {}).some(function (key) {
      const project = state.projects[key];
      return !!(project && project.tracks && project.tracks.melody && project.tracks.melody.length >= 3);
    });
    const hasRoute = !!(state.activeRouteId || state.routes.length || state.planner.route || state.planner.step > 1);
    const hasLessons = state.system.completed.length > 0 ||
      state.routes.some(function (r) { return r.progress && r.progress.completed && r.progress.completed.length > 0; }) ||
      !!state.activeLessonId;
    const hasExhibition = !!state.showcase || (state.events || []).some(function (e) {
      return ['version_saved', 'midi_exported', 'json_exported', 'showcase_saved'].indexOf(e.name) !== -1;
    }) || Object.keys(state.projects || {}).some(function (key) {
      return state.projects[key] && state.projects[key].versions && state.projects[key].versions.length > 0;
    });
    return { hasRoute: hasRoute, hasLessons: hasLessons, hasProjectWork: hasProjectWork, hasExhibition: hasExhibition };
  }

  function renderFourExBar() {
    const current = ASSESS.deriveFourExStage(currentFourExInfo());
    const bar = el('div', 'four-ex-bar');
    ASSESS.STAGE_DEFS.forEach(function (def, index) {
      const active = def.id === current.stage;
      const done = index + 1 < current.order;
      const item = el('div', 'four-ex-step' + (active ? ' active' : '') + (done ? ' done' : ''));
      item.appendChild(el('span', 'four-ex-num', done ? '✓' : String(index + 1)));
      item.appendChild(el('b', '', def.label));
      item.appendChild(el('span', 'four-ex-desc', def.desc));
      bar.appendChild(item);
    });
    return bar;
  }

  function renderRadarSvg(dims) {
    return RADAR_VIEW.renderRadarSvg(document, dims, { order: ASSESS.DIM_ORDER });
  }

  function processHumBlob(blob, sourceLabel) {
    if (!ASSESS) return;
    decodeAudioBlob(blob).then(function (analysis) {
      const score = ASSESS.scoreHumTest(analysis.melody);
      const record = Object.assign({
        createdAt: new Date().toISOString(),
        source: sourceLabel,
        extracted: analysis.melody ? analysis.melody.noteCount : 0
      }, score);
      state.assessment.humTest = record;
      state.assessment.history.push({ type: 'humTest', ts: record.createdAt, data: score });
      logEvent('hum_test_submitted', {
        input: {
          source: sourceLabel,
          extractedNotes: analysis.melody ? analysis.melody.noteCount : 0,
          expectedMidi: ASSESS.HUM_EXPECTED_MIDI
        },
        output: score
      });
      save();
      renderActive();
      toast('哼唱小测完成：匹配 ' + score.matched + '/' + score.expectedCount + ' 个音');
    }).catch(function (err) {
      toast('哼唱分析失败：' + (err && err.message ? err.message : '无法解码音频'));
    });
  }

  function toggleAssessRecording() {
    if (assessRecorder && assessRecorder.state === 'recording') {
      assessRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast('当前浏览器不支持录音');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      const chunks = [];
      const mr = new MediaRecorder(stream);
      assessRecorder = mr;
      mr.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      mr.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        if (assessHumTimer) {
          clearTimeout(assessHumTimer);
          assessHumTimer = null;
        }
        assessRecorder = null;
        const blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' });
        processHumBlob(blob, '录音');
      };
      mr.start();
      assessHumTimer = setTimeout(function () {
        if (assessRecorder && assessRecorder.state === 'recording') assessRecorder.stop();
      }, 5000);
      renderActive();
      toast('开始录音：哼唱 C4 D4 E4 G4 E4 C4，5 秒自动停止');
    }).catch(function () {
      toast('没有拿到麦克风权限');
    });
  }

  function renderShowcaseCard(root) {
    const card = el('section', 'demo-card personal-card showcase-card');
    card.appendChild(el('h2', '', '展示作品（Exhibition）'));
    card.appendChild(el('p', 'demo-fine', '从当前工程选一个版本，写一句创作说明并冻结为“展示作品”；之后的修改不会覆盖它。'));

    if (state.showcase) {
      const sc = state.showcase;
      const view = el('div', 'showcase-view');
      view.appendChild(el('h4', '', sc.projectTitle + ' · ' + sc.versionNote));
      view.appendChild(el('p', 'showcase-note', '“' + (sc.creationNote || '') + '”'));
      view.appendChild(el('p', 'demo-fine', '保存于 ' + formatDateTime(sc.createdAt)));
      const snapshot = sc.snapshot || {};
      const melodyCount = snapshot.tracks && snapshot.tracks.melody ? snapshot.tracks.melody.length : 0;
      const rubric = (state.assessment.rubrics || []).filter(function (r) {
        return r.projectId === sc.projectId;
      })[0];
      const metaLine = [];
      if (snapshot.tempo) metaLine.push(snapshot.tempo + ' BPM');
      if (snapshot.key) metaLine.push(DEMO.scaleDisplayLabel(snapshot.key));
      metaLine.push(melodyCount + ' 个旋律音');
      if (rubric) metaLine.push('CAT 平均 ' + rubric.average + '/7');
      view.appendChild(el('p', 'demo-fine', metaLine.join(' · ')));
      const actions = el('div', 'practice-actions');
      const playBtn = el('button', 'primary small', '播放展示作品');
      playBtn.type = 'button';
      playBtn.addEventListener('click', function () {
        playPreparedConfig(DEMO.projectToLoopConfig(sc.snapshot), false);
        toast('播放展示作品：' + sc.projectTitle);
      });
      const stopBtn = el('button', 'ghost small', '停止');
      stopBtn.type = 'button';
      stopBtn.addEventListener('click', function () { audio.stop(); });
      const exportMidiBtn = el('button', 'ghost small', '导出 MIDI');
      exportMidiBtn.type = 'button';
      exportMidiBtn.addEventListener('click', function () {
        if (!window.MusicLogic) { toast('MIDI 模块未加载'); return; }
        const bytes = window.MusicLogic.buildMidi(DEMO.projectToMidiProject(sc.snapshot));
        downloadBlob('showcase-project.mid', new Blob([bytes], { type: 'audio/midi' }));
        toast('展示作品 MIDI 已导出');
      });
      actions.append(playBtn, stopBtn, exportMidiBtn);
      view.appendChild(actions);
      card.appendChild(view);
    }

    const projectEntry = getActiveOrLatestProject();
    if (!projectEntry) {
      card.appendChild(el('p', 'demo-fine', '先在路线里进入课程创建 8 小节工程，再选择版本作为展示作品。'));
      root.appendChild(card);
      return;
    }
    const project = projectEntry.project;
    const versions = project.versions || [];
    const form = el('div', 'showcase-form');
    form.appendChild(el('p', 'repeat-context', '当前项目：' + project.title + '（' + project.tracks.melody.length + ' 个旋律音）'));
    const versionField = el('label', 'field');
    versionField.appendChild(el('span', '', '选择要展示的版本'));
    const versionSelect = document.createElement('select');
    const curOption = document.createElement('option');
    curOption.value = '';
    curOption.textContent = '当前工程（最新状态）';
    versionSelect.appendChild(curOption);
    versions.forEach(function (version) {
      const option = document.createElement('option');
      option.value = version.id;
      option.textContent = version.note + ' · ' + formatDateTime(version.createdAt);
      versionSelect.appendChild(option);
    });
    versionField.appendChild(versionSelect);
    form.appendChild(versionField);
    const noteField = el('label', 'field');
    noteField.appendChild(el('span', '', '创作说明（一句就够）'));
    const noteArea = document.createElement('textarea');
    noteArea.rows = 2;
    noteArea.placeholder = '这首 8 小节想表达的是……我用了……因为……';
    noteArea.value = state.showcase && state.showcase.creationNote ? state.showcase.creationNote : '';
    noteField.appendChild(noteArea);
    form.appendChild(noteField);
    const saveShowcase = el('button', 'primary small', '保存为展示作品');
    saveShowcase.type = 'button';
    saveShowcase.addEventListener('click', function () {
      const versionId = versionSelect.value;
      const chosen = versions.filter(function (v) { return v.id === versionId; })[0] || null;
      const source = chosen ? chosen.snapshot : project;
      const snapshot = JSON.parse(JSON.stringify(source));
      DEMO.ensureProjectDesign(snapshot);
      snapshot.bars = snapshot.bars || 8;
      snapshot.title = project.title;
      const creationNote = noteArea.value.trim() || '这首 8 小节想表达的是……';
      state.showcase = {
        projectId: project.id,
        projectTitle: project.title,
        versionId: chosen ? chosen.id : null,
        versionNote: chosen ? chosen.note : '当前工程',
        creationNote: creationNote,
        snapshot: snapshot,
        createdAt: new Date().toISOString()
      };
      logEvent('showcase_saved', {
        input: {
          projectId: project.id,
          versionId: chosen ? chosen.id : null,
          versionNote: chosen ? chosen.note : '当前工程',
          creationNote: creationNote
        },
        output: { snapshotMelodyNotes: snapshot.tracks.melody.length, snapshotTempo: snapshot.tempo, snapshotKey: snapshot.key }
      });
      save();
      renderActive();
      toast('已保存为展示作品');
    });
    form.appendChild(saveShowcase);
    card.appendChild(form);
    root.appendChild(card);
  }

  function saveTapResult(result) {
    result.createdAt = new Date().toISOString();
    state.assessment.tapTest = result;
    state.assessment.history.push({
      type: 'tapTest',
      ts: result.createdAt,
      data: { score: result.score, meanAbsOffsetMs: result.meanAbsOffsetMs, cv: result.cv }
    });
    logEvent('tap_test_submitted', {
      input: { bpm: result.bpm, beats: result.beats, taps: result.taps },
      output: result
    });
    renderActive();
    toast(result.message);
  }

  function renderAssessmentCard(root) {
    if (!ASSESS) return;
    const assessment = state.assessment;
    const card = el('section', 'demo-card personal-card assessment-card');
    card.appendChild(el('h2', '', '学习评估（形成性 · 原型指标）'));
    card.appendChild(el('p', 'demo-fine', '参考 Gold-MSI / PROMS / CAT 的维度自建，用于形成性反馈与用户测试；不是临床/标准化测验，也不作为准入门槛。'));

    const radarData = ASSESS.buildRadarScores(assessment);
    const radarWrap = el('div', 'assessment-radar');
    radarWrap.appendChild(renderRadarSvg(radarData.dims));
    const radarInfo = el('div', 'radar-info');
    radarInfo.appendChild(el('h4', '', '形成性雷达（1–5）'));
    ASSESS.DIM_ORDER.forEach(function (dim) {
      radarInfo.appendChild(el('p', 'demo-fine', ASSESS.DIM_LABELS[dim] + '：' + radarData.dims[dim]));
    });
    radarInfo.appendChild(el('p', 'radar-next', '下一步建议（最低：' + ASSESS.DIM_LABELS[radarData.lowestDim] + '）'));
    radarInfo.appendChild(el('p', 'demo-fine', radarData.suggestion));
    radarWrap.appendChild(radarInfo);
    card.appendChild(radarWrap);

    // 1) 起点自评
    const srSection = el('div', 'assessment-section');
    srSection.appendChild(el('h4', '', '1. 起点自评（10 题 · 1–5 分）'));
    if (assessment.selfReport && !selfReportFormOpen) {
      srSection.appendChild(el('p', '', '最近一次自评：总分 ' + assessment.selfReport.overall + ' / 5 · ' +
        formatDateTime(assessment.selfReport.createdAt) + ' · 最低维度 ' +
        ASSESS.DIM_LABELS[assessment.selfReport.lowestDim]));
      ASSESS.DIM_ORDER.forEach(function (dim) {
        srSection.appendChild(el('p', 'demo-fine', ASSESS.DIM_LABELS[dim] + '：' + assessment.selfReport.dims[dim] + ' / 5'));
      });
      srSection.appendChild(el('p', 'demo-fine', '建议：' + assessment.selfReport.suggestion));
      const reopen = el('button', 'ghost small', '重新填写自评');
      reopen.type = 'button';
      reopen.addEventListener('click', function () {
        selfReportFormOpen = true;
        renderActive();
      });
      srSection.appendChild(reopen);
    } else {
      const form = el('div', 'self-report-form');
      ASSESS.SELF_REPORT_ITEMS.forEach(function (item) {
        const row = el('label', 'self-item');
        row.appendChild(el('span', '', item.text));
        const select = document.createElement('select');
        select.dataset.itemId = item.id;
        [
          ['1', '1 完全不符合'], ['2', '2 不太符合'], ['3', '3 一般'], ['4', '4 比较符合'], ['5', '5 非常符合']
        ].forEach(function (pair) {
          const option = document.createElement('option');
          option.value = pair[0];
          option.textContent = pair[1];
          select.appendChild(option);
        });
        select.value = assessment.selfReport && assessment.selfReport.responses && assessment.selfReport.responses[item.id]
          ? String(assessment.selfReport.responses[item.id])
          : '3';
        row.appendChild(select);
        form.appendChild(row);
      });
      const submit = el('button', 'primary small', '提交起点自评');
      submit.type = 'button';
      submit.addEventListener('click', function () {
        const responses = {};
        Array.from(form.querySelectorAll('select')).forEach(function (sel) {
          responses[sel.dataset.itemId] = parseInt(sel.value, 10) || 3;
        });
        const result = ASSESS.scoreSelfReport(responses);
        result.createdAt = new Date().toISOString();
        result.responses = responses;
        state.assessment.selfReport = result;
        state.assessment.history.push({
          type: 'selfReport',
          ts: result.createdAt,
          data: { overall: result.overall, dims: result.dims, lowestDim: result.lowestDim }
        });
        selfReportFormOpen = false;
        logEvent('self_report_submitted', {
          input: { responses: responses, scale: result.scale },
          output: { dims: result.dims, overall: result.overall, lowestDim: result.lowestDim, suggestion: result.suggestion }
        });
        renderActive();
        toast('起点自评已保存：最低维度 ' + ASSESS.DIM_LABELS[result.lowestDim]);
      });
      form.appendChild(submit);
      srSection.appendChild(form);
    }
    card.appendChild(srSection);

    // 2) CAT 式作品自评
    const rubricSection = el('div', 'assessment-section');
    rubricSection.appendChild(el('h4', '', '2. 作品自评（CAT 式 · 1–7 分）'));
    const projectEntry = getActiveOrLatestProject();
    if (!projectEntry) {
      rubricSection.appendChild(el('p', 'demo-fine', '先在路线里进入课程创建 8 小节工程，再做作品自评。'));
    } else {
      const project = projectEntry.project;
      rubricSection.appendChild(el('p', 'repeat-context', '当前项目：' + project.title +
        (project.versions && project.versions.length ? ' · 最新版本「' + project.versions[0].note + '」' : ' · 尚无保存版本')));
      if (assessment.rubrics.length) {
        const latest = assessment.rubrics[0];
        rubricSection.appendChild(el('p', 'demo-fine', '最近一次：平均 ' + latest.average + ' / 7（原创性 ' +
          latest.scores.originality + ' · 完成度 ' + latest.scores.craft + ' · 审美 ' + latest.scores.aesthetic + '）' +
          (latest.note ? ' · ' + latest.note : '')));
      }
      const catRow = el('div', 'cat-row');
      const catSelects = {};
      ASSESS.CAT_ITEMS.forEach(function (item) {
        const field = el('label', 'field');
        field.appendChild(el('span', '', item.label + '（1–7）'));
        const select = document.createElement('select');
        for (let v = 1; v <= 7; v += 1) {
          const option = document.createElement('option');
          option.value = String(v);
          option.textContent = String(v);
          select.appendChild(option);
        }
        select.value = '4';
        field.title = item.desc;
        field.appendChild(select);
        catSelects[item.id] = select;
        catRow.appendChild(field);
      });
      rubricSection.appendChild(catRow);
      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.placeholder = '一句作品说明（可选）：这一版你想表达什么？';
      noteInput.className = 'rubric-note';
      rubricSection.appendChild(noteInput);
      const submitRubric = el('button', 'primary small', '保存作品自评');
      submitRubric.type = 'button';
      submitRubric.addEventListener('click', function () {
        const scores = {};
        ASSESS.CAT_ITEMS.forEach(function (item) {
          scores[item.id] = parseInt(catSelects[item.id].value, 10) || 4;
        });
        const scored = ASSESS.scoreCatRubric(scores);
        const entry = {
          projectId: project.id,
          projectTitle: project.title,
          versionId: project.versions && project.versions[0] ? project.versions[0].id : null,
          scores: scored.scores,
          average: scored.average,
          note: noteInput.value.trim().slice(0, 120),
          createdAt: new Date().toISOString()
        };
        state.assessment.rubrics.unshift(entry);
        state.assessment.rubrics = state.assessment.rubrics.slice(0, 20);
        state.assessment.history.push({
          type: 'rubric',
          ts: entry.createdAt,
          data: { average: entry.average, scores: entry.scores }
        });
        logEvent('rubric_submitted', {
          input: { projectId: project.id, versionId: entry.versionId, scores: entry.scores, note: entry.note },
          output: { average: entry.average, rubricCount: state.assessment.rubrics.length }
        });
        renderActive();
        toast('作品自评已保存：平均 ' + entry.average + ' / 7');
      });
      rubricSection.appendChild(submitRubric);
    }
    card.appendChild(rubricSection);

    // 3) 哼唱小测
    const humSection = el('div', 'assessment-section');
    humSection.appendChild(el('h4', '', '3. 哼唱音准小测（原型）'));
    humSection.appendChild(el('p', 'demo-fine', '参考旋律：C4 D4 E4 G4 E4 C4（do re mi sol mi do，90 BPM）。可上传/录一段哼唱或单音旋律，系统用 YIN 提取音高并比较。'));
    const humActions = el('div', 'practice-actions');
    const playRef = el('button', 'ghost small', '播放参考旋律');
    playRef.type = 'button';
    playRef.addEventListener('click', function () {
      audio.playLoop({
        bars: 2,
        tempo: 90,
        space: 0.1,
        melody: [
          { bar: 0, step: 0, pitch: 60 },
          { bar: 0, step: 2, pitch: 62 },
          { bar: 0, step: 4, pitch: 64 },
          { bar: 0, step: 6, pitch: 67 },
          { bar: 1, step: 0, pitch: 64 },
          { bar: 1, step: 2, pitch: 60 }
        ],
        chords: [],
        bass: []
      });
      toast('播放参考旋律，跟着哼一遍');
    });
    const humFileInput = document.createElement('input');
    humFileInput.type = 'file';
    humFileInput.accept = AUDIO_FILE_ACCEPT;
    humFileInput.style.display = 'none';
    humFileInput.addEventListener('change', function () {
      const file = humFileInput.files && humFileInput.files[0];
      if (file) processHumBlob(file, '上传 ' + file.name);
    });
    const humUpload = el('label', 'ghost small', '上传哼唱/旋律音频');
    humUpload.style.cursor = 'pointer';
    humUpload.appendChild(humFileInput);
    const humRecord = el('button', 'ghost small',
      assessRecorder && assessRecorder.state === 'recording' ? '停止录音' : '录 5 秒哼唱');
    humRecord.type = 'button';
    humRecord.addEventListener('click', toggleAssessRecording);
    humActions.append(playRef, humUpload, humRecord);
    humSection.appendChild(humActions);
    if (assessment.humTest) {
      const hum = assessment.humTest;
      humSection.appendChild(el('p', 'repeat-context', '最近结果：匹配 ' + hum.matched + '/' + hum.expectedCount +
        ' 个音（' + Math.round((hum.noteMatchRate || 0) * 100) + '%）· 平均音分偏差 ' +
        (hum.meanAbsCents === null ? '—' : hum.meanAbsCents + ' cents') +
        ' · 得分 ' + hum.score + '/5'));
      humSection.appendChild(el('p', 'demo-fine', hum.message));
    }
    card.appendChild(humSection);

    // 4) 节奏拍击
    const tapSection = el('div', 'assessment-section');
    tapSection.appendChild(el('h4', '', '4. 8 拍节奏拍击（原型）'));
    tapSection.appendChild(el('p', 'demo-fine', '先听 4 拍准备，再跟着 8 拍点击按钮（90 BPM）；记录每拍相对偏差与波动。'));
    const tapState = audio.getTapTaskState ? audio.getTapTaskState() : null;
    if (tapState && tapState.active) {
      tapSection.appendChild(el('p', 'tap-status', tapState.inCountIn
        ? '准备拍中…等节拍开始后再点击'
        : '进行中：已记录 ' + tapState.taps.length + ' / ' + tapState.beats + ' 拍'));
      const tapBtn = el('button', 'primary small', '跟着节拍点击（第 ' + (tapState.taps.length + 1) + ' 拍）');
      tapBtn.type = 'button';
      tapBtn.addEventListener('click', function () {
        const info = audio.recordTap();
        if (!info) {
          toast('还没到拍点：先听 4 拍准备，再跟着节拍点击');
          return;
        }
        const current = audio.getTapTaskState();
        if (!current) return;
        if (info.count >= current.beats) {
          const offsets = current.taps.map(function (tap) { return tap.offsetMs; });
          audio.stopTapTask();
          saveTapResult(ASSESS.scoreTapTest(offsets, current.bpm, current.beats));
        } else {
          renderActive();
        }
      });
      const finishTap = el('button', 'ghost small', '结束并评分（已有 ' + tapState.taps.length + ' 拍）');
      finishTap.type = 'button';
      finishTap.addEventListener('click', function () {
        const current = audio.getTapTaskState();
        if (!current || !current.taps.length) {
          toast('还没有记录到拍点：先听 4 拍准备，再跟着节拍点击');
          return;
        }
        const offsets = current.taps.map(function (tap) { return tap.offsetMs; });
        audio.stopTapTask();
        saveTapResult(ASSESS.scoreTapTest(offsets, current.bpm, current.beats));
      });
      const cancelTap = el('button', 'ghost small', '取消');
      cancelTap.type = 'button';
      cancelTap.addEventListener('click', function () {
        audio.stopTapTask();
        renderActive();
      });
      const tapActions = el('div', 'practice-actions');
      tapActions.append(tapBtn, finishTap, cancelTap);
      tapSection.appendChild(tapActions);
    } else {
      const startTap = el('button', 'primary small', '开始 8 拍节奏小测');
      startTap.type = 'button';
      startTap.addEventListener('click', function () {
        if (!audio.startTapTask) {
          toast('当前音频引擎不支持拍击测试');
          return;
        }
        audio.startTapTask(90, 8);
        renderActive();
        toast('先听 4 拍准备，再跟着 8 拍点击');
      });
      tapSection.appendChild(startTap);
    }
    if (assessment.tapTest) {
      const tap = assessment.tapTest;
      tapSection.appendChild(el('p', 'repeat-context', '最近结果：平均偏差 ' +
        (tap.meanAbsOffsetMs === null ? '—' : tap.meanAbsOffsetMs + ' ms') +
        ' · CoV ' + (tap.cv === null ? '—' : tap.cv) + ' · 得分 ' + tap.score + '/5'));
      tapSection.appendChild(el('p', 'demo-fine', tap.message));
    }
    card.appendChild(tapSection);

    // 5) 听辨小测（基于 Layer A 资产）
    const earSection = el('div', 'assessment-section ear-train-section');
    earSection.appendChild(el('h4', '', '5. 听辨小测（基于教学资产库 Layer A）'));
    earSection.appendChild(el('p', 'demo-fine', '听资产库原子片段，判断音程、和弦或调性；只作练习反馈，不计入准入门槛。'));
    if (!assessment.earTest) assessment.earTest = { attempts: 0, correct: 0, byCategory: {}, last: null };
    const earTest = assessment.earTest;
    const earSummary = ASSESS.summarizeEarTest(earTest);
    if (earSummary.attempts > 0) {
      const catParts = Object.keys(earSummary.byCategory).map(function (cat) {
        const label = cat === 'interval' ? '音程' : cat === 'triad' ? '和弦' : cat === 'scale' ? '音阶' : cat;
        return label + ' ' + Math.round(earSummary.byCategory[cat].accuracy * 100) + '%';
      });
      earSection.appendChild(el('p', 'repeat-context', '累计：已答 ' + earSummary.attempts + ' 题 · 正确 ' +
        earSummary.correct + ' 题 · 正确率 ' + Math.round(earSummary.accuracy * 100) + '%' +
        (catParts.length ? '（' + catParts.join(' · ') + '）' : '')));
    }
    const currentQuestion = earCurrentQuestion ? ASSESS.getEarQuestion(earCurrentQuestion) : null;
    if (currentQuestion) {
      const asset = findTeachingAsset(currentQuestion.assetId);
      earSection.appendChild(el('p', 'repeat-context', currentQuestion.prompt));
      const earActions = el('div', 'practice-actions');
      const replay = el('button', 'primary small', '再听一遍');
      replay.type = 'button';
      replay.addEventListener('click', function () {
        if (asset) playAssetClip(asset);
      });
      earActions.appendChild(replay);
      earSection.appendChild(earActions);
      const choiceRow = el('div', 'candidate-row');
      currentQuestion.choices.forEach(function (choice) {
        const btn = el('button', 'candidate-chip');
        btn.type = 'button';
        btn.appendChild(el('span', '', choice.label));
        btn.addEventListener('click', function () {
          const outcome = ASSESS.applyEarAnswer(earTest, currentQuestion, choice.id);
          state.assessment.earTest = outcome.earTest;
          state.assessment.history.push({
            type: 'earTest',
            ts: outcome.earTest.last.ts,
            data: {
              questionId: currentQuestion.id,
              category: currentQuestion.category,
              chosen: choice.id,
              expected: currentQuestion.answer,
              correct: outcome.result.correct
            }
          });
          logEvent('ear_test_answered', {
            input: { questionId: currentQuestion.id, category: currentQuestion.category, chosen: choice.id },
            output: {
              correct: outcome.result.correct,
              expected: currentQuestion.answer,
              attempts: outcome.earTest.attempts,
              correctTotal: outcome.earTest.correct,
              accuracy: Math.round((outcome.earTest.correct / outcome.earTest.attempts) * 100) / 100
            }
          });
          earCurrentQuestion = null;
          renderActive();
          toast(outcome.result.correct ? '答对了！' : '不对，正确答案是：' + outcome.expectedLabel);
        });
        choiceRow.appendChild(btn);
      });
      earSection.appendChild(choiceRow);
    } else {
      if (earTest.last) {
        earSection.appendChild(el('p', 'demo-fine', '上一题：你选了「' + (earTest.last.chosenLabel || earTest.last.chosen) +
          '」，正确答案「' + (earTest.last.expectedLabel || earTest.last.expected) + '」→ ' +
          (earTest.last.correct ? '正确' : '错误')));
      }
      const startEar = el('button', 'primary small', '出一道听辨题');
      startEar.type = 'button';
      startEar.addEventListener('click', function () {
        const previousId = earTest.last ? earTest.last.questionId : null;
        const question = ASSESS.pickEarQuestion(previousId);
        earCurrentQuestion = question.id;
        const asset = findTeachingAsset(question.assetId);
        if (asset) playAssetClip(asset);
        renderActive();
        toast('播放片段，听一听再作答');
      });
      earSection.appendChild(startEar);
    }
    card.appendChild(earSection);

    root.appendChild(card);
  }

  function restoreVersion(key, version) {
    const project = state.projects[key];
    if (!project) return;
    DEMO.applyProjectSnapshot(project, version.snapshot);
    logEvent('version_restored', {
      input: { versionId: version.id, note: version.note },
      output: {
        tempo: project.tempo,
        key: project.key,
        melodyCount: project.tracks.melody.length,
        lyricsLines: project.lyrics && project.lyrics.lines ? project.lyrics.lines.length : 0,
        chords: project.tracks.chords.slice(),
        bass: project.tracks.bass.slice(),
        drums: project.tracks.drums.slice(),
        mix: JSON.parse(JSON.stringify(project.mix || {})),
        sections: project.sections.map(function (sec) {
          return { name: sec.name, bars: sec.bars, tracks: sec.tracks };
        })
      }
    });
    save();
    toast('已恢复：' + version.note);
    renderActive();
  }

  function formatDate(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    return (date.getMonth() + 1) + '月' + date.getDate() + '日';
  }

  // ============================================================
  // 录音
  // ============================================================

  function toggleRecording() {
    const p = state.planner;
    if (recorder && recorder.mediaRecorder && recorder.mediaRecorder.state === 'recording') {
      recorder.mediaRecorder.stop();
      return;
    }
    if (!ensureAudioRightsConsent('planner_recording')) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast('当前浏览器不支持录音');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      const chunks = [];
      const mediaRecorder = new MediaRecorder(stream);
      recorder = { mediaRecorder: mediaRecorder, chunks: chunks, stream: stream };
      mediaRecorder.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      mediaRecorder.onstop = function () {
        const blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' });
        p.audioUrl = URL.createObjectURL(blob);
        p.recordingName = '录音 ' + new Date().toLocaleTimeString();
        p.fileName = '';
        stream.getTracks().forEach(function (track) { track.stop(); });
        recorder = null;
        startAudioAnalysis(blob);
      };
      mediaRecorder.start();
      toast('开始录音。再点一次停止。');
      renderActive();
    }).catch(function () {
      toast('没有拿到麦克风权限');
    });
  }

  // ============================================================
  // 启动
  // ============================================================

  function bind() {
    Array.from(els.nav.children).forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.dataset.view === 'planner' && (!state.planner || !state.planner.route)) {
          openPlannerStart();
          return;
        }
        showView(button.dataset.view);
      });
    });
    els.reset.addEventListener('click', function () {
      if (!window.confirm('重置 Demo？所有路线、作品、反馈都会清空。')) return;
      STORAGE.clear();
      if (AUDIO_STORE) AUDIO_STORE.clear().catch(function () { /* 清理失败不影响重置 */ });
      mixDiagnosisState = null;
      masteringReportState = null;
      masteringReference = null;
      externalAudioState = null;
      stopTimelinePlayhead(null);
      timelinePlayhead.positionSec = 0;
      audioJobId += 1;
      state = defaultState();
      showView('center');
      toast('Demo 已重置');
    });
  }

  function seedDemo() {
    const sample = DEMO.buildRoute({
      mode: 'express',
      text: '我想做一首温柔但有前进感的歌，像早上慢慢变亮。',
      level: '完全零基础',
      target: '8 小节草稿'
    });
    sample.progress = { completed: ['intent-map'], active: 'space-descending' };
    state.routes.push(sample);

    const project = DEMO.createProject(sample);
    project.tracks.melody = [
      { bar: 0, step: 0, pitch: 69 },
      { bar: 0, step: 2, pitch: 67 },
      { bar: 0, step: 4, pitch: 64 }
    ];
    project.versions.unshift({
      id: 'ver-seed',
      note: 'v1 草稿',
      snapshot: JSON.parse(JSON.stringify(project)),
      createdAt: new Date().toISOString()
    });
    state.projects[sample.id] = project;

    state.feedback.unshift({
      id: 'fb-seed',
      routeId: sample.id,
      lessonId: 'intent-map',
      lessonTitle: sample.lessons[0].title,
      level: 'good',
      message: '速度、密度、空间都在支撑“温柔但不悲”。下一步把留白再拉开一点。',
      createdAt: new Date().toISOString()
    });
    state.works.unshift({
      id: 'work-seed',
      routeId: sample.id,
      routeTitle: sample.title,
      lessonId: 'intent-map',
      lessonTitle: sample.lessons[0].title,
      practice: { notes: [], settings: { tempo: 70, density: 2, space: 0.34 }, choice: null, text: '', checks: {} },
      createdAt: new Date().toISOString()
    });
    state.activeRouteId = sample.id;
    state.activeLessonId = sample.lessons[1].id;
    state.system.active = SYSTEM_IDS[1];
    save();
  }

  function init() {
    bind();
    checkLlmHealth();
    checkAudioModelHealth();
    logEvent('session_started', {
      input: {
        view: state.view,
        routeCount: state.routes.length,
        projectCount: Object.keys(state.projects).length,
        hasShowcase: !!state.showcase
      },
      output: { sessionId: state.sessionId }
    });
    const demo = new URLSearchParams(window.location.search).get('demo');
    if (demo) {
      document.body.classList.add('no-transition');
      if (demo === 'personal' && !state.routes.length) seedDemo();
    }

    if (state.view === 'learn' && !state.activeLessonId) {
      state.view = 'center';
    }
    Object.keys(els.views).forEach(function (key) {
      els.views[key].hidden = key !== state.view;
    });
    Array.from(els.nav.children).forEach(function (button) {
      button.classList.toggle('active', button.dataset.view === state.view);
    });
    renderActive();

    const caseTexts = {
      apology: '我想对一个人说对不起，但不想太直接。',
      fedup: '我受够了，真的受够了。',
      summer: '夏天结束的那天，我们在车站告别，有点舍不得。'
    };

    if (caseTexts[demo]) {
      state.planner.mode = 'express';
      state.planner.text = caseTexts[demo];
      state.planner.route = DEMO.buildRoute({ mode: 'express', text: caseTexts[demo], level: '完全零基础', target: '8 小节草稿' });
      state.planner.route.progress = { completed: [], active: null };
      state.planner.step = 4;
      showView('planner');
    }
    if (demo && demo.indexOf('-learn') !== -1 && caseTexts[demo.replace('-learn', '')]) {
      const key = demo.replace('-learn', '');
      const route = DEMO.buildRoute({ mode: 'express', text: caseTexts[key], level: '完全零基础', target: '8 小节草稿' });
      route.progress = { completed: [], active: key };
      if (!state.routes.some(function (r) { return r.id === route.id; })) state.routes.push(route);
      state.activeRouteId = route.id;
      const lesson = route.lessons.filter(function (l) { return l.id === key; })[0] || route.lessons[0];
      state.activeLessonId = lesson.id;
      state.practice = freshPractice(lesson);
      showView('learn');
    }

    if (demo === 'center') {
      state.system = { completed: [], active: null };
      state.activeRouteId = null;
      state.activeLessonId = null;
      state.practice = freshPractice(SYSTEM_LESSONS[0]);
      showView('center');
    }
    if (demo === 'planner') showView('planner');
    if (demo === 'audio') {
      state.planner.mode = state.planner.mode || 'express';
      state.planner.step = 2;
      showView('planner');
      loadSampleAudio();
    }
    if (demo === 'melody') {
      state.planner.mode = state.planner.mode || 'express';
      state.planner.step = 2;
      showView('planner');
      loadSampleAudio('samples/demo-monophonic-melody.wav');
    }
    if (demo === 'form') {
      state.planner.mode = 'express';
      state.planner.step = 2;
      showView('planner');
    }
    if (demo === 'analysis') {
      state.planner.mode = 'express';
      state.planner.text = '我想做一首温柔但有前进感的歌，像早上慢慢变亮。';
      state.planner.route = DEMO.buildRoute(state.planner);
      state.planner.route.progress = { completed: [], active: null };
      state.planner.step = 3;
      showView('planner');
    }
    if (demo === 'route') {
      state.planner.mode = 'express';
      state.planner.text = '我想做一首温柔但有前进感的歌，像早上慢慢变亮。';
      state.planner.route = DEMO.buildRoute(state.planner);
      state.planner.route.progress = { completed: [], active: null };
      state.planner.step = 4;
      showView('planner');
    }
    if (demo === 'complete') {
      state.activeRouteId = null;
      state.activeLessonId = SYSTEM_IDS[0];
      state.practice = freshPractice(SYSTEM_LESSONS[0]);
      showView('learn');
      const ctx = activeContext();
      const lesson = activeLesson();
      addFeedback(lesson, 'good', '方向对了：密度、空间、速度都在支撑你的表达。');
      completeLesson(ctx, lesson);
    }
    if (demo === 'route-learn') {
      const route = DEMO.buildRoute({
        mode: 'express',
        text: '我想做一首温柔但有前进感的歌，像早上慢慢变亮。',
        level: '完全零基础',
        target: '8 小节草稿'
      });
      route.progress = { completed: [], active: route.lessons[0].id };
      if (!state.routes.some(function (r) { return r.id === route.id; })) state.routes.push(route);
      state.activeRouteId = route.id;
      state.activeLessonId = route.lessons[0].id;
      state.practice = freshPractice(route.lessons[0]);
      showView('learn');
    }
    if (demo === 'learn') {
      state.activeRouteId = null;
      state.activeLessonId = SYSTEM_IDS[0];
      state.system.active = SYSTEM_IDS[0];
      state.practice = freshPractice(SYSTEM_LESSONS[0]);
      showView('learn');
    }
    if (demo === 'motif') {
      state.activeRouteId = null;
      state.activeLessonId = 'space';
      state.practice = freshPractice(SYSTEM_LESSONS[1]);
      state.practice.notes = [
        { bar: 0, step: 0, pitch: 69 },
        { bar: 0, step: 3, pitch: 67 },
        { bar: 0, step: 5, pitch: 64 }
      ];
      DEMO.applyMotif(getProject(), state.practice.notes);
      save();
      showView('learn');
    }
    if (demo === 'personal') showView('personal');
  }

  init();
})();
