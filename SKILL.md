---
name: html-to-video
display_name: HTML 视频制作器
display_name_en: HTML Video Creator
description: 用 HTML、CSS、SVG 或 Canvas 制作介绍视频、科普动画、动态演示和宣传短片，或将已有网页动画导出为 MP4；需要配乐时从内置 CC0 商务曲库选择并生成 5/10 分钟长音轨。先交付可直接播放的 HTML 供用户查看效果，确认后再逐帧导出视频。
description_zh: 用代码制作可直接播放、暂停和拖动的 HTML 视频，支持全高清横屏、竖屏、字幕与内置 CC0 商务配乐曲库。先在浏览器看效果、试听音乐，确认满意后再导出 MP4。
description_en: Create playable, seekable HTML videos with full-HD landscape or portrait layouts, captions and a bundled CC0 business music library. Review the HTML and audition the music first, then export MP4.
version: 1.8.0
author: 阿富
examples_zh:
  - "把这份销售数据做成 45 秒的横屏数据汇报，重点讲清同比变化和三个关键指标，先给我 HTML 预览。"
  - "用这篇文章做一条 60 秒竖屏科普讲解，配字幕和商务配乐，先在浏览器里试看试听。"
  - "把这份产品发布要点做成 30 秒深色科技风宣传短片，确认 HTML 没问题后再导出 MP4。"
examples_en:
  - "Turn this sales data into a 45-second landscape report video covering the year-over-year change and three key metrics; show me the HTML preview first."
  - "Make a 60-second portrait science explainer from this article, with captions and business music; let me preview and audition it in the browser first."
  - "Create a 30-second dark tech-style launch video from these product highlights; export MP4 after I approve the HTML."
disable-model-invocation: true
---

# HTML 视频创作与导出管线

制作可双击播放的 HTML 项目，将播放、拖动和逐帧导出接入同一个绝对时间入口。先完成并检查 HTML，让用户实际播放、查看效果；用户确认后再试导出、导出全片并验收。按项目需求选择构图、配色、字体、镜头与声音。

## 先预览，确认后导出

- 默认先交付可播放的 HTML 源项目。提供 `index.html` 的可点击路径或环境支持的浏览器预览入口，说明如何播放、暂停、拖动与试听，让用户检查画面、文字、节奏和声音；关键帧总览仅作补充。
- HTML 检查完成后停在预览阶段，说明“HTML 已可播放，请先查看实际效果；确认满意后再导出 MP4，逐帧导出会耗时”，等待用户明确确认。首次提出“做一个视频”或“做成 MP4”只表示目标格式，不代替对实际效果的确认；未确认前不运行 `export.mjs`，包括两秒试导出，也不提前准备仅导出需要的 FFmpeg / ffprobe。
- 用户提出修改时，先改 HTML、重新检查并提供更新的预览，确认当前版本后再导出。修改后不自动重导出。
- 目标已包含 MP4 时，用户对当前预览明确回复“效果没问题”“可以导出”等，即可进入导出阶段，无须再问一次。用户已看过当前 HTML 并明确要求导出时也直接继续。只需要 HTML 的任务在预览交付后完成。

## 创作前的引导问题

制作新视频时，先从用户描述、材料和已有对话中提取需求，再只询问会影响成品、但仍未明确的内容。用日常语言给出可选方向，允许自定义或“你来推荐”，不要要求用户先懂动画、配色或剪辑术语。

| 要明确的内容 | 可以这样问 | 给用户的选项或提示 | 回答要落实到 |
| --- | --- | --- | --- |
| 受众与目的 | 这条主要给谁看？看完最希望记住什么？ | 普通观众、行业用户、技术人员；介绍、解释、宣传或演示 | 内容取舍、术语深度与核心信息 |
| 时长 | 希望大约多长？ | 15秒、30秒、60秒，或指定时长；信息较多时说明取舍 | 总时长、分镜数量、信息密度与阅读时间 |
| 画幅与场景 | 主要在电脑横屏展示，还是手机竖屏观看？ | 1920×1080 横屏（推荐）／1080×1920 竖屏 | 本次唯一画幅、布局与文字安全区 |
| 节奏 | 更偏舒缓讲解、稳健有起伏，还是快速踩点？ | 不确定时结合用途推荐；可指定开头抓人、中段讲清、结尾收束 | 镜头停留、动作速度、转场频率与音乐能量 |
| 视觉风格 | 更想要哪种观感？ | 科技发布、极简商务、清新科普、电影感，或自己的描述 | 构图、字体、图形语言、材质与镜头运动 |
| 色系 | 有喜欢的色系或必须沿用的品牌色吗？ | 深色冷调、浅色明亮、暖色活泼、品牌色；也可由 agent 搭配 | 背景、主色、强调色与文字对比度 |
| 声音与字幕 | 希望配乐加字幕，旁白讲解，还是无声播放？ | 配乐＋字幕／旁白＋配乐＋字幕／无声；说明语言或语气偏好 | 叙事主渠道、台词、字幕长度与音画时间轴 |
| 作品偏好与约束 | 有喜欢的作品，或必须出现、需要避开的内容吗？ | 说明希望呈现的排版、动效、质感或节奏；也可直接描述需求 | 画面策略、必需素材与内容边界 |

