// R13 final color resolve. The CSS HUD never enters this texture.
const policies=Object.freeze({
 low:{mode:'fxaa',edge:.145,span:5,blend:.76},
 balanced:{mode:'fxaa',edge:.108,span:7,blend:.90},
 high:{mode:'fxaa',edge:.085,span:8,blend:1}
});
export function r13ResolvePolicy(tier='balanced',mode){
 const p=policies[tier]??policies.balanced;
 return {...p,mode:mode==='off'?'off':p.mode};
}
const vertex=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragment=`
 varying vec2 vUv;
 uniform sampler2D sourceColor;
 uniform vec2 texel;
 uniform float edgeMin,span,strength;
 float perceptual(vec3 rgb){return sqrt(max(0.,dot(max(rgb,vec3(0.)),vec3(.2126,.7152,.0722))));}
 void main(){
  vec4 original=texture2D(sourceColor,vUv);
  vec3 nw=texture2D(sourceColor,vUv+texel*vec2(-1.,1.)).rgb;
  vec3 ne=texture2D(sourceColor,vUv+texel*vec2(1.,1.)).rgb;
  vec3 sw=texture2D(sourceColor,vUv+texel*vec2(-1.,-1.)).rgb;
  vec3 se=texture2D(sourceColor,vUv+texel*vec2(1.,-1.)).rgb;
  float a=perceptual(nw),b=perceptual(ne),c=perceptual(sw),d=perceptual(se),m=perceptual(original.rgb);
  float hi=max(m,max(max(a,b),max(c,d))),lo=min(m,min(min(a,b),min(c,d)));
  vec3 color=original.rgb;
  if(hi-lo>max(.024,hi*edgeMin)){
   vec2 walk=vec2(-((a+b)-(c+d)), (a+c)-(b+d));
   float damp=max((a+b+c+d)*.023,.008);
   walk=clamp(walk/(min(abs(walk.x),abs(walk.y))+damp),-span,span)*texel;
   vec3 core=.5*(texture2D(sourceColor,vUv-walk/6.).rgb+texture2D(sourceColor,vUv+walk/6.).rgb);
   vec3 full=core*.5+.25*(texture2D(sourceColor,vUv-walk*.5).rgb+texture2D(sourceColor,vUv+walk*.5).rgb);
   float outside=perceptual(full);color=mix(color,outside<lo||outside>hi?core:full,strength);
  }
  gl_FragColor=vec4(color,original.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export function createR13FrameRenderer(T,renderer,{tier='balanced',mode}={}){
 const policy=r13ResolvePolicy(tier,mode);
 let width=0,height=0,fallback=false;
 if(policy.mode==='off')return {render:draw=>draw(),stats:()=>({mode:'off',postPasses:0}),dispose(){}};
 const gl=renderer.getContext();
 const halfFloat=gl.getExtension('EXT_color_buffer_float')!==null;
 // The game uses its canvas as the final LDR destination. Scene and volume
 // render in linear color here; the resolve applies the scene tone mapper
 // and then sRGB exactly once, on canvas output.
 const rt=new T.WebGLRenderTarget(2,2,{type:halfFloat?T.HalfFloatType:T.UnsignedByteType,colorSpace:T.LinearSRGBColorSpace,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const u={sourceColor:{value:rt.texture},texel:{value:new T.Vector2()},edgeMin:{value:policy.edge},span:{value:policy.span},strength:{value:policy.blend}};
 const material=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,depthTest:false,depthWrite:false,toneMapped:true});
 const geometry=new T.PlaneGeometry(2,2),plane=new T.Mesh(geometry,material),stage=new T.Scene(),camera=new T.Camera(),drawing=new T.Vector2();
 plane.frustumCulled=false;stage.add(plane);
 function render(draw){
  if(fallback){draw();return;}
  const prior=renderer.getRenderTarget();
  // Don't post-process nested consumers such as an offscreen probe camera.
  if(prior!==null){draw();return;}
  renderer.getDrawingBufferSize(drawing);
  const w=Math.max(2,Math.floor(drawing.x)),h=Math.max(2,Math.floor(drawing.y));
  const resized=w!==width||h!==height;
  if(resized){rt.setSize(w,h);width=w;height=h;u.texel.value.set(1/w,1/h);}
  renderer.setRenderTarget(rt);
  try{
   if(resized){
    fallback=gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE;
   }
   if(!fallback)draw();
  }finally{renderer.setRenderTarget(prior);}
  if(fallback)draw();else renderer.render(stage,camera);
 }
 return {render,stats:()=>({mode:fallback?'canvas-fallback':policy.mode,width,height,postPasses:fallback?0:1,edgeThreshold:policy.edge,halfFloat}),dispose(){rt.dispose();material.dispose();geometry.dispose();}};
}
