import {THREE as T} from './relic-quest-kits.mjs';
import {createFoundryCharacter,resolveCharacterRecipe,previewAttack,HAIR_STYLES,HAIR_COLORS} from './relic-hero-authoring.mjs';
export {HAIR_STYLES,HAIR_COLORS};
const given=['Aren','Brynja','Edda','Freydis','Gunnar','Hilda','Ivar','Kari','Liv','Soren'];
const titles=['Dawnwatch','Ashguard','Stormward','Froststride','Ironveil'];
const lineages=['human','elf','dwarf','orc','draugr','human','halfling','human'];
const builds=['athletic','lean','straight','broad','soft','full','compact'];
const skins=['deep','frost','porcelain','ebony','ashen','brown','fair','copper','olive','slate','beige','moss'];
const eyes=['hazel','grey','brown','green','blue','amber','dark'];
const colors=Object.keys(HAIR_COLORS);
const styles=['crop','braid','waves','topknot','close-curls','shorn','bald'];
export const HERO_PRESETS=Object.freeze(Array.from({length:50},(_,i)=>{
 const family=Math.floor(i/given.length),id='hearth-'+String(i+1).padStart(2,'0');
 return Object.freeze({id,name:given[i%10]+' '+titles[family],recipe:resolveCharacterRecipe({
  seed:(93+i*773)>>>0,age:i?20+(i*13)%45:20,lineage:lineages[(i+family*3)%lineages.length],
  build:builds[(i+family)%builds.length],skin:skins[(i*5+6+family)%skins.length],eyes:eyes[(i*3)%eyes.length],
  hair:styles[(i+family*2)%styles.length],hairColor:colors[(i*3+family+1)%colors.length],
  outfit:['warden','hearth','scout','forge'][(i+family)%4]
 })});
}));
export const heroRecipe=(id,patch={})=>{
 const p=HERO_PRESETS.find(v=>v.id===id)??HERO_PRESETS[0];
 return {id:p.id,name:p.name,recipe:resolveCharacterRecipe({...p.recipe,...patch})};
};
export function makeHero(id,patch,townHeight=1.39){
 const picked=heroRecipe(id,patch);
 const unit=createFoundryCharacter(picked.recipe,{hairMode:'procedural',hairLod:'hero'});
 unit.reset();
 const specimen=unit.scene, root=new T.Group();root.name='Playable hero · '+picked.name;
 specimen.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(specimen,true);
 const base=box.max.y-box.min.y, target=townHeight*1.5;
 if(!Number.isFinite(base)||base<=.1)throw Error('Hero stature could not be measured.');
 const s=target/base;specimen.scale.setScalar(s);specimen.position.y=-box.min.y*s;
 specimen.rotation.y=Math.PI;root.add(specimen);
 root.updateMatrixWorld(true);
 const turn=specimen.rotation.y;
 function pose(dt,walk=false,strike=-1){
  unit.update({dt,state:{x:0,y:0,z:0,vx:0,vz:walk?-2.4:0,heading:0,grounded:true},action:strike>=0&&strike<.37?'light_attack':walk?'walk':'idle',attack:strike>=0&&strike<.37?previewAttack(strike):undefined});
  specimen.rotation.y=turn;
 }
 root.userData={isHero:true,identity:picked.id,hair:picked.recipe.hair,hairColor:picked.recipe.hairColor,height:target,townHeight,heightVerified:new T.Box3().setFromObject(root,true).getSize(new T.Vector3()).y};
 return {root,pose,dispose(){unit.dispose();root.removeFromParent();},...picked};
}
