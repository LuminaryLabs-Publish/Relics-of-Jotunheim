import collections,hashlib,json,struct,sys
from pathlib import Path
name=Path(sys.argv[1]);b=name.read_bytes()
magic,ver,length=struct.unpack_from('<4sII',b);assert magic==b'glTF' and ver==2 and length==len(b)
n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]); offset=20+n+8
comp={5121:'B',5123:'H',5125:'I',5126:'f'}
dims={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def access(i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];cnt=dims[a['type']]
 fmt='<'+comp[a['componentType']]*cnt;s=struct.calcsize(fmt)
 start=offset+v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',s)
 return [struct.unpack_from(fmt,b,start+j*stride) for j in range(a['count'])]
mat=next(m for m in d['materials'] if m['name'].startswith('Tidal hide'))
pbr=mat['pbrMetallicRoughness']
assert 'baseColorTexture' in pbr and 'metallicRoughnessTexture' in pbr
assert 'normalTexture' in mat and 'occlusionTexture' in mat
assert pbr['metallicRoughnessTexture']['index']==mat['occlusionTexture']['index']
a=next(p for m in d['meshes'] for p in m['primitives'] if d['materials'][p['material']]['name']==mat['name'])
att=a['attributes']
assert 'TANGENT' in att and 'TEXCOORD_0' in att
positions=access(att['POSITION']);weights=access(att['WEIGHTS_0']);idx=[n for n, in access(a['indices'])]
joints=access(att['JOINTS_0'])
assert len(positions)==len(weights)==len(joints) and all(abs(sum(w)-1)<.001 for w in weights)
assert sum(1 for w in weights if w[1]>.04)>900
assert len(d['skins'])==1 and len(d['skins'][0]['joints'])>=17
# UV duplicates at the GLB's material boundaries are legal. Weld by position for topology proof.
uniq={};widx=[]
for p in positions:widx.append(uniq.setdefault(tuple(round(c,6) for c in p),len(uniq)))
edges=collections.Counter();adj=collections.defaultdict(set)
for k in range(0,len(idx),3):
 x,y,z=[widx[i] for i in idx[k:k+3]]
 assert len({x,y,z})==3
 for i,j in [(x,y),(y,z),(z,x)]:edges[tuple(sorted((i,j)))]+=1;adj[i].add(j);adj[j].add(i)
assert all(x==2 for x in edges.values()),collections.Counter(edges.values())
pending=set(adj);q=[pending.pop()]
while q:
 z=q.pop()
 for x in adj[z]&pending:pending.remove(x);q.append(x)
assert not pending
r={'model':'Brine Crawler','sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'hide':{'weldedVertices':len(uniq),'triangles':len(idx)//3,'closedConnectedComponents':1,'manifoldEdges':len(edges),'normalizedWeights':True,'mixedWeightVertices':sum(1 for w in weights if w[1]>.04)},'skinJoints':len(d['skins'][0]['joints']),'material':{'baseColor':True,'tangentSpaceNormal':True,'occlusion':True,'metallicRoughness':True,'packedOrm':True},'glbMeshCount':len(d['meshes'])}
print(json.dumps(r,indent=2))
