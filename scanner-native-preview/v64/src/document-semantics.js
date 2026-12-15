// R3: spatial semantic evidence from a general printed-text OCR engine.
// Only allowlisted structural tokens leave the transient OCR job. Neither
// arbitrary document text nor student names enter profiles or diagnostics.
import {fitProjectiveSamples,invertProjective,project} from './projective.js';
const box=(b)=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0;
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
const union=bs=>{const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));return {x,y,width:Math.max(...bs.map(b=>b.x+b.width))-x,height:Math.max(...bs.map(b=>b.y+b.height))-y};};
const normalized=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const validKey=k=>typeof k==='string'&&/^(heading-(mc|nr|wr)|choices-header|number:[1-9][0-9]{0,3}|nr:[1-9][0-9]{0,3}|wr:[1-9][0-9]{0,3})$/.test(k);
export function semanticTokens(lines){
 const tokens=[];
 for(const line of lines.slice(0,300)){
  const words=(line.words??[]).filter(w=>box(w.bounds)&&Number.isFinite(w.confidence));
  const add=(key,ws,extra={})=>{if(!validKey(key)||ws.some(w=>w.confidence<70))return;tokens.push({key,bounds:union(ws.map(w=>w.bounds)),confidence:Math.min(...ws.map(w=>w.confidence)),...extra});};
  for(let i=0;i<words.length;i++){
   const w=words[i],a=normalized(w.text),b=normalized(words[i+1]?.text),pair=a+b;
   if(a==='multiplechoice')add('heading-mc',[w]);else if(pair==='multiplechoice')add('heading-mc',words.slice(i,i+2));
   if(['numericalresponse','numericresponse','computedresults'].includes(a))add('heading-nr',[w]);else if(['numericalresponse','numericresponse','computedresults'].includes(pair))add('heading-nr',words.slice(i,i+2));
   if(a==='writtenresponse')add('heading-wr',[w]);else if(pair==='writtenresponse')add('heading-wr',words.slice(i,i+2));
   if(/^[1-9][0-9]{0,3}$/.test(a))add('number:'+a,[w]);
   if(/^(nr|wr)[1-9][0-9]{0,3}$/.test(a))add(a.slice(0,2)+':'+a.slice(2),[w]);
   else if(['nr','wr'].includes(a)&&/^[1-9][0-9]{0,3}$/.test(b))add(a+':'+b,words.slice(i,i+2));
   if(a==='abcd'||a==='abcde')add('choices-header',[w],{choiceCount:a.length});
   else if(words.slice(i,i+5).map(q=>normalized(q.text)).join('')==='abcde')add('choices-header',words.slice(i,i+5),{choiceCount:5});
   else if(words.slice(i,i+4).map(q=>normalized(q.text)).join('')==='abcd')add('choices-header',words.slice(i,i+4),{choiceCount:4});
  }
 }
 return tokens.filter((t,i)=>!tokens.slice(0,i).some(q=>q.key===t.key&&Math.hypot(center(q.bounds).x-center(t.bounds).x,center(q.bounds).y-center(t.bounds).y)<2)).slice(0,240);
}
function nearNumber(t,item){
 const first=item.choices?.[0];if(!first)return false;
 const p=center(t.bounds),pitch=item.choices.length>1?Math.hypot(item.choices[1].x-first.x,item.choices[1].y-first.y):12;
 return p.x<first.x-first.radius&&p.x>first.x-Math.max(36,2.8*pitch)&&Math.abs(p.y-first.y)<Math.max(3,first.radius*1.5);
}
export function reconcileDocumentSemantics(result,tokens,{nrSearchHints=[]}={}){
 const headings=tokens.filter(t=>t.key.startsWith('heading-')||t.key==='choices-header'),numbers=tokens.filter(t=>t.key.startsWith('number:'));
 const removed=[],headingConflicts=[],suggestions=[],components=[];
 for(const b of result.components){
  if(b.kind!=='mc'){components.push(b);continue;}
  const items=[];
  for(const item of b.items){
   const label=numbers.filter(t=>nearNumber(t,item));
   const heading=headings.find(t=>item.choices.filter(c=>c.x>=t.bounds.x-1.5&&c.x<=t.bounds.x+t.bounds.width+1.5&&c.y>=t.bounds.y-1.5&&c.y<=t.bounds.y+t.bounds.height+1.5).length>=2);
   const printed=(result.diagnostics??[]).find(d=>d.id===b.id&&d.row===item.id&&d.decision==='confirmed'&&Number.isInteger(d.number));
   // OCR can withhold a suspicious proposal for teacher inspection; it
   // cannot silently discard a confirmed numbered response.
   if(heading&&!label.length&&!printed){removed.push({id:b.id,row:item.id,bounds:item.bounds,role:heading.key});continue;}
   if(heading)headingConflicts.push({id:b.id,row:item.id,bounds:item.bounds,role:heading.key});
   if(label.length===1)suggestions.push({id:b.id,row:item.id,ocrNumberSuggestion:Number(label[0].key.slice(7)),agreement:printed?printed.number===Number(label[0].key.slice(7)):null});
   items.push(item);
  }
  if(items.length)components.push(items.length===b.items.length?b:{...b,items,bounds:union(items.map(i=>i.bounds))});
 }
 const surviving=new Set(components.map(b=>b.id));
 const diagnostics=(result.diagnostics??[]).filter(d=>surviving.has(d.id)&&!removed.some(r=>r.id===d.id&&r.row===d.row)).map(d=>({...d}));
 for(const h of headingConflicts)for(const d of diagnostics)if(d.id===h.id&&d.row===h.row&&d.decision==='confirmed')d.decision='review';
 for(const s of suggestions){
  diagnostics.push({...s,decision:'review',ocrEvidence:true});
  if(s.agreement===false){
   // Contradictory OCR is a review flag, not a replacement identity.
   for(const d of diagnostics)if(d.id===s.id&&d.row===s.row&&d.decision==='confirmed')d.decision='review';
  }
 }
 const conflicts=[...(result.conflictRegions??[])];
 for(const r of [...removed,...headingConflicts])if(!conflicts.some(c=>overlap(c.bounds,r.bounds)))conflicts.push({bounds:r.bounds,requiresResolution:true,reason:'Printed heading or column labels overlap this proposed MC row. Inspect; omit if this is not a response.',documentHeading:r.role});
 const labels=tokens.filter(t=>/^nr:/.test(t.key));
 // An explicit NR label without a nearby block is a search hint, not a mapping.
 for(const t of labels){
  const p=center(t.bounds);
  // An independently localized blocked NR grid provides a search-size
  // prior, not a trusted answer mapping. It can seed label-based recovery
  // even when zero NR grids were admitted.
  const peers=[...components.filter(b=>b.kind==='nr'),...nrSearchHints.filter(box).map(bounds=>({bounds}))];
  if(!peers.length||labels.filter(q=>q.key===t.key).length!==1||
    [...peers,...conflicts].some(b=>Math.abs(p.x-center(b.bounds).x)<=b.bounds.width*.48&&p.y>=b.bounds.y-65&&p.y<=b.bounds.y+b.bounds.height))continue;
  const q=[...peers].sort((a,b)=>Math.abs(a.bounds.y-p.y)-Math.abs(b.bounds.y-p.y))[0];
  if(Math.abs(q.bounds.y-p.y)>65)continue;
  const bounds={x:p.x-q.bounds.width/2,y:q.bounds.y,width:q.bounds.width,height:q.bounds.height};
  const frame=result.page;
  if(!frame||bounds.x<0||bounds.y<0||bounds.x+bounds.width>frame.width||bounds.y+bounds.height>frame.height||[...components,...conflicts,...nrSearchHints.filter(box).map(bounds=>({bounds}))].some(b=>overlap(b.bounds,bounds)))continue;
  conflicts.push({bounds,requiresResolution:true,recovery:'nr',reason:'Printed NR label suggests an unmapped response. Search and verify the actual grid.',documentLabel:t.key});
 }
 return {...result,components,diagnostics,conflictRegions:conflicts,status:removed.length||headingConflicts.length?'review':result.status,documentSummary:{headings:headings.length,numberSuggestions:suggestions.length,withheldHeadingRows:removed.length,numberConflicts:suggestions.filter(s=>s.agreement===false).length}};
}
export function copyDocumentReferences(refs,page){
 if(refs===undefined)return [];
 if(!Array.isArray(refs)||refs.length>120)throw TypeError('Invalid document text references');
 const seen=new Set();
 return refs.map(r=>{
  if(!r||!validKey(r.key)||seen.has(r.key)||!box(r.bounds)||r.bounds.x<0||r.bounds.y<0||r.bounds.x+r.bounds.width>page.width||r.bounds.y+r.bounds.height>page.height)throw TypeError('Invalid document text reference');
  seen.add(r.key);return {key:r.key,bounds:{x:r.bounds.x,y:r.bounds.y,width:r.bounds.width,height:r.bounds.height}};
 });
}
export function enrollDocumentReferences(tokens,page,components){
 const eligible=tokens.filter(t=>t.key.startsWith('heading-')||/^nr:|^wr:/.test(t.key)||t.key.startsWith('number:')&&components.some(b=>b.kind==='mc'&&b.items.some(i=>i.id==='MC'+t.key.slice(7)&&nearNumber(t,i))));
 const unique=eligible.filter(t=>box(t.bounds)&&t.bounds.x>=0&&t.bounds.y>=0&&t.bounds.x+t.bounds.width<=page.width&&t.bounds.y+t.bounds.height<=page.height&&tokens.filter(q=>q.key===t.key).length===1).slice(0,120);
 return copyDocumentReferences(unique,page);
}
export function fitDocumentTextPose(profile,observed,seed){
 if(!Array.isArray(observed)||observed.length>240||!seed)return null;
 const refs=profile.documentReferences??[];
 const pairs=refs.flatMap(r=>{const matches=observed.filter(o=>o?.key===r.key&&[o.x,o.y].every(Number.isFinite));return matches.length===1?[{reference:center(r.bounds),observed:matches[0]}]:[];}).sort((a,b)=>a.reference.y-b.reference.y||a.reference.x-b.reference.x);
 if(pairs.length<6)return null;
 const held=pairs.filter((_,i)=>i%3===0),fit=pairs.filter((_,i)=>i%3!==0);
 if(fit.length<4||held.length<2)return null;
 const extent=(a,k)=>Math.max(...a.map(p=>p.reference[k]))-Math.min(...a.map(p=>p.reference[k]));
 if(extent(fit,'x')<profile.page.width*.22||extent(fit,'y')<profile.page.height*.08||extent(held,'x')<profile.page.width*.12||extent(held,'y')<profile.page.height*.05)return null;
 const matrix=fitProjectiveSamples(fit.map(p=>p.reference),fit.map(p=>p.observed)),inv=matrix&&invertProjective(matrix),old=invertProjective(seed);
 if(!inv||!old)return null;
 const errors=(group,m)=>group.map(p=>{const q=project(m,p.observed.x,p.observed.y);return q?Math.hypot(q.x-p.reference.x,q.y-p.reference.y):Infinity;});
 const before=errors(held,old),after=errors(held,inv),mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 if(Math.max(...after)>3||mean(after)>1.8||mean(before)-mean(after)<.45||Math.max(...errors(fit,inv))>3)return null;
 // Restrict the new hypothesis to the measured page neighborhood.
 const choices=profile.components.flatMap(b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)));
 if(choices.some(c=>{const s=project(matrix,c.x,c.y),q=s&&project(old,s.x,s.y);return !q||Math.hypot(q.x-c.x,q.y-c.y)>65;}))return null;
 return {matrix,fit:fit.length,heldOut:held.length,meanBefore:mean(before),meanAfter:mean(after)};
}

