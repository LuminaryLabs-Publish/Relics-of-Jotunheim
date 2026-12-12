import {makeDorsalCrestKit} from './dorsal-crest-kit.mjs';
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
/**
 * Separate R49 axial anatomy. Meter scale, +Y up, -Z down creature.
 * One continuous cervical/trunk/caudal skin; pinned skull interface, not an encounter controller.
 * Ordered floats in ring 0 and ring 1 are the integration contract.
 */
export const AXIAL_SAMPLES=48;
export const AXIAL_SEAM=Object.freeze({center:[0,19,-87],radii:[34,19],samples:AXIAL_SAMPLES,zAxis:[0,0,-1]});
export const AXIAL_BRIDGE=Object.freeze({center:[0,16,-108],radii:[32,20],samples:AXIAL_SAMPLES});
const bridgeDistance=Math.hypot(21,3), total=1234, profileLength=1014, tau=Math.PI*2;
const key=Object.freeze([
 // Hold the two entrance rings, then shape the neck into a raised S and roll into the belly.
 [bridgeDistance, 0,-.1419,32,20],[45,-.20,.04,36.0,24.7],[72,-.45,.29,39.6,27.4],
 [108,-.61,.46,42.0,30.4],[151,-.66,.42,44.0,33.0],
 [215,-.39,.26,43.8,34.5],[295,.11,-.07,44.0,34.1],
 [375,.56,-.36,42.6,32.7],[459,.66,-.44,38.8,29.6],
 [538,.37,-.18,35.2,26.1],[631,-.17,.17,30.5,22.8],
 [710,-.63,.40,24.6,18.3],[784,-.72,.26,17.8,12.7],
 [846,-.46,.031,12.3,8.6],[908,-.09,-.15,8.1,5.7],
 [961,.28,-.12,4.6,3.08],[994,.48,-.03,2.15,1.24],[profileLength,.57,.02,.32,.21]
]);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const q=clamp(x,0,1);return q*q*(3-2*q)};
const lerp=(a,b,t)=>a+(b-a)*t;
const span=(s,a,b)=>smooth((s-a)/(b-a));
const noise=(s,seed)=>{let x=(Math.floor(s)*2654435761^seed)>>>0;x=Math.imul(x^(x>>>16),0x45d9f3b)>>>0;x=Math.imul(x^(x>>>16),0x45d9f3b)>>>0;return ((x^(x>>>16))>>>0)/4294967295};
const semanticRegions=Object.freeze([
 Object.freeze({name:'cervical',prefix:'CV',start:0,end:151,count:12}),
 Object.freeze({name:'trunk',prefix:'TR',start:151,end:631,count:24}),
 Object.freeze({name:'caudal',prefix:'CA',start:631,end:total,count:20})
]);
const periodic=(time,rate)=>time*rate*tau;
function param(s,out){
 // Stretch the midbody and tail, preserving the neck interface and anterior stations.
 if(s>151)s=151+(s-151)*(profileLength-151)/(total-151);
 let i=1;while(i<key.length-1&&s>key[i][0])i++;
 const a=key[i-1],b=key[i],pr=key[Math.max(0,i-2)],ne=key[Math.min(key.length-1,i+1)],len=b[0]-a[0],
 t=clamp((s-a[0])/len,0,1),t2=t*t,t3=t2*t;
 // Hermite avoids kink/constant-gradient through trunk seams; taper remains positive by cap.
 for(let j=1;j<=4;j++){
  const m0=(b[j]-pr[j])/(b[0]-pr[0]),m1=(ne[j]-a[j])/(ne[0]-a[0]);
  out[j-1]=(2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*m0*len+(-2*t3+3*t2)*b[j]+(t3-t2)*m1*len;
 }
 return out;
}
const angleFrames=Array.from({length:AXIAL_SAMPLES},(_,j)=>[Math.cos(tau*j/AXIAL_SAMPLES),Math.sin(tau*j/AXIAL_SAMPLES)]);
const xyz=x=>[x.x,x.y,x.z];
const almostFinite=(x,f)=>typeof x==='number'&&Number.isFinite(x)?x:f;
function palette(u,a,j,seed){
 const sin=Math.sin(a), belly=smooth((-sin-.13)/.66), dorsal=smooth((sin-.12)/.86);
 const flank=.57+.23*Math.sin(u*.051+3*a+seed*.0015)+.12*Math.cos(u*.098-4*a);
 const ribs=.95+.05*Math.sin(u*.16+Math.abs(Math.cos(a))*.9);
 const freckle=.92+.16*noise(j+Math.round(u*7.3),seed);
 const vel=(.90+.15*flank)*ribs*freckle;
 return [
  (.038+.025*dorsal+.31*belly)*vel,
  (.104+.038*dorsal+.40*belly)*vel,
  (.195+.134*dorsal+.45*belly)*vel
 ];
}
export function makeSerpentAxial(T, options={}){
 if(!T?.BufferGeometry||!T.Vector3)throw new TypeError('makeSerpentAxial requires Three-compatible constructors.');
 const {Vector3:V,Mesh,MeshStandardMaterial,BufferGeometry,Float32BufferAttribute}=T;
 const seed=Number.isFinite(options.seed)?options.seed|0:511;
 const density=options.density==='medium'?10:8;
 const ringDistances=[0,bridgeDistance];
 // Same arc stations under every pose: no time-dependent remeshing and no accumulating error.
 const nSteps=Math.ceil((total-bridgeDistance)/density),step=(total-bridgeDistance)/nSteps;
 for(let i=1;i<=nSteps;i++)ringDistances.push(bridgeDistance+i*step);
 const N=ringDistances.length, C=AXIAL_SAMPLES;
 const plateDefinitions=[];
 for(let s=76,j=0;s<76;j++){
  const gap=20+17*noise(j+451,seed), height=(2.8+4.4*noise(j+124,seed))*Math.max(.18,1-s/1150);
  if(j%5!==3){
   const flared=Math.max(.11,1-s/total),len=(7.6+5*noise(j+112,seed))*(.73+.22*flared),wide=(2.9+2.0*noise(j+498,seed))*(.54+.46*flared),h=height*1.19,asym=(noise(j+72,seed)-.5)*.55;
   const points=[[-wide,0,-len*.56],[wide,0,-len*.51],[wide*.87,0,len*.43],[-wide*.89,0,len*.46],
    [-wide*.75,h*.51,-len*.24],[wide*.63,h*.58,-len*.22],[wide*.57,h*.43,len*.41],[-wide*.58,h*.48,len*.33],
    [asym,h,len*.07],[asym*2,h*.76,len*.80]];
   plateDefinitions.push({s,points,h,len});
  }
  s+=gap;
 }
 const plateV=10, baseCount=N*C, count=baseCount+plateDefinitions.length*plateV+1;
 const points=new Float32Array(count*3),colors=new Float32Array(count*3);
 const frames=ringDistances.map(s=>({s,center:new V(),R:new V(),U:new V(),T:new V(),rx:1,ry:1}));
 const inds=(stride)=> {
  const idx=[],stations=[0,1];
  for(let i=2;i<N-1;i+=stride)stations.push(i);
  if(stations.at(-1)!==N-1)stations.push(N-1);
  for(let i=1;i<stations.length;i++){
   const p=stations[i-1]*C,q=stations[i]*C;
   for(let j=0;j<C;j++){const k=(j+1)%C;idx.push(p+j,q+j,p+k,p+k,q+j,q+k);}
  }
  // Rear cap is asymmetric and narrow; no front cap so the cranial loom retains one real edge.
  const last=(N-1)*C;
  for(let j=0;j<C;j++)idx.push(last+j,count-1,last+(j+1)%C);
  const triangles=[0,1,2,0,2,3,0,4,1,1,4,5,1,5,2,2,5,6,2,6,3,3,6,7,3,7,0,0,7,4,4,8,5,5,8,6,6,8,9,6,9,7,7,9,4,4,9,8];
  for(let i=0;i<plateDefinitions.length;i++){
   const v=baseCount+i*plateV,{points,h,len}=plateDefinitions[i];
   if(stride>1&&i%2)continue;
   const interior=new V(0,h*.24,len*.07);
   for(let j=0;j<triangles.length;j+=3){
    const ia=triangles[j],ib=triangles[j+1],ic=triangles[j+2],a=new V(...points[ia]),b=new V(...points[ib]),c=new V(...points[ic]);
    const normal=new V().subVectors(b,a).cross(new V().subVectors(c,a));
    const outward=a.clone().add(b).add(c).multiplyScalar(1/3).sub(interior);
    if(normal.dot(outward)>0)idx.push(v+ia,v+ic,v+ib); // R,U,-Z transport flips local handedness.
    else idx.push(v+ia,v+ib,v+ic);
   }
  }
  return idx;
 };
 const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(points,3));
 geo.setAttribute('color',new Float32BufferAttribute(colors,3));
 if(T.DynamicDrawUsage!==undefined)geo.attributes.position.setUsage(T.DynamicDrawUsage);
 const near=inds(1),far=inds(3);
 let lastLod='near',opts={time:0,drive:0,bend:0};
 geo.setIndex(near);
 const mat=options.material??new MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.66,metalness:.08});
 if(!options.material&&options.shader!==false){
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec3 axialUv; varying vec3 serpentAxialUv; varying float realScale;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nserpentAxialUv=axialUv;realScale=length(modelMatrix[0].xyz);');
   shader.fragmentShader=('varying vec3 serpentAxialUv; varying float realScale;\n'+plateGLSL)+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float s=serpentAxialUv.x;
      float aa=atan(serpentAxialUv.z,serpentAxialUv.y);
      float ventral=smoothstep(.38,.78,-sin(aa));
      vec2 plate=rojPlate(s,aa,length(fwidth(serpentAxialUv.yz)),.24);
      float plateS=.078*s+.000023*s*s+.075*sin(s*.074);
      float rib=plateS+.49*pow(abs(cos(aa)),1.65)+.052*cos(aa)*sin(s*.041);
      float pitch=fract(rib), ribBlur=smoothstep(.17,.48,fwidth(rib));
      float lapped=smoothstep(.07,.29,pitch)*(1.-smoothstep(.79,1.,pitch));
      float rim=smoothstep(.60,.83,pitch)*(1.-smoothstep(.84,.96,pitch));
      float band=mix(lapped,.57,ribBlur);
      float bodyRelief=mix(plate.y*.28,(lapped*.12+rim*.19)*(1.-ribBlur),ventral);
      float fleck=.5+.5*sin(s*.081+sin(aa*7.))*cos(aa*5.-sin(s*.049));
      diffuseColor.rgb *= mix(.85+.19*plate.x,.68+.37*band,ventral);
      diffuseColor.rgb*=mix(vec3(.70,.94,1.16),vec3(1.),smoothstep(0.,225.,s));
      diffuseColor.rgb *= mix(vec3(.59,.68,.66),vec3(.89,1.01,.91),fleck);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.60,.90,1.11),diffuseColor.rgb*vec3(.93,1.04,1.13),ventral*.70);
   `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float sheen=pow(max(0.,cos(aa+.63)),4.)*(.28+.50*fleck);
      roughnessFactor=mix(.54+.23*(1.-plate.x)+fleck*.09,.61-.12*band,ventral)-.145*sheen;
   `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 p1=dFdx(-vViewPosition),p2=dFdy(-vViewPosition);
      vec3 x=cross(p2,normal),y=cross(normal,p1);
      float det=dot(p1,x);
      float freshwater=pow(max(0.,cos(aa+.63)),4.)*(.28+.50*fleck);
      float hh=bodyRelief*realScale*mix(1.,.72,freshwater);
      normal=normalize(normal*max(abs(det),1e-7)-sign(det)*(dFdx(hh)*x+dFdy(hh)*y));
   `);
  };
  mat.customProgramCacheKey=()=>'roj-ice-serpent-axial-p16';
 }
 const mesh=new Mesh(geo,mat);mesh.name='World Serpent / cervical, trunk and caudal skin';
 const crest=makeDorsalCrestKit(T,{seed,length:total});mesh.add(crest.mesh);mesh.castShadow=false;
 // Bounds cover the tested deformation envelope; standalone call still works in a scaled parent.
 mesh.frustumCulled=false;mesh.userData.axialCervicalSocket=AXIAL_SEAM;
 const coords=new Float32Array(count*3);
 for(let i=0;i<N;i++)for(let j=0;j<C;j++){
  const o=(i*C+j)*3,a=tau*j/C;
  const c=palette(ringDistances[i],a,j,seed), input= options.seamColors && options.seamColors.length===C*3;
  const mix=span(ringDistances[i],0,65);
  for(let k=0;k<3;k++)colors[o+k]=input?lerp(options.seamColors[j*3+k],c[k],mix):c[k];
  coords[o]=ringDistances[i];coords[o+1]=Math.cos(a);coords[o+2]=Math.sin(a);
 }
 for(let i=baseCount;i<count;i++){const j=i-baseCount;colors[i*3]=.10+(j%3)*.019;colors[i*3+1]=.20+(j%3)*.021;colors[i*3+2]=.206+(j%3)*.023;coords[i*3]=plateDefinitions[Math.min(Math.floor(j/plateV),plateDefinitions.length-1)]?.s??total;coords[i*3+1]=0;coords[i*3+2]=1}
 geo.attributes.color.array.set(colors);geo.setAttribute('axialUv',new T.Float32BufferAttribute(coords,3));
 const scratch=[0,0,0,0],basisX=new V(1,0,0),basisY=new V(0,1,0),basisZ=new V(0,0,-1),
  axis=new V(), ray=new V(), Rproj=new V(), tBlend=new V(),cTmp=new V(),rTmp=new V(),uTmp=new V(),dTmp=new V(),plateBase=new V();
 function angles(s,cfg,out){
  param(s,out);
  const pin=span(s,bridgeDistance,84),neck=1-span(s,46,255),waveEnv=span(s,58,183)*(1-.32*span(s,854,total)),
   lag=clamp((s-bridgeDistance)/170,0,7),caudal=span(s,631,1000);
  // Delayed command onset is explicit. Distal sections receive the signal after upstream supports.
  const command=cfg.turnTime===null?cfg.bend:cfg.bend*span(cfg.time-cfg.turnTime-lag,0,2.9+1.9*caudal);
  const w=periodic(cfg.time-lag,.123)-s*.0044+seed*.0021;
  const p=periodic(cfg.time-lag*.8,.085)-s*.0091+seed*.0008;
  out[0]+=(command*(.36*neck+.16*waveEnv)+cfg.drive*waveEnv*Math.sin(w)*(.17+.163*caudal))*pin;
  out[1]+=(cfg.drive*waveEnv*Math.sin(p)*(.127-.031*caudal)+command*neck*.050)*pin;
  out[1]=clamp(out[1],-.51,.51);return out;
 }
 function withTangent(yaw,pitch,out){return out.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));}
 function interpolate(s,outCenter,outR,outU,outT){
  if(s<=0){const f=frames[0];outCenter.copy(f.center);outR.copy(f.R);outU.copy(f.U);outT.copy(f.T);return [f.rx,f.ry];}
  const i=clamp(1+Math.floor((s-bridgeDistance)/step),1,N-2);
  const aa=s<=bridgeDistance?frames[0]:frames[i],bb=s<=bridgeDistance?frames[1]:frames[i+1];
  const t=clamp((s-aa.s)/(bb.s-aa.s),0,1);
  outCenter.lerpVectors(aa.center,bb.center,t);outT.lerpVectors(aa.T,bb.T,t).normalize();
  outR.lerpVectors(aa.R,bb.R,t).addScaledVector(outT,-outR.dot(outT)).normalize();outU.crossVectors(outR,outT).normalize();
  return [lerp(aa.rx,bb.rx,t),lerp(aa.ry,bb.ry,t)];
 }
 function setPoint(i,a,b,c){
  const p=geo.attributes.position.array; p[i*3]=a;p[i*3+1]=b;p[i*3+2]=c;
 }
 function pinRing(i,port){
  for(let j=0;j<C;j++){const [x,y]=angleFrames[j];setPoint(i*C+j,port.center[0]+port.radii[0]*x,port.center[1]+port.radii[1]*y,port.center[2]);}
 }
 function pose(args={}){
  const cfg={time:almostFinite(args.time,0),drive:clamp(almostFinite(args.drive,.60),0,1),bend:clamp(almostFinite(args.bend,0),-1,1),turnTime:typeof args.turnTime==='number'&&Number.isFinite(args.turnTime)?args.turnTime:null};
  const current=args.lod==='far'?'far':'near';if(current!==lastLod){geo.setIndex(current==='far'?far:near);lastLod=current}
  opts=cfg;
  const f0=frames[0],f1=frames[1];
  f0.center.set(...AXIAL_SEAM.center);f0.R.copy(basisX);f0.U.copy(basisY);f0.T.copy(basisZ);f0.rx=34;f0.ry=19;
  f1.center.set(...AXIAL_BRIDGE.center);f1.R.copy(basisX);f1.U.copy(basisY);f1.T.copy(basisZ);f1.rx=32;f1.ry=20;
  pinRing(0,AXIAL_SEAM);pinRing(1,AXIAL_BRIDGE);
  for(let i=2;i<N;i++){
   const f=frames[i],prev=frames[i-1],ds=f.s-prev.s,mid=angles(f.s-ds*.5,cfg,scratch);
   withTangent(mid[0],mid[1],axis);f.center.copy(prev.center).addScaledVector(axis,ds);
   const p=angles(f.s,cfg,scratch);withTangent(p[0],p[1],ray);
   tBlend.lerpVectors(basisZ,ray,span(f.s,bridgeDistance,53)).normalize();f.T.copy(tBlend);
   // Discrete parallel transport: retain previous radial axis, reproject perpendicular to local tangent.
   Rproj.copy(prev.R).addScaledVector(f.T,-prev.R.dot(f.T)).normalize();
   const twist=(.11*Math.sin(.0103*f.s-.67*cfg.time+seed*.0007)+cfg.bend*.12)*span(f.s,64,197)*(.81+.19*span(f.s,650,930));
   f.R.copy(Rproj).applyAxisAngle(f.T,twist/(1+Math.min(23,i))).normalize();f.U.crossVectors(f.R,f.T).normalize();
   const compression=1+span(f.s,66,198)*cfg.drive*.014*Math.sin(periodic(cfg.time,.43)-f.s*.048);
   const sig=1+span(f.s,65,172)*(.025*Math.sin(.024*f.s+seed*.021));
   f.rx=Math.max(.32,p[2]*compression*sig);f.ry=Math.max(.21,p[3]/compression*sig);
   const rim=span(f.s,bridgeDistance,84);
   for(let j=0;j<C;j++){
    const [cos,sin]=angleFrames[j],a=tau*j/C,surface=rim*(.020*Math.cos(4*a+.021*f.s)+.014*Math.sin(9*a-.026*f.s));
    const belly=sin<0?(1-.15*rim*Math.pow(-sin,4)):1;
    const fold=sin<0?1+.041*rim*Math.sin(-sin*Math.PI):1;
    const x=cos*f.rx*(1+surface)*fold,y=sin*f.ry*(1+surface)*belly;
    setPoint(i*C+j,f.center.x+f.R.x*x+f.U.x*y,f.center.y+f.R.y*x+f.U.y*y,f.center.z+f.R.z*x+f.U.z*y);
   }
  }
  for(let i=0;i<plateDefinitions.length;i++){
   const p=plateDefinitions[i],r=interpolate(p.s,cTmp,rTmp,uTmp,dTmp),b=plateBase.copy(cTmp).addScaledVector(uTmp,r[1]-2.1);
   const points=p.points;
   for(let j=0;j<plateV;j++){
    const [x,y,z]=points[j];
    setPoint(baseCount+i*plateV+j,b.x+rTmp.x*x+uTmp.x*y+dTmp.x*z,b.y+rTmp.y*x+uTmp.y*y+dTmp.y*z,b.z+rTmp.z*x+uTmp.z*y+dTmp.z*z);
   }
  }
  const q=frames.at(-1).center;setPoint(count-1,q.x,q.y,q.z);
  geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();
  crest.pose(interpolate,current);
  return mesh;
 }
 function inspect(){
  const chains={}, rOut=new V(),uOut=new V(),tOut=new V(),ctr=new V();
  let parent=null;
  for(const d of semanticRegions){
   const bones=[];
   for(let i=0;i<d.count;i++){
    const s=d.start+(d.end-d.start)*(i/(d.count-1)),r=interpolate(s,ctr,rOut,uOut,tOut),id=d.prefix+String(i).padStart(2,'0'),ribs=[];
    if(d.name==='trunk'){
     for(const sign of [-1,1]){
      const points=Array.from({length:5},(_,k)=>{
       const a=k/4*1.35+.3;
       return xyz(ctr.clone().addScaledVector(rOut,sign*Math.sin(a)*r[0]*.84).addScaledVector(uOut,Math.cos(a+.42)*r[1]*.88));
      });
      ribs.push({id:'RB-'+String(i).padStart(2,'0')+'-'+(sign<0?'L':'R'),points,radius:r,span:Math.PI*.5,anchor:id});
     }
    }
    bones.push({id,parent,s,seamAliasOf:i===0&&parent?parent:null,center:xyz(ctr),right:xyz(rOut),up:xyz(uOut),tangent:xyz(tOut),radii:r,ribs});
    parent=id;
   }
   chains[d.name]=bones;
  }
  return {
   pose:{...opts},lod:lastLod,centers:frames.map(f=>xyz(f.center)),
   ringDistances:[...ringDistances], chains, seam:AXIAL_SEAM, bridge:AXIAL_BRIDGE,
   sockets:{atlas:'CV00',trunk:'TR00',tail:'CA00',tip:'CA19'},
   triangles:geo.index.count/3, nearTriangles:near.length/3, farTriangles:far.length/3,
   vertices:count, segments:C,length:total,scutes:plateDefinitions.length,crest:crest.stats()
  };
 }
 pose({time:0,drive:0,bend:0});
 return {mesh,pose,inspect};
}
