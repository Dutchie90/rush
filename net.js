/* Online lobbies for the GitHub Pages build, over WebRTC with PeerJS.
   The host's browser is the hub: guests connect to it by join code, it keeps everyone's
   presence and relays it (and 'hit' events) to the others. Same interface the game
   already uses: join() -> {onPeers, on, presence, emit, leave}. */
(function(){
'use strict';
if(!window.Peer)return;
const PFX='rush-gp-v1-';
function makeNr(peer,isHost,hostConn){
  const me=peer.id,pres={},peerCbs=new Set(),evCbs={},conns=new Map(),mine={};pres[me]=mine;
  let timer=null,dead=false,hb=null;const seen=new Map();
  const drop=id=>{const had=conns.has(id)||id in pres;conns.delete(id);seen.delete(id);if(id!==me)delete pres[id];if(had)schedule()};
  const list=()=>Object.keys(pres).map(id=>({peer:id,kind:'viewer',presence:pres[id],sameTab:id===me}));
  const flush=()=>{timer=null;if(dead)return;const peers=list();for(const cb of peerCbs){try{cb({peers})}catch(e){}}
    if(isHost){const msg={t:'peers',p:pres};for(const c of conns.values())if(c.open)try{c.send(msg)}catch(e){}}};
  const schedule=()=>{if(!timer&&!dead)timer=setTimeout(flush,40)};
  const fireEv=(ev,data,from)=>{for(const cb of(evCbs[ev]||[])){try{cb({data,from})}catch(e){}}};
  const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  if(isHost){
    peer.on('connection',c=>{
      c.on('open',()=>{const old=conns.get(c.peer);if(old&&old!==c)try{old.close()}catch(e){}conns.set(c.peer,c);if(!pres[c.peer])pres[c.peer]={};schedule()});
      c.on('data',m=>{if(!isObj(m))return;if(m.t==='hb'||seen.has(c.peer))seen.set(c.peer,Date.now());if(m.t==='hb')return;
        if(m.t==='pres'&&isObj(m.p)){pres[c.peer]=Object.assign(pres[c.peer]||{},m.p);dedupe(c.peer);schedule()}
        else if(m.t==='emit'&&typeof m.ev==='string'){for(const[id,cc]of conns)if(id!==c.peer&&cc.open)try{cc.send({t:'emit',ev:m.ev,data:m.data,from:c.peer})}catch(e){}fireEv(m.ev,m.data,c.peer)}});
      const gone=()=>{if(conns.get(c.peer)!==c)return;drop(c.peer)};
      c.on('close',gone);c.on('error',gone)});
    /* the same player (same tab) joining twice, e.g. a double tap on Join or a reload: keep only the newest */
    /* also: a player who comes back from a new tab (new id) while their old connection is still hanging around
       with the same name and has gone quiet */
    const dedupe=id=>{const p=pres[id];if(!p)return;const cid=typeof p.cid==='string'&&p.cid?p.cid:null,nm=typeof p.nm==='string'?p.nm:null,now=Date.now();
      for(const k of Object.keys(pres)){if(k===id||k===me||!pres[k])continue;const q=pres[k],cq=conns.get(k),quiet=seen.has(k)?now-seen.get(k)>6000:!(cq&&cq.open);
        if((cid&&q.cid===cid)||(nm&&q.nm===nm&&quiet)){const cc=conns.get(k);drop(k);if(cc)try{cc.close()}catch(e){}}}};
    /* guests whose tab vanished without a clean close (only guests that send heartbeats, so older builds are never kicked) */
    hb=setInterval(()=>{const now=Date.now();for(const c of conns.values())if(c.open)try{c.send({t:'hb'})}catch(e){}
      for(const[k,t]of seen)if(now-t>12000){const cc=conns.get(k);drop(k);if(cc)try{cc.close()}catch(e){}}},3000);
  }else{
    const beat=()=>{if(hostConn.open)try{hostConn.send({t:'hb'})}catch(e){}};beat();hb=setInterval(beat,3000);
    hostConn.on('data',m=>{if(!isObj(m))return;
      if(m.t==='peers'&&isObj(m.p)){for(const k of Object.keys(pres))if(k!==me)delete pres[k];for(const k of Object.keys(m.p))if(k!==me&&isObj(m.p[k]))pres[k]=m.p[k];schedule()}
      else if(m.t==='emit'&&typeof m.ev==='string')fireEv(m.ev,m.data,m.from)});
    const lost=()=>{for(const k of Object.keys(pres))if(k!==me)delete pres[k];schedule()};
    hostConn.on('close',lost);hostConn.on('error',lost);
  }
  return{
    onPeers(cb){peerCbs.add(cb);schedule();return()=>peerCbs.delete(cb)},
    on(ev,cb){(evCbs[ev]=evCbs[ev]||new Set()).add(cb);return()=>evCbs[ev].delete(cb)},
    presence(p){if(isObj(p))Object.assign(mine,p);if(isHost)schedule();else if(hostConn.open)try{hostConn.send({t:'pres',p})}catch(e){}return Promise.resolve()},
    emit(ev,data){const msg={t:'emit',ev,data,from:me};if(isHost){for(const c of conns.values())if(c.open)try{c.send(msg)}catch(e){}}else if(hostConn.open)try{hostConn.send(msg)}catch(e){}return Promise.resolve()},
    leave(){dead=true;if(timer)clearTimeout(timer);if(hb)clearInterval(hb);try{peer.destroy()}catch(e){}}}}
window.PeerRoom={
  join(name,host){return new Promise((res,rej)=>{
    const fail=code=>{clearTimeout(to);try{peer.destroy()}catch(e){}rej({code})};
    const to=setTimeout(()=>fail(host?'could not reach the lobby server':'no lobby with that code'),12000);
    const peer=host?new Peer(PFX+name):new Peer();
    peer.on('error',e=>{const t=e&&e.type;
      if(t==='unavailable-id')fail('that code is taken, make a new lobby');else if(t==='peer-unavailable')fail('no lobby with that code');
      else if(t==='network'||t==='server-error'||t==='socket-error'||t==='browser-incompatible')fail(t==='browser-incompatible'?'this browser cannot do online play':'network problem')});
    peer.on('open',()=>{
      if(host){clearTimeout(to);res(makeNr(peer,true,null));return}
      const c=peer.connect(PFX+name,{reliable:true,serialization:'json'});
      c.on('open',()=>{clearTimeout(to);res(makeNr(peer,false,c))})})})}};
})();