// A printed label is a teacher-facing suggestion tied to this physical grid.
export function nrDocumentLabel(tokens,region){
 if(!box(region))return null;
 const plausible=(tokens??[]).filter(t=>/^nr:[1-9][0-9]{0,3}$/.test(t.key)&&box(t.bounds)).filter(t=>{
  const c=center(t.bounds),x=region.x+region.width/2;
  return Math.abs(c.x-x)<=region.width*.42&&c.y>=region.y-58&&c.y<=region.y+Math.min(36,region.height*.28);
 });
 const ids=[...new Set(plausible.map(t=>Number(t.key.slice(3))))];
 return ids.length===1?ids[0]:null;
}

// R5: test independent recognized text against the selected content pose,
// not only the OCR fit that generated a hypothesis. Use unique labels,
// exclude duplicated numbers, and report region-local contradictions.
export function corroborateDocumentPose(profile,observed,pose){
 const refs=profile.documentReferences??[],tokens=Array.isArray(observed)?observed:[];
 if(tokens.length>240||!pose?.pageToSource)return {status:'unavailable',matches:0,regions:[]};
 const regions=profile.components.map(b=>({id:b.id,agreement:0,conflicts:0}));
 const matches=[],conflicts=[];
 for(const r of refs){
  const hits=tokens.filter(t=>t?.key===r.key&&[t.x,t.y].every(Number.isFinite));if(hits.length!==1)continue;
  const block=profile.components.find(b=>b.items.some(i=>r.key==='number:'+i.id.replace(/^MC/,'')&&i.kind==='mc'||r.key==='nr:'+i.id.replace(/^NR/,'')&&i.kind==='nr'));
  const matrix=block?pose.refined?.find(f=>f.id===block.id)?.matrix??pose.pageToSource:pose.pageToSource;
  const inv=invertProjective(matrix),q=inv&&project(inv,hits[0].x,hits[0].y),c=center(r.bounds);
  if(!q)continue;
  const error=Math.hypot(q.x-c.x,q.y-c.y),region=regions.find(b=>b.id===block?.id);
  if(error<=3.5){matches.push({key:r.key,x:c.x,y:c.y,error});if(region)region.agreement++;}
  else if(error>7){conflicts.push({key:r.key,error,region:block?.id??null});if(region)region.conflicts++;}
 }
 const width=profile.page.width,height=profile.page.height,span=k=>matches.length?Math.max(...matches.map(p=>p[k]))-Math.min(...matches.map(p=>p[k])):0;
 const localMatches=regions.filter(r=>r.agreement>0).length;
 const status=conflicts.some(c=>c.region)?'incompatible':matches.length>=6&&localMatches>=4&&span('x')>=width*.25&&span('y')>=height*.07&&matches.length>=3*(conflicts.length||1)?'corroborated':'insufficient';
 return {status,matches:matches.length,localMatches,regions,conflicts,coverage:{width:span('x')/width,height:span('y')/height}};
}
