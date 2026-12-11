// Optional H guidance joins existing route data; no new route, collision, quest, or storage.
const profiles={
 'site-0':{route:'trail-0',label:'North Trail to Hearthward'},
 'site-2':{route:'trail-2',label:'Southeast trail to Hearthward'}
};
export function createOpeningReturn(routes){
 const tracks=new Map();
 for(const [id,spec] of Object.entries(profiles)){
  const p=routes.find(x=>x.id===spec.route)?.points;
  if(!p||p.length<2)continue;
  const points=p.map(([x,,z])=>[x,z]),travel=[0];
  for(let i=1;i<points.length;i++)travel[i]=travel[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  tracks.set(id,{...spec,points,travel});
 }
 let picked=null,atHome=false;
 function observe(player,requested){
  if(!picked||!Number.isFinite(player?.x)||!Number.isFinite(player?.z))return;
  if(Math.hypot(player.x,player.z)<5.2)atHome=true;
  if(atHome&&!requested)picked=null;
 }
 function read(player){
  const track=tracks.get(picked);if(!track||!Number.isFinite(player?.x)||!Number.isFinite(player?.z))return null;
  if(atHome)return {status:'arrived',next:null,station:{role:track.label},remaining:0,routeId:track.route};
  const {points,travel}=track;
  let bestD=Infinity,s=0,closest=points[0];
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],sq=dx*dx+dz*dz;
   if(sq<1e-10)continue;
   const t=Math.max(0,Math.min(1,((player.x-a[0])*dx+(player.z-a[1])*dz)/sq)),x=a[0]+t*dx,z=a[1]+t*dz,d=Math.hypot(player.x-x,player.z-z);
   if(d<bestD){bestD=d;s=travel[i-1]+t*Math.sqrt(sq);closest=[x,z];}
  }
  if(!Number.isFinite(bestD)||bestD>12)return null;
  const rejoin=bestD>3.2,target=Math.max(0,s-4.3);
  let pos=closest;
  if(!rejoin){
   let i=1;while(i<travel.length-1&&travel[i]<target)i++;
   const a=points[i-1],b=points[i],t=(target-travel[i-1])/(travel[i]-travel[i-1]||1);
   pos=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  }
  return {status:rejoin?'rejoin':'follow',next:{x:pos[0],z:pos[1],role:track.label},station:{role:track.label},remaining:Math.max(1,Math.round(s+bestD)),routeId:track.route};
 }
 return {claim(id){picked=tracks.has(id)?id:null;atHome=false;},observe,read,state:()=>({picked,atHome})};
}
