# 视频制作器 · HTML Video Creator

<div align="center">
  <b>中文</b> · <a href="README.en.md">English</a>
</div>

<p align="center">
  <img src="brand/wordmark.png" alt="html-to-video" width="720">
</p>

> **用 HTML 做视频，先在浏览器看效果，确认后再逐帧导出 MP4。**

[在线播放 20 秒 DeepSeek 巨鲸短片](https://afap.github.io/html-to-video/) · [HTML 源项目](examples/deepseek-whale/) · [创作说明](examples/deepseek-whale/sources.md)

**系统介绍和软件操作演示**适合用截图或操作手册制作。内置[模拟报销示例](references/demo-expense.json)，运行下方命令后双击 `output/expense/index.html`。本地语音不可用时保留字幕，网页制作不依赖 FFmpeg。

```bash
node scripts/demo.mjs references/demo-expense.json --out output/expense --tts auto --music chronos
```

通过[步骤清单](references/system-demo.md)组合鼠标、触屏、键盘、表单、局部放大和讲解。改稿后用 `--update` 更新网页。用户确认后可以[只导出需要的章节或时间段](references/export.md#片段与章节导出)。普通动画可用 `--narration-only` 独立生成讲解素材。

> 面向 AI Agent 的视频制作技能，将需求引导、时间轴动画、音画对齐和导出验收放进一套流程。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![深海鲸鱼示例动态预览](examples/deepseek-flash-4.1-1017-abyss/preview.gif)](examples/deepseek-flash-4.1-1017-abyss/demo.mp4)

**DeepSeek 深海鲸鱼演示：60 秒 · 1920×1080 · 60fps · 原创配乐。** 上图为无声片段预览。

[查看完整有声视频](examples/deepseek-flash-4.1-1017-abyss/demo.mp4) · [下载 MP4](https://github.com/AFAP/html-to-video/raw/refs/heads/main/examples/deepseek-flash-4.1-1017-abyss/demo.mp4) · [查看示例源码](examples/deepseek-flash-4.1-1017-abyss) · [分镜与内容说明](examples/deepseek-flash-4.1-1017-abyss/sources.md)

## 1. 它解决了什么问题

让 HTML 动画既能在浏览器里完整播放，也能稳定导出视频。播放、拖动和导出共用 `render(t)`，无需再写一套视频分镜。

```text
需求与素材 → 创作简报 → 分镜与时间轴 → HTML 项目
                                         ↓
                              浏览器播放 / 暂停 / 定位 → 修改并重新预览
                                         ↓ 用户确认效果
                              逐帧 PNG + 音轨 → MP4 → 验收报告
```

## 2. 功能特性

- ✅ 通过简短问题明确受众、时长、画幅、节奏、风格、色系和声音。
- ✅ 双击 HTML 即可审片。按 ← / → 暂停并移动一帧，支持 0.5× 至 2× 倍速、静音和全屏。预览操作不改变导出时长。
- ✅ 支持 DOM/CSS、SVG、Canvas 或混合画面，以绝对秒数计算每一帧。
- ✅ 支持 `1920×1080` 横屏与 `1080×1920` 竖屏，每次按需制作一个画幅。
- ✅ 共用画面、音乐与字幕 cue；预览和导出使用同一音轨。
- ✅ 内置字幕轨，支持自动换行、SRT 导入及 SRT/VTT 输出。
- ✅ 按时间混合旁白、配乐和音效，支持循环、淡入淡出与旁白压低配乐。
- ✅ 组合标题、数字增长、对比条、流程图、图片运镜和字幕条。
- ✅ 抽样预估渲染耗时与空间，中断后校验版本并复用完整帧。
- ✅ 内置 5 首 CC0 音乐，可按章节选段、按组合编号重组、交叉淡化轮换，支持拍点同步和浏览器内旁白避让。
- ✅ HTML 能打开并播放就交付预览，用户确认后再执行两秒试导出与全片验收。
- ✅ HTML 预览不依赖 FFmpeg；确认导出后缺少依赖时由 agent 准备，无需安装 npm 包。

## 3. 目录结构

```text
html-to-video/
├── SKILL.md                 # 技能入口与制作规范
├── brand/                   # 黑白字标与彩色方形图标
├── templates/               # 可直接播放的项目模板
├── scripts/                 # 初始化、检查、导出与验收工具
├── workbench/               # 可双击打开的商务配乐曲库与选曲页
├── references/              # 渲染接口、音频与故障处理
├── examples/
│   ├── deepseek-whale/                 # 20 秒三维巨鲸，代码生成画面与声音
│   └── deepseek-flash-4.1-1017-abyss/  # 示例源码、音轨、MP4 与预览动图
├── tests/                   # 工具自检
├── README.md                # 中文使用说明
├── README.en.md             # 英文使用说明
└── LICENSE                  # MIT 许可
```

将生成物放在 `output/`，依赖缓存放在 `.cache/`。20 秒巨鲸示例由浏览器实时生成画面和配乐，下载后双击 `examples/deepseek-whale/index.html` 即可离线观看。60 秒深海示例另附 `demo.mp4` 和 `preview.gif`。

## 4. 快速开始

```bash
git clone https://github.com/AFAP/html-to-video.git
cd html-to-video
```

将完整目录导入支持 `SKILL.md` 的 agent 平台，从 [技能入口](SKILL.md) 开始制作。只看示例时，下载仓库后双击 `examples/deepseek-flash-4.1-1017-abyss/index.html`；HTML 播放只需浏览器。

想先检查播放器本身，可直接双击 `templates/index.html`：占位参数未替换时按 `1920×1080 · 30fps · 8 秒` 的演示画面播放；正式项目仍用 `init.mjs` 生成。

初始化需要 Node.js ≥22，自动检查另需 Chrome/Edge。先完成 HTML 并让用户查看效果；确认导出后，再检查 FFmpeg 与 ffprobe：

```bash
node scripts/doctor.mjs
```

缺少 FFmpeg / ffprobe 时，按 [环境准备](references/troubleshooting.md#环境) 查找或准备便携版，再重跑检查。

## 5. 制作与导出

以下命令在仓库根目录执行。

```bash
node scripts/init.mjs my-video --format landscape --fps 30 --duration 30
```

修改 `my-video/project.js` 并添加本地素材。确认首帧可见、页面能开始播放，就把 `my-video/index.html` 或可点击的预览入口给用户。有反馈时直接更新 HTML，能播就发新版。只需要 HTML 时即可完成交付。

排查预览资源或播放器问题时，可运行 `node scripts/check.mjs my-video --format landscape --out output/my-preview --quick`。它使用普通预览页面检查播放、暂停、拖动和重播，并保留首帧图。

无头浏览器被限制时，`--quick` 会写入静态核对报告，也可直接用 `--static`。静态通过后可先交付页面，首帧、播放和声音待普通浏览器实测。没有 FFmpeg 时，可用 `node scripts/music.mjs preview my-video/assets/bgm.js --duration 600 --mode rotate` 生成 10 分钟浏览器配乐。接入方法见 [商务配乐曲库](references/music.md#没有-ffmpeg-时交付可试听的-html)。

用户确认当前 HTML 后，再检查导出环境并运行以下命令；两秒试导出通过后直接继续全片导出：

全量 `check.mjs`（不加 `--quick`）只在项目含异步素材、随机/非确定渲染、字体风险，或需要 `sheet.png` 关键帧总览时使用；导出本身会做确定性抽样和最终验收，不需要在预览前重复跑全量检查。

```bash
node scripts/doctor.mjs
node scripts/export.mjs my-video --format landscape --estimate --out output/my-film
node scripts/export.mjs my-video --format landscape --smoke --out output/my-smoke
node scripts/export.mjs my-video --format landscape --out output/my-film
node scripts/verify.mjs output/my-film
```

首次导出使用新的 `--out` 目录。逐帧渲染默认 4 路并行（同时开 4 个独立浏览器实例，单路 2.4–3.2 倍吞吐），内存紧张时用 `--jobs 1` 关闭并行。中断且版本未变化时，原命令加 `--resume` 继续；源码、素材或参数改变后重新预览并换新目录。耗时估算只含逐帧渲染，编码与验收另计，详见 [预估与续跑](references/export.md)。确认 `render.json` 的 `status` 为 `complete`、`smoke` 为 `false`，且 `verify-report.json` 的 `ok` 为 `true`，实际播放检查后再交付源项目与 MP4。

竖屏项目将初始化、检查和导出命令中的 `--format landscape` 全部改为 `--format portrait`。只制作选定画幅；另一画幅需要重新布局和验收。

### 字幕、混音与画面组件

在 `VIDEO_PROJECT` 中声明字幕轨即可自动进入 HTML 和 MP4：

```js
captions: {
  cues: [{ start: 0.5, end: 3, text: '从想法到画面' }],
  style: { fontSize: 40, bottom: 0.07, maxWidth: 0.84 }
}
```

```bash
node scripts/captions.mjs subtitles.srt --out my-video/subtitles.js
node scripts/mix-audio.mjs my-video/mix.json --out my-video/assets/master.wav
```

导入字幕 JS 后在 `project.js` 前加载，设置 `captions: window.VIDEO_CAPTIONS`。混音配置逐条声明素材、角色、起点、裁剪和音量，生成 master 后接入 `audio.src` 并先在 HTML 试听，详见 [字幕与混音](references/audio.md)。

模板提供 `VideoComponents.create(stage, ctx)`，支持主题、标题、逐字高亮、图表、时间轴、图像、转场与视差运镜。用 `scene.render(t)` 统一驱动，图片用 `await scene.ready()` 等待就绪。详见[组件接口与示例](references/components.md)。

## 6. 配置项

### 商务配乐曲库

短片可用 `node scripts/music.mjs preview my-video/assets/score.js --duration 20 --mode remix --seed 7` 重组音乐。添加 `--voice voice.wav` 后，浏览器可以直接混入旁白，在有人声时自动压低配乐。试听音量不会写回源文件。接入方法和章节编排见[配乐说明](references/music.md)。

双击 [workbench/index.html](workbench/index.html)，试听 5 首 FreePD CC0 商务曲目（科技、数据/信息系统、产品、品牌、科普），勾选本次要用的曲目、目标时长和拼接方式，复制页面生成的命令即可。曲目作者、授权和来源见 [曲库授权](workbench/LICENSES.md)。

```bash
node scripts/music.mjs list
node scripts/music.mjs build output/my-video/assets/bgm.m4a --duration 300 --mode rotate
```

60 秒源会在生成时用 2 秒等功率交叉淡化接成目标时长：5 分钟默认轮换 5 首，10 分钟 `--duration 600`；需要更统一的气质用 `--mode loop` 单曲循环。输出 M4A/WAV、`.bgm.json` 和 `.credits.txt`。接入项目 `audio.src` 即可；有旁白时再用混音工具压低配乐。详见 [商务配乐曲库与长音轨](references/music.md)。

### 工具参数

| 配置 | 默认值 | 用法 |
| --- | --- | --- |
| `--format` | `landscape` | 选择横屏或 `portrait` 竖屏 |
| `--fps` | `30` | 初始化帧率，可选 `24/25/30/50/60` |
| `--duration` | `8` 秒 | 初始化片长；创建后在 `project.js` 修改 |
| `--crf` / `--preset` | `18` / `medium` | 调整 MP4 编码质量与速度 |
| `--silent` | 关闭 | 明确导出无声版本 |
| `--jobs` | `4` | 并行渲染路数（1–8，`1` 为串行）；每路一个独立浏览器实例 |
| `--estimate` | 关闭 | 抽样估算渲染耗时与空间，不生成帧或影片 |
| `--resume` | 关闭 | 核对版本并续跑同一输出目录 |
| `--chapter` | 全片 | 按序号或唯一章节名导出 |
| `--from` / `--to` | 全片 | 以秒选择原片区间，不能和 `--chapter` 同用 |
| `CHROME_PATH` | 自动查找 | 指定 Chrome/Edge 可执行文件 |
| `FFMPEG` / `FFPROBE` | 自动查找 | 指定 FFmpeg 与 ffprobe 可执行文件 |
| `HTML_VIDEO_FFMPEG_DIR` | 自动查找 | 指定 FFmpeg 所在的 `bin` 目录 |

## 7. 排错

| 现象 | 操作 |
| --- | --- |
| HTML 首帧空白或资源缺失 | 检查相对路径、脚本加载顺序及浏览器异常 |
| 跳转后画面不同 | 改用绝对时间计算，固定随机种子，清理跨帧状态 |
| 音轨没有更新 | 重建 `audio.src` 指向的文件，重新预览，用户确认后再导出 |
| 浏览器或编码器不可用 | 运行 `doctor`，按环境说明准备依赖 |
| 导出中断或目录非空 | 同版本使用原命令加 `--resume`；版本改变则使用新的输出目录 |

完整处理步骤见 [环境与故障定位](references/troubleshooting.md)。

## 8. 安全与素材

工具使用独立的临时浏览器，本地调试端口绑定 `127.0.0.1`；不连接日常浏览器。随项目保存需要的图片、字体与音频，检查自定义脚本后再执行；不要将凭证、私有数据或本机配置放入项目。

示例中的模型介绍为独立作品。DeepSeek 名称与鲸鱼标志属于其权利人；使用说明见 [示例说明](examples/deepseek-flash-4.1-1017-abyss/sources.md#官方鲸鱼标志)，图形代码的上游许可见 [许可原文](examples/deepseek-flash-4.1-1017-abyss/assets/deepseek-harness-LICENSE.txt)。

## 9. 开发与验证

```bash
npm test
npm run test:integration
```

运行时负责播放与时间定位，项目脚本负责画面，命令行工具负责截图、混音、合成与验收。基础测试无需浏览器；集成测试需要 Chrome/Edge 和 FFmpeg，验证混音波形、两种画幅、字幕、组件、导出及坏帧恢复。测试材料保存在 `.test-output/`。纯 JavaScript 项目无需编译或安装 npm 包。

发布到 WorkBuddy 技能市场前，先同时递增 `SKILL.md` 与 `package.json` 的 `version`（打包脚本会校验一致），再打包：

```bash
node tools/pack-workbuddy.mjs
```

WorkBuddy 固定使用**根目录平铺包**：zip 根目录直接是 `SKILL.md`、`references/`、`scripts/`、`templates/`、`workbench/` 和 `LICENSE`，只生成这一种平铺包，不再提供 `--prefix`/folder 版。脚本会校验必填 frontmatter、版本一致性、`@references/` 引用、`SKILL.md` 位于 zip 根目录、系统元数据文件，以及**解压后 3 MB（3,145,728 字节）**与 zip 3 MB 上限，输出 `dist/html-to-video-<version>-workbuddy.zip`。发布包是构建产物，已加入 `.gitignore`，不要提交。

## 10. 相关文档

- [技能入口与制作规范](SKILL.md)
- [时间驱动的渲染接口](references/rendering-contract.md)
- [音轨、配音与字幕](references/audio.md)
- [系统截图演示与智能讲解](references/system-demo.md)
- [可组合画面组件](references/components.md)
- [导出预估与中断续跑](references/export.md)
- [商务配乐曲库与长音轨](references/music.md)
- [环境与故障定位](references/troubleshooting.md)

### 品牌素材

<img src="brand/icon-purple-blue.png" alt="html-to-video 紫蓝渐变图标" width="96" height="96">

[黑白字标](brand/wordmark.png) · [透明底字标](brand/wordmark-transparent.png)

1:1 透明底图标：[紫蓝渐变](brand/icon-purple-blue.png) · [橙红](brand/icon-orange-coral.png) · [青绿](brand/icon-teal-mint.png) · [宝蓝](brand/icon-electric-blue.png) · [玫红紫](brand/icon-magenta-violet.png) · [琥珀金](brand/icon-amber-gold.png) · [石墨灰与荧光绿](brand/icon-graphite-lime.png)。

## 11. License

[MIT](LICENSE) © 2026 AFAP。第三方素材与商标按各自许可和使用条件处理。
