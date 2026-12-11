import {createProceduralHair} from './hair-kit.js';
export {createProceduralHair,resolveHairDesign} from './hair-kit.js';
import {createMotionProfile,MOTION_ACTIONS,previewAttack} from './motion-kit.js';
export {createMotionProfile,MOTION_ACTIONS,previewAttack} from './motion-kit.js';
import {describeAge} from './life-stage.js';
import * as THREE from 'three';
import { createArticulatedFighter } from '../animation/articulated-fighter.js';
import { createCharacterSurface,hexRgb } from './surface.js';
import { LINEAGES,EYES,HAIR_COLORS } from './recipe.js';
export * from './recipe.js';
export {createCharacterSurface,bindMap} from './surface.js';

function buildSweeps(group,sweeps,material,label,origin,map){
 if(!sweeps.length)return;
 const pos=[],idx=[],c=[],ring=12;
 for(const [j,sweep] of sweeps.entries()){
  const start=pos.length/3;
  for(const [i,[center,wx,wz]] of sweep.entries()){
   const prev=new THREE.Vector3(...sweep[Math.max(0,i-1)][0]),next=new THREE.Vector3(...sweep[Math.min(sweep.length-1,i+1)][0]);
   const t=next.sub(prev).normalize(),ax=new THREE.Vector3(1,0,0);
   if(Math.abs(t.x)>.86)ax.set(0,1,0);
   ax.addScaledVector(t,-ax.dot(t)).normalize();const az=new THREE.Vector3().crossVectors(t,ax);const q=new THREE.Vector3(...center);
   for(let k=0;k<ring;k++){
    const a=k/ring*Math.PI*2,point=q.clone().addScaledVector(ax,wx*Math.cos(a)).addScaledVector(az,wz*Math.sin(a));
    const xyz=map(...point.toArray());pos.push(xyz[0]-origin[0],xyz[1]-origin[1],xyz[2]-origin[2]);
    const shade=.78+.12*Math.cos(a*3+j)+.13*Math.sin(j*1.6+i*.58);c.push(shade,shade,shade);
    if(i){const r=start+(i-1)*ring+k,s=start+(i-1)*ring+(k+1)%ring;idx.push(r,s,s+ring,r,s+ring,r+ring);}
   }
  }
  for(let k=1;k+1<ring;k++){
   const end=start+(sweep.length-1)*ring;idx.push(start,start+k+1,start+k,end,end+k,end+k+1);
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 const o=new THREE.Mesh(g,material);o.name=label;o.castShadow=true;o.receiveShadow=true;group.add(o);
}
function fitEyes(fighter,source){
 const bone=fighter.bones.get('head'),origin=source.map.project(0,1.99,0),m=source.map.project;
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.40,side:THREE.DoubleSide});
 const iris=hexRgb(EYES[source.recipe.eyes]),white=hexRgb('#ada69b'),pupil=hexRgb('#1c1715'),rim=hexRgb('#65584e');
 fighter.scene.updateMatrixWorld(true);
 // Project a narrow open-lid patch onto the sculpt instead of exposing a
 // white eyeball primitive in front of the face. Compact iris shares the patch.
 for(const side of [-1,1]){
  const pos=[],ind=[],col=[],rings=5,seg=32,p=source.positions,ids=source.indices;
  const center=m(side*.045,2.016,-.118),tri=[];
  for(let j=0;j<ids.length;j+=3){
   const a=ids[j]*3,b=ids[j+1]*3,c=ids[j+2]*3;
   if(Math.min(p[a],p[b],p[c])>center[0]+.042||Math.max(p[a],p[b],p[c])<center[0]-.042||
    Math.min(p[a+1],p[b+1],p[c+1])>center[1]+.028||Math.max(p[a+1],p[b+1],p[c+1])<center[1]-.028||
    Math.min(p[a+2],p[b+2],p[c+2])>-.017)continue;
   tri.push([a,b,c]);
  }
  function surfaceAt(x,y,fallback){
   let best=Infinity;
   for(const [a,b,c] of tri){
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[c]-p[a],q=p[c+1]-p[a+1],j=u*q-w*v;
    if(Math.abs(j)<1e-10)continue;
    const xx=x-p[a],yy=y-p[a+1],s=(xx*q-w*yy)/j,t=(u*yy-xx*v)/j;
    if(s>=-.00001&&t>=-.00001&&s+t<=1.00001)best=Math.min(best,(1-s-t)*p[a+2]+s*p[b+2]+t*p[c+2]);
   }
   return Number.isFinite(best)?best:fallback;
  }
  const bg=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  for(let j=0;j<=rings;j++)for(let k=0;k<(j?seg:1);k++){
   const t=j/rings,a=k/seg*Math.PI*2,dx=Math.cos(a)*.022*t,dy=Math.sin(a)*.0085*t*(.85+.15*(1-Math.abs(Math.cos(a))));
   const [x,y,z]=m(side*.045+dx,2.016+dy+.043*dx*side,-.118);
   const depth=surfaceAt(x,y,z+.007);
   pos.push(x-origin[0],y-origin[1],depth-origin[2]-(.0013+.0027*(1-t*t)));
   const r=Math.hypot((dx+.0011*side)/.009,dy/.009);
   let c=r<.39?pupil:r<.45?bg(pupil,iris,(r-.39)/.06):r<.96?iris:r<1.12?bg(iris,white,(r-.96)/.16):white;
   c=t>.80?bg(c,rim,(t-.8)*2.25):c;
   col.push(...c);
   if(j===1)ind.push(0,1+k,1+(k+1)%seg);
   if(j>1){const i=1+(j-2)*seg+k,n=1+(j-2)*seg+(k+1)%seg;ind.push(i,i+seg,n,n,i+seg,n+seg);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(ind);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);mesh.name='Fitted eye · '+(side<0?'left':'right');bone.add(mesh);
 }
}
function accessories(r,source,fighter,profiles,hairMode,hairLod){
 const bone=fighter.bones.get('head'),origin=source.map.project(0,1.99,0),map=source.map.project;
 if(hairMode==='procedural'){
  const hair=createProceduralHair({recipe:r,map:source.map,lod:hairLod});if(hair)bone.add(hair);
 }else{
 const hairTone=new THREE.Color(HAIR_COLORS[r.hairColor]);
 if(r.age!==undefined)hairTone.lerp(new THREE.Color('#b5aaa0'),describeAge(r.age).aging*.66);
 const hmat=new THREE.MeshStandardMaterial({color:hairTone,vertexColors:true,roughness:.79});
 const sweeps=[];
 if(r.hair==='waves'||r.hair==='close-curls'){
  const wave=r.hair==='waves',row=wave?12:32;
  for(let i=0;i<row;i++){
   const phase=(i*.6180339887%1)*Math.PI*2,rad=wave?.065+.019*Math.cos(i*2):.038+.058*((i*17%31)/30);
   const x=Math.cos(phase)*rad,z=Math.sin(phase)*rad,rootY=2.009+.151*Math.sqrt(Math.max(.12,1-(x/.116)**2-(z/.122)**2));
   const shelf=wave?.044:.022,steps=wave?12:10,path=[];
   for(let k=0;k<steps;k++){
    const t=k/(steps-1),spin=(wave?3.5:5.8)*t+phase,f=Math.sin(Math.PI*t);
    path.push([[x+shelf*Math.cos(spin)*t,z<-0.048?rootY+.015*f:rootY+.031*f-.013*t,z+shelf*Math.sin(spin)*t],
       (wave?.019:.012)*(.26+.74*f), (wave?.009:.008)*(.23+.77*f)]);
   } sweeps.push(path);
  }
 }
 if(r.hair==='braid'||r.hair==='topknot'){
  const knot=r.hair==='topknot';
  for(let i=0;i<3;i++){
   const path=[];
   for(let k=0;k<=24;k++){
    const t=k/24,a=i*2.094+t*(knot?5.4:18.2),rr=(knot?.033:.024)*(1-.56*t);
    const y=knot?2.122+Math.sin(t*Math.PI)*.071+t*.030:2.125-.274*t;
    const z=knot?.079+.046*Math.sin(t*Math.PI):.073+.091*Math.sin(t*Math.PI*.80);
    const rad=(knot?.014:.017)*(.97-.68*t);
    path.push([[Math.cos(a)*rr+(knot?0:.024*t),y+Math.sin(a)*rr*(knot?.51:.29),z+Math.sin(a)*rr*.77],rad,rad*.89]);
   }sweeps.push(path);
  }
 }
 if(sweeps.length)buildSweeps(bone,sweeps,hmat,'Fitted hair sweeps · '+r.hair,origin,map);else hmat.dispose();
 }
 const strength=profiles[r.lineage]?.tusk??0;
 if(strength){
  const mat=new THREE.MeshStandardMaterial({color:'#d6c5a1',vertexColors:true,roughness:.48}),teeth=[];
  for(const s of [-1,1]){
   const size=.76+.22*strength;const path=[];
   for(let i=0;i<=9;i++){
    const t=i/9;path.push([[s*(.031+.026*t),1.903+(t*t*.079)*strength,-.085-.043*Math.sin(t*1.89)*size],
      (.0108-.0105*t)*size,(.0102-.0099*t)*size]);
   }teeth.push(path);
  }
  buildSweeps(bone,teeth,mat,'Curved keratin · fitted mouth sockets',origin,map);
 }
}
export function createFoundryCharacter(input,{profiles=LINEAGES,solveIK,details=true,sourceOverride,hairMode,hairLod='hero'}={}){
 const variant=hairMode??(input.age!==undefined||input.proportionModel==='age-driven-v3'||input.hairAxes?'procedural':'legacy');
 const source=sourceOverride??createCharacterSurface(input,{profiles,hairSurface:details?variant:'legacy'});
 const motion=source.recipe.age===undefined?null:createMotionProfile(source.recipe.age,source.recipe.seed,source.fit.height);
 const unit=createArticulatedFighter({sourceOverride:source,customEyes:true,solveIK,motion});
 unit.scene.name=profiles[source.recipe.lineage].label+' · Character Foundry';
 unit.scene.userData.characterRecipe=source.recipe;
 if(details){fitEyes(unit,source);accessories(source.recipe,source,unit,profiles,variant,hairLod);}
 function dispose(){
  const mats=new Set();unit.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  for(const m of mats)m.dispose();
  unit.skeleton.dispose();unit.scene.removeFromParent();
 }
 return {...unit,recipe:source.recipe,fit:source.fit,motion,dispose};
}
export function bakeCharacterClips(unit,{fps=24}={}){
 const clips=[];
 for(const [name,action,speed,basePeriod] of (unit.motion?MOTION_ACTIONS:[['Idle','idle',0,1],['Walk','walk',2.4,1],['Run','run',3.8,1]])){
  const period=basePeriod*(speed?(unit.motion?.cycle??1):1),steps=Math.ceil(period*fps),step=period/steps;
  const oneShot=unit.motion&&['Dodge','Jump','Land','Strike'].includes(name);
  unit.reset();const sample={x:0,y:0,z:0,vx:0,vz:-speed,heading:0,grounded:true};
  for(let i=0;i<Math.round(fps*2.0);i++)unit.update({dt:step,state:sample,action:oneShot?'idle':action});
  const times=[],tracks=[],p=new Map(),q=new Map();for(const b of unit.bones.values()){p.set(b,[]);q.set(b,[]);}
  for(let i=0;i<=steps;i++){
   const t=i*step;
   if(oneShot)unit.update({dt:step,state:{...sample,grounded:action!=='jump'},action:t/period>.68&&action!=='light_attack'?'idle':action,attack:action==='light_attack'?previewAttack(Math.min(t,1.19999)):undefined});
   times.push(t);
   for(const b of unit.bones.values()){p.get(b).push(...b.position.toArray());q.get(b).push(...b.quaternion.toArray());}
   if(!oneShot)unit.update({dt:step,state:sample,action});
  }
  for(const b of unit.bones.values()){
   const ps=p.get(b),qs=q.get(b);
   // Exact cyclic endpoint for editor loops; stabilize quaternion sign.
   if(!oneShot){ps.splice(-3,3,...ps.slice(0,3));qs.splice(-4,4,...qs.slice(0,4));}
   tracks.push(new THREE.VectorKeyframeTrack(b.name+'.position',times,ps));
   tracks.push(new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,qs));
  }
  clips.push(new THREE.AnimationClip(name,period,tracks));
 }
 unit.reset();return clips;
}
