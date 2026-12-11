import {recoverLattice} from './structural-lattice.js';
import {refineRingSet} from '../nr-metrology.js';

// Bound computation independently of the semantic raster resolution. Coordinates
// returned to the semantic audit and mapping are always in original raster units.
export function structuralProposal(im,w,h,prior,direct,ring,{auditSites,extractInterior,classify,anchors,allowIncomplete=false,resolveCollective=(_grid,audit)=>audit}){
 if(prior?.status==='provisional-review'&&!allowIncomplete&&!anchors)return prior;
 const hard=['blocked-symbols','blocked-uncertain'].includes(prior?.status);
 const oldWarnings=prior?.semantic?.sites?.filter(s=>['contradictory','uncertain'].includes(s.state))??[];
 if(!['unresolved','blocked-geometry','blocked-symbols','blocked-uncertain','provisional-review'].includes(prior?.status)||hard&&!oldWarnings.length||!hard&&(prior.semantic?.contradictions?.length||prior.semantic?.uncertain?.length)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||im.length!==w*h)return prior;
 const factor=Math.max(1,Math.max(w,h)/220),width=Math.floor((w-1)/factor)+1,height=Math.floor((h-1)/factor)+1;
 const pixels=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=i*factor,y=j*factor,x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),u=x-x0,v=y-y0;
  pixels[j*width+i]=Math.round((1-v)*((1-u)*im[y0*w+x0]+u*im[y0*w+x1])+v*((1-u)*im[y1*w+x0]+u*im[y1*w+x1]));
 }
 const hint=Array.isArray(anchors)&&anchors.length===4?{anchors:anchors.map(([x,y])=>[x/factor,y/factor])}:null;
 const proposal=recoverLattice(pixels,width,height,{x:0,y:0,width,height},{prior:hint});
 if(proposal.status!=='review-only'||proposal.automaticAcceptance!==false)return prior;
 const convert=c=>({...c,x:c.x*factor,y:c.y*factor,radius:c.radius*factor,ringRadius:c.ringRadius*factor});
 const at=(x,y)=>{if(x<0||y<0||x>=w-1||y>=h-1)return NaN;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;return (1-v)*((1-u)*im[j*w+i]+u*im[j*w+i+1])+v*((1-u)*im[(j+1)*w+i]+u*im[(j+1)*w+i+1]);};
 const all=refineRingSet(at,[...proposal.centers,...proposal.decimals].map(convert),{x:0,y:0,width:w-1,height:h-1});
 const centers=all.slice(0,40).map(c=>({...c,ringRadius:c.radius})),decimals=all.slice(40).map(c=>({...c,ringRadius:c.radius}));
 const q=proposal.affine,pitch=[Math.hypot(q[2],q[5])*factor,Math.hypot(q[3],q[4])*factor];
 const grid={status:'provisional',centers:centers.map(c=>[c.x,c.y]),pitch};
 const witnesses=[...direct,...ring];
 for(const c of centers){
  const g=extractInterior(im,w,h,[c.x,c.y,c.ringRadius,c.ringRadius],classify);
  if(g)witnesses.push([...g.glyph,'ring-interior',c.ringRadius,c.ringRadius]);
 }
 let semantic=auditSites(grid,witnesses);
 if(!['review','contradictory'].includes(semantic.status)||semantic.sites?.length!==40)return prior;
 // A previously blocked interpretation cannot be silently replaced. Retain its
 // physical warnings only when they correspond to the same sites in this lattice.
 if(hard){
  const limit=.25*Math.min(...pitch);
  if(oldWarnings.some(s=>!Number.isInteger(s.index)||s.index<0||s.index>=40||s.row!==Math.floor(s.index/4)||s.column!==s.index%4||s.expected!==s.row||!Array.isArray(s.center)||s.center.length!==2||!s.center.every(Number.isFinite)||Math.hypot(s.center[0]-grid.centers[s.index][0],s.center[1]-grid.centers[s.index][1])>limit))return prior;
  const sites=semantic.sites.map(s=>{const old=oldWarnings.find(t=>t.index===s.index);return old?{...s,center:old.center,state:old.state==='contradictory'||s.state==='contradictory'?'contradictory':'uncertain',observations:[...old.observations,...s.observations]}:s;});
  const contradictions=sites.filter(s=>s.state==='contradictory').map(s=>s.index),uncertain=sites.filter(s=>s.state==='uncertain').map(s=>s.index);
  semantic={status:contradictions.length?'contradictory':'review',sites,contradictions,uncertain};
 }
 semantic=resolveCollective(grid,semantic);
 const draft={status:'structural-draft',automaticAcceptance:false,centers,decimals,score:proposal.score};
 if((hard&&semantic.uncertain?.length)||semantic.status==='contradictory'||semantic.contradictions?.length)return {...prior,status:prior.status==='blocked-symbols'||semantic.contradictions?.length?'blocked-symbols':'blocked-uncertain',grid,semantic,structuralDraft:draft,automaticAcceptance:false};
 return {...draft,status:'structural-review',semantic,geometry:{status:'structural-review'}};
}

// Inferred positional labels are deliberately not printed-digit classifications.
export function mapStructuralOutput(output,region,scale,validate){
 if(output?.status!=='structural-review'||output.automaticAcceptance!==false||output.semantic?.status!=='review'||output.semantic.contradictions?.length!==0||output.semantic.sites?.length!==40)return null;
 return mapInferredSlots(output,region,scale,validate);
}
// This mapping can only travel inside a hard semantic lock. It is not an admitted
// review result and may not enter ordinary reconciliation before printed verification.
export function mapStructuralDraft(output,region,scale,validate){
 if(!['blocked-symbols','blocked-uncertain'].includes(output?.status)||output.automaticAcceptance!==false||output.structuralDraft?.status!=='structural-draft'||!output.semantic?.sites?.some(s=>['contradictory','uncertain'].includes(s.state)))return null;
 return mapInferredSlots(output.structuralDraft,region,scale,validate);
}
function mapInferredSlots(output,region,scale,validate){
 if(output.automaticAcceptance!==false||output.centers?.length!==40||output.decimals?.length!==2||!Number.isFinite(scale)||scale<=0)return null;
 const cells=[...output.centers,...output.decimals];
 if(cells.some(c=>!c||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0||c.observed!==false))return null;
 if(output.centers.some((c,i)=>c.column!==i%4||c.symbol!==String(Math.floor(i/4)))||output.decimals.some((c,i)=>c.column!==i+1||c.symbol!=='.'))return null;
 const choice=c=>({x:region.x+c.x/scale,y:region.y+c.y/scale,radius:c.radius/scale,symbol:c.symbol,observed:false,provenance:'inferred'});
 const slots=Array.from({length:4},(_,i)=>({choices:[...(i===1||i===2?[choice(output.decimals[i-1])]:[]),...output.centers.filter(c=>c.column===i).map(choice)]}));
 try{validate(slots,region);}catch{return null;}
 return {semantic:true,structural:true,headerVerified:false,missingDecimals:0,numberSuggestion:null,slots};
}
