import {fitGridAffine,applyAffine} from './scanner-grid-fit.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=p=>p&&[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0;
const groups=i=>i.kind==='mc'?[i.choices]:i.slots.map(s=>s.choices);
const fail=(reason,stats)=>({status:'unresolved',reason,stats});
const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
const tokenValid=t=>t?.confidence>=85&&t.bounds&&[t.bounds.x,t.bounds.y,t.bounds.width,t.bounds.height].every(Number.isFinite);
const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;

// Fit only independently numbered, unique physical MC row correspondences.
// Repeated proposals are not witnesses for training. Entire rows are held out
// by fitGridAffine, and independently discovered NR sites never train the fit.
export function fitGuidedKeyPose(profile,rows,nr){
 const expected=profile.components.filter(b=>b.kind==='mc').flatMap(b=>b.items),pairs=[];
 const stats={anchorRows:0,anchorSites:0,heldSites:0,heldSupported:0,heldRms:null,nrSites:0,nrSupported:0,nrRms:null,nrCompatible:null};
 for(const i of expected){
  const hits=rows.filter(r=>r.number===Number(i.id.slice(2)));
  if(hits.length!==1||hits[0].points.length!==i.choices.length||hits[0].points.filter(p=>p.observed&&valid(p)).length<i.choices.length-1)continue;
  stats.anchorRows++;
  hits[0].points.forEach((p,j)=>{if(p.observed&&valid(p))pairs.push({row:i.id,from:i.choices[j],to:p});});
 }
 stats.anchorSites=pairs.length;
 if(stats.anchorRows<Math.max(3,Math.ceil(expected.length*.35)))return fail('key-pose-insufficient-anchors',stats);
 const fit=fitGridAffine(pairs.slice(0,256),{tolerance:1.5});
 if(fit.status!=='fit')return fail('key-pose-fit-failed',stats);
 stats.heldSites=fit.heldOut.total;stats.heldSupported=fit.heldOut.supported;stats.heldRms=fit.heldOut.rms;
 if(fit.heldOut.supported!==fit.heldOut.total||fit.heldOut.rms>.9)return fail('key-pose-held-out-failed',stats);
 const m=fit.matrix,sx=Math.hypot(m[0],m[3]),sy=Math.hypot(m[1],m[4]);
 if(sx<.5||sx>2||sy<.5||sy>2||Math.abs(m[1])>.15*sy||Math.abs(m[3])>.15*sx)return fail('key-pose-out-of-range',stats);
 // Require support in every MC block; otherwise a single-column fit can
 // extrapolate across an unobserved block.
 if(profile.components.filter(b=>b.kind==='mc').some(b=>!b.items.some(i=>pairs.some(p=>p.row===i.id))))return fail('key-pose-uncovered-block',stats);
 const nrItems=profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items);
 const errors=[],nrCoverage=[];
 if(nrItems.length&&nr?.status==='review'){
  for(const i of nrItems){
   const q=nr.blocks.flatMap(b=>b.items).find(v=>v.id===i.id);
   if(!q){nrCoverage.push(false);continue;}
   const before=errors.length;
   for(const [j,s] of groups(i).entries())for(const p of s){
    const v=groups(q)[j]?.find(c=>c.symbol===p.symbol);
    if(v?.provenance==='measured'&&valid(v))errors.push(dist(applyAffine(m,p),v));
   }
   nrCoverage.push(errors.length-before>=groups(i).flat().length*.85);
  }
  stats.nrSites=errors.length;stats.nrSupported=errors.filter(e=>e<=1.5).length;
  stats.nrRms=errors.length?Math.sqrt(errors.reduce((a,e)=>a+e*e,0)/errors.length):null;
  stats.nrCompatible=nrCoverage.every(Boolean)&&stats.nrSupported===errors.length;
 }
 return {status:'fit',matrix:m,stats};
}

