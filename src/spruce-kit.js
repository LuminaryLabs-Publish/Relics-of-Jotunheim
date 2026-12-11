import {buildSpruceWood} from './spruce-wood-kit.js';
import {barkMaterial} from './spruce-pbr-kit.js';
import * as T from 'three';
import { octaveNoise, spruceSettings } from './kit-noise.js';
import { surfaceMaterial } from './expedition-surface.js';
export const stages=[
 'Taper the trunk and define its footing','Layer asymmetric branch whorls',
 'Curve stems down and turn growing tips up','Build needle sprays from small blade geometry',
 'Open light gaps without losing the conical crown','Separate older needles, young tips and interior color',
 'Add dielectric bark grain and needle sheen','Settle snow on upward branches',
 'Add bounded wind with a fixed root','Fill crown gaps, damp gusts, and add a lower-detail mesh',
 'Grow welded trunk and twig sockets; shade with a separate bark kit'
];
export const counts={};
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const Y=V(0,1,0);
function buffer(){return {v:[],rgb:[],ix:[]};}
function vert(b,p,c){const k=b.v.length/3;b.v.push(p.x,p.y,p.z);b.rgb.push(c.r,c.g,c.b);return k;}
function orientation(d){
 const u=V(1,0,0);if(Math.abs(d.x)>.7)u.set(0,0,1);
 u.cross(d).normalize();return [u,V(0,0,0).crossVectors(d,u).normalize()];
}
function tube(out,stops,r1,r2,sides,color){
 const off=out.v.length/3,axis=stops.at(-1).clone().sub(stops[0]).normalize(),[u,v]=orientation(axis);
 for(let j=0;j<stops.length;j++)for(let i=0;i<sides;i++){
  const a=i/sides*Math.PI*2,r=T.MathUtils.lerp(r1,r2,j/(stops.length-1));
  vert(out,stops[j].clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r),color);
 }
 for(let j=0;j<stops.length-1;j++)for(let i=0;i<sides;i++){
  const a=off+j*sides+i,b=off+j*sides+(i+1)%sides;out.ix.push(a,b,a+sides,b,b+sides,a+sides);
 }
 for(const [j,reverse] of [[0,true],[stops.length-1,false]]){
  const o=off+j*sides,m=vert(out,stops[j],color);
  for(let i=0;i<sides;i++) reverse?out.ix.push(m,o+(i+1)%sides,o+i):out.ix.push(m,o+i,o+(i+1)%sides);
 }
}
function needle(out,a,d,length,width,color){
 const [u,v]=orientation(d);const head=a.clone().addScaledVector(d,length);
 for(const w of [u,v]){
  const k=vert(out,a.clone().addScaledVector(w,width),color);
  vert(out,a.clone().addScaledVector(w,-width),color);
  vert(out,head,color);out.ix.push(k,k+1,k+2);
 }
}
function leafFan(out,a,d,l,w,color){needle(out,a,d,l,w,color);}
function legacySnowPad(out,center,d,l,w,color){
 const side=V(-d.z,0,d.x).normalize(),k=vert(out,center.clone().addScaledVector(d,-l*.6),color);
 vert(out,center.clone().addScaledVector(side,-w).addScaledVector(Y,-.015),color);
 vert(out,center.clone().addScaledVector(d,l),color);
 vert(out,center.clone().addScaledVector(side,w).addScaledVector(Y,-.015),color);
 const peak=vert(out,center.clone().addScaledVector(Y,.036),color);
 for(let i=0;i<4;i++)out.ix.push(peak,k+i,k+(i+1)%4);
}
function snowPad(out,center,d,l,w,color,n,lod){
 const f=V(d.x,0,d.z).normalize(),side=V(-f.z,0,f.x),sides=lod?6:9;
 const off=out.v.length/3;
 // Shared vertices soften the top. The outer rim dips into its supporting spray.
 for(const r of [1,.54])for(let i=0;i<sides;i++){
  const a=i/sides*Math.PI*2,rr=r*(1+.16*n(i*.31,2.7));
  const p=center.clone().addScaledVector(f,Math.cos(a)*l*rr).addScaledVector(side,Math.sin(a)*w*rr);
  p.y+=r===1?-.024+.013*n(i*.5,1.3):.011+.013*n(i*.43,4.9);
  vert(out,p,color.clone().multiplyScalar(.93+.09*n(p.x*16,p.z*16)));
 }
 const peak=vert(out,center.clone().addScaledVector(Y,.024),color);
 for(let i=0;i<sides;i++){
  const j=(i+1)%sides,a=off+i,b=off+j,c=a+sides,e=b+sides;
  out.ix.push(a,c,b,b,c,e,c,peak,e);
 }
}
function geometry(b){
 if(!b.v.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
 g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));if(b.fiber)g.setAttribute('woodFiber',new T.Float32BufferAttribute(b.fiber,3));g.setIndex(b.ix);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function makeSpruce(seed=3083,{stage=11,lod=0,controls}={}){
 if(!Number.isInteger(stage)||stage<1||stage>11||![0,1].includes(lod))throw Error('bad spruce options');
 const settings=spruceSettings(controls),natural=stage>=10,welded=stage>=11, N=(channel,x,y)=>octaveNoise((seed^Math.imul(channel,1597334677))|0,x,y,settings.octaves);
 const random=rng(seed), H=3.45+random()*.43, bark=buffer(),sprays=buffer(),snow=buffer();
 const trunkColor=new T.Color('#82715d'), branchColor=new T.Color('#584737'), snowColor=new T.Color('#e0ebed');
 const rings=lod===0?12:7, bendAngle=random()*6.28, curve=V(Math.cos(bendAngle),0,Math.sin(bendAngle));
 const center=t=>{const p=V(0,H*t-.14,0).addScaledVector(curve,stage>=2?.13*t*t:0);
  if(natural){p.x+=.14*t*t*settings.shape*N(1,1,t*2);p.z+=.14*t*t*settings.shape*N(2,1,t*2);}
  return p;
 };
 const trunk=Array.from({length:rings+1},(_,i)=>center(i/rings));
 if(!welded)tube(bark,trunk,.103,.011,lod===0?9:6,trunkColor);
 const limbs=[];
 const targetTiers=welded?8:lod===0?8:6;
 // Give foliage detail its own random stream. Removing needles or branches at
 // the far tier must not reroll the shape of the remaining crown.
 const stable=(a,b)=>rng((seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca77))>>>0);
 const deposits=[];
 let branches=0,needles=0,omitted=0,patches=0,growthTips=0;
 const baseColors=['#456248','#4e6d52','#446757','#58785a','#526e47'].map(c=>new T.Color(c));
 if(stage>=2)for(let tier=0;tier<targetTiers;tier++){
  if(welded&&lod&&(tier===4||tier===6))continue;
  const tierRng=welded?stable(tier,89):random;
  const t=.19+tier*.097+(tierRng()-.5)*.037+(natural?.057*settings.shape*N(3,tier*.73,1):0);
  const radial=(1-t)**1.36*(1.84+tierRng()*.19);
  const count=(welded||lod===0?6:4)-(tier>targetTiers-3?1:0);
  const rotate=tier*1.11+tierRng()*.78;
  for(let j=0;j<count;j++){
   if(welded&&lod&&j%2===1)continue;
   const randomBranch=welded?stable(tier,j):random;
   const omit=randomBranch(),jitter=randomBranch(),seedAngle=rotate+j*Math.PI*2/count+(jitter-.5)*.49;
   const length=radial*(.65+randomBranch()*.43)*(natural?1+.32*settings.shape*N(4,Math.cos(seedAngle)*1.5+t*5,Math.sin(seedAngle)*1.5):1);
   if(stage>=5&&omit<.19&&j>0&&tier>0){omitted++;continue;}
   const dir=V(Math.cos(seedAngle),0,Math.sin(seedAngle));
   const offset=(randomBranch()-.5)*.035+(natural?.043*settings.shape*N(5,tier*.41,j*.67):0);
   const origin=center(t+offset*(welded?.38:1));
   const dip=stage>=3?-(.12+.11*randomBranch())*(1-t)*(welded?1.16+.18*(1-t):1):0;
   const tipUp=stage>=3?(.06+.12*randomBranch())*(welded?.36+.64*t:t):0;
   const at=u=>origin.clone().addScaledVector(dir,length*u).addScaledVector(Y,dip*Math.sin(u*Math.PI)+tipUp*u*u+(natural?.23*settings.shape*Math.sin(u*Math.PI/2)*N(6,tier*.44+j*.81,u*2):0));
   const limb={at,length,radius:.036*(1-t)+.004,tier,tierT:t,angle:seedAngle,twigs:[]};
   if(welded)limbs.push(limb);else tube(bark,[at(0),at(.37),at(.7),at(1)],limb.radius,.004,lod===0?5:4,branchColor);branches++;
   if(stage<4)continue;
   const fanSteps=welded?(lod===0?6:3):(lod===0?8:5);
   for(let k=0;k<fanSteps;k++){
    const u=welded?.33+k/fanSteps*.63:.19+k/fanSteps*.78,a=at(u);
    for(const side of [-1,1]){
     const angle=seedAngle+side*(.54+randomBranch()*.54),out=V(Math.cos(angle),.2+randomBranch()*.34,Math.sin(angle)).normalize();
     const l=length*(.12+randomBranch()*.16)*(1-u*.53);
     const b=a.clone().addScaledVector(out,l);
     if(welded)limb.twigs.push({u,a,b});else if(lod===0)tube(bark,[a,b],.006,.002,4,branchColor);
     const ps=lod===0?9:5;
     for(let q=0;q<ps;q++){
      const phase=angle+((q%2)?1:-1)*(1.18+randomBranch()*.38);
      const direction=V(Math.cos(phase),.07+randomBranch()*.78,Math.sin(phase)).normalize();
      const r=(.049+randomBranch()*.074)*(natural?1+.34*settings.shape*N(7,b.x*2,b.z*2+q*.24):1);
      const clr=stage>=6?baseColors[(tier+j+q)%baseColors.length]:baseColors[0];
      const tint=clr.clone().multiplyScalar(.72+.32*u+(natural?.29*settings.roughness*N(8,b.x*3+b.y,b.z*3+q*.1):0));
      if(stage>=6&&q>ps*.66&&u>.59){growthTips++;tint.lerp(new T.Color('#8fa86a'),.2+.29*randomBranch());}
      leafFan(sprays,a.clone().lerp(b,.13+.87*q/ps),direction,r,lod===0?(natural?(welded?.0077:.006):.009):(welded?.017:.015),tint);needles++;
     }
     // Interlocking needle sprays retain negative space; no solid foliage cone.
     if(stage>=8&&u<.83&&(natural?(settings.snow>0&&N(9,a.x*3+a.y,a.z*3)>.47-settings.snow*.73&&(k+j)%2===0):((tier+j+k)%4===0&&j%3!==1))){
      if(!natural){legacySnowPad(snow,a.clone().lerp(b,.56).addScaledVector(Y,.075),out,l*.4,.054+randomBranch()*.027,snowColor);patches++;continue;}
      const p=a.clone().lerp(b,.56).addScaledVector(Y,welded?.023:.042);
      const width=.028+randomBranch()*.026;
      deposits.push({p,out,length:Math.min(.14,l*.69),width,score:N(9,a.x*3+a.y,a.z*3)});
     }
    }
   }
  }
 }
 if(stage>=4){
  const nt=stage>=10?(lod===0?61:24):18;
  for(let i=0;i<nt;i++){
   const a=i*2.39996,at=center(.885+i/(nt-1)*.112),d=V(Math.cos(a),.48,Math.sin(a)).normalize();
   needle(sprays,at,d,.06+(1-i/nt)*.086,lod?.014:.009,baseColors[2]);needles++;
  }
 }
 // Close overly bare rings seen in the pass-nine clays without adding a cone shell.
 if(stage===10)for(let tier=0;tier<(lod===0?13:9);tier++){
   const t=.27+tier*(lod===0?.046:.069),hub=center(t),count=lod===0?4:3;
   for(let j=0;j<count;j++){
    const a=2.39996*tier+Math.PI*2*j/count+(random()-.5)*.59;
    const direction=V(Math.cos(a),.10+random()*.27,Math.sin(a)).normalize();
    const length=(.21+random()*.17)*(1.47-t);
    for(let i=0;i<(lod===0?16:8);i++){
     const phi=a+(i%2?-1:1)*(1.21+random()*.52);
     const n=V(Math.cos(phi),.22+random()*.60,Math.sin(phi)).normalize();
     needle(sprays,hub.clone().addScaledVector(direction,length*(.1+i/(lod===0?16:8))),n,.075+random()*.044,lod?.016:.009,baseColors[(j+tier)%baseColors.length]);needles++;
    }
   }
 }
 for(const {p,out,length,width} of deposits.sort((a,b)=>b.score-a.score).slice(0,lod?54:100)){
  snowPad(snow,p,out,length,width,snowColor,(x,y)=>N(10,x+p.x*3,y+p.z*3),lod);patches++;
 }
 const welds=welded?buildSpruceWood(bark,{center,H,limbs,lod,trunkColor,branchColor}):{trunkWelds:0,twigWelds:0};
 if(natural){
  let spread=0;
  for(const {v} of [bark,sprays,snow])for(let i=0;i<v.length;i+=3)spread=Math.max(spread,Math.hypot(v[i],v[i+2]));
  if(spread>1.94){const scale=1.94/spread;for(const {v} of [bark,sprays,snow])for(let i=0;i<v.length;i+=3){v[i]*=scale;v[i+2]*=scale;}}
 }
 const parts={bark:geometry(bark),needles:geometry(sprays),snow:geometry(snow)};
 let maxRadius=0,yMax=-Infinity;
 for(const g of Object.values(parts).filter(Boolean)){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){maxRadius=Math.max(maxRadius,Math.hypot(p.getX(i),p.getZ(i)));yMax=Math.max(yMax,p.getY(i));}
 }
 return {parts,H,stage,lod,stats:{branches,needles,omitted,patches,growthTips,...welds,
  barkPBR:stage>=7,wind:stage>=9,damped:stage>=10,maxRadius,yMin:trunk[0].y,yMax,
  triangles:Object.fromEntries(Object.entries(parts).map(([k,g])=>[k,g?g.index.count/3:0]))}};
}
export function rootFlex(y,H){
 return Math.min(1,Math.max(0,y/H))**2;
}
export function windStep(state,dt,t,damped=true){
 dt=Math.min(.05,Math.max(0,dt));
 const gust=.050+.046*Math.sin(.72*t)+.020*Math.sin(2.07*t+.7);
 const target=Math.min(.126,Math.max(-.02,gust));
 return damped?{bending:state.bending+(target-state.bending)*(1-Math.exp(-3.5*dt)),target}:{bending:target,target};
}
export function spruceMaterial(kind,tree,uniforms,shift=0){
 let mat;
 if(kind==='bark'&&tree.stage>=11){mat=barkMaterial();
 }else if(kind==='bark'&&tree.stage>=7){
  mat=surfaceMaterial({kind:'rock',vertexColors:true,color:'#ffffff'});
 }else mat=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='needles'&&tree.stage>=7?.75:.88,metalness:0,side:kind==='bark'?T.FrontSide:T.DoubleSide});
 mat.name='Spruce '+kind+' Stage '+tree.stage;
 if(tree.stage>=9){
  const prev=mat.onBeforeCompile.bind(mat),prior=mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey=()=>prior()+'-spruce'+tree.stage+'-'+kind+'-'+tree.H.toFixed(5)+'-'+shift;
  mat.onBeforeCompile=(s,renderer)=>{
   prev(s,renderer);
   s.uniforms.rojSpruceWind=uniforms.air;s.uniforms.rojSpruceTime=uniforms.time;
   s.uniforms.rojSpruceHeight={value:tree.H};s.uniforms.rojSpruceShift={value:shift};
   s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    uniform float rojSpruceWind; uniform float rojSpruceTime; uniform float rojSpruceHeight; uniform float rojSpruceShift;
   `).replace('#include <begin_vertex>',`#include <begin_vertex>
    float sprucePhase=rojSpruceShift+modelMatrix[3].x*.10+modelMatrix[3].z*.08;
    #ifdef USE_INSTANCING
    sprucePhase+=instanceMatrix[3].x*.101+instanceMatrix[3].z*.083;
    #endif
    float spruceHeight=clamp(position.y/rojSpruceHeight,0.,1.);
    float spruceFlex=spruceHeight*spruceHeight;
    float spruceW=rojSpruceWind*spruceFlex*(.63+.37*sin(rojSpruceTime*1.7+sprucePhase));
    transformed.x+=spruceW;
    transformed.z+=spruceW*.48*sin(rojSpruceTime*1.16+position.y*.87+sprucePhase);
   `);
  };
 }
 return mat;
}
