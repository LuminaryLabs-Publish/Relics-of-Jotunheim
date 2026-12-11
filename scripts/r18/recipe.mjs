import {createHash} from 'node:crypto';
import {writeFile,mkdir} from 'node:fs/promises';
import * as T from 'three';
import {createAnatomicalSurface} from '../../src/animation/anatomical-surface.js';
import {createCharacterSurface,createFoundryCharacter,bakeCharacterClips} from '../../src/character-kit/index.js';

const references={
 model:'MS-Human-700 model as bundled by NexusHuman',
 upstreamCommit:'f3b6013629c7b94f8ee93fd977b161fa8350f9bc',
 path:'assets/models/ms-human-700/assets/body_primary/Body_Leg_Foot_r.xml',
 blob:'39f841549b3d34c7ab86717a448a397821e1f794',
 source:'https://github.com/LuminaryLabs-Dev/NexusHuman/blob/main/assets/models/ms-human-700/assets/body_primary/Body_Leg_Foot_r.xml',
 aboveKneeOffset:[-4.6e-7,-.404425,-.00126526],
 belowKneeOffset:[-.01,-.4,0],
 practice:'Use distances between these model body origins as a reference ratio. Not anatomical joint-center coordinates or demographic norms.'
};
const ratios=[Math.hypot(...references.aboveKneeOffset),Math.hypot(...references.belowKneeOffset)];
const ratio=ratios[0]/(ratios[0]+ratios[1]);
const age=process.env.CHARACTER_AGE===undefined?undefined:Number(process.env.CHARACTER_AGE);
const input={proportionModel:age===undefined?process.env.R19_PROPORTION??'classic-v1':'age-driven-v3',...(age===undefined?{}:{age}),seed:93,lineage:'human',build:'athletic',skin:'brown',hair:'crop',hairColor:'black',eyes:'hazel',outfit:'warden',axes:{height:1.80,jaw:1.03,nose:.96}};
const spacing=Number(process.env.R18_SPACING??.0305);
const s=createCharacterSurface(input,{baseOverride:createAnatomicalSurface({spacing})}),p0=s.positions,k0=s.fit.hipY-s.fit.upperLeg,lo=s.fit.ankleY,hi=s.fit.hipY;
const k=hi-(hi-lo)*ratio;
function adjusted(y){
 if(y<=lo||y>=hi)return y;
 const a=y<k0?lo:k0,b=y<k0?k0:hi;
 const t=(y-a)/(b-a);
 // Local C1 landmark warp: both neutral ankle and hip stay pinned. The same
 // remapping applies to bind geometry, all bone pivots, and normalized normals.
 const w=t*t*(3-2*t);
 return y+(k-k0)*(y<k0?w:1-w);
}
const pos=[...p0],colors=[...s.colors],normals=[...s.normals],indices=[...s.indices],si=[...s.skinIndices],sw=[...s.skinWeights];
for(let i=0;i<pos.length;i+=3){
 const y=pos[i+1],d=(adjusted(y+.0002)-adjusted(y-.0002))/.0004;
 pos[i+1]=adjusted(y);const v=[normals[i],normals[i+1]/d,normals[i+2]],n=Math.hypot(...v)||1;normals.splice(i,3,...v.map(x=>x/n));
}
const prev=new Map(),next=new Map(),head=s.bones.findIndex(b=>b.name==='head');
const bones=s.bones.map(b=>{
 const pa=prev.get(b.parent)??[0,0,0],q=b.position.map((v,i)=>v+pa[i]);prev.set(b.name,q);
 const w=[q[0],adjusted(q[1]),q[2]].map(x=>Math.round(x*1048576)/1048576);next.set(b.name,w);
 const parent=next.get(b.parent)??[0,0,0];
 return {id:b.name,parent:b.parent,name:b.name,rest:{translation:w.map((x,i)=>x-parent[i]),rotation:[0,0,0,1],scale:[1,1,1]},length:b.length};
});
const character=createFoundryCharacter(s.recipe,{sourceOverride:s,hairMode:'legacy'});character.scene.updateMatrixWorld(true);
const bodyVertices=pos.length/3,bodyTriangles=indices.length/3;
for(const child of (function collect(o){const a=[];o.traverse(v=>{if(v.isMesh&&!v.isSkinnedMesh)a.push(v);});return a;})(character.scene)){
 const g=child.geometry,p=g.getAttribute('position'),c=g.getAttribute('color'),n=g.getAttribute('normal');
 const color=child.material.color??new T.Color('white'),normalMatrix=new T.Matrix3().getNormalMatrix(child.matrixWorld),start=pos.length/3;
 for(let i=0;i<p.count;i++){
  const point=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(child.matrixWorld);
  pos.push(...point.toArray());
  const no=new T.Vector3().fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix);normals.push(...no.toArray());
  colors.push(color.r*(c?.getX(i)??1),color.g*(c?.getY(i)??1),color.b*(c?.getZ(i)??1));
  si.push(head,0,0,0);sw.push(1,0,0,0);
 }
 const ix=g.index;for(let j=0;j<(ix?.count??p.count);j++)indices.push(start+(ix?.getX(j)??j));
}
const generated=age===undefined?[]:bakeCharacterClips(character);
character.dispose();
// Use simple semantic control targets as a portability check, not a new gait/physics claim.
const poseAngles={l_thigh:-.24,l_shin:.48,l_foot:-.24,r_thigh:.14,r_shin:.15,r_foot:-.10,l_upper_arm:.18,r_upper_arm:-.20};
const clips=[{id:'KneeCheck',name:'KneeCheck',duration:1,tracks:Object.entries(poseAngles).map(([target,r])=>({
 id:target+'-rotation',target,property:'rotation',interpolation:'LINEAR',keys:[{time:0,value:[0,0,0,1]},{time:.5,value:[Math.sin(r/2),0,0,Math.cos(r/2)]},{time:1,value:[0,0,0,1]}]
}))}];
for(const clip of generated){
 const tracks=clip.tracks.map(track=>{
  const [target,kind]=track.name.split('.'),size=kind==='position'?3:4;
  const bind=kind==='position'?bones.find(b=>b.id===target).rest.translation:null;
  const original=bind?s.bones.find(b=>b.name===target).position:null;
  const keys=Array.from(track.times,(_time,i)=>{
   let value=Array.from(track.values.slice(i*size,(i+1)*size));
   if(bind)value=value.map((v,j)=>bind[j]+v-original[j]);
   return {time:i/24,value};
  });
  return {id:target+'-'+kind,target,property:kind==='position'?'translation':'rotation',interpolation:'LINEAR',keys};
 });
 clips.push({id:clip.name,name:clip.name,duration:tracks[0].keys.at(-1).time,tracks});
}
const body={schema:'luminary.paired-character/1',recipe:s.recipe,geometrySpacingMeters:spacing,reference:{...references,femurToLegRatio:ratio,originalFemurToLegRatio:s.fit.upperLeg/(hi-lo),resultFemurToLegRatio:(hi-k)/(hi-lo),originalKneeHeight:k0,calibratedKneeHeight:k},
 positions:pos,normals,colors,indices,skinIndices:si,skinWeights:sw,bones,clips,bodyVertices,bodyTriangles,material:{baseColor:[1,1,1,1],roughness:.83,metallic:0,doubleSided:true}};
const canonical=JSON.stringify(body);
await mkdir('artifacts/r18',{recursive:true});
await writeFile('artifacts/r18/shared-character.json',canonical);
await writeFile('artifacts/r18/shared-recipe.json',JSON.stringify({sha256:createHash('sha256').update(canonical).digest('hex'),recipe:body.recipe,geometrySpacingMeters:spacing,reference:body.reference,
 vertices:pos.length/3,triangles:indices.length/3,bones:bones.length,bodyVertices,bodyTriangles},null,2)+'\n');
console.log(JSON.stringify(body.reference));
