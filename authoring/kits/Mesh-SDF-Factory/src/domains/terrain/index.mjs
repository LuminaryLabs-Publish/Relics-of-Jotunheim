// Terrain height samples are tied to global grid coordinates. This does not
// turn the world's height surface into an expensive dense 3D object bake.
const finite=Number.isFinite;
export function bakeHeightTile({tile=[0,0],cells=32,spacing=1,heightAt}){
 if(!tile.every(Number.isInteger)||tile.length!==2||!Number.isInteger(cells)||cells<2||cells>1024||!finite(spacing)||spacing<=0||typeof heightAt!=='function')throw Error('Invalid terrain lattice');
 const width=cells+1,origin=[tile[0]*cells*spacing,tile[1]*cells*spacing],samples=new Float32Array(width*width);
 for(let z=0;z<width;z++)for(let x=0;x<width;x++){
  const wX=(tile[0]*cells+x)*spacing,wZ=(tile[1]*cells+z)*spacing,v=heightAt(wX,wZ);
  if(!finite(v))throw Error('Terrain height function returned a non-finite value');
  samples[x+width*z]=v;
 }
 return {format:'heighttile-f32-le',origin,tile:[...tile],width,cells,spacing,units:'world units',samples,overhangs:'separate signed sparse field patch references only'};
}
