"""R8m diagnostic-only instrumentation. Writes adjacent temporary copies; frozen sources unchanged."""
from pathlib import Path
root=Path(__file__).resolve().parents[2]
def copy(rel, patches):
 p=root/rel
 s=p.read_text()
 for old,new in patches:
  assert s.count(old)==1,(rel,old,s.count(old))
  s=s.replace(old,new)
 q=p.with_name('r8m-'+p.name)
 q.write_text(s)
 print('R8M_INSTRUMENT',q.relative_to(root))
copy('research/psde-r8j/export.mjs',[
 ('locks:locksOut,rasterFile','locks:locksOut,lockProvenance:{raw:locks,normalized:normalizedLocks,r4Blocked:r4.blockedRegions??[],r4NewLocks:r4.newLocks??[],r4Diagnostics:r4.diagnostics??[]},rasterFile')
])
copy('research/psde-r8k/frozen_inference.py',[
 ('wholeRing=ring_pages[p[\'family\']])','wholeRing=ring_pages[p[\'family\']],r8mSelected=[{k:g[k] for k in fields if k in g} for g in sel],r8mAssociation=audit)')
])
copy('research/psde-r8k/control.mjs',[
 ('audit=[],newBlocks=[];','audit=[],newBlocks=[],r8mNewLocks=[];'),
 ('newBlocks.push(result.blockedCrop);locks.push(result.blockedCrop);','newBlocks.push(result.blockedCrop);locks.push(result.blockedCrop);r8mNewLocks.push({index:i,kind:g.kind,reason:result.reason,bounds:result.blockedCrop});'),
 ('groups,audit,locks,originalPreserved','groups,audit,locks,r8mNewLocks,originalPreserved')
])
