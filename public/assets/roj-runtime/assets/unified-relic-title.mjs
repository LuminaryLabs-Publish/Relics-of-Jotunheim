import {THREE as T,makeRelicKit} from './relic-quest-kits.mjs';
import {makeHero,heroRecipe,HERO_PRESETS,HAIR_STYLES,HAIR_COLORS} from './relic-quest-hero.mjs';
const host=document.querySelector('#app');
const screen=document.createElement('section');screen.setAttribute('aria-label','Relic expedition main menu');
screen.innerHTML=`<style>
 .jr-menu{position:fixed;inset:0;z-index:15;color:#f1e2c8;background:#17232d;font:15px/1.45 system-ui}
 .jr-menu [hidden]{display:none!important}.jr-menu canvas{position:absolute;inset:0}
 .jr-panel{position:absolute;inset:0 auto 0 0;width:min(440px,90vw);overflow:auto;padding:clamp(25px,6vw,59px);box-sizing:border-box;background:linear-gradient(90deg,#111923f9 56%,#111923e9)}
 .jr-panel h1{font:50px/1 Georgia,serif;margin:10px 0 14px;color:#ffe4b9}
 .jr-panel small{color:#c5a575;letter-spacing:.17em}
 .jr-panel button,.jr-panel select{font:inherit;min-height:42px;border:1px solid #9b896c;border-radius:3px;color:#f8ead4;background:#24353d;padding:7px 12px;width:100%;text-align:left}
 .jr-panel #jr-begin{background:#ddb884;color:#131c21;font-weight:650;margin-top:10px}
 .jr-panel button{margin-bottom:7px;cursor:pointer}.jr-panel label{display:block;margin:9px 0}
 .jr-panel a{color:#ddc496}
 </style><div class="jr-panel"><small>LUMINARY LABS · NORTHERN SAGA</small><h1>Relics of<br>Jotunheim</h1><p>Take the Shrine Stone in Hearthward. Sail to the World Serpent, recover the Fang, then climb to the Final Relic.</p><button id="jr-create">Character Creator</button><div id="jr-creator" hidden><label>Hero preset <select id="jr-preset"></select></label><label>Hairstyle <select id="jr-hair"></select></label><label>Hair color <select id="jr-color"></select></label><label>Hair length <input id="jr-length" type="range" min=".65" max="1.45" step=".02" value="1"></label><button id="jr-turn">Turn hero</button></div><button id="jr-begin">Begin relic expedition</button><details><summary>Expedition route</summary><ol><li>Hearthward and the Shrine Stone</li><li>East Coast road and Longship Landing</li><li>World Serpent: four chambers, Prism and Fang</li><li>Back to the coast, then the Northern Pass and its summit</li></ol><p><a href="./assets/roj-runtime/northern-map-blockout.webp" target="_blank" rel="noopener">Northern region planning map</a> · <a href="./assets/roj-runtime/northern-map-concept.webp" target="_blank" rel="noopener">Illustrated concept</a></p></details><a href="./">Back to the original menu</a><p id="jr-ready" role="status"></p></div>`;
screen.className='jr-menu';host.append(screen);
const $=id=>screen.querySelector('#jr-'+id);let preset=HERO_PRESETS[0].id,patch={},unit,turn=false,raf,framed=false,last=0;
for(const q of HERO_PRESETS)$('preset').add(new Option(q.name,q.id));
for(const q of HAIR_STYLES)$('hair').add(new Option(q.replaceAll('-',' '),q));
for(const q of Object.keys(HAIR_COLORS))$('color').add(new Option(q,q));
const scene=new T.Scene();scene.background=new T.Color(0x243640);
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
screen.prepend(renderer.domElement);
const camera=new T.PerspectiveCamera(44,1,.03,65);
scene.add(new T.HemisphereLight(0xe2e7ff,0x695344,2.3));
const a=new T.DirectionalLight(0xffdcad,2.85);a.position.set(4,9,-6);scene.add(a);
const b=new T.DirectionalLight(0xa8d4ec,1.3);b.position.set(-6,5,8);scene.add(b);
const floor=new T.Mesh(new T.BoxGeometry(16,.125,16),new T.MeshStandardMaterial({color:0x3c5560,roughness:.86}));
floor.position.y=-.07;scene.add(floor);
const altar=makeRelicKit('final',147,{active:true});altar.position.set(2.3,0,2.9);scene.add(altar);
function sync(){
 const q=heroRecipe(preset,patch).recipe;
 $('preset').value=preset;$('hair').value=q.hair;$('color').value=q.hairColor;$('length').value=q.hairAxes?.length??1;
 unit?.dispose();unit=makeHero(preset,patch,1.47);unit.root.position.x=2.45;scene.add(unit.root);
}
$('create').onclick=()=>{$('creator').hidden=!$('creator').hidden;$('create').textContent=$('creator').hidden?'Character Creator':'Close Character Creator';};
$('preset').onchange=()=>{preset=$('preset').value;patch={};sync();};
$('hair').onchange=()=>{patch.hair=$('hair').value;sync();};
$('color').onchange=()=>{patch.hairColor=$('color').value;sync();};
$('length').onchange=()=>{patch.hairAxes={...heroRecipe(preset,patch).recipe.hairAxes,length:Number($('length').value)};sync();};
$('turn').onclick=()=>turn=!turn;
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
window.addEventListener('resize',resize);
function frame(ms){
 const dt=Math.min(.05,Math.max(.001,(ms-last)/1000));last=ms;
 unit.pose(dt,false);unit.root.rotation.y=(turn?0:Math.PI)+Math.sin(ms*.00038)*.17;
 camera.position.set(1.1,2.70,-7.5);camera.lookAt(1.08,2,0);renderer.render(scene,camera);framed=true;raf=requestAnimationFrame(frame);
}
sync();resize();raf=requestAnimationFrame(frame);
$('begin').onclick=async()=>{
 if(!framed)return;
 $('begin').disabled=true;$('ready').textContent='Opening Hearthward…';
 const url=new URL(location.href);url.searchParams.set('journey','1');url.searchParams.set('expedition','0');url.searchParams.set('hero',preset);
 // Keep prior campaign saves isolated. Recipe rides in the same run's URL only.
 url.searchParams.set('character',JSON.stringify(heroRecipe(preset,patch).recipe));
 history.replaceState(null,'',url);
 cancelAnimationFrame(raf);window.removeEventListener('resize',resize);unit.dispose();renderer.dispose();screen.remove();
 await import('./game-r48-towering-forest.js');
};
