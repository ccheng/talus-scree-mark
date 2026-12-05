"""R8b: multiscale/gap-tolerant group features and review-only challenge alternatives."""
import sys,json,time,math
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
from scipy.spatial import cKDTree
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from sklearn.pipeline import make_pipeline
spec=spec_from_file_location('r8a',Path(__file__).with_name('r8-arbitration.py'))
A=module_from_spec(spec);spec.loader.exec_module(A)

def augment(p,c):
 if not c:return
 xyz=np.asarray([[t['x'],t['y'],t['radius']] for t in p['tokens']],dtype=float)
 tree=cKDTree(xyz[:,:2]);n=len(xyz)
 def fixed(ids,anchor,axis,pitch,tol,h):
  # Indexed queries from each measured ring; one allowed interruption.
  shift=np.array(axis)*pitch
  targets=anchor[:,:2,None]+shift[None,:,None]*np.arange(1,h+1)[None,None,:]
  d,j=tree.query(targets.transpose(0,2,1).reshape(-1,2),distance_upper_bound=tol)
  j=j.reshape(len(ids),h);valid=j<n
  q=np.minimum(j,n-1)
  valid &= (q!=ids[:,None]) & (xyz[q,2]>=.65*anchor[:,2,None]) & (xyz[q,2]<=1.55*anchor[:,2,None])
  # Unique neighbor for each anchor sequence. No count of repeated candidate.
  for k in range(1,h):valid[:,k]&=~np.any((q[:,k,None]==q[:,:k])&valid[:,:k],axis=1)
  consecutive=np.cumprod(valid.astype(int),axis=1).sum(1)
  # Number of supported sites before second gap; do not count the gap itself.
  gap=np.sum(valid & (np.cumsum(~valid,axis=1)<=1),axis=1)
  external=valid & ~np.isin(q,ids)
  return [float(consecutive.mean()/h),float(consecutive.max()/h),float(gap.mean()/h),float(gap.max()/h),float(valid.mean()),float(external.mean())]
 def local_pitch(ids,anchor,axis,nominal):
  u=np.asarray(axis);v=np.array([-u[1],u[0]])
  obs=[]
  for i,a in zip(ids,anchor):
   idx=np.asarray(tree.query_ball_point(a[:2],33),dtype=int)
   if len(idx)==0:continue
   dif=xyz[idx,:2]-a[:2];along=dif@u;across=np.abs(dif@v)
   ok=(idx!=i)&(along>=9)&(along<=32)&(across<=2.5)&(xyz[idx,2]>=.65*a[2])&(xyz[idx,2]<=1.55*a[2])
   if np.any(ok):obs.append(float(np.min(along[ok])))
  # Median estimates independent directional pitch, including vertical spacing
  # between MC rows. Require three measured spacings; otherwise use prior pitch.
  if len(obs)<3:return nominal,0.,0.
  med=float(np.median(obs));mad=float(np.median(np.abs(np.asarray(obs)-med)))
  return float(np.clip(med,9,32)),mad/max(med,1.),len(obs)/len(ids)
 for g in c:
  ids=np.asarray(g['ids'],dtype=int);anchor=xyz[ids]
  px=g['basic'][10]*24;py=g['basic'][11]*24
  tol=max(1.8,min(2.9,.19*min(px,py)))
  multi=[];adaptive=[]
  for axis,nom in [((1,0),px),((-1,0),px),((0,1),py),((0,-1),py)]:
   for h in (3,6,12):multi.extend(fixed(ids,anchor,axis,nom,tol,h))
   pitch,mad,coverage=local_pitch(ids,anchor,axis,nom)
   adaptive.extend([pitch/nom,mad,coverage])
   for h in (6,12):adaptive.extend(fixed(ids,anchor,axis,pitch,max(1.8,min(2.9,.19*pitch)),h))
  g['multi']=multi;g['adaptive']=adaptive

def features(g,arm):
 b=g['basic']+g['directional']
 if arm!='six':b+=g['multi']
 if arm=='adaptive':b+=g['adaptive']
 return b

def predict(model,c,arm):
 return model.decision_function(np.asarray([features(g,arm) for g in c])) if c else np.array([])

def equivalent(g,b):
 if g['kind']!=b['kind'] or len(g['points'])!=len(b['points']):return False
 x=np.asarray(g['points']);y=np.asarray(b['points'])
 if not len(x):return False
 # Strict positional identity of entire measured site set, not a partial NR match.
 return A.match_points(x,y)==len(y)
