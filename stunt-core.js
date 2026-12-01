/* Rush stunt mode: 2D bike physics + 50 generated stages. No DOM here so it can be tested in node. */
(function(root){
'use strict';
const G=14,WR=0.5,WB=1.8,WI=0.5*WR*WR,OMAX=50,ENG=70,BRK=90,MU=1.1,REST=0.05;
const LEAN_AIR=13,LEAN_GND=24,SPINMAX=7.5,SPIN_GND=2.4,HEAD_F=0.15,HEAD_U=1.45,HEAD_R=0.32,TAU=Math.PI*2;
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const THEMES=['meadow','desert','alpine','forest','canyon','dusk'];
const NAMES=['First Gear','Roller Lane','Tabletop','Hop Skip','Low Rider','Gravel Pit','Ridge Run','The Gap','First Loop','Dust Devil',
 'Step Ladder','Quarry','Ravine','Double Up','Cliffside','Backbone','Switchback','Loop de Loop','Goat Trail','Long Drop',
 'Rattlesnake','Washboard','Big Air','Timberline','Red Rocks','Rockslide','Canyon Jump','Spiral','Twin Peaks','Freefall',
 'Gauntlet','Avalanche','High Wire','Breakneck','Dead Mans Drop','Tornado','Thunder Road','Widowmaker','Summit','Vertigo',
 'Moonshot','Hellfire','Last Light','Night Shift','Overdrive','Kamikaze','Apex','Redline','Point Break','The Final Rush'];

/* ---------- stage generator ---------- */
function genStage(n){
  const R=rng(9001+n*131),d=n/49;
  const lines=[],cps=[],loops=[],props=[];
  let P=[],x=-24,y=0,loopId=0,minY=0,maxY=0;
  const add=(px,py,lp=-1,th=0)=>{P.push({x:px,y:py,lp,th});x=px;y=py;minY=Math.min(minY,py);maxY=Math.max(maxY,py)};
  const flat=L=>add(x+L,y);
  const curve=(L,f,steps)=>{const x0=x,y0=y;for(let i=1;i<=steps;i++){const t=i/steps;add(x0+L*t,y0+f(t))}};
  const slope=(L,dh)=>curve(L,t=>dh*(1-Math.cos(Math.PI*t))/2,Math.max(6,Math.round(L/2.5)));
  const hill=(L,h)=>curve(L,t=>h*(1-Math.cos(TAU*t))/2,Math.max(10,Math.round(L/1.5)));
  const kicker=(h,ang)=>{const Lr=2*h/Math.tan(ang);curve(Lr,t=>h*t*t,10)};
  const gap=(gx,gy)=>{lines.push(P);P=[];add(gx,gy-30);add(gx+0.01,gy)};
  const cp=()=>{flat(16);cps.push({x:x-8,y})};
  const rnd=(a,b)=>a+R()*(b-a);

  add(-24,0);flat(34);
  const pieces=[
    {w:1,min:0,f(){const k=2+(R()*3|0),a=rnd(0.5,0.9+d*0.8);for(let i=0;i<k;i++)hill(rnd(5,8),a)}},                     // rollers
    {w:1,min:0,f(){const h=rnd(2,4+d*4);hill(Math.max(rnd(18,30),h*6),h)}},                                                                      // big hill
    {w:1.2,min:0,f(){flat(18);const h=rnd(1.2,2.2);kicker(h,rnd(0.35,0.5));flat(rnd(5,8+d*6));slope(10,-h)}},          // tabletop
    {w:0.8,min:0,f(){const dh=rnd(4,8+d*8)*(y>-25?-1:1);slope(Math.abs(dh)*rnd(2.6,3.4),dh)}},                          // long slope
    {w:0.8,min:0.05,f(){const k=2+(R()*2|0);for(let i=0;i<k;i++){flat(rnd(3,4));slope(2.6,rnd(0.7,1.1))}}},             // steps up
    {w:1.4,min:0.12,f(){flat(24);const h=rnd(1.4,2.4),a=rnd(0.42,0.52);kicker(h,a);const g=rnd(3,4+d*6),ly=y-rnd(0.3,0.8);gap(x+g,ly);slope(12,-rnd(2.5,4));flat(6)}}, // gap jump
    {w:0.9,min:0.15,f(){const k=3+(R()*3|0);for(let i=0;i<k;i++){flat(rnd(3,4.5));add(x+0.02,y-rnd(0.7,1.1))}flat(4)}},  // stairs down
    {w:1.6,min:0.02,f(){flat(36);const id=loopId++,Rl=rnd(3.8,4.4),sh=2.6,x0=x,y0=y,N=48;loops.push({id,x0,y0,R:Rl,sh});
      for(let i=1;i<=N;i++){const th=i/N*TAU;add(x0+Rl*Math.sin(th)+th/TAU*sh,y0+Rl*(1-Math.cos(th)),i===N?-1:id,th)}flat(12)}}, // loop
    {w:0.8,min:0.3,f(){flat(10);const h=rnd(1.5,2.5);kicker(h,0.45);const drop=rnd(5,9+d*6);const g=rnd(2,5);gap(x+g,y-drop);slope(14,-rnd(3,5));flat(8)}}, // cliff drop
    {w:0.8,min:0.35,f(){const dn=rnd(8,12);slope(dn*2.6,-dn);flat(3);const up=dn*rnd(0.6,0.8);slope(up*2.2,up);kicker(1.4,0.5);const g=rnd(4,7);gap(x+g,y-1.5);slope(12,-3);flat(6)}}, // valley launch
    {w:0.7,min:0.45,f(){flat(22);for(let k=0;k<2;k++){const h=rnd(1.3,1.9);kicker(h,0.46);const g=rnd(3,5+d*3);gap(x+g,y-0.6);slope(10,-2.4);flat(k?14:24)}}}, // double gap
    {w:0.6,min:0.55,f(){flat(36);for(let k=0;k<2;k++){const id=loopId++,Rl=4,sh=2.6,x0=x,y0=y,N=48;loops.push({id,x0,y0,R:Rl,sh});
      for(let i=1;i<=N;i++){const th=i/N*TAU;add(x0+Rl*Math.sin(th)+th/TAU*sh,y0+Rl*(1-Math.cos(th)),i===N?-1:id,th)}flat(k?12:22)}}}, // double loop
  ];
  const np=9+Math.round(d*15);let last=-1;
  for(let i=0;i<np;i++){
    const ok=pieces.map((p,k)=>p.min<=d+1e-9&&k!==last?p.w*(p.min>0&&d-p.min<0.1?1.6:1):0);
    if(y>18)ok[1]=ok[4]=0;if(y<-30)ok[3]=ok[6]=ok[8]=ok[9]=0;
    let t=R()*ok.reduce((a,b)=>a+b,0),k=0;for(;k<ok.length;k++){t-=ok[k];if(t<=0&&ok[k]>0)break}
    if(k>=ok.length)k=0;if(n>=1&&i===Math.floor(np/2)&&!loops.length)k=7;last=k;props.push({k,x});pieces[k].f();
    if(i%3===2&&i<np-1)cp()}
  flat(30);const finish=x-16;flat(60);lines.push(P);
  return{n,name:NAMES[n],theme:THEMES[Math.floor(n/50*THEMES.length*1.0)%THEMES.length],lines,cps,loops,finish,deathY:minY-14,minY,maxY,props}}

/* ---------- collision structure ---------- */
function buildWorld(st){
  const segs=[];let x0=1e9,x1=-1e9;
  for(const L of st.lines)for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1],dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;if(l2<1e-8)continue;const l=Math.sqrt(l2);
    const lp=(b.lp>=0&&(a.lp===b.lp||a.lp<0))?b.lp:-1,th=b.th;
    const s={ax:a.x,ay:a.y,dx,dy,l2,nx:-dy/l,ny:dx/l,lp,cls:lp<0?0:th<=Math.PI/2+0.01?1:th>3*Math.PI/2?2:(th>0.6*Math.PI&&th<1.4*Math.PI?3:4),stamp:0};
    segs.push(s);x0=Math.min(x0,a.x,b.x);x1=Math.max(x1,a.x,b.x)}
  const CS=2,cells=[],nC=Math.ceil((x1-x0)/CS)+2;for(let i=0;i<nC;i++)cells.push([]);
  for(const s of segs){const a=Math.floor((Math.min(s.ax,s.ax+s.dx)-x0)/CS),b=Math.floor((Math.max(s.ax,s.ax+s.dx)-x0)/CS);for(let c=a;c<=b;c++)cells[c].push(s)}
  return{st,segs,cells,x0,CS,nC,stamp:0}}
