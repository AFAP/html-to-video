// 只替换这个文件即可创作；DOM / SVG / Canvas 都能放在同一个 stage 内。
(function () {
  let canvas, g, scene;
  // init.mjs 会替换这四个占位符；直接双击模板时退回演示参数，方便先预览播放器。
  const template = { title: '__TITLE__', format: '__FORMAT__', fps: '__FPS__', duration: '__DURATION__' };
  const replaced = value => !/^__[A-Z_]+__$/.test(String(value));
  const title = replaced(template.title) ? template.title : 'HTML 视频模板';
  const format = replaced(template.format) ? template.format : 'landscape';
  const fps = replaced(template.fps) ? Number(template.fps) : 30;
  const duration = replaced(template.duration) ? Number(template.duration) : 8;
  window.VIDEO_PROJECT = {
    title,
    defaultFormat: format,
    formats: [format],
    fps, duration,
    chapters: [{ at: 0, title: '开场' }, { at: 4, title: '时间驱动画面' }],
    // cues 使用绝对秒数；可改用由 captions.mjs 导入的 window.VIDEO_CAPTIONS。
    captions: { cues: [{ start: 0.6, end: 3.8, text: '先在 HTML 中查看效果，确认后再导出。' }] },
    async setup({ stage, width, height }) {
      canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      stage.append(canvas);
      g = canvas.getContext('2d', { willReadFrequently: new URLSearchParams(location.search).get('export') === '1' });
      scene = VideoComponents.create(stage, { width, height });
      scene.counter({ start: 4, end: duration, from: 0, to: 100, suffix: '%', label: '每一帧都可准确定位', fontSize: 100, rect: { x: 0.32, y: 0.64, width: 0.6, height: 0.2 } });
      await scene.ready();
    },
    render(t, { width: w, height: h, format }) {
      g.resetTransform(); g.globalAlpha = 1; g.clearRect(0, 0, w, h);
      g.fillStyle = '#101c38'; g.fillRect(0, 0, w, h);
      const p = Math.min(1, Math.max(0, (t % 4) / 0.8));
      const e = 1 - Math.pow(1 - p, 3);
      g.fillStyle = '#a6c5ff'; g.beginPath();
      g.arc(w * 0.5 + Math.sin(t) * w * 0.18, h * 0.33, 60 + 40 * Math.sin(t * 1.4), 0, Math.PI * 2); g.fill();
      g.textAlign = 'center'; g.fillStyle = '#ffffff';
      g.font = `700 ${format === 'portrait' ? 82 : 108}px "Microsoft YaHei", sans-serif`;
      g.globalAlpha = e;
      g.fillText(t < 4 ? 'HTML，让画面动起来' : '每一帧，都有准确时间', w / 2, h * 0.54 + (1 - e) * 32);
      g.globalAlpha = 1; g.font = '32px "Microsoft YaHei", sans-serif'; g.fillStyle = '#b8cae9';
      if (t < 4) g.fillText('可播放 · 可定位 · 可导出 MP4', w / 2, h * 0.64);
      scene.render(t);
    }
  };
})();
