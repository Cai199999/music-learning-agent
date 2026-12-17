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
      objective: '能写出 3–4 音动机并重复，或在扒谱复刻中按听辨写出旋律音。',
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
      title: '听辨与扒谱复刻',
      objective: '先听原声，再用现有音源/音轨自己动手复刻，并与原声对比修正。',
      prerequisites: ['inspiration_route'],
      checks: [
        { id: 'listen', type: 'event', event: 'transcription_practice_played', min: 1, label: '在音轨实验室循环听过原声参考', action: { view: 'learn', selector: '.transcription-practice', label: '去音轨实验室听原声' } },
        { id: 'replicate', type: 'eventAny', events: ['synth_track_added', 'note_added', 'chord_changed', 'progression_applied', 'audio_track_recorded', 'audio_track_imported', 'audio_track_edited'], min: 1, label: '用现有音源/音轨动手复刻过（写旋律/和弦、加软音源、录音或导入音轨）', action: { view: 'learn', selector: '.project-audio-tracks', label: '去音轨实验室用音源复刻' } },
        { id: 'compare', type: 'event', event: 'transcription_practice_compared', min: 1, label: '对比过原声与自己的复刻', action: { view: 'learn', selector: '.transcription-practice', label: '去对比原声与复刻' } }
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
      accept: '至少生成 1 条学习路线，并用音频分析、扒谱复刻或调度 Agent 获取过可解释的学习线索。'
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
      listen: '循环播放原声参考轨，先数拍、听情绪与段落，不急着写。',
      imitate: '在钢琴卷帘/和弦/软音源/录音轨里照着听到的一小段，用现有音源试写或试录出来。',
      create: '按听到的旋律/和弦/节奏逐小节补全自己的复刻，随时切换“只听我的复刻”。',
      accept: '完成一次听原声、用音源复刻，并对比原声与自己的复刻后继续修正。'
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

  // Phase 2：复习队列、薄弱加权与阶段通关测评
  const REVIEW_CONFIG = {
    limit: 3,
    masteredIntervalDays: 3,
    upcomingWindowDays: 7
  };

  const WEAKNESS_CONFIG = {
    practicingBase: 3,
    practicingGap: 2,
    notStartedUnlocked: 1,
    lowConfidenceMax: 2,
    lowConfidencePerBar: 0.5,
    loudnessOffTarget: 1.5,
    failureBoost: 1,
    staleReviewBoost: 1.5
  };

  const REVIEW_RECORD_CONFIG = {
    initialEase: 2.5,
    minEase: 1.3,
    maxEase: 2.8,
    rememberedEaseBoost: 0.1,
    fuzzyEasePenalty: 0.05,
    forgotEasePenalty: 0.2,
    intervalsDays: [1, 3, 7, 14, 30]
  };

  // 随堂测验题库（10 题，五阶段各 2 题；答案与解释集中在配置里）
  const QUIZ_QUESTIONS = [
    {
      id: 'q-song-1',
      stage: 'songwriting',
      skillId: 'melody_motif',
      question: '“3 音动机”最常见的巩固方式是什么？',
      options: ['只写一次不重复', '把同样的 3 个音在后面小节重复', '把每个音都写成和弦', '越复杂越好'],
      answerIndex: 1,
      explanation: '动机靠重复才成立：先写 3 个音，再在后面小节重复一次。'
    },
    {
      id: 'q-song-2',
      stage: 'songwriting',
      skillId: 'listening_transcription',
      question: '在平台里“扒谱复刻”的正确做法是？',
      options: ['先听原声，再用现有音源/音轨自己动手复刻，并和原声对比修正', '从 AI 提供的选项里直接选正确答案并一键采用', '让 AI 自动把整首写进工程', '跳过听辨只看置信度'],
      answerIndex: 0,
      explanation: '扒谱是你先听原声、自己判断，再用旋律/和弦/软音源/音频轨动手复刻；AI 不替你选答案或自动写工程。'
    },
    {
      id: 'q-arr-1',
      stage: 'arrangement',
      skillId: 'song_sections',
      question: '“二段式反差”通常靠什么拉开前后对比？',
      options: ['只换歌词', '用音区与配器/能量形成明显对比', '把速度改到 240 BPM', '删掉所有和弦'],
      answerIndex: 1,
      explanation: '二段式反差通过音区、密度、配器与能量差拉出前后对比。'
    },
    {
      id: 'q-arr-2',
      stage: 'arrangement',
      skillId: 'arrangement_layers',
      question: '编曲中“逐层加入”的主要作用是？',
      options: ['让所有乐器从头到尾一起响', '让情绪有层次地抬升，先少后多', '让低频完全消失', '只保留鼓组'],
      answerIndex: 1,
      explanation: '先少后多、按乐段加入层次，能让副歌或后半段自然抬升。'
    },
    {
      id: 'q-rec-1',
      stage: 'recording',
      skillId: 'audio_capture',
      question: '想录到一条干净的人声/乐器音频，最优先的是？',
      options: ['后期加很大混响掩盖', '选择安静环境并控制麦克风距离', '把音量推到削波', '尽量同时录很多杂音'],
      answerIndex: 1,
      explanation: '干净的录音首先来自安静环境与合适距离，后期不能补救严重底噪和削波。'
    },
    {
      id: 'q-rec-2',
      stage: 'recording',
      skillId: 'timeline_edit',
      question: '时间轴上的播放头竖线主要帮助你在哪方面定位？',
      options: ['只在导出时显示', '在当前小节/拍/格位置定位试听与编辑音频轨', '自动替用户写旋律', '删除所有音频轨'],
      answerIndex: 1,
      explanation: '拖动播放头可以按 1/8 格定位时间，对照波形裁剪/移动音频轨。'
    },
    {
      id: 'q-mix-1',
      stage: 'mixing',
      skillId: 'mix_balance',
      question: '混音起步更适合先做什么？',
      options: ['把所有轨道都推满', '先做减法：让主旋律有位置、低频不打架', '只加失真效果', '把总音量静音'],
      answerIndex: 1,
      explanation: '混音先做减法：把打架的低频收掉，让主旋律/人声让出来，再考虑空间和动态。'
    },
    {
      id: 'q-mix-2',
      stage: 'mixing',
      skillId: 'mix_diagnosis',
      question: '混音诊断给出“低频偏多”的提示后，正确的做法是？',
      options: ['平台会自动替你改好', '按提示方向手动调整某轨参数后再试听/复查', '忽略所有指标', '直接把所有轨道删掉'],
      answerIndex: 1,
      explanation: '诊断只是提示，需要你手动调整并用自己的耳朵确认，平台不会自动改参数。'
    },
    {
      id: 'q-master-1',
      stage: 'mastering',
      skillId: 'mastering_loudness',
      question: '母带里的 LUFS 主要衡量什么？',
      options: ['音符数量', '整体响度水平', '轨道数量', '歌曲调性'],
      answerIndex: 1,
      explanation: 'LUFS 是感知响度单位；成品检查用它对比目标响度，而不是靠峰值或音量推子感觉。'
    },
    {
      id: 'q-master-2',
      stage: 'mastering',
      skillId: 'final_export',
      question: 'DAW 交接包里通常包含哪些内容？',
      options: ['只有一张封面图', 'MIDI + 逐轨分轨 WAV + 工程说明 JSON', '只有原曲 MP3', '只有歌词文本'],
      answerIndex: 1,
      explanation: '交接包用于把平台草稿带到 DAW 继续精修：MIDI、分轨 WAV 与说明 JSON 一起打包。'
    },
    {
      id: 'q-song-3',
      stage: 'songwriting',
      skillId: 'melody_motif',
      question: '在 8 小节里重复一个 3–4 音动机，主要帮助听众什么？',
      options: ['让和声更复杂', '记住这段音乐并感到结构成立', '让低频消失', '自动提高响度'],
      answerIndex: 1,
      explanation: '短动机通过重复变成可记忆的核心；8 小节先做到“能记住”比堆音符更重要。'
    },
    {
      id: 'q-song-4',
      stage: 'songwriting',
      skillId: 'listening_transcription',
      question: '扒谱草稿里标为低置信度的小节，正确做法是？',
      options: ['直接采用不用听', '以原声听辨为准，确认/修改后再采用', '让 AI 自动改工程', '全部删掉'],
      answerIndex: 1,
      explanation: '低置信度表示证据不足：先循环听原声并自己判断，只采用你确认/修改的小节。'
    },
    {
      id: 'q-song-5',
      stage: 'songwriting',
      skillId: 'inspiration_route',
      question: '捕获一句灵感后，平台的第一步应该是什么？',
      options: ['直接生成完整伴奏', '把感受转成技法与学习路线候选，由你确认方向', '自动改你的工程', '上传任意版权歌曲'],
      answerIndex: 1,
      explanation: '平台先做灵感转译：给候选路线与技法，方向仍由你确认。'
    },
    {
      id: 'q-song-6',
      stage: 'songwriting',
      skillId: 'inspiration_route',
      question: '在路线规划页上传或录制参考音频前，必须先做什么？',
      options: ['勾选确认拥有版权或已获合法授权，仅用于学习分析', '把音频公开发布', '关闭浏览器权限', '无需任何确认'],
      answerIndex: 0,
      explanation: '上传/录音前需要 audio_rights 授权确认，未勾选会被阻止并记录 consent_blocked。'
    },
    {
      id: 'q-song-7',
      stage: 'songwriting',
      skillId: 'harmony_skeleton',
      question: '“4-5-3-6-2-5-1”在平台里属于什么？',
      options: ['一种鼓组节奏', '一种常见和弦进行模板', '一种音频压缩格式', '一种歌词押韵方式'],
      answerIndex: 1,
      explanation: '4536251 是平台“套用常见进行”的和弦模板，可替换全曲和弦/贝斯并保留旋律。'
    },
    {
      id: 'q-song-8',
      stage: 'songwriting',
      skillId: 'harmony_skeleton',
      question: 'C 大调里的 Ab → Eb（♭VI → ♭III）通常来自哪里？',
      options: ['C 大调自然音阶内部', '同主音小调（C 小调）的借用和弦', '随机生成的噪声', 'F 大调的音阶'],
      answerIndex: 1,
      explanation: 'Ab 与 Eb 来自同主音小调（C 小调），属于调式交替/借用和弦，用来制造一次“转弯”。'
    },
    {
      id: 'q-song-9',
      stage: 'songwriting',
      skillId: 'lyrics_vocal',
      question: '“词曲对位检查”主要帮助你看什么？',
      options: ['音节数与旋律音数量、句尾落点是否匹配', '自动生成歌词', '提高母带响度', '选择鼓组音色'],
      answerIndex: 0,
      explanation: '对位检查展示每句歌词的音节数、对应旋律音数与句尾位置，提示但不自动改词改旋律。'
    },
    {
      id: 'q-song-10',
      stage: 'songwriting',
      skillId: 'lyrics_vocal',
      question: '“人声可唱性检查”主要关注哪些方面？',
      options: ['音域、大跳与换气点', '文件压缩率', '和弦数量', '母带目标 LUFS'],
      answerIndex: 0,
      explanation: '可唱性检查提示音域是否舒适、是否有大跳与换气问题，并给手动删音留休止的候选项。'
    },
    {
      id: 'q-arr-3',
      stage: 'arrangement',
      skillId: 'song_sections',
      question: '把 8 小节分成 A/B 两个乐段的主要目的是？',
      options: ['让播放速度翻倍', '制造进入/对比/回来的结构感', '让所有轨道静音', '替代录音步骤'],
      answerIndex: 1,
      explanation: 'A/B 乐段帮助同一段 8 小节形成对比与层次，而不是从头到尾一模一样。'
    },
    {
      id: 'q-arr-4',
      stage: 'arrangement',
      skillId: 'arrangement_layers',
      question: '平台里的“软音源轨”主要用来做什么？',
      options: ['跟随和弦进行生成内置伴奏声部', '保存用户上传的音频文件', '自动替用户混音', '替代音频导出'],
      answerIndex: 0,
      explanation: '内置轻量软音源轨（电钢分解/弦乐铺底等）跟随当前和弦进行生成伴奏，可调音色/音型/八度并参与混音。'
    },
    {
      id: 'q-arr-5',
      stage: 'arrangement',
      skillId: 'rhythm_groove',
      question: '3/4 拍与 6/8 拍的主要区别是？',
      options: ['两者完全相同', '3/4 是强-弱-弱三拍；6/8 常按 3+3 分成两大拍', '6/8 没有强拍', '3/4 不能写华尔兹'],
      answerIndex: 1,
      explanation: '3/4 按三拍数（强-弱-弱），6/8 每小节 6 个八分音符常按 3+3 分成两个附点大拍。'
    },
    {
      id: 'q-arr-6',
      stage: 'arrangement',
      skillId: 'rhythm_groove',
      question: '节拍器在练习中最主要的作用是？',
      options: ['代替鼓组音色', '校准拍点、练习稳定节奏', '自动提高音量', '改变调性'],
      answerIndex: 1,
      explanation: '节拍器提供稳定拍点参照，帮助你检查进拍、节奏误差与律动。'
    },
    {
      id: 'q-rec-3',
      stage: 'recording',
      skillId: 'audio_capture',
      question: '在平台里录制/导入的音频轨默认保存在哪里？',
      options: ['本机浏览器 IndexedDB，不上传云端', '公开音乐平台', '项目 Git 仓库', '云端公开网盘'],
      answerIndex: 0,
      explanation: '录音/导入音频 Blob 保存在本地 IndexedDB，工程 JSON 只保存元数据与 blobKey。'
    },
    {
      id: 'q-rec-4',
      stage: 'recording',
      skillId: 'timeline_edit',
      question: '时间轴上拖动竖线播放头的主要用途是？',
      options: ['按小节/拍/格定位试听与编辑位置', '改变工程调性', '自动裁剪所有音频', '删除工程'],
      answerIndex: 0,
      explanation: '播放头可点击/拖动到 1/8 格位置，显示时间与第几小节/拍/格，用于对照编辑音频轨。'
    },
    {
      id: 'q-mix-3',
      stage: 'mixing',
      skillId: 'mix_balance',
      question: '通道条上的压缩器主要作用是？',
      options: ['控制动态范围，让过响与较轻的部分更稳定', '改变歌曲调性', '生成新旋律', '导出 MIDI'],
      answerIndex: 0,
      explanation: '压缩器通过阈值与压缩比控制动态范围，让轨道在混音里更稳定、不忽大忽小。'
    },
    {
      id: 'q-mix-4',
      stage: 'mixing',
      skillId: 'mix_diagnosis',
      question: '平台的“混音诊断”属于什么性质？',
      options: ['专业认证的母带验收报告，会自动改参数', '基于离线渲染特征的启发式教学提示，需要你手动调整', '只能用于录音阶段', '会自动替换你的音色'],
      answerIndex: 1,
      explanation: '混音诊断是启发式教学提示（非专业验收），只给指标与手动候选项，不会自动改参数。'
    },
    {
      id: 'q-master-3',
      stage: 'mastering',
      skillId: 'mastering_loudness',
      question: '母带限制器的阈值与释放参数主要控制什么？',
      options: ['限制峰值上限并控制压缩恢复速度', '决定歌曲调性', '决定歌词押韵', '决定分轨数量'],
      answerIndex: 0,
      explanation: '限制器阈值限制最大峰值，释放时间控制压缩恢复速度，配合目标响度一起使用。'
    },
    {
      id: 'q-master-4',
      stage: 'mastering',
      skillId: 'final_export',
      question: '采用扒谱草稿前自动保留“采用扒谱草稿前”版本的作用是什么？',
      options: ['占用空间没有意义', '保留修改前工程快照，便于版本对比与回退', '自动提升响度', '替代 DAW 交接包'],
      answerIndex: 1,
      explanation: '采用前自动保存版本快照，之后可在版本对比中查看差异并恢复，避免误操作丢失原工程。'
    },
    {
      id: 'q-master-5',
      stage: 'mastering',
      skillId: 'version_review',
      question: '版本对比功能最有价值的地方是？',
      options: ['只显示音符数量', '对比两次保存之间的速度/调性/和弦/混音等差异，并可回退', '自动生成新歌', '替代练习'],
      answerIndex: 1,
      explanation: '版本对比让你看到改了什么、确认改动是否有效，并能在不满意时恢复旧版本。'
    },
    {
      id: 'q-master-6',
      stage: 'mastering',
      skillId: 'version_review',
      question: '个人中心的“过程事件日志”主要用来做什么？',
      options: ['记录操作输入/输出摘要，便于复盘与导出追溯', '保存原始音频文件', '公开发布作品', '提高音频采样率'],
      answerIndex: 0,
      explanation: '事件日志记录操作摘要（seq/时间/视图/上下文/输入输出），可筛选、展开与导出复盘，不含音频二进制。'
    }
  ];

  const QUIZ_MAP = {};
  QUIZ_QUESTIONS.forEach(function (q) { QUIZ_MAP[q.id] = q; });

  // 前测/后测固定独立卷：与随堂测验共用同一套 30 题题库，但答案、交卷状态分开保存，
  // 不参与随堂测验的错题优先/解析展示，供 Phase 5 前后测配对比较。
  const VALIDATION_PAPERS = [
    { id: 'pretest', label: '前测独立卷', description: '开始学习前完成固定 30 题，记录起点概念水平（与随堂测验分开保存）。' },
    { id: 'posttest', label: '后测独立卷', description: '完成 4–6 周学习后完成同一套固定 30 题，用于前后测配对比较。' }
  ];
  const VALIDATION_PAPER_MAP = {};
  VALIDATION_PAPERS.forEach(function (paper) { VALIDATION_PAPER_MAP[paper.id] = paper; });
  const VALIDATION_PAPER_CONFIG = {
    questionCount: QUIZ_QUESTIONS.length,
    requireAllAnswered: true
  };

  const PROJECT_CHECK_PRACTICE_EVENTS = {
    melodyAtLeast4: ['note_added', 'note_removed', 'transcription_bar_confirmed'],
    hasLyrics: ['lyrics_edited', 'lyric_check_run'],
    hasSynthTrack: ['synth_track_added', 'synth_track_edited'],
    hasAudioTrack: ['audio_track_recorded', 'audio_track_imported', 'audio_track_edited']
  };

  const FAILURE_EVENT_SKILLS = {
    loudness_check_failed: 'mastering_loudness',
    mix_diagnosis_failed: 'mix_diagnosis',
    audio_track_record_failed: 'audio_capture',
    audio_model_failed: 'listening_transcription'
  };

  const WORK_STAGES_CONFIG = [
    {
      id: 'draft-8',
      label: '8 小节草稿',
      barsRequired: 8,
      minSections: 1,
      minDurationSec: 0,
      description: '完成 8 小节草稿（旋律/和弦/歌词可继续迭代）'
    },
    {
      id: 'chorus-30s',
      label: '30 秒副歌',
      barsRequired: 16,
      minSections: 3,
      minDurationSec: 20,
      description: '在曲式规划器展开为 16 小节副歌结构（约 30 秒）'
    },
    {
      id: 'full-song',
      label: '3 分钟完整歌曲',
      barsRequired: 56,
      minSections: 5,
      minDurationSec: 120,
      description: '主歌/预副歌/副歌/桥段/尾奏完整曲式（64 小节模板）'
    }
  ];

  const STAGE_ASSESSMENTS = [
    {
      id: 'assessment-songwriting',
      stage: 'songwriting',
      title: '词曲通关：写出一段可唱的 4–8 小节',
      objective: '用灵感路线/听辨线索写出动机、和弦、歌词并完成一次听原声→用音源复刻→对比修正。',
      criteria: [
        { id: 'route', label: '生成过学习路线并获取听辨/分析线索', skillId: 'inspiration_route', checkIds: ['route', 'listen'] },
        { id: 'melody', label: '写出旋律动机，工程中至少有 4 个旋律音', skillId: 'melody_motif', checkIds: ['write', 'project'] },
        { id: 'harmony', label: '选择或修改过和弦骨架', skillId: 'harmony_skeleton', checkIds: ['edit'] },
        { id: 'lyrics', label: '歌词通过词曲对位与人声可唱性检查', skillId: 'lyrics_vocal', checkIds: ['lyrics', 'lyric_check', 'vocal_check'] },
        { id: 'transcribe', label: '完成一次听原声→用音源复刻→对比修正', skillId: 'listening_transcription', checkIds: ['listen', 'replicate', 'compare'] }
      ]
    },
    {
      id: 'assessment-arrangement',
      stage: 'arrangement',
      title: '编曲通关：把 8 小节分成有层次的乐段',
      objective: '安排乐段与鼓组，调整配器并加入至少一条软音源伴奏轨。',
      criteria: [
        { id: 'sections', label: '调整或复制过乐段结构', skillId: 'song_sections', checkIds: ['edit'] },
        { id: 'groove', label: '调整过鼓组节奏或使用过节拍器', skillId: 'rhythm_groove', checkIds: ['drums'] },
        { id: 'layers', label: '调整过音色/乐段配器并添加软音源轨', skillId: 'arrangement_layers', checkIds: ['instruments', 'synth'] }
      ]
    },
    {
      id: 'assessment-recording',
      stage: 'recording',
      title: '录音通关：录/导入并编辑一条音频轨',
      objective: '完成录音基础课程，录制或导入音频轨并在时间轴编辑定位。',
      criteria: [
        { id: 'capture', label: '录制或导入一条音频轨并保存', skillId: 'audio_capture', checkIds: ['lesson', 'capture', 'track'] },
        { id: 'timeline', label: '编辑/复制音频轨并拖动过播放头', skillId: 'timeline_edit', checkIds: ['edit', 'playhead'] }
      ]
    },
    {
      id: 'assessment-mixing',
      stage: 'mixing',
      title: '混音通关：平衡轨道并完成诊断导出',
      objective: '调整至少一轨混音参数，运行混音诊断并导出混音/分轨 WAV。',
      criteria: [
        { id: 'balance', label: '完成混音基础课程并调整过轨道参数', skillId: 'mix_balance', checkIds: ['lesson', 'mix'] },
        { id: 'diagnosis', label: '运行过混音诊断并导出混音/分轨 WAV', skillId: 'mix_diagnosis', checkIds: ['diag', 'export'] }
      ]
    },
    {
      id: 'assessment-mastering',
      stage: 'mastering',
      title: '母带通关：响度达标、导出成品与交接包',
      objective: '设置母带与目标响度并通过响度检查，导出成品 WAV/DAW 交接包并保存版本复盘。',
      criteria: [
        { id: 'mastering', label: '完成母带课程、调整母带参数并通过响度检查', skillId: 'mastering_loudness', checkIds: ['lesson', 'params', 'loudness'] },
        { id: 'export', label: '完成 DAW 课程并导出成品 WAV 与 DAW 交接包', skillId: 'final_export', checkIds: ['lesson', 'wav', 'daw'] },
        { id: 'review', label: '保存过工程版本并完成反馈课', skillId: 'version_review', checkIds: ['lesson', 'version'] }
      ]
    }
  ];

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

  const DAY_MS = 86400000;

  function isoAt(ms) {
    try { return new Date(ms).toISOString(); } catch (err) { return ''; }
  }

  function parseEventTime(ev) {
    if (!ev || !ev.ts) return null;
    const t = Date.parse(ev.ts);
    return isFinite(t) ? t : null;
  }

  function skillEventNames(skill) {
    const names = {};
    skill.checks.forEach(function (check) {
      if (check.event) names[check.event] = true;
      (check.events || []).forEach(function (e) { names[e] = true; });
      if (check.type === 'projectCheck') {
        (PROJECT_CHECK_PRACTICE_EVENTS[check.check] || []).forEach(function (e) { names[e] = true; });
      }
    });
    return names;
  }

  function skillLessonIds(skill) {
    const ids = [];
    skill.checks.forEach(function (check) {
      if (check.type !== 'lessonAny') return;
      normalizeIdList(check.lessons).forEach(function (id) {
        if (ids.indexOf(id) === -1) ids.push(id);
        if (LESSON_ALIASES[id] && ids.indexOf(LESSON_ALIASES[id]) === -1) ids.push(LESSON_ALIASES[id]);
      });
    });
    return ids;
  }

  // 计算每个技能最近一次练习时间（来自事件时间戳；无时间记录时为 null）
  function computeLastPracticeAt(skill, evidence) {
    const hits = [];
    const eventNames = skillEventNames(skill);
    const lessonIds = skillLessonIds(skill);
    const lessonAliasSet = {};
    lessonIds.forEach(function (id) {
      lessonAliasSet[id] = true;
      if (LESSON_ALIASES[id]) lessonAliasSet[LESSON_ALIASES[id]] = true;
    });
    evidence.events.forEach(function (ev) {
      if (!ev || typeof ev.name !== 'string') return;
      const t = parseEventTime(ev);
      if (t === null) return;
      if (eventNames[ev.name]) hits.push(t);
      else if (ev.name === 'lesson_completed' && ev.input && lessonAliasSet[ev.input.lessonId]) hits.push(t);
    });
    return hits.length ? Math.max.apply(null, hits) : null;
  }

  function computeWeaknessScore(skill, evidence, options) {
    const now = options && isFinite(Number(options.now)) ? Number(options.now) : Date.now();
    let score = 0;
    if (skill.level === 'practicing') {
      score += WEAKNESS_CONFIG.practicingBase + (1 - skill.progress / 100) * WEAKNESS_CONFIG.practicingGap;
    } else if (skill.level === 'not_started') {
      score += WEAKNESS_CONFIG.notStartedUnlocked;
    } else if (skill.level === 'mastered') {
      const last = skill.lastPracticedAt;
      const masteredDueDays = REVIEW_CONFIG.masteredIntervalDays * 86400000;
      if (last !== null && now - last >= masteredDueDays) score += WEAKNESS_CONFIG.staleReviewBoost;
    }
    // 最近一次扒谱低置信度 → 提高听辨技能权重
    if (skill.id === 'listening_transcription') {
      for (let i = evidence.events.length - 1; i >= 0; i -= 1) {
        const ev = evidence.events[i];
        if (ev && ev.name === 'transcription_generated' && ev.output && Array.isArray(ev.output.lowConfidenceBars)) {
          const count = ev.output.lowConfidenceBars.length;
          if (count > 0) {
            score += Math.min(WEAKNESS_CONFIG.lowConfidenceMax, count * WEAKNESS_CONFIG.lowConfidencePerBar);
          }
          break;
        }
      }
    }
    // 最近一次响度检查偏离目标 → 提高母带技能权重
    if (skill.id === 'mastering_loudness') {
      for (let i = evidence.events.length - 1; i >= 0; i -= 1) {
        const ev = evidence.events[i];
        if (ev && ev.name === 'loudness_checked') {
          const status = ev.output && ev.output.target ? ev.output.target.status : '';
          if (status && status !== 'ok') score += WEAKNESS_CONFIG.loudnessOffTarget;
          break;
        }
      }
    }
    Object.keys(FAILURE_EVENT_SKILLS).forEach(function (evName) {
      if (FAILURE_EVENT_SKILLS[evName] === skill.id && (evidence.eventCounts[evName] || 0) > 0) {
        score += WEAKNESS_CONFIG.failureBoost;
      }
    });
    return Math.round(score * 100) / 100;
  }

  function buildReviewQueue(skills, evidence, options) {
    const opts = options || {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    const limit = Math.max(1, Math.min(10, Number(opts.limit) || REVIEW_CONFIG.limit));
    const intervalMs = REVIEW_CONFIG.masteredIntervalDays * DAY_MS;
    const upcomingMs = REVIEW_CONFIG.upcomingWindowDays * DAY_MS;
    const records = opts.reviewRecords && typeof opts.reviewRecords === 'object' ? opts.reviewRecords : {};
    const due = [];
    const upcoming = [];
    skills.forEach(function (skill) {
      const record = records[skill.id] && typeof records[skill.id] === 'object' ? records[skill.id] : null;
      if (skill.level !== 'practicing' && skill.level !== 'mastered') return;
      let dueAt;
      let reason;
      if (record && isFinite(Date.parse(record.nextDueAt))) {
        dueAt = Date.parse(record.nextDueAt);
        reason = record.lastOutcome === 'forgot'
          ? '上次复习标记为“还不熟”，按计划再复习'
          : (record.lastOutcome === 'fuzzy' ? '上次复习标记为“有点模糊”，按计划巩固' : '间隔复习计划到期');
      } else if (skill.level === 'practicing') {
        dueAt = now;
        reason = '练习中：还有 ' + (skill.totalChecks - skill.doneCount) + ' 项检查未达标';
      } else {
        const last = skill.lastPracticedAt;
        dueAt = last === null ? now : last + intervalMs;
        reason = last === null ? '已达标但缺少练习时间记录，建议复习' : '已达标但超过 ' + REVIEW_CONFIG.masteredIntervalDays + ' 天未练';
      }
      const entry = {
        skillId: skill.id,
        title: skill.title,
        stage: skill.stage,
        level: skill.level,
        progress: skill.progress,
        reason: reason,
        lastPracticedAt: skill.lastPracticedAt,
        lastReviewedAt: record ? record.lastReviewedAt || null : null,
        intervalDays: record ? record.intervalDays : null,
        reps: record ? record.reps : 0,
        dueAt: dueAt,
        priority: skill.weaknessScore,
        action: skill.nextAction
      };
      if (dueAt <= now) {
        due.push(entry);
      } else if (dueAt <= now + upcomingMs) {
        entry.reason = '将在 ' + isoAt(dueAt).slice(0, 10) + ' 到期复习' + (record && record.lastOutcome ? '（上次：' + record.lastOutcome + '）' : '');
        upcoming.push(entry);
      }
    });
    due.sort(function (a, b) {
      return b.priority - a.priority || a.dueAt - b.dueAt || a.skillId.localeCompare(b.skillId);
    });
    upcoming.sort(function (a, b) { return a.dueAt - b.dueAt || b.priority - a.priority; });
    const dueLimited = due.slice(0, limit);
    return {
      due: dueLimited,
      upcoming: upcoming.slice(0, limit),
      totalDue: due.length,
      totalUpcoming: upcoming.length
    };
  }

  function buildAssessments(skills) {
    const byId = {};
    skills.forEach(function (s) { byId[s.id] = s; });
    return STAGE_ASSESSMENTS.map(function (def) {
      const criteria = def.criteria.map(function (crit) {
        const skill = byId[crit.skillId];
        const missing = [];
        if (!skill) {
          missing.push('技能不存在：' + crit.skillId);
        } else {
          crit.checkIds.forEach(function (checkId) {
            const found = skill.checks.filter(function (c) { return c.id === checkId; })[0];
            if (!found) missing.push(crit.skillId + '.' + checkId + ' 缺失');
            else if (!found.done) missing.push(found.label);
          });
        }
        return {
          id: crit.id,
          label: crit.label,
          done: missing.length === 0,
          skillId: crit.skillId,
          missing: missing
        };
      });
      const doneCount = criteria.filter(function (c) { return c.done; }).length;
      const firstMissing = criteria.filter(function (c) { return !c.done; })[0] || null;
      const missingSkill = firstMissing ? byId[firstMissing.skillId] : null;
      return {
        id: def.id,
        stageId: def.stage,
        title: def.title,
        objective: def.objective,
        passed: criteria.length > 0 && doneCount === criteria.length,
        score: criteria.length ? Math.round((doneCount / criteria.length) * 100) : 0,
        doneCount: doneCount,
        totalCriteria: criteria.length,
        criteria: criteria,
        missing: criteria.reduce(function (list, c) {
          return c.done ? list : list.concat(c.missing);
        }, []).slice(0, 6),
        nextAction: missingSkill ? missingSkill.nextAction : null
      };
    });
  }

  function updateReviewRecord(records, skillId, outcome, options) {
    const safeRecords = records && typeof records === 'object' && !Array.isArray(records) ? records : {};
    const id = String(skillId || '');
    const allowed = ['remembered', 'fuzzy', 'forgot'];
    if (!id || allowed.indexOf(outcome) === -1) {
      return { changed: false, reason: '技能或复习结果无效', before: null, after: null, records: safeRecords };
    }
    const opts = options || {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    const beforeRaw = safeRecords[id] && typeof safeRecords[id] === 'object' ? safeRecords[id] : null;
    const before = beforeRaw ? Object.assign({}, beforeRaw) : null;
    const prevReps = before && isFinite(Number(before.reps)) ? Math.max(0, Math.round(Number(before.reps))) : 0;
    const prevEase = before && isFinite(Number(before.ease)) ? Number(before.ease) : REVIEW_RECORD_CONFIG.initialEase;
    const prevLapses = before && isFinite(Number(before.lapses)) ? Math.max(0, Math.round(Number(before.lapses))) : 0;
    let reps = prevReps;
    let ease = prevEase;
    let intervalDays;
    if (outcome === 'remembered') {
      reps = prevReps + 1;
      ease = Math.min(REVIEW_RECORD_CONFIG.maxEase, ease + REVIEW_RECORD_CONFIG.rememberedEaseBoost);
      const base = REVIEW_RECORD_CONFIG.intervalsDays[Math.min(reps - 1, REVIEW_RECORD_CONFIG.intervalsDays.length - 1)];
      intervalDays = Math.max(1, Math.round(base * (ease / REVIEW_RECORD_CONFIG.initialEase)));
    } else if (outcome === 'fuzzy') {
      reps = Math.max(0, prevReps - 1);
      ease = Math.max(REVIEW_RECORD_CONFIG.minEase, ease - REVIEW_RECORD_CONFIG.fuzzyEasePenalty);
      intervalDays = 1;
    } else {
      reps = 0;
      ease = Math.max(REVIEW_RECORD_CONFIG.minEase, ease - REVIEW_RECORD_CONFIG.forgotEasePenalty);
      intervalDays = 1;
    }
    const nextDueAtMs = now + intervalDays * DAY_MS;
    const after = {
      reps: reps,
      ease: Math.round(ease * 100) / 100,
      intervalDays: intervalDays,
      lastReviewedAt: isoAt(now),
      nextDueAt: isoAt(nextDueAtMs),
      lastOutcome: outcome,
      lapses: prevLapses + (outcome === 'forgot' ? 1 : 0)
    };
    const nextRecords = Object.assign({}, safeRecords);
    nextRecords[id] = after;
    return {
      changed: JSON.stringify(before) !== JSON.stringify(after),
      skillId: id,
      outcome: outcome,
      before: before,
      after: after,
      records: nextRecords
    };
  }

  function buildQuizSet(state, options) {
    const opts = options || {};
    const limit = Math.max(1, Math.min(QUIZ_QUESTIONS.length, Number(opts.limit) || 5));
    const safeState = state && typeof state === 'object' ? state : {};
    const quizResults = safeState.learning && safeState.learning.quizResults && typeof safeState.learning.quizResults === 'object'
      ? safeState.learning.quizResults
      : {};
    const profile = opts.profile || buildLearningProfile(safeState, opts);
    const skillById = {};
    profile.skills.forEach(function (skill) { skillById[skill.id] = skill; });
    const entries = QUIZ_QUESTIONS.map(function (question, index) {
      const result = quizResults[question.id] && typeof quizResults[question.id] === 'object' ? quizResults[question.id] : null;
      const skill = skillById[question.skillId];
      let priority = 0;
      if (result && result.lastCorrect === false) priority += 10;
      if (result && result.lastCorrect === true) priority += 0.1;
      if (!result) priority += 1;
      if (skill) {
        priority += skill.level === 'mastered' ? 0 : (skill.weaknessScore || 0) + 1;
      }
      return { question: question, entry: { priority: priority, index: index, lastResult: result } };
    });
    entries.sort(function (a, b) {
      return b.entry.priority - a.entry.priority || a.entry.index - b.entry.index;
    });
    const picked = [];
    const pickedIds = {};
    // 先保证五个阶段各有一题（按优先级），再补齐剩余
    STAGES.forEach(function (stage) {
      if (picked.length >= limit) return;
      const first = entries.filter(function (e) {
        return e.question.stage === stage.id && !pickedIds[e.question.id];
      })[0];
      if (first) {
        picked.push(first);
        pickedIds[first.question.id] = true;
      }
    });
    entries.forEach(function (e) {
      if (picked.length >= limit || pickedIds[e.question.id]) return;
      picked.push(e);
      pickedIds[e.question.id] = true;
    });
    return picked.slice(0, limit).map(function (e) {
      return {
        id: e.question.id,
        stage: e.question.stage,
        skillId: e.question.skillId,
        question: e.question.question,
        options: e.question.options.slice(),
        lastResult: e.entry.lastResult ? Object.assign({}, e.entry.lastResult) : null
      };
    });
  }

  function gradeQuizAnswer(questionId, answerIndex) {
    const question = QUIZ_MAP[questionId];
    if (!question) return { ok: false, correct: false, error: '未知题目', question: null, explanation: '' };
    const index = Number(answerIndex);
    if (!isFinite(index) || Math.round(index) !== index || index < 0 || index >= question.options.length) {
      return { ok: false, correct: false, error: '选项无效', question: null, explanation: '' };
    }
    const correct = Math.round(index) === question.answerIndex;
    return {
      ok: true,
      correct: correct,
      answerIndex: Math.round(index),
      correctIndex: question.answerIndex,
      question: {
        id: question.id,
        stage: question.stage,
        skillId: question.skillId,
        question: question.question,
        options: question.options.slice()
      },
      explanation: question.explanation
    };
  }

  function recordQuizAnswer(quizResults, questionId, answerIndex, options) {
    const graded = gradeQuizAnswer(questionId, answerIndex);
    const safeResults = quizResults && typeof quizResults === 'object' && !Array.isArray(quizResults) ? quizResults : {};
    if (!graded.ok) {
      return { changed: false, graded: graded, before: null, after: null, results: safeResults };
    }
    const opts = options || {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    const before = safeResults[questionId] && typeof safeResults[questionId] === 'object' ? Object.assign({}, safeResults[questionId]) : null;
    const attempts = before && isFinite(Number(before.attempts)) ? Math.max(0, Math.round(Number(before.attempts))) : 0;
    const wrongCount = before && isFinite(Number(before.wrongCount)) ? Math.max(0, Math.round(Number(before.wrongCount))) : 0;
    const after = {
      attempts: attempts + 1,
      lastAnswerIndex: graded.answerIndex,
      lastCorrect: graded.correct,
      wrongCount: wrongCount + (graded.correct ? 0 : 1),
      lastAnsweredAt: isoAt(now)
    };
    const nextResults = Object.assign({}, safeResults);
    nextResults[questionId] = after;
    return {
      changed: true,
      graded: graded,
      before: before,
      after: after,
      results: nextResults
    };
  }

  function summarizeQuizResults(quizResults) {
    const results = quizResults && typeof quizResults === 'object' ? quizResults : {};
    const ids = Object.keys(results);
    let wrong = 0;
    let answered = 0;
    ids.forEach(function (id) {
      const r = results[id];
      if (!r) return;
      answered += 1;
      if (r.lastCorrect === false) wrong += 1;
    });
    return { answered: answered, wrong: wrong, totalQuestions: QUIZ_QUESTIONS.length };
  }

  function normalizeValidationPaper(raw) {
    const safe = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rawAnswers = safe.answers && typeof safe.answers === 'object' && !Array.isArray(safe.answers) ? safe.answers : {};
    const answers = {};
    Object.keys(rawAnswers).forEach(function (qid) {
      const question = QUIZ_MAP[qid];
      if (!question) return;
      const idx = Number(rawAnswers[qid]);
      if (isFinite(idx) && Math.round(idx) === idx && idx >= 0 && idx < question.options.length) {
        answers[qid] = Math.round(idx);
      }
    });
    return {
      answers: answers,
      startedAt: typeof safe.startedAt === 'string' && safe.startedAt ? safe.startedAt : null,
      submittedAt: typeof safe.submittedAt === 'string' && safe.submittedAt ? safe.submittedAt : null
    };
  }

  function buildValidationPaper(paperId, savedPaper) {
    const def = VALIDATION_PAPER_MAP[paperId];
    if (!def) return null;
    const state = normalizeValidationPaper(savedPaper);
    const answeredCount = Object.keys(state.answers).length;
    return {
      id: def.id,
      label: def.label,
      description: def.description,
      totalQuestions: QUIZ_QUESTIONS.length,
      answeredCount: answeredCount,
      answers: Object.assign({}, state.answers),
      startedAt: state.startedAt,
      submittedAt: state.submittedAt,
      submitted: !!state.submittedAt,
      questions: QUIZ_QUESTIONS.map(function (q) {
        return {
          id: q.id,
          stage: q.stage,
          skillId: q.skillId,
          question: q.question,
          options: q.options.slice()
        };
      })
    };
  }

  function recordValidationPaperAnswer(paperState, questionId, answerIndex, options) {
    const question = QUIZ_MAP[questionId];
    const current = normalizeValidationPaper(paperState);
    if (!question) {
      return { changed: false, error: '未知题目', paper: current, question: null };
    }
    const index = Number(answerIndex);
    if (!isFinite(index) || Math.round(index) !== index || index < 0 || index >= question.options.length) {
      return { changed: false, error: '选项无效', paper: current, question: null };
    }
    if (current.submittedAt) {
      return { changed: false, error: '已交卷，不能再修改答案', paper: current, question: null };
    }
    const rounded = Math.round(index);
    const opts = options || {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    if (current.answers[questionId] === rounded) {
      return {
        changed: false,
        error: '',
        reason: 'same',
        paper: current,
        question: { id: question.id, stage: question.stage, skillId: question.skillId, question: question.question, options: question.options.slice() },
        answerIndex: rounded,
        answeredCount: Object.keys(current.answers).length,
        totalQuestions: QUIZ_QUESTIONS.length
      };
    }
    const nextAnswers = Object.assign({}, current.answers);
    nextAnswers[questionId] = rounded;
    const nextPaper = {
      answers: nextAnswers,
      startedAt: current.startedAt || isoAt(now),
      submittedAt: null
    };
    return {
      changed: true,
      error: '',
      paper: nextPaper,
      question: { id: question.id, stage: question.stage, skillId: question.skillId, question: question.question, options: question.options.slice() },
      answerIndex: rounded,
      answeredCount: Object.keys(nextAnswers).length,
      totalQuestions: QUIZ_QUESTIONS.length
    };
  }

  function scoreValidationPaper(input) {
    const source = input && typeof input === 'object' && input.answers && typeof input.answers === 'object' ? input.answers : input;
    const state = normalizeValidationPaper({ answers: source || {} });
    const byStage = {};
    STAGES.forEach(function (stage) {
      byStage[stage.id] = { total: 0, answered: 0, correct: 0, wrong: 0, accuracyPercent: 0 };
    });
    const bySkill = {};
    SKILLS.forEach(function (skill) {
      bySkill[skill.id] = { total: 0, answered: 0, correct: 0, wrong: 0, accuracyPercent: 0 };
    });
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    QUIZ_QUESTIONS.forEach(function (q) {
      const stageBucket = byStage[q.stage] || (byStage[q.stage] = { total: 0, answered: 0, correct: 0, wrong: 0, accuracyPercent: 0 });
      const skillBucket = bySkill[q.skillId] || (bySkill[q.skillId] = { total: 0, answered: 0, correct: 0, wrong: 0, accuracyPercent: 0 });
      stageBucket.total += 1;
      skillBucket.total += 1;
      if (state.answers[q.id] === undefined) return;
      answered += 1;
      stageBucket.answered += 1;
      skillBucket.answered += 1;
      if (state.answers[q.id] === q.answerIndex) {
        correct += 1;
        stageBucket.correct += 1;
        skillBucket.correct += 1;
      } else {
        wrong += 1;
        stageBucket.wrong += 1;
        skillBucket.wrong += 1;
      }
    });
    Object.keys(byStage).forEach(function (id) {
      const b = byStage[id];
      b.accuracyPercent = b.answered ? Math.round((b.correct / b.answered) * 100) : 0;
    });
    Object.keys(bySkill).forEach(function (id) {
      const b = bySkill[id];
      b.accuracyPercent = b.answered ? Math.round((b.correct / b.answered) * 100) : 0;
    });
    return {
      totalQuestions: QUIZ_QUESTIONS.length,
      answered: answered,
      unanswered: QUIZ_QUESTIONS.length - answered,
      correct: correct,
      wrong: wrong,
      accuracyPercent: answered ? Math.round((correct / answered) * 100) : 0,
      answeredPercent: Math.round((answered / QUIZ_QUESTIONS.length) * 100),
      byStage: byStage,
      bySkill: bySkill
    };
  }

  function submitValidationPaper(paperState, options) {
    const current = normalizeValidationPaper(paperState);
    if (current.submittedAt) {
      return { ok: false, error: '已交卷', paper: current, result: null };
    }
    const score = scoreValidationPaper(current.answers);
    if (VALIDATION_PAPER_CONFIG.requireAllAnswered && score.answered < QUIZ_QUESTIONS.length) {
      return {
        ok: false,
        error: '还有 ' + (QUIZ_QUESTIONS.length - score.answered) + ' 题未作答',
        remaining: QUIZ_QUESTIONS.length - score.answered,
        paper: current,
        result: null
      };
    }
    const opts = options || {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    const nextPaper = {
      answers: Object.assign({}, current.answers),
      startedAt: current.startedAt || isoAt(now),
      submittedAt: isoAt(now)
    };
    return { ok: true, error: '', paper: nextPaper, result: scoreValidationPaper(nextPaper.answers) };
  }

  function summarizeValidationPapers(validationPapers) {
    const raw = validationPapers && typeof validationPapers === 'object' && !Array.isArray(validationPapers) ? validationPapers : {};
    const summaries = {};
    VALIDATION_PAPERS.forEach(function (def) {
      const state = normalizeValidationPaper(raw[def.id]);
      const score = scoreValidationPaper(state.answers);
      const submitted = !!state.submittedAt;
      summaries[def.id] = {
        id: def.id,
        label: def.label,
        totalQuestions: QUIZ_QUESTIONS.length,
        submitted: submitted,
        startedAt: state.startedAt,
        submittedAt: state.submittedAt,
        answered: score.answered,
        unanswered: score.unanswered,
        correct: score.correct,
        wrong: score.wrong,
        accuracyPercent: score.accuracyPercent,
        answeredPercent: score.answeredPercent,
        byStage: score.byStage,
        bySkill: score.bySkill,
        items: []
      };
    });
    const pretest = summaries.pretest;
    const posttest = summaries.posttest;
    const bothSubmitted = pretest.submitted && posttest.submitted;
    if (bothSubmitted) {
      const makeItems = function (paper) {
        const paperState = normalizeValidationPaper(raw[paper.id]);
        return QUIZ_QUESTIONS.map(function (q) {
          const answerIndex = paperState.answers[q.id];
          return {
            questionId: q.id,
            stage: q.stage,
            skillId: q.skillId,
            answerIndex: answerIndex === undefined ? null : answerIndex,
            correct: answerIndex === q.answerIndex
          };
        });
      };
      pretest.items = makeItems(pretest);
      posttest.items = makeItems(posttest);
    }
    const byStageDelta = {};
    STAGES.forEach(function (stage) {
      const pre = pretest.byStage[stage.id] || { accuracyPercent: 0, total: 0 };
      const post = posttest.byStage[stage.id] || { accuracyPercent: 0, total: 0 };
      byStageDelta[stage.id] = {
        pretestAccuracyPercent: pre.accuracyPercent,
        posttestAccuracyPercent: post.accuracyPercent,
        deltaAccuracyPercent: bothSubmitted ? post.accuracyPercent - pre.accuracyPercent : null
      };
    });
    return {
      pretest: pretest,
      posttest: posttest,
      comparison: {
        available: bothSubmitted,
        reason: bothSubmitted ? '' : '需要前测与后测都交卷后才生成前后测比较',
        pretestAccuracyPercent: pretest.submitted ? pretest.accuracyPercent : null,
        posttestAccuracyPercent: posttest.submitted ? posttest.accuracyPercent : null,
        accuracyDeltaPercent: bothSubmitted ? posttest.accuracyPercent - pretest.accuracyPercent : null,
        pretestCorrect: pretest.submitted ? pretest.correct : null,
        posttestCorrect: posttest.submitted ? posttest.correct : null,
        correctDelta: bothSubmitted ? posttest.correct - pretest.correct : null,
        byStage: byStageDelta
      }
    };
  }

  function buildWorkStages(evidence) {
    const projects = evidence.projects.map(function (p) {
      const bars = Math.max(1, Math.round(Number(p && p.bars) || 8));
      const tempo = Math.max(30, Math.min(240, Number(p && p.tempo) || 72));
      const sections = Array.isArray(p && p.sections) ? p.sections.length : 1;
      const melodyCount = p && p.tracks && Array.isArray(p.tracks.melody) ? p.tracks.melody.length : 0;
      return {
        title: p && p.title ? String(p.title).slice(0, 60) : '',
        bars: bars,
        tempo: tempo,
        durationSec: Math.round((bars * 4 * 60 / tempo) * 100) / 100,
        sections: sections,
        melodyCount: melodyCount
      };
    });
    return WORK_STAGES_CONFIG.map(function (stage) {
      const candidates = projects.filter(function (p) {
        return p.bars >= stage.barsRequired && p.sections >= stage.minSections &&
          p.durationSec >= stage.minDurationSec && p.melodyCount >= 4;
      });
      const best = candidates.sort(function (a, b) { return b.bars - a.bars || b.melodyCount - a.melodyCount; })[0] || null;
      const closest = projects.slice().sort(function (a, b) { return b.bars - a.bars || b.melodyCount - a.melodyCount; })[0] || null;
      return {
        id: stage.id,
        label: stage.label,
        description: stage.description,
        barsRequired: stage.barsRequired,
        achieved: candidates.length > 0,
        bestProject: best,
        closestProject: closest,
        action: candidates.length > 0 ? null : {
          view: 'learn',
          selector: '.project-form-planner',
          label: '去 8 小节实验室的曲式规划器'
        }
      };
    });
  }

  function buildLearningProfile(state, options) {
    const opts = options && typeof options === 'object' ? options : {};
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
        lastPracticedAt: null,
        weaknessScore: 0,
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
    skills.forEach(function (item) {
      item.lastPracticedAt = computeLastPracticeAt(SKILL_MAP[item.id], evidence);
      item.weaknessScore = computeWeaknessScore(item, evidence, opts);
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
    }).sort(function (a, b) {
      return b.weaknessScore - a.weaknessScore || SKILLS.indexOf(SKILL_MAP[a.id]) - SKILLS.indexOf(SKILL_MAP[b.id]);
    })[0] || null;
    const nextAction = nextSkill ? resolveNextAction(SKILL_MAP[nextSkill.id], evidence, nextSkill.checks) : null;
    const weakSkills = skills.filter(function (s) {
      return s.level === 'practicing';
    }).sort(function (a, b) {
      return b.weaknessScore - a.weaknessScore || a.progress - b.progress || SKILLS.indexOf(SKILL_MAP[a.id]) - SKILLS.indexOf(SKILL_MAP[b.id]);
    }).slice(0, 3).map(function (s) {
      const action = s.nextAction || resolveNextAction(SKILL_MAP[s.id], evidence, s.checks);
      return {
        id: s.id,
        title: s.title,
        stage: s.stage,
        progress: s.progress,
        priority: s.weaknessScore,
        doneCount: s.doneCount,
        totalChecks: s.totalChecks,
        nextCheck: (s.checks.filter(function (c) { return !c.done; })[0] || {}).label || '',
        action: action
      };
    });
    const reviewRecords = state && state.learning && state.learning.reviewRecords && typeof state.learning.reviewRecords === 'object'
      ? state.learning.reviewRecords : {};
    const reviewQueue = buildReviewQueue(skills, evidence, Object.assign({}, opts, { reviewRecords: reviewRecords }));
    const assessments = buildAssessments(skills);
    const workStages = buildWorkStages(evidence);
    const masteredCount = skills.filter(function (s) { return s.level === 'mastered'; }).length;
    const practicingCount = skills.filter(function (s) { return s.level === 'practicing'; }).length;
    const lockedCount = skills.filter(function (s) { return s.level === 'locked'; }).length;
    const notStartedCount = skills.length - masteredCount - practicingCount - lockedCount;
    const completedChecks = skills.reduce(function (sum, s) { return sum + s.doneCount; }, 0);
    const totalChecks = skills.reduce(function (sum, s) { return sum + s.totalChecks; }, 0);
    const assessmentsPassed = assessments.filter(function (a) { return a.passed; }).length;
    const workStagesAchieved = workStages.filter(function (w) { return w.achieved; }).length;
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
        reviewsDue: reviewQueue.totalDue,
        assessmentsPassed: assessmentsPassed,
        assessmentsTotal: assessments.length,
        workStagesAchieved: workStagesAchieved,
        workStagesTotal: workStages.length,
        allMastered: masteredCount === skills.length && skills.length > 0
      },
      nextSkill: nextSkill ? { id: nextSkill.id, title: nextSkill.title, stage: nextSkill.stage } : null,
      nextAction: nextAction,
      weakSkills: weakSkills,
      reviewQueue: reviewQueue,
      assessments: assessments,
      workStages: workStages,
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

  function countLessonsCompleted(state) {
    const safe = state || {};
    const ids = {};
    normalizeIdList(safe.system && safe.system.completed).forEach(function (id) { ids[id] = true; });
    (Array.isArray(safe.routes) ? safe.routes : []).forEach(function (route) {
      if (!route || !route.progress) return;
      normalizeIdList(route.progress.completed).forEach(function (id) { ids[id] = true; });
    });
    (Array.isArray(safe.events) ? safe.events : []).forEach(function (ev) {
      if (ev && ev.name === 'lesson_completed' && ev.input && typeof ev.input.lessonId === 'string') {
        ids[ev.input.lessonId] = true;
      }
    });
    return Object.keys(ids).length;
  }

  function summarizeQuizByStage(results) {
    const map = results && typeof results === 'object' ? results : {};
    const byStage = {};
    STAGES.forEach(function (stage) {
      byStage[stage.id] = { answered: 0, correct: 0, wrong: 0 };
    });
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    Object.keys(map).forEach(function (qid) {
      const q = QUIZ_MAP[qid];
      const r = map[qid];
      if (!q || !r) return;
      answered += 1;
      const bucket = byStage[q.stage] || (byStage[q.stage] = { answered: 0, correct: 0, wrong: 0 });
      bucket.answered += 1;
      if (r.lastCorrect === true) {
        correct += 1;
        bucket.correct += 1;
      } else {
        wrong += 1;
        bucket.wrong += 1;
      }
    });
    return {
      answered: answered,
      correct: correct,
      wrong: wrong,
      accuracyPercent: answered ? Math.round((correct / answered) * 100) : 0,
      byStage: byStage,
      totalQuestions: QUIZ_QUESTIONS.length
    };
  }

  function buildLearningReport(state, options) {
    const safe = state && typeof state === 'object' ? state : {};
    const opts = options && typeof options === 'object' ? options : {};
    const now = isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    const profile = buildLearningProfile(safe, { now: now });
    const evidence = collectEvidence(safe);
    const events = evidence.events;
    const sessionIds = {};
    let firstEventAt = '';
    let lastEventAt = '';
    let firstMs = null;
    let lastMs = null;
    events.forEach(function (ev) {
      if (!ev || typeof ev !== 'object') return;
      if (ev.sessionId) sessionIds[ev.sessionId] = true;
      const t = parseEventTime(ev);
      if (t !== null) {
        if (firstMs === null || t < firstMs) { firstMs = t; firstEventAt = isoAt(t); }
        if (lastMs === null || t > lastMs) { lastMs = t; lastEventAt = isoAt(t); }
      }
    });
    const eventCounts = Object.assign({}, evidence.eventCounts);
    const learning = safe.learning && typeof safe.learning === 'object' ? safe.learning : {};
    const quizResults = learning.quizResults && typeof learning.quizResults === 'object' ? learning.quizResults : {};
    const validationPapers = learning.validationPapers && typeof learning.validationPapers === 'object' ? learning.validationPapers : {};
    const reviewRecords = learning.reviewRecords && typeof learning.reviewRecords === 'object' ? learning.reviewRecords : {};
    const reviewOutcomes = { remembered: 0, fuzzy: 0, forgot: 0 };
    let lapses = 0;
    Object.keys(reviewRecords).forEach(function (sid) {
      const rec = reviewRecords[sid];
      if (!rec) return;
      if (reviewOutcomes[rec.lastOutcome] !== undefined) reviewOutcomes[rec.lastOutcome] += 1;
      lapses += Math.max(0, Number(rec.lapses) || 0);
    });
    const projects = evidence.projects.map(function (p) {
      const bars = Math.max(1, Math.round(Number(p && p.bars) || 8));
      const tempo = Math.max(30, Math.min(240, Number(p && p.tempo) || 72));
      return {
        id: p && p.id ? p.id : '',
        title: p && p.title ? String(p.title).slice(0, 80) : '',
        bars: bars,
        tempo: tempo,
        durationSec: Math.round((bars * 4 * 60 / tempo) * 100) / 100,
        formId: p && p.formId ? p.formId : null,
        formTitle: p && p.formTitle ? p.formTitle : null,
        sections: Array.isArray(p && p.sections) ? p.sections.length : 1,
        melodyCount: p && p.tracks && Array.isArray(p.tracks.melody) ? p.tracks.melody.length : 0,
        lyricsLines: p && p.lyrics && Array.isArray(p.lyrics.lines) ? p.lyrics.lines.length : 0,
        audioTracks: p && Array.isArray(p.audioTracks) ? p.audioTracks.length : 0,
        synthTracks: p && Array.isArray(p.synthTracks) ? p.synthTracks.length : 0,
        versions: p && Array.isArray(p.versions) ? p.versions.length : 0
      };
    });
    const selectedEventNames = [
      'route_generated', 'lesson_completed', 'transcription_generated', 'transcription_hint_revealed',
      'transcription_bar_confirmed', 'transcription_applied', 'transcription_practice_played', 'transcription_practice_compared', 'agent_run_completed',
      'project_form_applied', 'note_added', 'lyrics_edited', 'lyric_check_run', 'vocal_check_run',
      'audio_track_recorded', 'audio_track_imported', 'audio_track_edited', 'synth_track_added',
      'track_mix_changed', 'mix_diagnosis_run', 'mastering_changed', 'loudness_checked',
      'project_wav_exported', 'project_final_wav_exported', 'daw_package_exported',
      'learning_stage_assessed', 'learning_review_rated', 'learning_quiz_answered',
      'learning_validation_answered', 'learning_validation_submitted',
      'learning_next_action_opened', 'user_data_exported'
    ];
    const activity = {};
    selectedEventNames.forEach(function (name) { activity[name] = eventCounts[name] || 0; });
    return {
      schemaVersion: 2,
      generatedAt: isoAt(now),
      participantId: safe.participantId || null,
      overview: {
        sessions: Object.keys(sessionIds).length,
        eventCount: events.length,
        firstEventAt: firstEventAt,
        lastEventAt: lastEventAt,
        lessonsCompleted: countLessonsCompleted(safe),
        routes: Array.isArray(safe.routes) ? safe.routes.length : 0,
        projects: projects.length
      },
      mastery: {
        totalSkills: profile.summary.totalSkills,
        mastered: profile.summary.mastered,
        practicing: profile.summary.practicing,
        locked: profile.summary.locked,
        notStarted: profile.summary.notStarted,
        percent: profile.summary.percent,
        completedChecks: profile.summary.completedChecks,
        totalChecks: profile.summary.totalChecks,
        checkPercent: profile.summary.checkPercent,
        allMastered: profile.summary.allMastered,
        stages: profile.stages.map(function (st) {
          return { id: st.id, label: st.label, mastered: st.mastered, total: st.total, progress: st.progress, achieved: st.achieved };
        }),
        nextAction: profile.nextAction,
        weakSkills: profile.weakSkills.map(function (w) {
          return { id: w.id, title: w.title, stage: w.stage, progress: w.progress, priority: w.priority, nextCheck: w.nextCheck };
        })
      },
      assessments: {
        passed: profile.summary.assessmentsPassed,
        total: profile.summary.assessmentsTotal,
        items: profile.assessments.map(function (a) {
          return { id: a.id, stageId: a.stageId, title: a.title, passed: a.passed, score: a.score, missing: a.missing.slice() };
        })
      },
      workStages: profile.workStages.map(function (w) {
        return { id: w.id, label: w.label, achieved: w.achieved, bestProject: w.bestProject };
      }),
      quiz: summarizeQuizByStage(quizResults),
      validation: summarizeValidationPapers(validationPapers),
      review: {
        due: profile.reviewQueue.totalDue,
        upcoming: profile.reviewQueue.totalUpcoming,
        records: Object.keys(reviewRecords).length,
        outcomes: reviewOutcomes,
        lapses: lapses
      },
      projects: projects,
      activity: activity,
      evidenceNotes: [
        '报告由本地学习状态、工程快照与事件日志实时推导；不上传音频二进制或原始歌词。',
        '掌握度/里程碑基于真实操作证据（课程完成、工程字段、过程事件），不是自评分数。',
        '用于真实用户研究时，请结合前测/后测与作品人工评分一起分析，不与单次指标直接等同。',
        '前测/后测为固定 30 题独立卷，与随堂测验分开记录；逐题结果在后测交卷后进入报告，避免提前泄露答案。'
      ]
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
    REVIEW_CONFIG: REVIEW_CONFIG,
    REVIEW_RECORD_CONFIG: REVIEW_RECORD_CONFIG,
    WEAKNESS_CONFIG: WEAKNESS_CONFIG,
    STAGE_ASSESSMENTS: STAGE_ASSESSMENTS,
    WORK_STAGES_CONFIG: WORK_STAGES_CONFIG,
    QUIZ_QUESTIONS: QUIZ_QUESTIONS,
    VALIDATION_PAPERS: VALIDATION_PAPERS,
    VALIDATION_PAPER_CONFIG: VALIDATION_PAPER_CONFIG,
    collectEvidence: collectEvidence,
    evaluateCheck: evaluateCheck,
    skillsForLesson: skillsForLesson,
    getSkillProtocol: getSkillProtocol,
    buildLessonProtocol: buildLessonProtocol,
    computeLastPracticeAt: computeLastPracticeAt,
    computeWeaknessScore: computeWeaknessScore,
    updateReviewRecord: updateReviewRecord,
    buildReviewQueue: buildReviewQueue,
    buildQuizSet: buildQuizSet,
    gradeQuizAnswer: gradeQuizAnswer,
    recordQuizAnswer: recordQuizAnswer,
    summarizeQuizResults: summarizeQuizResults,
    buildValidationPaper: buildValidationPaper,
    recordValidationPaperAnswer: recordValidationPaperAnswer,
    scoreValidationPaper: scoreValidationPaper,
    submitValidationPaper: submitValidationPaper,
    summarizeValidationPapers: summarizeValidationPapers,
    buildAssessments: buildAssessments,
    buildWorkStages: buildWorkStages,
    buildLearningReport: buildLearningReport,
    buildLearningProfile: buildLearningProfile
  };
});
