import {VERSION,MIN,MAX,cleanCode,inviteId,randomCode,authority,modes} from './authority.mjs';
const $=q=>document.getElementById(q),wire=(type,fields={})=>({v:VERSION,type,...fields});
const paths={frost:'../frost-march.html',sea:'../sea/'},labels={frost:'Frost March',sea:'World Serpent'};
const id=crypto.randomUUID(), frame=$('world'), held=new Set();
const keys={w:1,arrowup:1,s:2,arrowdown:2,a:4,arrowleft:4,d:8,arrowright:8,shift:16};
let peer=null, server=null, role=null, roomCode=null, core=null, channels=new Map(), pending=new Set(), setup=null, 
 latest=null, lastSnapshot=0, outgoing=0, started=0, packet=0, generation=0, handshake=null, session=0;
const set=t=>$('status').textContent=t, live=t=>$('live').textContent=t;
const safeSend=(conn,data)=>{if(conn?.open&&(conn.bufferSize??0)<6)try{conn.send(data);return true}catch{}return false};
const publish=data=>{for(const c of channels.values())safeSend(c,data)};
const view=()=>frame.contentWindow?.rojMatch;
const mask=()=>[...held].reduce((m,k)=>m|k,0);
function bind(w){w.addEventListener('keydown',e=>{const k=keys[e.key.toLowerCase()];if(k&&setup){e.preventDefault();held.add(k)}},true);
 w.addEventListener('keyup',e=>{const k=keys[e.key.toLowerCase()];if(k)held.delete(k)},true);
 w.addEventListener('blur',()=>held.clear());}
