const DIALOGUE=Object.freeze({
 return:'Echo Stone answered you. Good. I kept a little heat in the hearth.',
 complete:'The Echo rune is bound. Keep Stormglass close on the next road.'
});
const asVisit=n=>Number.isSafeInteger(n)&&n>=0?n:0;
// Claim is read from the existing expedition save. Only the live acknowledgment is transient.
export function createEchoReturn(){
 let hasClaim=null,from=null,returns=0,turn=null;
 function observe(claimed,visitSerial){
  if(hasClaim===false&&claimed){from=asVisit(visitSerial);turn=null;}
  if(!claimed){from=null;turn=null;}
  hasClaim=!!claimed;
 }
 function speak(npc,visitSerial){
  if(npc!=='yrsa')return null;
  if(!hasClaim){turn='hint';return null;}
  if(from!==null&&asVisit(visitSerial)>from){
   from=null;returns++;turn='return';
  }else turn='complete';
  return turn;
 }
 return {observe,speak,line:mode=>DIALOGUE[mode]??null,read:()=>({claimed:hasClaim===true,awaitingReturn:from!==null,returns,turn})};
}