function near(W,x,r,out){out.length=0;W.stamp++;const a=Math.max(0,Math.floor((x-r-W.x0)/W.CS)),b=Math.min(W.nC-1,Math.floor((x+r-W.x0)/W.CS));
  for(let c=a;c<=b;c++)for(const s of W.cells[c]){if(s.stamp===W.stamp)continue;s.stamp=W.stamp;out.push(s)}return out}
function allowed(b,s){if(s.lp<0)return true;const stg=b.loops[s.lp]||0;if(s.cls===1)return stg<2;if(s.cls===2)return stg===2;return true}
function groundY(W,x){let best=-1e9;const tmp=[];near(W,x,0.5,tmp);for(const s of tmp){if(s.lp>=0)continue;const xa=s.ax,xb=s.ax+s.dx;if(Math.abs(s.dx)<1e-6||x<Math.min(xa,xb)||x>Math.max(xa,xb))continue;const y=s.ay+s.dy*(x-xa)/s.dx;if(y>best)best=y}return best>-1e8?best:0}

/* ---------- bike ---------- */
function newBike(W,x){const yr=groundY(W,x-WB/2),yf=groundY(W,x+WB/2),yc=Math.max(yr,yf)+WR+0.05;
  const b={w:[{x:x-WB/2,y:yc,vx:0,vy:0,o:0,ang:0},{x:x+WB/2,y:yc,vx:0,vy:0,o:0,ang:0}],loops:{},crashed:false,ct:0,airT:0,rot:0,lastAng:0,touch:[0,0],pend:0,pendT:0,ev:[],gasT:0,brT:0,slip:0};
  for(const l of W.st.loops)if(l.x0<x)b.loops[l.id]=2;return b}
