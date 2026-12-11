import * as T from 'three';

export const grassFamilies=Object.freeze({
 'tundra-fescue':{n:7,length:.37,arc:.32,w:.031,base:'#3b4630',tip:'#a0a06b',fold:.16},
 'ice-sedge':{n:6,length:.53,arc:.17,w:.043,base:'#2f5553',tip:'#b2ceaf',fold:.29},
 'bronze-rush':{n:5,length:.71,arc:.37,w:.024,base:'#64503a',tip:'#b49463',fold:.21}
});
const fract=x=>x-Math.floor(x);
const rand=i=>fract(Math.sin(i*127.369+41.17)*43758.5453);
const clamp=(a,b,x)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export const grassStages=Object.freeze([
 'Fitted tapered blades and raised midribs',
 'Longitudinal fiber, rib albedo and grain lithography',
 'Seeded wear and wax from roots to tips',
 'Flatter coarse texel response and constrained wind',
 'Natural ground tuft coloration coupled to tread'
]);

export function createGrassBladeGeometry(type,{tier='near'}={}){
 const d=grassFamilies[type];
 if(!d)throw new Error('Unknown grass type: '+type);
 const p=[],c=[],uv=[],color=[],indices=[],leaves=[],base=new T.Color(d.base),tip=new T.Color(d.tip);
 for(let b=0;b<d.n;b++){
  const az=2.39996*b+.23+(rand(b+6)-.5)*.16,dx=Math.cos(az),dz=Math.sin(az),hx=-dz,hz=dx;
  const height=d.length*(.62+.38*rand(b+1)),bend=d.arc*(.67+.33*rand(b+11)),twist=(rand(b+15)-.5)*.65;
  const origin=p.length/3, near=tier==='near', rows=near?[0,.10,.26,.43,.60,.75,.88,.96]:[0,.38,.73],cross=near?[-1,0,1]:[-1,1],stride=cross.length;
  const wear=rand(29+2*b), root=.018+.034*rand(57+b);
  leaves.push({origin,rows:rows.length,tip:origin+stride*rows.length,height,wear});
  for(const t of rows){
   const reach=root+bend*t**1.8,y=height*(t-.13*t**4);
   const theta=twist*t;const crossX=hx*Math.cos(theta)+dx*Math.sin(theta),crossZ=hz*Math.cos(theta)+dz*Math.sin(theta);
   const width=d.w*(.42+.58*Math.sin(Math.PI*t)**.75)*(1-t)**.58;
   const pigment=base.clone().lerp(tip,t**.83).multiplyScalar((.81+.19*t)*(.90+.19*rand(b+23)));
   for(const s of cross){
    const fray=Math.sin((t*12+b*.64)*Math.PI)*wear*t*t;
    const side=width*s*(s===-1?1-.19*wear*t-.09*Math.max(0,fray):1-.075*Math.max(0,-fray));
    const fold=s===0?width*d.fold*Math.sin(Math.PI*t):0;
    p.push(dx*reach+crossX*side+dx*fold,y+fold*.38,dz*reach+crossZ*side+dz*fold);
    color.push(pigment.r,pigment.g,pigment.b);uv.push((s+1)*.5,t);c.push(wear);
   }
  }
  const terminal=p.length/3;
  p.push(dx*(root+bend)+hx*twist*.022,height*.87,dz*(root+bend)+hz*twist*.022);
  const pigment=tip.clone().multiplyScalar(.9+.17*wear);
  color.push(pigment.r,pigment.g,pigment.b);uv.push(.5,1);c.push(wear);
  for(let j=0;j<rows.length-1;j++)for(let a=0;a<stride-1;a++){
   const k=origin+j*stride+a;indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
  }
  const k=terminal-stride;for(let a=0;a<stride-1;a++)indices.push(k+a,k+a+1,terminal);
 }
 const geom=new T.BufferGeometry();
 for(const [name,data,size] of [['position',p,3],['color',color,3],['uv',uv,2],['grassWear',c,1]])geom.setAttribute(name,new T.Float32BufferAttribute(data,size));
 geom.setIndex(indices);geom.computeVertexNormals();geom.computeBoundingSphere();
 geom.userData={family:type,tier,leaves,shape:'curved, folded individual blades with joined tapered endpoints'};
 return geom;
}

