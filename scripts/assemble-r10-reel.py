from pathlib import Path
import subprocess,json
from PIL import Image,ImageDraw,ImageFont,ImageOps,ImageStat
out=Path('artifacts/r10'); data=json.loads((out/'reel.json').read_text())
assert (data['frames'],data['seconds'])==(160,60)
target=Path('../Relics - R10 Road Home Highlight Reel.mp4')
font='/usr/share/fonts/truetype/dejavu/DejaVuSans'
f0=ImageFont.truetype(font+'-Bold.ttf',26);f1=ImageFont.truetype(font+'.ttf',15);f2=ImageFont.truetype(font+'.ttf',12)
cuts=[('Camp is marked from the north','The campward face confirms the safe direction before the bridge'),('The timberline handoff','A second marker signals the return to the authored route'),('Return across the river','The guide targets the dry approaches rather than a shortcut through water'),('Back in familiar country','The authored trail takes you past the relic clearing toward camp')]
cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','864x486','-framerate','8/3','-i','-','-vf','fps=24','-an','-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(160):
 im=Image.open(out/'frames'/f'{i:04d}.jpg').convert('RGB')
 if i in [20,60,100,140]:assert max(ImageStat.Stat(im).stddev)>10
 im=ImageOps.fit(im,(864,486),method=Image.Resampling.LANCZOS);o=Image.new('RGBA',im.size);d=ImageDraw.Draw(o)
 h,s=cuts[i//40]
 d.rounded_rectangle((19,18,232,46),5,fill=(14,27,31,225));d.text((28,25),'RELICS OF JOTUNHEIM  /  R10',font=f2,fill='#d0e6e0')
 d.rounded_rectangle((19,371,746,450),7,fill=(13,24,27,228));d.text((35,382),h,font=f0,fill='#f4f5ec');d.text((35,418),s,font=f1,fill='#cadcd6')
 d.rectangle((27,468,836,470),fill='#33464b');d.rectangle((27,468,27+809*(i+1)/160,470),fill='#b0ddbd')
 p.stdin.write(Image.alpha_composite(im.convert('RGBA'),o).convert('RGB').tobytes())
p.stdin.close();assert p.wait()==0;print(target)