def physically_conflicts(g,b):
 x=np.asarray(g['points']);y=np.asarray(b['points'])
 if not len(x) or not len(y):return False
 d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=-1)
 return bool(np.any(d<np.maximum(2.7,.65*(x[:,None,2]+y[None,:,2]))))
def native_scores(d,values):
 return [max((float(v) for g,v in zip(d['c'],values) if equivalent(g,b)),default=None) for b in d['page']['nativeGroups']]
def challenge(d,scores,cutoff):
 base=d['page']['nativeGroups'];locks=d['page']['locks']
 return {i for i,(b,v) in enumerate(zip(base,scores)) if cutoff is not None and v is not None and v<cutoff and not A.locked(b,locks)}
def alternative(d,chosen,flag):
 base=d['page']['nativeGroups'];locks=d['page']['locks']
 removed=set();added=[];blocked=0;replaced=0;standalone=0
 for g in chosen:
  # Any equivalent original means keep its existing geometry and mapping.
  if any(equivalent(g,b) for b in base):continue
  if A.locked(g,locks) or any(physically_conflicts(g,k) for k in added):
   blocked+=1;continue
  conflicts={i for i,b in enumerate(base) if physically_conflicts(g,b)}
  if conflicts and (not conflicts<=flag or any(A.locked(base[i],locks) for i in conflicts)):
   blocked+=1;continue
  # Review alternative only. The original list is not modified.
  removed|=conflicts;added.append(g)
  if conflicts:replaced+=1
  else:standalone+=1
 assert removed<=flag
 assert all(not A.locked(base[i],locks) for i in removed)
 return [b for i,b in enumerate(base) if i not in removed]+added,dict(replaced=replaced,removed=len(removed),added=standalone,blocked=blocked,removed_indices=sorted(removed))