const ATLAS_SIZE=128;
export function grassFiberAtlas(size=ATLAS_SIZE){
 const data=new Uint8Array(size*size*4), TAU=2*Math.PI;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const u=(i+.5)/size,v=(j+.5)/size;
  const vein=(1-Math.abs(Math.sin(TAU*(8.6*u+.22*Math.sin(11*v)))))**4;
  const streak=.5+.5*Math.cos(TAU*(19*u+.24*Math.sin(5*v)+.062*Math.sin(16*v)));
  const midrib=Math.exp(-72*(u-.5)**2);
  const erosion=.5+.5*Math.sin(26*u+15*v+1.7*Math.cos(18*u-9*v));
  const fiber=clamp(0,1,.34+.22*vein+.13*streak+.19*midrib+.12*erosion);
  const rough=clamp(0,1,.60+.17*erosion-.11*midrib+.14*v*v);
  const nick=1-Math.abs(Math.sin(TAU*(5*v+.21*Math.sin(11*u))));
  const dried=clamp(0,1,.04+.54*v**3+.14*erosion+.15*Math.abs(2*u-1)**2+.15*nick**6*v*Math.abs(2*u-1)**4);
  data.set([Math.round(fiber*255),Math.round(rough*255),Math.round(dried*255),Math.round((.52+.36*v+.1*vein)*255)],4*(j*size+i));
 }
 return data;
}
let atlas;
export function grassTexture(){
 if(!atlas){
  atlas=new T.DataTexture(grassFiberAtlas(),ATLAS_SIZE,ATLAS_SIZE,T.RGBAFormat);
  atlas.colorSpace=T.NoColorSpace;atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true;atlas.needsUpdate=true;atlas.name='R14 longitudinal grass fibers · albedo roughness dry-tip and light'
 }
 return atlas;
}

export function createGrassMaterial(clock={value:0},{stage=5}={}){
 const phase=Math.max(1,Math.min(5,Math.round(stage)));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:T.DoubleSide});
 mat.forceSinglePass=true;mat.name='R14 grass · folded blade and longitudinal texture';
 mat.customProgramCacheKey=()=>`roj-grass-fibers-r21-p${phase}`;
 mat.onBeforeCompile=s=>{
  s.uniforms.rojWind=clock;s.uniforms.rojGrassAtlas={value:grassTexture()};
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   uniform float rojWind; attribute float grassWear; varying vec2 bladeUv; varying float bladeWear; varying float patchTone;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   bladeUv=uv;bladeWear=grassWear;patchTone=.5;
   #ifdef USE_INSTANCING
     vec2 bladeSite=instanceMatrix[3].xz;
     patchTone=.5+.31*sin(dot(bladeSite,vec2(.34,.27)))+.19*sin(dot(bladeSite,vec2(-.13,.29)));
     float gust=.47*rojWind-dot(bladeSite,vec2(.30,.22));
     float flex=bladeUv.y*bladeUv.y*position.y;
     transformed.x+=${phase>=4?'.14':'.16'}*flex*(sin(1.38*rojWind+dot(bladeSite,vec2(.16,.12)))+.41*sin(gust));
     transformed.z+=.10*flex*(cos(1.13*rojWind+dot(bladeSite,vec2(.14,.21)))+.35*sin(gust));
   #endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D rojGrassAtlas; varying vec2 bladeUv; varying float bladeWear; varying float patchTone;
   `).replace('#include <map_fragment>',`#include <map_fragment>
    vec4 grain=texture2D(rojGrassAtlas,vec2(bladeUv.x,clamp(bladeUv.y,0.,1.)));
    float footprint=max(fwidth(bladeUv.x)*.94,fwidth(bladeUv.y)*3.1);
    float fine=${phase>=4?'1.-smoothstep(.16,.74,footprint)':'1.'};
    float root=smoothstep(-.02,.52,bladeUv.y);
    float longitudinal=mix(.56,grain.r,fine);
    ${phase>=2?'diffuseColor.rgb*=(.76+.42*longitudinal)*mix(.69,1.03,root);':''}
    ${phase>=3?`float dry=grain.b*smoothstep(.39,.72,bladeWear);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.27,1.075,.65)+vec3(.013,.009,.001),dry*.47);
     diffuseColor.rgb*=mix(.9,1.095,patchTone);
    `:''}
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    ${phase>=3?'roughnessFactor=mix(.81,grain.g,.42*fine)+.06*(1.-fine);':''}
   `).replace('#include <aomap_fragment>',`#include <aomap_fragment>
    ${phase>=3?'reflectedLight.indirectDiffuse*=(.71+.29*root)*mix(.96,1.03,grain.a);':''}
   `);
 };
 return mat;
}
