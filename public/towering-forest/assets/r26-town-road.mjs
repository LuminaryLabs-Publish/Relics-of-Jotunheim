/** Turn accepted road and frontage segments into a pedestrian graph. Only short,
 * checked endpoint links may leave a segment. Invalid routes return null. */
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
export function makeTownRoads(segments,clear,{step=.6,join=.48,anchorRange=11}={}){
 const nodes=[],keys=new Map(),cells=new Map();
 const cell=(x,z)=>x+':'+z, grid=p=>[Math.floor(p.x/join),Math.floor(p.z/join)];
 const register=p=>{
  const key=cell(Math.round(p.x*1e4),Math.round(p.z*1e4));
  if(keys.has(key))return keys.get(key);
  const id=nodes.length;
  keys.set(key,id);nodes.push({x:p.x,z:p.z,edges:new Map()});
  const k=cell(...grid(p));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(id);
  return id;
 };
 const link=(a,b)=>{
  if(a===b||nodes[a].edges.has(b)||!clear(nodes[a],nodes[b]))return;
  const w=dist(nodes[a],nodes[b]);nodes[a].edges.set(b,w);nodes[b].edges.set(a,w);
 };
 for(const s of segments){
  if(!finite(s.start)||!finite(s.end))continue;
  const n=Math.max(1,Math.ceil(dist(s.start,s.end)/step));let last=register(s.start);
  for(let i=1;i<=n;i++){const id=register(lerp(s.start,s.end,i/n));link(last,id);last=id;}
 }
 for(let i=0;i<nodes.length;i++){
  const a=nodes[i], [x,z]=grid(a);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)
   for(const j of cells.get(cell(x+dx,z+dz))??[])
    if(j>i&&dist(a,nodes[j])<=join)link(i,j);
 }
 const visible=p=>nodes.map((n,id)=>({id,d:dist(n,p)}))
  .filter(o=>o.d<=anchorRange&&nodes[o.id].edges.size)
  .sort((a,b)=>a.d-b.d||a.id-b.id).filter(o=>clear(p,nodes[o.id])).slice(0,6);
 function route(from,to){
  if(!finite(from)||!finite(to))return null;
  if(dist(from,to)<.105)return [{x:to.x,z:to.z}];
  const begin=visible(from),end=visible(to);
  if(!begin.length||!end.length)return null;
  const remaining=new Map(end.map(x=>[x.id,x.d])),cost=new Float64Array(nodes.length).fill(Infinity),
   parent=new Int32Array(nodes.length).fill(-1),done=new Uint8Array(nodes.length);
  for(const x of begin)cost[x.id]=x.d*1.75;
  let finish=-1,best=Infinity;
  for(let i=0;i<nodes.length;i++){
   let current=-1,score=best;
   for(let j=0;j<nodes.length;j++)if(!done[j]&&cost[j]<score){current=j;score=cost[j];}
   if(current<0)break;
   const terminal=score+(remaining.get(current)??Infinity)*1.75;
   if(terminal<best){finish=current;best=terminal;}
   done[current]=1;
   for(const [id,w] of nodes[current].edges)if(!done[id]&&score+w<cost[id]){parent[id]=current;cost[id]=score+w;}
  }
  if(finish<0)return null;
  const path=[];
  for(let id=finish;id>=0;id=parent[id])path.push({x:nodes[id].x,z:nodes[id].z});
  return [...path.reverse(),{x:to.x,z:to.z}];
 }
 return {route,nodes:nodes.length};
}
/** Route progress is independent of the actor's transient pose/animation. */
export function makeRoadFollower(roads){
 let destination=null,points=null,index=0,serial=0;
 return {
  next(position,target){
   if(!finite(target)||!target.id)return null;
   if(destination?.id!==target.id){
    destination={...target};points=roads.route(position,destination);index=0;serial++;
   }
   if(!points)return null;
   while(index<points.length&&dist(position,points[index])<.105)index++;
   return points[index]??destination;
  },
  read(){
   return {destination:destination?.id??null,index,total:points?.length??0,serial,
    waiting:!!destination&&!points,arrived:!!points&&index===points.length,points};
  }
 };
}
/** Keep the native day length and leave time for social and home. Budget travel
 * plus a short work beat; do not skip an existing schedule to fit a bad route. */
export function morningSchedule(schedule,from,route,pace,delay){
 const distance=route.reduce((s,p,i)=>s+dist(i?route[i-1]:from,p),0);
 const wanted=Math.ceil(distance/pace+10-schedule.walkSeconds);
 const max=schedule.daySeconds-schedule.socialSeconds-3*schedule.walkSeconds-12;
 const workSeconds=Math.max(schedule.workSeconds,Math.min(max,wanted));
 return {...schedule,workSeconds,shift:schedule.daySeconds-schedule.walkSeconds-delay};
}
