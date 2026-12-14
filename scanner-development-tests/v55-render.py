"""Generate only synthetic scanner rasters, in memory. Requires Pillow."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys,json
cfg=json.load(sys.stdin)
im=Image.new('L',(1469,1901),248)
d=ImageDraw.Draw(im)
font=ImageFont.truetype('LiberationSans-Regular.ttf',23)
def pt(x,y):
    return (round(2.4*x)+cfg['dx'],round(2.4*y)+cfg['dy'])
def text(x,y,t):
    d.text(pt(x,y),t,font=font,fill=15,anchor='mm')
def mark(p,shade):
    x,y=pt(p['x'],p['y'])
    r=round(2.4*p['radius'])
    d.ellipse((x-r,y-r,x+r,y+r),outline=25,width=2)
    if shade is not None:
        d.ellipse((x-r+2,y-r+2,x+r-2,y+r-2),fill=shade)
for j,c in enumerate('ABCD'):
    text(90+j*18,65,c)
for i,item in enumerate(cfg['items']):
    answer=cfg['answers'][i]
    if item['kind']=='mc':
        text(67,85+17*i,str(i+1))
        for p in item['choices']:
            shade=(130 if i==2 else 30) if p['symbol'] in answer else None
            if i==3 and shade is None: shade=220
            mark(p,shade)
    else:
        if cfg.get('labelled'):
            p=item['slots'][0]['choices'][0]
            text(p['x']+24,p['y']-45,'NR '+item['id'][2:])
        else:
            text(348,55,'NR 1')
        for j,slot in enumerate(item['slots']):
            for p in slot['choices']:
                mark(p,35 if answer[j]==p['symbol'] else None)
                if cfg.get('labelled') and answer[j]!=p['symbol']:
                    d.text(pt(p['x'],p['y']),p['symbol'],font=ImageFont.truetype('LiberationSans-Regular.ttf',10),fill=95,anchor='mm')
if cfg['blur']: im=im.filter(ImageFilter.GaussianBlur(cfg['blur']))
sys.stdout.buffer.write(im.tobytes())
