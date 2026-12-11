// Continuous indexed wood: one manifold from root through primary limbs and twigs.
import * as T from 'three';
const Y=new T.Vector3(0,1,0), TAU=2*Math.PI;
const at=(out,i)=>new T.Vector3(...out.v.slice(3*i,3*i+3));
const add=(out,p,c,f)=>{const i=out.v.length/3;out.v.push(...p);out.rgb.push(c.r,c.g,c.b);out.fiber.push(...f);return i;};
function quad(out,a,b,c,d){out.ix.push(a,b,d,b,c,d);}
function stitch(out,a,b){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(out,a[i],a[j],b[j],b[i]);}}
function cap(out,row,center,color,axis,bottom=false){
 const id=add(out,center,color,axis);
 for(let i=0;i<row.length;i++){const j=(i+1)%row.length;out.ix.push(id,...(bottom?[row[j],row[i]]:[row[i],row[j]]));}
}
function ring(out,center,axis,u,v,r,num,color,fiber=axis){
 return Array.from({length:num},(_,i)=>{const a=i*TAU/num;const flare=axis.y>.97?1+Math.exp(-Math.max(0,center.y+.10)*2.85)*(.078*Math.cos(5*a+.55)+.047*Math.sin(3*a)):1;return add(out,center.clone().addScaledVector(u,r*flare*Math.cos(a)).addScaledVector(v,r*flare*Math.sin(a)),color,fiber);});
}
const makeAxis=(a,b)=>b.clone().sub(a).normalize();
const facing=(axis,d)=>d.clone().addScaledVector(axis,-d.dot(axis)).normalize();
function roundedSocket(out,hole,center,axis,r,color,num,initialFiber){
 const origin=hole.reduce((acc,i)=>acc.add(at(out,i)),new T.Vector3()).multiplyScalar(.25);
 const u=facing(axis,at(out,hole[0]).sub(origin)),v=new T.Vector3().crossVectors(axis,u).normalize();
 const row=ring(out,center,axis,u,v,r,num,color,initialFiber);
 if(num===4)stitch(out,hole,row);
 else for(let i=0;i<4;i++){
  const next=(i+1)%4,a=hole[i],b=hole[next],c=row[2*i],d=row[2*i+1],e=row[2*next];
  out.ix.push(a,b,d,b,e,d,a,d,c);
 }
 return {row,u};
}
function sealTwig(out,hole,twig,color){
 const axis=makeAxis(twig.a,twig.b),span=twig.a.distanceTo(twig.b);
 const origin=hole.reduce((acc,i)=>acc.add(at(out,i)),new T.Vector3()).multiplyScalar(.25);
 // Begin immediately outside the host surface, then taper into the shoot carrying the needles.
 const socket=roundedSocket(out,hole,origin.clone().addScaledVector(axis,Math.min(.009,span*.24)),axis,.0045,color,4,axis);
 const u=socket.u,v=new T.Vector3().crossVectors(axis,u);
 const end=ring(out,twig.b,axis,u,v,.00125,4,color);
 stitch(out,socket.row,end);cap(out,end,twig.b,color,axis);
}
function growLimb(out,hole,limb,trunkColor,branchColor){
 const {at:curve,twigs,radius,length}=limb,axis=makeAxis(curve(0),curve(.18));
 const begin=Math.min(.22,.094/length),rows=[{t:begin,row:null}];
 const first=roundedSocket(out,hole,curve(begin),axis,radius*1.16,trunkColor.clone().lerp(branchColor,.35),8,Y.clone().lerp(axis,.64).normalize());
 rows[0].row=first.row;
 const used=twigs.filter(t=>t.u>begin+.09);
 // Leave a narrow band for each shoot. Near and far meshes both keep the same kind of weld.
 const collarEnd=begin+Math.min(.065,.032/length);
 const us=[collarEnd,.42,.68,1];
 for(const u of new Set(used.map(t=>t.u)))us.push(u-.023,u+.023);
 const params=[...new Set(us.filter(t=>t>begin+.015).sort((a,b)=>a-b))];
 for(const t of params){
  const d=makeAxis(curve(Math.max(0,t-.011)),curve(Math.min(1,t+.011)));
  const u=facing(d,first.u),v=new T.Vector3().crossVectors(d,u);
  const body=radius*(1-t)**1.17+.002;
  const collar=Math.max(0,1-(t-begin)/.18);
  const r=body+(radius*1.16-(radius*(1-begin)**1.17+.002))*collar*collar;

  rows.push({t,row:ring(out,curve(t),d,u,v,r,8,branchColor)});
 }
 const holes=new Map();
 for(const twig of used){
  const i=rows.findIndex(r=>Math.abs(r.t-(twig.u-.023))<1e-6);
  if(i<0||!rows[i+1])continue;
  const start=rows[i].row,d=makeAxis(twig.a,twig.b),hub=curve(rows[i].t);
  const slots=Array.from({length:8},(_,j)=>[j,at(out,start[j]).add(at(out,start[(j+1)%8])).multiplyScalar(.5).sub(hub).normalize().dot(d)]).sort((a,b)=>b[1]-a[1]);
  const slot=slots.find(([j])=>!holes.has(i+':'+j));
  if(slot)holes.set(i+':'+slot[0],twig);
 }
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<8;j++){
  const k=(j+1)%8,h=[rows[i].row[j],rows[i].row[k],rows[i+1].row[k],rows[i+1].row[j]];
  const twig=holes.get(i+':'+j);
  if(twig)sealTwig(out,h,twig,branchColor);else quad(out,...h);
 }
 cap(out,rows.at(-1).row,curve(1),branchColor,axis);
 return holes.size;
}
export function buildSpruceWood(out,{center,H,limbs,lod,trunkColor,branchColor}){
 out.fiber=[];
 const count=lod?16:24, rows=[{t:0},{t:.059},{t:.105}],sockets=[];
 const grouped=Map.groupBy(limbs,x=>x.tier);
 for(const limbsAtTier of grouped.values()){
  const hub=limbsAtTier[0].tierT;
  const half=(.021+(1-hub)*.019)/H;
  rows.push({t:hub-half},{t:hub+half});sockets.push({t:hub-half,limbs:limbsAtTier});
 }
 rows.push({t:1});rows.sort((a,b)=>a.t-b.t);
 const rowData=[];
 for(const r of rows){
  const c=center(r.t),radius=.008+.087*(1-r.t)**1.05+.013*Math.exp(-r.t*34);
  rowData.push(ring(out,c,Y,new T.Vector3(1,0,0),new T.Vector3(0,0,-1),radius,count,trunkColor));
 }
 const holes=new Map();
 for(const s of sockets){
  const i=rows.findIndex(r=>r.t===s.t);
  for(const limb of s.limbs){
   const angle=((-limb.angle%TAU)+TAU)%TAU,slot=Math.floor(angle*count/TAU);
   if(holes.has(i+':'+slot))throw Error('overlapping trunk sockets');
   holes.set(i+':'+slot,limb);
  }
 }
 let twigWelds=0;
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<count;j++){
  const k=(j+1)%count, quadIds=[rowData[i][j],rowData[i][k],rowData[i+1][k],rowData[i+1][j]];
  const limb=holes.get(i+':'+j);
  if(limb)twigWelds+=growLimb(out,quadIds,limb,trunkColor,branchColor);else quad(out,...quadIds);
 }
 cap(out,rowData[0],center(0),trunkColor,Y,true);
 cap(out,rowData.at(-1),center(1),trunkColor,Y);
 return {trunkWelds:holes.size,twigWelds};
}
