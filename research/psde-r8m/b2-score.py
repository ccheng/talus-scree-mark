"""B2 physical geometry and semantic evidence, not assessment intent.
All structures are provisional; only teacher profile and key establish grading scope.
"""
import sys,json
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
root=Path(__file__).resolve().parents[2]
def read(p):return json.loads(Path(p).read_text())
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
P=imp('plan',root/'research/psde-r8g/plan.py')
out=Path(sys.argv[2])
pages={p['family']:p for p in read(sys.argv[1])}
res={r['family']:r for r in read(out/'residual-reconstructed.json')}
rows=read(out/'r8m-b2-evidence.json')
def semantic(row):
 sites=[s for l in row['lockEvidence'] for s in l['sites']]
 if not row['locked']:return 'no-lock'
 if not sites or any(not l['sites'] for l in row['lockEvidence']):return 'incomplete-provenance'
 if any(not s['localized'] for s in sites):return 'spatial-disagreement'
 if any(str(s['expected'])!=str(s['nearest']['v']['expected']) for s in sites):return 'competing-row-association'
 if all(s['nearest']['v']['whole']==str(s['expected']) and str(s['expected']) in s['nearest']['v']['psa'] for s in sites):return 'two-reader-agreement'
 return 'unresolved-symbol-evidence'

# Freeze dispositions before reading oracle labels.
for r in rows:
 r['semanticDisposition']=semantic(r)
 r['reviewDisposition']='locked-review' if r['locked'] else 'ordinary-review'
 r['assessmentIntent']='teacher-defined'
 assert not r['automaticAcceptance'] and r['lockRetained']
fresh={p['family']:set(p.get('invalidPrint',[])) for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
counts=Counter();details=[]
for r in rows:
 f=r['family'];p=pages[f];g=res[f]['groups'];i=r['index'];base=P.detail(g,p)['records'][i]
 cls='invalid-print' if base.get('truth_id') in fresh.get(f,set()) else 'keyed-reference' if base['status']=='matched' else 'outside-key-or-structural-error'
 counts['semantic/'+r['semanticDisposition']+'/'+cls]+=1
 score=None
 if r['candidate']:
  trial=list(g);trial[i]=r['candidate'];score=P.detail(trial,p)['records'][i]
  if not r['baselineMapped']:
   counts['alternative/'+('measured' if r['recovery'] else 'native')+'/'+cls+'/'+score.get('symbols','unmatched')]+=1
   counts['alternative-geometry/'+cls+'/'+str(score.get('geometry_pass',False))]+=1
 if not r['baselineMapped'] or cls!='keyed-reference' or r['locked']:
  print('R8M_B2_CASE '+json.dumps(dict(family=f,index=i,classification=cls,baselineMapped=r['baselineMapped'],semantic=r['semanticDisposition'],lockSites=sum(len(l['sites']) for l in r['lockEvidence']),recovery=r['recovery']['reason'] if r['recovery'] else None,trialCounts=[(t['offset'],t['measured']) for t in r['recovery']['trials']] if r['recovery'] else [],alternativeSymbols=score.get('symbols') if score else None,alternativeGeometry=score.get('geometry_pass') if score else None),default=lambda v:v.item()),flush=True)
 details.append(dict(**r,classification=cls,baselineScore=base,alternativeScore=score))
assert len(res)==41
assert len(rows)==sum(g['kind']==2 for r in res.values() for g in r['groups'])
result=dict(counts=dict(counts),rows=details,automaticAcceptance=False,lockRelease=False,baselineUnchanged=True,assessmentIntent='teacher-defined',outsideKeyIsNotStructuralFalsePositive=True)
(out/'r8m-b2-results.json').write_text(json.dumps(result,indent=2,default=lambda v:v.item()))
print('R8M_B2_SUMMARY '+json.dumps(dict(counts)),flush=True)
