# 系统演示与智能讲解

目标是能直接播放的网页，可按需导出 MP4。操作是画面里预先编排的动画，观众只需观看。沿用项目的播放、逐帧、倍速和章节按钮。

## 从材料开始

- **介绍系统**时，先说它帮什么人解决什么问题，再展示一条代表性流程和看得见的结果。概览、数据对比或原理说明可以用标准动画组件。**演示操作**时，按进入页面、找到控件、执行动作、核对结果组织镜头，每步讲一个重点。
- 优先从用户的截图或操作手册提取素材，记录版本、角色、完整菜单名和操作前后的状态。桌面系统注意窗口边界和真实快捷键，业务系统注意权限、弹窗和成功状态，移动端按竖屏布局和轻点演示。只在用户已授权且环境支持时采集真实系统画面。模拟点击不会执行真实提交。
- 截图缺少下一状态时，标明缺的是哪一页，先演示已有内容。只有需要示意时才自行设计模拟界面，设置 `simulated: true` 并标明模拟数据。不要虚构用户系统的按钮、数值或已完成的结果。原始素材含隐私时先在源文件中完成不可逆脱敏，检查文件和讲解稿后再引用。网页会附带引用的截图。
- 写讲稿时使用操作员听得懂的短句，保留准确的控件原文。比如“核对金额和发票，再点右下角的「提交审批」”。下一句说清怎么判断成功，例如“列表显示「审批中」，说明单据已经提交”。不同系统以实际结果为准。

## 生成网页

命令在技能根目录运行。清单与引用的文件放在用户项目中，文件路径相对清单。可先用随包提供的 [模拟报销清单](demo-expense.json) 试做。

```bash
node scripts/demo.mjs references/demo-expense.json --out output/报销演示 --tts auto --music chronos
```

不需要配音或配乐时省略对应选项。打开 `output/报销演示/index.html` 看效果，先交付网页。无需安装 FFmpeg、登录语音平台、运行全量检查或生成 MP4。用自己的截图时，先把清单改成实际内容。以下示例假设有一张模拟列表和一张提交后的截图。

```json
{
  "title": "费用申请",
  "simulated": true,
  "format": "landscape",
  "screens": { "edit": "表单.png", "sent": "提交后.png" },
  "steps": [
    { "title": "确认信息", "screen": "edit", "text": "核对金额和发票。" },
    { "title": "提交审批", "screen": "edit", "action": "click", "label": "提交审批",
      "rect": { "x": 0.80, "y": 0.81, "width": 0.16, "height": 0.08 } },
    { "title": "查看结果", "screen": "sent", "text": "回到列表，查看单据的审批状态。" }
  ]
}
```

```bash
node scripts/demo.mjs path/to/story.json --out path/to/preview --tts auto
node scripts/demo.mjs path/to/story.json --out path/to/preview --tts auto --update
```

修改一个步骤或替换一张图后，加 `--update` 更新网页。默认沿用上次的音色、语速和配乐参数，可传 `--music off` 取消配乐或用 `--tts off` 关闭本机语音合成。只更新有变动的生成文件，重新计算后续时间。已手改的生成文件会触发保护，请另选输出目录。其他文件不会随更新清理。源清单放在输出目录外。仅分享生成的预览文件夹，勿把原始材料和旁白缓存一并发送。

### 镜头参数

- `screens` 是截图别名到本地 PNG、JPEG、WebP 或静态 SVG 的映射。选用已脱敏、无动画、无外链的图片。重复使用同一别名可连续运镜、保留已输入的内容。真实的页面切换、下拉框展开或提交结果用下一张截图表现。
- `rect` 始终以**原始截图**为参照，左、上、宽、高分别除以截图宽、高、宽、高。以 1600×800 截图为例，左上角 (1280,648)、宽 256、高 64 的按钮对应上例。先完整展示界面，再聚焦目标。`zoom` 控制倍率，`dim` 控制周围压暗程度，`label` 是短标注。普通展示默认完整适配。长图滚动后，同图的后续目标默认沿用按宽适配，直至 `show` 或切换截图。显式传 `zoom` 可重新指定聚焦倍率。
- `title` 用作章节标题，`text` 用作解说和字幕。每一步是一章。点击、轻点、输入和快捷键有 `label` 时可自动生成简短中文口播，复杂说明和其他语言请显式写 `text`。`duration` 是本步最短秒数，`pause` 是旁白后的最短停留，默认 0.45 秒。语音较长时镜头自动延长。指定严格总时长时，按 `timeline.json` 的实排时长精简或扩写，不截断旁白。
- 默认 `fps: 30`、`format: "landscape"`，竖屏设为 `"portrait"`。一条清单对应一个画幅。完整生成目录含 `.video-output.json`，检查和导出可自动读取演示画幅。没有浏览器时，可用 `node scripts/check.mjs path/to/preview --static --format portrait --out output/portrait-check` 核对竖屏资源。实际布局和声音仍需在浏览器确认。

