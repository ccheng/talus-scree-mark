"""R8e qualification, frozen R8d model/thresholds; no tuning."""
import sys,json,time
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
from scipy.optimize import linear_sum_assignment
spec=spec_from_file_location('c',Path(__file__).parents[1]/'psde-r8c'/'arbitration.py')
C=module_from_spec(spec);spec.loader.exec_module(C)
A=C.A
def iou(a,b):
 if not a or not b:return 0.
 w=max(0,min(a['x']+a['width'],b['x']+b['width'])-max(a['x'],b['x']))
 h=max(0,min(a['y']+a['height'],b['y']+b['height'])-max(a['y'],b['y']))
 return w*h/(a['width']*a['height']+b['width']*b['height']-w*h)
def detail(groups,p):
 # Match whole structures first, then assign physical sites one-to-one.
 truth=A.truth_groups(p);by={}
 for t in p['truth']:by.setdefault((t['kind'],t['item']),[]).append(t)
 keys=list(by);used=set();records=[]
 for g in groups:
  z=A.best_match(g,truth)
  if z is None or z[1] in used:
   records.append(dict(id=g.get('id'),origin=g.get('origin','native'),status='false-or-duplicate'));continue
  used.add(z[1]);key=keys[z[1]];t=by[key];a=np.asarray(g['points']);b=np.asarray([[v['x'],v['y'],v['radius']] for v in t]);d=np.linalg.norm(a[:,None,:2]-b[None,:,:2],axis=2)
  ii,jj=linear_sum_assignment(d)
  full=len(a)==len(b)==len(ii);err=d[ii,jj];rad=np.abs(a[ii,2]-b[jj,2])
  geo=bool(full and max(err,default=999)<=1.25 and max(rad,default=999)<=1.)
  sy=g.get('symbols',[]);counts=g.get('slotCounts',[]);slot=[k for k,n in enumerate(counts) for _ in range(n)] if counts else []
  known=len(sy)==len(a) and (g['kind']==1 or len(slot)==len(a))
  correct=bool(full and known and all(sy[x]==t[y]['symbol'] and (g['kind']==1 or slot[x]==t[y]['slot']) for x,y in zip(ii,jj)))
  frame='not-applicable';ious=[]
  if g['kind']==2:
   oracle=next((x['boxes'] for x in p.get('truthFrames',[]) if x['id']==key[1]),[])
   boxes=g.get('frames',[])
   if len(oracle)==4 and len(boxes)==4 and all(boxes):
    ious=[iou(a,b) for a,b in zip(boxes,oracle)];frame='pass' if min(ious)>=.75 else 'wrong'
   elif len(oracle)!=4:frame='no-printed-frame' if not any(boxes) else 'unexpected-frame'
   else:frame='unresolved'
  records.append(dict(id=g.get('id'),origin=g.get('origin','native'),truth_id=key[1],status='matched',sites=len(ii),complete_sites=full,center_mean=float(err.mean()),center_max=float(err.max()),radius_mae=float(rad.mean()),radius_max=float(rad.max()),geometry_pass=geo,symbols='pass' if correct else 'wrong' if known else 'unresolved',frame=frame,frame_ious=ious,qualified=bool(geo and correct and frame in ('not-applicable','pass'))))
 return dict(records=records,qualified=sum(r.get('qualified',False) for r in records),all_qualified=len(used)==len(truth) and len(records)==len(truth) and all(r.get('qualified',False) for r in records),missed=[keys[i][1] for i in range(len(keys)) if i not in used])
