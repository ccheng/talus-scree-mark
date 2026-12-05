"""R8c: frozen new training/calibration/novel synthetic families; no private images."""
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from random import Random
import sys,json
from PIL import Image,ImageDraw,ImageFilter
root=Path(sys.argv[1]).resolve()
spec=spec_from_file_location('portfolio',root/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P);P.OUT.mkdir(exist_ok=True)
def generate(split,i):
 r=Random({'train2':83801,'cal2':83901,'novel':84001}[split]+i*104729)
 blocks=[];num=1;inside=set()
 def mc(x,y,n,step,pitch,options,inner=False,irregular=False):
  nonlocal num
  ys=[y+j*step+(r.uniform(-2.5,2.5) if irregular else 0) for j in range(n)]
  b=P.mc_block('mc-'+str(num),x,ys,num);num+=n
  for it in b['items']:
   if options==5:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],3.45))
   for j,c in enumerate(it['choices']):c['x']=x+j*pitch;c['radius']=r.uniform(3.25,3.65)
   it['bounds']['width']=(options-1)*pitch+11
   if inner:inside.add(it['id'])
  b['bounds']['width']=(options-1)*pitch+12;blocks.append(b)
 def nr(x,y,pitch,step,rad):
  blocks.append(P.nr_block(1+sum(b['kind']=='nr' for b in blocks),x,pitch,y,step,y-54,24,rad))
 # Each split has separate deterministic families with distinct placements,
 # pitches, row counts, label styles and clutter. No R8a/b holdout used to fit.
 if split=='train2':
  if i==0:mc(95,145,11,13.7,15.8,5);nr(330,176,19.2,13.9,4.3)
  elif i==1:mc(335,150,9,16.1,20.1,4,True);nr(82,178,17.5,12.6,4.1);nr(185,180,18.0,14.6,4.3)
  elif i==2:mc(92,120,10,24.4,12.9,4,False,True);mc(328,440,6,20.2,19.4,5,True)
  elif i==3:nr(94,180,16.4,12.4,4.1);nr(245,186,21.1,14.9,4.5);nr(397,390,18.8,13.1,4.4)
  elif i==4:mc(320,137,11,14.5,14.8,5,True);nr(100,427,18.2,14.2,4.5)
  elif i==5:pass # full negative
  elif i==6:mc(92,425,9,17.9,22.0,4,False,True);nr(310,190,18.3,13.9,4.3)
  elif i==7:mc(106,122,7,28.5,16.1,5);mc(340,382,10,13.2,18.9,4)
 elif split=='cal2':
  if i==0:mc(115,133,12,14.1,17.8,4);nr(350,180,20.2,14.4,4.5)
  elif i==1:nr(82,177,17.9,13.6,4.2);nr(245,427,19.9,14.6,4.4);mc(375,142,6,22.0,15.1,5,True)
  elif i==2:mc(93,160,9,16.4,13.6,5,True,True);mc(352,403,7,23.4,21.0,4)
  else:pass # full negative
 else:
  if i==0:mc(95,152,13,12.7,16.6,5);nr(327,184,19.4,14.4,4.35);nr(330,430,17.7,12.8,4.15)
  elif i==1:mc(333,121,10,14.8,12.6,4,True);mc(82,428,8,20.0,20.5,5,False,True);nr(95,185,20.0,14.1,4.4)
  elif i==2:nr(105,170,16.1,12.1,4.1);nr(198,177,18.6,15.0,4.5);nr(365,435,21.3,13.8,4.5)
  elif i==3:mc(99,138,12,15.3,18.7,4,False,True);mc(347,434,8,18.1,14.2,5,True)
  elif i==4:pass # full negative, exact lookalike answer structure with reference heading
  else:nr(351,175,19.2,14.2,4.4);mc(80,151,8,16.3,17.1,5);mc(320,435,7,19.4,21.6,4,True)
 im=Image.new('RGB',P.RASTER,(250,249,247));d=ImageDraw.Draw(im)
 P.text(d,42,35,['Unit review','Assessment form','Practice response sheet'][i%3],17,True)
 P.text(d,42,62,'Name: _________________________    Section: __________',10)
 for b in blocks:
  if b['kind']=='mc':
   first=b['items'][0]
   if first['id'] not in inside:
    for c in first['choices']:P.text(d,c['x'],c['y']-12,c['symbol'],7.4,True,'mm')
   for it in b['items']:
    c=it['choices'][0];P.text(d,c['x']-15-(i%3)*2,c['y'],it['id'][2:]+('.' if i%2 else ''),8,True,'mm')
    for c in it['choices']:
     P.outline(d,c)
     if it['id'] in inside:P.text(d,c['x'],c['y'],c['symbol'],5.4,True,'mm')
  else:
   item=b['items'][0];box=b['writingBoxes'][0]
   P.text(d,box['x']+box['width']*2,box['y']-12,item['id'].replace('NR','Response '),9,True,'mm')
   for q in b['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
   for s in item['slots']:
    for c in s['choices']:
     if split=='novel' and i==2 and item['id']=='NR2' and s==item['slots'][1] and c['symbol']=='1':
      x,y,rad=(c[k] for k in ('x','y','radius'));d.ellipse(P.scaled((x-rad,y-rad,x+rad,y+rad)),outline=(150,150,150),width=1)
     else:P.outline(d,c)
     P.text(d,c['x'],c['y'],c['symbol'],6.4,True,'mm')
 # Extra row/box distractors at varying non-overlapping locations.
 P.text(d,45,660,'Booklet code',9,True)
 for j in range(4+i%2):P.outline(d,P.bubble('',151+j*(15.0+i%3),665,3.45))
 P.text(d,367,654,'Office use only',9,True)
 for j in range(4):
  x=375+j*18;d.rectangle(P.scaled((x,665,x+15,681)),outline=P.INK,width=2)
 if not blocks:
  # Same local ring/label geometry as a response bank, but different meaning.
  # For the novel negative, even the writing frame is identical.
  fake=P.nr_block(9,111,18.4,214,14.1,160,24,4.3)
  P.text(d,95,124,'Worked example / do not mark',11,True)
  if split=='novel':
   for q in fake['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
  for slot in fake['items'][0]['slots']:
   for c in slot['choices']:P.outline(d,c);P.text(d,c['x'],c['y'],c['symbol'],6.4,True,'mm')
  P.text(d,340,147,'Reference legend',10,True)
  for j in range(6):
   for k in range(5):P.outline(d,P.bubble('',345+k*17.2,180+j*16.4,3.45))
 else:
  P.text(d,47,713,'Turn over for written work',9,True)
  for j in range(3):P.outline(d,P.bubble('',330+j*16,718,3.1))
 if split=='novel' and i in (1,5):
  pose=([(240,120),(1480,80),(1420,1840),(75,1940)],(1580,2050))
 else:
  pose=([(85+r.randrange(-25,25),80+r.randrange(-20,20)),(1470+r.randrange(-35,35),70+r.randrange(-25,25)),(1450+r.randrange(-40,40),1910+r.randrange(-35,35)),(65+r.randrange(-25,25),1940+r.randrange(-30,30))],(1570,2010))
 family='r8c-'+split+'-'+str(i);file=family+'.jpg'
 P.capture(im,pose,(155,159,157),[14,28,19,35,12,32,8,25][i]).filter(ImageFilter.GaussianBlur([.35,.5,.25,.45,.4,.55,.3,.5][i])).save(P.OUT/file,quality=85)
 corners,(w,h)=pose
 return dict(family=family,split=split,blank=dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners]),components=blocks)
records=[generate(s,i) for s,n in [('train2',8),('cal2',4),('novel',6)] for i in range(n)]
(P.OUT/'r8c-layouts.json').write_text(json.dumps(records,indent=2))
print('R8C_FIXTURES '+json.dumps([(v['family'],sum(len(b['items']) for b in v['components'])) for v in records]))
