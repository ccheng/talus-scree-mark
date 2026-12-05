"""R8a: fixed common candidate pool and paired learned arbitration over actual detected rings."""
import json,sys,time,math
import numpy as np
from scipy.spatial import cKDTree
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from sklearn.pipeline import make_pipeline

def match_points(a,b):
 if len(a)==0 or len(b)==0:return 0
 d=np.linalg.norm(a[:,None,:2]-b[None,:,:2],axis=-1)
 pairs=np.argwhere(d<=np.maximum(1.25,.65*b[None,:,2])).tolist()
 aa=set();bb=set()
 for i,j in sorted(pairs,key=lambda ij:d[ij[0],ij[1]]):
  if i not in aa and j not in bb:aa.add(i);bb.add(j)
 return len(aa)

def truth_groups(p):
 by={}
 for t in p.get('truth',[]):by.setdefault((t['kind'],t['item']),[]).append([t['x'],t['y'],t['radius']])
 return [(k[0],np.asarray(a)) for k,a in by.items()]
def best_match(g,truth):
 pts=np.asarray(g['points']);best=None
 for j,(kind,b) in enumerate(truth):
  if kind!=g['kind']:continue
  m=match_points(pts,b);q=m/max(len(pts),len(b))
  ok=(m==len(pts)==len(b)) if kind==1 else q>=.90
  if ok and (best is None or q>best[0]):best=(q,j,m==len(pts)==len(b))
 return best
def score(groups,truth,cache=None):
 pairs=[]
 for i,g in enumerate(groups):
  z=cache.get(id(g)) if cache is not None else best_match(g,truth)
  if z:pairs.append((z[0],i,z[1],z[2]))
 used=set();pred=set();complete=0;mc=0;nr=0
 for q,i,j,full in sorted(pairs,reverse=True):
  if j in used or i in pred:continue
  used.add(j);pred.add(i);complete+=int(full);mc+=int(truth[j][0]==1);nr+=int(truth[j][0]==2)
 return dict(groups=len(groups),matched=len(used),false=len(groups)-len(pred),missed=len(truth)-len(used),exact_geometry=complete,mc=mc,nr=nr)

