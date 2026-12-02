# 原创配乐与工作台

视频需要背景音乐、又不想用有版权风险的曲库时，用内置引擎生成一条原创配乐。它按"一个动机 + 分段配器"合成，先生成、试听，确认后再接入画面。

## 什么时候配乐

- 用户要求"配乐 / 背景音乐 / BGM"，或画面节奏需要音乐托底；
- 有旁白时，配乐要留出中频、不能盖住人声；
- 已有音乐素材时不必生成，直接按 [音轨、配音与字幕](audio.md) 混音。

## 三种方向

| 预设 | 适合 | BPM | 声音 |
| --- | --- | --- | --- |
| `cinema` 叙事电影 | 片头、品牌片、叙事 | 88 | 钢琴 + 弦乐铺底 + 轻鼓，空间大 |
| `warm` 温暖讲述 | 极简商务、口播 | 96 | 钢琴分解和弦 + 轻低音 + 边鼓 |
| `pulse` 精密电子 | 科技发布、信息推进 | 116 | 短音型 + 分层鼓组 + 切分低音 |

## 内置动机

六条类型化动机，都是原创写法，可直接选，也可以在“自定义音级”里改：

| id | 名称 | 适合 | 音级 | 写法 |
| --- | --- | --- | --- | --- |
| `narrate` | 叙述 | 科普 · 讲解 | `0,4,3,2,1,0` | 先上行再回落，铺陈与解说 |
| `warm` | 温暖 | 商业 · 品牌 | `2,4,3,2,1,0` | 中音起，柔和收束 |
| `pulse` | 推进 | 科技 · 发布 | `0,2,4,6,4,2` | 阶梯上行，信息密度高 |
| `discover` | 发现 | 科普 · 探索 | `0,2,4,7,4,2` | 五度跳跃，明亮、有好奇心 |
| `spark` | 灵光 | 商业 · 创意 | `0,4,7,9,7,4` | 琶音式上行，亮点与转折 |
| `steady` | 稳健 | 商业 · 汇报 | `0,2,3,4,2,0` | 级进上下，克制可信 |

每个方向自带默认动机（cinema→narrate、warm→warm、pulse→pulse），切换方向会自动换回默认；手动改音级后进入 `custom`。

## 音色

| 选项 | 音色 | 适合 |
| --- | --- | --- |
| `piano` | 采样钢琴 | 叙事、品牌、口播 |
| `marimba` | 采样木琴 | 科普、轻快演示 |
| `bell` | 采样钟琴 | 科普、温情、提示 |
| `synth` | 轻量合成 | 科技、信息推进 |

采样来自 Salamander Grand Piano 与 FluidR3 GM（钢琴 / 弦乐 / 贝斯 / 木琴 / 钟琴），均为 CC BY 3.0，详见 `workbench/SAMPLES-LICENSE.txt`。

## 在工作台里试听

双击 [workbench/index.html](../workbench/index.html)：

- 选方向、音色（采样 / 轻量合成）、速度、片长、主音、调式；
- 拖"推进强度 / 动机变化 / 空间感"，点「生成并试听」；
- A/B 对比"主题重复"和"发展编排"；分轨可独听、静音、调音量；
- 可导入本地视频同步试听，支持段落循环、点击定位；
- 满意后导出 WAV、方案 JSON、MIDI 和时间轴 JS。

工作台不要求先生成视频，试听也不触发 MP4 导出。先让用户确认音乐，再接入画面。

## 新建独立工作台

```bash
node scripts/music.mjs init output/my-score --preset cinema --duration 32
```

复制一份可独立移动的工作台（含音色库与署名文件），不覆盖已有目录。`--preset` 接受 `cinema/warm/pulse`，还可传 `--bpm`、`--key 0…11`、`--mode minor/major/dorian`。

## 接入视频

在工作台保存 `score.json`，或手写一份，然后：

```bash
node scripts/music.mjs render path/to/score.json --out path/to/my-video/assets/score.wav
```

命令行使用同一乐谱与音色引擎，输出 48kHz 双声道 WAV，同时写方案 JSON、`score.mid`、`score.timeline.js`、`score.credits.txt`，拒绝覆盖已有产物。

项目里声明：

```js
audio: { src: 'assets/score.wav' }
```

有旁白时，把 WAV 作为 `role: 'music'` 接入 `mix-audio.mjs`，生成最终 master 再更新 `audio.src`。

