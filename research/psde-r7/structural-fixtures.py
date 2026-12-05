"""Structural targets, not OCR labels. Fixed novel controls plus prior frozen photographic-style blank layouts."""
import pathlib,sys,json,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);root=pathlib.Path(sys.argv[2]);cases=[]
def save(im,id,truth):
 im.save(out/(id+'.png'));cases.append(dict(id=id,file=id+'.png',width=im.width,height=im.height,expected=truth))
def row(d,x,y,n=5,p=34):
 r=11
 for j in range(n):d.ellipse((x+j*p-r,y-r,x+j*p+r,y+r),outline=20,width=2)
 return dict(kind='MC',box=[x-r,y-r,x+(n-1)*p+r,y+r],sites=n)
def nr(d,x,y,p=23):
 r=8
 for c in range(4):
  xx=x+c*p
  d.rectangle((xx-9,y-43,xx+9,y-20),outline=20,width=2)
  for j in range(10):d.ellipse((xx-r,y+j*p-r,xx+r,y+j*p+r),outline=20,width=2)
 return dict(kind='NR',box=[x-r,y-r,x+3*p+r,y+9*p+r],sites=40)
im=Image.new('L',(600,800),246);d=ImageDraw.Draw(im)
truth=[row(d,65,100),row(d,65,155),nr(d,70,330),nr(d,350,330)]
d.text((30,30),'Blank response layout',fill=20)
save(im,'unlabelled-mixed',truth)
im=Image.new('L',(600,800),246);d=ImageDraw.Draw(im)
truth=[nr(d,250,240)]
d.rectangle((50,580,550,650),outline=20,width=2)
save(im,'unlabelled-nr',truth)
im=Image.new('L',(600,800),246);d=ImageDraw.Draw(im)
d.rectangle((40,100,560,200),outline=20,width=2)
for x,y in [(90,320),(260,400),(485,510)]:d.ellipse((x-12,y-12,x+12,y+12),outline=20,width=2)
d.text((40,50),'REFERENCE ONLY',fill=20)
save(im,'negative',[])
folder=root/'tests/acceptance/m4/fixtures'
def transform(corners):
 src=[(0,0),(612,0),(612,792),(0,792)];a=[];b=[]
 for (x,y),q in zip(src,corners):
  u,v=q['x'],q['y'];a.extend([[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]);b.extend([u,v])
 return np.r_[np.linalg.solve(a,b),1].reshape(3,3)
for f in json.loads((folder/'cp27b-registration-manifests.json').read_text()):
 if f['family'] not in ['fresh-1','fresh-3']:continue
 v=f['blank'];im=Image.open(folder/v['file']).convert('RGB');H=transform(v['corners']);truth=[]
 for b in f['components']:
  for i in b['items']:
   choices=i['choices'] if i['kind']=='mc' else [c for s in i['slots'] for c in s['choices']]
   points=[]
   for c in choices:
    for dx in [-1,1]:
     for dy in [-1,1]:
      q=H@np.array([c['x']+dx*c['radius'],c['y']+dy*c['radius'],1]);points.append(q[:2]/q[2])
   a=np.array(points);truth.append(dict(kind=i['kind'].upper(),box=[float(a[:,0].min()),float(a[:,1].min()),float(a[:,0].max()),float(a[:,1].max())],sites=len(choices)))
 save(im,f['family'],truth)
assert len(cases)==5
(out/'cases.json').write_text(json.dumps(cases,indent=2))
