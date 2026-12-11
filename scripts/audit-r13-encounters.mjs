import assert from 'node:assert/strict';
import fs from 'node:fs';
import {enemyCatalog,resolveEnemyRecipe,runEnemyKit} from '../src/r13-enemy-catalog.js';
import {startEncounter,stepEncounter,attackKind} from '../src/gameplay/r13-encounter-rules.js';
const states=new Set();
const rows=enemyCatalog.map(p=>{
 const t=p.tactics,distance=Math.min(t.maxRange*.94,Math.max(.85,t.preferredRange)),player={x:0,z:0,facingX:0,facingZ:-1};
 const make=()=>startEncounter(p,{x:0,z:-distance},{x:0,z:0});
 const s=make(),trace=new Set();
 for(let i=0;i<360&&s.playerHP===100;i++){
  stepEncounter(s,player,1/60);trace.add(s.phase);
 }
 assert(s.playerHP<100,p.id+' must reach a damaging state once in range');
 const evasion=make();
 for(let i=0;i<360;i++)stepEncounter(evasion,{...player,dodging:true},1/60);
 assert.equal(evasion.playerHP,100,p.id+' evasion');assert(evasion.dodged>0);
 const kill=make();kill.z=-1;
 for(let i=0;i<15&&kill.result==='active';i++)stepEncounter(kill,{...player,strike:true},1/60);
 assert.equal(kill.result,'victory',p.id+' can be defeated');
 const a=resolveEnemyRecipe(p.id,90121),b=resolveEnemyRecipe(p.id,90122);
 assert.notDeepEqual(a.body,b.body,p.id+' procedural anatomy variation');
 const generated=Object.values(p.kitIds).map(k=>runEnemyKit(k,90121));
 states.add(t.mode);
 return {id:p.id,region:p.region,mode:t.mode,attack:attackKind(t.mode),phases:[...trace],firstDamage:100-s.playerHP,evades:evasion.dodged,killStrikes:kill.landed,recipeCount:generated.length};
});
assert.equal(states.size,9);
fs.mkdirSync('artifacts/r13-hunt',{recursive:true});
fs.writeFileSync('artifacts/r13-hunt/fixed-step-matrix.json',JSON.stringify({pass:true,scope:'actual rule engine across every configured rival; deterministic fixture; not 54 separate player runs',profiles:rows},null,2));
console.log(rows.length+' actual fixed-step archetypes, '+states.size+' behavior modes.');
