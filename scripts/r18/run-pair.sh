#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/../.."
node scripts/r18/recipe.mjs
mkdir -p artifacts/r18 public/r18
: "${BLENDER:=blender}"
node scripts/r18/author-nexus.mjs > artifacts/r18/nexus-run.log 2>&1 & nexus_pid=$!
"$BLENDER" -b -t 5 --python-exit-code 1 --python scripts/r18/author-blender.py > artifacts/r18/blender-run.log 2>&1 & blender_pid=$!
nexus_rc=0; blender_rc=0
wait "$nexus_pid" || nexus_rc=$?
wait "$blender_pid" || blender_rc=$?
printf 'Native exits — Blender: %d, Nexus Authoring: %d\n' "$blender_rc" "$nexus_rc"
if (( blender_rc || nexus_rc )); then
 printf 'Partial outputs remain in public/r18; do not label parity until both paths and the comparison have been checked.\n' >&2
 exit 1
fi
npm run build
printf 'Run node serve-preview.mjs and open http://127.0.0.1:4173/r18-compare.html\n'
