"""Native Blender path: same procedural buffers, independent mesh/armature/GLB build."""
from pathlib import Path
import json, bpy, math, bmesh
from mathutils import Vector, Quaternion
root=Path.cwd()
c=json.loads((root/'artifacts/r18/shared-character.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
def bvec(x):return Vector((x[0],-x[2],x[1]))
pts=c['positions'];inds=c['indices'];norm=c['normals']
mesh=bpy.data.meshes.new('Shared calibrated geometry')
mesh.from_pydata([tuple(bvec(pts[i:i+3])) for i in range(0,len(pts),3)],[],[tuple(inds[i:i+3]) for i in range(0,len(inds),3)])
mesh.update();assert not mesh.validate(verbose=False),'native mesh required repair'
o=bpy.data.objects.new('Paired calibrated human',mesh);bpy.context.collection.objects.link(o)
for p in mesh.polygons:p.use_smooth=True
mesh.normals_split_custom_set_from_vertices([tuple(bvec(norm[i:i+3])) for i in range(0,len(norm),3)])
cc=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT');mesh.color_attributes.active_color=cc
cols=c['colors']
for i,a in enumerate(cc.data):a.color=(*cols[i*3:i*3+3],1)
m=bpy.data.materials.new('Shared neutral PBR');m.use_nodes=True;o.data.materials.append(m)
m.use_backface_culling=not c['material']['doubleSided']
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.83;bs.inputs['Metallic'].default_value=0
v=m.node_tree.nodes.new('ShaderNodeVertexColor');v.layer_name=cc.name
m.node_tree.links.new(v.outputs['Color'],bs.inputs['Base Color'])
arm=bpy.data.armatures.new('Reference-calibrated 22 joint chain');rig=bpy.data.objects.new('Paired armature',arm);bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');ab={};world={}
for b in c['bones']:
 name=b['id'];w=world.get(b['parent'],Vector((0,0,0)))+bvec(b['rest']['translation']);world[name]=w
 bone=arm.edit_bones.new(name);bone.head=w;bone.tail=w+Vector((0,0,max(.034,min(.12,b['length']))));bone.roll=0.
 if b['parent']:bone.parent=ab[b['parent']]
 ab[name]=bone
bpy.ops.object.mode_set(mode='OBJECT');o.parent=rig;mo=o.modifiers.new('Weighted biped skin','ARMATURE');mo.object=rig
groups=[o.vertex_groups.new(name=b['id']) for b in c['bones']]
for i in range(len(mesh.vertices)):
 ids=c['skinIndices'][i*4:i*4+4];ws=c['skinWeights'][i*4:i*4+4];assert abs(sum(ws)-1)<.001
 for j,w in zip(ids,ws):
  if w>0:groups[j].add([i],w,'REPLACE')
sc=bpy.context.scene;sc.render.fps=24
for clip in c['clips']:
 rig.animation_data_create();act=bpy.data.actions.new(clip['name']);rig.animation_data.action=act
 for t in clip['tracks']:
  pb=rig.pose.bones[t['target']];pb.rotation_mode='QUATERNION'
  basis=pb.bone.matrix_local.to_quaternion().inverted()
  rest=next(b['rest']['translation'] for b in c['bones'] if b['id']==t['target'])
  for f in t['keys']:
   v=f['value']
   if t['property']=='rotation':
    vec=basis@bvec(v[:3]);pb.rotation_quaternion=Quaternion((v[3],*vec));channel='rotation_quaternion'
   else:
    pb.location=basis@bvec([v[i]-rest[i] for i in range(3)]);channel='location'
   pb.keyframe_insert(data_path=channel,frame=round(f['time']*24))
 for curve in act.fcurves:
  for point in curve.keyframe_points:point.interpolation='LINEAR'
rig.animation_data.action=bpy.data.actions['KneeCheck']
sc.frame_start=0;sc.frame_end=max(24,max(round(clip['duration']*24) for clip in c['clips']));sc.frame_set(0)
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.wm.save_as_mainfile(filepath=str(root/'artifacts/r18/paired-character.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/r18/blender.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_yup=True,export_cameras=False,export_lights=False)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(root/'public/r18/blender.glb'))
meshes=[x for x in bpy.data.objects if x.type=='MESH' and any(m.type=='ARMATURE' for m in x.modifiers)];skels=[x for x in bpy.data.objects if x.type=='ARMATURE']
assert len(skels)==1 and len(skels[0].data.bones)==22
assert sum(len(x.data.polygons) for x in meshes)==len(inds)//3, [(x.name,len(x.data.polygons)) for x in meshes]
(root/'artifacts/r18/blender-native.json').write_text(json.dumps({'native':'Blender '+bpy.app.version_string,'triangles':len(inds)//3,'sourceVertices':len(pts)//3,'joints':22,'reimportedMeshes':len(meshes),'reimportedTriangles':sum(len(x.data.polygons) for x in meshes),'reimportedBones':len(skels[0].data.bones),'actions':[a.name for a in bpy.data.actions]},indent=2))
