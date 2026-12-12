import { makeMidRoadRest } from './mid-road-rest-r67.mjs';
import {coastRouteZ} from './ridge-coast-r52.mjs';
import {ATLAS} from './east-coast-road-atlas-r53.mjs';
const {x0,step,zs,end}=ATLAS;
const xmax=2011;
const ease=(x)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export const EAST_COAST=Object.freeze({trailStartX:x0,joinX:end,endX:xmax,footwayHalfWidth:1.58});
export function eastTrailZ(x){
 if(x>=end){const t=ease((x-end)/31);return zs.at(-1)+(coastRouteZ(x)-zs.at(-1))*t;}
 const q=Math.max(0,(x-x0)/step),i=Math.min(zs.length-2,Math.floor(q)),t=Math.min(1,q-i);
 return zs[i]+(zs[i+1]-zs[i])*t;
}
export function eastTrailSample(x,z){
 if(x<x0-.35||x>xmax+2.5||Math.abs(z-28)>105)return null;
 const center=eastTrailZ(x),d=Math.abs(z-center);
 if(d>4.0)return null;
 const width=EAST_COAST.footwayHalfWidth+.16*Math.cos(x*.075);
 const fade=ease((x-x0+.35)/1.35)*(1-ease((x-xmax+2.4)/4.9));
 const tone=.82+.18*Math.cos(x*.614+z*.91)*Math.cos(z*.73-x*.15);
 return {center,d,width,alpha:fade*(1-ease((d-width*.74)/(width*.80))),tone};
}
export function joinEastTrail(native,region,enabled){
 if(!enabled||region!=='hymirs-hall')return native;
 return function at(x,z){
  const b=native(x,z),t=eastTrailSample(x,z);
  if(!t||t.alpha<.04||b.wet&&!b.bridge)return b;
  return {...b,r53Trail:t.alpha,r53Tint:t.tone,pathDistance:Math.min(b.pathDistance??Infinity,t.d),
   pathWidth:t.d<(b.pathDistance??Infinity)?t.width:b.pathWidth};
 };
}
export function shadeEastTrail(color,s,{Color}){
 if(!s.r53Trail)return color;
 const t=s.r53Tint??1;return color.lerp(new Color().setRGB(.234*t,.168*t,.093*t),s.r53Trail*.79);
}
export function authoredEastJoin(at,{Geometry,Attribute,Material,Mesh},edge){
 const end=Math.min(96.9,edge+.65),n=Math.ceil((end-x0)*3),v=[],c=[],idx=[];
 for(let i=0;i<=n;i++){
  const x=x0+(end-x0)*i/n,z=eastTrailZ(x),w=EAST_COAST.footwayHalfWidth*mix(.79,1,ease((x-x0)/8));
  for(let j=0;j<=6;j++){
   const u=j/3-1,d=z+u*w,h=at(x,d).height;
   v.push(x,h+.055,d);
   const t=.84+.12*Math.cos(x*.37+u*3.2)-Math.abs(u)*.21;
   c.push(.235*t,.172*t,.105*t,(1-ease((Math.abs(u)-.66)/.34))*ease((x-x0)/2)*ease((end-x)/1.8));
   if(i&&j){const k=i*7+j;idx.push(k-8,k-7,k-1,k-7,k,k-1);}
  }
 }
 const geo=new Geometry().setAttribute('position',new Attribute(v,3)).setAttribute('color',new Attribute(c,4));geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new Material({vertexColors:true,transparent:true,depthWrite:false,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const mesh=new Mesh(geo,mat);mesh.name='R53 Hearthward eastern road joint';mesh.receiveShadow=true;mesh.userData.r9OwnGeometry=true;
 return mesh;
}
const mix=(a,b,t)=>a+(b-a)*t;
export function makeEastSigns(at,T,obstacles=[]){
 const {Group,Mesh,Box,Plane,Standard,Basic,CanvasTexture}=T, root=new Group();
 root.name='R53 coast route signs';
 const oldOak=new Standard({color:'#4e3727',roughness:.94}),trim=new Standard({color:'#8a643b',roughness:.94});
 const panels=new Map();
 function face(text,mark){
  const key=text+mark;if(panels.has(key))return panels.get(key);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,160);
  g.addColorStop(0,'#57412b');g.addColorStop(.49,'#6a4c2d');g.addColorStop(1,'#4b3224');
  ctx.fillStyle=g;ctx.fillRect(0,0,512,160);
  ctx.strokeStyle='#baa67a';ctx.lineWidth=4;ctx.strokeRect(14,15,484,130);
  ctx.fillStyle='#f1e4b6';ctx.font='bold 47px Georgia';ctx.textAlign='center';ctx.fillText(text,256,84);
  ctx.font='25px Georgia';ctx.fillText(mark,256,123);
  const tex=new CanvasTexture(canvas);tex.colorSpace='srgb';tex.anisotropy=4;
  const m=new Basic({map:tex,color:'#e9d5a9'});panels.set(key,m);return m;
 }
 const plank=new Box(2.24,.72,.16),post=new Box(.16,2.18,.18),pg=new Plane(2.12,.64),capGeo=new Box(2.31,.075,.20);
 const waypoints=[x0+8,111,306,528,754,973,1194,1417,1628,1844,1983];
 function fit(origin){
  const off=origin<50?[-3.05,3.12,-4.3,4.3]:[3.12,-3.05,4.3,-4.3];
  // Preserve verified placements; only resurvey the existing corridor if a site failed.
  const local=[0,2.5,-2.5,5,-5,7.5,-7.5];
  const offsets=origin>=115?local.concat([10,-10,12.5,-12.5,15,-15,18,-18,21,-21,24,-24,28,-28,32,-32,36,-36]):local;
  for(const dx of offsets)for(const dz of off){
   const x=origin+dx,z=eastTrailZ(x)+dz,y=at(x,z).height;
   if(!Number.isFinite(y)||at(x,z).wet||Math.abs(at(x,z+.7).height-at(x,z-.7).height)>.62)continue;
   const fallback=Math.abs(dx)>7.5;
   if((x<115||fallback)&&obstacles.some(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Math.hypot(o.x-x,o.z-z)<(o.r??0)+1.32))continue;
   if(fallback){
    // Both posts and the narrow footprint must stand on dry, stable shoulders.
    const ground=[[-.22,-.78],[-.22,.78],[.22,-.78],[.22,.78]].map(([u,v])=>at(x+u,z+v));
    if(ground.some(g=>!Number.isFinite(g.height)||g.wet||g.bridge||Math.abs(g.height-y)>.38))continue;
   }
   return {x,z,y,clear: x>=115?null:Math.min(Infinity,...obstacles.map(o=>Math.hypot(o.x-x,o.z-z)-(o.r??0)))};
  }
  return null;
 }
 const placement=[];
 for(const origin of waypoints){
  const f=fit(origin);if(!f)continue;
  const {x,z,y,clear}=f;placement.push({x,z,y,clear});

  const group=new Group();group.position.set(x,y,z);group.rotation.y=-Math.PI*.5;
  const u=new Mesh(post,oldOak);u.position.set(-.70,1.055,0);group.add(u);
  const v=new Mesh(post,oldOak);v.position.set(.70,1.055,0);group.add(v);
  const m=new Mesh(plank,oldOak);m.position.y=1.68;m.receiveShadow=true;group.add(m);
  const cap=new Mesh(capGeo,trim);cap.position.y=2.06;group.add(cap);
  const left=(xmax-x)/1000,mark=left>.1?left.toFixed(1)+' KM':'SHORE';
  // Only the last, existing waypost names the physical handoff.
  const a=new Mesh(pg,origin===1983?face('LONGSHIP LANDING','PIER  AHEAD'):face('EAST COAST',mark+'  AHEAD'));a.position.set(0,1.68,.102);group.add(a);
  // Front/back faces clear the 0.09 m post edge instead of cutting through the letters.
  const back=new Mesh(pg,face('HEARTHWARD',(x/1000).toFixed(1)+' KM  AHEAD'));back.position.set(0,1.68,-.102);back.rotation.y=Math.PI;group.add(back);
  root.add(group);
 }
 // The region is constructed once per page. Provide ownership even when called
 // by the streamer teardown, and share geometry and materials across wayposts.
 const rest=makeMidRoadRest(at,eastTrailZ,obstacles,placement);
 if(rest)root.add(rest);
 root.userData.midRoadRest=rest?.userData.rest??null;
 root.userData.ee53Placement=placement;
 root.dispose=()=>{rest?.dispose();for(const g of [plank,post,pg,capGeo])g.dispose();for(const m of [oldOak,trim,...panels.values()]){m.map?.dispose();m.dispose();}};
 return root;
}
