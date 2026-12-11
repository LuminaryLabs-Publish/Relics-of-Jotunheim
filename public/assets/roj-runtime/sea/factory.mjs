import {T as THREE} from '../assets/three.module-C0lSiERE.js';
export {THREE};
export const MOUTH_WIDTH=100;
const {Vector3:V,Color,Mesh,Group,MeshStandardMaterial:Mat}=THREE;
export const tide=(x,z,t)=>.68*Math.sin(.064*x+.034*z+t*.66)+.42*Math.sin(-.028*x+.082*z-t*.83)+.23*Math.sin(.16*x+.104*z+t*1.3);
const paint=(color,roughness=.82,opts={})=>new Mat({color,roughness,...opts});
const floatAttr=(a)=>new THREE.Float32BufferAttribute(a,3);
const randomSeed=n=>()=>{n=Math.imul(n,1664525)+1013904223>>>0;return n/4294967296};
function shapeMesh(positions,indices,material,colors=null){
 const g=new THREE.BufferGeometry().setAttribute('position',floatAttr(positions));g.setIndex(indices);
 if(colors)g.setAttribute('color',floatAttr(colors));g.computeVertexNormals();return new Mesh(g,material);
}
function sweptProfile(keys){
 const curve=new THREE.CatmullRomCurve3(keys.map(p=>new V(...p.slice(0,3))),false,'centripetal');
 const radius=new THREE.CatmullRomCurve3(keys.map((p,i)=>new V(p[3],p[4],i)),false,'centripetal');
 return Array.from({length:105},(_,i)=>{const t=i/104,at=curve.getPoint(t),orth=curve.getTangent(t).cross(new V(0,1,0)).normalize(),r=radius.getPoint(t);return [at.x,at.y,at.z,Math.max(.38,r.x),Math.max(.32,r.y),orth.x,orth.z]});
}
function skinRing(widths,material,seed,segments=32){
 const rand=randomSeed(seed),points=[],idx=[],c=[];
 widths.forEach(([x,y,z,rx,ry,ux=1,uz=0],i)=>{for(let j=0;j<segments;j++){
  const a=j/segments*Math.PI*2,ruffle=1+.025*Math.cos(7*a+i*.16)+.017*Math.sin(13*a-i*.17)+.006*(rand()-.5);
  points.push(x+rx*Math.cos(a)*ruffle*ux,y+ry*Math.sin(a)*ruffle,z+rx*Math.cos(a)*ruffle*uz);
  const dark=.45+.5*rand(),belly=Math.max(0,-Math.sin(a));
  c.push(.055*dark+.12*belly,.22*dark+.19*belly,.205*dark+.12*belly);
  if(i&&j<segments){let q=(i-1)*segments+j,r=(i-1)*segments+(j+1)%segments;idx.push(q,r,q+segments,r,r+segments,q+segments);}
 }});
 return shapeMesh(points,idx,material,c);
}
function surfaceGrid(rows,material){const pos=[],ind=[];rows.forEach((row,i)=>row.forEach((p,j)=>{pos.push(...p);if(i&&j){const a=(i-1)*row.length+j-1,b=a+1,c=a+row.length,d=c+1;ind.push(a,b,c,b,d,c)}}));return shapeMesh(pos,ind,material);}
function tooth(radius,length,bend,mat){const rings=Array.from({length:8},(_,i)=>{const p=i/7,t=radius*Math.max(.02,(1-p)**.82);return [bend*p*p,-length*p,-length*.27*p*p,t,t];});
 const pos=[],ind=[];for(let i=0;i<rings.length;i++){const[x,y,z,r]=rings[i];for(let j=0;j<10;j++){const a=j/10*Math.PI*2;pos.push(x+r*Math.cos(a),y,z+r*Math.sin(a));if(i){const u=(i-1)*10+j,v=(i-1)*10+(j+1)%10;ind.push(u,v,u+10,v,v+10,u+10);}}}return shapeMesh(pos,ind,mat);}
