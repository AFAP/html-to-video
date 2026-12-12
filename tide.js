// Original score "Bathypelagic", 10 bars at 120 BPM. All samples synthesized locally.
window.tideScore = (() => {
  const mix = { music: .86 };
  const bpm = 120, beat = 60 / bpm;
  const rate = 44100, tau = Math.PI * 2, sin = Math.sin;
  let master;
  function compose(duration) {
    const n = Math.round(rate * duration);
    const left = new Float32Array(n), right = new Float32Array(n);
    let seed = 202612;
    const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648);
    function note(start, length, key, amp, pan, voice) {
      const base = Math.round(start * beat * rate);
      const hz = 440 * 2 ** ((key-69)/12), freq = tau * hz;
      const l = amp * Math.sqrt(.5 - pan*.5), r = amp * Math.sqrt(.5 + pan*.5);
      let low = 0;
      for(let j=0, end=Math.min(Math.floor(rate*length),n-base);j<end;j++) {
        const t=j/rate, a=t/length, x=freq*t;
        let v;
        if (voice === 'bell') {
          v=(sin(x)+.27*sin(x*2.002)*Math.exp(-4*t)+.09*sin(x*3.01))*Math.exp(-3.8*t)*Math.min(1,t*215);
        } else if (voice === 'pad') {
          v=(sin(x)+.7*sin(x*1.0031)+.23*sin(2*x+.3*sin(4*t)))*sin(Math.PI*a)**1.5;
        } else if (voice === 'bass') {
          v=(sin(x)+.3*sin(x*2)+.09*sin(3*x))*Math.min(1,t*11)*Math.exp(-1.65*t);
        } else if (voice === 'kick') {
          v=sin(tau*(49*t+2.5*(1-Math.exp(-41*t))))*Math.exp(-10*t);
        } else if (voice === 'surf') {
          low+=.038*(noise()-low);
          v=(low+.035*noise())*sin(Math.PI*a)**3;
        } else if (voice === 'call') {
          v=sin(x*(1-.24*a+.038*sin(5*t))+.43*sin(3*x))*sin(Math.PI*a)**3;
        }
        const sample=v*Math.min(1,(end-j)/450);
        left[base+j]+=sample*l; right[base+j]+=sample*r;
      }
    }
    const chords = [[38,57,62,64,69],[34,53,57,62,65],[41,57,60,65,69],[36,55,60,62,67],
      [38,53,57,62,69],[34,57,60,62,65],[41,57,60,65,72],[36,55,60,64,67],[38,57,62,64,69],[38,57,62,65,74]];
    chords.forEach(([root,...notes],bar) => {
      const b=bar*4;
      note(b,2,root,.30,0,'bass');
      notes.forEach((k,i)=>note(b+i*.045,3.3,k,.072,i%2?.55:-.55,'pad'));
      if (bar!==9) note(b,.58,30,.48,0,'kick');
      if (bar>=2&&bar<8) {
        note(b+2,.55,30,.32,0,'kick');
        for (const i of [1,3]) note(b+i-.08,.16,0,.37,.25,'surf');
        if(bar>=4) note(b+3.5,.37,root+12,.16,0,'bass');
      }
      const phrase=bar>=4&&bar<8?[0,1,2,3,2,1,3,2]:[2,3,1];
      if (bar!==9) phrase.forEach((m,i)=>note(b+i*(phrase.length===8?.5:1),1.75,notes[m]+12,.103+.03*(i===0),i%2?.46:-.4,'bell'));
    });
    for (const bar of [0,2,4,6,8]) note(Math.max(0,bar*4-2.4),2.35,0,.4,-.08,'surf');
    note(.3,3.4,62,.09,-.46,'call'); note(23,4,69,.06,.48,'call');
    note(34,2,86,.17,.25,'bell');
    const delay=Math.round(.375*rate);
    for(let i=delay;i<n;i++) {left[i]+=.19*right[i-delay];right[i]+=.19*left[i-delay];}
    return [left,right];
  }
  function synthesize(duration) {
    const [l,r]=master ||= compose(duration), frames=l.length;
    const buffer = new ArrayBuffer(44+frames*4), view = new DataView(buffer);
    const tag=(p,t)=>Array.from(t).forEach((s,i)=>view.setUint8(p+i,s.charCodeAt(0)));
    tag(0,'RIFF'); tag(8,'WAVEfmt '); tag(36,'data');
    for (const [p,x] of [[4,buffer.byteLength-8],[16,16],[24,rate],[28,4*rate],[40,4*frames]]) view.setUint32(p,x,true);
    for (const [p,x] of [[20,1],[22,2],[32,4],[34,16]]) view.setUint16(p,x,true);
    for(let i=0;i<frames;i++){
      const gain = 1.55*mix.music*Math.min(1,i/(.024*rate),(frames-1-i)/(rate*1.65));
      view.setInt16(44+4*i,Math.round(30200*Math.tanh(l[i]*gain)),true);
      view.setInt16(46+4*i,Math.round(30200*Math.tanh(r[i]*gain)),true);
    }
    return buffer;
  }
  return { mix, plan:{bpm}, synthesize };
})();
