"""R8c: explicit native scoring, type-specific context, global review-only selection."""
import sys,json,time,math
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from collections import Counter
import numpy as np
from scipy.spatial import cKDTree
from scipy.optimize import milp,Bounds,LinearConstraint
from scipy.sparse import coo_matrix
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from sklearn.pipeline import make_pipeline
from PIL import Image
spec=spec_from_file_location('r8a',Path(__file__).parents[1]/'psde-r1-r5'/'r8-arbitration.py')
A=module_from_spec(spec);spec.loader.exec_module(A)

def pts(g):return np.asarray(g['points'],dtype=float).reshape(-1,3)
def equiv(a,b):
 x,y=pts(a),pts(b)
 return a['kind']==b['kind'] and len(x)==len(y) and len(x)>0 and A.match_points(x,y)==len(y)
def conflict(a,b):
 x,y=pts(a),pts(b)
 if not len(x) or not len(y):return False
 # Actual physical bubble-site conflicts, not bounding-box overlap alone.
 pad=max(2.7,.65*(x[:,2].max()+y[:,2].max()))
 if np.any(x[:,:2].max(0)+pad<y[:,:2].min(0)) or np.any(y[:,:2].max(0)+pad<x[:,:2].min(0)):return False
 d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=-1)
 return bool(np.any(d<np.maximum(2.7,.65*(x[:,None,2]+y[None,:,2]))))
def clusters(a,tol=2.5):
 out=[]
 for v in sorted(a):
  if not out or abs(v-np.mean(out[-1]))>tol:out.append([v])
  else:out[-1].append(v)
 return np.asarray([np.mean(x) for x in out])
def stat(a):
 a=np.asarray(a,dtype=float)
 return [float(a.mean()),float(a.std()),float(a.max())] if a.size else [0.,0.,0.]
def spacing(a,prior):
 a=np.asarray(a,dtype=float);diff=np.diff(a);diff=diff[(diff>4)&(diff<40)]
 return (float(np.median(diff)),float(np.median(np.abs(diff-np.median(diff))))) if len(diff) else (prior,0.)
def lines(im,scale,x0,x1,y0,y1):
 x0=max(0,int(x0*scale));x1=min(im.shape[1],int(np.ceil(x1*scale)));y0=max(0,int(y0*scale));y1=min(im.shape[0],int(np.ceil(y1*scale)))
 if x1-x0<5 or y1-y0<5:return [0.]*6
 a=im[y0:y1,x0:x1]
 b=a<min(190,float(np.percentile(a,85))-25)
 h=b.mean(1);v=b.mean(0)
 return [float(h.max()),float(v.max()),float((h>.55).mean()),float((v>.55).mean()),float((h>.8).mean()),float((v>.8).mean())]

