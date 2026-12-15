# 视频制作器 · HTML Video Creator

<div align="center">
  <a href="README.md">中文</a> · <b>English</b>
</div>

<p align="center">
  <img src="brand/wordmark.png" alt="html-to-video" width="720">
</p>

> **Make videos with HTML: review them in a browser, then confirm before exporting MP4 frame by frame.**

[Play the 20-second DeepSeek whale film online](https://afap.github.io/html-to-video/) · [HTML source](examples/deepseek-whale/) · [Production notes](examples/deepseek-whale/sources.md)

**Software walkthroughs and product demos** can use screenshots, cursor clicks, taps, typing, keyboard shortcuts and close-ups. Try the [sample expense claim](references/demo-expense.json) and open `output/expense/index.html`. Local narration falls back to captions when no suitable voice is available.

```bash
node scripts/demo.mjs references/demo-expense.json --out output/expense --tts auto --music chronos
```

Use `--update` to rebuild after edits, or `--narration-only` to produce a separate voice track and caption timeline. After approval, export the entire film or select a clip with `--chapter 2` or `--from 5 --to 12`.

Use the left and right arrow keys to pause and step one frame. Preview at 0.5× to 2×, mute audio, or audition music and narration levels. These controls only affect the preview. The template includes animated charts, timelines, text reveals, camera moves and transitions. The five bundled clips support seeded arrangements and chapter cues. Use `music.mjs preview` with `--voice` for automatic music ducking without FFmpeg.
> An AI agent skill that combines creative briefing, timeline animation, audiovisual timing, and export verification.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Animated preview of the abyss example](examples/deepseek-flash-4.1-1017-abyss/preview.gif)](examples/deepseek-flash-4.1-1017-abyss/demo.mp4)

**DeepSeek abyss demo: 60 seconds · 1920×1080 · 60fps · original soundtrack.** The image above is a silent excerpt.

