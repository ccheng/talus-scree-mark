import test from 'node:test';
import assert from 'node:assert/strict';
import {promoteScannerMc,evaluateScannerMc,compareScannerNumerical,thresholds} from '../alberta-scanner-test/src/marks-d9jk2.js';

const I=[1,0,0,0,1,0,0,0,1];
const mc={id:'MC1',kind:'mc',choices:'ABCD'.split('').map((symbol,i)=>({symbol,x:22+i*26,y:20,radius:8}))};
const nr=Array.from({length:2},(_,i)=>({id:'NR'+(i+1),kind:'nr',slots:Array.from({length:4},(_,j)=>({id:'S'+j,choices:[...'0123456789',...(j===1||j===2?['.']:[])].map((symbol,k)=>({symbol,x:20+(i*4+j)*27,y:48+k*25,radius:8}))}))}));
const all=[...mc.choices,...nr.flatMap(i=>i.slots.flatMap(s=>s.choices))];
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
function raster(fills=[],options={}){
 const width=240,height=325,values=new Uint8Array(width*height).fill(245);
 for(const c of all)for(let y=c.y-11;y<=c.y+11;y++)for(let x=c.x-11;x<=c.x+11;x++){
  const dx=x-c.x,dy=y-c.y,d=Math.hypot(dx,dy)/c.radius;
  if(d>=.83&&d<=1.13&&c!==options.missing)values[y*width+x]=25;
  if(nr.some(i=>i.slots.some(s=>s.choices.includes(c)))){
   const gx=Math.floor((dx+3)/2),gy=Math.floor((dy+5)/2);
   if(c.symbol==='.'?Math.abs(dx)<=1&&Math.abs(dy-2)<=1:gx>=0&&gx<3&&gy>=0&&gy<5&&glyphs[Number(c.symbol)][gy*3+gx]==='1')values[y*width+x]=25;
  }
  const fill=fills.find(f=>f.c===c);
  if(fill&&d<=.76)values[y*width+x]=fill.gray??25;
 }
 return {width,height,values};
}
const mark=(i,j,d,gray)=>({c:nr[i].slots[j].choices.find(c=>c.symbol===d),gray});
const mcPrimary=(status,rawText,review=false)=>({id:'MC1',kind:'mc',status,rawText,review,inferred:'D',confidence:.99,choices:mc.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))});
const nrPrimary=i=>({id:i.id,kind:'nr',status:'ambiguous',rawText:null,review:true,slots:i.slots.map(s=>({choices:s.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))}))});






