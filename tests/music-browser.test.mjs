import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../scripts/lib-chrome.mjs';
import { openProject } from '../scripts/lib-project.mjs';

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
  const manifest = JSON.parse(fs.readFileSync(path.join(project, 'assets/bgm.bgm.json'), 'utf8'));
  assert.equal(manifest.audioType, 'browser');
  assert.equal(manifest.duration, 600);
  assert.equal(manifest.segments.length, 11);
  assert.deepEqual(manifest.sequence.slice(0, 6), ['arpent', 'chronos', 'favorite', 'motions', 'inventing-flight', 'arpent']);
  assert.deepEqual(manifest.segments[1], { id: 'chronos', start: 58, end: 118 });
  assert.match(fs.readFileSync(path.join(project, 'assets/bgm.credits.txt'), 'utf8'), /CC0 1\.0/);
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
