import {describeAge} from './life-stage.js';
// Appearance only: contact, attack timing and top speed still belong to gameplay.
export function createMotionProfile(age,seed,height){
 const life=describeAge(age),a=life.aging,y=Math.max(0,1-(age-20)/8),strideRatio=Math.min(1.35,Math.max(.72,height/1.80));
 const style=(((Math.imul(seed^0x41b92c7d,2654435761)>>>12)%1001)/1000-.5)*2;
 return Object.freeze({id:'adult-motion-v1',age,seed,cycle:(1-.15*a)*strideRatio*(1+style*.025),
  lift:(1-.25*a+.047*y)*strideRatio,swing:1-.29*a+.065*y,twist:1-.27*a,
  lean:-.065*a,breath:.0038+style*.0006,style});
}
export const MOTION_ACTIONS=Object.freeze([
 ['Idle','idle',0,2.6],['Walk','walk',2.4,1],['Run','run',3.8,1],['Sprint','sprint',5.7,.667],
 ['Guard','block',0,1.6],['Strike','light_attack',0,1.2],['Dodge','dodge',0,.65],['Jump','jump',0,.65],['Land','land',0,.65]
]);
export function previewAttack(t){
 const beat=(t%1.2)/1.2;
 return {phase:beat<.49?'windup':beat<.70?'active':'recovery',progress:beat<.49?beat/.49:beat<.70?(beat-.49)/.21:(beat-.70)/.30};
}
