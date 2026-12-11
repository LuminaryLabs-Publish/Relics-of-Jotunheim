// Hearthward population fabricator. Every resident is an independent deterministic
// recipe; the simulation chooses a small action state, not a generated script.
const DAY=180;
const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
const pad=n=>String(n).padStart(3,'0');
function hash(seed,key){
 let x=(seed^Math.imul(key+1,0x9e3779b1))>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
 return (x^(x>>>16))>>>0;
}
const roll=(seed,n)=>hash(seed,n)/4294967296;
const pick=(list,seed,n)=>list[hash(seed,n)%list.length];
const fixed=(v,n=4)=>+v.toFixed(n);
const first=['Aesa','Alrik','Anja','Asmund','Astrid','Dag','Edda','Eirik','Embla','Erland','Frida','Gorm','Gudrun','Hakon','Hedda','Helga','Hild','Ingrid','Jarl','Kari','Ketil','Leif','Liv','Magne','Njal','Oda','Orm','Ragna','Runa','Signe','Siv','Solveig','Sten','Svala','Tora','Trygve','Ulf','Vigdis','Yngvar','Yrsa'];
const byname=['Ashhand','Axeholm','Birchward','Braidwell','Brookwake','Cairnstep','Cloudbridge','Cragvein','Dawnmark','Deepwood','Driftfell','Emberhill','Fernkeeper','Frostgate','Glenwright','Harth','Hollowvale','Ironbirch','Kettlefoot','Larkfold','Mossbraid','Northrook','Oldridge','Quietford','Rimefield','Riverwatch','Rowanhold','Shalehand','Snowmere','Stoneward','Thistleway','Timberrun','Torchwake','Willowmere','Windroof','Woolstrand'];
const skills=[
 ['carpenter','warden','western craft porch','The cold shrinks a wet joint. Leave the wood room to move.'],
 ['smith','forge','forge apron','Look for the low red roofs if the fog closes in.'],
 ['dyer','hearth','cloth yard','The blue comes from roots, not from the water.'],
 ['baker','hearth','oven yard','If you smell bread on the road, you’ve nearly found us.'],
 ['trader','scout','market shelf','Pick a tool for the trouble, not for the shine.'],
 ['herbalist','scout','herb beds','Brush on the shaded side stays wet long after noon.'],
 ['mason','warden','stone apron','Old cairns lean toward the firmest footing.'],
 ['weaver','hearth','loom shed','A warm cloak won’t make a slippery path straighter.'],
 ['porter','warden','freight stand','Leave the middle clear. Someone faster may need it.'],
 ['scout','scout','watch post','Look for the path that still has light under the pines.'],
 ['woodcutter','forge','split-wood yard','Fresh chips mark where the wind has broken the trees.'],
 ['knot-keeper','hearth','trade board','Make sure you know which way the marker is pointing before you set out.']
];
const greetLines={
 welcome:['You made it before the wind.','You’ll find a place by the hearth.','Stay a moment if you’ve walked far.'],
 direct:['Going north? Keep to the open road first.','Mind the foot traffic near the workshop.','The guide is beside the fork.'],
 reserved:['Good morning.','I’ve work to finish, but I can spare a moment.','The road’s yours.'],
 curious:['What have you brought down from the ridge?','Is that a relic or only a lucky stone?','Where have you come from?']
};
const hair=['crop','braid','topknot','close-curls','waves','shorn','bald'];
const builds=['straight','lean','athletic','broad','soft','full','compact'];
const skin=['porcelain','fair','peach','beige','olive','copper','brown','deep','ebony'];
const coats=['#424f58','#555c46','#626971','#604436','#725345','#527277','#463f56','#7d624e','#394a51','#57605b','#826945','#4c6570'];
const trim=['#ad9c73','#746853','#8aa2a1','#b48563','#657972','#c1b295','#8b7a75'];
const eyes=['brown','hazel','amber','green','blue','grey','dark'];
const hairColors=['ink','black','brown','auburn','sandy','flax','silver','white'];
const features=['sash','cloak-pin','shoulder-wrap','belt-pouch','kerchief','braided-cord','wool-collar','leather-tab','woven-hem'];
const traits=['sociability','curiosity','caution','decisiveness','diligence','patience','expressiveness','selfAssurance'];
const districts=[
 {id:'west-gate',x:-15.5,z:-5.5,w:10,d:8,n:'West gate'},
 {id:'timber-row',x:-14.5,z:-14,w:12,d:9,n:'Timber row'},
 {id:'pineside',x:-8,z:13,w:15,d:10,n:'Pineside'},
 {id:'hearth-square',x:8,z:9,w:16,d:9,n:'Hearth square'},
 {id:'east-yard',x:17.5,z:1.5,w:9,d:10,n:'East yard'},
 {id:'ridge-court',x:18,z:-15,w:12,d:9,n:'Ridge court'},
 {id:'southern-row',x:5,z:20,w:20,d:10,n:'Southern row'}
];
// When optional authored routes are supplied, zone selection uses the full corridor width.
function routeSegments(routes){
 const out=[];
 for(const r of routes){
  const points=Array.isArray(r)?r:r?.points??[],width=Number.isFinite(r?.width)?Math.max(.65,r.width):1;
  const read=p=>Array.isArray(p)?[p[0],p[p.length===2?1:2]]:[p?.x,p?.z];
  for(let i=1;i<points.length;i++){
   const [x,z]=read(points[i-1]),[ex,ez]=read(points[i]),dx=ex-x,dz=ez-z,length=dx*dx+dz*dz;
   if([x,z,ex,ez].every(Number.isFinite)&&length)out.push({x,z,dx,dz,length,r2:(width+.55)**2});
  }
 }
 return out;
}
const core=[
 {x:0,z:0,w:5,d:4},
 {x:1.35,z:-2.3,w:1.25,d:1.25},
 {x:-6.9,z:-6.3,w:4.8,d:3.9},
 {x:9.3,z:-2.55,w:4.9,d:4},
 {x:13,z:-13.8,w:4.7,d:4.1},
];
function eligiblePoint(x,z,segments,obstacles){
 for(const q of obstacles){
  if(Math.abs(x-q.x)<(q.w??q.width??2)/2+.55&&Math.abs(z-q.z)<(q.d??q.depth??2)/2+.55)return false;
 }
 for(const q of segments){
  const t=clamp(((x-q.x)*q.dx+(z-q.z)*q.dz)/q.length);
  if((x-(q.x+t*q.dx))**2+(z-(q.z+t*q.dz))**2<q.r2)return false;
 }
 return true;
}
function districtSlots(seed,routes,obstacles){
 const segments=routeSegments(routes),allObstacles=[...core,...obstacles];
 return districts.map((d,k)=>{
  const candidates=[];
  const cols=Math.floor(d.w/.58),rows=Math.floor(d.d/.58);
  for(let ix=0;ix<cols;ix++)for(let iz=0;iz<rows;iz++){
   const i=ix*rows+iz;
   const x=fixed(d.x+d.w*((ix+.5)/cols-.5)+(roll(seed^k,i)-.5)*.22,3);
   const z=fixed(d.z+d.d*((iz+.5)/rows-.5)+(roll(seed^k,i+900)-.5)*.22,3);
   if(!eligiblePoint(x,z,segments,allObstacles))continue;
   candidates.push({x,z,rank:hash(seed^(k+317),i+1200)});
  }
  return {id:d.id,name:d.n,candidates:candidates.sort((a,b)=>a.rank-b.rank)};
 });
}
function stateGraph(seed,profile){
 const inspect=(1-profile.caution)*.31+profile.curiosity*.48+profile.selfAssurance*.21;
 const thresholds={
  talk:fixed(1.65+profile.sociability*.69),notice:fixed(3.30+profile.curiosity*2.4),
  yield:fixed(1.02+profile.caution*.62),motion:fixed(.65+profile.selfAssurance*.95),
  social:fixed(.12+profile.sociability*.62),inspect:fixed(inspect),
  wary:fixed(.34+profile.selfAssurance*.34+profile.curiosity*.20),
 };
 const social=profile.sociability>.54||profile.expressiveness>.69?'greet':'watch';
 const priorities={
  talk:1,pass:fixed(.50+profile.caution*.47),
  magic:fixed(.50+profile.curiosity*.31+profile.caution*.17),
  player:fixed(.14+profile.sociability*.26),duty:.08
 };
 const edges=[
  {event:'interaction',state:'talk',priority:1},
  {event:'close-motion',state:'make-way',priority:priorities.pass},
  {event:'near-magic',state:'inspect-magic',otherwise:'recoil',priority:priorities.magic},
  {event:'near-player',state:social,otherwise:social==='greet'?'watch':'greet',priority:priorities.player},
  {event:'routine',state:'work',otherwise:'walk',priority:priorities.duty},
 ].sort((a,b)=>b.priority-a.priority);
 return {schema:'roj.resident-decision/1',start:'rest',states:['rest','work','walk','socialize','greet','watch','make-way','inspect-magic','recoil','talk'],
  thresholds,edges,priorities,salt:hash(seed,81),memorySeconds:fixed(.28+profile.patience*.62)};
}
function scheduleFor(seed,t){
 const shift=fixed(roll(seed,86)*DAY,2),work=clamp(52+30*t.diligence,50,86),social=clamp(18+26*t.sociability,17,47),walk=13+9*t.decisiveness;
 return {daySeconds:DAY,shift,workSeconds:fixed(work,2),socialSeconds:fixed(social,2),walkSeconds:fixed(walk,2)};
}
export function residentRoutine(resident,time=0){
 const q=resident.schedule,t=Number.isFinite(time)?time:0;
 const phase=((t+q.shift)%q.daySeconds+q.daySeconds)%q.daySeconds;
 const {home,work,social}=resident.anchors;
 if(phase<q.workSeconds)return {action:'work',anchor:work,from:home,progress:1};
 if(phase<q.workSeconds+q.walkSeconds)return {action:'walk',anchor:social,from:work,progress:(phase-q.workSeconds)/q.walkSeconds};
 if(phase<q.workSeconds+q.walkSeconds+q.socialSeconds)return {action:'socialize',anchor:social,from:work,progress:1};
 const after=phase-q.workSeconds-q.walkSeconds-q.socialSeconds;
 if(after<q.walkSeconds)return {action:'walk',anchor:home,from:social,progress:after/q.walkSeconds};
 const last=q.daySeconds-phase;
 if(last<q.walkSeconds)return {action:'walk',anchor:work,from:home,progress:1-last/q.walkSeconds};
 return {action:'rest',anchor:home,from:social,progress:1};
}
function activityAt(t,site){
 const {anchor,from,progress,action}=t;
 const f=progress*progress*(3-2*progress);
 return action==='walk'?{x:fixed(from.x+(anchor.x-from.x)*f,3),z:fixed(from.z+(anchor.z-from.z)*f,3)}:{x:site.x,z:site.z};
}
export function createTownPopulation(seed=90121,{count=250,routes=[],obstacles=[]}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Town seed must be a uint32.');
 if(!Number.isInteger(count)||count<0||count>500)throw Error('Population count must be an integer from 0 to 500.');
 const pools=districtSlots(seed,routes,obstacles),used=new Set(),sites=[],residents=[],names=new Set();
 function site(id,kind,firstPool,label){
  for(let k=0;k<pools.length;k++){
   const district=pools[(firstPool+k)%pools.length];
   while(district.candidates.length){
    const {x,z}=district.candidates.pop(),coordinate=x+':'+z;
    if(used.has(coordinate))continue;
    used.add(coordinate);
    const s={id:id+'-'+kind,residentId:id,kind,x,z,district:district.id,label:district.name+' · '+label};
    sites.push(s);return s;
   }
  }
  throw Error('Insufficient clear ground for town population; supply broader placement districts.');
 }
 for(let i=0;i<count;i++){
  const key=hash(seed,i+629),id='hearthward-'+pad(i+1);
  let name='';for(let j=0;j<first.length*byname.length;j++){
   const n=(hash(key,2)+j)%(first.length*byname.length);
   name=first[n%first.length]+' '+byname[Math.floor(n/first.length)];
   if(!names.has(name))break;
  }names.add(name);
  const age=20+Math.round(((roll(key,5)+roll(key,6)+roll(key,7))/3)**1.65*70);
  const [role,outfit,place,advice]=pick(skills,key,8);
  const disposition=Object.fromEntries(traits.map((field,j)=>[field,fixed(.035+.93*roll(key,16+j))]));
  const tone=disposition.curiosity>.7?'curious':disposition.sociability>.65?'welcome':disposition.decisiveness>.63?'direct':'reserved';
  const style={
   hair:pick(hair,key,40),hairColor:pick(hairColors,key,128),build:pick(builds,key,41),
   skin:pick(skin,key,42),eyes:pick(eyes,key,43),accent:pick(features,key,44),braidBias:fixed(roll(key,45)),
   height:fixed(1.48+.50*roll(key,46),3),gesture:fixed(.3+.65*roll(key,47)),formation:pick(['straight','lilt','paced','soft-step'],key,48),
  };
  const palette={cloth:pick(coats,key,53),trim:pick(trim,key,54),leather:pick(['#3b3331','#513c30','#4b4238','#332f31'],key,55)};
  const d=hash(key,57)%pools.length,dw=(d+1+hash(key,58)%2)%pools.length,ds=(d+(hash(key,59)%2?0:3))%pools.length;
  const anchors={home:site(id,'home',d,'home'),work:site(id,'work',dw,place),social:site(id,'social',ds,'meeting place')};
  const resident={id,name,age,seed:key,role,outfit,style,palette,traits:disposition,
   personalitySignature:traits.map(t=>disposition[t].toFixed(4)).join(':'),
   voice:{tone,greeting:pick(greetLines[tone],key,64),advice},
   home:anchors.home.id,work:anchors.work.id,social:anchors.social.id,anchors,
   schedule:scheduleFor(key,disposition),decision:stateGraph(key,disposition)};
  const at=residentRoutine(resident,0);Object.assign(resident,activityAt(at,at.anchor));
  // An in-transit initial interpolation can cross a building or road. Spawn at
  // the trip's valid anchor; let the consumer pathfind the actual movement.
  if(at.action==='walk'){resident.x=at.from.x;resident.z=at.from.z;}
  residents.push(resident);
 }
 const graphSignature=residents.reduce((acc,{seed:person,decision})=>hash(acc^decision.salt,person>>>1),seed).toString(16).padStart(8,'0');
 return {schema:'roj.town-population/1',seed,residents,sites,graphSignature};
}

