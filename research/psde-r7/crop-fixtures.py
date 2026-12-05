"""Freeze matched ideal and native proposed crop arms. Score with truth only after native candidate generation."""
import json,sys,pathlib,math
from PIL import Image
folder=pathlib.Path(sys.argv[1]);native=json.loads(pathlib.Path(sys.argv[2]).read_text())
source=json.loads((folder/'cases.json').read_text());byid={c['id']:c for c in source};out=[]
def overlap(a,b):
 return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def area(a):return max(0,a[2]-a[0])*max(0,a[3]-a[1])
def crop(id,arm,tag,box,pred=None,pad=True):
 c=byid[id];im=Image.open(folder/c['file'])
 a,b,d,e=box;w=d-a;h=e-b
 # Fixed 25% margin, minimum 20px, extended around thin MC rows.
 px=max(20,w*.25) if pad else 0;py=max(20,h*.25,min(w*.12,80)) if pad else 0
 q=[max(0,math.floor(a-px)),max(0,math.floor(b-py)),min(im.width,math.ceil(d+px)),min(im.height,math.ceil(e+py))]
 assert q[2]>q[0] and q[3]>q[1],q
 expected=[];partial=[]
 for t in c['expected']:
  ratio=overlap(q,t['box'])/area(t['box'])
  if ratio>=.95:
   a,b,d,e=t['box'];expected.append({**t,'box':[a-q[0],b-q[1],d-q[0],e-q[1]]})
  elif ratio>.05:partial.append({'kind':t['kind'],'coverage':ratio})
 name=f'{id}-{arm}-{tag}';im=im.crop(q);im.save(folder/(name+'.png'))
 out.append({'id':name,'file':name+'.png','width':im.width,'height':im.height,'expected':expected,'partial':partial,'source':id,'arm':arm,'crop':q,'native':pred})
for id in ['fresh-1','fresh-3']:
 c=byid[id]
 for k in ['MC','NR']:
  t=next(t for t in c['expected'] if t['kind']==k);crop(id,'oracle',k.lower(),t['box'])
for n in native:
 # Select first native MC and NR by geometry, plus last MC on fresh-3.
 # No truth-based selection or correction. Missing type is reported, not replaced.
 for k in ['MC','NR']:
  group=[v for v in n['candidates'] if v['kind']==k]
  if group:
   for i in ([0,-1] if n['id']=='fresh-3' and k=='MC' and len(group)>1 else [0]):
    p=group[i];crop(n['id'],'native',k.lower()+('last' if i==-1 else 'first'),p['box'],p)
crop('negative','negative','rectangle',[30,80,570,220],pad=False)
crop('negative','negative','isolated-circle',[65,290,115,350],pad=False)
# Include unlabelled positive control; no printed glyphs.
crop('unlabelled-nr','oracle','nr',byid['unlabelled-nr']['expected'][0]['box'])
assert len(out)>=7
(folder/'cases.json').write_text(json.dumps(out,indent=2))
print('R7_CROP_MANIFEST '+json.dumps([{'id':c['id'],'expected':len(c['expected']),'partial':c['partial'],'native':c['native']} for c in out]))
