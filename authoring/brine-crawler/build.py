"""Relics R15: Brine Crawler. Blender 4.3 headless, all meshes and maps authored here."""
import bpy, math, os, json, sys, bmesh
from mathutils import Vector, noise
from collections import deque
from math import sin, cos, exp, pi, sqrt
from pathlib import Path
OUT=Path(os.environ.get('BRINE_OUT','artifacts/r15')).resolve(); OUT.mkdir(parents=True,exist_ok=True)
os.chdir(OUT)
bpy.ops.wm.read_factory_settings(use_empty=True)
print("Start authoring",flush=True)
parts=[]
def active(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def lump(c,s,tilt=0,bag=parts):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=c)
 o=bpy.context.object;o.scale=s;o.rotation_euler.x=tilt
 bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
 bag.append(o);return o
def tube(label,sections,bag=parts,n=22):
 # Cross sections perpendicular to centerline with a noncircular local frame.
 v=[];f=[]
 for i,(c,w,d) in enumerate(sections):
  c=Vector(c);t=(Vector(sections[min(i+1,len(sections)-1)][0])-Vector(sections[max(i-1,0)][0])).normalized()
  x=Vector((1,0,0));x-=t*x.dot(t)
  if x.length<.05:x=Vector((0,1,0));x-=t*x.dot(t)
  x.normalize();y=t.cross(x)
  for j in range(n):
   a=j*2*pi/n;v.append(c+x*cos(a)*w+y*sin(a)*d)
 for i in range(len(sections)-1):
  for j in range(n): a=i*n+j;b=i*n+(j+1)%n;f.append((a,b,b+n,a+n))
 f += [tuple(reversed(range(n))), tuple(range((len(sections)-1)*n,len(sections)*n))]
 mesh=bpy.data.meshes.new(label);mesh.from_pydata(v,[],f);mesh.update()
 o=bpy.data.objects.new(label,mesh);bpy.context.collection.objects.link(o);bag.append(o);return o
def scute(c,w,l,h,side,index):
 # Crocodilian osteoderm: wide at its embedded root; receding, split ridge at tip.
 x,y,z=c;v=[];n=18
 for k,(r,dz,dy) in enumerate([( .86,-.061,.015),(1.,-.022,0),(.80,.029,-.013),(.53,.064,-.027),(.22,.086,-.044),(.04,.10,-.056)]):
  for j in range(n):
   a=2*pi*j/n
   X=math.copysign(abs(cos(a))**.81,cos(a));Y=math.copysign(abs(sin(a))**.88,sin(a))
   v.append((x+w*r*X+side*h*.20*k/5, y+l*r*Y+dy, z+dz*h/.10+ .011*r*cos(2*a+index*.82)))
 faces=[tuple(reversed(range(n)))]
 for k in range(5):
  for j in range(n):
   a=k*n+j; b=k*n+(j+1)%n
   faces.append((a,b,b+n,a+n))
 faces.append(tuple(range(n*5,n*6)))
 me=bpy.data.meshes.new('Osteoderm shield');me.from_pydata(v,[],faces);me.update()
 o=bpy.data.objects.new('Osteoderm shield',me);bpy.context.collection.objects.link(o);parts.append(o)
def sph(v, center, widths):
 return sum(((v[i]-center[i])/widths[i])**2 for i in range(3))
def P(x):return max(0,min(1,x))
def smooth(x):x=P(x);return x*x*(3-2*x)
# 01 silhouette: a low coastal reptile, deep forward shoulder and tucked abdomen.
tube('Torso contours',[
 ((0,-.64,.52),.075,.08),((0,-.54,.55),.238,.17),((0,-.34,.63),.34,.235),
 ((0,-.12,.66),.385,.285),((0,.15,.65),.39,.27),((0,.39,.61),.355,.238),
 ((0,.55,.57),.271,.191),((0,.69,.51),.164,.127),((0,.75,.48),.067,.067)])
