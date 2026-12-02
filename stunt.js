/* Rush stunt mode: side-view rendering, HUD, stage select. Physics lives in stunt-core.js. */
(function(){
'use strict';
const C=window.StuntCore,RU=window.RUSH;if(!C||!RU||!window.THREE)return;
const T=THREE,renderer=RU.renderer,$=id=>document.getElementById(id),TAU=Math.PI*2;
/* par times from a test bot that holds full throttle the whole way (seconds) */
const PAR=[15,23.5,26,23.5,21.5,25.5,27,26,24,28.5,31.5,26,30.5,30,32,29.5,31.5,29.5,43,38,33.5,41.5,40.5,44.5,41.5,41.5,45,46,41,52.5,46.5,53.5,52,48.5,59,63.5,62.5,60.5,62,62,65,58.5,62,59,69.5,66,68,63,82,62.5];
const FLIPB=1;
const starsFor=(n,t)=>t<=PAR[n]?3:t<=PAR[n]*1.3?2:1;

/* ---------- save ---------- */
const sv={open:1,best:[],stars:[]};
try{const s=JSON.parse(localStorage.getItem('rush-stunt')||'null');if(s&&typeof s==='object'){sv.open=Math.max(1,Math.min(50,s.open|0));if(Array.isArray(s.best))sv.best=s.best.map(v=>+v||0);if(Array.isArray(s.stars))sv.stars=s.stars.map(v=>Math.max(0,Math.min(3,v|0)))}}catch(e){}
const persist=()=>{try{localStorage.setItem('rush-stunt',JSON.stringify(sv))}catch(e){}};

/* ---------- UI (injected) ---------- */
const css=`
#shud{position:fixed;inset:0;pointer-events:none}
#shud .tl{border-left-color:var(--amber)}
#sstage{font:italic 900 15px "Titillium Web",sans-serif;color:var(--dim);letter-spacing:.04em;text-transform:uppercase}
#stime{font:italic 900 40px/1.05 "Titillium Web",sans-serif;font-variant-numeric:tabular-nums}
#sinfo{font-size:14px;color:var(--dim);font-variant-numeric:tabular-nums}
#sbtns{position:absolute;right:max(16px,env(safe-area-inset-right,0px));top:max(16px,env(safe-area-inset-top,0px));display:flex;gap:8px;pointer-events:auto}
#sbtns button{min-height:40px;padding:6px 14px;background:var(--glass);font-size:14px}
#sfb{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);font:italic 900 clamp(30px,6vw,56px)/1 "Titillium Web",sans-serif;text-shadow:0 4px 20px rgba(0,0,0,.6);opacity:0;white-space:nowrap}
#sfb.pop{animation:pop .9s ease-out}
#swh{position:absolute;left:50%;top:42%;transform:translateX(-50%);font:italic 900 clamp(22px,4vw,34px)/1 "Titillium Web",sans-serif;color:#ffd75a;text-shadow:0 3px 14px rgba(0,0,0,.6);white-space:nowrap}
#shint{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-weight:700;font-size:14px;color:#fff;text-shadow:0 2px 6px #000;white-space:nowrap}
#stouch{position:absolute;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:none;justify-content:space-between;pointer-events:none}
#stouch div{display:flex;gap:10px}
#stouch button{pointer-events:auto;width:clamp(64px,18vw,86px);height:clamp(64px,18vw,86px);border-radius:50%;background:rgba(20,22,26,.7);font:italic 900 15px "Titillium Web",sans-serif;touch-action:none}
#stouch button.on{background:rgba(255,255,255,.35)}
#stouch .gas{background:rgba(24,210,110,.55)}
@media (hover:none),(max-width:700px){#stouch{display:flex}#shint{display:none}}
#sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px;margin:4px 0 6px}
#sgrid button{min-height:58px;padding:4px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;background:rgba(255,255,255,.07);font:italic 900 20px "Titillium Web",sans-serif}
#sgrid button small{font:700 11px "Titillium Web",sans-serif;color:#ffd75a;letter-spacing:1px;font-style:normal}
#sgrid button.done{background:rgba(24,210,110,.18)}
#sgrid button:disabled{opacity:.35}
#sgrid button.next{outline:2px solid var(--amber);outline-offset:-2px}
.stl{font-size:13px;color:var(--dim);margin:10px 0 2px;text-transform:uppercase;letter-spacing:.08em;font-weight:700}
#sresstars{font-size:46px;letter-spacing:6px;color:#ffd75a;line-height:1;margin:4px 0 8px}
#sresstars i{font-style:normal;color:rgba(255,255,255,.18)}
#sreslines{color:var(--dim);font-size:15px;margin-bottom:14px}
#sreslines b{color:var(--ink)}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const html=`
<div id="shud" hidden>
  <div class="tl"><div id="sstage">Stage 1</div><div id="stime">0:00.00</div><div id="sinfo"></div></div>
  <div id="sbtns"><button id="srst" aria-label="Restart stage">Restart (R)</button><button id="sesc" aria-label="Back to stages">Stages (Esc)</button></div>
  <div id="sfb"></div><div id="swh"></div>
  <div id="shint">W / ↑ gas · S / ↓ brake · A / ← lean back (wheelie) · D / → lean forward · Flip in the air to cut time · R restart</div>
  <div id="stouch"><div><button data-k="lb" aria-label="Lean back">⟲ BACK</button><button data-k="lf" aria-label="Lean forward">FWD ⟳</button></div><div><button data-k="br" aria-label="Brake">BRAKE</button><button data-k="gas" class="gas" aria-label="Gas">GAS</button></div></div>
</div>
<div id="sselect" class="panel wide" hidden>
  <div class="chead"><h2>Stunt Run</h2><div class="cbal" id="sstarsum"></div></div>
  <p>50 side-on stunt stages. Hold gas, lean back on the ground to pull a wheelie, lean in the air to land on both wheels, and flip in the air to knock a second off your time. Clear a stage to open the next one.</p>
  <div id="sgrid"></div>
  <div class="row" style="margin-top:12px"><button class="sec" id="sback">Back to menu</button></div>
</div>
<div id="sres" class="panel" hidden>
  <h2 id="srestitle">Stage clear</h2>
  <div id="sresstars"></div>
  <div id="sreslines"></div>
  <div class="row"><button class="go" id="snext">Next stage</button><button class="sec" id="sretry">Retry</button><button class="sec" id="slist">All stages</button></div>
</div>`;
const wrap=document.createElement('div');wrap.innerHTML=html;while(wrap.firstChild)document.body.appendChild(wrap.firstChild);

/* ---------- textures ---------- */
const ANI=renderer.capabilities.getMaxAnisotropy();
function vnoise(seed){const R=C.rng(seed),P=new Float32Array(65536);for(let i=0;i<65536;i++)P[i]=R();
  return(x,y,per)=>{const xi=Math.floor(x),yi=Math.floor(y);let xf=x-xi,yf=y-yi;xf=xf*xf*(3-2*xf);yf=yf*yf*(3-2*yf);
    const x0=((xi%per)+per)%per,y0=((yi%per)+per)%per,x1=(x0+1)%per,y1=(y0+1)%per,g=(a,b)=>P[(b*256+a)&65535];
    return(g(x0,y0)*(1-xf)+g(x1,y0)*xf)*(1-yf)+(g(x0,y1)*(1-xf)+g(x1,y1)*xf)*yf}}
const NZ=vnoise(77),NZ2=vnoise(1234);
function fbm(n,u,v,base,oct){let s=0,a=0.5,t=0;for(let o=0;o<oct;o++){const p=base<<o;s+=a*n(u*p,v*p,p);t+=a;a*=0.5}return s/t}
const hex=c=>{const v=parseInt(c.slice(1),16);return[(v>>16)&255,(v>>8)&255,v&255]};
function pixTex(w,h,fn,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4,r=fn(x/w,y/h,x,y);d[o]=r[0];d[o+1]=r[1];d[o+2]=r[2];d[o+3]=r[3]===undefined?255:r[3]}
  g.putImageData(im,0,0);return{c,g,tex(){const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=ANI;t.wrapS=t.wrapT=T.RepeatWrapping;return t}}}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const shade=(c,k)=>[Math.min(255,c[0]*k),Math.min(255,c[1]*k),Math.min(255,c[2]*k)];

/* ---------- themes ---------- */
const TH={
 meadow:{top:0x2f6db5,hor:0xcfe0ee,fog:0xc4d4e2,sun:0xfff1dc,si:2.6,sd:[0.45,0.7,0.55],dirt:'#7d5c3c',soil:'#5e4330',field:'#58803a',field2:'#7a9a48',tuft:'#6d9a3e',trees:'mix',mtn:[0x51694f,0x7f93a3],water:0x2c4a5c,dens:1},
 desert:{top:0x3a7cc4,hor:0xf1dfc4,fog:0xe9d4b6,sun:0xfff0d2,si:3,sd:[0.3,0.8,0.5],dirt:'#c59c6c',soil:'#a46c44',field:'#c7a571',field2:'#b18a58',tuft:'#a89058',trees:'cactus',mtn:[0xb07a52,0xc9a68a],water:0x3a6a78,dens:0.4},
 alpine:{top:0x356fc4,hor:0xe5eef7,fog:0xdce6f0,sun:0xf6f8ff,si:2.6,sd:[0.5,0.62,0.6],dirt:'#6d6157',soil:'#4f4944',field:'#e8edf2',field2:'#cfd8e0',tuft:'#8a9a7a',trees:'pine',mtn:[0x8796a8,0xc7d3e0],water:0x31516a,snow:true,dens:0.9},
 forest:{top:0x4a77a4,hor:0xc8d4cc,fog:0xa9bbb0,sun:0xfff1d8,si:2.2,sd:[0.4,0.75,0.55],dirt:'#5e4631',soil:'#463424',field:'#3c5d29',field2:'#4f7334',tuft:'#4f7a33',trees:'pine',mtn:[0x3b4f3b,0x6d8079],water:0x22383c,dens:2},
 canyon:{top:0x336db6,hor:0xf3caa2,fog:0xe2b893,sun:0xffe9cc,si:3,sd:[0.35,0.78,0.5],dirt:'#a8603a',soil:'#8a4628',field:'#b46a40',field2:'#9a5532',tuft:'#9c8a52',trees:'rock',mtn:[0x9a4f2e,0xc98a64],water:0x355c66,dens:0.6},
 dusk:{top:0x1f2650,hor:0xf29a5c,fog:0xb8785c,sun:0xffa060,si:2.2,sd:[0.75,0.25,0.4],dirt:'#6a4e38',soil:'#4a3526',field:'#465a2c',field2:'#5a6a34',tuft:'#5a6a30',trees:'mix',mtn:[0x3a2c3c,0x7a5060],water:0x2a2a40,dens:1}};
const texCache={};
function themeTex(k){if(texCache[k])return texCache[k];const th=TH[k],out={};
  const dc=hex(th.dirt),sc=hex(th.soil),fc=hex(th.field),fc2=hex(th.field2);
  /* track dirt, u along the track, v across (tyre groove in the middle) */
  const dirt=pixTex(512,256,(u,v)=>{const n=fbm(NZ,u,v*0.5,8,5),p=NZ2(u*190,v*95,190),rut=Math.exp(-(((v-0.5)/0.07)**2))*0.22+Math.exp(-(((v-0.5)/0.02)**2))*0.12;
    let c=shade(dc,0.72+n*0.55-rut);if(p>0.9)c=shade(dc,1.25);else if(p<0.07)c=shade(dc,0.55);return c});
  out.dirt=dirt.tex();
  out.dirtB=pixTex(256,128,(u,v)=>{const n=fbm(NZ,u,v*0.5,8,4),p=NZ2(u*95,v*47,95);const b=Math.round(255*(n*0.6+(p>0.9?0.35:0)));return[b,b,b]},false).tex();
  /* soil cross-section with strata and stones */
  const soil=pixTex(512,512,(u,v)=>{const w=fbm(NZ2,u,v,4,3),band=Math.sin((v*9+w*1.4)*TAU)*0.5+0.5,n=fbm(NZ,u,v,16,4),st=NZ2(u*64,v*64,64);
    let c=shade(sc,0.6+band*0.25+n*0.35);if(st>0.86)c=mix(c,[150,145,138],0.55*(st-0.86)/0.14+0.25);return c});
  out.soil=soil.tex();
  /* field (grass / sand / snow) */
  const field=pixTex(512,512,(u,v)=>{const n=fbm(NZ,u,v,4,5),b=NZ2(u*256,v*256,256);let c=mix(fc,fc2,Math.min(1,Math.max(0,n*1.6-0.3)));c=shade(c,0.82+b*0.32);return c});
  out.field=field.tex();
  /* tuft of grass (alpha) */
  {const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),R=C.rng(5),tc=hex(th.tuft);
   for(let i=0;i<70;i++){const x=20+R()*88,h=40+R()*80,k=0.6+R()*0.6;g.strokeStyle=`rgb(${tc[0]*k|0},${tc[1]*k|0},${tc[2]*k|0})`;g.lineWidth=1.5+R()*2;g.beginPath();g.moveTo(x,128);g.quadraticCurveTo(x+(R()-.5)*20,128-h*0.6,x+(R()-.5)*40,128-h);g.stroke()}
   const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;out.tuft=t}
  return texCache[k]=out}
const checkT=(()=>{const c=document.createElement('canvas');c.width=128;c.height=32;const g=c.getContext('2d');for(let x=0;x<16;x++)for(let y=0;y<4;y++){g.fillStyle=(x+y)%2?'#111':'#f5f5f5';g.fillRect(x*8,y*8,8,8)}const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t})();

/* ---------- scene ---------- */
const scene=new T.Scene();scene.fog=new T.Fog(0xc4d4e2,120,1500);
const camera=new T.PerspectiveCamera(42,1,0.1,4000);
const skyU={top:{value:new T.Color()},hor:{value:new T.Color()},sun:{value:new T.Vector3(0.4,0.7,0.5).normalize()},sunC:{value:new T.Color()}};
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,
  vertexShader:'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 top;uniform vec3 hor;uniform vec3 sun;uniform vec3 sunC;varying vec3 vW;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
  void main(){vec3 d=normalize(vW);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.45));float s=max(dot(d,sun),0.);
   c+=sunC*(pow(s,1200.)*8.+pow(s,12.)*.25+pow(s,3.)*.08);
   if(d.y>0.01){vec2 uv=d.xz/(d.y+.08)*1.6;float cl=smoothstep(.48,.78,fb(uv+vec2(3.1,1.7)));float sh=fb(uv*1.1+vec2(4.,2.));
    vec3 cc=mix(vec3(1.),hor*.85,.25)*mix(.78,1.08,sh);cc+=sunC*pow(s,6.)*.4;c=mix(c,cc,cl*smoothstep(.01,.18,d.y)*.85);}
   if(d.y<0.)c=mix(hor,hor*.6,min(-d.y*4.,1.));gl_FragColor=vec4(c,1.);}`});
