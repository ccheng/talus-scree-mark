import test from 'node:test';
import assert from 'node:assert/strict';
import {tolerantGlyphMask,qualifyNrMaskRecovery} from '../alberta-scanner-test/src/scanner-nr-mask-tolerance-v17.js';
import {alternativeReferencePlan,printOnlyFailure,mergeAffineRaster} from '../alberta-scanner-test/src/scanner-affine-reference-v16.js';
import {captureNrEvidence,attachBatchEvidence,recognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const offsets=[];for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(Math.hypot(x,y)<=6)offsets.push([x/8,y/8]);
const pattern=(shift=0,fill=0)=>offsets.map(([x,y])=>Math.abs(x-shift)<.07&&Math.abs(y)<.5?1:fill);
const site=(slot,p)=>({slot,symbol:'8',region:{radius:8},ink:{pattern:p,score:p.reduce((s,v)=>s+v,0)/p.length,paperFraction:p.filter(v=>v<=.22).length/p.length}});
const witnesses=[site('a',pattern()),site('b',pattern()),site('c',pattern())];
const reading=(raw='1234',field='signal')=>({status:'single',rawText:raw,review:false,slots:[...raw].map((d,j)=>({id:'s'+j,symbol:d===' '?null:d,status:d===' '?'blank':'single',review:false,choices:[...'0123456789.'].map(symbol=>({symbol,[field]:symbol===d?.8:.03}))}))});
const old=()=>{const r=reading();r.status='multiple';r.review=true;r.rawText=null;r.provisionalWrong=true;r.slots[0].status='multiple';r.slots[0].review=true;r.slots[0].symbol=null;r.slots[0].choices.find(c=>c.symbol==='8').signal=.38;return r;};
const inputs=()=>[{kind:'nr',review:true,status:'ambiguous',recognitionTrace:{}},reading('1234','score'),reading(),{status:'ambiguous',review:true},reading(),old(),reading()];
const failure=(reason='printed-content',extra={})=>({status:'retake',registration:{reasons:[reason],diagnostics:{registrationEvidence:{tiles:10,matched:9,contradicted:1,missing:0,bands:2,unobserved:0,displaced:0,unavailable:0,...extra}}}});
const checks=[
 ['expanded print halo rejects one-sample shifted printed stroke',()=>{const target=site('t',pattern(.125)),r=tolerantGlyphMask(target,[target,...witnesses],offsets);assert(r&&r.signal<.02&&r.kept>=12);}],
 ['dense actual added fill is still detected',()=>{const target=site('t',pattern(.125,.8)),r=tolerantGlyphMask(target,[target,...witnesses],offsets);assert(r&&r.signal>.75);}],
 ['target cannot witness its own print',()=>{const target=site('t',pattern());assert(!tolerantGlyphMask(target,[target,site('a',pattern())],offsets));}],
 ['two same-slot witnesses do not establish print cohort',()=>{const t=site('t',pattern());assert(!tolerantGlyphMask(t,[t,site('a',pattern()),site('a',pattern())],offsets));}],
 ['unavailable mask when printable area too small',()=>{const t=site('t',pattern()),p=offsets.map(([x,y],i)=>i%3===0?1:0);assert(!tolerantGlyphMask(t,[t,site('a',p),site('b',p)],offsets));}],
 ['sole old-mask false multiple recoverable with all agreeing strong readers',()=>assert(qualifyNrMaskRecovery(...inputs()).accepted)],
 ['legacy accepted result never reclassified',()=>{const a=inputs();a[5]=reading();assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['genuine multiple from another reader remains veto',()=>{const a=inputs();a[3]=old();assert(qualifyNrMaskRecovery(...a).reason==='contrary-evidence');}],
 ['unobservable and decisive disagreement still veto',()=>{const a=inputs();a[0].recognitionTrace.unobservable=true;assert(!qualifyNrMaskRecovery(...a).accepted);a[0].recognitionTrace.unobservable=false;a[3]=reading('9234');assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['tolerant mask must itself resolve every slot',()=>{const a=inputs();a[6].review=true;assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['disputed rival remains subject to stricter blank limit',()=>{const a=inputs();a[6].slots[0].choices.find(c=>c.symbol==='8').signal=.12;assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['ordinary nondisputed rival retains original threshold',()=>{const a=inputs();a[2].slots[1].choices.find(c=>c.symbol==='8').signal=.13;assert(qualifyNrMaskRecovery(...a).accepted);}],
 ['weak intended mark not recovered',()=>{const a=inputs();a[1].slots[0].choices.find(c=>c.symbol==='1').score=.4;assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['old mask decisive other-slot disagreement vetoes',()=>{const a=inputs();a[5].slots[1].symbol='9';assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['missing measurement refuses recovery',()=>{const a=inputs();a[6].slots[0].choices.pop();assert(!qualifyNrMaskRecovery(...a).accepted);}],
 ['print-only fallback requires no remaining geometry failures',()=>{assert(printOnlyFailure(failure()));assert(!printOnlyFailure(failure('printed-content',{unobserved:1})));assert(!printOnlyFailure(failure('structural-symbolic-contradiction')));assert(!printOnlyFailure(failure('printed-content',{missing:1})));}],
 ['alternative construction and validation exclude target',()=>{const a=[1,5,9,12,16].map(index=>({index})),p=alternativeReferencePlan(16,a,5);assert(p&&p.construction.length===4&&p.held.length===3&&p.held.every(i=>i!==5&&!p.construction.some(v=>v.index===i)));assert(!alternativeReferencePlan(16,a,1));}],
 ['third brightest retains recurring dark print against isolated bright noise',()=>{const a={width:1,height:1,values:new Uint8Array([20])},high=a.values.slice(),second=new Uint8Array(1),third=new Uint8Array(1),counts=new Uint8Array([1]);for(const v of [20,20,255,255])mergeAffineRaster(a,{...a,values:new Uint8Array([v])},[1,0,0,0,1,0,0,0,1],high,second,counts,third);assert(second[0]===255&&third[0]===20);}],
 ['accepted NR recovery evidence remains distinct and traceable',()=>{const a=inputs(),primary={...a[0],id:'NR1',slots:a[1].slots},e=captureNrEvidence(primary,a[4],a[1],a[2],a[3],a[5],a[6],true);assert(e.length===5&&e.find(v=>v.engine==='nr-glyph-mask-tolerant').selected&&e.find(v=>v.engine==='nr-glyph-mask').status==='multiple');const raw={...primary,rawText:'1234',status:'single',review:false,nrMaskRecovery:{accepted:true,reason:'glyph-mask-tolerance-recovery'},bubbleAudit:e};const g=attachBatchEvidence({items:[{id:'NR1',raw:'1234',pending:false,points:1,reason:''}]},[raw]);assert(g.items[0].recovered&&g.items[0].reason.includes('glyph-mask-tolerance-recovery'));assert(recognitionAuditCsv({results:[{page:1,grade:g}]}).includes('nr-glyph-mask-tolerant'));}],
 ['aggregate recovery diagnostics preserve privacy',()=>{const d=createScannerDiagnostics('12345678');d.printAlternative({held:3,read:3,construction:5,qualified:true});d.printRecovery(true);d.studentReading({status:'read',items:[{kind:'nr',id:'NR999',review:false,nrMaskRecovery:{accepted:true,reason:'glyph-mask-tolerance-recovery'}}]});const j=JSON.parse(d.json());assert(j.recognitionRevision==='D9k4s-v19'&&j.printRecovery.accepted===1&&j.printAlternative.qualified&&j.studentRecognition.nrMaskRecovery.accepted===1&&!d.json().includes('NR999'));}]
];
for(const [name,fn] of checks)test(name,fn);
