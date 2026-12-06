"""Score actual product candidate evidence after all runtime decisions.
Keep keyed scope, physical unkeyed banks, malformed print and accessibility separate.
"""
import sys,json
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
root=Path(sys.argv[1]);out=Path(sys.argv[2]);historical=Path(sys.argv[3])
def read(p):return json.loads(Path(p).read_text())
spec=spec_from_file_location('qualify',root/'research/psde-r8e/qualify.py');Q=module_from_spec(spec);spec.loader.exec_module(Q)
pages={p['family']:p for p in read(out/'product-pages.json')};rows=read(out/'product-evidence.json')
refs={r['family']:r for r in read(out/'r8m-unkeyed-reference.json')}
arch=read(historical);total=Counter();physical=Counter();access=Counter();details=[]
for r in rows:
 p=pages[r['family']];bad=set(p['invalidPrint']);qual=p['split'] in ('qualification','r8j_fresh')
 d={'family':r['family'],'split':p['split'],'ms':r['ms']}
 for arm in ('native','selected','associated','reconstructed','reviewGroups'):
  groups=r[arm];records=Q.detail(groups,p)['records'];counts=Counter()
  for g,z in zip(groups,records):
   k='mc' if g['kind']==1 else 'nr'
   if z['status']!='matched':counts[k+'/outside-reference-or-duplicate']+=1;continue
   if z['truth_id'] in bad:counts[k+'/invalid-print']+=1;continue
   counts[k+'/matched']+=1
   counts[k+'/symbols/'+z['symbols']]+=1
   counts[k+'/geometry']+=int(z['geometry_pass'])
   counts[k+'/mapped-geometry']+=int(z['geometry_pass'] and z['symbols']=='pass')
   if qual:
    counts[k+'/qualification/'+z['frame']]+=1
    counts[k+'/qualified']+=int(z['qualified'])
  for k,v in counts.items():total[arm+'/'+k]+=v
  d[arm]=dict(counts)
  if r['family'] in refs:
   ref=refs[r['family']];full=dict(p,truth=p['truth']+ref['truth'],truthFrames=p['truthFrames']+ref['truthFrames'])
   for z in Q.detail(groups,full)['records']:
    if z.get('truth_id')!='unkeyed-printed-nr':continue
    physical[arm+'/discovered']+=1
    physical[arm+'/mapped-geometry']+=int(z['geometry_pass'] and z['symbols']=='pass')
    physical[arm+'/frame-pass']+=int(z['frame']=='pass')
 # Feasibility is measured by actual teacher review contract, not oracle choice.
 for a in r['accessible']:
  g=r['alternatives'][a['index']]['mapping'];k='mc' if g['kind']==1 else 'nr'
  z=Q.detail([g],p)['records'][0]
  if z['status']=='matched' and z['truth_id'] not in bad:
   key=k+'/keyed/'+('valid-mapping' if z['geometry_pass'] and z['symbols']=='pass' else 'unresolved')
  else:key=k+'/outside-key-or-invalid'
  access[key+'/proposed']+=1
  if a['accessible']:access[key+'/accessible']+=1
  else:access[key+'/blocked']+=1
 assert r['automaticAcceptance'] is False
 details.append(d)
report=dict(pages=len(rows),totals=dict(total),unkeyedPhysical=dict(physical),teacherReview=dict(access),rows=details)
(out/'product-qualification.json').write_text(json.dumps(report,indent=2))
print('R8_PRODUCT_CORPUS_SUMMARY '+json.dumps(dict(total)),flush=True)
print('R8_PRODUCT_CORPUS_PHYSICAL '+json.dumps(dict(physical)),flush=True)
print('R8_PRODUCT_CORPUS_TEACHER_REVIEW '+json.dumps(dict(access)),flush=True)
assert len(rows)==41
checks={}
for k in ('mc/mapped-geometry','nr/mapped-geometry','mc/qualified','nr/qualified'):
 a=arch['totals'].get('shadow/'+k,0);b=total['reviewGroups/'+k];checks[k]=dict(historical=a,product=b,pass_=b>=a)
checks['nr/qualification/wrong']=dict(historical=arch['totals'].get('shadow/nr/qualification/wrong',0),product=total['reviewGroups/nr/qualification/wrong'],pass_=total['reviewGroups/nr/qualification/wrong']<=arch['totals'].get('shadow/nr/qualification/wrong',0))
print('R8_PRODUCT_CORPUS_HISTORICAL '+json.dumps(checks),flush=True)
assert access['mc/keyed/valid-mapping/blocked']==0, ('Valid MC repair remains blocked',dict(access))
assert all(v['pass_'] for v in checks.values()),'Integrated candidate plan does not preserve consolidated research qualification; investigate before release'
