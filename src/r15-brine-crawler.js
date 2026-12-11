import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

import {applyBrineVariant,brineRecipe} from './r16-brine-variant.js';

export const BRINE_CRAWLER_ID='brine-crawler';
const baseURL=import.meta.env?.BASE_URL??'/';
let pending,ready;
export function preloadBrineCrawler(){
 if(ready)return Promise.resolve(ready);
 if(!pending)pending=new GLTFLoader().loadAsync(baseURL+'expedition/r15/brine-crawler.glb').then(gltf=>{
  if(!gltf.scene.getObjectByName('CrawlerTorso')||!gltf.scene.getObjectByName('CrawlerFoot3'))throw Error('Missing crawler skin rig');
  let skinned=0;
  gltf.scene.traverse(o=>{
   if(o.isSkinnedMesh){skinned++;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}
  });
  if(!skinned)throw Error('Crawler GLB has no skin');
  ready=gltf.scene;return ready;
 }).catch(e=>{pending=undefined;throw e;});
 return pending;
}
export function warmBrineCrawler(){
 if(typeof window!=='undefined')void preloadBrineCrawler().catch(()=>{});
}
const x=new T.Vector3(1,0,0),y=new T.Vector3(0,1,0),z=new T.Vector3(0,0,1);
const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
const localAxis=(bone,worldAxis)=>worldAxis.clone().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
export function createBrineCrawlerSkin(d,onReady){
 const group=new T.Group();group.name='r15.brine-crawler.art';
 let bound,disposed=false;
 let variantResources=[];
 const recipe=brineRecipe(d.variantSeed);
 const bind=scene=>{
  if(disposed||bound)return;
  const g=clone(scene);
  variantResources=applyBrineVariant(g,recipe);
  if(recipe)group.userData.variant=recipe;
  // Bases cached before attaching to the live model hierarchy or applying any pose.
  g.updateMatrixWorld(true);
  const joint=name=>{
   const bone=g.getObjectByName(name);
   return {bone,rest:bone.quaternion.clone(),axes:[x,y,z].map(a=>localAxis(bone,a))};
  };
  const torso=joint('CrawlerTorso'),head=joint('CrawlerHead'),
    tail=[0,1,2].map(i=>joint('CrawlerTail'+i));
  const legs=[0,1,2,3].map(i=>{
   const [H,K,F]=['Hip','Knee','Foot'].map(s=>joint('Crawler'+s+i));
   const [A,B,C]=[H,K,F].map(o=>o.bone.getWorldPosition(new T.Vector3()));
   return {H,K,F,A,B,C,L:A.distanceTo(B),M:B.distanceTo(C),
    hipBasis:H.bone.getWorldQuaternion(new T.Quaternion()),kneeBasis:K.bone.getWorldQuaternion(new T.Quaternion()),
    footBasis:F.bone.getWorldQuaternion(new T.Quaternion())};
  });
  // The archive uses the same normalized rig scale as the previous beast, while
  // the carapace is intentionally lower than the old inflated chest.
  g.scale.set(d.width/1.47*.92,.98,d.bulk/1.29*.91);
  group.add(g);bound={g,torso,head,tail,legs};
  group.userData.brineReady=true;onReady?.(group);
 };
 if(ready)bind(ready);
 else if(typeof window!=='undefined')preloadBrineCrawler().then(bind).catch(()=>{group.userData.brineFailed=true;});
 const delta=new T.Quaternion(),other=new T.Quaternion();
 function turn(j,a,b,c=0){
  j.bone.quaternion.copy(j.rest).multiply(delta.setFromAxisAngle(j.axes[0],a))
   .multiply(delta.setFromAxisAngle(j.axes[1],b)).multiply(delta.setFromAxisAngle(j.axes[2],c));
 }
 function orient(j,basis,change){
  // Parent-local rotation in the bone's imported bind frame, not nominal glTF Euler axes.
  other.copy(basis).invert().multiply(change).multiply(basis);
  j.bone.quaternion.copy(j.rest).multiply(other);
 }
 const D=new T.Vector3(),U=new T.Vector3(),B=new T.Vector3(),Tgt=new T.Vector3(),N=new T.Vector3(),V=new T.Vector3();
 const qH=new T.Quaternion(),qK=new T.Quaternion(),qInv=new T.Quaternion(),qCmp=new T.Quaternion();
 function update({walk,moving,strain,breathe,impact,t}){
  if(!bound)return;
  const {torso,head,tail,legs}=bound;
  turn(torso,-.052*strain+.023*impact+.009*breathe,.016*Math.sin(walk)*moving,.014*Math.cos(walk)*moving);
  turn(head,.10*strain-.023*breathe,.041*Math.sin(t*.83)*(1-.6*moving),0);
  tail.forEach((p,i)=>turn(p,.012*breathe,Math.sin(walk*.44-i*.6)*(.041+.10*moving)-.052*strain,0));
  legs.forEach(({H,K,F,A,B:RB,C,L,M,hipBasis,kneeBasis,footBasis},i)=>{
   const a=walk+(i===0||i===3?0:Math.PI);
   const lift=Math.max(0,Math.sin(a))*.077*moving;
   Tgt.copy(C);Tgt.y+=lift;Tgt.z+=Math.cos(a)*.105*moving-.034*strain;Tgt.x+=Math.sign(C.x)*(.028*Math.abs(strain));
   D.copy(Tgt).sub(A);
   const len=limit(D.length(),.11,L+M-.009);
   D.normalize();
   U.copy(RB).sub(A);U.addScaledVector(D,-U.dot(D)).normalize();
   const along=(L*L-M*M+len*len)/(2*len);
   B.copy(A).addScaledVector(D,along).addScaledVector(U,Math.sqrt(Math.max(0,L*L-along*along)));
   Tgt.copy(A).addScaledVector(D,len);
   qH.setFromUnitVectors(N.copy(RB).sub(A).normalize(),V.copy(B).sub(A).normalize());
   qK.setFromUnitVectors(N.copy(C).sub(RB).normalize(),V.copy(Tgt).sub(B).normalize());
   qInv.copy(qH).invert();
   orient(H,hipBasis,qH);
   orient(K,kneeBasis,qCmp.copy(qInv).multiply(qK));
   orient(F,footBasis,qInv.copy(qK).invert());
  });
 }
 return {group,update,dispose(){disposed=true;bound=undefined;group.clear();for(const v of variantResources)v.dispose();}};
}
