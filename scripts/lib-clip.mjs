// 区间以原片帧号为准。输出文件、抽样和字幕从零开始。
export function selectClip(source, options = {}) {
  const { fps, frames, duration } = source;
  const chapters = source.chapters ?? [];
  const partial = ['from', 'to', 'chapter'].some(k => options[k] !== undefined);
  let from = 0, to = duration;
  if (options.chapter !== undefined) {
    if (options.from !== undefined || options.to !== undefined) throw Error('--chapter 不能与 --from、--to 混用');
    const key = String(options.chapter);
    const byNumber = /^\d+$/.test(key);
    const index = byNumber ? Number(key) - 1 : chapters.findIndex(c => c.title === key);
    if (!chapters[index]) throw Error('找不到章节，请使用从 1 开始的序号或完整标题');
    if (!byNumber && chapters.some((c, i) => i !== index && c.title === key)) throw Error('章节重名，请改用序号');
    from = chapters[index].at;
    to = chapters[index + 1]?.at ?? duration;
  } else {
    from = Number(options.from ?? 0);
    to = Number(options.to ?? duration);
  }
  if (![from, to].every(Number.isFinite) || from < 0 || from >= to || to > duration + 1e-7) {
    throw Error(`区间需要 0 ≤ --from < --to ≤ ${duration} 秒`);
  }
  const first = t => Math.ceil(t * fps - 1e-7);
  const startFrame = first(from);
  const endFrame = Math.min(frames, first(to), options.smoke ? startFrame + 2 * fps : frames);
  const count = endFrame - startFrame;
  if (count < 1) throw Error('所选区间没有可用视频帧');
  const start = startFrame / fps, end = endFrame / fps;
  const meta = { ...source, duration: count / fps, frames: count };
  if (partial || options.smoke) {
    // 片头落在一个章节中间时，保留正在讲解的章节。
    meta.chapters = chapters.filter((c, i) => first(c.at) < endFrame &&
      first(chapters[i + 1]?.at ?? duration) > startFrame)
      .map(c => ({ ...c, at: Math.max(0, c.at - start) }));
    if (source.captions) {
      meta.captions = source.captions.filter(c => c.start < end && c.end > start)
        .map(c => ({ ...c, start: Math.max(0, c.start - start), end: Math.min(meta.duration, c.end - start) }));
    }
  }
  return { meta, clip: { partial, startFrame, endFrame, start, end, sourceFrames: frames } };
}