`score.timeline.js` 可在 `project.js` 前按普通 script 加载，读取 `window.MUSIC_TIMELINE` 的 `bpm/beat/bar/sections/cues/phrases`，用于画面切点与重音。不能为踩点压缩文字阅读时间。

## 配置字段

```json
{
  "duration": 30,
  "preset": "pulse",
  "motif": "pulse",
  "timbre": "synth",
  "energy": 0.7,
  "variation": 0.5,
  "space": 0.3,
  "bpm": 116,
  "key": 9,
  "mode": "minor",
  "motifDegrees": [0, 4, 3, 2, 1, 0],
  "seed": 17026,
  "title": "发布会开场",
  "sections": [
    { "name": "intro", "at": 0 },
    { "name": "verse", "at": 6 },
    { "name": "drop", "at": 18 },
    { "name": "outro", "at": 27 }
  ]
}
```

| 字段 | 作用 | 取值 |
| --- | --- | --- |
| `duration` | 片长，秒 | 8–180 |
| `preset` | 配乐方向 | `cinema` / `warm` / `pulse` |
| `motif` | 内置动机 id，或 `custom` | 上表六种 |
| `timbre` | 音色 | `auto`（随方向）/ `piano` / `marimba` / `bell` / `synth` |
| `energy` | 推进强度：层数与力度 | 0–1 |
| `variation` | 动机变化：0 为原样重复 | 0–1 |
| `space` | 空间感：混响送量 | 0–1 |
| `bpm` / `key` / `mode` | 速度、主音（0=C…11=B）、调式 | 60–150 / 0–11 / `minor` `major` `dorian` |
| `motifDegrees` | 动机音级，0 为主音，3–8 个整数 | 例 `[0,4,3,2,1,0]` |
| `seed` | 随机种子，固定后输出一致 | 整数 |
| `sections` | 分镜落点（秒），省略则按片长自动分段 | `intro/verse/build/drop/outro` |

给了 `sections` 就把音乐段落钉在画面节奏上：落点就近吸附到小节线，空隙自动填满；省略则按片长分配（铺陈、展开、推进、爆发、收束）。

## 编排规则

配乐不是一段循环重复到底，而是按段落换配器：

| 段落 | 进来的层 | 动机形态 |
| --- | --- | --- |
| 铺陈 | 铺底 + 主题 | 只给头两句 |
| 展开 | 加低音、织体、轻鼓 | 回答句 |
| 推进 | 织体加密、鼓组进 | 回答句，变化加强 |
| 爆发 | 全套 + 八度叠层 | 主题再现 / 移位回答 |
| 收束 | 撤鼓与织体 | 主题回归 |

- 主题是 3–8 个音级的动机，全片只此一个；
- 和弦进行是公共词汇（小调 i–VI–III–VII），不承担识别度；
- 段落层进出 + 动机变形，保证"统一里有变化"；
- 动机不铺满：中段留白、重点再现、结尾回收；
- 固定增益、不做整首归一，段落强弱才留得住。

## 声音与电平

- 采样音色：钢琴 8 个音区、弦乐 4 个、贝斯 4 个，22.05kHz/16-bit；靠移调覆盖全音域（最大 ±3 个半音）。
- 峰值由软限幅控制在 0.92 以内，导出 WAV 通常峰值约 −2 dBFS；引擎不做 LUFS 归一。
- 需要统一发布响度时，用 `mix-audio.mjs` 混音后再做响度处理，或在项目侧按发布平台要求调整。
- 导出 WAV 会在 `LIST/INFO` 写入采样署名，传播时保留。

## 版权

- 钢琴来自 Alexander Holm 的 Salamander Grand Piano V3，弦乐与贝斯来自 Frank Wen 的 FluidR3 GM（MIDI.js Soundfonts 预渲染），均按 CC BY 3.0 署名；
- 具体处理与哈希见 `workbench/sample-bank.js.sources.json`，完整署名见 `workbench/SAMPLES-LICENSE.txt`；
- 动机与编排为程序生成，不采样任何现成录音；不要用生成的音频去模仿具体歌曲的旋律。

## 检查清单

- [ ] 全片只有一个核心动机，每段能说出它变成了哪种形态
- [ ] 段落切换落在小节线，段落之间能听出层的变化
- [ ] 开头不突兀、结尾自然收束，动机没有从头铺到尾
- [ ] 有旁白时中频让位，句首不被配乐盖住
- [ ] 音轨从 0 秒起算，接入 `audio.src` 后在 HTML 里试听过
- [ ] 采样署名随音频与项目保留

