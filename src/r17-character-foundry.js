import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createFoundryCharacter,bakeCharacterClips,LINEAGES,BUILDS,SKINS,HAIR_STYLES,HAIR_COLORS,HAIR_AXIS_LIMITS,resolveHairDesign,EYES,OUTFITS,AXIS_LIMITS,DEFAULT_AGE,describeAge,previewAttack,MOTION_ACTIONS,resolveCharacterRecipe,characterHref} from './character-kit/index.js';
const by=id=>document.getElementById(id),params=new URL(location.href).searchParams,stage=by('stage'),capture=params.get('capture')==='1';
const embedded=params.get('embedded')==='1';
if(embedded){
 by('play').hidden=true;
 const apply=document.createElement('button');apply.type='button';apply.id='applyCharacter';
 apply.textContent='Apply to my character';apply.className='prominent';
 apply.onclick=()=>parent.postMessage({type:'roj-character-apply',recipe},location.origin);
 by('status').before(apply);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')parent.postMessage({type:'roj-character-cancel'},location.origin);});
 window.addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='roj-character-error')by('notice').textContent=e.data.error;});
}
const title=s=>s.replace(/(^|[- ])([a-z])/g,(_,p,c)=>(p?' ':'')+c.toUpperCase());
const options=(id,map)=>{for(const [k,v] of Object.entries(map)){
 const text=typeof v==='string'&&!v.startsWith('#')?v:(v.label??v.name??title(k));
 by(id).add(new Option(text,k));}};