def make_pool(p,legacy,raster_dir):
 # No early deletion: every native/R4 proposal gets its own score, including
 # partial or unsupported proposals. Legacy lattice candidates remain available.
 c=[dict(g,origin='native',native_index=i) for i,g in enumerate(p['nativeGroups'])]
 c.extend(dict(g,origin='r4',native_index=None) for g in p['r4Groups'])
 c.extend(dict(g,native_index=None) for g in legacy if g['origin']=='lattice')
 tokens=p['tokens'];xyz=np.asarray([[t['x'],t['y'],t['radius']] for t in tokens],dtype=float).reshape(-1,3)
 f=np.asarray([t['features'] for t in tokens],dtype=float).reshape(-1,7)
 tree=cKDTree(xyz[:,:2]) if len(xyz) else None
 obs=p['glyphObservations'];gxy=np.asarray([g[:2] for g in obs],dtype=float).reshape(-1,2)
 labels=np.asarray([str(g[4]) for g in obs]);conf=np.asarray([max(0,min(1,g[6]/.5)) for g in obs],dtype=float)
 gd=np.asarray([str(g[4]).isdigit() for g in obs],dtype=bool);gl=np.asarray([str(g[4]) in 'ABCDE' and len(str(g[4]))==1 for g in obs],dtype=bool)
 im=np.asarray(Image.open(Path(raster_dir)/p['rasterFile']).convert('L'));scale=p['rasterScale']
 audit=Counter()
 def match(a,tol):
  if tree is None or not len(a):return []
  d,j=tree.query(a[:,:2],distance_upper_bound=tol)
  used=set();out=[]
  for i in np.argsort(d):
   k=int(j[i])
   if k<len(xyz) and k not in used and .38<=xyz[k,2]/max(a[i,2],.1)<=1.9:
    used.add(k);out.append((int(i),k,float(d[i])))
  return out
 def glyph_at(x,y,rad,kind=None):
  if not len(obs):return 0.
  ok=np.hypot(gxy[:,0]-x,gxy[:,1]-y)<=rad
  if kind=='digit':ok&=gd
  if kind=='letter':ok&=gl
  return float(np.max(conf[ok],initial=0))
 def left_digit(x,y):
  if not len(obs):return 0.
  dx=x-gxy[:,0];dy=np.abs(gxy[:,1]-y)
  ok=(dx>=7)&(dx<=32)&(dy<=4.5)&gd
  return float(np.max(conf[ok],initial=0))
 def local_pitch(a,axis,prior):
  if tree is None:return prior,0.,0.
  v=np.zeros(2);v[axis]=1;w=1-axis;steps=[]
  for q in a:
   idx=np.asarray(tree.query_ball_point(q[:2],34),dtype=int)
   if not len(idx):continue
   delta=xyz[idx,:2]-q[:2]
   ok=(delta[:,axis]>=9)&(delta[:,axis]<=33)&(np.abs(delta[:,w])<=2.5)&(xyz[idx,2]>=.65*q[2])&(xyz[idx,2]<=1.55*q[2])
   if ok.any():steps.append(float(delta[ok,axis].min()))
  if len(steps)<2:return prior,0.,0.
  med=float(np.median(steps));return med,float(np.median(np.abs(np.array(steps)-med))),len(steps)/max(1,len(a))
 for g in c:
  a=pts(g);valid=len(a)>0 and np.isfinite(a).all() and np.all(a[:,2]>0)
  if not valid:raise ValueError('Malformed native/geometry group; cannot silently score invalid coordinates')
  n=len(a);xs=clusters(a[:,0]);ys=clusters(a[:,1]);px,pxerr=spacing(xs,17.25);py,pyerr=spacing(ys,18.)
  lpx,ex,cx=local_pitch(a,0,px);lpy,ey,cy=local_pitch(a,1,py)
  tol=max(1.8,min(3.0,.19*min(lpx,lpy)));links=match(a,tol)
  ids=np.asarray([v[1] for v in links],dtype=int)
  ring=xyz[ids] if len(ids) else np.empty((0,3));ff=f[ids] if len(ids) else np.empty((0,7))
  radius=float(np.median(a[:,2]));support=len(ids)/n
  row_sizes=[int(np.sum(np.abs(a[:,1]-y)<=2.5)) for y in ys]
  col_sizes=[int(np.sum(np.abs(a[:,0]-x)<=2.5)) for x in xs]
  shape=(g['kind']==1 and n in (4,5) and len(ys)==1) or (g['kind']==2 and n in (40,42) and len(xs)==4 and len(ys) in (10,11))
  geom=[n/42,len(xs)/5,len(ys)/11,float(shape),support,float(np.ptp(a[:,0])/100),float(np.ptp(a[:,1])/150),radius/6,float(np.std(a[:,2])/max(radius,.1)),px/24,py/24,pxerr/px,pyerr/py,lpx/24,lpy/24,ex/lpx,ey/lpy,cx,cy]
  geom+=stat(row_sizes)+stat(col_sizes)+stat([v[2]/max(radius,.1) for v in links])+stat(ff[:,3])+stat(ff[:,4])+stat(ff[:,6])
  # Independent x/y pitch, with 3 and 6 steps plus one-gap and exterior evidence.
  for ux,uy in [(lpx,0),(-lpx,0),(0,lpy),(0,-lpy)]:
   for horizon in (3,6):
    if len(ids):
     target=ring[:,:2,None]+np.array([ux,uy])[None,:,None]*np.arange(1,horizon+1)[None,None,:]
     dd,j=tree.query(target.transpose(0,2,1).reshape(-1,2),distance_upper_bound=tol);j=j.reshape(len(ids),horizon)
     q=np.minimum(j,len(xyz)-1);hit=(j<len(xyz))&(q!=ids[:,None])&(xyz[q,2]>=.65*ring[:,2,None])&(xyz[q,2]<=1.55*ring[:,2,None])
     for k in range(1,horizon):hit[:,k]&=~np.any((q[:,k,None]==q[:,:k])&hit[:,:k],axis=1)
     run=np.cumprod(hit.astype(int),axis=1).sum(1);gap=np.sum(hit&(np.cumsum(~hit,axis=1)<=1),axis=1)
     geom.extend([float(run.mean()/horizon),float(run.max()/horizon),float(gap.mean()/horizon),float(hit.mean()),float((hit&~np.isin(q,ids)).mean())])
    else:geom.extend([0.]*5)
  # Context is measured evidence; no expected symbol or question number supplied.
  x0,x1=a[:,0].min(),a[:,0].max();y0,y1=a[:,1].min(),a[:,1].max()
  inside_d=[glyph_at(x,y,max(2.2,.8*r),'digit') for x,y,r in a]
  inside_l=[glyph_at(x,y,max(2.2,.8*r),'letter') for x,y,r in a]
  left=[left_digit(float(x0),float(y)) for y in ys]
  top=[]
  for j,x in enumerate(xs):
   ok=(np.abs(gxy[:,0]-x)<=4)&(y0-gxy[:,1]>=8)&(y0-gxy[:,1]<=35)&gl if len(obs) else np.zeros(0,dtype=bool)
   top.append(float(np.max(conf[ok],initial=0)))
  # Neighbor rows can have independent pitch; corroborate left numbering.
  peer_support=[];peer_left=[]
  for delta in (-2*lpy,-lpy,lpy,2*lpy):
   pred=np.column_stack([xs,np.full(len(xs),y0+delta),np.full(len(xs),radius)])
   peer_support.append(len(match(pred,tol))/max(1,len(xs)));peer_left.append(left_digit(float(x0),float(y0+delta)))
  ctx=stat(inside_d)+stat(inside_l)+stat(left)+stat(top)+stat(peer_support)+stat(peer_left)
  ctx+=lines(im,scale,x0-lpx*.55,x1+lpx*.55,y0-64,y0-5)
  ctx+=lines(im,scale,x0-lpx*.55,x1+lpx*.55,y0-32,y0-5)
  ctx+=lines(im,scale,x0-34,x0-5,y0-5,y1+5)
  g.update(geom=geom,context=ctx,eligible=bool(shape),support=support,geometry=float(support),ids=ids.tolist())
  if g['origin']=='native':
   audit['native_total']+=1
   if not any(equiv(g,o) for o in legacy):
    audit['legacy_unscored']+=1
    if n<4:audit['short_lt4']+=1
    elif len(links)<3:audit['low_support_lt3_new_match']+=1
    else:audit['other_dedup_or_geometry']+=1
  assert np.isfinite(geom+ctx).all()
 assert len(c)>=len(p['nativeGroups'])
 assert [g['native_index'] for g in c[:len(p['nativeGroups'])]]==list(range(len(p['nativeGroups'])))
 if c:assert len({len(g['geom']) for g in c})==1 and len({len(g['context']) for g in c})==1
 return c,dict(audit)

