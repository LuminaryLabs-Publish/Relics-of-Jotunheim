#!/usr/bin/env bash
set -euo pipefail
# R12 handoff includes the runnable browser build, engine-facing source, tests and concise evidence.
# Keep previous evidence in version control rather than cloning media into each handoff.
dest=$(realpath -m "${1:-..}")
mkdir -p "$dest"
python3 - "$dest" <<'PY'
import hashlib, os, pathlib, sys, zipfile
root=pathlib.Path(".")
dest=pathlib.Path(sys.argv[1])
def pack(name, entries, include):
    target=dest/name
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for e in entries:
            p=pathlib.Path(os.environ.get("DIST_ROOT","dist")) if e=="dist" else root/e
            for f in sorted(p.rglob('*')) if p.is_dir() else [p]:
                if f.is_file() and include(f) and not set(f.parts)&{'.git','node_modules','frames'}:
                    z.write(f,("dist/"+f.relative_to(p).as_posix()) if e=="dist" else f.as_posix())
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        if 'Playable' in name:
            for key in ['dist/index.html','serve-preview.mjs','factory-roJ/expedition-spine.jsonl','src/r12-camera-props.js']:
                assert z.getinfo(key).file_size>0
    print(name, target.stat().st_size, hashlib.sha256(target.read_bytes()).hexdigest())
core='dist public src assets game docs factory-roJ scripts tests experiments README.md EXPEDITION.md SPRUCE-PASSES.md index.html spruce-review.html serve-preview.mjs package.json package-lock.json vite.config.js'.split()
if os.environ.get('ZIP_SCOPE')!='review':
    pack('Relics - R12 Playable Build.zip',core,lambda f: f.suffix.lower() not in {'.mp4','.webm'} and not f.as_posix().startswith('docs/media/'))
ev=[str(p) for p in pathlib.Path('artifacts').glob('r12*')]+[str(p) for p in pathlib.Path('docs').glob('R12*')]
if os.environ.get('ZIP_SCOPE')!='build':
    pack('Relics - R12 Review Evidence.zip',ev,lambda f: f.suffix.lower() not in {'.mp4','.webm'} and '.partial' not in f.name)
PY