def main():
 pages=json.load(open(sys.argv[1]));assert len(pages)==54
 data=[]
 for p in pages:
  if p.get('status')=='pose-failed':
   data.append(dict(page=p,failed=True));continue
  truth=A.truth_groups(p);start=time.perf_counter();legacy=A.generate(p);c,audit=C.make_pool(p,legacy,sys.argv[2]);edges,adj=C.graph(c);cache={id(g):A.best_match(g,truth) for g in c}
  data.append(dict(page=p,truth=truth,c=c,cache=cache,y=[int(cache[id(g)] is not None) for g in c],edges=edges,adj=adj,feature_graph_ms=(time.perf_counter()-start)*1000))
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
 threshold={1:0.,2:.75};rows=[];vectors=[];affine={}
 for k,m in models.items():
  w=m[-1].coef_[0]/m[0].scale_;b=float(m[-1].intercept_[0]-w@m[0].mean_)
  affine[k]=dict(w=w.tolist(),b=b)
 for d in data:
  p=d['page'];row=dict(family=p['family'],split=p['split'],expected=p['expected'])
  if d.get('failed'):row['pose_failed']=True;rows.append(row);print('R8E_PAGE '+json.dumps(row),flush=True);continue
  truth=d['truth'];base=p['nativeGroups'];r4=p['r4Groups'];frags={i for g in r4 for i in g.get('fragmentIds',[])};alt=[g for g in base if g['id'] not in frags]+r4
  start=time.perf_counter();v=C.predict(d,arm,models);score_ms=(time.perf_counter()-start)*1000
  start=time.perf_counter();ix,sol=C.optimal(d,C.weights(d,v,threshold,scale));solve_ms=(time.perf_counter()-start)*1000
  selected=[d['c'][i] for i in ix]
  row.update(truth=len(truth),pool_matches=len({z[1] for z in d['cache'].values() if z is not None}),arms={'r1_r3':A.score(base,truth),'r1_r4':A.score(alt,truth),'frozen':C.scores(d,ix)},feature_graph_ms=d['feature_graph_ms'],score_ms=score_ms,solve_ms=solve_ms,optimal=sol['optimal'])
  if p['split']=='qualification':
   p0=dict(p,r4Groups=[]);c0,_=C.make_pool(p0,A.generate(p0),sys.argv[2]);edges,adj=C.graph(c0);cache={id(g):A.best_match(g,truth) for g in c0};d0=dict(c=c0,truth=truth,cache=cache,edges=edges,adj=adj)
   v0=C.predict(d0,arm,models);i0,s0=C.optimal(d0,C.weights(d0,v0,threshold,scale));sel0=[c0[i] for i in i0]
   row['arms']['without_r4']=C.scores(d0,i0);row['without_r4_pool_matches']=len({z[1] for z in cache.values() if z is not None})
   row['validation']={k:detail(g,p) for k,g in [('r1_r3',base),('r1_r4',alt),('frozen',selected),('without_r4',sel0)]}
   row['locked_selected']=sum(A.locked(g,p['locks']) for g in selected)
   vectors.extend(dict(kind=g['kind'],x=C.features(g,arm),score=float(z)) for g,z in zip(d['c'],v))
  rows.append(row);print('R8E_PAGE '+json.dumps({k:v for k,v in row.items() if k!='validation'}),flush=True)
 summary={}
 for split in ('cal','cal2','test','regression','holdout','novel','transfer','qualification'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')];failed=[r for r in rows if r['split']==split and r.get('pose_failed')]
  s=dict(pages=len(q),pose_failures=len(failed),pose_failed_truth=sum(r['expected']['mc']+r['expected']['nr'] for r in failed),truth=sum(r['truth'] for r in q),pool_matches=sum(r['pool_matches'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in (q[0]['arms'] if q else [])})
  if split=='qualification' and q:
   s['validation']={}
   for k in q[0]['validation']:
    rec=[v for r in q for v in r['validation'][k]['records'] if v['status']=='matched']
    s['validation'][k]=dict(qualified=sum(r['validation'][k]['qualified'] for r in q),fully_qualified_pages=sum(r['validation'][k]['all_qualified'] for r in q),geometry_pass=sum(v['geometry_pass'] for v in rec),symbols_pass=sum(v['symbols']=='pass' for v in rec),symbols_unresolved=sum(v['symbols']=='unresolved' for v in rec),symbols_wrong=sum(v['symbols']=='wrong' for v in rec),frames_pass=sum(v['frame']=='pass' for v in rec),frames_unresolved=sum(v['frame']=='unresolved' for v in rec),frames_wrong=sum(v['frame']=='wrong' for v in rec),no_printed_frame=sum(v['frame']=='no-printed-frame' for v in rec),center_mean=float(np.mean([v['center_mean'] for v in rec])) if rec else None,radius_mae=float(np.mean([v['radius_mae'] for v in rec])) if rec else None)
  summary[split]=s;print('R8E_SUMMARY '+split+' '+json.dumps(s),flush=True)
 for split,expected in [('test',(25,1)),('regression',(35,5)),('holdout',(46,3)),('novel',(72,1)),('transfer',(63,2))]:
  s=summary[split]['arms']['frozen'];assert (s['matched'],s['false'])==expected,'Frozen R8d drift '+split
 json.dump(dict(rows=rows,summary=summary),open(sys.argv[3],'w'),indent=2)
 json.dump(dict(affine=affine,vectors=vectors),open(sys.argv[4],'w'))
if __name__=='__main__':main()