tube('Tail profile',[
 ((0,-.43,.54),.234,.144),((-.012,-.65,.50),.18,.124),((-.04,-.84,.43),.125,.099),
 ((-.115,-1.08,.354),.082,.076),((-.21,-1.31,.329),.049,.05),
 ((-.328,-1.51,.360),.025,.030),((-.39,-1.64,.418),.009,.014),((-.397,-1.67,.431),.003,.004)])
tube('Cranium and beak',[
 ((0,.49,.57),.22,.153),((0,.64,.597),.245,.165),((0,.765,.595),.232,.171),
 ((0,.883,.548),.21,.136),((0,1.02,.50),.17,.105),((0,1.135,.491),.13,.078),
 ((0,1.215,.483),.089,.058),((0,1.238,.48),.03,.031)])
tube('Mandibular contour',[
 ((0,.648,.472),.168,.08),((0,.811,.435),.192,.082),((0,.974,.423),.154,.062),
 ((0,1.129,.42),.111,.047),((0,1.203,.434),.072,.047)])
# 02 muscle chains wrap onto real bent limbs with inseparable toes.
legs=[]
for side in (-1,1):
 for front in (True,False):
  S=lambda x,y,z:(side*x,y,z)
  pts=([S(.221,.365,.625),S(.43,.305,.408),S(.504,.477,.19),S(.529,.55,.066)] if front else
       [S(.203,-.365,.568),S(.443,-.245,.364),S(.517,-.487,.194),S(.557,-.421,.062)])
  h,k,a,ank=pts; legs.append((side,front,pts))
  if front:
   sec=[(h,.15,.145),(S(.322,.348,.542),.158,.142),(S(.391,.315,.46),.128,.113),(k,.105,.101),
    (S(.474,.397,.293),.074,.081),(a,.059,.059),(ank,.072,.05)]
  else:
   sec=[(h,.18,.137),(S(.333,-.304,.49),.158,.143),(S(.391,-.258,.422),.126,.114),(k,.106,.094),
    (S(.481,-.367,.274),.074,.073),(a,.06,.058),(ank,.074,.049)]
  tube('Bent fore/hind limb',sec)
  for i in range(4):
   px=abs(ank[0])+(-.061+i*.041); py=ank[1]
   depth=[.121,.177,.162,.120][i]+(.031 if front else 0); spread=(-.045+i*.028)
   tube('Integrated digit',[(S(px,py-.038,.067),.033,.037),(S(px,py+.023,.055),.032,.027),
    (S(px+spread*.62,py+depth*.64,.039),.022,.022),(S(px+spread,py+depth,.027),.012,.014)])
# 03 topographic armor, contoured brow and embedded sockets.
for side in (-1,1):
 lump((side*.16,.794,.673),(.083,.131,.053),-.23)
 lump((side*.157,.905,.571),(.051,.09,.048),-.16)
 # Primary armor, low asymmetric sweeps on the shoulders (fused into skin).
 for i in range(9):
  y=.475-i*.127; z=.887-.095*((y+.06)/.62)**2 + .012*cos(i*2.1)
  x=side*(.086+.017*cos(1.4*i+side))
  scute((x,y,z-.022),.086,.102,(.109 if i<6 else .068)*(1+.14*cos(i+side)),side,i)
 for i in range(7):
  y=.385-i*.141; z=.787-.063*((y+.05)/.61)**2
  scute((side*.255,y,z-.012),.076,.090,.059*(1+.21*cos(i*.92+side)),side,i+9)
 # Crest roots imply the shell brow from the original; they taper toward the nape.
 tube('Swept brow ridge',[
  ((side*.168,.773,.696),.067,.03),((side*.163,.721,.753),.054,.041),
  ((side*.156,.659,.796),.038,.034),((side*.15,.617,.802),.012,.014),((side*.141,.607,.795),.003,.004)])
