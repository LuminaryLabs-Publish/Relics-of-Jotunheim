import {THREE as T,makeRelicKit} from './relic-quest-kits.mjs';
import {worldFields,terrainChunk} from './northern-terrain/seeded-world-blockout.mjs';
import {summitMesh,summitBounds} from './northern-terrain/summit-kit.mjs';
import {trailWidth,trailStartZ,trailMesh,valleyTrailX} from './northern-terrain/summit-trail-kit.mjs';
import {caveMesh,caveSpec,caveSection,caveFloor} from './northern-terrain/cave-kit.mjs';
const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function geometry(data){
 const g=new T.BufferGeometry(),vertices=[],indices=[],ids=new Map();
 for(const [i,v] of data.vertices.entries()){ids.set(v.id,i);vertices.push(...v.position);}
 for(const f of data.faces)indices.push(...f.vertices.map(v=>ids.get(v)));
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
function stoneMaterial(){
 const m=new T.MeshStandardMaterial({roughness:.91});
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 pGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npGround=position;');
  s.fragmentShader='varying vec3 pGround;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 gp=pGround;
   float steep=1.-abs(normalize(cross(dFdx(gp),dFdy(gp))).y);
   float bands=sin(gp.z*.161+.6*sin(gp.z*.039+gp.y*.001))*sin(gp.x*.063+gp.z*.06+gp.y*.005);
   float grains=sin(gp.z*.71+gp.x*.59)*sin(gp.x*.21+gp.y*.37);
   vec3 grass=mix(vec3(.082,.136,.088),vec3(.215,.238,.145),.6+grains*.23);
   vec3 rock=mix(vec3(.13,.146,.16),vec3(.41,.34,.27),.60+bands*.25+grains*.09);
   float cliff=smoothstep(.32,.72,steep)*smoothstep(95.,185.,gp.y);
   float snow=smoothstep(412.,611.,gp.y+bands*34.)*(1.-smoothstep(.29,.74,steep));
   diffuseColor.rgb*=mix(mix(grass,vec3(.67,.77,.83),snow),rock,cliff);
  `);
 };
 m.customProgramCacheKey=()=> 'roj-northern-rock-v1';
 return m;
}
function random(seed){let a=seed;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
function treeShape(){
 const pos=[],col=[],idx=[];
 function rings(y,rings,shade){
  const start=pos.length/3,N=10;
  for(let j=0;j<rings.length;j++){const [dy,rad]=rings[j];for(let k=0;k<N;k++){const a=2*Math.PI*k/N,wig=1+.13*Math.sin(k*3.7+j*5.8);pos.push(rad*wig*Math.cos(a)+.06*dy,y+dy+.10*rad*Math.sin(k*4.7),rad*wig*Math.sin(a));col.push(...shade.map(v=>v*(.76+.24*Math.cos(k*4.6)**2+.10*j)));}}
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<N;k++){const a=start+j*N+k,b=start+j*N+(k+1)%N;idx.push(a,a+N,b,b,a+N,b+N);}
 }
 rings(0,[[0,.22],[.9,.14],[8,.015]],[.24,.16,.105]);
 for(let j=0;j<8;j++){const y=1.1+j*.78,rad=1.58*(1-j*.103);rings(y,[[.02,.15],[-.04,rad],[.32,rad*.76],[1.36,.012]],[.075+j*.008,.19+j*.008,.105+j*.008]);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function plantNorthernForest(seed,world,support,fields){
 const rng=random(seed),trees=[],n=2800;
 for(let i=0;i<n;i++){
  const x=399+rng()*1170,z=-125-rng()*3440,y=support(x,z),d=Math.abs(x-valleyTrailX(seed,z)),height=6+rng()*20;
  if(z<trailStartZ+12&&fields.trail.nearest(x,z).offset<23)continue;
  if((x<650&&Math.abs(z-caveSpec.z)<65)||d<15||y<7||y>290||x>fields.coast(-z)-34||Math.sin(x/97+z/302)+Math.cos(z/191)<-.66||Math.abs(support(x+3,z)-y)>2.6)continue;
  trees.push({x,y,z,scale:height/8.8,spin:rng()*6.28});
 }
 const inst=new T.InstancedMesh(treeShape(),new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide}),trees.length),obj=new T.Object3D;
 trees.forEach(({x,y,z,scale,spin},i)=>{obj.position.set(x,y-.35,z);obj.scale.setScalar(scale);obj.rotation.set(0,spin,0);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);});world.add(inst);
}
export function createNorthernAscent({seed,hero,action,notice,review}){
 const f=worldFields(seed),seg=20,scene=new T.Scene(),c=new T.PerspectiveCamera(56,innerWidth/innerHeight,.22,10000);
 scene.background=new T.Color('#a5b9c4');scene.fog=new T.Fog('#a5b9c4',2350,5800);
 scene.add(new T.HemisphereLight(0xe5effd,0x675555,1.7));
 const sun=new T.DirectionalLight(0xffefd5,2.25);sun.position.set(1600,2600,-750);scene.add(sun);
 const material=stoneMaterial(),stepSize=500/seg,summitLevels=[];
 for(let j=0;j<8;j++)for(let i=0;i<4;i++){
  if(j>=6&&i>=1&&i<=2)continue;
  scene.add(new T.Mesh(geometry(terrainChunk(f,i,j,seg)),material));
 }
 for(let lod=0;lod<10;lod++){
  const mesh=new T.Mesh(geometry(summitMesh(f,lod,seg)),material);
  mesh.visible=false;summitLevels.push(mesh);scene.add(mesh);
 }
 const path=new T.Mesh(geometry(trailMesh(f.trail)),new T.MeshStandardMaterial({color:'#8f806a',roughness:1,side:T.DoubleSide}));scene.add(path);
 const cave=new T.Mesh(geometry(caveMesh(f.caveBase)),new T.MeshStandardMaterial({color:'#666761',roughness:.94,side:T.DoubleSide}));scene.add(cave);
 for(const x of [523,480,438,409]){
  const sec=caveSection(x),l=new T.PointLight('#ffc489',145,45,1.25);
  l.position.set(x,caveFloor(x,f.caveBase)+3.4,sec.z+.69*sec.half);scene.add(l);
 }
 const sea=new T.Mesh(new T.PlaneGeometry(10000,12500),new T.MeshStandardMaterial({color:'#2e6479',roughness:.46}));sea.rotation.x=-Math.PI/2;sea.position.set(3010,-.25,-1850);scene.add(sea);
 const entry=f.trail.sample(0),goal=f.trail.sample(f.trail.length),pos=new T.Vector3(entry[0],entry[1]+.17,entry[2]);
 const target={x:goal[0],z:goal[2]};
 let final=makeRelicKit('final',seed);final.position.set(goal[0],goal[1]+.16,goal[2]);final.scale.setScalar(.38);scene.add(final);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),rayStart=new T.Vector3();
 function baseGround(x,z){
  const i=Math.floor(x/stepSize),j=Math.floor(-z/stepSize),u=x/stepSize-i,v=-z/stepSize-j;
  const a=f.height(i*stepSize,-j*stepSize),b=f.height((i+1)*stepSize,-j*stepSize),cc=f.height(i*stepSize,-(j+1)*stepSize);
  if(u+v<=1)return a+(b-a)*u+(cc-a)*v;
  const d=f.height((i+1)*stepSize,-(j+1)*stepSize);return d+(cc-d)*(1-u)+(b-d)*(1-v);
 }
 function ground(x,z){
  if(z<trailStartZ+6&&z>-3633&&x>580&&x<1500){const t=f.trail.nearest(x,z);if(t.offset<trailWidth+1)return t.height+.17;}
  const d=caveSection(x);if(x>=caveSpec.back&&x<=caveSpec.mouth+32&&Math.abs(z-d.z)<d.half-.5)return caveFloor(x,f.caveBase);
  if(x>summitBounds.west&&x<summitBounds.east&&z<summitBounds.south&&z>summitBounds.north){ray.set(rayStart.set(x,1800,z),down);const h=ray.intersectObject(summitLevels[0])[0];if(h)return h.point.y;}
  return baseGround(x,z);
 }
 const stones=new T.InstancedMesh(new T.DodecahedronGeometry(.48,0),new T.MeshStandardMaterial({color:'#b0a595',roughness:.98}),42),o=new T.Object3D();
 for(let i=0;i<14;i++){
  const at=f.trail.length*(i+.45)/14,p=f.trail.sample(at),q=f.trail.sample(at+2),len=Math.hypot(q[0]-p[0],q[2]-p[2]),side=i%2?1:-1;
  const x=p[0]+side*6.2*(q[2]-p[2])/len,z=p[2]-side*6.2*(q[0]-p[0])/len,h=ground(x,z);
  for(let j=0;j<3;j++){o.position.set(x+j*.09,h+.28+j*.45,z);o.rotation.set(.12*j,i+.45*j,.18*j);o.scale.set(1.35-.25*j,.83-.14*j,1.22-.16*j);o.updateMatrix();stones.setMatrixAt(i*3+j,o.matrix);}
 }
 scene.add(stones);
 const valley=[],vIndices=[];
 for(let i=0;i<=420;i++){
  const z=trailStartZ+i*3.8,x=valleyTrailX(seed,z);
  for(const w of [-3.4,3.4])valley.push(x+w,baseGround(x+w,z)+.18,z);
  if(i){const k=i*2;vIndices.push(k-2,k,k-1,k-1,k,k+1);}
 }
 const vg=new T.BufferGeometry();vg.setAttribute('position',new T.Float32BufferAttribute(valley,3));vg.setIndex(vIndices);vg.computeVertexNormals();scene.add(new T.Mesh(vg,path.material));
 plantNorthernForest(seed,scene,ground,f);
 const approach=[],approachIndices=[];
 for(let j=0;j<=88;j++){
  const x=caveSpec.mouth+j*2.8,center=caveSpec.z+Math.max(0,x-630)*.3;
  for(const w of [-3.6,3.6]){const z=center+w;approach.push(x,ground(x,z)+.17,z);}
  if(j){const k=j*2;approachIndices.push(k-2,k,k-1,k-1,k,k+1);}
 }
 const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(approach,3));ag.setIndex(approachIndices);ag.computeVertexNormals();scene.add(new T.Mesh(ag,path.material));
 scene.add(hero.root);hero.root.position.copy(pos);
 let heading=0, pitch=.2, lod=-1, walked=0, won=false;
 function look(x,z){heading=Math.atan2(x-pos.x,pos.z-z);}
 const exit={x:entry[0],z:entry[2]};
 function valid(x,z){
  if(x<386||x>f.coast(-z)-7||z<-3989||z>-12)return false;
  if(x<caveSpec.mouth+.7&&x>caveSpec.back-16){const d=caveSection(x),off=Math.abs(z-d.z);if(off<d.half+21&&(x<caveSpec.back||off>=d.half-.70))return false;}
  return true;
 }
 function tick(dt,held,keys,live,onBack){
  if(keys.delete('e')){
   if(d2(pos,target)<5){const success=action();if(success&&!won){
    won=true;const old=final;final=makeRelicKit('final',seed,{active:true});final.position.copy(old.position);final.scale.copy(old.scale);scene.add(final);old.removeFromParent();
   }}
   else if(d2(pos,exit)<5){onBack();return;}
  }
  const turn=Number(held.has('arrowright'))-Number(held.has('arrowleft'));heading+=turn*dt*1.62;
  pitch=T.MathUtils.clamp(pitch+dt*(Number(held.has('arrowup'))-Number(held.has('arrowdown')))*.78,-.38,.50);
  const front=Number(held.has('w'))-Number(held.has('s')),strafe=Number(held.has('d'))-Number(held.has('a'));
  const pace=(held.has('shift')?8.6:6.1)*dt/(Math.hypot(front,strafe)||1);
  const dx=pace*(Math.sin(heading)*front+Math.cos(heading)*strafe),dz=pace*(-Math.cos(heading)*front+Math.sin(heading)*strafe);
  const nextX=pos.x+dx,nextZ=pos.z+dz,y=valid(nextX,nextZ)?ground(nextX,nextZ):Infinity;
  if(Number.isFinite(y)&&Math.abs(y-pos.y)<.04+.82*Math.hypot(dx,dz)){pos.set(nextX,y,nextZ);walked+=Math.hypot(dx,dz);}
  hero.root.position.copy(pos);
  if(front||strafe)hero.root.rotation.y=Math.atan2(dx,dz);
  if(live)hero.pose(dt,!!(front||strafe),999);
  c.position.set(pos.x-Math.sin(heading)*5,pos.y+2.6+pitch*5,pos.z+Math.cos(heading)*5);
  c.position.y=Math.max(c.position.y,ground(c.position.x,c.position.z)+.95);
  c.lookAt(pos.x+Math.sin(heading)*4,pos.y+1.42+pitch*3,pos.z-Math.cos(heading)*4);
  const dist=c.position.distanceTo(new T.Vector3(1125,425,-3625));
  const next=pos.z<-2810&&pos.x>460&&pos.x<1550?0:[550,725,900,1150,1450,1750,2200,2850,3800].filter(n=>dist>n).length;
  if(next!==lod){if(lod>=0)summitLevels[lod].visible=false;summitLevels[next].visible=true;lod=next;}
  const t=f.trail.nearest(pos.x,pos.z);
  notice(won?'Expedition complete':d2(pos,target)<5?'E · Activate the Final Relic':d2(pos,exit)<5?'E · Return to the coast | Follow the marked trail north':Math.ceil(f.trail.length-t.distance)+' m of trail to the summit');
 }
 return {tick,render(renderer){const aspect=innerWidth/innerHeight;if(aspect!==c.aspect){c.aspect=aspect;c.updateProjectionMatrix();}renderer.render(scene,c);},
  look:(x,z)=>{if(review)look(x,z);},aim:delta=>{heading+=delta*.0026;},
  snapshot:()=>({actor:pos.toArray(),entry,goal,walked,lod,ready:d2(pos,target)<5,trail:f.trail.points,total:f.trail.length,won}),
  dispose:()=>{hero.dispose();const gs=new Set(),ms=new Set();scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)for(const m of [].concat(o.material))ms.add(m);});for(const g of gs)g.dispose();for(const m of ms)m.dispose();}
 };
}
