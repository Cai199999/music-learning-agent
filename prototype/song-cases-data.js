/*
 * 真实歌曲 / 编曲案例库（只包含文字拆解与平台映射，不内置原曲音频）
 * 来源：B 站公开讲解视频字幕，整理见 docs/song-cases.md
 */
(function (root) {
  'use strict';

  const SONG_CASES = [
    {
      id: 'sunny-day',
      title: '周杰伦《晴天》',
      source: 'B 站 BV1GF4m1A7fV',
      sourceUrl: 'https://www.bilibili.com/video/BV1GF4m1A7fV',
      expression: '青春、怀念、遗憾',
      inputText: '夏天结束的校园回忆，有点怀念和遗憾',
      intents: ['warm', 'summerEnd'],
      techniques: ['motif', 'stepwise', 'layer', 'lift', 'contrast', 'warm', 'softTimbre'],
      keyPoints: ['G 大调', '前奏 / 主歌 6-4-1-5/7', '副歌 1-6-4-5 + 三级大色彩', '副歌可整体升八度'],
      practiceGoal: '前 4 小节用高音区分解与开放排列，第 5–8 小节把动机提高八度并加一层，结尾回到一级。',
      productionNote: '吉他前奏改钢琴时用开放排列；预副歌 4→5 推动；副歌提高八度并加厚旋律层。'
    },
    {
      id: 'sea-sky',
      title: 'Beyond《海阔天空》',
      source: 'B 站 BV1eu4y147Rc',
      sourceUrl: 'https://www.bilibili.com/video/BV1eu4y147Rc',
      expression: '理想、自由、辽阔、不屈',
      inputText: '在低谷里重新开始，想要辽阔、有力量的希望',
      intents: ['hope'],
      techniques: ['layer', 'contrast', 'lift', 'warm', 'space'],
      keyPoints: ['吉他主导摇滚', '副歌加入弦乐层', '层次反差让副歌更辉煌大气'],
      practiceGoal: '前 4 小节只留旋律 / 和弦骨架，后半叠入第二层或提高音区，体会“逐层加入”的辽阔感。',
      productionNote: '摇滚吉他主线 + 副歌弦乐铺层；先少后多，用层次进入制造抬升。'
    },
    {
      id: 'love-song',
      title: '方大同《Love Song》',
      source: 'B 站 BV1W1TVzyEKW',
      sourceUrl: 'https://www.bilibili.com/video/BV1W1TVzyEKW',
      expression: '温柔、浪漫、暧昧转折',
      inputText: '想温柔地表达喜欢，带一点暧昧的转折',
      intents: ['warm'],
      techniques: ['warm', 'softTimbre', 'stepwise', 'openEnd', 'borrowedChord'],
      keyPoints: ['C 大调', '副歌前 ♭VI → ♭III（Ab → Eb）', '同主音小调借用 / 调式交替'],
      key: 'C major',
      practiceGoal: '在 8 小节工程里把第 7–8 小节和弦改成 C 大调中的 Ab → Eb，保留前 6 小节的常规进行，听“转弯”的效果。',
      productionNote: '借用和弦来自同主音小调（C 小调）；常见还有 iv 小六、♭VII、V7♭9；用一次就够。',
      progressionTemplate: 'borrowed-cmajor'
    },
    {
      id: 'intro-4536251',
      title: '4536251 二段式前奏',
      source: 'B 站 BV1qT421y7v4',
      sourceUrl: 'https://www.bilibili.com/video/BV1qT421y7v4',
      expression: '安静铺垫 → 丰满期待 → 引向主歌',
      inputText: '想写一段安静铺垫、后半丰满的二段式前奏',
      intents: ['generic'],
      techniques: ['contrast', 'layer', 'descending', 'verseRestraint', 'warm', 'softTimbre', 'space'],
      keyPoints: ['4-5-3-6-2-5-1', '二段式反差：前高后低、前轻后满', '弦乐分层与 riser 转场'],
      practiceGoal: '用 4536251 模板做前 4 小节高音区分解，第 5–8 小节音区下降并加厚和弦，保留句尾呼吸。',
      productionNote: '前半分解和弦、高音区、安静；后半柱式与力度加大、弦乐加入；接主歌前加转场。',
      progressionTemplate: '4536251',
      sampleAudio: 'samples/demo-4536251.wav'
    }
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = SONG_CASES;
  if (root) root.SONG_CASES = SONG_CASES;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
