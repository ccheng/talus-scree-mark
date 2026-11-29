// Printed identity belongs to a row, independent of the order of blocks on the page.
export function planDiscoveryIds(kept, components, diagnostics, blockIds) {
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
  const used = new Set([...held, ...counts.keys()]);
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
  for (const { block, item, kind, claims, geometry } of requests) {
    let id = claims.length === 1 && counts.get(claims[0]) === 1 && !held.has(claims[0]) && (kind!=='nr'||[1,2,3,4].every(i=>!held.has(claims[0]+'.'+i))) ? claims[0] : null;
    let reason=kind==='nr'?(id?'unverified':claims.length?'conflict':'unverified'):undefined;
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
  const n=inferred?ids.length:expected;
  const check=Number.isInteger(n)&&n>=0&&n<=1536&&(!inferred||standard);
  const intended=check?Array.from({length:n},(_,i)=>prefix+(i+1)):[];
  const allowed=new Set(intended);
  return {mapped:ids.length,expected,inferred,duplicates,missing:check?intended.filter(id=>!counts.has(id)):[],unexpected:check?[...counts.keys()].filter(id=>!allowed.has(id)).sort(compareQuestionIds):[],nonstandard:inferred&&!standard};
}
export function coverageSignature(coverage){
 return JSON.stringify([coverage.expected,coverage.missing,coverage.unexpected,coverage.duplicates,coverage.nonstandard]);
}