**提问方式**：优先用两三问补齐最影响方向的信息：用途/时长/画幅，以及节奏/风格/色系；声音和作品偏好按需补充。只问未知项，调整已有作品只问变化项，单纯导出已有 HTML 不重新询问审美偏好。环境支持选项式提问时使用选项；否则用简短编号和文字选项。

**用户不确定时**：依据受众和目的，给出两三个有区别的组合方向供选择，例如“稳健讲解、浅色蓝白”和“快速发布、深色电蓝”，不要只丢出一串抽象风格词。用户明确说“你来定”时，直接采用合适方案并说明选择；普通介绍片可先建议横屏、约30秒、稳健有起伏，风格和色系按主题推荐，不把这个组合强加给所有视频。画幅未知时仍遵守下方的询问规则。

**形成创作简报**：将确定的信息整理成一段简报，写清用户指定项和 agent 自行选择项，然后直接进入分镜，无须再加一轮“请确认”。例如：

> 面向普通观众介绍一款新模型，重点记住“从想法到完整项目”；横屏、约30秒；快速但保留阅读停留；科技发布感，以空间图形和动态排版为主；深蓝与银白，少量亮色强调；电子配乐＋字幕，无旁白；性能数字依据官方来源。

简报可留在对话或现有项目说明中，不要求额外生成文件。风格词要继续转成具体画面策略，例如“电影感”要明确光线、景深层次和镜头运动，“酷炫”要明确视觉主体和节拍变化；不要只换背景色和特效数量。节奏快慢不等于 fps 高低，也不能靠全片倍速实现。若短时长与大量必留内容冲突，说明取舍并澄清优先级，不让文字快到读不完。

## 选择工作方式

- **制作新视频**：按下面的标准工作流，用 `scripts/init.mjs` 生成可独立播放的项目，再按内容创作。
- **已有 HTML 动画要导出**：读 @references/rendering-contract.md，把动画改为可由绝对秒数定位，并接入统一播放器。改变了画面、节奏或声音时先提供更新后的 HTML 预览；已确认的当前版本可直接导出。不要直接录屏后当作逐帧导出。
- **使用 DOM/CSS、SVG、Canvas 或混合画面**：都放在同一个 `#stage`，实现同一个 `VIDEO_PROJECT.render(t, context)`；按渲染契约准备资源，不需要先转成 Canvas。
- **添加旁白、音乐或字幕**：读 @references/audio.md。用 `scripts/mix-audio.mjs` 将素材混成预览与导出共用的 master；字幕优先声明 `VIDEO_PROJECT.captions`，支持 SRT 导入和 SRT/VTT 交付。
- **配乐 / 长音轨**：读 @references/music.md。打开 `workbench/index.html` 试听 5 首商务曲目，勾选曲目和时长；用 `node scripts/music.mjs build 项目/assets/bgm.m4a --duration 300 --mode rotate` 生成 5 分钟长音轨，再接入 `audio.src`。默认 2 秒交叉淡化轮换，单曲循环用 `--mode loop`；不自动导出 MP4。
- **组合标题、数字、对比图、流程或图片运镜**：读 @references/components.md，使用模板自带的 `VideoComponents`，按内容组合并定制样式。
- **估算导出或中断后继续**：读 @references/export.md。用户确认后可用 `--estimate` 预估；同版本续跑加 `--resume`，变化后换新输出目录。
- **检查失败或导出异常**：读 @references/troubleshooting.md，根据报告修复，不通过降低验收门槛掩盖问题。

## 标准工作流

