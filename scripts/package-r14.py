from pathlib import Path
import zipfile, sys, hashlib
dest=Path(sys.argv[1] if len(sys.argv)>1 else '../r14-handoff').resolve()
dest.mkdir(parents=True,exist_ok=True)
def zpack(name, entries,names=None,omit=()):
 target=dest/name
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
  for src in entries:
   root=Path(src)
   for f in sorted(root.rglob('*')) if root.is_dir() else [root]:
    if not f.is_file() or f.suffix.lower() in {'.mp4','.webm'} or set(f.parts)&{'.git','node_modules','frames','__pycache__'} or any(p.name.endswith('-dist') or p.name=='05-final' for p in f.parents if root.name!='05-final') or any(str(f).startswith(q) for q in omit):continue
    label=(names[src]+'/'+f.relative_to(root).as_posix()) if names and src in names else f.as_posix()
    z.write(f,label)
 with zipfile.ZipFile(target) as z: assert z.testzip() is None
 print(name,target.stat().st_size,hashlib.sha256(target.read_bytes()).hexdigest())
 return target
if 'build' in sys.argv[2:]:
 f='artifacts/r14-kit-pass/05-final'
 z=zpack('Relics - R14 Playable Build.zip',[f,'public','src','assets','game','docs','factory-roJ','scripts','tests','experiments','README.md','EXPEDITION.md','SPRUCE-PASSES.md','index.html','enemy-foundry.html','spruce-review.html','serve-preview.mjs','package.json','package-lock.json','vite.config.js'],{f:'dist'},('docs/media/',))
 with zipfile.ZipFile(z) as o: assert {'dist/index.html','dist/enemy-foundry.html','dist/expedition/spruce-cards/r14-spruce-cards.png','factory-roJ/expedition-spine.jsonl'}.issubset(o.namelist())
if 'review' in sys.argv[2:]:
 zpack('Relics - R14 Five-Pass Evidence.zip',[str(p) for p in sorted(Path('artifacts').glob('r14*')) if p.name!='r14-enemy-exports']+[str(p) for p in sorted(Path('docs').glob('R14*'))],omit=('artifacts/r14/r13-parent-spine.jsonl',))
if 'models' in sys.argv[2:]:
 z=zpack('Relics - R14 Fitted Rival Models.zip',['artifacts/r14-enemy-exports','artifacts/r14-model','docs/R14-RESULTS.md'])
 with zipfile.ZipFile(z) as o: assert sum(p.endswith('.glb') for p in o.namelist())==54
