import {mountMouthKit} from './mouth-kit.mjs';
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
export function makeSerpentKit(seed=511,{neutral=false,standaloneAxial=true}={}){
 const root=new Group();
 const oral=mountMouthKit({root,seed,neutral});
 if(standaloneAxial){
  const keys=[[0,19,-87,34,19],[0,16,-108,32,20],[0,10,-128,32,20],[0,0,-158,35,23],[7,-7,-192,38,28],[23,-9,-227,38,28],[47,-9,-270,37,25],[78,-6,-316,35,26],[102,-4,-360,33,22],[117,-24,-412,29,22],[109,-38,-478,24,19],[72,-44,-537,21,15],[24,-62,-591,17,11],[-35,-71,-652,11,7],[-83,-67,-722,6,4],[-99,-75,-800,.45,.4]];
  const skin=skinRing(sweptProfile(keys),paint(neutral?0xaab1af:0xffffff,.8,{vertexColors:!neutral,side:THREE.DoubleSide}),seed,48);
  // Replace the baseline loft's noisy leading loop with the exact cranial port.
  for(let i=0;i<48;i++){const theta=i/48*Math.PI*2;skin.geometry.attributes.position.setXYZ(i,34*Math.cos(theta),19+19*Math.sin(theta),-87);}
  skin.geometry.computeVertexNormals();skin.name='Temporary axial fit model';root.add(skin);
 }
 root.userData={mouthWidth:MOUTH_WIDTH};
 return {root,...oral,mouthWidth:MOUTH_WIDTH};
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
