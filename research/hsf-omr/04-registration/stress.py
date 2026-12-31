import benchmark8 as b
import numpy as np,json
from scipy.ndimage import shift
from sklearn.model_selection import GroupKFold
from pathlib import Path
base=Path('/mnt/data'); train=b.generate(b.extract(base/'IMG_1888.jpeg',7,107),2); dev=[r for r in train if r[2]<5]; oof=[None]*len(dev)
for tr,te in GroupKFold(5).split(dev,groups=[r[2] for r in dev]):
 m=b.bubble([dev[i] for i in tr])
 for i in te:oof[i]=m.predict_proba(dev[i][0])
m=b.bubble(dev); z=[b.summary(r,p,True) for r,p in zip(dev,oof)]; model=b.fit([a[0] for a in z],[a[1] for a in z]); b.rng=np.random.default_rng(20261230); b.RASTERS.clear(); test=b.generate(b.extract(base/'IMG_1890.jpeg',6,109),3); out={}
for dx in [0,1,2,3,-2]:
 counts={str(n):dict(correct=0,multiple=0,hold=0,unsafe=0) for n in [5,10,27]}; errors={}
 for r,raw in zip(test,b.RASTERS):
  f=np.array([b.features(1-np.rint(shift(np.array(p,dtype=float),(0,dx),order=1,mode='nearest'))/255) for p in raw['pixels']]); rr=(f,*r[1:]); s,label,k=b.summary(rr,m.predict_proba(f),True); p=model.predict_proba([s])[0]; c=p.argmax(); key='hold' if p[c]<.95 or c==3 else 'unsafe' if c!=label else 'multiple' if c==2 else 'correct'; counts[str(r[-1])][key]+=1
  if key=='unsafe':errors[str(r[3])]=errors.get(str(r[3]),0)+1
 out[str(dx)]={'counts':counts,'unsafe_conditions':errors}
print(json.dumps(out,indent=2)); Path('stress-results.json').write_text(json.dumps(out,indent=2))