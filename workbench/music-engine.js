/* 本地原创配乐引擎：同一乐谱在浏览器与 Node 中使用同一合成器，无在线依赖。
 *
 * 设计原则（来自配乐方法论文档）：
 *   1. 和弦进行是公共词汇，识别度交给动机；
 *   2. 段落之间改变的是"配器层"，不是只改力度；
 *   3. 动机按段落变形：原形 → 回答 → 片段 → 再现 → 回归；
 *   4. 留白与层进出一起做，响度弧线才听得出来。
 */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const MASTER_RANGE = 4;
  const TRACKS = [
    { id: 'melody', label: '主题', color: '#edc184' },
    { id: 'harmony', label: '和声', color: '#9caae8' },
    { id: 'bass', label: '低音', color: '#7db9a3' },
    { id: 'pulse', label: '织体', color: '#96cbd8' },
    { id: 'drums', label: '节奏', color: '#c991a5' },
    { id: 'space', label: '空间', color: '#a7a9b0' }
  ];
  // 五套方向，对应视频常见的五种用途
  const PRESETS = {
    cinema: { label: '叙事电影', description: '八分音符钢琴贯穿，低音与轻打击乐托住四拍，弦乐逐层推进。', bpm: 88, key: 2, mode: 'minor', energy: 0.55, space: 0.4, drums: 'soft', arp: 'eighth', motif: 'narrate', timbre: 'piano' },
    warm:   { label: '温暖讲述', description: '规律的钢琴分解和弦、轻低音与边鼓，旋律以问答乐句展开。', bpm: 96, key: 0, mode: 'major', energy: 0.4, space: 0.3, drums: 'soft', arp: 'eighth', motif: 'warm', timbre: 'piano' },
    pulse:  { label: '精密电子', description: '切分低音、短音型与分层鼓组，适合信息推进。', bpm: 116, key: 9, mode: 'minor', energy: 0.75, space: 0.25, drums: 'four', arp: 'sixteenth', motif: 'pulse', timbre: 'synth' }
  };
  // 内置动机：面向科普/商业的类型化写法，全部原创，可直接选用或改音级
  const MOTIFS = {
    narrate: { name: '叙述', scene: '科普 · 讲解', degrees: [0, 4, 3, 2, 1, 0], note: '先上行再回落，适合铺陈与解说' },
    warm:    { name: '温暖', scene: '商业 · 品牌', degrees: [2, 4, 3, 2, 1, 0], note: '从中音起，柔和收束' },
    pulse:   { name: '推进', scene: '科技 · 发布', degrees: [0, 2, 4, 6, 4, 2], note: '阶梯上行，适合信息密度高的段落' },
    discover:{ name: '发现', scene: '科普 · 探索', degrees: [0, 2, 4, 7, 4, 2], note: '五度跳跃，明亮、有好奇心' },
    spark:   { name: '灵光', scene: '商业 · 创意', degrees: [0, 4, 7, 9, 7, 4], note: '琶音式上行，适合亮点与转折' },
    steady:  { name: '稳健', scene: '商业 · 汇报', degrees: [0, 2, 3, 4, 2, 0], note: '级进上下，克制、可信' }
  };

  // 段落配方：每段哪些层进来、动机用哪种形态
  const RECIPES = {
    intro: { harmony: 0.55, melody: 0.50, bass: 0.00, pulse: 0.00, drums: 0.00, form: 'head' },
    verse: { harmony: 0.60, melody: 0.75, bass: 0.55, pulse: 0.40, drums: 0.28, form: 'answer' },
    build: { harmony: 0.78, melody: 0.68, bass: 0.9, pulse: 0.9, drums: 0.86, form: 'answer' },
    drop:  { harmony: 0.85, melody: 1.00, bass: 1.00, pulse: 0.85, drums: 1.00, form: 'full' },
    outro: { harmony: 0.55, melody: 0.55, bass: 0.20, pulse: 0.00, drums: 0.00, form: 'return' }
  };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function random(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

  function config(input = {}) {
    if (input.version !== undefined && input.version !== 1) throw Error('不支持的配乐方案版本');
    const preset = input.preset ?? 'cinema';
    if (!Object.hasOwn(PRESETS, preset)) throw Error('未知配乐方向：' + preset);
    const p = PRESETS[preset];
    const out = {
      version: 1, title: '未命名配乐', duration: 32, variation: 0.5, seed: 17026,
      soundEngine: 'sampled', motifMode: 'develop', motifDegrees: [0, 4, 3, 2, 1, 0], feel: 0.55,
      ...p, ...input, preset
    };
    const motifId = input.motif ?? p.motif ?? 'narrate';
    if (input.motif && input.motif !== 'custom' && !MOTIFS[motifId]) throw Error('未知动机：' + motifId + '（可选 ' + Object.keys(MOTIFS).join('/') + '）');
    out.motif = input.motif && input.motif !== 'custom' ? input.motif : (input.motifDegrees ? 'custom' : motifId);
    out.motifDegrees = input.motifDegrees ?? MOTIFS[motifId].degrees;
    out.timbre = input.timbre ?? p.timbre ?? 'auto';
    if (!['auto', 'piano', 'marimba', 'bell', 'synth'].includes(out.timbre)) throw Error('音色使用 auto/piano/marimba/bell/synth');

    const num = (name, min, max) => { if (!Number.isFinite(out[name]) || out[name] < min || out[name] > max) throw Error(`无效参数 ${name}：${min}–${max}`); };
    num('duration', 8, 180); num('bpm', 60, 150); num('key', 0, 11); num('energy', 0, 1); num('variation', 0, 1); num('space', 0, 1); num('seed', 1, 2147483647); num('feel', 0, 1);
    if (!Number.isInteger(out.key) || !Number.isInteger(out.seed) || !['minor', 'major', 'dorian'].includes(out.mode) || !['develop', 'repeat'].includes(out.motifMode) || !['sampled', 'synthetic'].includes(out.soundEngine)) throw Error('无效调性、种子、音源或动机方式');
    if (!['soft', 'four', 'none'].includes(out.drums) || !['eighth', 'sixteenth', 'quarter'].includes(out.arp)) throw Error('无效鼓型或织体密度');
    if (!Array.isArray(out.motifDegrees) || out.motifDegrees.length < 3 || out.motifDegrees.length > 8 || out.motifDegrees.some(n => !Number.isInteger(n) || n < -7 || n > 14)) throw Error('主题需要 3–8 个整数音级（-7 至 14）');
    if (typeof out.title !== 'string' || out.title.length > 120) throw Error('标题过长');
    if (out.sections !== undefined) {
      if (!Array.isArray(out.sections) || out.sections.length < 2 || out.sections.length > 8) throw Error('sections 需要 2–8 段');
      for (const s of out.sections) if (!RECIPES[s.name] || !Number.isFinite(s.at) || s.at < 0) throw Error('sections 使用 intro/verse/build/drop/outro 与秒数 at');
    }
    out.mix = Object.fromEntries(TRACKS.map(t => [t.id, input.mix?.[t.id] ?? 1]));
    if (Object.values(out.mix).some(n => !Number.isFinite(n) || n < 0 || n > 1.5)) throw Error('分轨音量应在 0–1.5 之间');
    return out;
  }

  function nearestVoicing(pcs, previous) {
    const candidates = pcs.map(pc => [pc + 48, pc + 60, pc + 72].filter(n => n >= 48 && n <= 81));
    let best, cost = Infinity;
    function visit(notes) {
      if (notes.length === pcs.length) {
        const sorted = [...notes].sort((a, b) => a - b);
        if (sorted.some((n, i) => i && n - sorted[i - 1] < 3) || sorted.at(-1) - sorted[0] > 23) return;
        const score = sorted.reduce((s, n, i) => s + Math.abs(n - (previous?.[i] ?? (53 + i * 5))), 0);
        if (score < cost) { best = sorted; cost = score; } return;
      }
      for (const note of candidates[notes.length]) visit([...notes, note]);
    }
    visit([]); return best || pcs.map((pc, i) => pc + 48 + (i > 1 ? 12 : 0)).sort((a, b) => a - b);
  }

  // 段落布局：铺陈/收束固定，中间按比例分；也可由调用方给分镜落点
  function layout(c, bar) {
    const total = Math.max(2, Math.ceil(c.duration / bar));
    const split = (bars) => {
      const intro = bars >= 10 ? 2 : 1;
      const outro = bars >= 8 ? Math.max(2, Math.min(4, Math.round(bars * 0.1))) : 1;
      let body = bars - intro - outro;
      if (body < 3) return [{ name: 'intro', bars: 1 }, { name: 'drop', bars: Math.max(1, bars - 2) }, { name: 'outro', bars: 1 }];
      const verse = Math.max(1, Math.round(body * 0.35));
      const build = Math.max(1, Math.round(body * 0.3));
      const drop = body - verse - build;
      return [{ name: 'intro', bars: intro }, { name: 'verse', bars: verse }, { name: 'build', bars: build }, { name: 'drop', bars: drop }, { name: 'outro', bars: outro }];
    };
    let parts;
    if (Array.isArray(c.sections) && c.sections.length) {
      const marks = c.sections.map(s => ({ name: s.name, bar: Math.max(0, Math.min(total - 1, Math.round(s.at / bar))) })).sort((a, b) => a.bar - b.bar).filter((m, i, a) => i === 0 || m.bar !== a[i - 1].bar);
      if (marks[0].bar !== 0) marks[0].bar = 0;
      parts = marks.map((m, i) => ({ name: m.name, bars: (i + 1 < marks.length ? marks[i + 1].bar : total) - m.bar })).filter(p => p.bars > 0);
    } else parts = split(total);
    let cursor = 0;
    return parts.map(p => {
      const start = cursor, end = cursor + p.bars;
      cursor = end;
      return { name: p.name, start, end, startAt: start * bar, endAt: Math.min(c.duration, end * bar) };
    });
  }

  // 段落层：在基础配方上叠加 energy 与方向
  function layersFor(name, c) {
    const r = RECIPES[name], e = c.energy, out = { ...r };
    out.drums *= 0.45 + 0.95 * e;
    out.bass *= 0.6 + 0.6 * e;
    out.pulse *= 0.5 + 0.8 * e;
    if (e < 0.42 && name !== 'drop') out.drums = 0;
    if (e > 0.72 && name === 'verse') out.drums = Math.max(out.drums, 0.3);
    if (c.preset === 'warm') out.drums *= 0.3;
    return out;
  }

  // 人性化：摇摆、微时序、乐句强弱、长度与 ghost note，让网格感退下去
  function humanize(notes, score, c, rand) {
    const feel = c.feel ?? 0.55;
    if (feel <= 0.001) return;
    for (const n of notes) {
      const isDrum = n.track === 'drums';
      const pos = ((n.at % score.beat) + score.beat) % score.beat;
      // 8 分反拍的摇摆
      if (!isDrum && Math.abs(pos - score.beat / 2) < 0.02) n.at += feel * score.beat * 0.055;
      // 乐器微时序：鼓更贴，旋律更松
      n.at += (rand() - 0.5) * 2 * (isDrum ? 0.004 : 0.013) * feel;
      // 段落内的呼吸：开头收一点、中段放开、结尾再收
      const sec = score.sections.find(s => n.at >= s.start && n.at < s.end) || score.sections.at(-1);
      const q = Math.min(1, Math.max(0, (n.at - sec.start) / Math.max(0.001, sec.end - sec.start)));
      const swell = 0.86 + 0.26 * Math.sin(Math.PI * q);
      n.velocity = Math.min(0.7, n.velocity * swell * (1 + (rand() - 0.5) * 0.22 * feel));
      n.length *= 1 + (rand() - 0.5) * 0.18 * feel;
      if (n.instrument === 'hat' && rand() < 0.14 * feel) n.velocity *= 0.22;
      if (n.track === 'pulse' && rand() < 0.09 * feel) n.velocity *= 0.3;
      // 小节级起伏：有的小节收，有的放开，避免每小节一样重
      const barIdx = Math.floor(n.at / score.bar);
      const swingBar = Math.abs(Math.sin(barIdx * 12.9898 + (c.seed % 1000) * 0.017));
      n.velocity *= 1 + (swingBar - 0.5) * 0.5 * feel;
      // 留白：偶尔抽掉织体与踩镲，给乐句透气
      if (n.track === 'pulse' && rand() < 0.10 * feel) n.velocity = 0;
      if (n.instrument === 'hat' && rand() < 0.12 * feel) n.velocity = 0;
      n.at = Math.max(0, Math.min(c.duration - 0.01, n.at));
    }
    for (let i = notes.length - 1; i >= 0; i--) if (notes[i].velocity <= 0.002) notes.splice(i, 1);
    notes.sort((a, b) => a.at - b.at);
  }

  function plan(input = {}) {
    const c = config(input), rand = random(c.seed), beat = 60 / c.bpm, bar = 4 * beat;
    const scale = c.mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : c.mode === 'dorian' ? [0, 2, 3, 5, 7, 9, 10] : [0, 2, 3, 5, 7, 8, 10];
    const degree = (n, octave = 60) => octave + c.key + scale[((n % 7) + 7) % 7] + Math.floor(n / 7) * 12;
    const timbre = c.timbre === 'auto' ? (c.preset === 'pulse' ? 'synth' : 'piano') : c.timbre;
    const leadInst = timbre === 'marimba' ? 'marimba' : timbre === 'bell' ? 'bell' : timbre === 'synth' ? 'pluck' : 'keys';
    const arpInst = timbre === 'marimba' ? 'marimba' : timbre === 'bell' ? 'bell' : 'pluck';
    const harmonyInst = timbre === 'piano' && c.preset === 'warm' ? 'keys' : 'pad';
    const parts = layout(c, bar);
    const bars = parts.at(-1).end;
    const sections = parts.map(p => ({
      title: { intro: '铺陈', verse: '展开', build: '推进', drop: '爆发', outro: '收束' }[p.name],
      name: p.name, start: p.startAt, end: Math.min(c.duration, p.end * bar), bars: p.end - p.start,
      energy: p.name === 'drop' ? 1 : p.name === 'intro' || p.name === 'outro' ? 0.3 : 0.65
    }));
    // 让最后一段正好覆盖片尾
    sections.at(-1).end = c.duration;

    let prev;
    const chords = [];
    const notes = [];
    const phrases = [];
    const add = (track, at, length, midi, velocity, instrument, pan = 0) => {
      if (at < 0 || at >= c.duration - 0.12 || length <= 0) return;
      notes.push({ track, at: +at.toFixed(6), length: +Math.min(length, c.duration - at).toFixed(6), midi, velocity: clamp(velocity, 0, 0.7), instrument, pan: clamp(pan, -0.8, 0.8), seed: Math.floor(rand() * 2147483646) + 1 });
    };

    for (let b = 0; b < bars; b++) {
      const p = parts.find(x => b >= x.start && b < x.end) || parts.at(-1);
      const closing = b === bars - 1;
      const rootDegree = closing ? 0 : (c.mode === 'major' ? [0, 4, 5, 3] : [0, 5, 2, 6])[b % 4];
      let pcs = (closing ? [0, 2, 4] : [0, 2, 4, 6]).map(n => degree(rootDegree + n, 0) % 12);
      if (!closing && b % 2 === 1) pcs = pcs.concat([degree(rootDegree + 1, 0) % 12]);
      if (!closing && p.section === 'drop' && b % 4 === 3) pcs = pcs.concat([degree(rootDegree + 6, 0) % 12]);
      pcs = [...new Set(pcs)];
      const voices = nearestVoicing(pcs, prev); prev = voices;
      let root = degree(rootDegree, 36); while (root > 47) root -= 12;
      chords.push({ at: b * bar, end: closing ? c.duration : (b + 1) * bar, root, notes: voices, degree: rootDegree, section: p.name });
    }

    // 分轨编排：每段只让该进来的层进来
    for (let b = 0; b < bars; b++) {
      const chord = chords[b], p = parts.find(x => b >= x.start && b < x.end) || parts.at(-1);
      const L = layersFor(p.name, c), at = chord.at, ending = b === bars - 1;
      const energy = c.energy;
      if (L.harmony > 0) {
        const dur = ending ? c.duration - at : bar - 0.18;
        chord.notes.forEach((n, i) => add('harmony', at + i * .008, dur, n, (.030 + energy * .022) * L.harmony, harmonyInst, (i - 1.5) * (0.18 + c.space * 0.4)));
      }
      if (L.bass > 0) {
        const pattern = ending ? [0] : c.preset === 'pulse' ? [0, 1.5, 2, 3.5] : [0, 2];
        pattern.forEach((v, i) => add('bass', at + v * beat, (ending ? 2.5 : i % 2 ? .68 : .88) * beat, chord.root + (c.preset === 'pulse' && i === 3 ? 12 : 0), (.105 + energy * .065) * L.bass * (i % 2 ? .82 : 1), 'bass'));
      }
      if (L.pulse > 0) {
        const arp = [0, 2, 1, 2, 0, 2, 1, 2], accents = [1, .55, .74, .58, .9, .55, .76, .62];
        const steps = c.arp === 'sixteenth' && (p.name === 'build' || p.name === 'drop') ? 16 : c.arp === 'quarter' ? 4 : 8;
        for (let i = 0; i < (ending ? Math.min(4, steps) : steps); i++) {
          if (L.pulse < 0.45 && i % 2) continue;
          const idx = steps === 16 ? Math.floor(i / 2) % 8 : i % 8;
          add('pulse', at + i * (bar / steps), .43 * (bar / steps), chord.notes[arp[idx]], (.034 + energy * .022) * L.pulse * accents[idx] * (ending ? 1 - i * .16 : 1), arpInst, i % 2 ? .22 : -.22);
        }
      }
      if (L.drums > 0 && c.drums !== 'none') {
        const lvl = L.drums;
        if (c.drums === 'four') {
          const kicks = p.name === 'drop' ? [0, 1, 2, 3] : [0, 2];
          kicks.forEach(v => add('drums', at + v * beat, .32, 36, (.10 + energy * .08) * lvl, 'kick'));
          if (p.name === 'build' || p.name === 'drop') [1, 3].forEach(v => add('drums', at + v * beat + .006, .09, 38, (.055 + energy * .045) * lvl, 'snare', .05));
          for (let i = 0; i < 8; i++) add('drums', at + i * .5 * beat + (i % 2 ? .004 : 0), .065, 42, (.020 + energy * .018) * lvl * (i % 2 ? .8 : .52), 'hat', i % 2 ? .22 : -.22);
        } else {
          add('drums', at, .32, 36, (.090 + energy * .07) * lvl, 'kick');
          if (p.name !== 'intro' && p.name !== 'outro') {
            [1, 3].forEach(v => add('drums', at + v * beat, .09, 37, (.045 + energy * .035) * lvl, 'rim', v % 2 ? .18 : -.18));
            for (let i = 0; i < 4; i++) add('drums', at + i * beat, .05, 42, (.008 + energy * .008) * lvl * (i % 2 ? .9 : .5), 'hat', i % 2 ? .2 : -.2);
          }
        }
      }
    }

    // 主题：每段按动机形态铺两小节乐句
    const rhythms = { 3: [0, 3, 6], 4: [0, 2, 4.5, 6], 5: [0, 1.5, 3, 4.5, 6], 6: [0, 1, 1.5, 3, 4.5, 6], 7: [0, 1, 1.5, 3, 4, 5, 6.5], 8: [0, 1, 1.5, 2.5, 4, 5, 6, 7] };
    const developed = c.motifMode === 'develop' && c.variation > 0.02;
    for (const p of parts) {
      const L = layersFor(p.name, c);
      if (L.melody <= 0) continue;
      for (let b = p.start; b < p.end; b += 2) {
        const at = b * bar, phraseIndex = Math.floor((b - p.start) / 2);
        const end = Math.min((b + 2) * bar, p.end * bar, c.duration);
        const form = melodyForm(p.name, phraseIndex, c);
        phrases.push({ at, end, transform: FORM_LABEL[form] });
        const rhythm = [...rhythms[c.motifDegrees.length]];
        if (form === 'fragment' && rhythm.length >= 5) { rhythm[1] += .5; rhythm[2] += .5; }
        const startChord = chords[b];
        const head = c.motifDegrees[0];
        const shifts = developed && phraseIndex > 0 ? [-2, -1, 0, 1, 2].filter(v => startChord.notes.some(n => n % 12 === degree(head + v, 0) % 12)) : [0];
        const phraseShift = shifts.reduce((a, v) => Math.abs(v) < Math.abs(a) ? v : a, shifts[0] ?? 0);
        const events = c.motifDegrees.map((d, i) => ({ d, i, at: at + rhythm[i] * beat })).filter(e => e.at < end - .1);
        const keep = form === 'fragment' ? (e) => e.i % 2 === 0 || e.i === c.motifDegrees.length - 1 : () => true;
        events.filter(keep).forEach(({ d, i, at: eventAt }, eventIndex) => {
          let step = d + phraseShift;
          if (developed && phraseIndex > 0) {
            if (form === 'shift') step += Math.round(c.variation * 2);
            if (form === 'return' && i >= c.motifDegrees.length - 2) step += i % 2 ? -1 : 1;
          }
          let midi = degree(step, 60);
          const current = chords.findLast(x => x.at <= eventAt + 1e-6);
          if (developed && i === c.motifDegrees.length - 1) {
            const choices = current.notes.flatMap(n => [n - 12, n, n + 12]).filter(n => n >= 55 && n <= 79);
            if (choices.length) midi = choices.reduce((a, n) => Math.abs(n - midi) < Math.abs(a - midi) ? n : a);
          }
          const candidates = [-36, -24, -12, 0, 12, 24, 36].map(v => midi + v).filter(n => n >= 55 && n <= 79);
          midi = candidates.reduce((a, n) => Math.abs(n - midi) < Math.abs(a - midi) ? n : a);
          const next = events[eventIndex + 1]?.at ?? end;
          const timing = eventIndex ? (rand() - .5) * .012 : 0;
          const vel = (.066 + c.energy * .03) * L.melody * ([1, .78, .88, .92, .8, .9][i % 6]) * (.97 + rand() * .06);
          add('melody', eventAt + timing, Math.max(.12, next - eventAt - .09), midi, vel, leadInst, (i % 2 ? 1 : -1) * (0.06 + c.space * 0.12));
          if (p.name === 'drop' && i === 0) add('melody', eventAt + .02, Math.max(.12, next - eventAt), midi - 12, vel * .3, leadInst, 0);
        });
      }
    }
    // 收尾主和弦长音
    const endAt = Math.min(c.duration - .1, parts.at(-1).startAt + (parts.at(-1).end - parts.at(-1).start) * bar);
    const tonic = [-12, 0, 12].map(n => degree(0, 60) + n).filter(n => n >= 55 && n <= 79).reduce((a, n) => Math.abs(n - degree(0, 60)) < Math.abs(a - degree(0, 60)) ? n : a, degree(0, 60));
    add('melody', Math.max(0, c.duration - Math.max(1.2, 2 * beat)), Math.min(2.5 * beat, 2.2), tonic, .08, leadInst);
    if (!phrases.length || phrases.at(-1).end < c.duration - 0.05) phrases.push({ at: Math.max(0, c.duration - 2 * beat), end: c.duration, transform: '主题回归' });
    void endAt;

    humanize(notes, { sections, beat, bar, duration: c.duration }, c, rand);
    return { version: 1, config: c, duration: c.duration, bpm: c.bpm, beat, bar, bars, sections, chords, phrases, notes: notes.sort((a, b) => a.at - b.at) };
  }

  const FORM_LABEL = { head: '原形 · 头两句', plain: '原形', answer: '回答', fragment: '留白 · 主题片段', full: '主题再现', shift: '移位回答', return: '主题回归' };
  function melodyForm(section, index, c) {
    if (c.motifMode === 'repeat' || c.variation <= 0.02) return section === 'intro' ? 'head' : 'plain';
    if (section === 'intro') return 'head';
    if (section === 'outro') return 'return';
    if (section === 'verse') return index === 0 ? 'answer' : (c.variation > .55 && index % 2 ? 'fragment' : 'answer');
    if (section === 'build') return c.variation > .72 ? 'fragment' : 'answer';
    if (section === 'drop') return index % 2 ? 'shift' : 'full';
    return 'answer';
  }

  let sampleCache;
  function samples() {
    if (sampleCache) return sampleCache;
    const bank = global.MUSIC_SAMPLE_BANK;
    if (!bank) throw Error('采样音色未就绪，请确认 workbench/sample-bank.js 已加载完成');
    sampleCache = {};
    for (const [instrument, notes] of Object.entries(bank.instruments)) {
      sampleCache[instrument] = Object.entries(notes).map(([midi, data]) => {
        const raw = typeof Buffer !== 'undefined' ? Buffer.from(data, 'base64') : Uint8Array.from(atob(data), c => c.charCodeAt(0));
        const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        const pcm = new Float32Array(raw.byteLength / 2);
        for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(i * 2, true) / 32768;
        return { midi: +midi, pcm, rate: bank.sampleRate };
      });
    }
    return sampleCache;
  }

  async function render(score, options = {}) {
    if (globalThis.MUSIC_SAMPLE_BANK_READY) await globalThis.MUSIC_SAMPLE_BANK_READY;
    const sr = options.sampleRate ?? 44100;
    if (![22050, 32000, 44100, 48000].includes(sr)) throw Error('不支持的采样率');
    const count = Math.ceil(score.duration * sr);
    const stems = Object.fromEntries(TRACKS.map(t => [t.id, [new Float32Array(count), new Float32Array(count)]]));
    const wet = new Float32Array(count);
    const useSamples = score.config.soundEngine === 'sampled';
    let completed = 0;
    for (const n of score.notes) {
      const kind = n.instrument === 'keys' ? 'piano' : n.instrument === 'pad' ? 'strings' : n.instrument === 'bass' ? 'bass' : n.instrument === 'marimba' ? 'marimba' : n.instrument === 'bell' ? 'bell' : (n.instrument === 'pluck' && score.config.preset !== 'pulse') ? 'piano' : null;
      const bank = useSamples && kind ? samples()[kind] : null;
      const sample = bank?.reduce((a, b) => Math.abs(b.midi - n.midi) < Math.abs(a.midi - n.midi) ? b : a);
      const sampleStep = sample ? sample.rate / sr * 2 ** ((n.midi - sample.midi) / 12) : 0;
      const interpolate = sample ? (p => {
        const i = Math.floor(p);
        if (i < 0 || i + 1 >= sample.pcm.length) return 0;
        const f = p - i;
        return sample.pcm[i] * (1 - f) + sample.pcm[i + 1] * f;
      }) : null;
      const tail = sample ? (kind === 'piano' ? .7 : kind === 'strings' ? .4 : kind === 'bell' ? .6 : kind === 'marimba' ? .35 : .2) : 0;
      const start = Math.max(0, Math.round(n.at * sr)), end = Math.min(count, Math.ceil((n.at + n.length + tail) * sr));
      const [l, r] = stems[n.track], f = hz(n.midi), rand = random(n.seed);
      const left = Math.sqrt((1 - n.pan) / 2) * n.velocity, right = Math.sqrt((1 + n.pan) / 2) * n.velocity;
      const sampleFade = sample ? sample.rate * 0.06 : 1; // 结尾 60ms 淡出，短样本也不出啪声
      let low = 0;
      for (let i = start; i < end; i++) {
        const t = (i - start) / sr, remaining = (end - i) / sr;
        const attack = Math.min(1, t / (n.instrument === 'pad' ? .22 : .004));
        const release = Math.min(1, remaining / (n.instrument === 'pad' ? .4 : .045));
        let v = 0;
        if (sample) {
          let pos = (i - start) * sampleStep;
          if (kind === 'strings') {
            const a = sample.pcm.length * .3, b = sample.pcm.length * .85, cross = sample.rate * .08;
            if (pos > a + cross) { pos = a + cross + ((pos - a - cross) % Math.max(1, b - a - cross)); }
          }
          const edge = Math.min(1, (sample.pcm.length - pos) / sampleFade);
          v = interpolate(pos) * edge;
          const held = t <= n.length ? 1 : Math.max(0, 1 - (t - n.length) / tail) ** 2;
          v *= held * (kind === 'piano' ? 10 : kind === 'strings' ? 9 : kind === 'marimba' ? 22 : kind === 'bell' ? 23 : 7);
        } else if (n.instrument === 'keys') {
          for (let k = 1; k <= 5; k++) v += Math.sin(TAU * f * k * (1 + .00012 * k * k) * t) * Math.exp(-t * (.8 + k * 1.1)) / (k * k ** .3);
          v += Math.sin(TAU * f * 1.0014 * t) * Math.exp(-t * 1.4) * .22;
        } else if (n.instrument === 'pad') {
          for (let k = 1; k <= 4; k++) v += (Math.sin(TAU * f * k * .9992 * t + k) + Math.sin(TAU * f * k * 1.0008 * t)) / (k * k * 2.5);
          v *= .8 + .2 * Math.sin(TAU * .22 * t);
        } else if (n.instrument === 'pluck') v = Math.sin(TAU * f * t + Math.sin(TAU * f * 2 * t) * 1.6 * Math.exp(-t * 14)) * Math.exp(-t * 5.4) + .14 * Math.sin(TAU * f * 2.003 * t) * Math.exp(-t * 9);
        else if (n.instrument === 'bass') v = (Math.sin(TAU * f * t) + .24 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 4) + .1 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 8)) * Math.exp(-t * 1.5);
        else if (n.instrument === 'marimba' || n.instrument === 'bell') {
          // 没有采样时的木琴/钟琴合成兜底
          const ratios = n.instrument === 'marimba' ? [1, 3.9, 9.2] : [1, 2.76, 5.4, 8.9];
          let m = 0;
          for (let k = 0; k < ratios.length; k++) m += Math.sin(TAU * f * ratios[k] * t) * Math.exp(-t * (3 + k * 2)) / (k + 1) ** 1.4;
          v = m * (1 - Math.exp(-t * 200));
        }
        else if (n.instrument === 'kick') v = Math.sin(TAU * (44 * t + 2.5 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 12);
        else {
          const noise = rand() * 2 - 1; low += (noise - low) * (n.instrument === 'hat' ? .45 : .12);
          v = (noise - low) * Math.exp(-t * (n.instrument === 'hat' ? 65 : n.instrument === 'rim' ? 110 : 24));
          if (n.instrument === 'snare') v += .3 * Math.sin(TAU * 180 * t) * Math.exp(-t * 35);
          if (n.instrument === 'rim') v = v * .35 + (Math.sin(TAU * 1750 * t) + .5 * Math.sin(TAU * 2380 * t)) * Math.exp(-t * 90) * .65;
        }
        v *= attack * release;
        l[i] += v * left; r[i] += v * right;
      }
      completed++;
      if (completed % 16 === 0) { options.onProgress?.(completed / score.notes.length * .85); if (options.yield) await options.yield(); }
    }
    // 空间：从和声/旋律/织体汇总出湿声，再按 space 送入多次延迟
    for (let i = 0; i < count; i++) wet[i] = (stems.harmony[0][i] + stems.harmony[1][i]) * .35 + (stems.melody[0][i] + stems.melody[1][i]) * .55 + (stems.pulse[0][i] + stems.pulse[1][i]) * .3;
    const send = 0.25 + 1.1 * score.config.space;
    const taps = [[.071, .20, .05], [.113, .04, .17], [.173, .15, .09], [.257, .07, .14], [.383, .10, .06], [.521, .06, .09], [.719, .04, .03], [1.039, .02, .03]];
    for (const [delay, a, b] of taps) {
      const shift = Math.round(delay * sr);
      for (let i = shift; i < count; i++) { stems.space[0][i] += wet[i - shift] * a * send; stems.space[1][i] += wet[i - shift] * b * send; }
    }
    // 统一收尾包络
    for (const [l, r] of Object.values(stems)) for (let i = 0; i < count; i++) {
      const fade = Math.min(1, i / (sr * .025), (count - 1 - i) / (sr * 1.1));
      l[i] *= fade; r[i] *= fade;
    }
    options.onProgress?.(1);
    // 固定增益，不做整首归一——否则段落之间的强弱会被抹平
    const masterGain = useSamples ? 3.0 : 3.6;
    return { sampleRate: sr, duration: score.duration, stems, score, masterGain };
  }

  function mix(rendered, levels = rendered.score.config.mix) {
    const count = Math.ceil(rendered.duration * rendered.sampleRate), left = new Float32Array(count), right = new Float32Array(count);
    for (const t of TRACKS) {
      const gain = levels[t.id] ?? 1;
      if (!Number.isFinite(gain) || gain < 0 || gain > 1.5) throw Error('无效分轨音量');
      const pair = rendered.stems[t.id];
      for (let i = 0; i < count; i++) { left[i] += pair[0][i] * gain; right[i] += pair[1][i] * gain; }
    }
    let peak = 0, sum = 0;
    for (let i = 0; i < count; i++) {
      left[i] = Math.tanh(left[i] * 1.5 * (rendered.masterGain || 1)) * .92;
      right[i] = Math.tanh(right[i] * 1.5 * (rendered.masterGain || 1)) * .92;
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i])); sum += (left[i] ** 2 + right[i] ** 2) / 2;
    }
    return { channels: [left, right], sampleRate: rendered.sampleRate, duration: rendered.duration, peak, rms: Math.sqrt(sum / count), credits: rendered.score.config.soundEngine === 'sampled' ? credits() : '' };
  }

  function credits() { return 'Piano: Salamander Grand Piano V3 by Alexander Holm, retuned by Markus Fiedler; https://github.com/Tonejs/audio/tree/master/salamander. Strings, bass, marimba and music box: FluidR3 GM by Frank Wen, MIDI.js pre-rendering by Benjamin Gleitzman; https://github.com/gleitz/midi-js-soundfonts. Samples CC BY 3.0, https://creativecommons.org/licenses/by/3.0/. Modified: selected notes, mono PCM resampling, duration limits, envelopes and pitch shifting. Composition generated by Score Room.'; }
  function masterCurve() { const curve = new Float32Array(16385); for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / (curve.length - 1) * 2 - 1) * MASTER_RANGE * 1.5) * .92; return curve; }

  function wav(audio) {
    const [l, r] = audio.channels, comment = audio.credits ? new TextEncoder().encode(audio.credits + '\0') : null, commentBytes = comment ? comment.length + (comment.length % 2) : 0;
    const buffer = new ArrayBuffer(44 + l.length * 4 + (comment ? 20 + commentBytes : 0)), v = new DataView(buffer);
    const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); v.setUint32(4, buffer.byteLength - 8, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, audio.sampleRate, true); v.setUint32(28, audio.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, l.length * 4, true);
    for (let i = 0; i < l.length; i++) { v.setInt16(44 + i * 4, Math.round(clamp(l[i], -1, 1) * 32767), true); v.setInt16(46 + i * 4, Math.round(clamp(r[i], -1, 1) * 32767), true); }
    if (comment) { const at = 44 + l.length * 4; text(at, 'LIST'); v.setUint32(at + 4, 12 + commentBytes, true); text(at + 8, 'INFOICMT'); v.setUint32(at + 16, comment.length, true); new Uint8Array(buffer, at + 20, comment.length).set(comment); }
    return new Uint8Array(buffer);
  }

  function timeline(score) { return { version: 1, duration: score.duration, bpm: score.bpm, beat: score.beat, bar: score.bar, sections: score.sections, cues: score.chords.map(c => ({ at: c.at, type: 'chord', notes: c.notes })), phrases: score.phrases }; }

  function midi(score) {
    const bytes = [], ascii = s => Array.from(s, c => c.charCodeAt(0)), be = (v, n) => Array.from({ length: n }, (_, i) => (v >>> (8 * (n - i - 1))) & 255);
    const variable = n => { const a = [n & 127]; while ((n >>>= 7) > 0) a.unshift((n & 127) | 128); return a; };
    const track = events => { events.sort((a, b) => a.tick - b.tick || a.order - b.order); let last = 0, data = []; for (const e of events) { data.push(...variable(e.tick - last), ...e.data); last = e.tick; } data.push(...variable(Math.max(0, Math.round(score.duration / score.beat * 480) - last)), 255, 47, 0); return [...ascii('MTrk'), ...be(data.length, 4), ...data]; };
    const tempo = Math.round(60000000 / score.bpm);
    const tracks = [track([{ tick: 0, order: 0, data: [255, 81, 3, ...be(tempo, 3)] }, { tick: 0, order: 1, data: [255, 88, 4, 4, 2, 24, 8] }])];
    const programs = { melody: score.config.preset === 'pulse' ? 10 : 0, harmony: score.config.preset === 'warm' ? 0 : 48, bass: score.config.preset === 'pulse' ? 38 : 32, pulse: score.config.preset === 'pulse' ? 10 : 0, drums: 0 };
    TRACKS.filter(t => t.id !== 'space').forEach((t, i) => { const channel = t.id === 'drums' ? 9 : i, events = [{ tick: 0, order: 0, data: [192 | channel, programs[t.id]] }]; for (const note of score.notes.filter(n => n.track === t.id)) { const pitch = clamp(note.midi, 0, 127), velocity = clamp(Math.round(note.velocity * 400), 1, 127), start = Math.round(note.at / score.beat * 480), end = Math.max(start + 1, Math.round((note.at + note.length) / score.beat * 480)); events.push({ tick: start, order: 2, data: [144 | channel, pitch, velocity] }, { tick: end, order: 1, data: [128 | channel, pitch, 0] }); } tracks.push(track(events)); });
    bytes.push(...ascii('MThd'), 0, 0, 0, 6, 0, 1, ...be(tracks.length, 2), 1, 224); for (const t of tracks) bytes.push(...t); return Uint8Array.from(bytes);
  }

  global.MusicScore = { TRACKS, PRESETS, MOTIFS, MASTER_RANGE, config, plan, render, mix, wav, midi, timeline, credits, masterCurve, nearestVoicing, random, hz, layersFor };
})(globalThis);



















