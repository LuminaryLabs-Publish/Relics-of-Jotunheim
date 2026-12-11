// Creature-local axes. Positive Z points out of the mouth; ship travels to negative Z.
export const WORLD_SCALE=8;
export const LIVE_GAPE=.92;
export const FIT_GAPE={z:34,halfWidth:50,yMin:-48,yMax:37,exponent:4,centerY:-5.5};
export const STATIONS=['bow','midship','stern'];
export const SHIP_HULL={minX:-4.44,maxX:4.44,minY:-1.00,maxY:16.65,minZ:-13.6,maxZ:17.1};
const finite=Number.isFinite;
export function contour(g=FIT_GAPE){
 const v=[g.z,g.halfWidth,g.yMin,g.yMax,g.exponent??4,(g.yMin+g.yMax)/2];
 if(!v.every(finite)||g.halfWidth<=0||g.yMax<=g.yMin)return null;
 return {z:g.z,halfWidth:g.halfWidth,yMin:g.yMin,yMax:g.yMax,exponent:Math.max(2,g.exponent??4),centerY:finite(g.centerY)?g.centerY:(g.yMin+g.yMax)/2,centerX:finite(g.centerX)?g.centerX:finite(g.x)?g.x:0};
}
export function margin(point, aperture){
 const a=contour(aperture);if(!a||!Array.isArray(point)||!point.slice(0,2).every(finite))return -Infinity;
 const [x,y]=point,ry=y>=a.centerY?a.yMax-a.centerY:a.centerY-a.yMin;
 const h=Math.abs((y-a.centerY)/ry);
 if(h>=1)return Math.min(y-a.yMin,a.yMax-y);
 const widthAtY=a.halfWidth*Math.pow(1-Math.pow(h,a.exponent),1/a.exponent);
 return Math.min(widthAtY-Math.abs(x-a.centerX),y-a.yMin,a.yMax-y);
}
export function hullSections(bounds=SHIP_HULL){
 const {minX,maxX,minY,maxY,minZ,maxZ}=bounds;
 return Object.fromEntries(STATIONS.map((s,i)=>{
  const z=[maxZ,(minZ+maxZ)*.5,minZ][i];
  // Deliberately use the conservative full ship envelope on each slice;
  // actual bow/stern beam and height are less than the box.
  return [s,[[minX,minY,z],[maxX,minY,z],[minX,maxY,z],[maxX,maxY,z],[0,(minY+maxY)*.5,z]]];
 }));
}
export function sweepFrame(samples,gape,t){
 const a=contour(gape);if(!a||!finite(t))return null;
 return {t,aperture:a,sections:samples};
}
const interp=(a,b,t)=>a.map((n,i)=>n+t*(b[i]-n));
const between=(a,b,t)=>Object.fromEntries(Object.keys(b).map(k=>[k,a[k]+(b[k]-a[k])*t]));
export function createIngress({marginM=.35/WORLD_SCALE,dwellSeconds=.72}={}){
 let prior=null,ledger=[],committed=null,armed=false,rejected=0,reentered=false;
 function reset(){prior=null;ledger=[];committed=null;armed=false;rejected=0;reentered=false}
 function step(next){
  if(!next)return inspect();
  if(!prior){prior=next;armed=STATIONS.every(id=>next.sections?.[id]?.[4]?.[2]>next.aperture.z+.2);return inspect(next.t)}
  if(!armed&&!committed&&STATIONS.every(id=>next.sections?.[id]?.[4]?.[2]>next.aperture.z+.2)){armed=true;reentered=rejected>0}
  if(!committed&&armed){
   const hits=[];
   for(const id of STATIONS){
    if(ledger.find(e=>e.id===id))continue;
    const A=prior.sections?.[id],B=next.sections?.[id];if(A?.length!==5||B?.length!==5)continue;
    const da=A[4][2]-prior.aperture.z,db=B[4][2]-next.aperture.z;
    if(!(da>0&&db<=0))continue;
    const f=da/(da-db),ap=between(prior.aperture,next.aperture,f);
    const minimum=Math.min(...B.map((v,k)=>margin(interp(A[k],v,f),ap)));
    hits.push({id,f,t:prior.t+(next.t-prior.t)*f,clearanceM:minimum*WORLD_SCALE});
   }
   hits.sort((a,b)=>a.f-b.f);
   for(const hit of hits){
    if(hit.id!==STATIONS[ledger.length]||!(hit.clearanceM>=marginM*WORLD_SCALE)){
     ledger=[];armed=false;rejected++;break;
    }
    ledger.push({id:hit.id,t:hit.t,clearanceM:hit.clearanceM});
    if(ledger.length===3){committed=hit.t;break}
   }
  }
  prior=next;return inspect(next.t)
 }
 function inspect(now=prior?.t??0){return {armed,rejected,reentered,ledger:ledger.map(e=>({...e})),committed,dwell:committed===null?null:Math.max(0,now-committed),ready:committed!==null&&now-committed>=dwellSeconds}}
 return {reset,step,inspect};
}
// Bounds-based through-volume audit, stronger than comparing only model widths.
export function checkFleet({count=5,laneSpacing=42,scale=WORLD_SCALE,bounds=SHIP_HULL,stations=[FIT_GAPE],yawDegrees=12,y=0}={}){
 if(!Number.isInteger(count)||count<1||count>9)throw RangeError('fleet count');
 const ang=yawDegrees*Math.PI/180,halfX=Math.max(Math.abs(bounds.minX),Math.abs(bounds.maxX))*Math.cos(ang)+Math.max(-bounds.minZ,bounds.maxZ)*Math.abs(Math.sin(ang));
 const centers=Array.from({length:count},(_,i)=>(i-(count-1)/2)*laneSpacing);
 let clear=Infinity;
 for(const station of stations)for(const x of centers)for(const sx of [-halfX,halfX])for(const sy of [bounds.minY,bounds.maxY])clear=Math.min(clear,margin([(x+sx)/scale,y+sy/scale],station)*scale);
 return {pass:clear>0&&(count===1||laneSpacing>halfX*2),clearanceM:clear,centers,sideGapM:laneSpacing-halfX*2,widthM:(count-1)*laneSpacing+2*halfX,scale};
}
export function checkGiant({heightM=500,widthM=245,crossDepthM=130,scale=WORLD_SCALE,stations=[FIT_GAPE],count=1,gapM=35}={}){
 let clearance=Infinity;
 for(const aperture of stations){
  const a=contour(aperture);if(!a)return {pass:false,clearanceM:-Infinity};
  const mid=(a.yMax+a.yMin)*.5;
  for(let i=0;i<count;i++){
   const cx=(i-(count-1)*.5)*(widthM+gapM)/scale+(a.centerX??0);
   for(const side of [-1,1])for(const top of [-1,1])
    clearance=Math.min(clearance,margin([cx+side*widthM/2/scale,mid+top*heightM/2/scale],a)*scale);
  }
 }
 return {pass:clearance>0,clearanceM:clearance,count,heightM,widthM,crossDepthM,scale,depthQualified:false};
}
// Up-facing intake: height is now longitudinal travel, and width/depth form the transverse section.
export function checkUprightDrop({bounds,stations,count=1,laneSpacingM=245,scale=WORLD_SCALE,centerY=-5.5}){
 const width=bounds.maxX-bounds.minX,depth=bounds.maxZ-bounds.minZ,height=bounds.maxY-bounds.minY;
 let min=Infinity;
 for(const s of stations)
  for(let j=0;j<count;j++)
   for(const dx of [-width/2,width/2])
    for(const dy of [-depth/2,depth/2])min=Math.min(min,margin([((j-(count-1)/2)*laneSpacingM+dx)/scale,centerY+dy/scale],s)*scale);
 const depthM=scale*(stations[0].z-stations.at(-1).z);
 return {pass:min>0&&depthM>height&&(count===1||width<laneSpacingM),clearanceM:min,depthM,depthSlackM:depthM-height,widthM:width,bodyDepthM:depth,heightM:height,count};
}