bind(window);
function roster(s){
 if(!s||!Array.isArray(s.members)||s.members.length>MAX)return;
 const isHost=role==='host', my=s.members.find(x=>x.id===id);
 $('entry').hidden=true;$('room').hidden=false;$('code').textContent=roomCode;
 $('choose').hidden=!isHost;$('start').hidden=!isHost;$('ready').hidden=isHost;
 $('ready').textContent=my?.ready?'Not ready':'Ready';$('ready').dataset.ready=String(!!my?.ready);
 $('start').disabled=s.phase!=='lobby'||s.members.length<MIN||s.members.some(m=>!m.ready);
 $('roster').replaceChildren(...s.members.map(m=>{const li=document.createElement('li');li.textContent=String(m.name)+' · '+(m.ready?'Ready':'Not ready');return li;}));
 set(s.members.length<2?'Share the code. At least two players are needed.':'Waiting for everyone to ready up.');
}
function relay(){const state=core.status();roster(state);publish(wire('room',{state}));}
function disconnect(msg='You left the room.'){
 session++;clearTimeout(handshake);held.clear();setup=null;latest=null;packet=0;started=0;role=null;core=null;roomCode=null;
 const old=peer;peer=null;server=null;for(const c of channels.values())c.close();channels.clear();pending.clear();
 if(old&&!old.destroyed)old.destroy();frame.removeAttribute('src');$('running').hidden=true;$('entry').hidden=false;$('room').hidden=true;
 $('host').disabled=$('join').disabled=false;set(msg);
}
function launch(s,g){
 if(!modes.includes(s?.mode)||!Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff)return;
 setup=s;generation=g;latest=null;packet=0;outgoing=0;started=performance.now();lastSnapshot=0;held.clear();
 const u=new URL(paths[s.mode],location.href);u.searchParams.set('match','1');u.searchParams.set('seed',String(s.seed));
 frame.src=u.href;$('running').hidden=false;live(labels[s.mode]+' · Loading · Room '+roomCode);
}
frame.addEventListener('load',()=>{
 if(!setup)return;
 const a=view();if(!a){live('Scenario failed to load. Leave and try again.');return}
 a.start(role);bind(frame.contentWindow);frame.contentWindow.focus();
 if(role==='guest'&&latest)a.apply(latest);
 live(labels[setup.mode]+' · Room '+roomCode+' · WASD · '+(role==='host'?'Hosting':'Synced to host'));
});
function incoming(c,token){
 if(token!==session||role!=='host'){c.close();return}
 if(pending.size>=MAX*2||core.status().phase!=='lobby'||channels.size>=MAX-1){c.on('open',()=>{safeSend(c,wire('reject',{reason:'Room is full or already running.'}));setTimeout(()=>c.close(),120)});return}
 pending.add(c);
 const id=c.peer,timer=setTimeout(()=>{if(!channels.has(id))c.close();pending.delete(c)},12000);
 const gone=()=>{clearTimeout(timer);pending.delete(c);if(token!==session||channels.get(id)!==c)return;channels.delete(id);core.drop(id);if(core.status().phase==='lobby')relay()};
 c.on('data',m=>{
  if(token!==session||m?.v!==VERSION)return;
  if(!channels.has(id)){
   if(m.type!=='hello'||typeof m.name!=='string'||m.name.length>96||!core.add(id,m.name)){
    safeSend(c,wire('reject',{reason:'Room is full, already running, or incompatible.'}));setTimeout(()=>c.close(),120);return;
   }
   channels.set(id,c);pending.delete(c);clearTimeout(timer);relay();return;
  }
  if(channels.get(id)!==c)return;
  if(m.type==='ready'){if(core.ready(id,m.ready))relay()}
  if(m.type==='input'&&m.run===generation)core.input(id,m,performance.now());
 });
 c.on('close',gone);c.on('error',gone);
}
const locationOptions=new URLSearchParams(location.search);
let peerOptions=globalThis.ROJ_PEER_OPTIONS;
if(!peerOptions&&locationOptions.get('local')==='1'&&['127.0.0.1','localhost'].includes(location.hostname)){
 try{const response=await fetch('./local-config',{cache:'no-store'});if(!response.ok)throw Error('local configuration unavailable');peerOptions=await response.json();}
 catch{disconnect('Start the local match server before hosting or joining.');$('host').disabled=$('join').disabled=true;throw Error('Local match fixture is not running.');}
}
function newPeer(pid,token){
 if(typeof window.Peer!=='function'){disconnect('PeerJS failed to load. Reload to try again.');return null;}
 const p=new window.Peer(pid,peerOptions||{});
 p.on('error',e=>{if(token===session)disconnect(e.type==='unavailable-id'?'That room code was taken. Host again for a new one.':'Connection failed: '+(e.type||'peer unavailable')+'.');});return p;
}
function boot(which){
 const candidate=which==='host'?randomCode():cleanCode($('join-code').value.trim());
 if(!candidate){set('Enter the six digits shown in the host’s room.');return;}
 role=which;roomCode=candidate;const token=++session;
 $('host').disabled=$('join').disabled=true;set(which==='host'?'Opening a PeerJS room…':'Connecting to room '+roomCode+'…');
 peer=newPeer(which==='host'?inviteId(candidate):id,token);if(!peer)return;
 handshake=setTimeout(()=>{if(token===session)disconnect('Could not reach the room. Check the code and try again.');},15000);
 peer.on('disconnected',()=>{if(token===session&&!setup)disconnect('Signalling disconnected. Try again.');});
 if(which==='host'){
  core=authority();peer.on('connection',c=>incoming(c,token));peer.on('open',()=>{if(token!==session)return;clearTimeout(handshake);relay();});return;
 }
 peer.on('connection',c=>c.close());
 peer.on('open',()=>{
  if(token!==session)return;
  server=peer.connect(inviteId(candidate),{reliable:true,serialization:'json'});
  server.on('open',()=>safeSend(server,wire('hello',{name:$('name').value.trim().slice(0,24)})));
  server.on('close',()=>{if(token===session)disconnect('Host closed the room. The match was stopped.');});
  server.on('error',()=>{if(token===session)disconnect('The host connection failed.');});
  server.on('data',m=>{
   if(token!==session||m?.v!==VERSION)return;
   if(m.type==='reject'){disconnect(String(m.reason||'Room unavailable.'));return}
   if(m.type==='room'&&!setup){clearTimeout(handshake);roster(m.state);return;}
   if(m.type==='start'&&!setup&&Number.isSafeInteger(m.run)&&m.run>0){launch(m.setup,m.run);return}
   if(m.type==='snapshot'&&setup&&m.run===generation&&Number.isSafeInteger(m.seq)&&m.seq>packet&&m.state&&typeof m.state==='object'){
    packet=m.seq;latest=m.state;lastSnapshot=performance.now();view()?.apply(latest);
   }
  });
 });
}
$('host').onclick=()=>boot('host');$('join').onclick=()=>boot('guest');
$('join-code').onkeydown=e=>{if(e.key==='Enter'&&!$('join').disabled)boot('guest')};
$('ready').onclick=()=>safeSend(server,wire('ready',{ready:$('ready').dataset.ready!=='true'}));
$('start').onclick=()=>{const s=core?.start($('mode').value);if(!s)return;const g=++generation;launch(s,g);publish(wire('start',{setup:s,run:g}))};
$('leave').onclick=$('stop').onclick=()=>disconnect();
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);set('Copied room code '+roomCode+'.')}catch{set('Share this code: '+roomCode+'.');}};
setInterval(()=>{
 if(!setup)return;
 const now=performance.now();
 if(role==='host'){
  core.input('host',{seq:++outgoing,mask:mask()},now);
  const a=view();if(!a)return;a.setInput(core.control(now));
  if(now-lastSnapshot>=90){const state=a.read();if(state&&typeof state==='object'){lastSnapshot=now;publish(wire('snapshot',{run:generation,seq:++packet,state}));}}
 }else if(role==='guest'){
  safeSend(server,wire('input',{run:generation,seq:++outgoing,mask:mask()}));
  if(now-(lastSnapshot||started)>2400)live('Waiting for the host. World paused.');
  else if(packet)live(labels[setup.mode]+' · Room '+roomCode+' · Synced to host');
 }
},40);
if(new URLSearchParams(location.search).get('review')==='1')window.rojRoomReview=()=>({role,roomCode,setup,packet,state:role==='host'?view()?.read():latest});
