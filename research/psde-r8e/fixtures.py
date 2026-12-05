"""R8e frozen, fresh layout families. Developer authored, not independent ISTE."""
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from random import Random
import sys,json,math
from PIL import Image,ImageDraw,ImageFilter,ImageFont
root=Path(sys.argv[1]).resolve()
spec=spec_from_file_location('portfolio',root/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P);P.OUT.mkdir(exist_ok=True)
def make(i):
 r=Random(95231+i*104729);blocks=[];num=1;styles={}
 def mc(x,rows,pitch,options,style,rad=3.5):
  nonlocal num
  b=P.mc_block('block-'+str(num),x,rows,num);num+=len(rows)
  for it in b['items']:
   if options==5:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],rad))
   for j,c in enumerate(it['choices']):c['x']=x+j*pitch;c['radius']=rad
   it['bounds']['width']=(options-1)*pitch+12
  b['bounds']['width']=(options-1)*pitch+12;blocks.append(b);styles[b['id']]=style
 def nr(x,y,px,py,rad,frame=True):
  b=P.nr_block(1+sum(b['kind']=='nr' for b in blocks),x,px,y,py,y-52,22,rad)
  if not frame:b['writingBoxes']=[]
  blocks.append(b)
 if i==0: # three separate MC columns, heterogeneous pitch and alternating labels
  mc(65,[135+19*k for k in range(12)],13,4,'inside');mc(249,[144+24*k for k in range(9)],16,5,'top');mc(438,[125+29*k for k in range(9)],19,4,'inside')
 elif i==1: # numerical banks interleaved with isolated MC rows
  nr(82,188,16,12.7,4.15);nr(295,191,21,14.2,4.5);mc(438,[147,183,248,296],16,5,'inside');mc(85,[440,479,518,579],20,4,'top')
 elif i==2: # two vertically separated blocks with repeated option header
  mc(100,[119,143,167,203,227,251,275,299],23,5,'top');mc(310,[410,425,440,455,486,501,516,531,546,561],13.4,4,'inside');nr(376,175,20.5,15,4.5)
 elif i==3: # no writing frames, supported NR layout but incomplete marking profile
  nr(104,188,18.4,12.5,4.2,False);nr(313,191,21.5,14,4.4,False);mc(88,[460+21*k for k in range(9)],18.4,4,'inside')
 elif i==4: # real grids alongside same-geometry nonresponse examples
  mc(87,[160+16*k for k in range(8)],17.2,5,'top');nr(325,178,18,13.3,4.35)
 elif i==5: # full negative: reference grid and sample row
  pass
 elif i==6: # small bubbles, variable y spacing, separated MC groups
  mc(86,[122,138,154,202,218,234,282,298,314],11.8,4,'inside',2.8);mc(329,[129,153,177,201,225,249,273,297,321],24,5,'top',3.15);nr(215,465,15.2,11.9,3.8)
 else: # predominantly NR, tightly packed across different banks
  nr(75,186,15.5,12.3,4.0);nr(160,188,17.1,12.7,4.15);nr(264,181,19.4,13.1,4.35);nr(408,191,22,14.4,4.4)
 im=Image.new('RGB',P.RASTER,(254,253,250));d=ImageDraw.Draw(im)
 def text(x,y,s,size=9,bold=False,anchor='lt'):
  font=('LiberationSerif-' if i%2 else 'LiberationSans-')+('Bold.ttf' if bold else 'Regular.ttf')
  d.text(P.scaled((x,y)),s,font=ImageFont.truetype(font,round(size*P.SCALE)),fill=(33,35,39),anchor=anchor)
 text(38,25,['FORM C / Selected response','Science assessment','Section 2 — record responses','Response form'][i%4],18,True)
 text(38,55,'Candidate ID _____________________      Date __________',10)
 d.line(P.scaled((36,76,576,76)),fill=(100,100,100),width=2)
 def draw_nr(b,heading):
  it=b['items'][0];c=it['slots'][0]['choices'][0]
  text(c['x'],c['y']-64,heading,10,True)
  for q in b['writingBoxes']:
   x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
  for s in it['slots']:
   for c in s['choices']:
    P.outline(d,c);text(c['x'],c['y'],c['symbol'],6.5,False,'mm')
 for b in blocks:
  if b['kind']=='nr':draw_nr(b,'Numeric '+b['items'][0]['id'][2:]);continue
  st=styles[b['id']];first=b['items'][0]
  if st=='top':
   for c in first['choices']:text(c['x'],c['y']-13,c['symbol'],8,True,'mm')
  for it in b['items']:
   a=it['choices'][0];text(a['x']-18,a['y'],it['id'][2:]+')',8.5,True,'mm')
   for c in it['choices']:
    P.outline(d,c)
    if st=='inside':text(c['x'],c['y'],c['symbol'],5.2,True,'mm')
 if i in (4,5):
  fake=P.nr_block(99,96 if i==4 else 175,19.2,472 if i==4 else 221,13.5,420 if i==4 else 169,22,4.35)
  draw_nr(fake,'Worked example — not a response')
  y=650 if i==4 else 460
  text(334,y-20,'Legend / sample only',10,True)
  for k in range(5):
   c=P.bubble('ABCDE'[k],344+k*20,y,3.5);P.outline(d,c);text(c['x'],c['y'],c['symbol'],5.5,True,'mm')
 text(38,739,'Do not write outside response areas.',9)
 for k in range(5):
  x=435+k*20;d.rectangle(P.scaled((x,728,x+13,742)),outline=(100,100,100),width=1)
 poses=[([(110,90),(1480,55),(1420,1860),(70,1940)],(1570,2010)), ([(236,180),(1430,80),(1505,1800),(110,1950)],(1600,2040)), ([(240,130),(1210,215),(1130,1620),(100,1550)],(1450,1810))]
 pose=poses[i%3];family='r8e-fresh-'+str(i);file=family+'.jpg'
 P.capture(im,pose,(170,168,159),[12,32,20,9,28,14,18,36][i]).filter(ImageFilter.GaussianBlur([.3,.55,.4,.6,.4,.5,.7,.4][i])).save(P.OUT/file,quality=[92,84,87,80,89,85,78,86][i])
 corners,(w,h)=pose
 return dict(family=family,split='qualification',blank=dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners]),components=blocks)
records=[make(i) for i in range(8)]
(P.OUT/'r8e-layouts.json').write_text(json.dumps(records,indent=2))
