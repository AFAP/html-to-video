import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inside, readJson } from './lib-cli.mjs';

export function staticCheck(entry) {
  const root = fs.realpathSync(path.dirname(entry));
  const html = fs.readFileSync(entry, 'utf8').replace(/<!--[^]*?-->/g, '');
  const issues = [], resources = new Set(), scripts = new Set(), ids = new Set();
  let inlineScripts = 0;
  const label = file => path.relative(root, file).split(path.sep).join('/');

  function syntax(source, name) {
    try { new vm.Script(source, { filename: name }); }
    catch (error) { issues.push(`${name}：${error.message}`); }
  }
  function asset(reference, owner) {
    if (!reference) { issues.push(`${label(owner)}：资源路径为空`); return; }
    if (reference.startsWith('#') || /^data:/i.test(reference)) return;
    try {
      if (/^(?:[a-z][\w+.-]*:|[\\/])/i.test(reference)) throw Error('应使用项目内相对路径');
      const file = fs.realpathSync(fileURLToPath(new URL(reference, pathToFileURL(owner))));
      if (!inside(root, file)) throw Error('应位于项目目录内');
      const stat = fs.statSync(file);
      if (!stat.isFile() || !stat.size) throw Error('文件为空或不是普通文件');
      if (resources.has(file)) return file;
      resources.add(file);
      if (/\.css$/i.test(file)) css(fs.readFileSync(file, 'utf8'), file);
      return file;
    } catch (error) {
      issues.push(`${label(owner)} → ${reference}：${error.code === 'ENOENT' ? '找不到资源' : error.message}`);
    }
  }
  function css(source, file) {
    const content = source.replace(/\/\*[^]*?\*\//g, '');
    for (const match of content.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi)) {
      asset(match.slice(1).find(value => value !== undefined).trim(), file);
    }
  }
  function attributes(raw) {
    const values = new Map();
    for (const [, name, a, b, c] of raw.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      values.set(name.toLowerCase(), (a ?? b ?? c ?? '').replace(/&amp;/gi, '&'));
    }
    return values;
  }

  const markup = html.replace(/<(script|style)\b((?:"[^"]*"|'[^']*'|[^'">])*)>([^]*?)<\/\1\s*>/gi, (_, tag, raw, body) => {
    const attrs = attributes(raw);
    if (tag.toLowerCase() === 'style') css(body, entry);
    else if ((attrs.get('type') || '').toLowerCase() === 'module') issues.push('file:// 预览所需脚本应使用普通 script');
    else if (!attrs.get('type') || /(?:javascript|ecmascript)$/i.test(attrs.get('type'))) {
      if (attrs.has('src')) {
        const file = asset(attrs.get('src'), entry);
        if (file && !scripts.has(file)) { scripts.add(file); syntax(fs.readFileSync(file, 'utf8'), label(file)); }
      } else if (body.trim()) syntax(body, `内联脚本 ${++inlineScripts}`);
    }
    return '';
  });
  for (const [, tag, raw] of markup.matchAll(/<([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'"<>])*)>/gi)) {
    const attrs = attributes(raw);
    if (attrs.has('id')) ids.add(attrs.get('id'));
    if (attrs.has('style')) css(attrs.get('style'), entry);
    if (attrs.has('src')) asset(attrs.get('src'), entry);
    if (attrs.has('poster')) asset(attrs.get('poster'), entry);
    const resourceLink = /^link$/i.test(tag) && /(?:^|\s)(?:stylesheet|icon|preload|manifest)(?=\s|$)/i.test(attrs.get('rel') || '');
    if ((resourceLink || /^(?:image|use)$/i.test(tag)) && attrs.has('href')) asset(attrs.get('href'), entry);
  }
  const scriptNames = [...scripts].map(label);
  const standard = markup.includes('data-video-template') || scriptNames.includes('runtime.js') && fs.existsSync(path.join(root, 'project.js'));
  const required = ['stage', 'play', 'progress'];
  if (standard) {
    required.push('viewport', 'controls', 'project-title', 'time', 'status', 'mute', 'restart', 'fullscreen', 'chapters', 'player');
    if (!scriptNames.includes('project.js')) issues.push('模板未加载 project.js');
    if (!scriptNames.includes('runtime.js')) issues.push('模板未加载 runtime.js');
    else if (scriptNames.indexOf('project.js') > scriptNames.indexOf('runtime.js')) issues.push('project.js 必须先于 runtime.js 加载');
  }
  for (const id of required) if (!ids.has(id)) issues.push(`HTML 缺少 #${id}`);
  if (!scripts.size && !inlineScripts) issues.push('HTML 缺少可检查的播放器脚本');

  const manifest = path.join(root, 'preview-assets.json');
  if (fs.existsSync(manifest)) {
    try {
      const entries = readJson(manifest);
      if (!Array.isArray(entries) || entries.some(file => typeof file !== 'string' || !file.trim())) throw Error('应为相对路径字符串数组');
      for (const file of entries) asset(file, manifest);
    } catch (error) { issues.push(`preview-assets.json：${error.message}`); }
  }

  return {
    resources: [...resources].map(label).sort(), scripts: scripts.size + inlineScripts,
    dynamicAssetsListed: fs.existsSync(manifest), issues,
    manual: ['在普通浏览器打开 index.html，确认首帧、播放、暂停、拖动和重播', '有声音时试听音轨和结尾', '目检布局、字体和动态加载的资源',
      ...(!fs.existsSync(manifest) ? ['未提供 preview-assets.json，项目脚本动态引入的资源未核验'] : [])]
  };
}