def generate(p):
 tok=p['tokens']
 if not tok:return []
 xyz=np.array([[t['x'],t['y'],t['radius']] for t in tok],dtype=float);f=np.array([t['features'] for t in tok],dtype=float)
 assert f.shape[1]>=7 and np.isfinite(f).all()
 tree=cKDTree(xyz[:,:2]);n=len(xyz);out=[];seen=set()
 def observe(pts,tol):
  d,idx=tree.query(pts[:,:2],distance_upper_bound=tol)
  keep=[];used=set()
  for i in np.argsort(d):
   j=int(idx[i])
   if j<n and j not in used:keep.append((int(i),j,float(d[i])));used.add(j)
  return keep
 def add(kind,pts,origin,px=None,py=None,source=None):
  a=np.asarray(pts,dtype=float)
  if len(a)<4 or not np.isfinite(a).all():return
  if px is None:
   ds=np.diff(np.sort(a[:,0]));ds=ds[ds>4];px=float(np.median(ds)) if len(ds) else 17.
  if py is None:
   ds=np.diff(np.sort(a[:,1]));ds=ds[ds>4];py=float(np.median(ds)) if len(ds) else px
  px=float(np.clip(px,10,26));py=float(np.clip(py,9,28));tol=max(1.8,min(2.9,.19*min(px,py)))
  links=observe(a,tol);ids=tuple(sorted(j for _,j,_ in links))
  if len(ids)<3:return
  key=(kind,len(a),ids)
  if key in seen:return
  seen.add(key)
  rr=xyz[list(ids),2];ff=f[list(ids)]
  support=len(ids)/len(a);residual=float(np.mean([v[2] for v in links])/max(1.,np.mean(rr)))
  base=[float(kind==2),len(a)/42,support,residual,float(rr.mean()/6),float(rr.std()/max(rr.mean(),.01)),float(ff[:,3].mean()),float(ff[:,4].mean()),float(ff[:,4].std()),float(ff[:,6].mean()),px/24,py/24,float(np.ptp(a[:,0])/100),float(np.ptp(a[:,1])/150)]
  # Four oriented directions; consecutive length, longest run, gap-tolerant
  # support, support outside the proposed group. Same fixed 6-step horizon.
  run=[]
  for ux,uy in [(px,0),(-px,0),(0,py),(0,-py)]:
   targets=xyz[list(ids),:2,None]+np.array([ux,uy])[None,:,None]*np.arange(1,7)[None,None,:]
   ds,jj=tree.query(targets.transpose(0,2,1).reshape(-1,2),distance_upper_bound=tol)
   jj=jj.reshape(len(ids),6);good=jj<n
   for ii in range(len(ids)):
    for kk in range(6):
     j=int(jj[ii,kk])
     if j>=n or j==ids[ii] or not .65<=xyz[j,2]/max(rr[ii],.1)<=1.55:good[ii,kk]=False
   lengths=np.cumprod(good.astype(int),axis=1).sum(1)
   external=np.array([[bool(good[ii,k] and jj[ii,k] not in ids) for k in range(6)] for ii in range(len(ids))])
   run.extend([float(lengths.mean()/6),float(lengths.max()/6),float(good.mean()),float(external.mean())])
  out.append(dict(kind=kind,points=a.tolist(),ids=list(ids),origin=origin,source=source,basic=base,directional=run,support=support,residual=residual,geometry=float(support-.12*residual+.18*(kind==2))))
 for g in p['nativeGroups']+p['r4Groups']:add(g['kind'],g['points'],'native',source=g['id'])
 for q in xyz:
  if len(out)>=2500:break
  h=[];v=[]
  for j in tree.query_ball_point(q[:2],29):
   dx,dy=xyz[j,:2]-q[:2]
   if 10<=dx<=26 and abs(dy)<=2.5:h.append((abs(dy),dx))
   if 9<=dy<=22 and abs(dx)<=2.5:v.append((abs(dx),dy))
  hp=[];vp=[]
  for _,x in sorted(h):
   if not any(abs(x-z)<1.1 for z in hp):hp.append(float(x))
  for _,y in sorted(v):
   if not any(abs(y-z)<1.1 for z in vp):vp.append(float(y))
  for px in hp[:3]:
   for count in (4,5):
    a=np.array([[q[0]+j*px,q[1],q[2]] for j in range(count)])
    if len(observe(a,2.5))==count:add(1,a,'lattice',px,px)
   for py in vp[:3]:
    a=np.array([[q[0]+j*px,q[1]+k*py,q[2]] for k in range(10) for j in range(4)])
    if len(observe(a,2.5))<34:continue
    dec=np.array([[q[0]+j*px,q[1]-py,q[2]] for j in (1,2)])
    if len(observe(dec,2.5))==2:a=np.vstack([a,dec])
    add(2,a,'lattice',px,py)
 return out[:2500]

def overlap(a,b):
 if 'ids' in a and 'ids' in b:
  return len(set(a['ids'])&set(b['ids']))>=max(1,math.ceil(.25*min(len(a['ids']),len(b['ids']))))
 x=np.asarray(a['points']);y=np.asarray(b['points'])
 if not len(x) or not len(y):return False
 d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=-1)
 return int((d.min(1)<2.7).sum())>=max(1,math.ceil(.25*min(len(x),len(y))))
def select(c,values,threshold):
 chosen=[]
 for i in sorted(range(len(c)),key=lambda j:(-values[j],-c[j]['geometry'],j)):
  g=c[i]
  if values[i]<threshold or any(overlap(g,k) for k in chosen):continue
  chosen.append(g)
 return chosen
def locked(g,locks):
 a=np.asarray(g['points']);lo=(a[:,:2]-a[:,2:]).min(0);hi=(a[:,:2]+a[:,2:]).max(0)
 return any(q is None or (q['x']<hi[0] and q['x']+q['width']>lo[0] and q['y']<hi[1] and q['y']+q['height']>lo[1]) for q in locks)

