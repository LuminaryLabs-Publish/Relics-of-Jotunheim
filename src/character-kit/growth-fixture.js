import {resolveCharacterRecipe} from './recipe.js';
export const growthFixture=()=>{
 const base=resolveCharacterRecipe({proportionModel:'classic-v1',seed:93,lineage:'human',build:'athletic',skin:'brown',hair:'crop',hairColor:'black',eyes:'hazel',outfit:'warden',axes:{height:1.80,jaw:1.03,nose:.96}});
 const balanced=resolveCharacterRecipe({...base,proportionModel:'landmark-growth-v2'});
 return [
 {id:'original',name:'Original V taper',recipe:base},
 {id:'balanced',name:'Balanced frame',recipe:balanced},
 {id:'fuller',name:'Fuller trunk and limbs',recipe:resolveCharacterRecipe({...balanced,axes:{...balanced.axes,trunkFill:1.23,limbFill:1.18}})},
 {id:'longer',name:'Longer trunk, same height',recipe:resolveCharacterRecipe({...balanced,axes:{...balanced.axes,trunkLength:1.15}})}
 ];
};
