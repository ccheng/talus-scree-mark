"""Evaluate R8h against exact R8g rerun; inference has no oracle."""
import sys,json
from collections import Counter
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
spec=spec_from_file_location('q',Path(__file__).parents[1]/'psde-r8e'/'qualify.py')
Q=module_from_spec(spec);spec.loader.exec_module(Q);A=Q.A
pages={p['family']:p for p in json.load(open(sys.argv[1]))}
base={p['family']:p for p in json.load(open(sys.argv[2]))}
out=json.load(open(sys.argv[3]));assert len(out)==len(base)==33
rows=[]
for r in out:
 p=pages[r['family']];b=base[r['family']];truth=A.truth_groups(p)
 groups={'r8g':b['groups'],**{k:v['groups'] for k,v in r['arms'].items()}}
 row=dict(family=r['family'],split=r['split'],truth=len(truth),arms={k:A.score(g,truth) for k,g in groups.items()},audit={k:v['audit'] for k,v in r['arms'].items()},new_false_mappings={})
 for k,v in r['arms'].items():
  assert v['originalPreserved'] and not v['automaticAcceptance'] and len(v['groups'])==len(b['groups'])
  row['new_false_mappings'][k]=sum(A.best_match(v['groups'][a['index']],truth) is None for a in v['audit'] if a['status']=='proposed')
 if r['split']=='qualification':row['validation']={k:Q.detail(g,p) for k,g in groups.items()}
 rows.append(row);print('R8H_PAGE '+json.dumps({k:v for k,v in row.items() if k!='validation'}),flush=True)
summary={}
for split in ('test','regression','holdout','novel','transfer','qualification','all'):
 q=[r for r in rows if split=='all' or r['split']==split]
 s=dict(pages=len(q),truth=sum(r['truth'] for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in ('r8g','local','context')},audit={k:dict(Counter(a['status'] for r in q for a in r['audit'][k])) for k in ('local','context')},new_false_mappings={k:sum(r['new_false_mappings'][k] for r in q) for k in ('local','context')},retry_ms={k:sum(a['ms'] for r in q for a in r['audit'][k]) for k in ('local','context')})
 if split=='qualification':
  s['validation']={}
  for k in ('r8g','local','context'):
   rec=[v for r in q for v in r['validation'][k]['records'] if v['status']=='matched']
   s['validation'][k]=dict(qualified=sum(r['validation'][k]['qualified'] for r in q),fully_qualified_pages=sum(r['validation'][k]['all_qualified'] for r in q),geometry_pass=sum(v['geometry_pass'] for v in rec),symbols_pass=sum(v['symbols']=='pass' for v in rec),symbols_unresolved=sum(v['symbols']=='unresolved' for v in rec),symbols_wrong=sum(v['symbols']=='wrong' for v in rec),frames_pass=sum(v['frame']=='pass' for v in rec),frames_unresolved=sum(v['frame']=='unresolved' for v in rec),frames_wrong=sum(v['frame']=='wrong' for v in rec),center_mean=float(np.mean([v['center_mean'] for v in rec])) if rec else None,radius_mae=float(np.mean([v['radius_mae'] for v in rec])) if rec else None)
 summary[split]=s;print('R8H_SUMMARY '+split+' '+json.dumps(s),flush=True)
assert summary['all']['arms']['r8g']==dict(matched=333,false=18,missed=27,exact_geometry=329)
assert summary['qualification']['validation']['r8g']['qualified']==83
assert sum(summary['all']['audit']['context'].values())==17
json.dump(dict(rows=rows,summary=summary),open(sys.argv[4],'w'),indent=2)
