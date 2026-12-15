---
name: html-to-video
display_name: 视频制作器
display_name_en: HTML Video Creator
description: 把系统截图、操作手册、数据或文案制作成可播放的 HTML 视频，也能将已有网页动画导出为 MP4。适用于软件与操作系统演示、业务系统介绍、操作培训、产品发布、数据汇报和科普讲解。支持鼠标操作演示、局部放大、讲解配音、字幕和配乐。先看网页，确认后按需导出整片或片段。
description_zh: 适用于系统介绍、软件操作培训、产品演示、数据汇报和科普短片。用截图演示点击、输入和滚动，配合局部放大、讲解、字幕与音乐。先在浏览器播放，确认后可导出整片或指定章节的 MP4。
description_en: Turn screenshots, manuals, data or scripts into playable HTML videos for software and OS walkthroughs, staff training, product launches, reports and explainers. Add cursor actions, close-ups, narration, captions and music. Review in a browser, then export the approved video or a selected chapter to MP4.
version: 2.2.0
author: 阿富
examples_zh:
  - "把这份销售数据做成 45 秒的横屏数据汇报，重点讲清同比变化和三个关键指标，先给我 HTML 预览。"
  - "根据这几张系统截图，做一条横屏操作培训视频，演示如何提交报销单。放大关键按钮，配上中文讲解和字幕，先给我网页试看。"
  - "把这份产品发布要点做成 30 秒深色科技风宣传短片，确认 HTML 没问题后再导出 MP4。"
examples_en:
  - "Turn this sales data into a 45-second landscape report video covering the year-over-year change and three key metrics; show me the HTML preview first."
  - "Use these screenshots to demonstrate how to submit an expense claim in a landscape training video. Zoom in on key controls and add narration and captions. Show me the HTML first."
  - "Create a 30-second dark tech-style launch video from these product highlights; export MP4 after I approve the HTML."
disable-model-invocation: true
---

# HTML 视频创作与导出管线

制作可双击播放的 HTML 项目，播放、拖动和逐帧导出共用同一时间轴。先交付网页，用户确认后按需导出整片、章节或时间段。

## 适用场景

- **系统介绍与操作培训**。用 Windows、macOS、移动应用、网页或企业业务系统的实际截图演示入口、操作和结果。根据截图或手册编排连续播放的短片，见 @references/system-demo.md。只做系统概览时，按用户要解决的问题串联功能。
- **产品发布与宣传**。结合品牌素材、界面特写、标题和运镜展示卖点。
- **数据汇报与科普讲解**。将有来源的数据、文章或讲稿转成图表、流程和带旁白的分镜。

## 先预览，确认后导出

- 默认先交付可播放的 HTML 源项目。提供 `index.html` 的可点击路径或环境支持的浏览器预览入口，说明如何播放、暂停、拖动与试听，让用户检查画面、文字、节奏和声音；关键帧总览仅作补充。
- HTML 就绪后立即给出预览入口或 `index.html` 路径。有普通浏览器时确认首帧和播放；代理无法运行浏览器时，做一次静态核对后交付可打开的项目和用户要求的正文，说明由谁在浏览器实测。目标包含 MP4 时，等用户确认当前预览后才运行 `export.mjs` 或准备缺失的 FFmpeg / ffprobe。
- 用户反馈后更新 HTML，确认新版能播放就发更新预览。按同样方式迭代，直到用户确认当前版本可以导出。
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

- **有系统截图或操作手册**。优先整理为一份步骤清单，用 `node scripts/demo.mjs story.json --out 项目` 直接生成可播放的网页，无需再初始化。已有清单时只改受影响的步骤或截图。参阅 @references/system-demo.md。
- **需要智能讲解**。用简短口语解释操作意图和能观察到的结果。按需用 `--tts auto` 生成本机语音，或提供分句 WAV。普通动画也可用 `--narration-only` 单独生成配音、字幕和时间表。缺少可用音色时先交付字幕版，说明实际声音状态。
- **制作普通动画**。按下面的标准工作流，用 `scripts/init.mjs` 生成可独立播放的项目，再按内容创作。
- **已有 HTML 动画要导出**：读 @references/rendering-contract.md，把动画改为可由绝对秒数定位，并接入统一播放器。改变了画面、节奏或声音时先提供更新后的 HTML 预览；已确认的当前版本可直接导出。不要直接录屏后当作逐帧导出。
- **使用 DOM/CSS、SVG、Canvas 或混合画面**：都放在同一个 `#stage`，实现同一个 `VIDEO_PROJECT.render(t, context)`；按渲染契约准备资源，不需要先转成 Canvas。
- 旁白、字幕和音画对齐见 @references/audio.md。单条旁白与内置配乐可用 `music.mjs preview --voice` 在浏览器混音并自动压低音乐。已有 FFmpeg 时，多轨混音可用 `scripts/mix-audio.mjs`。字幕优先声明 `VIDEO_PROJECT.captions`。
- 配乐见 @references/music.md。预览可直接用 `music.mjs preview`，无需 FFmpeg。按简报用 `--chapters` 指定分段选曲，或用 `--mode remix --seed 7` 重组片段。长片支持轮换或循环。用 `ctx.beatAt(t)` 对齐动作，随项目交付计划与署名。需要独立音轨且有 FFmpeg 时可用 `music.mjs build`。
- 标题、逐字动效、图表、流程、时间轴、运镜、主题和转场见 @references/components.md。能用现成组件时优先使用并传入比例 `rect`。用户指定组件或要求统一用 0–1 比例时，逐块落实，自定义层同样遵守。
- **估算导出或中断后继续**：读 @references/export.md。用户确认后可用 `--estimate` 预估；同版本续跑加 `--resume`，变化后换新输出目录。
- **检查失败或导出异常**：读 @references/troubleshooting.md，根据报告修复，不通过降低验收门槛掩盖问题。