import {gradeScan} from '../alberta-scanner-test/src/grading.js';
import {captureReading,attachBatchEvidence,recognitionAuditCsv,csvCell} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const template={id:'t',revision:1,items:[{id:'MC1',kind:'mc',choices:[...'ABCD']},...nr.map(i=>({id:i.id,kind:'nr',slots:i.slots.map(s=>s.choices.map(c=>c.symbol))}))]};
const key={template,answers:{MC1:'A',NR1:'12',NR2:'7'}};
const grade=items=>gradeScan({template,observation:{items},history:[]},key);
const synthetic=(second=185)=>raster([{c:mc.choices[0]},{c:mc.choices[2],gray:second}]);
const nrReads=()=>compareScannerNumerical(raster([mark(0,0,'1'),mark(0,1,'2'),mark(1,0,'7')]),nr,nr.map(nrPrimary),[],null,{promote:true});
const checks=[
 ['MC threshold constants unchanged',()=>assert(JSON.stringify(thresholds)===JSON.stringify({maximumBlankFill:.105,minimumClearFill:.265,maximumRivalFill:.144,minimumSeparation:.15,minimumOutlineContrast:28,minimumOutlineSupport:.5}))],
 ['real raster MC multiple scores exactly equal decision reader',()=>{const p=mcPrimary('ambiguous',null,true),img=synthetic(175),r=promoteScannerMc(img,mc,p),actual=evaluateScannerMc(img,mc,p).reading;assert(r.status==='multiple'&&r.review&&r.rawText===null);assert(r.bubbleAudit[0].groups[0].choices.every((c,j)=>c.score===actual.choices[j].score));assert(r.bubbleAudit[0].groups[0].margin===actual.margin);}],
 ['real raster competing mark preserved as provisional',()=>{const r=promoteScannerMc(synthetic(200),mc,mcPrimary('ambiguous',null,true));assert(r.review&&r.reasons[0]==='competing-mark'&&r.rawText===null);}],
 ['all options listed in review reason with actual scores',()=>{const r=promoteScannerMc(synthetic(175),mc,mcPrimary('ambiguous',null,true)),g=attachBatchEvidence(grade([r]),[r]);const reason=g.items[0].reason;assert(reason.includes('multiple-marks')&&reason.includes('ink-fill')&&reason.includes('separation=')&&[...'ABCD'].every(s=>reason.includes(s+'=')));}],
 ['accepted MC keeps answer and grade',()=>{const r=promoteScannerMc(raster([{c:mc.choices[0]}]),mc,mcPrimary('ambiguous',null,true));const g=attachBatchEvidence(grade([r]),[r]);assert(r.rawText==='A'&&!r.review&&g.items[0].points===1&&g.items[0].reason===''&&g.items[0].bubbleAudit[0].groups[0].choices.length===4);}],
 ['missing MC geometry is unavailable not zero',()=>{const p=mcPrimary('ambiguous',null,true);p.choices[0].evidence.source.x=NaN;const r=promoteScannerMc(synthetic(),mc,p);assert(r.review&&r.bubbleAudit[0].groups[0].choices.every(c=>c.score===null));}],
 ['NR preserves every option across seven operational and experimental readers',()=>{const r=nrReads()[0];assert(!r.review&&r.rawText==='12  '&&r.bubbleAudit.length===7&&r.bubbleAudit.every(e=>e.groups.length===4&&e.groups.reduce((n,g)=>n+g.choices.length,0)===42));assert(r.bubbleAudit.filter(e=>e.selected).length===1);const m=r.bubbleAudit.find(e=>e.engine==='nr-glyph-mask');assert(m.groups[0].choices.find(c=>c.symbol==='1').signal>.265&&Number.isFinite(m.groups[0].choices.find(c=>c.symbol==='1').probability));}],
 ['NR multiple retains separate evidence but no accepted response',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,0,'2')]),nr,nr.map(nrPrimary),[],null,{promote:true})[0];assert(r.review&&r.rawText===null&&r.bubbleAudit.length===7&&r.bubbleAudit[4].engine==='nr-glyph-mask-tolerant'&&r.nrMaskRecovery?.accepted===false);const g=attachBatchEvidence(grade([r]),[r]);assert(g.items[1].reason.includes('slot 1')&&g.items[1].reason.includes('nr-glyph-mask'));}],
 ['decorating does not change grading fields or totals',()=>{const items=[promoteScannerMc(synthetic(175),mc,mcPrimary('ambiguous',null,true)),...nrReads()];const before=grade(items),after=attachBatchEvidence(before,items);assert(before.score===after.score&&before.denominator===after.denominator&&before.status===after.status&&before.pending===after.pending);assert(before.items.every((i,j)=>['id','raw','effective','status','keyed','pending','points','adjudication'].every(k=>i[k]===after.items[j][k])));}],
 ['detailed CSV contains all option-reader rows including accepted responses',()=>{const items=[promoteScannerMc(synthetic(175),mc,mcPrimary('ambiguous',null,true)),...nrReads()];const g=attachBatchEvidence(grade(items),items);const out=recognitionAuditCsv({results:[{page:1,grade:g}]});assert(out.split('\r\n').length===1+4+2*42*7+1&&out.includes('Model probability (uncalibrated)')&&out.includes('Glyph-adjusted signal')&&out.includes('"NR1"')&&out.includes('"MC1"'));}],
 ['allowlisted measurements exclude geometry and arbitrary contents',()=>{const r=captureReading('test',{status:'single',rawText:'secret-name',choices:[{symbol:'A',score:.9,quality:{usable:true,extra:'secret'},evidence:{source:{x:99,y:123}},pixels:[1,2]}]},[{choices:[{symbol:'A'}]}]);const j=JSON.stringify(r);assert(!j.includes('secret')&&!j.includes('source')&&!j.includes('pixels')&&r.response===null);}],
 ['CSV formula protection and quoting',()=>assert(csvCell('=1+1')==='"\'=1+1"'&&csvCell('a"b')==='"a""b"'&&csvCell(null)==='""')],
 ['aggregate JSON does not include bubble measurements or identifiers',()=>{const d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:[promoteScannerMc(synthetic(175),mc,mcPrimary('ambiguous',null,true)),...nrReads()]});const j=d.json();assert(!j.includes('bubbleAudit')&&!j.includes('MC1')&&!j.includes('NR1')&&!j.includes('probability')&&!j.includes('rawText'));}]
];
for(const [name,fn] of checks)test(name,fn);
