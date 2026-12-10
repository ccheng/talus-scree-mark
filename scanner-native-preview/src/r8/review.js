// Teacher-facing review transaction for R8 measured alternatives. No mutations.
import {createMarkerlessProfile,intersects,validBounds} from '../profile-authoring.js';
import {validateAlbertaMapping} from '../alberta-nr-grid.js';
import {candidateConflict} from './arbitration.js';
import {associate,mappingContract,minimumAssignment} from './association.js';
import {block as makeBlock,boundsOf} from './reconstruct.js';
const cells=i=>i.choices??i.slots.flatMap(s=>s.choices);
const group=i=>({id:i.id,kind:i.kind==='mc'?1:2,points:cells(i).map(c=>[c.x,c.y,c.radius])});
const inside=(outer,inner)=>outer.x<=inner.x&&outer.y<=inner.y&&outer.x+outer.width>=inner.x+inner.width&&outer.y+outer.height>=inner.y+inner.height;
const union=bs=>{const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y)),r=Math.max(...bs.map(b=>b.x+b.width)),b=Math.max(...bs.map(b=>b.y+b.height));return {x,y,width:r-x,height:b-y};};
export function planR8Review({alternative,blocks,kept,locks,exclusions,page,itemId,scope,newBlockId}){
 const g=alternative.mapping;
 if(!mappingContract(g)||alternative.automaticAcceptance!==false||!alternative.teacherSelectionRequired)throw Error('Invalid recovery proposal.');
 if(scope==='mc-only'&&g.kind!==1)throw Error('This is a multiple-choice-only assessment.');
 if(!new RegExp('^'+(g.kind===1?'MC':'NR')+'[1-9][0-9]*$').test(itemId))throw Error('Enter the actual printed question number.');
 const b=makeBlock(g,itemId),item=b.items[0];
 if(!validBounds(b.bounds)||exclusions.some(z=>intersects(z,b.bounds)))throw Error('This proposal overlaps an assessment exclusion.');
 const touched=blocks.flatMap(b=>b.items.filter(i=>candidateConflict(g,group(i))).map(i=>({block:b,item:i})));
 if(touched.some(t=>kept.has(t.block.id)))throw Error('A confirmed block is protected. Use its normal Edit action to revise it.');
 // A competing mapping can only be replaced if it is entirely represented
 // by the recovered physical sites. No unrelated row or partial bank removal.
 for(const t of touched){
  const points=group(t.item).points;
  const distances=points.map(p=>g.points.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
  const admissible=(v,j)=>v<=Math.max(1.25,.65*g.points[j][2]);
  const pairs=minimumAssignment(distances.map(row=>row.map((v,j)=>admissible(v,j)?v:1e6+v)));
  if(pairs.length!==points.length||pairs.some(([i,j])=>!admissible(distances[i][j],j)))
   throw Error('The alternative overlaps a different or incomplete mapping. Inspect and correct that mapping first.');
 }
 // A complete MC row may repair a strictly contained partial row in situ.
 // The preceding one-to-one site check protects every pre-existing site.
 // Keep its multi-row block identity and recompute bounds; the profile
 // validator still rejects any actual collision with another item/block.
 const same=touched.length===1&&touched[0].item.kind===b.kind&&
  (g.kind===1||associate(g,group(touched[0].item),false))?touched[0]:null;
 // Never renumber another question merely because a detector inferred a number.
 const removed=touched.map(t=>t.item.id);
 if(blocks.some(b=>b.items.some(i=>i.id===itemId&&!removed.includes(i.id))))throw Error('That question number is already mapped.');
 const next=[];
 for(const old of blocks){
  const items=old.items.filter(i=>!touched.some(t=>t.block===old&&t.item===i));
  if(same?.block===old){
   const ordered=old.items.map(i=>i===same.item?item:i);
   next.push({...old,items:ordered,bounds:union(ordered.map(i=>i.bounds))});
  }else if(items.length)next.push(items.length===old.items.length?old:{...old,items,bounds:union(items.map(i=>i.bounds))});
 }
 const target=same?.block.id??newBlockId;
 if(!same)next.push({...b,id:target});
 // A lock is releasable only by an explicit review of this actual alternative.
 // If its affected geometry also intersects a retained distinct response, abstain.
 const relevant=locks.filter(l=>!l.reviewed&&!l.omitted&&intersects(l.bounds,b.bounds));
 if(g.kind===1&&relevant.length)throw Error('A multiple-choice proposal cannot resolve a numerical-response printed-digit warning.');
 const reviewRegion=union([b.bounds,alternative.original?.bounds??b.bounds,...relevant.map(l=>l.bounds)]);
 if(reviewRegion.width>205||reviewRegion.height>310)throw Error('The printed warning is too broad for this recovery. Inspect it separately.');
 for(const l of relevant){
  if(!l.semanticBlocked?.sites?.length||!intersects(l.bounds,reviewRegion))throw Error('Resolve the unlocalized printed-digit warning separately.');
  if(next.some(q=>q.items.some(i=>i.id!==itemId&&intersects(i.bounds,l.bounds))))throw Error('The printed-digit warning also affects another mapped response.');
 }
 if(g.kind===2)validateAlbertaMapping(item.slots,item.bounds);
 createMarkerlessProfile({id:'draft',revision:1,name:'Draft',page,components:next,exclusions,scope});
 const targetBlock=next.find(q=>q.id===target);
 return {next,item,targetBlock,removed,affectedBlocks:[...new Set(touched.map(t=>t.block.id))],relevant,reviewRegion,requiresExplicitPrintedReview:relevant.length>0};
}
export function confirmR8Locks(locks,plan,explicitPrintedReview){
 if(plan.relevant.length&&!explicitPrintedReview)throw Error('Confirm the printed digits against the displayed alternative before resolving the warning.');
 return locks.map(l=>plan.relevant.includes(l)?{...l,reviewed:true,requiresResolution:false,manualPrintedVerification:true,reviewMethod:'r8-displayed-alternative',reviewedAgainst:{question:plan.item.id,bounds:plan.item.bounds}}:l);
}
