"""Train fusion heads only. Selection is complete before evaluation."""
from pathlib import Path
import runpy,os,json,sys,pickle
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import confusion_matrix
from scipy.stats import binomtest
from models import models
lib=runpy.run_path(str(Path(__file__).resolve().parents[1]/'v69-fit.py'),run_name='helpers')
root=Path(os.environ['OUT'])
Samples,save,rowdata,legal,export=[lib[k] for k in ('Samples','save','rowdata','legal','export')]
files={'train':range(0,3000,50),'valid':range(3000,3500,50),'cal':range(3500,4000,50),'test':range(4000,5000,50),'external':range(0,256,50)}
def dataset(data,split):
 d=Samples(data,split)
 ids=files[split]
 prefix='ext' if split=='external' else 'rows'
 sources=[root/(prefix+str(n)) for n in ids]
 assert [r[0] for r in d.rows]==list(range(2*ids.start,2*ids.stop))
 parts=[dict(np.load(str(f)+'.npz')) for f in sources]
 d.signals={k:np.concatenate([part[k] for part in parts]) for k in models}
 rows=[json.loads(line)['prediction'] for f in sources for line in open(f)]
 d.frozen=np.array([r['top'] for r in rows])
 d.accepted=np.array([r['word'] or '' for r in rows])
 d.timing=dict(zip(models,np.mean([a['timing'] for a in parts],axis=0).tolist()))
 return d
def compare(d):
 result={'msPerDigit':d.timing}
 y=d.y;mask=y<10
 cnn=d.x[:,6:19]
 for k,p in {'existing':cnn,'existingDigitOnly':cnn[:,:10],**d.signals}.items():
  idx=p.argmax(1)
  err=(idx!=y)&mask
  orig=cnn.argmax(1)!=y
  result[k]=dict(bothWrong=int(sum(err&orig)),
    errorPhi=float(np.corrcoef(err[mask],orig[mask])[0,1]),correct=int(mask.sum()-err.sum()),digits=int(mask.sum()),
    fixes=int((mask&(idx==y)&(cnn.argmax(1)!=y)).sum()),
    breaks=int((mask&(idx!=y)&(cnn.argmax(1)==y)).sum()),
    confused=confusion_matrix(y[mask],idx[mask],labels=list(range(13))).tolist())
 return result
def features(d,k):
 k=k.removeprefix('boost-')
 return d.x if k=='control' else np.column_stack([d.x,d.signals[k]])
def evaluate(d,k,m):
 p=m.predict_proba(features(d,k))
 w,x,valid=rowdata(d,p)
 return d.stats(p),w,x,valid
def difference(d,w,b):
 match=w==d.truth;old=b==d.truth
 a=int(sum(match&~old));c=int(sum(old&~match))
 return [a,c,float(binomtest(a,a+c).pvalue) if a+c else 1.]
def fit():
 data=lib['read']('dev')
 t,v,c=[dataset(data,s) for s in ['train','valid','cal']]
 report={'digits':compare(v),'fusion':{}}
 heads={}
 def train(k):
  m=(GradientBoostingClassifier(max_features='sqrt',min_samples_leaf=8,n_estimators=50,max_depth=4,learning_rate=.12,random_state=69)
     if k.startswith('boost-') else LogisticRegression(C=.25,max_iter=350))
  m.fit(features(t,k),t.y)
  stats,w,x,valid=evaluate(v,k,m)
  cal=LogisticRegression(C=1,max_iter=500).fit(x[valid],(w==v.truth)[valid])
  _,wc,xc,ok=evaluate(c,k,m)
  prob=cal.predict_proba(xc)[:,1]
  threshold=max(.95,float(prob[ok&(wc!=c.truth)].max(initial=0))+.000001)
  stats['threshold']=threshold
  stats['calibration']=c.count(np.where(ok&(prob>=threshold),wc,''))
  heads[k]=(m,cal,threshold)
  report['fusion'][k]=stats
  print(k,stats,flush=True)
 for k in ['control',*models]:train(k)
 selected=min(models,key=lambda k:(-report['fusion'][k]['exact'],report['fusion'][k]['loss']))
 train('boost-control')
 selected='boost-'+selected
 train(selected)
 report['selected']=selected
 save('selection70.json',report)
 pickle.dump((selected,heads),open(root/'heads','wb'))
 m,cal,threshold=heads[selected]
 save('head70',dict(**export(m),w=cal.coef_[0].tolist(),b=float(cal.intercept_[0]),threshold=threshold))
def qualify():
 selected,heads=pickle.load(open(root/'heads','rb'))
 data=lib['read']('final')
 result={}
 for split in ['test','external']:
  d=dataset(data,split)
  legal_mask=np.array([legal(t) for t in d.truth])
  report=result[split]={'digits':compare(d),'fusion':{},'legalRows':int(legal_mask.sum()),'v69':{'legalExact':int(sum(legal_mask&(d.frozen==d.truth))),'exact':int(sum(d.frozen==d.truth)),'proposals':d.count(d.accepted)}}
  for k,(m,cal,threshold) in heads.items():
   stats,w,x,valid=evaluate(d,k,m)
   if k in ('control','boost-control'):base=w
   prob=cal.predict_proba(x)[:,1]
   proposed=np.where(valid&(prob>=threshold),w,'')
   stats.update(legalExact=int(sum(legal_mask&(w==d.truth))),paired=difference(d,w,base),versus69=difference(d,w,d.frozen),proposals=d.count(proposed),
       invalid=int(sum(bool(a) and not legal(t) for a,t in zip(proposed,d.truth))))
   report['fusion'][k]=stats
   if k==selected:
    save(split+'.pred',[[r[0],a,float(b),c] for r,a,b,c in zip(d.rows,w,prob,proposed)])
  print(split,report['v69'],report['fusion'],flush=True)
 def passes(r,main):
  s=r['fusion'][selected]
  for ref,paired in [(r['v69'],'versus69'),(r['fusion']['boost-control'],'paired')]:
   if s['legalExact']<ref['legalExact']:return False
   if s['exact']<=ref['exact'] or (main and s[paired][2]>=.05):return False
   if s['proposals'][0]<ref['proposals'][0] or s['proposals'][1]>ref['proposals'][1]:return False
  return s['invalid']==0
 result['promote']=passes(result['test'],True) and passes(result['external'],False)
 save('qualification70.json',result)
if __name__=='__main__':
 {'fit':fit,'test':qualify}[sys.argv[1]]()
