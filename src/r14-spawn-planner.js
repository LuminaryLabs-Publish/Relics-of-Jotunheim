// Signed longitudinal world keys, not camera tile order. Pure geometry/roster gate.
export const FIELD_BAND=38;
export const FIELD_LIMITS=Object.freeze({live:1,cache:54,seen:160,seek:19,cull:24,wake:3.2,leash:16});
export function r14Hash(text){
 let n=2166136261;
 for(const c of String(text))n=Math.imul(n^c.codePointAt(0),16777619);
 return n>>>0;
}
const roll=(key,salt)=>r14Hash(key+'/'+salt)/4294967296;
const radial=(x,z,p)=>Math.hypot(x-p.x,z-p.z);
const finite=Number.isFinite;
export const r14Dry=s=>!!s&&!s.wet&&!s.bridge&&finite(s.height);
const areaClear=(x,z,zones)=>zones.every(p=>!finite(p.x)||!finite(p.z)||radial(x,z,p)>=(p.radius??5));
export function r14FieldSideSafe(sample){
 return r14Dry(sample)&&sample.region!=='authored'&&(sample.edge??1)>.68&&
  finite(sample.pathDistance)&&sample.pathDistance>sample.pathWidth+.72&&
  (!finite(sample.riverDistance)||sample.riverDistance>Math.max(2,(sample.riverWidth??0)*1.26));
}
export function chooseR14FieldProfile(profiles,key,band){
 if(!profiles.length)return null;
 const byMode=new Map();
 for(const p of profiles){const mode=p.tactics.mode;if(!byMode.has(mode))byMode.set(mode,[]);byMode.get(mode).push(p);}
 // Rotating signed bands balance broad styles before variants within each style.
 // The same geographical slot never changes because it loaded from a different patch.
 const modes=[...byMode.keys()],i=((band%modes.length)+modes.length+r14Hash(key.split(':').slice(0,2).join(':'))%modes.length)%modes.length;
 const group=byMode.get(modes[i]);
 return group[Math.floor(roll(key,'roster')*group.length)];
}
export function planR14FieldSpawn({world,chapter,seed,band,branch=0,excluded=[],profiles=[],clear=()=>true}){
 if(!Number.isSafeInteger(band)||Math.abs(band)>1e7||!world?.field?.pathCenter||!world?.at||![0,1].includes(branch))return null;
 const key='r14-'+chapter+':'+seed+':'+band+':'+branch;
 const profile=chooseR14FieldProfile(profiles,key,band);if(!profile)return null;
 const center=(z,r=branch)=>world.field.pathCenter(z,r),at=world.at;
 let handed=roll(key,'side')>.5?1:-1;
 for(let attempt=0;attempt<9;attempt++){
  const f=attempt?roll(key,'line-'+attempt):roll(key,'base');
  const z=band*FIELD_BAND+FIELD_BAND*(.16+.68*f),cx=center(z),s=center(z)-center(z-.6);
  if(!finite(cx)||!finite(s))continue;
  if(branch===1&&Math.abs(cx-center(z,0))<9.5)continue;
  const path=at(cx,z);if(!r14Dry(path)||path.region==='authored'||(path.edge??1)<.74)continue;
  const side=attempt%3===2?-handed:handed;
  const offset=Math.max(path.pathWidth+3.20,4.65)+roll(key,'shoulder-'+attempt)*2.20;
  const dx=side*offset/Math.hypot(1,s/.6),dz=-(s/.6)*dx;
  const x=cx+dx,nz=z+dz,ground=at(x,nz);
  if(!r14FieldSideSafe(ground)||!areaClear(x,nz,excluded)||!clear(x,nz))continue;
  const extra=typeof world.waystationsNear==='function'?world.waystationsNear(nz,8)??[]:[];
  if(Array.isArray(extra)&&!areaClear(x,nz,extra.map(p=>({...p,radius:p.radius??7}))))continue;
  // Check a complete landing footprint and a continuous dry escape to the
  // marked road. These samples are gameplay terrain, not rendered tile guesses.
  if(![[1.05,0],[-1.05,0],[0,1.05],[0,-1.05]].every(([a,b])=>{
   const t=at(x+a,nz+b);
   return r14FieldSideSafe(t)&&Math.abs(t.height-ground.height)<.68&&areaClear(x+a,nz+b,excluded);
  }))continue;
  let y=path.height,reachable=true;
  for(let i=1;i<=6;i++){
   const t=at(cx+(x-cx)*i/6,z+(nz-z)*i/6);
   if(!r14Dry(t)||Math.abs(t.height-y)>.55){reachable=false;break;}
   y=t.height;
  }
  if(!reachable)continue;
  return Object.freeze({key,chapter,band,branch,x,z:nz,y:ground.height,trailX:cx,trailZ:z,profileId:profile.id,mode:profile.tactics.mode,seed:r14Hash(key+'/'+profile.id)});
 }
 return null;
}
export function createR14FieldPlanner(config){
 const slots=new Map();let generated=0;
 function get(band,branch){
  const id=band+':'+branch;
  if(slots.has(id)){const old=slots.get(id);slots.delete(id);slots.set(id,old);return old;}
  const point=planR14FieldSpawn({...config,band,branch});
  slots.set(id,point);generated++;
  while(slots.size>FIELD_LIMITS.cache)slots.delete(slots.keys().next().value);
  return point;
 }
 function near(x,z,range=FIELD_LIMITS.seek){
  if(!finite(x)||!finite(z))return [];
  const lo=Math.floor((z-range-8)/FIELD_BAND),hi=Math.floor((z+range+8)/FIELD_BAND),rows=[];
  for(let b=lo;b<=hi;b++)for(let r=0;r<=1;r++){
   const p=get(b,r);
   if(p&&radial(x,z,p)<=range)rows.push(p);
  }
  return rows.sort((a,b)=>radial(x,z,a)-radial(x,z,b)||a.key.localeCompare(b.key));
 }
 return {get,near,stats:()=>({cached:slots.size,generated,cacheLimit:FIELD_LIMITS.cache})};
}
