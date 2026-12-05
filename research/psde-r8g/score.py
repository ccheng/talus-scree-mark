"""Post-reconstruction scoring, no oracle in reconstruction process."""
import json,sys
from collections import Counter
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
spec=spec_from_file_location('q',Path(__file__).parents[1]/'psde-r8e'/'qualify.py')
Q=module_from_spec(spec);spec.loader.exec_module(Q);A=Q.A
pages={p['family']:p for p in json.load(open(sys.argv[1]))}
plans={p['family']:p for p in json.load(open(sys.argv[2]))}
out=json.load(open(sys.argv[3]));assert len(out)==len(plans)==33
rows=[]
for r in out:
 p=pages[r['family']];plan=plans[r['family']];truth=A.truth_groups(p)
 assert r['originalPreserved'] and not r['automaticAcceptance'] and len(r['groups'])==len(plan['groups'])
 a=A.score(plan['groups'],truth);b=A.score(r['groups'],truth)
 row=dict(family=r['family'],split=r['split'],truth=len(truth),r8f=a,r8g=b,audit=r['audit'])
 if r['split']=='qualification':
  row['validation']={'r8f':Q.detail(plan['groups'],p),'r8g':Q.detail(r['groups'],p)}
 rows.append(row)
 print('R8G_PAGE '+json.dumps({k:v for k,v in row.items() if k!='validation'}),flush=True)
summary={}
for split in ('test','regression','holdout','novel','transfer','qualification','all'):
 q=[r for r in rows if split=='all' or r['split']==split]
 s=dict(pages=len(q),truth=sum(r['truth'] for r in q),arms={k:{z:sum(r[k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in ('r8f','r8g')},audit=dict(Counter(a['status'] for r in q for a in r['audit'])),reconstruction_ms=sum(a['ms'] for r in q for a in r['audit']))
 if split=='qualification':
  s['validation']={}
  for k in ('r8f','r8g'):
   rec=[v for r in q for v in r['validation'][k]['records'] if v['status']=='matched']
   s['validation'][k]=dict(qualified=sum(r['validation'][k]['qualified'] for r in q),fully_qualified_pages=sum(r['validation'][k]['all_qualified'] for r in q),geometry_pass=sum(v['geometry_pass'] for v in rec),symbols_pass=sum(v['symbols']=='pass' for v in rec),symbols_unresolved=sum(v['symbols']=='unresolved' for v in rec),symbols_wrong=sum(v['symbols']=='wrong' for v in rec),frames_pass=sum(v['frame']=='pass' for v in rec),frames_unresolved=sum(v['frame']=='unresolved' for v in rec),frames_wrong=sum(v['frame']=='wrong' for v in rec),no_printed_frame=sum(v['frame']=='no-printed-frame' for v in rec),center_mean=float(np.mean([v['center_mean'] for v in rec])) if rec else None,radius_mae=float(np.mean([v['radius_mae'] for v in rec])) if rec else None)
 summary[split]=s
 print('R8G_SUMMARY '+split+' '+json.dumps(s),flush=True)
assert summary['all']['arms']['r8f']==dict(matched=333,false=18,missed=27,exact_geometry=326),'R8f baseline drift'
assert summary['qualification']['validation']['r8f']['qualified']==80
json.dump(dict(rows=rows,summary=summary),open(sys.argv[4],'w'),indent=2)
