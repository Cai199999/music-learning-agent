/*
 * 系统学习路径与掌握度模型（纯逻辑、无 DOM）
 * ------------------------------------------------------------
 * 把“五阶段创作能力”拆成可量化的技能节点与证据检查：
 *   - 证据来自平台已有状态与事件（课程完成、项目作品、过程事件），不新增造假分数
 *   - 每个技能有先修关系、检查项、掌握状态（未开始/待先修/练习中/已达标）
 *   - 输出下一步推荐、待加强技能、各阶段进度，供学习中心与学习面板展示
 *   - 不修改 state，可在浏览器与 Node 测试中共用
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LearningModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LEVELS = {
    notStarted: { key: 'not_started', label: '未开始', order: 0 },
    locked: { key: 'locked', label: '待先修', order: 0 },
    practicing: { key: 'practicing', label: '练习中', order: 1 },
    mastered: { key: 'mastered', label: '已达标', order: 2 }
  };

  // 系统路线课程 id 与模板课程 id 的对应（完成系统课也计入对应模板课的完成证据）
  const LESSON_ALIASES = {
    'emotion-map': 'intent-map',
    space: 'space-descending'
  };

  const STAGES = [
    { id: 'songwriting', label: '词曲', description: '把灵感听辨成旋律、和弦与歌词' },
    { id: 'arrangement', label: '编曲', description: '安排乐段、配器、鼓组与软音源层次' },
    { id: 'recording', label: '录音', description: '把真实声音录/导入工程并编辑时间轴' },
    { id: 'mixing', label: '混音', description: '平衡轨道、空间与混音诊断' },
    { id: 'mastering', label: '母带', description: '响度/母带、成品导出与版本复盘' }
  ];

  const PROJECT_CHECKS = {
    melodyAtLeast4: {
      label: '工程中有至少 4 个旋律音',
      test: function (p) {
        return !!(p && p.tracks && Array.isArray(p.tracks.melody) && p.tracks.melody.length >= 4);
      }
    },
    hasLyrics: {
      label: '工程中有至少 1 句歌词',
      test: function (p) {
        return !!(p && p.lyrics && Array.isArray(p.lyrics.lines) && p.lyrics.lines.length >= 1);
      }
    },
    hasSynthTrack: {
      label: '工程中有至少 1 条软音源伴奏轨',
      test: function (p) {
        return !!(p && Array.isArray(p.synthTracks) && p.synthTracks.length >= 1);
      }
    },
    hasAudioTrack: {
      label: '工程中有至少 1 条音频轨',
      test: function (p) {
        return !!(p && Array.isArray(p.audioTracks) && p.audioTracks.length >= 1);
      }
    }
  };

  // 15 个技能节点（五阶段 × 3）：顺序即推荐学习顺序
  const SKILLS = [
    // ---------------- 词曲 ----------------
    {
      id: 'inspiration_route',
      stage: 'songwriting',
      title: '灵感转译',
      objective: '能把一句话/参考音频转成学习路线，并知道 AI 只给候选、由你确认。',
      prerequisites: [],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['intent-map'], label: '完成课程：把感受翻译成 4 个选择' },
        { id: 'route', type: 'event', event: 'route_generated', min: 1, label: '生成过一条学习路线', action: { view: 'planner', label: '去 AI 路线规划生成路线' } },
        { id: 'listen', type: 'eventAny', events: ['analysis_finished', 'agent_run_completed', 'transcription_generated'], min: 1, label: '用音频分析、调度 Agent 或扒谱获取过学习线索', action: { view: 'planner', label: '去路线规划页分析灵感/音频' } }
      ]
    },
    {
      id: 'melody_motif',
      stage: 'songwriting',
      title: '旋律与动机',
      objective: '能写出 3–4 音动机并重复，或在引导扒谱中确认旋律音。',
      prerequisites: ['inspiration_route'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['motif', 'space-descending'], label: '完成课程：3 个音就能成立 / 留白 + 下行旋律' },
        { id: 'write', type: 'eventAny', events: ['note_added', 'transcription_bar_confirmed'], min: 1, label: '在工程里写/确认过旋律音', action: { view: 'learn', selector: '.project-actions', label: '去 8 小节实验室写旋律' } },
        { id: 'project', type: 'projectCheck', check: 'melodyAtLeast4', label: '工程中有至少 4 个旋律音', action: { view: 'learn', selector: '.project-actions', label: '去钢琴卷帘补足旋律' } }
      ]
    },
    {
      id: 'harmony_skeleton',
      stage: 'songwriting',
      title: '和弦骨架',
      objective: '能选择/修改和弦进行，知道常见进行与借用和弦的作用。',
      prerequisites: ['melody_motif'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['structure'], label: '完成课程：8 小节怎么安排' },
        { id: 'edit', type: 'eventAny', events: ['progression_applied', 'chord_changed'], min: 1, label: '改过和弦或套用过常见进行', action: { view: 'learn', selector: '.project-actions', label: '去编辑旋律与和弦' } }
      ]
    },
    {
      id: 'lyrics_vocal',
      stage: 'songwriting',
      title: '歌词与可唱性',
      objective: '能写歌词句、检查与旋律的对位，并检查音域/换气。',
      prerequisites: ['melody_motif'],
      checks: [
        { id: 'lyrics', type: 'projectCheck', check: 'hasLyrics', label: '工程中至少有 1 句歌词', action: { view: 'learn', selector: '.project-lyrics', label: '去 8 小节实验室写歌词' } },
        { id: 'lyric_check', type: 'event', event: 'lyric_check_run', min: 1, label: '运行过词曲对位检查', action: { view: 'learn', selector: '.project-lyrics', label: '去检查词曲对位' } },
        { id: 'vocal_check', type: 'event', event: 'vocal_check_run', min: 1, label: '运行过人声可唱性检查', action: { view: 'learn', selector: '.project-lyrics', label: '去检查人声可唱性' } }
      ]
    },
    {
      id: 'listening_transcription',
      stage: 'songwriting',
      title: '听辨与引导扒谱',
      objective: '先听原声、写自己的判断，再揭示 AI 候选并逐小节确认/修改/跳过。',
      prerequisites: ['inspiration_route'],
      checks: [
        { id: 'gen', type: 'event', event: 'transcription_generated', min: 1, label: '生成过一次辅助扒谱草稿', action: { view: 'planner', label: '去路线规划页上传/录音并生成草稿' } },
        { id: 'reveal', type: 'event', event: 'transcription_hint_revealed', min: 1, label: '在引导模式中主动揭示过 AI 提示', action: { view: 'planner', label: '去引导扒谱逐小节听辨' } },
        { id: 'confirm', type: 'event', event: 'transcription_bar_confirmed', min: 1, label: '确认/修改/跳过过至少 1 个小节', action: { view: 'planner', label: '去逐小节确认扒谱' } }
      ]
    },
    // ---------------- 编曲 ----------------
    {
      id: 'song_sections',
      stage: 'arrangement',
      title: '乐段与结构',
      objective: '能把 8 小节分成 A/B 乐段，并调整乐段长度/顺序。',
      prerequisites: ['harmony_skeleton'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['structure'], label: '完成课程：8 小节怎么安排' },
        { id: 'edit', type: 'eventAny', events: ['project_section_changed', 'section_duplicated'], min: 1, label: '调整或复制过乐段', action: { view: 'learn', selector: '.project-sections', label: '去 8 小节实验室调整乐段' } }
      ]
    },
    {
      id: 'rhythm_groove',
      stage: 'arrangement',
      title: '节奏与鼓组',
      objective: '能为 8 小节选择鼓组节奏型，并听懂律动与节拍器的关系。',
      prerequisites: ['song_sections'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['motif', 'low-pulse'], label: '完成课程：3 个音就能成立 / 低频与重量' },
        { id: 'drums', type: 'eventAny', events: ['project_drums_changed', 'metronome_toggled'], min: 1, label: '调整过鼓组节奏或使用过节拍器', action: { view: 'learn', selector: '.project-arrange', label: '去调整鼓组节奏' } }
      ]
    },
    {
      id: 'arrangement_layers',
      stage: 'arrangement',
      title: '配器与层次',
      objective: '能切换乐器音色、按乐段开关配器，并添加内置软音源轨。',
      prerequisites: ['song_sections'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['arrangement'], label: '完成课程：什么时候加，什么时候减' },
        { id: 'instruments', type: 'eventAny', events: ['project_instrument_changed', 'section_instruments_changed'], min: 1, label: '调整过乐器音色或乐段配器开关', action: { view: 'learn', selector: '.project-arrange', label: '去调整配器与乐器音色' } },
        { id: 'synth', type: 'projectCheck', check: 'hasSynthTrack', label: '工程中有至少 1 条软音源伴奏轨', action: { view: 'learn', selector: '.project-audio-tracks', label: '去添加内置软音源轨' } }
      ]
    },
    // ---------------- 录音 ----------------
    {
      id: 'audio_capture',
      stage: 'recording',
      title: '录音/导入音频轨',
      objective: '能录制或导入一条音频轨，并保存在本机 IndexedDB。',
      prerequisites: ['arrangement_layers'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['recording'], label: '完成课程：录音基础：录下一条干净的声音' },
        { id: 'capture', type: 'eventAny', events: ['audio_track_recorded', 'audio_track_imported'], min: 1, label: '录制或导入过一条音频轨', action: { view: 'learn', selector: '.project-audio-tracks', label: '去录制或导入音频轨' } },
        { id: 'track', type: 'projectCheck', check: 'hasAudioTrack', label: '工程中有至少 1 条音频轨', action: { view: 'learn', selector: '.project-audio-tracks', label: '去录制/导入音频轨' } }
      ]
    },
    {
      id: 'timeline_edit',
      stage: 'recording',
      title: '时间轴编辑',
      objective: '能拖动播放头/片段定位、裁剪、复制或替换音频轨。',
      prerequisites: ['audio_capture'],
      checks: [
        { id: 'edit', type: 'eventAny', events: ['audio_track_edited', 'audio_track_duplicated', 'audio_track_replaced'], min: 1, label: '编辑/复制/替换过音频轨', action: { view: 'learn', selector: '.project-audio-tracks', label: '去时间轴编辑音频轨' } },
        { id: 'playhead', type: 'event', event: 'timeline_playhead_moved', min: 1, label: '拖动过时间轴播放头竖线定位', action: { view: 'learn', selector: '.project-audio-tracks', label: '去拖动时间轴播放头' } }
      ]
    },
    // ---------------- 混音 ----------------
    {
      id: 'mix_balance',
      stage: 'mixing',
      title: '通道平衡与空间',
      objective: '能调整轨道音量/声像/静音独奏/EQ/压缩/发送，让各声部有位置。',
      prerequisites: ['arrangement_layers'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['mix', 'mixing'], label: '完成课程：让每个声音有自己的位置 / 混音基础：EQ 与压缩' },
        { id: 'mix', type: 'event', event: 'track_mix_changed', min: 1, label: '调整过至少 1 次轨道混音参数', action: { view: 'learn', selector: '.project-mix', label: '去调音台调整轨道参数' } }
      ]
    },
    {
      id: 'mix_diagnosis',
      stage: 'mixing',
      title: '混音诊断与导出',
      objective: '能运行混音诊断并根据提示手动调整，导出混音或分轨。',
      prerequisites: ['mix_balance'],
      checks: [
        { id: 'diag', type: 'event', event: 'mix_diagnosis_run', min: 1, label: '运行过混音诊断', action: { view: 'learn', selector: '.project-mix', label: '去运行混音诊断' } },
        { id: 'export', type: 'eventAny', events: ['project_wav_exported', 'project_stems_exported'], min: 1, label: '导出过混音 WAV 或分轨 WAV', action: { view: 'learn', selector: '.project-mix', label: '去导出混音/分轨 WAV' } }
      ]
    },
    // ---------------- 母带 ----------------
    {
      id: 'mastering_loudness',
      stage: 'mastering',
      title: '母带与响度',
      objective: '能设置母带总线/目标 LUFS/限制器，并理解响度检查的偏差提示。',
      prerequisites: ['mix_diagnosis'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['mastering'], label: '完成课程：母带与参考响度' },
        { id: 'params', type: 'event', event: 'mastering_changed', min: 1, label: '调整过母带参数', action: { view: 'learn', selector: '.project-mastering', label: '去母带面板调整参数' } },
        { id: 'loudness', type: 'event', event: 'loudness_checked', min: 1, label: '运行过响度与母带检查', action: { view: 'learn', selector: '.project-mastering', label: '去检查响度与母带' } }
      ]
    },
    {
      id: 'final_export',
      stage: 'mastering',
      title: '成品导出与 DAW 交接',
      objective: '能导出成品 WAV 与 DAW 交接包（含分轨与工程说明）。',
      prerequisites: ['mastering_loudness'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['daw-project'], label: '完成课程：DAW 工程与交接包' },
        { id: 'wav', type: 'eventAny', events: ['project_final_wav_exported', 'project_wav_exported'], min: 1, label: '导出过成品或混音 WAV', action: { view: 'learn', selector: '.project-mastering', label: '去导出成品 WAV' } },
        { id: 'daw', type: 'event', event: 'daw_package_exported', min: 1, label: '导出过 DAW 交接包（ZIP）', action: { view: 'learn', selector: '.project-mastering', label: '去导出 DAW 交接包' } }
      ]
    },
    {
      id: 'version_review',
      stage: 'mastering',
      title: '版本迭代与复盘',
      objective: '能保存/对比版本并用过程日志复盘自己改了什么。',
      prerequisites: ['inspiration_route'],
      checks: [
        { id: 'lesson', type: 'lessonAny', lessons: ['feedback'], label: '完成课程：改 v2：用反馈再表达一次' },
        { id: 'version', type: 'event', event: 'version_saved', min: 1, label: '保存过至少 1 个工程版本', action: { view: 'learn', selector: '.project-versions', label: '去保存/对比工程版本' } }
      ]
    }
  ];

  // Phase 1：每个技能/课程的“听 → 模仿 → 创作 → 达标”四步学习协议（缺省文案；课程如有 listeningPrompt/steps/successCriteria 会优先使用课程内容）
  const SKILL_PROTOCOLS = {
    inspiration_route: {
      listen: '先听/读一遍自己的灵感描述与平台示例，只抓一个你想表达的核心感受。',
      imitate: '参考一个平台歌曲案例或示例音频，观察它是怎样把感受拆成技法与课程路线的。',
      create: '写下你的灵感文字，选择入口并生成路线候选；也可以上传/录制一段参考音频获得实测线索。',
      accept: '至少生成 1 条学习路线，并用音频分析、引导扒谱或调度 Agent 获取过可解释的学习线索。'
    },
    melody_motif: {
      listen: '听示例片段里的 3 音动机，注意它重复的位置与句尾停顿。',
      imitate: '在钢琴卷帘照着示例写入 3 个音，并在后面小节重复一次。',
      create: '保留其中 2 个音、改 1 个音或改变重复位置，写出属于你的 3–4 音动机。',
      accept: '工程中至少有 4 个旋律音，且能说出你的动机在哪一小节重复。'
    },
    harmony_skeleton: {
      listen: '听示例/CDE 和弦进行，感受稳定和弦与需要解决的紧张和弦。',
      imitate: '在曲式编辑器里套用一次常见进行模板，并逐小节听和弦变化。',
      create: '用和弦下拉框修改至少 1 个和弦或套用模板，保留你想要的进行。',
      accept: '工程里完成过和弦编辑/套用，并能说明为什么留下这个和弦。'
    },
    lyrics_vocal: {
      listen: '听示例旋律的呼吸与句尾，想象一句话应该落在哪个音上。',
      imitate: '在歌词面板写一句短句，并运行词曲对位检查看音节与旋律音数量。',
      create: '写 1–2 句你的歌词，绑定到对应小节并检查人声可唱性。',
      accept: '工程中至少有 1 句歌词，且运行过词曲对位检查与人声可唱性检查。'
    },
    listening_transcription: {
      listen: '循环播放参考乐段的一小节，先数拍、听情绪，不急着看答案。',
      imitate: '在引导模式里先写下自己的和弦/节奏判断，再点击“看 AI 提示”对照。',
      create: '逐小节决定确认、改和弦或跳过；只把你确认的小节采用到工程。',
      accept: '完成过一次生成草稿、主动揭示提示，并至少确认/修改/跳过 1 个小节。'
    },
    song_sections: {
      listen: '听示例片段，注意前 4 小节与后 4 小节在音区、密度上的差别。',
      imitate: '在“乐段与配器”区域查看 A/B 段，把一段复制或调整名称/小节数。',
      create: '为你的 8 小节设计 A/B 两段，并决定每段的配器开关。',
      accept: '工程中发生一次乐段调整或复制，能说明 A/B 段各自的角色。'
    },
    rhythm_groove: {
      listen: '跟着节拍器听示例的律动，注意强拍与弱拍的位置。',
      imitate: '在鼓组下拉中切换不同节奏型，对比 halfTime 与 fourOnFloor 的差别。',
      create: '为你的 8 小节选择鼓组节奏或打开节拍器练习一次稳定拍感。',
      accept: '工程中调整过鼓组节奏或使用过节拍器，能说出变化前后的律动差异。'
    },
    arrangement_layers: {
      listen: '听示例片段，数一数有几层声音，它们分别在什么时候进入。',
      imitate: '在合奏/配器区域切换主旋律/和弦/贝斯音色，并按乐段开关一层配器。',
      create: '添加一条内置软音源伴奏轨（电钢分解/弦乐铺底等）并让它只在需要的乐段出现。',
      accept: '工程中有至少 1 条软音源轨，且调整过乐器音色或乐段配器开关。'
    },
    audio_capture: {
      listen: '先听自己准备录/导入的片段，确认拍号、起止位置和想保留的部分。',
      imitate: '在“录音 / 导入音频轨”区域尝试导入一个平台教学 WAV 或录制一段短音频。',
      create: '录下你自己的哼唱/乐器片段，或导入你有权使用的音频，作为一条音频轨。',
      accept: '工程中至少有一条录音或导入的音频轨，并保存在本机 IndexedDB。'
    },
    timeline_edit: {
      listen: '播放工程时先看竖线播放头与波形，确认声音从第几小节进入。',
      imitate: '在时间轴上拖动播放头，微调音频轨起始小节/格或裁剪起点/时长。',
      create: '复制或替换一条音频轨，再用左/右裁剪手柄整理片段长度与淡入淡出。',
      accept: '对音频轨做过编辑/复制/替换，并拖动过时间轴播放头竖线。'
    },
    mix_balance: {
      listen: '听示例混音，注意主旋律、和弦、贝斯与伴奏谁在前、谁在垫底。',
      imitate: '在调音台把某一轨静音/独奏，再调整它的音量与声像对比前后。',
      create: '为工程至少 2 条轨道设置合理音量/发送，解决一处拥挤或低频掩盖。',
      accept: '至少调整过 1 次轨道混音参数，且能说出你让哪个声音更突出。'
    },
    mix_diagnosis: {
      listen: '运行混音诊断前，先自己听一遍并猜可能的问题（低频太重/峰值/太干）。',
      imitate: '点击“混音诊断”查看指标与提示，选择一个手动候选项试着调整。',
      create: '按诊断方向调整一轨参数，再导出一次混音 WAV 或分轨 WAV 对比。',
      accept: '运行过混音诊断并导出过混音/分轨 WAV。'
    },
    mastering_loudness: {
      listen: '听参考音频的响度与动态，理解“更响”不等于“更好”。',
      imitate: '在母带面板开启母带总线，设置目标 LUFS 与限制器阈值并检查一次。',
      create: '根据响度检查的方向性提示，手动调整总输出增益或混音电平，再复查一次。',
      accept: '调整过母带参数并运行过响度与母带检查。'
    },
    final_export: {
      listen: '导出前先完整听一遍成品，确认开头、结尾与整体音量平衡。',
      imitate: '先导出一次混音 WAV，理解成品 WAV 与普通混音的区别。',
      create: '在母带面板导出成品 WAV，再导出 DAW 交接包（含分轨与说明 JSON）。',
      accept: '导出过成品/混音 WAV，并导出过 DAW 交接包 ZIP。'
    },
    version_review: {
      listen: '回听当前版本，写下你最想改的一个点，而不是泛泛说“不够好”。',
      imitate: '保存一个“版本”快照，在工程里改动一处后再对比两个版本。',
      create: '完成课程“改 v2”或实际保存一次版本，用版本对比确认改动是否有效。',
      accept: '完成反馈课或保存过至少 1 个工程版本，并能说明这次改动带来的变化。'
    }
  };

  const LESSON_PRIMARY_SKILL = {
    'intent-map': 'inspiration_route',
    'space-descending': 'melody_motif',
    'low-pulse': 'rhythm_groove',
    motif: 'melody_motif',
    'lyrics-hook': 'lyrics_vocal',
    'vocal-melody': 'lyrics_vocal',
    arrangement: 'arrangement_layers',
    mix: 'mix_balance',
    structure: 'song_sections',
    feedback: 'version_review',
    finish: 'final_export',
    apology: 'lyrics_vocal',
    fedup: 'rhythm_groove',
    summer: 'song_sections',
    borrowed: 'harmony_skeleton',
    recording: 'audio_capture',
    mixing: 'mix_balance',
    mastering: 'mastering_loudness',
    'daw-project': 'final_export'
  };

  const PROTOCOL_PHASES = [
    { key: 'listen', label: '听', title: '听辨与注意' },
    { key: 'imitate', label: '模仿', title: '跟着示例做' },
    { key: 'create', label: '创作', title: '独立创作 / 改写' },
    { key: 'accept', label: '达标', title: '提交与验收' }
  ];

  function normalizeProtocol(source) {
    const src = source && typeof source === 'object' ? source : {};
    return PROTOCOL_PHASES.map(function (def) {
      return {
        key: def.key,
        label: def.label,
        title: def.title,
        text: String(src[def.key] || '').trim()
      };
    });
  }

  function getSkillProtocol(skillId) {
    const src = SKILL_PROTOCOLS[skillId];
    if (!src) return null;
    const skill = SKILL_MAP[skillId];
    return {
      skillId: skillId,
      skillTitle: skill ? skill.title : skillId,
      phases: normalizeProtocol(src)
    };
  }

  function skillsForLesson(lessonId) {
    const id = String(lessonId || '');
    if (!id) return [];
    const out = [];
    const primary = LESSON_PRIMARY_SKILL[id];
    if (primary && out.indexOf(primary) === -1) out.push(primary);
    SKILLS.forEach(function (skill) {
      const hit = skill.checks.some(function (check) {
        return check.type === 'lessonAny' && Array.isArray(check.lessons) && check.lessons.indexOf(id) !== -1;
      });
      if (hit && out.indexOf(skill.id) === -1) out.push(skill.id);
    });
    return out;
  }

  function buildLessonProtocol(lesson) {
    if (!lesson || typeof lesson !== 'object') return null;
    const id = String(lesson.id || '');
    const primarySkillId = LESSON_PRIMARY_SKILL[id] || skillsForLesson(id)[0] || 'inspiration_route';
    const fallback = SKILL_PROTOCOLS[primarySkillId] || {};
    const steps = Array.isArray(lesson.steps) ? lesson.steps.filter(function (x) { return String(x || '').trim(); }) : [];
    const phases = normalizeProtocol({
      listen: lesson.listeningPrompt || fallback.listen || '',
      imitate: steps[0] || fallback.imitate || '',
      create: steps.length > 1 ? steps.slice(1).join('；') : (steps[0] || fallback.create || ''),
      accept: lesson.successCriteria || fallback.accept || ''
    });
    const relatedSkillIds = skillsForLesson(id);
    if (relatedSkillIds.indexOf(primarySkillId) === -1) relatedSkillIds.unshift(primarySkillId);
    return {
      lessonId: id,
      lessonTitle: lesson.title || id,
      skillId: primarySkillId,
      relatedSkillIds: relatedSkillIds,
      phases: phases
    };
  }

  const SKILL_MAP = {};
  SKILLS.forEach(function (s) { SKILL_MAP[s.id] = s; });

  const EVENT_NAMES = {};
  SKILLS.forEach(function (skill) {
    skill.checks.forEach(function (check) {
      if (check.event) EVENT_NAMES[check.event] = true;
      (check.events || []).forEach(function (e) { EVENT_NAMES[e] = true; });
    });
  });

  function normalizeIdList(list) {
    return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }

  function collectEvidence(state) {
    const safe = state && typeof state === 'object' ? state : {};
    const events = Array.isArray(safe.events) ? safe.events : [];
    const eventCounts = {};
    events.forEach(function (ev) {
      if (ev && typeof ev.name === 'string') {
        eventCounts[ev.name] = (eventCounts[ev.name] || 0) + 1;
      }
    });
    const completedLessons = {};
    normalizeIdList(safe.system && safe.system.completed).forEach(function (id) {
      completedLessons[id] = true;
      if (LESSON_ALIASES[id]) completedLessons[LESSON_ALIASES[id]] = true;
    });
    (Array.isArray(safe.routes) ? safe.routes : []).forEach(function (route) {
      if (!route || !route.progress) return;
      normalizeIdList(route.progress.completed).forEach(function (id) {
        completedLessons[id] = true;
        if (LESSON_ALIASES[id]) completedLessons[LESSON_ALIASES[id]] = true;
      });
    });
    events.forEach(function (ev) {
      if (ev && ev.name === 'lesson_completed' && ev.input && typeof ev.input.lessonId === 'string') {
        completedLessons[ev.input.lessonId] = true;
        if (LESSON_ALIASES[ev.input.lessonId]) completedLessons[LESSON_ALIASES[ev.input.lessonId]] = true;
      }
    });
    const projects = Object.keys(safe.projects && typeof safe.projects === 'object' ? safe.projects : {}).map(function (key) {
      return safe.projects[key];
    }).filter(Boolean);
    return {
      events: events,
      eventCounts: eventCounts,
      completedLessons: completedLessons,
      projects: projects
    };
  }

  function evaluateCheck(check, evidence) {
    if (!check || typeof check !== 'object') return false;
    if (check.type === 'lessonAny') {
      return normalizeIdList(check.lessons).some(function (id) { return !!evidence.completedLessons[id]; });
    }
    if (check.type === 'event') {
      return (evidence.eventCounts[check.event] || 0) >= Math.max(1, Number(check.min) || 1);
    }
    if (check.type === 'eventAny') {
      const min = Math.max(1, Number(check.min) || 1);
      return normalizeIdList(check.events).some(function (name) { return (evidence.eventCounts[name] || 0) >= min; });
    }
    if (check.type === 'projectCheck') {
      const def = PROJECT_CHECKS[check.check];
      if (!def) return false;
      return evidence.projects.some(function (project) {
        try { return def.test(project); } catch (err) { return false; }
      });
    }
    return false;
  }

  function resolveNextAction(skill, evidence, checkStates) {
    if (!skill) return null;
    const incompleteCheck = checkStates.filter(function (c) { return !c.done; })[0];
    const firstLessonUnfinished = (function () {
      for (let i = 0; i < skill.checks.length; i += 1) {
        const check = skill.checks[i];
        if (check.type === 'lessonAny') {
          const missing = normalizeIdList(check.lessons).filter(function (id) { return !evidence.completedLessons[id]; })[0];
          if (missing) return missing;
        }
      }
      return '';
    })();
    let action = incompleteCheck && incompleteCheck.action ? Object.assign({}, incompleteCheck.action) : null;
    if (!action && firstLessonUnfinished) {
      action = { view: 'lesson', lessonId: firstLessonUnfinished, label: '去上对应课程' };
    }
    if (!action && incompleteCheck) {
      action = { view: 'learn', label: incompleteCheck.label };
    }
    if (!action) action = { view: 'learn', label: '已完成本技能，继续下一项' };
    const out = {
      skillId: skill.id,
      skillTitle: skill.title,
      stage: skill.stage,
      label: action.label || ('继续练习：' + skill.title),
      view: action.view || 'learn'
    };
    if (action.lessonId) out.lessonId = action.lessonId;
    else if (firstLessonUnfinished && !action.selector) out.lessonId = firstLessonUnfinished;
    if (action.selector) out.selector = action.selector;
    if (firstLessonUnfinished) out.suggestedLessonId = firstLessonUnfinished;
    return out;
  }

  function buildLearningProfile(state) {
    const evidence = collectEvidence(state);
    const orderedSkills = SKILLS.slice();
    const resultById = {};
    const skills = orderedSkills.map(function (skill) {
      const checkStates = skill.checks.map(function (check) {
        return {
          id: check.id,
          label: check.label,
          type: check.type,
          done: evaluateCheck(check, evidence),
          action: check.action ? Object.assign({}, check.action) : null
        };
      });
      const doneCount = checkStates.filter(function (c) { return c.done; }).length;
      const total = checkStates.length;
      const progress = total ? doneCount / total : 0;
      const prerequisitesMet = skill.prerequisites.every(function (pid) {
        return resultById[pid] && resultById[pid].level === 'mastered';
      });
      let level = 'not_started';
      if (doneCount === total && total > 0) level = 'mastered';
      else if (doneCount > 0) level = 'practicing';
      else if (!prerequisitesMet) level = 'locked';
      const item = {
        id: skill.id,
        stage: skill.stage,
        title: skill.title,
        objective: skill.objective,
        prerequisites: skill.prerequisites.slice(),
        prerequisitesMet: prerequisitesMet,
        checks: checkStates,
        doneCount: doneCount,
        totalChecks: total,
        progress: Math.round(progress * 100),
        level: level,
        levelLabel: LEVELS[level === 'not_started' ? 'notStarted' : (level === 'practicing' ? 'practicing' : (level === 'mastered' ? 'mastered' : 'locked'))].label,
        nextAction: null
      };
      resultById[skill.id] = item;
      return item;
    });
    skills.forEach(function (item) {
      if (item.level !== 'mastered') {
        item.nextAction = resolveNextAction(SKILL_MAP[item.id], evidence, item.checks);
      }
    });
    const stageList = STAGES.map(function (stage) {
      const stageSkills = skills.filter(function (s) { return s.stage === stage.id; });
      const mastered = stageSkills.filter(function (s) { return s.level === 'mastered'; }).length;
      return {
        id: stage.id,
        label: stage.label,
        description: stage.description,
        skills: stageSkills,
        mastered: mastered,
        total: stageSkills.length,
        progress: stageSkills.length ? Math.round((mastered / stageSkills.length) * 100) : 0,
        achieved: stageSkills.length > 0 && mastered === stageSkills.length
      };
    });
    const nextSkill = skills.filter(function (s) {
      return s.level !== 'mastered' && s.prerequisitesMet;
    })[0] || null;
    const nextAction = nextSkill ? resolveNextAction(SKILL_MAP[nextSkill.id], evidence, nextSkill.checks) : null;
    const weakSkills = skills.filter(function (s) {
      return s.level === 'practicing';
    }).sort(function (a, b) {
      return a.progress - b.progress || SKILLS.indexOf(SKILL_MAP[a.id]) - SKILLS.indexOf(SKILL_MAP[b.id]);
    }).slice(0, 3).map(function (s) {
      const action = resolveNextAction(SKILL_MAP[s.id], evidence, s.checks);
      return {
        id: s.id,
        title: s.title,
        stage: s.stage,
        progress: s.progress,
        doneCount: s.doneCount,
        totalChecks: s.totalChecks,
        nextCheck: (s.checks.filter(function (c) { return !c.done; })[0] || {}).label || '',
        action: action
      };
    });
    const masteredCount = skills.filter(function (s) { return s.level === 'mastered'; }).length;
    const practicingCount = skills.filter(function (s) { return s.level === 'practicing'; }).length;
    const lockedCount = skills.filter(function (s) { return s.level === 'locked'; }).length;
    const notStartedCount = skills.length - masteredCount - practicingCount - lockedCount;
    const completedChecks = skills.reduce(function (sum, s) { return sum + s.doneCount; }, 0);
    const totalChecks = skills.reduce(function (sum, s) { return sum + s.totalChecks; }, 0);
    return {
      schemaVersion: 1,
      stages: stageList,
      skills: skills,
      summary: {
        totalSkills: skills.length,
        mastered: masteredCount,
        practicing: practicingCount,
        notStarted: notStartedCount,
        locked: lockedCount,
        completedChecks: completedChecks,
        totalChecks: totalChecks,
        percent: skills.length ? Math.round((masteredCount / skills.length) * 100) : 0,
        checkPercent: totalChecks ? Math.round((completedChecks / totalChecks) * 100) : 0,
        allMastered: masteredCount === skills.length && skills.length > 0
      },
      nextSkill: nextSkill ? { id: nextSkill.id, title: nextSkill.title, stage: nextSkill.stage } : null,
      nextAction: nextAction,
      weakSkills: weakSkills,
      milestones: stageList.map(function (stage) {
        return {
          id: 'stage-' + stage.id,
          label: stage.label + '通关',
          achieved: stage.achieved,
          mastered: stage.mastered,
          total: stage.total
        };
      })
    };
  }

  return {
    LEVELS: LEVELS,
    STAGES: STAGES,
    SKILLS: SKILLS,
    SKILL_PROTOCOLS: SKILL_PROTOCOLS,
    LESSON_PRIMARY_SKILL: LESSON_PRIMARY_SKILL,
    PROTOCOL_PHASES: PROTOCOL_PHASES,
    LESSON_ALIASES: LESSON_ALIASES,
    PROJECT_CHECKS: PROJECT_CHECKS,
    collectEvidence: collectEvidence,
    evaluateCheck: evaluateCheck,
    skillsForLesson: skillsForLesson,
    getSkillProtocol: getSkillProtocol,
    buildLessonProtocol: buildLessonProtocol,
    buildLearningProfile: buildLearningProfile
  };
});
