import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const mov=process.argv[2],dirs=process.argv.slice(3);
if(!mov||dirs.length!==5)throw Error('Pass the assembled MP4 and the directory for each of the five sections.');
const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',mov],{encoding:'utf8'}));
assert.equal(Number(info.format.duration),600);
let start=0;
const findings=dirs.map((dir,i)=>{
 const v=JSON.parse(fs.readFileSync(dir+'/part-'+(i+1)+'.json','utf8'));
 assert.equal(v.frames/v.fps,120);assert.deepEqual(v.errors,[]);
 const samples=v.samples??[],distance=samples.reduce((sum,s,j)=>j?sum+Math.hypot(s.state.position[0]-samples[j-1].state.position[0],s.state.position[2]-samples[j-1].state.position[2]):sum,0);
 const changes=[];
 for(const n of samples){
  const label=[n.state.hunt,n.state.runes,n.state.camp?.active,n.goal].join('|');
  if(changes.at(-1)?.label!==label)changes.push({at:start+n.t,label,run:n.state.runes,hunt:n.state.hunt,starter:n.state.camp?.active,goal:n.goal});
 }
 const record={start,stop:start+120,label:v.scene.label,chapter:v.scene.chapter,frames:v.frames,approxHorizontalMeters:+distance.toFixed(2),
  finalRunes:v.state.runes,finalRelic:v.state.camp?.active,castCount:v.state.camp?.effects,finalHunt:v.state.hunt,finalPosition:v.state.position,
  events:v.notes.map(n=>({...n,at:start+n.t})),changes,errors:v.errors};
 start+=120;return record;
});
const v=info.streams.find(s=>s.codec_type==='video');
const result={format:{seconds:600,width:v.width,height:v.height,rate:v.avg_frame_rate,frames:Number(v.nb_frames),bytes:Number(info.format.size),audio:info.streams.some(s=>s.codec_type==='audio')},
 provenance:'Five desktop engine-playtest segments; fixed game-time inputs, actual renderer frames, no frame interpolation. The separate opening cinematic is not counted. This is not a hardware performance benchmark.',
 sections:findings};
fs.writeFileSync('artifacts/r20/review-receipt.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