// Match repeated row proposals by geometry, not by number alone. The raw
// physical ring pool is shared across proposals, so count each site once.
// A direct raster search is used only where no unique measured ring exists.
export function recoverGuidedKeyMC({profile,rows,rings,nr,page,readers=[],searchRing=()=>null}){
 const pose=fitGuidedKeyPose(profile,rows,nr),stats={...pose.stats,expected:0,measured:0,localMeasured:0,missing:0,ambiguous:0,duplicateRowsResolved:0,identitySupported:0,identityMissing:0,identityConflict:0};
 if(pose.status!=='fit')return fail(pose.reason,stats);
 const m=pose.matrix,scale=Math.sqrt(m[0]*m[4]-m[1]*m[3]),used=[],blocks=[];
 const portrait=page.height>page.width;
 const preferred=readers.find(r=>r.name==='Tiny OCR'&&r.status==='ok')??readers.find(r=>r.status==='ok');
 const tokens=(preferred?.tokens??[]).filter(tokenValid);
 const headings=tokens.filter(t=>/^heading-(mc|nr|wr)$/.test(t.key));
 for(const b of profile.components.filter(b=>b.kind==='mc')){
  const items=[],identities=[];
  for(const i of b.items){
   const n=Number(i.id.slice(2)),pred=i.choices.map(p=>({...applyAffine(m,p),radius:p.radius*scale,symbol:p.symbol}));
   if(pred.some(p=>!valid(p)||p.x-p.radius<0||p.y-p.radius<0||p.x+p.radius>page.width||p.y+p.radius>page.height))return fail('key-choice-outside-page',stats);
   const closeRows=rows.filter(r=>r.points.length===pred.length&&r.points.every((p,j)=>dist(p,pred[j])<=2));
   const matching=closeRows.some(r=>r.number===n&&r.points.filter(p=>p.observed&&valid(p)).length>=pred.length-1);
   const pitch=dist(pred[0],pred[1]);
   const readLabels=list=>[...new Set(list.filter(t=>/^number:[1-9][0-9]*$/.test(t.key)).filter(t=>{const p=center(t.bounds);return p.x<pred[0].x-pred[0].radius&&p.x>pred[0].x-Math.max(36,2.8*pitch)&&Math.abs(p.y-pred[0].y)<=Math.min(4,.3*pitch);}).map(t=>Number(t.key.slice(7))))];
   let labels=readLabels(tokens);
   if(portrait&&!matching&&!labels.length){
    labels=readLabels(readers.filter(v=>v!==preferred&&v.status==='ok').flatMap(v=>v.tokens??[]).filter(tokenValid));
    if(labels.length===1&&labels[0]===n)stats.secondaryLabels=(stats.secondaryLabels??0)+1;
   }
   const heading=headings.some(t=>pred.filter(p=>inside(p,t.bounds)).length>=2);
   if(heading||labels.some(v=>v!==n)||!matching&&closeRows.some(r=>Number.isSafeInteger(r.number)&&r.number!==n)){
    stats.identityConflict++;return fail('key-guided-identity-conflict',stats);
   }
   const identified=matching||labels.length===1&&labels[0]===n;
   identities.push(identified);if(identified)stats.identitySupported++;else stats.identityMissing++;
   if(rows.filter(r=>r.number===n).length>1&&matching)stats.duplicateRowsResolved++;
   const choices=[];
   for(const p of pred){
    stats.expected++;
    const tol=Math.min(1.5,.6*p.radius);
    const hits=rings.filter(q=>valid(q)&&dist(q,p)<=tol&&Math.abs(q.radius-p.radius)<=.35*p.radius).sort((a,b)=>dist(a,p)-dist(b,p));
    let q=hits[0];
    if(q&&hits.some(v=>dist(v,q)>.55)){stats.ambiguous++;return fail('key-guided-ambiguous-ring',stats);}
    if(!q){q=searchRing(p,p.radius);if(q)stats.localMeasured++;}
    if(!valid(q)||dist(q,p)>tol||Math.abs(q.radius-p.radius)>.35*p.radius){stats.missing++;continue;}
    if(used.some(v=>dist(v,q)<=v.radius+q.radius)){stats.ambiguous++;return fail('key-guided-overlapping-ring',stats);}
    const measured={x:q.x,y:q.y,radius:q.radius,symbol:p.symbol,provenance:'measured'};
    if(measured.x-measured.radius<0||measured.y-measured.radius<0||measured.x+measured.radius>page.width||measured.y+measured.radius>page.height)return fail('key-choice-outside-page',stats);
    used.push(measured);choices.push(measured);stats.measured++;
   }
   items.push({id:i.id,kind:'mc',choices});
  }
  // Permit one missing printed number only between independently supported
  // neighbours in this same block. Never invent a terminal question.
  if(identities.filter(Boolean).length<Math.ceil(.8*identities.length)||identities.some((v,j)=>!v&&!(identities[j-1]&&identities[j+1]))){
   // Never import an answer for an unnumbered end row. Permit manual
   // entry only for one fully measured edge with two sequential neighbours.
   const j=identities.indexOf(false),step=j===0?1:-1;
   const edge=j===0||j===items.length-1;
   const n=Number(items[j]?.id.slice(2));
   if(!portrait||!edge||items.length<5||stats.manualIdentity||stats.missing||
      identities.filter(v=>!v).length!==1||stats.heldSites<8||
      ![1,2].every(k=>identities[j+k*step]&&items[j+k*step].id==='MC'+(n+k*step))||
      !items[j].choices.every((p,k)=>{
       const q=items[j+step].choices[k],r=items[j+2*step].choices[k];
       return q&&r&&dist(p,q)>2*p.radius&&Math.hypot(p.x-2*q.x+r.x,p.y-2*q.y+r.y)<1.5;
      }))return fail('key-guided-numbering-incomplete',stats);
   items[j].manualIdentity=true;stats.manualIdentity=1;
  }
  blocks.push({id:b.id,kind:'mc',items});
 }
 if(stats.missing)return fail('key-guided-unobserved-ring',stats);
 return {status:'review',authorization:'geometry-proposal-only',reason:'printed-option-symbols-and-key-identity-require-verification',blocks,stats};
}