def graph(c):
 edges=[];adj=[set() for _ in c]
 for i,g in enumerate(c):
  for j in range(i):
   if conflict(g,c[j]):edges.append((j,i));adj[j].add(i);adj[i].add(j)
 return edges,adj
def greedy(d,weights,caps=None):
 c=d['c'];selected=[];used=set();counts=Counter()
 for i in sorted(range(len(c)),key=lambda i:(-weights[i],i)):
  if weights[i]<=0:break
  k=c[i]['kind']
  if caps is not None and counts[k]>=caps[k]:continue
  if d['adj'][i]&used:continue
  selected.append(i);used.add(i);counts[k]+=1
 return selected
def optimal(d,weights,caps=None):
 c=d['c'];active=[i for i in range(len(c)) if weights[i]>0]
 if not active:return [],dict(optimal=True,active=0,objective=0.)
 idx={v:j for j,v in enumerate(active)};rows=[];cols=[];vals=[];ub=[]
 def add(js,limit):
  r=len(ub);ub.append(limit)
  for j in js:rows.append(r);cols.append(idx[j]);vals.append(1.)
 for a,b in d['edges']:
  if a in idx and b in idx:add([a,b],1.)
 if caps is not None:
  for k in (1,2):add([i for i in active if c[i]['kind']==k],caps[k])
 constraints=LinearConstraint(coo_matrix((vals,(rows,cols)),shape=(len(ub),len(active))).tocsr(),np.full(len(ub),-np.inf),np.asarray(ub)) if ub else None
 result=milp(-np.asarray(weights)[active],integrality=np.ones(len(active)),bounds=Bounds(0,1),constraints=constraints,options={'time_limit':3.,'mip_rel_gap':0.})
 ok=result.status==0 and result.x is not None
 selected=[i for i,v in zip(active,result.x) if v>.5] if ok else greedy(d,weights,caps)
 assert not any(j in d['adj'][i] for i in selected for j in selected if i!=j)
 if caps is not None:assert all(sum(c[i]['kind']==k for i in selected)<=caps[k] for k in (1,2))
 return selected,dict(optimal=bool(ok),active=len(active),objective=float(sum(weights[i] for i in selected)),solver_status=int(result.status))
