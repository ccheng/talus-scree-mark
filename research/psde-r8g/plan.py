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
def mapping_contract(g):
 a=np.asarray(g['points'],dtype=float)
 if a.ndim!=2 or a.shape[1]!=3 or not np.isfinite(a).all() or np.any(a[:,2]<=0):return False
 sy=g.get('symbols',[])
 if len(sy)!=len(a):return False
 if g['kind']==1:
  return len(a) in (4,5) and list(sy)==list('ABCDE'[:len(a)]) and np.all(np.diff(a[:,0])>0)
 if g['kind']!=2:return False
 counts=g.get('slotCounts',[]);ids=g.get('slotIds',[])
 if list(counts)!=[10,11,11,10] or len(ids)!=4 or len(set(ids))!=4 or len(a)!=42:return False
 pos=0;axes=[]
 for k,n in enumerate(counts):
  q=a[pos:pos+n];s=sy[pos:pos+n]
  # Decimal must occupy its printed site above row zero, irrespective of serialization order.
  expected=set('0123456789')|({'.'} if k in (1,2) else set())
  if set(s)!=expected or len(set(s))!=n:return False
  order=sorted(range(n),key=lambda j:q[j,1])
  if [s[j] for j in order]!=(['.'] if k in (1,2) else [])+list('0123456789'):return False
  axes.append(float(np.median(q[:,0])));pos+=n
 return bool(np.all(np.diff(axes)>0))

def associate(a,b,partial):
 if a['kind']!=b['kind']:return None
 x=np.asarray(a['points'],dtype=float);y=np.asarray(b['points'],dtype=float)
 if not len(x) or not len(y):return None
 if a['kind']==1 and len(x)!=len(y):return None
 if a['kind']==2 and (len(x) not in (40,42) or len(y)!=42):return None
 if not partial and len(x)!=len(y):return None
 d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=2)
 lim=np.maximum(1.25,.65*y[None,:,2])
 # Maximize the number of admissible assignments before minimizing distance.
 ii,jj=linear_sum_assignment(np.where(d<=lim,d,1e6+d))
 good=d[ii,jj]<=lim[0,jj]
 n=int(good.sum())
 if a['kind']==1 or not partial:
  if n!=len(x) or n!=len(y):return None
 elif n<.90*len(x) or n<.90*len(y):return None
 return n,float(d[ii[good],jj[good]].mean()),float(d[ii[good],jj[good]].max())

def residual(g,tokens):
 a=np.asarray(g['points'],dtype=float)
 if not tokens:return 0.,1e9
 b=np.asarray([[t['x'],t['y'],t['radius']] for t in tokens],dtype=float)
 d=np.linalg.norm(a[:,None,:2]-b[None,:,:2],axis=2)
 limit=np.maximum(1.25,.65*a[:,2,None])
 ii,jj=linear_sum_assignment(np.where(d<=limit,d,1e6+d))
 ok=d[ii,jj]<=limit[ii,0]
 return float(ok.sum()/len(a)),float(d[ii[ok],jj[ok]].mean()) if ok.any() else 1e9