def main():
 pages=json.load(open(sys.argv[1]));assert len(pages)==22
 data=[]
 for p in pages:
  if p.get('status')=='pose-failed':
   data.append(dict(page=p,failed=True));continue
  truth=A.truth_groups(p);start=time.perf_counter();c=A.generate(p);base_ms=(time.perf_counter()-start)*1000
  start=time.perf_counter();augment(p,c);extra_ms=(time.perf_counter()-start)*1000
  cache={id(g):A.best_match(g,truth) for g in c};y=[int(cache[id(g)] is not None) for g in c]
  data.append(dict(page=p,truth=truth,c=c,y=y,cache=cache,base_ms=base_ms,extra_ms=extra_ms))
  print('R8B_POOL '+json.dumps(dict(family=p['family'],split=p['split'],truth=len(truth),candidates=len(c),pool_matches=len({z[1] for z in cache.values() if z is not None}),raw_missing=p['missing'],base_ms=base_ms,extra_ms=extra_ms)),flush=True)
 train=[d for d in data if d['page']['split']=='train' and not d.get('failed')]
 cal=[d for d in data if d['page']['split']=='cal' and not d.get('failed')]
 assert len(train)==6 and len(cal)==3,'Frozen R8a training or calibration pose failure'
 models={};thresholds={};cuts={};calrecords={}
 for arm in ('six','multi','adaptive'):
  X=np.asarray([features(g,arm) for d in train for g in d['c']]);y=np.asarray([v for d in train for v in d['y']])
  m=make_pipeline(StandardScaler(),LinearSVC(C=.2,class_weight='balanced',random_state=81,max_iter=6000)).fit(X,y);models[arm]=m
  vals=[predict(m,d['c'],arm) for d in cal]
  grid=np.unique(np.quantile(np.concatenate(vals),np.linspace(0,1,101)))
  feasible=[]
  for t in grid:
   stats=[A.score(A.select(d['c'],v,float(t)),d['truth'],d['cache']) for d,v in zip(cal,vals)]
   if sum(s['false'] for s in stats)==0 and sum(s['mc'] for s in stats)>=3 and sum(s['nr'] for s in stats)>=3:feasible.append((sum(s['matched'] for s in stats),float(t)))
  best=max(feasible,key=lambda z:(z[0],-z[1])) if feasible else None
  t=best[1] if best else None;thresholds[arm]=t
  native=[native_scores(d,v) for d,v in zip(cal,vals)]
  # Fixed calibration-only low-score cutoff: no correct native flagged.
  # Strict inequality; candidates absent from pool cannot be challenged.
  possible=sorted({float(np.nextafter(v,np.inf)) for vs in native for v in vs if v is not None and t is not None and v<t})
  feasible_flags=[]
  for cut in possible:
   count=0;safe=True
   for d,ns in zip(cal,native):
    for i in challenge(d,ns,cut):
     if A.best_match(d['page']['nativeGroups'][i],d['truth']) is not None:safe=False
     else:count+=1
   if safe and count>0:feasible_flags.append((count,cut))
  best_flag=max(feasible_flags,key=lambda z:(z[0],-z[1])) if feasible_flags else None
  cuts[arm]=best_flag[1] if best_flag else None
  calrecords[arm]=dict(training_candidates=len(y),positive=int(y.sum()),dimension=int(X.shape[1]),parameters=int(m[-1].coef_.size+m[-1].intercept_.size),threshold=t,cal_matches=best[0] if best else 0,challenge_cutoff=cuts[arm],cal_false_native_flags=best_flag[0] if best_flag else 0)
  print('R8B_CAL '+json.dumps(dict(arm=arm,**calrecords[arm])),flush=True)
 # Verify reproduced R8a calibration, before interpreting holdouts.
 assert calrecords['six']['training_candidates']==376 and calrecords['six']['positive']==52
 assert thresholds['six'] is not None and abs(thresholds['six']-.5894104644667607)<1e-6 and calrecords['six']['cal_matches']==25,'R8a comparator drift'
 rows=[]
 for d in data:
  p=d['page'];row=dict(family=p['family'],split=p['split'],expected=p['expected'])
  if d.get('failed'):
   row['pose_failed']=True;rows.append(row);print('R8B_PAGE '+json.dumps(row),flush=True);continue
  base=p['nativeGroups'];r4=p['r4Groups'];fragments={i for g in r4 for i in g.get('fragmentIds',[])}
  truth=d['truth'];c=d['c']
  row.update(truth=len(truth),pool_matches=len({z[1] for z in d['cache'].values() if z is not None}),raw_missing=p['missing'],candidate_count=len(c),native_ms=p['r123ms'],r4_ms=p['r4ms'],raw_ms=p['rawMs'],candidate_ms=d['base_ms'],extra_ms=d['extra_ms'],arms={},review={})
  row['arms']['r123']=A.score(base,truth)
  row['arms']['r123_r4']=A.score([b for b in base if b['id'] not in fragments]+r4,truth)
  row['arms']['geometry']=A.score(A.select(c,[g['geometry'] for g in c],.86),truth)
  snapshot=json.dumps([base,p['locks']])
  for arm,m in models.items():
   start=time.perf_counter();v=predict(m,c,arm);ms=(time.perf_counter()-start)*1000
   t=thresholds[arm];chosen=A.select(c,v,t) if t is not None else []
   row['arms'][arm+'_raw']=A.score(A.select(c,v,0.),truth)
   row['arms'][arm+'_calibrated']=A.score(chosen,truth)
   ns=native_scores(d,v);flag=challenge(d,ns,cuts[arm])
   alt,detail=alternative(d,chosen,flag)
   row['arms'][arm+'_alternative']=A.score(alt,truth)
   trueflags=sum(A.best_match(base[i],truth) is not None for i in flag)
   removedtrue=sum(A.best_match(base[i],truth) is not None for i in detail['removed_indices'])
   row['review'][arm]=dict(flagged=len(flag),flagged_true=int(trueflags),flagged_false=len(flag)-int(trueflags),unscored=sum(x is None for x in ns),removed_true=int(removedtrue),inference_ms=ms,**detail)
  assert json.dumps([base,p['locks']])==snapshot,'mutated original'
  rows.append(row);print('R8B_PAGE '+json.dumps(row),flush=True)
 summary={}
 for split in ('cal','test','regression','holdout'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')];failed=[r for r in rows if r['split']==split and r.get('pose_failed')]
  summary[split]=dict(pages=len(q),pose_failures=len(failed),pose_failed_truth=sum(r['expected']['mc']+r['expected']['nr'] for r in failed),truth=sum(r['truth'] for r in q),pool_matches=sum(r['pool_matches'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('groups','matched','false','missed','exact_geometry','mc','nr')} for k in (q[0]['arms'] if q else [])},review={a:{z:sum(r['review'][a][z] for r in q) for z in ('flagged','flagged_true','flagged_false','unscored','removed_true','replaced','removed','added','blocked')} for a in models})
  print('R8B_SUMMARY '+split+' '+json.dumps(summary[split]),flush=True)
 assert summary['test']['arms']['six_calibrated']['matched']==23 and summary['test']['arms']['six_calibrated']['false']==1 and summary['regression']['arms']['six_calibrated']['matched']==36,'Frozen R8a evaluation drift'
 json.dump(dict(calibration=calrecords,rows=rows,summary=summary),open(sys.argv[2],'w'),indent=2)
if __name__=='__main__':main()
