"""Fixed linear probes, not an OMR decision policy. Never commit private inputs/outputs."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
import benchmark8 as b
from sklearn.metrics import roc_auc_score,confusion_matrix,balanced_accuracy_score
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score
from collections import Counter
root=Path(__file__).parent
def generate(base):
 data=[]
 for split,filename,n,y,seed,reps in [('train','IMG_1888.jpeg',7,107,451,2),('test','IMG_1890.jpeg',6,109,20261232,3)]:
  b.rng=np.random.default_rng(seed); b.RASTERS.clear(); rr=b.generate(b.extract(base/filename,n,y),reps)
  for r,d in zip(rr,b.RASTERS):
   if r[-1]!=27 or (split=='train' and r[2]>=5):continue
   data.append(dict(d,id=len(data),cohort=split+str(r[2]),split=split,labels=r[1].tolist()))
 (root/'probe-private.json').write_text(json.dumps(data,separators=(',',':')))
def purpose(a):
 y,x=np.mgrid[-10:11,-10:11]; r=np.hypot(x,y); t=np.arctan2(y,x)
 f=[]
 for lo,hi in [(0,3),(3,5),(5,7.8)]:
  m=(r>=lo)&(r<hi);v=a[m]; f.extend([v.mean(),(v>.12).mean(),(v>.43).mean()])
 for k in range(8):
  m=(r>=3)&(r<7.8)&(np.abs(np.angle(np.exp(1j*(t-k*np.pi/4))))<=np.pi/8)
  f.extend([a[m].mean(),(a[m]>.43).mean()])
 for q in [x,y,(x+y)/np.sqrt(2),(x-y)/np.sqrt(2)]:
  f.extend([a[(r<7.8)&(abs(q)<=1.5)].mean(),a[(r<7.8)&(abs(q)>1.5)].mean()])
 return np.array(f)
def analyze():
 data=json.loads((root/'probe-private.json').read_text()); vs={r['id']:r['features'] for r in json.loads((root/'measurements-private.json').read_text())}
 xs={k:[] for k in ['v83_raw','v83_full','hsf','purpose','v83_hsf','v83_purpose']}; ys=[]; split=[]; conditions=[]
 for d in data:
  for j,p in enumerate(d['pixels']):
   a=1-np.asarray(p)/255; v=np.array(vs[d['id']][j],dtype=float); raw=v[[0,1,2,3,4,13,14,15,16]]; h=b.features(a); q=purpose(a)
   for k,z in zip(xs,[raw,v,h,q,np.r_[v,h],np.r_[v,q]]):xs[k].append(z)
   ys.append(d['labels'][j]); split.append(d['split']); conditions.append(d['condition'] if d['labels'][j] else 0)
 y=np.array(ys); train=np.array(split)=='train'; test=~train; cond=np.array(conditions)
 result={'train_rows':sum(d['split']=='train' for d in data),'test_rows':sum(d['split']=='test' for d in data),'train_bubbles':int(train.sum()),'test_bubbles':int(test.sum()),'labels':dict(Counter(map(int,y[test]))),'models':{}}
 for k,z in xs.items():
  x=np.array(z); model=make_pipeline(SimpleImputer(strategy='median',add_indicator=True),StandardScaler(),LogisticRegression(C=.1,max_iter=500,class_weight='balanced'))
  model.fit(x[train],y[train]); p=model.predict_proba(x[test]); pred=model.classes_[p.argmax(1)]
  # AUC for blank against each marked condition; no threshold tuning.
  by={}
  for c in range(1,8):
   mask=(cond[test]==0)|(cond[test]==c)
   by[str(c)]=round(roc_auc_score(y[test][mask]!=0,1-p[mask,0]),6)
  result['models'][k]={'dimensions':x.shape[1],'balanced_accuracy':round(balanced_accuracy_score(y[test],pred),6),'macro_auc':round(roc_auc_score(y[test],p,multi_class='ovr'),6),'confusion':confusion_matrix(y[test],pred).tolist(),'blank_vs_condition_auc':by}
 (root/'probe-results.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
if __name__=='__main__':
 if sys.argv[1]=='generate':generate(Path(sys.argv[2]))
 else:analyze()