options('lineage',LINEAGES);options('build',BUILDS);options('skin',SKINS);
options('proportionModel',{'classic-v1':'Original silhouette','landmark-growth-v2':'Landmark growth (legacy)','age-driven-v3':'Adult age (20–90)'});
options('hair',Object.fromEntries(HAIR_STYLES.map(x=>[x,title(x)])));options('hairColor',HAIR_COLORS);options('eyes',EYES);options('outfit',OUTFITS);
const axisNames={height:'Reference stature at 28 (m)',shoulders:'Shoulder span',waist:'Waist fullness',hips:'Hip width',mass:'Body depth',legs:'Leg proportion',faceWidth:'Face width',jaw:'Jaw width',cheek:'Cheekbones',brow:'Brow',nose:'Nose projection',chin:'Chin',ears:'Ear size',earPoint:'Ear tip',trunkLength:'Torso length',trunkFill:'Trunk fill',limbFill:'Limb fill'};
for(const [k,range] of Object.entries(AXIS_LIMITS)){
 const label=document.createElement('label'),span=document.createElement('span'),o=document.createElement('small'),n=document.createElement('input');
 span.textContent=axisNames[k]+' ';o.id='value-'+k;span.append(o);
 n.type='range';n.id='axis-'+k;n.min=range[0];n.max=range[1];n.step=.005;
 n.oninput=()=>{o.textContent=Number(n.value).toFixed(2);};
 n.onchange=()=>commit({axes:{...recipe.axes,[k]:Number(n.value)}},'single');
 label.append(span,n);by('axes').append(label);
}
const hairNames={density:'Density',curl:'Curl',part:'Part direction',length:'Length'};
for(const [key,[min,max]] of Object.entries(HAIR_AXIS_LIMITS)){
 const label=document.createElement('label'),span=document.createElement('span'),value=document.createElement('small'),slider=document.createElement('input');
 span.textContent=hairNames[key]+' ';value.id='hair-value-'+key;span.append(value);
 slider.type='range';slider.id='hair-axis-'+key;slider.min=min;slider.max=max;slider.step='.01';
 slider.oninput=()=>{value.textContent=(+slider.value).toFixed(2);};
 slider.onchange=()=>commit({hairAxes:{...recipe.hairAxes,[key]:Number(slider.value)}},'head');
 label.append(span,slider);by('hair-axes').append(label);
}
by('reset-hair-axes').onclick=()=>commit({hairAxes:undefined},'head');
const scene=new T.Scene();scene.background=new T.Color('#202b38');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:capture});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,embedded?1:1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=!capture;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=true;stage.append(renderer.domElement);
const camera=new T.PerspectiveCamera(34,1,.02,100);scene.add(new T.HemisphereLight(0xe8f4ff,0x59535b,1.95));
for(const [col,pow,x,y,z] of [[0xffe3c3,2.8,-3,5,-5],[0x92b9ed,1.72,3,4,3],[0xd5f2e2,.58,4,3,-3]]){
 const l=new T.DirectionalLight(col,pow);l.position.set(x,y,z);
 if(x===-3){l.castShadow=true;l.shadow.mapSize.set(1024,1024);Object.assign(l.shadow.camera,{left:-8,right:8,top:7,bottom:-6});l.shadow.bias=-.0004;}
 scene.add(l);
}
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#404d59',roughness:.94}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.017;floor.receiveShadow=true;scene.add(floor);
let roster=[],recipe=resolveCharacterRecipe({seed:29,age:DEFAULT_AGE}),mode='single',yaw=.105,drag=null,timer=0;
const lineageKeys=Object.keys(LINEAGES);
function formDefaults(){return {seed:Number(by('seed').value),lineage:by('lineage').value};}
function setFields(){
 for(const k of ['seed','lineage','build','skin','hair','hairColor','eyes','outfit','proportionModel'])by(k).value=recipe[k];
 by('age').value=recipe.age??DEFAULT_AGE;
 for(const k of Object.keys(AXIS_LIMITS)){by('axis-'+k).value=recipe.axes[k];by('axis-'+k).disabled=recipe.proportionModel==='classic-v1'&&['trunkLength','trunkFill','limbFill'].includes(k);by('value-'+k).textContent=recipe.axes[k].toFixed(2);}
 const hair=resolveHairDesign(recipe),hairActive=recipe.hair!=='bald';
 for(const k of Object.keys(HAIR_AXIS_LIMITS)){
  by('hair-axis-'+k).value=hair[k];
  by('hair-axis-'+k).disabled=!hairActive;
  by('hair-value-'+k).textContent=hair[k].toFixed(2);
 }
 by('reset-hair-axes').disabled=!recipe.hairAxes;
 by('play').href=characterHref(recipe).href;
}
function commit(delta,newMode=mode){
 try{
  recipe=resolveCharacterRecipe({...recipe,...delta});
  setFields();rebuild(newMode);by('notice').textContent='';
 }catch(error){by('notice').textContent=error.message;}
}
function sameLineup(){
 const life=recipe.age===undefined?{}:{age:recipe.age};
 const skin=['ebony','frost','fair','olive','moss','slate','copper','ashen'];
 const hair=['close-curls','braid','topknot','crop','shorn','bald','waves','braid'];
 const build=['athletic','lean','broad','straight','broad','lean','full','compact'];
 return lineageKeys.map((lineage,i)=>resolveCharacterRecipe({...life,lineage,seed:(recipe.seed+i*43)>>>0,skin:skin[i],hair:hair[i],build:build[i],
  hairColor:['ink','flax','auburn','brown','black','silver','sandy','white'][i],outfit:['scout','warden','forge','warden','hearth','scout','forge','warden'][i]}));
}
function buildLineup(){
 const skins=['porcelain','olive','ebony','copper','brown','deep','fair'];
 return Object.keys(BUILDS).map((build,i)=>resolveCharacterRecipe({...(recipe.age===undefined?{}:{age:recipe.age}),lineage:recipe.lineage,seed:(recipe.seed+i*71)>>>0,build,
  skin:skins[i],hair:HAIR_STYLES[(i+2)%HAIR_STYLES.length],hairColor:Object.keys(HAIR_COLORS)[i],
  outfit:Object.keys(OUTFITS)[i%4],axes:{height:Math.min(AXIS_LIMITS.height[1],Math.max(AXIS_LIMITS.height[0],recipe.axes.height*[.96,.87,1.10,1.07,.99,.93,.89][i]))}}));
}
const wide=m=>m==='lineup'||m==='builds'||m==='ages';
function rebuild(m=mode){
 for(const k of roster)k.dispose();
 mode=m;
 roster=(m==='lineup'?sameLineup():m==='builds'?buildLineup():m==='ages'?[20,36,54,72,90].map(age=>resolveCharacterRecipe({...recipe,age,proportionModel:'age-driven-v3'})):[recipe]).map((r,i,list)=>{
  const unit=createFoundryCharacter(r);unit.scene.position.x=(i-(list.length-1)/2)*-1.11;
  scene.add(unit.scene);return unit;});
 for(const [id,active] of [['lineup',m==='lineup'],['builds',m==='builds'],['ages',m==='ages'],['solo',m==='single'],['head',m==='head']])by(id).setAttribute('aria-pressed',String(active));
 by('status').textContent=m==='lineup'?'Eight biped profiles · illustrative styles':m==='builds'?'Seven '+LINEAGES[recipe.lineage].label.toLowerCase()+' builds · varied complexion and size':m==='ages'?'Left to right: 20 · 36 · 54 · 72 · 90 years':LINEAGES[recipe.lineage].label+' · seed '+recipe.seed+(recipe.age===undefined?'':' · '+recipe.age+' years / '+describeAge(recipe.age).stage.toLowerCase())+' · '+roster[0].fit.height.toFixed(2)+' m';
 timer=0;draw(0);
}
function size(){
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw(0);
}
function draw(dt,forcedAction=null,paint=true){
 if(!roster.length)return;
 const unit=roster[0],height=unit.fit.height;
 const motion=forcedAction??by('motion').value,d=wide(mode)?Math.max(7.2,(mode==='ages'?10.1:mode==='builds'?13.8:15.4)/camera.aspect):mode==='head'?.83:height*2.35;
 const h=wide(mode)?Math.max(...roster.map(v=>v.fit.height))*.51:mode==='head'?unit.fit.headY+.05:height*.52;
 camera.position.set(Math.sin(yaw)*d,h+(wide(mode)?.44:mode==='head'?.06:.28),-Math.cos(yaw)*d);camera.lookAt(0,h,0);
 timer+=dt;
 for(const model of roster){
  const speed=MOTION_ACTIONS.find(([,action])=>action===motion)?.[2]??0;
  const attack=motion==='light_attack'?previewAttack(timer):undefined;
  model.update({dt,state:{x:0,y:0,z:0,vx:0,vz:-speed,heading:0,grounded:motion!=='jump'},action:motion,attack});
 }
 if(paint)renderer.render(scene,camera);
}
function switchMode(m){if(m===mode)return;yaw=wide(m)?.105:.26;rebuild(m);}
by('lineup').onclick=()=>switchMode('lineup');by('builds').onclick=()=>switchMode('builds');by('head').onclick=()=>switchMode('head');by('solo').onclick=()=>switchMode('single');
by('ages').onclick=()=>switchMode('ages');
by('age').onchange=()=>{if(by('age').reportValidity())commit({age:Number(by('age').value),proportionModel:'age-driven-v3'},'single');};
by('proportionModel').onchange=()=>{
 const model=by('proportionModel').value;
 commit({proportionModel:model,age:model==='age-driven-v3'?recipe.age??DEFAULT_AGE:undefined},'single');
};
for(const k of ['skin','hair','hairColor','eyes','outfit'])by(k).onchange=()=>commit({[k]:by(k).value},mode==='head'?'head':'single');
for(const k of ['lineage','build'])by(k).onchange=()=>commit({[k]:by(k).value,axes:undefined},'single');
by('generate').onclick=()=>{if(by('seed').reportValidity())commit({...formDefaults(),build:undefined,skin:undefined,hair:undefined,hairColor:undefined,hairAxes:undefined,eyes:undefined,outfit:undefined,axes:undefined},mode);};
by('next').onclick=()=>{by('seed').value=String((recipe.seed+1)>>>0);by('generate').click();};
renderer.domElement.onpointerdown=e=>{drag=e.clientX;renderer.domElement.setPointerCapture(e.pointerId);};
renderer.domElement.onpointermove=e=>{if(drag===null)return;yaw+=(e.clientX-drag)*.008;drag=e.clientX;if(capture)draw(0);};
renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>drag=null;
function save(name,data,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),18000);
}
const fileStem=(r=recipe)=>r.lineage+'-seed-'+r.seed+(r.age===undefined?'':'-age-'+r.age);
by('exportRecipe').onclick=()=>save(fileStem()+'.json',JSON.stringify(recipe,null,2),'application/json');
by('importRecipe').onclick=()=>by('recipeFile').click();
by('recipeFile').onchange=async e=>{
 try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('Recipe exceeds 100 KB.');
  recipe=resolveCharacterRecipe(JSON.parse(await f.text()));setFields();rebuild('single');by('notice').textContent='Recipe loaded.';}
 catch(error){by('notice').textContent=error.message;}finally{e.target.value='';}
};
by('exportModel').onclick=async e=>{
 const button=e.currentTarget;button.disabled=true;const selected=recipe,temp=createFoundryCharacter(selected);
 try{
  const anims=bakeCharacterClips(temp);
  const bytes=await new GLTFExporter().parseAsync(temp.scene,{binary:true,onlyVisible:true,animations:anims});
  save(fileStem(selected)+'.glb',bytes,'model/gltf-binary');
  by('notice').textContent='Exported weighted rig, appearance, and '+anims.length+' generated clips.';
 }catch(error){by('notice').textContent='Export failed: '+error.message;}finally{temp.dispose();button.disabled=false;}
};
try{const r=params.get('character');if(r){recipe=resolveCharacterRecipe(JSON.parse(r));mode='single';}}catch(error){by('notice').textContent=error.message;}
setFields();rebuild();new ResizeObserver(size).observe(stage);
if(capture){
 let cachedKey;
 globalThis.r17Shot=({input,view='single',angle=.30,motion='idle',frames=0,jpeg=false}={})=>{
  const k=JSON.stringify([input??null,view]);if(k!==cachedKey){if(input)recipe=resolveCharacterRecipe(input);rebuild(view);cachedKey=k;}
  yaw=angle;
  for(let i=0;i<frames;i++)draw(1/24,motion,false);
  draw(0,motion);renderer.getContext().finish();
  return {image:renderer.domElement.toDataURL(jpeg?'image/jpeg':'image/png',.94),roster:roster.map(v=>({recipe:v.recipe,fit:v.fit,joints:v.jointCount}))};
 };
}else {let prev=performance.now();renderer.setAnimationLoop(now=>{if(now-prev<32)return;draw(Math.min((now-prev)*.001,.064));prev=now;});}
