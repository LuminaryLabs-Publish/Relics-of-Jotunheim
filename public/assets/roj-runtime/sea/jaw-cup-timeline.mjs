/** One mouth, three readable beats; no separate waiting state at the peak. */
export const CUP_DIVE_SECONDS=1.45;
export const CUP_DRAIN_SECONDS=2.7;
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
export function jawCupAt(state,elapsed,riseSeconds,coast){
 const fit=Math.max(.1,riseSeconds),t=Math.max(0,Number.isFinite(elapsed)?elapsed:0),radius=coast?86:49,neutralLip=coast?16:11;
 if(state==='rise'){
  const u=clamp((t-CUP_DIVE_SECONDS)/(fit-CUP_DIVE_SECONDS)),rise=ease(u);
  return {stage:'dive-lift',dive:ease(t/CUP_DIVE_SECONDS),rise,swallow:0,water:radius*rise,lip:lerp(coast?-106:-52,radius+(coast?9:11),rise),gape:ease((u-.04)/.72),jawVisible:u>.35,fill:rise};
 }
 if(state==='strike'){
  const d=clamp(t/CUP_DRAIN_SECONDS),s=ease(d);
  return {stage:'swallow',dive:1,rise:1,swallow:s,water:radius*(1-s),lip:lerp(radius+(coast?9:11),neutralLip,ease(t/2.00)),gape:1,jawVisible:true,fill:1-s};
 }
 return {stage:state==='sail'?'swim':state==='end'?'settled':'idle',dive:0,rise:0,swallow:0,water:0,lip:0,gape:0,jawVisible:false,fill:0};
}
