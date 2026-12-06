"""Compare all browser hypotheses against the exact frozen Python implementation.
Evaluation references only. No modification of candidate decisions or models.
"""
import json,sys
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
from scipy.optimize import linear_sum_assignment
root=Path(sys.argv[1]);folder=Path(sys.argv[2]);trace=Path(sys.argv[3])
def read(p):return json.loads(Path(p).read_text())
def find(n):
 paths=list(folder.rglob(n));assert len(paths)==1,(n,paths);return paths[0]
spec=spec_from_file_location('plan',root/'research/psde-r8g/plan.py');P=module_from_spec(spec);spec.loader.exec_module(P);C=P.C;A=C.A
pages={p['family']:p for p in read(find('r8g-tokens.json'))}
plans={p['family']:p for p in read(find('r8g-plan.json'))}
model=read(find('r8g-vectors.json'))['affine']
cuts={1:0.,2:.75};scale={1:1.0557313058700886,2:.2810102805846737}
product=read(Path(__file__).resolve().parents[2]/'app/assets/r8/group.json')
print('R8_MODEL_COMPARE '+json.dumps(dict(affineEqual=product['affine']==model,thresholdEqual=product['threshold']=={str(k):v for k,v in cuts.items()},scaleEqual=product['scale']=={str(k):v for k,v in scale.items()},coefficientMax={k:float(np.max(np.abs(np.array(product['affine'][k]['w'])-np.array(model[k]['w'])))) for k in model})),flush=True)
assert product['affine']==model and product['threshold']=={str(k):v for k,v in cuts.items()} and product['scale']=={str(k):v for k,v in scale.items()},'Frozen model bytes differ from source'
def key(g):return (g['kind'],len(g['points']),tuple(round(v,9) for q in g['points'] for v in q))
def brief(g):return dict(kind=g['kind'],n=len(g['points']),origin=g.get('origin'),id=g.get('id'),first=g['points'][0],last=g['points'][-1],symbols=bool(g.get('symbols')))
def eq(a,b):
 if a['kind']!=b['kind'] or len(a['points'])!=len(b['points']):return False
 x=np.array(a['points']);y=np.array(b['points']);d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=2);i,j=linear_sum_assignment(d)
 return bool(np.all(d[i,j]<=np.maximum(1.25,.65*y[j,2])))
def compare(a,b):
 from collections import Counter
 x=Counter(key(g) for g in a);y=Counter(key(g) for g in b)
 return dict(a=len(a),b=len(b),onlyA=[brief(g) for g in a if key(g) in x-y][:8],onlyB=[brief(g) for g in b if key(g) in y-x][:8],equal=x==y)
rows=[]
for js in read(trace):
 f=js['family'];p=pages[f];arch=plans[f]['groups']
 c,_=C.make_pool(p,A.generate(p),find(p['rasterFile']).parent)
 edges,adj=C.graph(c);d=dict(c=c,edges=edges,adj=adj)
 v=np.array([float(np.dot(C.features(g,'separate_context'),model[str(g['kind'])]['w'])+model[str(g['kind'])]['b']) for g in c])
 w=C.weights(d,v,cuts,scale);ix,sol=C.optimal(d,w);selected=[c[i] for i in ix];associated,audit=P.representation(selected,p,True)
 pool=compare(js['pool'],c);weight_max=None;feature_max=None;weight_diff=None
 if [key(g) for g in c]==[key(g) for g in js['pool']]:
  weight_max=float(np.max(np.abs(w-np.array(js['weights'])),initial=0))
  feature_max=max((float(np.max(np.abs(np.array(g['features'])-np.array(C.features(h,'separate_context'))))) for g,h in zip(js['pool'],c)),default=0)
  weight_diff=[dict(index=i,js=float(js['weights'][i]),py=float(w[i])) for i in range(len(c)) if abs(js['weights'][i]-w[i])>1e-8][:10]
 # Verify independently the weights emitted by the browser, using its actual vectors.
 js_recomputed=[]
 for g in js['pool']:
  m=product['affine'][str(g['kind'])]
  z=float(np.dot(g['features'],m['w'])+m['b']);assert abs(z-g['score'])<1e-8+1e-14*max(abs(z),abs(g['score'])),(f,'affine',z,g['score'])
  t=cuts[g['kind']]
  js_recomputed.append((z-t)/scale[g['kind']]+.05 if g['eligible'] and z>=t else 0.)
 weight_consistency=float(np.max(np.abs(np.array(js_recomputed)-js['weights']),initial=0))
 if weight_consistency>1e-8:print('R8_WEIGHT_SELF '+json.dumps(dict(family=f,delta=weight_consistency)),flush=True)
 assert weight_consistency<1e-8,(f,'inconsistent browser weight',weight_consistency)
 if feature_max is not None and feature_max>1e-8:
  for i,(g,h) in enumerate(zip(js['pool'],c)):
   delta=np.array(g['features'])-np.array(C.features(h,'separate_context'))
   if np.max(np.abs(delta))>1e-8:
    diff=[dict(index=int(k),js=g['features'][k],py=C.features(h,'separate_context')[k]) for k in np.flatnonzero(np.abs(delta)>1e-8)]
    print('R8_FEATURE_DETAIL '+json.dumps(dict(family=f,index=i,group=brief(g),differences=diff,jsScore=g['score'],pyScore=float(v[i]),jsEligible=g['eligible'],pyEligible=h['eligible'])),flush=True)
 if weight_diff:
  for z in weight_diff[:2]:
   i=z['index'];g=js['pool'][i];h=c[i];print('R8_WEIGHT_DETAIL '+json.dumps(dict(family=f,index=i,kind=g['kind'],jsScore=g['score'],pyScore=float(v[i]),jsEligible=g['eligible'],pyEligible=h['eligible'],jsWeight=z['js'],pyWeight=z['py'])),flush=True)
 jsselected=[js['pool'][i] for i in js['indices']]
 ref=compare(associated,arch);raw=compare(jsselected,selected);final=compare(js['associated'],associated)
 jscore=float(sum(js['weights'][i] for i in js['indices']));pscore=float(sum(w[i] for i in ix))
 row=dict(family=f,pool=pool,featureMax=feature_max,weightMax=weight_max,weightDiff=weight_diff,raw=raw,final=final,reference=ref,jsObjective=jscore,pyObjective=pscore,optimal=sol['optimal'],jsPhysical=A.score(js['associated'],A.truth_groups(p)),pyPhysical=A.score(associated,A.truth_groups(p)),archPhysical=A.score(arch,A.truth_groups(p)))
 rows.append(row)
 if not raw['equal'] or not final['equal'] or not ref['equal'] or not pool['equal'] or (weight_max or 0)>1e-8:
  print('R8_DIAG '+json.dumps(row),flush=True)
print('R8_DIAG_SUMMARY '+json.dumps(dict(pages=len(rows),poolEqual=sum(r['pool']['equal'] for r in rows),rawEqual=sum(r['raw']['equal'] for r in rows),finalEqual=sum(r['final']['equal'] for r in rows),referenceEqual=sum(r['reference']['equal'] for r in rows),featureMax=max((r['featureMax'] or 0 for r in rows)),weightMax=max((r['weightMax'] or 0 for r in rows)))),flush=True)
