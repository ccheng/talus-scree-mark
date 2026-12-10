// Backend-independent spatial evidence. OCR never creates a bubble.
const valid=t=>t&&Number.isFinite(t.confidence)&&t.confidence>=70&&t.bounds&&[t.bounds.x,t.bounds.y,t.bounds.width,t.bounds.height].every(Number.isFinite)&&t.bounds.width>0&&t.bounds.height>0;
const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
const inside=(p,b,pad=1)=>p.x>=b.x-pad&&p.x<=b.x+b.width+pad&&p.y>=b.y-pad&&p.y<=b.y+b.height+pad;
const label=t=>/^number:[1-9][0-9]{0,2}$/.test(t.key)?Number(t.key.slice(7)):null;
const structural=t=>['heading-mc','heading-nr','heading-wr','choices-header'].includes(t.key);
const numberSet=c=>[...new Set(c.observations.map(r=>r.number).filter(n=>Number.isSafeInteger(n)&&n>0))];
const points=c=>c.seed?.points??c.choices??[];
function localLabels(p,tokens){
 const pitch=(p.at(-1).x-p[0].x)/(p.length-1);
 return [...new Set(tokens.filter(t=>valid(t)&&label(t)!==null).filter(t=>{
  const q=center(t.bounds);return q.x<p[0].x-1.5&&q.x>p[0].x-Math.max(36,2.8*pitch)&&Math.abs(q.y-p[0].y)<=Math.min(4,pitch*.3);
 }).map(label))];
}
function headings(p,tokens){return tokens.filter(t=>valid(t)&&structural(t)&&p.filter(q=>inside(q,t.bounds)).length>=2).map(t=>t.key);}
function continuous(items){
 const n=items.map(i=>i.number??Number(i.id?.slice(2))).sort((a,b)=>a-b);
 return n.length>0&&n.every((v,i)=>v===i+1);
}
function realBody(c,items){
 const p=points(c),pitch=(p.at(-1).x-p[0].x)/(p.length-1);
 const peers=items.filter(i=>i.choices.length===p.length&&i.choices.every((q,j)=>Math.abs(q.x-p[j].x)<Math.min(2,.2*pitch)));
 if(!peers.length)return false;
 const y=p.reduce((s,q)=>s+q.y,0)/p.length;
 return y>=Math.min(...peers.map(i=>i.choices[0].y))-pitch*.35&&y<=Math.max(...peers.map(i=>i.choices[0].y))+pitch*.35;
}
export function semanticMetrics(tokens,items,pending){
 const ts=tokens.filter(valid);
 return {tokens:ts.length,headings:ts.filter(structural).length,numbers:ts.filter(t=>label(t)!==null).length,
  confirmedLabels:items.filter(i=>localLabels(i.choices,ts).includes(i.number??Number(i.id.slice(2)))).length,
  conflictingLabels:items.filter(i=>{const n=i.number??Number(i.id.slice(2)),v=localLabels(i.choices,ts);return v.length>0&&!v.includes(n);}).length,
  headingCandidates:pending.filter(c=>headings(points(c),ts).length>0).length};
}
export function reconcileScannerSemantics({items,pending,page,numerical},readers,admit=null){
 const active=readers.filter(r=>r.status==='ok'),recovered=[],remaining=[];let discarded=0,headingAgreements=0,numberAgreements=0,headerAgreements=0,conflicts=0,singleReaderDiscarded=0;
 const gates={heading:0,strongHeading:0,continuous:0,coveredClaims:0,outsideBody:0,noLocalLabel:0,incompleteGeometry:0,disjointHeading:0};
 for(const c of pending){
  const p=points(c),observed=numberSet(c),votes=active.map(r=>({heading:headings(p,r.tokens),labels:localLabels(p,r.tokens)}));
  const commonHeading=votes.length>=2&&votes[0].heading.some(k=>votes.slice(1).some(v=>v.heading.includes(k)));
  const anyHeading=votes.some(v=>v.heading.length),local=[...new Set(votes.flatMap(v=>v.labels))];
  const duplicate=observed.every(n=>items.some(i=>i.number===n));
  const safeDiscard=continuous(items)&&duplicate&&!realBody(c,items)&&!local.length&&!c.choices;
  if(commonHeading)headingAgreements++;
  if(local.length>1)conflicts++;
  // Absence of a second reader's detection is not contradictory evidence.
  // A strong section-heading box plus independent structural evidence is
  // sufficient for this *incomplete* proposal, never a verified response.
  const strong=active.flatMap(r=>r.tokens.filter(t=>valid(t)&&t.confidence>=85&&/^heading-(mc|nr|wr)$/.test(t.key)&&p.filter(q=>inside(q,t.bounds)).length>=Math.ceil(p.length/2)));
  const disjoint=strong.some(t=>!items.some(i=>i.choices.some(q=>inside(q,t.bounds,Math.max(1,q.radius??1)))));
  if(anyHeading)gates.heading++;
  if(strong.length)gates.strongHeading++;
  if(continuous(items))gates.continuous++;
  if(duplicate)gates.coveredClaims++;
  if(!realBody(c,items))gates.outsideBody++;
  if(!local.length)gates.noLocalLabel++;
  if(!c.choices)gates.incompleteGeometry++;
  if(disjoint)gates.disjointHeading++;
  if(safeDiscard&&(commonHeading||disjoint)){discarded++;if(!commonHeading)singleReaderDiscarded++;continue;}
  const independent=local.length===1&&votes.filter(v=>v.labels.length===1&&v.labels[0]===local[0]).length>=2;
  const n=independent?local[0]:null;
  if(independent)numberAgreements++;
  const pitch=(p.at(-1).x-p[0].x)/(p.length-1);
  const headerVotes=active.filter(r=>r.tokens.some(t=>valid(t)&&t.key==='choices-header'&&t.choiceCount===p.length&&Math.abs(t.bounds.x-p[0].x)<.5*pitch&&Math.abs(t.bounds.x+t.bounds.width-p.at(-1).x)<.5*pitch&&t.bounds.y+t.bounds.height<p[0].y&&p[0].y-t.bounds.y<40*pitch)).length;
  if(headerVotes>=2)headerAgreements++;
  const header=headerVotes>=2||c.observations.filter(o=>o.header).length>=2;
  if(admit&&n&&header&&!anyHeading&&!c.labelConflict&&observed.every(v=>v===n)&&c.choices){
   const item=admit(n,c.choices,page,[...items,...recovered],numerical);
   if(item){recovered.push(item);continue;}
  }
  remaining.push({...c,semanticHeading:anyHeading,semanticDuplicate:duplicate&&continuous(items)&&!realBody(c,items)&&!local.length,
    suggestedNumber:n&&observed.every(v=>v===n)?n:c.suggestedNumber});
 }
 return {recovered,pending:remaining,discarded,headingAgreements,numberAgreements,headerAgreements,conflicts,singleReaderDiscarded,gates};
}
export function canDiscardScannerProposal(c,items){
 const labels=numberSet(c);
 return !labels.length&&!c.labelConflict||!c.choices&&labels.length>0&&labels.every(n=>items.some(i=>i.number===n))&&continuous(items)&&!realBody(c,items);
}
