import * as T from 'three';
import {surfaceMaterial} from './expedition-surface.js';
import {makeR7Rock} from './r7-rock-kit.js';
import {makeR7Totem,makeR7TotemMaterial} from './r7-totem-kit.js';
import {makeR7Mountain} from './r7-mountain-kit.js';
import {applyR11Landmark,r11LandmarkRecipe} from './r11-landmark-kit.js';
const base=import.meta.env.BASE_URL+'expedition/r7-placements.json';
export async function expeditionPatch(id){
 const res=await fetch(base);
 if(!res.ok)throw Error('R7 placement manifest unavailable');
 const {regions}=await res.json();
 if(!regions[id])throw Error('R7 region placement unavailable');
 return regions[id];
}
export function mountR7Landmarks(root,rows,region,{pass=5}={}){
 const stone=surfaceMaterial({kind:'rock',color:region.colors[1],vertexColors:true});
 const marker=makeR7TotemMaterial();
 const distant=new T.MeshStandardMaterial({color:'#afb5bd',roughness:.92,vertexColors:true,metalness:0});
 for(const place of [...rows.rock,...rows.totem]){
  const isRock=place.kind==='rock',lod=new T.LOD();lod.name='R7 '+place.id;
  lod.position.set(place.x,place.y,place.z);lod.rotation.y=place.angle;lod.scale.setScalar(place.scale);
  const recipe=r11LandmarkRecipe(isRock?'rock':'totem',place,region,pass);
  lod.userData.r11={seed:recipe.seed,pass:recipe.pass,formation:recipe.formation};
  for(const l of [0,1]){
   const g=applyR11Landmark(isRock?makeR7Rock(place.variant,l):makeR7Totem(place.variant,{lod:l}),recipe);
   const m=new T.Mesh(g,isRock?stone:marker);m.castShadow=!l;m.receiveShadow=true;
   lod.addLevel(m,l?30:0,l?.12:0);
  }
  root.add(lod);
 }
 for(const p of rows.mountain){
  const recipe=r11LandmarkRecipe('mountain',p,region,pass);
  const controls=recipe.pass>=4?{erosion:recipe.erosion,layers:recipe.layers,snow:recipe.snow}:undefined;
  const g=applyR11Landmark(makeR7Mountain(p.variant,{lod:1,controls}),recipe);
  const m=new T.Mesh(g,distant);m.name='R7 skyline '+p.variant;m.userData.r11={seed:recipe.seed,pass:recipe.pass,formation:recipe.formation};
  m.position.set(p.x,p.y,p.z);m.rotation.y=p.angle;m.scale.set(p.sx,p.sy,p.sz);root.add(m);
 }
 return {rock:rows.rock.length,totem:rows.totem.length,mountain:rows.mountain.length,spruce:rows.spruce.length};
}
