// ITA: blank-only evidence and conservative recovery queue reconciliation.
// Never grant enrollment, clear printed locks, or change a confirmed mapping.
import {intersects} from '../profile-authoring.js';
import {mappingContract} from '../r8/association.js';
const cells=i=>i.choices??i.slots?.flatMap(s=>s.choices)??[];
const pt=c=>[c.x,c.y,c.radius];
const all=(blocks)=>blocks.flatMap(b=>b.items);
const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const active=locks=>locks.filter(l=>!l.reviewed&&!l.omitted);
const near=(p,q)=>d(p,q)<=Math.max(1.25,.65*q[2]);
export function equivalentMC(a,item){
 const old=cells(item);
 return a.kind==='mc'&&item.kind==='mc'&&mappingContract(a.mapping)&&old.length===a.mapping.points.length&&old.every((c,j)=>c.symbol===a.mapping.symbols[j]&&d(pt(c),a.mapping.points[j])<=.35&&Math.abs(c.radius-a.mapping.points[j][2])<=.35&&c.provenance!=='inferred');
}
export function nrRow(a,blocks,conflicts=[]){
 if(a.kind!=='mc'||!mappingContract(a.mapping))return false;
 const grids=[...all(blocks).filter(i=>i.kind==='nr').map(cells),...conflicts.filter(c=>c.recovery==='nr'&&c.semanticRecovery?.mapping?.semantic&&!c.semanticBlocked).map(c=>c.semanticRecovery.mapping.slots?.flatMap(s=>s.choices)??[])];
 return grids.some(g=>g.length===42&&a.mapping.points.every(p=>g.some(c=>near(p,pt(c))))&&new Set(a.mapping.points.map(p=>g.find(c=>near(p,pt(c)))?.symbol)).size===1);
}
const box=(page,x,y,w,h)=>{const l=Math.max(0,x),t=Math.max(0,y),r=Math.min(page.width,x+w),b=Math.min(page.height,y+h);return r-l>=3&&b-t>=3?{x:l,y:t,width:r-l,height:b-t}:null};
export function requestsFor(blocks,alternatives,page){
 const out=[];
 const add=(id,role,region,mode='rec')=>{if(region&&out.length<420)out.push({id,role,region,mode});};
 const label=(id,kind,b,points)=>{
  if(kind==='mc'){
   const p=points[0];if(!p)return;
   const right=p[0]-p[2]-1,h=Math.max(10,p[2]*3);
   add(id,'label',box(page,right-32,p[1]-h/2,32,h));
  }else {
   add(id,'label',box(page,b.x-8,b.y-60,b.width+16,Math.min(58,b.y)), 'full');
   // R5 upper heading crop, wider and taller, to include labels above
   // writing boxes. A second crop is not an independent OCR reader.
   add(id,'label-upper',box(page,b.x-20,b.y-90,b.width+40,Math.min(78,b.y)), 'full');
  }
 };
 for(const b of blocks)for(const i of b.items)label('item:'+b.id+':'+i.id,i.kind,i.bounds,cells(i).map(pt));
 for(const a of alternatives){
  if(!mappingContract(a.mapping))continue;
  label('alt:'+a.id,a.kind,a.bounds,a.mapping.points);
  if(a.kind==='mc'&&!all(blocks).some(i=>equivalentMC(a,i)))for(const [j,p] of a.mapping.points.entries()){
   const r=p[2]*.68;add('alt:'+a.id,'site:'+j,box(page,p[0]-r,p[1]-r,2*r,2*r));
  }
 }
 return out;
}
export function readLabel(reads,id,kind){
 const rows=reads.filter(r=>r.id===id&&(r.role==='label'||kind==='nr'&&r.role==='label-upper')).flatMap(r=>r.text.map(t=>({...t,region:r.region}))).filter(t=>t.score>=.90);
 const re=kind==='mc'?/^\s*([1-9][0-9]{0,2})[.)]?\s*$/:/^\s*(?:NR|Response|Numeric)\s*([1-9][0-9]{0,2})[.)]?\s*$/i;
 const hits=rows.flatMap(t=>{const m=re.exec(t.string);if(!m)return [];const [x,y,X,Y]=t.bbox,b=t.region;return [{key:(kind==='mc'?'number:':'nr:')+m[1],bounds:{x:b.x+x*b.width/1000,y:b.y+y*b.height/1000,width:(X-x)*b.width/1000,height:(Y-y)*b.height/1000},confidence:t.score*100}];});
 if(kind==='mc')return hits.length===1?hits[0]:null;
 // Same physical label may be read from both crops. Deduplicate only the
 // same number at the same location, never a competing printed observation.
 const unique=[];
 for(const t of hits){
  const center=b=>[b.x+b.width/2,b.y+b.height/2];
  const j=unique.findIndex(q=>q.key===t.key&&d(center(q.bounds),center(t.bounds))<=3);
  if(j<0)unique.push(t);else if(t.confidence>unique[j].confidence)unique[j]=t;
 }
 return unique.length===1?unique[0]:null;
}
export function reconcileITA({blocks,alternatives,conflicts=[],locks=[],reads=[],diagnostics=[]}){
 const kept=[],audit=[],labels={},items=all(blocks);
 for(const a of alternatives){
  const locked=a.locked||active(locks).some(l=>intersects(l.bounds,a.bounds));
  const match=items.filter(i=>i.kind===a.kind&&intersects(i.bounds,a.bounds));
  const token=readLabel(reads,'alt:'+a.id,a.kind);
  if(token)labels[a.id]=token;
  const sites=reads.filter(r=>r.id==='alt:'+a.id&&r.role.startsWith('site:')).map(r=>r.text.length===1&&r.text[0].score>=.90?r.text[0].string.trim():null);
  const digits=sites.length===a.mapping.points.length&&sites.every(s=>/^[0-9]$/.test(s??'')&&s===sites[0]);
  // An actual same-symbol row of a measured NR grid is positive structural
  // evidence. OCR alone cannot dismiss a candidate outside known NR geometry.
  if(!locked&&nrRow(a,blocks,conflicts)){audit.push({id:a.id,decision:'nr-grid-sites',digitWitness:digits});continue;}
  const old=match.length===1?match[0]:null;
  const nativeIds=old?diagnostics.filter(d=>d.row===old.id&&d.decision==='confirmed'&&Number.isInteger(d.number)).map(d=>'number:'+d.number):[];
  const labelConflict=old&&token&&((/^MC[1-9][0-9]*$/.test(old.id)&&token.key!=='number:'+old.id.slice(2))||nativeIds.some(k=>k!==token.key)||(!/^MC[1-9][0-9]*$/.test(old.id)&&!nativeIds.length));
  if(!locked&&old&&!labelConflict&&equivalentMC(a,old)){kept.push(a);audit.push({id:a.id,decision:'equivalent-mc-pending-verification',bounds:a.bounds});continue;}
  kept.push(a);audit.push({id:a.id,decision:'review',digitWitness:digits,optionalLetters:sites.join('')==='ABCDE'.slice(0,sites.length)&&sites.length>=4});
 }
 // Only preserve label evidence that agrees with an independent, confirmed
 // native MC label. Other high confidence readings are suggestions, not identities.
 const corroborated=[];
 for(const b of blocks)for(const i of b.items){
  const t=readLabel(reads,'item:'+b.id+':'+i.id,i.kind);
  if(!t||active(locks).some(l=>intersects(l.bounds,i.bounds)))continue;
  if(i.kind==='mc'&&diagnostics.some(d=>d.id===b.id&&d.row===i.id&&d.decision==='confirmed'&&'number:'+d.number===t.key))corroborated.push(t);
 }
 return {alternatives:kept,audit,labels,corroborated};
}

