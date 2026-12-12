/* 商务配乐曲库：60 秒循环源。浏览器双击工作台和 Node 命令行共用这份元数据。 */
(function (global) {
  // 从随包片段的频谱起音估算视觉拍点。beatOffset 是当前 60 秒源内的秒数。
  global.BGM_TRACKS = [
    {
      id: 'arpent',
      title: 'Arpent',
      author: 'Kevin MacLeod',
      file: 'arpent.m4a',
      duration: 60,
      category: 'Electronic',
      bpm: 120, beatOffset: 0.023,
      sourceStart: 10,
      gainDb: -4.1,
      tags: ['科技', '创新', '产品', '技术路线'],
      description: '明亮、上扬的科技感合成器，适合技术能力、产品路线、研发进展。'
    },
    {
      id: 'chronos',
      title: 'Chronos',
      author: 'Alexander Nakarada',
      file: 'chronos.m4a',
      bpm: 120, beatOffset: 0.26,
      duration: 60,
      category: 'Electronic',
      sourceStart: 5,
      gainDb: -8.7,
      tags: ['数据', '信息系统', '流程', '技术方案'],
      description: '有推进感的电子节奏，适合数据流程、信息系统、技术方案和业务架构。'
    },
    {
      id: 'favorite',
      title: 'Favorite',
      author: 'Alexander Nakarada',
      file: 'favorite.m4a',
      bpm: 120, beatOffset: 0.129,
      duration: 60,
      category: 'Electronic',
      sourceStart: 31,
      gainDb: -4.0,
      tags: ['产品', '方案', '商业提案', '钢琴'],
      description: '温暖钢琴加稳定节拍，适合产品介绍、方案演示和商业提案。'
    },
    {
      id: 'motions',
      title: 'Motions',
      author: 'Rafael Krux',
      file: 'motions.m4a',
      bpm: 120, beatOffset: 0.275,
      duration: 60,
      category: 'Upbeat',
      sourceStart: 9,
      gainDb: -3.0,
      tags: ['品牌', '商业介绍', '温暖', '收尾'],
      description: '温暖电影感钢琴与弦乐，适合品牌故事、商业介绍、用户案例和结尾升华。'
    },
    {
      id: 'inventing-flight',
      title: 'Inventing Flight',
      author: 'Bryan Teoh',
      file: 'inventing-flight.m4a',
      bpm: 72.6, beatOffset: 0.246,
      duration: 60,
      category: 'Upbeat',
      sourceStart: 28,
      gainDb: -8.7,
      tags: ['科普', '探索', '研发', '从 0 到 1'],
      description: '有发现和探索气质，适合科普讲解、研发历程和“从 0 到 1”的故事。'
    }
  ].map(track => ({
    ...track,
    license: 'CC0-1.0',
    source: 'https://web.archive.org/web/20240104044209/https://freepd.com/' +
      (track.category === 'Electronic' ? 'electronic.php' : 'upbeat.php')
  }));
})(typeof window !== 'undefined' ? window : globalThis);
