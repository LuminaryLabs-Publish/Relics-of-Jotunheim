import {T as THREE} from './three.module-C0lSiERE.js';
import {batchOpaqueStatics} from './static-pier-batch-r59.mjs';

const SELECT=857.5, GAP=.43;
const n=(seed)=>{const x=Math.sin(seed*79.493+3.203)*45378.438;return x-Math.floor(x);};
const ret=(x,z,r,sx,sz,h,seed)=>({x,z,r,sx,sz,h,seed});
// Standing waymark, its fallen shoulder, and a deep stone seat. Width/height
// come from construction role, not from uniformly scaled copies of one rock.
const pieces=[
 ret(.10,-.78,.72,.62,.58,1.67,19),
 ret(.06,1.08,.67,.64,.59,1.36,44),
 ret(-1.14,.14,.68,.70,.48,.48,57),
 ret(-1.68,-.48,.46,.49,.37,.38,62),
 ret(1.36,.21,.43,.46,.35,.34,75)
];

export function fitMidRoadRest(at,trail,obstacles=[],posted=[]){
 const good=v=>Number.isFinite(v?.height)&&!v.wet&&!v.bridge;
 const candidates=[];
 for(const x of [SELECT,855,860,852.5,862.5,850,865,847.5,867.5])for(const dz of [-4.6,4.6,-6.2,6.2]){
  const z=trail(x)+dz,q=at(x,z);
  if(!good(q)||posted.some(p=>Math.hypot(p.x-x,p.z-z)<15))continue;
  if(obstacles.some(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-x,p.z-z)<(p.r??0)+3.1))continue;
  const stakes=[[-1.8,0],[1.8,0],[0,-.9],[0,.9]].map(([u,v])=>at(x+u,z+v));
  if(stakes.some(v=>!good(v)))continue;
  const grade=Math.max(...stakes.map(v=>Math.abs(v.height-q.height)));
  if(grade>=GAP)continue;
  const ground=[];
  for(const p of pieces){
   const X=x+p.x,Z=z+p.z,g=at(X,Z);
   if(!good(g)||Math.abs(Z-trail(X))-p.r<2.25||Math.abs(g.height-q.height)>.48)break;
   const feet=[[p.sx*.62,0],[-p.sx*.62,0],[0,p.sz*.68],[0,-p.sz*.68]].map(([u,v])=>at(X+u,Z+v));
   if(feet.some(v=>!good(v)||Math.abs(v.height-g.height)>.22))break;
   ground.push({...p,x:X,z:Z,y:Math.min(g.height,...feet.map(v=>v.height))-.017,cap:g.height+p.h});
  }
  if(ground.length===pieces.length)candidates.push({center:{x,z,y:q.height,grade},pieces:ground});
 }
 return candidates.sort((a,b)=>Math.abs(a.center.x-SELECT)-Math.abs(b.center.x-SELECT)||a.center.grade-b.center.grade)[0]??null;
}

export function buildMidRoadRock({sx,sz,h,seed,shade=[.44,.46,.43]}){
 const {BufferGeometry,Float32BufferAttribute}=THREE;
 const levels=[[-.14,.72],[.04,1],[.39,.92],[.72,.83],[.94,.66],[1,.55]],side=9,v=[],c=[],idx=[];
 levels.forEach(([y,scale],j)=>{
  for(let i=0;i<side;i++){
   const a=2*Math.PI*i/side,variance=.86+n(seed+7*i)*.23,twist=(j===0?0:.035*j),skew=(n(seed)-.5)*y*.38;
   const ve=[Math.cos(a+twist)*scale*variance*sx+skew,y*h+(n(i+seed+27*j)-.5)*.055,Math.sin(a+twist)*scale*variance*sz+.08*y];
   v.push(...ve);
   const fade=.74+.26*n(seed+i+j*5),mantle=j>2?.055:0;
   for(const tint of shade)c.push(Math.min(1,tint*fade+mantle));
   if(j){const a=(j-1)*side+i,b=(j-1)*side+(i+1)%side,k=j*side+i,m=j*side+(i+1)%side;idx.push(a,k,b,b,k,m);}
  }
 });
 const high=(levels.length-1)*side;
 for(let i=1;i<side-1;i++){idx.push(high,high+i+1,high+i);idx.push(0,i,i+1);}
 const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(v,3)).setAttribute('color',new Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function makeMidRoadRest(at,trail,obstacles,posted){
 const site=fitMidRoadRest(at,trail,obstacles,posted);if(!site)return null;
 const {Group,Mesh,MeshStandardMaterial,CanvasTexture,PlaneGeometry,MeshBasicMaterial,DoubleSide}=THREE;
 const group=new Group();group.name='Windward Rest';group.position.set(site.center.x,site.center.y,site.center.z);
 const stone=new MeshStandardMaterial({color:'#c7c2ab',vertexColors:true,roughness:.96});
 const sg=new Group();group.add(sg);const sources=[];
 for(const spec of site.pieces){
  const mesh=new Mesh(buildMidRoadRock(spec),stone);mesh.position.set(spec.x-site.center.x,spec.y-site.center.y,spec.z-site.center.z);
  mesh.receiveShadow=true;mesh.name='Windward Rest / shaped dry stone';sg.add(mesh);sources.push(mesh);
 }
 const batched=batchOpaqueStatics({parent:sg,sources,origin:[0,0,0],label:'Windward Rest / stone batch'});
 // An aged, two-sided heraldic banner reads from either direction; it marks a
 // place, not an interaction, objective, or new road. Two small copper waves
 // repeat the seafarers' route mark without introducing a HUD cue.
 const cloth=document.createElement('canvas');cloth.width=384;cloth.height=224;const ctx=cloth.getContext('2d');
 const grad=ctx.createLinearGradient(0,0,384,224);grad.addColorStop(0,'#283938');grad.addColorStop(1,'#345655');ctx.fillStyle=grad;ctx.fillRect(0,0,384,224);
 ctx.strokeStyle='#b18d60';ctx.lineWidth=4;ctx.strokeRect(9,9,366,206);
 ctx.fillStyle='#f1e7c7';ctx.font='bold 42px Georgia';ctx.textAlign='center';ctx.fillText('WINDWARD',192,83);ctx.fillText('REST',192,127);
 ctx.strokeStyle='#d5a565';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(134,168);ctx.bezierCurveTo(161,145,169,188,192,165);ctx.bezierCurveTo(215,142,226,182,250,160);ctx.stroke();
 const tex=new CanvasTexture(cloth);tex.colorSpace='srgb';tex.anisotropy=4;
 const face=new PlaneGeometry(1.75,.76,8,3),pos=face.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);pos.setXYZ(i,x,y-.09*(1-Math.abs(x/.875)),.05*Math.sin(x*6+y*2));}
 face.computeVertexNormals();
 const mat=new MeshBasicMaterial({map:tex,side:DoubleSide,color:'#ffffff'});
 const sign=new Mesh(face,mat);sign.position.set(.04,.82,.14);sign.rotation.y=Math.PI/2;group.add(sign);
 // An opposing normally-oriented front avoids reversed writing from the other side.
 const backside=new Mesh(face,mat);backside.position.set(.052,.82,.14);backside.rotation.y=-Math.PI/2;
 mat.side=THREE.FrontSide;group.add(backside);
 group.userData.rest={...site,batch:batched.stats};
 group.dispose=()=>{batched.destroy();for(const m of sources)m.geometry.dispose();for(const m of [face,tex,mat,stone])m.dispose();};
 return group;
}

