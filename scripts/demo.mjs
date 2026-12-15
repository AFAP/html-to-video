// 一个步骤清单驱动画面、旁白、字幕与章节。预览只需 Node 和浏览器。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, allowArgs, hash, inside, main, number, readJson, writeJson } from './lib-cli.mjs';
import { prepareStory, schedule } from './lib-demo.mjs';
import { decodeSpeech, joinSpeech, synthesizeLines } from './lib-speech.mjs';
import '../templates/captions.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const usage = 'node scripts/demo.mjs story.json --out 目录 [--tts off|auto|system] [--voice 音色] [--rate -10..10] [--music 曲目ID] [--narration-only] [--update]';
const marker = '.video-output.json';
const generated = /^(?:screen-\d+\.(?:jpg|jpeg|png|webp|svg)|index\.html|player\.css|(?:captions|components|runtime|project|demo-player|narration|music)\.js|music\.preview\.(?:credits\.txt|bgm\.json)|(?:timeline|preview-assets)\.json|voice\.wav|captions\.srt|script\.md)$/;
function localFile(base, value, extensions) {
  if (typeof value !== 'string' || /^(?:[a-z]+:|[\\/])/i.test(value) || !extensions.test(value)) throw Error('请引用清单目录内支持的本地文件：' + value);
  const file = fs.realpathSync(path.resolve(base, value));
  if (!inside(base, file) || !fs.statSync(file).isFile() || !fs.statSync(file).size) throw Error('素材超出清单目录或为空：' + value);
  return file;
}

// 只接管本工具生成且未被手工修改的文件。先在独立目录完成合成，再更新项目。
function previousFiles(out, update) {
  if (!fs.existsSync(out)) return { files: {} };
  if (fs.lstatSync(out).isSymbolicLink()) throw Error('输出目录不能是符号链接');
  if (!fs.readdirSync(out).length) return { files: {} };
  if (!update || !fs.existsSync(path.join(out, marker))) throw Error('已有内容，请换新目录。重新生成同一项目时可加 --update');
  const previous = readJson(path.join(out, marker));
  if (previous.generator !== 'html-to-video/demo/1' || !previous.files) throw Error('输出目录缺少有效生成记录');
  for (const [name, digest] of Object.entries(previous.files)) {
    const file = path.join(out, name);
    if (!generated.test(name) || !inside(out, file) || !fs.existsSync(file) ||
        !fs.lstatSync(file).isFile() || hash(fs.readFileSync(file)) !== digest) {
      throw Error('生成文件有手工改动或缺失，请保留原目录并换新 --out：' + name);
    }
  }
  return previous;
}
function publish(tmp, out, previous, settings) {
  const files = {};
  for (const name of fs.readdirSync(tmp)) {
    if (!Object.hasOwn(previous, name) && fs.existsSync(path.join(out, name))) throw Error('目标文件已存在：' + name);
    files[name] = hash(fs.readFileSync(path.join(tmp, name)));
  }
  fs.mkdirSync(out, { recursive: true });
  for (const [name, digest] of Object.entries(files)) {
    if (previous[name] !== digest) fs.renameSync(path.join(tmp, name), path.join(out, name));
  }
  for (const name of Object.keys(previous)) if (!Object.hasOwn(files, name)) fs.unlinkSync(path.join(out, name));
  writeJson(path.join(out, marker), { generator: 'html-to-video/demo/1', settings, files });
}

