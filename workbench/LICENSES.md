# 商务配乐曲库授权与来源

曲目来自 **FreePD**（freepd.com，已下线）。原站明确声明：

> This music is all licensed CC0 1.0 Universal Public Domain Dedication.

存档核验：<https://web.archive.org/web/20240104044209/https://freepd.com/>
音频镜像：<https://archive.org/details/freepd>

CC0 1.0 允许商用、修改、再分发，不要求署名，也不要求支付版税。下表署名仅用于溯源。

| 曲目 | 作者 | 原站分类 | 原曲时长 | 原曲文件 | SHA-256（原曲） |
| --- | --- | --- | --- | --- | --- |
| Arpent | Kevin MacLeod | Electronic | 2:42 | electronic/Arpent.mp3 | ef06d8b524c196a31954dfb1f3261e7d37459e43f4afd9df31ee2965c6094a56 |
| Chronos | Alexander Nakarada | Electronic | 2:09 | electronic/Chronos.mp3 | ba90826638bc43f8449a7417c6b64e5329891dd5414c980f78b32cbe10276ddd |
| Favorite | Alexander Nakarada | Electronic | 2:55 | electronic/Favorite.mp3 | d5b2badc7156c4227aad28876d6bf4855886e6325ac255277073d6395eaf6381 |
| Motions | Rafael Krux | Upbeat | 1:56 | upbeat/Motions.mp3 | af6380fde14f41dc4762a0a69c558bfd03a8a88c10cb5c8f578a6d0bcb4750be |
| Inventing Flight | Bryan Teoh | Upbeat | 2:24 | upbeat/Inventing Flight.mp3 | 916e736efa3caed4ea8534e727670dbac41af0fb44f00fa667aebaab9b2b6407 |

## 修改说明

技能包内只包含对应原曲的 **60 秒片段**，起点分别为：Arpent 0:10、Chronos 0:05、Favorite 0:31、Motions 0:09、Inventing Flight 0:28。片段首尾各做 20ms 防爆音淡变，并转为 AAC-LC 48kbps（约束码率）、48kHz 双声道。修改由本地 ffmpeg 完成，属于 CC0 允许的修改和再分发。

长视频由 `scripts/music.mjs build` 在项目目录里生成：默认把选中的 60 秒片段按 2 秒等功率交叉淡化轮换，输出长度为视频所需时长；单曲模式则对同一片段做交叉淡化循环。技能包不含成品长音轨。
