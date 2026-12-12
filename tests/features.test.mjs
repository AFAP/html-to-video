import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import '../templates/captions.js';
import '../templates/components.js';
import { staticCheck } from '../scripts/lib-static-check.mjs';
import { sampleFrames } from '../scripts/lib-project.mjs';
import { hash, inside } from '../scripts/lib-cli.mjs';
import { planMix } from '../scripts/lib-audio.mjs';
import { projectSnapshot, fingerprint, assertResume, validFrame, estimateFrames, acquireLock } from '../scripts/lib-render-state.mjs';
const C = globalThis.VideoCaptions, root = fileURLToPath(new URL('../', import.meta.url));
function temp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'h2v-feature-')); }
function clean(dir) { assert.ok(inside(os.tmpdir(), dir) && path.basename(dir).startsWith('h2v-feature-')); fs.rmSync(dir, { recursive: true, force: true }); }
test('运镜按绝对时间采样，拍点跟随片段偏移并区分未知节拍', () => {
  const { cameraAt, beatAt } = globalThis.VideoComponents;
  const camera = { start: 1, end: 3, to: { zoom: 2, x: .4, blur: 6 } };
  assert.deepEqual(cameraAt(2, camera, .5), { x: .1, y: 0, zoom: 1.25, rotate: 0, blur: 3 });
  const score = { segments: [{ start: 0, end: 5 }, { start: 4, end: 8, bpm: 120, offset: 2, beatOffset: .2 }] };
  assert.equal(beatAt(3, score), null);
  assert.equal(beatAt(4.2, score).pulse, 1);
  assert.ok(Math.abs(beatAt(4.45, score).phase - .5) < 1e-7);
  assert.equal(beatAt(8, score), null);
});
test('标准模板静态检查识别丢失的入口、脚本顺序和必需控件', () => {
  const dir = temp();
  try {
    const target = path.join(dir, 'demo'), entry = path.join(target, 'index.html');
    fs.cpSync(path.join(root, 'templates'), target, { recursive: true });
    const original = fs.readFileSync(entry, 'utf8');
    assert.deepEqual(staticCheck(entry).issues, []);
    for (const script of ['project.js', 'runtime.js']) {
      fs.writeFileSync(entry, original.replace('<script src="' + script + '"></script>', ''));
      assert.ok(staticCheck(entry).issues.some(x => x.includes(script)));
    }
    fs.writeFileSync(entry, original.replace('project.js', 'swap').replace('runtime.js', 'project.js').replace('swap', 'runtime.js'));
    assert.match(staticCheck(entry).issues.join(), /先于/);
    fs.writeFileSync(entry, original.replace('id="restart"', 'id="backup"'));
    assert.match(staticCheck(entry).issues.join(), /restart/);
  } finally { clean(dir); }
});
test('字幕 SRT/JSON 往返、多行、重叠及结束边界一致', () => {
  const source = '\uFEFF1\r\n00:00:00,250 --> 00:00:01,000\r\n你好\r\n第二行\r\n\r\n2\r\n00:00:01,000 --> 00:00:02,125\r\nWorld\r\n';
  const cues = C.parseSrt(source);
  assert.equal(cues[0].text, '你好\n第二行');
  assert.deepEqual(C.parseSrt(C.toSrt(cues)), cues);
  assert.equal(C.active(cues, 1)[0].text, 'World');
  assert.equal(C.active(cues, 2.125).length, 0);
  assert.equal(C.active([...cues, { start: 0.5, end: 1.5, text: '重叠' }], 0.75).length, 2);
  assert.match(C.toVtt(cues), /^WEBVTT\n\n00:00:00\.250/);
  assert.throws(() => C.normalize([{ start: 1, end: 1, text: 'x' }]));
  assert.throws(() => C.normalize(cues, 2));
  assert.throws(() => C.parseSrt('1\n00:61:00,000 --> 00:62:00,000\nx'));
  const samples = sampleFrames({ frames: 90, fps: 30, duration: 3, chapters: [], captions: [{ start: 1, end: 2 }] });
  for (const n of [29, 30, 59, 60]) assert.ok(samples.includes(n));
});
test('模板全屏复用底部控制条，窗口与全屏样式保持一致', () => {
  const html = fs.readFileSync(path.join(root, 'templates/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'templates/player.css'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'templates/runtime.js'), 'utf8');
  assert.ok(!html.includes('fs-scrubber'), '全屏不应再有第二套控制条');
  assert.ok(html.includes('<section id="controls" aria-label="播放控制">'));
  assert.ok(css.includes('#controls{display:flex;align-items:center;gap:10px;margin-top:14px;padding:8px 12px;background:rgba(255,255,255,.82);border:1px solid #d5dde8;border-radius:10px}'), '控制条在窗口态就应有统一卡片样式');
  assert.ok(css.includes('#player:fullscreen .toolbar,#player:fullscreen #chapters,#player:fullscreen #status,#player:fullscreen .hint{display:none}'));
  assert.ok(!css.includes('#player:fullscreen #controls{display:none'));
  assert.ok(css.includes('#player:fullscreen #controls{position:absolute;left:50%;bottom:max(16px'));
  assert.ok(css.includes('#player:fullscreen #controls.is-visible{opacity:1;visibility:visible'));
  assert.ok(css.includes('#player:fullscreen #viewport{position:absolute;inset:0'));
  assert.ok(!css.includes('#fs-'), '不应保留第二套浮条样式');
  assert.match(js, /const controls = document\.getElementById\('controls'\)/);
  assert.match(js, /function showControls\(\)/);
  assert.match(js, /controls\.addEventListener\('pointerenter'/);
  assert.match(js, /syncFullscreenButton/);
  assert.match(js, /'退出全屏'/);
  assert.match(js, /document\.addEventListener\('fullscreenchange'/);
  assert.ok(!js.includes('fs-scrubber'));
});
test('模板占位参数未替换时可直接双击预览', () => {
  const source = fs.readFileSync(path.join(root, 'templates/project.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox, { timeout: 1000 });
  const project = sandbox.window.VIDEO_PROJECT;
  assert.equal(project.title, 'HTML 视频模板');
  assert.equal(project.defaultFormat, 'landscape');
  assert.deepEqual([...project.formats], ['landscape']);
  assert.equal(project.fps, 30);
  assert.equal(project.duration, 8);
});
test('字幕转换可直接加载到 file:// 项目，拒绝覆盖输出', () => {
  const dir = temp();
  try {
    const input = path.join(dir, '字幕.srt'), out = path.join(dir, '字幕.js');
    fs.writeFileSync(input, '1\n00:00:00,000 --> 00:00:01,000\n你好\n');
    const call = () => spawnSync(process.execPath, ['scripts/captions.mjs', input, '--out', out], { cwd: root, encoding: 'utf8', windowsHide: true });
    assert.equal(call().status, 0);
    assert.match(fs.readFileSync(out, 'utf8'), /window.VIDEO_CAPTIONS =/);
    const before = fs.readFileSync(out); assert.notEqual(call().status, 0); assert.deepEqual(fs.readFileSync(out), before);
  } finally { clean(dir); }
});
test('无浏览器时快检写静态报告并识别缺失的动态资源', () => {
  const dir = temp();
  try {
    const project = path.join(dir, 'preview'), reportDir = path.join(dir, 'report');
    const run = (...args) => spawnSync(process.execPath, args, {
      cwd: root, encoding: 'utf8', windowsHide: true,
      env: { ...process.env, CHROME_PATH: path.join(dir, 'browser-unavailable'), FFMPEG: path.join(dir, 'no-ffmpeg'), FFPROBE: path.join(dir, 'no-ffprobe') }
    });
    assert.equal(run('scripts/init.mjs', project).status, 0);
    fs.writeFileSync(path.join(project, 'preview-assets.json'), '["cover.svg"]');
    fs.writeFileSync(path.join(project, 'cover.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const check = flag => run('scripts/check.mjs', project, '--out', reportDir, flag);
    const readReport = () => JSON.parse(fs.readFileSync(path.join(reportDir, 'check-report.json'), 'utf8'));
    const quick = check('--quick');
    assert.equal(quick.status, 0, quick.stderr);
    const report = readReport();
    assert.equal(report.verification, 'static-only');
    assert.match(report.browserError, /CHROME_PATH/);
    assert.equal(report.playback, undefined);
    assert.ok(report.static.resources.includes('cover.svg'));
    assert.ok(report.static.resources.includes('project.js'));
    fs.unlinkSync(path.join(project, 'cover.svg'));
    assert.equal(check('--static').status, 1);
    assert.match(readReport().error, /cover\.svg.*找不到资源/);
    assert.equal(readReport().browserError, undefined);
  } finally { clean(dir); }
});
test('混音规划保留素材起点、裁剪、循环、淡入淡出，并仅压低配乐', () => {
  const dir = temp();
  try {
    fs.writeFileSync(path.join(dir, 'voice.wav'), 'fixture'); fs.writeFileSync(path.join(dir, 'music.wav'), 'fixture');
    const config = { duration: 5, tracks: [{ src: 'voice.wav', role: 'narration', start: 1, trim: 0.2, duration: 1, volume: 0.8 }, { src: 'music.wav', role: 'music', loop: true, fadeIn: 0.2, fadeOut: 0.3 }] };
    const p = planMix(config, dir, () => 2);
    assert.equal(p.tracks[0].duration, 1);
    assert.match(p.filter, /atrim=start=0.2:duration=1/);
    assert.match(p.filter, /adelay=delays=48000S:all=1/);
    assert.match(p.filter, /afade=t=out:st=4.7:d=0.3/);
    assert.match(p.filter, /\[music\]\[voiceSide\]sidechaincompress/);
    assert.ok(p.inputArgs.includes('-stream_loop'));
    assert.doesNotMatch(planMix({ ...config, ducking: false }, dir, () => 2).filter, /sidechaincompress/);
    assert.throws(() => planMix({ duration: 1, tracks: [{ src: '../outside.wav' }] }, dir, () => 2));
    assert.throws(() => planMix({ duration: 1, tracks: [{ src: 'voice.wav', volume: -1 }] }, dir, () => 2));
  } finally { clean(dir); }
});
test('续跑指纹覆盖素材、排除自己的输出，参数变化拒绝复用', async () => {
  const dir = temp();
  try {
    const out = path.join(dir, 'output'); fs.mkdirSync(out); fs.writeFileSync(path.join(dir, 'index.html'), 'html'); fs.writeFileSync(path.join(dir, 'voice.wav'), 'v1');
    const a = await projectSnapshot(dir, out);
    fs.writeFileSync(path.join(out, 'render.json'), '{}'); assert.deepEqual(await projectSnapshot(dir, out), a);
    fs.writeFileSync(path.join(dir, 'voice.wav'), 'v2'); assert.notEqual((await projectSnapshot(dir, out)).sha256, a.sha256);
    const identity = { source: a.sha256, fps: 30, browser: 'a' }, previous = { version: 2, identity, movie: 'video.mp4', frameHashes: {}, fingerprint: fingerprint(identity) };
    assert.doesNotThrow(() => assertResume(previous, identity));
    assert.throws(() => assertResume(previous, { ...identity, fps: 60 }));
    assert.throws(() => assertResume({ ...previous, version: 1 }, identity));
    assert.throws(() => assertResume({ ...previous, movie: '../outside.mp4' }, identity));
    await assert.rejects(projectSnapshot(dir, dir));
  } finally { clean(dir); }
});
test('续跑只认尺寸及哈希匹配的帧，估算按剩余帧计算，锁阻止并发', () => {
  const dir = temp();
  try {
    const png = Buffer.alloc(40); Buffer.from([137,80,78,71,13,10,26,10]).copy(png); png.writeUInt32BE(1920, 16); png.writeUInt32BE(1080, 20);
    const file = path.join(dir, 'frame.png'); fs.writeFileSync(file, png);
    assert.ok(validFrame(file, hash(png), 1920, 1080)); assert.equal(validFrame(file, hash(png), 1080, 1920), false);
    fs.appendFileSync(file, 'bad'); assert.equal(validFrame(file, hash(png), 1920, 1080), false);
    const e = estimateFrames([{ ms: 100, bytes: 1000 }, { ms: 200, bytes: 2000 }], 100, 20);
    assert.equal(e.renderSeconds, 3); assert.equal(e.remainingFrameBytes, 30000);
    const release = acquireLock(dir); assert.throws(() => acquireLock(dir)); release(); acquireLock(dir)();
  } finally { clean(dir); }
});