def scores(d,idx):return A.score([d['c'][i] for i in idx],d['truth'],d['cache'])
def features(g,arm):return ([float(g['kind']==2)]+g['geom']+g['context']) if arm=='joint_context' else g['geom']+(g['context'] if arm=='separate_context' else [])
def fit(X,y):
 assert len(set(y))==2,'Training requires both positive and negative examples'
 return make_pipeline(StandardScaler(),LinearSVC(C=.2,class_weight='balanced',random_state=81,max_iter=6000)).fit(np.asarray(X),np.asarray(y))
def predict(d,arm,models):
 if not d['c']:return np.zeros(0)
 c=d['c'];out=np.empty(len(c))
 for k in (1,2):
  ix=[i for i,g in enumerate(c) if g['kind']==k]
  if ix:out[ix]=models[0 if arm=='joint_context' else k].decision_function(np.asarray([features(c[i],arm) for i in ix]))
 return out
def weights(d,v,threshold,scale,only=None):
 return np.asarray([(float(z-threshold[g['kind']])/scale[g['kind']]+.05 if g['eligible'] and (only is None or g['kind']==only) and threshold[g['kind']] is not None and z>=threshold[g['kind']] else 0.) for g,z in zip(d['c'],v)])
def challenge(d,v,cuts):
 return {i for i,g in enumerate(d['c'][:len(d['page']['nativeGroups'])]) if cuts[g['kind']] is not None and v[i]<cuts[g['kind']] and not A.locked(g,d['page']['locks'])}
def review(d,selected,flags):
 base=d['page']['nativeGroups'];locks=d['page']['locks']
 # An explicit hypothetical review alternative only, with flags visible.
 # Never replace the original list; never omit any locked original.
 retained=[b for i,b in enumerate(base) if i not in flags];adds=[];blocked=0
 assert all(not A.locked(base[i],locks) for i in flags)
 for i in selected:
  g=d['c'][i]
  if any(equiv(g,b) for b in retained+adds):continue
  if A.locked(g,locks) or any(conflict(g,b) for b in retained+adds):blocked+=1;continue
  adds.append(g)
 alt=retained+adds
 return alt,dict(flagged=len(flags),flagged_true=int(sum(A.best_match(base[i],d['truth']) is not None for i in flags)),added=len(adds),blocked=blocked,flagged_indices=sorted(flags))

