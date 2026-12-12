import {shapeOuterJaw,solveJawHinge,recessVisibleCorner,silhouetteOralProfile,seatDeepGullet,seatClosedLip} from './jaw-hinge-kit.mjs';
import {shapeCheek,shapeCranialPlanes} from './cheek-volume-kit.mjs';
// Stable skin parameterization: axial distance follows the deformed spine, not world space.
const plateGLSL = `
vec2 rojPlate(float s, float a, float wrapFootprint, float packing) {
 float row = s * packing + .095*sin(s*.19+5.*a)+.073*sin(s*.373-3.*a);
 float across = a * 5.411268 + .11*sin(s*.11-3.*a)+.052*sin(s*.43+7.*a);
 float parity = mod(floor(row),2.);
 vec2 cell = vec2(fract(across+.5*parity)-.5,fract(row)-.50);
 float x=abs(cell.x);
 float rim = x / (.50-.19*smoothstep(-.26,.50,cell.y));
 float plate = 1.-smoothstep(.77,1.04,max(rim,abs(cell.y)*2.));
 float overlap = plate*(.12+.88*smoothstep(-.44,.40,cell.y));
 float aa=max(fwidth(row),wrapFootprint*5.411268);
 float fade=1.-smoothstep(.15,.50,aa);
 return vec2(mix(.67,plate,fade),overlap*fade);
}
`;
import {T as T} from '../assets/three.module-C0lSiERE.js';
const tau=2*Math.PI, rail=48, thickness=9, maxAlpha=1.08;
const {Group,Mesh,MeshStandardMaterial:Mat,Vector3:V}=T;
const unit=(v)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const mix=(a,b,t)=>a+(b-a)*t;
const sm=t=>t*t*(3-2*t);
const seedUnit=(seed,k)=>{let n=(seed+Math.imul(k+17,1597334677))|0;n=Math.imul(n^n>>>15,2246822519);return ((n^n>>>13)>>>0)/4294967296;};
export const LIP_PLANE=34;
export const CRANIAL_NECK_SEAM=Object.freeze({z:-87,x:0,y:19,rx:34,ry:19,segments:rail,angularOrigin:'+X',angularAdvance:'toward +Y'});
// Positive Z is the muzzle, and inward transit decreases Z. Full-gape lip is a 100 m superellipse.
const innerKeys=[
 // z, width closed/open, y at closed seam, roof, floor-open, lateral center
 [34,48,50,10,37,-48,0],[29,50,54,10,39,-50,0],[18,51,55,12,42,-51,0],
 [5,50,55,14,46,-54,0],[-10,48,52,16,48,-53,0],[-24,44,48,18,46,-49,-1],
 [-36,39,41,18,41,-42,-3],[-47,34,38,16,39,-36,-5],[-58,23,26,13,27,-21,-7],
 [-68,16,19,9,19,-14,-9],[-78,10,12,6,14,-5,-10],[-94,5.2,6.6,9,15,3,-10.4],
 [-114,3.1,4.2,7,12,2,-10.1],[-139,2.2,2.9,4.5,8,1,-9.3],
];
// A cubic interpolation with bounded monotone slopes avoids dentary and profile discontinuities.
const slopes=(keys,i,k)=>{
 const l=Math.max(0,i-1),r=Math.min(keys.length-1,i+1);
 if(i===0||i===keys.length-1)return (keys[r][k]-keys[l][k])/(keys[r][0]-keys[l][0]);
 const a=(keys[i][k]-keys[l][k])/(keys[i][0]-keys[l][0]),b=(keys[r][k]-keys[i][k])/(keys[r][0]-keys[i][0]);
 return a*b<=0?0:2*a*b/(a+b);
};
function sample(keys,z){let i=0;while(i<keys.length-2&&z<keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],h=b[0]-a[0],t=unit((z-a[0])/h);
 return a.map((x,k)=>{if(!k)return z;return (2*t*t*t-3*t*t+1)*x+(t*t*t-2*t*t+t)*h*slopes(keys,i,k)+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*h*slopes(keys,i+1,k);});
}
export function clearanceAt(z,g=1){
 if(!Number.isFinite(z)||z>34.001||z<-139.001)return null;
 const [_,w0,w1,seam,roof,floor,x]=sample(innerKeys,z),deep=unit((34-z)/145),f=unit(g);
 const yMin=mix(seam-2,floor,f),yMax=mix(seam+2,roof,sm(Math.min(1,f*1.2))), ex=mix(4,2.10,sm(deep));
 return {z,x,centerY:(yMin+yMax)*.5,yMin,yMax,halfWidth:mix(w0,w1,f),exponent:ex};
}
export function containsOralPoint(q,pose=1,margin=0){
 const a=clearanceAt(q.z,pose);if(!a)return false;
 const w=a.halfWidth-margin,h=(a.yMax-a.yMin)*.5-margin;
 return w>0&&h>0&&Math.pow(Math.abs((q.x-a.x)/w),a.exponent)+Math.pow(Math.abs((q.y-a.centerY)/h),a.exponent)<=1+1e-10;
}
const spow=(a,p)=>Math.sign(a)*Math.pow(Math.abs(a)<1e-11?0:Math.abs(a),p);
function lip(a,p){const rx=spow(Math.cos(p),2/a.exponent),ry=spow(Math.sin(p),2/a.exponent);return [a.x+a.halfWidth*rx,a.centerY+.5*(a.yMax-a.yMin)*ry,a.z];}
const outerKeys=[
 [34,56,0,46,-59,18],[31,60,1,49,-61,15],[22,62,2,55,-60,16],[10,65,4,64,-63,19],
 [-4,67,7,71,-63,21],[-19,65,10,69,-59,20],[-34,60,13,60,-47,18],
 [-49,55,17,53,-35,16],[-65,45,18,43,-24,10],[-77,38,19,39,-10,7],[-87,34,19,38,0,0],
];
// From neck seam out across the external skull, converge at rolled lip, then carry
// same ring indices down the mouth, cheek walls and finally around the gullet bend.
const rings=[
 ...Array.from({length:30},(_,i)=>({z:mix(-87,34,i/29),kind:'outer'})),
 ...Array.from({length:6},(_,i)=>({z:34+1.66*Math.sin((i+1)/7*Math.PI),kind:'rim',k:(i+1)/7})),
 ...Array.from({length:49},(_,i)=>({z:mix(34,-139,i/48),kind:'inner'}))
];
function surfacePoint(r,a,g,seed,profile){
 if(r.kind==='inner')return seatDeepGullet(seatClosedLip(recessVisibleCorner(lip(silhouetteOralProfile(profile?.oral??clearanceAt(r.z,g),r.z),a),a,g,r.z),a,g,r.z),a,g,r.z);
 if(r.kind==='rim'){
  const ext=surfacePoint({kind:'outer',z:34},a,g,seed,profile),inner=seatClosedLip(recessVisibleCorner(lip(silhouetteOralProfile(profile?.oral??clearanceAt(34,g),34),a),a,g,34),a,g,34),k=sm(r.k);
  return [mix(ext[0],inner[0],k),mix(ext[1],inner[1],k),r.z+(ext[2]-34)*(1-k)+(inner[2]-34)*k];
 }
 const [_,w,c,top,floor,drop]=profile?.outer??sample(outerKeys,r.z),s=Math.sin(a),co=Math.cos(a);
 let low=floor+drop*(1-g), high=top;
 const n=unit((r.z+86)/18);
 const exponent=mix(mix(2,3.3,sm(n)),2.12,sm(unit((r.z+28)/62))),xAngle=spow(co,2/exponent),yAngle=spow(s,2/exponent);
 const ridge=.6*n*Math.sin(r.z*.112+seedUnit(seed,1)*2)*Math.sin(a*5)**2;
 if(r.z>-76){
  const f=profile?.oral??clearanceAt(Math.min(34,r.z),g),blend=sm(unit((r.z+76)/70));
  low=mix(low,Math.min(f.yMin-thickness, floor+drop*(1-g)+26*(1-g)),blend);
 }
 const y=yAngle>=0?c+(high-c)*yAngle:c+(c-low)*yAngle;
 const dorsal=Math.max(0,s), muzzle=sm(unit((r.z-6)/28))*7.8*dorsal**1.9;
 const cheekBrow=Math.exp(-((r.z+14)**2)/1120)*Math.exp(-((Math.abs(co)-.70)**2)/.052)*dorsal*7.7;
 const skullKeel=Math.exp(-((r.z-7)**2)/920)*dorsal**4*4.9;
 const cheekMuscle=5.3*n*Math.exp(-((r.z+38)**2)/620)*(1-Math.abs(s))**2;
 const [jx,jy,jz]=shapeOuterJaw(xAngle*(w+ridge+cheekMuscle),y+ridge*(.15+.8*dorsal)+n*(cheekBrow+skullKeel),r.z+muzzle,a,g);
 return shapeCranialPlanes(shapeCheek(jx,jy,jz,a,g,r.z),a,r.z);
}
function makeLining(neutral){
 if(neutral)return new Mat({color:0xaab1af,side:T.DoubleSide,roughness:.9});
 const material=new Mat({color:0xffffff,side:T.DoubleSide,vertexColors:true,roughness:.57,metalness:.02});
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 vOralUv;varying vec3 vOralLocal;varying float realScale;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOralUv=uv;vOralLocal=position;realScale=length(modelMatrix[0].xyz);');
  s.fragmentShader=('varying vec2 vOralUv;varying vec3 vOralLocal;varying float realScale;\n'+plateGLSL)+'\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float inside=smoothstep(.363,.436,vOralUv.x);
   float a=vOralUv.y*6.283185;
   float headS=-(vOralLocal.z+87.);
   float cheekBend=smoothstep(.1,.66,-sin(a))*(1.-smoothstep(17.,56.,abs(vOralLocal.z+43.)));
   vec2 shellPlate=rojPlate(headS,a,length(fwidth(vec2(cos(a),sin(a)))),.24);
   float baseRidge=vOralLocal.z*.36+1.65*cos(a*2.)+.33*sin(vOralLocal.x*.31);
   float palatalFold=pow(.5+.5*sin(baseRidge),3.)*(1.-smoothstep(.40,1.25,fwidth(baseRidge)));
   float wetGrain=.5+.5*cos(vOralLocal.z*.31+sin(vOralLocal.x*.49))*cos(vOralLocal.y*.36);
   float headRelief=shellPlate.y*mix(.30,.18,cheekBend);
   diffuseColor.rgb*=mix(.86+shellPlate.x*.18,1.+.045*palatalFold,inside);
   float vegetal=.52+.48*sin(headS*.081+sin(a*7.))*cos(a*5.-sin(headS*.049));
   diffuseColor.rgb*=mix(mix(vec3(.30,.50,.80),vec3(.57,.87,1.22),vegetal),vec3(1.),inside);
   float skullBrow=exp(-pow(abs(vOralLocal.z-5.)/31.,2.)-pow(abs(abs(cos(a))-.68)/.23,2.))*max(0.,sin(a));
   float jawBone=smoothstep(.18,.85,-sin(a))*smoothstep(-71.,15.,vOralLocal.z);
   float pigment=.5+.5*sin(vOralLocal.z*.22+13.1*sin(a))*cos(vOralLocal.z*.071+21.4*cos(a));
   diffuseColor.rgb*=mix(mix(vec3(1.)+.045*pigment,vec3(.64,.81,1.0),skullBrow),vec3(1.),inside);
   diffuseColor.rgb+=vec3(.007,.016,.023)*(1.-inside)*jawBone;
   float throat=smoothstep(4.,88.,34.-vOralLocal.z);
   float vessels=.5+.5*cos(vOralLocal.x*.17+sin(vOralLocal.z*.09)+2.3*cos(a));
   vec3 tissue=mix(vec3(.84,.82,1.05),vec3(.23,.33,.51),throat);
   tissue*=.97+.07*vessels+.023*wetGrain;
   diffuseColor.rgb*=mix(vec3(1.),tissue,inside);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(.60+.22*(1.-shellPlate.x)-.105*pow(max(0.,cos(a+.63)),4.),.48-.14*palatalFold+.08*wetGrain,inside);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float tissueRelief=mix(headRelief,palatalFold*.24+wetGrain*.018,inside)*realScale;
   vec3 ea=dFdx(-vViewPosition),eb=dFdy(-vViewPosition);
   vec3 ra=cross(eb,normal),rb=cross(normal,ea);
   float det=dot(ea,ra);
   normal=normalize(normal*max(abs(det),1e-6)-sign(det)*(dFdx(tissueRelief)*ra+dFdy(tissueRelief)*rb));
  `);
 };
 material.customProgramCacheKey=()=> 'roj-ice-serpent-mouth-p18';
 return material;
}
function makeFang(seed,index,length,radius,neutral){
 const rows=10,sides=12,pos=[],idx=[];
 for(let i=0;i<rows;i++){const d=i/(rows-1),r=radius*Math.max(.005,(1-d)**.77),y=-length*d,z=-length*(.13+.14*seedUnit(seed,index))*d*d;
  for(let j=0;j<sides;j++){const a=tau*j/sides;pos.push(Math.cos(a)*r,y,z+Math.sin(a)*r);
   if(i){const u=(i-1)*sides+j,v=(i-1)*sides+(j+1)%sides;idx.push(u,v,u+sides,v,v+sides,u+sides);}
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
 const m=new Mesh(geo,neutral?new Mat({color:0xc9ccc4,roughness:.83}):new Mat({color:index%3===1?0xbba882:0xc8b48e,roughness:.44+(index%3)*.045}));
 return m;
}
function shell(seed,neutral){
 const geom=new T.BufferGeometry(),p=new Float32Array((rings.length*(rail+1)+1)*3),c=[],uv=[],indices=[];
 for(let i=0;i<rings.length;i++){
  const r=rings[i],u=i/(rings.length-1);
  for(let j=0;j<=rail;j++){
   const a=tau*(j%rail)/rail,v=j/rail;uv.push(u,v);
   if(r.kind==='outer'){
    const b=.6+.4*Math.max(0,-Math.sin(a)),x=seedUnit(seed,i*rail+j%rail);
    c.push(.046*b+.027*x,.144*b+.032*x,.246*b+.032*x);
   }else{
    const d=sm(unit((34-r.z)/161)),roof=Math.max(0,Math.sin(a)),floor=Math.max(0,-Math.sin(a)),n=seedUnit(seed,i*rail+j%rail);
    const patch=.046*floor+.036*(.5+.5*Math.sin(r.z*.61+Math.cos(a)*2));
    const rim=r.kind==='rim'?sm(unit((r.k-.33)*1.5)):1;
    c.push(mix(.035,mix(.205,.035,d)+patch*.65+n*.017,rim),mix(.095,mix(.071,.015,d)+.035*roof,rim),mix(.150,mix(.090,.028,d)+.014*n,rim));
   }
   if(i&&j){
    const off=(i-1)*(rail+1)+j-1,vv=off+rail+1;
    indices.push(off,vv,off+1,off+1,vv,vv+1);
   }
  }
 }
 // An organic blind bend closes the distant throat behind the visible curve,
 // preventing external sky/axial surfaces showing through the cavity.
 const tip=rings.length*(rail+1),rim=tip-(rail+1);
 c.push(.025,.011,.018);uv.push(1,0);
 for(let j=0;j<rail;j++)indices.push(rim+j,tip,rim+j+1);
 for(const [key,data,item] of [['position',p,3],['color',c,3],['uv',uv,2]])geom.setAttribute(key,new T.Float32BufferAttribute(data,item));
 // Match the axial surface winding: outward on the skull, toward the lumen inside.
 for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 geom.setIndex(indices);geom.attributes.position.setUsage(T.DynamicDrawUsage);
 const lining=new Mesh(geom,makeLining(neutral));lining.name='ORAL-01 one continuous occiput / lip / roof / cheeks / floor / throat surface';
 return {lining,update(g,contraction=0){
  const q=geom.attributes.position;
  for(let i=0;i<rings.length;i++){
   const r=rings[i],z=Math.min(r.z,34);const profile={oral:clearanceAt(r.kind==='rim'?34:z,g),outer:r.kind==='inner'?null:sample(outerKeys,r.kind==='rim'?34:z)};
   for(let j=0;j<=rail;j++){const v=surfacePoint(r,tau*(j%rail)/rail,g,seed,profile);
    if(r.kind==='inner'&&r.z<-18&&contraction>0&&contraction<1){
     const crest=-24-94*contraction,wave=.12*Math.sin(Math.PI*contraction)*Math.exp(-((r.z-crest)*(r.z-crest))/255);
     v[0]+=(profile.oral.x-v[0])*wave;v[1]+=(profile.oral.centerY-v[1])*wave;
    }q.setXYZ(i*(rail+1)+j,...v);}
  }
  q.setXYZ(tip,-8.6,4,-154);
  q.needsUpdate=true;geom.computeVertexNormals();
  // Duplicate texture seam remains geometrically welded; average the two normal values for identical light.
  const n=geom.attributes.normal;for(let i=0;i<rings.length;i++){const a=i*(rail+1),b=a+rail,xx=n.getX(a)+n.getX(b),yy=n.getY(a)+n.getY(b),zz=n.getZ(a)+n.getZ(b),l=Math.hypot(xx,yy,zz)||1;n.setXYZ(a,xx/l,yy/l,zz/l);n.setXYZ(b,xx/l,yy/l,zz/l);}
  n.needsUpdate=true;
 }};
}
const points={
 SK00:[0,19,-87],SK01:[0,30,-60],SK02L:[-41,24,-49],SK02R:[41,24,-49],SK03L:[-48,57,-14],SK03R:[48,57,-14],SK04:[0,53,20],SK05L:[-25,51,28],SK05R:[25,51,28],SK06:[0,45,34],SK07L:[-51,30,5],SK07R:[51,30,5],SK08L:[-43,9,-51],SK08R:[43,9,-51],
 PA00:[0,37,34],PA01:[0,46,5],PA02L:[-36,40,5],PA02R:[36,40,5],PA03L:[-27,28,-43],PA03R:[27,28,-43],PA04:[-3,41,-36],
 ML00:[-43,9,-51],MR00:[43,9,-51],ML01:[-47,-6,-38],MR01:[47,-6,-38],ML02:[-44,-20,-6],MR02:[44,-20,-6],ML03:[-39,-25,11],MR03:[39,-25,11],ML04:[-26,-32,26],MR04:[26,-32,26],ML05:[0,-48,34],MR05:[0,-48,34],
 HY00:[0,-24,-24],HY01:[-3,-31,-36],HY02:[-7,-17,-58],HY03:[-10,-5,-94],
};
export const ORAL_SOCKETS=Object.freeze(Object.fromEntries(Object.entries(points).map(([k,p])=>[k,Object.freeze({id:k,position:Object.freeze(p),axis:Object.freeze([0,0,1]),mirror:k.endsWith('L')||k.startsWith('ML')?'left':k.endsWith('R')||k.startsWith('MR')?'right':'center'})])));
function orbitAssemblies(head,neutral,seed){
 const mat=(color,roughness=.85,opts={})=>new Mat({color:neutral?0xb9bfba:color,roughness,...opts});
 const ensemble=[mat(0x0e233b,.62),mat(0x173b57,.71),mat(0x25352b,.32),mat(0x9ee5f6,.18,{emissive:0,emissiveIntensity:0}),mat(0x17160f,.22)];
 const ellipsoid=(parent,name,mt,xyz,size,r)=>{const m=new Mesh(new T.SphereGeometry(1,24,14),mt);m.position.set(...xyz);m.scale.set(...size);if(r)m.rotation.set(...r);m.name=name;parent.add(m);return m;};
 for(const side of [-1,1]){
  const group=new Group(),eyeAt=side<0?Math.PI-.84:.84;
  const eyeSocket=surfacePoint({kind:'outer',z:2},eyeAt,1,seed);
  group.position.set(eyeSocket[0]+side*1.34,eyeSocket[1]+.47,eyeSocket[2]+.82);group.rotation.set(-.32,side*.79,0,'YXZ');head.add(group);
  ellipsoid(group,'SK03 Socket and sclera '+side,ensemble[0],[0,0,0],[8.4,4.0,4.4]);
  ellipsoid(group,'SK03 Iris '+side,ensemble[3],[0,-.38,3.22],[3.66,2.57,1.15]);
  ellipsoid(group,'SK03 Slit pupil '+side,ensemble[4],[0,-.32,4.24],[.54,2.18,.20]);
  ellipsoid(group,'SK03 Brow arch '+side,ensemble[1],[0,2.72,-.52],[9.25,1.92,4.08],[0,0,side*.19]);
  ellipsoid(group,'SK03 Lower lid '+side,ensemble[1],[0,-2.76,1.07],[6.22,1.05,2.12]);
  const noseAt=side<0?Math.PI-1.12:1.12;
  const nose=surfacePoint({kind:'outer',z:29},noseAt,1,seed);
  ellipsoid(head,'SK05 Nostril '+side,ensemble[0],[nose[0]+side*.42,nose[1]+.28,nose[2]+.42],[3.8,1.13,.64],[-.39,side*.35,side*.26]);
 }
}
// One continuous tongue blanket emerging from the hyoid floor, deliberately not an upright spike.
function tongue(seed,neutral){
 const n=20,w=14,pos=new Float32Array(n*(w+1)*3),ids=[];
 for(let r=1;r<n;r++)for(let j=1;j<=w;j++){const a=(r-1)*(w+1)+j-1,b=a+w+1;ids.push(a,b,a+1,a+1,b,b+1);}
 const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(ids);
 const mesh=new Mesh(geometry,new Mat({color:neutral?0xbab2aa:0x323040,roughness:.57,side:T.DoubleSide}));mesh.name='HY tongue ribbon';
 return {mesh,update(g){
  for(let r=0;r<n;r++){const t=r/(n-1),z=mix(-67,11,t),p=clearanceAt(z,g),width=.12+Math.pow(Math.sin(Math.PI*t),.91)*7.3;
   for(let j=0;j<=w;j++){const x=j/w*2-1,floor=.5*(p.yMax-p.yMin)*(-Math.pow(Math.max(0,1-Math.pow(Math.abs((width*x)/p.halfWidth),p.exponent)),1/p.exponent));
    geometry.attributes.position.setXYZ(r*(w+1)+j,p.x+x*width,p.centerY+floor+Math.sin(Math.PI*t)*(.75+(1.1+g)*Math.pow(1-x*x,1.42)),z-5.8*Math.exp(-x*x*21)*Math.pow(t,12));}
  }
  geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
 }};
}
// Low ice plates that break the crest where the existing upward sea pose shows
// the skull before the axial crest. Roots are reconformed to the real outer skin.
export function makeCranialShardKit({head,seed,neutral}){
 const locations=[[12,.41,17.4,4.6],[21,.55,12.6,3.5],[27,.61,8.8,2.9],[17,.73,9.2,2.6]];
 const profiles=[];
 for(const side of [-1,1])for(const [i,[z,a,h,r]] of locations.entries()){
   profiles.push({z:z+(seedUnit(seed,65+i+side*5)-.5)*2.8,angle:side>0?a:Math.PI-a,
    h:h*(.83+.30*seedUnit(seed,83+i+side*3)),r,side});
 }
 const count=profiles.length,pts=new Float32Array(count*11*3),cols=new Float32Array(pts.length),tri=[];
 const levels=[0,.51], geometry=new T.BufferGeometry();
 for(let i=0;i<count;i++){
  const off=i*11;
  for(let k=0;k<5;k++){
   const q=(k+1)%5,shade=[1,.75,.42,.89,.55][k];
   for(const [j,p] of [[off+k,[.041,.14,.27]],[off+5+k,[.13,.44,.67]]]){
    const c=j*3;cols.set(p.map(y=>y*shade),c);
   }
   tri.push(off+k,off+q,off+5+k,off+q,off+5+q,off+5+k,off+5+k,off+5+q,off+10);
  }
  cols.set([.46,.73,1.],(off+10)*3);
 }
 geometry.setIndex(tri);
 geometry.setAttribute('position',new T.BufferAttribute(pts,3));geometry.setAttribute('color',new T.BufferAttribute(cols,3));
 const material=new Mat({color:neutral?0xbac0c4:0xffffff,vertexColors:!neutral,roughness:.39,metalness:.055,flatShading:true,side:T.DoubleSide});
 const mesh=new Mesh(geometry,material);mesh.name='Cranial glacial plates / posed brow sockets';mesh.frustumCulled=false;head.add(mesh);
 const B=new V(),U=new V(),F=new V(),R=new V(),P=new V(),rootLocal=[];
 function update(g){
  for(let i=0;i<count;i++){
   const a=profiles[i], station=a.z,skin=surfacePoint({kind:'outer',z:station},a.angle,g,seed);
   U.set(Math.cos(a.angle)*.86,Math.sin(a.angle),.20).normalize();
   F.set(0,0,1).addScaledVector(U,-U.z).normalize();R.crossVectors(U,F).normalize();B.fromArray(skin).addScaledVector(U,-1.7);
   rootLocal[i]=B.toArray();const off=i*11;
   for(let j=0;j<2;j++)for(let k=0;k<5;k++){
    const u=k*Math.PI*.4+seedUnit(seed,i+23)*Math.PI, f=levels[j], wr=a.r*[1,.68,.88,.58,.81][k]*(j?.78:1);
    P.copy(B).addScaledVector(U,a.h*f).addScaledVector(R,Math.cos(u)*wr).addScaledVector(F,Math.sin(u)*wr*(j?.93:1.19)-a.h*.22*f);
    geometry.attributes.position.setXYZ(off+j*5+k,P.x,P.y,P.z);
   }
   P.copy(B).addScaledVector(U,a.h).addScaledVector(F,-a.h*.42).addScaledVector(R,a.side*a.h*.14);
   geometry.attributes.position.setXYZ(off+10,P.x,P.y,P.z);
  }
  geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
 }
 return {mesh,update,inspect:()=>({rootLocal:rootLocal.map(row=>[...row]),count})};
}
export function mountMouthKit({root,seed=511,neutral=false}){
 const head=new Group();head.name='01–05 Skull and continuous oral assembly';
 const mandible=new Group();mandible.name='ML/MR synchronized pivot';mandible.position.set(0,9,-51);
 root.add(head);head.add(mandible);
 const anatomy=shell(seed,neutral);head.add(anatomy.lining);
 const hy=tongue(seed,neutral);head.add(hy.mesh);orbitAssemblies(head,neutral,seed);const cranialIce=makeCranialShardKit({head,seed,neutral});
 const dentition=[];
 for(const side of [-1,1])for(const upper of [true,false])for(let i=0;i<9;i++){
  const tusk=upper&&(i===1||i===4);const z=29-i*6.3+(tusk&&i===1?5:0),length=(tusk?(i===1?27:18):i===1||i===4?9.5:5.5)+seedUnit(seed,i+5*side)*1.8;
  const tooth=makeFang(seed,i,length,tusk?(i===1?3.35:2.6):i===1||i===4?2.15:1.37,neutral);tooth.userData.heroFang=tusk;tooth.name=(upper?'UT':'LT')+(side===-1?'-L-':'-R-')+(i+1);
  head.add(tooth);dentition.push({tooth,z,side,upper,i,length,tusk});
 }
 let active=-1,previousContraction=-1;
 function pose(open,contraction=0){
  const g=unit(open);mandible.rotation.x=solveJawHinge(g).r;
  if(Math.abs(g-active)<.0001&&Math.abs(contraction-previousContraction)<.002)return;
  active=g;previousContraction=contraction;anatomy.update(g,contraction);hy.update(g);cranialIce.update(g);
  for(const {tooth,z,side,upper,i,length,tusk} of dentition){
   const a=silhouetteOralProfile(clearanceAt(z,g),z),p=tusk?.78+.015*i:upper?.98+(.19*i/8):-.98-(.18*i/8),theta=side===1?p:Math.PI-p,at=seatClosedLip(recessVisibleCorner(lip(a,theta),theta,g,z),theta,g,z);
   // Bury the ring root into lining, stagger upper/lower jaw z to avoid overlap during closure.
   const angle=upper?0:Math.PI;
   const visibility=sm(unit((g-.056)/.33));
   tooth.position.set(at[0]+side*(tusk?-2.15:.88),at[1]+(upper?1.65:-1.65)+length*(upper?-.03:.03),at[2]+(upper?0:-1.25));
   tooth.rotation.set(upper?-.15:.16,0,angle+(tusk?side*.075:(upper?-side:side)*.10));
   tooth.scale.y=.10+visibility*.90;
  }
 }
 pose(0);
 return {head,mandible,lining:anatomy.lining,cranialIce,pose,aperture:()=>clearanceAt(LIP_PLANE,active),clearanceAt:z=>clearanceAt(z,active),
  containsOralPoint:(v,m=0)=>containsOralPoint(v,active,m),oralSockets:ORAL_SOCKETS,neckSeam:CRANIAL_NECK_SEAM};
}