// Promote only a provisional MC completion backed by two spatially associated
// independent label readers, all physical ring witnesses, and the existing
// review transaction. The teacher still confirms the entire blank layout.
export function independentNumber(token,existing){
 if(!token||!existing)return false;
 const center=b=>[b.x+b.width/2,b.y+b.height/2];
 const hits=existing.filter(t=>!t.itaDerived&&/^number:/.test(t.key)&&d(center(t.bounds),center(token.bounds))<=5);
 return hits.length>0&&hits.every(t=>t.key===token.key&&t.confidence>=70);
}
export function eligibleMcRepair({alternative:a,blocks,kept,locks,conflicts,token,documentTokens,expected}){
 if(a.kind!=='mc'||a.locked||!mappingContract(a.mapping)||!independentNumber(token,documentTokens))return null;
 if(active(locks).some(l=>intersects(l.bounds,a.bounds))||conflicts.some(c=>c.requiresResolution&&intersects(c.bounds,a.bounds)))return null;
 const hits=blocks.flatMap(b=>b.items.filter(i=>intersects(i.bounds,a.bounds)).map(i=>({b,i})));
 if(hits.length!==1)return null;
 const {b,i}=hits[0],n=Number(token.key.slice(7));
 if(i.kind!=='mc'||kept.has(b.id)||i.id!=='MC'+n||!Number.isInteger(expected)||n<1||n>expected||i.choices.length>=a.mapping.points.length||i.choices.length<2)return null;
 if(blocks.flatMap(b=>b.items).filter(q=>q.id===i.id).length!==1)return null;
 if(!i.choices.every(c=>c.provenance==='observed'&&a.mapping.points.filter((p,j)=>near(pt(c),p)&&a.mapping.symbols[j]===c.symbol).length===1))return null;
 // At least two distinct independently mapped complete rows of the same
 // choice count/spacing must exist. Do not infer the intended choice count.
 const pitch=a.mapping.points[1][0]-a.mapping.points[0][0];
 const peers=blocks.flatMap(b=>b.items).filter(q=>q!==i&&q.kind==='mc'&&q.choices.length===a.mapping.points.length&&q.choices.every((c,j)=>c.provenance==='observed'&&c.symbol===a.mapping.symbols[j]&&Math.abs(c.x-q.choices[0].x-j*pitch)<=1.5));
 if(new Set(peers.map(q=>q.id)).size<2)return null;
 return {block:b,item:i};
}
export function allRingsVerified(witness){
 return !!witness?.verified&&witness.inFrame===true&&witness.checked>0&&witness.supported===witness.checked&&witness.sites?.length===witness.checked&&witness.sites.every(s=>!s.weak&&!s.spacingSuspect&&Number.isFinite(s.displacement)&&s.displacement<=.35*s.radius);
}

