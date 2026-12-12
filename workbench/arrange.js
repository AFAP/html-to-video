/* 工作台和命令行共用。start/end 是成片秒数，offset 是曲库片段内秒数。 */
(function (global) {
  'use strict';
  const round = n => Math.round(n * 1e6) / 1e6;
  function arrange(tracks, { duration, mode, crossfade, seed = 1, chapters }) {
    if (!tracks.length || !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(crossfade) || crossfade <= 0) throw Error('无效的编排参数');
    const length = Math.min(...tracks.map(t => t.duration));
    if (2 * crossfade >= length) throw Error('交叉淡化过长');
    const segments = [];
    if (mode === 'chapters') {
      if (!Array.isArray(chapters) || !chapters.length || chapters[0]?.at !== 0) throw Error('章节数组必须从第 0 秒开始');
      const byId = new Map(tracks.map(t => [t.id, t]));
      for (const [i, cue] of chapters.entries()) {
        const { at, id, offset = 0, gainDb = 0, title, bpm } = cue;
        const track = byId.get(id), next = i + 1 < chapters.length ? chapters[i + 1]?.at : duration;
        if (!track) throw Error('未知章节曲目：' + id);
        const beatOffset = cue.beatOffset ?? (bpm ? 0 : track.beatOffset ?? 0);
        if (![at, next, offset, gainDb, beatOffset].every(Number.isFinite) || next > duration || at >= next ||
            next - at < crossfade || offset < 0 || offset + 2 * crossfade > track.duration ||
            Math.abs(gainDb) > 24 || (bpm !== undefined && (!Number.isFinite(bpm) || bpm <= 0 || bpm > 400))) {
          throw Error('无效章节 ' + (i + 1) + '：检查起点、交叠时长、素材偏移、增益及 BPM');
        }
        const end = next === duration ? duration : round(next + crossfade);
        const body = end - at - crossfade;
        const count = Math.max(1, Math.ceil(body / (track.duration - offset - crossfade) - 1e-10));
        if (count > 1 && body / count < crossfade) throw Error('章节偏移过大，无法避免三段同时重叠');
        for (let j = 0; j < count; j++) {
          const start = round(at + j * body / count);
          const stop = j === count - 1 ? end : round(at + (j + 1) * body / count + crossfade);
          segments.push({ id, start, end: stop, offset, gainDb, title, bpm, beatOffset });
        }
      }
    } else if (mode === 'remix') {
      if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('组合编号应为 0–4294967295 的整数');
      let state = seed;
      const random = () => {
        state = (state + 0x6D2B79F5) | 0;
        let x = Math.imul(state ^ state >>> 15, 1 | state);
        x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
        return ((x ^ x >>> 14) >>> 0) / 4294967296;
      };
      let start = 0, last;
      while (start < duration) {
        const choices = tracks.length === 1 ? tracks : tracks.filter(track => track.id !== last);
        const track = choices[Math.floor(random() * choices.length)];
        const bar = track.bpm ? 240 / track.bpm : 1;
        const desired = duration <= 40 ? 8 : duration <= 90 ? 16 : 16 + 8 * Math.floor(random() * 3);
        const span = Math.max(Math.ceil(crossfade * 2 / bar), Math.round(desired / bar)) * bar;
        const end = Math.min(duration, round(start + span + crossfade));
        const downbeat = track.beatOffset ?? 0;
        const room = track.duration - (end - start) - downbeat;
        const offset = round(downbeat + Math.floor(random() * (Math.floor(room / bar) + 1)) * bar);
        segments.push({ id: track.id, start, end, offset });
        if (end === duration) break;
        start = round(end - crossfade);
        last = track.id;
      }
    } else {
      if (!['rotate', 'loop'].includes(mode)) throw Error('--mode 使用 rotate、loop 或 remix');
      const count = duration <= length ? 1 : Math.ceil((duration - crossfade) / (length - crossfade));
      for (let i = 0; i < count; i++) {
        const start = round(i * (length - crossfade));
        segments.push({ id: tracks[mode === 'loop' ? 0 : i % tracks.length].id, start, end: Math.min(duration, round(start + length)) });
      }
    }
    return segments;
  }
  global.arrangeMusic = arrange;
})(globalThis);
