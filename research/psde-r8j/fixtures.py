"""New R8j developer-authored layout families, held out from every fit."""
import sys,json
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageDraw,ImageFont,ImageFilter
root=Path(sys.argv[1]).resolve()
spec=spec_from_file_location('portfolio',root/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P);P.OUT.mkdir(exist_ok=True)
def make(i):
 blocks=[];styles={};invalid=[];prints=[];num=1
 def mc(x,ys,pitch,n,style,radius,wrong=False):
  nonlocal num
  b=P.mc_block('mc-'+str(num),x,ys,num);num+=len(ys)
  for it in b['items']:
   if n==5:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],radius))
   for k,c in enumerate(it['choices']):c.update(x=x+k*pitch,radius=radius)
   it['bounds']['width']=(n-1)*pitch+12
  b['bounds']['width']=(n-1)*pitch+12
  blocks.append(b);styles[b['id']]=style
  if wrong:invalid.append(b['items'][len(ys)//2]['id'])
 def nr(x,y,px,py,r,wrong=False):
  b=P.nr_block(1+sum(z['kind']=='nr' for z in blocks),x,px,y,py,y-51,23,r);blocks.append(b)
  if wrong:invalid.append(b['items'][0]['id'])
 if i==0:
  mc(88,[130,147,164,181,215,232,249],14.4,4,'inside',3.0);mc(320,[144,178,212,246,280],21.5,5,'top',4.1);nr(195,465,18.4,13.2,4.1)
 elif i==1:
  mc(78,[145,170,195,220,245,270],18,5,'inside',4.2);nr(340,181,19.4,14.3,4.5);nr(100,445,18.5,13.2,4.0)
 elif i==2:
  mc(345,[122,162,202,242,282,322],16.7,4,'top',3.25);nr(82,186,16.8,12.4,3.85);nr(205,192,21.1,14.7,4.4);mc(103,[455,495,535,575],23,5,'inside',3.4)
 elif i==3:
  mc(98,[155,176,197,218,239,260],15.2,4,'inside',3.5,True);nr(340,186,20,14,4.2,True)
 elif i==4:
  mc(90,[128,150,172,194,216,238],12.6,5,'inside',2.7);mc(323,[403,427,451,475,499,523],23,4,'top',4.1);nr(358,185,17.4,12.2,3.9)
 elif i==5:pass
 elif i==6:
  mc(112,[126,147,168,189,210,231,252,273],18.2,5,'top',3.6);nr(330,198,19,14.2,4.3)
 else:
  nr(90,175,16.2,12.6,4.0);nr(220,183,18.3,13.6,4.2);nr(390,183,22,15,4.5);mc(138,[466,491,516,541],19.4,4,'inside',3.6)
 im=Image.new('RGB',P.RASTER,(252,251,248));d=ImageDraw.Draw(im)
 def text(x,y,s,size=9,bold=False,anchor='lt'):
  fname=('LiberationSerif-' if i%3==0 else 'DejaVuSans-' if i%3==1 else 'LiberationSans-')
  fname+=('Bold.ttf' if bold else ('Book.ttf' if 'DejaVuSans-'==fname else 'Regular.ttf'))
  if fname=='DejaVuSans-Book.ttf':fname='DejaVuSans.ttf'
  font=ImageFont.truetype(fname,round(size*P.SCALE));xy=P.scaled((x,y))
  box=d.textbbox(xy,s,font=font,anchor=anchor);prints.append(dict(text=s,box=[v/P.SCALE for v in box]))
  d.text(xy,s,font=font,anchor=anchor,fill=(25,27,31))
 text(39,29,'Answer record — section '+str(i+1),17,True);text(39,57,'Name ____________________     Form _______',10)
 def draw_nr(b,title,wrong=False):
  it=b['items'][0];c=it['slots'][0]['choices'][0];text(c['x'],c['y']-61,title,9,True)
  for q in b['writingBoxes']:
   x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
  for k,s in enumerate(it['slots']):
   for c in s['choices']:
    P.outline(d,c)
    ch={'3':'8','8':'3'}.get(c['symbol'],c['symbol']) if wrong and k==2 else c['symbol']
    text(c['x'],c['y'],ch,6.2,False,'mm')
 for b in blocks:
  if b['kind']=='nr':draw_nr(b,'Response '+b['items'][0]['id'][2:],b['items'][0]['id'] in invalid);continue
  style=styles[b['id']];first=b['items'][0]
  if style=='top':
   for c in first['choices']:text(c['x'],c['y']-14,c['symbol'],8,True,'mm')
  for it in b['items']:
   c=it['choices'][0];text(c['x']-19,c['y'],it['id'][2:],8,True,'mm')
   for c in it['choices']:
    P.outline(d,c)
    if style=='inside':
     ch={'B':'D','D':'B'}.get(c['symbol'],c['symbol']) if it['id'] in invalid else c['symbol']
     text(c['x'],c['y'],ch,5.3,True,'mm')
 if i in (5,6):
  fake=P.nr_block(99,105,18.4,205 if i==5 else 474,13.6,154 if i==5 else 423,23,4.2)
  draw_nr(fake,'Worked example — not scored')
  text(345,448,'Sample only',10,True)
  for k in range(5):
   c=P.bubble('ABCDE'[k],345+k*20,477,3.5);P.outline(d,c);text(c['x'],c['y'],c['symbol'],5.2,True,'mm')
 if i==5:
  text(340,155,'Reference code',10,True)
  for j in range(4):
   for k in range(5):P.outline(d,P.bubble('',345+k*17,180+j*19,3.4))
 text(42,695,'Booklet code',9,True)
 for j in range(5):P.outline(d,P.bubble('',140+j*18,700,3.5))
 text(40,743,'End of response form',9)
 poses=[([(123,97),(1460,78),(1435,1870),(83,1934)],(1570,2020)), ([(210,142),(1440,75),(1500,1840),(86,1950)],(1600,2050)), ([(185,130),(1290,200),(1180,1690),(85,1620)],(1450,1830))]
 pose=poses[i%3];family='r8j-fresh-'+str(i);file=family+'.jpg'
 P.capture(im,pose,(158,163,156),[16,26,32,9,29,18,13,35][i]).filter(ImageFilter.GaussianBlur([.45,.7,.55,.35,.8,.6,.5,.65][i])).save(P.OUT/file,quality=[86,78,83,92,74,81,88,79][i])
 corners,(w,h)=pose
 return dict(family=family,split='r8j_fresh',blank=dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners]),components=blocks,invalidPrint=invalid,printedText=prints)
records=[make(i) for i in range(8)]
(P.OUT/'r8j-layouts.json').write_text(json.dumps(records,indent=2))
print('R8J_FIXTURES '+json.dumps([(r['family'],sum(len(b['items']) for b in r['components']),r['invalidPrint']) for r in records]))
