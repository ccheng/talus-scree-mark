"""R8 engineering correction: remove numerically degenerate training features.
No evaluation-page labels enter fitting, mask selection, calibration or model export.
Keep the historical asset and its MC coefficients intact.
"""
import json,sys,hashlib
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from collections import Counter
import numpy as np
root,folder,dest=map(Path,sys.argv[1:4]);dest.mkdir(parents=True,exist_ok=True)
def read(p):return json.loads(Path(p).read_text())
def find(n):
 p=list(folder.rglob(n));assert len(p)==1,(n,p);return p[0]
def dump(name,v):(dest/name).write_text(json.dumps(v,separators=(',',':'),allow_nan=False)+'\n')
spec=spec_from_file_location('plan',root/'research/psde-r8g/plan.py');P=module_from_spec(spec);spec.loader.exec_module(P);C=P.C;A=C.A
pages=read(find('r8g-tokens.json'));frozen=read(Path(__file__).resolve().parents[2]/'app/assets/r8/group.json')
assert frozen['affine']==read(find('r8g-vectors.json'))['affine']
def data(p):
 c,_=C.make_pool(p,A.generate(p),find(p['rasterFile']).parent);edges,adj=C.graph(c);truth=A.truth_groups(p)
 return dict(page=p,c=c,edges=edges,adj=adj,truth=truth,cache={id(g):A.best_match(g,truth) for g in c})
def predict(d,m):return np.array([float(np.dot(C.features(g,'separate_context'),m['affine'][str(g['kind'])]['w'])+m['affine'][str(g['kind'])]['b']) for g in d['c']])
def selection(d,m):
 w=C.weights(d,predict(d,m),{int(k):v for k,v in m['threshold'].items()},{int(k):v for k,v in m['scale'].items()})
 ix,s=C.optimal(d,w);assert s['optimal'],d['page']['family']
 raw=[d['c'][i] for i in ix];groups,audit=P.representation(raw,d['page'],True)
 return raw,groups,ix,w
def keyscore(d,m):
 raw,groups,ix,w=selection(d,m)
 return A.score(groups,d['truth'])
# All choices below use only frozen training/calibration partitions.
train=[data(p) for p in pages if p.get('status')!='pose-failed' and p['split'] in ('train','train2')]
cal=[data(p) for p in pages if p.get('status')!='pose-failed' and p['split'] in ('cal','cal2')]
assert len(train)==14 and len(cal)==7
samples=[(C.features(g,'separate_context'),int(d['cache'][id(g)] is not None)) for d in train for g in d['c'] if g['kind']==2]
x=np.array([a for a,y in samples]);y=np.array([y for a,y in samples])
# At 1e-12 relative to max(1,feature magnitude), a feature has no
# physically meaningful training variation. Do not learn weights from roundoff.
spread=np.ptp(x,axis=0);limit=1e-12*np.maximum(1,np.max(np.abs(x),axis=0));keep=spread>limit
removed=np.flatnonzero(~keep);assert {8,12}.issubset(set(removed))
m=C.fit(x[:,keep],y);w=np.zeros(x.shape[1]);w[keep]=m[-1].coef_[0]/m[0].scale_;b=float(m[-1].intercept_[0]-w[keep]@m[0].mean_)
assert np.isfinite(w).all() and np.max(np.abs(w))<1e6
model=dict(version=2,source=frozen['source'],run=frozen['run'],protocol='r8-numerical-conditioning-v1',affine={'1':frozen['affine']['1'],'2':dict(w=w.tolist(),b=b)},threshold=dict(frozen['threshold']),scale=dict(frozen['scale']),removedNRFeatures=removed.tolist(),trainingFamilies=[d['page']['family'] for d in train],calibrationFamilies=[d['page']['family'] for d in cal],frozenAssetSha256=hashlib.sha256((Path(__file__).resolve().parents[2]/'app/assets/r8/group.json').read_bytes()).hexdigest())
values=[float(z) for d in cal for g,z in zip(d['c'],predict(d,model)) if g['kind']==2 and g['eligible']]
model['scale']['2']=max(.1,float(np.quantile(values,.75)-np.quantile(values,.25)))
# Frozen MC cut stays 0. Search the original R8d NR calibration grid only.
# Maximize calibrated keyed matches subject to zero calibration false, then
# prefer the larger cut. Never consult held-out evaluation outcomes here.
grid=[]
for t in (-.75,-.5,-.25,0,.25,.5,.75,1):
 model['threshold']['2']=t
 results=[keyscore(d,model) for d in cal]
 grid.append(dict(cut=t,matched=sum(s['matched'] for s in results),false=sum(s['false'] for s in results),missed=sum(s['missed'] for s in results)))
feasible=[r for r in grid if r['false']==0]
assert feasible,('No zero-false calibration operating point',grid)
best=max(feasible,key=lambda r:(r['matched'],r['cut']));model['threshold']['2']=best['cut']
model['calibrationGrid']=grid
# Freeze before constructing any evaluation data.
dump('group-stable.json',model)
print('R8_STABLE_MODEL '+json.dumps(dict(removed=removed.tolist(),spread={int(i):float(spread[i]) for i in removed},maxCoefficient=float(np.max(np.abs(w))),scale=model['scale']['2'],cut=model['threshold']['2'],calibration=grid,trainingCount=len(x))),flush=True)
plans=[];rows=[];vectors=[]
archive={p['family']:p for p in read(find('r8g-plan.json'))}
for p in pages:
 if p['family'] not in archive:continue
 d=data(p);raw,groups,ix,weights=selection(d,model)
 old=archive[p['family']]['groups'];before=A.score(old,d['truth']);after=A.score(groups,d['truth'])
 old_detail=P.detail(old,p);new_detail=P.detail(groups,p)
 rows.append(dict(family=p['family'],split=p['split'],before=before,after=after,beforeQualified=old_detail['qualified'],afterQualified=new_detail['qualified']))
 fields=('id','kind','points','bounds','symbols','slotIds','slotCounts','frames','origin')
 compact=lambda g:{k:g[k] for k in fields if k in g}
 plans.append(dict(family=p['family'],groups=[compact(g) for g in groups]))
 vectors.append(dict(family=p['family'],candidates=[dict(kind=g['kind'],points=g['points'],x=C.features(g,'separate_context'),weight=float(weights[i])) for i,g in enumerate(d['c'])],indices=ix))
 if before!=after:print('R8_STABLE_PAGE '+json.dumps(rows[-1]),flush=True)
def totals(which):return {k:sum(r[which][k] for r in rows) for k in ('groups','matched','false','missed','exact_geometry','mc','nr')}
result=dict(model=model,rows=rows,before=totals('before'),after=totals('after'))
dump('stable-plans.json',plans);dump('stable-vectors.json',vectors);dump('stable-evaluation.json',result)
print('R8_STABLE_EVALUATION '+json.dumps(dict(photos=len(rows),before=result['before'],after=result['after'],beforeQualified=sum(r['beforeQualified'] for r in rows),afterQualified=sum(r['afterQualified'] for r in rows))),flush=True)