await main(() => {
  const o = args(undefined, ['narration-only', 'update', 'help']);
  allowArgs(o, ['out', 'tts', 'voice', 'rate', 'music', 'narration-only', 'update', 'help']);
  if (o.help) { console.log(usage); return; }
  if (o._.length !== 1 || !o.out) throw Error(usage);
  const input = fs.realpathSync(o._[0]), base = path.dirname(input);
  const out = path.resolve(o.out), parent = path.dirname(out);
  if (inside(out, input)) throw Error('请将生成目录和原始文稿分开');
  const { files: previous, settings: saved = {} } = previousFiles(out, o.update);
  if (Object.keys(previous).length && Object.hasOwn(previous, 'index.html') === !!o['narration-only']) {
    throw Error('切换网页与纯讲解模式请使用新的 --out 目录');
  }
  const tts = o.tts ?? (o.voice || o.rate ? 'auto' : saved.tts ?? 'off');
  if (!['off', 'auto', 'system'].includes(tts)) throw Error('--tts 使用 off、auto 或 system');
  if (tts === 'off' && (o.voice || o.rate)) throw Error('--voice 和 --rate 需要启用语音');
  const voice = o.voice ?? saved.voice;
  if (voice != null && typeof voice !== 'string') throw Error('音色名称需要字符串');
  const rate = number(o.rate ?? saved.rate, 0, -10, 10, '--rate');
  if (!Number.isInteger(rate)) throw Error('--rate 需要整数');
  o.music = o.music === 'off' ? undefined : o.music ?? saved.music;
  if (o.music && !/^[a-z0-9-]+(?:,[a-z0-9-]+)*$/i.test(o.music)) throw Error('--music 需要曲目 ID 或 off');
  const source = readJson(input), story = prepareStory(source, o['narration-only']);
  const images = new Map(), screens = Object.create(null);
  if (!o['narration-only']) for (const { screen } of story.steps) {
    const file = localFile(base, source.screens[screen], /\.(png|jpe?g|webp|svg)$/i);
    if (!images.has(file)) images.set(file, `screen-${images.size + 1}${path.extname(file).toLowerCase()}`);
    screens[screen] = images.get(file);
  }
  const clips = story.steps.map(s => s.voiceFile == null ? null : decodeSpeech(fs.readFileSync(localFile(base, s.voiceFile, /\.wav$/i))));
  const lines = story.steps.map((s, i) => clips[i] ? null : s.say);
  if (tts !== 'off' && lines.some(Boolean)) {
    const result = synthesizeLines(lines, { lang: story.lang, voice, rate }, path.join(parent, '.cache', 'video-voice'));
    if (result.error && tts === 'system') throw result.error;
    if (result.error) console.warn(`本机语音不可用，未配音的步骤使用字幕：${result.error.message}`);
    result.clips.forEach((clip, i) => { if (clip) clips[i] = clip; });
    console.log(`本机配音：新生成 ${result.generated} 句，缓存命中 ${result.reused} 句`);
  }
  const timeline = schedule(story, clips);
  const voiced = clips.filter(Boolean).length;
  const audio = voiced ? { src: 'voice.wav' } : undefined;
  const gaps = clips.flatMap((clip, i) => clip ? [] : [i + 1]);
  const status = voiced ? `旁白 ${voiced}/${clips.length} 段` +
    (gaps.length ? `，第 ${gaps.join('、')} 步仅字幕` : '') : '字幕版，无旁白';
  const plan = { ...timeline, audio, status, music: o.music };
  fs.mkdirSync(parent, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(parent, '.work-demo-'));
  const write = (name, data) => fs.writeFileSync(path.join(tmp, name), data);
  try {
    if (voiced) write('voice.wav', joinSpeech(timeline.steps, clips, timeline.duration));
    if (o.music) {
      const params = [path.join(root, 'scripts/music.mjs'), 'preview', path.join(tmp, 'music.js'),
        '--duration', String(plan.duration), '--tracks', o.music, '--music-gain', '0.26'];
      if (voiced) params.push('--voice', path.join(tmp, 'voice.wav'));
      execFileSync(process.execPath, params, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    }
    writeJson(path.join(tmp, 'timeline.json'), plan);
    write('captions.srt', globalThis.VideoCaptions.toSrt(plan.captions));
    const script = [`# ${story.title}`, '', status + (o.music ? ' · 配乐 ' + o.music : ''), ''];
    for (const [i, s] of timeline.steps.entries()) {
      script.push(`## ${i + 1}. ${s.title}（${s.start.toFixed(2)}–${s.end.toFixed(2)} 秒）`, '', s.text, '');
      if (story.steps[i].say !== s.text) script.push('口播稿　' + story.steps[i].say, '');
    }
    write('script.md', script.join('\n'));
    write('narration.js', `window.VIDEO_NARRATION = ${JSON.stringify(plan, null, 2)};\n` +
      (o.music ? 'window.VIDEO_NARRATION.audio = window.VIDEO_BGM_AUDIO;\n' : ''));
    if (!o['narration-only']) {
      for (const [file, name] of images) fs.copyFileSync(file, path.join(tmp, name));
      for (const name of ['runtime.js', 'player.css', 'captions.js', 'components.js']) {
        fs.copyFileSync(path.join(root, 'templates', name), path.join(tmp, name));
      }
      fs.copyFileSync(path.join(root, 'references/demo-player.js'), path.join(tmp, 'demo-player.js'));
      const html = fs.readFileSync(path.join(root, 'templates/index.html'), 'utf8');
      const scripts = [...(o.music ? ['music.js'] : []), 'narration.js', 'demo-player.js', 'project.js'];
      write('index.html', html.replace('<script src="project.js"></script>', scripts.map(name => `<script src="${name}"></script>`).join('\n  ')));
      const spec = { title: story.title, format: story.format, simulated: story.simulated, screens };
      write('project.js', `window.VIDEO_PROJECT = VideoDemo.create(${JSON.stringify(spec, null, 2)}, window.VIDEO_NARRATION);\n`);
      writeJson(path.join(tmp, 'preview-assets.json'), [...images.values(), ...(voiced ? ['voice.wav'] : [])]);
    }
    publish(tmp, out, previous, { format: story.format, tts, voice, rate, music: o.music });
    console.log(`${status} · ${timeline.duration.toFixed(2)} 秒 · ${story.steps.length} 步\n${path.join(out, o['narration-only'] ? 'timeline.json' : 'index.html')}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
