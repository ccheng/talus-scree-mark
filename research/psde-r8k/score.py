"""R8k: score conventional maps after inference, not during inference."""
import sys,json
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
root=Path(__file__).parents[2]
def encode_numpy(x):
 if isinstance(x,np.generic):return x.item()
 raise TypeError(f'Unsupported JSON type: {type(x).__name__}')
def read(p):return json.load(open(p))
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
Q=imp('qualify',root/'research/psde-r8e/qualify.py');A=Q.A
P=imp('plan',root/'research/psde-r8g/plan.py')
pages=read(sys.argv[1]);out=Path(sys.argv[2]);arms=('control','geometry','corroborated')
recs={k:{p['family']:p for p in read(out/(k+'-reconstructed.json'))} for k in arms}
fresh={p['family']:p for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
rows=[]
for p in pages:
 if p['split'] in ('train','train2','cal','cal2'):continue
 f=p['family'];invalid=set(fresh.get(f,{}).get('invalidPrint',[]));truth=A.truth_groups(p)
 assert p.get('status')!='pose-failed'
 base=p['nativeGroups'];r4=p['r4Groups'];frags={i for g in r4 for i in g.get('fragmentIds',[])}
 groups={'native':[g for g in base if g['id'] not in frags]+r4}
 for k in arms:
  r=recs[k][f];assert r['originalPreserved'] and not r['automaticAcceptance'];groups[k]=r['groups']
  assert len(groups[k])==len(recs['control'][f]['groups'])
 row=dict(family=f,split=p['split'],truth=len(truth),invalid=list(invalid),arms={k:A.score(g,truth) for k,g in groups.items()},validation={},audit={})
 frame_oracle=p['split'] in ('qualification','r8j_fresh')
 for k,g in groups.items():
  d=Q.detail(g,p);records=d['records'];valid=[z for z in records if z['status']=='matched' and z['truth_id'] not in invalid]
  v=dict(valid_symbols_pass=sum(z['symbols']=='pass' for z in valid),valid_symbols_wrong=sum(z['symbols']=='wrong' for z in valid),valid_symbols_unresolved=sum(z['symbols']=='unresolved' for z in valid),valid_geometry_pass=sum(z['geometry_pass'] for z in valid),valid_mapped_geometry=sum(z['geometry_pass'] and z['symbols']=='pass' for z in valid),invalid_mapped=sum(z.get('truth_id') in invalid and z.get('symbols') in ('pass','wrong') for z in records),false_mapped=sum(z['status']=='false-or-duplicate' and P.mapping_contract(a) for z,a in zip(records,g)),center_sum=sum(z['center_mean'] for z in valid),center_count=len(valid))
  if frame_oracle:
   v.update(qualified_valid=sum(z.get('qualified',False) for z in valid),frames_pass=sum(z['frame']=='pass' for z in valid),frames_wrong=sum(z['frame']=='wrong' for z in valid),frames_unresolved=sum(z['frame']=='unresolved' for z in valid))
  row['validation'][k]=v
 for k in arms:
  audit=recs[k][f]['audit'];proposed=[a for a in audit if a['status']=='proposed']
  row['audit'][k]=dict(reasons=dict(Counter(a['status'] for a in audit)),proposed=len(proposed),new_false_mapping=sum(A.best_match(groups[k][a['index']],truth) is None for a in proposed),ms=sum(a['ms'] for a in audit))
 # preserve the original known mapping exactly, no acceptance of locks.
 for k in ('geometry','corroborated'):
  for a,b in zip(groups['control'],groups[k]):
   if P.mapping_contract(a):assert a==b
 rows.append(row);print('R8K_PAGE '+json.dumps(row,default=encode_numpy),flush=True)
assert len(rows)==41
summary={}
for split in ('test','regression','holdout','novel','transfer','qualification','old_all','r8j_fresh','all'):
 q=[r for r in rows if r['split']==split or split=='all' or split=='old_all' and r['split']!='r8j_fresh']
 s=dict(pages=len(q),truth=sum(r['truth'] for r in q),invalid=sum(len(r['invalid']) for r in q),arms={},validation={},audit={})
 for k in ('native',*arms):
  s['arms'][k]={z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')}
  v=[r['validation'][k] for r in q]
  keys=set.intersection(*(set(x) for x in v))
  val={z:sum(x[z] for x in v) for z in sorted(keys) if z not in ('center_sum','center_count')}
  val['center_mean']=sum(x['center_sum'] for x in v)/max(1,sum(x['center_count'] for x in v))
  val['valid_mapping_deficit']=s['truth']-s['invalid']-val['valid_mapped_geometry']
  if 'qualified_valid' in val:val['valid_qualification_deficit']=s['truth']-s['invalid']-val['qualified_valid']
  s['validation'][k]=val
  if k!='native':
   reasons=Counter()
   for r in q:reasons.update(r['audit'][k]['reasons'])
   s['audit'][k]=dict(reasons=dict(reasons),proposed=sum(r['audit'][k]['proposed'] for r in q),new_false_mapping=sum(r['audit'][k]['new_false_mapping'] for r in q),ms=sum(r['audit'][k]['ms'] for r in q))
 summary[split]=s;print('R8K_SUMMARY '+split+' '+json.dumps(s,default=encode_numpy),flush=True)
assert summary['old_all']['arms']['control']==dict(matched=333,false=18,missed=27,exact_geometry=329)
assert summary['qualification']['validation']['control']['qualified_valid']==83
assert summary['r8j_fresh']['arms']['control']==dict(matched=68,false=3,missed=1,exact_geometry=66)
assert summary['r8j_fresh']['validation']['control']['qualified_valid']==51
(out/'r8k-results.json').write_text(json.dumps(dict(rows=rows,summary=summary),indent=2,default=encode_numpy))