以下命令均在 **本 SKILL.md 所在目录** 执行。项目目录与技能目录分开；工具不需要复制进每一个作品。

1. 按上方引导补齐必要需求，形成创作简报。**单次只制作一个画幅**。用户未说明画幅且上下文也不能确定时，先问：“这条做 1920×1080 横屏（推荐），还是 1080×1920 竖屏？”可与时长等问题合并询问；等待回答时可整理内容与事实。用户已有选择就不再问；明确让 agent 决定时默认横屏。默认 30fps，运动密集的作品可用 60fps。只有用户明确要求双版本时，才分别制作、导出和验收。
2. 按简报写简短分镜表：每幕的起止秒数、要表达的内容、画面变化、声音与事实来源，让用户选择的节奏、风格和色系具体落到镜头。事实性介绍核对型号、日期、数值和来源；不要用想象的参数填空。简单动画可直接写进项目，无须额外规划文件。
3. 创建 HTML 项目；初始化只需 Node.js ≥22，播放只需浏览器，自动检查另需 Chrome/Edge：

   ```bash
   node scripts/init.mjs "path/to/my-video" --format landscape --fps 30 --duration 30
   ```

   初始化只接受新目录，产出 `index.html`、`project.js`、`runtime.js`、`player.css`、`captions.js`、`components.js`。浏览器资源使用项目内相对路径；直接双击 `index.html` 就能看到首帧并播放、暂停、拖动、重播。全屏预览复用底部控制条，样式与窗口预览一致，只保留画面和一条浮动控制条，可播放/暂停、查看时间码、拖动进度或退出。竖屏项目在初始化、检查和导出命令中统一使用 `--format portrait`。
