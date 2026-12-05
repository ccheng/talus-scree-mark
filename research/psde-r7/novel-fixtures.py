"""Novel synthetic crop controls for LFM incremental semantic arbitration, fixed before inference.
No original/student photographs. No ground truth in prompts. All coordinates pixel units."""
import sys,json,pathlib,random,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
rng=random.Random(718250)
cases=[]
def circle(d,x,y,r,glyph=None):
 d.ellipse((x-r,y-r,x+r,y+r),outline=28,width=2)
 if glyph is not None:d.text((x,y),str(glyph),fill=45,anchor='mm',font=ImageFont.truetype('DejaVuSans.ttf',max(9,int(r*1.15))))
def case(id,expected,paint,w=330,h=230,photo=False):
 im=Image.new('L',(w,h),248);d=ImageDraw.Draw(im);paint(d)
 if photo:
  # Mild contrast, skew and uneven illumination, not a physical photograph.
  im=im.transform(im.size,Image.Transform.AFFINE,(1,.045,-5,-.025,1,5),resample=Image.Resampling.BICUBIC,fillcolor=247).filter(ImageFilter.GaussianBlur(.45))
  pix=im.load()
  for y in range(h):
   for x in range(w):pix[x,y]=max(0,min(255,pix[x,y]-int(18*x/w+9*y/h)+rng.randrange(-2,3)))
 im.save(out/(id+'.png'))
 cases.append(dict(id=id,file=id+'.png',source='novel',arm='heldout',partial=[],expected=[] if expected=='NONE' else [dict(kind=expected)],native=None,width=w,height=h))
def mc(d,n=5,labels=True):
 d.text((18,100),'12.',fill=40)
 for i in range(n):circle(d,65+40*i,110,12,'ABCDE'[i] if labels else None)
def nr(d,labels=True,frame=True):
 for i in range(4):
  if frame:d.rectangle((93+33*i,12,115+33*i,33),outline=35,width=2)
  for j in range(10):circle(d,104+33*i,53+21*j,7,str(j) if labels else None)
def false_header(d):
 d.text((18,100),'ID',fill=40)
 for i in range(4):
  x=66+40*i
  d.ellipse((x-12,98,x+12,122),outline=28,width=2)
  d.line((x-5,110,x+5,110),fill=40,width=2)
case('novel-mc-5-labelled','MC',lambda d:mc(d,5),photo=True)
case('novel-mc-4-unlabelled','MC',lambda d:mc(d,4,False))
case('novel-nr-labelled','NR',nr,h=275,photo=True)
case('novel-nr-unlabelled','NR',lambda d:nr(d,False,False),h=275)
case('novel-negative-header','NONE',false_header,photo=True)
case('novel-negative-rectangle','NONE',lambda d:d.rectangle((45,58,285,173),outline=28,width=2))
case('novel-negative-single-ring','NONE',lambda d:circle(d,165,110,17,'3'))
case('novel-negative-four-writing-boxes','NONE',lambda d:[d.rectangle((66+i*48,92,102+i*48,128),outline=28,width=2) for i in range(4)],photo=True)
(out/'cases.json').write_text(json.dumps(cases,indent=2))
