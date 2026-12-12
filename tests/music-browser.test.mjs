import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../scripts/lib-chrome.mjs';
import { openProject, playbackCheck, frame } from '../scripts/lib-project.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const pageFile = path.join(root, 'workbench/index.html');
const shot = path.join(root, '.test-output', 'music-workbench.png');

test('配乐曲库：5 首试听、选曲、时长与命令生成', { timeout: 30000 }, async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.viewport(1440, 1200);
    await page.goto(pathToFileURL(pageFile).href);
    await new Promise(resolve => setTimeout(resolve, 300));

    const initial = await page.eval(() => ({
      tracks: window.BGM_TRACKS?.map(t => t.id) || [],
      cards: document.querySelectorAll('.card').length,
      audio: document.querySelectorAll('audio').length,
      checked: document.querySelectorAll('.card input[type=checkbox]:checked').length,
      command: document.getElementById('command').textContent,
      selections: document.getElementById('selection-note').textContent
    }));
    assert.deepEqual(initial.tracks, ['arpent', 'chronos', 'favorite', 'motions', 'inventing-flight']);
    assert.equal(initial.cards, 5);
    assert.equal(initial.audio, 5);
    assert.equal(initial.checked, 5);
    assert.match(initial.command, /--duration 300/);
    assert.match(initial.command, /--mode rotate/);
    assert.match(initial.selections, /已选 5 首/);

    const audio = await page.eval(async () => {
      const element = document.querySelector('audio');
      await new Promise(resolve => {
        if (element.readyState >= 1) return resolve();
        element.addEventListener('loadedmetadata', resolve, { once: true });
        element.addEventListener('error', resolve, { once: true });
        element.load();
      });
      return { src: element.getAttribute('src'), duration: element.duration, readyState: element.readyState, error: element.error && element.error.code };
    });
    assert.equal(audio.src, 'arpent.m4a');
    assert.ok(Math.abs(audio.duration - 60) < 0.2, '试听源应为 60 秒');
    assert.ok(audio.readyState >= 1);
    assert.equal(audio.error, null);

    await page.eval(() => {
      document.querySelector('[data-duration="600"]').click();
      const checkbox = document.querySelector('.card input[type=checkbox]');
      checkbox.checked = false;
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('mode').value = 'loop';
      document.getElementById('mode').dispatchEvent(new Event('change', { bubbles: true }));
    });
    const changed = await page.eval(() => ({
      command: document.getElementById('command').textContent,
      selections: document.getElementById('selection-note').textContent,
      checked: document.querySelectorAll('.card input[type=checkbox]:checked').length
    }));
    assert.equal(changed.checked, 4);
    assert.match(changed.command, /--duration 600/);
    assert.match(changed.command, /--tracks chronos,favorite,motions,inventing-flight/);
    assert.match(changed.command, /--mode loop/);
    assert.match(changed.selections, /已选 4 首/);

    const previewCommand = await page.eval(() => {
      const output = document.getElementById('output');
      output.value = 'output/my video/assets/bgm.js';
      output.dispatchEvent(new Event('input'));
      return document.getElementById('command').textContent;
    });
    assert.match(previewCommand, /^node scripts\/music\.mjs preview "output\/my video\/assets\/bgm\.js" --duration 600/);
    const remix = await page.eval(() => {
      document.querySelector('[data-duration="30"]').click();
      const button = document.querySelector('#shuffle');
      button.click();
      const before = document.querySelector('#arrangement').textContent;
      button.click();
      return [before, document.querySelector('#arrangement').textContent, document.querySelector('#command').textContent];
    });
    assert.notEqual(remix[0], remix[1]);
    assert.match(remix[2], /--mode remix .*--seed 3/);

    fs.writeFileSync(shot, await page.screenshot());
    assert.deepEqual(page.errors, []);
  } finally {
    await browser.close();
  }
});

