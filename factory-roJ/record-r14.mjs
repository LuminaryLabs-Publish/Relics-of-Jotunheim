import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out='factory-roJ/expedition-spine.jsonl',base='artifacts/r14/r13-parent-spine.jsonl',edition='r14-the-long-road';
const source=fs.existsSync(base)?fs.readFileSync(base,'utf8'):fs.readFileSync(out,'utf8').split('\n').filter(l=>!l.includes('"'+edition+'"')).join('\n');
const checks=(files)=>files.map(p=>fs.existsSync(p)?{path:p,bytes:fs.statSync(p).size,sha256:createHash('sha256').update(fs.readFileSync(p)).digest('hex')}:null).filter(Boolean);
const plans=[
 ['Fitted form',['enemy anatomy','clothing fit','equipment','animation sockets','Foundry'],'Fit actual surface contours rather than placing stock primitives over the body.'],
 ['Surface and first districts',['grass texture','ground material','blade LOD','noise','terrain fields','path centerline','fork pattern'],'Make close grass legible and let the route change across geographic districts without seams.'],
 ['Forest horizon and readable trail',['spruce bake','crossed impostor geometry','atlas','foliage streaming/batching','long-route waystones'],'Keep tree silhouettes from multiple angles and the routes readable at longer distances.'],
 ['Wild encounters in a real landscape',['signed-seed spawns','protected survey/camp/bridge zones','combat reuse','wild trophy','streamed waystone geometry'],'Add optional fights without removing a safe way home.'],
 ['End-to-end cohesion',['browser build/bootstrap','kilometer travel','stream residency','live spawn and save','grass/runtime visuals','camp/arena recovery','evidence'],'Verify the integrated world and retain accepted gameplay; preserve rather than modify unrelated accepted systems.']
];
const bundleProof=fs.existsSync('artifacts/r14-main/browser-passes.json')?JSON.parse(fs.readFileSync('artifacts/r14-main/browser-passes.json','utf8')):null;
const rows=plans.map(([title,kits,decision],i)=>{const pass=i+1,id='0'+pass;return {type:'productionPass',edition,pass,title,kits,decision,render:bundleProof?.receipts?.find(x=>x.id===id)??null,build:checks(['artifacts/r14-kit-pass/'+id+(pass===5?'-final-build.log':'-build.log')])};});
const actions={type:'activeSpine',edition,from:'r13-hunts-and-horizons',goal:'Keep a readable playable wilderness across kilometer distances. Add grounded encounters and fitted surfaces without disrupting the original game.',
 authoringRule:'Visible production assets must use fitted continuous or intentionally contoured meshes/materials. Basic primitives may be used for invisible colliders, layout or fallbacks, never exposed as unwrapped production parts. Baked crossed alpha card planes are the designed far-LOD exception. Review neutral, movement, silhouette and view changes.',
 assets:{fittedRoster:54,motionOriginal:'R13 presentation and progression preserved; exact public manifests unchanged',world:['district blend','river crossing','return guidance','waystone props','optional wild rules'],active:'production sandbox, no push'},
 evidence:checks(['artifacts/r14/all-tests-final.txt','artifacts/r14-world/geographic-matrix.json','artifacts/r14-field/native-entry.json','artifacts/r14-grass/texture-and-tier.json','artifacts/r14-grass/grass-browser.json','artifacts/r14-model/native-foundry.json','artifacts/r14-enemy-exports/manifest.json','artifacts/r14-reel/final-video.json']),
 next:'Play the time from camp to the first wild encounter with an unfamiliar player; before increasing density, verify telegraphs and the option to avoid, reroute, fight, collect, or carry on.'};
const data=source.trimEnd()+'\n'+[...rows,actions].map(x=>JSON.stringify(x)).join('\n')+'\n';
fs.writeFileSync(out,data);fs.writeFileSync('artifacts/r14/latest-expedition-spine.jsonl',data);
