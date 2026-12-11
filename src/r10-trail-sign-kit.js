import * as T from 'three';
export function mountTrailSigns(root,route,world){
 const group=new T.Group();group.name='R10 • homeward trail markers';root.add(group);
 const metal=new T.MeshStandardMaterial({color:'#3e504d',roughness:.76,metalness:.34});
 const wood=new T.MeshStandardMaterial({color:'#39342d',roughness:.94,metalness:0});
 const light=new T.MeshStandardMaterial({color:'#9dd8d7',emissive:'#357a7a',emissiveIntensity:.45,roughness:.52});
 const post=new T.CylinderGeometry(.066,.091,1.86,7),frame=new T.BoxGeometry(.96,.51,.12),marker=new T.OctahedronGeometry(.13);
 const faces=new Map(),groupAxis=new T.Vector3(0,1,0);
 function label(title,detail){
  const key=title+':'+detail;if(faces.has(key))return faces.get(key);
  const can=Object.assign(document.createElement('canvas'),{width:512,height:260}),g=can.getContext('2d');
  g.fillStyle='#1a2524';g.fillRect(0,0,512,260);g.strokeStyle='#91b9b3';g.lineWidth=12;g.strokeRect(15,15,482,230);
  g.font='bold 67px sans-serif';g.textAlign='center';g.fillStyle='#edf4db';g.fillText(title,256,112);
  g.font='bold 35px sans-serif';g.fillStyle='#a8dddd';g.fillText(detail,256,181);
  const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map:tex,side:T.FrontSide});faces.set(key,mat);return mat;
 }
 const face=new T.PlaneGeometry(.87,.45);
 for(const p of [...route.boards,...(route.downstreamBoards??[])]){
  const isGate=p.role==='timberline',sign=new T.Group();sign.name='Return marker • '+p.role;
  sign.position.set(p.x,p.y-.025,p.z);
  sign.quaternion.setFromAxisAngle(groupAxis,p.angle);
  const stem=new T.Mesh(post,wood),back=new T.Mesh(frame,metal),gem=new T.Mesh(marker,light);
  stem.position.y=.92;back.position.y=1.52;gem.position.y=1.98;
  sign.add(stem,back,gem);
  // The campward label is read by a player arriving from north; the reverse names the wilds.
  for(const [signZ,title,detail] of [[-1,'CAMP',isGate?'TIMBERLINE':'CROSSING'],[1,'WILDS',isGate?'NORTH TRAIL':p.route?'RIDGE TRAIL':'CROSSING']]){
   const m=new T.Mesh(face,label(title,detail));
   m.position.set(0,1.52,.064*signZ);m.rotation.y=signZ<0?Math.PI:0;sign.add(m);
  }
  group.add(sign);
 }
 const total=group.children.length,target=new T.Mesh(marker,light);
 target.visible=false;target.name='R10 • active road-home cue';group.add(target);
 return {total,showTarget(position){
  target.visible=Boolean(position);if(!position)return;
  const ground=world.at(position.x,position.z);
  target.position.set(position.x,ground.height+1.08,position.z);
 }};
}