test('无 FFmpeg/ffprobe 的 10 分钟轮换配乐从 file:// 加载并播放', { timeout: 45000 }, async () => {
  const testRoot = path.join(root, '.test-output');
  fs.mkdirSync(testRoot, { recursive: true });
  const work = fs.mkdtempSync(path.join(testRoot, 'preview-bgm-'));
  const project = path.join(work, 'preview'), out = path.join(project, 'assets/bgm.js');
  const cli = (...argv) => {
    const result = spawnSync(process.execPath, argv, {
      cwd: root, encoding: 'utf8', windowsHide: true,
      env: { ...process.env, CHROME_PATH: path.join(work, 'no-browser'), FFMPEG: path.join(work, 'no-ffmpeg'), FFPROBE: path.join(work, 'no-ffprobe') }
    });
    assert.equal(result.status, 0, result.stderr);
  };
  cli('scripts/init.mjs', project, '--duration', '600');
  cli('scripts/music.mjs', 'preview', out, '--duration', '600', '--mode', 'rotate', '--crossfade', '2', '--fade', '2');
  const manifest = JSON.parse(fs.readFileSync(path.join(project, 'assets/bgm.preview.bgm.json'), 'utf8'));
  assert.equal(manifest.audioType, 'browser');
  assert.equal(manifest.duration, 600);
  assert.equal(manifest.segments.length, 11);
  assert.deepEqual(manifest.sequence.slice(0, 6), ['arpent', 'chronos', 'favorite', 'motions', 'inventing-flight', 'arpent']);
  assert.deepEqual(manifest.segments[1], { id: 'chronos', start: 58, end: 118 });
  assert.match(fs.readFileSync(path.join(project, 'assets/bgm.preview.credits.txt'), 'utf8'), /CC0 1\.0/);
  assert.equal(fs.existsSync(path.join(project, 'assets/bgm.m4a')), false);

  const entry = path.join(project, 'index.html'), source = path.join(project, 'project.js');
  fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8').replace('  <script src="project.js">', '  <script src="assets/bgm.js"></script>\n  <script src="project.js">'));
  fs.appendFileSync(source, '\nwindow.VIDEO_PROJECT.audio = window.VIDEO_BGM_AUDIO;\n');
  const reportDir = path.join(work, 'check');
  cli('scripts/check.mjs', project, '--quick', '--out', reportDir);
  const report = JSON.parse(fs.readFileSync(path.join(reportDir, 'check-report.json'), 'utf8'));
  assert.equal(report.verification, 'static-only');
  assert.ok(report.static.resources.includes('assets/bgm.js'));

  const browser = await launch();
  try {
    const { page, meta } = await openProject(browser, entry, 'landscape', false);
    assert.equal(meta.audio.type, 'generated');
    const result = await page.eval(async () => {
      await window.video.seek(59);
      await window.video.play();
      const playing = window.video.state.playing;
      window.video.pause();
      async function pcm(offset, size) {
        const bytes = Uint8Array.from(atob(await window.video.audioChunk(offset, size)), c => c.charCodeAt(0));
        return new DataView(bytes.buffer);
      }
      async function amplitude(seconds) {
        const frames = 2400;
        const samples = await pcm(44 + Math.round(seconds * 24000) * 4, frames * 4);
        let sum = 0;
        for (let i = 0; i < frames; i++) sum += samples.getInt16(i * 4, true) ** 2;
        return Math.sqrt(sum / frames);
      }
      const length = await window.video.audioLength(), header = await pcm(0, 44);
      return {
        playing, status: document.getElementById('status').textContent,
        length, rate: header.getUint32(24, true), channels: header.getUint16(22, true),
        overlap: await amplitude(59), tail: await amplitude(599.9), beforeTail: await amplitude(597.5)
      };
    });
    assert.equal(result.playing, true);
    assert.doesNotMatch(result.status, /音频未能播放/);
    assert.equal(result.length, 44 + 600 * 24000 * 4);
    assert.equal(result.rate, 24000);
    assert.equal(result.channels, 2);
    assert.ok(result.overlap > 100, '交叠区可试听');
    assert.ok(result.tail < result.beforeTail * 0.2, '结尾按计划淡出');
    assert.deepEqual(page.errors, []);
  } finally { await browser.close(); }
});

