export const departureProfiles=Object.freeze([
 {id:'latch',route:1,index:16,side:-1,shoulder:.75,file:'r42-latch-departure.glb'},
 {id:'echo',route:2,index:9,side:1,shoulder:.75,file:'r42-echo-departure.glb'},
 {id:'north',route:0,index:11,side:1,shoulder:.78,file:'r43-north-departure.glb'}
]);
const norm=(x,z)=>{const n=Math.hypot(x,z);return n>0?[x/n,z/n]:null;};
const dist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],p=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-p*dx,z-a[2]-p*dz);};
export function fitDeparture(profile,routes,height){
 const r=routes[profile.route],i=profile.index,p=r?.points[i],a=r?.points[i-1],b=r?.points[i+1];
 if(!p||!a||!b)return null;
 const unit=norm(b[0]-a[0],b[2]-a[2]);if(!unit)return null;
 const [dx,dz]=unit,x=p[0]+dz*(r.width+profile.shoulder)*profile.side,z=p[2]-dx*(r.width+profile.shoulder)*profile.side;
 const y=height(x,z);if(!Number.isFinite(y))return null;
 const angle=Math.atan2(-dx,-dz),width=.50,depth=.125;
 let clearance=Infinity;
 for(const f of routes.slice(0,3))for(let j=1;j<f.points.length;j++)for(const u of [-width,0,width])for(const zSide of [-depth,0,depth]){
  const X=x+Math.cos(angle)*u+Math.sin(angle)*zSide,Z=z-Math.sin(angle)*u+Math.cos(angle)*zSide;
  clearance=Math.min(clearance,dist(X,Z,f.points[j-1],f.points[j])-f.width);
 }
 if(clearance<.20)return null;
 const lift=height(x+.10,z)-height(x-.10,z);
 if(!Number.isFinite(lift)||Math.abs(lift)>.08)return null;
 return {...profile,x,y,z,angle,clearance,dry:true,forward:[dx,dz]};
}