// Optional refinements never change the draft, discharge warnings or authorize
// enrollment. A complete current mapping must have independently witnessed
// outlines; alternatives must map the same ordered symbols to the same sites.
// Keep all candidates accessible. Never downgrade missing, displaced, locked,
// symbol-conflicting or genuinely different proposals to optional.
export function classifyRefinement({alternative:a,blocks,locks=[],conflicts=[],exclusions=[],token=null,witness,numberingReview}){
 const reject=reason=>({optional:false,reason});
 // An NR alternative may change writing-frame evidence even with identical rings.
 // Keep it in primary review until frame equivalence is independently verified.
 if(a.kind!=='mc')return reject('nr-frame-review');
 if(a.locked||!mappingContract(a.mapping)||active(locks).some(l=>intersects(l.bounds,a.bounds))||exclusions.some(z=>intersects(z,a.bounds)))return reject('locked-or-excluded');
 const hits=blocks.flatMap(b=>b.items.filter(i=>intersects(i.bounds,a.bounds)).map(i=>({b,i})));
 if(hits.length!==1||hits[0].i.kind!==a.kind)return reject('unmatched-or-competing');
 const {b,i}=hits[0],old=cells(i),p=a.mapping.points;
 if(old.length!==p.length||!old.length)return reject('different-count');
 const delta=old.map((q,j)=>d(pt(q),p[j])),radii=old.map((q,j)=>Math.abs(q.radius-p[j][2]));
 const metrics={question:i.id,maxCenter:Math.max(...delta),maxRadius:Math.max(...radii)};
 if(old.some((q,j)=>q.symbol!==a.mapping.symbols[j]||delta[j]>Math.min(1.5,.48*q.radius)||radii[j]>.5*q.radius))return {...reject('material-geometry-or-symbol-change'),...metrics};
 if(token&&token.key!==(i.kind==='mc'?'number:':'nr:')+i.id.slice(2))return {...reject('contradictory-label'),...metrics};
 if(numberingReview?.get(b.id)?.some(q=>q.id===i.id&&q.reason==='conflict'))return {...reject('numbering-conflict'),...metrics};
 if(conflicts.some(c=>c.requiresResolution&&intersects(c.bounds,i.bounds)))return {...reject('unresolved-region'),...metrics};
 if(!witness?.verified||witness.inFrame!==true)return {...reject('unverified-current-block'),...metrics};
 const sites=witness.sites?.filter(s=>s.item===i.id)??[];
 if(sites.length!==old.length||sites.some(s=>s.weak||s.spacingSuspect||!Number.isFinite(s.displacement)||s.displacement>.48*s.radius))return {...reject('unverified-current-sites'),...metrics};
 return {optional:true,reason:'same-verified-sites',...metrics};
}

