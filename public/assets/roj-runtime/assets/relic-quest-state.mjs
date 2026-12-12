export function seeded(seed){
 let n=(Number(seed)>>>0);
 return ()=>{n=(n+0x6D2B79F5)>>>0;let z=Math.imul(n^(n>>>15),1|n);z^=z+Math.imul(z^(z>>>7),61|z);return ((z^(z>>>14))>>>0)/4294967296};
}
export const relicIds=Object.freeze(['shrine','stone','fang','prism','final']);
const points={shrine:[0,0],fang:[12,-22],prism:[-9,-8],beam:[3,-7],rubble:[-3,-6],final:[-11,-23]};
export function layout(seed){
 const r=seeded(seed);const mirror=r()<.5?-1:1;
 return Object.fromEntries(Object.entries(points).map(([id,[x,z]])=>[id,{x:x*mirror+(x===0?0:r()-.5),z:z+(id==='shrine'?0:r()-.5)}]));
}
export const FRAMES_PER_SECOND=60;
export function newQuest(seed=147){return {seed,stone:false,fang:false,imbued:false,prism:false,won:false,alert:false,alarm:0,moved:{beam:false,rubble:false},elapsed:0};}
export const power=q=>!q.stone?0:q.prism?2:1;
export function act(q,id){
 if(q.won)return 'You already escaped.';
 switch(id){
 case 'shrine':
  if(q.stone)return 'The shrine is empty.';
  q.stone=true;q.alert=true;return 'You took the Shrine Stone. The wardens are coming.';
 case 'fang':
  if(q.fang)return 'You already have the Fang.';
  q.fang=true;return 'World Serpent Fang claimed. Press R to imbue it with your divinity.';
 case 'imbue':
  if(!q.fang)return 'You need a World Serpent Fang.';
  if(q.imbued)return 'Your Fang is already imbued.';
  q.imbued=true;return 'The Fang holds your divine power.';
 case 'prism':
  if(q.prism)return 'The Prism is already yours.';
  q.prism=true;return q.stone?'The Prism amplifies the Stone. Try lifting the beam.':'Prism claimed. Its crystals amplify the Shrine Stone, not the Fang.';
 case 'rubble':
 case 'beam':
  if(q.moved[id])return 'The route is clear.';
  if(power(q)<(id==='beam'?2:1))return id==='beam'?'The beam is too heavy. The Prism could amplify the Stone.':'The Shrine Stone could move this rubble.';
  q.moved[id]=true;return id==='beam'?'The amplified Stone lifts the beam.':'The Stone pulls the rubble aside.';
 case 'final':
  if(!q.stone||!q.imbued)return 'The Final Relic requires both the Shrine Stone and an imbued Fang.';
  q.won=true;return 'Final Relic awakened. You escaped the Frost Giants.';
 default:return '';
 }
}
