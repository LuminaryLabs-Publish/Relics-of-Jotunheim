// Read-only interpretation of the real R9 road and existing authored waypoints.
const snap=(x,s)=>Math.round(x/s)*s;
const point=(role,x,z)=>Object.freeze({role,x,z});
export function createRoadHome(region,world){
 const origin=region.routes[0].points[0],entry=world.boundary.entry,limit=region.terrain.lim,targetZ=world.boundary.targetZ,field=world.field;
 const authored=region.routes[0].points;
 const center=z=>{
  if(z<=targetZ)return field.pathCenter(z);
  if(z<=entry[2])return world.boundary.connectorX(z);
  for(let i=1;i<authored.length;i++){
   const a=authored[i-1],b=authored[i], span=a[2]-b[2];
   if(span>0&&z<=a[2]&&z>=b[2])return a[0]+(b[0]-a[0])*(a[2]-z)/span;
  }
  return origin[0];
 };
 let span=null;
 for(let z=targetZ-3;z>targetZ-260;z-=.5){
  const hit=world.at(center(z),z),deck=hit.bridge&&hit.wet;
  if(deck){
   span??={south:z,north:z};span.north=z;
  }else if(span)break;
 }
 const dry=(start,sign)=>{
  for(let k=1;k<35;k++){
   const z=start+sign*(k*.5+.8),x=center(z),s=world.at(x,z);
   if(!s.wet&&!s.bridge&&s.pathDistance<s.pathWidth+.1)return point(sign>0?'south bank':'north bank',x,z);
  }
  return null;
 };
 const banks=span?[dry(span.south,1),dry(span.north,-1)]:[];
 const crossing=banks.length===2&&banks.every(Boolean)?{south:banks[0],north:banks[1],mid:point('bridge',center((span.north+span.south)/2),(span.north+span.south)/2)}:null;
 const gate=point('timberline',center(-limit+2.8),-limit+2.8),
 clearing=point('relic clearing',entry[0],entry[2]), camp=point('camp',origin[0],origin[2]);
 const boardAt=(station,i)=>{
  const outward=station.role==='north bank'?-1:1;
  for(let step=0;step<39;step++){
   const z=station.z+step*.50*outward, cx=center(z),ref=world.at(cx,z);
   const slope=(center(z+1)-center(z-1))*.5,dx=1/Math.hypot(1,slope),dz=-slope*dx;
   for(const side of [i%2?-1:1,i%2?1:-1]){
    const offset=(ref.pathWidth??1.3)+.46,x=cx+dx*offset*side,pz=z+dz*offset*side,s=world.at(x,pz);
    const y=s.renderedGround??s.height;
    if(!s.wet&&!s.bridge&&Math.abs(y-ref.height)<.65){
     return {...point(station.role,x,pz),y,angle:Math.atan2(slope,1),routeZ:z};
    }
   }
  }
  return null;
 };
 const boards=[gate,...(crossing?[crossing.south,crossing.north]:[])].map(boardAt).filter(Boolean);
 const routeTarget=(role,z)=>point(role,center(z),z);
 function routeState(x,z){
  if(Math.hypot(x-camp.x,z-camp.z)<3.0)return {status:'arrived',next:camp,remaining:0};
  let station=camp;
  if(z<clearing.z-2.8)station=clearing;
  if(z<gate.z-2.5)station=gate;
  if(crossing&&z<=crossing.north.z-1.6)station=crossing.north;
  else if(crossing&&z<=crossing.south.z-1)station=crossing.south;
  // When returning from the bank, reacquire the road on the same bank and at nearly the same latitude.
  const off=Math.abs(x-center(z))>2.25;
  if(off){
   let rejoin=snap(z,2);
   if(crossing&&z<crossing.north.z&&rejoin>crossing.north.z)rejoin=crossing.north.z;
   if(crossing&&z>crossing.south.z&&rejoin<crossing.south.z)rejoin=crossing.south.z;
   const s=world.at(center(rejoin),rejoin);
   const here=world.at(x,z);
   const onSpan=crossing&&z>crossing.north.z&&z<crossing.south.z;
   if((s.wet||onSpan)&&!here.bridge&&crossing){
    const bank=z<crossing.mid.z?crossing.north:crossing.south;
    return {status:'rejoin',next:bank,station,remaining:Math.round(Math.hypot(x-bank.x,z-bank.z))};
   }
   const next=routeTarget('marked trail',rejoin);
   return {status:'rejoin',next,station,remaining:Math.round(Math.hypot(x-next.x,z-next.z))};
  }
  const nextZ=Math.min(station.z,snap(z+6,2)),next=routeTarget(station.role,nextZ);
  return {status:crossing&&z>=crossing.north.z&&z<crossing.south.z?'cross':'follow',
   next,station,remaining:Math.round(Math.hypot(x-station.x,z-station.z))};
 }
 return {center,crossing,gate,camp,clearing,boards,routeState};
}
