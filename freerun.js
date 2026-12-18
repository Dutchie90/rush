/* Rush Free Run: endless twisting downhill trail through a forest, with big drops across the whole trail.
   One heart: hit anything (or land a drop crooked) and the bike blows up. Score is how many seconds you last.
   Space bunny hops (hold to keep hopping) over logs and rocks. Flips are just for fun. */
(function(){
'use strict';
const RU=window.RUSH;if(!RU||!window.THREE)return;
const T=THREE,renderer=RU.renderer,$=id=>document.getElementById(id),TAU=Math.PI*2;
const BS=0.95,BK=BS/1.25,SL=0.2,HW=8,GRAV=22,WB=3.6,CAP=800,RCAP=200,LCAP=120,HOPV=9.5;
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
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
#fscorebox{position:absolute;left:max(16px,env(safe-area-inset-left,0px));bottom:max(18px,env(safe-area-inset-bottom,0px));background:var(--glass);border-radius:10px;padding:10px 16px;border-left:4px solid var(--green)}
#fsec{font:italic 900 48px/1.05 "Titillium Web",sans-serif;font-variant-numeric:tabular-nums}
#finfo{font-size:14px;color:var(--dim);font-variant-numeric:tabular-nums}
#fheart{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top,0px));transform:translateX(-50%);width:44px;height:44px;color:#ff2d55;filter:drop-shadow(0 2px 8px rgba(0,0,0,.6))}
#fheart svg{width:100%;height:100%;display:block}
#fheart.lost{color:rgba(255,255,255,.25);animation:fhit .5s ease-out}
@keyframes fhit{0%{transform:translateX(-50%) scale(1.7)}100%{transform:translateX(-50%) scale(.85)}}
#fspd{font:italic 900 52px/1 "Titillium Web",sans-serif;font-variant-numeric:tabular-nums}
#fhud .tr button{pointer-events:auto;min-height:32px;padding:4px 10px;font-size:13px;margin:6px 0 0 6px}
#ffb{position:absolute;left:50%;top:32%;transform:translate(-50%,-50%);font:italic 900 clamp(30px,6vw,56px)/1 "Titillium Web",sans-serif;text-shadow:0 4px 20px rgba(0,0,0,.6);opacity:0;white-space:nowrap}
#ffb.pop{animation:pop .9s ease-out}
#fhint{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-weight:700;font-size:14px;color:#fff;text-shadow:0 2px 6px #000;white-space:nowrap}
#ftouch{position:absolute;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:none;justify-content:space-between;pointer-events:none}
#ftouch div{display:flex;gap:10px}
#ftouch button{pointer-events:auto;width:clamp(58px,16vw,82px);height:clamp(58px,16vw,82px);border-radius:50%;background:rgba(20,22,26,.7);font:italic 900 14px "Titillium Web",sans-serif;touch-action:none}
#ftouch button.on{background:rgba(255,255,255,.35)}
#ftouch .hop{background:rgba(24,210,110,.55)}
#fobig{font:italic 900 64px/1 "Titillium Web",sans-serif;color:var(--green);margin:6px 0 10px;font-variant-numeric:tabular-nums}
#folines{color:var(--dim);font-size:15px;margin-bottom:14px}
#folines b{color:var(--ink)}
@media (hover:none),(max-width:700px){#ftouch{display:flex}#fhint{display:none}#fscorebox{bottom:calc(max(14px,env(safe-area-inset-bottom,0px)) + clamp(58px,16vw,82px) + 12px)}}
@media (max-width:700px){#fsec{font-size:34px}#fspd{font-size:38px}#fheart{width:36px;height:36px}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const html=`
<div id="fhud" hidden>
  <div id="fscorebox"><div id="fsec">0.0s</div><div id="finfo">0 m</div></div>
  <div id="fheart">${HEART}</div>
  <div class="tr"><div id="fspd">0</div><div class="unit">mph</div><button id="fcam">View (C)</button><button id="fpb">Pause (Esc)</button></div>
  <div id="ffb"></div>
  <div id="fhint">Auto throttle · S brake · A / D steer · SPACE bunny hop · In the air: W / S flip · C view · Esc pause</div>
  <div id="ftouch"><div><button data-k="L" aria-label="Steer left">◀</button><button data-k="R" aria-label="Steer right">▶</button></div><div><button data-k="B" aria-label="Brake, backflip in the air">BRAKE</button><button data-k="G" aria-label="Front flip in the air">FLIP</button><button data-k="H" class="hop" aria-label="Bunny hop">HOP</button></div></div>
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
const scene=new T.Scene(),FOG=0xbfd3d6;scene.fog=new T.Fog(FOG,50,260);
const camera=new T.PerspectiveCamera(60,1,0.1,2000);scene.add(camera);
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new T.Color(0x2f6db5)},hor:{value:new T.Color(FOG)}},
  vertexShader:'varying vec3 vW;void main(){vW=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vW;void main(){float h=max(normalize(vW).y,0.);gl_FragColor=vec4(mix(hor,top,pow(h,.5)),1.);}'});
