"""Post hoc ranking comparison only. No threshold selection."""
from pathlib import Path
import json,os
from re import fullmatch
root=Path(os.environ['OUT'])
for split,prefix,ids in [('test','rows',range(4000,5000,50)),('external','ext',range(0,256,50))]:
 rows=[json.loads(line) for i in ids for line in open(root/(prefix+str(i)))]
 pred=json.load(open(root/(split+'.pred')))
 assert len(rows)==len(pred)
 ranked=[]
 n=sum(bool(r['prediction']['word']) for r in rows)
 for r,(i,w,score,proposal) in zip(rows,pred):
  assert r['id']==i
  if fullmatch(r'(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *',w):
   ranked.append((score,i,w==r['word']))
 ranked.sort(key=lambda t:(-t[0],t[1]))
 print(split,n,'rows',sum(not x[2] for x in ranked[:n]),'wrong','tie at cutoff',ranked[n][0]==ranked[n-1][0])
