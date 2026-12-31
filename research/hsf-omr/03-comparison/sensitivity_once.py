import json,numpy as np,joblib
from pathlib import Path
from benchmark8 import features,summary,extract
from collections import Counter
p=Path(__file__).parent
data=json.loads((p/'evaluation-private.json').read_text())
for name in ('scores','skip'):
 m,model,threshold=joblib.load(p/(name+'.joblib'))
 # unmodified image crops, just quantization as in training
 for f,n,y in [('IMG_1888.jpeg',7,107),('IMG_1890.jpeg',6,109)]:
  x=extract(p.parent.parent/'upload'/f,n,y); out=[]
  for row in x:
   v=np.array([features(1-np.rint(255*(1-a))/255) for a in row]); s,_,k=summary((v,None,0,0,0,27),m.predict_proba(v),name=='skip'); pr=model.predict_proba([s])[0];out.append((int(model.classes_[pr.argmax()]),round(float(pr.max()),4)))
  print('physical',name,f,out)
 results=[]
 for d in data:
  if len(d['pixels'])!=27:continue
  t=d['condition']; k=d['target']; star=d['symbols'].index(0); 
  if t!=0 and (star==k or t==5 and star==(k+1)%27):continue
  v=np.array([features(1-np.array(a)/255) for a in d['pixels']]); s,_,i=summary((v,None,0,t,k,27),m.predict_proba(v),name=='skip'); pr=model.predict_proba([s])[0]; c=int(model.classes_[pr.argmax()]); results.append((t,k,i,c,pr.max()))
 for th in (.5,.8,.9,.95,.98):
  counts=Counter(); blanks=0
  for t,k,i,c,pr in results:
   if c==3 or pr<th: counts['hold']+=1
   elif c==0 and t==0:counts['correct']+=1;blanks+=1
   elif c==1 and t in (1,2) and k==i:counts['correct']+=1
   elif c==2 and t==5:counts['multiple']+=1
   else:counts['unsafe']+=1
  print('sensitivity',name,th,dict(counts),'blanks',blanks)
