// Reuse the last real shadow map between costly updates. The player, light,
// caster geometry, map resolution, and simulation retain their old settings.
export const SHADOW_BUDGET=Object.freeze({nearCombatRadius:112,farRadius:146,moveM:.84,urgentJumpM:8,nearIdleMs:128,nearMoveMs:74,farMs:270});
export function createExpeditionShadowBudget(shadow,{enabled=true}={}){
 if(!shadow?.enabled||!enabled)return null;
 const config=SHADOW_BUDGET;
 let frame=0,since=0,stamp=-Infinity,at=null,refreshes=0,reuses=0,reason='init',forced=true;
 shadow.autoUpdate=false;
 function prepare({x=0,z=0,now=0,moving=false,urgent=false,focus=false}={}){
  ++frame;++since;
  const safeTime=Number.isFinite(now)?now:0;
  const age=safeTime-stamp;
  const delta=at?Math.hypot(x-at.x,z-at.z):Infinity,dist=Math.hypot(x,z);
  const far=dist>=config.farRadius;
  const priority=urgent||focus;
  const requested=shadow.needsUpdate===true;
  if(forced||requested||!at||age<0||delta>config.urgentJumpM)reason=forced?'invalidated':requested?'requested':'pose jump';
  else if(priority)reason='immediate activity';
  else if(!far&&(delta>=config.moveM || since>=2&&(moving&&age>=config.nearMoveMs||age>=config.nearIdleMs)))reason=moving?'moving':'settled';
  else if(far&&since>=5&&age>=config.farMs)reason='distant upkeep';
  else {++reuses;reason='cached';return false;}
  shadow.needsUpdate=true;
  forced=false;stamp=safeTime;since=0;at={x,z};++refreshes;
  return true;
 }
 return {prepare,invalidate(){forced=true;},stats:()=>({frames:frame,refreshes,reuses,reason,resolutionUnchanged:true,enabled:shadow.enabled})};
}