const sky=new T.Mesh(new T.SphereGeometry(1500,32,16),skyMat);scene.add(sky);
scene.add(new T.HemisphereLight(0xe2f0ff,0x4a5a32,1.0),new T.AmbientLight(0xffffff,0.3));
const sun=new T.DirectionalLight(0xfff0dc,2.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:260});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;scene.add(sun,sun.target);
const SUN=new T.Vector3(-0.4,0.75,0.5).normalize();
/* explosion light lives in the scene from the start (adding lights later would recompile every material) */
const boomL=new T.PointLight(0xff8a30,0,40,2);scene.add(boomL);
const stdM=o=>new T.MeshStandardMaterial(o);

/* ---------- textures ---------- */
const ANI=renderer.capabilities.getMaxAnisotropy(),R0=rng(321);
function ctex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=ANI;t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const TILE=25;
const floorT=ctex(256,256,(g,w,h)=>{g.fillStyle='#3f6a2a';g.fillRect(0,0,w,h);const cs=['#355d22','#4a7a30','#2f521f','#5a7a34','#6b4a2a'];for(let i=0;i<9000;i++){g.fillStyle=cs[R0()*cs.length|0];g.fillRect(R0()*w,R0()*h,2,2+R0()*3)}});
const dirtT=ctex(256,512,(g,w,h)=>{g.fillStyle='#8a6038';g.fillRect(0,0,w,h);const cs=['#7a5230','#9a6e44','#a97b4f','#5e4026'];for(let i=0;i<20000;i++){g.fillStyle=cs[R0()*cs.length|0];g.fillRect(R0()*w,R0()*h,1+R0()*3,1+R0()*3)}
  for(const x of[.3,.5,.7]){g.fillStyle='rgba(60,38,20,.25)';g.fillRect(x*w-4,0,8,h)}g.fillStyle='rgba(240,230,210,.8)';g.fillRect(2,0,7,h);g.fillRect(w-9,0,7,h)});
