"""R8m Stage B1: shadow-only locked NR alternatives and explicit quarantine.
No lock release, no acceptance, no changes to baseline hypotheses.
"""
import json,sys
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from collections import Counter
root=Path(__file__).resolve().parents[2]
spec=spec_from_file_location('p',root/'research/psde-r8g/plan.py');P=module_from_spec(spec);spec.loader.exec_module(P)
def read(p):return json.loads(Path(p).read_text())
out=Path(sys.argv[2]);pages={p['family']:p for p in read(sys.argv[1])}
plans={p['family']:p for p in read(out/'control-plan.json')}
rows=[];counts=Counter()
for r in read(out/'residual-reconstructed.json'):
 p=pages[r['family']];plan=plans[r['family']];groups=r['groups'];snapshot=json.dumps(r,sort_keys=True)
 native=p['nativeGroups']+p['r4Groups'];selected=plan['r8mSelected']
 options=[]
 for i,g in enumerate(selected):
  opts=[]
  if g['kind']==2:
   for j,n in enumerate(native):
    if n['kind']!=2 or not P.mapping_contract(n):continue
    a=P.associate(g,n,True)
    if a is None or any(P.C.conflict(n,o) for k,o in enumerate(selected) if k!=i):continue
    opts.append((j,n,a))
  options.append(opts)
 # Decisions are independent of fixture truth; score only after all decisions.
 decisions=[]
 for i,g in enumerate(groups):
  if g['kind']!=2:continue
  locked=bool(P.A.locked(g,r['locks']))
  if not locked:continue
  mapped=P.mapping_contract(g)
  candidates=[(j,n,a) for j,n,a in options[i] if sum(any(j==q[0] for q in opts) for opts in options)==1 and not any(P.C.conflict(n,o) for k,o in enumerate(groups) if k!=i)]
  alternative=candidates[0][1] if len(candidates)==1 and not mapped else None
  decisions.append(dict(index=i,disposition='quarantined-existing-mapping' if mapped else 'locked-shadow-alternative' if alternative else 'locked-unresolved',alternative=alternative,automaticAcceptance=False,lockRetained=True))
 assert json.dumps(r,sort_keys=True)==snapshot
 baseline=P.detail(groups,p)['records']
 for d in decisions:
  i=d['index'];z=baseline[i];alt=d['alternative'];q=None
  if alt:
   trial=list(groups);trial[i]=alt;q=P.detail(trial,p)['records'][i]
  key=d['disposition']+'/'+('matched' if z['status']=='matched' else 'false')
  counts[key]+=1
  if q:counts['shadow-symbols/'+q.get('symbols','unmatched')]+=1
  rows.append(dict(family=r['family'],**d,baseline=z,shadowScore=q))
 assert all(d['lockRetained'] and not d['automaticAcceptance'] for d in decisions)
result=dict(counts=dict(counts),rows=rows,baselineUnchanged=True,automaticAcceptance=False)
(out/'r8m-shadow.json').write_text(json.dumps(result,indent=2))
print('R8M_SHADOW '+json.dumps(result['counts']),flush=True)
