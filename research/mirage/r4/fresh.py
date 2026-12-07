"""New deterministic form designs and independent photo captures, not used in R1-R3."""
import sys,json,random
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageDraw,ImageFilter
spec=spec_from_file_location('portfolio',Path(sys.argv[1])/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P)
P.OUT=Path('tests/acceptance/m4/fixtures');P.OUT.mkdir(parents=True,exist_ok=True)
poses=[([(104,88),(1460,68),(1473,1890),(65,1930)],(1570,2020)), ([(226,154),(1442,82),(1510,1831),(96,1940)],(1630,2050)), ([(182,124),(1289,210),(1185,1710),(80,1640)],(1450,1830)), ([(84,110),(1510,49),(1450,1942),(55,1900)],(1580,2010))]
records=[];completed=[]
for i in range(12):
 rng=random.Random(2026120604+i);blocks=[];invalid=[];n=1
 for col in range(2):
  x=77+col*245+rng.randint(-7,7);pitch=rng.choice([15.5,17.5,20.0]);r=rng.choice([3.2,3.6,4.0]);ys=[121+col*13+j*rng.choice([19,22]) for j in range(6)]
  # Generate strictly increasing, independent row spacing without close overlaps.
  ys=[121+col*13]
  for j in range(5):ys.append(ys[-1]+rng.choice([19,22,25]))
  b=P.mc_block('mc-'+str(col),x,ys,n);n+=6
  for it in b['items']:
   if (i+col)%3==0:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],r))
   for k,c in enumerate(it['choices']):c.update(x=x+k*pitch,radius=r)
   it['bounds']['width']=(len(it['choices'])-1)*pitch+12
  b['bounds']['width']=b['items'][0]['bounds']['width'];blocks.append(b)
 for j in range(2+(i%3==0)):
  x=83+j*175+rng.randint(-8,8);y=421+rng.randint(-8,15);px=rng.choice([16.5,18.2,21.0]);py=rng.choice([12.0,13.6,14.4]);r=rng.choice([3.6,4.0,4.3])
  blocks.append(P.nr_block(j+1,x,px,y,py,y-52,24,r))
 if i==10:invalid=['NR2']
 if i==11:invalid=['MC4']
 im=Image.new('RGB',P.RASTER,(252,250,248));d=ImageDraw.Draw(im)
 P.text(d,41,30,'Classroom response form '+chr(65+i),16,True);P.text(d,41,54,'Name _____________________  Section ______',10)
 P.text(d,41,81,'Select one answer in each row',10,True)
 for b in blocks:
  if b['kind']=='mc':
   for c in b['items'][0]['choices']:P.text(d,c['x'],c['y']-14,c['symbol'],8,True,'mm')
   for it in b['items']:
    c=it['choices'][0];P.text(d,c['x']-rng.choice([18,20,22]),c['y'],it['id'][2:]+('.' if i%2 else ''),8,True,'mm')
    for c in it['choices']:
     P.outline(d,c)
     if i%2==0 or it['id'] in invalid:
      ch={'B':'D','D':'B'}.get(c['symbol'],c['symbol']) if it['id'] in invalid else c['symbol']
      P.text(d,c['x'],c['y'],ch,5.3,True,'mm')
  else:
   it=b['items'][0];q=b['writingBoxes'][0];label=('NR ' if i%3==0 else 'Response ' if i%3==1 else 'Numeric ')+it['id'][2:]
   P.text(d,q['x']+2*q['width'],q['y']-12,label,9,True,'mm')
   for q in b['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
   for k,s in enumerate(it['slots']):
    for c in s['choices']:
     P.outline(d,c);ch={'3':'8','8':'3'}.get(c['symbol'],c['symbol']) if it['id'] in invalid and k==2 else c['symbol']
     P.text(d,c['x'],c['y'],ch,6.2,False,'mm')
 # Negative semantic controls: labels without a grid and an unscored sample.
 if i in (8,9,10,11):P.text(d,475,650,'NR 99',10,True,'mm')
 P.text(d,42,688,'Booklet reference — not scored',9,True)
 for j in range(5):P.outline(d,P.bubble('',260+j*19,693,3.5))
 P.text(d,41,744,'End of form. Check that all responses are complete.',9)
 family='mirage-r4-fresh-'+str(i)
 def capture(src,suffix,k):
  pose=poses[k%len(poses)];file=family+'-'+suffix+'.jpg';corners,(w,h)=pose
  P.capture(src,pose,(151,158,162),[12,25,34,19][k%4]).filter(ImageFilter.GaussianBlur([.35,.55,.7,.45][k%4])).save(P.OUT/file,quality=[91,85,79,88][k%4])
  return dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners])
 blank=capture(im,'blank',i)
 records.append(dict(family=family,split='mirage_r4_fresh',blank=blank,components=blocks,invalidPrint=invalid))
 if invalid:continue
 def values(k):
  out={}
  for b in blocks:
   for it in b['items']:
    if it['kind']=='mc':out[it['id']]=rng.choice([c['symbol'] for c in it['choices']]) if k==0 or rng.random()>.15 else None
    else:out[it['id']]=rng.choice(['12.3','0.25','47  ','1234','7   '] if k==0 else ['12.3','0.25','47  ','1234','7   ','    '])
  return out
 scans=[]
 for k in range(3):
  v=values(k);filled,facts=P.marked(im,blocks,[],v,pencil=k!=0)
  scans.append(dict(role='key' if k==0 else 'student',capture=capture(filled,'key' if k==0 else 'student-'+str(k),i+k+1),truth=facts))
 completed.append(dict(family=family,scans=scans))
(P.OUT/'mirage-r4-layouts.json').write_text(json.dumps(records))
(P.OUT/'mirage-r4-completed.json').write_text(json.dumps(completed))
print('MIRAGE_R4_FRESH '+json.dumps({'forms':len(records),'validForms':len(completed),'completedCaptures':sum(len(x['scans']) for x in completed)}))
