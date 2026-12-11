import {hillFinish,applyHillColor} from './r21-hill-finish.js';
import {makeR7Rock} from './r7-rock-kit.js';
import {fittedEnemyGeometry} from './r14-fitted-mesh.js';
import {createLongStations,longStage} from './r14-long-geography.js';
import {peekSpruceCards,spruceCardBatch} from './r14-spruce-cards.js';
// Stream kit: the world is sampled by stateless absolute keys. This module owns
// resident render groups, not saved progression or the authoritative physics tick.
import * as T from 'three';
import {createWorldFields} from './r9-world-fields.js';
import {forestSpruce,shrubGeometry,thicketMaterial} from './thicket-mesh-kit.js';
import {octaveNoise} from './kit-noise.js';
import {clipEdge,makeWarmCache,planPatches,stageFor} from './r11-stream-policy.js';
import {r11GroundAppearance} from './r11-landmark-kit.js';
import {createR11WaterKit} from './r11-water-kit.js';
import {foliageGeometry,standTraits,applyFoliagePose} from './r11-foliage-kit.js';

export const PATCH_SIZE=48;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
const lerp=(a,b,t)=>a+(b-a)*t;
const ownHash=(a,b,k=0)=>{const h=Math.imul(a^k,374761393)+Math.imul(b,668265263);return ((Math.imul(h^(h>>>13),1274126177)>>>0)%65521)/65521;};
const profiles=[
 {segments:16,radius:1,seam:34,gateway:false,marks:0,water:false,shore:false,deck:false,scatter:0,budget:1,labels:false},
 {segments:16,radius:1,seam:28,gateway:false,marks:0,water:false,shore:false,deck:false,scatter:0,budget:1,labels:false},
 {segments:16,radius:1,seam:28,gateway:true,marks:16,water:false,shore:false,deck:false,scatter:0,budget:1,labels:false},
 {segments:16,radius:1,seam:28,gateway:true,marks:16,water:true,shore:false,deck:false,scatter:0,budget:1,labels:false},
 {segments:24,radius:1,seam:28,gateway:true,marks:14,water:true,shore:true,deck:false,scatter:0,budget:1,labels:false},
 {segments:24,radius:1,seam:26,gateway:true,marks:14,water:true,shore:true,deck:true,scatter:0,budget:1,labels:false},
 {segments:24,radius:2,seam:26,gateway:true,marks:12,water:true,shore:true,deck:true,scatter:0,budget:1,labels:false},
 {segments:24,radius:2,seam:26,gateway:true,marks:12,water:true,shore:true,deck:true,scatter:5,budget:1,labels:false},
 {segments:24,radius:2,seam:25,gateway:true,marks:12,water:true,shore:true,deck:true,scatter:7,budget:2,labels:false},
 {segments:32,radius:2,seam:24,gateway:true,marks:10,water:true,shore:true,deck:true,scatter:7,budget:2,labels:true}
];
export const streamProfile=(pass=10)=>profiles[clamp(Math.trunc(Number(pass)||10),1,10)-1];

