/*
 * 文本意图规则分类评估集（Phase 2.2 起步）
 * 每条：{ id, text, expected }，expected 为期望的首选 INTENTS key。
 * 覆盖平台 7 类意图 + generic；既包含直接命中关键词的句子，也包含口语化/换词表达，
 * 用于暴露当前规则分类器的缺口（不是标准语料，不代表真实用户分布）。
 */
'use strict';

module.exports = [
  // lonely（6）
  { id: 'L1', text: '最近很空，一个人待着，有点孤独，也很安静。', expected: 'lonely' },
  { id: 'L2', text: '夜里房间只剩我一个人，窗外很冷。', expected: 'lonely' },
  { id: 'L3', text: '觉得没人懂我，心里空落落的。', expected: 'lonely' },
  { id: 'L4', text: '周末一个人在家，什么都不想做。', expected: 'lonely' },
  { id: 'L5', text: '有点失落，想安静地待一会儿。', expected: 'lonely' },
  { id: 'L6', text: '搬家后到了陌生的城市，晚上很孤单。', expected: 'lonely' },

  // hope（6）
  { id: 'H1', text: '希望一切慢慢好起来，重新开始。', expected: 'hope' },
  { id: 'H2', text: '像清晨的光照进来，想松开一点。', expected: 'hope' },
  { id: 'H3', text: '想写一首明亮的歌，让人呼吸顺畅。', expected: 'hope' },
  { id: 'H4', text: '熬过这段之后，我觉得释然了。', expected: 'hope' },
  { id: 'H5', text: '春天来了，想重新出发。', expected: 'hope' },
  { id: 'H6', text: '虽然很难，但我还抱着一点期待。', expected: 'hope' },

  // tension（6）
  { id: 'T1', text: '心跳很快，我很紧张，怕来不及。', expected: 'tension' },
  { id: 'T2', text: '有人在身后追，我不安地等。', expected: 'tension' },
  { id: 'T3', text: '压力很大，像压着一块石头。', expected: 'tension' },
  { id: 'T4', text: '明天要考试，心里七上八下。', expected: 'tension' },
  { id: 'T5', text: '我在等一个结果，越等越怕。', expected: 'tension' },
  { id: 'T6', text: '时间快到了，很慌。', expected: 'tension' },

  // warm（6）
  { id: 'W1', text: '想写给旧照片里的那个人，很温柔。', expected: 'warm' },
  { id: 'W2', text: '想起小时候的院子，有点怀念。', expected: 'warm' },
  { id: 'W3', text: '冬天里一杯热茶，暖暖的。', expected: 'warm' },
  { id: 'W4', text: '想念外婆做的饭。', expected: 'warm' },
  { id: 'W5', text: '想对旧朋友说一句，谢谢你还在。', expected: 'warm' },
  { id: 'W6', text: '很柔软的夜晚，想轻轻说晚安。', expected: 'warm' },

  // apology（6）
  { id: 'A1', text: '我想对一个人说对不起，但不想太直接。', expected: 'apology' },
  { id: 'A2', text: '那句抱歉一直没说出口。', expected: 'apology' },
  { id: 'A3', text: '我知道是我错了，想请求原谅。', expected: 'apology' },
  { id: 'A4', text: '愧疚了很久，想道歉。', expected: 'apology' },
  { id: 'A5', text: '当时太冲动，伤了你的心。', expected: 'apology' },
  { id: 'A6', text: '对不起，那天我不该那样说。', expected: 'apology' },

  // fedup（6）
  { id: 'F1', text: '我受够了，真的受够了。', expected: 'fedup' },
  { id: 'F2', text: '每天都很烦，快爆炸了。', expected: 'fedup' },
  { id: 'F3', text: '忍不了了，气得想摔东西。', expected: 'fedup' },
  { id: 'F4', text: '这种事真的让人很生气。', expected: 'fedup' },
  { id: 'F5', text: '我快被逼疯了，够了。', expected: 'fedup' },
  { id: 'F6', text: '再这样下去我要炸了。', expected: 'fedup' },

  // summerEnd（6）
  { id: 'S1', text: '夏天结束的那天，我们在车站告别。', expected: 'summerEnd' },
  { id: 'S2', text: '毕业了，有点舍不得。', expected: 'summerEnd' },
  { id: 'S3', text: '最后一天，想把这段时光收好。', expected: 'summerEnd' },
  { id: 'S4', text: '那天在车站告别，我有点舍不得。', expected: 'summerEnd' },
  { id: 'S5', text: '毕业那天大家都走了，夏天也结束了。', expected: 'summerEnd' },
  { id: 'S6', text: '想起最后一天的教室，还是舍不得。', expected: 'summerEnd' },

  // generic（4）：没有明确情绪关键词 / 只有风格或场景
  { id: 'G1', text: '想写一首下雨天的歌。', expected: 'generic' },
  { id: 'G2', text: '我在雨里走了很久。', expected: 'generic' },
  { id: 'G3', text: '想做一点轻快的电子音乐。', expected: 'generic' },
  { id: 'G4', text: '先随便试试这个工具。', expected: 'generic' }
];