const magicPatterns={
 trail:{field:'waylight',strength:.42},waylight:{field:'waylight',strength:.42},
 ring:{field:'hearthseal',strength:.52},hearthseal:{field:'hearthseal',strength:.52},
 helix:{field:'stormglass',strength:.74},stormglass:{field:'stormglass',strength:.74}
};
function magicCue(input,distance){
 if(!input)return null;
 if(typeof input==='string')return {...(magicPatterns[input]??{field:input,strength:.6}),distance};
 if(input===true)return {field:'ambient',strength:.58,distance};
 if(typeof input==='object'&&input.active!==false){
  const id=input.shape??input.id??'ambient',base=magicPatterns[id]??{field:id,strength:.6};
  return {...base,strength:Number.isFinite(input.intensity)?clamp(input.intensity):base.strength,
   distance:Number.isFinite(input.distance)?Math.max(0,input.distance):distance};
 }
 return null;
}
export function decideResident(resident,snapshot={},memory={}){
 const t=Number.isFinite(snapshot.time)?snapshot.time:0;
 const distance=Number.isFinite(snapshot.distance)?Math.max(0,snapshot.distance):Infinity;
 const approach=Number.isFinite(snapshot.approachSpeed)?Math.max(0,snapshot.approachSpeed):0;
 const g=resident.decision,h=g.thresholds,p=resident.traits,m=magicCue(snapshot.magic,distance);
 const since=Number.isFinite(memory?.changedAt)?t-memory.changedAt:Infinity;
 const same=state=>memory?.action===state&&since>=0&&since<g.memorySeconds;
 // The generated priority order chooses between mutually concurrent cues.
 for(const edge of g.edges){
  if(edge.event==='interaction'&&snapshot.interacting&&distance<=h.talk)return 'talk';
  if(edge.event==='close-motion'&&distance<=h.yield+(same('make-way')?.28:0)&&approach>=h.motion-(same('make-way')?.18:0))return 'make-way';
  if(edge.event==='near-magic'&&m&&m.distance<h.notice+1.8){
   const preference=(m.field==='stormglass'?p.curiosity*.10:m.field==='hearthseal'?p.patience*.065:p.expressiveness*.07);
   const magnitude=m.strength*(.96+.34*(1-clamp(m.distance/(h.notice+1.8))));
   return magnitude>h.wary&&(h.inspect+preference<.59+m.strength*.17)?edge.otherwise:edge.state;
  }
  if(edge.event==='near-player'&&distance<=h.notice){
   if(same('greet'))return 'greet';
   const minute=Math.floor(t/8),spark=roll(g.salt,minute);
   const activeWindow=distance<=h.talk+1.05&&approach<=h.motion*.84;
   return activeWindow&&spark<h.social?'greet':'watch';
  }
 }
 return residentRoutine(resident,t).action;
}
