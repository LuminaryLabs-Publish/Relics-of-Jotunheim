// Vertical strokes are composited into the fog/full-scene resolve, not drawn on meshes.
export const paintUniforms=`
uniform float r29Amount, r29Density;
uniform mat4 r29ClipToEye,r29EyeToWorld,r29WorldToClip;
uniform vec4 r29Keep[12];
uniform vec2 r29Size;
float r29hash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
vec3 r29world(vec2 uv,float d){
 vec4 eye=r29ClipToEye*vec4(uv*2.-1.,d*2.-1.,1.);
 return (r29EyeToWorld*vec4(eye.xyz/eye.w,1.)).xyz;
}
vec3 r29paint(vec3 lit){
 float raw=texture2D(sceneDepth,vUv).r;
 if(raw>.99999)return lit;
 float dist=linearDepth(raw);
 if(dist>52.||dist<.55)return lit;
 for(int i=0;i<12;i++){
  vec4 box=r29Keep[i];if(vUv.x>=box.x&&vUv.y>=box.y&&vUv.x<=box.z&&vUv.y<=box.w)return lit;
 }
 vec2 px=1./r29Size;
 vec3 world=r29world(vUv,raw);
 vec3 dx=dFdx(world),dy=dFdy(world),axis=abs(cross(dx,dy));
 float north=linearDepth(texture2D(sceneDepth,vUv+vec2(0.,2.)*px).r);
 float south=linearDepth(texture2D(sceneDepth,vUv-vec2(0.,2.)*px).r);
 float west=linearDepth(texture2D(sceneDepth,vUv-vec2(2.,0.)*px).r);
 float east=linearDepth(texture2D(sceneDepth,vUv+vec2(2.,0.)*px).r);
 float jump=max(max(abs(north-dist),abs(south-dist)),max(abs(west-dist),abs(east-dist)));
 float edge=1.-smoothstep(max(.14,dist*.032),max(.33,dist*.075),jump);
 if(edge<.025)return lit;
 float face=axis.y>=max(axis.x,axis.z)?0.:(axis.x>axis.z?1.:2.);
 vec2 plane=face<.5?world.xz:face<1.5?world.zy:world.xy;
 float across=face<.5?world.y:face<1.5?world.x:world.z;
 // World-cell placement is deterministic. Offsets are independently jittered inside
 // each cell; only the centres are world-relative. The stroke itself is vertical in pixel space.
 float span=.192*sqrt(15000./r29Density);
 vec2 offset=vec2(13.335,47.193),key=floor(plane/span+offset);
 float layer=floor(across/1.7);
 float opacity=0.;vec2 warpDirection=vec2(0.);
 // Stroke coverage follows presentation size; the bend is separately capped in source pixels.
 float scale=clamp(r29Size.y/720.,.65,3.);
 for(int i=0;i<4;i++){
  vec2 cell=key+vec2(float(i%2),float(i/2))-vec2(1.);
  vec2 jitter=vec2(r29hash(vec3(cell,layer+2.)),r29hash(vec3(cell,layer+9.)));
  vec2 p=(cell+.18+jitter*.64-offset)*span;
  vec3 anchor=face<.5?vec3(p.x,across,p.y):face<1.5?vec3(across,p.y,p.x):vec3(p,across);
  vec4 clip=r29WorldToClip*vec4(anchor,1.);
  if(clip.w<=.01)continue;
  vec2 uv=clip.xy/clip.w*.5+.5;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)continue;
  float rd=texture2D(sceneDepth,uv).r,anchorDepth=linearDepth(rd);
  if(rd>.99999||abs(anchorDepth-dist)>max(.30,dist*.055))continue;
  vec2 amount=(vUv-uv)*r29Size;
  float pick=r29hash(vec3(cell,layer+22.));
  float width=mix(.80,2.35,pick)*scale;
  float height=mix(3.5,13.,jitter.y)*scale*(1.-.36*smoothstep(12.,40.,dist));
  float lean=.12*(jitter.x-.5);
  float brushX=abs(amount.x-amount.y*lean);
  float brushY=abs(amount.y);
  float body=(1.-smoothstep(width*.30,width+.35,brushX))*(1.-smoothstep(height*.35,height,brushY));
  float grain=(.76+.24*sin(amount.y*.48+jitter.x*6.283))*body;
  if(grain>opacity){
   opacity=grain;
   // A centre supplies placement and orientation, never replacement colour.
   float bend=sin(amount.y/max(height,1.)*2.2+jitter.x*6.283);
   warpDirection=vec2(bend*(pick>.5?1.:-1.),.28*(jitter.y-.5));
  }
 }
 float roll=(1.-smoothstep(25.,52.,dist))*smoothstep(.55,2.0,dist);
 float stroke=opacity*edge*roll;
 if(stroke<.012)return lit;
 // Subpixel bend. Keep the original fog/lighting and only add the local colour difference.
 vec2 displacement=warpDirection*min(1.25,.48+.00036*r29Size.y)*stroke*r29Amount;
 vec2 displaced=clamp(vUv+displacement*px,px*.5,1.-px*.5);
 float displacedRaw=texture2D(sceneDepth,displaced).r;
 bool sameSurface=displacedRaw<.99999&&abs(linearDepth(displacedRaw)-dist)<max(.045,dist*.018);
 vec3 warped=sameSurface?max(vec3(0.),lit+texture2D(image,displaced).rgb-texture2D(image,vUv).rgb):lit;
 // Rec.709 grayscale in linear colour changes chroma, not this sample's luminance.
 float luma=dot(warped,vec3(.2126,.7152,.0722));
 return mix(warped,vec3(luma),min(.55,stroke*r29Amount*.93));
}
`;
export const density = s => [10000,15000,20000].includes(Number(s)) ? Number(s) : 0;
export function makePaint(t, m, M, J, E, T, enabled){
 const config=globalThis.location?.search?new URLSearchParams(location.search):new URLSearchParams();
 let current=enabled?density(config.get('paint')):0;
 const strength=config.get('paintStrength')==='low'?.32:config.get('paintStrength')==='high'?.68:.50;
 const u=M.uniforms,e=value=>({value});
 Object.assign(u,{r29Amount:e(0),r29Density:e(15000),r29ClipToEye:e(new T),r29EyeToWorld:e(new T),
  r29WorldToClip:e(new T),r29Size:e(new E),r29Keep:e(Array.from({length:12},()=>new m(2,2,-2,-2)))});
 if(!enabled)return {frame:()=>{},render:draw=>draw(),stats:()=>({density:0,mode:'off'})};
 const g=t.getContext(),ext=config.get('review')==='1'?g.getExtension('EXT_disjoint_timer_query_webgl2'):null;
 const samples=[],pending=[];let yes=false;
 const set=value=>{current=density(value);return current;};
 const project=new J();
 const api={
  set,
  frame(camera,w,h){
   yes=!!current;u.r29Amount.value=yes?strength:0;
   if(!yes)return;
   u.r29Density.value=current;
   u.r29ClipToEye.value.copy(camera.projectionMatrixInverse);
   u.r29EyeToWorld.value.copy(camera.matrixWorld);
   u.r29WorldToClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   u.r29Size.value.set(w,h);
   let i=0;
   for(const p of globalThis.rojPaintTextAreas??[]){
    if(i===12)break;
    const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
    for(const px of [-.53,.53])for(const py of [-.30,.30])for(const z of [-.10,.10]){
     project.set(p.x+Math.cos(p.angle)*px+Math.sin(p.angle)*z,p.y+1.52+py,p.z-Math.sin(p.angle)*px+Math.cos(p.angle)*z).project(camera);
     if(project.z< -1||project.z>1)continue;
     const uv=[project.x*.5+.5,project.y*.5+.5];
     for(let j=0;j<2;j++){min[j]=Math.min(min[j],uv[j]);max[j]=Math.max(max[j],uv[j]);}
    }
    if(max[0]<0||min[0]>1||max[1]<0||min[1]>1)continue;
    u.r29Keep.value[i++].set(min[0]-3/w,min[1]-3/h,max[0]+3/w,max[1]+3/h);
   }
   for(;i<12;i++)u.r29Keep.value[i].set(2,2,-2,-2);
  },
  render(draw){
   if(!ext){draw();return;}
   while(pending.length&&g.getQueryParameter(pending[0].q,g.QUERY_RESULT_AVAILABLE)){
    const {q,label}=pending.shift();
    if(!g.getParameter(ext.GPU_DISJOINT_EXT))samples.push({density:label,resolveGpuMs:g.getQueryParameter(q,g.QUERY_RESULT)/1e6});
    g.deleteQuery(q);if(samples.length>170)samples.shift();
   }
   if(pending.length>7){draw();return;}
   const q=g.createQuery();
   try{g.beginQuery(ext.TIME_ELAPSED_EXT,q);draw();}finally{g.endQuery(ext.TIME_ELAPSED_EXT);pending.push({q,label:current});}
  },
  stats:()=>({density:current,nominal:true,mode:yes?'screen-space':'off',style:'detail-retaining desaturation',sourceSize:[u.r29Size.value.x,u.r29Size.value.y],maxBendPx:1.25,strength,gpuTimer:!!ext,samples:samples.slice(),areaCount:globalThis.rojPaintTextAreas?.length??0}),
  dispose(){for(const p of pending.splice(0))g.deleteQuery(p.q);}
 };
 if(config.get('review')==='1')globalThis.rojPaintReview={set,stats:api.stats};
 return api;
}
export function wantsPaint(){
 const p=new URLSearchParams(globalThis.location?.search??'');
 return !!density(p.get('paint'))||p.get('paintReview')==='1'&&p.get('review')==='1';
}
