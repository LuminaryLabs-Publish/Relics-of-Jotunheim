import {createAnatomicalSurface} from '../animation/anatomical-surface.js';
import {createCharacterSurface,createFoundryCharacter} from '../character-kit/index.js';
export function createResidentFactory({spacing=.027}={}){
 const base=createAnatomicalSurface({spacing});
 return (npc,i)=>{
  const surface=createCharacterSurface({age:npc.age,seed:npc.seed,outfit:npc.outfit,build:['straight','broad','compact','lean'][i],
   hair:['braid','crop','topknot','close-curls'][i],skin:['deep','copper','beige','olive'][i]}, {baseOverride:base,hairSurface:'procedural'});
  return createFoundryCharacter(surface.recipe,{sourceOverride:surface,hairLod:'crowd'});
 };
}
