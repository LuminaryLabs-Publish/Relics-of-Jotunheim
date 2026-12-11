from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
p=Path('artifacts/r21-landforms')
labels={'mountain':['Baseline','Foothill apron','Branching gullies','Bedding + directional snow'],'hills':['Baseline','Slope and moss','Scree','Aspect-driven frost']}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
bold=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23)
for k in labels:
 for series,files,names,cols,sz in [
  ('iterations',[f'{k}-pass-{i}.png' for i in range(4)],labels[k],2,(408,268)),
  ('views',[f'{k}-{i}.png' for i in ['front','three-quarter','profile','rear','aerial']],['Front','Three quarter','Profile','Rear','Aerial'],3,(388,255)),
  ('grid',[f'grid/{k}-{i:02}.png' for i in range(100)],[f'{i:02}' for i in range(100)],10,(152,104))]:
  row=(len(files)+cols-1)//cols;w,h=sz;sheet=Image.new('RGB',(cols*(w+12)+12,row*(h+29)+50),'#182830');d=ImageDraw.Draw(sheet)
  d.text((13,9),f'{k.title()}  /  {series.title()}',font=bold,fill='#e6ede7')
  for i,(f,n) in enumerate(zip(files,names)):
   im=Image.open(p/f).convert('RGB');im.thumbnail(sz)
   x=12+(i%cols)*(w+12);y=44+(i//cols)*(h+29);sheet.paste(im,(x,y));d.text((x+2,y+h+3),n,font=font,fill='#d6e3db')
  sheet.save(p/f'{k}-{series}.jpg',quality=93)
