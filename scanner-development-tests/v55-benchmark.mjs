import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadBank,discoverNative,outlines} from '../alberta-scanner-test/src/psa-mc/raster.js';
import {loadSVM} from '../alberta-scanner-test/src/psa-nr/svm.js';
import {discoverPageNumerical} from '../alberta-scanner-test/src/psa-nr/verifier.js';
import {pagePsaProposals} from '../alberta-scanner-test/src/psa-nr-discovery.js';
import {readBubbleRegions,readScannerNumerical,readScannerNumericalJoint} from '../alberta-scanner-test/src/marks-d9jk2.js';
import {fitGridAffine} from '../alberta-scanner-test/src/scanner-grid-fit.js';
import {scannerPageRows,alignMarkedScannerPages,corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {recoverScannerTargets} from '../alberta-scanner-test/src/scanner-targeted-recovery.js';
import {filterValidatedRows,rebuildLanes} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {witnessMissing} from './v56-raster-probe.mjs';
const probe=process.argv.includes('--raster-probe');
const asset=name=>readFileSync(new URL('../alberta-scanner-test/assets/'+name,import.meta.url));
const bank=loadBank(JSON.parse(asset('psa-mc/glyph-bank.json')),asset('psa-mc/glyph-bank.f32'));
const svm=loadSVM(JSON.parse(asset('psa-nr/svm-meta.json')),asset('psa-nr/svm.f64'));
const mc=Array.from({length:17},(_,i)=>({kind:'mc',id:'MC'+(i+1),choices:Array.from('ABCD',(symbol,j)=>({symbol,x:90+j*18,y:85+17*i,radius:4}))}));
const nr={kind:'nr',id:'NR1',slots:Array.from({length:4},(_,j)=>({id:String(j),choices:Array.from('0123456789'+(j===1||j===2?'.':''),symbol=>({symbol,x:324+16*j,y:symbol==='.'?89:100+Number(symbol)*11,radius:3.5}))}))};
const items=[...mc,nr],scale=2.4,page={width:612,height:792};
const frame=(dx,dy)=>[scale,0,dx,0,scale,dy,0,0,1];
const report={};
for(const split of ['development','heldOut']){
 let seed=split==='development'?173:8917;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const samples=[],witnessed=[];
 const totals=report[split]={};
 const trace=totals.discovery={rawRows:0,complete:0,numbered:0,header:0,gridProposals:0};
 for(let n=0;n<4;n++){
  const dx=n*2-3,dy=4-n*2,blur=n*.35;
  const answers=['','AC',...mc.slice(2).map(()=> 'ABCD'[Math.floor(random()*4)]),['1111','1.25','22.2','34  '][n]];
  const values=execFileSync('python3',[fileURLToPath(new URL('v55-render.py',import.meta.url))],{input:JSON.stringify({items,answers,dx,dy,blur}),maxBuffer:4000000});
  const gray={values,width:1469,height:1901};
  const rings=probe?[]:outlines(values,1469,1901,{marked:true});
  const pairs=[];
  for(const item of mc)for(const p of item.choices){
   const hits=rings.filter(([x,y])=>Math.hypot(x/scale-p.x,y/scale-p.y)<4);
   if(hits.length===1)pairs.push({row:item.id,from:p,to:{x:hits[0][0]/scale,y:hits[0][1]/scale}});
  }
  const fit=fitGridAffine(pairs,{tolerance:.85});
  const auto=discoverNative(values,1469,1901,bank);
  const rows=scannerPageRows({scale,mc:auto});
  samples.push({index:n+1,rows,rings:rings.map(([x,y,r])=>({x:x/scale,y:y/scale,radius:r/scale}))});
  if(probe){
   samples.at(-1).truth={dx,dy};
   const improved=witnessMissing(gray,rows,scale);
   witnessed.push({...samples.at(-1),rows:improved});
   trace.witnesses=(trace.witnesses??0)+improved.reduce((n,r,i)=>n+r.observed-rows[i].observed,0);
   continue;
  }
  trace.rawRows+=rows.length;
  trace.complete+=rows.filter(r=>r.observed===4).length;
  trace.numbered+=rows.filter(r=>r.number).length;
  trace.header+=rows.filter(r=>r.header).length;
  const discovered=rows.filter(r=>r.header&&r.number&&!r.conflict&&r.observed===4&&rows.filter(q=>q.number===r.number).length===1)
   .map(r=>({id:'MC'+r.number,kind:'mc',choices:r.points.map((p,i)=>({...p,symbol:'ABCD'[i]}))}));
  trace.threeOrMore=(trace.threeOrMore??0)+rows.filter(r=>r.observed>=3&&r.header&&r.number&&!r.conflict).length;
  trace.uniqueComplete=(trace.uniqueComplete??0)+discovered.length;
  const grids=pagePsaProposals(discoverPageNumerical(values,1469,1901,svm),page);
  trace.gridProposals+=grids.length;
  if(grids.length===1&&grids[0].usable&&!grids[0].incomplete&&grids[0].block)discovered.push(grids[0].block.items[0]);
  const read=(m,layout)=>readBubbleRegions(gray,m,layout);
  const modes={A:read(frame(dx,dy),items),B:fit.status==='fit'?read(fit.matrix.map((v,i)=>i<6?v*scale:v),items):[],C:read(frame(0,0),discovered)};
  // Paired stress control for the cost of an explicit identity veto.
  modes.D=modes.C;
  modes.sameSymbol=readScannerNumerical(gray,frame(dx,dy),[nr]);
  modes.joint=readScannerNumericalJoint(gray,frame(dx,dy),[nr]);
  for(const [mode,observations] of Object.entries(modes))items.forEach((item,i)=>{
   if(mode.length>1&&item.kind!=='nr')return;
   const t=totals[mode+'_'+item.kind]??={total:0,missing:0,review:0,multipleFlag:0,vetoedCorrect:0,correct:0,wrong:0};
   t.total++;
   const o=observations.find(q=>q.id===item.id);
   if(!o||o.status==='unreadable'){t.missing++;return;}
   if(o.review){t.review++;if(i===1&&o.status==='multiple')t.multipleFlag++;return;}
   const correct=(o.rawText??'')===answers[i];
   if(mode==='D'&&n===2){if(correct)t.vetoedCorrect++;t.review++;return;}
   t[correct?'correct':'wrong']++;
  });
 }
 const aligned=alignMarkedScannerPages(samples,page);
 const check=corroborateScannerMc(aligned,page);
 // Known exclusion is an experimental control, never supplied to C.
 const grids=[{bounds:{x:315,y:80,width:67,height:135},items:[nr]}];
 const filtered=filterValidatedRows(aligned,grids);
 const trial=filterValidatedRows(rebuildLanes(aligned,grids,{},true),grids);
 const probes={exclusion:corroborateScannerMc(filtered,page,grids),
  targeted:corroborateScannerMc(filtered,page,grids,{recover:recoverScannerTargets}),
  structural:corroborateScannerMc(trial,page,grids,{recover:recoverScannerTargets})};
 if(probe){
  const assisted=alignMarkedScannerPages(witnessed,page);
  probes.raster=corroborateScannerMc(filterValidatedRows(assisted,grids),page,grids,{recover:recoverScannerTargets});
  probes.withoutExclusion=corroborateScannerMc(filterValidatedRows(assisted,[]),page,[],{recover:recoverScannerTargets});
  const {dx,dy}=samples[0].truth;
  const errors=(probes.raster.blocks??[]).flatMap(b=>b.items.flatMap(item=>
   item.choices.map((q,i)=>{
    const p=mc.find(r=>r.id===item.id)?.choices[i];
    return p?Math.hypot(q.x-p.x-dx/scale,q.y-p.y-dy/scale):Infinity;
   })));
  totals.geometry={sites:errors.length,withinOnePoint:errors.filter(v=>v<=1).length,maximum:errors.length?Math.max(...errors):null};
  totals.discovery={witnesses:trace.witnesses,aligned:assisted.length};
 }
 totals.controls=Object.fromEntries(Object.entries(probes).map(([k,v])=>[k,{status:v.status,reason:v.reason,
  clusters:v.stats.clusters,accepted:v.stats.finalAccepted??v.stats.accepted,pending:v.stats.unresolved}]));
 totals.consensus={aligned:aligned.length,status:check.status,reason:check.reason,stats:check.stats};
}
console.log(JSON.stringify(report,null,2));
