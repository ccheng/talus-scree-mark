"""Paired R4 decision using exactly the valid geometrically matched R3 labels.
Uses frozen prior per-label outcomes; no claim that truth-anchor scoring equals
production candidate association. A candidate must survive both safety and speed.
No automatic integration or release."""
import json,sys,statistics
from pathlib import Path
from collections import Counter,defaultdict
a=json.loads(Path(sys.argv[1]).read_text());m=json.loads(next(Path(sys.argv[2]).rglob('mirage-r3-summary.json')).read_text())
baseline={(d['browser'],d['family'],g['truth']):g['outcomes'] for d in m['details'] for g in d['groups'] if g['truth'] and g['outcomes']['mirage']!='invalid-print-suggestion'}
old={(d['browser'],d['family']):d for d in m['details']}
rows=[];eligible=[]
for variant in ['tiny','small','v5']:
 for arm in ['rectified-whole','geometry-guided','rec-1','rec-6','hybrid']:
  passed=True;total=0
  for browser in ['chromium','webkit']:
   for partition in ['development','heldout']:
    ds=[d for d in a['details'] if (d['variant'],d['arm'],d['browser'],d['partition'])==(variant,arm,browser,partition)]
    c=Counter()
    for d in ds:
     for l in d['labels']:
      b=baseline.get((browser,d['family'],l['id']))
      if l['invalid']:
       if l['status']!='missing':c['invalidPrintSuggestions']+=1
       continue
      if b is None:continue
      c['matched']+=1;c[l['status']]+=1
      for key in ['mirage','existing-evidence']:
       if b[key]=='correct':c[key+'Correct']+=1
       if b[key]=='correct' and l['status']!='correct':c[key+'Lost']+=1
       if b[key]!='correct' and l['status']=='correct':c[key+'Gained']+=1
    ms=statistics.median(d['ms'] for d in ds);oldms=statistics.median(old[browser,d['family']]['mirageMs'] for d in ds)
    # No wrong or invalid confident suggestion; noninferior exact label coverage,
    # plus at least 25% warm inference speed improvement. Both partitions/browsers.
    gate=c['matched']>0 and c['correct']>=c['mirageCorrect'] and c['wrong']==0 and c['invalidPrintSuggestions']==0 and ms<=.75*oldms
    passed=passed and gate;total+=c['correct']
    rows.append(dict(variant=variant,arm=arm,browser=browser,partition=partition,counts=dict(c),medianMs=ms,mirageMedianMs=oldms,gate=gate))
  if passed:eligible.append(dict(variant=variant,arm=arm,correct=total))
report=dict(rows=rows,eligible=sorted(eligible,key=lambda v:-v['correct']),decision='candidate-for-product-qualification' if eligible else 'retain-mirage',note='Truth-anchor scoring is retrospective; actual product adapter association and physical testing still required.')
Path('rapidocr-decision.json').write_text(json.dumps(report,indent=2));print('OCR_R4_DECISION '+json.dumps(report))
