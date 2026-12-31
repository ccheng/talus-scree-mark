import numpy as np, json, hashlib, sys
from pathlib import Path
from PIL import Image
from scipy.ndimage import uniform_filter, shift
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import GroupKFold
import joblib
ROOT=Path(__file__).parent
rng=np.random.default_rng(451)
RASTERS=[]
def extract(path,n,y0):
 a=1-np.asarray(Image.open(path).convert('L'),dtype=float)/255
 return np.array([[a[round(y0+37.5*i-.17*j)-10:round(y0+37.5*i-.17*j)+11,round(118+37.35*j)-10:round(118+37.35*j)+11] for j in range(27)] for i in range(n)])
def features(a):
 y,x=np.mgrid[-10:11,-10:11]; z=a[x*x+y*y<=49]; l0=[z.mean(),(z>.12).mean(),(z>.43).mean(),np.abs(np.diff(a,axis=0)).mean()+np.abs(np.diff(a,axis=1)).mean()]; maps=[uniform_filter(a.astype(float),s)[6:15:2,6:15:2].ravel() for s in (3,5,9)]; l1=[v for m in maps for v in (m.max(),m.mean(),(m*m).mean())]; return np.r_[l0,l1,*maps]
def generate(base,reps):
 rows=[]; y,x=np.mgrid[-10:11,-10:11]
 for i,source in enumerate(base):
  for n in (5,10,27):
   for t in range(8):
    for _ in range(reps):
     ids=np.sort(rng.choice(27,n,replace=False)); k=int(rng.integers(n)); k2=(k+1)%n; f=[]; labels=[]; pixels=[]
     for j,id in enumerate(ids):
      a=np.clip(shift(source[id],rng.uniform(-.7,.7,2),order=1,mode='nearest')*rng.uniform(.85,1.15),0,1); d=np.hypot(x-rng.uniform(-2,2),y-rng.uniform(-2,2)); hit=j==k or t==5 and j==k2
      if hit and t: 
       m={1:(d<7)*.8,2:(d<4)*.7,3:(d<5)*.24,4:(d<2)*.8,5:(d<7)*.8,6:((abs(x-y)<1.5)&(d<6))*.65,7:(d<6)*.12}[t]; a=np.maximum(a,m)
      pixels.append(np.rint(255*(1-a)).astype(np.uint8).tolist()); f.append(features(1-np.asarray(pixels[-1],dtype=float)/255)); labels.append(0 if not hit or not t else 1 if t in (1,2,5) else 2)
     rows.append((np.array(f),np.array(labels),i,t,k,n)); RASTERS.append(dict(pixels=pixels, symbols=ids.tolist(), source=i, condition=t, target=k))
 return rows
def fit(X,y):return make_pipeline(StandardScaler(),LogisticRegression(C=.1,max_iter=500,class_weight='balanced')).fit(X,y)
def bubble(rows):return fit(np.concatenate([r[0] for r in rows]),np.concatenate([r[1] for r in rows]))
def summary(r,p,skip):
 f,_,_,t,k,n=r; ix=np.argsort(-p[:,1]); a,b=ix[:2]; z=np.r_[p[ix[:3]].ravel(),np.sort(p[:,2])[-3:],p[a,1]-p[b,1],p[:,1:].mean(0),n];
 if skip:z=np.r_[z,f[a],f[b],f[a]-f[b],f.mean(0),f.max(0)]
 return z,0 if t==0 else 1 if t in (1,2) and a==k else 2 if t==5 else 3,a
def run():
 base=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent
 train=generate(extract(base/'IMG_1888.jpeg',7,107),2); RASTERS.clear(); test=generate(extract(base/'IMG_1890.jpeg',6,109),2)
 (ROOT/"evaluation-private.json").write_text(json.dumps(RASTERS,separators=(",",":")))
 # Reserve entire source rows for threshold selection; OOF within remaining rows.
 dev=[r for r in train if r[2]<5]; val=[r for r in train if r[2]>=5]; oof=[None]*len(dev)
 for tr,te in GroupKFold(5).split(dev,groups=[r[2] for r in dev]):
  m=bubble([dev[i] for i in tr]);
  for i in te:oof[i]=m.predict_proba(dev[i][0])
 m=bubble(dev); results={}
 for skip in (False,True):
  z=[summary(r,p,skip) for r,p in zip(dev,oof)]; model=fit([a[0] for a in z],[a[1] for a in z]);
  def evaluate(rows,threshold):
   out=dict(correct=0,multiple=0,hold=0,unsafe=0)
   for r in rows:
    f,label,k=summary(r,m.predict_proba(r[0]),skip); p=model.predict_proba([f])[0]; c=p.argmax(); key='hold' if p[c]<threshold or c==3 else 'unsafe' if c!=label else 'multiple' if c==2 else 'correct';out[key]+=1
   return out
  threshold=next(t for t in [.5,.6,.7,.8,.9,.95,.98,.99,.995,.999,1] if evaluate(val,t)['unsafe']==0); name='skip' if skip else 'scores';results[name]={'threshold':threshold,'validation':evaluate(val,threshold),'evaluation':evaluate(test,threshold)};joblib.dump((m,model,threshold),ROOT/(name+'.joblib'))
 report={'seed':451,'train':len(dev),'validation':len(val),'evaluation':len(test),'results':results,'sources':{p:hashlib.sha256((base/p).read_bytes()).hexdigest() for p in ['IMG_1888.jpeg','IMG_1890.jpeg']}}; (ROOT/'results.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run()