[Full video with audio](examples/deepseek-flash-4.1-1017-abyss/demo.mp4) · [Download MP4](https://github.com/AFAP/html-to-video/raw/refs/heads/main/examples/deepseek-flash-4.1-1017-abyss/demo.mp4) · [Example source](examples/deepseek-flash-4.1-1017-abyss) · [Storyboard and content notes](examples/deepseek-flash-4.1-1017-abyss/sources.md)

## 1. What it solves

Make an HTML animation play in a browser and export reliably to video. Playback, seeking, and export share `render(t)`, so you only maintain one storyboard.

```text
Brief and assets → Storyboard and timeline → HTML project
                                             ↓
                                Play / pause / seek → Revise and preview again
                                             ↓ User approves the result
                                PNG frames + audio → MP4 → Verification
```

## 2. Features

- ✅ Clarify audience, duration, format, pacing, style, palette, and audio with a short creative brief.
- ✅ Open HTML directly, with playback, pause, seeking, replay, and fullscreen; fullscreen reuses the same bottom control bar, showing only the video and a matching floating bar for playback, seeking, and exit.
- ✅ Use DOM/CSS, SVG, Canvas, or a combination; compute each frame from absolute time.
- ✅ Support `1920×1080` landscape and `1080×1920` portrait, one requested format at a time.
- ✅ Share visual, music, and caption cues; use the same soundtrack for preview and export.
- ✅ Built-in caption tracks with wrapping, SRT import, and SRT/VTT output.
- ✅ Mix narration, music, and effects with timing, looping, fades, and automatic music ducking.
- ✅ Compose titles, counters, comparison bars, flows, image zooms, and lower thirds.
- ✅ Estimate rendering time and disk space; resume interrupted exports with validated frames.
- ✅ A built-in CC0 business music library: five produced tracks, audition and selection, 60-second loop sources, and 5/10-minute crossfaded rotation; the 2.54MB sample bank is gone.
- ✅ Share the HTML as soon as it opens and plays. Run smoke export and full verification after user approval.
- ✅ Preview without FFmpeg; let the agent prepare export dependencies after approval. No npm packages are required.

## 3. Directory structure

```text
html-to-video/
├── SKILL.md                 # Skill entry point and production instructions
├── brand/                   # Monochrome wordmarks and color square icons
├── templates/               # Directly playable project template
├── scripts/                 # Initialize, check, export, and verify
├── workbench/               # Audition and selection page for the business music library
├── references/              # Rendering, audio, and troubleshooting
├── examples/
│   ├── deepseek-whale/                 # 20-second animation and soundtrack generated in the browser
│   └── deepseek-flash-4.1-1017-abyss/  # Source, soundtrack, MP4, and preview GIF
├── tests/                   # Tool checks
├── README.md                # Chinese guide
├── README.en.md             # English guide
└── LICENSE                  # MIT license
```

Keep generated output in `output/` and dependency caches in `.cache/`. To watch the 20-second whale film offline, open `examples/deepseek-whale/index.html` after downloading the repository. The 60-second abyss example includes a separate `demo.mp4` and `preview.gif`.

## 4. Quick start

```bash
git clone https://github.com/AFAP/html-to-video.git
cd html-to-video
```

Import the complete directory into an agent platform that supports `SKILL.md`, then start with the [skill instructions](SKILL.md). To watch the example, download the repository and open `examples/deepseek-flash-4.1-1017-abyss/index.html`. HTML playback only needs a browser.

To inspect the player shell itself, open `templates/index.html` directly: un-replaced placeholders fall back to a `1920×1080 · 30fps · 8s` demo. Real projects are still created with `init.mjs`.

Initialization needs Node.js ≥22; automated HTML checks also need Chrome/Edge. Let the user review the HTML first. After export approval, check FFmpeg and ffprobe:

```bash
node scripts/doctor.mjs
```

If FFmpeg or ffprobe is missing, follow [environment setup](references/troubleshooting.md#环境) to locate or prepare a portable build, then rerun the check.

## 5. Create and export

Run these commands from the repository root.

```bash
node scripts/init.mjs my-video --format landscape --fps 30 --duration 30
```

Edit `my-video/project.js` and add local assets. Once the first frame is visible and playback starts, share `my-video/index.html` or a clickable preview. Apply feedback to the HTML and share the updated version as soon as it plays. An HTML-only request is complete at this stage.

To troubleshoot preview assets or playback, run `node scripts/check.mjs my-video --format landscape --out output/my-preview --quick`. It checks play, pause, seek, and replay on the preview page and saves the first frame.

When headless Chrome or Edge is unavailable, `--quick` writes a static report. You can also run `--static` directly, then share the HTML for visual and audio checks in an ordinary browser. Without FFmpeg, use `node scripts/music.mjs preview my-video/assets/bgm.js --duration 600 --mode rotate` to generate a ten-minute browser soundtrack. See the [music integration steps](references/music.md#没有-ffmpeg-时交付可试听的-html).

After the user approves the current HTML, check export dependencies and run the following commands. Continue to the full export once the two-second smoke export passes:

Use the full `check.mjs` (without `--quick`) only for async media, nondeterministic rendering, font risk, or when a `sheet.png` overview is requested. Export already samples determinism and verifies the result, so do not repeat the full check before the preview.

```bash
node scripts/doctor.mjs
node scripts/export.mjs my-video --format landscape --estimate --out output/my-film
node scripts/export.mjs my-video --format landscape --smoke --out output/my-smoke
node scripts/export.mjs my-video --format landscape --out output/my-film
node scripts/verify.mjs output/my-film
```

Use a fresh `--out` directory for a new export. Frame rendering runs four ways in parallel by default (four independent browser instances, 2.4–3.2× single-instance throughput); use `--jobs 1` when memory is tight. After interruption, add `--resume` to the original command if the source, assets, parameters, and environment are unchanged. Otherwise review the updated HTML and use a new directory. Estimates cover frame rendering; encoding and verification take additional time. See [estimates and recovery](references/export.md). Deliver after `render.json` reports `status: complete` and `smoke: false`, `verify-report.json` reports `ok: true`, and playback has been reviewed.

For portrait projects, replace `--format landscape` with `--format portrait` in initialization, checking, and export commands. Create only the selected format; another format needs its own layout and verification.

### Captions, audio mixing, and visual components

Declare a caption track in `VIDEO_PROJECT` to render it in both HTML and MP4:

```js
captions: {
  cues: [{ start: 0.5, end: 3, text: 'From ideas to moving images' }],
  style: { fontSize: 40, bottom: 0.07, maxWidth: 0.84 }
}
```

```bash
node scripts/captions.mjs subtitles.srt --out my-video/subtitles.js
node scripts/mix-audio.mjs my-video/mix.json --out my-video/assets/master.wav
```

Load the generated subtitle JS before `project.js` and set `captions: window.VIDEO_CAPTIONS`. A mix configuration specifies each asset's role, timing, trim, volume, and fades. Set `audio.src` to the generated master and listen in HTML first. See [captions and mixing](references/audio.md).

`VideoComponents.create(stage, ctx)` provides `title/counter/comparison/flow/image/lowerThird`. Drive them through `scene.render(t)` and await `scene.ready()` for images. See the [component API and examples](references/components.md).

## 6. Configuration

### Business music library

Open [workbench/index.html](workbench/index.html) to audition five FreePD CC0 business tracks (technology, data/information systems, product, brand, and science). Choose the tracks, duration, and rotation mode, then copy the generated command. Credits, licenses, and sources are in [music licenses](workbench/LICENSES.md).

```bash
node scripts/music.mjs list
node scripts/music.mjs build output/my-video/assets/bgm.m4a --duration 300 --mode rotate
```

The 60-second sources are joined with 2-second equal-power crossfades to the requested duration: five minutes rotates the five tracks by default; use `--duration 600` for ten minutes, or `--mode loop` for a more uniform single-track loop. The command writes M4A/WAV, a `.bgm.json` plan, and a `.credits.txt`. Point the video's `audio.src` at the result; mix narration with the audio tools when needed. See [business music and long soundtracks](references/music.md).

### Tool parameters

| Setting | Default | Usage |
| --- | --- | --- |
| `--format` | `landscape` | Select landscape or `portrait` |
| `--fps` | `30` | Initial frame rate: `24/25/30/50/60` |
| `--duration` | `8` seconds | Initial duration; edit `project.js` afterward |
| `--crf` / `--preset` | `18` / `medium` | Set MP4 encoding quality and speed |
| `--silent` | Off | Explicitly export without audio |
| `--jobs` | `4` | Parallel rendering lanes, 1–8 (`1` = serial); each lane uses its own browser instance |
| `--estimate` | Off | Sample rendering time and disk usage without producing frame files or MP4 |
| `--resume` | Off | Validate the project version and continue in the same output directory |
| `--chapter` | Entire video | Export a chapter by one-based index or unique title |
| `--from` / `--to` | Entire video | Select the source interval in seconds. Mutually exclusive with `--chapter` |
| `CHROME_PATH` | Auto-detected | Path to the Chrome/Edge executable |
| `FFMPEG` / `FFPROBE` | Auto-detected | Paths to FFmpeg and ffprobe executables |
| `HTML_VIDEO_FFMPEG_DIR` | Auto-detected | Directory containing the FFmpeg binaries |

## 7. Troubleshooting

| Symptom | Action |
| --- | --- |
| Blank first frame or missing resources | Check relative paths, script order, and browser errors |
| Seeking changes the same frame | Use absolute time, seeded randomness, and clean drawing state |
| Soundtrack changes are missing | Rebuild the file referenced by `audio.src`, preview again, and export after user approval |
| Browser or encoder is unavailable | Run `doctor` and prepare dependencies using the setup guide |
| Export stops or the output directory is not empty | Add `--resume` for an unchanged project; use a fresh directory after changes |

See [environment and troubleshooting](references/troubleshooting.md) for full instructions.

## 8. Safety and assets

The tools launch a dedicated temporary browser with its debugging port bound to `127.0.0.1`; they do not connect to your everyday browser. Include required images, fonts, and audio in the project. Review custom scripts before running them, and keep credentials, private data, and local configuration out of the project.

The model introduction is an independent example. The DeepSeek name and whale mark belong to their respective rights holders. See the [example notes](examples/deepseek-flash-4.1-1017-abyss/sources.md#官方鲸鱼标志) and the [upstream license](examples/deepseek-flash-4.1-1017-abyss/assets/deepseek-harness-LICENSE.txt) for the graphic code.

## 9. Development and validation

```bash
npm test
npm run test:integration
```

The runtime handles playback and seeking; command-line tools mix, capture, encode, and verify. Unit tests do not need a browser. Integration tests require Chrome/Edge and FFmpeg and cover audio waveforms, both layouts, captions, components, export, and frame recovery. Test artifacts stay in `.test-output/`. No compilation or npm package installation is required.

Before publishing to the WorkBuddy skill marketplace, bump `version` in both `SKILL.md` and `package.json` (the packer checks they match), then run:

```bash
node tools/pack-workbuddy.mjs
```

WorkBuddy always uses the **flat package**: `SKILL.md`, `references/`, `scripts/`, `templates/`, `workbench/`, and `LICENSE` sit directly at the zip root; only this flat package is produced, and `--prefix`/folder variants are no longer supported. The packer validates the required frontmatter, version consistency, `@references/` links, a root `SKILL.md`, system metadata, and the 3 MB uncompressed (3,145,728 bytes) and zip limits, and writes `dist/html-to-video-<version>-workbuddy.zip`. The package is a build artifact covered by `.gitignore`; do not commit it.

## 10. Documentation

- [Skill entry point and production instructions](SKILL.md)
- [Time-driven rendering interface](references/rendering-contract.md)
- [Audio, voiceover, and captions](references/audio.md)
- [Composable visual components](references/components.md)
- [Export estimates and recovery](references/export.md)
- [Business music library and long soundtracks](references/music.md)
- [Environment and troubleshooting](references/troubleshooting.md)

### Brand assets

<img src="brand/icon-purple-blue.png" alt="html-to-video purple-blue icon" width="96" height="96">

[Monochrome wordmark](brand/wordmark.png) · [Transparent wordmark](brand/wordmark-transparent.png)

Square icons with transparent backgrounds: [Purple-blue](brand/icon-purple-blue.png) · [Orange-coral](brand/icon-orange-coral.png) · [Teal-mint](brand/icon-teal-mint.png) · [Electric blue](brand/icon-electric-blue.png) · [Magenta-violet](brand/icon-magenta-violet.png) · [Amber-gold](brand/icon-amber-gold.png) · [Graphite-lime](brand/icon-graphite-lime.png).

## 11. License

[MIT](LICENSE) © 2026 AFAP. Third-party assets and trademarks remain subject to their own licenses and usage conditions.
