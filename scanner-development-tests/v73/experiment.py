"""Public cached slots only. No answers or bubble evidence enter the feature matrix."""
import os,json,runpy
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
here=Path(__file__).resolve().parent
lib=runpy.run_path(str(here.parent/'v69-fit.py'),run_name='helpers')
def features(d,k):
 x=d.x.copy()
 strips=x[:,143:].reshape(-1,9,15)
 inherited=np.zeros_like(strips[:,:,:11])
 # Recover aligned labels from the aligned sequence, never from truth.
 labels=np.array([[list(w) for w in row] for row in d.seq]).transpose(0,2,1).reshape(-1,9)
 for i,c in enumerate('0123456789.'):
  inherited[:,:,i]=(labels==c)*strips[:,:,13]
 if k=='inherited':
  strips[:,:,:11]=inherited
  strips[:,:,11]=inherited.max(2)
 if k=='combined':x=np.column_stack([x,inherited.reshape(len(x),99)])
 return x
dev=lib['read']('dev')
train=lib['Samples'](dev,'train')
heads={k:LogisticRegression(C=.25,max_iter=350).fit(features(train,k),train.y) for k in ('native','inherited','combined')}
weights={k:lib['export'](m) for k,m in heads.items()}
(here.parents[1]/'alberta-scanner-test/src/scanner-weights-v73.js').write_text('export default '+json.dumps(weights,separators=(',',':'))+';\n')
final=lib['read']('final')
result={}
for part,data in [('valid',dev),('test',final),('external',final),('usps',lib['read']('usps')),('uspsB',lib['read']('bdev')[1000:])]:
 d=lib['Samples'](data,'external' if part.startswith('usps') else part)
 r=result[part]={'rows':len(d.rows)}
 refs={}
 for k,m in heads.items():
  p=m.predict_proba(features(d,k))
  w=lib['rowdata'](d,p)[0]
  refs[k]=w.tolist()
  if k=='native':base=w==d.truth
  right=w==d.truth
  r[k]=dict(**d.stats(p),fixes=int(sum(right&~base)),breaks=int(sum(~right&base)))
 lib['save']('ref73'+part,refs)
 print(part,r,flush=True)
(here/'results.json').write_text(json.dumps(result,indent=2)+'\n')
