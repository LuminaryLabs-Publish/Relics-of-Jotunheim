import {resolveHairDesign,hairUndercoat} from './hair-kit.js';
import { ANATOMY,createAnatomicalSurface } from '../animation/anatomical-surface.js';
import { LINEAGES,SKINS,HAIR_COLORS,OUTFITS,describeAge,resolveCharacterRecipe } from './recipe.js';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),blend=(a,b,t)=>a+(b-a)*t;
const sm=t=>{t=clamp(t);return t*t*(3-2*t);},ramp=(a,b,x)=>sm((x-a)/(b-a));
const g=(d,w)=>Math.exp(-((d/w)**2));
const linear=n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
export const hexRgb=hex=>[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));
const K=[0,.10,.56,1.04,1.45,1.90,2.17];
let template;
function getBase(){return template??=createAnatomicalSurface({spacing:.016});}

export function bindMap(recipe){
 const a=recipe.axes,h=a.height/ANATOMY.height,frame=.65+.35*h;
 const life=recipe.age===undefined?null:describeAge(recipe.age);
 const targetHeight=a.height*(life?.stature??1);
 const growing=recipe.proportionModel!=='classic-v1';
 const t=growing?a.trunkLength:1;
 const d=[.22*h+.78,.74*h*a.legs+.26,.82*h*a.legs+.18,h*(1.11-.16*(a.legs-1))*t,h*t,h*.69+.31].map((x,i)=>x*(life?.segments[i]??1));
 const sum=d.reduce((t,v,i)=>t+(K[i+1]-K[i])*v,0),sc=d.map(x=>x*targetHeight/sum),bounds=[0];
 for(let i=0;i<sc.length;i++)bounds.push(bounds[i]+sc[i]*(K[i+1]-K[i]));
 function Y(y){
  let i=0;while(i<sc.length-1&&y>K[i+1])i++;
  const len=K[i+1]-K[i],t=(y-K[i])/len,v=sc[i],s0=(i?blend(sc[i-1],v,.5):v),s1=(i<sc.length-1?blend(sc[i+1],v,.5):v);
  if(t<0)return bounds[i]+(y-K[i])*s0;if(t>1)return bounds[i+1]+(y-K[i+1])*s1;
  return bounds[i]+len*(t*t*(3-2*t)*v+t*(1-t)*(1-t)*s0-t*t*(1-t)*s1);
 }
 // A monotone, shape-preserving interpolation through measured landmarks.
 // Interior slopes are harmonic means so strongly contrasting widths do not
 // produce a shoulder/axilla pinch or fold over the shared weighted topology.
 function monotoneX(x,u,v,su,sv,after){
  const m0=su/u,m1=(sv-su)/(v-u),split=(a,b)=>2*a*b/(a+b);
  const slopeA=split(m0,m1),slopeB=split(m1,after);
  const f=(x,a,b,p,q,l,r)=>{const z=(x-a)/(b-a),j=z*z;return p+(q-p)*j*(3-2*z)+(b-a)*(z*(1-z)*(1-z)*l-j*(1-z)*r);};
  return x<=u?f(x,0,u,0,su,m0,slopeA):x<=v?f(x,u,v,su,sv,slopeA,slopeB):sv+(x-v)*slopeB+(after-slopeB)*(x-v)*sm((x-v)/.12);
 }
 function project(x,y,z){
  const s=Math.sign(x),xx=Math.abs(x),pick=(lo,hi,t)=>blend(lo,hi,t);
  const waist=g(y-1.26,.16),upper=ramp(1.33,1.67,y),pelvis=ramp(.74,1.04,y)*(1-ramp(1.1,1.38,y));
  const inHead=ramp(1.80,1.93,y),front=1-ramp(-.085,-.021,z);
  const baseWidth=pick(pick(a.hips,a.waist,waist),a.shoulders,upper);
  const headContour=a.faceWidth+(a.jaw-1)*.62*g(y-1.921,.061)+(a.cheek-1)*.53*g(y-1.97,.046);
  const mt=1+(a.mass-1)*.43*(1-inHead);
  let X=x*frame*pick(baseWidth*mt,headContour,inHead);
  let Z=z*frame*pick(1+(a.mass-1)*(.55+.22*waist)+(a.waist-1)*.2*waist,1,inHead);
  if(growing){
   // The clavicle and the pelvis are not the same scale axis. Add volume at
   // rib/waist/pelvis section centers before fitting the upper-limb anchors.
   const hip=g(y-1.047,.173),mid=g(y-1.245,.181),rib=g(y-1.489,.188),collar=g(y-1.654,.099);
   const sum=Math.max(1,hip+mid+rib+collar);
   const width=frame*(1+(hip*(.07+(a.hips-1)*.91)+mid*(.115+(a.waist-1)*.83)+rib*(.073+(a.shoulders-1)*.31)+collar*(-.057+(a.shoulders-1)*.54))/sum
     +(a.trunkFill-1)*(.48*mid+.27*rib+.31*hip)+(a.mass-1)*(.14*hip+.19*mid));
   const armCenter=.318+.113*ramp(1.69,.91,y);
   const u=armCenter*.71,margin=.047+(a.limbFill-1)*.035;
   const trunkTarget=Math.max(.10,width*u);
   const shoulderPull=.89+.11*ramp(1.68,1.14,y);
   const armTarget=Math.max(trunkTarget+margin,armCenter*frame*(shoulderPull+(a.shoulders-1)*.51));
   const armWeight=ramp(.78,.97,y)*(1-ramp(1.72,1.83,y));
   const lateral=monotoneX(xx,u,armCenter,trunkTarget,armTarget,frame*(.94+(a.limbFill-1)*.55));
   const limbCenter=.145,legWeight=(1-ramp(.80,.99,y));
   const lowerX=x*frame*(1+(a.hips-1)*.56)+s*(xx-limbCenter)*frame*(a.limbFill-1)*.62*legWeight*ramp(.018,.075,xx);
   const bodyX=blend(blend(lowerX,x*width,ramp(.79,1.04,y)),s*lateral,armWeight);
   const armMask=ramp(u,armCenter,xx)*armWeight;
   const zfactor=frame*(1+(a.mass-1)*(.24+.24*mid)+(a.trunkFill-1)*(.68*mid+.62*rib+.53*hip)+.046*rib);
   const armDepth=frame*(.96+(a.limbFill-1)*.71);
   const legDepth=frame*(1+(a.limbFill-1)*.60);
   const depth=blend(blend(legDepth,zfactor,ramp(.78,1.05,y)),armDepth,armMask);
   X=blend(bodyX,x*frame*headContour,inHead);
   Z=blend(z*depth,z*frame,inHead);
  }
  let H=Y(y);
  // Monotone cheek/nose/chin edits localized at the face. The ears extend
  // out of the existing fused ear skin, not a detached cone.
  const nose=front*g(xx,.041)*g(y-1.963,.045);
  const chin=front*g(xx,.066)*g(y-1.884,.033);
  const brow=front*g(xx-.055,.038)*g(y-2.042,.029);
  Z-=nose*(a.nose-1)*.066+chin*(a.chin-1)*.058+brow*(a.brow-1)*.037;
  X+=s*pelvis*(a.hips-1)*.022*ramp(.11,.24,xx);
  const ear=ramp(.095,.125,xx)*g(y-1.995,.062)*g(z-.012,.054);
  X+=s*ear*((a.ears-1)*.039+a.earPoint*.035);
  H+=ear*a.earPoint*.083*ramp(1.963,2.01,y);
  Z+=ear*a.earPoint*.026;
  if(life){
   const head=ramp(1.79,1.91,y),body=life.stature*life.span,profile=life.stature*life.volume;
   X*=blend(body,life.stature*life.headBreadth*(1-(1-life.jaw)*.45*g(y-1.915,.057)),head);
   Z*=blend(profile,life.stature*life.headBreadth,head);
   // Upper-back drift plus localized cheek/eye detail. Mesh and rig share this map.
   Z-=life.aging*(.072*ramp(1.25,1.96,y)+.0019*g(y-2.037,.037)*front*Math.sin(y*365)*g(xx-.047,.040));
   Z+=life.aging*.005*front*g(xx-.061,.025)*g(y-1.943,.041);
  }
  return [X,H,Z];
 }
 return {Y,project,bounds,frame};
}
const mixRGB=(a,b,t)=>a.map((v,i)=>blend(v,b[i],t));
const waistline=(x,y)=>ramp(1.142,1.152,y)*(1-ramp(1.21,1.221,y))*(1-ramp(.255,.29,Math.abs(x)));
export function characterRegions(recipe,x,y,z){
 const ax=Math.abs(x);
 const jointCoverage=1-ramp(.31,.432,ax);
 const hem=1.073+.080*(1-ramp(.08,.29,ax));
 const neckline=1.74-.10*g(ax,.096)*(1-ramp(-.027,.02,z));
 const sleevecut=ramp(1.285,1.345,y)*(1-ramp(1.754,1.81,y))*ramp(.255,.31,ax);
 const tunic=Math.max(ramp(hem-.012,hem+.012,y)*(1-ramp(neckline-.01,neckline+.014,y))*jointCoverage,sleevecut);
 const trousers=(1-ramp(1.162,1.185,y))*ramp(.295,.33,y)*(1-ramp(.318,.341,ax));
 const boot=(1-ramp(.28,.323,y))*(1-ramp(.25,.28,ax));
 const shortBottom=.914+.28*ax;
 const briefs=ramp(shortBottom-.013,shortBottom+.013,y)*(1-ramp(1.09,1.12,y))*(1-ramp(.29,.315,ax));
 const line=z<0?2.091+.010*Math.cos(x*16):2.029+.012*Math.cos(x*12);
 const haircut=recipe.hair==='shorn'?line+.028:recipe.hair==='close-curls'?line-.009:line;
 const hair=recipe.hair==='bald'?0:ramp(haircut-.011,haircut+.009,y);
 return {tunic,trousers,boot,briefs,hair,belt:recipe.outfit==='base'?0:waistline(x,y),hem,neckline};
}
function pigment(recipe,colors,x,y,z,curvature,reg){
 const {skin,cloth,leather,secondary,trim,hair,ageFade}=colors,xx=Math.abs(x);
 const tooth=1-ramp(-.109,-.081,z),front=1-ramp(-.054,.00,z);
 const blush=g(Math.abs(x)-.061,.041)*g(y-1.957,.072)*front*.16;
 const warm=[skin[0]*1.22,skin[1]*.80,skin[2]*.72];
 let c=mixRGB(skin,warm,blush);
 const face=1-ramp(.003,.011,Math.abs(y-1.915)),lip=face*g(x,.025)*tooth;
 c=mixRGB(c,[skin[0]*.71,skin[1]*.48,skin[2]*.48],.72*lip);
 const brow=(1-ramp(.003,.013,Math.abs(y-(2.045+.006*Math.cos(x*26)))))*ramp(.016,.023,Math.abs(x))*(1-ramp(.070,.093,Math.abs(x)))*tooth;
 c=mixRGB(c,hair,Math.min(.85,brow));
 const fabricNoise=.90+.075*Math.sin(y*210+x*110+z*95)+.055*Math.sin(z*67-x*137);
 const bands=((1-ramp(.004,.014,Math.abs(y-reg.hem)))+g(y-(reg.neckline-.024),.009)*Math.max(.64,front))*reg.tunic;
 const beltBuckle=reg.belt*g(x,.047)*front*ramp(-.18,-.16,-Math.abs(z));
 if(recipe.outfit!=='base'){
  c=mixRGB(c,secondary.map(v=>v*fabricNoise),reg.trousers);c=mixRGB(c,leather.map(v=>v*(.89+.13*ramp(.015,.055,y))),reg.boot);
  c=mixRGB(c,cloth.map(v=>v*fabricNoise),reg.tunic);c=mixRGB(c,trim,clamp(bands*.72));
  c=mixRGB(c,leather.map(v=>v*.78),reg.belt);c=mixRGB(c,trim,.85*beltBuckle);
 }else c=mixRGB(c,secondary.map(v=>v*fabricNoise),reg.briefs);
 const crease=ageFade*front*(.14*g(y-(2.047-.14*xx),.005)*g(xx-.053,.039)+.19*g(y-(1.992-.25*xx),.006)*g(xx-.058,.033));
 c=mixRGB(c,skin.map(v=>v*.48),crease);
 c=mixRGB(c,hair.map(v=>v*(.83+.13*Math.cos(x*160+z*71)+.08*Math.cos(y*196))),reg.hair);
 const pore=.98+.034*Math.sin((x+z)*177+y*37)+.021*Math.cos(y*211-z*131)+.024*(curvature-.5);
 return c.map(v=>clamp(v*pore));
}
function smoothFaceNormal(project,x,y,z,u,v,w){
 const h=.0015,o=project(x,y,z),A=project(x+h,y,z),B=project(x,y+h,z),C=project(x,y,z+h);
 const dif=(a,b)=>a.map((n,k)=>n-b[k]),cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
 const [a,b,c]=[dif(A,o),dif(B,o),dif(C,o)],d=cross(b,c),e=cross(c,a),f=cross(a,b);
 const out=d.map((z,i)=>z*u+e[i]*v+f[i]*w),L=Math.hypot(...out)||1;return out.map(z=>z/L);
}
function normalsFor(pos,idx){
 const out=new Float32Array(pos.length),p=pos;
 for(let j=0;j<idx.length;j+=3){
  const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(const i of [a,b,c]){out[i]+=x;out[i+1]+=y;out[i+2]+=z;}
 }
 for(let i=0;i<out.length;i+=3){const L=Math.hypot(out[i],out[i+1],out[i+2])||1;out[i]/=L;out[i+1]/=L;out[i+2]/=L;}return out;
}
export function createCharacterSurface(input={}, {profiles=LINEAGES,baseOverride,hairSurface='legacy'}={}){
 const recipe=resolveCharacterRecipe(input,profiles),base=baseOverride??getBase(),map=bindMap(recipe),n=base.positions.length;
 const p=new Float32Array(n),col=new Float32Array(n),colors=Object.fromEntries(Object.entries({...OUTFITS[recipe.outfit],skin:SKINS[recipe.skin],hair:HAIR_COLORS[recipe.hairColor]}).filter(([,v])=>v.startsWith('#')).map(([k,v])=>[k,hexRgb(v)]));
 colors.ageFade=recipe.age===undefined?0:describeAge(recipe.age).aging;
 const hairDesign=hairSurface==='procedural'?resolveHairDesign(recipe):null;
 if(colors.ageFade)colors.hair=mixRGB(colors.hair,hexRgb('#b5aaa0'),colors.ageFade*.66);
 for(let i=0;i<n;i+=3){
  const x=base.positions[i],y=base.positions[i+1],z=base.positions[i+2],r=characterRegions(recipe,x,y,z);
  if(hairDesign)r.hair=hairUndercoat(hairDesign,x,y,z);
  const dress=recipe.outfit==='base'?0:Math.max(r.tunic*.011,r.trousers*.007,r.boot*.013,r.belt*.015);
  const raised=dress+(hairDesign?0:Math.min(1,r.hair))*({waves:.012,'close-curls':.008,braid:.008,topknot:.012,crop:.003,shorn:0,bald:0}[recipe.hair]??0);
  const proj=map.project(x+base.normals[i]*raised,Math.max(y+base.normals[i+1]*raised,y<=.036?0:-Infinity),z+base.normals[i+2]*raised);
  p.set(proj,i);col.set(pigment(recipe,colors,x,y,z,base.normals[i+1],r),i);
 }
 const old=new Map(),next=new Map();
 const bones=base.bones.map(b=>{
  const prev=b.parent?old.get(b.parent):[0,0,0],np=b.parent?next.get(b.parent):[0,0,0];
  const point=b.position.map((v,i)=>v+prev[i]),q=map.project(...point);
  old.set(b.name,point);next.set(b.name,q);return {...b,position:q.map((v,i)=>v-np[i])};
 });
 const Y=map.Y,fit={...ANATOMY,height:Y(ANATOMY.height),headY:Y(ANATOMY.headY),hipY:Y(ANATOMY.hipY),pelvisY:Y(ANATOMY.pelvisY),ankleY:Y(ANATOMY.ankleY),upperLeg:Y(ANATOMY.hipY)-Y(ANATOMY.kneeY),lowerLeg:Y(ANATOMY.kneeY)-Y(ANATOMY.ankleY)};
 const normals=normalsFor(p,base.indices);
 // Keep the implicit sculpt gradient on the face instead of reproducing
 // tessellation-sized facets from the signed-distance extraction.
 for(let i=0;i<n;i+=3){
  const y=base.positions[i+1];
  if(y<=1.87)continue;
  const weight=ramp(1.87,1.93,y);
  const smooth=smoothFaceNormal(map.project,base.positions[i],y,base.positions[i+2],base.normals[i],base.normals[i+1],base.normals[i+2]);
  const v=smooth.map((s,j)=>blend(normals[i+j],s,weight)),L=Math.hypot(...v)||1;
  normals.set(v.map(s=>s/L),i);
 }
 return {...base,positions:p,normals,colors:col,bones,fit,recipe,map};
}