// Before ID allocation, propose a printed identity only when two independent
// OCR observations agree at this physical row. Native claims are never
// overridden. The allocation remains a draft requiring final confirmation.
export function printedIdentityClaims({blocks,reads,documentTokens,diagnostics=[],locks=[],conflicts=[],kept=[],expected={}}){
 const proposed=[],audit=[];
 const point=b=>[b.x+b.width/2,b.y+b.height/2];
 const fits=(t,i)=>{
  const [x,y]=point(t.bounds);
  if(i.kind==='mc'){const c=i.choices[0];return c&&x<c.x-c.radius&&x>c.x-40&&Math.abs(y-c.y)<=Math.max(3,c.radius*1.5);}
  const b=i.bounds;return Math.abs(x-b.x-b.width/2)<=b.width*.42&&y>=b.y-75&&y<b.y;
 };
 const items=blocks.flatMap(b=>b.items.map(i=>({b,i})));
 for(const {b,i} of items){
  const t=readLabel(reads,'item:'+b.id+':'+i.id,i.kind);
  const record={block:b.id,row:i.id,kind:i.kind,key:t?.key??null};
  const refuse=reason=>audit.push({...record,reason});
  if(!t){refuse('no-local-label');continue;}
  const n=Number(t.key.split(':')[1]),id=i.kind.toUpperCase()+n;
  if(!Number.isInteger(expected[i.kind])||n<1||n>expected[i.kind]){refuse('outside-intended-inventory');continue;}
  if(active(locks).some(l=>intersects(l.bounds,i.bounds))||conflicts.some(c=>c.requiresResolution&&intersects(c.bounds,i.bounds))){refuse('unresolved-structure');continue;}
  if(!fits(t,i)||items.some(q=>q.i!==i&&q.i.kind===i.kind&&fits(t,q.i))){refuse('ambiguous-association');continue;}
  const near=documentTokens.filter(q=>!q.itaDerived&&q.key.startsWith(i.kind==='mc'?'number:':'nr:')&&fits(q,i)&&d(point(q.bounds),point(t.bounds))<=5);
  if(!near.length||near.some(q=>q.key!==t.key||q.confidence<70)){refuse('independent-label-unavailable');continue;}
  const native=diagnostics.filter(q=>q.id===b.id&&(i.kind==='mc'?q.row===i.id:Number.isInteger(q.numberSuggestion))).flatMap(q=>i.kind==='mc'?[q.number,q.ocrNumberSuggestion]:[q.numberSuggestion]).filter(Number.isInteger);
  if(native.some(k=>k!==n)){refuse('contradictory-native-label');continue;}
  if(kept.some(b=>b.items.some(i=>i.id===id))){refuse('already-kept');continue;}
  proposed.push({...record,number:n,identity:id});
 }
 const claims=proposed.filter(p=>{
  if(proposed.some(q=>q!==p&&q.identity===p.identity)){audit.push({...p,reason:'duplicate-claim'});return false;}
  // Never displace an independent confirmed native claim elsewhere.
  if(diagnostics.some(q=>(q.id!==p.block||p.kind==='mc'&&q.row!==p.row)&&(p.kind==='mc'?q.decision==='confirmed'&&q.number===p.number:q.numberSuggestion===p.number))){audit.push({...p,reason:'native-identity-reserved'});return false;}
  audit.push({...p,reason:'dual-ocr-draft-claim'});return true;
 });
 return {claims,audit};
}

