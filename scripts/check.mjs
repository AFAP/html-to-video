import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { args, allowArgs, main, writeJson } from './lib-cli.mjs';
import { BrowserUnavailableError, launch } from './lib-chrome.mjs';
import { htmlFile, projectFormat, openProject, frame, sampleFrames, deterministic, playbackCheck } from './lib-project.mjs';
import { staticCheck } from './lib-static-check.mjs';
await main(async () => {
  const o = args(undefined, ['quick', 'static']); allowArgs(o, ['format', 'out', 'quick', 'static']);
  if (o._.length !== 1 || (o.quick && o.static)) throw Error('用法：node scripts/check.mjs <项目或HTML> [--format portrait] [--out 目录] [--quick|--static]');
  const file = htmlFile(o._[0]), mode = projectFormat(file, o.format);
  const out = path.resolve(o.out || path.join('output', 'preview-' + mode));
  fs.mkdirSync(out, { recursive: true });
  const report = { ok: false, file, format: mode, quick: !!o.quick, verification: 'browser', artifacts: [], checkedAt: new Date().toISOString() };
  let browser;
  function checkWithoutBrowser() {
    report.verification = 'static-only';
    report.static = staticCheck(file);
    if (report.static.issues.length) throw Error('静态检查未通过：' + report.static.issues.join('；'));
    report.ok = true;
    console.log('静态检查通过：入口、普通脚本语法及已声明资源。首帧、播放和声音待普通浏览器确认：' + file);
  }
  try {
    if (o.static) { checkWithoutBrowser(); return; }
    browser = await launch();
    const p = await openProject(browser, file, mode, !report.quick);
    report.meta = p.meta;
    if (report.quick) {
      const firstFrame = await p.page.screenshot(p.rect);
      report.playback = await playbackCheck(p);
      fs.writeFileSync(path.join(out, 'first-frame.png'), firstFrame);
      report.artifacts.push('first-frame.png');
      report.ok = true;
      console.log('快速检查通过：file:// 资源、播放/暂停/拖动/重播。未跑全量确定性；直接打开 ' + file + ' 看实际效果。');
      return;
    }
    const samples = sampleFrames(p.meta);
    console.log(`检查 ${samples.length} 个时间点的乱序定位一致性…`);
    report.determinism = await deterministic(p, samples);
    report.playback = await playbackCheck(await openProject(browser, file, mode, false));
    const pics = [];
    for (const c of p.meta.chapters) {
      const i = p.meta.chapters.indexOf(c), end = p.meta.chapters[i + 1]?.at ?? p.meta.duration;
      const n = Math.floor((c.at + end) / 2 * p.meta.fps), name = `frame-${String(n).padStart(6, '0')}.png`;
      fs.writeFileSync(path.join(out, name), await frame(p, n));
      report.artifacts.push(name);
      pics.push({ name, title: c.title, time: n / p.meta.fps });
    }
    const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cellW = mode === 'portrait' ? 280 : 440;
    const cellH = mode === 'portrait' ? 540 : 292;
    fs.writeFileSync(path.join(out, 'sheet.html'), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>关键帧总览</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#e8edf3;font:14px Arial,"Microsoft YaHei",sans-serif;color:#15213a}h1{font-size:22px;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(3,${cellW}px);gap:16px}figure{margin:0;background:white;padding:10px;border-radius:8px;height:${cellH}px}img{display:block;width:100%;height:${mode === 'portrait' ? 462 : 236}px;object-fit:contain;background:#10182c}figcaption{margin-top:10px}</style><h1>${escape(p.meta.title)} · ${p.meta.width} × ${p.meta.height}</h1><div class="grid">${pics.map(c => `<figure><img src="${c.name}"><figcaption>${escape(c.title)} · ${c.time.toFixed(2)}s</figcaption></figure>`).join('')}</div></html>`);
    const sheet = await browser.newPage();
    await sheet.viewport(48 + cellW * 3 + 32, 100 + Math.ceil(pics.length / 3) * (cellH + 16));
    await sheet.goto(pathToFileURL(path.join(out, 'sheet.html')).href);
    await sheet.eval(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(i => i.decode())); });
    fs.writeFileSync(path.join(out, 'sheet.png'), await sheet.screenshot());
    report.artifacts.push('sheet.html', 'sheet.png');
    report.ok = true;
    console.log('通过：file:// 资源、乱序定位、播放/暂停/拖动/重播。请目检 ' + path.join(out, 'sheet.png'));
  } catch (error) {
    if (o.quick && error instanceof BrowserUnavailableError) {
      report.browserError = error.message;
      console.warn('无头浏览器不可用，改用静态检查：' + error.message);
      try { checkWithoutBrowser(); return; }
      catch (staticError) { report.error = staticError.message; throw staticError; }
    }
    report.error = error.message;
    throw error;
  }
  finally {
    try { writeJson(path.join(out, 'check-report.json'), report); }
    finally { await browser?.close(); }
  }
});
