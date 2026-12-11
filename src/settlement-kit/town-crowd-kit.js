import * as T from 'three';
import {createAnatomicalSurface} from '../animation/anatomical-surface.js';
import {createCharacterSurface,SKINS,HAIR_COLORS} from '../character-kit/index.js';
import {buildingContact} from './architecture-kit.js';
import {createTownPopulation,decideResident,residentRoutine} from './population-kit.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),stepAngle=(a,b,d)=>a+clamp(Math.atan2(Math.sin(b-a),Math.cos(b-a)),-d,d);
const n=(x,j=0)=>(Math.imul(x^Math.imul(j+5,0x319cdd),1103515245)>>>0)/2**32;
const roles={
 smith:'forge',dyer:'hearth',baker:'hearth',trader:'scout',carpenter:'warden',
 herbalist:'scout',mason:'warden',weaver:'hearth',porter:'warden',scout:'scout',
 woodcutter:'forge','knot-keeper':'hearth',
};
const cloth=['#655542','#49666a','#796852','#747c62','#623d43','#8c6862','#3a4f59','#65635e'];
export function planTownBuildings(seed,routes,existing=[],sites=[]){
 const segments=[];
 for(const lane of routes)for(let i=1;i<lane.points.length;i++){
  const [x,,z]=lane.points[i-1],[u,,v]=lane.points[i],dx=u-x,dz=v-z,L=dx*dx+dz*dz;
  if(L>0)segments.push([x,z,dx,dz,L,lane.width??1.3]);
 }
 const hints=[[-18,-9],[-14,-14],[-22,-14],[-22,7],[-16,7],[-9,14],[-3,17],[4,12],[11,12],[17,12],[18,4],[23,0],[16,-5],[21,-13],[18,-19],[-9,19]];
 const all=[...existing],added=[];
 for(const [i,[bx,bz]] of hints.entries()){
  const w=3.0+n(seed,i*3)*1.6,d=2.9+n(seed,i*3+1)*1.1;
  for(const [ox,oz] of [[0,0],[2,2],[-2,2],[2,-2],[-2,-2],[3,0],[-3,0]]){
   const x=bx+ox,z=bz+oz;
   if(all.some(b=>Math.abs(x-b.x)<(w+b.w)*.5+1.35&&Math.abs(z-b.z)<(d+b.d)*.5+1.35))continue;
   if(sites.some(s=>Math.abs(s.x-x)<w*.5+1.2&&Math.abs(s.z-z)<d*.5+1.2))continue;
   let reserve=true;
   for(const [a,b,dx,dz,L,width] of segments){
    const t=clamp(((x-a)*dx+(z-b)*dz)/L),sx=a+dx*t,sz=b+dz*t;
    if(Math.hypot(x-sx,z-sz)<Math.hypot(w,d)*.5+width+.8){reserve=false;break;}
   }
   if(!reserve)continue;
   const kind=i%3===1?'shelter':'cabin',r={id:'ward-'+(i+1),kind,x,z,w,d,seed:(seed+159*i)>>>0,
    rise:.94+n(seed,816+i)*.55,wall:1.99+n(seed,1020+i)*.48,color:cloth[i%cloth.length]};
   added.push(r);all.push(r);break;
  }
 }
 return added;
}
function materialForTown(){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 townMotion; attribute vec4 townFit; attribute vec3 townSkin; attribute vec3 townCloth; attribute vec3 townHair; attribute float garment; attribute float scalp;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
   #if defined(USE_COLOR)
    vColor.rgb*=mix(mix(townSkin,townCloth,garment),townHair,scalp);
   #endif`);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float side=transformed.x>=0.0?1.0:-1.0;
   float hip=townFit.x, shoulder=townFit.y, head=townFit.z;
   float limb=1.0-smoothstep(hip-0.14,hip+0.06,transformed.y);
   float arm=smoothstep(0.21,0.40,abs(transformed.x))*smoothstep(hip-0.18,hip+0.09,transformed.y)*(1.0-smoothstep(shoulder-0.02,shoulder+0.15,transformed.y));
   float reach=clamp((hip-transformed.y)/max(hip,0.3),0.0,1.0);
   float phase=townMotion.x,pace=townMotion.y;
   float stepZ=cos(phase)*side;
   transformed.z+=limb*stepZ*0.225*pace*reach;
   transformed.y+=limb*max(0.0,sin(phase)*side)*0.13*pace*reach;
   transformed.z-=arm*stepZ*0.13*pace;
   float breath=sin(phase*0.24+townFit.w);
   float high=smoothstep(hip,head,transformed.y);
   transformed.x+=high*0.017*breath*(1.0-pace);
   transformed.y+=high*0.010*breath+abs(sin(phase))*pace*0.019;
   float gesture=townMotion.z;
   float attention=townMotion.w;
   transformed.y+=arm*gesture*(side>0.0?0.37:0.10);
   transformed.z-=arm*gesture*(side>0.0?0.28:0.075);
   transformed.z+=high*attention*0.15;
  `);
 };
 return material;
}
function compactSkin(surface,step=.087){
 const cells=new Map(),verts=surface.positions,map=[],groups=[];
 for(let i=0;i<verts.length;i+=3){
  const p=[verts[i],verts[i+1],verts[i+2]],id=p.map((v,j)=>Math.floor((v+[.014,.006,.025][j])/step)).join(':');
  let g=cells.get(id);if(!g){g={k:groups.length,sum:[0,0,0],n:0};groups.push(g);cells.set(id,g);}
  for(let j=0;j<3;j++)g.sum[j]+=p[j];g.n++;map.push(g.k);
 }
 const seen=new Set(),index=[];
 for(let i=0;i<surface.indices.length;i+=3){
  const tri=surface.indices.slice(i,i+3).map(j=>map[j]);
  if(new Set(tri).size<3)continue;
  const stamp=[...tri].sort((a,b)=>a-b).join(',');if(seen.has(stamp))continue;
  seen.add(stamp);index.push(...tri);
 }
 return {position:new Float32Array(groups.flatMap(g=>g.sum.map(v=>v/g.n))),index};
}
function groupedPeople(root,residents,sample){
 const base=createAnatomicalSurface({spacing:.04}),groups=[],material=materialForTown(),tmp=new T.Object3D();
 const geometryCache=new Map();
 const ageTier=age=>age<33?0:age<52?1:age<67?2:3;
 const geometry=(type,build)=>{
  const key=type+':'+build;if(geometryCache.has(key))return geometryCache.get(key);
  const s=createCharacterSurface({age:[25,44,60,75][type],seed:1161,lineage:'human',build,skin:'brown',hair:'crop',hairColor:type>1?'silver':'black',outfit:'warden',
   axes:{height:1.765}}, {baseOverride:base});
  const raw=new T.BufferGeometry();
  const simplified=compactSkin(s);
  raw.setAttribute('position',new T.BufferAttribute(simplified.position,3));
  const mask=new Float32Array(simplified.position.length/3),scalp=new Float32Array(simplified.position.length/3),tint=new Float32Array(simplified.position.length);
  for(let i=0;i<mask.length;i++){
   const x=Math.abs(simplified.position[i*3]),y=simplified.position[i*3+1]/s.fit.height;
   const garment=y<.725&&!(x>.263&&y>.36&&y<.64)?1:0;
   mask[i]=garment;scalp[i]=clamp((y-.953)/.025);
   const f=garment?(y<.12?.38:y<.475?.58:.91):1;
   tint.set([f,f*.98,f*.948],i*3);
  }
  raw.setAttribute('scalp',new T.BufferAttribute(scalp,1));raw.setAttribute('garment',new T.BufferAttribute(mask,1));raw.setAttribute('color',new T.BufferAttribute(tint,3));
  raw.setIndex(simplified.index);raw.computeVertexNormals();raw.computeBoundingSphere();
  const proto={raw,height:s.fit.height,hip:s.fit.hipY,head:s.fit.headY,shoulder:s.fit.headY-(s.fit.height-s.fit.headY)*1.17};
  geometryCache.set(key,proto);return proto;
 };
 for(let tier=0;tier<4;tier++)for(const [b,body] of ['lean','broad'].entries()){
  const rows=residents.filter(r=>ageTier(r.age)===tier&&Math.floor(n(r.seed,3)*2)===b);
  if(!rows.length)continue;const g=geometry(tier,body),geo=g.raw.clone(),count=rows.length;
  const arr=Array.from({length:5},(_,i)=>new Float32Array(count*[4,4,3,3,3][i]));
  for(const [i,attr] of ['townMotion','townFit','townSkin','townCloth','townHair'].entries())
   geo.setAttribute(attr,new T.InstancedBufferAttribute(arr[i],[4,4,3,3,3][i]).setUsage(i===0?T.DynamicDrawUsage:T.StaticDrawUsage));
  const mesh=new T.InstancedMesh(geo,material,count);mesh.name='Town age '+tier+' / '+body;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;root.add(mesh);
  const live=rows.map((r,i)=>{
   const height=clamp(r.style.height/g.height,.86,1.14);
   arr[1].set([g.hip,g.shoulder,g.head,n(r.seed,88)*7],4*i);
   arr[2].set(new T.Color(SKINS[r.style.skin]??'#a77d59').toArray(),3*i);
   arr[3].set(new T.Color(r.palette.cloth??cloth[i%cloth.length]).toArray(),3*i);
   arr[4].set(new T.Color(r.style.hair==='bald'?SKINS[r.style.skin]:HAIR_COLORS[r.style.hairColor]??'#292527').lerp(new T.Color('#979397'),r.style.hair==='bald'?0:clamp((r.age-48)/55)).toArray(),3*i);
   return {r,x:r.x,z:r.z,y:sample(r.x,r.z),angle:n(r.seed,11)*Math.PI*2,phase:n(r.seed,39)*Math.PI*2,
    stride:0,gesture:0,attention:0,mood:{action:'rest',changedAt:0},height,width:.88+.23*n(r.seed,17),i,mesh,geo};
  });
  groups.push({mesh,live,motion:arr[0]});
 }
 return {groups,people:groups.flatMap(g=>g.live),tmp,triangles:[...groups].reduce((t,g)=>t+(g.mesh.geometry.index.count/3)*g.live.length,0)};
}
export function mountTownCrowd({root,seed,count=250,leadCount=4,routes=[],obstacles=[],sampleHeight,runeSites=[]}){
 const extra=planTownBuildings(seed,routes,obstacles,runeSites),buildings=[...obstacles,...extra];
 const spec=createTownPopulation(seed,{count,routes,obstacles:[...buildings,...runeSites.map(s=>({...s,w:6,d:6}))]});
 const {groups,people,tmp,triangles}=groupedPeople(root,spec.residents.slice(leadCount),sampleHeight);
 let timer=0,previous=0,castUntil=-1,magic=null,spoken=null,talkUntil=0,reactions={},moving=0;
 const pickAround=(from,target)=>{
  // Try a short corner bypass for each solid envelope crossed by the segment.
  for(const b of buildings){
   if(b.kind!=='cabin')continue;
   const L=dist(from,target);if(L<.6)break;
   const rig={x:b.w*.5+.46,z:b.d*.5+.46};let hit=false;
   const step=Math.ceil(L/.8);
   for(let i=1;i<step;i++){
    const x=mix(from.x,target.x,i/step),z=mix(from.z,target.z,i/step);
    if(Math.abs(x-b.x)<rig.x&&Math.abs(z-b.z)<rig.z){hit=true;break;}
   }
   if(!hit)continue;
   const corners=[-1,1].flatMap(s=>[-1,1].map(t=>({x:b.x+s*(rig.x+.19),z:b.z+t*(rig.z+.19)})));
   const best=corners.filter(c=>dist(c,from)>.58).sort((a,c)=>dist(a,from)+dist(a,target)-dist(c,from)-dist(c,target))[0];
   if(best)return best;
  }
  return target;
 };
 function update(s,dt,{cast,e}={}){
  timer+=Math.max(0,dt);
  if(cast){magic=cast;castUntil=timer+2.8;}
  if(!(timer-previous>.085)&&!e&&dt!==0)return;
  const delta=dt===0?0:Math.min(.26,Math.max(.085,timer-previous));previous=timer;
  const stats={},closest=people.reduce((a,p)=>dist(p,s)<(a?dist(a,s):2.48)?p:a,null);
  if(e&&closest){spoken=closest;talkUntil=timer+4.0;}
  moving=0;
  const speed=Math.hypot(s.vx||0,s.vz||0);
  for(const g of groups)for(const p of g.live){
   const r=p.r,i=p.i,here=dist(p,s),talk=spoken===p&&timer<talkUntil;
   const action=decideResident(r,{time:timer,distance:here,approachSpeed:speed,magic:timer<castUntil?magic:null,interacting:talk},p.mood);
   if(action!==p.mood.action)p.mood={action,changedAt:timer};
   stats[action]=(stats[action]??0)+1;
   const schedule=residentRoutine(r,timer);
   const approach=action==='work'||action==='walk'||action==='rest'||action==='socialize';
   let goal=approach?schedule.anchor:p;
   if(action==='make-way'||action==='recoil'){
    const x=p.x-s.x,z=p.z-s.z,L=Math.hypot(x,z)||1,escape=action==='recoil'?.72:.59;
    goal={x:p.x+x/L*escape,z:p.z+z/L*escape};
   }
   if(approach&&(timer>p.pathExpires||p.pathGoal!==goal.id||p.waypoint===undefined)){
    p.waypoint=pickAround(p,goal);p.pathExpires=timer+1.0+n(r.seed,2);p.pathGoal=goal.id;
   }
   if(approach&&p.waypoint!==undefined&&dist(p,p.waypoint)>.38)goal=p.waypoint;
   const distance=dist(p,goal),move=distance>.22;
   if(move){
    const workSpeed=(.70+r.traits.decisiveness*.59)*(action==='recoil'?1.32:1),pace=Math.min(distance,workSpeed*delta);
    const ux=(goal.x-p.x)/distance,uz=(goal.z-p.z)/distance;
    const candidate=buildingContact(buildings,{x:p.x+ux*pace,z:p.z+uz*pace,y:p.y},{x:ux,z:uz,y:0},p).position;
    if(dist(candidate,p)<.014)p.pathExpires=0;
    p.x=candidate.x;p.z=candidate.z;moving++;
    p.angle=stepAngle(p.angle,Math.atan2(-ux,-uz),delta*2.4);
   }else if(!approach&&here<12){
    p.angle=stepAngle(p.angle,Math.atan2(-(s.x-p.x),-(s.z-p.z)),delta*(1.5+r.traits.decisiveness));
   }
   const slope=sampleHeight(p.x,p.z);
   p.y=mix(p.y,slope,.57);
   p.phase+=delta*(move?4.8+r.style.gesture*1.65:2.4);
   p.stride=mix(p.stride,move?1:0,.34);
   const gift=action==='work'?(.30+.28*Math.sin(p.phase*1.9))*r.style.gesture:action==='greet'?.65+.23*Math.sin(p.phase*4):action==='talk'?.45+.25*Math.sin(p.phase*2):action==='inspect-magic'?.23:0;
   p.gesture=mix(p.gesture,gift,.36);
   const attention=action==='inspect-magic'?-.25:action==='recoil'?.44:action==='rest'?.12:0;
   p.attention=mix(p.attention,attention,.3);
   const visible=here<68?1:.001;
   tmp.position.set(p.x,p.y,p.z);tmp.rotation.y=p.angle;tmp.scale.set(p.width*visible,p.height*visible,(.96+.12*n(r.seed,6))*visible);
   tmp.updateMatrix();g.mesh.setMatrixAt(i,tmp.matrix);
   g.motion.set([p.phase,p.stride,p.gesture,p.attention],i*4);
  }
  for(const g of groups){g.mesh.instanceMatrix.needsUpdate=true;g.mesh.geometry.getAttribute('townMotion').needsUpdate=true;}
  reactions=stats;
 }
 update({x:0,z:0,vx:0,vz:0},0);
 return {spec,leads:spec.residents.slice(0,leadCount),extra,buildings,update,report:()=>({count:people.length,profiles:spec.graphSignature,sites:spec.sites.length,animated:people.length,moving,
  drawGroups:groups.length,triangles,reactions}),near(s,r=2.4){
   let best=null,b=r;for(const p of people){const d=dist(s,p);if(d<b){best=p;b=d;}}return best?.r??null;
  },voice:()=>spoken&&timer<talkUntil?spoken.r:null};
}
