# 商务配乐曲库与长音轨

视频需要背景音乐时，优先从内置的 **5 首 FreePD CC0 成品曲**里选。程序化采样配乐和 2.54MB 采样库已经移除；工作台现在只负责试听、选曲和生成构建命令。

## 曲库

| id | 曲目 | 作者 | 适合 |
| --- | --- | --- | --- |
| `arpent` | Arpent | Kevin MacLeod | 科技、创新、产品能力、技术路线 |
| `chronos` | Chronos | Alexander Nakarada | 数据流程、信息系统、技术方案 |
| `favorite` | Favorite | Alexander Nakarada | 产品介绍、方案演示、商业提案 |
| `motions` | Motions | Rafael Krux | 品牌故事、商业介绍、结尾升华 |
| `inventing-flight` | Inventing Flight | Bryan Teoh | 科普、探索、研发、从 0 到 1 |

每首在技能包内是 **60 秒、AAC 48kbps、48kHz 双声道**的循环源，单首约 370KB（5 首合计约 1.86MB）。完整原曲是 1:56–2:55，不随包分发。

## 先试听再选曲

双击 [workbench/index.html](../workbench/index.html)：

- 5 首都能单独播放，页面会显示作者、标签和适用场景；
- 勾选本次要用的曲目，填目标时长、拼接方式和交叉淡化；
- 页面生成一条可直接复制的 `node scripts/music.mjs build ...` 命令；
- 页面不在浏览器里生成音频，最终音轨统一由 Node/ffmpeg 生成，保证 HTML 预览、导出和混音使用同一个文件。

## 5 分钟 / 10 分钟长音轨

60 秒源不能直接首尾硬拼。构建时用 **2 秒等功率交叉淡化**把片段接起来，默认按 5 首轮换：

```bash
# 5 分钟；默认轮换全部 5 首
node scripts/music.mjs build output/my-video/assets/bgm.m4a \
  --duration 300 --mode rotate --crossfade 2

# 10 分钟
node scripts/music.mjs build output/my-video/assets/bgm.m4a \
  --duration 600 --mode rotate --crossfade 2
```

- `rotate`：默认。按选中顺序循环轮换，长片能听到不同配器，适合商务/科普讲解；
- `loop`：只用第一首，做同曲交叉淡化循环，气质更统一，但重复感更强；
- 交叉淡化会消掉硬切、爆音和静音缝，但**不会把 60 秒素材变成专门写的 10 分钟配乐**；5/10 分钟仍会有循环感。固定场景、旁白垫底可以接受；如果要求完整的 10 分钟叙事弧，应该另行作曲或使用更长的授权曲目。
- 构建输出是**精确目标时长**的长文件，播放器不需要再循环；5 分钟默认生成 6 段（因为 2 秒交叠会缩短总长），10 分钟 11 段，最后按目标时长裁切并淡出。
- 每段先做响度匹配，输出约 **−18 LUFS**、峰值约 −2 dBFS；有旁白时在混音里再压低 2–5dB。

### 参数

```bash
node scripts/music.mjs list
node scripts/music.mjs build <out.m4a|out.wav> \
  [--duration 300] \
  [--tracks arpent,chronos] \
  [--mode rotate|loop] \
  [--crossfade 2] \
  [--fade 1.5] \
  [--bitrate 128]
```

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--duration` | 60 | 目标秒数，5–7200；5/10 分钟填 300/600 |
| `--tracks` | 全部 5 首 | 逗号分隔；未知 id 直接报错 |
| `--mode` | 多首时 `rotate` | `rotate` 轮换；`loop` 单曲循环 |
| `--crossfade` | 2 | 相邻片段交叠秒数；60 秒以内不使用 |
| `--fade` | 1.5 | 开头/结尾淡入淡出 |
| `--bitrate` | 128k | M4A 码率；源是 48kbps，没必要盲目拉高 |

输出 `.m4a` 时同时写：

- `<out>.bgm.json`：曲目顺序、时长、交叉淡化参数；
- `<out>.credits.txt`：作者、来源和 CC0 声明。

## 接入视频

生成后直接声明即可，不需要再转 WAV：

```js
audio: { src: 'assets/bgm.m4a' }
```

预览和导出都会读这个文件；`export.mjs` 会用 ffmpeg 解成 48kHz WAV 再合成 MP4。有旁白时把 BGM 作为 `role: 'music'` 接入 [音轨、配音与字幕](audio.md) 的混音流程，利用 `ducking` 让人声更清楚。

## 版权

- 曲目来自 FreePD.com，原站声明 **CC0 1.0 Universal Public Domain Dedication**：可商用、可修改、可再分发、无需署名；
- 原站已下线，授权核验：[2024-01-04 原站快照](https://web.archive.org/web/20240104044209/https://freepd.com/)；音频镜像：[Internet Archive freepd](https://archive.org/details/freepd)；
- 具体作者、原曲哈希和修改说明见 [曲库授权文件](../workbench/LICENSES.md)；
- CC0 不要求署名，但建议保留自动生成的 `<out>.credits.txt` 或项目里的授权文件，便于团队审计。

## 检查清单

- [ ] 先听过完整 60 秒循环源，确认情绪匹配
- [ ] 5/10 分钟片用 `rotate` 或 `loop` 生成，没有拿 60 秒文件直接循环
- [ ] 生成文件时长与视频时长匹配，结尾有淡出
- [ ] 有旁白时做了混音压低，句首不被配乐盖住
- [ ] 保留 `<out>.credits.txt` 或 `workbench/LICENSES.md`
