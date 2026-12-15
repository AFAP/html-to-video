import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readJson, writeJson } from '../scripts/lib-cli.mjs';
import { selectClip } from '../scripts/lib-clip.mjs';
import { prepareStory, schedule, splitCaptions } from '../scripts/lib-demo.mjs';
import { decodeSpeech, joinSpeech, synthesizeLines } from '../scripts/lib-speech.mjs';
import { staticCheck } from '../scripts/lib-static-check.mjs';
import { projectFormat } from '../scripts/lib-project.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const example = path.join(root, 'references/demo-expense.json');
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-demo-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function cli(...args) {
  return spawnSync(process.execPath, ['scripts/demo.mjs', ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true, env: { ...process.env, FFMPEG: 'missing', FFPROBE: 'missing' }
  });
}
test('原片使用半开区间，裁切重叠字幕与章节，时间轴从零开始', () => {
  const meta = { fps: 25, duration: 10, frames: 250,
    chapters: [{ at: 0, title: '一' }, { at: 2, title: '二' }, { at: 6, title: '二' }],
    captions: [{ start: 1, end: 3, text: '句1' }, { start: 2, end: 8, text: '句2' }, { start: 7, end: 9, text: '句3' }] };
  const { clip, meta: cut } = selectClip(meta, { from: '2.01', to: '7' });
  assert.equal(clip.startFrame, 51); assert.equal(clip.endFrame, 175);
  assert.equal(cut.duration, 124 / 25);
  assert.equal(cut.captions.length, 2); assert.equal(cut.captions[0].start, 0);
  assert.equal(cut.captions[1].end, cut.duration);
  assert.equal(cut.chapters[0].at, 0); assert.equal(cut.chapters[1].at, 3.96);
  assert.equal(selectClip(meta, { chapter: 2, smoke: true }).clip.endFrame, 100);
  assert.equal(selectClip(meta, { chapter: '一' }).meta.frames, 50);
  assert.deepEqual(selectClip(meta).meta, meta);
  for (const o of [{ from: 1, to: 1 }, { from: -1 }, { to: 'a' }, { to: 12 }, { from: 2.01, to: 2.02 },
    { chapter: '二' }, { chapter: 1, to: 2 }, { chapter: '第三步' }, { chapter: 0 }]) assert.throws(() => selectClip(meta, o));
});
test('步骤校验、中文口播替换、分句和帧级对齐', () => {
  const input = readJson(example);
  input.pronunciations = { PDF: '皮迪艾弗' };
  input.steps[0].text = '查看 PDF 附件。';
  const story = prepareStory(input);
  assert.equal(story.steps[0].say, '查看 皮迪艾弗 附件。');
  assert.equal(story.steps[0].text, '查看 PDF 附件。');
  const plan = schedule(story, [{ duration: 6.571 }]);
  assert.ok(plan.steps[1].start >= 6.571 + .18 + .45);
  assert.ok(plan.steps.every(s => Math.abs(s.start * plan.fps - Math.round(s.start * plan.fps)) < 1e-6));
  assert.ok(plan.captions.every(c => c.start < c.end && c.end <= plan.duration));
  const line = '先选择菜单中的新建申请，然后填写报销事由。最后确认无误再提交。';
  const parts = splitCaptions(line, 14);
  assert.ok(parts.length > 1);
  assert.equal(parts.join(''), line);
  input.steps[1].rect.x = 1;
  assert.throws(() => prepareStory(input), /rect/);
  input.steps[1].action = 'approve';
  assert.throws(() => prepareStory(input), /未知操作/);
  input.steps[1].screen = 'missing';
  assert.throws(() => prepareStory(input), /截图/);
});
test('实测时长拼接 WAV，改稿和切换音色只合成未命中的台词', t => {
  const dir = temp(t), calls = [];
  const source = joinSpeech([], [], .42);
  source.writeInt16LE(1111, 44);
  const settings = { lang: 'zh-CN', voice: 'A', rate: 0 };
  const engine = items => {
    for (const { file, text } of items) { calls.push(text); fs.writeFileSync(file, source); }
  };
  const result = synthesizeLines(['甲', '乙', '乙'], settings, dir, engine);
  assert.equal(result.generated, 2);
  assert.equal(result.clips[2].duration, .42);
  const mix = joinSpeech([{ speechStart: .1 }, { speechStart: 1 }, { speechStart: 2 }], result.clips, 3);
  assert.equal(decodeSpeech(mix).duration, 3);
  assert.equal(mix.readInt16LE(44), 0);
  assert.equal(mix.readInt16LE(44 + 48000), 1111);
  assert.equal(synthesizeLines(['甲', '丙'], settings, dir, engine).reused, 1);
  synthesizeLines(['甲'], { ...settings, voice: 'B' }, dir, engine);
  assert.deepEqual(calls, ['甲', '乙', '丙', '甲']);
  const partial = synthesizeLines(['甲', '丁'], settings, dir, () => { throw Error('不可用'); });
  assert.ok(partial.error);
  assert.ok(partial.clips[0] && !partial.clips[1]);
  assert.throws(() => decodeSpeech(source.subarray(0, 50)));
  assert.throws(() => decodeSpeech(Buffer.from('not a wave file')));
});
test('没有 FFmpeg 也能离线生成、重建并保护手工修改', t => {
  const dir = temp(t), out = path.join(dir, '报销 演示');
  const first = cli(example, '--out', out, '--music', 'chronos');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(staticCheck(path.join(out, 'index.html')).issues, []);
  const file = path.join(out, 'screen-1.svg');
  const stamp = fs.statSync(file).mtimeMs;
  assert.ok(fs.existsSync(path.join(out, 'music.preview.credits.txt')));
  assert.equal(cli(example, '--out', out).status, 1);
  const keep = path.join(out, 'notes.md'); fs.writeFileSync(keep, '私有备注');
  const next = cli(example, '--out', out, '--update');
  assert.equal(next.status, 0, next.stderr);
  assert.equal(fs.statSync(file).mtimeMs, stamp);
  assert.ok(fs.existsSync(path.join(out, 'music.js')));
  assert.equal(cli(example, '--out', out, '--update', '--music', 'off').status, 0);
  assert.ok(!fs.existsSync(path.join(out, 'music.js')));
  assert.ok(!readJson(path.join(out, 'timeline.json')).audio);
  assert.equal(fs.readFileSync(keep, 'utf8'), '私有备注');
  fs.appendFileSync(file, '<!-- changed -->');
  assert.match(cli(example, '--out', out, '--update').stderr, /手工改动/);
  assert.match(fs.readFileSync(file, 'utf8'), /changed/);
});
test('无浏览器检查自动读取演示画幅，防止竖屏被标为横屏', t => {
  const dir = temp(t), out = path.join(dir, 'preview');
  const source = readJson(example);
  source.format = 'portrait';
  for (const file of Object.values(source.screens)) fs.copyFileSync(path.join(root, 'references', file), path.join(dir, file));
  const story = path.join(dir, 'story.json');
  writeJson(story, source);
  assert.equal(cli(story, '--out', out).status, 0);
  const r = spawnSync(process.execPath, ['scripts/check.mjs', out, '--static', '--out', dir], { cwd: root, windowsHide: true });
  assert.equal(r.status, 0);
  assert.equal(readJson(path.join(dir, 'check-report.json')).format, 'portrait');
  assert.throws(() => projectFormat(path.join(out, 'index.html'), 'landscape'), /实际画幅/);
});
test('普通视频可仅生成讲解，拒绝越界素材，自动配音失败后仍可交付字幕', t => {
  const dir = temp(t), input = path.join(dir, 'source', 'script.json'), out = path.join(dir, 'voice');
  fs.writeFileSync(path.join(dir, 'outside.wav'), joinSpeech([], [], 3));
  const plan = { title: '风的形成', steps: [{ text: '空气流动形成风。', voiceFile: '../outside.wav' }] };
  writeJson(input, plan);
  assert.match(cli(input, '--out', out, '--narration-only').stderr, /超出/);
  fs.copyFileSync(path.join(dir, 'outside.wav'), path.join(dir, 'source', 'first.wav'));
  plan.steps[0].voiceFile = 'first.wav'; writeJson(input, plan);
  const result = cli(input, '--out', out, '--narration-only');
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!fs.existsSync(path.join(out, 'index.html')));
  const track = readJson(path.join(out, 'timeline.json'));
  assert.ok(track.duration > 3 && track.audio.src === 'voice.wav');
  assert.equal(decodeSpeech(fs.readFileSync(path.join(out, 'voice.wav'))).duration, track.duration);
  delete plan.steps[0].voiceFile; writeJson(input, plan);
  const r = spawnSync(process.execPath, ['scripts/demo.mjs', input, '--out', out, '--narration-only', '--update',
    '--tts', 'auto', '--voice', 'missing-system-voice'], { cwd: root, env: { ...process.env, PATH: '' }, windowsHide: true, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /语音不可用/);
  assert.ok(!fs.existsSync(path.join(out, 'voice.wav')));
  assert.equal(readJson(path.join(out, 'timeline.json')).audio, undefined);
});
