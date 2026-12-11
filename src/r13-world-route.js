import * as T from 'three';
import {octaveNoise} from './kit-noise.js';

const profiles=Object.freeze({
 'hymirs-hall':{label:'Hearthwatch circuit',roles:['Hall trail cairn','Timberline witness','Outside watchpost'],modes:['tap','steady','tap'],color:0xf5c485},
 'giant-highlands':{label:'Ridge survey',roles:['Survey shoulder','Highland verge','Ridge reader'],modes:['steady','tap','steady'],color:0x95ebf9},
 'pursuit-pass':{label:'Pursuit signal chain',roles:['Runner marker','Shelter shadow','Forward signal'],modes:['tap','shelter','tap'],color:0xbfacff},
 'broken-crossings':{label:'Crossing inspection',roles:['Mason’s witness','Approach plinth','Dry-span register'],modes:['hold','steady','hold'],color:0xf0ba7a},
 'serpent-coast':{label:'Tideglass survey',roles:['Upper shore pin','Shelter mark','Tideglass sight'],modes:['steady','shelter','hold'],color:0x91ecde},
 'escape-ridge':{label:'Return signal relay',roles:['Rear lantern','Escape marker','Ridge signal'],modes:['shelter','tap','steady'],color:0xf3bae8},
});
const round=n=>Math.round(n*1e4)/1e4, span=(a,b,t)=>a+(b-a)*t;
const flatten=({x,z,role,instruction})=>({x,z,role,instruction});
// Horizontal half-extents cover the constructed meshes, not their canopy or parent bounds.
const footprints={boulder:[1.2,.96],pine:[.26,.26],'standing-stone':[.54,.35],'broken-pillar':[.78,.76],
 basalt:[1.70,.85],'ice-spire':[1.04,.66],'rune-stone':[.70,.47],'stone-arch':[1.20,.52]};
export function r13SurveyFootingIsClear(region,site){
 return (region.props??[]).every(p=>{
  const [w,h]=footprints[p.kind]??[1,1],scale=p.scale??1,a=p.angle??0;
  const dx=site.x-p.x,dz=site.z-p.z,c=Math.cos(a),s=Math.sin(a);
  const x=dx*c-dz*s,z=dx*s+dz*c;
  return Math.abs(x)>w*scale+.65||Math.abs(z)>h*scale+.65;
 });
}
const homeMode={kind:'tap',instruction:'E to report the route at camp'};
const modes={
 tap:{instruction:'E to register this station',seconds:0},
 hold:{instruction:'Hold E to register this station',seconds:.9},
 steady:{instruction:'Stand still, then press E to take a reading',seconds:.65},
 shelter:{instruction:'Crouch and press E to check the sheltered marker',seconds:0},
};

// Densify along semantic centerlines, then choose dry, low-grade sites.
// Do not mutate the authored rune layouts or render/physics terrain.
export function createR13RouteSpec(region,world,seed=world.field?.seed??0){
 const profile=profiles[region.id];
 if(!profile||!world?.boundary||!world?.field?.pathCenter)return null;
 const points=region.routes[0].points,last=points.at(-1),limit=region.terrain.lim;
 const authored=z=>{
  const i=points.findIndex(p=>p[2]<=z);
  if(i<1)return points[0][0];
  const [a,b]=[points[i-1],points[i]];
  return span(a[0],b[0],(z-a[2])/(b[2]-a[2]));
 };
 const sampleCandidate=(z,mode,phase)=>{
  const p=phase===0?authored(z):z>=world.boundary.targetZ?world.boundary.connectorX(z):world.field.pathCenter(z);
  const ground=world.at(p,z);
  if(!Number.isFinite(ground.height)||ground.wet||ground.bridge)return null;
  const grade=Math.hypot(world.at(p+.6,z).height-world.at(p-.6,z).height,world.at(p,z+.6).height-world.at(p,z-.6).height)/1.2;
  if(grade>.58||region.sites.some(r=>Math.hypot(r.x-p,r.z-z)<r.radius+4.6))return null;
  // Guard the complete interaction footprint against water or a sheer edge.
  for(const [dx,dz] of [[-1.1,0],[1.1,0],[0,-1.1],[0,1.1]]){
   const n=world.at(p+dx,z+dz);
   if(n.wet||n.bridge||Math.abs(n.height-ground.height)>1.1)return null;
  }
  return {x:round(p),y:round(ground.height),z:round(z),kind:mode,instruction:modes[mode].instruction};
 };
 const search=(min,max,mode,phase)=>{
  const rows=[];
  for(let z=Math.ceil(min*2)/2;z<=max;z+=.5){const p=sampleCandidate(z,mode,phase);if(p)rows.push(p);}
  if(!rows.length)return null;
  const preferred=.5+.49*octaveNoise(seed^0x536fe9,phase*17.33,seed*.011,3);
  const anchor=Math.min(rows.length-1,Math.floor(rows.length*preferred));
  // Keep an already-good seed in place. Rehome obstructed marks to the
  // closest clear candidate rather than shifting the whole route.
  for(let delta=0;delta<rows.length;delta++)for(const i of delta?[anchor-delta,anchor+delta]:[anchor])
   if(rows[i]&&r13SurveyFootingIsClear(region,rows[i]))return rows[i];
  return null;
 };
 const chosen=[search(last[2]*.76,last[2]*.28,profile.modes[0],0),
  search(-limit+7,last[2]-8,profile.modes[1],1),
  search(world.boundary.targetZ-10,-limit-8,profile.modes[2],2)];
 if(!chosen.every(Boolean))return null;
 const start=points[0], y=world.at(start[0],start[2]).height;
 const report={x:start[0],y,z:start[2],role:'Camp register',...homeMode};
 return Object.freeze({id:'r13:'+region.id+':'+seed,label:profile.label,color:profile.color,
  stations:Object.freeze(chosen.map((p,i)=>Object.freeze({...p,role:profile.roles[i]}))),report:Object.freeze(report)});
}

