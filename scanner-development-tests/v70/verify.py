"""Cross-check all published counts independent of training artifacts."""
from pathlib import Path
import json,sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
read=lambda name:json.loads((root/name).read_text())
v=read('selection70.json')
q=read('qualification70.json')
screen=[k for k in v['fusion'] if k!='control' and not k.startswith('boost-')]
assert len(screen)==5
winner=min(screen,key=lambda k:(-v['fusion'][k]['exact'],v['fusion'][k]['loss']))
assert v['selected']=='boost-'+winner
for name,n in [('test',2000),('external',512)]:
 r=q[name]
 old=r['digits']['existing']
 for k in ['existing','existingDigitOnly',*screen]:
  d=r['digits'][k]
  assert sum(map(sum,d['confused']))==d['digits']
  assert sum(row[i] for i,row in enumerate(d['confused']))==d['correct']
  assert d['correct']==old['correct']+d['fixes']-d['breaks']
  assert d['bothWrong']+d['fixes']==d['digits']-old['correct']
 assert sum(r['v69']['proposals'])==n
 for k,d in r['fusion'].items():
  ctrl=r['fusion']['boost-control' if k.startswith('boost-') else 'control']
  assert sum(d['proposals'])==n and d['proposals'][0]<=d['legalExact']<=d['exact']<=n
  assert d['exact']==ctrl['exact']+d['paired'][0]-d['paired'][1]
  assert d['exact']==r['v69']['exact']+d['versus69'][0]-d['versus69'][1]
 print(name,'verified',n,'rows')
