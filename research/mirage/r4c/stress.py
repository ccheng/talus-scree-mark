"""Regenerate paired stress captures without changing frozen R4A files.
Same layouts, independently generated faint graphite and multiple-mark controls.
"""
import sys
from pathlib import Path
source=Path('research/mirage/r4/fresh.py').read_text()
source=source.replace("P.OUT=Path('tests/acceptance/m4/fixtures')","P.OUT=Path('tests/acceptance/m4/fixtures/r4c-stress')")
anchor="  scans.append(dict(role='key' if k==0 else 'student',capture=capture(filled,'key' if k==0 else 'student-'+str(k),i+k+1),truth=facts))"
assert source.count(anchor)==1
source=source.replace(anchor,anchor+'''
  if k:
   weak=im.copy();wd=ImageDraw.Draw(weak)
   for b in blocks:
    for it in b['items']:
     groups=[it['choices']] if it['kind']=='mc' else [s['choices'] for s in it['slots']]
     for g,ch in zip(groups,v[it['id']] or ''):
      if ch==' ':continue
      c=next(c for c in g if c['symbol']==ch);x,y,r=c['x'],c['y'],c['radius']
      shade=135+((i+ord(ch)+k)%5)*16
      wd.ellipse(P.scaled((x-.60*r,y-.57*r,x+.66*r,y+.63*r)),fill=(shade,shade,shade))
   stressfacts=[dict(t) for t in facts]
   if k==2:
    it=next(it for b in blocks if b['kind']=='mc' for it in b['items'] if v[it['id']])
    c=next(c for c in it['choices'] if c['symbol']!=v[it['id']])
    P.outline(wd,c,.76,mark=True)
    next(t for t in stressfacts if t['id']==it['id']).update(state='multiple',rawText=None,review=True)
   scans.append(dict(role='stress-faint' if k==1 else 'stress-multiple',capture=capture(weak,'stress-'+str(k),i+k+2),truth=stressfacts))
''')
exec(compile(source,'r4c-stress-generated','exec'))