test('无 FFmpeg 的旁白避让与试听、变速、逐帧和音频故障', { timeout: 55000 }, async () => {
  const work = fs.mkdtempSync(path.join(root, '.test-output', 'voice-'));
  const project = path.join(work, 'demo'), file = path.join(project, 'index.html');
  const voice = path.join(work, 'voice.wav'), wav = Buffer.alloc(44 + 48000);
  wav.write('RIFF'); wav.write('WAVEfmt ', 8); wav.write('data', 36);
  for (const [i,n] of [[4,wav.length-8],[16,16],[24,24000],[28,48000],[40,48000]]) wav.writeUInt32LE(n, i);
  for (const [i,n] of [[20,1],[22,1],[32,2],[34,16]]) wav.writeUInt16LE(n,i);
  for (let i = 0; i < 24000; i++) wav.writeInt16LE(4000 * Math.sin(i * 2 * Math.PI * 440 / 24000), 44 + i * 2);
  fs.writeFileSync(voice, wav);
  const cli = (...args) => {
    const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', windowsHide: true,
      env: { ...process.env, FFMPEG: path.join(work,'none'), FFPROBE: path.join(work,'none') } });
    assert.equal(r.status, 0, r.stderr);
  };
  cli('scripts/init.mjs', project, '--fps', '60', '--duration', '20');
  cli('scripts/music.mjs', 'preview', path.join(project,'score.js'), '--duration', '20', '--mode', 'remix',
    '--seed', '12', '--voice', voice, '--voice-start', '1', '--duck', '.25');
  fs.writeFileSync(file, fs.readFileSync(file,'utf8').replace('<script src="project.js">','<script src="score.js"></script><script src="project.js">'));
  const js = path.join(project,'project.js');
  fs.appendFileSync(js, '\nwindow.VIDEO_PROJECT.audio=window.VIDEO_BGM_AUDIO;\nwindow.Audio=class extends Audio {constructor(){super(); window.playerAudio=this;}};\n');
  const browser = await launch();
  try {
    const { page } = await openProject(browser, file, 'landscape', false);
    const samples = await page.eval(async () => {
      const audio = VIDEO_BGM_AUDIO;
      const bytes = async () => new Int16Array(await audio.synthesize(), 44);
      const ducked = await bytes();
      audio.mix.music = 0;
      const voice = await bytes();
      audio.mix.music = 1; audio.mix.voice = 0;
      const plain = await bytes();
      audio.mix.voice = 1;
      function ratio(t) {
        let a = 0, b = 0;
        for (let i = t * 48000; i < (t + .15) * 48000; i++) {
          a += (ducked[i] - voice[i]) ** 2; b += plain[i] ** 2;
        }
        return Math.sqrt(a / b);
      }
      return [ratio(.5),ratio(1.5),ratio(3.5),ratio(8.5)];
    });
    assert.ok(samples[0] > .99 && samples[1] < .26 && samples[1] > .24 && samples[2] > .99 && samples[3] > .99, samples.join());
    const controls = await page.eval(async () => {
      const el = id => document.getElementById(id);
      const key = code => document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:code,code,bubbles:true,cancelable:true}));
      const wait = () => new Promise(requestAnimationFrame);
      const idle = async () => { while (video.state.busy || video.state.starting) await wait(); };
      el('mute').click();
      el('speed').value = '2'; el('speed').dispatchEvent(new Event('change'));
      await video.play();
      const muted = playerAudio.muted && video.state.muted;
      const start = performance.now();
      while (performance.now() - start < 350) await wait();
      const speed = video.state.time / ((performance.now()-start)/1000);
      const before = video.state.time;
      video.setRate(.5);
      const same = before === video.state.time && playerAudio.playbackRate === .5;
      el('play').focus(); key('ArrowRight'); await idle();
      const atPause = video.state.frame === Math.floor(before * 60 + 1e-7) + 1 && !video.state.playing;
      await video.seek(1); el('progress').focus();
      for (let i = 0; i < 10; i++) key('ArrowRight');
      key('ArrowLeft'); await idle();
      const moved = video.state.time;
      await video.seek(20); key('ArrowLeft'); await idle();
      const last = video.state.frame;
      await video.seek(0); key('ArrowLeft'); await idle();
      const first = video.state.frame;
      el('mute').click();
      el('music-gain').value = '.4'; el('music-gain').dispatchEvent(new Event('change'));
      await video.play(); video.pause();
      return { muted, speed, same, atPause, moved, first, last, adjusted:VIDEO_BGM_AUDIO.mix.music, rate:playerAudio.playbackRate,
        status:el('status').textContent, mixer:!el('mixer').hidden, audioError:video.state.audioError };
    });
    const { speed, ...rest } = controls;
    assert.ok(speed > 1.15 && speed < 2.2, JSON.stringify(controls));
    assert.deepEqual(rest, { muted:true, same:true, atPause:true, moved:69/60, first:0, last:1198, adjusted:.4, rate:.5, status:'', mixer:true, audioError:null });
    assert.deepEqual(page.errors, []);
    fs.appendFileSync(js, '\nwindow.VIDEO_PROJECT.audio={async synthesize(){throw Error("bad media")}};\n');
    const bad = await openProject(browser, file, 'landscape', false);
    await assert.rejects(playbackCheck(bad), /bad media/);
  } finally { await browser.close(); }
});

test('图表、时间轴、运镜、转场与逐字动画支持回跳', { timeout: 30000 }, async () => {
  const project = fs.mkdtempSync(path.join(root, '.test-output', 'layers-'));
  fs.cpSync(path.join(root,'templates'),project,{recursive:true});
  fs.writeFileSync(path.join(project,'project.js'), [
    'let scene; window.VIDEO_PROJECT={duration:6,theme:"paper",',
    'async setup(ctx){ scene=VideoComponents.create(ctx.stage,ctx);',
    '["bar","pie","line"].forEach((kind,i)=>scene.chart({kind,items:[{label:"A",value:1},{label:"B",value:2}],rect:{x:.04+i*.32,y:.04,width:.29,height:.28}}));',
    'scene.timeline({start:0,end:5,items:[{at:0,label:"start"},{at:2,label:"end"}],rect:{x:.1,y:.4,width:.8,height:.2}});',
    'scene.typewriter({text:"hello world",highlight:"world",start:0,end:6,camera:{to:{x:.1,zoom:1.3}},rect:{x:.1,y:.7,width:.8,height:.2}});',
    '["wipe","iris","fade"].forEach((kind,i)=>scene.transition({kind,start:2+i,end:3+i}));await scene.ready();},render(t){scene.render(t)}};'
  ].join('\n'));
  const browser = await launch();
  try {
    const p = await openProject(browser, path.join(project,'index.html'), 'landscape', true);
    const a = await frame(p,30);
    assert.notDeepEqual(a, await frame(p,75));
    assert.deepEqual(a, await frame(p,30));
    assert.equal(await p.page.eval('document.querySelectorAll("[data-video-component=chart] canvas").length'),3);
  } finally { await browser.close(); }
});
