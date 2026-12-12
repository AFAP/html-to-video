/* 由 music.mjs preview 连同选定曲库片段写入项目的普通脚本。 */
(function (global) {
  const rate = 24000;

  global.createVideoBgm = (plan, sources) => ({
    async synthesize() {
      const decoder = new OfflineAudioContext(2, 1, rate);
      const decoded = new Map();
      for (const track of plan.tracks) {
        const bytes = Uint8Array.from(atob(sources[track.id]), char => char.charCodeAt(0));
        const clip = await decoder.decodeAudioData(bytes.buffer);
        const left = clip.getChannelData(0);
        const right = clip.getChannelData(Math.min(1, clip.numberOfChannels - 1));
        decoded.set(track.id, { left, right, gain: 10 ** ((track.gainDb ?? 0) / 20) });
      }

      const frames = Math.round(plan.duration * rate);
      const fade = Math.round(plan.fade * rate);
      const overlap = Math.round(plan.crossfade * rate);
      const step = plan.segmentLength - plan.crossfade;
      const wav = new ArrayBuffer(44 + frames * 4);
      const header = new DataView(wav);
      const text = (offset, value) => [...value].forEach((ch, i) => header.setUint8(offset + i, ch.charCodeAt(0)));
      text(0, 'RIFF'); header.setUint32(4, wav.byteLength - 8, true);
      text(8, 'WAVEfmt '); header.setUint32(16, 16, true);
      header.setUint16(20, 1, true); header.setUint16(22, 2, true);
      header.setUint32(24, rate, true); header.setUint32(28, rate * 4, true);
      header.setUint16(32, 4, true); header.setUint16(34, 16, true);
      text(36, 'data'); header.setUint32(40, wav.byteLength - 44, true);
      const toPCM = sample => Math.round(Math.max(-0.95, Math.min(0.95, sample)) * 32767);

      let previous, previousStart = 0;
      for (const [index, id] of plan.sequence.entries()) {
        const clip = decoded.get(id);
        const start = Math.round(index * step * rate);
        const end = index + 1 === plan.sequence.length ? frames : Math.min(frames, Math.round((index + 1) * step * rate));
        for (let frame = start; frame < end; frame++) {
          const offset = frame - start;
          let left = (clip.left[offset] ?? 0) * clip.gain;
          let right = (clip.right[offset] ?? 0) * clip.gain;
          if (previous && offset < overlap) {
            const angle = offset / overlap * Math.PI / 2;
            const from = Math.cos(angle) * previous.gain, to = Math.sin(angle);
            left = (previous.left[frame - previousStart] ?? 0) * from + left * to;
            right = (previous.right[frame - previousStart] ?? 0) * from + right * to;
          }
          const volume = fade ? Math.min(1, frame / fade, (frames - 1 - frame) / fade) : 1;
          header.setInt16(44 + frame * 4, toPCM(left * volume), true);
          header.setInt16(46 + frame * 4, toPCM(right * volume), true);
        }
        previous = clip;
        previousStart = start;
      }
      return wav;
    }
  });
})(globalThis);