const tmpS=[];
function collide(W,b,w,i,h){near(W,w.x,WR+0.3,tmpS);let hit=0;
  for(const s of tmpS){if(!allowed(b,s))continue;
    let t=((w.x-s.ax)*s.dx+(w.y-s.ay)*s.dy)/s.l2;t=t<0?0:t>1?1:t;const qx=s.ax+s.dx*t,qy=s.ay+s.dy*t,ex=w.x-qx,ey=w.y-qy,dist=Math.hypot(ex,ey);
    if(dist>=WR||dist<1e-7)continue;if((w.x-s.ax)*s.nx+(w.y-s.ay)*s.ny<-0.05)continue;
    const nx=ex/dist,ny=ey/dist,pen=WR-dist;w.x+=nx*pen;w.y+=ny*pen;
    const vn=w.vx*nx+w.vy*ny;let jn=0;if(vn<0){jn=-vn*(1+REST);w.vx+=nx*jn;w.vy+=ny*jn;if(-vn>b.impact)b.impact=-vn}
    const tx=ny,ty=-nx,slip=w.vx*tx+w.vy*ty+w.o*WR;let k=slip/(1+WR*WR/WI);const lim=MU*jn;if(k>lim)k=lim;else if(k<-lim)k=-lim;
    w.vx-=tx*k;w.vy-=ty*k;w.o-=WR*k/WI;if(i===0)b.slip=Math.max(b.slip,Math.abs(slip-k*(1+WR*WR/WI)));
    if(s.lp>=0&&s.cls===3)b.loops[s.lp]=2;else if(s.lp>=0&&!b.loops[s.lp])b.loops[s.lp]=1;hit=1}
  return hit}
function rod(b){const[R,F]=b.w,dx=F.x-R.x,dy=F.y-R.y,l=Math.hypot(dx,dy)||1,nx=dx/l,ny=dy/l,e=(l-WB)/2;
  R.x+=nx*e;R.y+=ny*e;F.x-=nx*e;F.y-=ny*e;const rv=(F.vx-R.vx)*nx+(F.vy-R.vy)*ny;R.vx+=nx*rv/2;R.vy+=ny*rv/2;F.vx-=nx*rv/2;F.vy-=ny*rv/2}
