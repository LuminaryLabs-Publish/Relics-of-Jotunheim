// Hearthward transverse geography. Global coordinates in metres, one field for
// streams, contact, water, atlas normals, and the isolated native review fixture.
export const LANDMARKS=Object.freeze({
 anchorX:16.184043627950928,anchorZ:28.465115926030307,
 shoreX:2016.1840436279508, ridgeX:-472, shoreMean:0, wadeM:6.8,
 approachStartX:1630, id:'hearthward-ridge-coast-r52'
});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(x)=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const U=LANDMARKS;
export function shoreX(z,phase=0){
 const v=z-U.anchorZ;
 return U.shoreX+48*(Math.sin(v/204+phase)-Math.sin(phase))+23*Math.sin(v/83)+8*Math.sin(v/29);
}
export function coastRouteZ(x){
 const j=clamp((x-U.approachStartX)/(U.shoreX-U.approachStartX),0,1);
 return U.anchorZ + 11*Math.sin(j*Math.PI*2)*Math.sin(j*Math.PI);
}
function coves(x,z,base,phase){
 const d=x-shoreX(z,phase);
 if(d<-345)return base;
 const bank=1-smooth((-d-6)/328), inland=clamp(-d,0,345);
 const seams=(.26*Math.sin(z/5.1+x*.38)+.14*Math.sin(z*.8-x*.23))*smooth((inland-3.5)/14);
 const beach=inland*.065 + .95*smooth((inland-23)/32) + .46*Math.sin(z/31+phase)*smooth((inland-12)/43)+seams;
 const shelf = -(Math.min(d,28)*.138+Math.max(d-28,0)*.060);
 const molded=mix(base.renderedGround??base.height,d<0?beach:shelf,bank);
 const active=d>-332, onShore=d>-42;
 // A graded footpath crest runs to the beach, taking the same waterline and
 // absolute-coordinate terrain as the surrounding walkable patches.
 const trailDist=Math.abs(z-coastRouteZ(x));
 const routeEnvelope=smooth((d+327)/80)*smooth((x-U.approachStartX)/95)*(1-smooth((d+27)/22));
 const routeMask=routeEnvelope*(1-smooth((trailDist-1.45)/5.4))*(d<-4?1:0);
 const follow=mix(11.4,beach,smooth((x-(U.shoreX-250))/231)), mountainBody=mix(molded,follow,routeMask);
 const wet=d>=0 && mountainBody<-.015;
 if(!active&&routeMask===0)return base;
 return {...base,height:mountainBody,groundHeight:mountainBody,renderedGround:mountainBody,
  worldform:onShore?'shore':'foreland',shoreDistance:d,seaMask:Math.min(d,-mountainBody-.03),
  shoreMix:1-smooth((-d-3)/51),routeMaskR52:routeMask,routeDistR52:trailDist,
  pathDistance:routeEnvelope>.84&&d<-15?Math.min(base.pathDistance??Infinity,trailDist):base.pathDistance,
  pathWidth:routeEnvelope>.84&&d<-15?Math.max(1.42,base.pathWidth??0):base.pathWidth,
  wet:d>=0?wet:(!onShore&&Boolean(base.wet&&base.waterHeight>mountainBody+.035)),
  waterHeight:d>=-55?U.shoreMean:base.waterHeight,
  bridge:d<0&&!onShore&&Boolean(base.bridge&&routeMask<.12)};
}
function westRidge(x,z,base,phase){
 const along=z-U.anchorZ,axis=U.ridgeX+57*Math.sin(along/312+phase)+27*Math.sin(along/113);
 const half=279+36*Math.cos(along/227);
 const span=Math.abs(x-axis)/half;
 const body=Math.pow(1-smooth((span-.025)/.98),1.47);
 const length=1-smooth((Math.abs(along)-592)/493);
 const avoidOldWorld=smooth((-x-130)/110);
 const envelope=body*length*avoidOldWorld;
 if(envelope===0)return base;
 const crown=338+70*Math.cos(along/159+phase)+52*Math.sin(along/67)+20*Math.cos(along/39);
 const strata=Math.sin((x+along*.43+14*Math.sin(along/74))/9.4);
 const gullies=Math.pow(.5+.5*Math.sin(along/19+(x-axis)/83+phase+.8*Math.sin(along/63)),5);
 const grain=Math.sin((x-along*.31)/5.1)*Math.sin((along+x*.34)/12.6);
 const strat=15*strata-28*gullies+4.5*grain;
 const uplift=Math.max(0,envelope*(crown+strat)+19*Math.sin(span*12.0+along/77)*envelope*(1-envelope));
 if(uplift<.001)return base;
 const [height,groundHeight,renderedGround]=[base.height+uplift,base.groundHeight+uplift,base.renderedGround+uplift];
 const stillWet=Boolean(base.wet&&base.waterHeight>renderedGround+.03);
 return {...base,height,groundHeight,renderedGround,worldform:'ridge',ridgeUplift:uplift,ridgeMix:smooth(uplift/30),ridgeVein:strata,ridgeGully:gullies,
  wet:stillWet,bridge:stillWet&&base.bridge};
}
export const shorePhase=seed=>((Math.imul(seed,2654435761)>>>0)/4294967296-.5)*1.9;
export function buildRidgeCoastField(nativeSample,{seed=90121,region='hymirs-hall',enabled=true}={}){
 if(typeof nativeSample!=='function')throw new TypeError('R52 needs the native sampler');
 if(!enabled||region!=='hymirs-hall')return nativeSample;
 const phase=shorePhase(seed);
 return function at(x,z){
  const base=nativeSample(x,z);
  if(base.region==='authored')return base;
  if(x>U.shoreX-465)return coves(x,z,base,phase);
  if(x<-130&&Math.abs(z-U.anchorZ)<1085)return westRidge(x,z,base,phase);
  return base;
 };
}
export function shoreContact(sample,p,v,last){
 if(p.x<U.shoreX-120)return {position:p,velocity:v};
 const n=sample(p.x,p.z);
 if(n.shoreDistance===undefined||n.shoreDistance<=U.wadeM)return {position:p,velocity:v};
 const px=p.x-(n.shoreDistance-U.wadeM)-.018;
 const gradientZ=-(sample(p.x,p.z+.3).shoreDistance-sample(p.x,p.z-.3).shoreDistance)/.6;
 const k=(v.x-gradientZ*v.z)/(1+gradientZ*gradientZ);
 return {position:{...p,x:px},velocity:k>0?{...v,x:v.x-k,z:v.z+k*gradientZ}:v};
}
export function fieldTint(s,{slope=0,x=0,z=0}={}){
 if(s.worldform==='ridge'){
  const frostyBench=(1-smooth((slope-.46)/1.08))*smooth((s.height-220)/108);
  const snow=frostyBench*(.77+.23*Math.sin(z*.09+x*.042)**2);
  const ledge=.70+.23*(s.ridgeVein*.5+.5)+.22*s.ridgeGully;
  const stone=[.184,.188,.177].map(v=>v*ledge);
  return {rgb:[mix(stone[0],.565,snow),mix(stone[1],.61,snow),mix(stone[2],.66,snow)],weight:s.ridgeMix*.94};
 }
 if(s.worldform==='shore'||s.worldform==='foreland'){
  const sand=(s.shoreMix??0)*.92;
  if((s.routeMaskR52??0)>.04)return {rgb:[.30,.244,.156],weight:s.routeMaskR52*.84};
  if(sand>0)return {rgb:s.shoreDistance>=0?[.13,.193,.189]:[.37,.316,.211],weight:sand};
 }
 return null;
}
export function surfaceWetMask(s,riverMask){
 if(s.seaMask!==undefined && s.shoreDistance >= -55)return Math.max(s.seaMask,s.shoreDistance>-16?-1e4:riverMask);
 return riverMask;
}

