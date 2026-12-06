"""B2 contextual OCR and retrospective paired scoring.
Tesseract is an offline experimental reference, not a production dependency.
No oracle, family names, expected counts or fixture headings enter decisions.
"""
import sys,json,re,subprocess
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageOps
root=Path(__file__).resolve().parents[2]
def read(p):return json.loads(Path(p).read_text())
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
P=imp('plan',root/'research/psde-r8g/plan.py')
out=Path(sys.argv[2]);rasters=Path(sys.argv[3])
pages={p['family']:p for p in read(sys.argv[1])}
res={r['family']:r for r in read(out/'residual-reconstructed.json')}
rows=read(out/'r8m-b2-evidence.json')
# Explicit contextual exclusions only. A generic "example" or "sample"
# alone is insufficient. Missing/uncertain text cannot establish exclusion.
negative=re.compile(r'\b(?:do not (?:mark|score|grade)|not (?:a response|scored|graded|for scoring|for marking)|(?:worked )?example\s*[-: ]+\s*(?:only|not)|sample only|reference only)\b')
def normalize(s):return re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
def heading(im,b,scale):
 # Crop above the digit lattice, including the heading above writing frames.
 # Horizontal crop bounded to local bank; no whole-page negative keyword scan.
 x=b['x'];y=b['y'];w=b['width']
 box=(max(0,round((x-20)*scale)),max(0,round((y-78)*scale)),min(im.width,round((x+max(w+65,180))*scale)),min(im.height,round((y-12)*scale)))
 if box[2]<=box[0] or box[3]<=box[1]:return []
 crop=ImageOps.autocontrast(im.crop(box)).resize(((box[2]-box[0])*2,(box[3]-box[1])*2))
 import io
 f=io.BytesIO();crop.save(f,format='PNG')
 texts=[]
 for mode in (6,11):
  p=subprocess.run(['tesseract','stdin','stdout','--psm',str(mode)],input=f.getvalue(),capture_output=True,check=True)
  texts.append(normalize(p.stdout.decode('utf8','replace')))
 return texts
def semantic(row):
 sites=[s for l in row['lockEvidence'] for s in l['sites']]
 if not row['locked']:return 'no-lock'
 if not sites or any(not l['sites'] for l in row['lockEvidence']):return 'incomplete-provenance'
 if any(not s['localized'] for s in sites):return 'spatial-disagreement'
 if any(str(s['expected'])!=str(s['nearest']['v']['expected']) for s in sites):return 'competing-row-association'
 if all(s['nearest']['v']['whole']==str(s['expected']) and str(s['expected']) in s['nearest']['v']['psa'] for s in sites):return 'two-reader-agreement'
 return 'unresolved-symbol-evidence'
# Freeze decisions before consulting truth. Do not release any locks.
for r in rows:
 p=pages[r['family']]
 with Image.open(rasters/p['rasterFile']) as im:
  texts=heading(im,r['bounds'],p['rasterScale'])
 hits=[bool(negative.search(t)) for t in texts]
 r['contextText']=texts
 r['context']= 'explicit-negative' if len(hits)==2 and all(hits) else 'possible-negative' if any(hits) else 'no-explicit-negative'
 r['semanticDisposition']=semantic(r)
 r['reviewDisposition']='context-exclusion-proposed' if r['context']=='explicit-negative' else 'locked-review' if r['locked'] else 'ordinary-review'
 assert not r['automaticAcceptance'] and r['lockRetained']
# Score only now. Oracle identifies matched, invalid print and false separately.
fresh={p['family']:set(p.get('invalidPrint',[])) for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
counts=Counter();details=[]
for r in rows:
 f=r['family'];p=pages[f];g=res[f]['groups'];i=r['index'];base=P.detail(g,p)['records'][i]
 cls='invalid' if base.get('truth_id') in fresh.get(f,set()) else 'genuine' if base['status']=='matched' else 'false'
 counts['context/'+r['context']+'/'+cls]+=1
 counts['semantic/'+r['semanticDisposition']+'/'+cls]+=1
 score=None
 if r['candidate']:
  trial=list(g);trial[i]=r['candidate'];score=P.detail(trial,p)['records'][i]
  if not r['baselineMapped']:
   counts['alternative/'+('measured' if r['recovery'] else 'native')+'/'+cls+'/'+score.get('symbols','unmatched')]+=1
   counts['alternative-geometry/'+cls+'/'+str(score.get('geometry_pass',False))]+=1
 if not r['baselineMapped'] or cls!='genuine' or r['locked']:
  print('R8M_B2_CASE '+json.dumps(dict(family=f,index=i,classification=cls,baselineMapped=r['baselineMapped'],context=r['context'],text=r['contextText'],semantic=r['semanticDisposition'],lockSites=sum(len(l['sites']) for l in r['lockEvidence']),recovery=r['recovery']['reason'] if r['recovery'] else None,trialCounts=[(t['offset'],t['measured']) for t in r['recovery']['trials']] if r['recovery'] else [],alternativeSymbols=score.get('symbols') if score else None,alternativeGeometry=score.get('geometry_pass') if score else None),default=lambda v:v.item()),flush=True)
 details.append(dict(**r,classification=cls,baselineScore=base,alternativeScore=score))
assert len(res)==41
result=dict(counts=dict(counts),rows=details,automaticAcceptance=False,lockRelease=False,baselineUnchanged=True,ocrReferenceOnly=True)
(out/'r8m-b2-results.json').write_text(json.dumps(result,indent=2,default=lambda v:v.item()))
print('R8M_B2_SUMMARY '+json.dumps(dict(counts)),flush=True)
