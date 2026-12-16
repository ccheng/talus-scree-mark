"""V71B response arbitration. Freeze character predictions and fit response-level heads."""
import sys,json,pickle
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from scipy.stats import beta
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v70'))
from benchmark import root,lib,legal
from score import predictions
from scipy.special import logit
from sklearn.metrics import log_loss

def agreements(seq,words,state,strict):
 # The cache pads unaligned views. A space is permissible only when
 # independent physical evidence confirms a blank in that same position.
 blank=np.array([[c==' ' for c in w] for w in words])
 supported=(~blank | state).all(1)
 match=seq==words[:,None]
 if strict:match=match&supported[:,None]
 return np.column_stack([match[:,:3].mean(1),match[:,3:8].mean(1),match[:,8]])

def features(d,p,other,strict):
 w,x,ok=lib['rowdata'](d,p)
 state=d.x[:,1].reshape(-1,4)>0
 x[:,3:6]=agreements(d.seq,w,state,strict)
 idx=p.argmax(1)
 cross=other[np.arange(len(idx)),idx].reshape(-1,4)
 q=np.column_stack([x,cross.min(1),cross.mean(1),(idx==other.argmax(1)).reshape(-1,4).mean(1),
   (d.x[:,1]+d.x[:,2]==0).reshape(-1,4).sum(1)])
 return w,q,ok

def count(pred,y):
 return [int(sum(pred==y)),int(sum((pred!='')&(pred!=y))),int(sum(pred==''))]

def run():
 selected,heads=pickle.load(open(root/'heads','rb'))
 assert selected=='boost-ts'
 m,c,threshold=heads[selected]
 rows=[json.loads(line) for i in range(0,1000,50) for line in open(root/('brow'+str(i)))]
 d=lib['Samples'](lib['read']('bdev'),'external')
 assert len(rows)==len(d.rows)==2000
 assert all(a['id']==b[0]==i and a['word']==b[2] for i,(a,b) in enumerate(zip(rows,d.rows)))
 ts=predictions(rows)['ts']
 p70=m.predict_proba(np.column_stack([d.x,ts]))
 p69=np.array([t['p'] for r in rows for t in r['prediction']['slots']])
 y=d.truth
 train=np.arange(len(y))<600
 cal=(np.arange(len(y))>=600)&(np.arange(len(y))<1000)
 test=np.arange(len(y))>=1000
 out={}
 weights={}
 ref={}
 for strict in [False,True]:
  a,x,u=features(d,p69,p70,strict)
  b,z,v=features(d,p70,p69,strict)
  if not strict:
   assert all(r['prediction']['top']==w for r,w in zip(rows,a))
   out['v69']=[int(sum(a[test]==y[test])),count(np.array([r['prediction']['word'] or '' for r in rows])[test],y[test])]
   out['v70']=[int(sum(b[test]==y[test])),count(np.where(v&(c.predict_proba(z[:,:9])[:,1]>=threshold),b,'')[test],y[test])]
   out['either']=int(sum(((a==y)|(b==y))[test]))
  family='strict' if strict else 'padded'
  weights[family]=[]
  ref['v70']=b.tolist()
  ref['v70score']=c.predict_proba(lib['rowdata'](d,p70)[1])[:,1].tolist()
  for hybrid in [False,True]:
   # Fit separate regularized models. Neither response can veto the other.
   def score(w,features,valid):
    use=valid&train
    model=LogisticRegression(C=.25,max_iter=500).fit(features[use],(w==y)[use])
    if hybrid:weights[family].append([model.coef_[0].tolist(),float(model.intercept_[0])])
    return np.where(valid,model.predict_proba(features)[:,1],-1)
   sa=score(a,x,u)
   sb=score(b,z,v)
   use=(sa>sb)&hybrid
   w=np.where(use,a,b)
   s=np.where(use,sa,sb)
   ok=s>=0
   # Prespecified operating points and a calibration-only conservative cutoff.
   cut=max(.95,float(s[cal&(w!=y)].max(initial=0))+1e-7)
   if hybrid:
    weights[family].append(cut)
    ref[family]=[[str(t),float(v)] for t,v in zip(w,s)]
   r={'validTopExact':int(sum((w==y)&test&ok)),'calCut':cut,'switched':int(sum(use&test&(a!=b)))}
   mask=test&ok
   r['loss']=float(log_loss((w==y)[mask],s[mask]))
   for name,h in [('95',.95),('99',.99),('998',.998),('cal',cut)]:
    good,bad,held=count(np.where(s>=h,w,'')[test],y[test])
    r[name]=[good,bad,held,float(beta.ppf(.95,bad+1,good)) if good else 1.]
   out[('strict' if strict else 'padded')+('Hybrid' if hybrid else 'Single')]=r
 assert out==json.loads(Path(__file__).with_name('stack.json').read_text())
 if '--export' not in sys.argv:return
 (root/'reference72').write_text(json.dumps(ref))
 dst=Path('../alberta-scanner-test/src/scanner-weights-v72.js')
 dst.write_text('export default '+json.dumps({'model':json.loads((root/'head70').read_text()),**weights},separators=(',',':'))+';\n')
if __name__=='__main__':run()