def representation(selected,p,partial):
 # No oracle, classifier labels, question counts or truth IDs are consulted here.
 # Keep exactly one representative per selected structure; require unique association.
 base=p['nativeGroups'];r4=p['r4Groups'];native=base+r4
 before=json.dumps(selected,sort_keys=True);orig=json.dumps(native,sort_keys=True)
 options=[];audit=[]
 for i,a in enumerate(selected):
  candidates=[]
  for j,b in enumerate(native):
   if not mapping_contract(b):continue
   m=associate(a,b,partial)
   if m is None:continue
   if A.locked(a,p['locks']) or A.locked(b,p['locks']):continue
   # A representation must not overlap any other selected structure.
   if any(C.conflict(b,o) for k,o in enumerate(selected) if k!=i):continue
   frames=b.get('frames',[]);frame=bool(b['kind']==2 and len(frames)==4 and all(frames) and j<len(base))
   support,err=residual(b,p['tokens'])
   candidates.append((j,b,m,(int(frame),support,-err,int(j<len(base)))))
  options.append(candidates)
 result=list(selected);used=set()
 for i,a in enumerate(selected):
  choices=options[i]
  if not choices:
   audit.append(dict(index=i,status='unchanged-no-eligible-representation'));continue
  # An alternative shared by two selected groups is ambiguous, not a resource to greedily assign.
  choices=[q for q in choices if sum(any(q[0]==z[0] for z in others) for others in options)==1]
  if not choices:
   audit.append(dict(index=i,status='unchanged-ambiguous-association'));continue
  choices.sort(key=lambda q:(q[3],q[2][0],-q[2][1],-q[0]),reverse=True)
  j,b,m,rank=choices[0]
  if j in used or any(C.conflict(b,o) for k,o in enumerate(result) if k!=i):
   audit.append(dict(index=i,status='unchanged-conflict'));continue
  # Multiple equally supported representations with materially different coordinates
  # or symbols must abstain. Equivalent duplicate sources may be tie-broken deterministically.
  ambiguous=False
  for other in choices[1:]:
   if other[3]!=rank:break
   z=associate(b,other[1],False)
   if z is None or z[2]>.35 or b.get('symbols')!=other[1].get('symbols'):
    ambiguous=True;break
  if ambiguous:
   audit.append(dict(index=i,status='unchanged-ambiguous-mapping'));continue
  used.add(j);result[i]=b
  audit.append(dict(index=i,status='native-associated',source='r1-r3' if j<len(base) else 'r4',sites=m[0],mean_distance=m[1],max_distance=m[2],support=rank[1],residual=-rank[2]))
 assert len(result)==len(selected)
 assert json.dumps(selected,sort_keys=True)==before and json.dumps(native,sort_keys=True)==orig
 for i,(a,b) in enumerate(zip(selected,result)):
  if a is not b:
   assert a['kind']==b['kind'] and not A.locked(a,p['locks']) and not A.locked(b,p['locks'])
   assert not any(C.conflict(b,o) for j,o in enumerate(result) if i!=j)
 return result,audit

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
 threshold={1:0.,2:.75};rows=[];vectors=[];affine={};plans=[]
 for k,m in models.items():
  w=m[-1].coef_[0]/m[0].scale_;b=float(m[-1].intercept_[0]-w@m[0].mean_)
  affine[k]=dict(w=w.tolist(),b=b)
 for d in data:
  p=d['page'];row=dict(family=p['family'],split=p['split'],expected=p['expected'])
  if d.get('failed'):row['pose_failed']=True;rows.append(row);print('R8F_PAGE '+json.dumps(row),flush=True);continue
  truth=d['truth'];base=p['nativeGroups'];r4=p['r4Groups'];frags={i for g in r4 for i in g.get('fragmentIds',[])};alt=[g for g in base if g['id'] not in frags]+r4
  start=time.perf_counter();v=C.predict(d,arm,models);score_ms=(time.perf_counter()-start)*1000
  start=time.perf_counter();ix,sol=C.optimal(d,C.weights(d,v,threshold,scale));solve_ms=(time.perf_counter()-start)*1000
  selected=[d['c'][i] for i in ix]
  row.update(truth=len(truth),pool_matches=len({z[1] for z in d['cache'].values() if z is not None}),arms={'r1_r3':A.score(base,truth),'r1_r4':A.score(alt,truth),'frozen':C.scores(d,ix)},feature_graph_ms=d['feature_graph_ms'],score_ms=score_ms,solve_ms=solve_ms,optimal=sol['optimal'])
  start=time.perf_counter()
  strict,strict_audit=representation(selected,p,False)
  partial,partial_audit=representation(selected,p,True)
  row['association_ms']=(time.perf_counter()-start)*1000
  row['arms']['associated_strict']=A.score(strict,truth)
  row['arms']['associated_partial']=A.score(partial,truth)
  row['association']={'strict':strict_audit,'partial':partial_audit}
  if p['split'] in ('test','regression','holdout','novel','transfer','qualification'):
   fields=('id','kind','points','bounds','symbols','slotIds','slotCounts','frames','origin')
   groups=[{k:g[k] for k in fields if k in g} for g in partial]
   plans.append(dict(family=p['family'],split=p['split'],matrix=p['matrix'],sourceFile=p['sourceFile'],sourceWidth=p['sourceWidth'],sourceHeight=p['sourceHeight'],groups=groups,locks=p['locks'],glyphObservations=p['glyphObservations']))
  row['association_counts']={k:dict(__import__('collections').Counter(z['status'] for z in a)) for k,a in row['association'].items()}
  if p['split']=='qualification':
   p0=dict(p,r4Groups=[]);c0,_=C.make_pool(p0,A.generate(p0),sys.argv[2]);edges,adj=C.graph(c0);cache={id(g):A.best_match(g,truth) for g in c0};d0=dict(c=c0,truth=truth,cache=cache,edges=edges,adj=adj)
   v0=C.predict(d0,arm,models);i0,s0=C.optimal(d0,C.weights(d0,v0,threshold,scale));sel0=[c0[i] for i in i0]
   row['arms']['without_r4']=C.scores(d0,i0);row['without_r4_pool_matches']=len({z[1] for z in cache.values() if z is not None})
   p0assoc,p0audit=representation(sel0,p0,True)
   row['arms']['associated_without_r4']=A.score(p0assoc,truth)
   row['association']['without_r4']=p0audit
   row['validation']={k:detail(g,p) for k,g in [('r1_r3',base),('r1_r4',alt),('frozen',selected),('without_r4',sel0),('associated_strict',strict),('associated_partial',partial),('associated_without_r4',p0assoc)]}
   row['locked_selected']=sum(A.locked(g,p['locks']) for g in selected)
   vectors.extend(dict(kind=g['kind'],x=C.features(g,arm),score=float(z)) for g,z in zip(d['c'],v))
  rows.append(row);print('R8F_PAGE '+json.dumps({k:v for k,v in row.items() if k not in ('validation','association')}),flush=True)
 summary={}
 for split in ('cal','cal2','test','regression','holdout','novel','transfer','qualification'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')];failed=[r for r in rows if r['split']==split and r.get('pose_failed')]
  s=dict(pages=len(q),pose_failures=len(failed),pose_failed_truth=sum(r['expected']['mc']+r['expected']['nr'] for r in failed),truth=sum(r['truth'] for r in q),pool_matches=sum(r['pool_matches'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in (q[0]['arms'] if q else [])})
  if split=='qualification' and q:
   s['validation']={}
   for k in q[0]['validation']:
    rec=[v for r in q for v in r['validation'][k]['records'] if v['status']=='matched']
    s['validation'][k]=dict(qualified=sum(r['validation'][k]['qualified'] for r in q),fully_qualified_pages=sum(r['validation'][k]['all_qualified'] for r in q),geometry_pass=sum(v['geometry_pass'] for v in rec),symbols_pass=sum(v['symbols']=='pass' for v in rec),symbols_unresolved=sum(v['symbols']=='unresolved' for v in rec),symbols_wrong=sum(v['symbols']=='wrong' for v in rec),frames_pass=sum(v['frame']=='pass' for v in rec),frames_unresolved=sum(v['frame']=='unresolved' for v in rec),frames_wrong=sum(v['frame']=='wrong' for v in rec),no_printed_frame=sum(v['frame']=='no-printed-frame' for v in rec),center_mean=float(np.mean([v['center_mean'] for v in rec])) if rec else None,radius_mae=float(np.mean([v['radius_mae'] for v in rec])) if rec else None)
  s['association_counts']={k:dict(__import__('collections').Counter(z['status'] for r in q for z in r['association'][k])) for k in ('strict','partial')}
  summary[split]=s;print('R8F_SUMMARY '+split+' '+json.dumps(s),flush=True)
 for split,expected in [('test',(25,1)),('regression',(35,5)),('holdout',(46,3)),('novel',(72,1)),('transfer',(63,2))]:
  s=summary[split]['arms']['frozen'];assert (s['matched'],s['false'])==expected,'Frozen R8d drift '+split
 json.dump(dict(rows=rows,summary=summary),open(sys.argv[3],'w'),indent=2)
 json.dump(dict(affine=affine,vectors=vectors),open(sys.argv[4],'w'))
 assert len(plans)==33
 json.dump(plans,open(sys.argv[5],'w'))
if __name__=='__main__':main()
