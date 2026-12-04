"""Small fixed synthetic blank-sheet OCR/grounding controls. No personal data."""
import json,sys,pathlib
from PIL import Image,ImageDraw,ImageFont,ImageFilter
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
cases=[]
def f(n):return ImageFont.truetype(font,n)
def text(d,xy,s,n):
 d.text(xy,s,font=f(n),fill=15);return {'label':s,'box':list(d.textbbox(xy,s,font=f(n)))}
def ring(d,x,y,r,s):
 d.ellipse((x-r,y-r,x+r,y+r),outline=20,width=2)
 if s:
  ft=f(max(8,int(r*1.3)));bb=d.textbbox((0,0),s,font=ft)
  d.text((x-(bb[2]+bb[0])/2,y-(bb[3]+bb[1])/2),s,font=ft,fill=20)
def nr(d,x,y,number,p=25):
 label=text(d,(x,y),f'NR {number}',26)
 for c in range(4):
  xx=x+16+c*p;d.rectangle((xx-11,y+40,xx+11,y+65),outline=25,width=2)
  for k in range(10):ring(d,xx,y+92+k*p,p*.38,str(k))
 return label
def mc(d,x,y,number,p=40):
 label=text(d,(x,y),f'MC {number}',26)
 for c,s in enumerate('ABCDE'):ring(d,x+120+c*p,y+17,p*.35,s)
 return label
def save(im,name,labels,task='<OCR_WITH_REGION>'):
 file=name+'.png';im.save(out/file)
 cases.append({'id':name,'file':file,'width':im.width,'height':im.height,'expected':labels,'task':task})
im=Image.new('L',(256,256),245);d=ImageDraw.Draw(im);ring(d,128,128,66,'7')
save(im,'single-digit',[{'label':'7','box':[105,96,151,162]}],'<OCR>')
im=Image.new('L',(320,460),245);d=ImageDraw.Draw(im);a=nr(d,96,32,4,30);save(im,'nr-crop',[a])
im=Image.new('L',(720,960),245);d=ImageDraw.Draw(im);labels=[mc(d,45,60,1),mc(d,45,130,2),nr(d,75,300,3,30),nr(d,365,300,4,30)];text(d,(45,820),'REFERENCE ONLY',23)
save(im,'whole-sheet',labels)
# Fixed degraded capture surrogate; preserve coordinates for comparison.
save(im.filter(ImageFilter.GaussianBlur(.85)),'whole-sheet-blur',labels)
im=Image.new('L',(320,460),245);d=ImageDraw.Draw(im);text(d,(25,30),'REFERENCE ONLY',24);d.rectangle((30,80,290,400),outline=15,width=2)
save(im,'negative-no-questions',[])
(out/'cases.json').write_text(json.dumps(cases,indent=2))
