"""Train only on generated reader output. Run fit before opening final splits."""
import os,json,sys,re,copy,pickle
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import log_loss
from scipy.special import expit
A='0123456789. X'
root=Path(os.environ['OUT']) if __name__=='helpers' else Path(sys.argv[1])
def save(name,data):
 (root/name).write_text(json.dumps(data,allow_nan=False,separators=(',',':'))+'\n')
def read(name):
 return sorted(map(json.loads,open(root/name)),key=lambda r:r[0])
def legal(w):
 return bool(re.fullmatch(r'(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *',w))
class Samples:
 def __init__(self,data,split):
  self.rows=[r for r in data if r[1]==split]
  self.truth=np.array([r[2] for r in self.rows])
  self.y=np.array([A.index(k) for w in self.truth for k in w])
  self.x=np.array([r[7] for r in self.rows]).reshape(-1,278)
  self.seq=np.array([r[8] for r in self.rows])
  self.votes=np.array([[list(w) for w in r[6]] for r in self.rows]).transpose(0,2,1)
  self.basic=(self.votes.reshape(-1,19,1)==list('0123456789. ?')).reshape(-1,247).astype(float)
 def count(self,words):
  return [int(sum(bool(w) and w==t for w,t in zip(words,self.truth))),
    int(sum(bool(w) and w!=t for w,t in zip(words,self.truth))),sum(not w for w in words)]
 def stats(self,p):
  idx=p.argmax(1)
  return {'loss':float(log_loss(self.y,p,labels=np.arange(13))),'slots':int((idx==self.y).sum()),'exact':int((idx==self.y).reshape(-1,4).all(1).sum())}
def rowdata(d,p):
 words=np.array([''.join(A[i] for i in row) for row in p.argmax(1).reshape(-1,4)])
 best=p.max(1).reshape(-1,4)
 margin=best-np.sort(p,axis=1)[:,-2].reshape(-1,4)
 match=d.seq==words[:,None]
 x=np.column_stack([best.min(1),best.prod(1),margin.min(1),match[:,:3].mean(1),match[:,3:8].mean(1),match[:,8],
  np.log(np.maximum(1e-7,1-best.min(1))),[float(' ' in w) for w in words],[float('.' in w) for w in words]])
 return words,x,np.array([legal(w) for w in words])
def tree(t,k=0):
 if t.feature[k]<0:return float(t.value[k,0,0])
 return [int(t.feature[k]),float(t.threshold[k]),tree(t,t.children_left[k]),tree(t,t.children_right[k])]
def export(m):
 if isinstance(m,GradientBoostingClassifier):
  return dict(kind='trees',bias=np.log(m.init_.class_prior_).tolist(),rate=m.learning_rate,
   trees=[[tree(t.tree_) for t in ts] for ts in m.estimators_])
 if isinstance(m,LogisticRegression):return dict(kind='linear',layers=[[m.coef_.tolist(),m.intercept_.tolist()]])
 return dict(kind='net',layers=[[w.T.tolist(),b.tolist()] for w,b in zip(m.coefs_,m.intercepts_)])
def fit(smoke):
 data=read('dev')
 t,v,c=[Samples(data,s) for s in ('train','valid','cal')]
 if not smoke:assert [r[0] for r in data]==list(range(8000))
 report={'models':{},'curves':{}}
 models=[]
 def record(name,m):
  result=v.stats(m.predict_proba(v.x))
  result['bytes']=len(json.dumps(export(m),separators=(',',':')))
  report['models'][name]=result
  print(name,result,flush=True)
  if result['bytes']<=2000000:models.append((result['loss'],name,copy.deepcopy(m)))
 baseline=LogisticRegression(C=.2,max_iter=300).fit(t.basic,t.y)
 report['original']=v.stats(baseline.predict_proba(v.basic))
 record('logistic',LogisticRegression(C=.25,max_iter=350).fit(t.x,t.y))
 for depth in [2,4]:
  record('boost'+str(depth),GradientBoostingClassifier(max_features='sqrt',min_samples_leaf=8,n_estimators=3 if smoke else 50,max_depth=depth,learning_rate=.12,random_state=69).fit(t.x,t.y))
 for width in [32,128,256,512]:
  net=MLPClassifier(hidden_layer_sizes=(width,),alpha=.02,batch_size=256,random_state=69)
  curve=report['curves'][str(width)]=[]
  best=None
  for epoch in range(2 if smoke else 28):
   net.partial_fit(t.x,t.y,classes=np.arange(13))
   loss=v.stats(net.predict_proba(v.x))['loss']
   curve.append([float(net.loss_),loss])
   if not best or loss<best[0]:best=loss,copy.deepcopy(net)
  record('net'+str(width),best[1])
 _,name,m=min(models,key=lambda a:a[0])
 report['selected']=name
 w,x,valid=rowdata(v,m.predict_proba(v.x))
 # Response fit on validation only. Threshold chosen on separate calibration rows.
 cal=LogisticRegression(C=1,max_iter=500).fit(x[valid],(w==v.truth)[valid])
 w,x,valid=rowdata(c,m.predict_proba(c.x))
 prob=cal.predict_proba(x)[:,1]
 threshold=max(.95,float(prob[valid&(w!=c.truth)].max(initial=0))+.000001)
 report.update(threshold=threshold,calibration=c.count(np.where(valid&(prob>=threshold),w,'')))
 save('selection.json',report)
 save('model',dict(**export(m),w=cal.coef_[0].tolist(),b=float(cal.intercept_[0]),threshold=threshold))
 pickle.dump((baseline,m,cal,threshold),open(root/'selected','wb'))
def test():
 baseline,m,cal,threshold=pickle.load(open(root/'selected','rb'))
 data=read('final')
 results={}
 for split,n,start in [('test',2000,8000),('external',512,0)]:
  d=Samples(data,split)
  assert [r[0] for r in d.rows]==list(range(start,start+n))
  p=m.predict_proba(d.x)
  w,x,valid=rowdata(d,p)
  prob=cal.predict_proba(x)[:,1]
  proposals=np.where(valid&(prob>=threshold),w,'')
  report=results[split]=dict(original=d.stats(baseline.predict_proba(d.basic)),model=d.stats(p),v67=d.count([r[3] for r in d.rows]),v68=d.count([r[4] for r in d.rows]),v69=d.count(proposals))
  correct=w==d.truth
  report['brier']=float(((correct[valid]-prob[valid])**2).mean())
  report['invalidAccepted']=sum(bool(a) and not legal(t) for a,t in zip(proposals,d.truth))
  report['unseenExact']=int(sum(ok and a not in r[6] for ok,a,r in zip(correct,w,d.rows)))
  report['align']={}
  for i in range(9):
   matched=emitted=0
   for a,b in zip(d.seq[:,i],d.truth):
    for ch,ref in zip(a,b):
     if ch!=' ':emitted+=1;matched+=int(ch==ref)
   report['align'][i]=[matched,emitted]
  report['coverage']={str(k):d.count(np.where(valid&(prob>=k),w,'')) for k in [.8,.95,.99,.995,.999]}
  save(split+'.pred',[[r[0],a,float(b),c] for r,a,b,c in zip(d.rows,w,prob,proposals)])
 save('qualification.json',results)
 print(results)
if __name__=="__main__":
 if sys.argv[2]=="test":test()
 else:fit(sys.argv[2]=='smoke')
