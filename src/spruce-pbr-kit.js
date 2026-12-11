// Dielectric bark: continuous object-space grain steered by welded vertex fibers.
import * as T from 'three';
import {octaveNoise} from './kit-noise.js';
let packed;
function barkGrain(){
 if(packed)return packed;
 const n=128, pixels=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  // Torus harmonics wrap without a border; long ridges and smaller broken scales.
  const px=x/n,py=y/n,tx=px*2*Math.PI,ty=py*2*Math.PI;
  const drift=octaveNoise(59,1.3*Math.cos(ty),1.3*Math.sin(ty),3);
  const scale=octaveNoise(61,Math.cos(tx)*1.73+Math.cos(ty)*.71,Math.sin(tx)*1.73+Math.sin(ty)*.71,4);
  const ridge=(.5+.5*Math.sin(10*tx+drift*2.1+scale*1.4))**5;
  const plates=.5+.5*Math.sin(6*ty+2.4*Math.sin(3*tx)+scale*1.65);
  const fine=.5+.5*octaveNoise(233,Math.cos(tx)*4+Math.sin(ty)*2,Math.sin(tx)*4+Math.cos(ty)*2,4);
  const i=(x+n*y)*4;
  pixels[i]=Math.round(255*(.63+.19*scale-.23*ridge+.08*fine-.10*ridge*plates));
  pixels[i+1]=Math.round(255*(.77+.14*ridge+.075*plates+.045*(fine-.5)));
  pixels[i+2]=Math.round(255*(.47+.14*scale-.31*ridge+.10*fine));
  pixels[i+3]=255;
 }
 packed=new T.DataTexture(pixels,n,n,T.RGBAFormat);
 packed.wrapS=packed.wrapT=T.RepeatWrapping;packed.magFilter=T.LinearFilter;
 packed.minFilter=T.LinearMipmapLinearFilter;packed.generateMipmaps=true;packed.needsUpdate=true;
 return packed;
}
export function barkMaterial(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:0});
 mat.name='Spruce Bark · Fiber PBR';mat.userData={geometryIndependent:true,roughness:true,detailNormal:true,triplanar:true};
 mat.customProgramCacheKey=()=> 'roj-fiber-bark-v3';
 mat.onBeforeCompile=s=>{
  s.uniforms.barkPack={value:barkGrain()};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n attribute vec3 woodFiber; varying vec3 barkP; varying vec3 barkF; varying vec3 barkN;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n barkP=position; barkF=woodFiber; barkN=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   uniform sampler2D barkPack;
   varying vec3 barkP; varying vec3 barkF; varying vec3 barkN;
   vec3 barkSample(){
    vec3 f=normalize(barkF);
    vec3 p=(barkP-f*dot(barkP,f)*.89)*5.2;
    vec3 w=pow(abs(normalize(barkN)),vec3(3.)); w/=max(dot(w,vec3(1.)),.001);
    return texture2D(barkPack,p.zy,.33).rgb*w.x+texture2D(barkPack,p.xz,.33).rgb*w.y+texture2D(barkPack,p.xy,.33).rgb*w.z;
   }
  `).replace('#include <map_fragment>','#include <map_fragment>\n vec3 barkTex=barkSample(); diffuseColor.rgb*=.57+.62*barkTex.r;')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=barkTex.g;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 bx=dFdx(-vViewPosition),by=dFdy(-vViewPosition);
     vec3 br=cross(by,normal),bu=cross(normal,bx);
     float bd=dot(bx,br);
     float barkDetail=1.-smoothstep(.013,.105,length(bx)+length(by));
     normal=normalize(max(abs(bd),.000001)*normal-(.0026*barkDetail)*sign(bd)*(dFdx(barkTex.b)*br+dFdy(barkTex.b)*bu));
    `);
 };
 return mat;
}
