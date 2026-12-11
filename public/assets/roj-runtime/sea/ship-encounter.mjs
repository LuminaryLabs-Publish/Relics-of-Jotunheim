import {smooth} from './pool-attack.mjs';
export const COAST_SCALE=8;
export const SHIP_SCALE=COAST_SCALE/3;
export const BOWL_OVERSIZE=1.11;
export const SHIP_RISE_SECONDS=6.45;
export const SHIP_GAUGE=Object.freeze({width:100*SHIP_SCALE,height:85*SHIP_SCALE});
export const SHIP_LIP=34;
export const SHIP_AXES=Object.freeze({halfX:50*SHIP_SCALE*BOWL_OVERSIZE,halfZ:42.5*SHIP_SCALE*BOWL_OVERSIZE});
export function shipPoolAt(state,phase){
 if(state==='rise'){
  const p=smooth(phase/SHIP_RISE_SECONDS);
  return {mode:'bowl',lift:49*p,height:49*p,strength:1,drain:0,radius:Math.max(SHIP_AXES.halfX,SHIP_AXES.halfZ),
   ...SHIP_AXES,lipY:-22,visible:0};
 }
 const d=smooth((phase-.78)/2.85),lip=smooth((phase-.82)/1.76);
 return {mode:'bowl',lift:49*(1-d),height:49*(1-d),strength:1,drain:d,radius:Math.max(SHIP_AXES.halfX,SHIP_AXES.halfZ),
  ...SHIP_AXES,lipY:-22+33*lip,visible:smooth((phase-.62)/1.36)};
}