const sky=new T.Mesh(new T.SphereGeometry(3000,32,16),skyMat);scene.add(sky);
const skyScene=new T.Scene();skyScene.add(new T.Mesh(new T.SphereGeometry(40,32,16),skyMat));
const pmrem=new T.PMREMGenerator(renderer);let envRT=null;
const hemi=new T.HemisphereLight(0xdfeeff,0x5a5040,0.9);scene.add(hemi);
const sun=new T.DirectionalLight(0xffffff,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-30,right:30,top:22,bottom:-22,near:1,far:200});sun.shadow.bias=-0.0005;sun.shadow.normalBias=0.04;scene.add(sun,sun.target);
const world=new T.Group();scene.add(world);
const smokeT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();

/* ---------- build a stage ---------- */
let S=null,W=null,fillLines=[],curTheme=null,bikeM=null,flags=[],finishX=0;
const stdM=o=>new T.MeshStandardMaterial(o);
function disposeWorld(){world.traverse(o=>{if(o.isInstancedMesh&&o.dispose)o.dispose();if(o.geometry)o.geometry.dispose();const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms)m.dispose()});while(world.children.length)world.remove(world.children[0])}
function fillOf(line){const out=[];for(const p of line)if(p.lp<0)out.push(p);return out}
function profY(x){let best=null;for(const L of fillLines)for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1];if(b.x-a.x<0.05)continue;if(x>=a.x&&x<=b.x){const y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);if(best===null||y>best)best=y}}return best}
function strip(pts,z0,z1,uScale,yOff=0){const pos=[],nor=[],uv=[],idx=[];let s=0;
  const segN=i=>{const a=pts[i],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return[-dy/l,dx/l,l]};
  for(let i=0;i+1<pts.length;i++){const[nx,ny,l]=segN(i),a=pts[i],b=pts[i+1];
    const nA=i>0?segN(i-1):null,nB=i+2<pts.length?segN(i+1):null;
    const sm=(o)=>o&&(o[0]*nx+o[1]*ny)>0.8?[(o[0]+nx)/2,(o[1]+ny)/2]:[nx,ny];
    const na=sm(nA),nb=sm(nB),base=pos.length/3;
    pos.push(a.x,a.y+yOff,z1,a.x,a.y+yOff,z0,b.x,b.y+yOff,z1,b.x,b.y+yOff,z0);
    nor.push(na[0],na[1],0,na[0],na[1],0,nb[0],nb[1],0,nb[0],nb[1],0);
    uv.push(s/uScale,0,s/uScale,1,(s+l)/uScale,0,(s+l)/uScale,1);s+=l;
    idx.push(base,base+2,base+1,base+1,base+2,base+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
/* soil cut face: the profile only moves forward in x, so build it as columns down to the bottom
   (a polygon triangulator can silently drop the whole face on long jagged stages) */
function faceGeo(L,bot,z){const pos=[],nor=[],uv=[],idx=[];
  for(let i=0;i<L.length;i++){const p=L[i],v=pos.length/3;pos.push(p.x,p.y,z,p.x,bot,z);nor.push(0,0,1,0,0,1);uv.push(p.x,p.y,p.x,bot);
    if(i)idx.push(v-2,v-1,v,v,v-1,v+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
function pineGeo(){const parts=[];const t=new T.CylinderGeometry(0.18,0.28,2.2,6);t.translate(0,1.1,0);parts.push([t,0x4a3424]);
  for(let k=0;k<4;k++){const c=new T.ConeGeometry(2.3-k*0.45,3-k*0.35,9);c.translate(0,2.6+k*1.55,0);const p=c.attributes.position;for(let i=0;i<p.count;i++){const j=Math.sin(i*12.9898+k)*0.12;p.setX(i,p.getX(i)*(1+j));p.setZ(i,p.getZ(i)*(1-j))}c.computeVertexNormals();parts.push([c,0xffffff])}return parts}
function broadGeo(){const parts=[];const t=new T.CylinderGeometry(0.2,0.32,3,6);t.translate(0,1.5,0);parts.push([t,0x4d3a2a]);
  for(const[x,y,z,r]of[[0,4.4,0,2.2],[1.1,3.8,0.4,1.6],[-1,3.9,-0.3,1.7],[0.2,5.3,-0.5,1.5]]){const s=new T.IcosahedronGeometry(r,1);const p=s.attributes.position;for(let i=0;i<p.count;i++){const k=1+Math.sin(i*7.1+r)*0.12;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*0.85,p.getZ(i)*k)}s.computeVertexNormals();s.translate(x,y,z);parts.push([s,0xffffff])}return parts}
function cactusGeo(){const parts=[];const m=new T.CylinderGeometry(0.32,0.36,4.2,8);m.translate(0,2.1,0);parts.push([m,0xffffff]);
  for(const sx of[-1,1]){const a=new T.CylinderGeometry(0.22,0.22,1.6,8);a.translate(sx*0.8,2.6+sx*0.4,0);parts.push([a,0xffffff]);const b=new T.CylinderGeometry(0.2,0.2,0.7,8);b.rotateZ(Math.PI/2);b.translate(sx*0.45,1.85+sx*0.4,0);parts.push([b,0xffffff])}return parts}
function rockGeo(seed){const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,R=C.rng(seed);const cache={};
  for(let i=0;i<p.count;i++){const key=p.getX(i).toFixed(3)+','+p.getY(i).toFixed(3)+','+p.getZ(i).toFixed(3);const k=cache[key]||(cache[key]=0.75+R()*0.5);p.setXYZ(i,p.getX(i)*k*1.3,p.getY(i)*k*0.8,p.getZ(i)*k)}g.computeVertexNormals();return[[g,0xffffff]]}
function scatter(parts,xs,mats,tint){/* one InstancedMesh per part */
  const ms=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),sc=new T.Vector3(),ps=new T.Vector3();
  parts.forEach(([geo,col],pi)=>{const tinted=col===0xffffff;const im=new T.InstancedMesh(geo,tinted?mats.leaf:stdM({color:col,roughness:1}),xs.length);
    xs.forEach((o,i)=>{e.set(0,o.r,0);q.setFromEuler(e);sc.setScalar(o.s);ps.set(o.x,o.y,o.z);ms.compose(ps,q,sc);im.setMatrixAt(i,ms);if(tinted)im.setColorAt(i,o.c)});
    im.castShadow=true;im.receiveShadow=true;world.add(im)})}
function applyTheme(k){if(curTheme===k)return;curTheme=k;const th=TH[k];
  skyU.top.value.setHex(th.top);skyU.hor.value.setHex(th.hor);skyU.sunC.value.setHex(th.sun);skyU.sun.value.set(...th.sd).normalize();
  scene.fog.color.setHex(th.fog);sun.color.setHex(th.sun);sun.intensity=th.si;hemi.color.setHex(th.hor);hemi.groundColor.set(th.field);hemi.intensity=k==='dusk'?0.65:0.85;
  if(envRT)envRT.dispose();envRT=pmrem.fromScene(skyScene,0.04);scene.environment=envRT.texture}
function build(n){disposeWorld();S=C.genStage(n);W=C.buildWorld(S);fillLines=S.lines.map(fillOf);const th=TH[S.theme],tx=themeTex(S.theme),R=C.rng(500+n);applyTheme(S.theme);
  const dirtM=stdM({map:tx.dirt,bumpMap:tx.dirtB,bumpScale:0.04,roughness:0.95}),soilM=stdM({map:tx.soil,roughness:1}),fieldM=stdM({map:tx.field,roughness:0.95});
  tx.dirt.repeat.set(1,1);tx.soil.repeat.set(1/10,1/10);tx.field.repeat.set(1/14,1/14);
  for(const L of fillLines){
    const top=new T.Mesh(strip(L,-2.6,2.6,7),dirtM);top.receiveShadow=true;world.add(top);
    const fg=faceGeo(L,S.minY-40,2.6);const face=new T.Mesh(fg,soilM);world.add(face);
    /* lip of grass hanging over the cut face */
    const lip=new T.Mesh(strip(L,2.6,2.75,7,-0.02),stdM({map:tx.field,roughness:1}));world.add(lip);
    /* field behind the track, world-mapped uv */
    const fgeo=strip(L,-90,-2.6,1,-0.03),uv=fgeo.attributes.uv,p=fgeo.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i),p.getZ(i));
    const field=new T.Mesh(fgeo,fieldM);field.receiveShadow=true;world.add(field)}
  /* rock walls & water in the gaps */
  {const water=new T.Mesh(new T.PlaneGeometry(6000,400),stdM({color:th.water,roughness:0.08,metalness:0.2}));water.rotation.x=-Math.PI/2;water.position.set(1000,S.deathY+5,-60);world.add(water);
   const rockM=stdM({map:tx.soil,color:0x9a9a9a,roughness:1});
   for(let i=0;i+1<fillLines.length;i++){const a=fillLines[i][fillLines[i].length-1],b=fillLines[i+1][1];const w=b.x-a.x+4,top=Math.min(a.y,b.y)-0.4,bt=S.deathY+4;
     const m=new T.Mesh(new T.PlaneGeometry(w,top-bt),rockM);m.position.set((a.x+b.x)/2,(top+bt)/2,-8);world.add(m)}}
  /* loops: steel track */
  {const steel=stdM({color:0x9aa2aa,metalness:0.85,roughness:0.35}),dark=stdM({color:0x2a2e33,metalness:0.6,roughness:0.5});
   for(const L of S.lines){let cur=null;const groups=[];for(let i=0;i<L.length;i++){const p=L[i];if(p.lp>=0){if(!cur){cur=[L[i-1]];groups.push(cur)}cur.push(p)}else if(cur){cur.push(p);cur=null}}
    for(const g of groups){const deck=new T.Mesh(strip(g,-2.3,2.3,3,0),stdM({color:0x6b7178,metalness:0.7,roughness:0.55,side:T.DoubleSide}));deck.castShadow=true;deck.receiveShadow=true;world.add(deck);
      for(const z of[-2.35,2.35]){const path=new T.CatmullRomCurve3(g.map(p=>new T.Vector3(p.x,p.y,z)));const tb=new T.Mesh(new T.TubeGeometry(path,g.length*2,0.08,6,false),steel);tb.castShadow=true;world.add(tb);
        const rail=new T.CatmullRomCurve3(g.map((p,i)=>{const q=g[Math.min(g.length-1,i+1)],r=g[Math.max(0,i-1)],dx=q.x-r.x,dy=q.y-r.y,l=Math.hypot(dx,dy)||1;return new T.Vector3(p.x+dy/l*0.6,p.y-dx/l*0.6,z)}));
        const rb=new T.Mesh(new T.TubeGeometry(rail,g.length*2,0.05,6,false),steel);world.add(rb)}
      const lp=S.loops.find(l=>Math.abs(l.x0-g[0].x)<0.5);if(lp)for(const th2 of[Math.PI*0.75,Math.PI,Math.PI*1.25]){const x=lp.x0+lp.R*Math.sin(th2)+th2/TAU*lp.sh,y=lp.y0+lp.R*(1-Math.cos(th2));
        const col=new T.Mesh(new T.BoxGeometry(0.25,y-lp.y0,0.25),dark);col.position.set(x,(y+lp.y0)/2,-2.7);col.castShadow=true;world.add(col)}}}}
  /* flags: start, checkpoints, finish */
  flags=[];const pole=stdM({color:0xdadde0,metalness:0.6,roughness:0.3});
  const flag=(x,col,big)=>{const y=profY(x)??0,g=new T.Group();const p=new T.Mesh(new T.CylinderGeometry(0.06,0.06,big?6:3.6,8),pole);p.position.y=(big?6:3.6)/2;p.castShadow=true;g.add(p);
    const f=new T.Mesh(new T.PlaneGeometry(1.4,0.9,6,3),stdM({color:col,roughness:0.8,side:T.DoubleSide}));f.position.set(0.72,(big?6:3.6)-0.5,0);f.castShadow=true;g.add(f);g.position.set(x,y,-3.1);world.add(g);return{g,f,x}};
  for(const c of S.cps)flags.push(flag(c.x,0xff9f1a));
  finishX=S.finish;{const y=profY(finishX)??0;for(const z of[-3,3]){const p=new T.Mesh(new T.CylinderGeometry(0.12,0.12,5.4,10),pole);p.position.set(finishX,y+2.7,z);p.castShadow=true;world.add(p)}
    const ban=new T.Mesh(new T.BoxGeometry(0.15,0.9,6.2),[stdM({map:checkT}),stdM({map:checkT}),stdM({color:0x111111}),stdM({color:0x111111}),stdM({map:checkT}),stdM({map:checkT})]);ban.position.set(finishX,y+5,0);ban.castShadow=true;world.add(ban)}
  /* scenery: trees, rocks, tufts, distant ridges */
  const leaf=stdM({color:0xffffff,roughness:0.9}),mats={leaf},x0=-60,x1=S.finish+120;
  const place=(cnt,zMin,zMax,sMin,sMax,cfun)=>{const out=[];for(let i=0;i<cnt*4&&out.length<cnt;i++){const x=x0+R()*(x1-x0),y=profY(x);if(y===null)continue;out.push({x,y:y-0.1,z:zMin+R()*(zMax-zMin),s:sMin+R()*(sMax-sMin),r:R()*TAU,c:cfun()})}return out};
  const len=(x1-x0)/100,dens=th.dens;
  const pineC=()=>new T.Color().setHSL(0.27+R()*0.06,0.35+R()*0.15,0.14+R()*0.07),broadC=()=>new T.Color().setHSL(0.2+R()*0.1,0.45,0.2+R()*0.1);
  if(th.trees==='pine'||th.trees==='mix')scatter(pineGeo(),place(Math.round(len*14*dens),-70,-9,0.8,1.5,th.snow?()=>new T.Color().setHSL(0.36,0.2,0.18+R()*0.06):pineC),mats);
  if(th.trees==='mix')scatter(broadGeo(),place(Math.round(len*8*dens),-60,-10,0.8,1.3,broadC),mats);
  if(th.trees==='cactus')scatter(cactusGeo(),place(Math.round(len*6),-50,-7,0.7,1.2,()=>new T.Color().setHSL(0.3,0.35,0.25+R()*0.08)),mats);
  scatter(rockGeo(n),place(Math.round(len*(th.trees==='rock'?22:7)),-60,-4.5,0.4,th.trees==='rock'?3.2:1.4,()=>new T.Color().setHSL(0.07,0.12,0.32+R()*0.2)),{leaf:stdM({color:0xffffff,roughness:0.95,map:tx.soil})});
  /* grass tufts along the back edge and in the field */
  {const tm=new T.MeshStandardMaterial({map:tx.tuft,alphaTest:0.5,side:T.DoubleSide,roughness:1}),q=new T.PlaneGeometry(1,0.8);q.translate(0,0.4,0);
    const pts=place(Math.round(len*260),-14,-2.7,0.5,1.3,()=>null),im=new T.InstancedMesh(q,tm,pts.length*2),mm=new T.Matrix4(),qq=new T.Quaternion(),e=new T.Euler(),sc=new T.Vector3(),ps=new T.Vector3();
    pts.forEach((o,i)=>{for(let k=0;k<2;k++){e.set(0,o.r+k*Math.PI/2,0);qq.setFromEuler(e);sc.setScalar(o.s);ps.set(o.x,o.y+0.08,o.z);mm.compose(ps,qq,sc);im.setMatrixAt(i*2+k,mm)}});world.add(im)}
  for(const[z,c,amp]of[[-480,th.mtn[0],110],[-950,th.mtn[1],230]]){const pos=[],idx=[],X0=-1600,X1=S.finish+1600,st2=24;let i=0;
    for(let x=X0;x<=X1;x+=st2){const u=(x-X0)/1200,h=amp*(0.35+fbm(NZ,u,z*0.001+0.5,2,5)*0.9)+S.minY*0.3;pos.push(x,S.minY-80,z,x,h,z);if(i)idx.push((i-1)*2,i*2,(i-1)*2+1,(i-1)*2+1,i*2,i*2+1);i++}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    world.add(new T.Mesh(g,new T.MeshBasicMaterial({color:new T.Color(c).lerp(new T.Color(th.fog),z<-700?0.55:0.3)})))}
}

/* ---------- bike ---------- */
const BS=1.2;
let bikeKey='';
function makeBike(){const sk=RU.skin?RU.skin():null,key=String(sk);if(bikeM&&key===bikeKey)return;if(bikeM){scene.remove(bikeM.g);if(RU.disposeObj)RU.disposeObj(bikeM.g)}bikeKey=key;const lv=RU.LIVERY[0];bikeM=RU.makeCar(lv[0],lv[1],null,sk);scene.add(bikeM.g);bikeM.g.scale.setScalar(BS);bikeM.g.rotation.order='ZYX';
  bikeM.g.traverse(o=>{if(o.isMesh){o.castShadow=true}})}
function placeBike(b){const[R,F]=b.w,dx=F.x-R.x,dy=F.y-R.y,l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l,cx=(R.x+F.x)/2,cy=(R.y+F.y)/2,r=0.42*BS;
  bikeM.g.position.set(cx+ay*r,cy-ax*r,0);bikeM.g.rotation.set(0,Math.PI/2,Math.atan2(dy,dx));
  bikeM.wheels[0].spin.rotation.x=-R.ang;bikeM.wheels[1].spin.rotation.x=-F.ang;bikeM.flame.visible=!!bikeM.hot}

/* ---------- particles ---------- */
const parts=[];
function dust(x,y,vx,vy,col,size){const m=new T.SpriteMaterial({map:smokeT,color:col,transparent:true,depthWrite:false,opacity:0.6});const s=new T.Sprite(m);s.position.set(x,y,(Math.random()-.5)*1.5);s.scale.setScalar(size);scene.add(s);parts.push({s,vx,vy,life:1,size})}

/* ---------- game state ---------- */
const game={on:false,play:false,n:0,b:null,t:0,acc:0,flips:0,crashes:0,cpI:-1,inp:{gas:0,brake:0,lean:0},done:false,doneT:0,camInit:false,shake:0};
const keys={gas:false,br:false,lb:false,lf:false},touch={gas:false,br:false,lb:false,lf:false};
const KMAP={KeyW:'gas',ArrowUp:'gas',KeyS:'br',ArrowDown:'br',KeyA:'lb',ArrowLeft:'lb',KeyD:'lf',ArrowRight:'lf'};
addEventListener('keydown',e=>{if(!game.on)return;if(document.activeElement&&document.activeElement.tagName==='INPUT')return;const k=KMAP[e.code];if(k){keys[k]=true;e.preventDefault();return}
  if(e.code==='KeyR'&&game.play&&!e.repeat){restart();e.preventDefault()}if(e.code==='Escape'&&game.play)openSelect();if(e.code==='Enter'&&!$('sres').hidden&&!e.repeat){e.preventDefault();(sv.open>game.n+1&&game.n<49?$('snext'):$('sretry')).click()}});
addEventListener('keyup',e=>{const k=KMAP[e.code];if(k)keys[k]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.querySelectorAll('#stouch [data-k]').forEach(b=>{const k=b.dataset.k,on=e=>{e.preventDefault();touch[k]=true;b.classList.add('on')},off=()=>{touch[k]=false;b.classList.remove('on')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)});
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2)};
function fb(txt,col){const f=$('sfb');f.textContent=txt;f.style.color=col;f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop')}
const hideAll=()=>{for(const id of['sselect','sres'])$(id).hidden=true;$('shud').hidden=true};

function enter(){if(game.on)return;game.on=true;RU.enterStunt();makeBike()}
function openSelect(){enter();game.play=false;hideAll();renderGrid();$('sselect').hidden=false;if(!S)build(Math.min(sv.open-1,49));if(!game.b){game.b=C.newBike(W,0)}}
function renderGrid(){const g=$('sgrid');g.textContent='';let tot=0;
  for(let i=0;i<50;i++){const b=document.createElement('button'),s=sv.stars[i]||0;tot+=s;b.disabled=i>=sv.open;
    if(s)b.className='done';else if(i===sv.open-1)b.className='next';
    b.append(String(i+1));const sm=document.createElement('small');sm.textContent=i<sv.open?'★'.repeat(s)+'☆'.repeat(3-s):'🔒';b.appendChild(sm);
    b.title=C.NAMES[i]+(sv.best[i]?' · best '+fmt(sv.best[i]):'');b.setAttribute('aria-label','Stage '+(i+1)+' '+C.NAMES[i]+(i<sv.open?', '+s+' stars':', locked'));b.onclick=()=>startStage(i);g.appendChild(b)}
  $('sstarsum').textContent='★ '+tot+' / 150'}
function startStage(n){RU.audioInit();enter();hideAll();game.n=n;build(n);restart();$('shud').hidden=false;$('sstage').textContent='Stage '+(n+1)+' · '+C.NAMES[n];fb('STAGE '+(n+1),'#fff')}
function restart(){game.b=C.newBike(W,0);game.t=0;game.acc=0;game.flips=0;game.crashes=0;game.cpI=-1;game.done=false;game.play=true;game.camInit=false;$('sres').hidden=true;$('shud').hidden=false;
  for(const f of flags)f.f.material.color.setHex(0xff9f1a)}
function respawn(){const cp=game.cpI>=0?S.cps[game.cpI].x:0;game.b=C.newBike(W,cp);game.camInit=false}
function finish(){game.done=true;game.doneT=0;const n=game.n,t=Math.max(0,game.t-game.flips*FLIPB),stars=starsFor(n,t);
  const firstClear=!sv.best[n],newStars=Math.max(0,stars-(sv.stars[n]||0)),pb=!sv.best[n]||t<sv.best[n];
  if(pb)sv.best[n]=+t.toFixed(2);sv.stars[n]=Math.max(sv.stars[n]||0,stars);if(sv.open<n+2&&n<49)sv.open=n+2;
  const coins=(firstClear?4:0)+newStars*2;if(coins)RU.addCoins(coins);persist();
  fb('FINISH!','#3dff8f');RU.beep(1320,0.25,0.1,'triangle');setTimeout(()=>RU.beep(1760,0.3,0.1,'triangle'),140);
  setTimeout(()=>{if(!game.done||!game.on)return;game.play=false;$('shud').hidden=true;
    $('srestitle').textContent='Stage '+(n+1)+' · '+C.NAMES[n];$('sresstars').innerHTML='★'.repeat(stars)+'<i>'+'★'.repeat(3-stars)+'</i>';
    const L=$('sreslines');L.textContent='';const ln=(a,b)=>{const d=document.createElement('div');d.append(a);if(b){const bb=document.createElement('b');bb.textContent=b;d.append(bb)}L.appendChild(d)};
    ln('Time ',fmt(t)+(game.flips?'  (ride '+fmt(game.t)+', −'+game.flips*FLIPB+'s for '+game.flips+' flip'+(game.flips>1?'s':'')+')':''));
    ln('Best ',fmt(sv.best[n])+(pb&&!firstClear?'  · new record!':''));
    ln('Next star ',stars===3?'You have all 3':'beat '+fmt(stars===2?PAR[n]:PAR[n]*1.3));
    ln('Crashes ',String(game.crashes));if(coins){const d=document.createElement('div');d.style.color='#ffd75a';d.textContent='+'+coins+' garage coins';L.appendChild(d)}
    const nx=n<49;$('snext').hidden=!nx;$('snext').textContent=nx?'Next stage':'';$('sretry').className=nx?'sec':'go';
    if(n===49){const d=document.createElement('div');d.style.color='var(--green)';d.textContent='You beat all 50 stages!';L.appendChild(d)}
    $('sres').hidden=false},1300)}
$('srst').onclick=e=>{e.currentTarget.blur();if(game.play)restart()};
$('sesc').onclick=e=>{e.currentTarget.blur();openSelect()};
$('sback').onclick=()=>exit();
$('snext').onclick=()=>{if(game.n<49)startStage(game.n+1)};
$('sretry').onclick=()=>startStage(game.n);
$('slist').onclick=()=>openSelect();
function exit(){game.on=false;game.play=false;hideAll();for(const k in keys)keys[k]=false;RU.exitStunt()}

/* ---------- frame ---------- */
const camPos=new T.Vector3(),camLook=new T.Vector3();
function frame(dt,now){
  const cv=renderer.domElement,asp=cv.clientWidth/Math.max(1,cv.clientHeight);if(Math.abs(camera.aspect-asp)>1e-3){camera.aspect=asp;camera.updateProjectionMatrix()}
  const b=game.b;
  if(b&&game.play){
    const inp=game.inp;inp.gas=(keys.gas||touch.gas)?1:0;inp.brake=(keys.br||touch.br)?1:0;inp.lean=((keys.lb||touch.lb)?1:0)-((keys.lf||touch.lf)?1:0);
    if(game.done){inp.gas=0;inp.brake=1;inp.lean=0}
    game.acc+=Math.min(dt,0.05);let steps=0;while(game.acc>=C.SUB&&steps<60){C.step(W,b,inp,C.SUB);game.acc-=C.SUB;steps++}
    if(!game.done)game.t+=Math.min(dt,0.05);
    for(const e of b.ev.splice(0)){
      if(e.t==='crash'){game.crashes++;game.shake=0.8;fb('CRASH!','#ff3b30');RU.beep(110,0.35,0.15,'sawtooth');const h=C.headPos(b);for(let k=0;k<14;k++)dust(h.x,h.y,(Math.random()-.5)*6,Math.random()*4,0xb8a48c,1.5)}
      if(e.t==='flip'&&!game.done){game.flips+=e.n;fb((e.n>1?e.n+'× ':'')+(e.dir>0?'BACKFLIP':'FRONT FLIP')+'  −'+e.n*FLIPB+'s','#3dff8f');RU.beep(990,0.2,0.1,'triangle')}
      if(e.t==='finish')finish()}
    if(b.crashed&&b.ct>1.25&&!game.done)respawn();
    const cx=(b.w[0].x+b.w[1].x)/2;
    for(let i=game.cpI+1;i<S.cps.length;i++)if(cx>S.cps[i].x&&!b.crashed){game.cpI=i;flags[i].f.material.color.setHex(0x18d26e);fb('CHECKPOINT','#ffb347');RU.beep(880,0.12,0.08,'triangle')}
    /* dust from the rear wheel */
    const R=b.w[0];if(b.touch[0]&&(inp.gas&&Math.abs(R.vx)>3||b.slip>4)&&Math.random()<dt*30)dust(R.x-0.4,R.y-0.35,-R.vx*0.15-1,1+Math.random(),new T.Color(TH[S.theme].dirt).getHex(),0.9);
    if(b.impact>7)game.shake=Math.max(game.shake,Math.min(0.6,b.impact*0.04));
    if(b.wheelT>0.5){const tx=(b.wheelDir>0?'WHEELIE ':'STOPPIE ')+b.wheelT.toFixed(1)+'s';if($('swh').textContent!==tx)$('swh').textContent=tx;game.whBest=Math.max(game.whBest||0,b.wheelT)}else if($('swh').textContent)$('swh').textContent='';
    $('stime').textContent=fmt(game.t);$('sinfo').textContent=(game.flips?'Flips '+game.flips+' (−'+game.flips*FLIPB+'s) · ':'')+'Checkpoint '+(game.cpI+1)+'/'+S.cps.length+(sv.best[game.n]?' · Best '+fmt(sv.best[game.n]):'');
    /* engine sound from rear wheel speed */
    const eng=RU.eng(),ac=RU.ac();if(eng&&ac){const rp=Math.min(1,Math.abs(R.o)/50),f=(1800+rp*9000)/60*2.1;eng.o1.frequency.setTargetAtTime(f,ac.currentTime,0.04);eng.o2.frequency.setTargetAtTime(f*0.5,ac.currentTime,0.04);eng.f.frequency.setTargetAtTime(500+rp*2600,ac.currentTime,0.05);eng.gn.gain.setTargetAtTime(RU.muted()||b.crashed?0:0.025+0.03*rp*(inp.gas?1:0.5),ac.currentTime,0.06)}}
  else{const eng=RU.eng(),ac=RU.ac();if(eng&&ac)eng.gn.gain.setTargetAtTime(0,ac.currentTime,0.1)}
  if(b)placeBike(b);
  for(let k=parts.length-1;k>=0;k--){const p=parts[k];p.life-=dt*0.9;p.vy-=2*dt;p.s.position.x+=p.vx*dt;p.s.position.y+=p.vy*dt;p.s.scale.setScalar(p.size*(1+(1-p.life)*2.5));p.s.material.opacity=Math.max(0,p.life*0.5);if(p.life<=0){scene.remove(p.s);p.s.material.dispose();parts.splice(k,1)}}
  for(const f of flags)f.f.rotation.y=Math.sin(now*0.004+f.x)*0.25;
  /* camera: side-on, leads in the direction of travel */
  if(b){const cx=(b.w[0].x+b.w[1].x)/2,cy=(b.w[0].y+b.w[1].y)/2,vx=(b.w[0].vx+b.w[1].vx)/2,vy=(b.w[0].vy+b.w[1].vy)/2,sp=Math.hypot(vx,vy);
    const dist=(19+Math.min(8,sp*0.25))*Math.pow(Math.max(1,1.6/asp),0.85);
    const lx=cx+Math.max(-4,Math.min(7,vx*0.32)),ly=cy+1.3+Math.max(-3,Math.min(3,vy*0.12));
    const wantP=new T.Vector3(lx-2,ly+3.2,dist),wantL=new T.Vector3(lx,ly,0);
    if(!game.camInit){camPos.copy(wantP);camLook.copy(wantL);game.camInit=true}else{const k=1-Math.exp(-dt*5);camPos.lerp(wantP,k);camLook.lerp(wantL,1-Math.exp(-dt*7))}
    camera.position.copy(camPos);game.shake=Math.max(0,game.shake-dt*1.6);const sk=game.shake*0.3;camera.position.x+=(Math.random()-.5)*sk;camera.position.y+=(Math.random()-.5)*sk;camera.lookAt(camLook);
    sun.target.position.set(cx,cy,0);const sd=skyU.sun.value;sun.position.set(cx+sd.x*80,cy+sd.y*80,sd.z*80)}
  sky.position.copy(camera.position);
  renderer.render(scene,camera)}
/* if the browser drops the GPU context (low memory on phones), rebuild the stage once it comes back */
renderer.domElement.addEventListener('webglcontextrestored',()=>{if(S&&game.on){curTheme=null;build(S.n);for(let i=0;i<=game.cpI&&i<flags.length;i++)flags[i].f.material.color.setHex(0x18d26e);game.camInit=false}});
window.StuntMode={get active(){return game.on},frame,openSelect};
})();
