import re
import json,os
from pathlib import Path
from sklearn.linear_model import LogisticRegression
import numpy as np
root=Path(os.environ['OUT'])
def rows(part):return json.loads((root/('choice73'+part)).read_text())
x,y=zip(*[(c['x'],int(c['word']==w)) for w,_,cs in rows('valid') for c in cs])
model=LogisticRegression(C=.25,max_iter=500).fit(x,y)
a,b=model.coef_[0],float(model.intercept_[0])
Path('../alberta-scanner-test/src/scanner-rank-v73.js').write_text('export default '+json.dumps([a.tolist(),b])+';\n')
out={}
for name in ['test','external','usps','uspsB']:
 n=fix=loss=exact=base=0
 for w,v,cs in rows(name):
  if not re.fullmatch(r'(?:0|[1-9][0-9]*)(?:[.][0-9]+)? *',w):continue
  n+=1
  pick=max(cs,key=lambda c:np.dot(c['x'],a)+b)['word'] if cs else None
  base+=v==w
  exact+=pick==w
  fix+=pick==w and v!=w
  loss+=pick!=w and v==w
 out[name]=dict(rows=n,combined=base,ranked=exact,fixes=fix,breaks=loss)
print(out)
Path(__file__).with_name('rank.json').write_text(json.dumps(out,indent=2)+'\n')