const barkT=ctex(128,64,(g,w,h)=>{g.fillStyle='#5a3e26';g.fillRect(0,0,w,h);for(let i=0;i<300;i++){g.fillStyle=R0()<.5?'#3e2a18':'#6e4e32';g.fillRect(R0()*w,R0()*h,6+R0()*14,1+R0()*2)}});
const signT=ctex(256,128,(g,w,h)=>{g.fillStyle='#ffd200';g.fillRect(0,0,w,h);g.fillStyle='#111';for(let x=-h;x<w;x+=40){g.beginPath();g.moveTo(x,0);g.lineTo(x+20,0);g.lineTo(x+20+h*0.25,h*0.25);g.lineTo(x+h*0.25,h*0.25);g.fill()}
  g.fillRect(0,h-10,w,10);g.font='900 64px "Titillium Web",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('DROP ▼',w/2,h*0.6)});
const smokeT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();

/* ---------- the trail ----------
   s = -z is the distance down the hill. The centre line wanders left and right (more as you go).
   Ground height: steady slope, minus every drop already passed. Drops run straight across (constant z). */
let TP={a1:0,a2:0,p1:0,p2:0,P1:130,P2:55};
function cx(s){if(s<=0)return 0;const amp=Math.min(1,s/250)*(1+Math.min(0.7,s/6000));return amp*(TP.a1*Math.sin(s/TP.P1+TP.p1)+TP.a2*Math.sin(s/TP.P2+TP.p2)-TP.a1*Math.sin(TP.p1)-TP.a2*Math.sin(TP.p2))}
const cxd=s=>(cx(s+0.5)-cx(s-0.5)),nrm=s=>Math.hypot(cxd(s),1);
const trackAng=s=>Math.atan2(-1,cxd(s));
const drops=[];
function D(s){let t=0;for(const d of drops){if(d.s<=s)t+=d.h;else break}return t}
const gz=z=>z*SL-D(-z);
/* ground ribbons (forest floor and the dirt trail), rebuilt every 50 m with a step at each drop */
const floorM=stdM({map:floorT,roughness:1}),pisteM=stdM({map:dirtT,roughness:0.9,polygonOffset:true,polygonOffsetFactor:-2});
const floor=new T.Mesh(new T.BufferGeometry(),floorM),piste=new T.Mesh(new T.BufferGeometry(),pisteM);
for(const m of[floor,piste]){m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
let groundAt=null;
function ribbon(s0,step,half,yOff,worldUV){const ss=[];for(let s=s0-120;s<=s0+520;s+=step)ss.push(s);for(const d of drops)if(d.s>s0-120&&d.s<s0+520)ss.push(d.s-0.01,d.s);ss.sort((a,b)=>a-b);
  const pos=[],uv=[],idx=[];ss.forEach((s,i)=>{const c=cx(s),w=half*nrm(s),z=-s,y=-s*SL-D(s)+yOff;pos.push(c-w,y,z,c+w,y,z);
    if(worldUV)uv.push((c-w)/TILE,s/TILE,(c+w)/TILE,s/TILE);else uv.push(0,s/TILE,1,s/TILE);
    if(i)idx.push((i-1)*2,(i-1)*2+1,i*2,(i-1)*2+1,i*2+1,i*2)});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
function buildGround(s0){groundAt=s0;floor.geometry.dispose();floor.geometry=ribbon(s0,4,260,-0.02,true);piste.geometry.dispose();piste.geometry=ribbon(s0,2,HW+0.6,0.04,false)}

/* ---------- obstacles (instanced, rewritten when the set changes) ---------- */
const trunkG=new T.CylinderGeometry(0.22,0.34,3,6);trunkG.translate(0,1.5,0);
const c1G=new T.ConeGeometry(2.1,5.5,8);c1G.translate(0,4.6,0);
const c2G=new T.ConeGeometry(1.5,4.2,8);c2G.translate(0,7.4,0);
const leafM=stdM({color:0xffffff,roughness:0.95});
const imT=new T.InstancedMesh(trunkG,stdM({color:0x4a3524,roughness:1}),CAP),im1=new T.InstancedMesh(c1G,leafM,CAP),im2=new T.InstancedMesh(c2G,leafM,CAP);
const rockG=(()=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,R=rng(77),cache={};for(let i=0;i<p.count;i++){const k=p.getX(i).toFixed(3)+','+p.getY(i).toFixed(3)+','+p.getZ(i).toFixed(3),f=cache[k]||(cache[k]=0.8+R()*0.4);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*0.75+0.35,p.getZ(i)*f)}g.computeVertexNormals();return g})();
const imR=new T.InstancedMesh(rockG,stdM({color:0x8d8a84,roughness:0.95}),RCAP);
const logG=new T.CylinderGeometry(0.5,0.5,1,12);logG.rotateZ(Math.PI/2);logG.translate(0,0.5,0);
const imL=new T.InstancedMesh(logG,stdM({map:barkT,roughness:1}),LCAP);
{const w=new T.Color(0x2f5a22);for(let i=0;i<CAP;i++){im1.setColorAt(i,w);im2.setColorAt(i,w)}}
for(const im of[imT,im1,im2,imR,imL]){im.castShadow=true;im.receiveShadow=true;im.count=0;im.frustumCulled=false;scene.add(im)}
const obs=[];let dirty=true;
const M4=new T.Matrix4(),Q=new T.Quaternion(),EU=new T.Euler(),SC=new T.Vector3(),PS=new T.Vector3();
function refresh(){dirty=false;let nt=0,nr=0,nl=0;
  for(const o of obs){const y=gz(o.z);
    if(o.k==='tree'){if(nt>=CAP)continue;EU.set(0,o.r,0);Q.setFromEuler(EU);SC.setScalar(o.s);PS.set(o.x,y-0.15,o.z);M4.compose(PS,Q,SC);imT.setMatrixAt(nt,M4);im1.setMatrixAt(nt,M4);im2.setMatrixAt(nt,M4);im1.setColorAt(nt,o.c);im2.setColorAt(nt,o.c);nt++}
    else if(o.k==='rock'){if(nr>=RCAP)continue;EU.set(0,o.r,0);Q.setFromEuler(EU);SC.set(o.s*1.2,o.s,o.s*1.1);PS.set(o.x,y-0.2,o.z);M4.compose(PS,Q,SC);imR.setMatrixAt(nr++,M4)}
    else{if(nl>=LCAP)continue;EU.set(0,o.yaw,0);Q.setFromEuler(EU);SC.set(o.len,1,1);PS.set(o.x,y-0.1,o.z);M4.compose(PS,Q,SC);imL.setMatrixAt(nl++,M4)}}
  imT.count=im1.count=im2.count=nt;imR.count=nr;imL.count=nl;
  for(const im of[imT,im1,im2,imR,imL])im.instanceMatrix.needsUpdate=true;im1.instanceColor.needsUpdate=true;im2.instanceColor.needsUpdate=true}

/* ---------- drops: a yellow lip at the edge and warning signs before it ---------- */
const lipM=stdM({color:0xffd200,roughness:0.6}),lipG=new T.BoxGeometry(1,0.16,0.6),signM=stdM({map:signT,roughness:0.6,side:T.DoubleSide}),signG=new T.PlaneGeometry(3.2,1.6),postM=stdM({color:0x666a70,metalness:0.6,roughness:0.4}),postG=new T.CylinderGeometry(0.08,0.08,2.6,8);
function addDrop(s,h){const top=-s*SL-D(s-0.02),d={s,h,ms:[]};drops.push(d);
  const lip=new T.Mesh(lipG,lipM);lip.scale.x=2*(HW+0.6)*nrm(s);lip.position.set(cx(s),top+0.06,-s+0.3);lip.castShadow=true;scene.add(lip);d.ms.push(lip);
  const ss=s-30,c=cx(ss),w=(HW+1.6)*nrm(ss),y=-ss*SL-D(ss);
  for(const side of[-1,1]){const x=c+side*w;const p=new T.Mesh(postG,postM);p.position.set(x,y+1.3,-ss);scene.add(p);d.ms.push(p);
    const sg=new T.Mesh(signG,signM);sg.position.set(x,y+2.8,-ss);sg.castShadow=true;scene.add(sg);d.ms.push(sg)}
  return d}
function dropMeshes(d){for(const m of d.ms)scene.remove(m);d.ms.length=0}

/* ---------- particles, explosion, debris ---------- */
const parts=[];
function puff(x,y,z,col,size,o){const m=new T.SpriteMaterial({map:smokeT,color:col,transparent:true,depthWrite:false,opacity:0.6,blending:o&&o.add?T.AdditiveBlending:T.NormalBlending});const s=new T.Sprite(m);s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);
  parts.push(Object.assign({s,life:1,size,vx:0,vy:0.8,vz:0,fade:0.9,grow:2.5,op:0.5},o||{}))}
function clearParts(){for(const p of parts){scene.remove(p.s);p.s.material.dispose()}parts.length=0}
const debris=[],debG=new T.BoxGeometry(0.35,0.2,0.5);
function clearDebris(){for(const d of debris)scene.remove(d.m);debris.length=0}
function explode(x,y,z,vx,vz){const lk=RU.look?RU.look():{body:0xd7141a,acc:0xf2f2f2};
  boomL.position.set(x,y+1.2,z);boomL.intensity=8;
  for(let k=0;k<22;k++){const a=Math.random()*TAU,sp=2+Math.random()*7;puff(x,y+0.8,z,k<12?0xffc050:0xff4a10,1.2+Math.random()*1.4,{add:true,vx:Math.cos(a)*sp+vx*0.3,vy:2+Math.random()*6,vz:Math.sin(a)*sp+vz*0.3,fade:1.6+Math.random(),grow:3,op:0.95})}
  for(let k=0;k<12;k++)puff(x+(Math.random()-.5)*2,y+1,z+(Math.random()-.5)*2,0x2a2a2a,2+Math.random()*1.5,{vx:(Math.random()-.5)*2,vy:2+Math.random()*2.5,vz:(Math.random()-.5)*2,fade:0.45,grow:3.5,op:0.7});
  const mats=[stdM({color:lk.body,roughness:0.4}),stdM({color:lk.acc,roughness:0.5}),stdM({color:0x1a1b1e,roughness:0.6})];
  for(let k=0;k<14;k++){const m=new T.Mesh(debG,mats[k%3]);m.position.set(x,y+0.8,z);m.scale.setScalar(0.5+Math.random()*0.9);m.castShadow=true;scene.add(m);const a=Math.random()*TAU,sp=3+Math.random()*9;
    debris.push({m,vx:Math.cos(a)*sp+vx*0.4,vy:5+Math.random()*9,vz:Math.sin(a)*sp+vz*0.4,sx:(Math.random()-.5)*14,sy:(Math.random()-.5)*14,life:3.5})}
  RU.beep(55,0.9,0.22,'sawtooth');RU.beep(90,0.6,0.18,'square');setTimeout(()=>RU.beep(40,0.7,0.14,'sawtooth'),80)}

/* ---------- bike and a separate rider for the crash ---------- */
let bike=null,bikeKey='',fp=null,rider=null;
function makeBike(){const sk=RU.skin?RU.skin():null,key=String(sk);if(bike&&key===bikeKey)return;if(bike){scene.remove(bike.g);if(RU.disposeObj)RU.disposeObj(bike.g)}
  if(rider){scene.remove(rider);if(RU.disposeObj)RU.disposeObj(rider)}
  bikeKey=key;const lv=RU.LIVERY[0];bike=RU.makeCar(lv[0],lv[1],null,sk);bike.g.scale.setScalar(BS);scene.add(bike.g);rider=makeRider()}
function makeRider(){const lk=RU.look?RU.look():{jersey:0xd7141a,helmet:0xf2f2f2,pants:0x24262b},g=new T.Group(),jm=stdM({color:lk.jersey,roughness:0.7}),hm=stdM({color:lk.helmet,roughness:0.4}),pm=stdM({color:lk.pants,roughness:0.8}),dk=stdM({color:0x1a1b1e,roughness:0.6});
  const box=(w,h,d,m,x,y,z,rx=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;g.add(o);return o};
  for(const sx of[-1,1]){box(0.15,0.82,0.17,pm,sx*0.12,0.42,0);box(0.15,0.1,0.28,dk,sx*0.12,0.05,0.06);box(0.11,0.62,0.12,jm,sx*0.29,1.15,0.12,-0.5)}
  box(0.42,0.62,0.26,jm,0,1.12,0);const head=new T.Mesh(new T.SphereGeometry(0.19,14,10),hm);head.position.set(0,1.62,0.02);head.castShadow=true;g.add(head);box(0.24,0.08,0.06,dk,0,1.62,0.19);
  g.scale.setScalar(BS);g.visible=false;scene.add(g);return g}

/* ---------- state ---------- */
const game={on:false};let paused=false,b=null,rd={on:false},run=null,gen=null,R=Math.random,steer=0,shake=0,view=0,camInit=false,runId=0;
const keys={G:false,B:false,L:false,R:false,H:false},touch={G:false,B:false,L:false,R:false,H:false};
const K=k=>keys[k]||touch[k];
const KM={KeyW:'G',ArrowUp:'G',KeyS:'B',ArrowDown:'B',KeyA:'L',ArrowLeft:'L',KeyD:'R',ArrowRight:'R',Space:'H'};
function releaseKeys(){for(const k in keys)keys[k]=false;for(const k in touch)touch[k]=false;document.querySelectorAll('#ftouch .on').forEach(x=>x.classList.remove('on'))}
function fb(txt,col){const f=$('ffb');f.textContent=txt;f.style.color=col;f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop')}
const hidePanels=()=>{for(const id of['fover','fpause'])$(id).hidden=true};

/* ---------- spawning ---------- */
const lat=(x,z)=>(x-cx(-z))/nrm(-z); /* sideways offset from the trail centre */
const nearDrop=s=>drops.some(d=>s>d.s-18&&s<d.s+40);
const treeCol=()=>new T.Color().setHSL(0.27+R()*0.07,0.35+R()*0.15,0.13+R()*0.08);
function put(k,s,o,extra){obs.push(Object.assign({k,x:cx(s)+o*nrm(s),z:-s,o,r:R()*TAU,nm:false},extra))}
function spawn(){const s0=-b.z;let ch=false;
  while(gen.drop<s0+450){addDrop(gen.drop,4+R()*4+Math.min(6,gen.drop/1500));gen.drop+=230+R()*170;ch=true}
  /* obstacle rows; each row leaves a gap that wanders slowly so there is always a way through */
  while(gen.s<s0+300){const s=gen.s,d=Math.min(1,s/2200);
    gen.gap=Math.max(-(HW-2.6),Math.min(HW-2.6,gen.gap+(R()-0.5)*5));
    if(s>90&&!nearDrop(s)){const n=1+(R()<0.3+0.55*d?1:0)+(R()<0.1+0.55*d?1:0)+(R()<0.35*d?1:0);
      for(let k=0;k<n;k++){const t=R();
        if(t<0.22+0.1*d){const len=3+R()*3.5,o=(R()*2-1)*(HW-len/2-0.3);if(Math.abs(o-gen.gap)<len/2+2.6)continue;put('log',s,o,{len,yaw:-Math.atan2(cxd(s),1)})}
        else{const o=(R()*2-1)*(HW-0.9);if(Math.abs(o-gen.gap)<2.8)continue;
          if(t<0.6)put('tree',s,o,{s:0.75+R()*0.45,c:treeCol(),hit:true});else put('rock',s,o,{s:0.7+R()*0.6})}}}
    gen.s+=Math.max(5,18-12*d)+R()*6;ch=true}
  /* tree walls along both edges, open forest beyond */
  while(gen.edge<s0+300){const s=gen.edge;for(const side of[-1,1]){put('tree',s+R()*2,side*(HW+1.4+R()*1.8),{s:0.8+R()*0.5,c:treeCol(),hit:true,edge:true});
      if(R()<0.6)put('tree',s+R()*3,side*(HW+5+R()*55),{s:0.8+R()*0.6,c:treeCol(),hit:false})}
    gen.edge+=3.2+R()*1.4;ch=true}
  const back=b.z+40;
  if(obs.some(o=>o.z>back)){for(let i=obs.length-1;i>=0;i--)if(obs[i].z>back)obs.splice(i,1);ch=true}
  for(const d of drops)if(d.ms.length&&-d.s>back)dropMeshes(d);
  if(ch)dirty=true}

/* ---------- run ---------- */
function reset(){obs.length=0;for(const d of drops)dropMeshes(d);drops.length=0;clearParts();clearDebris();boomL.intensity=0;
  R=rng(Date.now()|0);TP={a1:34+R()*14,a2:12+R()*7,p1:R()*TAU,p2:R()*TAU,P1:110+R()*40,P2:42+R()*16};
  gen={s:40,drop:260,edge:-40,gap:0};groundAt=null;
  b={x:0,z:0,h:trackAng(0),ch:trackAng(0),v:20,y:0,vy:0,air:false,pt:0,rot:0,vp:0,lastD:0,delta:0,dropAir:false,dead:false};
  rd={on:false};if(rider)rider.visible=false;
  run={t:0,flips:0,drops:0,hops:0,close:0,over:false,top:0};steer=0;shake=0;camInit=false;runId++;
  $('fheart').className='';spawn();refresh()}
function start(){RU.audioInit();enter();hidePanels();paused=false;releaseKeys();reset();$('fhud').hidden=false;fb('GO!','#3dff8f')}
function enter(){if(game.on)return;game.on=true;RU.enterStunt();makeBike();fp=RU.fpSetup?RU.fpSetup():null}
function exit(){game.on=false;paused=false;hidePanels();$('fhud').hidden=true;releaseKeys();if(fp)fp.r.visible=false;RU.exitStunt()}
function pause(){if(paused||!b||run.over)return;paused=true;releaseKeys();$('fpause').hidden=false;const eng=RU.eng();if(eng)eng.gn.gain.value=0}
function resume(){if(!paused)return;paused=false;$('fpause').hidden=true}
/* crash: the bike blows up and the rider is thrown forward onto his face */
function crash(label){if(run.over)return;run.over=true;b.dead=true;$('fheart').className='lost';fb(label,'#ff3b30');shake=1.2;
  const wy=gz(b.z)+b.y,hx=Math.cos(b.h),hz=Math.sin(b.h),v=Math.max(6,b.v);
  explode(b.x,wy,b.z,hx*v,hz*v);
  rd={on:true,x:b.x+hx*0.4,y:wy+0.9*BK,z:b.z+hz*0.4,vx:hx*v*0.5,vy:4.5+Math.min(4,v*0.06),vz:hz*v*0.5,yaw:Math.atan2(hx,hz),rx:0,ground:false,thud:false};
  if(rider){rider.visible=true;rider.position.set(rd.x,rd.y,rd.z)}
  b.v=0;const id=runId;setTimeout(()=>{if(id===runId&&game.on)gameOver()},2600)}
function gameOver(){const t=run.t,pb=t>sv.best,prev=sv.best;if(pb)sv.best=+t.toFixed(1);persist();
  const coins=Math.floor(t/20);if(coins)RU.addCoins(coins);
  $('fotitle').textContent=pb&&prev>0?'New best!':'Wiped out';$('fobig').textContent=fmtS(t);
  const L=$('folines');L.textContent='';const ln=(a,v)=>{const d=document.createElement('div');d.append(a);const bb=document.createElement('b');bb.textContent=v;d.append(bb);L.appendChild(d)};
  ln('Best ',fmtS(sv.best));ln('Distance ',Math.round(-b.z)+' m');ln('Top speed ',Math.round(run.top*1.12)+' mph');ln('Drops ',String(run.drops));ln('Bunny hops ',String(run.hops));ln('Flips ',String(run.flips));ln('Close calls ',String(run.close));
  if(coins){const d=document.createElement('div');d.style.color='#ffd75a';d.textContent='+'+coins+' garage coins';L.appendChild(d)}
  $('fhud').hidden=true;$('fover').hidden=false}

/* ---------- physics ---------- */
function drive(dt){const st=(K('R')?1:0)-(K('L')?1:0);steer+=(st-steer)*Math.min(1,dt*5.5);
  /* throttle is automatic: the bike keeps pulling toward a top speed that rises the longer you last; S brakes */
  const ctl=!b.air,vmax=34+Math.min(32,run.t*0.35);
  if(ctl){if(K('B'))b.v=Math.max(10,b.v-30*dt);else if(b.v<vmax)b.v+=22*Math.max(0.15,1-b.v/vmax)*dt;else b.v-=4*dt}
  run.top=Math.max(run.top,b.v);
  const dmax=0.38/(1+Math.abs(b.v)/24);b.delta=steer*dmax;
  b.h+=b.v*Math.tan(b.delta)/WB*(b.air?0.3:1)*dt;const ta=trackAng(-b.z),off=Math.max(-1.2,Math.min(1.2,wrapA(b.h-ta)));b.h=ta+off;
  b.x+=Math.cos(b.h)*b.v*dt;b.z+=Math.sin(b.h)*b.v*dt;
  if(Math.abs(lat(b.x,b.z))>HW+4.5)crash('OFF TRACK')}
function vert(dt){
  /* riding over a drop: keep our height, so the ground falls away and we fly */
  const Dn=D(-b.z);if(Dn!==b.lastD){b.y+=Dn-b.lastD;b.lastD=Dn;if(b.y>0.05&&!b.dropAir){if(!b.air){b.vy=0.8;b.rot=0}b.air=true;b.dropAir=true;run.drops++;fb('DROP!','#ffd200')}}
  if(b.air){b.vy-=GRAV*dt;b.y+=b.vy*dt;
    const fl=(K('G')?1:0)-(K('B')?1:0);if(fl){b.pt+=fl*5.8*dt;b.rot+=fl*5.8*dt}else{const tg=Math.round(b.pt/TAU)*TAU;b.pt+=(tg-b.pt)*Math.min(1,dt*2.2)}
    if(b.y<=0){const big=b.dropAir;b.y=0;b.air=false;b.dropAir=false;land(big)}return}
  b.y=0;b.pt=0;
  /* bunny hop: press (or hold) space; no charge-up */
  if(K('H')){b.air=true;b.vy=HOPV;b.y=0.01;b.rot=0;run.hops++;RU.beep(520,0.06,0.05,'triangle')}}
function land(big){const p=wrapA(b.pt||0),r=Math.abs(b.rot||0);
  if(Math.abs(p)>0.75){crash('CRASH!');return}
  b.pt=0;const n=Math.floor((r+0.6)/TAU);
  if(n>0){run.flips+=n;fb((n===2?'DOUBLE ':n>2?'TRIPLE ':'')+(b.rot>0?'FRONT FLIP':'BACKFLIP'),'#3dff8f');RU.beep(990,0.2,0.1,'triangle')}
  else if(big&&Math.abs(p)<0.2)fb('CLEAN LANDING','#fff');
  if(big)shake=Math.max(shake,0.5);
  const wy=gz(b.z);for(let k=0;k<(big?10:3);k++)puff(b.x+(Math.random()-.5)*1.5,wy+0.3,b.z+(Math.random()-.5)*1.5,0xb8a48c,big?1.3:0.8)}
function hits(){for(const o of obs){if(o.k==='tree'&&!o.hit)continue;const dz=b.z-o.z,reach=o.k==='log'?o.len/2+1:3;if(dz>reach||dz<-reach)continue;const dx=b.x-o.x;
  if(o.k==='log'){/* distance to the log's centre line */const ax=Math.cos(o.yaw),az=-Math.sin(o.yaw),t=Math.max(-o.len/2,Math.min(o.len/2,dx*ax+dz*az)),ex=dx-ax*t,ez=dz-az*t;
    if(ex*ex+ez*ez<0.85*0.85&&b.y<1.1){crash('LOG!');return}
    if(!o.nm&&dz<-0.9&&Math.abs(dx*ax+dz*az)<o.len/2+1.6&&b.y<2.4){o.nm=true;closeCall()}continue}
  const r=o.k==='rock'?1.05*o.s:0.95*o.s;
  if(dx*dx+dz*dz<r*r&&b.y<(o.k==='rock'?1.2*o.s:4.5*o.s)){crash(o.k==='rock'?'ROCK!':'TREE!');return}
  if(!o.edge&&!o.nm&&dz<-0.3&&Math.abs(dx)<r+1.3&&b.y<2.4){o.nm=true;closeCall()}}}
function closeCall(){run.close++;fb('CLOSE CALL','#7fd8ff')}
function updRider(dt){if(!rd.on||!rider)return;rd.vy-=GRAV*dt;rd.x+=rd.vx*dt;rd.y+=rd.vy*dt;rd.z+=rd.vz*dt;const g0=gz(rd.z)+0.15;
  if(rd.y<=g0){rd.y=g0;if(!rd.thud&&rd.vy<-2){rd.thud=true;shake=Math.max(shake,0.4);RU.beep(70,0.25,0.14,'square');for(let k=0;k<8;k++)puff(rd.x+(Math.random()-.5)*1.5,g0+0.2,rd.z+(Math.random()-.5)*1.5,0xb8a48c,1.1)}
    rd.vy=0;rd.ground=true;const f=Math.exp(-dt*3.5);rd.vx*=f;rd.vz*=f}
  /* tip forward through the air and land face first, lying along the slope */
  const tgt=Math.PI/2-Math.atan(SL);rd.rx+=(tgt-rd.rx)*Math.min(1,dt*(rd.ground?14:2.6));
  rider.position.set(rd.x,rd.y,rd.z);rider.rotation.set(rd.rx,rd.yaw,0,'YXZ')}

/* ---------- input ---------- */
function cycleView(){view=(view+1)%3}
addEventListener('keydown',e=>{if(!game.on)return;if(document.activeElement&&document.activeElement.tagName==='INPUT')return;
  const k=KM[e.code];if(k){e.preventDefault();if(!paused&&!run.over)keys[k]=true;return}
  if(e.repeat)return;
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!$('fover').hidden)exit();else if(paused)resume();else pause();return}
  if(e.code==='KeyC'){cycleView();return}
  if(e.code==='Enter'&&!$('fover').hidden){e.preventDefault();start()}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)keys[k]=false});