function headPos(b){const[R,F]=b.w,dx=F.x-R.x,dy=F.y-R.y,l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l;return{x:(R.x+F.x)/2+ax*HEAD_F-ay*HEAD_U,y:(R.y+F.y)/2+ay*HEAD_F+ax*HEAD_U}}
function headHit(W,b){const p=headPos(b);near(W,p.x,1,tmpS);for(const s of tmpS){if(!allowed(b,s))continue;let t=((p.x-s.ax)*s.dx+(p.y-s.ay)*s.dy)/s.l2;t=t<0?0:t>1?1:t;
  const ex=p.x-s.ax-s.dx*t,ey=p.y-s.ay-s.dy*t;if(ex*ex+ey*ey<HEAD_R*HEAD_R&&(p.x-s.ax)*s.nx+(p.y-s.ay)*s.ny>-0.3)return true}return false}
const angOf=b=>Math.atan2(b.w[1].y-b.w[0].y,b.w[1].x-b.w[0].x);

/* one fixed substep. inp={gas,brake,lean} lean +1 = back (nose up), -1 = forward */
function step(W,b,inp,h){
  const[R,F]=b.w;b.impact=0;
  for(const w of b.w){w.vy-=G*h;const k=1-0.025*h;w.vx*=k;w.vy*=k;w.o*=1-0.2*h}
  const dx=F.x-R.x,dy=F.y-R.y,l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l,px=-ay,py=ax,air=b.airT>0.08;
  if(!b.crashed){
    if(inp.gas){b.gasT+=h;if(R.o>-OMAX)R.o=Math.max(-OMAX,R.o-ENG*h);if(b.touch[0]&&!b.touch[1]&&false){}}else b.gasT=0;
    if(inp.brake){b.brT+=h;const sp=(R.vx+F.vx)/2*ax+(R.vy+F.vy)/2*ay;
      if(sp<1.5&&b.brT>0.25&&b.touch[0]&&b.touch[1]){if(R.o<14)R.o=Math.min(14,R.o+40*h)}
      else for(const w of b.w){const dd=Math.min(Math.abs(w.o),BRK*h);w.o-=Math.sign(w.o)*dd}}else b.brT=0;
    if(inp.lean){const wc=((F.vx-R.vx)*px+(F.vy-R.vy)*py)/WB;if(inp.lean*wc<(air?SPINMAX:SPIN_GND)){const a=(air?LEAN_AIR:LEAN_GND)*inp.lean*h;F.vx+=px*a;F.vy+=py*a;R.vx-=px*a;R.vy-=py*a}}
    else if(air){const wc=((F.vx-R.vx)*px+(F.vy-R.vy)*py)/WB,damp=Math.min(Math.abs(wc),3.5*h)*Math.sign(wc)*WB/2;F.vx-=px*damp;F.vy-=py*damp;R.vx+=px*damp;R.vy+=py*damp}
  }
  for(const w of b.w){w.x+=w.vx*h;w.y+=w.vy*h;w.ang+=w.o*h}
  let t0=0,t1=0;for(let it=0;it<2;it++){rod(b);t0|=collide(W,b,R,0,h);t1|=collide(W,b,F,1,h)}rod(b);
  b.touch[0]=t0;b.touch[1]=t1;
  const ang=angOf(b),da=wrapA(ang-b.lastAng);b.lastAng=ang;
  if(t0||t1){if(b.airT>0.3&&!b.crashed){b.pend=b.rot;b.pendT=0.35}b.airT=0;b.rot=0}else{b.airT+=h;if(b.airT>0.08)b.rot+=da}
  const wh=!b.crashed&&b.airT===0&&(t0!==t1);b.wheelT=wh?(b.wheelT||0)+h:0;b.wheelDir=wh?(t0?1:-1):0;
  if(b.pendT>0){b.pendT-=h;if(b.pendT<=0&&!b.crashed){const n=Math.floor((Math.abs(b.pend)+0.8)/TAU);if(n>0)b.ev.push({t:'flip',n,dir:Math.sign(b.pend)})}}
  if(!b.crashed&&(headHit(W,b)||R.y<W.st.deathY||F.y<W.st.deathY)){b.crashed=true;b.ct=0;b.pendT=0;b.ev.push({t:'crash'})}
  if(b.crashed)b.ct+=h;
  if(!b.crashed&&Math.min(R.x,F.x)>W.st.finish&&!b.done){b.done=true;b.ev.push({t:'finish'})}
}
const SUB=1/600;
const API={G,WR,WB,HEAD_F,HEAD_U,TAU,SUB,NAMES,THEMES,rng,wrapA,genStage,buildWorld,newBike,step,angOf,headPos,groundY,allowed};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.StuntCore=API;
})(typeof window!=='undefined'?window:globalThis);
