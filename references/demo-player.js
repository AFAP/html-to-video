/* 普通脚本，截图、鼠标和输入框使用同一组原图坐标。 */
(function (global) {
  'use strict';
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const mix = (a, b, p) => a + (b - a) * p;
  const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
  const font = (size, weight = 500) => `${weight} ${size}px "Microsoft YaHei","PingFang SC",Arial,sans-serif`;
  const white = '#f6faff', accent = '#58efc7', ink = '#071e31';

  function camera(view, img, step, scrolled = false) {
    const aspect = img.naturalWidth / img.naturalHeight;
    const fit = Math.min(view.w, view.h * aspect);
    const r = step?.rect;
    const fitWidth = step?.action === 'scroll' || (scrolled && r && step.zoom == null);
    let w = fitWidth ? view.w : fit * (step?.zoom ?? (r ? 1.45 : 1));
    // 放大时为整个目标留边，边缘的菜单也不能被推到画外。
    if (r) w = Math.max(fit, Math.min(w, view.w * .93 / r.width, view.h * .93 * aspect / r.height));
    const h = w / aspect;
    const position = (span, extent, mid) => extent <= span ? (span - extent) / 2 :
      clamp(span / 2 - mid * extent, span - extent, 0);
    return { x: view.x + position(view.w, w, r ? r.x + r.width / 2 : .5),
      y: view.y + position(view.h, h, r ? r.y + r.height / 2 : .5), w, h };
  }
  function project(box, rect) {
    return { x: box.x + box.w * rect.x, y: box.y + box.h * rect.y, w: box.w * rect.width, h: box.h * rect.height };
  }

  function create(spec, plan) {
    const { steps, chapters, fps, duration, audio } = plan;
    const portrait = spec.format === 'portrait';
    const images = new Map(), shots = [];
    let g, W, H, view, backdrop;
    function round(x, y, w, h, radius = 8) {
      g.beginPath(); g.roundRect(x, y, w, h, radius);
    }
    function text(value, x, y, size, color, width, weight = 500) {
      g.font = font(size, weight); g.fillStyle = color; g.textBaseline = 'middle';
      g.fillText(value, x, y, width);
    }
    function header(s, i, t) {
      const left = view.x;
      const y = portrait ? 86 : 54;
      const pad = n => String(n).padStart(2, '0');
      text(pad(i + 1), left, y, 40, accent, 62, 700);
      text('/ ' + pad(steps.length), left + 62, y + 3, 26, '#97b1c1', 70);
      text(s.title, left + 153, y, 39, white, view.w - 420, 700);
      g.textAlign = 'right';
      text(spec.simulated ? '模拟演示' : spec.title, W - left, y, 26, '#bdcfda', 234);
      g.textAlign = 'left';
      g.fillStyle = '#274858'; g.fillRect(0, H - 6, W, 6);
      g.fillStyle = accent; g.fillRect(0, H - 6, W * t / duration, 6);
    }
    function field(step, box, p, active) {
      const b = project(box, step.rect);
      const chars = Array.from(step.input);
      const written = chars.slice(0, Math.floor(clamp(p) * chars.length)).join('');
      const size = Math.min(54, b.h * .56);
      const x = b.x + size * .4, y = b.y + b.h / 2;
      g.save(); round(b.x, b.y, b.w, b.h, 4); g.clip();
      g.fillStyle = '#fff'; g.fillRect(b.x, b.y, b.w, b.h);
      g.font = font(size);
      const full = g.measureText(step.input).width;
      const scale = Math.min(1, Math.max(1, b.w - size) / Math.max(1, full));
      g.translate(x, y); g.scale(scale, 1);
      text(written, 0, 0, size, '#14283e', full + 1);
      if (active) { g.fillStyle = '#0378e7'; g.fillRect(g.measureText(written).width + 2, -size * .57, 3, size * 1.14); }
      g.restore();
    }
    function focus(s, b, alpha) {
      g.save(); g.globalAlpha = alpha;
      const x = b.x - 6, y = b.y - 6, w = b.w + 12, h = b.h + 12;
      round(x, y, w, h, 12);
      g.rect(0, 0, W, H);
      g.fillStyle = `rgba(3,17,36,${s.dim})`; g.fill('evenodd');
      round(x, y, w, h, 12);
      g.strokeStyle = '#092b48'; g.lineWidth = 8; g.stroke();
      g.strokeStyle = accent; g.lineWidth = 5; g.stroke();
      if (s.label) {
        g.font = font(27, 700);
        const width = Math.min(view.w - 32, g.measureText(s.label).width + 40);
        const cx = clamp(x + w / 2, view.x + width / 2 + 12, view.x + view.w - width / 2 - 12);
        const above = y - view.y >= 84;
        const top = above ? y - 75 : y + h + 21;
        if (top + 55 <= view.y + view.h) {
          const tx = clamp(x + w / 2, cx - width / 2 + 16, cx + width / 2 - 16);
          const base = above ? top + 53 : top;
          round(cx - width / 2, top, width, 54, 11);
          g.fillStyle = accent; g.fill();
          g.beginPath(); g.moveTo(tx - 10, base); g.lineTo(tx, base + (above ? 11 : -11)); g.lineTo(tx + 10, base); g.fill();
          text(s.label, cx - width / 2 + 20, top + 27, 27, ink, width - 40, 700);
        }
      }
      g.restore();
    }
    function pointer(x, y, tap, since) {
      g.save(); g.translate(x, y);
      if (since >= 0 && since < .54) {
        const p = since / .54;
        g.beginPath(); g.arc(0, 0, 14 + p * 46, 0, Math.PI * 2);
        g.globalAlpha = 1 - p; g.lineWidth = 6; g.strokeStyle = accent; g.stroke();
        g.globalAlpha = .38 * (1 - p); g.fillStyle = accent; g.fill(); g.globalAlpha = 1;
      }
      if (tap) {
        g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2);
        g.fillStyle = '#0467ebaa'; g.fill(); g.strokeStyle = white; g.lineWidth = 4; g.stroke();
      } else {
        const scale = 1 - Math.max(0, 1 - Math.abs(since - .08) / .09) * .19;
        g.scale(scale, scale);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(3, 46); g.lineTo(14, 34); g.lineTo(25, 55);
        g.lineTo(34, 50); g.lineTo(23, 30); g.lineTo(41, 29); g.closePath();
        g.lineJoin = 'round'; g.shadowColor = '#00152c66'; g.shadowBlur = 8; g.shadowOffsetY = 3;
        g.fillStyle = ink; g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.stroke();
      }
      g.restore();
    }

    return {
      title: spec.title, fps, duration, chapters, audio,
      defaultFormat: spec.format, formats: [spec.format],
      captions: { cues: plan.captions, style: { fontSize: portrait ? 48 : 39, bottom: .026, maxWidth: .94,
        background: 'transparent', lineHeight: 1.22, padding: 2, color: white } },
      async setup(ctx) {
        W = ctx.width; H = ctx.height;
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H; ctx.stage.append(canvas); g = canvas.getContext('2d', { alpha: false });
        view = portrait ? { x: 36, y: 168, w: W - 72, h: H - 373 } : { x: 56, y: 106, w: W - 112, h: H - 220 };
        backdrop = g.createLinearGradient(0, 0, W, H);
        backdrop.addColorStop(0, '#0a2539'); backdrop.addColorStop(.65, '#0c1a30'); backdrop.addColorStop(1, '#062d36');
        await Promise.all(Object.entries(spec.screens).map(async ([key, src]) => {
          const img = new Image(); img.src = src;
          try { await img.decode(); } catch { throw Error('截图无法解码：' + src); }
          images.set(key, img);
        }));
        // 预排相同页面上的连续镜头。滚动后的轻点不应突然缩回整张长图。
        let scrolled = false;
        for (const [i, step] of steps.entries()) {
          const img = images.get(step.screen);
          const same = steps[i - 1]?.screen === step.screen;
          if (!same || step.action === 'show') scrolled = false;
          if (step.action === 'scroll') scrolled = true;
          const to = camera(view, img, step, scrolled);
          const from = same ? shots[i - 1].to : camera(view, img);
          if (!same && step.action === 'scroll') Object.assign(from, to, { y: to.h > view.h ? view.y : to.y });
          shots[i] = { from, to, first: same ? shots[i - 1].first : i };
        }
      },
      render(t) {
        const i = Math.max(0, steps.findLastIndex(step => step.start <= t));
        const s = steps[i], previous = steps[i - 1], img = images.get(s.screen);
        const elapsed = t - s.start, span = s.end - s.start;
        const same = previous?.screen === s.screen;
        const { from, to, first } = shots[i];
        const move = ease((elapsed - .12) / Math.min(span * .43, s.action === 'scroll' ? 1.75 : .88));
        const box = {};
        for (const key of ['x', 'y', 'w', 'h']) box[key] = mix(from[key], to[key], move);
        g.fillStyle = backdrop; g.fillRect(0, 0, W, H);
        header(s, i, t);
        g.save(); round(view.x, view.y, view.w, view.h, 14); g.clip();
        g.drawImage(img, box.x, box.y, box.w, box.h);
        // 同一张表单上的前序输入每帧重建，不依赖播放历史。
        for (let k = first; k < i; k++) if (steps[k].action === 'type') field(steps[k], box, 1, false);
        const typing = s.action === 'type';
        const arrival = Math.min(.98, span * .34);
        const click = typing ? arrival : Math.max(arrival, span - .68);
        if (s.rect) {
          const b = project(box, s.rect);
          if (typing) field(s, box, (elapsed - arrival) / Math.max(.35, (span - arrival) * .73), elapsed >= arrival);
          focus(s, b, ease((move - .35) / .65));
          if (['type', 'click', 'tap'].includes(s.action)) {
            const start = same && previous.rect ? project(from, previous.rect) : { x: view.x + view.w * .41, y: view.y + view.h * .69, w: 0, h: 0 };
            const p = ease(elapsed / arrival);
            const x = mix(start.x + start.w * .5, b.x + b.w * (typing ? .08 : .5), p);
            const y = mix(start.y + start.h * .5, b.y + b.h * .5, p) - 46 * Math.sin(p * Math.PI);
            if (s.action === 'tap') {
              if (elapsed >= click - .25 && elapsed <= click + .54) pointer(b.x + b.w / 2, b.y + b.h / 2, true, elapsed - click);
            } else if (!typing || elapsed < arrival + .32) pointer(x, y, false, elapsed - click);
          }
        }
        if (s.keys) {
          g.font = font(37, 700);
          const w = Math.min(view.w - 60, g.measureText(s.keys).width + 62), top = view.y + view.h - 112;
          round((W - w) / 2, top, w, 82, 16); g.fillStyle = ink; g.fill();
          text(s.keys, (W - w) / 2 + 31, top + 41, 37, white, w - 62, 700);
        }
        g.restore();
      }
    };
  }
  global.VideoDemo = { create };
})(globalThis);
