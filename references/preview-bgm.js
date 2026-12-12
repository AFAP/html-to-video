/* 由 music.mjs preview 连同选定曲库片段写入项目的普通脚本。 */
(function (global) {
  const rate = 24000;

  global.createVideoBgm = (plan, sources, voiceSource) => {
    let decodedPromise;
    const mix = { music: plan.musicGain ?? 1, voice: plan.narration?.gain };
    async function decode() {
      const decoder = new OfflineAudioContext(2, 1, rate);
      const decoded = new Map();
      async function load(data) {
        const raw = atob(data), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const clip = await decoder.decodeAudioData(bytes.buffer);
        const left = clip.getChannelData(0);
        const right = clip.getChannelData(Math.min(1, clip.numberOfChannels - 1));
        return { left, right };
      }
      for (const track of plan.tracks) {
        const clip = await load(sources[track.id]);
        decoded.set(track.id, { ...clip, gain: 10 ** ((track.gainDb ?? 0) / 20) });
      }
      return { decoded, voice: voiceSource ? await load(voiceSource) : null };
    }
    async function synthesize() {
      const { decoded, voice } = await (decodedPromise ||= decode());
      const { music: musicGain, voice: voiceGain } = mix;
      const frames = Math.round(plan.duration * rate);
      const fade = Math.round(plan.fade * rate);
      const voiceStart = Math.round((plan.narration?.start ?? 0) * rate);
      // 按旁白实际电平跟随，停顿后平滑恢复。左右声道共用同一个增益。
      const attack = 1 - Math.exp(-1 / (0.006 * rate)), release = 1 - Math.exp(-1 / (0.22 * rate));
      let duck = 1, hold = 0;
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

      let previous, previousStart = 0, previousEnd = 0;
      for (const [index, segment] of plan.segments.entries()) {
        const source = decoded.get(segment.id);
        const clip = { ...source, gain: source.gain * 10 ** ((segment.gainDb ?? 0) / 20) };
        const start = Math.round(segment.start * rate);
        const trim = Math.round((segment.offset ?? 0) * rate);
        const overlap = previousEnd - start;
        const end = Math.round((plan.segments[index + 1]?.start ?? plan.duration) * rate);
        for (let frame = start; frame < end; frame++) {
          const offset = frame - start;
          let left = (clip.left[trim + offset] ?? 0) * clip.gain;
          let right = (clip.right[trim + offset] ?? 0) * clip.gain;
          if (previous && offset < overlap) {
            const angle = offset / overlap * Math.PI / 2;
            const from = Math.cos(angle) * previous.gain, to = Math.sin(angle);
            left = (previous.left[frame - previousStart] ?? 0) * from + left * to;
            right = (previous.right[frame - previousStart] ?? 0) * from + right * to;
          }
          let vl = 0, vr = 0;
          if (voice && voiceGain) {
            const i = frame - voiceStart;
            vl = (voice.left[i] ?? 0) * voiceGain;
            vr = (voice.right[i] ?? 0) * voiceGain;
            if (Math.max(Math.abs(vl), Math.abs(vr)) > 0.025) hold = rate * 0.1;
            if (hold > 0) { duck += (plan.narration.duck - duck) * attack; hold--; }
            else duck += (1 - duck) * release;
          }
          const volume = musicGain * duck * (fade ? Math.min(1, frame / fade, (frames - 1 - frame) / fade) : 1);
          header.setInt16(44 + frame * 4, toPCM(left * volume + vl), true);
          header.setInt16(46 + frame * 4, toPCM(right * volume + vr), true);
        }
        previous = clip;
        previousStart = start - trim;
        previousEnd = Math.round(segment.end * rate);
      }
      return wav;
    }
    return { plan, mix, synthesize };
  };
})(globalThis);
