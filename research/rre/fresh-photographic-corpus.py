"""RRE-23: new synthetic layout families with font-rendered text and camera-like raster transforms.
No student data. This is a PSDE-authored characterization set, not an independently sealed reserve.
"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
import cv2 as cv

W,H=660,840
OUT=Path(sys.argv[1]); OUT.mkdir(parents=True,exist_ok=True)
font=lambda size: ImageFont.truetype('DejaVuSans.ttf',size)
font_bold=lambda size: ImageFont.truetype('DejaVuSans-Bold.ttf',size)

def page(family,variant='ordinary'):
    im=Image.new('L',(W,H),248); d=ImageDraw.Draw(im); groups=[]; actual={}
    def title(text,x,y): d.text((x,y),text,font=font_bold(18),fill=25)
    def words(text,x,y): d.text((x,y),text,font=font(13),fill=35)
    def group(id,x,y,n,vertical=False):
        r=7; pitch=23; cs=[]; ac=[]
        for k in range(n):
            bx=x+(0 if vertical else k*pitch); by=y+(k*pitch if vertical else 0)
            xx=bx+(11 if variant=='row-shift' and id=='MC4' else 0); yy=by
            cs.append(dict(x=bx,y=by,r=r,symbol=str(k))); ac.append((xx,yy,r))
            d.ellipse((xx-r,yy-r,xx+r,yy+r),outline=28,width=2)
            if vertical: d.text((xx,yy),str(k),font=font(9),anchor='mm',fill=35)
        groups.append(dict(id=id,choices=cs)); actual[id]=ac
    title('Form P — Kinematics' if family==0 else 'Form Z — Energy',24,20)
    words('Record all answers on this sheet. Use the correct form.',24,49)
    for i in range(6):
        col=i%2 if family==0 else i//3; row=i//2 if family==0 else i%3
        x=35+col*310; y=100+row*89
        title(f'{i+1}. Multiple choice',x,y)
        words('Select one option A to D' if not(variant=='different-text' and i in [2,3]) else 'Select one option E to H',x,y+23)
        group(f'MC{i+1}',x+55,y+58,4)
    for q in range(2):
        x=40+q*320; y=390+(15*q if family else 0)
        title(f'{q+7}. Numerical response',x,y)
        words('Fill each column from 0 to 9.',x,y+28)
        for c in range(4): group(f'NR{q+7}.{c+1}',x+30+c*41,y+68,10,True)
        d.rectangle((x+10,y+48,x+180,y+288),outline=95,width=1)
        words('Units and significant digits',x,y+303)
        words('For teacher use only',x,y+331)
    words('End of response sheet — confirm the form code.',24,786)
    return im,groups,actual

def capture(im,seed,variant):
    rng=np.random.default_rng(seed); ar=np.asarray(im,dtype=np.float32)/255
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    strength=3.7 if variant=='warp' else 1.1
    ar=cv.remap(ar,xx+strength*np.sin(yy/H*5),yy+strength*np.cos(xx/W*5),cv.INTER_LINEAR,borderMode=cv.BORDER_CONSTANT,borderValue=.96)
    light=1-.10*yy/H-(.33 if variant=='shadow' else .10)*np.exp(-((xx-220)**2+(yy-510)**2)/45000)
    ar=cv.GaussianBlur(ar,(5,5),.85 if variant=='blur' else .55)*light
    ar+=rng.normal(0,.009 if variant!='blur' else .015,ar.shape)
    src=np.float32([[0,0],[W-1,0],[W-1,H-1],[0,H-1]])
    dst=np.float32([[24,16],[W+2,35],[W-8,H+23],[12,H+3]])
    M=cv.getPerspectiveTransform(src,dst)
    cam=cv.warpPerspective(np.uint8(np.clip(ar,0,1)*255),M,(W+40,H+45),borderValue=190)
    if variant=='crop': cam[int(H*.7):,:]=190
    return cv.warpPerspective(cam,cv.getPerspectiveTransform(dst,src),(W,H),borderValue=255)

for family in range(2):
    folder=OUT/f'family-{family}'; folder.mkdir(exist_ok=True)
    ref,groups,_=page(family); ref=np.asarray(ref); (folder/'blank.gray').write_bytes(ref.tobytes())
    cases=[]
    for i,variant in enumerate(['ordinary','warp','shadow','blur','weak','erasure','different-text','row-shift','crop']):
        seed=90100+family*1000+i; rng=np.random.default_rng(seed)
        im,_,actual=page(family,variant); d=ImageDraw.Draw(im); truth={}
        for j,g in enumerate(groups):
            n=len(g['choices']); indices=[] if j%5==0 else [1,3] if j%5==1 else [int(rng.integers(n))]
            truth[g['id']]={'state':'blank' if not indices else 'single' if len(indices)==1 else 'multiple','indices':indices}
            for k,(x,y,r) in enumerate(actual[g['id']]):
                ghost=variant=='erasure' and not indices and k==0
                if k not in indices and not ghost: continue
                shade=205 if ghost else 192 if variant=='weak' and j%5==2 else int(rng.integers(35,95))
                for l in range(19):
                    dx,dy=rng.uniform(-r*.53,r*.53,2); rad=rng.uniform(1.1,2.7)
                    d.ellipse((x+dx-rad,y+dy-rad,x+dx+rad,y+dy+rad),fill=shade)
        image=capture(im,seed,variant); name=variant+'.gray'; (folder/name).write_bytes(image.tobytes())
        cases.append(dict(name=variant,wrongLayout=variant in ['different-text','row-shift','crop'],truth=truth,candidates=[dict(name='page-seed',file=name)]))
    (folder/'manifest.json').write_text(json.dumps(dict(width=W,height=H,reference='blank.gray',groups=groups,truth={},cases=cases),indent=2))
print('Generated two fresh layout families with 18 rectified synthetic photographic captures.')
