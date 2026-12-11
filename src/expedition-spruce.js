import * as T from 'three';
import {makeSpruce,spruceMaterial,windStep} from './spruce-kit.js';
import {loadSpruceCards,spruceCardBatch} from './r14-spruce-cards.js';
const seeds=[3083,8317,4149];
export async function mountSpruces(root,region,G,extra=[],{distantCards=true}={}){
 const cards=distantCards?await loadSpruceCards():null;
 const uniforms={air:{value:0},time:{value:0}},clusters=[],oldCache=new Map();
 const mats={},prototype={H:3.8,stage:11};
 let state={bending:0};
 const pine=region.props.filter(p=>p.kind==='pine');
 const original=pine.map((p,j)=>({...p,y:G(p.x,p.z)-.02*p.scale,seed:seeds[(j+p.style)%seeds.length]}));
 const placements=[...original,...extra.map(p=>({...p,seed:p.asset.seed,controls:p.asset.controls}))];
 for(const [i,p] of placements.entries()){
  let pair=!p.asset&&oldCache.get(p.seed);
  if(!pair){
   pair=[0,1].map(lod=>makeSpruce(p.seed,{lod,controls:p.controls}));
   if(!p.asset)oldCache.set(p.seed,pair);
  }
  const lod=new T.LOD();lod.name='Welded spruce '+p.id;
  lod.position.set(p.x,p.y,p.z);lod.rotation.y=p.angle;
  const squeeze=Math.min(1,1.045/pair[0].stats.maxRadius,1.045/pair[1].stats.maxRadius);
  lod.scale.set(p.scale*squeeze,p.scale,p.scale*squeeze);
  for(const [level,tree] of pair.entries()){
   const g=new T.Group();
   for(const [kind,geo] of Object.entries(tree.parts)){
    if(!geo)continue;
    const m=new T.Mesh(geo,mats[kind]??=spruceMaterial(kind,prototype,uniforms));m.castShadow=level===0&&kind==='bark';m.receiveShadow=true;g.add(m);
   }
   // Same threshold in angular silhouette terms for short and tall trees.
   const visibleHeight=pair[0].stats.yMax-pair[0].stats.yMin;
   lod.addLevel(g,level?Math.max(19,Math.min(29,visibleHeight*6.4))*p.scale:0,level?.17:0);
  }
  // Keep both saved hero mesh LODs. Transfer to a representative mesh bake
  // only after the lower-detail hero can no longer be read at silhouette size.
  const card=spruceCardBatch(cards,p.asset?seeds[(p.seed>>>0)%seeds.length]:p.seed,'hero');
  if(card){
   const g=new T.Group(),m=new T.Mesh(card.geometry,card.material);
   const yMax=Math.max(...card.entry.views.map(v=>v.maxY));
   const bakedRadius=Math.max(...card.entry.views.map(v=>v.halfWidth))/1.10;
   const target=pair[1].stats;
   const horizontal=target.maxRadius/Math.max(.1,bakedRadius);
   m.scale.set(horizontal,target.yMax/Math.max(.1,yMax/1.055),horizontal);
   g.add(m);lod.addLevel(g,Math.max(54,Math.min(68,(target.yMax-target.yMin)*15.6))*p.scale,.18);
  }
  root.add(lod);clusters.push(lod);
  if(i%7===6)await new Promise(resolve=>setTimeout(resolve,0));
 }
 return {count:clusters.length,added:extra.length,detail:()=>clusters.filter(l=>l.getCurrentLevel()===0).length,cardCount:()=>clusters.filter(l=>l.getCurrentLevel()===2).length,
  tick(t,dt){state=windStep(state,dt,t);uniforms.air.value=state.bending;uniforms.time.value=t;}};
}