def main():
 pages=json.load(open(sys.argv[1]));assert len(pages)==40
 data=[]
 for p in pages:
  if p.get('status')=='pose-failed':
   data.append(dict(page=p,failed=True));continue
  start=time.perf_counter();truth=A.truth_groups(p);legacy=A.generate(p)
  c,audit=make_pool(p,legacy,sys.argv[2]);feature_ms=(time.perf_counter()-start)*1000
  start=time.perf_counter();edges,adj=graph(c);graph_ms=(time.perf_counter()-start)*1000
  cache={id(g):A.best_match(g,truth) for g in c}
  lc={id(g):A.best_match(g,truth) for g in legacy}
  d=dict(page=p,truth=truth,legacy=legacy,lc=lc,c=c,cache=cache,y=[int(cache[id(g)] is not None) for g in c],edges=edges,adj=adj,audit=audit,feature_ms=feature_ms,graph_ms=graph_ms);data.append(d)
  print('R8C_POOL '+json.dumps(dict(family=p['family'],split=p['split'],truth=len(truth),candidates=len(c),pool_matches=len({z[1] for z in cache.values() if z is not None}),legacy_matches=len({z[1] for z in lc.values() if z is not None}),audit=audit,feature_ms=feature_ms,graph_ms=graph_ms)),flush=True)
 train=[d for d in data if not d.get('failed') and d['page']['split'] in ('train','train2')]
 cal=[d for d in data if not d.get('failed') and d['page']['split'] in ('cal','cal2')]
 oldtrain=[d for d in train if d['page']['split']=='train'];oldcal=[d for d in cal if d['page']['split']=='cal']
 assert len(oldtrain)==6 and len(oldcal)==3
 # Frozen six-step control (old pool, old training, old calibration).
 oldf=lambda g:g['basic']+g['directional']
 oldm=fit([oldf(g) for d in oldtrain for g in d['legacy']],[int(d['lc'][id(g)] is not None) for d in oldtrain for g in d['legacy']])
 oldv=lambda d:oldm.decision_function(np.asarray([oldf(g) for g in d['legacy']])) if d['legacy'] else np.array([])
 ov=[oldv(d) for d in oldcal];best=[]
 for t in np.unique(np.quantile(np.concatenate(ov),np.linspace(0,1,101))):
  stats=[A.score(A.select(d['legacy'],v,float(t)),d['truth'],d['lc']) for d,v in zip(oldcal,ov)]
  if sum(s['false'] for s in stats)==0 and sum(s['mc'] for s in stats)>=3 and sum(s['nr'] for s in stats)>=3:best.append((sum(s['matched'] for s in stats),float(t)))
 oldt=max(best,key=lambda z:(z[0],-z[1]))[1]
 assert abs(oldt-.5894104644667607)<1e-6,'R8a comparator drift'
 arms=('joint_context','separate_geom','separate_context')
 models={};thresholds={};scales={};cuts={};calrecords={}
 for arm in arms:
  models[arm]={}
  for k in ((0,) if arm=='joint_context' else (1,2)):
   samples=[(features(g,arm),y) for d in train for g,y in zip(d['c'],d['y']) if k==0 or g['kind']==k]
   models[arm][k]=fit([x for x,y in samples],[y for x,y in samples])
  vals=[predict(d,arm,models[arm]) for d in cal];ts={};ss={};cc={};records={}
  for k in (1,2):
   values=np.asarray([v[i] for d,v in zip(cal,vals) for i,g in enumerate(d['c']) if g['kind']==k and g['eligible']])
   ss[k]=max(.1,float(np.quantile(values,.75)-np.quantile(values,.25))) if len(values) else 1.
   feasible=[]
   for t in np.unique(np.quantile(values,np.linspace(0,1,101))) if len(values) else []:
    thresh={1:None,2:None};thresh[k]=float(t);sc={1:1.,2:1.}
    results=[scores(d,greedy(d,weights(d,v,thresh,sc,only=k))) for d,v in zip(cal,vals)]
    if sum(s['false'] for s in results)==0 and sum(s['matched'] for s in results)>=3:feasible.append((sum(s['matched'] for s in results),float(t)))
   best=max(feasible,key=lambda z:(z[0],-z[1])) if feasible else None;ts[k]=best[1] if best else None
   possible=sorted({float(np.nextafter(v[i],np.inf)) for d,v in zip(cal,vals) for i,g in enumerate(d['c'][:len(d['page']['nativeGroups'])]) if g['kind']==k and v[i]<min(0.,ts[k]) if ts[k] is not None}) if ts[k] is not None else []
   flag_choices=[]
   for cut in possible:
    cutoff={1:None,2:None};cutoff[k]=cut
    good=bad=0
    for d,v in zip(cal,vals):
     for i in challenge(d,v,cutoff):
      if d['cache'][id(d['c'][i])] is not None:good+=1
      else:bad+=1
    if good==0 and bad>0:flag_choices.append((bad,cut))
   b=max(flag_choices,key=lambda z:(z[0],-z[1])) if flag_choices else None;cc[k]=b[1] if b else None
   records[str(k)]=dict(threshold=ts[k],cal_matches=best[0] if best else 0,scale=ss[k],challenge_cutoff=cc[k],cal_false_flags=b[0] if b else 0)
  thresholds[arm]=ts;scales[arm]=ss;cuts[arm]=cc;calrecords[arm]=dict(type=records,parameters=sum(int(m[-1].coef_.size+m[-1].intercept_.size) for m in models[arm].values()))
  print('R8C_CAL '+json.dumps(dict(arm=arm,**calrecords[arm])),flush=True)
 rows=[]
 for d in data:
  p=d['page'];row=dict(family=p['family'],split=p['split'],expected=p['expected'])
  if d.get('failed'):row['pose_failed']=True;rows.append(row);print('R8C_PAGE '+json.dumps(row),flush=True);continue
  c=d['c'];base=p['nativeGroups'];r4=p['r4Groups'];truth=d['truth'];fragments={i for g in r4 for i in g.get('fragmentIds',[])}
  snap=json.dumps([base,p['locks']])
  row.update(truth=len(truth),pool_matches=len({z[1] for z in d['cache'].values() if z is not None}),audit=d['audit'],feature_ms=d['feature_ms'],graph_ms=d['graph_ms'],native_ms=p['r123ms'],raw_ms=p['rawMs'],arms={},review={},solver={})
  a=row['arms'];a['r123']=A.score(base,truth);a['r123_r4']=A.score([g for g in base if g['id'] not in fragments]+r4,truth)
  a['six_frozen']=A.score(A.select(d['legacy'],oldv(d),oldt),truth,d['lc'])
  for arm in arms:
   start=time.perf_counter();v=predict(d,arm,models[arm]);forward=(time.perf_counter()-start)*1000
   w=weights(d,v,thresholds[arm],scales[arm]);raw=weights(d,v,{1:0.,2:0.},scales[arm])
   a[arm+'_greedy']=scores(d,greedy(d,w));ix,sol=optimal(d,w);a[arm+'_global']=scores(d,ix);row['solver'][arm]=sol
   ix0,rawsol=optimal(d,raw);a[arm+'_raw_global']=scores(d,ix0);row['solver'][arm+'_raw']=rawsol
   flag=challenge(d,v,cuts[arm]);alt,detail=review(d,ix,flag);a[arm+'_review']=A.score(alt,truth);row['review'][arm]=dict(forward_ms=forward,**detail)
   if arm=='separate_context':
    e=p['expected'];cases={'correct':{1:e['mc'],2:e['nr']},'under':{1:max(0,e['mc']-2),2:max(0,e['nr']-1)},'over':{1:e['mc']+2,2:e['nr']+1},'zero':{1:0,2:0}}
    for name,cap in cases.items():
     q,s=optimal(d,w,cap);a[arm+'_cap_'+name]=scores(d,q);row['solver'][name]=s
  assert json.dumps([base,p['locks']])==snap,'Original mapping or lock modified'
  rows.append(row);print('R8C_PAGE '+json.dumps(row),flush=True)
 summary={}
 for split in ('cal','cal2','test','regression','holdout','novel'):
  q=[r for r in rows if r['split']==split and not r.get('pose_failed')];failed=[r for r in rows if r['split']==split and r.get('pose_failed')]
  summary[split]=dict(pages=len(q),pose_failures=len(failed),pose_failed_truth=sum(r['expected']['mc']+r['expected']['nr'] for r in failed),truth=sum(r['truth'] for r in q),pool_matches=sum(r['pool_matches'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('groups','matched','false','missed','exact_geometry','mc','nr')} for k in (q[0]['arms'] if q else [])},audit={k:sum(r['audit'].get(k,0) for r in q) for k in ('native_total','legacy_unscored','short_lt4','low_support_lt3_new_match','other_dedup_or_geometry')},review={arm:{z:sum(r['review'][arm][z] for r in q) for z in ('flagged','flagged_true','added','blocked')} for arm in arms},solver_nonoptimal=sum(not s['optimal'] for r in q for s in r['solver'].values()))
  print('R8C_SUMMARY '+split+' '+json.dumps(summary[split]),flush=True)
 assert summary['test']['arms']['six_frozen']['matched']==23 and summary['test']['arms']['six_frozen']['false']==1,'R8a control drift'
 assert summary['holdout']['arms']['six_frozen']['matched']==26 and summary['holdout']['arms']['six_frozen']['false']==13,'R8b control drift'
 json.dump(dict(calibration=calrecords,rows=rows,summary=summary),open(sys.argv[3],'w'),indent=2)
if __name__=='__main__':main()
