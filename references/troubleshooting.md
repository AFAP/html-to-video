# 环境与故障定位

先读失败命令的标准错误、`check-report.json`、`render.json` 或 `verify-report.json`。没有输出 MP4 或报告失败时，先修正原因，不声称导出成功。

## 环境

初始化和静态检查需要 Node.js ≥22。HTML 播放只需普通浏览器。`--quick` 的自动播放检查需要可启动的 Chrome 或 Edge。HTML 阶段可以复用已有 FFmpeg 来生成独立音轨，命令不可用时直接采用 [浏览器配乐](music.md#没有-ffmpeg-时交付可试听的-html)。只有用户确认当前 HTML、进入 MP4 导出阶段后，才准备缺失的 FFmpeg / ffprobe。脚本没有 npm 运行依赖。

进入 MP4 导出阶段后，先检查环境变量、PATH 和已有软件目录，复用可用版本。缺少 FFmpeg / ffprobe 时由 agent 按当前权限准备：

1. 判断操作系统和 CPU 架构，访问 [FFmpeg 官方下载入口](https://ffmpeg.org/download.html) 选择它链接的构建来源。不要硬编码“最新版本号”或下载第三方一键安装脚本。
2. Windows 优先下载 [Gyan release essentials ZIP](https://www.gyan.dev/ffmpeg/builds/)，同时获取发布方对应的 SHA-256；校验一致后解压至当前项目 `.cache/ffmpeg/`，将 ffmpeg 和 ffprobe 放在其 `bin/`，或用 `HTML_VIDEO_FFMPEG_DIR` 指向解压后的 bin。这样无需管理员权限或修改系统 PATH。
3. macOS 可用已有 Homebrew 执行 `brew install ffmpeg`；Linux 可用当前可用的发行版包管理器，或官方入口链接的适配架构静态构建。由 agent 根据现有权限选择可行方式，不默认要求用户操作。
4. 执行 `ffmpeg -version`、`ffprobe -version` 和 `node scripts/doctor.mjs`，确认 libx264 / AAC 与实际截图通过后继续。记录使用的版本、来源与本地路径；缓存不属于视频交付内容。

Windows 便携构建可从 `https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip` 下载，校验文件地址追加 `.sha256`。每次下载时重新获取校验值并检查 HTTP 成功状态，校验通过后再解压。解压与清理路径留在预定缓存目录内。

网络或权限阻断安装时报告具体阻断，保留已可交付的 HTML、配乐计划和用户要求的说明。MP4 等环境可用后接着导出。

工具先读取显式环境变量，再查 PATH、`.cache/ffmpeg/bin` 和常见浏览器安装位置；ffprobe 可在 ffmpeg 的同级目录找到。`HTML_VIDEO_FFMPEG_DIR` 可指定任意已准备好的 bin 目录。显式变量指向错误文件时立即报错，不用其他路径掩盖配置错误。

PowerShell 示例，请改成当前机器的实际路径：

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:FFMPEG = 'C:\ffmpeg\bin\ffmpeg.exe'
$env:FFPROBE = 'C:\ffmpeg\bin\ffprobe.exe'
node scripts/doctor.mjs
```

macOS/Linux 用 `export FFMPEG=/实际路径/ffmpeg` 等方式设置路径。在目标机器运行 doctor 和两秒试导出，确认依赖、截图与编码可用后再导出全片。doctor 只执行检查；由调用技能的 agent 准备缺失依赖。

## 预览检查降级

1. `check.mjs --quick` 成功使用浏览器时，报告为 `verification: "browser"`。无头进程启动、调试连接初始化失败时，它会在 `check-report.json` 记录原因，执行静态核对。已知受限环境可以直接运行 `node scripts/check.mjs <项目目录> --static --out <报告目录>`。普通全量检查遇到浏览器出错仍会失败。
2. 静态检查核对标准模板的项目脚本、播放器、二者顺序和必要控件，检查普通脚本语法、HTML/CSS 中可识别的本地依赖和已列出的动态资源。项目脚本动态引用音轨、字体、视频或图片时，在入口目录放 `preview-assets.json`，内容是相对路径数组，例如 `["assets/voice.wav", "assets/cover.png"]`。静态工具不执行代码，未列出的动态依赖仍需浏览器确认。查看 `artifacts` 获取本轮截图列表，静态模式不会生成首帧。
3. 报告 `verification: "static-only"` 时，`ok: true` 表示静态项通过。首帧、亮度、布局、播放、暂停、拖动、重播、音轨与声音仍需实际浏览器确认。如果代理有普通浏览器可用，打开 `index.html` 检查首帧，播放后暂停、跳到一处章节并重播，有声音则试听开头、过渡和结尾。代理没有浏览器时，将这些项目标为待实测。
4. 可尝试一次环境已有的另一款浏览器或有效 `CHROME_PATH`。仍无法启动时，停止排障，先给用户真实预览入口、静态报告和用户指定的正文（包括指定位置的 Markdown）。无需为预览安装 Puppeteer、手写 CDP 或循环截图。自动检查若发现实际资源或脚本缺失，修复这些问题再交付。

## 症状表

| 症状 | 优先检查 |
| --- | --- |
| 浏览器提前退出、CDP 连接失败 | 检查浏览器路径、临时配置目录和本地 WebSocket 权限。Windows Edge 启动器可能以 0 退出后交给后继进程，工具会短暂等待调试端口。启动仍失败时采用上述静态核对并交付预览 |
| HTML 首帧空白 | project.js 加载顺序、控制台异常、setup 是否建好 stage、render(0) 是否真的有内容 |
| 双击打不开，HTTP 才能用 | fetch 本地 JSON、ES module、绝对路径、CDN、字体跨源；改为本地普通脚本/内嵌数据，迁移好再跑 check |
| 文字换行或超出边界 | 当前机器字体与字号、画幅分支、Canvas measureText 或 DOM 包围盒；横竖屏分别修布局，不以整体拉伸解决 |
| 画面播放不动 | 播放逻辑是否错误依赖被挂起的 AudioContext；使用 runtime 的挂钟推进。首次生成音轨可能有短暂准备状态 |
| 跳回之前的时刻画面不同 | Math.random/Date.now、粒子累加、CSS 自动动画、未清理的绘图状态、视频素材 seek 未等完 |
| render 等待超时 | ready/render 是否遗留永不 resolve 的 Promise；是否在后台标签页等待 rAF；工具截图前会 bringToFront |
| 两秒试导出正常、全片失败 | 后段才出现的资源/脚本错误、磁盘不足、长音轨处理、后段非确定状态；先定位报错帧对应时间 |
| 高细节帧截图时连接关闭 | 检查截图体积与 CDP 传输；工具使用正常的无损 PNG 压缩。不要开启 optimizeForSpeed 来换取更大的截图；可减少过密的随机颗粒后重新抽查故障帧 |
| 音频丢失 | 项目是否声明 audio、相对文件是否存在、synthesize 是否返回完整 WAV；有声明时不会自动忽略错误 |
| 输出目录非空 | 首次导出用新的 --out；原版本中断可用原参数加 --resume，不要把旧帧搬进新目录 |
| 续跑提示版本变化 | 核对源码、素材、参数、浏览器和工具版本；重新预览确认后用新目录，不修改指纹来强行复用 |
| 字幕未显示 | 加载 captions.js，检查 VIDEO_PROJECT.captions 的起止秒数、片长、颜色和底部安全区 |
| 混音音轨未更新 | 使用新输出音轨名重新运行 mix-audio，更新 audio.src，先在 HTML 中试听 |
| 帧数或时长不符 | duration、fps 与 ceil 规则；不要额外画片尾同一时刻，不使用短音轨截断视频 |
| 样本误差大 | 截错区域、色彩/渲染模式、错误帧时间、过强压缩；先比较 samples 和 MP4 抽帧，再决定是否调整 crf |

## 中断与归档

1. 导出中断后保留输出目录，读取 `render.json` 中的 `status` 和 `error`，结合帧号定位对应分镜；检查源资源、脚本、音轨与环境。
2. 未改变源码、素材、参数和环境时，原命令加 `--resume` 继续；工具校验后复用帧，补画缺失或损坏帧，编码中断则重做编码。改变项目或环境后使用新的 `--out`。旧版无完整指纹的目录不支持续跑，详见 [续跑说明](export.md)。不要将试导出或其他版本的帧混入新成片。
3. 确认正式成片通过验收后，可清理 `frames/`。保留 MP4、`render.json`、`verify-report.json` 与 `samples/`，以便再次复核。
4. 归档完整源项目，包括脚本、样式、字体、图片和音频。更改源项目后重新提供 HTML 预览，用户确认后再导出，生成与新成片对应的报告。

用 `movieSha256` 标识已验收的 MP4。`sourceHtmlSha256` 只覆盖入口 HTML；需要核对整个项目时，为全部源文件保存版本或另建文件哈希清单。
