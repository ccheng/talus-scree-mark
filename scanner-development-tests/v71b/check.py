from stack import agreements,np
seq=np.array([['245 ']*9,['245 ']*9,['245 ']*9,['3514']*9])
w=np.array(['245 ','245 ','245 ','3514'])
blank=np.zeros((4,4),bool)
blank[0,3]=True
blank[1,2]=True
assert agreements(seq,w,blank,False).all()
assert agreements(seq,w,blank,True).tolist()==[[1,1,1],[0,0,0],[0,0,0],[1,1,1]]
print('Physical blank support checks passed')
from pathlib import Path
import json
p=Path(__file__).with_name('stack.json')
if p.exists():
 data=json.loads(p.read_text())
 for k in ['strictHybrid','paddedHybrid','strictSingle','paddedSingle']:
  r=data[k]
  for name in ['95','99','998','cal']:
   good,bad,held,upper=r[name]
   assert good+bad+held==1000 and good<=r['validTopExact']
   assert 0<=upper<=1
  assert r['95'][2]<=r['99'][2]<=r['998'][2]
 print('Published count checks passed')
