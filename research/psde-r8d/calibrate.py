"""Frozen R8c classifiers, calibration-only operating points and conservative review."""
import sys,json,time
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
spec=spec_from_file_location('c',Path(__file__).parents[1]/'psde-r8c'/'arbitration.py')
C=module_from_spec(spec);spec.loader.exec_module(C)
A=C.A
def main():
 pages=json.load(open(sys.argv[1]));assert len(pages)==46
 data=[]
 for p in pages:
  if p.get('status')=='pose-failed':
   data.append(dict(page=p,failed=True));continue
  truth=A.truth_groups(p);legacy=A.generate(p);c,audit=C.make_pool(p,legacy,sys.argv[2]);edges,adj=C.graph(c);cache={id(g):A.best_match(g,truth) for g in c}
  data.append(dict(page=p,truth=truth,c=c,cache=cache,y=[int(cache[id(g)] is not None) for g in c],edges=edges,adj=adj))
 train=[d for d in data if not d.get('failed') and d['page']['split'] in ('train','train2')]
 cal=[d for d in data if not d.get('failed') and d['page']['split'] in ('cal','cal2')]
 assert len(train)==14 and len(cal)==7
 arm='separate_context';models={}
 for k in (1,2):
  s=[(C.features(g,arm),y) for d in train for g,y in zip(d['c'],d['y']) if g['kind']==k]
  models[k]=C.fit([x for x,y in s],[y for x,y in s])
 vals=[C.predict(d,arm,models) for d in cal];scale={}
 for k in (1,2):
  v=[z for d,v in zip(cal,vals) for g,z in zip(d['c'],v) if g['kind']==k and g['eligible']]
  scale[k]=max(.1,float(np.quantile(v,.75)-np.quantile(v,.25)))
 assert abs(scale[1]-1.0557313058700886)<1e-6 and abs(scale[2]-.2810102805846737)<1e-6
 # Choose operating points using only calibration, jointly after conflict selection.
 choices=[]
 for m in (-.5,0,.25,.5,.75,1,1.25,1.5):
  for n in (-.75,-.5,-.25,0,.25,.5,.75,1):
   t={1:m,2:n};s=[C.scores(d,C.optimal(d,C.weights(d,v,t,scale))[0]) for d,v in zip(cal,vals)]
   choices.append((sum(x['matched'] for x in s),sum(x['false'] for x in s),m,n))
 policies={'raw':{1:0.,2:0.},'strict':{1:1.1050004809944143,2:-.6653009160944384}}
 for budget in (0,1,2):
  q=[x for x in choices if x[1]<=budget]
  if q:
   best=max(q,key=lambda x:(x[0],-x[1],x[2]+x[3]));policies['budget'+str(budget)]={1:best[2],2:best[3]}
 print('R8D_CAL '+json.dumps(dict(policies=policies,grid=choices)),flush=True)
 rows=[]
 for d in data:
  p=d['page'];row=dict(family=p['family'],split=p['split'],expected=p['expected'])
  if d.get('failed'):row['pose_failed']=True;rows.append(row);continue
  v=C.predict(d,arm,models);base=p['nativeGroups'];snap=json.dumps([base,p['locks']]);row['arms']={'native':A.score(base,d['truth'])};row['truth']=len(d['truth']);row['review']={}
  for name,t in policies.items():
   ix,sol=C.optimal(d,C.weights(d,v,t,scale));row['arms'][name]=C.scores(d,ix)
   # Never remove complete native structures. Only flag short MC fragments
   # when a selected NR physically conflicts and native score is negative.
   flags={i for i,b in enumerate(base) if b['kind']==1 and len(b['points'])<4 and v[i]<0 and not A.locked(b,p['locks']) and any(d['c'][j]['kind']==2 and C.conflict(b,d['c'][j]) for j in ix)}
   alt,detail=C.review(d,ix,flags);row['arms'][name+'_review']=A.score(alt,d['truth']);row['review'][name]=detail
  assert json.dumps([base,p['locks']])==snap
  rows.append(row);print('R8D_PAGE '+json.dumps(row),flush=True)
 for split in ('cal','cal2','test','regression','holdout','novel','transfer'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')]
  s=dict(pages=len(q),pose_failures=sum(r['split']==split and r.get('pose_failed',False) for r in rows),truth=sum(r['truth'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in (q[0]['arms'] if q else [])})
  print('R8D_SUMMARY '+split+' '+json.dumps(s),flush=True)
 json.dump(dict(policies=policies,rows=rows),open(sys.argv[3],'w'),indent=2)
if __name__=='__main__':main()
