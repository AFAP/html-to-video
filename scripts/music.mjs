// 商务配乐曲库：列出曲目，或把 60 秒源片段构建成所需时长的长音轨。
// 关键点：不做 60 秒硬切循环；用等功率交叉淡化把片段接起来，长视频默认按曲目轮换。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, allowArgs, hash, main, readJson } from './lib-cli.mjs';
import { binaries, run } from './lib-machine.mjs';
import '../workbench/tracks.js';
import '../workbench/arrange.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const trackDir = path.join(root, 'workbench');
const tracks = globalThis.BGM_TRACKS || [];
const byId = new Map(tracks.map(track => [track.id, track]));

function usage() {
  console.log(`用法：
  node scripts/music.mjs list
  node scripts/music.mjs build <out.m4a|out.wav> --duration 300 [--tracks arpent,chronos] [--mode rotate|loop] [--crossfade 2] [--fade 1.5] [--bitrate 128]
  node scripts/music.mjs preview <out.js> --duration 600 [--tracks arpent,chronos] [--mode rotate|loop] [--crossfade 2] [--fade 1.5]

说明：
  list                  列出曲库
  build                 生成一条长音轨；默认轮换全部 5 首
  preview               写出双击可用的预览配乐脚本、计划和署名，无需 FFmpeg/ffprobe
  --duration            目标时长（秒），5–7200；5/10 分钟分别填 300/600
  --tracks              逗号分隔的曲目 id；默认全部
  --mode                rotate 轮换 / loop 单曲循环 / remix 分段重组
  --seed                remix 的可复现组合编号，默认 1
  --chapters            章节 JSON 数组，每项含 at、id，可选 offset、gainDb、bpm、beatOffset
  --crossfade           相邻片段的交叉淡化秒数，默认 2
  --fade                开头/结尾淡入淡出秒数，默认 1.5
  --music-gain          配乐音量 0–2，默认 1
  --voice               preview 嵌入本地旁白，可配 --voice-start 秒、--voice-gain 音量和 --duck 避让后比例
  --bitrate             M4A 码率，默认 128k；WAV 忽略

曲目：${tracks.map(t => t.id + '（' + t.title + '）').join('、')}`);
}

function seconds(value, fallback, min, max, label) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw Error(`${label} 应在 ${min}–${max} 之间`);
  return number;
}

function selectedTracks(value) {
  const ids = value ? String(value).split(',').map(id => id.trim()).filter(Boolean) : tracks.map(track => track.id);
  if (!ids.length) throw Error('--tracks 不能为空');
  const unique = [...new Set(ids)];
  for (const id of unique) if (!byId.has(id)) throw Error(`未知曲目：${id}；可用：${tracks.map(t => t.id).join(', ')}`);
  return unique.map(id => byId.get(id));
}

function credits(sequence, duration, mode, preview) {
  const used = [...new Set(sequence)];
  const lines = [
    'Music: FreePD (freepd.com) — CC0 1.0 Universal Public Domain Dedication.',
    'Archive: https://web.archive.org/web/20240104044209/https://freepd.com/',
    'Mirror: https://archive.org/details/freepd',
    `${preview ? 'Browser-rendered preview (no standalone master)' : 'Generated master'}: ${duration}s · ${mode} · 60s excerpts with equal-power crossfades.`,
    'No attribution required by CC0; credits preserved for provenance.',
    ''
  ];
  for (const track of used) {
    lines.push(`- ${track.title} — ${track.author} — ${track.category} — ${track.source}`);
  }
  lines.push('', 'Derived audio is a modification permitted by CC0 1.0. See workbench/LICENSES.md.');
  return lines.join('\n') + '\n';
}

function writePreview(files) {
  const written = [];
  try {
    for (const [file, content] of files) {
      const handle = fs.openSync(file, 'wx');
      written.push(file);
      try { fs.writeFileSync(handle, content); }
      finally { fs.closeSync(handle); }
    }
  } catch (error) {
    for (const file of written) fs.rmSync(file, { force: true });
    throw error;
  }
}

