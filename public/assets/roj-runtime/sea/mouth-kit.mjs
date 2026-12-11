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
 [34,58,1,51,-60,20],[31,62,2,57,-62,15],[22,63,3,63,-60,18],[10,65,5,67,-63,20],
 [-4,67,7,71,-63,21],[-19,65,10,69,-59,20],[-34,60,13,60,-51,18],
 [-49,53,16,54,-41,16],[-65,44,17,46,-28,10],[-77,37,19,40,-9,7],[-87,34,19,38,0,0],
];
// From neck seam out across the external skull, converge at rolled lip, then carry
// same ring indices down the mouth, cheek walls and finally around the gullet bend.
const rings=[
 ...Array.from({length:30},(_,i)=>({z:mix(-87,34,i/29),kind:'outer'})),
 ...Array.from({length:6},(_,i)=>({z:34+1.66*Math.sin((i+1)/7*Math.PI),kind:'rim',k:(i+1)/7})),
 ...Array.from({length:49},(_,i)=>({z:mix(34,-139,i/48),kind:'inner'}))
];
function surfacePoint(r,a,g,seed,profile){
 if(r.kind==='inner')return lip(profile?.oral??clearanceAt(r.z,g),a);
 if(r.kind==='rim'){
  const ext=surfacePoint({kind:'outer',z:34},a,g,seed,profile),inner=lip(profile?.oral??clearanceAt(34,g),a),k=sm(r.k);
  return [mix(ext[0],inner[0],k),mix(ext[1],inner[1],k),r.z+(ext[2]-34)*(1-k)];
 }
 const [_,w,c,top,floor,drop]=profile?.outer??sample(outerKeys,r.z),s=Math.sin(a),co=Math.cos(a);
 let low=floor+drop*(1-g), high=top;
 const n=unit((r.z+86)/18);
 const exponent=mix(2,3.3,sm(n)),xAngle=spow(co,2/exponent),yAngle=spow(s,2/exponent);
 const ridge=.6*n*Math.sin(r.z*.112+seedUnit(seed,1)*2)*Math.sin(a*5)**2;
 if(r.z>-76){
  const f=profile?.oral??clearanceAt(Math.min(34,r.z),g),blend=sm(unit((r.z+76)/70));
  low=mix(low,Math.min(f.yMin-thickness, floor+drop*(1-g)+26*(1-g)),blend);
 }
 const y=yAngle>=0?c+(high-c)*yAngle:c+(c-low)*yAngle;
 const dorsal=Math.max(0,s), muzzle=sm(unit((r.z-6)/28))*7.8*dorsal**1.9;
 const cheekBrow=Math.exp(-((r.z+14)**2)/1120)*Math.exp(-((Math.abs(co)-.70)**2)/.052)*dorsal*7.7;
 const skullKeel=Math.exp(-((r.z-7)**2)/920)*dorsal**4*4.9;
 return [xAngle*(w+ridge),y+ridge*(.15+.8*dorsal)+n*(cheekBrow+skullKeel),r.z+muzzle];
}
function makeLining(neutral){
 if(neutral)return new Mat({color:0xaab1af,side:T.DoubleSide,roughness:.9});
 const material=new Mat({color:0xffffff,side:T.DoubleSide,vertexColors:true,roughness:.57,metalness:.02});
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 vOralUv;varying vec3 vOralLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOralUv=uv;vOralLocal=position;');
  s.fragmentShader='varying vec2 vOralUv;varying vec3 vOralLocal;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float inside=smoothstep(.37,.45,vOralUv.x);
   float cranialScale=sin(vOralLocal.z*.79+sin(vOralLocal.y*.34))*sin((vOralLocal.x+vOralLocal.y*.5)*.78);
   float palatalFold=.5+.5*sin(vOralLocal.z*.66+2.1*cos(vOralUv.y*12.566));
   float wetGrain=sin(vOralLocal.z*1.94+vOralLocal.y*.98)*sin(vOralLocal.x*1.13+vOralLocal.y*.83);
   float detail=mix(.26*cranialScale,.15*palatalFold+.07*wetGrain,inside);
   diffuseColor.rgb*=1.+detail;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(.80,.33+.19*palatalFold,inside);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float tissueRelief=mix(cranialScale*.40,palatalFold*.29+wetGrain*.055,inside);
   vec3 ea=dFdx(-vViewPosition),eb=dFdy(-vViewPosition);
   vec3 ra=cross(eb,normal),rb=cross(normal,ea);
   float det=dot(ea,ra);
   normal=normalize(normal*max(abs(det),1e-6)-sign(det)*(dFdx(tissueRelief)*ra+dFdy(tissueRelief)*rb));
  `);
 };
 material.customProgramCacheKey=()=> 'roj-connected-mouth-v2';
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
 const m=new Mesh(geo,neutral?new Mat({color:0xc9ccc4,roughness:.83}):new Mat({color:0xe0c9a6,roughness:.37}));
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
    c.push(.075*b+.029*x,.22*b+.036*x,.198*b+.027*x);
   }else{
    const d=sm(unit((34-r.z)/161)),roof=Math.max(0,Math.sin(a)),floor=Math.max(0,-Math.sin(a)),n=seedUnit(seed,i*rail+j%rail);
    const patch=.046*floor+.036*(.5+.5*Math.sin(r.z*.61+Math.cos(a)*2));
    const rim=r.kind==='rim'?sm(unit((r.k-.33)*1.5)):1;
    c.push(mix(.080,mix(.287,.065,d)+patch+n*.021,rim),mix(.183,mix(.092,.025,d)+.049*roof,rim),mix(.146,mix(.079,.039,d)+.016*n,rim));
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
 const ensemble=[mat(0x132d2a),mat(0x34594c),mat(0x25352b,.32),mat(0xd7dd6f,.21,{emissive:neutral?0:0xa7b937,emissiveIntensity:.23}),mat(0x100e08,.32)];
 const ellipsoid=(parent,name,mt,xyz,size,r)=>{const m=new Mesh(new T.SphereGeometry(1,24,14),mt);m.position.set(...xyz);m.scale.set(...size);if(r)m.rotation.set(...r);m.name=name;parent.add(m);return m;};
 for(const side of [-1,1]){
  const group=new Group(),eyeAt=side<0?Math.PI-.84:.84;
  const eyeSocket=surfacePoint({kind:'outer',z:-6},eyeAt,1,seed);
  group.position.set(eyeSocket[0]+side*.45,eyeSocket[1]+.24,eyeSocket[2]+.28);group.rotation.set(-.35,side*.72,0,'YXZ');head.add(group);
  ellipsoid(group,'SK03 Socket and sclera '+side,ensemble[0],[0,0,0],[7.2,3.7,4.1]);
  ellipsoid(group,'SK03 Iris '+side,ensemble[3],[0,-.38,3.22],[3,2.43,1.08]);
  ellipsoid(group,'SK03 Slit pupil '+side,ensemble[4],[0,-.32,4.24],[.65,2.13,.17]);
  ellipsoid(group,'SK03 Brow arch '+side,ensemble[1],[0,2.72,-.52],[8.8,2.21,4.61],[0,0,side*.13]);
  ellipsoid(group,'SK03 Lower lid '+side,ensemble[1],[0,-2.76,1.07],[6.4,1.14,2.37]);
  const noseAt=side<0?Math.PI-1.12:1.12;
  const nose=surfacePoint({kind:'outer',z:29},noseAt,1,seed);
  ellipsoid(head,'SK05 Nostril '+side,ensemble[0],[nose[0]+side*.42,nose[1]+.28,nose[2]+.42],[4.6,1.6,.91],[-.39,side*.35,side*.26]);
 }
}
// One continuous tongue blanket emerging from the hyoid floor, deliberately not an upright spike.
function tongue(seed,neutral){
 const n=20,w=14,pos=new Float32Array(n*(w+1)*3),ids=[];
 for(let r=1;r<n;r++)for(let j=1;j<=w;j++){const a=(r-1)*(w+1)+j-1,b=a+w+1;ids.push(a,b,a+1,a+1,b,b+1);}
 const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(ids);
 const mesh=new Mesh(geometry,new Mat({color:neutral?0xbab2aa:0x653632,roughness:.48,side:T.DoubleSide}));mesh.name='HY tongue ribbon';
 return {mesh,update(g){
  for(let r=0;r<n;r++){const t=r/(n-1),z=mix(-67,11,t),p=clearanceAt(z,g),width=.25+Math.pow(Math.sin(Math.PI*t),.62)*9.7;
   for(let j=0;j<=w;j++){const x=j/w*2-1,floor=.5*(p.yMax-p.yMin)*(-Math.pow(Math.max(0,1-Math.pow(Math.abs((width*x)/p.halfWidth),p.exponent)),1/p.exponent));
    geometry.attributes.position.setXYZ(r*(w+1)+j,p.x+x*width,p.centerY+floor+(.4+g*2.4)*Math.sin(Math.PI*t)*Math.pow(1-x*x,1.2),z);}
  }
  geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
 }};
}
export function mountMouthKit({root,seed=511,neutral=false}){
 const head=new Group();head.name='01–05 Skull and continuous oral assembly';
 const mandible=new Group();mandible.name='ML/MR synchronized pivot';mandible.position.set(0,9,-51);
 root.add(head);head.add(mandible);
 const anatomy=shell(seed,neutral);head.add(anatomy.lining);
 const hy=tongue(seed,neutral);head.add(hy.mesh);orbitAssemblies(head,neutral,seed);
 const dentition=[];
 for(const side of [-1,1])for(const upper of [true,false])for(let i=0;i<9;i++){
  const z=29-i*6.3,length=(i===1||i===4?9.5:5.5)+seedUnit(seed,i+5*side)*1.8;
  const tooth=makeFang(seed,i,length,i===1||i===4?2.15:1.37,neutral);tooth.name=(upper?'UT':'LT')+(side===-1?'-L-':'-R-')+(i+1);
  head.add(tooth);dentition.push({tooth,z,side,upper,i,length});
 }
 let active=-1,previousContraction=-1;
 function pose(open,contraction=0){
  const g=unit(open);mandible.rotation.x=g*maxAlpha;
  if(Math.abs(g-active)<.0001&&Math.abs(contraction-previousContraction)<.002)return;
  active=g;previousContraction=contraction;anatomy.update(g,contraction);hy.update(g);
  for(const {tooth,z,side,upper,i,length} of dentition){
   const a=clearanceAt(z,g),p=upper?.98+(.19*i/8):-.98-(.18*i/8),theta=side===1?p:Math.PI-p,at=lip(a,theta);
   // Bury the ring root into lining, stagger upper/lower jaw z to avoid overlap during closure.
   const angle=upper?0:Math.PI;
   const visibility=sm(unit((g-.056)/.33));
   tooth.position.set(at[0]+side*.88,at[1]+(upper?1.65:-1.65)+length*(upper?-.03:.03),at[2]+(upper?0:-1.25));
   tooth.rotation.set(upper?-.15:.16,0,angle+(upper?-side:side)*.10);
   tooth.scale.y=.10+visibility*.90;
  }
 }
 pose(0);
 return {head,mandible,lining:anatomy.lining,pose,aperture:()=>clearanceAt(LIP_PLANE,active),clearanceAt:z=>clearanceAt(z,active),
  containsOralPoint:(v,m=0)=>containsOralPoint(v,active,m),oralSockets:ORAL_SOCKETS,neckSeam:CRANIAL_NECK_SEAM};
}