## 标准工作流

以下命令均在 **本 SKILL.md 所在目录** 执行。项目目录与技能目录分开；工具不需要复制进每一个作品。

1. 按上方引导补齐必要需求，形成创作简报。**单次只制作一个画幅**。用户未说明画幅且上下文也不能确定时，先问：“这条做 1920×1080 横屏（推荐），还是 1080×1920 竖屏？”可与时长等问题合并询问；等待回答时可整理内容与事实。用户已有选择就不再问；明确让 agent 决定时默认横屏。默认 30fps，运动密集的作品可用 60fps。只有用户明确要求双版本时，才分别制作、导出和验收。
2. 按简报写简短分镜表：每幕的起止秒数、要表达的内容、画面变化、声音与事实来源。保留用户给定的章节和段落顺序。缺少事实数据时写“未提供”或“待核实”，用定性描述或省略相应图表，不自行填写业务数值或算出趋势。只有用户授权使用示例数据时才使用，并在画面和说明中标注“模拟数据”。
3. 截图演示按 [系统演示与智能讲解](references/system-demo.md) 用 `demo.mjs` 生成，已有完整项目可直接到第 5 步。其他新动画用以下命令创建。初始化只需 Node.js ≥22，播放只需浏览器，浏览器实测另需 Chrome/Edge。

   ```bash
   node scripts/init.mjs "path/to/my-video" --format landscape --fps 30 --duration 30
   ```

   初始化只接受新目录。双击 `index.html` 即可预览。窗口和全屏共用控制条，支持静音、倍速和拖动。← / → 暂停并移动一帧，帧号从 0 开始。倍速、静音和音量滑块仅用于试听。要保留新音量，按[配乐说明](references/music.md)更新参数再交付。竖屏统一使用 `--format portrait`。
   资源使用项目内相对路径。脚本动态引用外部素材时，在入口目录写 `preview-assets.json` 列出文件，例如 `["assets/clip.mp4","assets/master.wav"]`，供无浏览器环境核对。
