"""R8m-C retrospective qualification. No truth in candidate decisions."""
import sys,json
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
root=Path(__file__).resolve().parents[2]
def read(p):return json.loads(Path(p).read_text())
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
Q=imp('q',root/'research/psde-r8e/qualify.py')
out=Path(sys.argv[2]);pages={p['family']:p for p in read(sys.argv[1])}
res={r['family']:r for r in read(out/'residual-reconstructed.json')}
refs={r['family']:r for r in read(out/'r8m-unkeyed-reference.json')}
invalid={p['family']:set(p.get('invalidPrint',[])) for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
rows=[];totals=Counter();physical=Counter()
def metrics(groups,p,bad,qual):
 scored=Q.detail(groups,p)['records'];c=Counter()
 for g,z in zip(groups,scored):
  kind='mc' if g['kind']==1 else 'nr'
  if z['status']!='matched':c[kind+'/outside-reference-or-duplicate']+=1;continue
  if z['truth_id'] in bad:c[kind+'/invalid-print']+=1;continue
  c[kind+'/matched']+=1
  c[kind+'/symbols/'+z['symbols']]+=1
  c[kind+'/geometry']+=int(z['geometry_pass'])
  c[kind+'/mapped-geometry']+=int(z['geometry_pass'] and z['symbols']=='pass')
  if qual:
   c[kind+'/qualification/'+z['frame']]+=1
   c[kind+'/qualified']+=int(z['qualified'])
 return c,scored
for r in read(out/'r8m-c-candidates.json'):
 f=r['family'];p=pages[f];base=res[f];qual=p['split'] in ('qualification','r8j_fresh')
 assert r['groups']==base['groups'] and r['locks']==base['locks'] and not r['automaticAcceptance']
 trial=list(r['groups'])
 for a in r['rows']:
  assert a['teacherSelectionRequired'] and not a['automaticAcceptance'] and a['manualSemanticReviewRequired']==a['locked']
  if a['alternative'] is not None:
   assert not a['baselineMapped'] and a['locked']
   trial[a['index']]=a['alternative']
 assert all(a==b for a,b in zip(r['groups'],trial) if a['kind']==1)
 b,bs=metrics(r['groups'],p,invalid.get(f,set()),qual);t,ts=metrics(trial,p,invalid.get(f,set()),qual)
 for k in ('mc/mapped-geometry','mc/qualified','nr/mapped-geometry','nr/qualified'):
  assert t[k]>=b[k],(f,k,b[k],t[k])
 assert t['nr/qualification/wrong']<=b['nr/qualification/wrong'],f
 for arm,c in [('baseline',b),('shadow',t)]:
  for k,v in c.items():totals[arm+'/'+k]+=v
 # These six references describe actual printed, intentionally unkeyed banks.
 # Evaluate against ALL physical banks on these pages so duplicates remain visible.
 if f in refs:
  ref=refs[f];full=dict(p,truth=p['truth']+ref['truth'],truthFrames=p.get('truthFrames',[])+ref['truthFrames'])
  for arm,groups in [('baseline',r['groups']),('shadow',trial)]:
   d=Q.detail(groups,full)['records'];matched=[z for z in d if z.get('truth_id')=='unkeyed-printed-nr']
   physical[arm+'/discovered']+=len(matched)
   physical[arm+'/geometry']+=sum(z['geometry_pass'] for z in matched)
   physical[arm+'/mapped-geometry']+=sum(z['geometry_pass'] and z['symbols']=='pass' for z in matched)
   physical[arm+'/frame-pass']+=sum(z['frame']=='pass' for z in matched)
   print('R8M_C_UNKEYED '+json.dumps(dict(family=f,arm=arm,records=matched)),flush=True)
 for a in r['rows']:
  i=a['index']
  if a['alternative'] is not None or a['weak']:
   best=max((v['offset'] for v in a['weak']),default=None)
   # Report the minimum missing-count arm, not a manually selected case.
   weak=a['weak'];freq=Counter(v['offset'] for v in weak)
   weak_best=[v for v in weak if freq[v['offset']]==min(freq.values())] if weak else []
   print('R8M_C_CASE '+json.dumps(dict(family=f,index=i,reason=a['reason'],strictFrame=a['strictFrame'],shadowFrame=a['shadowFrame'],baseline=bs[i],shadow=ts[i],weakBest=weak_best)),flush=True)
 rows.append(dict(family=f,split=p['split'],baseline=dict(b),shadow=dict(t),cases=r['rows'],baselineRecords=bs,shadowRecords=ts))
assert len(rows)==41
result=dict(totals=dict(totals),unkeyedPhysical=dict(physical),rows=rows,baselineUnchanged=True,automaticAcceptance=False,lockRelease=False,teacherSelectionRequired=True,qualificationScope='16-photo frame-reference subset; geometry all 41')
(out/'r8m-c-results.json').write_text(json.dumps(result,indent=2))
print('R8M_C_SUMMARY '+json.dumps(dict(totals)),flush=True)
print('R8M_C_PHYSICAL '+json.dumps(dict(physical)),flush=True)
