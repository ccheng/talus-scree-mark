"""Fit same train/cal R5 reproduction variant and compare group evidence arms."""
import sys,json,hashlib,time,math
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np,cv2
from scipy.spatial import cKDTree
from sklearn.svm import LinearSVC
root=Path(__file__).parents[2]
def read(p):return json.load(open(p))
def importfile(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
R=importfile('r5',root/'research/psde-r1-r5/r5_common.py')
# R5 train/cal only, original generator and calibration rule.
old=read(root/'research/psde-r1-r5/r5_common_results.json')
train,cal=R.dataset('train'),R.dataset('cal')
fingerprints={k:R.fingerprint(d) for k,d in [('train',train),('cal',cal)]}
fonts={f:hashlib.sha256(Path(R.fontpath(f)).read_bytes()).hexdigest() for k in ('train','cal') for f in R.FONTS[k]}
exact=all(fingerprints[k]==old['splits'][k]['sha256'] for k in fingerprints) and all(fonts[f]==old['font_files'][f] for f in fonts)
model=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(R.features(train['x'][train['valid']]),train['y'][train['valid']])
def predict(images):
 scores=model.decision_function(R.features(np.asarray(images)));order=np.argsort(scores,axis=1)
 return order[:,-1],scores[np.arange(len(scores)),order[:,-1]]-scores[np.arange(len(scores)),order[:,-2]]
p,m=predict(cal['x']);v=cal['valid'];grid=np.unique(np.quantile(m[v],np.linspace(0,1,201)));feasible=[]
for t in grid:
 k=v&(m>=t)
 if all((k&(cal['family']==f)).sum()>=30 and np.mean(p[k&(cal['family']==f)]==cal['y'][k&(cal['family']==f)])>=.99 for f in R.FONTS['cal']):feasible.append(t)
threshold=float(min(feasible)) if feasible else None
meta=dict(fingerprints=fingerprints,font_files=fonts,exact_corpus=exact,threshold=threshold,archived_threshold=old['threshold'],calibration=R.metrics(cal,p,m,threshold if threshold is not None else np.inf))
print('R8J_R5 '+json.dumps(meta),flush=True)

P=importfile('plan',root/'research/psde-r8g/plan.py');C=P.C;A=C.A
pages=read(sys.argv[1]);raster=Path(sys.argv[2]);out=Path(sys.argv[3]);out.mkdir(exist_ok=True)
assert len(pages)==62
# Reproduce the frozen calibration procedure, not bitwise floating-point
# solver outputs across hosted CPU/BLAS environments. Both corpus hashes,
# all font hashes and all calibration outcome counts must match R8i.
reference=read(root/'research/psde-r8i/R8I-RESULTS.json')['r5']
assert fingerprints==reference['fingerprints'],'R8i corpus drift'
assert fonts==reference['font_files'],'R8i font drift'
assert meta['calibration']==reference['calibration'],'R8i calibration outcome drift'
assert threshold is not None and abs(threshold-reference['threshold'])<=1e-4,'R8i numerical threshold drift exceeds tolerance'
print('R8K_R5_REPRODUCTION '+json.dumps(dict(reference=reference['threshold'],actual=threshold,absolute_difference=abs(threshold-reference['threshold']),tolerance=1e-4,identical_calibration_counts=True)),flush=True)
arms=('control',)
def whole_features(g,tokens,pred,margin,threshold):
 a=C.pts(g);xyz=np.asarray([[t['x'],t['y'],t['radius']] for t in tokens],float).reshape(-1,3)
 if not len(xyz):return [0.]*19
 d=np.linalg.norm(a[:,None,:2]-xyz[None,:,:2],axis=-1)
 # Distinct ring correspondences, no oracle or token truth labels.
 pairs=np.argwhere(d<=np.maximum(1.25,.65*xyz[None,:,2]));used=set();seen=set();links={}
 for i,j in sorted(pairs.tolist(),key=lambda p:d[p[0],p[1]]):
  if i in seen or j in used or not .60<=xyz[j,2]/a[i,2]<=1.45:continue
  seen.add(i);used.add(j);links[i]=j
 n=len(a);labels=[R.LABELS[int(pred[links[i]])] if i in links else '?' for i in range(n)]
 ms=np.array([float(margin[links[i]]) if i in links else 0. for i in range(n)])
 accepted=[l if m>=threshold else '?' for l,m in zip(labels,ms)]
 expected=['?']*n
 if g['kind']==1:
  for k,i in enumerate(np.argsort(a[:,0])):expected[i]='ABCDE'[k] if k<5 else '?'
 else:
  # Group lattice order only, no copied native symbols or fixture labels.
  xs=C.clusters(a[:,0]);ys=C.clusters(a[:,1])
  if len(xs)==4 and len(ys) in (10,11):
   for i,q in enumerate(a):
    k=int(np.argmin(np.abs(ys-q[1])));k-=int(len(ys)==11);expected[i]=str(k) if k>=0 else '.'
 def frac(lab,chars):return sum(c in chars for c in lab)/n
 agree=lambda l:sum(e==c and e!='?' for c,e in zip(l,expected))/n
 conflict=lambda l:sum(c not in ('?','_') and e not in ('?','.') and c!=e for c,e in zip(l,expected))/n
 v=[len(links)/n,frac(labels,'0123456789'),frac(labels,'ABCDE'),frac(labels,'_'),frac(labels,'FGHIJKLMNOPQRSTUVWXYZ'),frac(accepted,'0123456789'),frac(accepted,'ABCDE'),frac(accepted,'_'),frac(accepted,'FGHIJKLMNOPQRSTUVWXYZ'),frac(accepted,'?'),agree(labels),agree(accepted),conflict(labels),conflict(accepted),float(ms.mean()),float(ms.std()),float(ms.max()),float(np.mean(ms>=threshold)),float(np.mean(ms>=2*threshold))]
 assert len(v)==19 and np.isfinite(v).all();return v
def features(g,arm):
 if arm=='control':return C.features(g,'separate_context')
 # g.geom[31:34] contains segmented glyph derived digit stats; remove in replacement.
 geo=g['geom'][:31]+g['geom'][34:]
 if arm=='replacement':return geo+g['whole']
 if arm=='hybrid':return g['geom']+g['context'][:6]+g['whole']
 return g['geom']+g['context']+g['whole']
def predict_group(d,arm,models):
 c=d['c'];out=np.zeros(len(c))
 for k in (1,2):
  ix=[i for i,g in enumerate(c) if g['kind']==k]
  if ix:out[ix]=models[k].decision_function(np.asarray([features(c[i],arm) for i in ix]))
 return out
data=[];ring_pages={};fresh_site=[]
for p in pages:
 if p.get('status')=='pose-failed':data.append(dict(page=p,failed=True));continue
 truth=A.truth_groups(p);start=time.perf_counter();legacy=A.generate(p);c,_=C.make_pool(p,legacy,raster);edges,adj=C.graph(c);cache={id(g):A.best_match(g,truth) for g in c}
 patches=np.fromfile(raster/p['patchFile'],dtype=np.uint8).reshape(-1,32,32);assert len(patches)==len(p['tokens'])
 pred,margin=predict(patches) if len(patches) else (np.array([],int),np.array([]))
 obs=[dict(x=t['x'],y=t['y'],radius=t['radius'],raw=R.LABELS[int(k)],label=R.LABELS[int(k)] if m>=threshold else None,margin=float(m)) for t,k,m in zip(p['tokens'],pred,margin)]
 ring_pages[p['family']]=obs
 for g in c:g['whole']=whole_features(g,p['tokens'],pred,margin,threshold)
 data.append(dict(page=p,truth=truth,c=c,cache=cache,y=[int(cache[id(g)] is not None) for g in c],edges=edges,adj=adj))
 print('R8J_POOL '+json.dumps(dict(family=p['family'],candidates=len(c),rings=len(obs),ms=(time.perf_counter()-start)*1000)),flush=True)
train=[d for d in data if not d.get('failed') and d['page']['split'] in ('train','train2')]
cal=[d for d in data if not d.get('failed') and d['page']['split'] in ('cal','cal2')]
assert len(train)==14 and len(cal)==7
plans={k:[] for k in arms};calibration={};rows=[]
for arm in arms:
 models={}
 for k in (1,2):
  s=[(features(g,arm),y) for d in train for g,y in zip(d['c'],d['y']) if g['kind']==k]
  models[k]=C.fit([x for x,y in s],[y for x,y in s])
 vals=[predict_group(d,arm,models) for d in cal];scale={}
 for k in (1,2):
  v=[z for d,v in zip(cal,vals) for g,z in zip(d['c'],v) if g['kind']==k and g['eligible']]
  scale[k]=max(.1,float(np.quantile(v,.75)-np.quantile(v,.25)))
 grid=[]
 if arm=='control':
  assert abs(scale[1]-1.0557313058700886)<1e-6 and abs(scale[2]-.2810102805846737)<1e-6
  cuts={1:0.,2:.75}
 else:
  for m in (-.5,0,.25,.5,.75,1,1.25,1.5):
   for n in (-.75,-.5,-.25,0,.25,.5,.75,1):
    t={1:m,2:n};s=[C.scores(d,C.optimal(d,C.weights(d,v,t,scale))[0]) for d,v in zip(cal,vals)]
    grid.append((sum(x['matched'] for x in s),sum(x['false'] for x in s),m,n))
  q=[x for x in grid if x[1]==0]
  best=max(q,key=lambda x:(x[0],-x[1],x[2]+x[3])) if q else None
  cuts={1:best[2],2:best[3]} if best else {1:None,2:None}
 cs=[C.scores(d,C.optimal(d,C.weights(d,v,cuts,scale))[0]) for d,v in zip(cal,vals)]
 calibration[arm]=dict(cuts=cuts,scale=scale,feasible=all(v is not None for v in cuts.values()),matched=sum(x['matched'] for x in cs),false=sum(x['false'] for x in cs),parameters=sum(int(m[-1].coef_.size+m[-1].intercept_.size) for m in models.values()),grid=grid)
 print('R8J_CAL '+json.dumps(dict(arm=arm,**{k:v for k,v in calibration[arm].items() if k!='grid'})),flush=True)
 for d in data:
  p=d['page']
  if p['split'] in ('train','train2','cal','cal2') or d.get('failed'):continue
  v=predict_group(d,arm,models);ix,sol=C.optimal(d,C.weights(d,v,cuts,scale));sel=[d['c'][i] for i in ix]
  partial,audit=P.representation(sel,p,True)
  fields=('id','kind','points','bounds','symbols','slotIds','slotCounts','frames','origin')
  groups=[{k:g[k] for k in fields if k in g} for g in partial]
  plan=dict(family=p['family'],split=p['split'],matrix=p['matrix'],sourceFile=p['sourceFile'],sourceWidth=p['sourceWidth'],sourceHeight=p['sourceHeight'],groups=groups,locks=p['locks'],glyphObservations=p['glyphObservations'],wholeRing=ring_pages[p['family']])
  plans[arm].append(plan)
  rows.append(dict(arm=arm,family=p['family'],split=p['split'],truth=len(d['truth']),score=A.score(groups,d['truth']),optimal=sol['optimal'],association=audit))
for arm in arms:(out/(arm+'-plan.json')).write_text(json.dumps(plans[arm]))
assert len([p for p in plans['control'] if p['split']!='r8j_fresh'])==33
(out/'selection.json').write_text(json.dumps(dict(calibration=calibration,rows=rows),indent=2))
(out/'ring-predictions.json').write_text(json.dumps(ring_pages))