function socket(section,z){
 for(let i=1;i<section.length;i++){if(z<section[i][0])continue;
 const a=section[i-1],b=section[i],t=(a[0]-z)/(a[0]-b[0]);return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
 return section.at(-1).slice(1,3);
}
export function makeSerpentKit(seed=511){
 const root=new Group(),head=new Group(),mandible=new Group(),eyeMat=paint(0xbcd779,.17,{emissive:0x4f751e,emissiveIntensity:.64,metalness:.06}),hide=paint(0xffffff,.77,{vertexColors:true,side:THREE.DoubleSide}),ice=paint(0x3b625b,.59,{side:THREE.DoubleSide}),mouth=paint(0x15070a,.84,{side:THREE.DoubleSide}),gum=paint(0x602020,.84,{side:THREE.DoubleSide}),fang=paint(0xd7c9a5,.52),rand=randomSeed(seed);
 hide.onBeforeCompile=(shader)=>{
  shader.vertexShader='varying vec3 serpentLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nserpentLocal=position;');
  shader.fragmentShader='varying vec3 serpentLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float reptA=sin(serpentLocal.z*2.03+sin(serpentLocal.y*.39)*1.15);
   float reptB=sin((serpentLocal.x+serpentLocal.y*.63)*1.91+reptA*.85);
   float reptScale=pow(max(0.,reptA*.48+reptB*.52),1.68);
   diffuseColor.rgb*=.79+.34*reptScale;
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 qa=dFdx(-vViewPosition),qb=dFdy(-vViewPosition);
   vec3 ra=cross(qb,normal),rb=cross(normal,qa);
   float det=dot(qa,ra);
   normal=normalize(normal*max(abs(det),1e-6)-sign(det)*(dFdx(reptScale*.18)*ra+dFdy(reptScale*.18)*rb));
  `);
 };
 hide.customProgramCacheKey=()=>'roj-serpent-scale-weave-v1';
 root.add(head);head.add(mandible);
 const profiles=[[0,11,41,1.8,1],[0,11,40,11,3.3],[0,12.3,34,23,6],[0,13,23,34,8],[0,15.8,14,41,11],[0,19,0,54,15.4],[0, 24,-16,55,18],[0,26,-33,48,19],[0,27,-50,43,19],[0,23,-68,39,19],[0,19,-87,34,19],[0,16,-108,32,20]];
 const neck=[[0,10,-128,32,20],[0,0,-158,35,23],[7,-7,-192,38,28],[23,-9,-227,38,28],[47,-9,-270,37,25],[78,-6,-316,35,26],[102,-4,-360,33,22],[117,-24,-412,29,22],[109,-38,-478,24,19],[72,-44,-537,21,15],[24,-62,-591,17,11],[-35,-71,-652,11,7],[-83,-67,-722,6,4],[-99,-75,-800,0.45,.4]];
 const axial=skinRing(sweptProfile([...profiles,...neck]),hide,seed,48);axial.name='Cranial loft';head.add(axial);
 const jawSkin=skinRing([[0,-1,38,2,1],[0,-2,34,14,3],[0,-5,24,26,5],[0,-9,12,38,7],[0,-13,-4,48,8],[0,-16,-18,50,9],[0,-22,-37,45,10],[0,-24,-52,34,8]],hide,seed+2);
 const grid=(sections,upper)=>sections.map(([z,width,y,inside])=>Array.from({length:13},(_,j)=>{const t=j/6-1,arch=(1-t*t)*inside;return [width*t,y+(upper?arch:-arch),z+(1-t*t)*.84];}));
 const upper=[ [39,11,10,.6],[31,23,9,1.4],[20,34,7,2.4],[7,43,6,3.3],[-8,50,5,5.5],[-30,48,1,6.0],[-49,35,-6,7.5] ];
 const lower=[ [36,8,-1,.6],[29,19,-2,2],[18,32,-4,3.0],[4,44,-5,4.9],[-14,48,-8,5.1],[-36,43,-13,6.3],[-51,33,-16,5] ];
 const maxillary=surfaceGrid(grid(upper,true),mouth);maxillary.name='Upper inner palate';
 const palate=surfaceGrid(grid(lower,false),gum);palate.name='Lower muscular palate';
 const throat=skinRing([[0,-8,-48,35,17],[0,-10,-58,26,14],[0,-17,-67,15,10],[0,-19,-76,2.1,2]],mouth,seed+30,36);throat.name='Pharyngeal funnel';
 const tongue=surfaceGrid(Array.from({length:11},(_,i)=>{const p=i/10,r=Math.sin(Math.PI*(.08+.86*p))*10;return Array.from({length:11},(_,j)=>{const t=j/5-1;return [r*t,-15+(1-t*t)*5+p*9,-49+p*67-Math.max(0,Math.abs(t)-.4)*3.1]})}),paint(0x7b393d,.41,{side:THREE.DoubleSide}));tongue.name='Subdermal tongue';mandible.add(tongue);
 head.add(maxillary,throat);mandible.add(jawSkin,palate);
 const jawAxis=-53,jawY=-12;
 for(const side of [-1,1]){
  const pivot=new Mesh(new THREE.SphereGeometry(1,18,12),paint(0x274b48,.89));
  pivot.name=side===-1?'Left jaw joint':'Right jaw joint';
  pivot.scale.set(7.7,9.5,8.3);pivot.position.set(side*39,jawY,jawAxis);head.add(pivot);
 }
 for(const side of [-1,1]){
  const socketMaterial=paint(0x694237,.76);
  for(let j=0;j<11;j++){
   const z=32-j*6.65,[w,y]=socket(upper,z),[dw,dy]=socket(lower,z-1.0),primary=j===4||j===6;
   const l=(primary?17:6.5)+rand()*3.6,t=tooth(primary?2.4:1.5,l,-side*l*.14,fang);
   const x=side*(w*.90);t.position.set(x,y+1,z);t.name='Upper dentary '+side+'/'+j;head.add(t);
   const jt=tooth(primary?1.65:1.3,l*.61,-side*l*.10,fang);
   jt.rotation.z=Math.PI;jt.position.set(side*dw*.88,dy-1,z-1);jt.name='Lower dentary '+side+'/'+j;mandible.add(jt);
   const papilla=new Mesh(new THREE.SphereGeometry(1,9,6),socketMaterial);
   papilla.scale.set(2,1.65,2);papilla.position.set(x,y+.6,z);papilla.name='Socket '+side+'/'+j;head.add(papilla);
  }
   const dark=paint(0x092921,.91),brow=paint(0x2b5049,.84),pupil=paint(0x08120c,.25);
  const orbit=new Group();orbit.position.set(side*48.2,30.6,-14.2);orbit.rotation.y=side*.76;head.add(orbit);
  const ell=(name,mat,xyz,scale)=>{const m=new Mesh(new THREE.SphereGeometry(1,18,10),mat);m.name=name;m.scale.set(...scale);m.position.set(...xyz);orbit.add(m);return m;};
  ell('Scleral ring '+side,dark,[0,0,0],[5.65,3.6,3.1]);
  ell('Iris '+side,eyeMat,[0,.12,2.1],[3.4,2.6,1.6]);
  ell('Pupil '+side,pupil,[0,.1,3.57],[.63,2.1,.24]);
  const lid=ell('Socket brow '+side,brow,[0,2.65,.28],[6.4,2.1,3.5]);lid.rotation.z=side*.14;
  ell('Lower lid '+side,brow,[0,-2.74,.32],[5.82,1.34,3.2]);
  const nostril=new Mesh(new THREE.SphereGeometry(1,12,8),dark);nostril.name='Nostril '+side;
  nostril.position.set(side*18,15.7,34.6);nostril.rotation.set(.36,side*.36,-side*.24);nostril.scale.set(3.6,1.43,1.13);head.add(nostril);
  }
 for(let k=0;k<24;k++){
  const pts=sweptProfile([...profiles,...neck]),row=pts[Math.floor(k/23*85)+11];
  const [x,y,z,rx,ry,ux,uz]=row,size=(.72+.27*rand())*(8-k*.21);
  const sc=surfaceGrid(
   [[[-size*.86,0,4],[0,0,7],[size*.86,0,4]],
    [[-size*.75,size*.48,-2],[0,size*1.28,0],[size*.75,size*.48,-2]],
    [[-size*.52,size*.85,-7],[0,size*1.61,-10],[size*.52,size*.85,-7]],
    [[-.48,0,-14],[0,size*.56,-15],[.48,0,-14]]],ice);
  sc.name='Keel scute '+k;sc.position.set(x,y+ry-.7,z);sc.rotation.y=Math.atan2(-uz,ux);
  head.add(sc);
 }
  root.userData={mouthWidth:MOUTH_WIDTH};
 const jawContents=new Group(); for(const part of [...mandible.children])jawContents.add(part);
 jawContents.position.set(0,-jawY,-jawAxis);mandible.position.set(0,jawY,jawAxis);mandible.add(jawContents);
 const folds=[];
 for(const side of [-1,1]){
  const fold=surfaceGrid(Array.from({length:10},()=>Array.from({length:9},()=>[0,0,0])),paint(0x492b2e,.78,{side:THREE.DoubleSide}));
  fold.name='Gill fold '+side;head.add(fold);folds.push([side,fold]);
 }
 function pose(open){
  const alpha=Math.max(0,Math.min(1,open))*1.08,co=Math.cos(alpha),sn=Math.sin(alpha);
  mandible.rotation.x=alpha;
  for(const [side,fold] of folds){
   const p=fold.geometry.attributes.position;
   for(let j=0;j<10;j++){const t=j/9,px=side*(36+10*t),py=-7+11*t,pz=-53+31*t;
    const oy=-18+9*t-jawY,oz=pz-jawAxis,dy=jawY+co*oy-sn*oz,dz=jawAxis+sn*oy+co*oz;
    for(let i=0;i<9;i++){const r=i/8,w=Math.sin(Math.PI*r)*Math.sin(Math.PI*t)*Math.sin(alpha);p.setXYZ(j*9+i,px+side*w*3.4,py+(dy-py)*r+w*.9,pz+(dz-pz)*r-w*2.3);}
   }
   p.needsUpdate=true;fold.geometry.computeVertexNormals();fold.geometry.computeBoundingSphere();
  }
 }
 pose(0);
 return {root,head,mandible,pose,mouthWidth:MOUTH_WIDTH};
}
export function makeLongshipKit(seed=137){
 const ship=new Group(),wood=paint(0x512712,.79,{side:THREE.DoubleSide}),rib=paint(0x26241d,.9),trim=paint(0x996844,.88),canvas=paint(0xa76c51,.91,{side:THREE.DoubleSide}),ochre=paint(0xe0bc78,.88,{side:THREE.DoubleSide}),iron=paint(0x5b6261,.48,{metalness:.26}),rand=randomSeed(seed);
 const rows=[];
 for(let i=0;i<=30;i++){
  const s=i/30*2-1,b=Math.max(.035,Math.pow(1-s*s,.76)),rise=Math.pow(Math.abs(s),4)*3.2,z=s*13.5;
  rows.push(Array.from({length:21},(_,j)=>{let a=Math.PI*j/20;return [Math.cos(a)*3.65*b,1.35+rise-Math.sin(a)*(1.98+.21*b),z]}));
 }
 ship.add(surfaceGrid(rows,wood));
 for(let s of [-1,1]){
  for(let j=0;j<4;j++){
   const points=rows.map(r=>new V(...r[s<0?20-j:j]));
   const curve=new THREE.CatmullRomCurve3(points);
   ship.add(new Mesh(new THREE.TubeGeometry(curve,38,.092,5,false),j===0?trim:rib));
  }
  for(let j=-4;j<=4;j++){
    const x=s*3.59*Math.pow(1-(j*2/13.5)**2,.76);
    const sh=new Mesh(new THREE.CylinderGeometry(.76,.76,.094,15),j%3===0?ochre:iron);sh.rotation.z=Math.PI/2;sh.position.set(x,1.19,j*2);ship.add(sh);
    const boss=new Mesh(new THREE.SphereGeometry(.18,9,6),trim);boss.position.set(x+s*.10,1.19,j*2);ship.add(boss);
  }
 }
 for(let k=-12;k<=12;k++){
  const z=k*.91,b=Math.pow(1-(z/13.5)**2,.76),p=new Mesh(new THREE.BoxGeometry(b*6.92,.16,.88),k%3===0?trim:wood);p.position.set(0,.76+Math.pow(Math.abs(z)/13.5,4)*2.9,z);ship.add(p);
 }
 const dragon=new THREE.CatmullRomCurve3([[0,2,11.3],[0,5.7,13.8],[0,6.5,14.3],[0,8.3,14.7],[0,8.85,16],[0,8.3,16.9],[0,7.93,15.3]].map(p=>new V(...p)));
 ship.add(new Mesh(new THREE.TubeGeometry(dragon,20,.38,7,false),trim));
 const gaff=new Mesh(new THREE.CylinderGeometry(.15,.26,16,9),rib);gaff.position.y=8.55;ship.add(gaff);
 const sprit=new Mesh(new THREE.CylinderGeometry(.14,.18,15,8),trim);sprit.rotation.z=Math.PI/2;sprit.position.set(0,14.95,0);ship.add(sprit);
 const sail=new Group();ship.add(sail);
 for(let band=0;band<9;band++){
  const sg=Array.from({length:13},(_,j)=>Array.from({length:5},(_,i)=>{
   const a=(band+i/4)/9*2-1,t=j/12;
   return [a*(7.1-.8*t),14.65-t*10.15+Math.abs(a)**3*t*1.1,Math.sin(Math.PI*t)*3.22*(1-a*a)+.12*Math.sin(a*13.7+t*7)];
  }));sail.add(surfaceGrid(sg,band===2||band===6?ochre:canvas));
 }
 for(const x of [-1,1])for(const z of [-9,10]){
  const cr=new THREE.CatmullRomCurve3([[x*6.9,14.6,.18],[x*4.02,8.9,0],[x*(1.7+rand()*.18),1.15,z]].map(p=>new V(...p)));
  ship.add(new Mesh(new THREE.TubeGeometry(cr,13,.041,5,false),rib));
 }
 return {root:ship,sail};
}
export function makeWaveKit(){
 const geom=new THREE.PlaneGeometry(1500,1500,88,88);geom.rotateX(-Math.PI/2);
 const mat=new THREE.ShaderMaterial({uniforms:{time:{value:0},seaOffset:{value:new THREE.Vector2()},sun:{value:new V(-.55,.31,-.76).normalize()}},vertexShader:`
  uniform float time; uniform vec2 seaOffset; varying vec3 w;
  float tide(vec2 p){return .68*sin(.064*p.x+.034*p.y+time*.66)+.42*sin(-.028*p.x+.082*p.y-time*.83)+.23*sin(.16*p.x+.104*p.y+time*1.3);}
  void main(){vec4 q=modelMatrix*vec4(position,1.);q.y+=tide(q.xz+seaOffset);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,fragmentShader:`
  uniform float time; uniform vec2 seaOffset; uniform vec3 sun; varying vec3 w;
  float wave(vec2 p){return .68*sin(.064*p.x+.034*p.y+time*.66)+.42*sin(-.028*p.x+.082*p.y-time*.83)+.23*sin(.16*p.x+.104*p.y+time*1.3)+.067*sin(.78*p.x+.32*p.y+time*2.7)*sin(.46*p.x-.64*p.y-time*1.8);}
  void main(){vec2 p=w.xz+seaOffset;float h=wave(p);
  vec3 n=normalize(vec3(h-wave(p+vec2(.55,0)),.55,h-wave(p+vec2(0,.55))));
  vec3 eye=normalize(cameraPosition-w);float f=pow(1.-max(0.,dot(eye,n)),4.);
  float gloss=pow(max(0.,dot(reflect(-sun,n),eye)),45.);
  float fleck=smoothstep(.92,1.31,h)*(.45+.55*sin(2.7*p.x+.81*p.y));
  vec3 c=mix(vec3(.027,.10,.11),vec3(.24,.41,.40),f);c+=gloss*vec3(.65,.42,.23)*.7+max(fleck,0.)*vec3(.16,.28,.24);
  float d=length(cameraPosition.xz-w.xz);c=mix(c,vec3(.33,.48,.49),smoothstep(240.,740.,d));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});const mesh=new Mesh(geom,mat);return {mesh,tick:(t)=>mat.uniforms.time.value=t};
}