print("Anatomy authored",len(parts),flush=True)
active(parts[0])
for o in parts:o.select_set(True)
bpy.ops.object.join();skin=bpy.context.object;skin.name='Brine Crawler · continuous skinned hide'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
skin.data.remesh_voxel_size=.0105
print("Fuse sculpt",flush=True)
bpy.ops.object.voxel_remesh()
print("Sculpt fused",len(skin.data.vertices),flush=True)
sm=skin.modifiers.new('Relax fused anatomical transitions','SMOOTH');sm.factor=.98;sm.iterations=12;bpy.ops.object.modifier_apply(modifier=sm.name)
# Preserve a high surface density for the carved features before final reduction.
eyeCenters=[Vector((s*.212,.822,.633)) for s in (-1,1)]
nostrils=[(s*.090,1.164,.532) for s in (-1,1)]
pre_normals=[v.normal.copy() for v in skin.data.vertices]
for v in skin.data.vertices:
 x,y,z=v.co;n=pre_normals[v.index];ax=abs(x)
 # Recess mouth along a natural curved closed jaw seam; no floating lips.
 line=.435+.020*exp(-((y-.81)/.105)**2)+.016*smooth((y-1.135)/.10)
 lips=smooth((y-.726)/.115)*smooth((1.255-y)/.049)*smooth((ax-.052)/.074)
 crease=exp(-((z-line)/.009)**2)*lips
 fold=smooth((.72-z)/.11)*smooth((z-.38)/.09)*exp(-((y-.615)/.16)**2)
 gill=(.47+.53*cos((y-.54)*91+(z-.48)*18))**8
 indent=.0135*crease+.009*fold*gill*smooth((ax-.107)/.15)
 for c in eyeCenters:
  indent+=.029*exp(-1.26*sph(v.co,c,(.071,.049,.035)))
 for c in nostrils:
  indent+=.028*exp(-1.32*sph(v.co,c,(.034,.043,.027)))
 wav=noise.noise_vector(Vector((x*32,y*34,z*34)))[0]
 v.co+=n*(wav*.0035-indent)
 if v.co.z<.011:v.co.z=.011
skin.data.update()
print("Shape carved",flush=True)
lod=skin.modifiers.new('Game mesh density','DECIMATE');lod.ratio=.19;bpy.ops.object.modifier_apply(modifier=lod.name)
tri=skin.modifiers.new('Stable export triangles','TRIANGULATE');bpy.ops.object.modifier_apply(modifier=tri.name)
for f in skin.data.polygons:f.use_smooth=True
# Manifold verdict before UV; UV splits in GLB are expected.
bm=bmesh.new();bm.from_mesh(skin.data);pending=set(bm.verts);sizes=[]
while pending:
 q=[pending.pop()];c=0
 while q:
  v=q.pop();c+=1
  for e in v.link_edges:
   w=e.other_vert(v)
   if w in pending:pending.remove(w);q.append(w)
 sizes.append(c)
