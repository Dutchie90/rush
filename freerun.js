/* Rush Free Run: endless downhill through a forest. One heart: hit a tree or land a jump badly and the run is over.
   Score is how many seconds you last. Ramps and flips are just for fun. */
(function(){
'use strict';
const RU=window.RUSH;if(!RU||!window.THREE)return;
const T=THREE,renderer=RU.renderer,$=id=>document.getElementById(id),TAU=Math.PI*2;
const SL=0.2,PW=20,RL=9,RH=2.6,RW=3.6,GRAV=22,DOWN=-Math.PI/2,WB=3.6,CAP=700,PCAP=200;
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
const gy=z=>z*SL; /* ground height at world z; downhill is -z */
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const fmtS=t=>Math.max(0,t).toFixed(1)+'s';

/* ---------- save ---------- */
const sv={best:0};
try{const s=JSON.parse(localStorage.getItem('rush-free')||'null');if(s&&typeof s==='object')sv.best=Math.max(0,+s.best||0)}catch(e){}
const persist=()=>{try{localStorage.setItem('rush-free',JSON.stringify(sv))}catch(e){}};

/* ---------- UI ---------- */
const HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
const css=`
#fhud{position:fixed;inset:0;pointer-events:none}
#fhud .tl{border-left-color:var(--green)}
#fsec{font:italic 900 44px/1.05 "Titillium Web",sans-serif;font-variant-numeric:tabular-nums}
#finfo{font-size:14px;color:var(--dim);font-variant-numeric:tabular-nums}
#fheart{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top,0px));transform:translateX(-50%);width:44px;height:44px;color:#ff2d55;filter:drop-shadow(0 2px 8px rgba(0,0,0,.6))}
#fheart svg{width:100%;height:100%;display:block}
#fheart.lost{color:rgba(255,255,255,.25);animation:fhit .5s ease-out}
@keyframes fhit{0%{transform:translateX(-50%) scale(1.7)}100%{transform:translateX(-50%) scale(.85)}}
#fspd{font:italic 900 52px/1 "Titillium Web",sans-serif;font-variant-numeric:tabular-nums}
#fpb{pointer-events:auto;min-height:32px;padding:4px 10px;font-size:13px;margin-top:6px}
#ffb{position:absolute;left:50%;top:32%;transform:translate(-50%,-50%);font:italic 900 clamp(30px,6vw,56px)/1 "Titillium Web",sans-serif;text-shadow:0 4px 20px rgba(0,0,0,.6);opacity:0;white-space:nowrap}
#ffb.pop{animation:pop .9s ease-out}
#fhint{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-weight:700;font-size:14px;color:#fff;text-shadow:0 2px 6px #000;white-space:nowrap}
#ftouch{position:absolute;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:none;justify-content:space-between;pointer-events:none}
#ftouch div{display:flex;gap:10px}
#ftouch button{pointer-events:auto;width:clamp(64px,18vw,86px);height:clamp(64px,18vw,86px);border-radius:50%;background:rgba(20,22,26,.7);font:italic 900 15px "Titillium Web",sans-serif;touch-action:none}
#ftouch button.on{background:rgba(255,255,255,.35)}
#ftouch .gas{background:rgba(24,210,110,.55)}
#fobig{font:italic 900 64px/1 "Titillium Web",sans-serif;color:var(--green);margin:6px 0 10px;font-variant-numeric:tabular-nums}
#folines{color:var(--dim);font-size:15px;margin-bottom:14px}
#folines b{color:var(--ink)}
@media (hover:none),(max-width:700px){#ftouch{display:flex}#fhint{display:none}}
@media (max-width:700px){#fsec{font-size:34px}#fspd{font-size:38px}#fheart{width:36px;height:36px}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const html=`
<div id="fhud" hidden>
  <div class="tl"><div id="fsec">0.0s</div><div id="finfo">0 m</div></div>
  <div id="fheart">${HEART}</div>
  <div class="tr"><div id="fspd">0</div><div class="unit">mph</div><button id="fpb">Pause (Esc)</button></div>
  <div id="ffb"></div>
  <div id="fhint">W gas · S brake · A / D steer · In the air: W front flip, S backflip · C camera · Esc pause</div>
  <div id="ftouch"><div><button data-k="L" aria-label="Steer left">◀</button><button data-k="R" aria-label="Steer right">▶</button></div><div><button data-k="B" aria-label="Brake">BRAKE</button><button data-k="G" class="gas" aria-label="Gas">GAS</button></div></div>
</div>
<div id="fover" class="panel" hidden>
  <h2 id="fotitle">Wiped out</h2>
  <div id="fobig">0.0s</div>
  <div id="folines"></div>
  <div class="row"><button class="go" id="fagain">Try again</button><button class="sec" id="fmenu">Menu</button></div>
</div>
<div id="fpause" class="panel" hidden>
  <h2>Paused</h2>
  <div class="row"><button class="go" id="fresume">Resume</button><button class="sec" id="frestart">Restart</button><button class="sec" id="fquit">Quit to menu</button></div>
  <div class="note">Esc or P to resume.</div>
</div>`;
const wrap=document.createElement('div');wrap.innerHTML=html;while(wrap.firstChild)document.body.appendChild(wrap.firstChild);

/* ---------- scene ---------- */
const scene=new T.Scene(),FOG=0xbfd3d6;scene.fog=new T.Fog(FOG,60,300);
const camera=new T.PerspectiveCamera(60,1,0.1,2000);
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new T.Color(0x2f6db5)},hor:{value:new T.Color(FOG)}},
  vertexShader:'varying vec3 vW;void main(){vW=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vW;void main(){float h=max(normalize(vW).y,0.);gl_FragColor=vec4(mix(hor,top,pow(h,.5)),1.);}'});
const sky=new T.Mesh(new T.SphereGeometry(1500,32,16),skyMat);scene.add(sky);
scene.add(new T.HemisphereLight(0xe2f0ff,0x4a5a32,1.0),new T.AmbientLight(0xffffff,0.3));
const sun=new T.DirectionalLight(0xfff0dc,2.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:260});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;scene.add(sun,sun.target);
const SUN=new T.Vector3(-0.4,0.75,0.5).normalize();
const stdM=o=>new T.MeshStandardMaterial(o);

/* ---------- textures ---------- */
const ANI=renderer.capabilities.getMaxAnisotropy(),R0=rng(321);
function ctex(w,h,draw,rx,ry){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=ANI;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t}
const TILE=25,LEN=700,GW=600;
const floorT=ctex(256,256,(g,w,h)=>{g.fillStyle='#3f6a2a';g.fillRect(0,0,w,h);const cs=['#355d22','#4a7a30','#2f521f','#5a7a34','#6b4a2a'];for(let i=0;i<9000;i++){g.fillStyle=cs[R0()*cs.length|0];g.fillRect(R0()*w,R0()*h,2,2+R0()*3)}},GW/TILE,LEN/TILE);
const dirtT=ctex(256,512,(g,w,h)=>{g.fillStyle='#8a6038';g.fillRect(0,0,w,h);const cs=['#7a5230','#9a6e44','#a97b4f','#5e4026'];for(let i=0;i<20000;i++){g.fillStyle=cs[R0()*cs.length|0];g.fillRect(R0()*w,R0()*h,1+R0()*3,1+R0()*3)}
  for(const x of[.2,.35,.5,.65,.8]){g.fillStyle='rgba(60,38,20,.22)';g.fillRect(x*w-3,0,6,h)}g.fillStyle='rgba(240,230,210,.7)';g.fillRect(3,0,5,h);g.fillRect(w-8,0,5,h)},1,LEN/TILE);
const woodT=ctex(128,128,(g,w,h)=>{g.fillStyle='#a8743f';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){g.fillStyle='rgba(60,35,15,.5)';g.fillRect(0,y,w,2);for(let i=0;i<40;i++){g.fillStyle='rgba(90,55,25,.25)';g.fillRect(R0()*w,y+2+R0()*12,8+R0()*20,1)}}},1,1);
const smokeT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();

/* ---------- ground: two planes on the slope that follow the rider in 50 m steps (textures stay put) ---------- */
function slopePlane(w,mat,yOff){const g=new T.PlaneGeometry(w,LEN,1,1);g.rotateX(-Math.PI/2);g.translate(0,0,-LEN*0.3);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getZ(i)*SL+yOff);g.computeVertexNormals();
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m}
const floor=slopePlane(GW,stdM({map:floorT,roughness:1}),0);
const piste=slopePlane(2*PW+2,stdM({map:dirtT,roughness:0.9,polygonOffset:true,polygonOffsetFactor:-2}),0.03);

/* ---------- trees and edge poles (instanced, rewritten when the set changes) ---------- */
const trunkG=new T.CylinderGeometry(0.22,0.34,3,6);trunkG.translate(0,1.5,0);
const c1G=new T.ConeGeometry(2.3,5.5,8);c1G.translate(0,4.6,0);
const c2G=new T.ConeGeometry(1.6,4.2,8);c2G.translate(0,7.4,0);
const leafM=stdM({color:0xffffff,roughness:0.95});
const imT=new T.InstancedMesh(trunkG,stdM({color:0x4a3524,roughness:1}),CAP),im1=new T.InstancedMesh(c1G,leafM,CAP),im2=new T.InstancedMesh(c2G,leafM,CAP);
const poleG=new T.CylinderGeometry(0.07,0.07,1.6,6);poleG.translate(0,0.8,0);
const imP=new T.InstancedMesh(poleG,stdM({color:0xff7a00,roughness:0.6,emissive:0x331400}),PCAP);
{const w=new T.Color(0x2f5a22);for(let i=0;i<CAP;i++){im1.setColorAt(i,w);im2.setColorAt(i,w)}}
for(const im of[imT,im1,im2,imP]){im.castShadow=true;im.receiveShadow=true;im.count=0;im.frustumCulled=false;scene.add(im)}
const trees=[],poles=[],ramps=[];let dirty=true;
const M4=new T.Matrix4(),Q=new T.Quaternion(),EU=new T.Euler(),SC=new T.Vector3(),PS=new T.Vector3();
function refresh(){dirty=false;const n=Math.min(CAP,trees.length);
  for(let i=0;i<n;i++){const t=trees[i];EU.set(0,t.r,0);Q.setFromEuler(EU);SC.setScalar(t.s);PS.set(t.x,gy(t.z)-0.15,t.z);M4.compose(PS,Q,SC);imT.setMatrixAt(i,M4);im1.setMatrixAt(i,M4);im2.setMatrixAt(i,M4);im1.setColorAt(i,t.c);im2.setColorAt(i,t.c)}
  for(const im of[imT,im1,im2]){im.count=n;im.instanceMatrix.needsUpdate=true}im1.instanceColor.needsUpdate=true;im2.instanceColor.needsUpdate=true;
  const np=Math.min(PCAP,poles.length);Q.identity();SC.setScalar(1);for(let i=0;i<np;i++){const p=poles[i];PS.set(p.x,gy(p.z),p.z);M4.compose(PS,Q,SC);imP.setMatrixAt(i,M4)}imP.count=np;imP.instanceMatrix.needsUpdate=true}

/* ---------- ramps: a wedge sitting on the slope ---------- */
const rampG=(()=>{const w=RW,yb=-SL*RL,A0=[-w,0,0],A1=[w,0,0],B0=[-w,yb,-RL],B1=[w,yb,-RL],C0=[-w,yb+RH,-RL],C1=[w,yb+RH,-RL];
  const tris=[A0,A1,C1,A0,C1,C0,B0,C0,C1,B0,C1,B1,A0,C0,B0,A1,B1,C1],pos=[],uv=[];for(const p of tris){pos.push(...p);uv.push(p[0]/3,p[2]/3+p[1]/3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g})();
const rampM=stdM({map:woodT,roughness:0.85,side:T.DoubleSide}),lipM=stdM({color:0xffd200,roughness:0.6}),lipG=new T.BoxGeometry(RW*2,0.12,0.4);
function addRamp(x,s){const m=new T.Mesh(rampG,rampM);m.position.set(x,gy(-s)+0.02,-s);m.castShadow=m.receiveShadow=true;
  const lip=new T.Mesh(lipG,lipM);lip.position.set(0,-SL*RL+RH+0.02,-RL+0.2);m.add(lip);scene.add(m);ramps.push({x,s,m})}

/* ---------- particles ---------- */
const parts=[];
function puff(x,y,z,col,size){const m=new T.SpriteMaterial({map:smokeT,color:col,transparent:true,depthWrite:false,opacity:0.6});const s=new T.Sprite(m);s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);parts.push({s,life:1,size})}
function clearParts(){for(const p of parts){scene.remove(p.s);p.s.material.dispose()}parts.length=0}

/* ---------- bike ---------- */
let bike=null,bikeKey='';
function makeBike(){const sk=RU.skin?RU.skin():null,key=String(sk);if(bike&&key===bikeKey)return;if(bike){scene.remove(bike.g);if(RU.disposeObj)RU.disposeObj(bike.g)}bikeKey=key;const lv=RU.LIVERY[0];bike=RU.makeCar(lv[0],lv[1],null,sk);scene.add(bike.g)}

/* ---------- state ---------- */
const game={on:false};let paused=false,b=null,run=null,gen=null,R=Math.random,steer=0,shake=0,camFar=false,camInit=false,runId=0;
const keys={G:false,B:false,L:false,R:false},touch={G:false,B:false,L:false,R:false};
const K=k=>keys[k]||touch[k];
const KM={KeyW:'G',ArrowUp:'G',KeyS:'B',ArrowDown:'B',KeyA:'L',ArrowLeft:'L',KeyD:'R',ArrowRight:'R'};
function releaseKeys(){for(const k in keys)keys[k]=false;for(const k in touch)touch[k]=false;document.querySelectorAll('#ftouch .on').forEach(x=>x.classList.remove('on'))}
function fb(txt,col){const f=$('ffb');f.textContent=txt;f.style.color=col;f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop')}
const panels=['fover','fpause'];const hidePanels=()=>{for(const id of panels)$(id).hidden=true};

/* ---------- spawning ---------- */
function blocked(x,s){if(s<70)return true;for(const r of ramps)if(Math.abs(x-r.x)<RW+3&&s>r.s-30&&s<r.s+RL+60)return true;return false}
function addTree(x,z,hit){trees.push({x,z,hit,s:0.8+R()*0.55,r:R()*TAU,c:new T.Color().setHSL(0.27+R()*0.07,0.35+R()*0.15,0.13+R()*0.08),nm:false})}
function spawn(){const s0=-b.z;let ch=false;
  while(gen.ramp<s0+420){addRamp((R()*2-1)*(PW-6),gen.ramp);gen.ramp+=170+R()*150}
  while(gen.s<s0+300){const s=gen.s,d=Math.min(1,s/3000);
    const n=1+(R()<0.2+0.5*d?1:0)+(R()<0.35*d?1:0);
    for(let k=0;k<n;k++){const x=(R()*2-1)*(PW-1.5);if(!blocked(x,s))addTree(x,-s,true)}
    for(const side of[-1,1])for(let j=0;j<3;j++)addTree(side*(PW+3+R()*50),-(s+R()*14),false);
    gen.s+=Math.max(8,15-7*d)+R()*8;ch=true}
  while(gen.pole<s0+300){for(const side of[-1,1])poles.push({x:side*(PW+0.6),z:-gen.pole});gen.pole+=12;ch=true}
  const back=b.z+40;
  if(trees.length&&trees.some(t=>t.z>back)){for(let i=trees.length-1;i>=0;i--)if(trees[i].z>back)trees.splice(i,1);ch=true}
  if(poles.length&&poles[0].z>back){while(poles.length&&poles[0].z>back)poles.shift();ch=true}
  for(let i=ramps.length-1;i>=0;i--){const r=ramps[i];if(-(r.s+RL)>back){scene.remove(r.m);ramps.splice(i,1)}}
  if(ch)dirty=true}

/* ---------- run ---------- */
function reset(){trees.length=0;poles.length=0;for(const r of ramps)scene.remove(r.m);ramps.length=0;clearParts();
  R=rng(Date.now()|0);gen={s:60,ramp:150,pole:0};
  b={x:0,z:0,h:DOWN,ch:DOWN,v:9,y:0,vy:0,air:false,pt:0,rot:0,vp:0,ru:undefined,crash:0,delta:0};
  run={t:0,flips:0,jumps:0,over:false};steer=0;shake=0;camInit=false;runId++;
  $('fheart').className='';spawn();refresh()}
function start(){RU.audioInit();enter();hidePanels();paused=false;releaseKeys();reset();$('fhud').hidden=false;fb('FREE RUN','#fff')}
function enter(){if(game.on)return;game.on=true;RU.enterStunt();makeBike()}
function exit(){game.on=false;paused=false;hidePanels();$('fhud').hidden=true;releaseKeys();RU.exitStunt()}
function pause(){if(paused||!b||run.over)return;paused=true;releaseKeys();$('fpause').hidden=false;const eng=RU.eng();if(eng)eng.gn.gain.value=0}
function resume(){if(!paused)return;paused=false;$('fpause').hidden=true}
function crash(label){if(b.crash>0||run.over)return;b.crash=1.4;run.over=true;$('fheart').className='lost';fb(label,'#ff3b30');shake=0.9;RU.beep(110,0.4,0.15,'sawtooth');
  const wy=gy(b.z)+b.y;for(let k=0;k<14;k++)puff(b.x+(Math.random()-.5)*2,wy+0.5,b.z+(Math.random()-.5)*2,0xb8a48c,1.4);
  const id=runId;setTimeout(()=>{if(id===runId&&game.on)gameOver()},1500)}
function gameOver(){const t=run.t,pb=t>sv.best,prev=sv.best;if(pb)sv.best=+t.toFixed(1);persist();
  const coins=Math.floor(t/20);if(coins)RU.addCoins(coins);
  $('fotitle').textContent=pb&&prev>0?'New best!':'Wiped out';$('fobig').textContent=fmtS(t);
  const L=$('folines');L.textContent='';const ln=(a,v)=>{const d=document.createElement('div');d.append(a);const bb=document.createElement('b');bb.textContent=v;d.append(bb);L.appendChild(d)};
  ln('Best ',fmtS(sv.best));ln('Distance ',Math.round(-b.z)+' m');ln('Jumps ',String(run.jumps));ln('Flips ',String(run.flips));
  if(coins){const d=document.createElement('div');d.style.color='#ffd75a';d.textContent='+'+coins+' garage coins';L.appendChild(d)}
  $('fhud').hidden=true;$('fover').hidden=false}

/* ---------- physics ---------- */
function rampU(){const s=-b.z;for(const r of ramps){const u=s-r.s;if(u>=0&&u<RL&&Math.abs(b.x-r.x)<RW+0.2)return u}return null}
function drive(dt){const st=(K('R')?1:0)-(K('L')?1:0);steer+=(st-steer)*Math.min(1,dt*6);
  const ctl=!b.air,vmax=26+Math.min(26,run.t*0.22),cruise=13+Math.min(10,run.t*0.08);
  if(ctl){if(b.v<cruise)b.v+=6*dt;else if(!K('G'))b.v-=2*dt;
    if(K('G'))b.v+=16*Math.max(0,1-b.v/vmax)*dt;
    if(K('B'))b.v=Math.max(4,b.v-26*dt)}
  const dmax=0.42/(1+Math.abs(b.v)/20);b.delta=steer*dmax;
  b.h+=b.v*Math.tan(b.delta)/WB*(b.air?0.3:1)*dt;const off=Math.max(-1.15,Math.min(1.15,wrapA(b.h-DOWN)));b.h=DOWN+off;
  b.x+=Math.cos(b.h)*b.v*dt;b.z+=Math.sin(b.h)*b.v*dt;
  if(Math.abs(b.x)>PW-0.8){b.x=Math.sign(b.x)*(PW-0.8);b.h=DOWN+off*0.5;b.v-=b.v*1.5*dt;shake=Math.max(shake,0.25)}}
function vert(dt){
  if(b.air){b.vy-=GRAV*dt;b.y+=b.vy*dt;
    if(!run.over){const fl=(K('G')?1:0)-(K('B')?1:0);if(fl){b.pt+=fl*5.8*dt;b.rot+=fl*5.8*dt}else{const tg=Math.round(b.pt/TAU)*TAU;b.pt+=(tg-b.pt)*Math.min(1,dt*2.2)}}
    if(b.y<=0){b.y=0;b.air=false;land()}return}
  const u=rampU();
  if(u!==null&&b.v>0){b.y=RH*u/RL;b.pt=-Math.atan(RH/RL);b.ru=u;return}
  if(b.ru!==undefined&&b.ru>RL*0.6&&b.v>8){b.air=true;b.vy=Math.min(15,b.v*0.36);b.y=RH;b.rot=0;run.jumps++}
  else{b.y=0;b.pt=0}
  b.ru=undefined}
function land(){const p=wrapA(b.pt||0),r=Math.abs(b.rot||0);
  if(Math.abs(p)>0.75){crash('CRASH!');return}
  b.pt=0;const n=Math.floor((r+0.6)/TAU);
  if(n>0){run.flips+=n;fb((n===2?'DOUBLE ':n>2?'TRIPLE ':'')+(b.rot>0?'FRONT FLIP':'BACKFLIP'),'#3dff8f');RU.beep(990,0.2,0.1,'triangle')}
  else if(Math.abs(p)<0.2)fb('CLEAN LANDING','#fff');
  const wy=gy(b.z);for(let k=0;k<6;k++)puff(b.x+(Math.random()-.5)*1.5,wy+0.3,b.z+(Math.random()-.5)*1.5,0xb8a48c,1)}
function hits(){for(const t of trees){if(!t.hit)continue;const dz=b.z-t.z;if(dz>3||dz<-3)continue;const dx=b.x-t.x,r=1.05*t.s;
  if(dx*dx+dz*dz<r*r&&b.y<4.5*t.s){crash('TREE!');return}
  if(!t.nm&&dz<-0.3&&Math.abs(dx)<r+1.4&&b.y<4){t.nm=true;fb('CLOSE CALL','#7fd8ff')}}}

/* ---------- input ---------- */
addEventListener('keydown',e=>{if(!game.on)return;if(document.activeElement&&document.activeElement.tagName==='INPUT')return;
  const k=KM[e.code];if(k){e.preventDefault();if(!paused&&!run.over)keys[k]=true;return}
  if(e.repeat)return;
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!$('fover').hidden)exit();else if(paused)resume();else pause();return}
  if(e.code==='KeyC'){camFar=!camFar;return}
  if(e.code==='Enter'&&!$('fover').hidden){e.preventDefault();start()}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)keys[k]=false});
addEventListener('blur',()=>releaseKeys());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.on)pause()});
document.querySelectorAll('#ftouch [data-k]').forEach(x=>{const k=x.dataset.k,on=e=>{e.preventDefault();if(paused||!run||run.over)return;touch[k]=true;x.classList.add('on')},off=()=>{touch[k]=false;x.classList.remove('on')};
  x.addEventListener('pointerdown',on);x.addEventListener('pointerup',off);x.addEventListener('pointercancel',off);x.addEventListener('pointerleave',off)});
$('fpb').onclick=e=>{e.currentTarget.blur();pause()};
$('fresume').onclick=resume;$('frestart').onclick=start;$('fquit').onclick=exit;$('fagain').onclick=start;$('fmenu').onclick=exit;

/* ---------- frame ---------- */
const camPos=new T.Vector3(),tmpV=new T.Vector3();
function frame(dt,now){
  const cv=renderer.domElement,asp=cv.clientWidth/Math.max(1,cv.clientHeight);if(Math.abs(camera.aspect-asp)>1e-3){camera.aspect=asp;camera.updateProjectionMatrix()}
  if(!b){renderer.render(scene,camera);return}
  const eng=RU.eng(),ac=RU.ac();
  if(!paused){
    if(!run.over){drive(dt);vert(dt);if(!run.over)hits();if(!run.over)run.t+=dt}
    else{b.v-=b.v*3*dt;b.x+=Math.cos(b.h)*b.v*dt;b.z+=Math.sin(b.h)*b.v*dt;if(b.air){b.vy-=GRAV*dt;b.y+=b.vy*dt;if(b.y<=0){b.y=0;b.air=false}}if(b.crash>0)b.crash-=dt}
    spawn();
    for(let k=parts.length-1;k>=0;k--){const p=parts[k];p.life-=dt*0.9;p.s.position.y+=dt*0.8;p.s.scale.setScalar(p.size*(1+(1-p.life)*2.5));p.s.material.opacity=Math.max(0,p.life*0.5);if(p.life<=0){scene.remove(p.s);p.s.material.dispose();parts.splice(k,1)}}
    if(!run.over&&!b.air&&b.v>14&&Math.random()<dt*14)puff(b.x-Math.cos(b.h)*1.5+(Math.random()-.5),gy(b.z)+0.3,b.z-Math.sin(b.h)*1.5,0xb8a48c,0.8);
    $('fsec').textContent=fmtS(run.t);$('finfo').textContent=Math.round(-b.z)+' m'+(sv.best?' · Best '+fmtS(sv.best):'');$('fspd').textContent=Math.round(b.v*2.23694);
    if(eng&&ac){const rp=Math.min(1,b.v/50),f=(4500+rp*8000)/60*2.1;eng.o1.frequency.setTargetAtTime(f,ac.currentTime,0.04);eng.o2.frequency.setTargetAtTime(f*0.5,ac.currentTime,0.04);eng.f.frequency.setTargetAtTime(600+rp*2400,ac.currentTime,0.05);
      eng.gn.gain.setTargetAtTime(RU.muted()||run.over?0:0.03+0.03*rp,ac.currentTime,0.06)}}
  else if(eng&&ac)eng.gn.gain.setTargetAtTime(0,ac.currentTime,0.05);
  if(dirty)refresh();
  /* ground follows in 50 m steps */
  const zc=Math.round(b.z/50)*50;floor.position.set(0,gy(zc),zc);piste.position.set(0,gy(zc),zc);
  /* bike */
  const m=bike,wy=gy(b.z)+b.y,hx=Math.cos(b.h),hz=Math.sin(b.h);
  m.g.position.set(b.x,wy,b.z);m.g.lookAt(b.x+hx,wy+SL*hz,b.z+hz);
  if(!paused){if(!b.air)for(const w of m.wheels)w.spin.rotation.x+=b.v*dt/w.r;
    const turn=(b.delta||0)*3;m.front[0].rotation.y=b.air?0:-turn*0.35;
    const lt=b.air?0:Math.max(-0.7,Math.min(0.7,turn*Math.min(1,Math.abs(b.v)/20)*1.6));m.lean.rotation.z+=(lt-m.lean.rotation.z)*Math.min(1,dt*6);
    b.vp+=wrapA(b.pt-b.vp)*Math.min(1,dt*14);m.body.rotation.x=b.vp;
    m.spin.rotation.y=run.over?Math.max(0,b.crash/1.4)*TAU*1.5:0}
  m.flame.visible=!!m.hot;
  /* camera: same chase view as the races */
  const cf=1-Math.exp(-dt*6);if(!paused)b.ch+=wrapA(b.h-b.ch)*cf;
  const fx=Math.cos(b.ch),fz=Math.sin(b.ch),cb=camFar?13:6.5,chh=camFar?6.5:2.5;
  const cz=b.z-fz*cb;tmpV.set(b.x-fx*cb,gy(cz)+b.y*0.85+chh,cz);
  if(!camInit){camPos.copy(tmpV);camInit=true}else camPos.lerp(tmpV,1-Math.exp(-dt*7));
  camera.position.copy(camPos);if(!paused)shake=Math.max(0,shake-dt*1.5);const sk=shake*0.25+Math.min(1,b.v/100)*0.03;camera.position.x+=(Math.random()-.5)*sk;camera.position.y+=(Math.random()-.5)*sk;
  const lz=b.z+fz*(camFar?6:3);camera.lookAt(b.x+fx*(camFar?6:3),gy(lz)+b.y+(camFar?0.4:1.3),lz);
  camera.fov+=((60+Math.min(1,b.v/60)*16)-camera.fov)*Math.min(1,dt*3);camera.updateProjectionMatrix();
  sun.target.position.set(b.x,wy,b.z);sun.position.set(b.x+SUN.x*120,wy+SUN.y*120,b.z+SUN.z*120);
  sky.position.copy(camera.position);
  renderer.render(scene,camera)}
window.FreeRun={get active(){return game.on},frame,start};
})();
