"""Fit and qualify candidate correctness from frozen reader outputs only."""
import sys,json,copy,pickle
from pathlib import Path
import numpy as np
from scipy.special import expit,logit
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier,GradientBoostingClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import log_loss
root=Path(sys.argv[1])
def load(path):
 return sorted(map(json.loads,open(root/path)),key=lambda r:r[0])
def save(name,d):
 (root/name).write_text(json.dumps(d,separators=(',',':'),allow_nan=False)+'\n')
class Data:
 def __init__(self,rows):
  self.rows=rows
  self.truth=np.array([r[2] for r in rows])
  self.votes=np.array([r[5] for r in rows])
  self.owners=np.repeat(np.arange(len(rows)),[len(r[6]) for r in rows])
  self.words=np.array([v['word'] for r in rows for v in r[6]])
  self.x=np.array([v['x'] for r in rows for v in r[6]])
  self.y=self.words==self.truth[self.owners]
  self.basic=next(v['basic'] for r in rows for v in r[6])
 def best(self,p):
  idx=np.full(len(self.rows),-1)
  score=np.zeros(len(idx))
  for k,i in enumerate(self.owners):
   if idx[i]<0 or p[k]>score[i]: idx[i],score[i]=k,p[k]
  return np.where(idx<0,'',self.words[idx]),score
def count(d,words):
 return [int(sum(words==d.truth)),int(sum((words!='')&(words!=d.truth))),int(sum(words==''))]
def predict(m,d):
 return m.predict_proba(d.x[:,:m.n_features_in_])[:,1]
def stats(y,p):
 bins=np.minimum((p*10).astype(int),9)
 return dict(nll=float(log_loss(y,p,labels=[0,1])),brier=float(np.mean((y-p)**2)),
             ece=float(sum(abs((y-p)[bins==i].sum()) for i in range(10))/len(y)))
def tree(t,k=0):
 if t.feature[k]<0:return float(t.value[k,0,0])
 return [int(t.feature[k]),float(t.threshold[k]),tree(t,t.children_left[k]),tree(t,t.children_right[k])]
def export(m):
 if isinstance(m,GradientBoostingClassifier):
  return dict(kind='boost',offset=float(logit(m.init_.class_prior_[1])),rate=m.learning_rate,trees=[tree(t[0].tree_) for t in m.estimators_])
 if isinstance(m,LogisticRegression):return dict(kind='logit',w=m.coef_[0].tolist(),b=float(m.intercept_[0]))
 return dict(kind='net',layers=[[w.T.tolist(),b.tolist()] for w,b in zip(m.coefs_,m.intercepts_)])
def baseline(d,t):
 # Fixed offline weights. Missing output counts as a failed prediction.
 votes=t.votes
 correct=votes==t.truth[:,None]
 rates=correct.mean(0)
 hedge=np.exp(.003*(correct.sum(0)-correct.sum(0).max()))
 scores={}
 for name,w in [('majority',np.ones(len(rates))),('weighted',rates),('hedge',hedge)]:
  scores[name]=count(d,d.best((d.votes[d.owners]==d.words[:,None])@w)[0])
 # Smoothed character confusion likelihoods, restricted to whole candidates.
 alphabet='0123456789. ?X'
 def enc(a):
  return np.array([[alphabet.index(c) for c in s] for s in a.flatten()]).reshape(*a.shape,4)
 tr=enc(t.truth);ev=enc(votes);dv=enc(d.votes);cw=enc(d.words)
 post=np.zeros(len(cw))
 for i in range(votes.shape[1]):
  mat=np.ones((14,14))
  np.add.at(mat,(tr.ravel(),ev[:,i,:].ravel()),1)
  post+=np.log(mat/mat.sum(1,keepdims=True))[cw,dv[d.owners,i,:]].sum(1)
 scores['bayes']=count(d,d.best(post)[0])
 scores['v67']=count(d,np.array([r[3] or '' for r in d.rows]))
 scores['candidate_ceiling']=int(len(set(d.owners[d.y])))
 return scores
def character_model(t,v):
 # Research comparator only. Unconstrained outputs never reach the app.
 def transform(d):
  a=np.array([[list(s) for s in row] for row in d.votes])
  return (a.transpose(0,2,1).reshape(-1,a.shape[1],1)==np.array(list('0123456789. ?'))).reshape(4*len(a),-1)
 def labels(d):return np.array([list(w) for w in d.truth]).ravel()
 m=LogisticRegression(C=.2,max_iter=300).fit(transform(t),labels(t))
 pred=m.predict(transform(v))
 return {'correctSlots':int(sum(pred==labels(v))),'exactRows':int(sum(np.all((pred==labels(v)).reshape(-1,4),axis=1)))}
def reliability(d):
 names='raw padded attenuated full two four eight fourteen normalized cnn cnn8 cnn14 hog linear tiny tiny8 tiny14 contrast8 contrast14'.split()
 reports={}
 for i,name in enumerate(names):
  matrix={}
  bins=[[0,0] for _ in range(10)]
  for r in d.rows:
   word=r[5][i]
   for target,label in zip(r[2],word):
    key=target+label
    matrix[key]=matrix.get(key,0)+1
   for v in r[6]:
    if v['word']==word:
     b=bins[min(9,int(10*v['x'][3+i*6+2]))]
     b[0]+=1;b[1]+=int(word==r[2])
  reports[name]={'confusion':matrix,'scoreBins':bins}
 return reports

