import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {join} from 'node:path';
import assert from 'node:assert/strict';
import {labelTokens,labelFor} from '../../../app/src/mirage/advice.js';
import {gateLabel,agreementLabel} from '../../../app/src/ocr/evidence.js';
import {minimumAssignment} from '../../../app/src/r8/association.js';
const read=f=>JSON.parse(readFileSync(f,'utf8')),root=process.argv[2],base=process.argv[3],fresh=process.argv[4];
const pages=new Map([...read(join(base,'product-pages.json')),...read(join(fresh,'product-pages.json'))].map(p=>[p.family,p]));
const data=new Map([...read(join(base,'product-evidence.json')),...read(join(fresh,'product-evidence.json'))].map(p=>[p.family,p]));
function files(d){return readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(d,e.name)):[join(d,e.name)])}
const labels=(a)=>labelTokens(a.text,{x:a.bounds[0],y:a.bounds[1],width:a.bounds[2]-a.bounds[0],height:a.bounds[3]-a.bounds[1]});
const unique=(a)=>{const v=[...new Set(a.map(t=>t.key))];return v.length===1?a[0]:null;};
function associateTokens(tokens,groups,g){
 const kind=g.kind===1?'mc':'nr';
 return unique(tokens.filter(t=>labelFor([t],g.bounds,kind)===t&&groups.filter(h=>h.kind===g.kind&&labelFor([t],h.bounds,kind)===t).length===1));
}
function match(g,refs){
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const hits=[];
 for(const [id,points] of refs){
  if(id.startsWith(g.kind===1?'NR':'MC'))continue;
  const d=g.points.map(p=>points.map(q=>dist(p,q))),pairs=minimumAssignment(d.map(row=>row.map(v=>v<=3?v:1e6+v))).filter(([i,j])=>d[i][j]<=3);
  if(Math.min(pairs.length/g.points.length,pairs.length/points.length)>=.8)hits.push(id);
 }
 return hits.length===1?hits[0]:null;
}
const totals={},details=[],seen=new Set();
for(const f of files(root).filter(f=>/\/ocr-tiny-.*\.json$/.test(f))){
 const q=read(f);assert(q.completed&&!q.externalRequests.length);
 for(const p of q.rows){
  assert(!seen.has(q.browser+'/'+p.family));seen.add(q.browser+'/'+p.family);
  const row=data.get(p.family),page=pages.get(p.family),gs=row.reviewGroups.filter(g=>g.points.length),refs=new Map();
  for(const t of page.truth){if(!refs.has(t.item))refs.set(t.item,[]);refs.get(t.item).push([t.x,t.y]);}
  const all=p.arms.filter(a=>a.arm==='rectified-whole').flatMap(labels),guided=p.arms.filter(a=>a.arm==='geometry-guided').flatMap(labels);
  // Decisions precede use of physical truth, including invalidPrint.
  const predictions=gs.map((g,i)=>{
   const j=row.reviewGroups.indexOf(g),whole=associateTokens(all,gs,g),cluster=associateTokens(guided,gs,g),rec=associateTokens(p.arms.filter(a=>a.arm==='rec-1'&&a.group===j).flatMap(labels),gs,g),local=associateTokens(p.arms.filter(a=>a.arm==='nr-local'&&a.group===j).flatMap(labels),gs,g),upper=associateTokens(p.arms.filter(a=>a.arm==='nr-upper'&&a.group===j).flatMap(labels),gs,g);
   const hybrid=g.kind===1?rec:whole,fast=g.kind===1?rec:local,dual=g.kind===1?agreementLabel(rec,cluster):agreementLabel(local,upper);
   const guarded=gateLabel(dual,g,gs,row.native,row.locks);
   return {whole,cluster,rec,local,upper,hybrid,fast,dual,guarded:guarded.status==='measured-label'?guarded.token:null,gate:guarded.status};
  });
  const matches=gs.map(g=>match(g,refs)),dups=new Set(matches.filter((m,i)=>m&&matches.indexOf(m)!==i));
  for(const arm of ['whole','cluster','rec','local','upper','hybrid','fast','dual','guarded']){
   const ids=new Map();predictions.forEach((v,i)=>{if(v[arm]){const k=v[arm].key;ids.set(k,(ids.get(k)??0)+1)}});
   for(let i=0;i<gs.length;i++){
    const g=gs[i],m=dups.has(matches[i])?null:matches[i],t=predictions[i][arm],accepted=t&&ids.get(t.key)===1;
    const invalid=m&&page.invalidPrint.includes(m),status=!accepted?'missing':!m?'unmatched-suggestion':invalid?'invalid-print-suggestion':t.key===(g.kind===1?'number:':'nr:')+m.slice(2)?'correct':'wrong';
    const key=[q.browser,p.partition,g.kind===1?'mc':'nr',arm].join('/'),c=totals[key]??={};
    c[status]=(c[status]??0)+1;if(m&&!invalid)c.matched=(c.matched??0)+1;
    details.push({browser:q.browser,family:p.family,partition:p.partition,group:i,kind:g.kind,arm,match:m,status,invalid,gate:predictions[i].gate,token:accepted?t.key:null});
   }
  }
 }
}
assert.equal(seen.size,106);
const safety=details.filter(d=>d.arm==='guarded'&&['wrong','invalid-print-suggestion','unmatched-suggestion'].includes(d.status));
const report={totals,safety,details,decision:safety.length?'retain-existing-ocr; teacher-reviewed-only':'guarded-suggestions-candidate; teacher-confirmation-still-required'};
writeFileSync('ocr-r5-summary.json',JSON.stringify(report));console.log('OCR_R5_SUMMARY '+JSON.stringify({totals,safety,decision:report.decision}));
