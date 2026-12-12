// Geometry of a thin water film, not another water body. No new source of volume
// or timing: the same conservative cup's throat discharge wets these ribbons.
export function createThroatFallSheet(T,worm){
 const N=12,M=9,capacity=N*M*2,pos=new Float32Array(capacity*3),uv=new Float32Array(capacity*2),idx=[];
 for(let j=0;j<N;j++)for(let i=0;i<M;i++)for(let k=0;k<2;k++){
  const o=j*M*2+i*2+k;
  uv[o*2]=k;uv[o*2+1]=i/(M-1);
  if(i&&k===0)idx.push(o-2,o-1,o,o,o-1,o+1);
 }
 const g=new T.BufferGeometry();g.setIndex(idx);
 const position=new T.BufferAttribute(pos,3);position.setUsage(T.DynamicDrawUsage);g.setAttribute('position',position);
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 const u={fallTime:{value:0},gate:{value:0},discharge:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`
  varying vec2 fuv;varying vec3 w;
  void main(){fuv=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`
  varying vec2 fuv;varying vec3 w; uniform float fallTime,gate,discharge;
  void main(){
   float x=fuv.x;float y=fuv.y;
   float alpha=(1.-smoothstep(.68,1.,abs(x*2.-1.)))*(1.-smoothstep(.63,1.,y));
   float grain=sin(x*13.+w.x*.012+w.z*.009);
   float stretched=y*34.-fallTime*(6.8+3.4*discharge)+2.3*x+.45*grain;
   float bright=smoothstep(-.42,.86,sin(stretched))*(.53+.47*sin(x*14.+1.2*sin(y*4.)));
   float crest=1.-smoothstep(0.,.25,y);
   vec3 c=mix(vec3(.075,.28,.32),vec3(.48,.72,.75),.16+.36*bright+.26*crest);
   gl_FragColor=vec4(c,alpha*gate*(.21+.33*bright+.18*crest));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const mesh=new T.Mesh(g,mat);mesh.name='Throat · discharge-driven falling water threads';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;worm.root.add(mesh);
 const from=new T.Vector3(),surface=new T.Vector3(),inv=new T.Matrix4(),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),sm=x=>{const t=clamp(x);return t*t*(3-2*t)};
 let receipt={count:0};
 function pose({t,pool,waterAt,mouthGape}){
  const f=pool?.fluid;
  const gate=f?sm((f.open-.52)/.40)*sm((mouthGape-.32)/.46)*sm(f.inflow*6.1)*(1-sm((1-f.remaining-.89)/.11)):0;
  mesh.visible=gate>.012;
  receipt={count:mesh.visible?N:0,gate,flux:f?.inflow??0,topOvershoot:0,maxRelativeRadial:0};
  if(!mesh.visible)return;
  u.fallTime.value=t;u.gate.value=gate;u.discharge.value=clamp(f.inflow*7);
  worm.root.updateWorldMatrix(true,false);inv.copy(worm.root.matrixWorld).invert();
  const opening=worm.aperture(),cut=.15+.62*sm((f.open-.82)/.175)*sm((1-f.remaining-.14)/.56);
  for(let j=0;j<N;j++){
   const a=(j+.25*Math.sin(j*3.2))*Math.PI*2/N,width=.033+.013*Math.sin(j*9.1);
   for(let k=0;k<2;k++){
    const p=a+(k===0?-1:1)*width;
    from.set(opening.x+opening.halfWidth*cut*Math.cos(p),opening.centerY+(opening.yMax-opening.yMin)*.5*cut*Math.sin(p),34);
    const startX=from.x,startY=from.y;
    worm.root.localToWorld(from);
    const height=waterAt(from.x,from.z);
    surface.set(from.x,height,from.z).applyMatrix4(inv);
    const start=clamp(surface.z,-107,38);
    receipt.topOvershoot=Math.max(receipt.topOvershoot,start-surface.z);
    const end=Math.max(-133,start-67-10*Math.sin(j*2.3));
    for(let i=0;i<M;i++){
     const v=i/(M-1),z=start+(end-start)*v,ref=worm.clearanceAt(Math.min(34,z))??opening;
     // Keep each strip on the way down the cup and inside measured oral profile.
     // A wet strand narrows, accelerating away from the rim much like a curtain.
     const r=cut*(1-.48*sm(v)),pa=p+.11*v, taper=1-.26*v;
     const radius=r*taper;
     const insideX=ref.x+ref.halfWidth*radius*Math.cos(pa);
     const insideY=ref.centerY+(ref.yMax-ref.yMin)*.5*radius*Math.sin(pa);
     const t=sm(Math.min(1,v*4));const x=startX+(insideX-startX)*t,y0=startY+(insideY-startY)*t;
     receipt.maxRelativeRadial=Math.max(receipt.maxRelativeRadial,Math.hypot((x-ref.x)/ref.halfWidth,(y0-ref.centerY)/((ref.yMax-ref.yMin)*.5)));
     position.setXYZ(j*M*2+i*2+k,x,y0,z);
    }
   }
  }
  position.needsUpdate=true;
 }
 return {mesh,pose,inspect:()=>receipt};
}
