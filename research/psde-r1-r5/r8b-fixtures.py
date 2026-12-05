"""R8a layout-disjoint synthetic families; no user images."""
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from random import Random
import sys,json
from PIL import Image,ImageDraw,ImageFilter
root=Path(sys.argv[1]).resolve()
spec=spec_from_file_location('portfolio',root/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P)
P.OUT.mkdir(exist_ok=True)
# Frozen before any R8b evaluation. New families only; no train/cal additions.
def generate(i):
 r=Random(82601+i*104729);blocks=[];mcnum=1
 def mc(x,ys,n=4,pitch=17.25):
  nonlocal mcnum
  b=P.mc_block('mc-'+str(mcnum),x,ys,mcnum);mcnum+=len(ys)
  for it in b['items']:
   if n==5:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],3.45))
   for j,c in enumerate(it['choices']):c['x']=x+j*pitch
   it['bounds']['width']=(n-1)*pitch+11
  b['bounds']['width']=(n-1)*pitch+12;blocks.append(b)
 def nr(x,y,pitch,step,rad):
  blocks.append(P.nr_block(1+sum(b['kind']=='nr' for b in blocks),x,pitch,y,step,y-54,24,rad))
 if i==0: # Dense MC creates competing 2D lattice; irregular NR layout.
  mc(295,[133+j*14 for j in range(12)],5,15.2);nr(85,412,17.4,13.1,4.2);nr(250,440,20.6,14.7,4.5)
 elif i==1: # Closely adjacent NR blocks; gaps and different pitches.
  nr(93,168,15.9,12.8,4.1);nr(179,173,18.1,14.9,4.4);nr(338,170,20.7,13.7,4.5)
  mc(105,[461,483,519,553,590],4,19.1)
 elif i==2: # Different MC pitches and lengths, including consecutive rows.
  mc(85,[152,173,195,217,242,267],4,12.8);mc(325,[146,168,195,222,250],5,21.1)
  mc(91,[447,478,509,540],5,15.8)
 elif i==3: # NR-only, one deliberately weak digit-ring and one interrupted outline.
  nr(90,180,15.6,12.2,4.0);nr(315,185,22.0,15.5,4.6);nr(205,442,18.2,13.8,4.3)
 elif i==4: # No response items. Structured identity code, survey legend, numeric reference matrix.
  pass
 else: # Mixed and perspective; near-row-size NR fragments and competing unlabelled rows.
  mc(88,[125,153,181,209,237],5,18.8);nr(300,188,19.1,14.4,4.35)
  nr(115,456,17.0,13.5,4.2);mc(346,[455,475,502,534],4,16.1)
 im=Image.new('RGB',P.RASTER,(250,249,247));d=ImageDraw.Draw(im)
 P.text(d,45,36,'Practice assessment',17,True)
 P.text(d,45,65,'Name: _______________________    Class: __________',10)
 P.text(d,45,746,'End of page',10)
 for b in blocks:
  if b['kind']=='mc':
   for c in b['items'][0]['choices']:P.text(d,c['x'],c['y']-16,c['symbol'],8,True,'mm')
   for it in b['items']:
    c=it['choices'][0];P.text(d,c['x']-20,c['y'],it['id'][2:],8,True,'mm')
    for c in it['choices']:P.outline(d,c)
  else:
   item=b['items'][0];box=b['writingBoxes'][0]
   P.text(d,box['x']+box['width']*2,box['y']-12,item['id'],10,True,'mm')
   for q in b['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
   for s in item['slots']:
    for c in s['choices']:
     if i==3 and item['id']=='NR1' and s==item['slots'][0] and c['symbol']=='1':
      x,y,rad=(c[k] for k in ('x','y','radius'));d.ellipse(P.scaled((x-rad,y-rad,x+rad,y+rad)),outline=(155,155,155),width=1)
     elif i==3 and item['id']=='NR3' and s==item['slots'][2] and c['symbol']=='2':
      x,y,rad=(c[k] for k in ('x','y','radius'));d.arc(P.scaled((x-rad,y-rad,x+rad,y+rad)),0,240,fill=P.INK,width=2)
     else:P.outline(d,c)
     P.text(d,c['x'],c['y'],c['symbol'],6.4,True,'mm')
 # Clutter in different locations from R8a. No truth answer mappings here.
 if i in (0,2,4):
  P.text(d,84,86,'Booklet code',9,True)
  for j in range(5):P.outline(d,P.bubble('',203+j*15.2,92,3.45))
 else:
  P.text(d,55,668,'Booklet code',9,True)
  for j in range(4):P.outline(d,P.bubble('',168+j*17.4,670,3.45))
 if i in (1,3,5):
  P.text(d,395,105,'Form reference',9,True)
  for j in range(4):d.rectangle(P.scaled((405+j*19,118,421+j*19,135)),outline=P.INK,width=2)
 if i==4:
  P.text(d,80,164,'Example only - do not mark',11,True)
  for j in range(4):
   for k in range(10):
    c=P.bubble(str(k),100+j*18,202+k*14,4.35);P.outline(d,c);P.text(d,c['x'],c['y'],c['symbol'],6.4,True,'mm')
  P.text(d,310,165,'Reference legend',10,True)
  for j in range(4):
   for k in range(5):P.outline(d,P.bubble('',324+k*17,192+j*17,3.45))
 else:
  P.text(d,360,665,'Example only',9,True)
  for j in range(3):
   for k in range(3):P.outline(d,P.bubble('',372+j*17,684+k*11,3.1))
 if i==5:
  pose=([(230,120),(1450,70),(1435,1840),(85,1950)],(1580,2050))
 else:
  pose=([(75+r.randrange(-20,20),80+r.randrange(-15,15)),(1470+r.randrange(-35,35),60+r.randrange(-25,25)),(1450+r.randrange(-40,40),1910+r.randrange(-35,35)),(65+r.randrange(-25,25),1940+r.randrange(-30,30))],(1570,2010))
 family='r8b-holdout-'+str(i);file=family+'.jpg'
 P.capture(im,pose,(154,159,157),[17,29,8,34,12,40][i]).filter(ImageFilter.GaussianBlur([.4,.5,.25,.6,.35,.55][i])).save(P.OUT/file,quality=85)
 corners,(w,h)=pose
 return dict(family=family,split='holdout',blank=dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners]),components=blocks)
records=[generate(i) for i in range(6)]
(P.OUT/'r8b-layouts.json').write_text(json.dumps(records,indent=2))
print('R8B_FIXTURES '+json.dumps([(r['family'],sum(len(b['items']) for b in r['components'])) for r in records]))
