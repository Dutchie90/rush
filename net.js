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
  let timer=null,dead=false;
  const list=()=>Object.keys(pres).map(id=>({peer:id,kind:'viewer',presence:pres[id],sameTab:id===me}));
  const flush=()=>{timer=null;if(dead)return;const peers=list();for(const cb of peerCbs){try{cb({peers})}catch(e){}}
    if(isHost){const msg={t:'peers',p:pres};for(const c of conns.values())if(c.open)try{c.send(msg)}catch(e){}}};
  const schedule=()=>{if(!timer&&!dead)timer=setTimeout(flush,40)};
  const fireEv=(ev,data,from)=>{for(const cb of(evCbs[ev]||[])){try{cb({data,from})}catch(e){}}};
  const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  if(isHost){
    peer.on('connection',c=>{
      c.on('open',()=>{conns.set(c.peer,c);if(!pres[c.peer])pres[c.peer]={};schedule()});
      c.on('data',m=>{if(!isObj(m))return;
        if(m.t==='pres'&&isObj(m.p)){pres[c.peer]=Object.assign(pres[c.peer]||{},m.p);schedule()}
        else if(m.t==='emit'&&typeof m.ev==='string'){for(const[id,cc]of conns)if(id!==c.peer&&cc.open)try{cc.send({t:'emit',ev:m.ev,data:m.data,from:c.peer})}catch(e){}fireEv(m.ev,m.data,c.peer)}});
      const gone=()=>{if(!conns.has(c.peer))return;conns.delete(c.peer);delete pres[c.peer];schedule()};
      c.on('close',gone);c.on('error',gone)});
  }else{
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
    leave(){dead=true;if(timer)clearTimeout(timer);try{peer.destroy()}catch(e){}}}}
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
