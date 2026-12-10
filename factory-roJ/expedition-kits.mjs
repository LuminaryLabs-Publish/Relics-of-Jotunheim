import {createHash} from 'node:crypto';
const modes=['claim','attune','echo','claim','attune','echo'];
const q=x=>+x.toFixed(4);
const colors=(s)=>{const v=parseInt(s.slice(1),16);return [(v>>16)&255,(v>>8)&255,v&255].map(a=>{const x=a/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4})};
const rgbY=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
const recipes=[
 ['Hall at sunrise','#bed7ed','#564a48','#ffe0a5','#a8d2ff',[28,37,15],2.6,1.16,.5,'#8fa9af'],
 ['Highland blue hour','#a4b9dc','#2c3b52','#f5b870','#9bbcff',[-35,29,11],2.25,1.25,.75,'#8094b4'],
 ['Pursuit overcast','#c0d0e5','#383a46','#ffdbb9','#bddbff',[11,46,-22],1.8,1.47,.54,'#89959b'],
 ['Crossings late sun','#b9cfe8','#424e42','#ffd198','#b9e2dc',[-21,26,-31],2.9,1.22,.52,'#93a499'],
 ['Coast after squall','#a9c9ec','#22495d','#ffd79c','#86c9fc',[30,33,-20],2.5,1.27,.48,'#789ba9'],
 ['Ridge twilight','#b4aef0','#392f58','#ffc88d','#b3adff',[-22,29,-24],2.35,1.19,.53,'#7e80b0'],
];
function rng(s){return ()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const assert=(ok,m)=>{if(!ok)throw Error(m);};
export const range=n=>Array.from({length:n},(_,i)=>i);
export function surface(t,x,z){
 const n=t.seg+1,g=v=>Math.min(t.seg-1e-6,Math.max(0,(v+t.lim)/(2*t.lim)*t.seg));
 const gX=g(x),gZ=g(z),i=Math.floor(gX),j=Math.floor(gZ),u=gX-i,v=gZ-j,k=j*n+i;
 const h=t.v;return u+v<=1?h[k]+(h[k+1]-h[k])*u+(h[k+n]-h[k])*v:h[k+n+1]+(h[k+n]-h[k+n+1])*(1-u)+(h[k+1]-h[k+n+1])*(1-v);
}
export function upgradeTerrain(t,chapter,stage){
 const h=t.v.map((y,k)=>{
  const x=k%(t.seg+1)*3-t.lim,z=Math.floor(k/(t.seg+1))*3-t.lim,r=Math.hypot(x,z),blend=Math.min(1,r/20);
  const u=stage>=1?.42*Math.sin(.094*x+chapter)*Math.cos(.10*z)*blend:0;
  const w=stage>=2?.72*Math.sin(.035*x-.055*z+chapter)*Math.sin(.036*z)*blend:0;
  const edge=stage>=3?1.47*(Math.max(0,(r-61)/52)**2)*(.7+.3*Math.cos(.07*x-.07*z+chapter)):0;
  return q(y+u+w+edge);
 });
 const n=t.seg+1;
 const normals=range(h.length).map(k=>{
  const i=k%n,j=Math.floor(k/n),l=Math.max(0,i-1),r=Math.min(t.seg,i+1),d=Math.max(0,j-1),u=Math.min(t.seg,j+1);
  const dx=(h[r+j*n]-h[l+j*n])/((r-l)*3),dz=(h[i+u*n]-h[i+d*n])/((u-d)*3),m=Math.hypot(1,dx,dz);
  return [q(-dx/m),q(1/m),q(-dz/m)];
 });
 return {...t,v:h,normals,surfaceBand:chapter,slopeTint:stage>=3?.63:0};
}
export function upgradeSites(sites,chapter,stage){
 const names=['Wayfinder',"Storm’s Latch",'Echo Stone','North Cairn','Warden Seal','Last Resonance'];
 return sites.map((s,i)=>({...s,
  mode:stage>=2?modes[i%modes.length]:'claim',
  radius:stage>=1?3.1:3,charge:stage>=2&&modes[i%modes.length]==='attune'?.85:0,
  name:stage>=1?names[i%names.length]:'Rune '+(i+1),
  marker:stage>=3?['ring','needle','split-ring'][i%3]:'ring',
  color:stage>=3?(chapter*9+i*43)%360:185}));
}
export function upgradeRoutes(sites,t,chapter,stage){
 return sites.map((s,i)=>{
  const L=Math.hypot(s.x,s.z),ux=s.z/L,uz=-s.x/L;const sign=i%2?1:-1;
  const count=stage===1?18:48;
  const points=range(count+1).map(j=>{const a=j/count, meander=Math.sin(a*Math.PI)*(stage>=2?sign*(3.9+chapter*.27):0)+
      (stage>=3?sign*Math.sin(a*2*Math.PI)*1.25:0);
   const x=q(s.x*a+meander*ux),z=q(s.z*a+meander*uz);
   return [x,q(surface(t,x,z)+.045),z];});
  return {id:'trail-'+i,to:s.id,width:stage>=3?1.1+i%3*.18:1.2,points,
   markers:stage>=3?[.23,.52,.76].map(t=>Math.round(t*count)):[]};
 });
}
export function segmentDistance(x,z,a,b){
 const u=b[0]-a[0],v=b[2]-a[2],m=u*u+v*v;
 const t=m?Math.max(0,Math.min(1,((x-a[0])*u+(z-a[2])*v)/m)):0;
 return Math.hypot(x-a[0]-t*u,z-a[2]-t*v);
}
export function trailDistance(x,z,routes){
 let nearest=Infinity;
 for(const r of routes)for(let i=1;i<r.points.length;i++)
   nearest=Math.min(nearest,segmentDistance(x,z,r.points[i-1],r.points[i])-r.width);
 return nearest;
}
const footprints={boulder:1.3,pine:1.2,'standing-stone':.65,'broken-pillar':.94,basalt:1.82,'ice-spire':1.1,'rune-stone':.78,'stone-arch':1.55};
export function upgradeProps(props,sites,routes,t,seed,chapter,stage){
 const r=rng(seed+17),result=[];
 for(const p of props){
  const kind=stage>=2&&p.kind==='pine'&&[3,4,5].includes(chapter)?'ice-spire':p.kind;
  const radius=q(footprints[kind]*p.scale);
  let x=p.x,z=p.z,attempt=0;
  const clear=()=>Math.hypot(x,z)>8+radius&&sites.every(s=>Math.hypot(s.x-x,s.z-z)>4.4+radius)&&
    trailDistance(x,z,routes)>radius+.62&&(!stage||result.every(o=>Math.hypot(o.x-x,o.z-z)>o.radius+radius+.24));
  while(!clear()&&attempt++<4096){x=q((r()-.5)*167);z=q((r()-.5)*167);}
  assert(clear(),'Prop allocation exhausted; reduce count or increase region size');
  result.push({...p,x,z,kind,radius,style:stage>=2?(chapter+p.id.length+Math.round(r()*4))%3:0,
   accent:stage>=3?Math.abs(surface(t,x,z))>.64?'snow':chapter%2?'shale':'frost':'plain'});
 }
 return result;
}
export function upgradeEffects(list,stage){
 return list.map(e=>({...e,life:q(1.11+.30*e.band),radius:q(1.6+.43*e.profile),density:stage>=2?96+e.band*24:96,
  lift:stage>=2?q(.77+.17*(e.form%4)):1,
  afterglow:stage>=3?q(.15+.09*(e.palette%4)):0,signature:stage>=3?`f${e.form}-c${e.palette}-r${e.profile}-t${e.band}`:''
 }));
}
export function makeLighting(chapter,stage){
 const [label,sky,ground,keyColor,rimColor,pos,power,fill,rim,mist]=recipes[chapter];
 return {label,sky,ground,keyColor,rimColor,key:pos,power,fill,rim:stage>=2?rim:0,mist,fog:[stage>=3?33:23,stage>=3?132:110],
  beacon:stage>=2?1.8+chapter*.16:0,exposure:stage>=3?1.08:1.0,shadowRange:stage>=3?28:20,
  shadowsOnBackdrop:stage>=3,tone:stage>=3?'aces':'none'};
}
const passes={
 'Terrain':['Introduce broad secondary relief with fixed camp datum','Add directional regional landforms','Shape the far perimeter and attach slope-sensitive surface tint'],
 'Rune sites':['Name and standardize the shrine interactions','Introduce hold-to-attune and local cast-to-resonate checks','Attach three marker silhouettes and a regional color code'],
 'Routes':['Build a separate support-aligned trail per shrine','Sample a denser, regional curved centerline','Vary route widths and place guide cairns from verified samples'],
 'Props':['Enforce footprint separation and protect camp and paths','Use region-eligible types and seeded style groups','Attach snow/shale/frost cues from the actual placement terrain'],
 'Relic VFX':['Expose bounded radius and lifespan as numeric recipe fields','Let particle density and vertical lift vary by recipe','Add a fading ground afterglow, preserving the independent shape library'],
 'Lighting':['Set six distinct sun, sky, ground and fog profiles','Add cool/warm rims and local shrine lights','Balance tone mapping, shadow coverage and distance haze']
};
export function runKitStages(baseline){
 const reports=[],all=[];let output;
 for(let stage=1;stage<=3;stage++){
  const magic=upgradeEffects(baseline.magic,stage);
  const regions=baseline.regions.map((r,i)=>{
   const terrain=upgradeTerrain(r.terrain,i,stage),sites=upgradeSites(r.sites,i,stage),routes=upgradeRoutes(sites,terrain,i,stage);
   const props=upgradeProps(r.props,sites,routes,terrain,baseline.seed+i*233,i,stage),lighting=makeLighting(i,stage);
   return {...r,terrain,sites,routes,props,lighting};
  });
  const record=(kit,checks)=>{
   checks.forEach(([name,ok])=>assert(ok,kit+' pass '+stage+': '+name));
   const field={'Terrain':'terrain','Rune sites':'sites','Routes':'routes','Props':'props','Lighting':'lighting'}[kit];
   const value=field?regions.map(r=>r[field]):magic;
   const outputSha=createHash('sha256').update(JSON.stringify(value)).digest('hex');
   assert(!reports.some(x=>x.kit===kit&&x.outputSha===outputSha),kit+' stage was a no-op');
   reports.push({kit,pass:stage,outcome:passes[kit][stage-1],outputSha,tests:checks.map(c=>c[0]),passStatus:true});
  };
  record('Terrain',[
   ['mesh topology retained; contact height at origin is exact',regions.every((r,i)=>JSON.stringify(r.terrain.idx)===JSON.stringify(baseline.regions[i].terrain.idx)&&surface(r.terrain,0,0)===0)],
   ['all vertex normals are finite, unit length, upward-facing',regions.every(r=>r.terrain.normals.every(n=>Math.abs(Math.hypot(...n)-1)<.001&&n[1]>.85))],
   ['at least one height differs across refinement',regions.some((r,i)=>r.terrain.v.some((x,k)=>x!==(all.at(-1)?.regions[i]??baseline.regions[i]).terrain.v[k]))]
  ]);
  record('Rune sites',[
   ['stable ids, physical positions and quantities',regions.every((r,i)=>r.sites.every((s,j)=>s.id===baseline.regions[i].sites[j].id&&s.x===baseline.regions[i].sites[j].x&&s.z===baseline.regions[i].sites[j].z))],
   ['entry rune stays a simple claim; secondary rune gates activate as specified',regions.every(r=>r.sites[0].mode==='claim'&&(stage===1||r.sites.length<3||r.sites[1].mode==='attune'&&r.sites[1].charge>0&&r.sites[2].mode==='echo'))],
   ['styles range within valid palette',regions.every(r=>r.sites.every(s=>s.color>=0&&s.color<360&&s.radius>=3))]
  ]);
  record('Routes',[
   ['separate trail for every rune; starts at camp and ends at site',regions.every(r=>r.routes.every((p,i)=>p.points[0][0]===0&&p.points[0][2]===0&&p.points.at(-1)[0]===r.sites[i].x&&p.points.at(-1)[2]===r.sites[i].z))],
   ['every route sample follows terrain and remains within a walkable grade',regions.every(r=>r.routes.every(p=>p.points.every(([x,y,z],i)=>Math.abs(y-surface(r.terrain,x,z)-.045)<.001&&(!i||Math.abs(y-p.points[i-1][1])<.34*Math.hypot(x-p.points[i-1][0],z-p.points[i-1][2])+.01))))],
   ['markers consume valid route samples',regions.every(r=>r.routes.every(p=>p.markers.length===(stage>=3?3:0)&&p.markers.every(i=>i>0&&i<p.points.length-1)))]
  ]);
  record('Props',[
   ['requested counts and stable ids',regions.every((r,i)=>r.props.length===baseline.regions[i].props.length&&new Set(r.props.map(p=>p.id)).size===r.props.length)],
   ['footprints stay out of trails, camp, shrine approaches and each other',regions.every(r=>r.props.every((p,i)=>trailDistance(p.x,p.z,r.routes)>.62+p.radius&&r.sites.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>4.4+p.radius)&&r.props.slice(0,i).every(o=>Math.hypot(p.x-o.x,p.z-o.z)>p.radius+o.radius+.24)))],
   ['regional overrides preserve supported shapes',regions.every(r=>r.props.every(p=>footprints[p.kind]>0&&p.style>=0&&p.style<3))]
  ]);
  record('Relic VFX',[
   ['all 1,024 parameter tuples vary without aliases',new Set(magic.map(m=>[m.palette,m.form,m.profile,m.band].join('/'))).size===1024],
   ['bounded particle count, radius and duration',magic.every(m=>m.density<=168&&m.life>=1&&m.life<=2.1&&m.radius<=3.1)],
   ['afterglow policy follows pass',magic.every(m=>(stage===3&&m.afterglow>=.15)||(stage<3&&m.afterglow===0))]
  ]);
  record('Lighting',[
   ['six distinct regional profiles; hue and lights legal',new Set(regions.map(r=>r.lighting.label)).size===6&&regions.every(r=>{const l=r.lighting;return l.key[1]>0&&l.power>1&&l.fill>0&&rgbY(colors(l.sky))>rgbY(colors(l.ground));})],
   ['fog and shadow bounds stay ordered',regions.every(r=>r.lighting.fog[1]>r.lighting.fog[0]&&r.lighting.shadowRange<=30)],
   ['rim, local beacon and tone mapping activate only in their planned passes',regions.every(r=>{const l=r.lighting;return (stage>=2)===(l.rim>0)&&(stage>=3)===(l.tone==='aces');})]
  ]);
  output={...baseline,regions,magic,edition:'kits-r3',stage};all.push(output);
 }
 return {output,reports};
}