addEventListener('blur',()=>releaseKeys());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.on)pause()});
document.querySelectorAll('#ftouch [data-k]').forEach(x=>{const k=x.dataset.k,on=e=>{e.preventDefault();if(paused||!run||run.over)return;touch[k]=true;x.classList.add('on')},off=()=>{touch[k]=false;x.classList.remove('on')};
  x.addEventListener('pointerdown',on);x.addEventListener('pointerup',off);x.addEventListener('pointercancel',off);x.addEventListener('pointerleave',off)});
$('fpb').onclick=e=>{e.currentTarget.blur();pause()};
$('fcam').onclick=e=>{e.currentTarget.blur();cycleView()};
$('fresume').onclick=resume;$('frestart').onclick=start;$('fquit').onclick=exit;$('fagain').onclick=start;$('fmenu').onclick=exit;

/* ---------- frame ---------- */
const camPos=new T.Vector3(),tmpV=new T.Vector3();
function frame(dt,now){
  const cv=renderer.domElement,asp=cv.clientWidth/Math.max(1,cv.clientHeight);if(Math.abs(camera.aspect-asp)>1e-3){camera.aspect=asp;camera.updateProjectionMatrix()}
  if(!b){renderer.render(scene,camera);return}
  const eng=RU.eng(),ac=RU.ac();
  if(!paused){
    if(!run.over){drive(dt);if(!run.over)vert(dt);if(!run.over)hits();if(!run.over)run.t+=dt}
    updRider(dt);
    spawn();
    for(let k=parts.length-1;k>=0;k--){const p=parts[k];p.life-=dt*p.fade;if(p.add)p.vy-=3*dt;p.s.position.x+=p.vx*dt;p.s.position.y+=p.vy*dt;p.s.position.z+=p.vz*dt;const dr=Math.exp(-dt*2);p.vx*=dr;p.vz*=dr;
      p.s.scale.setScalar(p.size*(1+(1-p.life)*p.grow));p.s.material.opacity=Math.max(0,p.life*p.op);if(p.life<=0){scene.remove(p.s);p.s.material.dispose();parts.splice(k,1)}}
    for(let k=debris.length-1;k>=0;k--){const d=debris[k];d.life-=dt;d.vy-=GRAV*dt;const m=d.m;m.position.x+=d.vx*dt;m.position.y+=d.vy*dt;m.position.z+=d.vz*dt;m.rotation.x+=d.sx*dt;m.rotation.y+=d.sy*dt;
      const g0=gz(m.position.z)+0.1;if(m.position.y<g0){m.position.y=g0;d.vy=Math.abs(d.vy)*0.3;d.vx*=0.6;d.vz*=0.6;d.sx*=0.6;d.sy*=0.6}
      if(d.life<=0){scene.remove(m);debris.splice(k,1)}}
    boomL.intensity=Math.max(0,boomL.intensity-dt*9);
    if(!run.over&&!b.air&&Math.random()<dt*18)puff(b.x-Math.cos(b.h)*1.5+(Math.random()-.5),gz(b.z)+0.3,b.z-Math.sin(b.h)*1.5,0xb8a48c,0.8);
    if(run.over&&debris.length&&Math.random()<dt*10)puff(b.x+(Math.random()-.5),gz(b.z)+0.6,b.z+(Math.random()-.5),0x333333,1.6,{vy:2,fade:0.5,op:0.5});
    $('fsec').textContent=fmtS(run.t);$('finfo').textContent=Math.round(-b.z)+' m'+(sv.best?' · Best '+fmtS(sv.best):'');$('fspd').textContent=Math.round(b.v*1.12);
    if(eng&&ac){const rp=Math.min(1,b.v/66),f=(4500+rp*8000)/60*2.1;eng.o1.frequency.setTargetAtTime(f,ac.currentTime,0.04);eng.o2.frequency.setTargetAtTime(f*0.5,ac.currentTime,0.04);eng.f.frequency.setTargetAtTime(600+rp*2400,ac.currentTime,0.05);
      eng.gn.gain.setTargetAtTime(RU.muted()||run.over?0:0.03+0.03*rp,ac.currentTime,0.06)}}
  else if(eng&&ac)eng.gn.gain.setTargetAtTime(0,ac.currentTime,0.05);
  if(dirty)refresh();
  /* ground follows in 50 m steps */
  const sc=Math.round(-b.z/50)*50;if(groundAt!==sc)buildGround(sc);
  /* bike */
  const m=bike,wy=gz(b.z)+b.y,hx=Math.cos(b.h),hz=Math.sin(b.h);
  m.g.position.set(b.x,wy,b.z);m.g.lookAt(b.x+hx,wy+SL*hz,b.z+hz);
  if(!paused){if(!b.air)for(const w of m.wheels)w.spin.rotation.x+=b.v*dt/(w.r*BK);
    const turn=(b.delta||0)*3;m.front[0].rotation.y=b.air?0:Math.max(-0.18,Math.min(0.18,-turn*0.7));
    const lt=b.air?0:Math.max(-0.7,Math.min(0.7,turn*Math.min(1,Math.abs(b.v)/20)*1.6));m.lean.rotation.z+=(lt-m.lean.rotation.z)*Math.min(1,dt*6);
    b.vp+=wrapA(b.pt-b.vp)*Math.min(1,dt*14);m.body.rotation.x=b.vp;m.spin.rotation.y=0}
  m.flame.visible=!!m.hot;
  /* camera: 0 chase (like the races), 1 first person, 2 far. After a crash it follows the rider. */
  if(!paused)b.ch+=wrapA(b.h-b.ch)*(1-Math.exp(-dt*6));
  const fx=Math.cos(b.ch),fz=Math.sin(b.ch),isFP=view===1&&!!fp&&!run.over;
  const hfp=m.g.userData.fp;m.g.visible=(!isFP||!!hfp)&&!b.dead;if(hfp)hfp.set(isFP);if(fp){fp.r.visible=isFP&&!hfp;if(isFP&&fp.r.parent!==camera)camera.add(fp.r)}
  if(!paused)shake=Math.max(0,shake-dt*1.5);const sk=shake*0.25+Math.min(1,b.v/100)*0.04;
  if(isFP){const a=-(b.vp||0),ca=Math.cos(a),sa=Math.sin(a),up=(0.78*ca+0.3*sa)*BK,fw=(0.3*ca-0.78*sa)*BK;
    camera.position.set(b.x+fx*fw,wy+BK+up,b.z+fz*fw);if(hfp){m.g.updateMatrixWorld(true);hfp.eye(camera.position)}camera.rotation.set(a+Math.atan(SL*fz)-(hfp?0.3:0),Math.atan2(-fx,-fz),-m.lean.rotation.z*0.6,'YXZ');
    camera.position.x+=(Math.random()-.5)*sk*0.5;camera.position.y+=(Math.random()-.5)*sk*0.5;camInit=false;
    fp.r.scale.setScalar(Math.min(1,camera.aspect/1.3));const want=-steer*(b.air?0.35:1)*(0.22+0.38/(1+Math.abs(b.v)/22));fp.cur+=(want-fp.cur)*Math.min(1,dt*14);fp.setSteer(fp.cur,-fp.cur*0.15);
    fp.bars.position.y=-0.36+(b.air?0:Math.sin(now*0.03)*0.005*Math.min(1,b.v/30))}
  else{const far=view===2||run.over,cb=far?11:5.8,chh=far?5.5:2.2;
    const px=rd.on?rd.x:b.x,pz=rd.on?rd.z:b.z,rel=rd.on?rd.y-gz(rd.z):b.y,lvl=D(-pz);
    const cz=pz-fz*cb;tmpV.set(px-fx*cb,cz*SL-lvl+rel*0.85+chh,cz);
    if(!camInit){camPos.copy(tmpV);camInit=true}else camPos.lerp(tmpV,1-Math.exp(-dt*(run.over?3:7)));
    camera.position.copy(camPos);camera.position.x+=(Math.random()-.5)*sk;camera.position.y+=(Math.random()-.5)*sk;
    const lz=pz+fz*(far?4:3);camera.lookAt(px+fx*(far?4:3),lz*SL-lvl+rel+(far?0.3:1.1),lz)}
  camera.fov+=(Math.max(62+Math.min(1,b.v/60)*20,isFP&&m.g.userData.fp?Math.min(95,2*Math.atan(0.9/camera.aspect)*57.3):0)-camera.fov)*Math.min(1,dt*3);camera.updateProjectionMatrix();
  sun.target.position.set(b.x,wy,b.z);sun.position.set(b.x+SUN.x*120,wy+SUN.y*120,b.z+SUN.z*120);
  sky.position.copy(camera.position);
  renderer.render(scene,camera)}
window.FreeRun={get active(){return game.on},frame,start};
})();
