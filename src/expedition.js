import {mountSettlementKit} from './settlement-kit/index.js';
import {surfaceMaterial as baselineSurface,mountGrass as baselineGrass} from './r13-surface-baseline.js';
import {fittedEnemyGeometry} from './r14-fitted-mesh.js';
import {mountR13WorldRoute} from './r13-world-route.js';
import {createCameraPropClearance} from './r12-camera-props.js';
import {createRoadHome} from './r10-road-home.js';
import {mountTrailSigns} from './r10-trail-sign-kit.js';
import {createR9Stream} from './r9-world-stream.js';
import {mountThicket} from './expedition-thicket.js';
import * as T from 'three';
import {surfaceMaterial,buildTrailMask,fracturedRock,mountGrass} from './expedition-surface.js';
import {expeditionPatch,mountR7Landmarks} from './expedition-r7.js';
import {mountSpruces} from './expedition-spruce.js';
const palette=[0xaeeeff,0xffb65c,0xdaacff,0x9effbb,0x7ab0ff,0xffe3a0,0xff8a9e,0xf8ffff];
const mat=(color,roughness=.87,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const sampleHeight=(t,x,z)=>{
 const n=t.seg+1, g=(v)=>Math.min(t.seg-.00001,Math.max(0,(v+t.lim)/(2*t.lim)*t.seg));
 const gx=g(x),gz=g(z),i=Math.floor(gx),j=Math.floor(gz),u=gx-i,v=gz-j,a=j*n+i,h=t.v;
 return u+v<=1?h[a]+(h[a+1]-h[a])*u+(h[a+n]-h[a])*v:h[a+n+1]+(h[a+n]-h[a+n+1])*(1-u)+(h[a+1]-h[a+n+1])*(1-v);
};
function terrainMesh(t,colors,trail,vegetation,surface=surfaceMaterial){
 const pos=[],rgb=[],snow=new T.Color(colors[2]),base=new T.Color(colors[0]),mid=new T.Color(colors[1]);
 for(let j=0;j<=t.seg;j++)for(let i=0;i<=t.seg;i++){
  const x=i*3-t.lim,z=j*3-t.lim,h=t.v[j*(t.seg+1)+i];pos.push(x,h,z);
  const s=.5+.5*Math.sin(.22*x+.17*z)*Math.sin(.31*z-.07*x);
  const n=t.normals?.[j*(t.seg+1)+i],slope=n?1-n[1]:0;
  const c=base.clone().lerp(mid,s*.72).lerp(snow,T.MathUtils.clamp(.12+.49*Math.max(0,h/3)-(t.slopeTint??0)*slope*5,0,.84));if(vegetation)c.multiplyScalar(.73+.27*vegetation(x,z));rgb.push(c.r,c.g,c.b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(t.idx);if(t.normals)g.setAttribute('normal',new T.Float32BufferAttribute(t.normals.flat(),3));else g.computeVertexNormals();
 const m=new T.Mesh(g,surface({kind:'ground',color:'#ffffff',vertexColors:true,trail,lim:t.lim}));m.receiveShadow=true;return m;
}
const parts={
 boulder:[['rock',[0,.5,0],[1.2,.67,.96]]],
 pine:[['trunk',[0,1.46,0],[.15,1.65,.15]],['needle',[0,2.35,0],[1.05,1.8,1.05]],['needle',[0,3.38,0],[.69,1.3,.69]],['needle',[0,4.09,0],[.43,1.0,.43]]],
 'standing-stone':[['rock',[0,1.43,0],[.54,1.55,.34]],['amber',[0,1.5,.35],[.07,.49,.04]]],
 'broken-pillar':[['stone',[0,.23,0],[1.55,.46,1.52]],['rock',[0,1.25,0],[.72,1.0,.7]]],
 basalt:[['rock',[0,1.25,0],[.9,1.4,.82]],['rock',[1.15,.7,.3],[.54,.81,.5]],['rock',[-.83,.48,.2],[.5,.59,.51]]],
 'ice-spire':[['ice',[0,1.34,0],[.66,1.44,.66]],['ice',[.65,.67,.2],[.37,.8,.34]]],
 'rune-stone':[['stone',[0,.18,0],[1.35,.34,1.24]],['rock',[0,.88,0],[.62,.81,.29]],['amber',[0,.93,.30],[.29,.067,.045]]],
 'stone-arch':[['stone',[-.82,1.12,0],[.6,2.24,.81]],['stone',[.82,1.12,0],[.6,2.24,.81]],['stone',[0,2.4,0],[2.31,.47,.86]]]
};
function instantiate(region,root,G){
 const batches=new Map(), solid=[], tmp=new T.Object3D(), Y=new T.Vector3(0,1,0);
 for(const p of region.props)if(p.kind!=='pine')for(const [type,local,scale] of parts[p.kind]){
  const key=[type,p.style??0,p.accent??'plain',Math.hypot(p.x,p.z)<43?'near':'far'].join('/');
  if(!batches.has(key))batches.set(key,[]);
  let [x,y,z]=local.map(v=>v*p.scale),c=Math.cos(p.angle),s=Math.sin(p.angle);
  const px=p.x+c*x+s*z,pz=p.z-s*x+c*z;
  let py=G(px,pz)+y;
  if(type==='rock')py-=.18*p.scale;
  if(type==='stone')py-=.06*p.scale;
  tmp.position.set(px,py,pz);
  tmp.quaternion.setFromAxisAngle(Y,p.angle);tmp.scale.set(...scale.map(v=>v*p.scale));tmp.updateMatrix();
  batches.get(key).push(tmp.matrix.clone());
 }
 const style={
  rock:[new T.DodecahedronGeometry(1,0),mat(region.colors[1])],
  stone:[new T.BoxGeometry(1,1,1),mat('#606975')],
  trunk:[new T.CylinderGeometry(.65,1,2,7),mat('#41404a')],
  needle:[new T.ConeGeometry(1,2,7),mat('#2c5353')],
  ice:[new T.OctahedronGeometry(1,0),mat('#64b9d2',.36,.1)],
  amber:[new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:region.colors[3]})]
 };
 for(const [key,poses] of batches){
  const [type,variety,accent,range]=key.split('/'),[basic,base]=style[type];
  const geological=type==='rock'||type==='stone'||type==='ice'||type==='trunk';
  const geometry=type==='rock'?fracturedRock(+variety):basic;
  const material=geological?surfaceMaterial({kind:'rock',color:base.color.clone()}):base.clone();
  if(type==='ice'){material.roughness=.55;material.color.lerp(new T.Color('#bacdd4'),.18);}
  if(type!=='amber'){
   material.color.multiplyScalar([.87,1.0,1.14][+variety]??1);
   if(accent==='snow')material.color.lerp(new T.Color('#b4ced8'),type==='needle'?.31:.49);
   if(accent==='shale')material.color.lerp(new T.Color('#534956'),.28);
   if(accent==='frost')material.color.lerp(new T.Color('#86bac4'),.23);
  }
  const mesh=new T.InstancedMesh(geometry,material,poses.length);
  poses.forEach((x,i)=>mesh.setMatrixAt(i,x));mesh.castShadow=range==='near'&&type!=='amber';mesh.receiveShadow=true;root.add(mesh);
  if(type==='rock'||type==='stone'||type==='ice')solid.push(mesh);
 }
 return solid;
}
function pathMesh(route,G,root){
 const points=route.points;
 const waypoint=new T.ConeGeometry(.28,.85,5), dark=mat('#62727b'), bead=new T.SphereGeometry(.075,7,5), bright=new T.MeshBasicMaterial({color:0x93d6eb});
 for(const i of route.markers){const [x,y,z]=points[i],a=points[i-1],b=points[i+1],length=Math.hypot(b[0]-a[0],b[2]-a[2]);
  const px=x+(b[2]-a[2])/length*(route.width+.25),pz=z+(a[0]-b[0])/length*(route.width+.25);
  const marker=new T.Mesh(waypoint,dark),lamp=new T.Mesh(bead,bright);marker.position.set(px,G(px,pz)+.44,pz);lamp.position.set(px,marker.position.y+.43,pz);root.add(marker,lamp);
 }
}
function magicSystem(root,recipes){
 const count=168,coords=new Float32Array(3*count),cols=new Float32Array(3*count),g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(coords,3));g.setAttribute('color',new T.BufferAttribute(cols,3));
 const glow=new T.Points(g,new T.PointsMaterial({size:.17,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 glow.frustumCulled=false;glow.visible=false;root.add(glow);
 const ring=new T.Mesh(new T.RingGeometry(.865,1,48),new T.MeshBasicMaterial({color:0xd5f7ff,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 ring.rotation.x=-Math.PI/2;ring.visible=false;root.add(ring);
 let counter=0,t=0,recipe=recipes[0];
 function cast(s,offset){
  recipe=recipes[(offset??counter*37)%recipes.length];counter++;t=.01;
  glow.position.set(s.x,s.y+1.0,s.z);glow.visible=true;g.setDrawRange(0,recipe.density);
  ring.position.set(s.x,s.y+.12,s.z);ring.visible=recipe.afterglow>0;
  ring.material.color.setHex(palette[recipe.palette]);return recipe.id;
 }
 function step(dt){
  if(!glow.visible)return;t+=dt;const lifetime=recipe.life;
  if(t>lifetime){ring.visible=false;glow.visible=false;return;}
  const c=new T.Color(palette[recipe.palette]),progress=t/lifetime;
  for(let i=0;i<count;i++){
   const q=i/count,a=q*Math.PI*2+(recipe.form%4)*.9*t,r=t*recipe.radius*(1+q*.75),a2=a+(recipe.form>=4?5*q*t:0);
   const y=[q*1.7,Math.sin(a*3)*.65,Math.sin(a*5+q)*.54,q*q*2.9,Math.sin(a*2)*1.5,Math.cos(q*17+t)*.62,q*3.4,Math.cos(a*4)*.8][recipe.form];
   coords[3*i]=Math.cos(a2)*r;coords[3*i+1]=recipe.lift*y*progress+Math.sin(q*29)*.2;coords[3*i+2]=Math.sin(a2)*r;
   const glow=1.0-.55*progress;cols[3*i]=c.r*glow;cols[3*i+1]=c.g*glow;cols[3*i+2]=c.b*glow;
  }
  g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;glow.material.opacity=1-progress*.88;
  if(ring.visible){ring.scale.setScalar(.45+progress*recipe.radius*1.45);ring.material.opacity=(1-progress)**2*recipe.afterglow;}
 }
 return {cast,step};
}
export async function mountExpedition({scene,host,data,chapter,renderer,hemi,sun,worldPass=10,renderPass=5,renderTier='balanced',r14Pass=5,modelSeed,captureBudget=false}){
 const region=data.regions[chapter];if(!region)throw Error('Unknown chapter');
 const root=new T.Group();scene.add(root);
 const G=(x,z)=>sampleHeight(region.terrain,x,z);
 const light=region.lighting;
 scene.background=new T.Color(light.mist);scene.fog=new T.Fog(light.mist,...light.fog);
 hemi.color.set(light.sky);hemi.groundColor.set(light.ground);hemi.intensity=light.fill;
 sun.color.set(light.keyColor);sun.position.set(...light.key);sun.intensity=light.power;
 sun.shadow.bias=-.00036;sun.shadow.normalBias=.03;
 Object.assign(sun.shadow.camera,{left:-light.shadowRange,right:light.shadowRange,top:light.shadowRange,bottom:-light.shadowRange,far:116});
 sun.shadow.camera.updateProjectionMatrix();
 if(light.tone==='aces'){renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=light.exposure;}
 const rim=new T.DirectionalLight(light.rimColor,light.rim);rim.position.set(-light.key[0],11,-light.key[2]);root.add(rim);
 const [patch, thicket]=await Promise.all([expeditionPatch(region.id),mountThicket(root,region,{pass:renderPass||1,distantCards:r14Pass>=3,captureBudget})]);thicket.view(0,0);
 const terrain=terrainMesh(region.terrain,region.colors,buildTrailMask(region),thicket.trees?thicket.travel:null,r14Pass>=2?surfaceMaterial:baselineSurface);root.add(terrain);
 const grasses=(r14Pass>=2?mountGrass:baselineGrass)(root,region.grass,{routes:region.routes,quality:renderTier}),spruces=await mountSpruces(root,region,G,patch.spruce,{distantCards:r14Pass>=3});
 const r7Counts=mountR7Landmarks(root,patch,region,{pass:renderPass||1,modelSeed});
 const skyline=root.children.filter(m=>m.name.startsWith('R7 skyline '));
 const worldStream=createR9Stream({root,region,authoredHeight:G,seed:(data.seed??90121)+chapter*109,pass:worldPass,streamPass:renderPass,waterQuality:renderTier,longPass:r14Pass>=2?r14Pass:0});
 worldStream.update(0,0);
 const routeSurvey=mountR13WorldRoute({root,region,world:worldStream,chapter,seed:(data.seed??90121)+chapter*109});
 const camp=mountSettlementKit({root,host,seed:data.seed??90121,sampleHeight:(x,z)=>worldStream.at(x,z).height,visible:chapter===0,routes:region.routes,runeSites:region.sites});
 const roadHome=worldPass>=10?createRoadHome(region,worldStream):null;
 const signs=roadHome?mountTrailSigns(root,roadHome,worldStream):null;
 const travel=(x,z)=>Math.min(thicket.travel(x,z),worldStream.travel(x,z));
 const propClearance=createCameraPropClearance(T,instantiate(region,root,G));
 const pedGeo=fittedEnemyGeometry('plate','torso.chest-shape'), runeGeo=new T.TorusGeometry(.57,.058,8,28), rocks=region.sites.map((s,i)=>{
  pathMesh(region.routes[i],G,root);const h=G(s.x,s.z),post=new T.Mesh(pedGeo,mat(region.colors[0]));
  post.scale.set(1.22,.83,1.05);post.rotation.y=i*2.39;post.position.set(s.x,h+.42,s.z);post.castShadow=true;post.receiveShadow=true;root.add(post);
  const color=new T.Color().setHSL(s.color/360,.71,.67);
  const markerGeometry=s.marker==='needle'?new T.OctahedronGeometry(.57,0):s.marker==='split-ring'?new T.TorusGeometry(.59,.052,7,24,Math.PI*1.6):runeGeo;
  const rune=new T.Mesh(markerGeometry,new T.MeshBasicMaterial({color}));rune.position.set(s.x,h+1.51,s.z);root.add(rune);
  const beam=new T.Mesh(new T.CylinderGeometry(.13,.52,4.4,12,1,true),new T.MeshBasicMaterial({color,transparent:true,opacity:.21,side:T.DoubleSide,depthWrite:false}));
  beam.position.set(s.x,h+2.5,s.z);root.add(beam);
  const pool=new T.PointLight(color,light.beacon,10,2);pool.position.set(s.x,h+1.52,s.z);root.add(pool);
  return {rune,beam,pool};
 });
 const spells=magicSystem(root,data.magic),key='roj-expedition-'+data.edition+'-'+data.seed;
 let save={};try{save=JSON.parse(localStorage.getItem(key)||'{}');}catch{}if(!save||typeof save!=='object'||Array.isArray(save))save={};
 const collected=new Set((Array.isArray(save[region.id])?save[region.id]:[]).filter(i=>region.sites.some(s=>s.id===i)));
 const hud=document.createElement('aside');Object.assign(hud.style,{position:'absolute',right:'16px',top:'16px',maxWidth:'270px',padding:'12px',background:'#101d29e8',color:'#e7f3f2',font:'14px system-ui',border:'1px solid #a8d7d7',borderRadius:'5px'});host.append(hud);
 const title=document.createElement('strong');title.textContent=region.label;hud.append(title);hud.dataset.lighting=light.label;hud.dataset.surface=data.surfaceEdition;hud.dataset.grasses=JSON.stringify(grasses.counts);hud.dataset.spruceCount=String(spruces.count);hud.dataset.r7=JSON.stringify(r7Counts);hud.dataset.thicket=JSON.stringify({trees:thicket.trees,shrubs:thicket.shrubs,...thicket.stats()});
 const msg=document.createElement('p');hud.append(msg);
 const hint=document.createElement('small');hint.textContent='E use rune · G echo · H route to camp';hud.append(hint);
 const home=document.createElement('p');home.hidden=true;home.style.color='#aee2db';home.style.fontWeight='600';hud.append(home);
 const distanceHud=document.createElement('p');distanceHud.style.cssText='margin:.55em 0;color:#acddd5';if(r14Pass>=2)hud.append(distanceHud);
 const survey=document.createElement('p');survey.style.cssText='margin:.65em 0;color:#d0ddd6';hud.append(survey);
 hud.dataset.signs=String(signs?.total??0);let showHome=false,cue='';
 const select=document.createElement('select');select.setAttribute('aria-label','Expedition region');
 for(const [i,r] of data.regions.entries())select.add(new Option(r.label,String(i),i===chapter,i===chapter));
 select.onchange=()=>{let u=new URL(location.href);u.searchParams.set('expedition',select.value);location.assign(u);};hud.append(document.createElement('br'),select);
 let since=0,lastLong=-Infinity,lastFx=-1,chargeTime=0,active=null,resonant=null,guideUntil=-1,revealUntil=-1;
 return {
  hud,terrain,thicket,worldStream,travel,propClearance,camp,huntCamp:roadHome?.camp,
  enemyExclusions:()=>[...(chapter===0?[{x:0,z:-5,radius:15}]:[]),...region.sites,...(routeSurvey.spec?.stations??[]).map(p=>({...p,radius:4})),...(routeSurvey.state()?.active?[{...routeSurvey.state().active,radius:4}]:[])],
  grassView:(x,z)=>grasses.view?.(x,z),
  cameraMeshes:()=>[terrain,...worldStream.cameraMeshes(),...camp.meshObjects],
  sample(x,z){
   const at=worldStream.at,s=at(x,z),e=.07,y=s.height,
    dx=(at(x+e,z).height-at(x-e,z).height)/(2*e),dz=(at(x,z+e).height-at(x,z-e).height)/(2*e),m=Math.hypot(dx,1,dz);
   return {groundHeight:y,normal:{x:-dx/m,y:1/m,z:-dz/m},surface:{traction:s.wet&&!s.bridge?.58:.9,stability:.96,impactHardness:s.wet&&!s.bridge?.30:.57}};
  },
  update(s,dt,pressed,keys,observer=null){
   if(!observer){
    camp.update(s,dt,pressed);
    if(pressed.has('g')&&camp.active()==='waylight')guideUntil=since+9;
    if(pressed.has('g')&&camp.active()==='stormglass')revealUntil=since+9;
   }
   if(roadHome){
    if(pressed.has('h')){pressed.delete('h');showHome=!showHome;cue='';}
    const homeActive=showHome||since<guideUntil;home.hidden=!homeActive;
    if(homeActive){const nav=roadHome.routeState(s.x,s.z);
     signs.showTarget(nav.status==='arrived'?null:nav.next);
     const text=nav.status==='arrived'?'Back at camp':nav.status==='rejoin'?'Rejoin '+nav.next.role+' · '+nav.remaining+' m':
      (nav.status==='cross'?'Cross toward camp':'Follow camp markers')+' · '+(nav.station?.role??nav.next.role)+' · '+nav.remaining+' m';
     if(text!==cue){cue=text;home.textContent=text;hud.dataset.home=JSON.stringify(nav);}
    }else {signs.showTarget(null);if(hud.dataset.home)delete hud.dataset.home;}
   }
   routeSurvey.update(s,dt,pressed,keys);
   const progress=routeSurvey.state();
   if(progress){const label=progress.label+' · '+progress.completed+'/'+progress.total+' · '+progress.status;if(survey.textContent!==label)survey.textContent=label;const receipt=JSON.stringify(progress);if(hud.dataset.survey!==receipt)hud.dataset.survey=receipt;}
   if(r14Pass>=2&&worldStream.longRouteState&&since-lastLong>=.16){lastLong=since;const long=worldStream.longRouteState(s.x,s.z,{home:showHome});if(long){const {district,active,traveled}=long;const label=(district?.label??district?.name??(typeof district==='string'?district:'Wilds'))+' · '+(Math.max(0,traveled??0)/1000).toFixed(2)+' km'+(active?' · '+active.label+(long.distance!=null?' ('+long.distance+' m)':''):'');if(label!==distanceHud.textContent)distanceHud.textContent=label;const value=JSON.stringify(long);if(value!==hud.dataset.longRoute)hud.dataset.longRoute=value;}}
   since+=dt;worldStream.update(observer?.x??s.x,observer?.z??s.z,{delta:dt});
   for(const mesh of skyline)mesh.visible=Math.max(Math.abs(observer?.x??s.x),Math.abs(observer?.z??s.z))<76;
   hud.dataset.world=JSON.stringify(worldStream.stats());hud.dataset.wild=s.z<-region.terrain.lim||s.z>region.terrain.lim||Math.abs(s.x)>region.terrain.lim?'wilds':'authored';
   thicket.view(observer?.x??s.x,observer?.z??s.z);hud.dataset.brush=thicket.travel(s.x,s.z).toFixed(3);grasses.tick(since,observer?.x??s.x,observer?.z??s.z);spruces.tick(since,dt);hud.dataset.spruceNear=String(spruces.detail());let nearest=null,dist=Infinity;
   for(const [i,m] of rocks.entries()){
    const r=region.sites[i],found=collected.has(r.id);m.rune.visible=!found;m.beam.visible=!found;m.pool.visible=!found;m.rune.rotation.y=since*.86;
    if(found)continue;let d=Math.hypot(s.x-r.x,s.z-r.z);if(d<dist){dist=d;nearest=r;}
   }
   const within=nearest&&dist<nearest.radius;
   const runeEcho=nearest&&since<revealUntil?nearest.name+' · '+Math.round(dist)+' m':null;
   if(runeEcho)hud.dataset.runeEcho=runeEcho;
   else if(hud.dataset.runeEcho)delete hud.dataset.runeEcho;
   if(!within||active!==nearest.id){chargeTime=0;active=within?nearest.id:null;}
   if(pressed.has('g')){lastFx=spells.cast(s);if(within&&nearest.mode==='echo')resonant=nearest.id;}
   if(within&&nearest.mode==='attune')chargeTime=keys.has('e')?chargeTime+dt:0;
   if(within&&(nearest.mode==='attune'?chargeTime>=nearest.charge:pressed.has('e')&&(nearest.mode!=='echo'||resonant===nearest.id))){
    collected.add(nearest.id);save[region.id]=[...collected];try{localStorage.setItem(key,JSON.stringify(save));}catch{}
    lastFx=spells.cast(s,(chapter*151+collected.size*89)%data.magic.length);resonant=null;chargeTime=0;
   }
   spells.step(dt);
   const use=within?(nearest.mode==='attune'?'Hold E to attune '+Math.round(Math.min(1,chargeTime/nearest.charge)*100)+'%':nearest.mode==='echo'&&resonant!==nearest.id?'G to resonate':'E to claim'):(nearest?Math.round(dist)+' m to '+nearest.name:'Region surveyed');
   const content=collected.size+'/'+region.sites.length+' runes · '+use+(lastFx>=0?' · echo '+(lastFx+1):'')+(runeEcho?' · Stormglass reveals '+runeEcho:'');
   if(msg.textContent!==content)msg.textContent=content;
   hud.dataset.position=[s.x,s.y,s.z].map(v=>v.toFixed(3)).join(',');hud.dataset.collected=collected.size;hud.dataset.effect=lastFx;hud.dataset.nearMode=within?nearest.mode:'';
  }
 };
}