export function patchAddress(x,z,size=PATCH_SIZE){return [Math.floor(x/size),Math.floor(z/size)];}
export function sampleR9Boundary({limit,authoredHeight,entry,field,profile=streamProfile()}){
 if(!entry?.every(Number.isFinite)||!Number.isFinite(limit)||limit<=0)throw new TypeError('Authored seam needs finite bounds and gateway');
 const [startX,,startZ]=entry;
 const targetZ=-limit-22;
 const targetX=field.pathCenter(targetZ);
 // The north gateway joins the existing first relic route without changing any
 // authored waypoints. World trail and camp heights join through a smooth collar.
 const connectorX=z=>{
  const t=smooth((startZ-z)/(startZ-targetZ));
  return lerp(startX,targetX,t);
 };
 const connector=(x,z)=>profile.gateway&&z<=startZ+1&&z>=targetZ-1?Math.abs(x-connectorX(z)):Infinity;
 return {
  connectorX,connector,entry,limit,targetZ,
  at(x,z){
   const edge=Math.max(Math.abs(x),Math.abs(z))-limit;
   if(edge<=0){
    const y=authoredHeight(x,z);
    return {height:y,groundHeight:y,renderedGround:y,pathDistance:connector(x,z),pathWidth:1.35,edge:0,wet:false,bridge:false,region:'authored'};
   }
   const raw=field.sample(x,z),blend=smooth(edge/profile.seam);
   const foundation=blend<1?authoredHeight(clamp(x,-limit,limit),clamp(z,-limit,limit)):0;
   const height=lerp(foundation,raw.height,blend),groundHeight=lerp(foundation,raw.groundHeight,blend);
   const j=connector(x,z),routeNear=Number.isFinite(j);
   const wet=Boolean(profile.water&&raw.wet&&blend>.42&&raw.waterHeight>groundHeight+.015);
   const bridge=Boolean(profile.deck&&raw.bridge&&wet&&height>groundHeight+.10);
   // Never binary-switch geometry from the deck down to the carved riverfloor.
   // A continuous cross-channel blend keeps banks intact under a separate deck.
   const riverBank=profile.deck?1-smooth((raw.riverDistance-raw.riverWidth*.73)/(raw.riverWidth*1.12)):0;
   const renderedGround=lerp(height,groundHeight,riverBank);
   const pathDistance=Math.min(j,raw.pathDistance),pathWidth=routeNear&&j<=raw.pathDistance?1.35:raw.pathWidth;
   return {...raw,rawHeight:raw.height,height,groundHeight,renderedGround,edge:blend,pathDistance,pathWidth,wet,bridge,
    waterHeight:raw.waterHeight,region:'wilderness'};
  }
 };
}
const walk=(a,b)=>Math.min(Math.max(a,.15),b);
export function wildernessPace(s){
 if(s.region==='authored')return 1;
 if(s.bridge)return 1;
 if(s.wet)return .53;
 return s.pathDistance<=s.pathWidth+.24?1:.88;
}
const tileKey=(x,z)=>x+':'+z;
function skipAuthored(ix,iz,limit){
 const x=ix*PATCH_SIZE,z=iz*PATCH_SIZE;
 return x>=-limit&&x+PATCH_SIZE<=limit&&z>=-limit&&z+PATCH_SIZE<=limit;
}
const ownedGroup=(group)=>{
 group.parent?.remove(group);
 group.traverse(o=>{if(o.userData.r9OwnGeometry)o.geometry?.dispose();o.dispose?.();});
};
function gridTriangle(nx,i,j,idx){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d);}
const palette={
 moss:'#688071',stone:'#5e6c73',snow:'#a3b3ad',sand:'#858375',wet:'#435a60',trail:'#776d55',wood:'#776859',water:'#44868a',beacon:'#f5ca74'
};
function builtin(region){
 const winter=new T.Color(region.colors[2]),bed=new T.Color(region.colors[0]);
 return {ground:bed.clone().lerp(new T.Color(palette.moss),.64),stone:new T.Color(palette.stone),winter,
 trail:new T.Color(palette.trail),gravel:new T.Color('#98856c'),bank:new T.Color(palette.sand),bankPebble:new T.Color('#657479'),wet:new T.Color(palette.wet)};
}
const districtColors=new Map(),mixTint=new T.Color();
const tintHex=hex=>{if(!districtColors.has(hex))districtColors.set(hex,new T.Color(hex));return districtColors.get(hex);};
function terrainColor(s,x,z,colors,profile,stage,seed,longPass){
 const f=.5+.5*octaveNoise(519,x*.23,z*.23,3);
 const snow=clamp(.10+s.height*.038,0,.48),scar=clamp((s.erosion??0)*.19,0,.55);
 const c=colors.ground.clone().lerp(colors.stone,scar).lerp(colors.winter,snow);
 if(longPass>=4&&s.districtTintA)c.lerp(mixTint.copy(tintHex(s.districtTintA)).lerp(tintHex(s.districtTintB),s.districtTintPhase),s.districtTintBlend);
 const strip=1-smooth((s.pathDistance-(s.pathWidth-.43))/.85);
 const groundDetail=stage?r11GroundAppearance({x,z,seed,bladeHeight:s.height,biome:s.biome,riverDistance:s.riverDistance,riverWidth:s.riverWidth,pathDistance:s.pathDistance,pathWidth:s.pathWidth},stage):null;
 if(profile.shore&&Number.isFinite(s.riverDistance)){
  const sand=1-smooth((Math.abs(s.riverDistance-s.riverWidth)-.06)/2.6);
  const shore=s.wet?colors.wet:groundDetail?colors.bank.clone().lerp(colors.bankPebble,groundDetail.bankSorting*.45).lerp(colors.wet,(groundDetail.wetness??0)*.31):colors.bank;
  c.lerp(shore,sand*.55);
 }
 const worn=groundDetail?colors.trail.clone().lerp(colors.gravel,groundDetail.trailWear*.46):colors.trail;
 c.lerp(worn,strip*(s.bridge?.28:.91));
 if(groundDetail)c.lerp(colors.winter,groundDetail.frost*.18);
 return c.multiplyScalar((.78+f*.34)*(groundDetail?.tintScale??1));
}
function geometry(points,colors,indices,normals){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(indices)g.setIndex(indices);
 if(normals)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));else g.computeVertexNormals();
 g.computeBoundingSphere();return g;
}
function meshOwned(g,mat){const m=new T.Mesh(g,mat);m.userData.r9OwnGeometry=true;return m;}
function clipTri(a,b,c,key,canonical){
 let poly=[],arr=[a,b,c];
 for(let i=0;i<3;i++){
  const old=arr[i],next=arr[(i+1)%3],va=old[key],vb=next[key];
  if(va>=0)poly.push(old);
  if((va>=0)!==(vb>=0)){
   const t=va/(va-vb);
   const v=canonical?clipEdge(old,next,key):{x:lerp(old.x,next.x,t),z:lerp(old.z,next.z,t),water:lerp(old.water,next.water,t),top:lerp(old.top,next.top,t)};
   poly.push(v);
  }
 }
 return poly;
}
export function createR9Stream({root,region,authoredHeight,seed,pass=10,field,streamPass=5,waterQuality,longPass=0}){
 pass=clamp(Math.trunc(Number(pass)||10),1,10);longPass=longStage(field?.longPass??longPass);field=field??createWorldFields({seed,pass,longPass});
 const profile=streamProfile(pass),limit=region.terrain.lim,size=PATCH_SIZE;
 const stage=pass===10?stageFor(streamPass):0,warm=makeWarmCache(stage>=3?8:0);
 if(limit%size)throw Error('R9 patch grid and authored region must share a boundary lattice');
 const boundary=sampleR9Boundary({limit,authoredHeight,entry:region.routes[0].points.at(-1),field,profile}),at=boundary.at;
 const routes=createLongStations({seed:field.seed,at,field,stage:longPass});
 const hillPass=typeof location==='undefined'?0:Math.max(0,Math.min(3,Number(new URLSearchParams(location.search).get('landforms'))||0));
 const hillColors={stone:new T.Color('#6e7069'),moss:new T.Color('#535945'),frost:new T.Color(region.colors[2])};
 const style=builtin(region),holder=new T.Group();holder.name='R9 • streamed wilderness';root.add(holder);
 const groundMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0});
 const waterMat=new T.MeshStandardMaterial({color:'#50878e',roughness:.36,metalness:.23,side:T.DoubleSide,vertexColors:true,
  depthWrite:true,emissive:'#18343d',emissiveIntensity:.17});
 // The waves change highlights, not physics. Object-local XZ is phase-shifted
 // by the grid snapped origin so adjacent patches share identical water motifs.
 const clock={value:0};
 waterMat.onBeforeCompile=shader=>{
  shader.uniforms.r9RiverTime=clock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 r9RiverPosition;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nr9RiverPosition=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float r9RiverTime;\nvarying vec3 r9RiverPosition;')
   .replace('#include <color_fragment>',`#include <color_fragment>
   float r9l=sin(r9RiverPosition.x*2.43+r9RiverPosition.z*.74-r9RiverTime*1.66)+sin(r9RiverPosition.z*3.61+r9RiverPosition.x*.55-r9RiverTime*.92);
   diffuseColor.rgb*=.86+max(-.11,r9l*.057);`);
 };
 waterMat.customProgramCacheKey=()=> 'roj-r9-water1';
 const quality=['fast','low'].includes(waterQuality)?'low':['cinema','high'].includes(waterQuality)?'high':'balanced';
 // The river field lowers the water plane with increasing x. Ripple direction follows that actual downhill grade.
 const riverKit=stage?createR11WaterKit({pass:stage,quality,flow:[1,0],depthAttribute:true}):null;
 const treadMat=new T.MeshStandardMaterial({color:style.trail,roughness:.95,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const deckMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0,side:T.DoubleSide});
 const pierMat=new T.MeshStandardMaterial({color:'#746656',roughness:.92});
 const wood=new T.Color(palette.wood);
 const markMat=new T.MeshStandardMaterial({color:0x74685a,roughness:.96});
 const beadMat=new T.MeshStandardMaterial({color:0xffd990,emissive:0x996528,emissiveIntensity:1.2,roughness:.62});
 const ridgeBeadMat=new T.MeshStandardMaterial({color:0x9eddd8,emissive:0x397977,emissiveIntensity:.9,roughness:.62});
 const flagMat=new T.MeshStandardMaterial({color:0x997b4d,emissive:0x3f2511,emissiveIntensity:.45,roughness:.88});
 const rockMat=new T.MeshStandardMaterial({color:'#697b83',roughness:.92});
 const plants=thicketMaterial(),post=new T.CylinderGeometry(.12,.22,.69,5),bead=new T.IcosahedronGeometry(.092,0);
 const stone=new T.DodecahedronGeometry(.8,0),tree=forestSpruce((seed??8)%10,true),shrub=shrubGeometry((seed??3)%15,true);
 const sign=new T.BoxGeometry(.60,.24,.085),pierGeo=new T.BoxGeometry(.16,1,.18);
 const stationPlinth=longPass>=4?makeR7Rock(31,1):null;
 const stationShaft=longPass>=4?makeR7Rock(19,1):null;
 const stationRing=longPass>=4?fittedEnemyGeometry('panel','waystone.inlay').clone():null;
 const stationLamp=longPass>=4?fittedEnemyGeometry('diamond','waystone.lamp').clone():null;
 const stationGlow=longPass>=4?new T.MeshStandardMaterial({color:region.colors[3],emissive:region.colors[3],emissiveIntensity:.33,roughness:.63}):null;
 const cases=new Map(),registeredColliders=new Set(),tmp=new T.Object3D();
 let pose=null,queue=[],newCount=0,removed=0,riverPatches=0,bridgePatches=0,markerCount=0,plantCount=0,peak=0,
  previous=null,heading=null,lastPlan=null,distantStations=0,replans=0,spruceCards=0,waterTriangles=0,wetTiles=0,latticeMisses=0,rebatches=0;
 if(profile.gateway){
  const p=[],c=[],id=[],color=style.trail.clone(),n=30,offset=.045,z0=boundary.entry[2]-.55,z1=-limit;
  for(let j=0;j<=n;j++){
   const z=lerp(z0,z1,j/n),x=boundary.connectorX(z);
   for(let i=0;i<=4;i++){
    const dx=(i/4-.5)*2.44;
    const shade=color.clone().multiplyScalar(.83+(1-Math.abs(dx)/1.23)*.19);
    p.push(x+dx,authoredHeight(x+dx,z)+offset,z);c.push(...shade);
   }
   if(j)for(let i=0;i<4;i++){
    const a=(j-1)*5+i,b=a+1,cc=a+5,d=cc+1;id.push(a,b,cc,b,d,cc);
   }
  }
  // Authored northward connector is laid onto native sampled triangles, not onto
  // an independently noisy heightfield. Its last nodes touch the generated patch.
  const ribbon=meshOwned(geometry(p,c,id),groundMat);ribbon.name='R9 northern gate footpath';ribbon.receiveShadow=true;holder.add(ribbon);
  for(const side of [-1,1]){
   const z=z0-2.2,x=boundary.connectorX(z)+side*1.68,st=new T.Mesh(post,markMat);
   st.position.set(x,authoredHeight(x,z)+.31,z);holder.add(st);
   const lm=new T.Mesh(bead,beadMat);lm.position.set(x,st.position.y+.39,z);holder.add(lm);
   if(profile.labels){
    const b=new T.Mesh(sign,flagMat);b.position.set(x,st.position.y+.17,z+.08);holder.add(b);
   }
  }
  for(let i=1;i*profile.marks<Math.abs(z1-z0)-1;i++){
   const z=z0-i*profile.marks,x=boundary.connectorX(z)+(i%2?.99:-.99)*1.42;
   const m=new T.Mesh(post,markMat);m.position.set(x,authoredHeight(x,z)+.32,z);holder.add(m);
   const t=new T.Mesh(bead,beadMat);t.position.set(x,m.position.y+.38,z);holder.add(t);
  }
 }
 function drawBatch(group,rows,geo,mat){
  if(!rows.length)return;
  const batch=new T.InstancedMesh(geo,mat,rows.length);
  for(const [i,p] of rows.entries()){
   tmp.position.set(p.x,p.y,p.z);tmp.rotation.set(0,p.turn??0,0);tmp.scale.setScalar(p.scale??1);tmp.updateMatrix();
   batch.setMatrixAt(i,tmp.matrix);
  }
  batch.computeBoundingSphere();batch.receiveShadow=true;group.add(batch);
 }
 function setFoliageTier(rec,tier){
  if(rec.foliageTier===tier)return;
  rec.foliageTier=tier;
  spruceCards-=rec.spruceCards??0;rec.spruceCards=0;
  if(rec.foliageVisual)ownedGroup(rec.foliageVisual);
  const visual=new T.Group();visual.name='R11 wilderness foliage tier '+tier;rec.group.add(visual);rec.foliageVisual=visual;
  for(const [kind,rows] of [['tree',rec.fir],['shrub',rec.brush]]){
   if(!rows.length)continue;
   // One draw per kind and tile, no randomized geometry ownership during LOD changes.
   const recipe=kind==='tree'?(seed??8)%10:(seed??3)%15;
   const packed=kind==='tree'&&tier===2&&longPass>=3?peekSpruceCards():null;
   const card=packed?spruceCardBatch(packed,recipe):null;
   const geo=card?.geometry??foliageGeometry(kind,recipe,tier,1),batch=new T.InstancedMesh(geo,card?.material??plants,rows.length);
   if(card){batch.userData.r14Card=true;rec.spruceCards=rows.length;spruceCards+=rows.length;}
   for(const [i,p] of rows.entries()){
    const instance={...p,kind,recipe},traits=standTraits({...instance,x:p.x+rec.ix*size,z:p.z+rec.iz*size},stage);
    applyFoliagePose(tmp,instance,traits);tmp.updateMatrix();batch.setMatrixAt(i,tmp.matrix);batch.setColorAt(i,traits.tint);
   }
   batch.computeBoundingSphere();batch.receiveShadow=!card;batch.castShadow=!card&&tier===0;visual.add(batch);
  }
  rebatches++;
 }
 const tierAt=(cx,cz,ix,iz)=>Math.max(Math.abs(cx-ix),Math.abs(cz-iz))<=1?0:2;
 function build(ix,iz,px,pz){
  const n=profile.segments,nx=n+1,step=size/n,ox=ix*size,oz=iz*size,points=[],rgb=[],idx=[],samples=[],id=tileKey(ix,iz);
  const group=new T.Group();group.position.set(ox,0,oz);group.name='R9 patch '+tileKey(ix,iz);
  // The boundary vertex coordinates and normals sample the absolute world. This is
  // essential: computeVertexNormals on each patch independently leaves a light seam.
  const normals=[],stride=n+3,lattice=(stage>=3?warm.get(id):null)??(stage?new Array(stride*stride):new Map());
  const fetch=(i,j)=>{
   if(stage){const key=(j+1)*stride+i+1;if(lattice[key]===undefined){lattice[key]=at(ox+i*step,oz+j*step);latticeMisses++;}return lattice[key];}
   const key=i+':'+j;
   if(!lattice.has(key)){lattice.set(key,at(ox+i*step,oz+j*step));latticeMisses++;}
   return lattice.get(key);
  };
  const surface=(i,j)=>fetch(i,j).renderedGround;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=ox+i*step,z=oz+j*step,s=fetch(i,j);
   const y=s.renderedGround;
   const dx=(surface(i+1,j)-surface(i-1,j))/(2*step),dz=(surface(i,j+1)-surface(i,j-1))/(2*step),ny=Math.hypot(dx,1,dz);
   const color=terrainColor(s,x,z,style,profile,stage,seed,longPass);
   if(hillPass)applyHillColor(color,hillColors,hillFinish(seed,x,z,{...s,height:y,dx,dz},hillPass));
   points.push(i*step,y,j*step);rgb.push(...color);normals.push(-dx/ny,1/ny,-dz/ny);
   const water=Number.isFinite(s.waterHeight)?s.waterHeight:y-.1,half=Math.max(0,s.riverWidth??0),dist=s.riverDistance??1000;
   samples.push({x:i*step,z:j*step,water,top:s.renderedGround,waterMask:profile.water?Math.min(half-dist,water-s.renderedGround-.03,(s.edge-.42)*5):-1});
   if(i<n&&j<n)gridTriangle(nx,i,j,idx);
  }
  const g=geometry(points,rgb,idx,stage?normals:null);
  if(!stage)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  const ground=meshOwned(g,groundMat);ground.receiveShadow=true;group.add(ground);
  const localWater=[],waterColors=[],depth=[];
  const intersectsWater=!stage||samples.some(v=>v.waterMask>=0);
  if(intersectsWater)wetTiles++;
  if(intersectsWater)for(let i=0;i<idx.length;i+=3){
   const [a,b,c]=[samples[idx[i]],samples[idx[i+1]],samples[idx[i+2]]];
   if(profile.water&&(!stage||a.waterMask>=0||b.waterMask>=0||c.waterMask>=0)){
    waterTriangles++;const p=clipTri(a,b,c,'waterMask',stage>=2);
    for(let j=1;j<p.length-1;j++)for(const v of [p[0],p[j],p[j+1]]){
     const f=.83+.19*octaveNoise(846, (ox+v.x)*.13,(oz+v.z)*.13,3);
     localWater.push(v.x,v.water+.02,v.z);waterColors.push(f*.73,f*.94,f);depth.push(Math.max(0,v.water-v.top));
    }
   }
  }
  if(localWater.length){
   const g=geometry(localWater,waterColors);if(riverKit)g.setAttribute('riverDepth',new T.Float32BufferAttribute(depth,1));
   const m=meshOwned(g,riverKit?.material??waterMat);m.name='R9 river water';m.receiveShadow=true;group.add(m);
  }
  // Use the actual terrain triangles, not a second heightfield, for
  // road draping. At a river, spanning boards have an independent load path.
  const tread=[],deck=[],deckColor=[],piers=[];
  const meshHeight=(x,z)=>{
   const gx=clamp((x-ox)/step,0,n),gz=clamp((z-oz)/step,0,n),i=Math.min(n-1,Math.floor(gx)),j=Math.min(n-1,Math.floor(gz)),u=gx-i,v=gz-j;
   const a=surface(i,j),b=surface(i+1,j),c=surface(i,j+1),d=surface(i+1,j+1);
   return u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d);
  };
  const drawPathSpan=(route,z,zNext,i)=>{
   const line=p=>route===0&&p>=boundary.targetZ&&p<=-limit?boundary.connectorX(p):field.pathCenter(p,route);
   const x=line(z),xNext=line(zNext);
   if(route&&Math.abs(x-field.pathCenter(z))<2.35)return;
   const l=at(x,z),r=at(xNext,zNext);
   if(l.region==='authored'&&r.region==='authored')return;
   const crossing=profile.deck&&(l.height-l.renderedGround>.35||r.height-r.renderedGround>.35)&&
      Math.min(l.riverDistance??999,r.riverDistance??999)<Math.max(l.riverWidth??0,r.riverWidth??0)+3.0;
   const w=clamp((l.pathWidth+r.pathWidth)*(crossing?.42:.32),.62,crossing?1.46:1.10);
   const width=p=>clamp(p.pathWidth*(.64+.18*smooth((p.height-p.renderedGround-.12)/.72)),.62,1.46);
   const wl=stage>=2?width(l):w,wr=stage>=2?width(r):w;
   const a=clamp(x-wl,ox,ox+size),b=clamp(x+wl,ox,ox+size),
     c=clamp(xNext-wr,ox,ox+size),d=clamp(xNext+wr,ox,ox+size);
   if((b-a)+(d-c)<.03)return;
   const v=(p,q,center)=>{
    const y=stage>=2?lerp(Math.max(at(p,q).height,meshHeight(p,q)),Math.max(center.height,meshHeight(p,q)),smooth((center.height-center.renderedGround-.12)/.72)):
      crossing?Math.max(center.height,meshHeight(p,q)):Math.max(at(p,q).height,meshHeight(p,q));
    return [p-ox,y+.043,q-oz];
   };
   const rows=[v(a,z,l),v(c,zNext,r),v(b,z,l),v(b,z,l),v(c,zNext,r),v(d,zNext,r)];
   for(const vtx of rows){
    if(crossing){
     deck.push(...vtx);
     const c=wood.clone().multiplyScalar(.84+.26*ownHash(iz*80+i,route,83));
     deckColor.push(...c);
    }else if(profile.labels)tread.push(...vtx);
   }
   if(crossing&&i%5===2&&l.height-l.renderedGround>1.10&&x>=ox&&x<ox+size){
    for(const side of [-.72,.72]){const px=x+side*w,py=at(px,z).renderedGround-.07,span=l.height-py;
     if(span>.32)piers.push({x:px-ox,y:py+span*.5,z:z-oz,h:span});}
   }
  };
  if(profile.deck||profile.labels)for(let j=0;j<80;j++){
   const z=oz+j*size/80,zNext=oz+(j+1)*size/80;
   drawPathSpan(0,z,zNext,j);
   if(pass>=9)drawPathSpan(1,z,zNext,j);
  }
  if(tread.length){
   const m=meshOwned(geometry(tread),treadMat);m.name='R9 trail tread';m.receiveShadow=true;group.add(m);
  }
  if(deck.length){
   const m=meshOwned(geometry(deck,deckColor),deckMat);m.name='R9 ford bridge';m.receiveShadow=true;group.add(m);
   registeredColliders.add(m);
   if(piers.length){
    const columns=new T.InstancedMesh(pierGeo,pierMat,piers.length);
    for(const [i,row] of piers.entries()){
     tmp.position.set(row.x,row.y,row.z);tmp.rotation.set(0,.12,0);tmp.scale.set(1,row.h,1);tmp.updateMatrix();columns.setMatrixAt(i,tmp.matrix);
    }
    columns.computeBoundingSphere();columns.receiveShadow=true;group.add(columns);
   }
  }
  const marks=[],buds=[],ridgeBuds=[];
  if(profile.marks)for(let z=Math.ceil(oz/profile.marks)*profile.marks;z<oz+size;z+=profile.marks){
   for(let route=0;route<(pass>=9?2:1);route++){
    if(route&&field.branch?.(z)&&!field.branch(z).distinct)continue;
    const px=field.pathCenter(z,route);if(!Number.isFinite(px))continue;
    const side=ownHash(Math.floor(z/profile.marks),route,17)>.5?1:-1;
    const p=at(px,z),x=px+side*(p.pathWidth+.38);
    if(p.pathDistance>p.pathWidth||x<ox||x>=ox+size||p.region==='authored'||p.edge<.39||at(x,z).wet)continue;
    const y=at(x,z).height;
    marks.push({x:x-ox,y:y+.33,z:z-oz});(route?ridgeBuds:buds).push({x:x-ox,y:y+.72,z:z-oz});
   }
  }
  drawBatch(group,marks,post,markMat);drawBatch(group,buds,bead,beadMat);drawBatch(group,ridgeBuds,bead,ridgeBeadMat);
  const fir=[],brush=[],stones=[];
  if(profile.scatter)for(let j=0;j<profile.scatter;j++)for(let i=0;i<profile.scatter;i++){
   const l=profile.scatter;
   const x=(i+.16+ownHash(ix*l+i,iz*l+j,pass+801)*.68)*size/l;
   const z=(j+.16+ownHash(ix*l+i,iz*l+j,pass+802)*.68)*size/l;
   const ax=ox+x,az=oz+z,s=at(ax,az),low=at(ax+1,az).height,high=at(ax,az+1).height;
   if(s.pathDistance<s.pathWidth+1.5||s.wet||s.edge<.64||Math.abs(low-high)>.92)continue;
   const f=octaveNoise((seed??1)^796,ax*.058,az*.058,4),r=ownHash(ix*l+i,iz*l+j,6501),
    position={x,y:s.height-.073,z,turn:r*6.28318,scale:.6+r*.78};
   if(f>.06+(longPass>=4?(1-(s.treeDensity??1))*.18:0)&&r<.65)fir.push(position);
   else if(f>-.19&&r<.78)brush.push(position);
   else if(r>.86)stones.push({...position,y:s.height-.09,scale:position.scale*.58});
  }
  if(stage<5){drawBatch(group,fir,tree,plants);drawBatch(group,brush,shrub,plants);}
  drawBatch(group,stones,stone,rockMat);
  const stations=longPass>=4?routes.near(oz+size*.5,size*.5)
   .filter(q=>Math.floor(q.postX/size)===ix&&Math.floor(q.z/size)===iz):[];
  for(const q of stations){
   const marker=new T.Group();marker.name='R14 waystone '+q.km.toFixed(2)+' km';
   marker.position.set(q.postX-ox,q.postY,q.z-oz);
   const foot=new T.Mesh(stationPlinth,rockMat),shaft=new T.Mesh(stationShaft,rockMat);
   const band=new T.Mesh(stationRing,stationGlow),lamp=new T.Mesh(stationLamp,stationGlow);
   foot.position.y=.28;foot.scale.set(1.17,.55,.86);shaft.position.y=2.08;shaft.scale.set(.73,2.1,.59);
   // Fully formed slab, tapered inlay and fitted lamp rather than exposed default primitives.
   band.position.set(.03,2.86,.43);band.scale.set(.66,1.2,.13);
   lamp.position.y=4.12;lamp.scale.set(.31,.42,.31);
   marker.add(foot,shaft,band,lamp);group.add(marker);
  }
  distantStations+=stations.length;
  holder.add(group);registeredColliders.add(ground);newCount++;
  const rec={id,ix,iz,group,ground,lattice,fir,brush,river:Boolean(localWater.length),bridge:Boolean(deck.length),markers:marks.length,stations:stations.length,plants:fir.length+brush.length+stones.length};
  if(stage>=5)setFoliageTier(rec,tierAt(ix,iz,px,pz));
  if(rec.river)riverPatches++;if(rec.bridge)bridgePatches++;markerCount+=rec.markers;plantCount+=rec.plants;
  cases.set(rec.id,rec);peak=Math.max(peak,cases.size);
 }
 function unload(id,rec){
  if(stage>=3)warm.put(id,rec.lattice);
  rec.group.traverse(o=>registeredColliders.delete(o));ownedGroup(rec.group);cases.delete(id);removed++;
  if(rec.river)riverPatches--;if(rec.bridge)bridgePatches--;markerCount-=rec.markers;plantCount-=rec.plants;distantStations-=rec.stations;spruceCards-=rec.spruceCards??0;
 }
 function update(x,z,{eager=false,delta=0}={}){
  if(!Number.isFinite(x)||!Number.isFinite(z))return;
  clock.value+=clamp(delta,0,.05);riverKit?.tick(delta);
  const [ix,iz]=patchAddress(x,z),address=tileKey(ix,iz);
  const dx=previous?x-previous.x:0,dz=previous?z-previous.z:0;previous={x,z};
  if(Math.hypot(dx,dz)>size*2)heading=null;
  else if(Math.hypot(dx,dz)>.001)heading={dx,dz};
  const intent=heading??{dx:0,dz:0};
  const norm=Math.hypot(intent.dx,intent.dz)||1,ux=intent.dx/norm,uz=intent.dz/norm;
  const meaningful=!lastPlan||Math.hypot(lastPlan.x-x,lastPlan.z-z)>3.2||
   lastPlan.ux*ux+lastPlan.uz*uz<.60&&(ux!==0||uz!==0);
  if(pose!==address||(stage>=4&&queue.length&&heading&&(longPass<5||meaningful))){
   lastPlan={x,z,ux,uz};replans++;
   const changed=pose!==address;
   pose=address;
   const {allowed,work}=planPatches({ix,iz,radius:profile.radius,skip:(cx,cz)=>skipAuthored(cx,cz,limit),
    has:id=>cases.has(id),...intent,x,z,size,directional:stage>=4});
   queue=work;
   if(changed)for(const [id,rec] of cases){if(!allowed.has(id))unload(id,rec);else if(stage>=5)setFoliageTier(rec,tierAt(rec.ix,rec.iz,ix,iz));}
  }
  // Keep the public 25-tile cap; build at most one fresh heavy patch per
  // moving frame. Idle and explicit fixture/capture work can fill faster.
  let budget=eager?queue.length:stage>=4&&Math.hypot(dx,dz)>.001?1:profile.budget;
  while(queue.length&&budget-->0){
   const {cx,cz}=queue.shift();build(cx,cz,ix,iz);
  }
 }
 function dispose(){
  for(const [id,rec] of cases)unload(id,rec);
  ownedGroup(holder);
  for(const m of [groundMat,waterMat,treadMat,deckMat,pierMat,pierGeo,markMat,beadMat,ridgeBeadMat,flagMat,rockMat,plants,post,bead,stone,tree,shrub,sign,stationPlinth,stationShaft,stationRing,stationLamp,stationGlow])m?.dispose();
  queue.length=0;registeredColliders.clear();warm.clear();riverKit?.material.dispose();
 }
 return {update,at,field,boundary,dispose,longRouteState:routes.state,waystationsNear:routes.near,waystation:routes.station,cameraMeshes:()=>[...registeredColliders],
  travel(x,z){return walk(wildernessPace(at(x,z)),1);},
  stats:()=>({patch:pose,resident:cases.size,pending:queue.length,loaded:newCount,removed,peak,
   riverPatches,bridgePatches,trailMarkers:markerCount,scatter:plantCount,pass,stage,longPass,distantStations,spruceCards,longStationCache:routes.cacheSize(),replans,warm:warm.stats(),waterTriangles,wetTiles,latticeMisses,rebatches,limit:((2*profile.radius)+1)**2})};
}
