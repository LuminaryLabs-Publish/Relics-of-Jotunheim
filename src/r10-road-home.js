// Read-only interpretation of the real R9 road and existing authored waypoints.
const snap=(x,s)=>Math.round(x/s)*s;
const point=(role,x,z)=>Object.freeze({role,x,z});
export function createRoadHome(region,world){
 const origin=region.routes[0].points[0],entry=world.boundary.entry,limit=region.terrain.lim,targetZ=world.boundary.targetZ,field=world.field;
 const authored=region.routes[0].points;
 const center=(z,route=0)=>{
  if(z<=targetZ)return field.pathCenter(z,route);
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
 const crossingRecords=[];
 const record=r=>({route:r.route,band:r.band,key:r.key,
  south:point('south bank',r.south.x,r.south.z),north:point('north bank',r.north.x,r.north.z),
  mid:point('bridge',r.mid.x,r.mid.z)});

 // The first crossing remains the backwards-compatible public navigation anchor.
 // Add verified alternative and downstream crossings from the canonical world registry.
 if(field.pass>=10&&field.crossing){
  for(let band=Math.floor((targetZ+42)/field.riverPeriod);band>=Math.floor((targetZ+42)/field.riverPeriod)-3;band--)
   for(let route=0;route<2;route++){
    const c=field.crossing(route,band);
    if(!c||c.mid.z>=targetZ||!world.at(c.mid.x,c.mid.z).bridge)continue;
    if(route&&!(field.branch(c.mid.z).distinct))continue;
    crossingRecords.push(record(c));
   }
 }
 const boardAt=(station,i)=>{
  const outward=station.role==='north bank'?-1:1;
  for(let step=0;step<39;step++){
   const route=station.route??0,z=station.z+step*.50*outward,cx=center(z,route),ref=world.at(cx,z);
   const slope=(center(z+2,route)-center(z-2,route))*.25,dx=1/Math.hypot(1,slope),dz=-slope*dx;
   for(const side of [i%2?-1:1,i%2?1:-1]){
    const offset=(ref.pathWidth??1.3)+.46,x=cx+dx*offset*side,pz=z+dz*offset*side,s=world.at(x,pz);
    const y=s.renderedGround??s.height;
    if(!s.wet&&!s.bridge&&Math.abs(y-ref.height)<.65){
     return {...point(station.role,x,pz),y,angle:Math.atan2(slope,1),routeZ:z,route:station.route??0,band:station.band};
    }
   }
  }
  return null;
 };
 const boards=[gate,...(crossing?[crossing.south,crossing.north]:[])].map(boardAt).filter(Boolean);
 const downstreamBoards=crossingRecords.filter(c=>c.route>0||c.mid.z<(crossing?.mid.z??Infinity)-30)
  .flatMap(c=>[c.south,c.north].map(p=>({...p,route:c.route,band:c.band}))).map(boardAt).filter(Boolean);
 const routeTarget=(role,z,route=0)=>point(role,center(z,route),z);
 function routeState(x,z){
  if(Math.hypot(x-camp.x,z-camp.z)<3.0)return {status:'arrived',next:camp,remaining:0};
  const branch=field.branch?.(z);
  const route=z<targetZ&&branch?.distinct&&Math.abs(x-branch.alternate)<Math.abs(x-branch.primary)?1:0;
  let local=crossingRecords.reduce((best,c)=>c.route===route&&Math.abs(c.mid.z-z)<(best?Math.abs(best.mid.z-z):62)?c:best,null);
  // Presence of handcrafted approach boards is not required for a safe
  // return cue. Resolve further bands lazily against the same bounded field.
  if(!local&&field.pass>=10&&z<=targetZ-55){
   const band=Math.round((z+42)/field.riverPeriod),candidate=field.crossing(route,band);
   if(candidate&&Math.abs(candidate.mid.z-z)<62&&(route===0||field.branch(candidate.mid.z).distinct))local=record(candidate);
  }
  const c=local&&(route||Math.abs(local.mid.z-(crossing?.mid.z??Infinity))>30)?local:route?null:crossing;
  let station=camp;
  if(z<clearing.z-2.8)station=clearing;
  if(z<gate.z-2.5)station=gate;
  if(c&&z<=c.north.z-1.6)station=c.north;
  else if(c&&z<=c.south.z-1)station=c.south;
  // When returning from the bank, reacquire the road on the same bank and at nearly the same latitude.
  const off=Math.abs(x-center(z,route))>2.25;
  if(off){
   let rejoin=snap(z,2);
   if(c&&z<c.north.z&&rejoin>c.north.z)rejoin=c.north.z;
   if(c&&z>c.south.z&&rejoin<c.south.z)rejoin=c.south.z;
   const s=world.at(center(rejoin,route),rejoin);
   const here=world.at(x,z);
   const onSpan=c&&z>c.north.z&&z<c.south.z;
   if((s.wet||onSpan)&&!here.bridge&&c){
    const bank=z<c.mid.z?c.north:c.south;
    return {route,status:'rejoin',next:bank,station,remaining:Math.round(Math.hypot(x-bank.x,z-bank.z))};
   }
   const next=routeTarget('marked trail',rejoin,route);
   return {route,status:'rejoin',next,station,remaining:Math.round(Math.hypot(x-next.x,z-next.z))};
  }
  const nextZ=Math.min(station.z,snap(z+6,2)),next=routeTarget(station.role,nextZ,route);
  return {route,status:c&&z>=c.north.z&&z<c.south.z?'cross':'follow',
   next,station,remaining:Math.round(Math.hypot(x-station.x,z-station.z))};
 }
 return {center,crossing,crossingRecords,gate,camp,clearing,boards,downstreamBoards,routeState};
}
