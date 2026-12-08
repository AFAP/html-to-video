// 商务配乐曲库：列出曲目，或把 60 秒源片段构建成所需时长的长音轨。
// 关键点：不做 60 秒硬切循环；用等功率交叉淡化把片段接起来，长视频默认按曲目轮换。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, allowArgs, main } from './lib-cli.mjs';
import { binaries, run } from './lib-machine.mjs';
import '../workbench/tracks.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const trackDir = path.join(root, 'workbench');
const tracks = globalThis.BGM_TRACKS || [];
const byId = new Map(tracks.map(track => [track.id, track]));

function usage() {
  console.log(`用法：
  node scripts/music.mjs list
  node scripts/music.mjs build <out.m4a|out.wav> --duration 300 [--tracks arpent,chronos] [--mode rotate|loop] [--crossfade 2] [--fade 1.5] [--bitrate 128]

说明：
  list                  列出曲库
  build                 生成一条长音轨；默认轮换全部 5 首
  --duration            目标时长（秒），5–7200；5/10 分钟分别填 300/600
  --tracks              逗号分隔的曲目 id；默认全部
  --mode                rotate 轮换（默认）/ loop 单曲循环
  --crossfade           相邻片段的交叉淡化秒数，默认 2；60 秒以内的短片不使用
  --fade                开头/结尾淡入淡出秒数，默认 1.5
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

function sequenceFor(selected, duration, mode, crossfade, segmentLength) {
  const count = duration <= segmentLength ? 1 : Math.ceil((duration - crossfade) / (segmentLength - crossfade));
  return Array.from({ length: count }, (_, i) => mode === 'loop' ? selected[0] : selected[i % selected.length]);
}

function credits(sequence, duration, mode) {
  const used = [...new Set(sequence)];
  const lines = [
    'Music: FreePD (freepd.com) — CC0 1.0 Universal Public Domain Dedication.',
    'Archive: https://web.archive.org/web/20240104044209/https://freepd.com/',
    'Mirror: https://archive.org/details/freepd',
    `Generated: ${duration}s · ${mode} · 60s excerpts with equal-power crossfades.`,
    'No attribution required by CC0; credits preserved for provenance.',
    ''
  ];
  for (const track of used) {
    lines.push(`- ${track.title} — ${track.author} — ${track.category} — ${track.source}`);
  }
  lines.push('', 'Derived audio is a modification permitted by CC0 1.0. See workbench/LICENSES.md.');
  return lines.join('\n') + '\n';
}

await main(async () => {
  if (process.argv.includes('--help') || process.argv.includes('-h')) { usage(); return; }
  const o = args();
  const action = o._[0];
  if (!action || !['list', 'build'].includes(action)) { usage(); throw Error(action ? '未知子命令：' + action : '缺少子命令'); }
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

  allowArgs(o, ['tracks', 'duration', 'mode', 'crossfade', 'fade', 'bitrate']);
  if (o._.length !== 2) throw Error('build 只接受一个输出文件');
  const output = o._[1] && path.resolve(o._[1]);
  if (!output) throw Error('build 需要输出文件，例如 assets/bgm.m4a');
  const extension = path.extname(output).toLowerCase();
  if (!['.m4a', '.wav'].includes(extension)) throw Error('输出只支持 .m4a 或 .wav');
  const duration = seconds(o.duration, 60, 5, 7200, '--duration');
  const crossfade = seconds(o.crossfade, 2, 0.5, 10, '--crossfade');
  const fade = seconds(o.fade, 1.5, 0, 10, '--fade');
  const bitrate = Math.round(seconds(o.bitrate, 128, 64, 320, '--bitrate'));
  const selected = selectedTracks(o.tracks);
  const mode = o.mode || (selected.length > 1 ? 'rotate' : 'loop');
  if (!['rotate', 'loop'].includes(mode)) throw Error('--mode 使用 rotate 或 loop');
  const segmentLength = Math.min(...selected.map(track => track.duration));
  if (crossfade >= segmentLength) throw Error('--crossfade 必须小于片段时长');
  const sequence = sequenceFor(selected, duration, mode, crossfade, segmentLength);
  const fadeLength = Math.min(Math.max(fade, 0.01), duration / 4);

  const base = output.replace(/\.(m4a|wav)$/i, '');
  const sidecar = base + '.bgm.json', creditFile = base + '.credits.txt';
  for (const file of [output, sidecar, creditFile]) if (fs.existsSync(file)) throw Error('输出已存在，请使用新文件名：' + file);
  fs.mkdirSync(path.dirname(output), { recursive: true });

  const ffmpeg = binaries().ffmpeg;
  if (!ffmpeg) throw Error('缺少 FFmpeg；先运行 node scripts/doctor.mjs');
  for (const track of new Set(sequence)) {
    const file = path.join(trackDir, track.file);
    if (!fs.existsSync(file)) throw Error('曲库文件缺失：' + file);
  }

  const inputArgs = sequence.flatMap(track => ['-i', path.join(trackDir, track.file)]);
  const filters = sequence.map((track, i) =>
    `[${i}:a]aresample=48000,volume=${Number(track.gainDb || 0)}dB,aformat=channel_layouts=stereo,atrim=0:${segmentLength},asetpts=PTS-STARTPTS[s${i}]`
  );
  let previous = 's0';
  for (let i = 1; i < sequence.length; i++) {
    const name = i === sequence.length - 1 ? 'joined' : `x${i}`;
    filters.push(`[${previous}][s${i}]acrossfade=d=${crossfade}:c1=qsin:c2=qsin[${name}]`);
    previous = name;
  }
  const outFade = Math.max(0, duration - fadeLength).toFixed(3);
  filters.push(`[${previous}]afade=t=in:st=0:d=${fadeLength},afade=t=out:st=${outFade}:d=${fadeLength},alimiter=limit=0.95:level=0,atrim=0:${duration}[out]`);

  const codec = extension === '.wav'
    ? ['-c:a', 'pcm_s16le']
    : ['-c:a', 'aac', '-b:a', `${bitrate}k`, '-movflags', '+faststart'];
  try {
    run(ffmpeg, [
      '-v', 'error', '-y', ...inputArgs,
      '-filter_complex', filters.join(';'),
      '-map', '[out]', '-t', String(duration), '-ar', '48000', '-ac', '2',
      ...codec, output
    ], { timeout: 30 * 60 * 1000 });
  } catch (error) {
    if (fs.existsSync(output)) fs.unlinkSync(output);
    throw error;
  }

  fs.writeFileSync(sidecar, JSON.stringify({
    version: 1,
    duration,
    mode,
    crossfade,
    fade: fadeLength,
    bitrate: extension === '.m4a' ? bitrate : null,
    sequence: sequence.map(track => track.id),
    tracks: [...new Set(sequence)].map(track => ({
      id: track.id, title: track.title, author: track.author,
      license: track.license, source: track.source
    }))
  }, null, 2) + '\n', { flag: 'wx' });
  fs.writeFileSync(creditFile, credits(sequence, duration, mode), { flag: 'wx' });

  const order = sequence.map(track => track.id).join(' → ');
  console.log(`已生成 ${output}`);
  console.log(`${duration}s · ${mode} · ${crossfade}s 交叉淡化 · ${sequence.length} 段`);
  console.log(`曲目：${order}`);
  console.log(`方案与署名：${sidecar} · ${creditFile}`);
});
