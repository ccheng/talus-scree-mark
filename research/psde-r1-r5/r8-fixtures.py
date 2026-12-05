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
def generate(split,i):
 r=Random({'train':81301,'cal':81401,'test':81501}[split]+i*79)
 blocks=[]; mcnum=1
 def mc(x,ys,n=4):
  nonlocal mcnum
  b=P.mc_block('mc-'+str(mcnum),x,ys,mcnum);mcnum+=len(ys)
  if n==5:
   for it in b['items']:
    c=it['choices'][-1];it['choices'].append(P.bubble('E',c['x']+17.25,c['y'],c['radius']));it['bounds']['width']+=17.25
   b['bounds']['width']+=17.25
  blocks.append(b)
 def nr(x,y):
  pitch=r.uniform(16,21);step=r.uniform(12.7,15.2);radius=r.uniform(4.0,4.6)
  blocks.append(P.nr_block(1+sum(b['kind']=='nr' for b in blocks),x,pitch,y,step,y-55,25,radius))
 if split=='train':
  x=78 if i%2==0 else 440
  mc(x,[125+j*(22+i%3) for j in range(4+i%5)],4+i%2)
  if i!=5:
   nx=[270,420] if i%2==0 else [88,235]
   nr(nx[0],170)
   if i%3!=0:nr(nx[1],174)
   if i%3==2:nr(nx[0],435)
 elif split=='cal':
  mc(85+140*i,[116+j*25 for j in range(5+i)],4+i%2)
  nr(87,420);nr(267,426)
  if i!=1:nr(448,425)
 elif i==0:
  nr(90,162);nr(282,165);mc(110,[450,478,506,534,562],5);mc(360,[457,485,513,541],4)
 elif i==1:
  mc(100,[135,158,181,212,240,269],5);mc(390,[408,438,468,498,528],4)
 elif i==2:
  nr(100,159);nr(330,175);nr(210,430)
 # Test i==3 has no answer structures.
 im=Image.new('RGB',P.RASTER,(250,249,247));d=ImageDraw.Draw(im)
 P.text(d,43,37,'Practice assessment',17,True)
 P.text(d,43,65,'Student: _________________________    Date: __________',10)
 P.text(d,43,735,'Review your responses before submitting.',10)
 for b in blocks:
  if b['kind']=='mc':
   for c in b['items'][0]['choices']:P.text(d,c['x'],c['y']-17,c['symbol'],8,True,'mm')
   for it in b['items']:
    c=it['choices'][0];P.text(d,c['x']-20,c['y'],it['id'][2:],8,True,'mm')
    for c in it['choices']:P.outline(d,c)
  else:
   item=b['items'][0];box=b['writingBoxes'][0]
   P.text(d,box['x']+box['width']*2,box['y']-12,item['id'],10,True,'mm')
   for q in b['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
   for s in item['slots']:
    for c in s['choices']:P.outline(d,c);P.text(d,c['x'],c['y'],c['symbol'],6.4,True,'mm')
 P.text(d,48,662,'ID code',9,True)
 for j in range(4+i%2):P.outline(d,P.bubble('',115+j*17.25,667,3.45))
 for j in range(4):
  x=300+j*18;d.rectangle(P.scaled((x,655,x+15,672)),outline=P.INK,width=2)
 P.text(d,48,700,'Draft / not for marking',9,True)
 for j in range(3):P.outline(d,P.bubble('',178+j*17,704,3.5))
 if i%2==1:
  for j in range(3):
   for k in range(5):P.outline(d,P.bubble('',477+j*17,600+k*11,3))
 pose=([(80+r.randrange(-25,25),75+r.randrange(-15,15)),(1470+r.randrange(-35,35),65+r.randrange(-25,25)),(1450+r.randrange(-45,45),1920+r.randrange(-35,35)),(65+r.randrange(-25,25),1940+r.randrange(-30,30))],(1570,2010))
 family='r8-'+split+'-'+str(i);file=family+'.jpg'
 P.capture(im,pose,(156,159,156),r.randrange(8,26)).filter(ImageFilter.GaussianBlur(.25 if i%2 else .5)).save(P.OUT/file,quality=87)
 corners,(w,h)=pose
 return dict(family=family,split=split,blank=dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners]),components=blocks)
records=[generate(s,i) for s,n in [('train',6),('cal',3),('test',4)] for i in range(n)]
(P.OUT/'r8-layouts.json').write_text(json.dumps(records,indent=2))
print('R8_FIXTURES '+json.dumps([(r['family'],len(r['components'])) for r in records]))