def fit():
 rows=load('dev')
 t,v,c=[Data([r for r in rows if r[1]==s]) for s in ['train','valid','cal']]
 if not smoke:assert [r[0] for r in rows]==list(range(8000))
 report={'validation':baseline(v,t),'models':{},'curves':{}}
 save('reader-validation.json',reliability(v))
 report['character_comparator']=character_model(t,v)
 choices=[]
 def evaluate(name,m,eligible=True):
  p=predict(m,v)
  metrics=stats(v.y,p)
  metrics['top']=count(v,v.best(p)[0])
  if eligible:
   size=len(json.dumps(export(m),separators=(',',':')))
   metrics['bytes']=size
   if size<450000:choices.append((metrics['nll'],name,copy.deepcopy(m)))
  report['models'][name]=metrics
  print(name,round(metrics['nll'],4),metrics['top'],flush=True)
 for name,x in [('linear',t.x[:,:t.basic]),('interactions',t.x)]:
  evaluate(name,LogisticRegression(C=.3,max_iter=600).fit(x,t.y))
 if (root/'drop').exists():
  drop=Data(load('drop'))
  evaluate('expert-dropout',LogisticRegression(C=.3,max_iter=600).fit(np.vstack([t.x,drop.x]),np.r_[t.y,drop.y]))
 for depth in [5,12]:
  evaluate('forest'+str(depth),RandomForestClassifier(n_estimators=60,max_depth=depth,min_samples_leaf=5,random_state=68).fit(t.x,t.y),False)
 for depth in [2,4]:
  evaluate('boost'+str(depth),GradientBoostingClassifier(n_estimators=80,learning_rate=.08,max_depth=depth,min_samples_leaf=10,random_state=68).fit(t.x,t.y))
 for shape in [(16,),(64,),(128,),(256,),(512,),(1024,),(64,16)]:
  name='net'+'x'.join(map(str,shape))
  m=MLPClassifier(hidden_layer_sizes=shape,batch_size=256,alpha=.01,random_state=68)
  curve=report['curves'][name]=[]
  best=early=None
  for epoch in range(2 if smoke else 40):
   m.partial_fit(t.x,t.y,classes=[False,True])
   loss=float(log_loss(v.y,predict(m,v)))
   curve.append([float(m.loss_),loss])
   if best is None or loss<best[0]:best=(loss,epoch,copy.deepcopy(m))
   if early is None and epoch-best[1]>=5:early=best
  evaluate(name+'-early',(early or best)[2])
  evaluate(name+'-best',best[2]);evaluate(name+'-last',m)
 _,name,m=min(choices,key=lambda x:x[0])
 report['selected']=name
 report['omit']={}
 for f in ['continuous','stitched','normalized','cnn','hog','glyph','physical']:
  if (root/f).exists():
   a=Data(load(f));report['omit'][f]=count(a,a.best(predict(m,a))[0])
 # Row calibration is conditional on a candidate being available.
 words,p=c.best(predict(m,c));mask=words!=''
 z=logit(p.clip(1e-7,1-1e-7))[:,None]
 cal=LogisticRegression(C=1).fit(z[mask],(words==c.truth)[mask])
 prob=cal.predict_proba(z)[:,1]
 threshold=max(.95,float(prob[mask&(words!=c.truth)].max(initial=0))+.00001)
 report['calibration']=count(c,np.where(mask&(prob>=threshold),words,''))
 report['threshold']=threshold
 pickle.dump((m,cal,threshold,t.rows),open(root/'frozen','wb'))
 save('model',dict(**export(m),slope=float(cal.coef_[0,0]),intercept=float(cal.intercept_[0]),threshold=threshold))
 save('validation.json',report)
def test():
 m,cal,threshold,train=pickle.load(open(root/'frozen','rb'))
 data=load('final')
 assert sorted(r[0] for r in data if r[1]=='test')==list(range(8000,10000))
 results={}
 for split in ['test','external']:
  d=Data([r for r in data if r[1]==split])
  words,p=d.best(predict(m,d));mask=words!=''
  prob=cal.predict_proba(logit(p.clip(1e-7,1-1e-7))[:,None])[:,1]
  chosen=np.where(mask&(prob>=threshold),words,'')
  res=results[split]=baseline(d,Data(train))
  res.update(top=count(d,words),accepted=count(d,chosen),calibration=stats((words==d.truth)[mask],prob[mask]))
  res['coverage']={str(h):count(d,np.where(mask&(prob>=h),words,'')) for h in [.5,.8,.9,.95,.975,.99,.995,.999]}
  res['blank_or_invalid_proposals']=int(sum((chosen!='')&np.array([r[4] is not None and (not r[2].strip() or 'X' in r[2]) for r in d.rows])))
  for hard in [False,True]:
   use=np.array([r[4]==hard for r in d.rows])
   res['hard' if hard else 'mild']=[int(sum(use&(chosen==d.truth))),int(sum(use&(chosen!='')&(chosen!=d.truth))),int(sum(use&(chosen=='')))]
  save(split+'.pred',[[int(r[0]),w,float(s) if w else 0] for r,w,s in zip(d.rows,words,prob)])
 save('results.json',results)
 print(results)
smoke=sys.argv[2]=='smoke'
if sys.argv[2]=='test':test()
else:fit()
