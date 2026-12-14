// Printed identity belongs to a row, independent of the order of blocks on the page.
// Reserve only localized, noncontradictory recovery identities backed by
// a retained grid and verified header. Reservations are not confirmations.
export function recoveryNrReservations(conflicts,components,page,exclusions=[],locks=[]){
 const valid=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=page.width&&b.y+b.height<=page.height;
 const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 const contains=(a,b)=>a.x<=b.x&&a.y<=b.y&&a.x+a.width>=b.x+b.width&&a.y+a.height>=b.y+b.height;
 const obstacles=[...components.map(b=>b.bounds),...exclusions,...locks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds)];
 if(obstacles.some(b=>!valid(b)))return [];
 const candidates=[];
 for(const c of conflicts){
  const m=c.semanticRecovery?.mapping,r=c.semanticRecovery?.region,number=m?.numberSuggestion;
  if(c.recovery!=='nr'||!c.requiresResolution||c.unlocalized||c.semanticBlocked||!m?.semantic||!m.headerVerified||!Number.isSafeInteger(number)||number<1||number>1536||!valid(c.bounds)||!valid(r)||!contains(r,c.bounds)||obstacles.some(b=>overlap(b,r)))continue;
  if(c.documentLabel!==undefined&&c.documentLabel!==null&&c.documentLabel!=='nr:'+number)continue;
  if(m.slots?.length!==4||m.slots.some((s,i)=>s.choices?.map(q=>q.symbol).join('')!==(i===1||i===2?'.0123456789':'0123456789')||s.choices.some(q=>![q.x,q.y,q.radius].every(Number.isFinite)||q.radius<=0||q.x-q.radius<r.x||q.y-q.radius<r.y||q.x+q.radius>r.x+r.width||q.y+q.radius>r.y+r.height)))continue;
  candidates.push({number,region:r});
 }
 // Ambiguous competing recovery claims must remain explicit review problems.
 return candidates.filter(a=>!candidates.some(b=>a!==b&&(a.number===b.number||overlap(a.region,b.region)))).map(a=>'NR'+a.number);
}
export function planDiscoveryIds(kept, components, diagnostics, blockIds, reservedNr=[], printedClaims=[]) {
  const held = new Set([...blockIds, ...kept.flatMap(block => block.items.flatMap(item =>
    [item.id, ...(item.slots ?? []).map(slot => slot.id)]))]);
  const byBlock = new Map();
  const counts = new Map();
  const nrSuggestions = new Map(diagnostics.filter(e=>Number.isSafeInteger(e.numberSuggestion)&&e.numberSuggestion>0).map(e=>[e.id,e.numberSuggestion]));
  for (const evidence of diagnostics) {
    const { id, row, decision, number } = evidence;
    if (decision !== 'confirmed' || !Number.isSafeInteger(number) || number < 1) continue;
    if (!byBlock.has(id)) byBlock.set(id, new Map());
    const rows = byBlock.get(id);
    if (!rows.has(row)) rows.set(row, new Set());
    rows.get(row).add('MC' + number);
  }
  const requests = components.flatMap(block => block.items.map(item => ({
    block: block.id, item: item.id, kind: item.kind, geometry:item,
    claims: item.kind === 'mc' ? [...(byBlock.get(block.id)?.get(item.id) ?? [])] : nrSuggestions.has(block.id)&&block.items.length===1 ? ['NR'+nrSuggestions.get(block.id)] : [],
  })));
  // Only fill an otherwise unclaimed identity; preserve native precedence.
  // Dual OCR remains draft evidence, not an automatic teacher confirmation.
  for(const r of requests){
    const q=printedClaims.filter(p=>p.block===r.block&&p.row===r.item&&p.kind===r.kind&&p.identity===r.kind.toUpperCase()+p.number);
    if(!r.claims.length&&q.length===1){r.claims=[q[0].identity];r.itaClaim=true;}
  }
  for (const { claims } of requests) {
    for (const id of claims) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  // A single unclaimed row between two uniquely identified rows of the same
  // physical column is strong contextual evidence, not a printed observation.
  const reliable=r=>r.claims.length===1&&counts.get(r.claims[0])===1&&!held.has(r.claims[0]);
  const location=r=>{
    const c=r.geometry.choices;
    if(!Array.isArray(c)||c.length<2||c.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
    return {left:Math.min(...c.map(p=>p.x)),right:Math.max(...c.map(p=>p.x)),y:c.reduce((s,p)=>s+p.y,0)/c.length};
  };
  const located=requests.filter(r=>r.kind==='mc').map(r=>({...r,pos:location(r)})).filter(r=>r.pos);
  const contextual=new Map();
  const reserved = new Set(reservedNr.filter(id=>/^NR[1-9][0-9]*$/.test(id)));
  for(const id of [...reserved])for(let i=1;i<=4;i++)reserved.add(id+'.'+i);
  const used = new Set([...held, ...counts.keys(), ...reserved]);
  for(const r of located.filter(r=>!r.claims.length)){
    const p=r.pos, width=p.right-p.left;
    if(width<=0)continue;
    const column=located.filter(q=>q!==r&&Math.abs(q.pos.left-p.left)<=.20*width&&Math.abs(q.pos.right-p.right)<=.20*width);
    const before=column.filter(q=>q.pos.y<p.y).sort((a,b)=>b.pos.y-a.pos.y)[0];
    const after=column.filter(q=>q.pos.y>p.y).sort((a,b)=>a.pos.y-b.pos.y)[0];
    if(!before||!after||!reliable(before)||!reliable(after))continue;
    const a=Number(before.claims[0].slice(2)),b=Number(after.claims[0].slice(2)),id='MC'+(a+1);
    if(b-a!==2||used.has(id))continue;
    const u=p.y-before.pos.y,v=after.pos.y-p.y;
    if(Math.min(u,v)<.25*Math.max(u,v))continue;
    contextual.set(r.geometry,id);
  }
  const inferredCounts=new Map();
  for(const id of contextual.values())inferredCounts.set(id,(inferredCounts.get(id)??0)+1);
  for(const [row,id] of contextual)if(inferredCounts.get(id)!==1)contextual.delete(row);
  for(const id of contextual.values())used.add(id);
  const next = { mc: 1, nr: 1 };
  const result = new Map();
  for (const { block, item, kind, claims, geometry,itaClaim } of requests) {
    let id = claims.length === 1 && counts.get(claims[0]) === 1 && !held.has(claims[0]) && (kind!=='nr'||[1,2,3,4].every(i=>!held.has(claims[0]+'.'+i))) ? claims[0] : null;
    let reason=kind==='nr'?(id?'unverified':claims.length?'conflict':'unverified'):id&&itaClaim?'unverified':undefined;
    if (!id && contextual.has(geometry)) {id=contextual.get(geometry);reason='contextual';}
    if (!id) {
      if (kind === 'mc') reason = claims.length ? 'conflict' : 'unverified';
      do {
        id = kind.toUpperCase() + next[kind]++;
      } while (used.has(id) || kind === 'nr' && [1, 2, 3, 4].some(index => used.has(id + '.' + index)));
    }
    used.add(id);
    if (kind === 'nr') for (let i = 1; i <= 4; i++) used.add(id + '.' + i);
    if (!result.has(block)) result.set(block, new Map());
    result.get(block).set(item, { id, reason, claims });
  }
  return result;
}

// Natural response order is presentation only; do not rearrange physical cells.
export function compareQuestionIds(a,b){
  const parse=s=>/^(MC|NR)([1-9][0-9]*)$/.exec(s);
  const x=parse(a),y=parse(b);
  if(x&&y)return (x[1]===y[1]?Number(x[2])-Number(y[2]):x[1]==='MC'?-1:1)||a.localeCompare(b);
  if(x||y)return x?-1:1;
  return a.localeCompare(b,undefined,{numeric:true});
}
export function questionCoverage(items,kind,expected=null){
  const ids=items.filter(i=>i.kind===kind).map(i=>i.id);
  const prefix=kind.toUpperCase(),counts=new Map();
  for(const id of ids)counts.set(id,(counts.get(id)??0)+1);
  const duplicates=[...counts].filter(([,n])=>n>1).map(([id])=>id).sort(compareQuestionIds);
  const inferred=expected===null;
  // No expected count is not a license to reject custom numbering. For standard
  // identifiers surface apparent gaps relative to the number of mapped rows.
  const standard=ids.every(id=>new RegExp('^'+prefix+'[1-9][0-9]*$').test(id));
  // During incremental NR authoring the largest already mapped ID is not
  // unexpected merely because earlier questions are still being recovered.
  const n=inferred?(kind==='nr'&&standard?Math.max(0,...ids.map(id=>Number(id.slice(2)))):ids.length):expected;
  const check=Number.isInteger(n)&&n>=0&&n<=1536&&(!inferred||standard);
  const intended=check?Array.from({length:n},(_,i)=>prefix+(i+1)):[];
  const allowed=new Set(intended);
  return {mapped:ids.length,expected,inferred,duplicates,missing:check?intended.filter(id=>!counts.has(id)):[],unexpected:check?[...counts.keys()].filter(id=>!allowed.has(id)).sort(compareQuestionIds):[],nonstandard:inferred&&!standard};
}
export function coverageSignature(coverage){
 return JSON.stringify([coverage.expected,coverage.missing,coverage.unexpected,coverage.duplicates,coverage.nonstandard]);
}

// Suggest (never apply) a correction when an unexpected identifier is the only
// row between two adjacent reliable-looking physical neighbors. The teacher
// must compare it with print even when the contextual case is strong.
export function contextualCorrection(items,coverage){
 if(coverage.missing.length!==1||coverage.unexpected.length!==1||coverage.duplicates.length)return null;
 const [from]=coverage.unexpected,[to]=coverage.missing;
 const n=Number(to.slice(2)),kind=to.startsWith('MC')?'mc':null;
 if(!kind||n<=1)return null;
 const match=id=>items.find(i=>i.kind===kind&&i.id===id);
 const row=match(from),before=match('MC'+(n-1)),after=match('MC'+(n+1));
 const loc=i=>{
   if(!i?.choices||i.choices.length<2||i.choices.some(c=>!Number.isFinite(c.x)||!Number.isFinite(c.y)))return null;
   return {left:Math.min(...i.choices.map(c=>c.x)),right:Math.max(...i.choices.map(c=>c.x)),y:i.choices.reduce((s,c)=>s+c.y,0)/i.choices.length};
 };
 const p=loc(row),a=loc(before),b=loc(after);
 if(!p||!a||!b||!(a.y<p.y&&p.y<b.y))return null;
 const width=p.right-p.left;
 const same=q=>q&&width>0&&Math.abs(q.left-p.left)<=.2*width&&Math.abs(q.right-p.right)<=.2*width;
 if(!same(a)||!same(b)||Math.min(p.y-a.y,b.y-p.y)<.25*Math.max(p.y-a.y,b.y-p.y))return null;
 if(items.some(i=>i.kind===kind&&i!==row&&i!==before&&i!==after&&(()=>{const q=loc(i);return same(q)&&q.y>a.y&&q.y<b.y})()))return null;
 return {from,to};
}
