// RG8 normalized bytes: use nearest texelFetch, reconstruct signed values,
// then interpolate distances. Do NOT texture-filter packed bytes directly.
export const sdfAtlasGLSL=`
uniform highp sampler2D sdfAtlas;
uniform ivec3 sdfSize;
uniform ivec2 sdfTile;
uniform int sdfColumns;
uniform vec3 sdfOrigin;
uniform float sdfStep, sdfBand;
float sdfVoxel(ivec3 p){
  ivec2 tile=ivec2(p.z%sdfColumns,p.z/sdfColumns);
  vec2 v=floor(texelFetch(sdfAtlas,tile*sdfTile+p.xy+ivec2(1),0).rg*255.+.5);
  return (dot(v,vec2(1.,256.))-32768.)*sdfBand/32767.;
}
float sdfDistance(vec3 localPosition){
  vec3 g=clamp((localPosition-sdfOrigin)/sdfStep,vec3(0.),vec3(sdfSize-ivec3(1)));
  ivec3 a=ivec3(floor(g)),b=min(a+ivec3(1),sdfSize-ivec3(1));vec3 u=fract(g);
  float z0=mix(mix(sdfVoxel(a),sdfVoxel(ivec3(b.x,a.y,a.z)),u.x),mix(sdfVoxel(ivec3(a.x,b.y,a.z)),sdfVoxel(ivec3(b.xy,a.z)),u.x),u.y);
  float z1=mix(mix(sdfVoxel(ivec3(a.xy,b.z)),sdfVoxel(ivec3(b.x,a.y,b.z)),u.x),mix(sdfVoxel(ivec3(a.x,b.yz)),sdfVoxel(b),u.x),u.y);
  return mix(z0,z1,u.z);
}
`;
export function uploadSDFAtlas(gl,a){
 if(a.width>gl.getParameter(gl.MAX_TEXTURE_SIZE)||a.height>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('Baked atlas exceeds this device texture limit');
 if(!(a.bytes instanceof Uint8Array)||a.bytes.length!==a.width*a.height*2)throw Error('Expected an RG8 atlas payload');
 const t=gl.createTexture(),align=gl.getParameter(gl.UNPACK_ALIGNMENT);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,a.width,a.height,0,gl.RG,gl.UNSIGNED_BYTE,a.bytes);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,align);
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 return t;
}
