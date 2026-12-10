import fs from 'node:fs';
import assert from 'node:assert/strict';
import {atmospherePasses,atmosphereRecipe} from '../src/r9-atmosphere-kit.js';
import {streamProfile} from '../src/r9-world-stream.js';
const dir='artifacts/r9',get=name=>JSON.parse(fs.readFileSync(dir+'/'+name));
const data=get('world-fields.json'),optics=get('optics.json'),world=get('world-browser.json'),vol=get('volume-browser.json'),reel=get('reel.json');
assert.equal(data.passes.length,10);assert.ok(optics.pass&&world.pass&&vol.pass&&reel.pass);
const streamNotes=['Signed-grid patch footing','Smooth authored-to-generated collar','North gateway and trail markers',
 'Clipped continuous water','Finer terrain sampling and wet/dry bank tones','Independent bridge surface',
 'Twenty-five-patch retention halo with eviction','Seeded trees and brush off the road',
 'Two-build queue and markers for the alternate route','Seam-consistent normals and a sub-grid tread'];
const rows=data.passes.map((row,k)=>({type:'r9KitPass',r9Pass:k+1,foundation:k===0,
 terrain:row.terrain,river:row.river,path:row.path,changedSampleCases:row.measuredChangedCases,
 seedProbes:row.seededFieldWitnesses.length,stream:{decision:streamNotes[k],profile:streamProfile(k+1)},
 lighting:{decision:atmospherePasses[k][0],profile:atmosphereRecipe(0,k+1),opticsFrame:optics.rows[k].sha256}}));
const counts={foundations:5,refinements:45,seedProbes:data.passes.length*data.seededFieldsPerPass};
const final={type:'acceptedSandboxVisualPass',edition:'r9-timberline',baseline:'r8-thicket',
 scope:'ray-marched expedition light; deterministic open-ended terrain, paths, eroded rivers and crossings',
 counts,verified:{authoredClaim:world.exit.collected,keyboardReachedZ:world.exit.position[2],
 residentPeak:world.exit.pop.peak,residentBudget:world.exit.pop.limit,comparisonViews:vol.rows.length},
 evidence:{fields:dir+'/world-fields.json',samplePatchBytes:dir+'/patch-samples.json',optics:dir+'/optics.json',
 volume:dir+'/volume-browser.json',nativeWalk:dir+'/world-browser.json',unit:dir+'/unit-tests.txt',reel:dir+'/reel.json'},
 publication:false};
const next={type:'next',after:'r9-timberline',goal:'Follow the generated road back across the first river and into the authored forest without reset, then test another seed and a second river at ordinary graphics settings. Evaluate stop signs, cohesion and traversal before adding objectives to the wilds.'};
const spine='factory-roJ/expedition-spine.jsonl';
const old=fs.readFileSync(spine,'utf8').trim().split('\n').filter(l=>{
 const v=JSON.parse(l);return v.type!=='r9KitPass'&&v.type!=='next'&&v.edition!=='r9-timberline'||v.type==='activePlan'||
  (v.type==='next'&&v.after!=='r9-timberline');
});
fs.writeFileSync(spine,[...old,...[...rows,final,next].map(row=>JSON.stringify(row))].join('\n')+'\n');
fs.writeFileSync(dir+'/pass-ledger.json',JSON.stringify({counts,passes:rows,checkpoint:final,next},null,2));
console.log(counts);
