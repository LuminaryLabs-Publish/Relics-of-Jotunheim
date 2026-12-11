import * as T from 'three';
const PI=Math.PI,TAU=PI*2;
export function createRelicEffectKit(root){
 const count=108,p=new Float32Array(count*3),colors=new Float32Array(count*3),g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
 const spot=new T.DataTexture(Uint8Array.from({length:32*32*4},(_,i)=>{
  const x=(Math.floor(i/4)%32+.5)/16-1,y=(Math.floor(i/128)+.5)/16-1;
  return i%4===3?Math.round(255*Math.max(0,1-Math.hypot(x,y))**1.9):255;
 }),32,32,T.RGBAFormat);spot.needsUpdate=true;
 const points=new T.Points(g,new T.PointsMaterial({map:spot,transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexColors:true,size:.21}));
 points.visible=false;points.frustumCulled=false;root.add(points);
 const path=new T.BufferGeometry(),pathPoints=new Float32Array(82*3);
 path.setAttribute('position',new T.BufferAttribute(pathPoints,3).setUsage(T.DynamicDrawUsage));
 const ribbon=new T.Line(path,new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 ribbon.visible=false;ribbon.frustumCulled=false;root.add(ribbon);
 const light=new T.PointLight(0xffb366,0,6,2);root.add(light);light.visible=false;
 let current=null,t=0,heading=0;
 function cast(spec,s){
  current=spec;t=0;heading=s.heading||0;
  points.position.set(s.x,s.y+.25,s.z);ribbon.position.copy(points.position);
  ribbon.material.color.set(spec.color);light.position.set(s.x,s.y+1,s.z);
  points.visible=ribbon.visible=true;tick(.001);
 }
 function position(a,q,u,index){
  const f=Math.sin(q*31+index*1.37)*.15;
  if(current.shape==='trail'){
   const length=(.25+q*7)*(.22+u*.78),j=Math.sin(q*9-u*4)*.44+Math.sin(a)*f;
   return [-Math.sin(heading)*length+Math.cos(heading)*j,.28+.46*Math.sin(q*PI)+.19*Math.cos(a),-Math.cos(heading)*length-Math.sin(heading)*j];
  }
  if(current.shape==='ring'){const r=(.36+2.10*u)*(.91+.11*Math.sin(a*7))+f;return [Math.cos(a)*r,.04+q*q*1.85*u,Math.sin(a)*r];}
  const b=a+u*5,r=.52+.81*q+.30*Math.sin(u*PI);
  return [Math.cos(b)*r,.10+3.0*q*(.55+u*.45),Math.sin(b)*r];
 }
 function tick(dt){
  if(!current)return;
  t+=dt;const u=Math.min(1,t/1.65),fin=(1-u)**.8;
  if(u>=1){current=null;points.visible=ribbon.visible=false;light.visible=false;return;}
  light.visible=current.shape==='ring';light.intensity=light.visible?12*(1-u)**1.4:0;
  const c=new T.Color(current.color);
  for(let i=0;i<count;i++){
   const q=(i+.5)/count,a=current.shape==='helix'?q*TAU*2.7+(i%3)*.34:TAU*(i*.61803399%1);
   p.set(position(a,q,u,i),i*3);
   const brighten=.48+.52*Math.sin(i*3.7-t*8)**2;colors.set([c.r*brighten,c.g*brighten,c.b*brighten],i*3);
  }
  for(let i=0;i<82;i++){const q=i/81,a=current.shape==='trail'?0:current.shape==='ring'?q*TAU:q*TAU*2.7;pathPoints.set(position(a,current.shape==='ring'?0:q,u,0),i*3);}
  g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=path.attributes.position.needsUpdate=true;
  points.material.opacity=fin*.82;ribbon.material.opacity=Math.min(.65,fin);
 }
 return {cast,tick,active:()=>current?.shape??null};
}
