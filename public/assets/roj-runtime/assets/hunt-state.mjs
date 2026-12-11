// A thin trip record; combat, phase timing, enemies and trophies stay engine-owned.
export const KEY='roj-r30-hearthward-first-hunt';
export function firstHunt(enabled,storage,{trophyOwned=false}={}){
 let phase='idle';
 if(enabled&&trophyOwned)try{const v=storage?.getItem(KEY);if(v==='secured'||v==='complete')phase=v;}catch{}
 function save(s){phase=s;try{storage?.setItem(KEY,s);}catch{}}
 return {
  get phase(){return phase;},
  accept(){if(!enabled||phase!=='idle')return false;phase='trail';return true;},
  engage(){if(phase==='trail')phase='duel';},
  abandon(){if(phase==='trail'||phase==='duel')phase='idle';},
  claim(){if(phase==='duel')save('secured');},
  returnAt(distance){if(phase==='secured'&&Number.isFinite(distance)&&distance<3.2){save('complete');return true;}return false;}
 };
}
