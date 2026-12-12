/* 所有动效由绝对秒数计算，可自由组合到 DOM / Canvas / SVG 画面上。 */
(function (global) {
  'use strict';
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => 1 - (1 - clamp(n)) ** 3;
  const themes = {
    classic: { color: '#fff', accent: '#8ebaff', panel: 'rgba(12,24,48,.9)', enter: 0.6 },
    ocean: { background: '#020c23', color: '#f0fbff', accent: '#60ebff', panel: '#061e3c', enter: 0.65 },
    cinema: { background: '#100e11', color: '#fff5e5', accent: '#edb275', panel: '#231d1a', enter: 0.9 },
    paper: { background: '#f7f5ee', color: '#132238', accent: '#275ced', panel: '#e6e9ee', enter: 0.45 }
  };
  // 只使用已知的节拍网格。曲库未标 BPM 的片段由作者校拍后提供。
  function beatAt(t, grid) {
    let origin = 0, bpm = grid?.bpm;
    if (grid?.segments) {
      const s = grid.segments.findLast(c => t >= c.start && t < c.end);
      if (!s) return null;
      const track = grid.tracks?.find(c => c.id === s.id);
      bpm = s.bpm ?? track?.bpm;
      origin = s.start - (s.offset ?? 0) + (s.beatOffset ?? track?.beatOffset ?? 0);
    } else origin = grid?.beatOffset ?? 0;
    if (!Number.isFinite(bpm) || bpm <= 0) return null;
    const beats = (t - origin) * bpm / 60, index = Math.floor(beats + 1e-8);
    const phase = Math.max(0, beats - index);
    return { index, bpm, phase, pulse: (1 - phase) ** 5, time: origin + index * 60 / bpm };
  }
  function cameraAt(t, { start = 0, end, from = {}, to = {} }, depth = 1) {
    if (!(end > start) || !Number.isFinite(end) || !Number.isFinite(depth)) throw Error('运镜需要有效的起止时间与景深');
    const u = clamp((t - start) / (end - start)), p = u * u * (3 - 2 * u);
    const sample = (key, base = 0) => (from[key] ?? base) * (1 - p) + (to[key] ?? base) * p;
    return { x: sample('x') * depth, y: sample('y') * depth, zoom: 1 + (sample('zoom', 1) - 1) * depth,
      rotate: sample('rotate') * depth, blur: Math.max(0, sample('blur')) };
  }
  function chart(box, o, start) {
    const { items, kind = 'bar', animateDuration = 1.4 } = o;
    if (!Array.isArray(items) || !items.length || items.some(i => !Number.isFinite(i.value) || i.value < 0)
        || !['bar', 'line', 'pie'].includes(kind) || !(animateDuration > 0)) throw Error('图表需要非负数据和 bar/line/pie');
    const total = items.reduce((n, i) => n + i.value, 0);
    if (kind === 'pie' && !total) throw Error('饼图数据总和必须大于 0');
    const canvas = box.ownerDocument.createElement('canvas');
    canvas.width = Math.max(1, box.offsetWidth); canvas.height = Math.max(1, box.offsetHeight);
    box.append(canvas);
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const max = Math.max(1, ...items.map(item => item.value));
    const label = Math.min((o.fontSize ?? 48) * .52, h / 7, kind === 'pie' ? h / (items.length * 1.6) : w / (items.length * 4));
    const names = items.map(i => i.label + '  ' + i.value + (o.suffix || ''));
    const palette = [o.accent, '#7194ff', '#f5bf69', '#cf88ef', '#ff8096'];
    return t => {
      const p = ease((t - start) / animateDuration);
      g.clearRect(0, 0, w, h);
      g.font = '600 ' + label + 'px ' + (global.getComputedStyle(box).fontFamily);
      g.textBaseline = 'middle';
      if (kind === 'pie') {
        const radius = Math.min(h * .46, w * .22);
        let angle = -Math.PI / 2;
        items.forEach((item, i) => {
          const next = angle + item.value / total * Math.PI * 2 * p;
          g.fillStyle = item.color || palette[i % palette.length];
          g.beginPath(); g.moveTo(w * .25, h / 2); g.arc(w * .25, h / 2, radius, angle, next); g.fill();
          const y = h / 2 + (i - (items.length - 1) / 2) * label * 1.5;
          g.fillRect(w * .54, y - label * .29, label * .58, label * .58);
          g.fillStyle = o.color; g.fillText(names[i], w * .54 + label, y, w * .45 - label);
          angle = next;
        });
        return;
      }
      const step = w / items.length, baseline = h - 1.65 * label;
      g.textAlign = 'center';
      const xy = items.map((a, i) => [step * (i + .5), baseline - a.value / max * (baseline - label) * (kind === 'bar' ? p : 1)]);
      const head = p * (items.length - 1);
      if (kind === 'line') {
        g.strokeStyle = o.accent; g.lineWidth = Math.max(2, label / 6); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(...xy[0]);
        for (let i = 1; i < items.length; i++) {
          const a = xy[i - 1], b = xy[i], k = clamp(head - i + 1);
          if (k) g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
        }
        g.stroke();
      }
      xy.forEach(([x, y], i) => {
        g.fillStyle = items[i].color || o.accent;
        if (kind === 'bar') g.fillRect(x - step * .26, y, step * .52, baseline - y);
        else if (i <= head) { g.beginPath(); g.arc(x, y, label * .26, 0, 2 * Math.PI); g.fill(); }
        g.fillStyle = o.color; g.fillText(names[i], x, h - label * .65, step * .94);
      });
    };
  }
  function create(stage, { width, height, theme = 'classic' }) {
    const style = typeof theme === 'string' ? themes[theme] : { ...themes.classic, ...theme };
    if (!style) throw Error('未知画面主题：' + theme);
    if (style.background) stage.style.background = style.background;
    const doc = stage.ownerDocument, layers = [], images = [];
    const root = doc.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#fff;';
    if (style.fontFamily) root.style.fontFamily = style.fontFamily;
    stage.append(root);
    const element = (tag, text, parent) => { const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; parent.append(e); return e; };
    function add(type, o = {}) {
      o = { color: style.color, accent: style.accent, background: style.panel, ...o };
      if (type === 'transition') o = { ...o, rect: { x: 0, y: 0, width: 1, height: 1 }, enter: 0, exit: 0, animation: 'none' };
      const start = o.start ?? 0, end = o.end ?? Infinity;
      if (!Number.isFinite(start) || start < 0 || !(end > start)) throw Error('组件需要有效的 start/end');
      const enter = o.enter ?? style.enter, exit = o.exit ?? 0.3;
      if (![enter, exit].every(n => Number.isFinite(n) && n >= 0)) throw Error('enter/exit 应为非负秒数');
      const box = element('div', undefined, root); box.dataset.videoComponent = type;
      const rect = o.rect || { x: 0.08, y: 0.2, width: 0.84, height: 0.6 };
      if (!['x', 'y', 'width', 'height'].every(k => Number.isFinite(rect[k])) || rect.width <= 0 || rect.height <= 0) throw Error('rect 需要 x/y/width/height 比例');
      // 保持同一合成层，避免入退场后文字在 LCD 与灰度抗锯齿之间切换。
      Object.assign(box.style, { position: 'absolute', boxSizing: 'border-box', willChange: 'transform, opacity', left: rect.x * width + 'px', top: rect.y * height + 'px', width: rect.width * width + 'px', height: rect.height * height + 'px', fontSize: (o.fontSize ?? 48) + 'px', color: o.color || '#fff' });
      let draw = () => {};
      if (type === 'typewriter') {
        const chars = Array.from(o.text || ''), seconds = o.animateDuration ?? 1.4;
        if (!chars.length || !(seconds > 0)) throw Error('逐字动画需要文字和正数时长');
        box.style.fontWeight = '700';
        const points = new Set();
        if (o.highlight) {
          const startIndex = o.text.indexOf(o.highlight);
          if (startIndex >= 0) {
            const n = Array.from(o.text.slice(0, startIndex)).length;
            Array.from(o.highlight).forEach((_, i) => points.add(n + i));
          }
        }
        const letters = chars.map((char, i) => {
          const node = element('span', char, box);
          if (points.has(i)) node.style.color = o.accent;
          return node;
        });
        draw = t => letters.forEach((node, i) => { node.style.opacity = clamp((t - start) / seconds * chars.length - i); });
      } else if (type === 'transition') {
        const kind = o.kind ?? 'wipe';
        if (!Number.isFinite(end) || !['wipe','iris','fade'].includes(kind)) throw Error('转场需要有限 end 及 wipe/iris/fade');
        box.style.background = o.fill || o.accent;
        draw = t => {
          const p = clamp((t - start) / (end - start)), cover = 1 - Math.abs(2 * p - 1);
          if (kind === 'fade') box.style.opacity = String(cover);
          if (kind === 'iris') box.style.clipPath = 'circle(' + cover * 72 + '% at 50% 50%)';
          if (kind === 'wipe') box.style.clipPath = 'inset(0 ' + Math.max(0, 1 - 2*p) * 100 + '% 0 ' + Math.max(0, 2*p - 1) * 100 + '%)';
        };
      } else if (type === 'chart') {
        draw = chart(box, o, start);
      } else if (type === 'timeline') {
        if (!Array.isArray(o.items) || !o.items.length || o.items.some((a, i) => !Number.isFinite(a.at) ||
            a.at < start || a.at >= end || (i && a.at <= o.items[i-1].at))) throw Error('时间轴需要镜头内递增的 items.at');
        const vertical = o.direction ? o.direction === 'vertical' : height > width;
        Object.assign(box.style, { display:'flex', flexDirection:vertical ? 'column' : 'row' });
        const nodes = o.items.map(a => {
          const cell = element('div', undefined, box);
          cell.style.cssText = 'flex:1;padding:.4em .55em;min-width:0;overflow-wrap:anywhere';
          cell.style[vertical ? 'borderLeft' : 'borderTop'] = '4px solid';
          const label = element('div', a.label, cell);
          label.style.cssText = 'font-size:.58em;font-weight:700';
          if (a.text) element('div', a.text, cell).style.fontSize = '.42em';
          return cell;
        });
        draw = t => nodes.forEach((node, i) => {
          const active = t >= o.items[i].at;
          node.style.opacity = active ? '1' : '.34';
          node.style.borderColor = active ? o.accent : o.color;
          node.firstChild.style.color = active && !(t >= o.items[i+1]?.at) ? o.accent : o.color;
        });
      } else if (type === 'title' || type === 'lowerThird') {
        if (type === 'lowerThird') Object.assign(box.style, { background: o.background || 'rgba(12,24,48,.9)', borderLeft: '8px solid ' + (o.accent || '#8ebaff'), padding: '20px 28px' });
        const title = element('div', o.text || '', box); title.style.fontWeight = '700';
        if (o.subtitle) { const sub = element('div', o.subtitle, box); sub.style.cssText = 'font-size:.5em;line-height:1.5;margin-top:.4em;opacity:.8'; }
      } else if (type === 'counter') {
        const from = o.from ?? 0, to = o.to ?? 100, seconds = o.animateDuration ?? 1.5, decimals = o.decimals ?? 0;
        if (![from, to, seconds].every(Number.isFinite) || seconds <= 0 || !Number.isInteger(decimals) || decimals < 0 || decimals > 8) throw Error('无效 counter 数值');
        const value = element('div', '', box); value.style.fontWeight = '700';
        if (o.label) { const label = element('div', o.label, box); label.style.fontSize = '.4em'; }
        draw = t => { value.textContent = (o.prefix || '') + (from + (to - from) * ease((t - start) / seconds)).toFixed(decimals) + (o.suffix || ''); };
      } else if (type === 'comparison') {
        if (!Array.isArray(o.items) || !o.items.length || o.items.some(i => !Number.isFinite(i.value) || i.value < 0)) throw Error('comparison 需要非负 items.value');
        const max = o.max ?? Math.max(1, ...o.items.map(i => i.value));
        if (!Number.isFinite(max) || max <= 0) throw Error('comparison.max 应为正数');
        const bars = o.items.map(item => {
          const row = element('div', undefined, box); row.style.marginBottom = '.5em';
          const label = element('div', `${item.label}: ${item.value}${o.suffix || ''}`, row); label.style.fontSize = '.6em';
          const track = element('div', undefined, row); track.style.cssText = 'height:.4em;background:#ffffff22;margin-top:.2em;overflow:hidden;border-radius:.2em';
          const bar = element('div', undefined, track); bar.style.cssText = `height:100%;background:${item.color || o.accent || '#8ebaff'}`;
          return { bar, value: item.value };
        });
        draw = t => bars.forEach(b => { b.bar.style.width = clamp(b.value / max) * ease((t - start) / (o.animateDuration || 1.2)) * 100 + '%'; });
      } else if (type === 'flow') {
        if (!Array.isArray(o.steps) || !o.steps.length) throw Error('flow 需要 steps 数组');
        const vertical = o.direction ? o.direction === 'vertical' : height > width;
        Object.assign(box.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', flexDirection: vertical ? 'column' : 'row' });
        o.steps.forEach((step, i) => {
          if (i) element('span', vertical ? '↓' : '→', box);
          const node = element('div', step, box); node.style.cssText = 'padding:.5em .7em;border:2px solid;border-radius:.2em;text-align:center;flex:1;';
          node.style.borderColor = o.accent;
        });
      } else if (type === 'image') {
        const img = element('img', undefined, box); img.src = o.src;
        Object.assign(box.style, { overflow: 'hidden' });
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
        const a = o.zoomFrom ?? 1, b = o.zoomTo ?? 1.12;
        if (![a, b].every(n => Number.isFinite(n) && n > 0) || !Number.isFinite(end)) throw Error('image 需要有效 zoomFrom/zoomTo 和有限 end');
        images.push(img);
        draw = t => { img.style.transform = `scale(${a + (b - a) * clamp((t - start) / (end - start))})`; };
      } else throw Error('未知画面组件：' + type);
      layers.push({ render(t) {
        const visible = t >= start && t < end;
        // 保留布局与合成层；display:none 会在重新出现时重建文字光栅缓存。
        box.setAttribute('aria-hidden', String(!visible));
        const p = Math.min(enter ? ease((t - start) / enter) : 1, exit && Number.isFinite(end) ? clamp((end - t) / exit) : 1);
        box.style.opacity = String(visible ? p : 0);
        box.style.transform = o.animation === 'none' ? 'none' : o.animation === 'zoom' ? `scale(${0.94 + 0.06 * p})` : `translateY(${o.animation === 'fade' ? 0 : Math.round((1 - p) * 32)}px)`;
        if (o.camera) {
          const c = cameraAt(t, { start, end, ...o.camera }, o.depth ?? 1);
          const local = box.style.transform === 'none' ? '' : box.style.transform;
          box.style.transform = `translate(${c.x * width}px,${c.y * height}px) rotate(${c.rotate}deg) scale(${c.zoom}) ${local}`;
          box.style.filter = c.blur ? 'blur(' + c.blur + 'px)' : 'none';
        }
        draw(t);
      } });
      return box;
    }
    const api = { add, render(t) { layers.forEach(l => l.render(t)); }, async ready() {
      await Promise.all(images.map(i => i.decode()));
      const fonts = new Map();
      for (const e of root.querySelectorAll('*')) {
        const s = global.getComputedStyle(e), font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        fonts.set(font, (fonts.get(font) || '') + (e.textContent || '0123456789'));
      }
      await Promise.all([...fonts].map(([font, text]) => doc.fonts.load(font, text)));
    }, destroy() { root.remove(); } };
    for (const type of ['title', 'counter', 'comparison', 'flow', 'image', 'lowerThird', 'typewriter', 'chart', 'timeline', 'transition']) api[type] = options => add(type, options);
    return api;
  }
  global.VideoComponents = { create, ease, clamp, themes, beatAt, cameraAt };
})(globalThis);
