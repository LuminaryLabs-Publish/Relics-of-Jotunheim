import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {enemyCatalog,enemyRecipeCount,enemyKitGenerators} from '../src/r13-enemy-catalog.js';
const from='artifacts/r12/latest-expedition-spine.jsonl';
const out='factory-roJ/expedition-spine.jsonl';
const prior=fs.existsSync(from)?fs.readFileSync(from,'utf8'):fs.readFileSync(out,'utf8').split('\n').filter(line=>!line.includes('"r13-hunts-and-horizons"')).join('\n');
const audit=(file)=>fs.existsSync(file)?{path:file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')}:null;
const auditOk=(file)=>{const e=audit(file);if(!e)return null;const payload=JSON.parse(fs.readFileSync(file));return payload.pass===false?null:e;};
const shots=fs.existsSync('artifacts/r13-reel')?fs.readdirSync('artifacts/r13-reel').filter(f=>/^cut-\d+\.json$/.test(f)).map(f=>JSON.parse(fs.readFileSync(path.join('artifacts/r13-reel',f)))):[];
const edition='r13-hunts-and-horizons';
const generated={
 type:'wholeGamePass',edition,after:'r12-clear-paths-steadier-motion',goal:'Smooth moving silhouettes without softening the UI; broaden expedition play without breaking the original runes, crossings, or arena.',
 implementation:[
  {domain:'rendering',targets:['post-process AA','water shimmer','fog depth/upsample'],receipt:auditOk('artifacts/r13-render/entry-browser.json'),focused:'Smooth geometry silhouettes, preserve canvas tone and sharp DOM UI; suppress distant water/fog bleeding.'},
  {domain:'world/traversal',targets:['region route generator','terrain/support probe','interaction placement','Road Home','trail signs'],receipt:auditOk('artifacts/r13-world/browser-entry-actions.json'),focused:'Give every region a distinct survey with explicit shelter, hold, steady or tap and return to camp; keep original rune approach zones and passable fixtures.'},
  {domain:'environment/runtime performance',targets:['authored forest foliage batching','three existing foliage LODs'],test:'tests/r13-foliage.test.mjs',focused:'Keep existing transforms and copies, preserve GPU slots and write only dirty ranges; 21,109 to 5,826 instance updates on eight matching poses (CPU writes, not FPS).'},
  {domain:'encounters/player',targets:['regional rivals','ground-aware approach','fixed clock and hurt/block/dodge','relic echo interrupt','trophy and progression','restart'],receipt:auditOk('artifacts/r13-hunt/browser.json'),focused:'Offer an opt-in trial in every camp so expeditions can still be explored freely.'},
  {domain:'enemy authoring',catalog:'factory-roJ/r13-enemy-catalog.json',targets:Object.keys(enemyKitGenerators),profiles:enemyCatalog.length,recipes:enemyRecipeCount,operators:Object.keys(enemyKitGenerators).length,receipt:auditOk('artifacts/r13-foundry/render-receipt.json'),alternateReceipt:auditOk('artifacts/r13-model/native-foundry.json'),focused:'Build and resolve individual body, kit, layered garment, movement, tactical cue and regional encounter data.'},
  {domain:'presentation',targets:['Foundry','title-free native game camera and model reel'],capturedNativeFrames:shots.reduce((n,f)=>n+f.uniqueNativeFrames,0),cuts:shots.length,focused:'Review front, profile, rear and telegraph views without using mockups.'}
 ],
 commercialStatus:'sandbox only; no main update or hardware FPS certification'
};
const auditRows=[
 ['Noise / terrain / river / field','Inherited patch math; new survey chooses safe stations using existing deterministic geometry, center lines and dry terrain.'],
 ['Path / world stream / stream policy','Road Home extends authored navigation using live lazy crossing records; no patch size/residency rework.'],
 ['Ground / grass / placement','New survey uses prop footprints and existing slope; existing grass and contact remain unchanged.'],
 ['Thicket placement / mesh / foliage','Unchanged tree positions and LOD geometry; sticky instance slots and incremental ranges reduce update churn.'],
 ['Hero spruce / wood / PBR / rock / totem / mountain / landmark variants','Preserved exact R12 factories and meshes; review in the connected game and existing regression suite.'],
 ['Sky / lighting / water / quality','ACES/sRGB matching in FXAA path; distant glint/roughness and volume edge filtering authored.'],
 ['Player / animation / combat / runes / restart','Nine tactical modes, five contact patterns, fixed-step trials, block/dodge/echo and persistent trophies; original arena and imported clips retained.'],
 ['Enemy models / wardrobe / rig / behaviors','Shared 7 generator channels, 378 individual recipe addresses, 54 built model identities across six regions.']
];
const next={type:'next',edition,goal:'Tune how each rival actually plays in context, extend trials beyond camp without blocking traversal, and profile moving frame time on the target device before adding heavier graphics.',open:['Target GPU timing and control feel','Model art remains stylized procedural','New profiles have shared behavior algorithms; need sustained difficulty and encounter variety playtests']};
const data=prior.trimEnd()+'\n'+[generated,{type:'kitFocusAudit',edition,rows:auditRows},next].map(o=>JSON.stringify(o)).join('\n')+'\n';
fs.writeFileSync(out,data);fs.mkdirSync('artifacts/r13',{recursive:true});fs.writeFileSync('artifacts/r13/latest-expedition-spine.jsonl',data);
