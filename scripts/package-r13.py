from pathlib import Path
import zipfile, sys, os, hashlib, json
home=Path('.')
dest=Path(sys.argv[1] if len(sys.argv)>1 else '../r13-handoff').resolve()
dest.mkdir(parents=True,exist_ok=True)
def build(name,inputs,omit=()):
 p=dest/name
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
  added=set()
  for src in inputs:
   root=Path(os.environ.get("DIST_ROOT","dist")) if src=="dist" else Path(src)
   for f in sorted(root.rglob('*')) if root.is_dir() else [root]:
    if not f.is_file() or f.suffix in {'.mp4','.webm'} or set(f.parts)&{'.git','node_modules','frames','__pycache__'} or any(str(f).startswith(k) for k in omit):continue
    label=("dist/"+f.relative_to(root).as_posix()) if src=="dist" else str(f);assert label not in added;added.add(label);z.write(f,label)
 with zipfile.ZipFile(p) as z: assert z.testzip() is None
 print(name,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
 return p
if 'build' in sys.argv[2:]:
 p=build('Relics - R13 Playable Build.zip',('dist','public','src','assets','game','docs','factory-roJ','scripts','tests','experiments','README.md','EXPEDITION.md','SPRUCE-PASSES.md','index.html','enemy-foundry.html','spruce-review.html','serve-preview.mjs','package.json','package-lock.json','vite.config.js'),('docs/media/',))
 with zipfile.ZipFile(p) as z:
  assert {'dist/index.html','dist/enemy-foundry.html','serve-preview.mjs','factory-roJ/expedition-spine.jsonl'}.issubset(z.namelist())
if 'review' in sys.argv[2:]:
 p=build('Relics - R13 Production Evidence.zip',[*(str(x) for x in sorted(Path('artifacts').glob('r13*')) if x.name not in {'r13-enemy-exports','r13-model','r13-foundry'}),*map(str,Path('docs').glob('R13*'))])
if 'models' in sys.argv[2:]:
 e=Path('artifacts/r13-enemy-exports'); g=Path('artifacts/r13-foundry')
 p=build('Relics - R13 Enemy Models.zip',[str(e),str(g),'docs/R13-ENEMY-CATALOG.md','docs/R13-ENEMY-MODELS.md'])
 with zipfile.ZipFile(p) as z:
  n=z.namelist();assert sum(s.endswith('.glb') for s in n)==54
  assert sum(s.endswith('.png') for s in n if 'models/' in s)==216