| action | 用途 | 需要的素材或字段 |
|---|---|---|
| `show` | 完整展示，默认用于无目标的镜头 | `screen`、`text` |
| `focus` | 放大、聚光、标注，默认用于有目标的镜头 | `rect`、`text` |
| `click` / `tap` | 移动鼠标点击或手指轻点，出现扩散光圈 | `rect` |
| `type` | 模拟在浅色空白输入框内逐字输入 | `rect` 框住内侧，`input` 写入示例文字 |
| `scroll` | 沿长截图滚到目标位置 | `rect` 指向目标，建议写清实际滚动方向 |
| `key` | 显示操作系统实际使用的快捷键 | `keys` 如 `Ctrl + S`，可同时传 `rect` |

## 旁白、字幕和音乐

- 默认只生成字幕与已有录音。请求配音时用 `--tts auto`。Windows 调用本机 System.Speech，清单 `lang` 默认 `zh-CN`。可用 `--voice "Microsoft Huihui Desktop"` 指定已安装音色，`--rate 1` 略加快，范围为整数 −10 至 10。macOS 使用 `say` 并显式传已安装的 `--voice`，Linux 使用已有的 `espeak-ng`。不自动下载模型或联网发送内容。
- 有录音时给相应步骤传 `voiceFile`，接受本地 16 位单声道或双声道 PCM WAV，优先于合成。`--tts auto` 在本机引擎不可用时保留已有录音和其他步骤的字幕，如实说明缺少的语音。明确要求所有语音成功才继续时才用 `--tts system`。不将浏览器实时朗读当成可导出音轨。
- 可在清单顶层加 `"pronunciations": {"OA": "欧诶"}`，或用步骤 `say` 写独立读法。仅影响合成文稿，界面和字幕仍使用 `text`。按句缓存实际合成的 WAV，在输出目录旁的 `.cache/video-voice` 中。换稿、语速或音色会触发相应句子的合成。
- 按音频实长对齐镜头。没有录音时按阅读量预排。长字幕按标点和字数估算分段位置。要精确同步，请按短句拆步或用已有的 [SRT 字幕](audio.md#字幕)。生成的 `script.md`、`captions.srt` 和 `timeline.json` 供复核。改第二句时直接修改源清单 `steps[1].text`，有 `say` 或录音时同步更新，然后运行 `--update`。
- `--music chronos` 可给至少 5 秒的成片加内置配乐，也可传逗号分隔的多个曲目 ID 轮换。播放与导出共用浏览器混音，旁白出现时压低配乐，实际方案及署名见 `music.preview.bgm.json` 和 `music.preview.credits.txt`。

### 给普通动画制作讲解

只需 `title` 和 `steps`，每步写 `title`、`text`，可选 `say`、`duration`、`voiceFile`。用下面的命令生成独立讲解素材，不会改动原动画。

```bash
node scripts/demo.mjs path/to/script.json --narration-only --tts auto --out path/to/narration
```

把生成的 `narration.js` 和存在的 `voice.wav` 复制到动画的 `index.html` 同级，声明音频资源。带配乐时另复制 `music.js`、方案与署名文件。按 `music.js`（如有）、`narration.js`、`project.js` 的顺序加载。使用 `window.VIDEO_NARRATION` 的 `fps`、`duration`、`chapters`、`captions` 和实际 `audio`，按 `steps[i].start/end` 编排镜头。已有动画若要保留原时长或已有音轨，先对照时间表再接入。

确认网页后，按[片段与章节导出](export.md#片段与章节导出)只导出需要的部分。