await main(async () => {
  if (process.argv.includes('--help') || process.argv.includes('-h')) { usage(); return; }
  const o = args();
  const action = o._[0];
  if (!action || !['list', 'build', 'preview'].includes(action)) { usage(); throw Error(action ? '未知子命令：' + action : '缺少子命令'); }
  if (action === 'list') {
    allowArgs(o, []);
    console.log('商务配乐曲库（FreePD CC0 1.0）\n');
    for (const track of tracks) {
      console.log(`${track.id.padEnd(17)} ${String(track.duration).padStart(3)}s  ${track.title} / ${track.author}`);
      console.log(`${''.padEnd(17)} ${track.tags.join(' · ')}`);
    }
    console.log('\n构建长音轨：node scripts/music.mjs build assets/bgm.m4a --duration 300');
    return;
  }

  const preview = action === 'preview';
  const flags = ['tracks', 'duration', 'mode', 'crossfade', 'fade', 'chapters', 'seed', 'music-gain'];
  if (preview) flags.push('voice', 'voice-start', 'voice-gain', 'duck');
  if (!preview) flags.push('bitrate');
  allowArgs(o, flags);
  if (o._.length !== 2) throw Error(`${action} 需要且只接受一个输出文件`);
  const output = path.resolve(o._[1]);
  const extension = path.extname(output).toLowerCase();
  if (preview ? extension !== '.js' : !['.m4a', '.wav'].includes(extension)) throw Error(preview ? 'preview 输出只支持 .js' : '输出只支持 .m4a 或 .wav');
  const duration = seconds(o.duration, 60, 5, 7200, '--duration');
  const crossfade = seconds(o.crossfade, 2, 0.5, 10, '--crossfade');
  const fade = seconds(o.fade, 1.5, 0, 10, '--fade');
  const bitrate = Math.round(seconds(o.bitrate, 128, 64, 320, '--bitrate'));
  const selected = selectedTracks(o.tracks);
  if (o.chapters && (o.mode || o.tracks)) throw Error('--chapters 已指定曲目和顺序，不能与 --mode 或 --tracks 混用');
  const mode = o.chapters ? 'chapters' : o.mode || (selected.length > 1 ? 'rotate' : 'loop');
  if (o.seed !== undefined && mode !== 'remix') throw Error('--seed 仅用于 --mode remix');
  const seed = mode === 'remix' ? Number(o.seed ?? 1) : undefined;
  const musicGain = seconds(o['music-gain'], 1, 0, 2, '--music-gain');
  let narration, voiceSource;
  if (o.voice) {
    const file = path.resolve(o.voice);
    if (!/\.(wav|mp3|m4a|aac|ogg|opus|webm|flac)$/i.test(file) || !fs.statSync(file).isFile()) throw Error('--voice 需要本地音频文件');
    const bytes = fs.readFileSync(file);
    if (!bytes.length) throw Error('旁白文件为空');
    narration = { file: path.basename(file), sha256: hash(bytes),
      start: seconds(o['voice-start'], 0, 0, duration - 0.001, '--voice-start'),
      gain: seconds(o['voice-gain'], 1, 0, 2, '--voice-gain'),
      duck: seconds(o.duck, 0.25, 0, 1, '--duck') };
    voiceSource = bytes.toString('base64');
  } else if (o['voice-start'] || o['voice-gain'] || o.duck) throw Error('旁白参数需要 --voice');
  const segmentLength = Math.min(...selected.map(track => track.duration));
  const segments = globalThis.arrangeMusic(selected, { duration, mode, crossfade, seed, chapters: o.chapters && readJson(o.chapters) });
  const sequence = segments.map(s => byId.get(s.id));
  const fadeLength = Math.min(fade, duration / 4);

  const base = output.slice(0, -extension.length) + (preview ? '.preview' : '');
  const sidecar = base + '.bgm.json', creditFile = base + '.credits.txt';
  for (const file of [output, sidecar, creditFile]) if (fs.existsSync(file)) throw Error('输出已存在，请使用新文件名：' + file);
  fs.mkdirSync(path.dirname(output), { recursive: true });

  const used = [...new Set(sequence)];
  for (const track of used) {
    const file = path.join(trackDir, track.file);
    if (!fs.existsSync(file)) throw Error('曲库文件缺失：' + file);
  }
  const manifest = {
    version: 1,
    output: path.basename(output),
    audioType: preview ? 'browser' : 'file',
    duration, mode, seed, crossfade, segmentLength, musicGain, narration,
    fade: fadeLength,
    bitrate: extension === '.m4a' ? bitrate : null,
    sequence: sequence.map(track => track.id),
    segments,
    tracks: used.map(({ id, title, author, license, source, gainDb, bpm, beatOffset }) => ({ id, title, author, license, source, gainDb, bpm, beatOffset }))
  };
  const manifestText = JSON.stringify(manifest, null, 2) + '\n';
  const creditText = credits(sequence, duration, mode, preview) +
    (narration ? 'Narration: ' + narration.file + ' (separate from the CC0 music tracks).\n' : '');
  if (preview) {
    const renderer = fs.readFileSync(path.join(root, 'references/preview-bgm.js'), 'utf8');
    const sources = Object.fromEntries(used.map(track => [track.id, fs.readFileSync(path.join(trackDir, track.file)).toString('base64')]));
    const script = `${renderer}\nglobalThis.VIDEO_BGM_AUDIO = globalThis.createVideoBgm(${manifestText.trim()}, ${JSON.stringify(sources)}, ${JSON.stringify(voiceSource ?? null)});\n`;
    writePreview([[output, script], [sidecar, manifestText], [creditFile, creditText]]);
    console.log(`已生成浏览器配乐脚本：${output}\n在 project.js 前加载此脚本，声明 audio: window.VIDEO_BGM_AUDIO；浏览器首次播放时合成音轨。`);
    console.log(`曲目：${manifest.sequence.join(' → ')}\n方案与署名：${sidecar} · ${creditFile}`);
    return;
  }

  const ffmpeg = binaries().ffmpeg;
  if (!ffmpeg) throw Error('缺少 FFmpeg。做 HTML 预览可改用 music.mjs preview 输出 .js，参数和接入方式见 references/music.md');

  const inputArgs = used.flatMap(track => ['-i', path.join(trackDir, track.file)]);
  const filters = used.map((track, i) => {
    const outputs = sequence.map((entry, j) => entry === track ? '[in' + j + ']' : '').join('');
    return `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${sequence.filter(t => t === track).length}${outputs}`;
  });
  segments.forEach(({ start, end, offset = 0, gainDb = 0 }, i) => {
    const gain = musicGain * 10 ** (((sequence[i].gainDb || 0) + gainDb) / 20);
    filters.push(`[in${i}]atrim=start=${offset}:duration=${(end - start).toFixed(6)},asetpts=PTS-STARTPTS,volume=${gain}[s${i}]`);
  });
  let previous = 's0';
  for (let i = 1; i < sequence.length; i++) {
    const name = i === sequence.length - 1 ? 'joined' : `x${i}`;
    filters.push(`[${previous}][s${i}]acrossfade=d=${crossfade}:c1=qsin:c2=qsin[${name}]`);
    previous = name;
  }
  const outFade = Math.max(0, duration - fadeLength).toFixed(3);
  const fades = fadeLength ? `afade=t=in:st=0:d=${fadeLength},afade=t=out:st=${outFade}:d=${fadeLength},` : '';
  filters.push(`[${previous}]${fades}alimiter=limit=0.95:level=0:latency=1,apad,atrim=0:${duration}[out]`);

  const codec = extension === '.wav'
    ? ['-c:a', 'pcm_s16le']
    : ['-c:a', 'aac', '-b:a', `${bitrate}k`, '-movflags', '+faststart'];
  // 多段重组的滤镜描述可能超过 Windows 命令行长度，长方案改由文件传入。
  const graph = filters.join(';');
  const temp = path.join(path.dirname(output), '.work-bgm-' + process.pid + '-' + Date.now() + extension);
  const graphFile = graph.length > 22000 ? path.join(path.dirname(output), '.work-bgm-' + process.pid + '-' + Date.now() + '.txt') : null;
  if (graphFile) fs.writeFileSync(graphFile, graph, { flag: 'wx' });
  try {
    run(ffmpeg, [
      '-v', 'error', '-n', ...inputArgs,
      ...(graphFile ? ['-filter_complex_script', graphFile] : ['-filter_complex', graph]),
      '-map', '[out]', '-t', String(duration), '-ar', '48000', '-ac', '2',
      ...codec, temp
    ], { timeout: 30 * 60 * 1000 });
    fs.copyFileSync(temp, output, fs.constants.COPYFILE_EXCL);
  } finally {
    if (graphFile) fs.unlinkSync(graphFile);
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }

  fs.writeFileSync(sidecar, manifestText, { flag: 'wx' });
  fs.writeFileSync(creditFile, creditText, { flag: 'wx' });

  const order = sequence.map(track => track.id).join(' → ');
  console.log(`已生成 ${output}`);
  console.log(`${duration}s · ${mode} · ${crossfade}s 交叉淡化 · ${sequence.length} 段`);
  console.log(`曲目：${order}`);
  console.log(`方案与署名：${sidecar} · ${creditFile}`);
});
