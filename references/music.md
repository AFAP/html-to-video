# 商务配乐曲库与长音轨

视频需要背景音乐时，优先从内置的 **5 首 FreePD CC0 成品曲**里选。每首只保存一份 60 秒源，按镜头从不同起点截取，交叉淡化衔接。预览脚本会将使用到的每首曲目嵌入一次。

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
- 选“分段重组”后点“换一个组合”，在列表里试听各段起点。编号相同、输入相同就能复现曲序和截取位置。这里试听单段，实际转场和音量以完整项目为准；
- 输出名用 `.js` 生成 `preview` 命令，用 `.m4a` 或 `.wav` 生成 `build` 命令；
- 本机已有 FFmpeg 时可生成独立音轨。没有 FFmpeg 时用同一套选曲参数生成浏览器配乐脚本。

## 没有 FFmpeg 时交付可试听的 HTML

直接使用随技能包提供的片段，下面命令只依赖 Node，无需下载音频或可执行文件：

```bash
node scripts/music.mjs preview output/my-video/assets/bgm.js --duration 600 --mode rotate --crossfade 2 --fade 2
```

1. 在 `index.html` 的 `project.js` 之前加 `<script src="assets/bgm.js"></script>`，在 `VIDEO_PROJECT` 里声明 `audio: window.VIDEO_BGM_AUDIO`。把 `bgm.js`、`bgm.preview.bgm.json` 和 `bgm.preview.credits.txt` 都放进项目交付。无需 HTTP 服务或读取 `file://` JSON。
2. 双击 `index.html` 并点播放。浏览器首次解码内置 AAC 片段，生成同样时长的 24 kHz 双声道 WAV 音轨供播放和拖动，按指定顺序做等功率交叉淡化和片尾淡出。导出也可以读取这条程序化音轨。单条旁白可随预览脚本嵌入，多轨素材另见[混音流程](audio.md)。
3. `.bgm.json` 中 `audioType: "browser"` 表示音轨由浏览器生成。用 `segments` 中实际曲目和时间范围对照用户指定的章节；明示轮换顺序、交叠、结尾淡出参数，保留 `.credits.txt`。交付时写“浏览器配乐已接入”，如果未实测则注明“待试听”。脚本尚未接入、素材缺失或解码失败时标明“待配乐”或“无声预览”，不要引用不存在的 `bgm.m4a`，拟用曲目与实际随附的署名文件分开注明。

若用户明确要求独立 M4A/WAV 文件，浏览器试听可先交付，独立文件留待相应环境可用时生成。

## 短片重组和旁白避让

下面的 20 秒示例使用两首曲目的不同选段。只想听配乐时，去掉从 `--voice` 开始的参数。

```bash
node scripts/music.mjs preview output/my-video/assets/score.js --duration 20 --tracks arpent,chronos --mode remix --seed 12 --crossfade 1 --fade 1.5 --music-gain 0.8 --voice output/voice.wav --voice-start 2 --voice-gain 1 --duck 0.25
```

- `--mode remix` 按组合编号选曲、按参考拍点选取切入位置，优先避免相邻重复。适合短片或长片中有意改变配器的段落。保留编号和方案以便复现。
- `--voice` 仅用于 `preview`。将本地旁白嵌入脚本，确认用户允许随片分发。选用目标浏览器支持的格式，例如 WAV、MP3 或 M4A。旁白授权与曲库分开记录。默认从零秒进入，超出片长会被截断，先核对最后一句。
- `--duck` 表示旁白响起后音乐保留的比例，默认 0.25，设 1 关闭避让。程序根据音量判断，约 6 ms 压低，短暂停顿保持 100 ms，再平滑恢复。只压低配乐。
- 播放器的“音量”面板可分别试听配乐和旁白，松开滑块后按原时间继续。滑块、静音和倍速不写回项目。若要保留，按试听百分比除以 100 设置 `--music-gain` / `--voice-gain`（范围 0–2），生成新文件名并更新 HTML 引用，再确认该版本。导出读取项目中的默认设置。

## 按章选曲与踩点

将简报的章节写成 `chapters.json`。例如让 20 秒短片从第 8 秒换曲，第 14 秒回到第一首的另一段。

```json
[
  {"at":0,"title":"开场","id":"arpent","offset":4},
  {"at":8,"title":"演示","id":"chronos","offset":16,"gainDb":-2},
  {"at":14,"title":"收束","id":"arpent","offset":32}
]
```

```bash
node scripts/music.mjs preview output/my-video/assets/cues.js --duration 20 --chapters chapters.json --crossfade 1 --fade 1.5
```

`build` 也接受同一份章节。不要同时传 `--tracks`、`--mode`、`--seed`。首章从 0 开始，`at` 严格递增，章节长度至少覆盖交叉淡化。新曲从 `at` 开始淡入，上一首在随后的交叠时间内淡出。长章节自动分段衔接。`offset` 是相对 60 秒片段的起点，需留足两次交叠。可用 `gainDb` 调节单段增益。

生成的脚本提供 `VIDEO_BGM_AUDIO.plan`。在 `render(t, ctx)` 用 `ctx.beatAt(t)?.pulse ?? 0` 驱动光晕或转场。5 首曲目的参考 BPM 和拍点起始秒由本地音频起音估算，弱拍或自由速度段需试听校正。章节可用 `bpm` 和 `beatOffset` 覆盖，后者相对曲库原片段，不相对剪辑起点。切点后按新曲计算，不对原曲变速。独立音频用 `VIDEO_PROJECT.beatGrid` 提供统一节拍或同样的方案对象。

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
  [--mode rotate|loop|remix] \
  [--crossfade 2] \
  [--fade 1.5] \
  [--bitrate 128]
```

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--duration` | 60 | 目标秒数，5–7200；5/10 分钟填 300/600 |
| `--tracks` | 全部 5 首 | 逗号分隔；未知 id 直接报错 |
| `--mode` | 多首时 `rotate` | `rotate` 轮换、`loop` 单曲循环、`remix` 分段重组 |
| `--seed` | 1 | 重组编号，0 至 4294967295 的整数 |
| `--crossfade` | 2 | 相邻片段交叠 0.5–10 秒。单段时不发生交叠 |
| `--fade` | 1.5 | 开头/结尾淡入淡出 |
| `--bitrate` | 128k | M4A 码率；源是 48kbps，没必要盲目拉高 |

两种方式都记录实际曲序和出处。独立音轨使用原文件名，浏览器预览另加 `.preview`，允许同目录保留两套记录。

- `<out>.bgm.json`：音轨类型、曲目顺序和时间范围、时长与淡化参数；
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

- [ ] 试听所选的典型片段和交叠点，确认情绪匹配。受限环境写明待试听
- [ ] 5/10 分钟片按所选方式衔接，避免硬切和静音缝
- [ ] 生成文件时长与视频时长匹配，结尾有淡出
- [ ] 有旁白时做了混音压低，句首不被配乐盖住
- [ ] 保留 `<out>.credits.txt` 或 `workbench/LICENSES.md`
