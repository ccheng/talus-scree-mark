"""R4-D4: independent geometric stress forms and wrong-print controls."""
import sys,json,random
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageDraw,ImageFilter,ImageFont
spec=spec_from_file_location('portfolio',Path(sys.argv[1])/'tests/acceptance/m4/portfolio-fixtures.py')
P=module_from_spec(spec);spec.loader.exec_module(P)
P.OUT=Path('tests/acceptance/m4/fixtures/r4d4');P.OUT.mkdir(parents=True,exist_ok=True)
poses=[([(92,110),(1448,52),(1500,1885),(54,1940)],(1580,2040)), ([(255,151),(1420,100),(1495,1802),(82,1942)],(1640,2060)), ([(180,145),(1260,210),(1190,1690),(83,1630)],(1430,1830)), ([(102,70),(1480,105),(1460,1910),(49,1875)],(1580,2010))]
forms=[];captures=[]
for i in range(12):
 rng=random.Random(732639+i*577);blocks=[];number=1;labels=[]
 for col in range(2):
  x=88+col*230+rng.randint(-10,10);pitch=rng.choice([14.8,18.7,21.4]);r=rng.choice([3.1,3.7,4.15]);ys=[112+col*23+rng.randint(-8,8)]
  for j in range(4+i%3):ys.append(ys[-1]+rng.choice([18,23,28]))
  b=P.mc_block('mc-'+str(col),x,ys,number);number+=len(ys)
  for it in b['items']:
   if (i+col)%2==0:it['choices'].append(P.bubble('E',x+4*pitch,it['choices'][0]['y'],r))
   for j,c in enumerate(it['choices']):c.update(x=x+j*pitch,radius=r)
   it['bounds']['width']=(len(it['choices'])-1)*pitch+12
  b['bounds']['width']=b['items'][0]['bounds']['width'];blocks.append(b)
 for j in range(2+(i%2)):
  x=80+j*175+rng.randint(-9,9);y=428+rng.randint(-10,14);px=rng.choice([16.8,18.9,20.6]);py=rng.choice([12.1,13.5,14.2]);r=rng.choice([3.7,4.1,4.35])
  blocks.append(P.nr_block(j+1,x,px,y,py,y-53,25,r))
 im=Image.new('RGB',P.RASTER,(250,249,246));d=ImageDraw.Draw(im)
 def label(id,x,y,text,size):
  font=ImageFont.truetype('DejaVuSans-Bold.ttf' if i%2 else 'LiberationSans-Regular.ttf',round(size*P.SCALE))
  xy=P.scaled((x,y));box=d.textbbox(xy,text,font=font,anchor='mm');d.text(xy,text,font=font,anchor='mm',fill=P.INK)
  l,t,r,b=[v/P.SCALE for v in box];labels.append(dict(id=id,bounds=dict(x=l,y=t,width=r-l,height=b-t)))
 P.text(d,40,27,'Response record / form '+str(190+i),16,True);P.text(d,40,52,'Candidate _____________________  Course ______',10)
 P.text(d,40,78,'Mark one choice per question',10,True)
 for b in blocks:
  if b['kind']=='mc':
   for c in b['items'][0]['choices']:P.text(d,c['x'],c['y']-14,c['symbol'],8,True,'mm')
   for it in b['items']:
    c=it['choices'][0];label(it['id'],c['x']-rng.choice([18,21,24]),c['y'],it['id'][2:]+('.' if i%2 else ''),8.5)
    for c in it['choices']:
     P.outline(d,c)
     if i%3!=1:P.text(d,c['x'],c['y'],c['symbol'],5.4,True,'mm')
  else:
   it=b['items'][0];q=b['writingBoxes'][0];label(it['id'],q['x']+2*q['width'],q['y']-12,['NR ','Response ','Numeric '][i%3]+it['id'][2:],9.2)
   for q in b['writingBoxes']:
    x,y,w,h=(q[k] for k in ('x','y','width','height'));d.rectangle(P.scaled((x,y,x+w,y+h)),outline=P.INK,width=2)
   for slot in it['slots']:
    for c in slot['choices']:
     P.outline(d,c);P.text(d,c['x'],c['y'],c['symbol'],6.1,False,'mm')
 P.text(d,39,676,'Booklet identifier (not scored)',9,True)
 for j in range(5):P.outline(d,P.bubble('',255+j*21,682,3.6))
 P.text(d,40,741,'Review your answers before submitting.',10)
 family='r4d4-qualification-'+str(i)
 def capture(src,suffix,k,curl=False):
  if curl:src=P.curl_response_sheet(src,across=(1.6 if curl=='mild' else 3.4)+(i%3)*.45,down=(-1 if i%2 else 1)*(2.1 if curl=='mild' else 4.2))
  pose=poses[k%4];file=family+'-'+suffix+'.jpg';corners,(w,h)=pose
  P.capture(src,pose,(153,160,163),[13,27,38,20][k%4]).filter(ImageFilter.GaussianBlur([.4,.6,.75,.48][k%4])).save(P.OUT/file,quality=[91,84,78,88][k%4])
  return dict(file=file,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners])
 def draw_mark(draw,c,style):
  x,y,r=c['x'],c['y'],c['radius']
  if style=='dark':P.outline(draw,c,.78,mark=True);return
  shade={'pencil':66,'light':151,'medium':105,'cross':48}[style]+rng.randint(-13,13)
  if style=='cross':
   draw.line([P.scaled((x-.62*r,y-.65*r)),P.scaled((x+.64*r,y+.62*r))],fill=(shade,shade,shade),width=3)
   draw.line([P.scaled((x-.58*r,y+.61*r)),P.scaled((x+.6*r,y-.61*r))],fill=(shade,shade,shade),width=3)
  else:
   factor={'pencil':.77,'light':.60,'medium':.70}[style]
   draw.ellipse(P.scaled((x-factor*r,y-factor*.92*r,x+factor*r,y+factor*r)),fill=(shade,shade,shade))
 def marked(role,style):
  page=im.copy();d=ImageDraw.Draw(page);truth=[];multi=False
  for b in blocks:
   for it in b['items']:
    if b['kind']=='mc':v=rng.choice([c['symbol'] for c in it['choices']]) if role=='key' or rng.random()>.17 else None
    else:v=rng.choice(['0.25','7   ','1234','36.4','42  '] if role=='key' else ['0.25','7   ','1234','36.4','42  ','    '])
    groups=[it['choices']] if b['kind']=='mc' else [s['choices'] for s in it['slots']]
    for g,ch in zip(groups,v or ''):
     if ch!=' ':draw_mark(d,next(c for c in g if c['symbol']==ch),style)
    state='single' if (v or '').strip() else 'blank'
    if role=='multiple' and b['kind']=='mc' and v and not multi:
     draw_mark(d,next(c for c in it['choices'] if c['symbol']!=v),style);multi=True;state='multiple';v=None
    truth.append(dict(id=it['id'],kind=b['kind'],rawText=v,state=state))
  if role=='multiple':assert multi
  return page,truth
 blank=capture(im,'blank',i)
 forms.append(dict(family=family,blank=blank,components=blocks,confirmedLabels=labels))
 keyStyle=['dark','medium','pencil','cross'][i%4];scans=[]
 for k,(role,style) in enumerate([('ordinary','pencil'),('mild','medium'),('strong','medium')]):
  src,truth=marked(role,style);scans.append(dict(role=role,style=style,capture=capture(src,role,i+k+1,role if role in ('mild','strong') else False),truth=truth))
 # Wrong print with identical page and labels. Shift only the printed bubble
 # row, or the whole set of bubble rows in one column, by a visible offset.
 src,truth=marked('ordinary','medium')
 for role,items,dx,dy in [('wrong-row',[blocks[0]['items'][2]],0,6.5),('wrong-block',blocks[1]['items'],6.5,0)]:
  changed=src.copy();dr=ImageDraw.Draw(changed)
  for it in items:
   cs=it['choices'];x=min(c['x']-c['radius'] for c in cs)-1.4;y=min(c['y']-c['radius'] for c in cs)-1.4;X=max(c['x']+c['radius'] for c in cs)+1.4;Y=max(c['y']+c['radius'] for c in cs)+1.4
   bb=P.scaled((x,y,X,Y));patch=src.crop(bb);dr.rectangle(bb,fill=(250,249,246));changed.paste(patch,P.scaled((x+dx,y+dy)))
  scans.append(dict(role=role,style='medium',capture=capture(changed,role,i+3),truth=[]))
 captures.append(dict(family=family,keyStyle=keyStyle,scans=scans))
(P.OUT/'layouts.json').write_text(json.dumps(forms))
(P.OUT/'completed.json').write_text(json.dumps(captures))
print('MIRAGE_R4D4_FIXTURES '+json.dumps(dict(forms=len(forms),valid=36,wrongPrint=24)))
