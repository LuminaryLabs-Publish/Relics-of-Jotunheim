import {readFileSync as R, writeFileSync as W} from 'node:fs';
import {createHash} from 'node:crypto';
import {runKitStages} from './expedition-kits.mjs';
import {addSurfaceLayer} from './vegetation.mjs';
const root=new URL('../',import.meta.url), file=p=>new URL(p,root);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const n=(name,kind,outcome,children=[])=>({name,kind,outcome,children});
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const graph=n('Relics of Jotunheim','game','A fighter explores Jotunheim, recovers relics and survives the pursuit.');
const rows=R(file('factory-roJ/entities.txt'),'utf8').trim().split('\n').map(s=>s.split('|'));
let id=0,edgeCount=0;const entities=[];
for(const [area,entity,c1,c2,c3,c4,c5,edges] of rows){
 let d=graph.children.find(x=>x.name===area);
 if(!d){d=n(area,'domain','Deliver verified '+area.toLowerCase()+' to the game without duplicating another domain’s ownership.');graph.children.push(d);}
 const e=n(entity,'entity','Deliver its own editable definition, runtime role and interface checks.');
 e.id='entity/'+slug(entity);d.children.push(e);entities.push(e.id);
 let p=e;
 for(const [i,v] of [c1,c2,c3,c4,c5].entries()){
  const c=n(v,['assembly','subassembly','component','construction','interface-group'][i],
   ['Compose '+v.toLowerCase()+' with compatible child parts.','Establish the '+v.toLowerCase()+' shape or behavior independently.','Own the '+v.toLowerCase()+' data instead of hiding it in the parent.','Define how '+v.toLowerCase()+' is made and can safely vary.','Expose the distinct contracts used at '+v.toLowerCase()+'.'][i]);
  p.children.push(c);p=c;
 }
 for(const line of edges.split('; ')){
  const [ports,check]=line.split(' : '),[from,to]=ports.split(' > ');
  if(!from||!to||!check||from===to) throw Error('invalid atomic edge '+line);
  const node={...n(from+' → '+to,'atomic-edge',check),id:'edge/'+(++id),from,to,acceptance:check,buildMode:['World','Magic','Factory'].includes(area)?'factory-candidate':'hand-authored-or-data-consumer'};
  p.children.push(node);edgeCount++;
 }
}
const official=JSON.parse(R(file('game/definition/hymirs-pursuit.json'),'utf8'));
const seed=+process.env.SEED||90121,count=+(process.env.PROPS_PER_REGION||96),steps=+(process.env.SITES_PER_REGION||6);
if(!Number.isInteger(count)||count<12||count>400||!Number.isInteger(steps)||steps<1||steps>16)throw Error('refuse out-of-budget request');
const rand=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
const q=x=>+x.toFixed(4);
const chapterTitles=["Hymir’s Hall","Giant Highlands","Pursuit Pass","Broken Crossings","Serpent Coast","Escape Ridge"];
const kinds=['boulder','pine','standing-stone','broken-pillar','basalt','ice-spire','rune-stone','stone-arch'];
const styles=[['#536372','#8fa6a9','#bfdce1','#e6b880'],['#324c53','#6d9097','#c7ebee','#79e5f1'],['#505768','#7c91a1','#c6d8e6','#b7a9ff'],['#394946','#798678','#c2ceba','#efba74'],['#375a6b','#6c9ab0','#d1eafa','#81ead9'],['#4a4c70','#8087a8','#dce3fe','#f0b2e0']];
export const kits={
 terrain({phase}){
  const lim=96,seg=64,v=[],idx=[];
  for(let j=0;j<=seg;j++)for(let i=0;i<=seg;i++){
    const x=i*3-lim,z=j*3-lim;
    const h=1.7*Math.sin(x*.045+phase)*Math.sin(z*.049)+.6*Math.sin(x*.078+z*.064+phase)-.6*Math.sin(phase);
    v.push(q(h));
  }
  for(let j=0;j<seg;j++)for(let i=0;i<seg;i++){let a=j*(seg+1)+i;idx.push(a,a+seg+1,a+1,a+1,a+seg+1,a+seg+2);}
  return {lim,seg,v,idx};
 },
 props({seed,count,sites}){let r=rand(seed),p=[];for(let i=0;i<count;i++){
   let x,z;do{x=q((r()-.5)*166);z=q((r()-.5)*166);}while(Math.hypot(x,z)<9||sites.some(s=>Math.hypot(s.x-x,s.z-z)<5));
   p.push({id:'prop-'+i,kind:kinds[i%kinds.length],x,z,angle:q(r()*Math.PI*2),scale:q(.55+r()*2.1)});
 }return p;},
 sites({seed,count}){let r=rand(seed);return Array.from({length:count},(_,i)=>{let a=(i+.26)*Math.PI*2/count;return {id:'site-'+i,x:q(Math.sin(a)*(29+r()*29)),z:q(-Math.cos(a)*(29+r()*29)),role:['frost','ember','storm','echo','ward','rift'][i%6],targetSeconds:600}});},
 effects({palettes=8,forms=8,profiles=4,bands=4}={}){return Array.from({length:palettes*forms*profiles*bands},(_,i)=>({id:i,palette:i%palettes,form:Math.floor(i/palettes)%forms,profile:Math.floor(i/(palettes*forms))%profiles,band:Math.floor(i/(palettes*forms*profiles))}));}
};
function compile(seed,count,steps){return {seed,controls:{propsPerRegion:count,sitesPerRegion:steps},magic:kits.effects(),regions:official.world.exterior.map((key,i)=>{
 const offset=seed+i*173,sites=kits.sites({seed:offset,count:steps});
 return {id:key,label:chapterTitles[i],colors:styles[i],terrain:kits.terrain({phase:i*.43}),sites,props:kits.props({seed:offset+1,count,sites})};
})};}
const baseline=compile(seed,count,steps);const stage=runKitStages(baseline),{reports}=stage;const {output,reports:surfaceReports}=addSurfaceLayer(stage.output,1380);if(hash(output)!==hash(addSurfaceLayer(runKitStages(compile(seed,count,steps)).output,1380).output))throw Error('same seed not stable');
if(hash(runKitStages(compile(seed+1,count,steps)).output)===hash(output))throw Error('seed no variation');
const small=runKitStages(compile(seed,24,2)).output;if(small.regions.some(r=>r.props.length!==24||r.sites.length!==2))throw Error('parameter independence not proved');
const countCodes=new Set(output.magic.map(m=>[m.palette,m.form,m.profile,m.band].join('/'))).size;
if(countCodes!==1024) throw Error('recipe alias');
function inspect(node,depth=0){
 if(!node.outcome||node.children.length===0&&node.kind!=='atomic-edge')throw Error('orphan '+node.name);
 if(node.kind==='atomic-edge'&&depth<8)throw Error('shallow '+node.name);
 for(const c of node.children)inspect(c,depth+1);
}
inspect(graph);
for(const {terrain:t,sites,props} of output.regions){
 if(t.v.some(y=>!Number.isFinite(y))||t.idx.some(i=>i<0||i>=t.v.length))throw Error('invalid mesh');
 if(new Set(props.map(p=>p.id)).size!==count||sites.length!==steps)throw Error('count mismatch');
 const vertex=i=>[i%(t.seg+1)*3,t.v[i],Math.floor(i/(t.seg+1))*3];
 for(let i=0;i<t.idx.length;i+=3){let [a,b,c]=t.idx.slice(i,i+3).map(vertex);
  if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<=0)throw Error('bad winding');
  if(Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])>1.3)throw Error('unsafe step');}
}
const stats={source:'d9fc36f7d7620bdfdabebf57a31d1f5505dbb282',seed,domains:graph.children.length,entityDefinitions:entities.length,atomicEdges:edgeCount,domainDepth:7,belowEntity:6,scaledFixture:{props:24,sites:2},regions:output.regions.length,props:count*output.regions.length,sites:steps*output.regions.length,vfx:countCodes,targetMinutes:steps*output.regions.length*10,verifiedPlaytimeMinutes:null,contentSha256:hash(output)};
W(file('public/expedition/content.json'),JSON.stringify(output));
W(file('factory-roJ/master-hierarchy.json'),JSON.stringify({baseline:'Existing arena prototype',officialDesign:official,assemblyPolicy:'Flat entity index for browsing, deep object contracts. Many-to-many edges; do not mistreat level count as quality.',stats,entities,graph},null,2)+'\n');
W(file('factory-roJ/surface-receipts.json'),JSON.stringify(surfaceReports,null,2)+'\n');
W(file('factory-roJ/three-pass-receipts.json'),JSON.stringify(reports,null,2)+'\n');
W(file('factory-roJ/proof.json'),JSON.stringify(stats,null,2)+'\n');
const flatten=(v,d=0)=>[' '.repeat(d*2)+(d?'|- ':'')+v.name+' ['+v.kind+']'+(v.kind==='atomic-edge'?' — '+v.outcome:''),...v.children.flatMap(c=>flatten(c,d+1))];
W(file('factory-roJ/Relics Master Hierarchy.txt'),flatten(graph).join('\n')+'\n');
W(file('factory-roJ/expedition-spine.jsonl'),[{type:'intent',text:graph.outcome},{type:'baseline',source:stats.source,prototype:'Arena',preserve:true},{type:'map',nodeSet:'factory-roJ/master-hierarchy.json'},{type:'generated',content:'public/expedition/content.json',...stats},{type:'next',goal:'Verify representative gameplay and meaningful authored progression before a six-hour claim.'}].map(JSON.stringify).join('\n')+'\n');
console.log(stats);