// One low-detail sheet hides the end of the local 48 m water patches.
// It starts offshore and sits below the exact waterline so it never overrides wading.
export function oceanFarField(sample,{Geometry,Attribute,Material,Mesh},region){
 if(region!=='hymirs-hall')return null;
 const rows=224, xFar=U.shoreX+6600, width=8192,vertices=[],indices=[];
 for(let k=0;k<=rows;k++){
  const z=(k/rows-.5)*width+U.anchorZ;
  const v=sample(U.shoreX+215,z);
  const shore=U.shoreX+215-v.shoreDistance;
  vertices.push(shore+5.5,-.105,z,xFar,-.105,z);
  if(k){const i=k*2-2;indices.push(i,i+2,i+1,i+1,i+2,i+3);}
 }
 const geo=new Geometry().setAttribute('position',new Attribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
 const mat=new Material({color:'#3c686c',roughness:.68,metalness:.1,emissive:'#112b35',emissiveIntensity:.20});
 const mesh=new Mesh(geo,mat);mesh.name='R52 open sea horizon';mesh.userData.r9OwnGeometry=true;
 return mesh;
}

const originalFog=new WeakMap();
export function landscapeSightline(fog,x,z,enabled){
 if(!enabled||!Number.isFinite(fog?.near)||!Number.isFinite(fog.far))return;
 let base=originalFog.get(fog);
 if(!base){base=[fog.near,fog.far];originalFog.set(fog,base);}
 const weight=smooth((-x-144)/156)*(1-smooth((Math.abs(z-U.anchorZ)-540)/290));
 fog.near=mix(base[0],116,weight);
 fog.far=mix(base[1],530,weight);
}
export function coastalWaterTint(x,z,depth,phase){
 if(x<U.shoreX-125||!Number.isFinite(depth))return null;
 if(x-shoreX(z,phase)<-.72)return null;
 const fringe=(1-smooth((depth-.045)/.54))*(.68+.32*Math.sin(z*.11+2*Math.sin(z*.09)));
 const split=mix(1,.7,smooth(depth/4));
 return [mix(.71*split,.94,fringe),mix(.97*split,1.16,fringe),mix(1.07*split,1.2,fringe)];
}
