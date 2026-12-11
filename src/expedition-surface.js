import * as T from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {grassFamilies,createGrassBladeGeometry,createGrassMaterial} from './r14-grass-kit.js';
import {trailEdge} from './thicket-placement-kit.js';
const mix=(a,b,t)=>a+(b-a)*t, frac=n=>n-Math.floor(n);
function gridHash(x,y,z,seed){
 let n=Math.imul(x,19349663)^Math.imul(y,83492791)^Math.imul(z,73856093)^seed;
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,z,s,period=0){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 const ease=v=>v*v*(3-2*v),X=ease(frac(x)),Y=ease(frac(y)),Z=ease(frac(z));
 const wrap=i=>period?((i%period)+period)%period:i;
 const h=(i,j,k)=>gridHash(wrap(a+i),wrap(b+j),wrap(c+k),s);
 return mix(mix(mix(h(0,0,0),h(1,0,0),X),mix(h(0,1,0),h(1,1,0),X),Y),
            mix(mix(h(0,0,1),h(1,0,1),X),mix(h(0,1,1),h(1,1,1),X),Y),Z);
}
const textureCache=new Map();
export function grainTexture(kind){
 if(textureCache.has(kind))return textureCache.get(kind);
 const N=128,data=new Uint8Array(N*N*4),stone=kind==='rock';
 for(let i=0;i<N*N;i++){
  const x=(i%N)/N,y=Math.floor(i/N)/N,p=(freq,s)=>noise(x*freq,y*freq,0,s,freq);
  const broad=p(5,11),medium=p(17,57),fine=p(53,72);
  const band=Math.abs(Math.sin(y*6.2831853*6+(p(3,22)-.5)*1.6+(p(13,31)-.5)*.47));
  const dark=(stone?Math.pow(1-band,16)*.13:0), grain=Math.min(1,Math.max(0,.2+broad*.35+medium*.21+fine*.27-dark));
  data[4*i+0]=Math.round(255*grain); // albedo pattern
  data[4*i+1]=Math.round(255*(.64+medium*.19+fine*.13)); // roughness
  data[4*i+2]=Math.round(255*(.36+medium*.25+fine*.31-dark)); // physical height for procedural normal
  data[4*i+3]=Math.round(255*(.76+broad*.12+medium*.08-dark*.4)); // micro occlusion
 }
 const t=new T.DataTexture(data,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 textureCache.set(kind,t);return t;
}
export function buildTrailMask(region){
 const c=Object.assign(document.createElement('canvas'),{width:1024,height:1024}),g=c.getContext('2d');
 const lim=region.terrain.lim,k=c.width/(2*lim);
 g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
 g.globalCompositeOperation='lighten';g.lineJoin='round';g.lineCap='round';
 for(const r of region.routes){
  for(let pass=0;pass<7;pass++){
   const w=r.width*(1.41-pass*.095)+.12,shade=Math.round(33+pass*37);
   g.strokeStyle=`rgb(${shade},${shade},${shade})`;g.lineWidth=2*w*k;g.beginPath();
   r.points.forEach(([x,,z],i)=>g[i?'lineTo':'moveTo']((x+lim)*k,(z+lim)*k));g.stroke();
  }
 }
 // The cleared trail starts share one soft camp apron rather than overlapping ground meshes.
 const a=c.width/2, circle=g.createRadialGradient(a,a,.15*k,a,a,2.7*k);
 circle.addColorStop(0,'#f4f4f4');circle.addColorStop(.62,'#bfbfbf');circle.addColorStop(1,'#000');
 g.fillStyle=circle;g.fillRect(a-3*k,a-3*k,6*k,6*k);
 const t=new T.CanvasTexture(c);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.colorSpace=T.NoColorSpace;
 t.userData.r11TrailPhase=[...String(region.id??region.label??'trail')].reduce((h,c)=>Math.imul(h^c.codePointAt(0),16777619),2166136261)>>>0;
 return t;
}
export function surfaceMaterial({kind,color,vertexColors=false,trail=null,lim=96}){
 const isGround=kind==='ground';
 const material=new T.MeshStandardMaterial({color,vertexColors,roughness:.88,metalness:0});
 material.name='Expedition '+kind+' PBR';
 const grain=grainTexture(kind);
 material.customProgramCacheKey=()=>isGround?'roj-pbr-terrain-r14':'roj-pbr-stone-v4';
 material.userData={roughness:true,proceduralNormal:true,occlusion:true,metalness:0,triplanar:!isGround,trailMask:isGround};
 material.onBeforeCompile=(s)=>{
  s.uniforms.rojGrain={value:grain};if(isGround){
   s.uniforms.rojTrail={value:trail};s.uniforms.rojLimit={value:lim};
   s.uniforms.rojWearPhase={value:(trail?.userData?.r11TrailPhase??0)%127*.193};
  }
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
     varying vec3 rojP; varying vec3 rojN; varying vec3 rojL;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
     vec4 rojWorld=vec4(position,1.);
     #ifdef USE_INSTANCING
       rojWorld=instanceMatrix*rojWorld;
     #endif
     rojP=(modelMatrix*rojWorld).xyz;
     rojN=normal;
     rojL=position;
  `);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D rojGrain; varying vec3 rojP; varying vec3 rojN; varying vec3 rojL;
    ${isGround?'uniform sampler2D rojTrail; uniform float rojLimit; uniform float rojWearPhase;':''}
    vec4 sampleRoj() {
      ${isGround?`return texture2D(rojGrain,rojP.xz*.57,.35);`:`
      vec3 p=rojL*vec3(1.24,1.87,1.31);
      vec3 w=pow(abs(normalize(rojN)),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);
      return texture2D(rojGrain,p.zy,.38)*w.x+texture2D(rojGrain,p.xz,.38)*w.y+texture2D(rojGrain,p.xy,.38)*w.z;
      `}
    }
    vec3 rojPerturb(vec3 surf,vec3 n,float h,float strength){
      vec3 dx=dFdx(surf),dy=dFdy(surf);
      vec3 r1=cross(dy,n),r2=cross(n,dx);
      float det=dot(dx,r1);
      vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
      return normalize(max(abs(det),.000001)*n-strength*grad);
    }
  `).replace('#include <map_fragment>',`#include <map_fragment>
    vec4 rojPacked=sampleRoj();
    ${isGround?`
    float track=texture2D(rojTrail,vec2(.5+rojP.x/(2.*rojLimit),.5-rojP.z/(2.*rojLimit))).r;
    // Keep the core readable. Organic fringe motion is a low frequency field;
    // fade texture contrast out where the projected shoulder gets small.
    float roFringe=texture2D(rojGrain,rojP.xz*.14).r-.5;
    float roCore=smoothstep(.66,.92,track);
    float roWear=track+roFringe*.15*(1.-roCore);
    track=mix(smoothstep(.035,.94,roWear),track,.25);
    // Interlock ground litter with rooted blade patches via two world-space
    // frequencies; fade micro fibers at the horizon instead of tiled strips.
    float worldPixel=max(length(dFdx(rojP.xz)),length(dFdy(rojP.xz)));
    float stableGrass=1.-smoothstep(.24,1.65,worldPixel);
    vec2 grassP=rojP.xz;
    float tuftA=texture2D(rojGrain,grassP*.097+vec2(rojWearPhase,.33)).r;
    float tuftB=texture2D(rojGrain,vec2(dot(grassP,vec2(.223,.141)),dot(grassP,vec2(-.158,.247)))+vec2(.17,rojWearPhase)).r;
    float tuft=smoothstep(.29,.73,.63*tuftA+.37*tuftB);
    float litter=texture2D(rojGrain,vec2(dot(grassP,vec2(.87,.49)),dot(grassP,vec2(-.25,1.39)))).r;
    vec3 coat=mix(vec3(.89,.91,.90),vec3(1.11,1.14,.99),tuft);
    diffuseColor.rgb*=coat*(.91+.16*rojPacked.r+.15*(litter-.5)*stableGrass);
    // Recognition of the tread never changes; micro/material contrast is seed-continuous.
    float r11Gravel=texture2D(rojGrain,rojP.xz*.29+vec2(rojWearPhase,-rojWearPhase)).r;
    float r11Stain=texture2D(rojGrain,rojP.zx*.052+vec2(.3,rojWearPhase)).b;
    float r11Shoulder=smoothstep(.18,.55,track)*(1.-smoothstep(.53,.91,track));
    float r11Packed=smoothstep(.55,.87,track)*smoothstep(.32,.76,r11Gravel);
    vec3 dirt=vec3(.205,.159,.116)*(.73+.38*rojPacked.r+.19*r11Gravel);
    dirt=mix(dirt,vec3(.26,.207,.153),r11Shoulder*r11Gravel*.37);
    dirt=mix(dirt,vec3(.158,.124,.095),r11Packed*(.29+.28*r11Stain));
    diffuseColor.rgb=mix(diffuseColor.rgb,dirt,track*.83);
    `:`
    float contact=smoothstep(-.94,-.35,rojL.y);
    float bed=sin(rojL.y*16.+rojL.x*4.9+rojL.z*2.1+1.8*rojPacked.r);
    float vein=smoothstep(.81,.99,bed)*smoothstep(.26,.69,rojPacked.r);
    diffuseColor.rgb*=mix(.62,1.,contact)*(.72+.46*rojPacked.r);
    diffuseColor.rgb+=vec3(.047,.033,.019)*vein*contact;
    `}
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(rojPacked.g${isGround?'+track*.065':''},.54,.98);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=rojPerturb(-vViewPosition,normal,rojPacked.b,${isGround?'.027':'.041'});
  `).replace('#include <aomap_fragment>',`#include <aomap_fragment>
    reflectedLight.indirectDiffuse*=mix(.68,1.,rojPacked.a);
  `);
 };
 return material;
}
const rocks=new Map();
export function fracturedRock(style=0){
 if(rocks.has(style))return rocks.get(style);
 const raw=new T.IcosahedronGeometry(1,6);raw.deleteAttribute('normal');raw.deleteAttribute('uv');
 const g=mergeVertices(raw,1e-5),p=g.attributes.position,seed=4771+137*style;
 for(let j=0;j<p.count;j++){
  let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
  const broad=(noise(x*2.7,y*2.7,z*2.7,seed)-.5)*.35;
  const small=(noise(x*7.9+19,y*7.9,z*7.9,seed)-.5)*.077;
  const strata=.1*Math.tanh(4*Math.sin(8.6*(y*.75+x*.23+z*.21)+.8*style));
  const f=.94+broad*.78+small*.70+strata*.56;
  const body=style===2?.80:1.02;const ry=y*f*(style===1?.76:.93),base=Math.max(-.66,ry);
  let pt=[x*f*body+ry*.12,base,z*f*(style===2?1.07:.91)+ry*.05];
  for(const [nx,ny,nz,d] of [[.60,.76,.24,.69],[-.74,.53,.42,.79],[.18,.31,-.93,.81]]){
   const excess=Math.max(0,pt[0]*nx+pt[1]*ny+pt[2]*nz-(d+style*.026));
   pt=[pt[0]-excess*nx*.82,pt[1]-excess*ny*.82,pt[2]-excess*nz*.82];
  }
  p.setXYZ(j,...pt);
 }
 g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();rocks.set(style,g);return g;
}
export const grassGeometry=createGrassBladeGeometry;
export function grassShoulderScale(distance){
 const t=T.MathUtils.clamp(distance/1.35,0,1);
 return .42+.58*t*t*(3-2*t);
}
export function mountGrass(root,plants,{routes=[],quality='balanced'}={}){
 const clock={value:0},tmp=new T.Object3D(),mat=createGrassMaterial(clock),tint=new T.Color();
 const counts={},tiers=[],nearRange=quality==='low'?10:16,exitRange=nearRange+4;
 let cell='',triangleCount=0,nearCount=0,farCount=0,uploads=0;
 for(const type of Object.keys(grassFamilies)){
  const set=plants.filter(p=>p.type===type);counts[type]=set.length;
  const meshes=['near','far'].map(tier=>{
   const mesh=new T.InstancedMesh(grassGeometry(type,{tier}),mat,set.length);
   mesh.count=0;mesh.frustumCulled=false;mesh.name=tier==='near'?type:type+' · distance';mesh.receiveShadow=true;root.add(mesh);
   return mesh;
  });
  const rows=set.map(p=>{
   tmp.position.set(p.x,p.y,p.z);tmp.rotation.set(0,p.yaw,0);
   const taper=grassShoulderScale(trailEdge(p.x,p.z,routes));
   tmp.scale.set(p.scale*Math.sqrt(taper),p.scale*taper,p.scale*Math.sqrt(taper));tmp.updateMatrix();
   return {x:p.x,z:p.z,tint:p.tint,matrix:tmp.matrix.clone(),tier:1};
  });
  tiers.push({meshes,rows});
 }
 function view(x=0,z=0){
  const size=3,id=Math.floor(x/size)+':'+Math.floor(z/size);
  if(id===cell)return;
  cell=id;nearCount=farCount=triangleCount=0;++uploads;
  const cx=(Math.floor(x/size)+.5)*size,cz=(Math.floor(z/size)+.5)*size;
  for(const {meshes,rows} of tiers){
   const count=[0,0];
   for(const row of rows){
    const distance=(row.x-cx)**2+(row.z-cz)**2;
    const tier=row.tier=distance<(row.tier===0?exitRange:nearRange)**2?0:1;
    const mesh=meshes[tier],slot=count[tier]++;
    mesh.setMatrixAt(slot,row.matrix);mesh.setColorAt(slot,tint.setRGB(row.tint,row.tint,row.tint));
   }
   meshes.forEach((mesh,tier)=>{
    mesh.count=count[tier];mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    triangleCount+=mesh.geometry.index.count/3*mesh.count;
   });
   nearCount+=count[0];farCount+=count[1];
  }
 }
 view();
 return {view,tick(t,x,z){clock.value=t;if(Number.isFinite(x)&&Number.isFinite(z))view(x,z);},counts,
  stats:()=>({near:nearCount,far:farCount,triangles:triangleCount,uploads,quality})};
}