export function createR13RouteProgress(spec,{read=()=>null,write=()=>{}}={}){
 const total=spec.stations.length;
 let completed=0,standing=0,progress=0,status='',last=null,dist=null,ready=false;
 try{
  const n=Number(read(spec.id));if(Number.isSafeInteger(n)&&n>=0&&n<=total+1)completed=n;
 }catch{}
 const active=()=>completed<total?spec.stations[completed]:completed===total?spec.report:null;
 const phase=()=>completed===total+1?'reported':completed===total?'return':'survey';
 function update(s,dt,pressed,keys){
  const target=active();if(!target)return false;
  if(last!==target){last=target;standing=0;progress=0;status='';}
  dist=Math.hypot(s.x-target.x,s.z-target.z);
  const inRange=dist<=2.4&&(s.grounded!==false)&&Math.abs((s.y??target.y)-target.y)<1.8;
  const kind=target.kind,nearE=inRange&&pressed.has('e'),elapsed=Math.min(.1,Math.max(0,Number(dt)||0));
  if(!inRange){ready=false;standing=0;progress=0;status='';return false;}
  standing=Math.hypot(s.vx??0,s.vz??0)<.46?standing+elapsed:0;
  progress=kind==='hold'&&keys.has('e')?progress+elapsed:0;
  ready=kind==='steady'?standing>=modes.steady.seconds:kind==='shelter'?keys.has('c'):true;
  if(nearE)pressed.delete('e');
  if(kind==='hold'&&progress<modes.hold.seconds){status=progress?'Reading '+Math.floor(progress/modes.hold.seconds*100)+'%':'';return nearE;}
  if(kind==='hold'||(nearE&&ready)){
   completed++;status=completed===total+1?'Route reported at camp':'Station registered';ready=false;dist=null;standing=0;progress=0;
   try{write(spec.id,completed);}catch{}
   return true;
  }
  status=!ready?(kind==='steady'?'Hold still to take the reading':'Crouch at the shelter mark'):'';
  return nearE;
 }
 return {update,state:()=>{
  const target=active(), p=phase();
  return {id:spec.id,label:spec.label,phase:p,completed:Math.min(total,completed),total,
   active:target?flatten(target):null,distance:dist,ready,
   status:p==='reported'?'Survey complete':status||(target?(dist===null?'Next: '+target.role:dist<=2.4?target.instruction:Math.round(dist)+' m · '+target.role):'')};
 }};
}

export function mountR13WorldRoute({root,region,world,chapter,seed,storage}){
 const spec=createR13RouteSpec(region,world,seed);
 if(!spec)return {update:()=>false,state:()=>null,dispose:()=>{}};
 const backend=()=>storage??globalThis.localStorage;
 const journey=createR13RouteProgress(spec,{
  read:id=>backend()?.getItem(id),
  write:(id,done)=>backend()?.setItem(id,String(done))
 });
 const group=new T.Group();group.name='R13 route survey · '+chapter;root.add(group);
 const stone=new T.CylinderGeometry(.33,.52,1.04,6),metal=new T.OctahedronGeometry(.30,0),circle=new T.TorusGeometry(.47,.046,6,22);
 const dark=new T.MeshStandardMaterial({color:region.colors[0],roughness:.91});
 const glow=new T.MeshBasicMaterial({color:spec.color});const markers=[];
 for(const [i,target] of [...spec.stations,spec.report].entries()){
  const g=new T.Group();g.name=target.role;g.position.set(target.x,target.y,target.z);group.add(g);
  const base=new T.Mesh(stone,dark),sign=new T.Mesh(metal,glow),ring=new T.Mesh(circle,glow);
  base.position.y=.52;sign.position.y=1.19;ring.rotation.x=Math.PI/2;ring.position.y=1.45;
  g.add(base,sign,ring);g.visible=false;markers.push({g,ring,sign,i});
 }
 let time=0;
 return {spec,state:journey.state,update(s,dt,pressed,keys){
  const used=journey.update(s,dt,pressed,keys),status=journey.state();
  time+=Math.max(0,Math.min(.12,dt));
  for(const m of markers){
   m.g.visible=status.phase!=='reported'&&status.completed===m.i;
   if(m.g.visible){m.ring.position.y=1.49+Math.sin(time*2.1)*.10;m.sign.rotation.y=time*.78;}
  }
  return used;
 },dispose(){group.removeFromParent();for(const v of [stone,metal,circle,dark,glow])v.dispose();}};
}