def main():
 pages=json.load(open(sys.argv[1]));data=[]
 assert len(pages)==16
 for p in pages:
  truth=truth_groups(p)
  if p.get('status')=='pose-failed':
   data.append(dict(page=p,truth=[],c=[],pose_failed=True));continue
  start=time.perf_counter();c=generate(p);elapsed=(time.perf_counter()-start)*1000
  cache={id(g):best_match(g,truth) for g in c};y=[int(cache[id(g)] is not None) for g in c]
  data.append(dict(page=p,truth=truth,c=c,y=y,cache=cache,candidate_ms=elapsed))
  print('R8_POOL '+json.dumps(dict(family=p['family'],split=p['split'],truth=len(truth),candidates=len(c),positive=sum(y),ms=elapsed)),flush=True)
 def features(g,arm):return g['basic']+(g['directional'] if arm=='directional' else [])
 train=[d for d in data if d['page']['split']=='train' and not d.get('pose_failed')]
 cal=[d for d in data if d['page']['split']=='cal' and not d.get('pose_failed')]
 models={};thresholds={};calibration={}
 for arm in ('basic','directional'):
  x=np.asarray([features(g,arm) for d in train for g in d['c']]);y=np.asarray([v for d in train for v in d['y']])
  if len(np.unique(y))!=2:raise RuntimeError('Training requires both valid and invalid groups')
  model=make_pipeline(StandardScaler(),LinearSVC(C=.2,class_weight='balanced',random_state=81,max_iter=6000)).fit(x,y)
  models[arm]=model
  vals=[model.decision_function(np.asarray([features(g,arm) for g in d['c']])) if d['c'] else np.array([]) for d in cal]
  grid=np.unique(np.quantile(np.concatenate(vals),np.linspace(0,1,101))) if any(len(v) for v in vals) else []
  feasible=[]
  for t in grid:
   stats=[score(select(d['c'],v,float(t)),d['truth'],d['cache']) for d,v in zip(cal,vals)]
   if sum(v['false'] for v in stats)==0 and sum(v['mc'] for v in stats)>=3 and sum(v['nr'] for v in stats)>=3:feasible.append((sum(v['matched'] for v in stats),float(t)))
  thresholds[arm]=max(feasible,key=lambda z:(z[0],-z[1]))[1] if feasible else None
  calibration[arm]=dict(train_examples=len(y),positive=int(y.sum()),threshold=thresholds[arm],parameters=int(model[-1].coef_.size+model[-1].intercept_.size))
  print('R8_CAL '+json.dumps(dict(arm=arm,**calibration[arm])),flush=True)
 rows=[]
 for d in data:
  p=d['page'];truth=d['truth'];c=d['c']
  if d.get('pose_failed'):
   row=dict(family=p['family'],split=p['split'],pose_failed=True,expected=p['expected']);rows.append(row);print('R8_PAGE '+json.dumps(row),flush=True);continue
  base=p['nativeGroups'];r4=p['r4Groups'];fragments={i for g in r4 for i in g.get('fragmentIds',[])}
  alternate=[g for g in base if g['id'] not in fragments]+r4
  arms={'r123':base,'r123_r4_review_alternative':alternate,'geometry':select(c,[g['geometry'] for g in c],.86)}
  detail={}
  for arm,m in models.items():
   start=time.perf_counter();v=m.decision_function(np.asarray([features(g,arm) for g in c])) if c else np.array([])
   arms[arm+'_raw']=select(c,v,0.)
   t=thresholds[arm];chosen=select(c,v,t) if t is not None else []
   arms[arm+'_calibrated']=chosen
   if arm=='directional':
    adds=[g for g in chosen if not locked(g,p['locks']) and not any(overlap(g,k) for k in base)]
    arms['hybrid_review']=base+adds
    detail['hybrid_new']=len(adds);detail['hybrid_overlap_or_locked']=len(chosen)-len(adds)
   detail[arm+'_inference_ms']=(time.perf_counter()-start)*1000
  row=dict(family=p['family'],split=p['split'],expected=p['expected'],truth=len(truth),candidates=len(c),pool_matches=len({z[1] for z in d['cache'].values() if z is not None}),native_ms=p['r123ms'],r4_ms=p['r4ms'],raw_ms=p['rawMs'],candidate_ms=d['candidate_ms'],**detail,arms={k:score(v,truth) for k,v in arms.items()})
  rows.append(row);print('R8_PAGE '+json.dumps(row),flush=True)
 summary={}
 for split in ('cal','test','regression'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')];failed=[r for r in rows if r['split']==split and r.get('pose_failed')]
  summary[split]=dict(pages=len(q),pose_failures=len(failed),pose_failed_truth=sum(r['expected']['mc']+r['expected']['nr'] for r in failed),truth=sum(r['truth'] for r in q),arms={k:{key:sum(r['arms'][k][key] for r in q) for key in ('groups','matched','false','missed','exact_geometry','mc','nr')} for k in (q[0]['arms'] if q else [])})
  print('R8_SUMMARY '+split+' '+json.dumps(summary[split]),flush=True)
 json.dump(dict(thresholds=thresholds,calibration=calibration,rows=rows,summary=summary),open(sys.argv[2],'w'),indent=2)
if __name__=='__main__':main()