export function constrainMidRoadRest(state,rest){
 const {position:p,velocity:v}=state;
 if(!rest||Math.abs(p.x-rest.center.x)>4.25||Math.abs(p.z-rest.center.z)>3)return state;
 const circles=rest.pieces.filter(o=>p.y<=o.cap+.18).map(o=>({x:o.x,z:o.z,r:o.r+.27}));
 const outside=(x,z)=>circles.every(o=>Math.hypot(x-o.x,z-o.z)>=o.r-1e-7);
 if(outside(p.x,p.z))return state;
 let best=null;
 const check=(x,z)=>{if(!outside(x,z))return;const d=(x-p.x)**2+(z-p.z)**2;if(!best||d<best.d)best={x,z,d};};
 // The nearest exit from a union of circles lies on an exposed radial
 // projection or on an intersection between two circle arcs.
 for(let i=0;i<circles.length;i++){
  const a=circles[i],dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz),s=Math.hypot(v.x,v.z);
  if(d>1e-7)check(a.x+a.r*dx/d,a.z+a.r*dz/d);
  else if(s>1e-7)check(a.x-a.r*v.x/s,a.z-a.r*v.z/s);
  else check(a.x+a.r,a.z);
  for(let j=i+1;j<circles.length;j++){
   const b=circles[j],x=b.x-a.x,z=b.z-a.z,h=Math.hypot(x,z);
   if(h<1e-7||h>a.r+b.r||h<Math.abs(a.r-b.r))continue;
   const e=(a.r*a.r-b.r*b.r+h*h)/(2*h),f=Math.sqrt(Math.max(0,a.r*a.r-e*e)),u=x/h,w=z/h;
   check(a.x+u*e-w*f,a.z+w*e+u*f);check(a.x+u*e+w*f,a.z+w*e-u*f);
  }
 }
 // Complete-overlap fallback is deterministic; this only runs inside footprint.
 if(!best)for(const a of circles)for(let j=0;j<16;j++){const t=Math.PI*2*j/16;check(a.x+Math.cos(t)*a.r,a.z+Math.sin(t)*a.r);}
 if(!best)return state;
 const norms=circles.filter(a=>Math.hypot(best.x-a.x,best.z-a.z)<=a.r+1e-5).map(a=>[(best.x-a.x)/a.r,(best.z-a.z)/a.r]);
 const feasible=(x,z)=>norms.every(([a,b])=>x*a+z*b>=-1e-7);
 let velocity=v;
 if(!feasible(v.x,v.z)){
  let q={x:0,z:0,d:v.x*v.x+v.z*v.z};
  for(const [x,z] of norms){const into=x*v.x+z*v.z,a=v.x-x*into,b=v.z-z*into,d=into*into;if(d<q.d&&feasible(a,b))q={x:a,z:b,d};}
  velocity={...v,x:q.x,z:q.z};
 }
 return {...state,position:{...p,x:best.x,z:best.z},velocity};
}