// Whole-inventory MC hypothesis: Tiny may propose the draft numbering when
// every intended number is uniquely located beside a measured physical row.
// This is NOT independent OCR confirmation. Retain unverified number review,
// every surplus row, every unresolved region and all original bubble geometry.
export function completeMcLabelHypothesis({blocks,reads,diagnostics=[],locks=[],conflicts=[],kept=[],expected,witnesses=[]}){
 const fail=(reason,audit=[])=>({claims:[],reason,audit});
 if(!Number.isInteger(expected)||expected<2||expected>999||kept.some(b=>b.kind==='mc'))return fail('inventory-unavailable-or-kept');
 const rows=blocks.filter(b=>b.kind==='mc').flatMap(b=>b.items.map(i=>({b,i})));
 const audit=[],proposals=[];
 const loc=t=>[t.bounds.x+t.bounds.width/2,t.bounds.y+t.bounds.height/2];
 const associated=(t,i)=>{const [x,y]=loc(t),p=i.choices[0];return p&&x<p.x-p.radius&&x>p.x-40&&Math.abs(y-p.y)<=Math.max(3,p.radius*1.5);};
 for(const {b,i} of rows){
  const t=readLabel(reads,'item:'+b.id+':'+i.id,'mc');
  if(!t)continue;
  const number=Number(t.key.slice(7));
  if(!Number.isInteger(number)||number<1||number>expected)continue;
  const rec={block:b.id,row:i.id,kind:'mc',number,identity:'MC'+number,source:'complete-local-ocr-inventory'};
  if(t.confidence<95||!associated(t,i)||rows.some(q=>q.i!==i&&associated(t,q.i)))return fail('weak-or-ambiguous-label',[...audit,rec]);
  if(active(locks).some(l=>intersects(l.bounds,i.bounds))||conflicts.some(c=>c.requiresResolution&&intersects(c.bounds,i.bounds)))return fail('unresolved-row',[...audit,rec]);
  const native=diagnostics.filter(q=>q.id===b.id&&q.row===i.id&&q.decision==='confirmed'&&Number.isInteger(q.number));
  if(native.some(q=>q.number!==number))return fail('native-contradiction',[...audit,rec]);
  if(i.choices.length<2||i.choices.some((q,j)=>q.symbol!==String.fromCharCode(65+j)))return fail('unsupported-choice-sequence',[...audit,rec]);
  const w=witnesses.find(q=>q.block===b.id&&q.row===i.id)?.witness;
  if(!allRingsVerified(w))return fail('row-geometry-unverified',[...audit,rec]);
  proposals.push({...rec,geometry:i});audit.push(rec);
 }
 if(proposals.length!==expected||new Set(proposals.map(p=>p.number)).size!==expected)return fail('incomplete-or-duplicate-inventory',audit);
 if(proposals.some(p=>diagnostics.some(q=>q.decision==='confirmed'&&q.number===p.number&&(q.id!==p.block||q.row!==p.row))))return fail('native-identity-reserved',audit);
 // Ensure complete rows have no overlapping physical sites, and corroborate
 // each by at least one similarly spaced peer in the same physical column.
 for(const p of proposals){
  const a=p.geometry.choices;
  if(proposals.some(q=>q!==p&&intersects(p.geometry.bounds,q.geometry.bounds)))return fail('overlapping-rows',audit);
  const peer=proposals.some(q=>q!==p&&q.geometry.choices.length===a.length&&a.every((c,j)=>Math.abs(c.x-q.geometry.choices[j].x)<=Math.min(c.radius,q.geometry.choices[j].radius)&&Math.max(c.radius,q.geometry.choices[j].radius)<=1.6*Math.min(c.radius,q.geometry.choices[j].radius)));
  if(!peer)return fail('uncorroborated-row-layout',audit);
 }
 return {claims:proposals.map(({geometry,...p})=>p),reason:'complete-provisional-inventory',audit};
}

// A teacher-authorized surplus-row transaction, not an exclusion zone.
// Retain neighboring questions, NR geometry, and all independent warnings.
export function planSurplusMcRemoval({blocks,kept,expected,authorized,selected}){
 if(!Number.isInteger(expected)||expected<1||!Array.isArray(authorized)||!Array.isArray(selected)||!selected.length||new Set(selected).size!==selected.length)throw Error('Select surplus rows to remove.');
 const rows=blocks.flatMap(b=>b.kind==='mc'?b.items.map(i=>({b,i})):[]);
 const intended=new Set(Array.from({length:expected},(_,j)=>'MC'+(j+1)));
 if([...intended].some(id=>rows.filter(q=>q.i.id===id).length!==1))throw Error('The intended MC mapping is incomplete or duplicated.');
 const removed=selected.map(id=>{
  const matches=rows.filter(q=>q.i.id===id),a=authorized.filter(q=>q.id===id);
  if(intended.has(id)||matches.length!==1||a.length!==1||kept.has(matches[0].b.id)||a[0].block!==matches[0].b.id||a[0].binding!==JSON.stringify(matches[0].i))throw Error('The surplus mapping changed. Review again.');
  return matches[0];
 });
 const changed=new Set(removed.map(q=>q.b.id)),set=new Set(removed.map(q=>q.i));
 const next=blocks.flatMap(b=>{
  if(!changed.has(b.id))return [b];
  const items=b.items.filter(i=>!set.has(i));if(!items.length)return [];
  const x=Math.min(...items.map(i=>i.bounds.x)),y=Math.min(...items.map(i=>i.bounds.y));
  const right=Math.max(...items.map(i=>i.bounds.x+i.bounds.width)),bottom=Math.max(...items.map(i=>i.bounds.y+i.bounds.height));
  return [{...b,items,bounds:{x,y,width:right-x,height:bottom-y}}];
 });
 return {next,changed:[...changed],removed:removed.map(q=>q.i)};
}

