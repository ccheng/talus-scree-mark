// Blank-derived, peer-checked printed digit identity. Never interprets a fill as a digit.
// A missing or obscured witness is not contradictory evidence.
import {grayAt,quantile} from './omr-image.js';
import {project} from './projective.js';
const N=16, minSites=24;
const pc=n=>{n=n-((n>>>1)&0x5555);n=(n&0x3333)+((n>>>2)&0x3333);n=(n+(n>>>4))&0x0f0f;return (n+(n>>>8))&31};
const bits=s=>Array.from({length:N},(_,i)=>parseInt(s.slice(4*i,4*i+4),16));
const count=a=>a.reduce((n,v)=>n+pc(v),0);
const encode=a=>a.map(v=>v.toString(16).padStart(4,'0')).join('');
function sample(gray,m,x,y){const p=project(m,x,y);return p?grayAt(gray,p.x,p.y):NaN}
export function interiorMask(gray,m,choice){
 const {x,y,radius:r}=choice;
 if(!Number.isFinite(r)||r<1.5||r>22)return null;
 const values=[],raw=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const u=(i-7.5)/7.5,v=(j-7.5)/7.5;
  if(u*u+v*v>1){raw.push(null);continue;}
  const p=sample(gray,m,x+u*.78*r,y+v*.78*r);if(!Number.isFinite(p))return null;
  values.push(p);raw.push(p);
 }
 const bg=quantile(values,.86),dark=quantile(values,.10),contrast=bg-dark;
 if(contrast<25||bg<95)return null;
 const make=t=>Array.from({length:N},(_,j)=>Array.from({length:N},(_,i)=>raw[j*N+i]!==null&&raw[j*N+i]<bg-t*contrast?1<<i:0).reduce((a,b)=>a|b,0));
 const a=make(.40),b=make(.59),mass=count(a);
 if(mass<10||mass>81||count(b)<8||count(b)<mass*.66)return null;
 // Large ink spill to the circular rim is a likely filled or crossed-out bubble.
 let edge=0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)if((a[j]&(1<<i))&&((i-7.5)**2+(j-7.5)**2)>6.9**2)edge++;
 if(edge>mass*.22||shapeScore(a,b)<.82)return null;
 return {mask:encode(a),mass};
}
export function shapeScore(a,b){
 const na=count(a),nb=count(b);if(!na||!nb)return 0;
 let best=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let hit=0;for(let y=0;y<N;y++){const k=y+dy;if(k<0||k>=N)continue;const row=dx<0?a[y]>>>-dx:(a[y]<<dx)&65535;hit+=pc(row&b[k]);}
  best=Math.max(best,2*hit/(na+nb));
 }
 return best;
}
function nrItems(components){return components.filter(b=>b.kind==='nr').flatMap(b=>b.items.filter(i=>i.slots?.length===4&&i.slots.every(s=>s.choices.filter(c=>/^[0-9]$/.test(c.symbol)).length===10)).map(item=>({block:b,item})))}
function digitChoices(item){return item.slots.flatMap((s,column)=>s.choices.filter(c=>/^[0-9]$/.test(c.symbol)).map(choice=>({choice,column,symbol:choice.symbol})))}
function compare(mask,peers,expected,column,excludeSelf=false){
 const a=bits(mask),mass=count(a),scores=new Map();
 for(const q of peers){
  if(excludeSelf&&q.column===column)continue;
  if(Math.min(mass,q.mass)/Math.max(mass,q.mass)<.72)continue;
  const score=shapeScore(a,q.bits??bits(q.mask));
  const list=scores.get(q.symbol)??[];list.push(score);scores.set(q.symbol,list);
 }
 // Use the second best peer, not a single accidental resemblance.
 const ranked=[...scores].filter(([,s])=>s.length>=2).map(([symbol,s])=>({symbol,score:s.sort((a,b)=>b-a)[1]})).sort((a,b)=>b.score-a.score);
 const same=ranked.find(q=>q.symbol===expected)?.score??0,other=ranked.find(q=>q.symbol!==expected);
 return {same,other:other?.score??0,alternative:other?.symbol,labels:ranked.length};
}
function sufficient(sites){return sites.length>=minSites&&new Set(sites.map(q=>q.symbol)).size>=7&&[0,1,2,3].every(c=>sites.filter(q=>q.column===c).length>=5)}
export function enrollSemanticReferences(gray,m,components){
 const refs=[];
 for(const {block,item} of nrItems(components)){
  const raw=digitChoices(item).flatMap(({choice,column,symbol})=>{const p=interiorMask(gray,m,choice);return p?[{column,symbol,...p,bits:bits(p.mask)}]:[]});
  const good=raw.filter(q=>{const s=compare(q.mask,raw,q.symbol,q.column,true);return s.labels>=4&&s.same>=.78&&s.same-s.other>=.10;});
  // Pruning must not remove the peer support used to validate a site.
  let sites=good;for(let k=0;k<40;k++){const next=sites.filter(q=>{const s=compare(q.mask,sites,q.symbol,q.column,true);return s.labels>=4&&s.same>=.78&&s.same-s.other>=.10;});if(next.length===sites.length)break;sites=next;}
  if(sufficient(sites))refs.push({blockId:block.id,itemId:item.id,sites:sites.map(({column,symbol,mask})=>({column,symbol,mask}))});
 }
 return refs;
}
export function copySemanticReferences(refs,components){
 if(refs===undefined)return [];
 const fail=()=>{throw TypeError('Invalid printed digit reference evidence.')};
 if(!Array.isArray(refs)||refs.length>120)fail();
 const items=nrItems(components),seen=new Set();let total=0;
 return refs.map(ref=>{
  const entry=items.find(({block,item})=>block.id===ref?.blockId&&item.id===ref?.itemId);
  if(!entry||seen.has(ref.itemId)||!Array.isArray(ref.sites)||ref.sites.length>40||!sufficient(ref.sites))fail();
  seen.add(ref.itemId);total+=ref.sites.length;if(total>1200)fail();
  const ids=new Set();
  const sites=ref.sites.map(s=>{
   if(!s||!Number.isInteger(s.column)||s.column<0||s.column>3||typeof s.symbol!=='string'||!/^[0-9]$/.test(s.symbol)||typeof s.mask!=='string'||!/^[0-9a-f]{64}$/.test(s.mask)||ids.has(s.column+'/'+s.symbol))fail();
   const mass=count(bits(s.mask));if(mass<10||mass>81)fail();ids.add(s.column+'/'+s.symbol);
   return {column:s.column,symbol:s.symbol,mask:s.mask};
  });
  // Validate the stored peer discrimination, not merely its shape.
  const peers=sites.map(s=>({...s,bits:bits(s.mask),mass:count(bits(s.mask))}));
  if(peers.some(q=>{const s=compare(q.mask,peers,q.symbol,q.column,true);return s.labels<4||s.same<.78||s.same-s.other<.10;}))fail();
  return {blockId:ref.blockId,itemId:ref.itemId,sites};
 });
}
export function inspectSemanticIdentity(gray,profile,pose){
 const refs=profile.semanticReferences??[];
 if(!refs.length)return {status:'unavailable',blocks:[],enrolled:0};
 const blocks=[],all=[];
 for(const ref of refs){
  const block=profile.components.find(b=>b.id===ref.blockId),item=block?.items.find(i=>i.id===ref.itemId);
  if(!item)continue;
  const m=pose.refined?.find(b=>b.id===block.id)?.matrix??pose.pageToSource;
  const peers=ref.sites.map(s=>({...s,bits:bits(s.mask),mass:count(bits(s.mask))}));
  const observations=[];
  for(const site of peers){
   const choice=item.slots[site.column].choices.find(c=>c.symbol===site.symbol);
   const base=interiorMask(gray,m,choice);if(!base)continue;
   // Probe only sub-bubble sampling phases, never change the registered transform.
   // Use the best expected AND alternative scores across the same phase bank.
   const variants=[base],delta=choice.radius*.065;
   for(const dy of [-delta,0,delta])for(const dx of [-delta,0,delta]){
    if(!dx&&!dy)continue;
    const p=interiorMask(gray,m,{...choice,x:choice.x+dx,y:choice.y+dy});
    if(p)variants.push(p);
   }
   const scores=variants.map(p=>({...compare(p.mask,peers,site.symbol,site.column,true),own:shapeScore(bits(p.mask),site.bits)}));
   const same=Math.max(...scores.map(q=>q.same)),own=Math.max(...scores.map(q=>q.own)),other=Math.max(...scores.map(q=>q.other));
   const alternative=scores.find(q=>q.other===other)?.alternative;
   const agree=same>=.78&&same-other>=.09&&own>=.76;
   const contradict=other>=.87&&other-same>=.19&&own<.74;
   observations.push({column:site.column,symbol:site.symbol,state:agree?'agree':contradict?'contradiction':'uncertain',alternative,score:contradict?other:same,expectedScore:same,alternativeScore:other,ownScore:own});
  }
  const good=observations.filter(o=>o.state==='agree'),bad=observations.filter(o=>o.state==='contradiction');
  const incompatible=bad.length>=2&&new Set(bad.map(o=>o.symbol)).size>=2;
  const status=incompatible?'incompatible':bad.length?'uncertain':good.length>=18&&new Set(good.map(o=>o.symbol)).size>=6&&[0,1,2,3].every(c=>good.filter(o=>o.column===c).length>=3)?'corroborated':'insufficient';
  blocks.push({id:block.id,itemId:item.id,status,enrolled:peers.length,agree:good.length,contradictions:bad,uncertain:observations.filter(o=>o.state==='uncertain').length,unobserved:peers.length-observations.length});all.push(...bad);
 }
 return {status:blocks.some(b=>b.status==='incompatible')?'incompatible':blocks.length&&blocks.every(b=>b.status==='corroborated')?'corroborated':all.length?'uncertain':'insufficient',enrolled:refs.reduce((n,r)=>n+r.sites.length,0),blocks};
}
