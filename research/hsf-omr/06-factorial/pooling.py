import benchmark8 as b
import numpy as np,json
from scipy.ndimage import shift,uniform_filter,maximum_filter
from sklearn.model_selection import GroupKFold
from pathlib import Path
base=Path('/mnt/data'); src=next(base.rglob('IMG_1888.jpeg')); orig=b.features
b.rng=np.random.default_rng(451); train=b.generate(b.extract(src,7,107),2); rawtrain=b.RASTERS.copy(); b.RASTERS.clear(); b.rng=np.random.default_rng(20261231); test=b.generate(b.extract(base/'IMG_1890.jpeg',6,109),3); rawtest=b.RASTERS.copy()
def convert(r,raw,dx,pool):
 def feat(p):
  a=1-np.rint(shift(np.array(p,dtype=float),(0,dx),order=1,mode='nearest'))/255; f=orig(a)
  return np.r_[f,*[maximum_filter(uniform_filter(a,s),3)[6:15:2,6:15:2].ravel() for s in (3,5,9)]] if pool else f
 return (np.array([feat(p) for p in raw['pixels']]),*r[1:])
out={}
for name,aug,pool in [('baseline',False,False),('augmentation',True,False),('pooling',False,True),('combined',True,True)]:
 dev=[convert(r,p,d,pool) for r,p in zip(train,rawtrain) if r[2]<5 for d in ([0,-2,2] if aug else [0])]; oof=[None]*len(dev)
 for tr,te in GroupKFold(5).split(dev,groups=[r[2] for r in dev]):
  m=b.bubble([dev[i] for i in tr]);
  for i in te:oof[i]=m.predict_proba(dev[i][0])
 m=b.bubble(dev); z=[b.summary(r,p,True) for r,p in zip(dev,oof)]; model=b.fit([a[0] for a in z],[a[1] for a in z]); out[name]={}
 for dx in [0,1,2,3,-2]:
  counts=dict(correct=0,multiple=0,hold=0,unsafe=0)
  for r,raw in zip(test,rawtest):
   rr=convert(r,raw,dx,pool); s,label,k=b.summary(rr,m.predict_proba(rr[0]),True); p=model.predict_proba([s])[0]; c=p.argmax(); key='hold' if p[c]<.95 or c==3 else 'unsafe' if c!=label or (c==1 and k!=r[4]) else 'multiple' if c==2 else 'correct'; counts[key]+=1
  out[name][str(dx)]=counts
 print(name,out[name],flush=True); Path(__file__).with_name('pooling-results.json').write_text(json.dumps(out,indent=2))