// Deterministic tools-side export for design review and JSON diffing.
// Runtime consumes the source module, not this redundant snapshot.
import fs from 'node:fs';
import {
 enemyCatalog, enemyRegions, tacticModes, enemyKitGenerators, enemySemanticTree, runEnemyKit
} from '../src/r13-enemy-catalog.js';
const output=new URL('./r13-enemy-catalog.json',import.meta.url);
const receipts=enemyCatalog.flatMap(p=>Object.values(p.kitIds).map(id=>runEnemyKit(id,131313)));
const model={
 version:'R13',
 purpose:'Enemy factory selection, semantic review, and reproducible seed reads.',
 reviewSeed:131313,
 units:{distance:'meters',duration:'seconds',speed:'meters/second',damage:'points',health:'points',guard:'0..1',strafe:'0..1',retreat:'0..1'},
 counts:{archetypes:enemyCatalog.length,generators:Object.keys(enemyKitGenerators).length,recipes:receipts.length},
 regions:enemyRegions,tacticModes,profiles:enemyCatalog,semanticTree:enemySemanticTree,recipeReceipts:receipts
};
const source=JSON.stringify(model,null,2)+'\n';
if(process.argv.includes('--check')){
 if(fs.readFileSync(output,'utf8')!==source)throw Error('Enemy catalog snapshot drift. Run node factory-roJ/r13-enemy-catalog.mjs');
}else fs.writeFileSync(output,source);
console.log(JSON.stringify(model.counts));
