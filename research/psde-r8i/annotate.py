"""Recover actual printed text boxes from frozen synthetic render calls, byte-verify photos."""
import sys,json,runpy,hashlib,inspect
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(sys.argv[1]).resolve();folder=root/'tests/acceptance/m4/fixtures'
out={};calls=[]
origtext=ImageDraw.ImageDraw.text;origsave=Image.Image.save
sig=inspect.signature(origtext)
def trace(self,*args,**kwargs):
 b=sig.bind(self,*args,**kwargs);b.apply_defaults();a=b.arguments
 s=a['text'];xy=a['xy']
 if isinstance(s,str) and s:
  # All relevant generators use single-line text with a known anchor.
  opts={k:a[k] for k in ('font','anchor','spacing','align','direction','features','language','stroke_width','embedded_color') if k in a}
  box=self.textbbox(xy,s,**opts)
  calls.append(dict(text=s,box=[float(v)/2.5 for v in box]))
 return origtext(self,*args,**kwargs)
def save(self,fp,*args,**kwargs):
 r=origsave(self,fp,*args,**kwargs)
 try:p=Path(fp)
 except TypeError:return r
 if p.suffix=='.jpg' and p.name.startswith(('r8c-','r8d-','r8e-')):
  out[p.stem]=list(calls);calls.clear()
 return r
files=[*folder.glob('r8c-*.jpg'),*folder.glob('r8d-*.jpg'),*folder.glob('r8e-*.jpg')]
assert len(files)==32,len(files)
hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
ImageDraw.ImageDraw.text=trace;Image.Image.save=save
try:
 for name in ('r8c','r8d','r8e'):
  calls.clear()
  sys.argv=[str(root/'research'/('psde-'+name)/'fixtures.py'),str(root)]
  runpy.run_path(sys.argv[0],run_name='__main__')
finally:
 ImageDraw.ImageDraw.text=origtext;Image.Image.save=origsave
assert hashes=={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files},'Annotation replay changed photographic pixels'
assert len(out)==32 and all(out.values()),len(out)
# output path supplied via environment, because runpy generator needs its own argv
import os
Path(os.environ['R8I_ANNOTATIONS']).write_text(json.dumps(out))
print('R8I_ANNOTATIONS '+json.dumps(dict(images=len(out),byte_identical=True,text_calls=sum(map(len,out.values())))),flush=True)