4. 创作 `project.js`，必要时增加本地图片、字体、CSS、脚本。`setup()` 只做初始化和静态预计算；`render(t)` 完整计算指定时刻的状态。时长、fps、章节和音轨在 `VIDEO_PROJECT` 统一声明，工具从页面读取。配乐需要踩点时，将 BPM、章节与重音 cue 放在共用时间表中，供画面和声音读取；按 [音画对齐方法](references/audio.md#音画对齐) 制作音轨。需要配乐时，按 [商务配乐曲库](references/music.md) 试听选曲，用 `node scripts/music.mjs build 项目/assets/bgm.m4a --duration 300 --mode rotate` 生成与片长匹配的长音轨后接入 `audio.src`；5/10 分钟长片不要再拿 60 秒源直接硬循环。
5. **预览前只做一次快速自检**，不要先跑全量确定性和关键帧总览：

   ```bash
   node scripts/check.mjs "path/to/my-video" --format landscape --out output/my-preview --quick
   ```

   `--quick` 只验证 `file://` 资源、播放/暂停/拖动/重播并留一张首帧图，通常几秒完成；不生成 `sheet.png`，也不跑全量乱序确定性。检查通过后直接打开一次实际页面确认首帧和控制条，然后**交付同一份 HTML**。用户先看到的这份就是最终预览，检查不应改写或重新生成页面；不要在用户已经能查看后继续反复重渲染同一版本。
6. **交付 HTML 预览并等待用户确认**：提供实际项目的 `index.html` 路径或预览入口，简述片长、画幅和声音状态，邀请用户播放查看。只展示截图或 agent 自检通过不能代替用户确认。未得到明确确认时在此结束本轮；有修改意见则回到创作与快速自检，再提供预览。
7. **仅在用户确认当前 HTML、且交付目标包含 MP4 后**，检查导出环境：

   ```bash
   node scripts/doctor.mjs
   ```

   **缺少 FFmpeg / ffprobe 时，由 agent 自行准备好再继续**：先查找现有安装；没有则从 [FFmpeg 官方下载页](https://ffmpeg.org/download.html) 指向的构建来源下载适配系统的便携版，或使用已有的包管理器安装；校验、解压并配置路径后重跑 doctor。优先使用项目内 `.cache/ffmpeg/bin`，不要求用户手工下载安装。具体方法见 [环境准备](references/troubleshooting.md#环境)。网络或权限确实阻断时，再准确说明阻断点。

   全量 `check.mjs`（不加 `--quick`）不是导出前置条件：只有项目包含异步素材、随机/非确定渲染、字体风险，或用户要求关键帧总览时，才在导出前运行它并目检 `sheet.png`；导出命令本身会抽样检查确定性并做最终验收。不要为了“再确认一次”而重复跑同一份 HTML 的全量检查。

   可先用 `--estimate` 查看渲染耗时与空间估算，不创建帧或 MP4；实际编码和验收另计。再试导出两秒，检查截图、编码和音轨链路，通过后直接导出完整作品，无须在两次导出之间再问一次：

   ```bash
   node scripts/export.mjs "path/to/my-video" --format landscape --estimate --out output/my-film
   node scripts/export.mjs "path/to/my-video" --format landscape --smoke --out output/my-smoke
   node scripts/export.mjs "path/to/my-video" --format landscape --out output/my-film
   ```

   一条命令完成资源就绪、确定性检查、耗时与空间估算、PNG 帧序列、可选 WAV、H.264/AAC 合成与成片验收。逐帧渲染默认 4 路并行（每个并行任务一个独立浏览器实例），可用 `--jobs 1` 关闭并行。首次使用新输出目录。中断后源码、素材、参数和环境均未变化时，用原命令加 `--resume` 复用已校验的帧；缺失或损坏帧会补画。版本变化时拒绝复用，重新预览并换新目录，详见 [导出预估与续跑](references/export.md)。
8. 实际播放 `video.mp4`，检查开头、转场、结尾与音画同步；有声音时试听音量、爆音与截断。确认 `render.json` 的 `status` 为 `complete`、`smoke` 为 `false`，`verify-report.json` 的 `ok` 为 `true`，并完成内容和视觉检查后交付。

   需要复核已有成片时：

   ```bash
   node scripts/verify.mjs output/my-film
   ```

## 渲染契约

- **同一个时间入口**：实时播放、拖动和导出最终都调用 `VIDEO_PROJECT.render(t, context)`。时间单位为秒；第 `n` 帧是 `n / fps`，`n = 0…N-1`。总帧数 `N = ceil(duration × fps)`，有效片长 `N / fps`；不额外生成 `t = duration` 的尾帧。
- **可任意跳转**：先画 10 秒、再画 2 秒、再画 10 秒，10 秒画面应一致。不要依赖“上一帧加多少”、真实时钟或临时随机数；随机轨迹在初始化时用固定 seed 生成，或直接由时间和 seed 求值。
- **自由选择画面技术**：DOM/CSS、SVG、Canvas 可以混用。CSS / Web Animations 必须暂停自动推进，由 `t` 设置进度；粒子和后期也要可定位。`setInterval`、CSS 自动 animation、GIF 和自动播放的视频不能绕过时间入口。
- **先就绪再提交整帧**：外部图片、字体、SVG 和媒体要变成本地资源。初始资源由 `setup`、`ready` 和 `document.fonts.ready` 等待。内嵌视频等异步素材按[渲染契约](references/rendering-contract.md#嵌入图片字体和视频)在离屏准备整帧，由运行时与字幕、进度一起提交。缺图、缺脚本、脚本异常或在线依赖会使检查失败。
- **原始像素导出**：预览可以缩放适应窗口；导出时 `#stage` 位于 `(0,0)`，尺寸恰为 1920×1080 或 1080×1920，DPR=1，画面外的播放器控件不进入截图。
- **按选定画幅创作**：只实现和检查本次选定的布局。需要改成另一种画幅时，重新排文字、图形和留白，不以裁切或拉伸代替适配。项目可用 `formats: ['landscape']` 声明只提供的版本；模板支持两种尺寸，不要求每部作品都实现两套。
- **音频显式声明**：有声音就声明 `audio.src` 或 `audio.synthesize`，预览与导出使用同一音轨。音轨缺失必须报错；没有声明音轨时输出无声视频，不能把静音文件当配音。播放时钟不依赖被浏览器挂起的音频时钟。
- **截图完整才编码**：帧号连续、数量和时长匹配，才合成 MP4。默认 H.264、`yuv420p`、可选 AAC、`faststart`；保留帧序列与报告供定位故障。
- **一致性检查**：在同一环境和资源下检查采样时刻；字体、浏览器或渲染模式变化后重跑检查。对 MP4 采用解码抽帧误差验收。

完整接口及 DOM/Canvas 接法见 [references/rendering-contract.md](references/rendering-contract.md)。

## 内容与设计

- 先确定一段时间内观众要理解什么，再决定画面如何变化。实现流程不规定固定镜头数、色板或动效套路。
- 预览首帧要有内容；文字应在可读状态停留足够时间。必要时延长分镜，不靠快速闪过塞进全部内容。
- 字体、图片和音乐随项目提供；使用有权使用的素材，记录所需署名。程序化生成画面与音乐是可选实现方式。
- 官方评测、示意动画与创作者判断分开表述；示意流程不冒充实际产品运行录像。
- 改内容、布局、字体、音轨或帧率后，重新检查受影响的画幅，提供更新的 HTML 预览；用户确认后再导出。

## 交付与验收

预览阶段交付可直接打开的完整项目文件夹及已生成的检查报告，等待用户确认；HTML 本身可作为最终交付。确认并完成导出后，再交付 MP4 和导出验收报告。不要只给一个依赖本机绝对路径的 HTML。

| 产物 | 用途 |
| --- | --- |
| `index.html` + 项目脚本/样式/素材 | 预览阶段交付，可双击播放和继续编辑的源项目 |
| `video.mp4` | 用户确认后导出的最终视频，正式导出应覆盖全片 |
| `render.json` | 导出后生成：实际尺寸、fps、帧数、时长、音轨、状态、样本和影片哈希 |
| `verify-report.json` | 导出后生成：尺寸、帧率、帧数、时长、编码、音轨、全片解码、样本压缩误差 |
| `check-report.json` | 快速自检或全量检查结果；`--quick` 另留 `first-frame.png` |
| `sheet.png` | 仅全量 `check.mjs` 生成的关键帧总览，不是每次预览的必需产物 |
| `captions.srt` + `captions.vtt` | 声明统一字幕轨时，导出后生成的旁挂字幕；画面也已包含字幕 |
| `frames/`、`samples/`、可选 `master.wav` | 复查材料；交付后可按需清理 frames，保留 samples 才能重跑样本验收 |

运行报告中的失败项必须修复。验收不分析语义正确性、审美、语音质量或全片响度；这些需要实际观看和试听。没有完成的检查在交付说明里如实写明。预览阶段说明“尚未导出 MP4，等待确认”，不把未导出视为任务失败。

## 参数与环境

`--format` 接受 `landscape` / `portrait` 或 `1920x1080` / `1080x1920`；未传入时工具使用横屏。`export` 可用 `--crf 18`、`--preset medium` 调整编码，用 `--silent` 明确输出无声版本，用 `--jobs` 控制并行路数：默认 4（同时开 4 个独立浏览器实例），`--jobs 1` 关闭并行，可选 1–8；并行越多占用的内存越多。帧率在 `project.js` 设置，可选 24/25/30/50/60。初始化需要 Node.js ≥22，HTML 播放只需浏览器；自动检查需要 Node.js 与 Chrome/Edge，导出才需要 FFmpeg 与 ffprobe，无 npm 运行依赖。通过 `CHROME_PATH`、`FFMPEG`、`FFPROBE` 指定可执行文件，或用 `HTML_VIDEO_FFMPEG_DIR` 指定 FFmpeg 所在的 bin 目录；配置方法见 [环境准备](references/troubleshooting.md#环境)。

## 关键文件

- `templates/`：可直接双击预览播放器的示例（未初始化时使用演示参数），也是 `init.mjs` 的复制源。
- `scripts/init.mjs`：创建独立项目，拒绝覆盖已有目录。
- `scripts/doctor.mjs`：检查依赖及编码器，实际启动临时浏览器截图。
- `scripts/check.mjs`：`--quick` 做预览前资源/播放快速自检；不加时做乱序确定性与关键帧总览，用于导出前或高风险项目。
- `scripts/export.mjs`：逐帧渲染（默认 4 路并行）、可选音轨、合成与自动验收。
- `scripts/lib-parallel.mjs`：并行路数、帧分片与多浏览器实例调度。
- `scripts/captions.mjs`：SRT/JSON 字幕转换为可直接加载的 JS 或 SRT/VTT。
- `scripts/mix-audio.mjs`：旁白、配乐、音效混音，支持起点、裁剪、循环、淡入淡出和配乐避让。
- `scripts/music.mjs` 与 `workbench/`：5 首 CC0 商务曲库、试听选曲与长音轨构建；支持交叉淡化、轮换/单曲循环，输出 M4A/WAV、方案与署名。
- `scripts/verify.mjs`：独立复核导出目录，不重写影片。
- `scripts/lib-*.mjs`：参数、环境、浏览器、项目加载与验收的共享逻辑。
