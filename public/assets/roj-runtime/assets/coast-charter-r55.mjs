// One optional in-world cue; no input binding, prompt, reward, or save state.
export function fitCharterNotice({at,route,obstacles=[]}){
 if(route?.id!=='trail-1'||route.points.length<10)return null;
 const ids=route.points.map((q,i)=>[q,i]).filter(([q,i])=>q[0]>8&&q[0]<23&&i>=2&&i<route.points.length-2);
 for(const [p,i] of ids){
  const a=route.points[i-2],b=route.points[i+2],d=Math.hypot(b[0]-a[0],b[2]-a[2]);
  if(!d)continue;
  const tx=(b[0]-a[0])/d,tz=(b[2]-a[2])/d;
  for(const side of [-1,1])for(const offset of [2.38,2.75,3.10]){
   const x=p[0]-tz*side*offset,z=p[2]+tx*side*offset,g=at(x,z);
   if(!Number.isFinite(g.height)||g.wet||g.bridge)continue;
   const dMin=Math.min(Infinity,...obstacles.filter(k=>Number.isFinite(k.x)&&Number.isFinite(k.z)).map(k=>Math.hypot(x-k.x,z-k.z)-(k.r??0)));
   if(dMin<1.52)continue;
   if(Math.abs(at(x-tz*.68,z+tx*.68).height-at(x+tz*.68,z-tx*.68).height)>.40)continue;
   const sight={x:p[0]-tx*5.7,z:p[2]-tz*5.7};
   const dx=x-sight.x,dz=z-sight.z,l=dx*dx+dz*dz;
   const blocked=obstacles.some(o=>{
    const u=((o.x-sight.x)*dx+(o.z-sight.z)*dz)/l;
    if(u<.06||u>.94)return false;
    return Math.hypot(sight.x+dx*u-o.x,sight.z+dz*u-o.z)<Math.min(o.r??0,2.7)+.32;
   });
   if(blocked)continue;
   return {x,z,y:g.height,yaw:Math.atan2(sight.x-x,sight.z-z),side,offset,clear:dMin,sight,routePoint:{x:p[0],z:p[2]}};
  }
 }
 return null;
}
export function makeCharterNotice({at,route,obstacles},T){
 const f=fitCharterNotice({at,route,obstacles});if(!f)return null;
 const {Group,Mesh,Box,Plane,Standard,Basic,CanvasTexture}=T, g=new Group();
 g.name='R55 east road charter notice';g.position.set(f.x,f.y,f.z);g.rotation.y=f.yaw;g.userData.fit=f;
 const dark=new Standard({color:'#4c3626',roughness:.93}),trim=new Standard({color:'#88644a',roughness:.94});
 const beam=new Box(.13,2.07,.18),plank=new Box(2.49,.94,.17),ledge=new Box(2.59,.09,.22);
 for(const x of [-.88,.88]){const q=new Mesh(beam,dark);q.position.set(x,1,0);q.receiveShadow=true;g.add(q);}
 const slab=new Mesh(plank,dark);slab.position.set(0,1.58,0);slab.receiveShadow=true;g.add(slab);
 for(const y of [1.08,2.06]){const a=new Mesh(ledge,trim);a.position.set(0,y,0);g.add(a);}
 const c=document.createElement('canvas');c.width=720;c.height=264;const p=c.getContext('2d');
 const gradient=p.createLinearGradient(0,0,0,264);
 gradient.addColorStop(0,'#4f3426');gradient.addColorStop(.48,'#34261f');gradient.addColorStop(1,'#2a201c');
 p.fillStyle=gradient;p.fillRect(0,0,720,264);
 p.strokeStyle='#bca36c';p.lineWidth=4;p.strokeRect(15,14,690,235);
 p.strokeStyle='#bd956b29';
 for(let i=0;i<4;i++){p.beginPath();p.moveTo(7,i*66+25);p.lineTo(710,i*66+22);p.stroke();}
 // Read in the order the fork asks: place, landmark, distance.
 p.textAlign='center';p.fillStyle='#f4e3bc';p.font='bold 70px Georgia';
 p.fillText('EAST COAST',360,91);
 p.font='bold 35px Georgia';p.fillText('VIA STORM’S LATCH',360,153);
 p.strokeStyle='#bca36c';p.lineWidth=2;p.beginPath();p.moveTo(89,178);p.lineTo(631,178);p.stroke();
 p.font='bold 29px Georgia';p.fillText('LONGSHIP CHARTER  ·  2 KM',360,225);
 const tex=new CanvasTexture(c);tex.colorSpace='srgb';tex.anisotropy=4;
 const no=new Basic({map:tex,color:'#ffffff'}),geo=new Plane(2.34,.86);
 const front=new Mesh(geo,no);front.position.set(0,1.58,.091);g.add(front);
 g.dispose=()=>{for(const q of [beam,plank,ledge,geo,tex,dark,trim,no])q.dispose()};
 return g;
}
