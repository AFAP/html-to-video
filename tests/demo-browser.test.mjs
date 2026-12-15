import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readJson, writeJson, hash } from '../scripts/lib-cli.mjs';
import { launch } from '../scripts/lib-chrome.mjs';
import { openProject, frame, playbackCheck } from '../scripts/lib-project.mjs';
import { verify } from '../scripts/lib-verify.mjs';
import { binaries, run } from '../scripts/lib-machine.mjs';
import { decodeSpeech } from '../scripts/lib-speech.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const base = path.join(root, '.test-output');
fs.mkdirSync(base, { recursive: true });
const work = fs.mkdtempSync(path.join(base, 'demo-'));
const cli = (...args) => execFileSync(process.execPath, args, { cwd: root, windowsHide: true, timeout: 150000, encoding: 'utf8' });
const demo = (file, folder) => cli('scripts/demo.mjs', file, '--out', folder);

test('演示可乱序逐帧定位，竖屏长截图的滚动、轻点及键盘提示可回放', { timeout: 60000 }, async () => {
  const project = path.join(work, 'mobile');
  const rect = { x: .5, y: .92, width: .45, height: .06 };
  fs.writeFileSync(path.join(work, 'long.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="2000"><rect width="460" height="2000" fill="white"/><rect y="1700" width="460" height="300" fill="#1cc05e"/></svg>');
  const story = path.join(work, 'mobile.json');
  writeJson(story, { title: '系统设置', format: 'portrait', screens: { mobile: 'long.svg' },
    steps: [
      { screen: 'mobile', action: 'scroll', rect, label: '偏好' },
      { screen: 'mobile', action: 'tap', rect, label: '偏好' },
      { screen: 'mobile', action: 'key', keys: '⌘ S', label: '保存' }
    ] });
  demo(story, project);
  const browser = await launch();
  try {
    const p = await openProject(browser, path.join(project, 'index.html'), 'portrait', false);
    await playbackCheck(p);
    const boxes = await p.page.eval(async () => {
      const g = document.querySelector('#stage canvas').getContext('2d');
      const draw = g.drawImage, positions = [];
      g.drawImage = function (image, ...coords) { positions.push(coords); draw.call(this, image, ...coords); };
      const cut = window.video.meta.chapters[1].at;
      try {
        await window.video.render(cut - .01);
        await window.video.render(cut + 1.5);
      } finally { g.drawImage = draw; }
      return positions;
    });
    assert.equal(boxes.length, 2);
    assert.deepEqual(boxes[0], boxes[1], '滚动后轻点同一目标时截图尺寸及位置均应保持不变');
    assert.ok(boxes[0][2] > 950);
    const a = await frame(p, 0);
    const b = await frame(p, p.meta.frames - 5);
    const c = await frame(p, Math.floor(p.meta.chapters[1].at * 30 + 42));
    assert.notDeepEqual(hash(a), hash(b));
    assert.notDeepEqual(hash(b), hash(c));
    assert.equal(hash(a), hash(await frame(p, 0)));
  } finally { await browser.close(); }
});

test('并行按章导出中间镜头，校验原片画面、PCM、字幕、区间指纹和批量验收', { timeout: 180000 }, async () => {
  const input = readJson(path.join(root, 'references/demo-expense.json'));
  for (const file of Object.values(input.screens)) fs.copyFileSync(path.join(root, 'references', file), path.join(work, file));
  const { ffmpeg } = binaries();
  for (const freq of [330, 660]) run(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${freq}:sample_rate=24000:duration=1.2`, path.join(work, freq + '.wav')]);
  input.fps = 24;
  input.steps.forEach((s, i) => { s.voiceFile = i === 2 ? '660.wav' : '330.wav'; s.duration = 2; });
  const file = path.join(work, 'input.json'), project = path.join(work, 'pc'), out = path.join(work, 'chapter');
  writeJson(file, input); demo(file, project);
  const argv = ['scripts/export.mjs', project, '--jobs', '2', '--chapter', '填写报销事由', '--preset', 'ultrafast', '--out', out];
  cli(...argv);
  const report = readJson(path.join(out, 'render.json'));
  // 九个汉字的输入动作需要额外停留，2 秒是下限。实排 60 帧。
  assert.equal(report.status, 'complete'); assert.equal(report.frames, 60);
  assert.equal(report.clip.startFrame, 96);
  assert.deepEqual(report.chapters, [{ at: 0, title: '填写报销事由' }]);
  assert.equal(report.captions.length, 1);
  const srt = fs.readFileSync(path.join(out, 'captions.srt'), 'utf8');
  assert.match(srt, /00:00:00,000/); assert.match(srt, /资料印刷/); assert.doesNotMatch(srt, /右上角/);
  const browser = await launch();
  try {
    const p = await openProject(browser, path.join(project, 'index.html'), 'landscape');
    for (const n of [0, 21, 34, 59]) assert.equal(hash(await frame(p, 96 + n)), report.frameHashes[n]);
  } finally { await browser.close(); }
  const track = decodeSpeech(fs.readFileSync(path.join(out, 'master.wav')));
  let zeros = 0;
  for (let k = 1; k < track.samples; k++) if (track.pcm.readInt16LE(k * 4) > 0 && track.pcm.readInt16LE(k * 4 - 4) <= 0) zeros++;
  assert.ok(Math.abs(zeros - 660 * 1.2) < 12, '截取的声音应为第三步而非片头 ' + zeros);
  assert.equal(track.duration, 2.5);
  const result = readJson(path.join(out, 'verify-report.json'));
  assert.equal(result.checks.filter(c => c.name.startsWith('样本帧')).length, report.samples.length);
  assert.equal(result.ok, true);
  assert.throws(() => cli(...argv.map(x => x === '填写报销事由' ? '2' : x), '--resume'), /无法续跑/);
  const sample = path.join(out, report.samples[0].file);
  fs.copyFileSync(path.join(out, report.samples.at(-1).file), sample);
  assert.equal(verify(out).ok, false, '篡改样本必须被批量验收发现');
});
