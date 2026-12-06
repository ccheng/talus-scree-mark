// R8m B2: measured structural alternatives and lock-site evidence.
// No fixture oracle, expected counts, or lock release in this stage.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {toGrayImage,grayAt} from '../../app/src/omr-image.js';
import {project} from '../../app/src/projective.js';
import {fitRing,ringEvidence,median,distance} from '../psde-r8l/ring.mjs';
import {nrLattice,nrConvention} from '../psde-r8k/convention.mjs';
import {validateAlbertaMapping} from '../../app/src/alberta-nr-grid.js';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const pages=read(process.argv[2]),folder=resolve(process.argv[3]),res=read(resolve(folder,'residual-reconstructed.json')),plans=read(resolve(folder,'control-plan.json')),shadow=read(resolve(folder,'r8m-shadow.json')),control=read(resolve(folder,'control-reconstructed.json'));
const bounds=pts=>{const x=Math.min(...pts.map(p=>p[0]-p[2])),y=Math.min(...pts.map(p=>p[1]-p[2])),r=Math.max(...pts.map(p=>p[0]+p[2])),b=Math.max(...pts.map(p=>p[1]+p[2]));return {x,y,width:r-x,height:b-y};};
const intersects=(a,b)=>!a||!b||a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const known=g=>g.symbols?.length===42&&g.points.length===42&&g.slotCounts?.join(',')==='10,11,11,10'&&g.symbols.join('')==='0123456789.0123456789.01234567890123456789';
const clash=(g,others)=>g.points.some(p=>others.some(o=>o.points.some(q=>distance(p,q)<Math.max(2.7,.65*(p[2]+q[2])))));
function evidence(g,plan,sample){
 const sites=g.points.map((q,i)=>{
  const hits=plan.wholeRing.filter(o=>distance(q,[o.x,o.y])<=Math.min(1.25,.4*q[2])&&o.radius/q[2]>=.75&&o.radius/q[2]<=1.3);
  const whole=hits.length===1?hits[0].label:null;
  const psa=plan.glyphObservations.filter(o=>typeof o[4]==='string'&&o[5]<1.7&&o[6]>.05&&distance(q,o)<=Math.max(1.7,.7*q[2])).map(o=>o[4]);
  return {point:q,expected:g.symbols?.[i]??null,whole,psa,ring:ringEvidence(sample,q)};
 });
 return {sites,supported:sites.filter(s=>s.ring.valid).length,wholeAgree:sites.filter(s=>s.expected&&s.whole===s.expected).length,wholeDisagree:sites.filter(s=>s.expected&&s.whole&&/^[0-9]$/.test(s.whole)&&s.whole!==s.expected).length,psaAgree:sites.filter(s=>s.expected&&s.psa.includes(s.expected)).length};
}
function recover(g,plan,sample,others){
 // Reconsider one-row vertical lattice translations, motivated by shifted
 // 40-site structural seeds. Require actual physical rings at every site.
 const l=nrLattice(g.points);if(!l)return {reason:'seed-lattice-unavailable',trials:[]};
 const trials=[],valid=[];
 for(const offset of [-1,0,1]){
  const pts=[],statuses=[];
  for(const e of l.expected){
   const seed=[e.point[0],e.point[1]+offset*l.py,e.point[2]];
   const z=fitRing(sample,seed,seed,{missing:true});statuses.push(z.status);
   if(z.point)pts.push(z.point);
  }
  const audit={offset,measured:pts.length,statuses};trials.push(audit);
  if(pts.length!==42)continue;
  const z=nrConvention(pts,plan.glyphObservations,plan.wholeRing,'corroborated');
  if(!z.evidence){audit.reason=z.reason;continue;}
  const candidate={...g,points:z.ordered.map(e=>e.point),symbols:z.ordered.map(e=>e.symbol),slotCounts:[10,11,11,10],slotIds:[0,1,2,3].map(i=>(g.id??'shadow')+'.'+(i+1)),frames:[],origin:'r8m-measured-shadow'};
  candidate.bounds=bounds(candidate.points);
  const b=candidate.bounds;
  if(b.x<0||b.y<0||b.x+b.width>612||b.y+b.height>792||clash(candidate,others)){audit.reason='page-or-peer-conflict';continue;}
  let n=0;
  const slots=candidate.slotCounts.map((k,i)=>{const choices=candidate.points.slice(n,n+k).map(([x,y,radius],j)=>({x,y,radius,symbol:candidate.symbols[n+j],provenance:'observed'}));n+=k;return {id:candidate.slotIds[i],choices};});
  try{validateAlbertaMapping(slots,b);}catch{audit.reason='mapping-validator';continue;}
  const ev=evidence(candidate,plan,sample);audit.evidence={supported:ev.supported,wholeAgree:ev.wholeAgree,wholeDisagree:ev.wholeDisagree,psaAgree:ev.psaAgree};
  valid.push(candidate);
 }
 return {reason:valid.length===1?'unique-measured-alternative':valid.length?'competing-measured-alternatives':'no-complete-measured-alternative',candidate:valid.length===1?valid[0]:null,trials};
}
const rows=[];
for(const r of res){
 const p=pages.find(q=>q.family===r.family),plan=plans.find(q=>q.family===r.family),c=control.find(q=>q.family===r.family);
 const original=JSON.stringify(r);
 const im={width:p.sourceWidth,height:p.sourceHeight,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve('tests/acceptance/m4/fixtures',p.sourceFile)],{maxBuffer:32*1024*1024}))};
 const gray=toGrayImage(im),sample=(x,y)=>{const z=project(p.matrix,x,y);return z?grayAt(gray,z.x,z.y):NaN;};
 for(const [i,g] of r.groups.entries()){
  if(g.kind!==2)continue;
  const sh=shadow.rows.find(q=>q.family===r.family&&q.index===i);
  const others=r.groups.filter((_,j)=>j!==i);
  const recovery=!known(g)&&!sh?.alternative?recover(g,plan,sample,others):null;
  const candidate=known(g)?g:sh?.alternative??recovery?.candidate??null;
  const e=candidate?evidence(candidate,plan,sample):null;
  const provenance=p.lockProvenance;
  const locks=[...provenance.normalized.map(l=>({source:'native',bounds:l.bounds,sites:l.semanticBlocked?.sites??[]})),...provenance.r4Blocked.map(b=>({source:'r4',bounds:b,sites:provenance.r4NewLocks.filter(l=>intersects(l.region,b)).flatMap(l=>l.sites??[])})),...c.r8mNewLocks.map(l=>({source:'r8g',bounds:l.bounds,sites:[],reason:l.reason}))].filter(l=>intersects(l.bounds,bounds(g.points)));
  const lockEvidence=locks.map(l=>({...l,sites:l.sites.map(s=>{
   const nearest=e?.sites.map((v,j)=>({j,d:distance(v.point,[s.x,s.y]),v})).sort((a,b)=>a.d-b.d)[0];
   return {...s,nearest:nearest??null,localized:!!nearest&&nearest.d<=Math.min(1.5,.45*nearest.v.point[2])};
  })}));
  rows.push({family:r.family,index:i,split:r.split,locked:r.reviews[i].locked,baselineMapped:known(g),bounds:bounds(candidate?.points??g.points),candidate,recovery,evidence:e,lockEvidence,automaticAcceptance:false,lockRetained:true});
 }
 assert.equal(JSON.stringify(r),original);
}
writeFileSync(resolve(folder,'r8m-b2-evidence.json'),JSON.stringify(rows));
console.log('R8M_B2_EVIDENCE '+JSON.stringify({pages:res.length,groups:rows.length,alternatives:rows.filter(r=>r.recovery?.candidate).length}));
