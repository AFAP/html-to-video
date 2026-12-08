import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../scripts/lib-chrome.mjs';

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

    fs.writeFileSync(shot, await page.screenshot());
    assert.deepEqual(page.errors, []);
  } finally {
    await browser.close();
  }
});