// Three compatible, measured NR grids can suggest a fourth search window.
// Never manufacture a mapping or infer an identity from the fourth corner.
// Return blocked hypotheses for diagnostics only; no search across locks,
// unresolved localized regions, other mappings or exclusions.
export function rectangularNrSearch({blocks,page,locks=[],conflicts=[],exclusions=[],expected}){
 const grids=blocks.filter(b=>b.kind==='nr'&&b.items.length===1&&cells(b.items[0]).length===42).map(b=>b.bounds);
 const result={windows:[],blocked:[]};
 if(!Number.isInteger(expected)||expected!==grids.length+1||grids.length<3||grids.length>20)return result;
 const valid=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>12&&b.height>36&&b.width<=185&&b.height<=250;
 const center=b=>[b.x+b.width/2,b.y+b.height/2];
 const same=(a,b)=>Math.abs(a.width-b.width)<=.22*Math.max(a.width,b.width)&&Math.abs(a.height-b.height)<=.22*Math.max(a.height,b.height);
 const obstacles=[
  ...blocks.map(b=>({type:'mapped-block',id:b.id,kind:b.kind,bounds:b.bounds})),
  ...active(locks).map(l=>({type:'printed-lock',reason:l.reason??l.semanticBlocked?.reason??null,bounds:l.bounds,sites:(l.sites??l.semanticBlocked?.sites??[]).length})),
  ...conflicts.filter(c=>c.requiresResolution&&!c.unlocalized).map(c=>({type:'localized-conflict',kind:c.recovery??(c.nrMcOverlap===true?'nr':null),reason:c.reason,bounds:c.bounds})),
  ...exclusions.map(b=>({type:'exclusion',bounds:b}))];
 const hypotheses=[];
 for(const a of grids.filter(valid))for(const b of grids.filter(q=>q!==a&&valid(q)&&same(a,q)))for(const c of grids.filter(q=>q!==a&&q!==b&&valid(q)&&same(a,q))){
  const A=center(a),B=center(b),C=center(c),dx=B[0]-A[0],dy=C[1]-A[1];
  if(Math.abs(B[1]-A[1])>.13*Math.max(a.height,b.height)||Math.abs(C[0]-A[0])>.25*Math.max(a.width,c.width))continue;
  if(Math.abs(dx)<1.1*a.width||Math.abs(dx)>3.5*a.width||Math.abs(dy)<1.1*a.height||Math.abs(dy)>3.0*a.height)continue;
  const x=B[0]+C[0]-A[0],y=B[1]+C[1]-A[1],w=Math.max(a.width,b.width,c.width)+20,h=Math.max(a.height,b.height,c.height)+20;
  const r={x:x-w/2,y:y-h/2,width:w,height:h};
  if(r.x<0||r.y<0||r.x+r.width>page.width||r.y+r.height>page.height||r.width>205||r.height>280)continue;
  if(hypotheses.some(q=>d(center(q),center(r))<.25*Math.min(w,h)))continue;
  hypotheses.push(r);
 }
 // Multiple plausible holes are ambiguous, not a basis for picking one.
 if(hypotheses.length!==1)return {...result,ambiguous:hypotheses.length};
 const r=hypotheses[0],hit=obstacles.filter(b=>intersects(b.bounds,r));
 if(hit.length)result.blocked.push({bounds:r,obstacles:hit.length,details:hit});else result.windows.push(r);
 return result;
}

