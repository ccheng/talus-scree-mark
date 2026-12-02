"""Fresh synthetic isolated glyphs; split by typeface family, not individual pixels."""
import json, sys, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
root=Path('/usr/share/fonts/truetype')
families=[
 ('train','DejaVuSans.ttf'),('train','DejaVuSerif.ttf'),
 ('train','LiberationSans-Regular.ttf'),('cal','LiberationSerif-Regular.ttf'),
 ('test','DejaVuSansMono.ttf'),('test','LiberationMono-Regular.ttf')]
out=[]
for fi,(split,name) in enumerate(families):
 paths=sorted(root.rglob(name))
 if not paths: raise RuntimeError('Missing required font: '+name)
 for ci,condition in enumerate(['clean','small','rotated','blurred','broken','clutter']):
  for rep in range(3):
   for symbol in '0123456789ABCEX?+/=':
    rng=random.Random(190733+fi*104729+ci*1009+rep*53+ord(symbol))
    size=18 if condition=='small' else 32+rep*3
    font=ImageFont.truetype(str(paths[0]),size)
    im=Image.new('L',(80,80),0)
    d=ImageDraw.Draw(im);d.text((40,40),symbol,fill=255,font=font,anchor='mm')
    if condition=='rotated': im=im.rotate(rng.choice([-12,-8,8,12]),resample=Image.Resampling.BICUBIC)
    if condition=='blurred': im=im.filter(ImageFilter.GaussianBlur(1.2))
    if condition=='broken':
     d=ImageDraw.Draw(im); d.line((29,39+rep,51,39+rep),fill=0,width=2)
    if condition=='clutter':
     d=ImageDraw.Draw(im); d.line((33,29,45,51),fill=210,width=2)
    mask=im.point(lambda x:255 if x>=rng.choice([100,110,120]) else 0)
    bounds=mask.getbbox()
    if not bounds: raise RuntimeError('empty mask')
    mask=mask.crop(bounds)
    w,h=mask.size
    out.append(dict(split=split,family=name,condition=condition,rep=rep,symbol=symbol,y=int(symbol) if symbol.isdigit() else 10,w=w,h=h,mask=[int(x>0) for x in mask.getdata()]))
Path(sys.argv[1]).write_text(json.dumps(out,separators=(',',':')))
print('GLYPH_CORPUS',len(out))
