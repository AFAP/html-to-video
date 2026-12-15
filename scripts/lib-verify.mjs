import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeJson, hash, inside } from './lib-cli.mjs';
import { binaries, run } from './lib-machine.mjs';
// 每批仅解码一次影片，避免从头解码到每一个字幕边界。保留所有样本及独立误差判定。
function compareSamples(ffmpeg, movie, out, manifest, check, maxMae) {
  const w = manifest.width > manifest.height ? 320 : 180, h = manifest.width > manifest.height ? 180 : 320;
  const stride = w * h * 3;
  const samples = [...manifest.samples].sort((a, b) => a.frame - b.frame);
  const scale = `scale=${w}:${h}`;
  const raw = ['-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'];
  for (let i = 0; i < samples.length; i += 128) {
    const batch = samples.slice(i, i + 128);
    const select = batch.map(s => `eq(n\\,${s.frame})`).join('+');
    const decoded = run(ffmpeg, ['-v', 'error', '-xerror', '-i', movie, '-vf', 'select=' + select + ',' + scale,
      '-frames:v', String(batch.length), ...raw], { binary: true, timeout: 300000 });
    if (decoded.length !== batch.length * stride) throw Error('无法按顺序解码影片样本帧');
    for (let j = 0; j < batch.length;) {
      const pngs = [];
      let size = 0;
      while (j + pngs.length < batch.length && size < 24 * 1024 * 1024) {
        const reference = path.resolve(out, batch[j + pngs.length].file);
        if (!inside(out, reference)) throw Error('样本路径越出输出目录');
        const bytes = fs.readFileSync(reference);
        size += bytes.length; pngs.push(bytes);
      }
      const refs = run(ffmpeg, ['-v', 'error', '-xerror', '-f', 'image2pipe', '-c:v', 'png', '-i', 'pipe:0',
        '-vf', scale, ...raw], { binary: true, input: Buffer.concat(pngs) });
      if (refs.length !== pngs.length * stride) throw Error('无法解码原始样本帧');
      for (let k = 0; k < pngs.length; k++, j++) {
        let sum = 0;
        for (let n = 0; n < stride; n++) sum += Math.abs(refs[k * stride + n] - decoded[j * stride + n]);
        const mae = sum / stride;
        check(`样本帧 ${batch[j].frame}`, mae <= maxMae, { mae: Number(mae.toFixed(3)), threshold: maxMae });
      }
    }
  }
}
export function verify(out, maxMae = 8) {
  const manifest = readJson(path.join(out, 'render.json'));
  const checks = [], { ffmpeg, ffprobe } = binaries();
  const check = (name, ok, detail) => checks.push({ name, ok, detail });
  const movie = path.resolve(out, manifest.movie);
  if (!inside(out, movie)) throw Error('render.json 中的影片路径越出输出目录');
  const report = { ok: false, checkedAt: new Date().toISOString(), movie, checks };
  try {
    if (!Number.isInteger(manifest.frames) || manifest.frames < 1 || !Number.isFinite(manifest.fps) || manifest.fps <= 0) throw Error('渲染清单缺少有效帧数或帧率');
    if (!Array.isArray(manifest.samples) || !manifest.samples.length) throw Error('渲染清单没有原始样本，不能跳过画面验收');
    if (manifest.samples.some(s => !Number.isInteger(s.frame) || s.frame < 0 || s.frame >= manifest.frames || typeof s.file !== 'string')) throw Error('样本编号或路径无效');
    const digest = hash(fs.readFileSync(movie));
    if (manifest.movieSha256) check('影片哈希', digest === manifest.movieSha256, digest);
    const info = JSON.parse(run(ffprobe, ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', movie], { timeout: 300000 }));
    const v = info.streams.find(s => s.codec_type === 'video'), a = info.streams.find(s => s.codec_type === 'audio');
    if (!v) throw Error('文件没有视频轨');
    const [n, d] = v.avg_frame_rate.split('/').map(Number);
    check('尺寸', v.width === manifest.width && v.height === manifest.height, `${v.width}x${v.height}`);
    check('帧率', Math.abs(n / d - manifest.fps) < 1e-6, v.avg_frame_rate);
    check('帧数', Number(v.nb_read_frames) === manifest.frames, `${v.nb_read_frames} / ${manifest.frames}`);
    check('视频时长', Math.abs(Number(v.duration) - manifest.duration) <= 1 / manifest.fps + 0.001, Number(v.duration));
    check('H.264 / yuv420p', v.codec_name === 'h264' && v.pix_fmt === 'yuv420p', `${v.codec_name} / ${v.pix_fmt}`);
    check('音轨', manifest.audio ? a?.codec_name === 'aac' : !a, a?.codec_name || '无音轨（按项目声明）');
    if (manifest.audio && a) check('音轨时长', Math.abs(Number(a.duration) - manifest.duration) < 0.1, Number(a.duration));
    run(ffmpeg, ['-v', 'error', '-xerror', '-i', movie, '-f', 'null', '-'], { timeout: 300000 });
    check('全片解码', true, '无解码错误');
    compareSamples(ffmpeg, movie, out, manifest, check, maxMae);
    report.sha256 = digest;
    report.ok = checks.every(c => c.ok);
  } catch (e) { check('验收执行', false, e.message); }
  writeJson(path.join(out, 'verify-report.json'), report);
  return report;
}
