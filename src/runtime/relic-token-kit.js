import * as T from 'three';

export const MENU_RELICS=Object.freeze([
 Object.freeze({id:'wayfinder-seal',label:'Begin expedition',action:'start-expedition',kind:'wayfinder',accent:0xdcb36b}),
 Object.freeze({id:'hearth-lantern',label:'Continue without intro',action:'continue-expedition',kind:'hearth',accent:0xffaa62}),
 Object.freeze({id:'antler-mask',label:'Character Creator',action:'title-character',kind:'mask',accent:0xabc5be}),
 Object.freeze({id:'iron-oath',label:'Training arena',action:'arena-entry',kind:'oath',accent:0x8d9fb4})
]);
const mat=(color,metalness=0,roughness=.64,emissive=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity:emissive?.62:0});
function add(parent,g,m,at=[0,0,0]){
 const mesh=new T.Mesh(g,m);mesh.position.fromArray(at);parent.add(mesh);return mesh;
}
function cross(points,depth=.085,edge=.019,holes=[]){
 const shape=new T.Shape();
 const trace=(path,xy)=>{xy.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();};
 trace(shape,points);
 for(const p of holes){const path=new T.Path();trace(path,p);shape.holes.push(path);}
 const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:edge,bevelSize:edge,bevelSegments:2,curveSegments:8,steps:1});
 g.translate(0,0,-depth*.5);return g;
}
const ringPoints=(x,y,rx,ry,count=40,angle=0)=>Array.from({length:count},(_,i)=>{
 const t=i/count*2*Math.PI,px=rx*Math.cos(t),py=ry*Math.sin(t);
 return [x+px*Math.cos(angle)-py*Math.sin(angle),y+px*Math.sin(angle)+py*Math.cos(angle)];
});
function lip(parent,r,wall,material,z=0){
 return add(parent,cross(ringPoints(0,0,r,r),.048,.011,[ringPoints(0,0,r-wall,r-wall).reverse()]),material,[0,0,z]);
}
function tube(parent,points,r,material){
 const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),false,'centripetal');
 return add(parent,new T.TubeGeometry(curve,Math.max(3,points.length*3),r,8,false),material);
}
function lathe(parent,profile,material,segments=28,turn=false){
 const geo=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments);if(turn)geo.rotateX(Math.PI*.5);
 return add(parent,geo,material);
}
const seal=(p,fx)=>{
 const brass=mat(0x82704e,.71,.38),rim=mat(0xe0b975,.66,.31),recess=mat(0x223638,.42,.56);
 lathe(p,[[0,-.082],[.39,-.082],[.51,-.050],[.59,-.027],[.60,.042],[.55,.079],[.49,.085],[0,.085]],brass,48,true);
 lathe(p,[[0,.081],[.45,.081],[.47,.088],[.46,.105],[0,.105]],recess,48,true);
 lip(p,.548,.052,rim,.095);lip(p,.42,.010,rim,.127);
 const star=Array.from({length:16},(_,i)=>{const a=i*Math.PI/8,r=i%2?.125:i%4?.255:.378;return [r*Math.sin(a),r*Math.cos(a)];});
 add(p,cross(star,.030,.012),rim,[0,0,.147]);
 add(p,cross([[0,.097],[.075,0],[0,-.096],[-.075,0]],.056,.018),mat(fx,.27,.28,0x532a09),[0,0,.197]);
 for(const k of [0,1,2,3,4,5,6,7]){
  const a=k*Math.PI/4,x=Math.sin(a)*.444,y=Math.cos(a)*.444;
  add(p,cross([[0,.021],[.021,0],[0,-.021],[-.021,0]],.02,.006),rim,[x,y,.14]);
 }
};
const lantern=(p,fx)=>{
 const copper=mat(0x8f593c,.62,.41),lipM=mat(0xcf935d,.60,.36);
 lathe(p,[[0,-.57],[.27,-.57],[.35,-.50],[.39,-.432],[.36,-.39],[.28,-.35],[0,-.35]],copper,12);
 lathe(p,[[0,-.37],[.18,-.34],[.276,-.24],[.299,.02],[.25,.24],[.17,.34],[0,.38]],mat(fx,.18,.3,0xe45c1a),9);
 lathe(p,[[0,.28],[.27,.28],[.36,.325],[.39,.385],[.33,.445],[.16,.50],[0,.50]],copper,12);
 for(let i=0;i<6;i++){
  const t=i*Math.PI/3,z=Math.sin(t),x=Math.cos(t);
  tube(p,[[x*.34,-.44,z*.34],[x*.363,-.23,z*.363],[x*.349,.20,z*.349],[x*.335,.386,z*.335]],.039,lipM);
 }
 tube(p,[[-.15,.433,0],[-.139,.560,0],[0,.628,0],[.139,.560,0],[.15,.433,0]],.037,lipM);
};
const mask=(p,fx)=>{
 const bone=mat(0xbbb197,.04,.59),boneLight=mat(0xe5d8b2,.05,.52),oxidized=mat(0x3b6661,.53,.46),back=mat(0x574936,.09,.74);
 const contour=[[-.49,.39],[-.36,.57],[-.20,.61],[0,.54],[.20,.61],[.36,.57],[.49,.39],[.41,.09],[.30,-.24],[.15,-.51],[0,-.62],[-.15,-.51],[-.30,-.24],[-.41,.09]];
 const eyes=[ringPoints(-.217,.197,.15,.065,19,.24).reverse(),ringPoints(.217,.197,.15,.065,19,-.24).reverse()];
 add(p,cross(contour,.135,.060,eyes),bone);
 const attach=add(p,cross([[-.08,.28],[.05,.28],[.13,-.08],[.02,-.235],[-.105,-.125]],.09,.035),boneLight,[0,-.025,.145]);attach.rotation.x=-.12;
 for(const s of [-1,1]){
  tube(p,[[s*.404,.27,.10],[s*.37,.403,.136],[s*.218,.412,.142],[s*.13,.36,.143]],.031,oxidized);
  tube(p,[[s*.35,.04,.114],[s*.275,-.10,.12],[s*.20,-.22,.12]],.019,back);
 }
 add(p,cross([[0,.119],[.058,0],[0,-.093],[-.058,0]],.02,.017),mat(fx,.27,.43),[0,.408,.153]);
};
const oath=(p,fx)=>{
 const steel=mat(0x596d7d,.7,.39),brushed=mat(0xa2adb0,.59,.40),leather=mat(0x584337,.08,.77);
 const clasp=(x,y,z,angle)=>{
  const shaped=add(p,cross(ringPoints(0,0,.29,.435,14),.097,.029,[ringPoints(0,0,.173,.311,14).reverse()]),steel,[x,y,z]);shaped.rotation.z=angle;shaped.rotation.x=.09;
 };
 clasp(-.22,.143,0,-.49);clasp(.22,-.116,.072,-.65);
 add(p,cross([[-.24,.15],[.19,.21],[.238,-.09],[.02,-.30],[-.196,-.185]],.128,.032),leather,[0,0,.187]);
 tube(p,[[-.23,.106,.24],[-.07,.151,.28],[.15,.17,.252]],.019,brushed);
 tube(p,[[-.175,-.11,.262],[-.04,-.13,.285],[.147,-.139,.259]],.020,brushed);
 tube(p,[[0,.095,.30],[-.09,-.02,.305],[.065,-.143,.31]],.028,mat(fx,.59,.30));
};
const factories={wayfinder:seal,hearth:lantern,mask,oath};
export function createMenuRelic(spec){
 const build=factories[spec?.kind];if(!build)throw Error('Unknown menu relic kind');
 const model=new T.Group();model.name=spec.id;build(model,spec.accent);
 const box=new T.Box3().setFromObject(model),off=box.getCenter(new T.Vector3());
 for(const m of model.children)m.position.sub(off);
 model.userData={kit:'roj.menu-relic/1',recipe:{...spec}};
 return model;
}
// One transparent GPU surface; DOM remains responsible for focus, pointer, names, and layout.
export function mountMenuRelicViews(layer){
 const controls=[...layer.querySelectorAll('[data-relic-slot]')];
 const models=controls.map(slot=>{
  const recipe=MENU_RELICS.find(r=>r.id===slot.dataset.relicSlot),relic=createMenuRelic(recipe);
  const scene=new T.Scene();scene.add(relic,new T.HemisphereLight(0xf5ecd5,0x304957,2.15));
  for(const [color,power,x,y,z] of [[0xffe0b0,4.2,-3,4,6],[0x9ac5e2,2.8,4,1,1],[0xe7d7b0,2.35,1,1,-4]]){
   const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
  }
  return {relic,slot,scene};
 });
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.domElement.dataset.menuRelicRenderer='1';renderer.domElement.setAttribute('aria-hidden','true');
 renderer.domElement.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
 renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 layer.prepend(renderer.domElement);
 const camera=new T.PerspectiveCamera(33,1,.05,20);camera.position.set(0,.11,2.62);camera.lookAt(0,0,0);
 let raf=0,last=0,w=0,h=0,invalid=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function draw(now){
  raf=0;if(layer.hidden)return;
  const rect=layer.getBoundingClientRect(),nw=Math.round(rect.width),nh=Math.round(rect.height);
  if(!nw||!nh)return;
  if(now-last>=36||invalid){
   last=now;invalid=false;
   if(w!==nw||h!==nh){w=nw;h=nh;renderer.setSize(w,h,false);}
   renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
   for(const [i,{slot,relic,scene}] of models.entries()){
    const r=slot.getBoundingClientRect(),x=r.left-rect.left,y=rect.bottom-r.bottom;
    if(r.width<=0||r.height<=0)continue;
    const active=slot.parentElement.matches(':hover,:focus-visible');
    const swing=reduced.matches?0:Math.sin(now*.002+i)*.19;
    relic.rotation.set(.10+(active?.08:0),[-.23,.28,-.18,.24][i]+(active?swing:0),i===2?-.10:.035);
    relic.scale.setScalar(active?1.07:1);
    renderer.setViewport(x,y,r.width,r.height);renderer.setScissor(x,y,r.width,r.height);
    camera.aspect=r.width/r.height;camera.updateProjectionMatrix();renderer.render(scene,camera);
   }
   renderer.setScissorTest(false);
  }
  if(!layer.hidden&&!reduced.matches&&models.some(m=>m.slot.parentElement.matches(':hover,:focus-visible')))raf=requestAnimationFrame(draw);
 }
 function refresh(){if(layer.hidden)return;invalid=true;if(!raf)raf=requestAnimationFrame(draw);}
 const observer=new ResizeObserver(refresh);observer.observe(layer);
 for(const {slot} of models)for(const event of ['pointerenter','pointerleave','focus','blur'])slot.parentElement.addEventListener(event,refresh);
 refresh();return {refresh};
}