assert len(sizes)==1 and all(e.is_manifold for e in bm.edges),(sizes,sum(not e.is_manifold for e in bm.edges))
bm.free()
print('MESH',len(skin.data.vertices),len(skin.data.polygons),flush=True)
# 04 material art direction. Baked texture mix is driven by authored 3D markings.
def paint(pos):
 x,y,z=pos;ax=abs(x)
 stone=(.075,.103,.081); moss=(.182,.198,.104); pale=(.391,.348,.238); darkest=(.026,.034,.026)
 n=noise.noise_vector(Vector((x*6.2,y*7.9,z*7.3)))[0]
 n2=noise.noise_vector(Vector((x*18.1,y*21.8,z*23.1)))[0]
 upper=smooth((z-.37)/.41)*smooth((.495-ax)/.27)
 band=(.5+.5*cos(27*y + 5*x + 11*z+1.3*n))**3
 belly=smooth((.59-z)/.30)*smooth((.38-ax)/.26)
 nose=.66*smooth((y-.982)/.26)*smooth((z-.405)/.1)
 throat=.37*exp(-((y-.725)/.23)**2)*smooth((.521-z)/.13)
 line=.435+.020*exp(-((y-.81)/.105)**2)+.016*smooth((y-1.135)/.10)
 lips=smooth((y-.726)/.115)*smooth((1.255-y)/.049)*smooth((ax-.052)/.074)
 crease=exp(-((z-line)/.0155)**2)*lips
 sockets=max(exp(-sph(pos,c,(.055,.069,.050))) for c in eyeCenters)
 nares=max(exp(-sph(pos,c,(.023,.038,.031))) for c in nostrils)
 mix=lambda c,d,f: tuple(a+(b-a)*P(f) for a,b in zip(c,d))
 c=mix(stone,moss, .53+.48*n)
 c=mix(c,pale,.80*belly+throat)
 c=mix(c,darkest,.59*upper*band+.38*upper+nose*.29)
 c=mix(c,(.010,.013,.011),max(.92*crease,.86*sockets,1.13*nares))
 grit=.86+.42*n+.19*n2
 lichen=.15*smooth((n2-.14)/.25)*smooth((z-.57)/.20)*smooth((.50-ax)/.37)*(.4+.6*band)
 c=mix(c,(.44,.38,.24),lichen)
 return tuple(P(a*grit) for a in c)
