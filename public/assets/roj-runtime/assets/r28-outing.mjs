export const ID='roj-first-outing-ivar-1';
export function createOuting(storage){
 let phase='idle';
 try{const v=storage.getItem(ID);if(v==='outbound'||v==='complete')phase=v;}catch{}
 const save=v=>{phase=v;try{storage.setItem(ID,v);}catch{}};
 return {
  bind(guide,relic){if(phase==='idle'&&guide==='ivar'&&relic==='hearthseal')save('outbound');},
  speak(guide,claimed){if(guide==='ivar'&&phase==='outbound'&&claimed){save('complete');return true;}return false;},
  read(claimed){return phase==='outbound'&&claimed?'return':phase;}
 };
}
export function returnAlong(points,player,ivar){
 if(!points?.length||!ivar)return null;
 let best=0,d=Infinity;
 for(let i=0;i<points.length;i++){
  const next=Math.hypot(points[i][0]-player.x,points[i][2]-player.z);
  if(next<d){d=next;best=i;}
 }
 if(best<5||Math.hypot(player.x,player.z)<5.4)return {x:ivar.x,z:ivar.z,role:'Ivar’s forge'};
 if(d>3.2)return {x:points[best][0],z:points[best][2],role:'east trail'};
 const prev=points[Math.max(0,best-5)];
 return {x:prev[0],z:prev[2],role:'east trail'};
}
