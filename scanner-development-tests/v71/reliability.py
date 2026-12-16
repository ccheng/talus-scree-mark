"""Frozen readers. Development comparisons only, no grade authorization."""
import sys,json,pickle
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v70'))
from benchmark import root,lib,files,dataset,evaluate,legal,np,LogisticRegression
from sklearn.isotonic import IsotonicRegression
from scipy.special import logit,expit
from scipy.stats import beta
from scipy.optimize import minimize_scalar
from sklearn.metrics import log_loss
from score import predictions
selected,heads=pickle.load(open(root/'heads','rb'))
assert selected=='boost-ts'
m,cal,threshold=heads[selected]
A=lib['A']
def load(split):
 fresh=split=='usps'
 prefix='u' if fresh else 'ext' if split=='external' else 'rows'
 part='external' if fresh else split
 paths=[root/(prefix+str(i)) for i in files[part]]
 rows=[json.loads(line) for p in paths for line in open(p)]
 data=lib['read']('usps' if fresh else 'dev' if split=='cal' else 'final')
 if fresh:
  d=lib['Samples'](data,part)
  d.signals={'ts':predictions(rows)['ts']}
 else:d=dataset(data,part)
 assert len(rows)==len(d.rows) and all(r['id']==a[0] and r['word']==a[2] for r,a in zip(rows,d.rows))
 _,w,x,ok=evaluate(d,selected,m)
 s=cal.predict_proba(x)[:,1]
 z=logit(s.clip(1e-8,1-1e-8))
 q=np.column_stack([z,x,d.x[:,:6].reshape(-1,4,6).mean(1),[r['prediction']['probability'] for r in rows],[r['prediction']['top']==t for r,t in zip(rows,w)]])
 return d,rows,w,ok,s,z,q
d,rows,w,ok,s,z,q=load('cal')
y=w==d.truth
temp=minimize_scalar(lambda t:log_loss(y[ok],expit(z[ok]/t)),bounds=(.2,10),method='bounded').x
iso=IsotonicRegression(out_of_bounds='clip').fit(s[ok],y[ok])
def lr(x):return LogisticRegression(C=.25,max_iter=500).fit(x[ok],y[ok])
platt,quality=lr(z[:,None]),lr(q)
def summary(w,s,ok,t,cut):
 y=w==t
 keep=ok&(s>=cut)
 n=int(sum(keep));bad=int(sum(keep&~y))
 curve=[];err=0
 for i in np.flatnonzero(ok)[np.argsort(-s[ok],kind='stable')]:
  err+=int(not y[i])
  if curve and curve[-1][0]==s[i]:curve[-1]=[s[i],curve[-1][1]+1,err]
  else:curve.append([s[i],(curve[-1][1] if curve else 0)+1,err])
 return dict(exact=int(sum(y)),correct=n-bad,wrong=bad,withheld=len(y)-n,upper95=float(beta.ppf(.95,bad+1,n-bad)) if bad<n else 1.,
  brier=float(np.mean((s[ok]-y[ok])**2)),loss=float(log_loss(y[ok],s[ok])),curve=curve)
result={}
for part in ['test','external','usps']:
 d,rows,w,ok,s,z,q=load(part)
 t=d.truth
 v=np.array([r['prediction']['top'] for r in rows])
 a=np.array([r['prediction']['probability'] for r in rows])
 out=result[part]={'rows':len(rows)}
 out['v69']=summary(v,a,np.array([legal(k) for k in v]),t,rows[0]['prediction']['threshold'])
 for name,p in [('v70',s),('temperature',expit(z/temp)),('isotonic',iso.predict(s)),('logistic',platt.predict_proba(z[:,None])[:,1]),('quality',quality.predict_proba(q)[:,1])]:
  out[name]=summary(w,p,ok,t,threshold if name=='v70' else .998)
 # Missing TinyOCR emissions are unknown. Omitted digits never establish a blank.
 readers={k:np.array(list(A))[d.x[:,j:j+13].argmax(1)] for k,j in [('cnn',6),('ffn',19),('svm',32)]}
 readers['ts']=np.array(list(A))[d.signals['ts'].argmax(1)]
 readers['tiny']=np.where(d.x[:,45:58].sum(1)>0,np.array(list(A))[d.x[:,45:58].argmax(1)],'?')
 for i in range(9):
  tokens=d.x[:,143+i*15:154+i*15]
  readers['strip'+str(i)]=np.where(tokens.sum(1)>0,np.array(list(A))[tokens.argmax(1)],'?')
 correct=np.array([(a==np.array(list(A))[d.y]).reshape(-1,4) for a in readers.values()])
 out['readers']={k:[int(c.sum()),int(c.all(1).sum())] for k,c in zip(readers,correct)}
 out['oracle']=[int(correct.all(2).any(0).sum()),int(correct.any(0).all(1).sum())]
 out['legacy']={k:[sum(r.get(k)==r['word'] for r in rows),sum(bool(r.get(k)) and r[k]!=r['word'] for r in rows)] for k in ('base','stack')}
 # Union of frozen decisions, with conflicting proposals withheld.
 old=np.array([r['prediction']['word'] or '' for r in rows])
 new=np.where(ok&(s>=threshold),w,'')
 combined=np.where((old!='')&(new!='')&(old!=new),'',np.where(old!='',old,new))
 out['union']=d.count(combined)
 out['hybridCeiling']=int(sum((v==t)|(w==t)))
 print(part,out['oracle'],out['legacy'],[(k,r['exact'],r['correct'],r['wrong']) for k,r in out.items() if isinstance(r,dict) and 'exact' in r],flush=True)
(root/'risk.json').write_text(json.dumps(result))
for r in result.values():
 for model in r.values():
  if isinstance(model,dict) and 'curve' in model:
   curve=model.pop('curve')
   model['coverageCounts']=[max([n for _,n,e in curve if e<=rate*n],default=0) for rate in (0,.001,.005,.01,.02,.05)]
Path(__file__).with_name('results.json').write_text(json.dumps(result,indent=2)+'\n')
