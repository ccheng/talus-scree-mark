"""R8m case provenance: oracle used for retrospective diagnosis only.
Never changes candidate decisions, mapping, locks or application files.
"""
import sys,json
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from collections import Counter
import numpy as np
from scipy.optimize import linear_sum_assignment
root=Path(__file__).resolve().parents[2]
def read(p):return json.loads(Path(p).read_text())
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
P=imp('plan',root/'research/psde-r8g/plan.py');Q=imp('qualify',root/'research/psde-r8e/qualify.py');A=Q.A
pages={p['family']:p for p in read(sys.argv[1])};out=Path(sys.argv[2])
def keyed(name):return {p['family']:p for p in read(out/name)}
plans=keyed('control-plan.json');control=keyed('control-reconstructed.json');geometry=keyed('geometry-reconstructed.json');residual=keyed('residual-reconstructed.json')
archive=read(root/'research/psde-r8l/R8L-RESULTS.json')
actual=read(out/'r8l-results.json')
for old in archive['rows']:
 new=next(r for r in actual['rows'] if r['family']==old['family'])
 for field in ('review','locks','changes','withheld','review_reasons','frame_reasons'):
  assert old[field]==new[field],(old['family'],field)
 for arm,types in old['scores'].items():
  for typ,vals in types.items():
   for k,v in vals.items():
    w=new['scores'][arm][typ][k]
    assert abs(v-w)<=1e-6 if isinstance(v,float) else v==w,(old['family'],arm,typ,k,v,w)
def bounds(g):
 a=np.asarray(g['points']);lo=(a[:,:2]-a[:,2,None]).min(axis=0);hi=(a[:,:2]+a[:,2,None]).max(axis=0)
 return dict(x=float(lo[0]),y=float(lo[1]),width=float(hi[0]-lo[0]),height=float(hi[1]-lo[1]))
def overlap(a,b):
 return not a or not b or a['x']<b['x']+b['width'] and b['x']<a['x']+a['width'] and a['y']<b['y']+b['height'] and b['y']<a['y']+a['height']
def matchstats(a,b):
 x=np.asarray(a['points']);y=np.asarray(b['points']);d=np.linalg.norm(x[:,None,:2]-y[None,:,:2],axis=2)
 lim=np.maximum(1.25,.65*y[None,:,2]);ii,jj=linear_sum_assignment(np.where(d<=lim,d,1e6+d));good=d[ii,jj]<=lim[0,jj]
 return dict(sites=int(good.sum()),mean=float(d[ii[good],jj[good]].mean()) if good.any() else None)
def compact(g):
 return {**{k:g[k] for k in ('id','origin','kind','slotCounts','slotIds','symbols') if k in g},'count':len(g['points']),'bounds':bounds(g),'points':g['points'],'frames':g.get('frames',[]),'mappingContract':P.mapping_contract(g)}
def jdefault(v):
 if isinstance(v,np.generic):return v.item()
 raise TypeError(type(v).__name__)
cases=[]
for f,r in residual.items():
 p=pages[f];plan=plans[f];c=control[f];k=geometry[f]
 assert len(plan['groups'])==len(plan['r8mSelected'])==len(c['groups'])==len(k['groups'])==len(r['groups'])
 assert r['locks']==k['locks']==c['locks']
 assert p['locks']==plan['locks']
 assert c['locks']==p['locks']+[z['bounds'] for z in c['r8mNewLocks']]
 fresh=read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')
 invalid=set(next((q.get('invalidPrint',[]) for q in fresh if q['family']==f),[]))
 scored=Q.detail(r['groups'],p)['records']
 for i,(g,z,rev) in enumerate(zip(r['groups'],scored,r['reviews'])):
  if g['kind']!=2 or z.get('truth_id') in invalid:continue
  category='true-unmapped' if z['status']=='matched' and not P.mapping_contract(g) else 'false-mapped' if z['status']=='false-or-duplicate' and P.mapping_contract(g) else None
  if not category:continue
  selected=plan['r8mSelected'][i];native=[]
  for source,groups in [('native',p['nativeGroups']),('r4',p['r4Groups'])]:
   for n in groups:
    if n['kind']!=2:continue
    stats=matchstats(selected,n)
    if not stats['sites'] and not overlap(bounds(selected),bounds(n)):continue
    eligible=P.associate(selected,n,True)
    native.append(dict(source=source,group=compact(n),match=stats,association=eligible,lockSelected=bool(A.locked(selected,p['locks'])),lockRepresentation=bool(A.locked(n,p['locks'])),peerConflict=any(P.C.conflict(n,o) for j,o in enumerate(plan['r8mSelected']) if j!=i)))
  lp=p['lockProvenance'];overlapping=[]
  for source,ls in [('native-normalized',lp['normalized']),('r4-blocked-crop',[{'bounds':b} for b in lp['r4Blocked']]),('r8g-control',c['r8mNewLocks'])]:
   for lock in ls:
    b=lock.get('bounds')
    if overlap(b,bounds(g)):
     overlapping.append(dict(source=source,lock=lock,overlapsSelected=overlap(b,bounds(selected))))
  case=dict(family=f,index=i,split=p['split'],category=category,score=z,review=rev,selected=compact(selected),association=plan['r8mAssociation'][i],associated=compact(plan['groups'][i]),control=compact(c['groups'][i]),r8k=compact(k['groups'][i]),r8l=compact(g),native=native,overlappingLocks=overlapping,rawNativeBlocks=lp['raw'],r4NewLocks=lp['r4NewLocks'],r4Diagnostics=lp['r4Diagnostics'],controlAudit=next((a for a in c['audit'] if a['index']==i),None),r8kAudit=next((a for a in k['audit'] if a['index']==i),None),r8lAudit=r['audit'][i])
  cases.append(case)
  print('R8M_CASE '+json.dumps(dict(family=f,index=i,category=category,truth=z.get('truth_id'),lockSources=[x['source'] for x in overlapping],association=case['association'],native=[dict(source=x['source'],id=x['group'].get('id'),count=x['group']['count'],mapped=x['group']['mappingContract'],match=x['match'],association=x['association'],lockSelected=x['lockSelected'],lockRepresentation=x['lockRepresentation'],peerConflict=x['peerConflict']) for x in native],control=case['controlAudit'],r8k=case['r8kAudit'],r8l=case['r8lAudit']),default=jdefault),flush=True)
counts=Counter(c['category'] for c in cases)
assert counts=={'true-unmapped':9,'false-mapped':5},counts
assert all(c['review']['locked'] for c in cases if c['category']=='true-unmapped')
assert all(bool(c['overlappingLocks'])==c['review']['locked'] for c in cases)
result=dict(baselineReproduced=True,caseCounts=dict(counts),cases=cases,automaticAcceptance=False,applicationModified=False)
(out/'r8m-provenance.json').write_text(json.dumps(result,default=jdefault,indent=2))
print('R8M_SUMMARY '+json.dumps(dict(caseCounts=dict(counts),baselineReproduced=True)),flush=True)
