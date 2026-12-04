import json,sys
import numpy as np,cv2
from sklearn.svm import LinearSVC
from sklearn.ensemble import ExtraTreesClassifier
from r5_joint import draw,make,TRAIN,CAL,TEST,LABELS,S,rng
# Fresh fixed random stream; train/cal/test font and unknown-symbol splits.
rng.bit_generator.state=np.random.default_rng(2026120403).bit_generator.state
tr,y,_,_=make(TRAIN,16,False);ca,yc,_,fc=make(CAL,12,True);te,yt,_,ft=make(TEST,16,True)
def bad(fs,n,unknown):
 out=[];labels=[];fonts=[]
 for f in fs:
  for typ in ['unknown','marked','broken']:
   for _ in range(n):
    ch=rng.choice(list(unknown if typ=='unknown' else LABELS[:-1]));a,_=draw(f,ch,True,typ);out.append(a);labels.append(typ);fonts.append(f)
 return np.array(out),np.array(labels),np.array(fonts)
bt,_,_=bad(TRAIN,80,'@#$%&');bc,ct,cf=bad(CAL,80,'!?+-');be,et,ef=bad(TEST,100,'[]{}=~')
h=cv2.HOGDescriptor((S,S),(16,16),(8,8),(8,8),9)
def hog(a):return np.array([h.compute(x).ravel() for x in a])
def feat(a):
 # Low resolution intensity retains ring damage and mark information.
 return np.hstack([hog(a),np.array([cv2.resize(x,(16,16),interpolation=cv2.INTER_AREA).ravel()/255 for x in a])])
cls=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(hog(tr),y)
valid=ExtraTreesClassifier(n_estimators=120,max_features=.7,min_samples_leaf=2,random_state=2026,n_jobs=2,class_weight='balanced').fit(feat(np.concatenate([tr,bt])),np.r_[np.ones(len(tr)),np.zeros(len(bt))])
def pred(a):
 z=cls.decision_function(hog(a));order=np.argsort(z,axis=1);p=order[:,-1];m=z[np.arange(len(z)),p]-z[np.arange(len(z)),order[:,-2]];v=valid.predict_proba(feat(a))[:,1];return p,m,v
pc,mc,vc=pred(ca);pn,mn,vn=pred(bc);pt,mt,vt=pred(te);pb,mb,vb=pred(be)
# Optimize accepted valid coverage on calibration only, under both known-symbol
# risk and negative acceptance bounds. A missing feasible threshold means abstain.
def choose(joint):
 best=None
 for m in np.unique(np.quantile(mc,np.linspace(0,1,101))):
  for v in (np.linspace(.4,.99,60) if joint else [0]):
   k=(mc>=m)&(vc>=v);b=(mn>=m)&(vn>=v)&(pn!=len(LABELS)-1)
   if any((k&(fc==f)).sum()<30 or np.mean(pc[k&(fc==f)]==yc[k&(fc==f)])<.99 for f in CAL):continue
   if joint and any(b[ct==t].mean()>.05 for t in ['unknown','marked','broken']):continue
   q=(int(k.sum()),float(m),float(v))
   if best is None or q[0]>best[0]:best=q
 return best
out={'train_valid':len(tr),'train_negative':len(bt),'cal_valid':len(ca),'cal_negative':len(bc),'test_valid':len(te),'test_negative':len(be),'unknown_split':{'train':'@#$%&','cal':'!?+-','test':'[]{}=~'},'models':{}}
for name,joint in [('classification_only',False),('classification_plus_validity',True)]:
 q=choose(joint);m,v=(q[1],q[2]) if q else (np.inf,np.inf);k=(mt>=m)&(vt>=v);b=(mb>=m)&(vb>=v)&(pb!=len(LABELS)-1)
 out['models'][name]={'calibration_feasible':q is not None,'thresholds':list(q[1:]) if q else None,'test_correct':int((pt==yt).sum()),'accepted':int(k.sum()),'wrong_accepted':int((k&(pt!=yt)).sum()),'negative_nonempty_accepted':{t:[int((b&(et==t)).sum()),int((et==t).sum())] for t in ['unknown','marked','broken']},'by_font':{f:{'accepted':int((k&(ft==f)).sum()),'wrong_accepted':int((k&(ft==f)&(pt!=yt)).sum())} for f in TEST}}
print(json.dumps(out,indent=2));open(sys.argv[1] if len(sys.argv)>1 else 'reject_results.json','w').write(json.dumps(out,indent=2)+'\n')
