from pathlib import Path
import subprocess,json
from PIL import Image,ImageDraw,ImageFont,ImageOps,ImageStat
out=Path('artifacts/r8'); data=json.loads((out/'reel.json').read_text())
assert (data['frames'],data['fps'],data['seconds'])==(192,3.2,60)
target=Path('../Relics - R8 Thicket Highlight Reel.mp4')
font='/usr/share/fonts/truetype/dejavu/DejaVuSans'
f0=ImageFont.truetype(font+'-Bold.ttf',25);f1=ImageFont.truetype(font+'.ttf',15);f2=ImageFont.truetype(font+'.ttf',12)
cuts=[('The route stays open','Hymir’s Hall · follow the marked trail through the trees'),('Off the trail, the brush takes over','Hymir’s Hall · overlapping stems and low boughs slow every step'),('A denser spruce stand','Giant Highlands · procedural trees and three shrub forms'),('A crawl, not a dead end','Pursuit Pass · all routes and relic sites stay reachable')]
cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','864x486','-framerate','16/5','-i','-','-vf','fps=24','-an','-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(192):
 im=Image.open(out/'frames'/f'{i:04d}.jpg').convert('RGB')
 if i in [24,72,120,168]:assert max(ImageStat.Stat(im).stddev)>10
 im=ImageOps.fit(im,(864,486),method=Image.Resampling.LANCZOS); fx=Image.new('RGBA',im.size);d=ImageDraw.Draw(fx)
 k=i//48; h,s=cuts[k]
 d.rounded_rectangle((19,18,232,46),5,fill=(14,27,31,229));d.text((28,25),'RELICS OF JOTUNHEIM  /  R8',font=f2,fill='#d0e6e0')
 d.rounded_rectangle((19,371,705,450),7,fill=(13,24,27,228));d.text((35,382),h,font=f0,fill='#f4f5ec');d.text((35,418),s,font=f1,fill='#cadcd6')
 d.rectangle((27,468,836,470),fill='#33464b');d.rectangle((27,468,27+809*(i+1)/192,470),fill='#b0ddbd')
 p.stdin.write(Image.alpha_composite(im.convert('RGBA'),fx).convert('RGB').tobytes())
p.stdin.close();assert p.wait()==0;print(target)
