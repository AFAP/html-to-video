import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import '../workbench/sample-bank.js';
import '../workbench/music-engine.js';

const M = globalThis.MusicScore;
const CONFIG = { duration: 16, preset: 'cinema', seed: 17026 };

test('段落：连续、覆盖全片、名称合法', () => {
  const score = M.plan(CONFIG);
  const { sections, bars } = score;
  assert.ok(sections.length >= 3);
  assert.equal(sections[0].start, 0);
  assert.equal(sections.at(-1).end, CONFIG.duration);
  sections.forEach((s, i) => {
    assert.ok(['铺陈', '展开', '推进', '爆发', '收束'].includes(s.title));
    assert.ok(s.end > s.start);
    if (i) assert.ok(Math.abs(s.start - sections[i - 1].end) < 1e-6, '段落不连续');
  });
  assert.equal(sections.at(-1).bars > 0, true);
  assert.ok(bars >= 2);
});

test('分层：铺陈不进退鼓与织体，爆发全套进入', () => {
  const low = M.layersFor('intro', { energy: 0.3, preset: 'cinema' });
  const drop = M.layersFor('drop', { energy: 0.8, preset: 'cinema' });
  assert.equal(low.drums, 0);
  assert.ok(drop.drums > 0.5);
  assert.ok(drop.bass > 0);
  const quiet = M.layersFor('drop', { energy: 0.2, preset: 'cinema' });
  const loud = M.layersFor('drop', { energy: 0.9, preset: 'cinema' });
  assert.ok(loud.drums > quiet.drums, 'energy 应改变鼓组层');
});

test('渲染：峰值受控、分轨齐全、同 seed 可复现', async () => {
  const a = await M.render(M.plan(CONFIG), { sampleRate: 22050 });
  const b = await M.render(M.plan(CONFIG), { sampleRate: 22050 });
  const mix = M.mix(a, a.score.config.mix);
  assert.ok(mix.peak > 0.05 && mix.peak <= 0.92, '峰值异常：' + mix.peak);
  for (const t of M.TRACKS) assert.ok(a.stems[t.id][0].length > 0);
  const hash = (r) => crypto.createHash('sha256').update(Buffer.from(r.stems.melody[0].buffer, 0, 22050 * 4)).digest('hex');
  assert.equal(hash(a), hash(b), '同 seed 渲染不一致');
  assert.ok(M.mix(a, { ...a.score.config.mix, melody: 0 }).rms < mix.rms, '静音主题后整体应更轻');
});

test('WAV：头、声道、采样率与采样署名', async () => {
  const audio = M.mix(await M.render(M.plan({ ...CONFIG, duration: 8 }), { sampleRate: 22050 }), M.plan({ ...CONFIG, duration: 8 }).config.mix);
  const wav = M.wav(audio);
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const tag = (at, n) => String.fromCharCode(...wav.slice(at, at + n));
  assert.equal(tag(0, 4), 'RIFF');
  assert.equal(tag(8, 4), 'WAVE');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 22050);
  assert.ok(wav.length > 44);
  let list = -1;
  for (let i = 44; i < wav.length - 4; i++) if (tag(i, 4) === 'LIST') { list = i; break; }
  assert.ok(list > 0, '缺少 LIST 署名');
  assert.equal(tag(list + 8, 4) + '/' + tag(list + 12, 4), 'INFO/ICMT');
});

test('内置动机：六条，音级合法，可被配置选中', () => {
  const ids = Object.keys(M.MOTIFS);
  assert.ok(ids.length >= 6 && ids.length <= 8);
  for (const id of ids) {
    const m = M.MOTIFS[id];
    assert.ok(m.degrees.length >= 3 && m.degrees.length <= 8, id);
    const c = M.config({ duration: 16, motif: id });
    assert.deepEqual(c.motifDegrees, m.degrees);
    assert.equal(c.motif, id);
  }
  assert.throws(() => M.config({ duration: 16, motif: 'nope' }));
  assert.throws(() => M.config({ duration: 16, timbre: 'nope' }));
});

test('音色：木琴/钟琴走采样轨，自定义音级标记为 custom', async () => {
  const marimba = M.plan({ duration: 12, preset: 'warm', motif: 'discover', timbre: 'marimba', seed: 3 });
  assert.ok(marimba.notes.some(n => n.instrument === 'marimba'));
  const bell = M.plan({ duration: 12, preset: 'warm', motif: 'spark', timbre: 'bell', seed: 3 });
  assert.ok(bell.notes.some(n => n.instrument === 'bell'));
  const custom = M.config({ duration: 12, motifDegrees: [0, 2, 4, 5] });
  assert.equal(custom.motif, 'custom');
  assert.deepEqual(custom.motifDegrees, [0, 2, 4, 5]);
});

test('参数校验：拒绝未知方向、非法主题与时长', () => {
  assert.throws(() => M.config({ ...CONFIG, preset: 'nope' }));
  assert.throws(() => M.config({ ...CONFIG, duration: 4 }));
  assert.throws(() => M.config({ ...CONFIG, motifDegrees: [0, 2] }));
  assert.throws(() => M.config({ ...CONFIG, energy: 2 }));
  assert.throws(() => M.config({ ...CONFIG, sections: [{ name: 'x', at: 0 }, { name: 'drop', at: 8 }] }));
});