4. 创作 `project.js`，按需增加本地图片、字体、CSS、脚本。`setup()` 只做初始化和静态预计算；`render(t)` 完整计算指定时刻的状态。时长、fps、章节和实际音轨由 `VIDEO_PROJECT` 声明。按 [商务配乐曲库](references/music.md) 生成与片长匹配的配乐，并把实际曲目顺序、章节与时间范围、淡出参数和署名对应起来。音轨尚未生成或未接入时，文件头和交付说明写“待配乐”或“无声预览”，曲目只标为拟用，勿声明不存在的 `audio.src` 或声称授权记录已随包提供。
5. **先交付 HTML 和用户指定的正文。** 打开实际页面，确认首帧有内容、能开始播放，立即提供可点击的预览入口或 `index.html` 路径。需要排查预览时可运行 `--quick`。无头浏览器启动或连接失败会降级到静态核对；也可直接运行 `--static`。静态报告只验证结构、脚本语法和已声明资源，实际播放、布局和声音待浏览器实测。遇到环境限制，按[降级检查](references/troubleshooting.md#预览检查降级)交付，不反复安装工具或抽帧调参。

   ```bash
   node scripts/check.mjs "path/to/my-video" --format landscape --out output/my-preview --quick
   ```

6. **根据反馈更新预览。** 修改后按第 5 步核对，立即把新版发给用户。只需要 HTML 时即可完成交付。需要 MP4 时，等用户实际看过并确认当前版本后再进入下一步。
7. **仅在用户确认当前 HTML、且交付目标包含 MP4 后**，检查导出环境：

   ```bash
   node scripts/doctor.mjs
   ```

   **缺少 FFmpeg / ffprobe 时，由 agent 自行准备好再继续**：先查找现有安装；没有则从 [FFmpeg 官方下载页](https://ffmpeg.org/download.html) 指向的构建来源下载适配系统的便携版，或使用已有的包管理器安装；校验、解压并配置路径后重跑 doctor。优先使用项目内 `.cache/ffmpeg/bin`，不要求用户手工下载安装。具体方法见 [环境准备](references/troubleshooting.md#环境)。网络或权限确实阻断时，再准确说明阻断点。

   全量 `check.mjs`（不加 `--quick`）不是导出前置条件：只有项目包含异步素材、随机/非确定渲染、字体风险，或用户要求关键帧总览时，才在导出前运行它并目检 `sheet.png`；导出命令本身会抽样检查确定性并做最终验收。不要为了“再确认一次”而重复跑同一份 HTML 的全量检查。

   只要某段时，给以下命令都加同一组 `--chapter 2` 或 `--from 8 --to 16`，直接从原片渲染指定区间，详见 [片段与章节导出](references/export.md#片段与章节导出)。正式导出内置估算，需要提前评估时才单独运行 `--estimate`。先用 `--smoke` 试导出前两秒，通过后直接导出约定范围。目标本身不超过两秒时只需正式导出一次。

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
- 改内容、布局、字体、音轨或帧率后，确认受影响的画幅可以播放，提供更新的 HTML 预览。用户确认后再导出。

## 交付与验收

预览阶段交付可直接打开的完整项目文件夹，可附已有的检查报告。HTML 本身可作为最终交付。确认并完成导出后，再交付 MP4 和导出验收报告。不要只给一个依赖本机绝对路径的 HTML。

| 产物 | 用途 |
| --- | --- |
| `index.html` + 项目脚本/样式/素材 | 预览阶段交付，可双击播放和继续编辑的源项目 |
| `video.mp4` | 用户确认后导出全片或用户明确指定的区间，按 `render.json` 的 `clip` 核对范围 |
| `render.json` | 导出后生成：实际尺寸、fps、帧数、时长、音轨、状态、样本和影片哈希 |
| `verify-report.json` | 导出后生成：尺寸、帧率、帧数、时长、编码、音轨、全片解码、样本压缩误差 |
| `check-report.json` | 按 `verification` 区分浏览器实测与静态核对，只交付本次 `artifacts` 列出的截图。浏览器快检通过才生成 `first-frame.png` |
| `sheet.png` | 仅全量 `check.mjs` 生成的关键帧总览，不是每次预览的必需产物 |
| `captions.srt` + `captions.vtt` | 声明统一字幕轨时，导出后生成的旁挂字幕；画面也已包含字幕 |
| `frames/`、`samples/`、可选 `master.wav` | 复查材料；交付后可按需清理 frames，保留 samples 才能重跑样本验收 |

影响当前交付物打开或播放的问题应先修复，导出检查的失败项在交付 MP4 前修复。按用户约定交付正文的语言、篇幅、列表或表格和文件位置。指定 `./output` 下的 Markdown 时，实际写出该文件并给链接，写明预览路径、实际章节、选曲与参数、署名路径及实测状态；仅在相关时列出缺项或待确认项。用户要求简短或不贴源码时，保留简短正文和产物链接。依赖受限也交付已完成的正文和预览文件，区分实测、静态核对和待实测的项目。

## 参数与环境

`--format` 接受 `landscape` / `portrait` 或 `1920x1080` / `1080x1920`；未传入时工具使用横屏。`export` 可用 `--crf 18`、`--preset medium` 调整编码，用 `--silent` 明确输出无声版本，用 `--jobs` 控制并行路数：默认 4（同时开 4 个独立浏览器实例），`--jobs 1` 关闭并行，可选 1–8；并行越多占用的内存越多。帧率在 `project.js` 设置，可选 24/25/30/50/60。初始化需要 Node.js ≥22，HTML 播放只需浏览器；自动检查需要 Node.js 与 Chrome/Edge，导出才需要 FFmpeg 与 ffprobe，无 npm 运行依赖。通过 `CHROME_PATH`、`FFMPEG`、`FFPROBE` 指定可执行文件，或用 `HTML_VIDEO_FFMPEG_DIR` 指定 FFmpeg 所在的 bin 目录；配置方法见 [环境准备](references/troubleshooting.md#环境)。

## 关键文件

- `templates/`：可直接双击预览播放器的示例（未初始化时使用演示参数），也是 `init.mjs` 的复制源。
- `scripts/init.mjs`：创建独立项目，拒绝覆盖已有目录。
- `scripts/demo.mjs` 根据系统截图和步骤生成演示，也可单独生成讲解、配音和字幕。
- `scripts/doctor.mjs`：检查依赖及编码器，实际启动临时浏览器截图。
- `scripts/check.mjs`：`--quick` 用真实浏览器检查预览，环境不可用时写静态报告。`--static` 只用 Node 核对结构和资源。完整模式用于确认预览后按需检查导出。
- `scripts/export.mjs`：逐帧渲染（默认 4 路并行）、可选音轨、合成与自动验收。
- `scripts/lib-parallel.mjs`：并行路数、帧分片与多浏览器实例调度。
- `scripts/captions.mjs`：SRT/JSON 字幕转换为可直接加载的 JS 或 SRT/VTT。
- `scripts/mix-audio.mjs`：旁白、配乐、音效混音，支持起点、裁剪、循环、淡入淡出和配乐避让。
- `scripts/music.mjs` 与 `workbench/` 提供 5 首 CC0 音乐、试听、分段重组、章节编排和旁白避让，可生成浏览器配乐或 M4A/WAV 及对应方案、署名。
- `scripts/verify.mjs`：独立复核导出目录，不重写影片。
- `scripts/lib-*.mjs`：参数、环境、浏览器、项目加载与验收的共享逻辑。
