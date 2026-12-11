// Rebuild the local R12 evidence records without modifying earlier spine entries.
import fs from 'node:fs';
const read=path=>{try{return JSON.parse(fs.readFileSync(path,'utf8'))}catch{return null}};
const unit=process.env.UNIT_LOG??'artifacts/r12/unit-tests.txt';
const tests=fs.existsSync(unit)?fs.readFileSync(unit,'utf8').match(/^ℹ pass (\d+)$/m)?.[1]??null:null;
const smoke=read('artifacts/r12/smoke.json'),original=read('artifacts/r12-world/route-0.json'),
 alternate=read('artifacts/r12/alternate-stepped.json'),motion=read('artifacts/r12-world/motion-1.json'),
 arena=read('artifacts/r12-player/arena-browser.json'),clip=[0,1,2,3].map(i=>read('artifacts/r12/cut-'+i+'.json')),
 render=read('artifacts/r12/render-compare.json');
const nativeFrames=clip.every(Boolean)?clip.reduce((a,x)=>a+x.uniqueActualEngineFrames,0):null;
const cuts=clip.filter(Boolean).map(c=>[c.shot,c.encodedFrames]);
const lanes=[
 {lane:'world',kits:['noise','terrain','path','river','world-fields','world-stream','stream-policy','road-home','trail-signs'],receipt:'docs/R12-WORLD-TRAVERSAL.md'},
 {lane:'assets',kits:['ground surface','grass','placement','thicket placement','thicket mesh','foliage tiers and batching','hero spruce','spruce wood','spruce PBR','rock','totem','mountain','landmark variation'],receipt:'docs/R12-ENVIRONMENT-ASSETS.md'},
 {lane:'render',kits:['sky','atmosphere','volumetric lighting','render profiles','water shading','camera prop clearance'],receipt:'docs/R12-LIGHTING-AND-CAMERA.md'},
 {lane:'player',kits:['fixed step','input buffer','movement contact','camera response','anatomical pose and IK','combat','fighter, relic and reset integration'],receipt:'docs/R12-PLAYER.md'},
];
const results={type:'sandboxWholeGamePass',edition:'r12-clear-paths-steadier-motion',baselineCommit:'efda8bde27167f977918dde8e4422f69e90e1e67',goal:'Improve readability and steadiness across all active kits and player loops; keep all six regions, routes, and workflows.',lanes,report:'docs/R12-RESULTS.md',results:{
 tests:tests?Number(tests):null,regions:smoke?.pass?smoke.rows.map(q=>q.label):null,originalKeyboardRoundTrip:original?.pass===true,
 alternateContinuousFixedStepRoundTrip:motion?.pass===true,alternateBrowserKeyboardControlledClock:alternate?.pass===true,
 arenaBrowser:arena?.pass===true,skyDefectCleanAtOriginalPose:read('artifacts/r12-lighting/optics-browser.json')?.pass!==false&&Boolean(read('artifacts/r12-lighting/optics-browser.json')),
 quietSoftwareRenderProfile:render?{path:'artifacts/r12/render-compare.json',timings:render.rows.map(q=>({name:q.name,draws:q.render.draws,triangles:q.render.triangles,...q.time})),motionSeam:render.seamMotion?.summary}:null,
 nativeFrames,cuts,hardwareFPS:'not measured',published:false}};
const blocked=[];if(!alternate?.pass)blocked.push('Run the full second-river loop with ordinary browser keyboard timing; fixed-step engine round trip is verified but is not equivalent.');if(!arena?.pass)blocked.push('Close the browser arena relic/restart and imported-clip evidence gates.');if(!nativeFrames)blocked.push('Complete the text-free native-frame reel.');
const next={type:'next',after:results.edition,goal:'Preserve the route and arena receipts while measuring real target-device play through busy forest boundaries and improving the dominant frame-time spike.',open:blocked};
const path='factory-roJ/expedition-spine.jsonl',old=fs.readFileSync(path,'utf8').trimEnd().split('\n').filter(line=>{try{const x=JSON.parse(line);return x.edition!==results.edition&&x.after!==results.edition}catch{return true}});
fs.writeFileSync(path,[...old,JSON.stringify(results),JSON.stringify(next)].join('\n')+'\n');
fs.writeFileSync('artifacts/r12/pass-receipt.json',JSON.stringify(results,null,2)+'\n');
