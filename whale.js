/* Original swimming rorqual. Parametric skin, articulated fins and flukes,
   projected with a software depth buffer so file:// also works without WebGL. */
(function () {
  const sin = Math.sin, cos = Math.cos, PI = Math.PI, tau = 2 * PI;
  const clamp = x => Math.max(0, Math.min(1, x));
  function spline(profile, x, k) {
    let i = 0;
    while (i + 2 < profile.length && profile[i+1][0] < x) i++;
    const a = profile[Math.max(0, i-1)], b = profile[i], c = profile[i+1], d = profile[Math.min(profile.length-1, i+2)];
    const dt = c[0] - b[0], p = clamp((x-b[0])/dt), q = 1-p;
    return b[k]*q*q*(1+2*p) + c[k]*p*p*(3-2*p)
      + dt*p*q*(q*(c[k]-a[k])/(c[0]-a[0]) - p*(d[k]-b[k])/(d[0]-b[0]));
  }

  // Longitudinal station, half height, half beam, keel centre. Positive y is down.
  const hull = [
    [0,0,0,-.02],[.006,.015,.027,-.019],[.026,.030,.052,-.016],
    [.072,.046,.076,-.012],[.13,.063,.087,-.009],[.205,.087,.094,-.006],
    [.28,.098,.096,0],[.39,.095,.088,.004],[.52,.076,.064,.006],
    [.65,.051,.046,.004],[.77,.030,.025,0],[.86,.019,.014,0],[.92,.008,.012,0]
  ];
  const palette = [[0,2,5,21],[.13,3,17,48],[.3,6,45,109],[.5,12,101,194],
    [.68,17,166,244],[.79,79,220,255],[.91,174,250,255],[1,249,255,255]];
  const lut = new Uint32Array(1024);
  for (let i=0; i<lut.length; i++) {
    const ch = k => Math.round(255*clamp(spline(palette,i/1023,k)/255));
    lut[i] = (255<<24) | ch(3)<<16 | ch(2)<<8 | ch(1);
  }
  function body(u, a) {
    const h=spline(hull,u,1), w=spline(hull,u,2), mid=spline(hull,u,3);
    const jaw = -.24+.41*clamp(u/.2);
    const throat = clamp((sin(a)-jaw)*14)*clamp((.485-u)*9);
    const pleat = a - .72*u + .7*u*u;
    const ridge = Math.pow(.5+.5*cos(pleat*61),6);
    const lip = clamp(1-Math.abs(sin(a)-jaw)*19)*clamp((.22-u)*90);
    const r = 1 + (ridge-.5)*.026*throat - .042*lip;
    return [u, mid+h*sin(a)*r, w*cos(a)*r, .03+throat*(.23+.27*ridge) - .6*lip];
  }
  function fin(u, a, sign) {
    const r = Math.pow(sin(PI*u),.54)*(1.2-.68*u);
    const edge = r * (.039 + .0036*sin(62*u)*clamp(1-1.5*u));
    const x=.246+.31*u-.038*sin(PI*u)+edge*cos(a);
    const y=.032+.145*u+.04*sin(PI*u)-.70*edge*cos(a);
    const z=sign*(.066+.166*u+.015*sin(PI*u)+.011*r*sin(a));
    return [x,y,z,.095+.24*Math.pow(Math.abs(cos(a)),8)+.08*u];
  }
  function fluke(u, a, sign) {
    const x = .886+.121*Math.pow(u,1.5);
    const chord = (.062+.068*sin(PI*u))*Math.pow(1-u,.62);
    const y = -.008*u+.009*sin(PI*u)+(.012-.012*u)*sin(a);
    return [x+chord*(1+cos(a))*.5, y, sign*u*.182, .08+.16*Math.pow(Math.abs(cos(a)),5)];
  }
  function dorsal(u, a) {
    const r = .055*Math.pow(1-u,.72);
    return [.62+.094*u+r*cos(a),-.042-.047*u-.008*sin(PI*u),.013*(1-u)*sin(a),.05+.09*u];
  }
  window.makeWhale = (w,h,random) => {
    const vertices=[], triangles=[], stars=[];
    function mesh(n,m,shape,amount,exposure=1) {
      const first=vertices.length;
      for (let i=0;i<=n;i++) for (let j=0;j<m;j++) {
        const a=j/m*tau, [x,y,z,shade]=shape(i/n,a);
        const caustic=sin(29*x+6*a+1.5*sin(40*x-3*a)) + .6*sin(55*x+11*a);
        vertices.push({x,y,z,shade:shade+.045*caustic+.055*(random()-.5),exposure});
        if (!i) continue;
        const k=first+i*m+j,l=first+i*m+(j+1)%m;
        triangles.push(k-m,l-m,k,k,l-m,l);
        if (random()<amount) stars.push([k,l,k-m,random(),random(),random()]);
      }
    }
    mesh(164,112,(u,a)=>body(u*.92,a),.93);
    for (const side of [-1,1]) {
      mesh(53,26,(u,a)=>fin(u,a,side),.8,.84);
      mesh(48,28,(u,a)=>fluke(u,a,side),.8,.87);
    }
    mesh(14,14,dorsal,.6,.68);
    const eyes=[];
    for (const a of [.175,PI-.175]) {
      const [x,y,z]=body(.204,a);
      eyes.push(vertices.length);
      vertices.push({x,y,z:z*1.02,shade:0,exposure:1});
    }

    const layer=document.createElement('canvas'); layer.width=w;layer.height=h;
    const g=layer.getContext('2d');
    const image=g.createImageData(w,h), pixels=new Uint32Array(image.data.buffer);
    const depth=new Float32Array(w*h);
    const vx=new Float32Array(vertices.length), vy=vx.slice(), vz=vx.slice(), light=vx.slice();
    // Interpolate vertex radiance. No frame history or GPU readback.
    function triangle(a,b,c) {
      const x=vx[a],y=vy[a], dx=vx[b]-x,dy=vy[b]-y, ex=vx[c]-x,ey=vy[c]-y;
      const area=dx*ey-ex*dy;
      if (Math.abs(area)<.015) return;
      const left=Math.max(0,Math.ceil(Math.min(x,vx[b],vx[c]))), right=Math.min(w-1,Math.floor(Math.max(x,vx[b],vx[c])));
      const top=Math.max(0,Math.ceil(Math.min(y,vy[b],vy[c]))),bottom=Math.min(h-1,Math.floor(Math.max(y,vy[b],vy[c])));
      if (left>right || top>bottom) return;
      const du=ey/area,dv=-dy/area, zb=vz[b]-vz[a], zc=vz[c]-vz[a], lb=light[b]-light[a], lc=light[c]-light[a];
      for(let j=top; j<=bottom; j++) {
        let u=((left-x)*ey-(j-y)*ex)/area, v=(dx*(j-y)-dy*(left-x))/area, k=j*w+left;
        for(let i=left; i<=right;i++,k++,u+=du,v+=dv) {
          if (u<-.0001 || v<-.0001 || u+v>1.0001) continue;
          const z=vz[a]+zb*u+zc*v;
          if (z<=depth[k]) continue;
          depth[k]=z;
          pixels[k]=lut[Math.min(1023,Math.max(0,(light[a]+lb*u+lc*v)*1023|0))];
        }
      }
    }
    const bones=Array.from({length:1101},()=>({}));
    return function drawWhale(ctx,t,view) {
      const {x:cx,y:cy,size,yaw,roll,pitch,bend=1,scan=-1,pulse=0}=view;
      const cs=cos(yaw),ss=sin(yaw), cr=cos(roll),sr=sin(roll), cp=cos(pitch),sp=sin(pitch);
      const omega=PI*.78;
      for(let j=0;j<bones.length;j++){
        const x=j*.001, b=bones[j], k=clamp((x-.14)/.78);
        const phase=omega*t-5.6*x;
        b.y=bend*(.014*sin(phase)+.137*k*k*sin(phase));
        b.z=.019*sin(.77*omega*t-4*x);
        const angle=bend*(.28*k*sin(phase)-.55*k*k*cos(phase));
        b.c=cos(angle); b.s=sin(angle);
        b.ripple=.07*sin(62*x-3*t)+.035*sin(92*x+1.7*t);
        b.glow=scan<0?0:Math.max(0,1-Math.abs(x-scan)*14)**2;
      }
      for(let i=0;i<vertices.length;i++){
        const v=vertices[i], b=bones[Math.round(v.x*1000)];
        let y=v.y;
        if (Math.abs(v.z)>.097 && v.x<.6) y+=.042*sin(omega*t-3*v.x)*clamp((Math.abs(v.z)-.097)*7);
        const x=v.x-.46-y*b.s, z=v.z+b.z, yy=b.y+y*b.c;
        const Y=cr*yy-sr*z,Z=sr*yy+cr*z;
        const X=cs*x+ss*Z, D=cs*Z-ss*x;
        const zoom=size/(1-D*.55);
        vx[i]=cx+zoom*(cp*X-sp*Y); vy[i]=cy+zoom*(sp*X+cp*Y); vz[i]=1+D;
        // Rim lit from the surface, with a moving band of refracted blue light.
        const nx=v.x<.14 ? (v.x-.14)*.42 : .008;
        const nz=sr*v.y+cr*v.z, ny=cr*v.y-sr*v.z;
        const r=1/(.002+Math.sqrt(nx*nx+ny*ny+nz*nz));
        const facing=clamp((cs*nz-ss*nx)*r);
        const rim=(1-facing)**3;
        const key=clamp((-.98*ny-.45*nx+.04*nz)*r);
        const dim = scan >= 0 && v.x > scan ? .25 : 1;
        light[i]=(.085+v.shade+key*(.45+b.ripple)+rim*(.46+.1*pulse))*v.exposure*dim+.54*b.glow;
      }
      pixels.fill(0); depth.fill(0);
      for(let i=0;i<triangles.length;i+=3) triangle(triangles[i],triangles[i+1],triangles[i+2]);
      const opacity=clamp(size/1150);
      for(let i=0;i<stars.length;i++){
        const [a,b,c,f,d,p]=stars[i], l=1-f, u=f*d, v=f-u;
        const x=Math.round(vx[a]*l+vx[b]*u+vx[c]*v),y=Math.round(vy[a]*l+vy[b]*u+vy[c]*v);
        if(x<1||x>=w-1||y<1||y>=h-1)continue;
        const k=y*w+x,z=vz[a]*l+vz[b]*u+vz[c]*v;
        if(z<depth[k]-.0025)continue;
        const sparkle=.52+.48*sin(p*123+t*2+i);
        const value=Math.max(light[a],.48+.36*sparkle+.16*p);
        pixels[k]=lut[Math.min(1023,value*1023|0)];
        if(p*opacity>.87) {
          const color=lut[Math.min(1023,value*862|0)];
          pixels[k-1]=pixels[k+1]=pixels[k+w]=pixels[k-w]=color;
        }
      }
      g.putImageData(image,0,0);
      ctx.drawImage(layer,0,0);
      // Shallow-water rays trace the jaw, eye and pleats down the throat.
      for(const i of eyes){
        const x=vx[i], y=vy[i], r=.0045*size;
        if(x<0||x>=w||y<0||y>=h||vz[i]<depth[(y|0)*w+(x|0)]-.002)continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(pitch);
        ctx.beginPath();ctx.ellipse(0,0,r*1.8,r,0,0,tau);ctx.fillStyle='#010817';ctx.fill();
        ctx.shadowBlur=14;ctx.shadowColor='#98feff';ctx.fillStyle='#8ffbff';
        ctx.beginPath();ctx.arc(-r*.46,0,r*.57,0,tau);ctx.fill();
        ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-r*.6,-r*.24,r*.27,0,tau);ctx.fill();ctx.restore();
      }
    };
  };
})();
