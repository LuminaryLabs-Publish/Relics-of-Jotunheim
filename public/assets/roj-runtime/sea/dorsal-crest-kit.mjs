// Seeded faceted shards. The same transported spine sockets drive fins and ice roots at every LOD.
export function makeDorsalCrestKit(T,{seed=511,length=1234}={}){
 const V=T.Vector3,main=[],details=[];
 const n=i=>{let x=(seed^Math.imul(i+31,982451653))|0;x=Math.imul(x^x>>>15,2246822519);return((x^(x>>>13))>>>0)/4294967296};
 for(let s=44,i=0;s<length-80;i++){
  const k=s/length,envelope=Math.max(.10,1-k**1.74),group=Math.pow(.5+.5*Math.sin(s*.021+.87),1.48);
  const cervical=1+0.19*Math.exp(-Math.pow((s-129)/64,2));
  const h=(12+62*group+19*n(i+13))*envelope*Math.min(1,.54+s*.010)*cervical;
  const d={s,h,r:(5.8+7.2*n(i+153)+3.8*group)*envelope,back:(8+27*n(i+126))*envelope,side:(n(i+231)-.5)*23*envelope,twist:n(i+300)*6.28,fracture:n(i+351),detail:false};
  main.push(d);
  if(i%3!==1)details.push({...d,s:s+4+6*n(i+693),h:h*(.39+.23*n(i+955)),r:d.r*.61,side:-Math.sign(d.side||1)*(9+9*n(i+987))*envelope,back:d.back*.57,detail:true});
  s+=21+15*n(i+412)+2*Math.sin(s*.041)-3*k;
 }
 const all=[...main,...details],c=6,levels=4,ringVerts=c*levels+1,webs=[];
 for(let i=0;i<main.length-1;i++)if(i%4!==2&&i%7!==4)webs.push(i);
 const extra=webs.length*16,capacity=all.length*ringVerts+extra, positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3),near=[],far=[];
 function t(a,b,c,f=true){near.push(a,b,c);if(f)far.push(a,b,c);}
 function color(at,y,r,g,b){
  colors[at*3]=r*y;colors[at*3+1]=g*y;colors[at*3+2]=b*y;
 }
 const heights=[0,.26,.51,.75],radii=[.90,1.07,.80,.46],sides=[1,.78,1.06,.72,.86,.63];
 for(let j=0;j<all.length;j++){
  const d=all[j],base=j*ringVerts;for(let i=0;i<levels;i++)for(let k=0;k<c;k++){
   const f=heights[i],shine=(k%3===0?.90:.52)+.16*n(j*11+k),split=i===2&&k%2===Math.floor(d.fracture*2);
   color(base+i*c+k,shine*(split?.48:1.0),.025+.48*f,.115+.66*f,.25+.70*f);
   const q=(k+1)%c;
   if(i){
    const a=base+(i-1)*c,b=base+i*c;
    t(a+k,a+q,b+k,!d.detail);t(a+q,b+q,b+k,!d.detail);
   }
   if(i===levels-1)t(base+i*c+k,base+i*c+q,base+ringVerts-1,!d.detail);
  }
  color(base+ringVerts-1,1,.57,.81,1);
 }
 for(let j=0;j<webs.length;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++){
  const x=all.length*ringVerts+j*16+i*4+k,f=k/3;
  color(x,.83,.046+.07*f,.17+.21*f,.35+.29*f);
  if(i&&k){t(x-5,x-4,x,false);t(x-5,x,x-1,false);}
 }
 const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
 geom.setAttribute('position',attr);geom.setAttribute('color',new T.BufferAttribute(colors,3));attr.setUsage(T.DynamicDrawUsage);geom.setIndex(near);
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,metalness:.07,roughness:.37});
 const mesh=new T.Mesh(geom,mat);mesh.name='Dorsal crest · jagged blue ice shards and low webbing';mesh.frustumCulled=false;
 const frames=all.map(()=>({B:new V(),R:new V(),U:new V(),T:new V()}));
 const a=new V(),b=new V(),p=new V();
 function tip(j,k,v){const f=frames[j],d=all[j];return v.copy(f.B).addScaledVector(f.U,d.h*k).addScaledVector(f.T,d.back*k**1.8).addScaledVector(f.R,d.side*k**1.3+d.r*.30*Math.sin(k*6.4+j)*k);}
 let last='near';
 function pose(sample,lod='near'){
  if(last!==lod){geom.setIndex(lod==='near'?near:far);last=lod;}
  for(const [j,d] of all.entries()){
   const f=frames[j],r=sample(d.s,f.B,f.R,f.U,f.T);
   f.B.addScaledVector(f.U,r[1]-2).addScaledVector(f.R,d.detail?d.side*.69:0);
   for(let i=0;i<levels;i++)for(let k=0;k<c;k++){
    const a0=k*2*Math.PI/c+d.twist, nick=i===2&&k===Math.floor(d.fracture*c), radius=radii[i]*sides[k]*d.r*(nick?.67:1);
    tip(j,heights[i]+(nick?.051:0),p).addScaledVector(f.R,Math.cos(a0)*radius).addScaledVector(f.T,Math.sin(a0)*radius*.82);
    attr.setXYZ(j*ringVerts+i*c+k,p.x,p.y,p.z);
   }
   tip(j,1,p);attr.setXYZ(j*ringVerts+ringVerts-1,p.x,p.y,p.z);
  }
  for(const [k,j] of webs.entries())for(let i=0;i<4;i++)for(let l=0;l<4;l++){
   const u=i/3,v=l/3,h=v*(.46-.20*Math.sin(u*Math.PI));
   tip(j,h,a);tip(j+1,h,b);p.copy(a).lerp(b,u).addScaledVector(frames[j].R,2.2*Math.sin(u*Math.PI)*Math.sin(v*Math.PI));
   attr.setXYZ(all.length*ringVerts+k*16+i*4+l,p.x,p.y,p.z);
  }
  attr.needsUpdate=true;geom.computeVertexNormals();
 }
 return {mesh,pose,stats:()=>({spines:main.length,shards:all.length,webPanels:webs.length,vertices:capacity,triangles:geom.index.count/3})};
}