co=skin.data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
for v,c in zip(skin.data.vertices,co.data):c.color=(*paint(v.co),1)
active(skin);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(76),island_margin=.012,correct_aspect=True,scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
m=bpy.data.materials.new('Tidal hide · grounded reptile PBR');m.use_nodes=True;skin.data.materials.append(m)
nt=m.node_tree; nt.nodes.clear()
N=lambda type,name:nt.nodes.new(type)
L=lambda a,b:nt.links.new(a,b)
out=N('ShaderNodeOutputMaterial','out'); bs=N('ShaderNodeBsdfPrincipled','PBR')
L(bs.outputs[0],out.inputs['Surface']);bs.inputs['Metallic'].default_value=0;bs.inputs['IOR'].default_value=1.49
attr=N('ShaderNodeVertexColor','Color');attr.layer_name='Pigment'
tex=N('ShaderNodeTexCoord','Scale')
vm=N('ShaderNodeVectorMath','Scaled coordinates');vm.operation='MULTIPLY';vm.inputs[1].default_value=(1.05,1.4,.86); L(tex.outputs['Object'],vm.inputs[0])
def noise_node(scale,detail,vec=vm.outputs[0]):
 n=N('ShaderNodeTexNoise','Noise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;L(vec,n.inputs['Vector']);return n.outputs['Fac']
voro=N('ShaderNodeTexVoronoi','Micro scale borders');voro.feature='DISTANCE_TO_EDGE';voro.inputs['Scale'].default_value=43;voro.inputs['Randomness'].default_value=.67;L(vm.outputs[0],voro.inputs['Vector'])
def ramp(src,stops):
 r=N('ShaderNodeValToRGB','Range');rr=r.color_ramp
 for i,(p,c) in enumerate(stops):
  e=rr.elements[i] if i<2 else rr.elements.new(p);e.position=p;e.color=(*((c,c,c) if isinstance(c,(float,int)) else c),1)
 L(src,r.inputs[0]);return r.outputs[0]
detailv=N('ShaderNodeTexVoronoi','Fine periocular and lip scales');detailv.feature='DISTANCE_TO_EDGE';detailv.inputs['Scale'].default_value=82;detailv.inputs['Randomness'].default_value=.72;L(vm.outputs[0],detailv.inputs['Vector'])
xyz=N('ShaderNodeSeparateXYZ','Rest positions');L(tex.outputs['Object'],xyz.inputs[0])
mask=N('ShaderNodeMapRange','Cranium scale transition');mask.clamp=True
mask.inputs['From Min'].default_value=.67;mask.inputs['From Max'].default_value=1.08;L(xyz.outputs[1],mask.inputs[0])
scalemix=N('ShaderNodeMixRGB','Anatomical scale size');L(mask.outputs[0],scalemix.inputs[0]);L(voro.outputs[0],scalemix.inputs[1]);L(detailv.outputs[0],scalemix.inputs[2])
edge=scalemix.outputs[0]
micro=noise_node(231,2.1)
relief=ramp(edge,[(.006,0),(.076,.81),(.24,1)])
shade=ramp(edge,[(.008,.32),(.085,.87),(.31,1)])
def calc(op,a,b):
 n=N('ShaderNodeMath','Math');n.operation=op
 for i,x in enumerate([a,b]):
  if hasattr(x,'node'):L(x,n.inputs[i])
  else:n.inputs[i].default_value=x
 return n.outputs[0]
bump=N('ShaderNodeBump','Reptile scales');bump.inputs['Strength'].default_value=.43;bump.inputs['Distance'].default_value=.0068
L(calc('ADD',relief,calc('MULTIPLY',micro,.23)),bump.inputs['Height']);L(bump.outputs[0],bs.inputs['Normal'])
def multcol(a,b):
 d=N('ShaderNodeMixRGB','Pigment variation');d.blend_type='MULTIPLY';d.inputs[0].default_value=1
 L(a,d.inputs[1]);L(b,d.inputs[2]);return d.outputs[0]
albedo=multcol(multcol(attr.outputs['Color'],shade),ramp(noise_node(17,3),[(.08,.47),(.88,1)]))
rough=ramp(calc('MULTIPLY',noise_node(10,3),.92),[(.08,.27),(.43,.48),(.68,.76)])
L(albedo,bs.inputs['Base Color']);L(rough,bs.inputs['Roughness'])
# 05 bake the procedural shader to portable game maps.
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=8
sc.render.bake.margin=10
maps={}
def bake(name, sig=None, kind='EMIT', color='Non-Color', dim=1024):
 active(skin)
 im=bpy.data.images.new(name,width=dim,height=dim,alpha=False)
 im.colorspace_settings.name=color
 tr=N('ShaderNodeTexImage',name);tr.label=name;tr.image=im
 for t in nt.nodes:t.select=False
 tr.select=True;nt.nodes.active=tr
 if sig:
  em=N('ShaderNodeEmission','Bake-only');L(sig,em.inputs[0]);L(em.outputs[0],out.inputs['Surface'])
 else:L(bs.outputs[0],out.inputs['Surface'])
 bpy.ops.object.bake(type=kind)
 if sig:nt.nodes.remove(em)
 L(bs.outputs[0],out.inputs['Surface'])
 im.filepath_raw=str(OUT/(name+'.png'));im.file_format='PNG';im.save();maps[name]=tr
 print('BAKED',name,flush=True);return im
dim=int(os.environ.get('BRINE_MAP','1024'))
base=bake('brine-base-color',albedo,color='sRGB',dim=dim)
roughmap=bake('brine-roughness',rough,dim=dim)
normal=bake('brine-normal',kind='NORMAL',dim=dim)
occ=bake('brine-occlusion',kind='AO',dim=dim)
# glTF packs (R AO/G roughness/B metalness), plus distinct albedo and normal.
import numpy as np
def extract(im):
 p=np.empty(dim*dim*4,dtype=np.float32);im.pixels.foreach_get(p);return p.reshape((-1,4))
orm=bpy.data.images.new('brine-orm',width=dim,height=dim,alpha=False)
orm.colorspace_settings.name='Non-Color'
p=np.ones((dim*dim,4),np.float32);p[:,0]=extract(occ)[:,0];p[:,1]=extract(roughmap)[:,0];p[:,2]=0
orm.pixels.foreach_set(p.ravel());orm.filepath_raw=str(OUT/'brine-orm.png');orm.file_format='PNG';orm.save()
# Do not export Pigment vertex colors as an accidental second albedo tint.
skin.data.color_attributes.remove(co)
for nd in list(nt.nodes):
 if nd not in (out,bs,maps['brine-base-color'],maps['brine-normal']):nt.nodes.remove(nd)
L(maps['brine-base-color'].outputs['Color'],bs.inputs['Base Color'])
nm=N('ShaderNodeNormalMap','Baked tangent scales');nm.inputs['Strength'].default_value=1
L(maps['brine-normal'].outputs['Color'],nm.inputs['Color']);L(nm.outputs['Normal'],bs.inputs['Normal'])
packed=N('ShaderNodeTexImage','Packed channels');packed.image=orm;packed.label='R AO · G Roughness · B Metalness'
split=N('ShaderNodeSeparateColor','ORM');L(packed.outputs[0],split.inputs[0]);L(split.outputs[1],bs.inputs['Roughness']);L(split.outputs[2],bs.inputs['Metallic'])
gn=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
gn.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
ng=N('ShaderNodeGroup','glTF Material Output');ng.node_tree=gn;L(split.outputs[0],ng.inputs['Occlusion'])
# Eyes and claw tips are naturally separate tissues; never use their geometry for a skin seam.
def material(name,col,rough,coat=0):
 a=bpy.data.materials.new(name);a.use_nodes=True;s=a.node_tree.nodes.get('Principled BSDF')
 s.inputs['Base Color'].default_value=(*col,1);s.inputs['Roughness'].default_value=rough;s.inputs['Coat Weight'].default_value=coat
 s.inputs['Coat Roughness'].default_value=.118;return a
sclera=material('Wet periocular tissue',(.036,.032,.020),.28,.32)
iris=material('Amber iris',(.305,.095,.017),.27,.4)
pupil=material('Glassy vertical pupil',(.006,.004,.0025),.113,.53)
horn=material('Dark keratin of claws',(.078,.064,.045),.44,.12)
extras=[]
for side in (-1,1):
 def ocular(tag,c,s,mat,tilt=0):
  o=lump(c,s,tilt,extras);o.name='Head_'+tag;o.data.materials.append(mat)
 ocular('recessed-eye',(side*.202,.828,.625),(.038,.049,.032),sclera,-.15)
 ocular('amber-iris',(side*.234,.841,.629),(.010,.026,.020),iris,-.2)
 ocular('vertical-pupil',(side*.241,.845,.630),(.006,.008,.018),pupil,-.21)
for i,(side,front,pts) in enumerate(legs):
 ank=pts[-1]; S=lambda x,y,z:(side*x,y,z)
 for j in range(4):
  px=abs(ank[0])+(-.061+j*.041);py=ank[1];d=[.121,.177,.162,.120][j]+(.031 if front else 0);spread=-.045+j*.028
  o=tube(f'Claw_{i}_{j}',[(S(px+spread*.91,py+d-.015,.031),.010,.012),
     (S(px+spread*1.07,py+d+.015,.028),.009,.009),(S(px+spread*1.22,py+d+.040,.013),.005,.004),
     (S(px+spread*1.23,py+d+.051,.009),.0008,.0012)],extras,n=9)
  o.data.materials.append(horn)
for o in extras:
 for f in o.data.polygons:f.use_smooth=True
# 06 skin weights follow semantic chains. Shape is static geometry under one continuous skin.
arm=bpy.data.armatures.new('Crawler bind skeleton');rig=bpy.data.objects.new('BrineCrawlerRig',arm)
bpy.context.collection.objects.link(rig);active(rig);bpy.ops.object.mode_set(mode='EDIT')
bones={}
def bone(n,c,parent=None):
 b=arm.edit_bones.new(n);b.head=c;b.tail=Vector(c)+Vector((0,0,.105));b.use_connect=False
 if parent:b.parent=bones[parent]
 bones[n]=b
bone('CrawlerRoot',(0,0,0));bone('CrawlerTorso',(0,.00,.62),'CrawlerRoot')
bone('CrawlerHead',(0,.55,.54),'CrawlerTorso')
tcel=[(0,-.43,.53),(-.047,-.83,.431),(-.204,-1.31,.33)]
for i,c in enumerate(tcel):bone(f'CrawlerTail{i}',c,f'CrawlerTail{i-1}' if i else 'CrawlerTorso')
for i,(_,_,pts) in enumerate(legs):
 for tag,pos,par in [('Hip',pts[0],'CrawlerRoot'),('Knee',pts[1],f'CrawlerHip{i}'),('Foot',pts[2],f'CrawlerKnee{i}')]:bone(f'Crawler{tag}{i}',pos,par)
bpy.ops.object.mode_set(mode='OBJECT')
def rigging(o):
 mod=o.modifiers.new('Anatomical four-influence skin','ARMATURE');mod.object=rig;o.parent=rig
 return {b.name:o.vertex_groups.new(name=b.name) for b in arm.bones}
groups=rigging(skin)
def segmentq(v,a,b):
 a,b=Vector(a),Vector(b);return P((v-a).dot(b-a)/(b-a).length_squared)
for v in skin.data.vertices:
 x,y,z=v.co;ax=abs(x);w={}
 if y<-.53 and ax<.34+(.3*abs(y)):
  ta=smooth((-.47-y)/.25); ti=smooth((-.74-y)/.35); tj=smooth((-1.15-y)/.36)
  w={'CrawlerTorso':1-ta,'CrawlerTail0':ta*(1-ti),'CrawlerTail1':ta*ti*(1-tj),'CrawlerTail2':ta*ti*tj}
 else:
  h=smooth((y-.47)/.29); w={'CrawlerTorso':1-h,'CrawlerHead':h}
  # Keep shoulder and hip joins welded anatomically. Blend leg ownership into body
  # with joint-aware front/hind ownership; Toe vertices remain planted to foot bone.
  i= (0 if x<0 else 2)+(0 if y>0 else 1)
  _,front,pts=legs[i]
  hpos,k,a,ank=pts
  if ax>.2 and -.68<y<.79:
   leg=max(smooth((ax-.235)/.24)*smooth((.715-z)/.36),smooth((ax-.32)/.102)*smooth((.225-z)/.11))
   if leg>.001:
    q=smooth((.494-z)/.147) if front else smooth((.442-z)/.143)
    r=smooth((.249-z)/.120)
    w={name:value*(1-leg) for name,value in w.items()}
    w[f'CrawlerHip{i}']=leg*(1-q)
    w[f'CrawlerKnee{i}']=leg*q*(1-r)
    w[f'CrawlerFoot{i}']=leg*q*r
 selected=sorted(w.items(),key=lambda p:-p[1])[:4]; total=sum(s for _,s in selected)
 for g,s in selected:
  if s>.00001:groups[g].add([v.index],s/total,'REPLACE')
for o in extras:
 g=rigging(o)
 main='CrawlerHead' if o.name.startswith('Head') else 'CrawlerFoot'+o.name.split('_')[1]
 g[main].add(list(range(len(o.data.vertices))),1,'REPLACE')
# One draw per eye tissue and one for all sixteen claws, with original bind weights.
compacted=[]
clusters=[([o for o in extras if o.data.materials[0]==mat],label) for mat,label in [(sclera,'Recessed eyes'),(iris,'Amber irises'),(pupil,'Pupils'),(horn,'Keratin claws')]]
for cluster,label in clusters:
 active(cluster[0])
 for o in cluster:o.select_set(True)
 bpy.ops.object.join();bpy.context.object.name=label;compacted.append(bpy.context.object)
extras=compacted
def key_pose(phase):
 for p in rig.pose.bones:p.rotation_mode='XYZ';p.rotation_euler=(0,0,0)
 for i in range(4):
  c=cos(phase+(pi if i%3 else 0))
  rig.pose.bones[f'CrawlerHip{i}'].rotation_euler.x=.175*c
  rig.pose.bones[f'CrawlerKnee{i}'].rotation_euler.x=.235*max(0,-c)
 rig.pose.bones['CrawlerHead'].rotation_euler.x=.055*sin(phase)
 for t in range(3):rig.pose.bones[f'CrawlerTail{t}'].rotation_euler.y=.12*sin(phase-t*.61)
def zero():
 for p in rig.pose.bones:p.rotation_euler=(0,0,0)
def camera(name,loc,tgt,lens=53):
 data=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o)
 o.location=loc;o.rotation_euler=(Vector(tgt)-o.location).to_track_quat('-Z','Y').to_euler();data.lens=lens;sc.camera=o;return o
