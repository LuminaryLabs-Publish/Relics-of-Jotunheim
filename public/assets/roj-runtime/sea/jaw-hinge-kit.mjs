const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ease=x=>{const u=clamp(x);return u*u*(3-2*u)};
export const hingeContract=Object.freeze({pivotY:9,pivotZ:-51,radiansAtFull:1.08,midlineX:0});
export function solveJawHinge(gape){
 const w=clamp(Number.isFinite(gape)?gape:0),r=w*hingeContract.radiansAtFull;
 return {r,gape:w,c:Math.cos(r),s:Math.sin(r),y:hingeContract.pivotY,z:hingeContract.pivotZ};
}
export function rotateLower(y,z,h){
 const dy=y-h.y,dz=z-h.z;return [h.y+dy*h.c-dz*h.s,h.z+dy*h.s+dz*h.c];
}
// Exterior only: leave the authored lip aperture and swept cavity untouched.
export function shapeOuterJaw(x,y,z,a,g){
 const h=solveJawHinge(g),s=Math.sin(a),c=Math.cos(a),back=ease((z+87)/39);
 const lower=ease((-s-.04)/.66),upper=ease((s-.13)/.65),lateral=Math.abs(c);
 const front=ease((z-3)/31), [hy,hz]=rotateLower(y,z,h);
 // Treat the jaw pose as an underlying bone; keep the fat pad and wrapped lip on the existing surface.
 const lever=.115*back*lower*(1-.63*front);
 const bendY=(hy-y)*lever,bendZ=(hz-z)*lever;
 const snout=front*upper*(27.+3.*Math.pow(lateral,.7));
 const closed=1-ease(g/.34),chin=front*lower*(7.+5.2*g)*(1-.68*closed);
 const temple=back*(1-front)*upper;
 const cheekCut=38.*front*g*lateral**3.5;
 return [x*(1-.19*front*(.55+.45*upper)),y+bendY-chin-6.4*temple+front*lower*6.2*closed,z+bendZ+snout+front*lower*(9.0-2.0*g+17.6*closed)-cheekCut];
}

// Pull the near lip corners back toward their hinge in the posed display lining.
// The unchanged analytic clearanceAt contract remains authoritative for gameplay.
export function recessVisibleCorner(point,a,g,lipStation){
 const x=Math.abs(Math.cos(a)), behind=point[2], mask=ease((lipStation+39)/73);
 const depth=41*g*ease((x-.47)/.53)*mask;
 return [point[0],point[1],behind-depth];
}

// Presentation contour only. A tall ellipsoidal mouth with tapered muzzle ends
// replaces the square tunnel appearance without changing clearanceAt or neck sockets.
export function silhouetteOralProfile(p,z){
 const weight=ease((z+39)/68);
 return {...p,exponent:p.exponent+(2.27-p.exponent)*weight};
}

// Decorative sphincter/floor beyond the witnessed transit band. Fold it inward
// where the back-skull dips toward the cervical ring; do not touch the aperture.
export function seatDeepGullet(point,a,g,z){
 if(z>=-69||z<=-102)return point;
 const band=ease((-69-z)/12)*ease((z+102)/15);
 const ventral=ease((-.17-Math.sin(a))/.63);
 return [point[0],point[1]+7.3*g*band*ventral,point[2]];
}

// Closed mouth rolls against a common forward contact line. Length is introduced
// over a short band then vanishes before the staged half-open or transit poses.
export function seatClosedLip(point,a,g,z){
 const closed=1-ease(g/.34), near=ease((z+5)/39), s=Math.sin(a);
 const contact=closed*near;
 if(contact===0)return point;
 return [point[0],point[1]+(.9*Math.max(0,-s)-.65*Math.max(0,s))*contact,point[2]+(14+3.5*Math.cos(a)**2)*contact];
}