// Read-only diagnostic rerun of a localized warning; does not authorize
// a product mapping, alter a lock, or bypass any enrollment requirement.
// Reject competing blocks/exclusions and multiple warning hypotheses.
export function nrWarningDiagnosticWindow(search,page,blocks,exclusions=[]){
 if(search.windows.length||search.blocked.length!==1)return null;
 const h=search.blocked[0],hits=h.details??[];
 if(hits.length!==1||!['printed-lock','localized-conflict'].includes(hits[0].type)||hits[0].type==='localized-conflict'&&hits[0].kind!=='nr')return null;
 const w=hits[0].bounds,r=h.bounds;
 const overlapWidth=Math.min(w.x+w.width,r.x+r.width)-Math.max(w.x,r.x),overlapHeight=Math.min(w.y+w.height,r.y+r.height)-Math.max(w.y,r.y);
 if(overlapWidth*overlapHeight<.5*Math.min(w.width*w.height,r.width*r.height))return null;
 const x=Math.max(0,Math.min(r.x,w.x)-6),y=Math.max(0,Math.min(r.y,w.y)-30),X=Math.min(page.width,Math.max(r.x+r.width,w.x+w.width)+6),Y=Math.min(page.height,Math.max(r.y+r.height,w.y+w.height)+6);
 const region={x,y,width:X-x,height:Y-y};
 if(region.width>205||region.height>310||region.width<12||region.height<36||[...blocks.map(b=>b.bounds),...exclusions].some(b=>intersects(b,region)))return null;
 return {region,warning:hits[0],diagnosticOnly:true};
}

// Reopen only an NR proposal withheld exclusively by MC interpretations,
// after explicit removal of those interpretations. Preserve its unresolved
// warning; never create a mapping or discharge a printed-symbol lock here.
export function reopenNrAfterSurplusRemoval({conflicts,removed,blocks,page,locks=[],exclusions=[]}){
 const valid=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=page.width&&b.y+b.height<=page.height;
 const reopened=[];
 const next=conflicts.map(c=>{
  if(c.nrMcOverlap!==true||!c.requiresResolution||c.recovery||c.unlocalized||c.semanticBlocked||!valid(c.bounds)||!removed.some(i=>intersects(i.bounds,c.bounds)))return c;
  const obstacles=[...blocks.map(b=>b.bounds),...locks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds),...exclusions,...conflicts.filter(q=>q!==c&&q.requiresResolution&&!q.unlocalized).map(q=>q.bounds)];
  if(obstacles.some(b=>!valid(b)||intersects(b,c.bounds)))return c;
  reopened.push(c.bounds);
  return {...c,recovery:'nr',reopenedAfterMcRemoval:true};
 });
 return {conflicts:next,reopened};
}

// A reopened conflict is already a localized NR search target. Reuse the
// qualified expanded rectangle only if it is uniquely associated with that
// exact warning and no other obstacle or unresolved digit lock.
export function reopenedNrSearchWindow({candidate,blocks,page,locks=[],conflicts=[],exclusions=[],expected}){
 if(!candidate?.reopenedAfterMcRemoval||candidate.nrMcOverlap!==true||candidate.recovery!=='nr'||!candidate.requiresResolution||candidate.semanticBlocked||!conflicts.includes(candidate))return null;
 const search=rectangularNrSearch({blocks,page,locks,conflicts,exclusions,expected});
 const trial=nrWarningDiagnosticWindow(search,page,blocks,exclusions);
 if(!trial||trial.warning.type!=='localized-conflict'||trial.warning.kind!=='nr'||JSON.stringify(trial.warning.bounds)!==JSON.stringify(candidate.bounds))return null;
 const others=[...blocks.map(b=>b.bounds),...locks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds),...exclusions,...conflicts.filter(c=>c!==candidate&&c.requiresResolution&&!c.unlocalized).map(c=>c.bounds)];
 if(others.some(b=>intersects(b,trial.region)))return null;
 return trial.region;
}

export function activeAuthoringEdits(s){
 if(!s)return [];
 return [
  [s.nrReviewPending,'nr-confirmation'],[s.grid,'response-grid'],[s.editing,'response-edit'],
  [s.rowTarget,'mc-row-edit'],[s.mappingBlock,'symbol-mapping'],[s.renumberBlock,'renumbering'],
  [s.exclusionEdit!==undefined,'exclusion-edit'],[s.endpoints,'bubble-placement'],
  [s.recoveringNr,'nr-recovery'],[s.manualNrTarget,'manual-nr-location']
 ].filter(([v])=>Boolean(v)).map(([,name])=>name);
}
