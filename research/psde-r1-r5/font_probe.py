"""Synthetic machine-printed glyph-in-ring HOG/SVM probe; no user data."""
import json, string, subprocess, hashlib
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from sklearn.svm import LinearSVC
from sklearn.metrics import confusion_matrix
from functools import lru_cache
LABELS=string.digits+string.ascii_uppercase+'_'
TRAIN=['DejaVu Sans','DejaVu Serif','Liberation Sans','Liberation Serif','Noto Sans','Noto Serif']
CAL=['Lato']; TEST=['Go','Andika','Liberation Mono']
S=48; SS=3
rng=np.random.default_rng(20261204)
@lru_cache(None)
def path(f): return subprocess.check_output(['fc-match','-f','%{file}',f],text=True).strip()
@lru_cache(None)
def font(f,sz): return ImageFont.truetype(path(f),sz)
def raster(f,ch,hard):
    im=Image.new('L',(S*SS,S*SS),255); d=ImageDraw.Draw(im)
    cx,cy=(S/2+rng.uniform(-2,2,2))*SS
    rx=rng.uniform(17,21)*SS; ry=rx*rng.uniform(.82,1.07)
    if ch=='0': rx*=rng.uniform(.80,1.0); ry*=rng.uniform(.80,1.0)
    d.ellipse((cx-rx,cy-ry,cx+rx,cy+ry),outline=int(rng.integers(10,65)),width=int(rng.integers(3,8)))
    if ch!='_':
        ft=font(f,int(rng.uniform(23,34)*SS)); box=d.textbbox((0,0),ch,font=ft)
        dx,dy=rng.uniform(-2.2,2.2,2)*SS
        d.text((cx-(box[0]+box[2])/2+dx,cy-(box[1]+box[3])/2+dy),ch,font=ft,fill=int(rng.integers(0,80)))
    im=im.rotate(float(rng.uniform(-9,9)),resample=Image.Resampling.BICUBIC,fillcolor=255)
    im=im.filter(ImageFilter.GaussianBlur(float(rng.uniform(.2,2.3 if hard else 1.6))))
    a=np.asarray(im.resize((S,S),Image.Resampling.LANCZOS),dtype=np.float32)
    xx,yy=np.meshgrid(np.linspace(-1,1,S),np.linspace(-1,1,S)); a=a+rng.uniform(-26,26)*xx+rng.uniform(-18,18)*yy+rng.normal(0,4 if hard else 2,a.shape)
    return np.clip(a,0,255).astype('uint8')
def features(a,core):
    if core: a=cv2.resize(a[7:41,7:41],(48,48))
    hog=cv2.HOGDescriptor((48,48),(16,16),(8,8),(8,8),9)
    return hog.compute(a).ravel()
def data(fs,n,hard):
    rows=[]; ys=[]; names=[]
    for f in fs:
        for ch in LABELS:
            for _ in range(n):
                rows.append(raster(f,ch,hard)); ys.append(ch); names.append(f)
    return rows,np.array(ys),np.array(names)
tr,y,_=data(TRAIN,20,False); cal,yc,_=data(CAL,20,True); te,yt,ft=data(TEST,20,True)
out={'seed':20261204,'train':len(tr),'calibration':len(cal),'test':len(te),'font_sha256':{f:hashlib.sha256(Path(path(f)).read_bytes()).hexdigest() for f in TRAIN+CAL+TEST},'models':{}}
for core in (False,True):
    X=np.array([features(a,core) for a in tr]); C=np.array([features(a,core) for a in cal]); T=np.array([features(a,core) for a in te]); model=LinearSVC(C=.2,max_iter=5000,random_state=1);model.fit(X,y)
    def predict(x):
        s=model.decision_function(x); ids=np.argsort(s,axis=1);return model.classes_[ids[:,-1]],s[np.arange(len(s)),ids[:,-1]]-s[np.arange(len(s)),ids[:,-2]]
    pc,mc=predict(C); pt,mt=predict(T)
    threshold=next((v for v in np.linspace(0,3,301) if np.sum(mc>=v)>=50 and np.mean(pc[mc>=v]==yc[mc>=v])>=.995),float('inf'))
    mask=mt>=threshold
    cm=confusion_matrix(yt,pt,labels=list(LABELS)); errors=sorted([(int(cm[i,j]),a,b) for i,a in enumerate(LABELS) for j,b in enumerate(LABELS) if i!=j and cm[i,j]],reverse=True)[:10]
    def score(m):return {'correct':int(np.sum((pt==yt)&m)),'total':int(m.sum()),'accepted':int((mask&m).sum()),'accepted_wrong':int((mask&m&(pt!=yt)).sum())}
    out['models']['core' if core else 'full']={'threshold':float(threshold) if np.isfinite(threshold) else None,'all':score(np.ones(len(yt),bool)),'digit1':score(yt=='1'),'digits':score(np.isin(yt,list(string.digits))),'letters':score(np.isin(yt,list(string.ascii_uppercase))),'empty':score(yt=='_'),'by_font':{f:score(ft==f) for f in TEST},'confusions':errors}
print(json.dumps(out,indent=2))
