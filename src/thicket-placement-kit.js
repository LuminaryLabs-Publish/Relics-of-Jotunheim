import {octaveNoise} from './kit-noise.js';
import {seededPlacement} from './placement-kit.js';
const round=x=>+x.toFixed(4)||0;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const thicketBiomes=['hymirs-hall','giant-highlands','pursuit-pass'];
export function trailEdge(x,z,routes){
 let best=Infinity;
 for(const r of routes)for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],u=b[0]-a[0],v=b[2]-a[2],d=u*u+v*v;
  const t=d?clamp(((x-a[0])*u+(z-a[2])*v)/d,0,1):0;
  best=Math.min(best,Math.hypot(x-a[0]-t*u,z-a[2]-t*v)-r.width);
 }
 return best;
}
const zone=(x,z,r,margin)=>Math.hypot(x,z)>10+margin&&Math.hypot(x,z)<77-margin&&r.sites.every(s=>Math.hypot(x-s.x,z-s.z)>4.6+margin);
const covers=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
function bins(cell,items){
 const map=new Map(),key=(i,j)=>i+':'+j;
 function add(p){const k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));if(!map.has(k))map.set(k,[]);map.get(k).push(p);}
 for(const p of items)add(p);
 function around(x,z,span=1){const a=Math.floor(x/cell),b=Math.floor(z/cell),result=[];
  for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++)result.push(...(map.get(key(a+i,b+j))??[]));return result;
 }
 return {add,around};
}
export function authorThicket(region,patch,G){
 const i=thicketBiomes.indexOf(region.id);
 if(i<0)return {trees:[],shrubs:[]};
 const seed=743911+i*7603,rnd=seededPlacement(seed),trees=[],shrubs=[];
 const obstacles=[...region.props,...patch.spruce,...patch.rock,...patch.totem],occupied=bins(6,obstacles);
 const stand=(x,z)=>octaveNoise(seed,x*.043,z*.043,4)+.16*Math.cos(Math.hypot(x,z)*.105);
 const slots=(step,kind,out)=>{
  const woody=kind==='tree';
  for(let bx=-76;bx<76;bx+=step)for(let bz=-76;bz<76;bz+=step){
   const x=round(bx+(.15+.7*rnd())*step),z=round(bz+(.15+.7*rnd())*step);
   const scale=round(woody?.66+1.16*rnd():.76+1.04*rnd()),radius=scale*(woody?1.23:.87);
   if(!zone(x,z,region,radius)||trailEdge(x,z,region.routes)<radius+(woody?.27:.12))continue;
   const field=stand(x,z);if(field<(woody?-.12:-.30)||rnd()<(woody?.13:.2))continue;
   const trunk=woody?.22*scale:.13*scale;
   if(occupied.around(x,z).some(p=>covers(p,x,z)<trunk+(p.trunk??Math.min(p.radius??.7,1.45))+.20))continue;
   const h=G(x,z),lo=Math.min(G(x-.23*scale,z),G(x+.23*scale,z),G(x,z-.23*scale),G(x,z+.23*scale));
   if(h-lo>(woody?.20:.24)*scale)continue;
   const recipe=Math.floor(rnd()*(woody?10:15));
   const row={kind,recipe,x,z,y:round(Math.min(h-.034*scale,lo-.028*scale)),scale,turn:round(rnd()*6.2831853),trunk,radius};
   out.push(row);occupied.add(row);
  }
 };
 slots(3.05,'tree',trees);slots(1.84,'shrub',shrubs);
 return {trees,shrubs};
}
export function thicketTravel(region,layout){
 const shrubs=bins(4,layout.shrubs),trees=bins(4,layout.trees);
 return (x,z)=>{
  if(!zone(x,z,region,0))return 1;
  // Branch interference, not an arbitrary global speed penalty. Clamp to a crawl so no plant can trap the player.
  let snag=0;
  for(const row of shrubs.around(x,z)){const d=covers(row,x,z),r=row.scale*1.00;if(d<r)snag+=1.45*(1-d/r)**.67;}
  for(const row of trees.around(x,z)){const d=covers(row,x,z),r=row.scale*1.28;if(d<r)snag+=.91*(1-d/r);}
  if(snag<.03)return 1;
  const edge=trailEdge(x,z,region.routes);
  if(edge<.12)return 1;
  // Zero derivative on both sides keeps speed changes from kicking the camera.
  const shoulder=clamp((edge-.12)/.97,0,1),natural=shoulder*shoulder*(3-2*shoulder);
  return 1-natural*(1-Math.max(.15,Math.exp(-snag*1.16)));
 };
}
