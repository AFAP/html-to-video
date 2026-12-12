/* 深度求索 · 鲸落星海 | 20s | 30 fps | original sound and geometry */
(function () {
  'use strict';
  const W=1920,H=1080, PI=Math.PI, tau=2*PI, sin=Math.sin, cos=Math.cos;
  const { clamp, ease, cameraAt }=VideoComponents;
  const smooth=p=>{p=clamp(p);return p*p*(3-2*p);};
  let seed=37173;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  let ctx, ocean, whale, scene, plankton, stars, sparks;
  const white='#f5fbff', ice='#78edff';
  function halo(g,x,y,r,body,mid) {
    const fill=g.createRadialGradient(x,y,0,x,y,r);
    fill.addColorStop(0,body); fill.addColorStop(.4,mid); fill.addColorStop(1,'rgba(0,6,20,0)');
    g.fillStyle=fill;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function paintSea() {
    ocean=canvas(W+200,H);
    const g=ocean.getContext('2d');
    g.fillStyle='#010617'; g.fillRect(0,0,W+200,H);
    halo(g,1400,135,1040,'#0866ac','#042e6e');
    halo(g,1390,-70,580,'#89f5ff','#16aeeb88');
    halo(g,300,960,650,'#10357a','#081e4990');
    g.globalCompositeOperation='lighter';
    // Refracted shafts under a rippling water surface.
    for(let i=0;i<145;i++) {
      const x=600+random()*1400, b=1-Math.min(1,Math.abs(x-1400)/770), w=4+random()**3*115;
      const dx=(x-1650)*.68-300, length=220+random()*790;
      const shade=g.createLinearGradient(x,0,x+dx,length);
      shade.addColorStop(0,'rgba(37,175,236,'+(b*(.01+random()*.065))+')');
      shade.addColorStop(1,'#064cad00');
      g.fillStyle=shade;g.beginPath();g.moveTo(x,0);g.lineTo(x+w,0);
      g.lineTo(x+1.7*w+dx,length);g.lineTo(x+dx,length);g.fill();
    }
    for(let i=0;i<3300;i++){
      const x=480+random()*1710, y=random()**2*104;
      const n=(1-Math.abs((x-1380)/1000))*(1-y/104);
      g.fillStyle='rgba(83,195,255,'+Math.max(0,n*random()*.48)+')';
      g.fillRect(x, y+sin(x*.023+y*.12)*7,random()*38,random()*2.5);
    }
    // A single, stationary dither plate keeps dark gradients smooth on video.
    const frame=g.getImageData(0,0,W+200,H), data=frame.data;
    for(let i=0;i<data.length;i+=4) {
      const d=(random()+random()-1)*6;
      data[i]+=d*.5;data[i+1]+=d*.7;data[i+2]+=d;
    }
    g.putImageData(frame,0,0);
  }
  function makeParticle(color) {
    const sprite=canvas(80,80);
    const g=sprite.getContext('2d');
    halo(g,40,40,40,color+'db',color+'33');
    g.fillStyle='#e4fbff';g.beginPath();g.arc(40,40,4,0,tau);g.fill();
    return sprite;
  }
  function dust(t,near) {
    const objects=near?sparks:plankton;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const p of objects){
      const z=p.z, x=((p.x+t*z*19+sin(p.k+t*.68)*9)%(W+80))-40;
      const y=((p.y+H+120-t*z*10+cos(t*.49+p.k)*10)%(H+120))-60;
      const r=p.r;
      ctx.globalAlpha=p.alpha*(.64+.34*sin(p.k+t*(.45+z*.68)));
      if(r<3){ctx.fillStyle='#7ccfff';ctx.fillRect(x,y,r,r);}
      else ctx.drawImage(stars[p.id],x-r,y-r,r*2,r*2);
    }
    ctx.restore();
  }
  function currents(t,focus,amplitude,alpha=1) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const yAt=(x,j)=>focus+amplitude*(.57*sin(x*.004-t*.94+j*.021)+.28*cos(x*.006+t*.4-j*.012)
      + .2*sin(x*.003+t*.6-j*.035)+.006*j);
    for(let i=0;i<76;i++){
      const j=i-35, y0=yAt(0,j);
      ctx.beginPath();ctx.moveTo(0,y0);
      for(let x=0;x<=W;x+=8)ctx.lineTo(x,yAt(x,j));
      ctx.strokeStyle=i%7===0?'#56dbff':'#237bff';ctx.lineWidth=(i%13===0?2.4:1.1);
      ctx.globalAlpha=alpha*(.027+.056*(.5+.5*cos(j*.21+t*.5)));
      ctx.stroke();
    }
    for(let i=0;i<1850;i++){
      const x=(i*877.871+t*(41+i%23))%W, j=34*sin(i*155.34);
      const y=yAt(x,j)+20*sin(i*18.2);
      const a=sin(31*i+t+x*.005);
      ctx.globalAlpha=alpha*(.36+.35*a);
      if(i%27===0)ctx.drawImage(stars[0],x-9,y-9,18,18);
      else {ctx.fillStyle='#7af6ff';ctx.fillRect(x,y,1+i%3,1.6);}
    }
    ctx.restore();
  }
  function ring(x,y,r,t,intensity) {
    ctx.save();ctx.translate(x,y);ctx.rotate(t*.073);ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=.35*intensity;ctx.strokeStyle='#41a9ff';ctx.lineWidth=1;
    for(let i=0;i<3;i++){
      ctx.setLineDash(i===0?[2,11]:[]);
      ctx.beginPath();ctx.arc(0,0,r+i*13,.54+i*1.8,4.34+i*2.4);ctx.stroke();
    }
    ctx.setLineDash([]);
    for(let i=0;i<144;i++){
      ctx.rotate(tau/144);
      const len=i%12===0?18:i%3===0?7:3;
      ctx.fillStyle='#93edff';ctx.fillRect(r+31,-.8,len,1.6);
    }
    ctx.globalAlpha=.77*intensity;
    for(let i=0;i<3;i++){
      const a=i*2.4-t*.26;
      ctx.drawImage(stars[0],r*cos(a)-25,r*sin(a)-25,50,50);
    }
    ctx.restore();
  }
  function type(x,y,words,px,weight=600,color=white,tracking=0,align='left',face='"Microsoft YaHei","PingFang SC",sans-serif'){
    ctx.fillStyle=color;ctx.textAlign=align;ctx.font=weight+' '+px+'px '+face;ctx.letterSpacing=tracking+'px';
    ctx.fillText(words,x,y);ctx.letterSpacing='0px';
  }
  function heading(x,y,number,name,code) {
    ctx.fillStyle=ice;ctx.fillRect(x,y-8,47,3);
    type(x+66,y,'0'+number+'   /   '+code,22,500,ice,4,'left','Consolas, monospace');
    type(x,y+88,name,54,700,white,6);
  }
  function wordmark(x,y,size,align) {
    type(x,y,'DeepSeek',size,700,white,-size*.048,align,'Arial, sans-serif');
  }
  const shots=[
    // Time, centre, projected length, yaw, roll, pitch, tail amplitude.
    [[1270,493,955,.07,.83,.18,.91],[1265,453,1060,.15,.57,.28,.97]],
    [[-332,450,1810,-.28,-.68,.09,.9],[-65,571,1570,-.04,-.95,-.12,.92]],
    [[1270,495,930,-.24,.53,-.12,.73],[1240,472,1030,.06,.76,.13,.94]],
    [[1470,507,1720,.56,.17,.18,.8],[1310,432,1190,.12,.39,.32,.92]],
    [[1060,352,1070,-.15,.8,.16,.92],[919,337,930,.08,.66,.15,.75]]
  ];
  function render(t,{beatAt}) {
    const shot=Math.min(4,Math.floor(t/4)), u=t-shot*4;
    const beat=beatAt(t), pulse=beat.pulse;
    const phase=smooth(u/4), [a,b]=shots[shot];
    const [x,y,size,yaw,roll,pitch,bend]=a.map((n,i)=>n+(b[i]-n)*phase);
    ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.drawImage(ocean,-90-70*sin(t*.26),0);
    if(shot===2) {
      ctx.fillStyle='#01081dd9';ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='#459ed52e';ctx.lineWidth=1;
      ctx.beginPath();
      for(let i=0;i<32;i++){
        const x=i*64+32*sin(t*.85);
        ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.moveTo(0,i*64);ctx.lineTo(W,i*64);
      }
      ctx.stroke();
    } else if(shot===3) {
      ctx.save();ctx.globalCompositeOperation='lighter';
      halo(ctx,1130,80,1340,'#802abb8c','#260146aa');
      for(let i=0;i<80;i++){
        const p=sparks[i], s=16+10*sin(t*2+p.k), x0=p.x+sin(p.k+t)*13,y0=p.y-60*u;
        ctx.drawImage(stars[2],x0-s,y0-s,2*s,2*s);
      }
      ctx.restore();
    }
    if(shot===1) {
      const g=ctx.createLinearGradient(630,0,W,0);g.addColorStop(0,'#00081800');g.addColorStop(.6,'#010717d9');g.addColorStop(1,'#020615e0');
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }
    ctx.save();ctx.globalCompositeOperation='lighter';
    halo(ctx,x,y,size*.65,'#0056ac96','#00399760');
    ctx.globalAlpha=.62+.08*pulse;
    halo(ctx,x-130,y-70,size*.34,'#36adff9a','#004cf762');
    ctx.restore();
    dust(t,false);
    ring(shot===1?530:x+24,y,Math.min(size*.321,380),t,shot===3?.35:.95);
    currents(t,shot===2?768:922,shot===2?119:134,.81);
    const zoom=cameraAt(u,{start:3.38,end:4,to:{zoom:1.18}});
    ctx.save();
    if(shot<4){ctx.translate(x,y);ctx.scale(zoom.zoom,zoom.zoom);ctx.translate(-x,-y);}
    whale(ctx,t,{x,y:y+sin(t*1.39)*14,size,yaw,roll,pitch,bend,scan:shot===2?u*.34:-1,pulse});
    ctx.restore();
    dust(t,true);
    ctx.save();
    const visible=shot===4?smooth((4-u)/.46):smooth((4-u)/.54);
    const rise=shot===0?1:ease(u/.67);
    ctx.globalAlpha=visible*rise;
    ctx.translate(0,32*(1-rise));
    if(shot===0){
      type(129,383,'深 度 求 索',38,500,ice,6);
      wordmark(119,542,135,'left');
      type(131,626,'会推理、写代码的 AI 助手',34,400,'#d0e6ff',1);
    }else if(shot===1){
      heading(1110,307,1,'推理','REASONING');
      type(1106,538,'怎样让一头鲸',84,700);
      type(1106,646,'游起来？',84,700);
      type(1110,735,'把摆动拆成振幅、频率和相位。',37,400,'#c6e2fa');
    }else if(shot===2){
      heading(133,294,2,'代码','CODING');
      type(128,526,'把波浪写成函数',76,700);
    }else if(shot===3){
      heading(133,286,3,'写作','WRITING');
      type(128,533,'鲸划过夜色，',75,600);
      type(128,654,'海亮起星河。',75,600,ice);
    }else{
      wordmark(955,811,137,'center');
      type(966,900,'深度求索',38,500,ice,19,'center');
    }
    ctx.restore();
    scene.render(t);
    // Short refracted swell across the cut, with no black interstitial frames.
    const distance=Math.min(t%4,4-t%4);
    if(t>3.68 && t<16.32 && distance<.32){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-distance/.32)**2;
      const pos=(t/4-Math.round(t/4))*4;
      halo(ctx,970+pos*3400,480,1200,'#85eaffdf','#246cff73');
      ctx.restore();
    }
    if(t>19.65){ctx.fillStyle='rgba(0,4,16,'+(.74*smooth((t-19.65)/.35))+')';ctx.fillRect(0,0,W,H);}
  }
  window.VIDEO_PROJECT={
    title:'DeepSeek · 深度求索', duration:20, fps:30, formats:['landscape'], theme:'ocean',
    chapters:['深度求索','推理','代码','写作','尾声'].map((title,i)=>({at:i*4,title})),
    audio:window.tideScore,
    async setup(env){
      const main=canvas(W,H);
      env.stage.append(main);
      ctx=main.getContext('2d',{alpha:false,willReadFrequently:true});
      paintSea();
      stars=[makeParticle('#38aaff'),makeParticle('#8af4ff'),makeParticle('#ffcca5')];
      const particles=(n,near)=>Array.from({length:n},()=>({x:random()*(W+80),y:random()*(H+120),
        k:random()*tau,z:near?1.2+random()*2:.16+random()*.6,r:near?4+random()**3*24:random()*2+.4,
        alpha:.26+random()*.62,id:random()>.94?2:random()>.7?1:0}));
      plankton=particles(2300,false);sparks=particles(277,true);
      whale=makeWhale(W,H,random);
      scene=VideoComponents.create(env.stage,env);
      scene.typewriter({text:'y = A * Math.sin(ω * t - k * x)',highlight:'Math.sin',start:8.28,end:11.84,
        animation:'fade',enter:.24,exit:.3,animateDuration:1.35,fontSize:34,rect:{x:.07,y:.552,width:.48,height:.08}})
        .style.fontFamily='Consolas, monospace';
      await scene.ready();
    },
    render
  };
})();
