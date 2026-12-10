#!/usr/bin/env bash
# Four 40-frame cuts at 8/3 fps each. Interpolate inside cuts, then join.
# Usage: scripts/assemble-clean-reel.sh artifacts/r10/frames /absolute/path/to/reel.mp4
set -euo pipefail
input=$(realpath "$1")
output=$(realpath -m "$2")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for scene in 0 1 2 3; do
 ffmpeg -y -hide_banner -loglevel error -threads 2 -filter_threads 2 -framerate '8/3' -start_number "$((scene*40))" \
  -i "$input/%04d.jpg" \
  -vf 'tpad=stop_mode=clone:stop_duration=1.2,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,format=yuv420p' \
  -frames:v 360 -an -c:v libx264 -threads 2 -preset fast -crf 21 "$tmp/$scene.mp4"
 printf "file '%s/%s.mp4'\n" "$tmp" "$scene" >> "$tmp/concat"
done
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$tmp/concat" -map 0:v -c copy -movflags +faststart "$output"
ffprobe -v error -show_entries format=duration:stream=nb_frames -of json "$output"
