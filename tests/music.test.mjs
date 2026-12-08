import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { binaries } from '../scripts/lib-machine.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const workbench = path.join(root, 'workbench');
const tracksDir = workbench;
const output = path.join(root, '.test-output', 'music-test-' + process.pid);
fs.mkdirSync(output, { recursive: true });

function cli(...argv) {
  return spawnSync(process.execPath, argv, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, windowsHide: true });
}

function probe(file) {
  const result = spawnSync(binaries().ffprobe, [
    '-v', 'error', '-show_entries', 'format=duration', '-show_entries', 'stream=codec_type,codec_name,channels,sample_rate', '-of', 'json', file
  ], { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

after(() => fs.rmSync(output, { recursive: true, force: true }));

test('曲库：5 首商务曲目，60 秒源文件与授权齐全', () => {
  const list = cli('scripts/music.mjs', 'list');
  assert.equal(list.status, 0, list.stderr);
  const expected = ['arpent', 'chronos', 'favorite', 'motions', 'inventing-flight'];
  for (const id of expected) assert.match(list.stdout, new RegExp(id));
  const metadata = fs.readFileSync(path.join(tracksDir, 'tracks.js'), 'utf8');
  for (const id of expected) assert.match(metadata, new RegExp(`id: '${id}'`));
  assert.match(metadata, /CC0-1\.0/);
  for (const id of expected) {
    const file = path.join(tracksDir, id + '.m4a');
    assert.ok(fs.existsSync(file), id + ' 源文件缺失');
    const info = probe(file);
    assert.equal(info.streams[0].codec_type, 'audio');
    assert.equal(info.streams[0].channels, 2);
    assert.ok(Math.abs(Number(info.format.duration) - 60) < 0.2);
  }
  assert.ok(fs.existsSync(path.join(tracksDir, 'LICENSES.md')));
});

test('构建：单曲 60 秒输出、方案与署名', () => {
  const out = path.join(output, 'single.m4a');
  const result = cli('scripts/music.mjs', 'build', out, '--tracks', 'arpent', '--duration', '60', '--mode', 'loop', '--bitrate', '128');
  assert.equal(result.status, 0, result.stderr);
  const info = probe(out);
  assert.equal(info.streams[0].codec_name, 'aac');
  assert.ok(Math.abs(Number(info.format.duration) - 60) < 0.2);
  const manifest = JSON.parse(fs.readFileSync(path.join(output, 'single.bgm.json'), 'utf8'));
  assert.equal(manifest.mode, 'loop');
  assert.deepEqual(manifest.sequence, ['arpent']);
  assert.match(fs.readFileSync(path.join(output, 'single.credits.txt'), 'utf8'), /FreePD/);
});

test('构建：交叉淡化轮换、目标时长与拒绝覆盖', () => {
  const out = path.join(output, 'rotate.m4a');
  const result = cli('scripts/music.mjs', 'build', out, '--tracks', 'arpent,chronos', '--duration', '61', '--mode', 'rotate', '--crossfade', '2');
  assert.equal(result.status, 0, result.stderr);
  const info = probe(out);
  assert.ok(Math.abs(Number(info.format.duration) - 61) < 0.2);
  const manifest = JSON.parse(fs.readFileSync(path.join(output, 'rotate.bgm.json'), 'utf8'));
  assert.equal(manifest.mode, 'rotate');
  assert.deepEqual(manifest.sequence, ['arpent', 'chronos']);
  assert.equal(manifest.crossfade, 2);
  const again = cli('scripts/music.mjs', 'build', out, '--duration', '30');
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /输出已存在/);
});

test('构建：拒绝未知曲目、过短时长和非法输出格式', () => {
  const unknown = cli('scripts/music.mjs', 'build', path.join(output, 'x.m4a'), '--tracks', 'nope', '--duration', '30');
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /未知曲目/);
  const short = cli('scripts/music.mjs', 'build', path.join(output, 'short.m4a'), '--duration', '4');
  assert.notEqual(short.status, 0);
  assert.match(short.stderr, /--duration/);
  const bad = cli('scripts/music.mjs', 'build', path.join(output, 'bad.mp3'), '--duration', '30');
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /\.m4a 或 \.wav/);
});
