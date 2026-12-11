// Placement owns bounds and world relationships, never geometry or materials.
export function seededPlacement(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export const noOverlap=(p,others,gap=.24)=>others.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>=p.radius+o.radius+gap);
export function footDepth(p,G){
 let d=.018*p.scale;
 for(const dx of [-.07,0,.07])for(const dz of [-.07,0,.07])
  d=Math.max(d,G(p.x,p.z)-G(p.x+dx*p.scale,p.z+dz*p.scale)+.026*p.scale);
 return d;
}
export function groundSite(p,region,{G,trailDistance,occupied}){
 const dist=trailDistance(p.x,p.z,region.routes),lim=region.terrain.lim;
 if(Math.max(Math.abs(p.x),Math.abs(p.z))+p.radius>lim-3||
    Math.hypot(p.x,p.z)<9+p.radius||dist<p.radius+.72||
    !region.sites.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>4.6+p.radius)||
    !noOverlap(p,occupied))return null;
 // Include diagonals of the actual small contact pad: cardinal-only probes
 // miss convex bumps oriented 45° to the trail.
 const pad=Math.min(.60,Math.max(.1,p.radius*.38));
 const heightSamples=[G(p.x,p.z)];
 for(let i=0;i<8;i++){const yaw=i*Math.PI/4;heightSamples.push(G(p.x+pad*Math.cos(yaw),p.z+pad*Math.sin(yaw)));}
 const depth=footDepth(p,G);
 if(depth>.15*p.scale||Math.max(...heightSamples)-Math.min(...heightSamples)>.57)return null;
 return {...p,y:G(p.x,p.z)-depth,depth,trailMargin:dist-p.radius};
}
export function placeGroundBatch({region,assets,start=0,count,kind,rngSeed,G,trailDistance,occupied,anchors=[]}){
 const pick=seededPlacement(rngSeed),rows=[];
 for(let i=0;i<count;i++){
  let result=null;
  for(let tryNo=0;tryNo<1800&&!result;tryNo++){
   const anchor=tryNo<48&&anchors.length?anchors[(i+tryNo)%anchors.length]:null;
   const bearing=pick()*2*Math.PI,d=anchor?(4+pick()*15):(12+pick()*66);
   const scale=(kind==='spruce'?(.92+pick()*.72):kind==='totem'?(.70+pick()*.53):(.64+pick()*.9));
   const x=(anchor?.x??0)+Math.cos(bearing)*d,z=(anchor?.z??0)+Math.sin(bearing)*d;
   const asset=assets[start+i];
   result=groundSite({id:kind+'-r7-'+(start+i),kind,variant:start+i,asset,x,z,scale,angle:pick()*6.2831853,radius:scale*({spruce:1.194,totem:1.03,rock:1.20}[kind])},region,{G,trailDistance,occupied});
  }
  if(!result)throw Error('placement exhausted for '+kind+' in '+region.id);
  rows.push(result);occupied.push(result);
 }
 return rows;
}
export function placeSkyline(region,index,count,start){
 const rand=seededPlacement(8511+index*517);
 return Array.from({length:count},(_,i)=>{
  const a=(i+.17+rand()*.37)*2*Math.PI/count,r=105+rand()*14;
  return {kind:'mountain',variant:start+i,x:Math.cos(a)*r,z:Math.sin(a)*r,y:-3.8,
   angle:a+rand()*.68,sx:12+rand()*12,sy:18+rand()*21,sz:10+rand()*12};
 });
}
