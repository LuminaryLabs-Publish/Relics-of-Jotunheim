import {writeFile} from 'node:fs/promises';
import {enemyCatalog} from '../src/r13-enemy-catalog.js';
import {R16_ENV_FAMILIES,R16_ENV_ADAPTERS} from '../src/r16-environment-variants.js';
const entries=[
 {id:'playable-fighter',modelClass:'player',kind:'humanoid',build:'createArticulatedFighter({seed})',mesh:'continuous skinned surface; fitted separate eyes',finish:'vertex-color dielectric PBR shader; not a new texture bake',proof:'100 actual builds; proportional 22-joint bind and IK'},
 ...enemyCatalog.map(r=>({id:r.id,modelClass:'rival',kind:r.body.stance,build:r.id==='brine-crawler'?'buildBrineGlb(bytes,seed) / browser bound skin':'createR13EnemyModel(recipe,{variantSeed:seed})',mesh:r.id==='brine-crawler'?'one continuous skin with separate eye/claw tissues':'fitted modular pieces; not welded as a new skin',finish:r.id==='brine-crawler'?'baked base, normal, AO, roughness; dielectric':'existing MeshStandardMaterial with seeded finish; no new map bake',proof:'100 actual builds'})),
 ...R16_ENV_FAMILIES.map(id=>({id,modelClass:'world',kind:'environment or prop',build:R16_ENV_ADAPTERS[id],mesh:'factory geometry or fitted assembly',finish:'standard materials, vary through source adapters; not all texture-baked',proof:'100 actual builds'}))
];
await writeFile('factory-roJ/r16-model-index.json',JSON.stringify({revision:'R16',seedContract:'Integer 0–4294967295. Character seed 0 keeps the exact original. The environment review shelf previews seeds independently; seeded game only varies the explicitly integrated models and preserves placements.',entries,batchTotals:{player:100,rivals:5400,environment:3100,all:8600}},null,2)+'\n');
console.log(entries.length+' generator-backed model entries');
