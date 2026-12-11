export const streamStages=Object.freeze([
 '01 / Reuse the patch lattice and skip triangle emission for dry tiles',
 '02 / Canonical shared-edge clipping and matching bridge/road cross sections',
 '03 / Keep a bounded CPU-only warm cache and recreate GPU ownership on return',
 '04 / Prioritize the patch in front of camera movement near the current cell edge',
 '05 / Keep far props visible but switch to an independently batched lightweight shadow tier'
]);
const key=(x,z)=>x+':'+z;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function stageFor(value=5){const n=Number(value);return Number.isFinite(n)?clamp(Math.trunc(n),1,5):5;}
export function planPatches({ix,iz,radius,skip,has,dx=0,dz=0,x,z,size=48,directional=false}){
 const allowed=new Set(),work=[];
 const len=Math.hypot(dx,dz),vx=dx/(len||1),vz=dz/(len||1);
 const fx=(x-ix*size)/size-.5,fz=(z-iz*size)/size-.5;
 const interesting=directional&&len>.0001;
 for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
  const cx=ix+i,cz=iz+j,k=key(cx,cz);
  if(skip(cx,cz))continue;
  allowed.add(k);if(has(k))continue;
  const proj=i*vx+j*vz, approach=clamp((fx*vx+fz*vz+.1)*3,0,1);
  const distance=i*i+j*j;
  // A reversal should not deprioritize the new forward neighbor behind a
  // far diagonal. Boost the first tile ahead when close to its shared edge.
  const edgeAhead=interesting&&proj>.65&&distance<=1&&approach>.65;
  const priority=distance===0?-1e6:edgeAhead?-2-approach:distance-(interesting?proj*(.65+approach*1.15):0);
  work.push({cx,cz,priority});
 }
 work.sort((a,b)=>a.priority-b.priority||a.cz-b.cz||a.cx-b.cx);
 return {allowed,work};
}
export function makeWarmCache(capacity){
 const slots=new Map(),count={hits:0,misses:0,evicted:0};
 return {
 get(id){if(!slots.has(id)){count.misses++;return;}const value=slots.get(id);slots.delete(id);slots.set(id,value);count.hits++;return value;},
 put(id,data){if(capacity<=0)return;slots.delete(id);slots.set(id,data);if(slots.size>capacity){slots.delete(slots.keys().next().value);count.evicted++;}},
 clear(){slots.clear();},
 stats(){return {...count,size:slots.size,limit:capacity};}
 };
}
// A neighboring tile may traverse an edge in reverse. Always interpolate in
// the same endpoint order, or the last rounded bit can disagree at the join.
export function clipEdge(a,b,key){
 if(a.x>b.x||(a.x===b.x&&a.z>b.z))[a,b]=[b,a];
 const t=a[key]/(a[key]-b[key]);
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,
  water:a.water+(b.water-a.water)*t,top:a.top+(b.top-a.top)*t};
}
