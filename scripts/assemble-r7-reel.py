"""Encode the recorded game/review canvas frames as a 60s, six-chapter reel."""
from pathlib import Path
import json, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageStat, ImageOps

root=Path("artifacts/r7/final")
frames=root/"frames-final"
receipt=json.loads((root/"reel-capture.json").read_text())
assert receipt["frames"]==360 and receipt["duration"]==60
target=Path("../Relics of Jotunheim - R7 Highlight Reel.mp4")
font="/usr/share/fonts/truetype/dejavu/DejaVuSans"
title=ImageFont.truetype(font+"-Bold.ttf",30)
small=ImageFont.truetype(font+".ttf",14)
sub=ImageFont.truetype(font+".ttf",17)
cuts=[
 (0,"Where branches grow","Clay view · continuous trunk, branches and twigs"),
 (48,"Bark follows the wood","Separate PBR · grain, roughness and micro-normal detail"),
 (96,"The new spruce grove","Hymir’s Hall · grounded trees with room to bend"),
 (162,"Fractured rock","Giant Highlands · low-poly stone forms in the terrain"),
 (228,"Carved stone totems","Pursuit Pass · modeled silhouettes and incised patterns"),
 (294,"Mountains on the horizon","Hymir’s Hall · 400 new placements across six regions"),
]
cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','960x540','-framerate','6','-i','-',
     '-vf','fps=24','-an','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
enc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(360):
  im=Image.open(frames/f'{i:04d}.jpg').convert("RGB")
  if i in [22,70,128,195,260,327]:
    assert max(ImageStat.Stat(im).stddev)>11, f'flat/black at {i}'
  im=ImageOps.fit(im,(960,512),method=Image.Resampling.LANCZOS)
  screen=Image.new('RGB',(960,540),'#0d1519');screen.paste(im,(0,0))
  overlay=Image.new('RGBA',screen.size); d=ImageDraw.Draw(overlay)
  cut=max(k for k,c in enumerate(cuts) if c[0]<=i)
  _,heading,detail=cuts[cut]
  d.rounded_rectangle((20,20,236,47),5,fill=(13,25,31,220))
  d.text((30,25),'RELICS OF JOTUNHEIM / R7',font=small,fill='#c3e3e2')
  d.rounded_rectangle((20,414,640,496),8,fill=(14,24,29,223))
  d.text((37,423),heading,font=title,fill='#faf8f1')
  d.text((38,463),detail,font=sub,fill='#bbd4d3')
  d.text((21,516),f'ENVIRONMENT FACTORY  ·  {cut+1:02d} / 06',font=small,fill='#d4dddb')
  d.rectangle((337,523,936,525),fill='#40575e')
  d.rectangle((337,523,337+599*(i+1)/360,525),fill='#9de3cf')
  screen=Image.alpha_composite(screen.convert('RGBA'),overlay).convert('RGB')
  enc.stdin.write(screen.tobytes())
enc.stdin.close()
assert enc.wait()==0
print(target)
