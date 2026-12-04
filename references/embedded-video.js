/* 由 init 建立 5 秒横屏项目后，将本文件用作 project.js，并添加 assets/clip.mp4。 */
(function () {
  'use strict';
  const source = 'assets/clip.mp4';
  let clip, screen, buffer, drawing;

  function waitForMedia(event, isReady) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(Error(`${source} 等待 ${event} 超时`)), 3000);
      function finish(error) {
        clearTimeout(timer);
        clip.removeEventListener(event, onReady);
        clip.removeEventListener('error', onError);
        if (error) reject(error);
        else resolve();
      }
      function onReady() { if (isReady()) finish(); }
      function onError() { finish(Error(`${source} 加载或解码失败（${clip.error?.code}）`)); }
      clip.addEventListener(event, onReady);
      clip.addEventListener('error', onError);
      if (clip.error) onError();
      else onReady();
    });
  }

  window.VIDEO_PROJECT = {
    title: '内嵌视频示例', fps: 30, duration: 5, formats: ['landscape'],
    captions: { cues: [
      { start: 0, end: 1, text: '开场' },
      { start: 1, end: 2, text: '中段' },
      { start: 2, end: 5, text: '结尾' }
    ] },
    async setup({ stage, width, height }) {
      clip = document.createElement('video');
      clip.hidden = true;
      clip.muted = true;
      clip.playsInline = true;
      clip.preload = 'auto';
      clip.src = source;
      const visible = document.createElement('canvas');
      buffer = document.createElement('canvas');
      visible.width = buffer.width = width;
      visible.height = buffer.height = height;
      screen = visible.getContext('2d');
      drawing = buffer.getContext('2d');
      stage.append(clip, visible);
      await waitForMedia('loadeddata', () => clip.readyState >= clip.HAVE_CURRENT_DATA);
      if (!Number.isFinite(clip.duration) || clip.duration <= 0) throw Error(`${source} 需要有限片长`);
    },
    async render(t, { width, height }) {
      drawing.fillStyle = '#102044';
      drawing.fillRect(0, 0, width, height);

      // 短素材停在最后一帧。定位期间只修改未挂载的画布。
      const target = Math.min(t, Math.max(0, clip.duration - 0.001));
      const atTarget = () => Math.abs(clip.currentTime - target) < 0.0001;
      if (!atTarget()) clip.currentTime = target;
      await waitForMedia('seeked', () => atTarget() && !clip.seeking && clip.readyState >= clip.HAVE_CURRENT_DATA);

      const scale = Math.min(width * 0.8 / clip.videoWidth, height * 0.8 / clip.videoHeight);
      const w = clip.videoWidth * scale, h = clip.videoHeight * scale;
      drawing.drawImage(clip, (width - w) / 2, (height - h) / 2, w, h);
      return () => screen.drawImage(buffer, 0, 0);
    }
  };
})();
