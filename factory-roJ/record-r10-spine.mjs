import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const path='factory-roJ/expedition-spine.jsonl',dir='artifacts/r10';
const read=p=>JSON.parse(fs.readFileSync(dir+'/'+p));
const browser=read('world-browser.json'),cue=read('cue-browser.json'),reel=read('reel.json');
assert.ok(browser.pass&&browser.campReturn?.home?.status==='arrived'&&cue.pass&&reel.pass);
const release={type:'acceptedSandboxVisualPass',edition:'r10-road-home',baseline:'r9-timberline',plan:'docs/R10-RETURN-ROUTE-PLAN.md',
 algorithms:{route:'Discover wet raised span, then dry visible sign positions; rejoin on the same bank',
 markers:'Two-faced camp/wilds boards plus optional homeward cue',
 gameplay:'Native keyboard out-and-back with one claimed relic through the boundary'},
 confirmed:{camp:browser.campReturn.position,far:browser.exit.position,relicsCarried:browser.campReturn.collected,visibleSigns:browser.litHome.signs},
 proof:{motion:dir+'/world-browser.json',cue:dir+'/cue-browser.json',reel:dir+'/reel.json',tests:dir+'/unit-tests.txt',
 reelSha256:createHash('sha256').update(fs.readFileSync('../Relics - R10 Road Home Clean Reel.mp4')).digest('hex')},publication:false};
const next={type:'next',after:'r10-road-home',goal:'Play the alternate road fork and second river on another seeded region. Give each fork distinct directional cues; verify return with lighting enabled before adding new procedural relic objectives.'};
const old=fs.readFileSync(path,'utf8').trim().split('\n').filter(l=>{const r=JSON.parse(l);return !(r.type==='acceptedSandboxVisualPass'&&r.edition==='r10-road-home')&&!(r.type==='next'&&r.after==='r10-road-home');});
fs.writeFileSync(path,[...old,JSON.stringify(release),JSON.stringify(next)].join('\n')+'\n');
fs.writeFileSync(dir+'/checkpoint.json',JSON.stringify({release,next},null,2));
console.log(release.confirmed);