def area(name,loc,tgt,power,c,size):
 a=bpy.data.lights.new(name,'AREA');a.energy=power;a.color=c;a.shape='DISK';a.size=size
 o=bpy.data.objects.new(name,a);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-o.location).to_track_quat('-Z','Y').to_euler()
if not os.environ.get('BRINE_PREVIEW'):
 bpy.ops.object.select_all(action='DESELECT')
 for o in [skin,rig,*extras]:o.select_set(True)
 bpy.context.view_layer.objects.active=rig
 bpy.ops.export_scene.gltf(filepath=str(OUT/'brine-crawler.glb'),export_format='GLB',use_selection=True,export_tangents=True,export_attributes=False,export_animations=False,export_morph=False)
# Authored review stage excluded from GLB.
bpy.ops.mesh.primitive_plane_add(size=200)
ground=bpy.context.object;ground.name='Render-only desaturated tidal shelf'
ground.data.materials.append(material('Review ground',(.052,.065,.067),.67))
world=bpy.data.worlds.new('Tidal overcast');world.use_nodes=True;sc.world=world
world.node_tree.nodes['Background'].inputs[0].default_value=(.22,.27,.30,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.32
area('Cold bench key',(-2.2,3.7,5.4),(0,0,.37),560,(.84,.91,1),3)
area('Warm bounce',(3.4,2.8,2.5),(0,.4,.4),155,(1,.895,.70),3.3)
area('Rain break',(-.2,-3.7,3.8),(0,0,.47),520,(.74,.91,1),2.35)
camera('Hero',(3.45,2.77,1.62),(-.03,-.20,.395),53)
sc.render.resolution_x=1152;sc.render.resolution_y=768;sc.render.resolution_percentage=int(os.environ.get('BRINE_RES','100'))
sc.render.image_settings.file_format='PNG';sc.cycles.samples=int(os.environ.get('BRINE_SAMPLES','72'));sc.cycles.use_denoising=False
sc.view_settings.view_transform='AgX'
for im in [base,normal,orm]:im.pack()
if not os.environ.get('BRINE_PREVIEW'):
 bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Brine Crawler - PBR.blend'),compress=True)
camera('Hero actual',(3.45,2.77,1.62),(-.03,-.20,.395),53)
sc.render.filepath=str(OUT/'Brine Crawler - Hero.png');bpy.ops.render.render(write_still=True)
if not os.environ.get('BRINE_PREVIEW'):
 camera('Profile',(4.40,.47,1.39),(0,-.19,.36),49)
 sc.render.filepath=str(OUT/'Brine Crawler - Profile.png');bpy.ops.render.render(write_still=True)
 camera('Head detail',(1.41,1.99,.92),(.02,.82,.548),73)
 sc.render.filepath=str(OUT/'Brine Crawler - Head.png');bpy.ops.render.render(write_still=True)
 key_pose(1.2)
 camera('Flex QA',(3.50,2.38,1.2),(.04,-.09,.405),53)
 sc.render.filepath=str(OUT/'Brine Crawler - Flex.png');bpy.ops.render.render(write_still=True)
print(json.dumps({'bodyVertices':len(skin.data.vertices),'bodyTriangles':len(skin.data.polygons),'bodyComponents':sizes,'jointCount':len(arm.bones),'maps':dim}),flush=True)
