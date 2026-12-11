export const VERSION=1, MIN=2, MAX=32, TIMEOUT=450;
export const modes=['frost','sea'];
export const actions=['forward','back','left','right','sprint'];
export const cleanCode=x=>typeof x==='string'&&/^\d{6}$/.test(x)?x:null;
export const inviteId=x=>'roj-matches-v1-'+cleanCode(x);
export function randomCode(){return String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)}
export function selectMode(mode='random',roll=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
 const seed=roll()>>>0; return {mode:modes.includes(mode)?mode:modes[seed%2],seed};
}
export function authority(){
 const members=new Map([['host',{id:'host',name:'Host',ready:true,seq:-1,at:-Infinity,mask:0}]]);
 let phase='lobby', setup=null;
 const status=()=>({phase,setup,members:[...members.values()].map(({id,name,ready})=>({id,name,ready}))});
 return {
  status,
  add(id,name){if(phase!=='lobby'||members.size>=MAX||members.has(id)||typeof id!=='string'||id.length>120)return false;
   members.set(id,{id,name:String(name??'Player').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,24)||'Player',ready:false,seq:-1,mask:0,at:-Infinity});return true},
  drop(id){if(id!=='host')members.delete(id)},
  ready(id,r){if(phase==='lobby'&&typeof r==='boolean'&&members.has(id)&&id!=='host'){members.get(id).ready=r;return true}return false},
  start(mode,roll){if(phase!=='lobby'||members.size<MIN||[...members.values()].some(x=>!x.ready))return null;
   setup=selectMode(mode,roll);phase='running';return setup},
  reset(){phase='lobby';setup=null;for(const m of members.values()){m.mask=0;m.seq=-1;m.at=-Infinity;m.ready=m.id==='host'}},
  input(id,p,now){const m=members.get(id);if(phase!=='running'||!m||!Number.isSafeInteger(p?.seq)||p.seq<=m.seq||
    !Number.isInteger(p.mask)||p.mask<0||p.mask>31||!Number.isFinite(now)||now-m.at<10)return false;
    m.seq=p.seq;m.mask=p.mask;m.at=now;return true},
  control(now){
   const tally=actions.map(()=>0);
   for(const m of members.values())if(now-m.at<=TIMEOUT)for(let k=0;k<actions.length;k++)tally[k]+=Number(Boolean(m.mask&(1<<k)));
   return {forward:tally[0]>tally[1],back:tally[1]>tally[0],left:tally[2]>tally[3],right:tally[3]>tally[2],sprint:!!tally[4]};
  }
 };
}
