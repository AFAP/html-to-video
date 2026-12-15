import { format } from './lib-cli.mjs';

function text(value, key) {
  if (typeof value !== 'string' || !value.trim()) throw Error(key + ' 需要非空文本');
  return value.trim();
}
function bounded(value, min, max, key) {
  if (!Number.isFinite(value) || value < min || value > max) throw Error(`${key} 应在 ${min}–${max} 之间`);
  return value;
}
function actionText({ action, label, input, keys }) {
  if (!label) return;
  switch (action) {
    case 'click': return `点击「${label}」。`;
    case 'tap': return `轻点「${label}」。`;
    case 'type': return `在「${label}」中输入“${input}”。`;
    case 'scroll': return `滚动页面，找到「${label}」。`;
    case 'key': return `按下 ${keys}，${label}。`;
  }
}
export function prepareStory(input, narrationOnly = false) {
  const title = text(input.title, 'title');
  const mode = format(input.format), fps = input.fps ?? 30;
  if (![24, 25, 30, 50, 60].includes(fps)) throw Error('fps 使用 24/25/30/50/60');
  if (!Array.isArray(input.steps) || !input.steps.length) throw Error('需要非空 steps 数组');
  const pronunciations = Object.entries(input.pronunciations ?? {}).map(([k, v]) =>
    [text(k, 'pronunciations'), text(v, 'pronunciations')]).sort((a, b) => b[0].length - a[0].length);
  const steps = input.steps.map((step, i) => {
    const name = `步骤 ${i + 1}`;
    const title = text(step.title ?? step.label ?? name, name + ' title');
    const duration = bounded(step.duration ?? 0, 0, 3600, name + ' duration');
    const pause = bounded(step.pause ?? 0.45, 0, 30, name + ' pause');
    const line = text(step.text ?? actionText(step), name + ' text');
    let say = text(step.say ?? line, name + ' say');
    if (!step.say) for (const [k, v] of pronunciations) say = say.replaceAll(k, v);
    const common = { title, text: line, say, duration, pause, voiceFile: step.voiceFile };
    if (narrationOnly) return common;
    const screen = text(step.screen, name + ' screen');
    if (!Object.hasOwn(input.screens ?? {}, screen)) throw Error(name + ' 未找到截图 ' + screen);
    const action = step.action ?? (step.rect ? 'focus' : 'show');
    if (!['click', 'tap', 'type', 'focus', 'show', 'scroll', 'key'].includes(action)) throw Error(name + ' 未知操作 ' + action);
    let rect;
    if (step.rect || !['show', 'key'].includes(action)) {
      const { x, y, width, height } = step.rect ?? {};
      if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0 ||
        x + width > 1.000001 || y + height > 1.000001) throw Error(name + ' rect 应为原图内 0–1 比例的 x/y/width/height');
      rect = { x, y, width, height };
    }
    const label = step.label == null ? '' : text(step.label, name + ' label');
    const keys = step.keys != null || action === 'key' ? text(step.keys, name + ' keys') : undefined;
    const value = action === 'type' ? text(step.input, name + ' input') : undefined;
    const zoom = step.zoom == null ? undefined : bounded(step.zoom, 1, 8, name + ' zoom');
    const dim = bounded(step.dim ?? (rect ? 0.28 : 0), 0, 0.9, name + ' dim');
    return { ...common, screen, rect, action, input: value, label, keys, zoom, dim };
  });
  return { title, format: mode, fps, steps, lang: text(input.lang ?? 'zh-CN', 'lang'), simulated: input.simulated === true };
}

// 以中文字符或完整英文单词估算可读停留，断句优先保留标点。
function units(line) {
  return line.match(/[a-z0-9]+(?:[.'-][a-z0-9]+)*|[^\s]/giu) ?? [];
}
function weight(line) {
  return units(line).reduce((sum, s) => sum + (/^[a-z0-9]/i.test(s) ? 1.8 : 1), 0);
}
export function splitCaptions(line, limit) {
  const parts = [];
  let current = '';
  for (const word of line.match(/[a-z0-9][a-z0-9.'-]*\s*|[^\s]\s*/giu) ?? []) {
    if (current && !/^[。，、！？：；,.!?]/.test(word) && weight(current + word) > limit) {
      const cut = Math.max(...Array.from('，。！；？,.!?; ').map(c => current.trimEnd().lastIndexOf(c))) + 1;
      const at = cut && weight(current.slice(0, cut)) >= limit * 0.45 ? cut : current.length;
      parts.push(current.slice(0, at).trim());
      current = current.slice(at).trimStart();
    }
    current += word;
    if (word.includes('\n')) { parts.push(current.trim()); current = ''; }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function schedule(story, clips) {
  const { fps } = story;
  const chapters = [], captions = [];
  let frame = 0;
  const steps = story.steps.map(({ title, text, say, voiceFile, pause, duration, ...scene }, i) => {
    const start = frame / fps, speechStart = start + 0.18;
    const spoken = clips[i]?.duration;
    const hold = spoken ?? Math.max(1.7, weight(text) / 4.6);
    const typing = scene.input ? Array.from(scene.input).length / 7 + 1.2 : 0;
    frame += Math.ceil(Math.max(2, duration, typing, 0.18 + hold + pause) * fps - 1e-7);
    const end = frame / fps;
    if (end > 3600) throw Error('总时长超过 1 小时，请按章节拆分文稿');
    const speechEnd = spoken ? speechStart + spoken : undefined;
    const parts = splitCaptions(text, story.format === 'portrait' ? 16 : 31);
    const sum = parts.reduce((n, part) => n + weight(part), 0);
    const captionEnd = spoken ? Math.min(end, speechEnd + 0.2) : end;
    let at = start, done = 0;
    for (const [j, part] of parts.entries()) {
      done += weight(part);
      const next = j === parts.length - 1 ? captionEnd : start + (captionEnd - start) * done / sum;
      captions.push({ start: at, end: next, text: part });
      at = next;
    }
    chapters.push({ at: start, title });
    return { title, start, end, speechStart, speechEnd, text, ...scene };
  });
  return { fps, duration: frame / fps, chapters, steps, captions };
}
