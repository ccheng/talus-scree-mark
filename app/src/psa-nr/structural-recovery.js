import {recoverLattice} from './structural-lattice.js';

// Bound computation independently of the semantic raster resolution. Coordinates
// returned to the semantic audit and mapping are always in original raster units.
export function structuralProposal(im,w,h,prior,direct,ring,{auditSites,extractInterior,classify}){
 if(!['unresolved','blocked-geometry'].includes(prior?.status)||prior.semantic?.contradictions?.length||prior.semantic?.uncertain?.length||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||im.length!==w*h)return prior;
 const factor=Math.max(1,Math.max(w,h)/220),width=Math.floor((w-1)/factor)+1,height=Math.floor((h-1)/factor)+1;
 const pixels=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=i*factor,y=j*factor,x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),u=x-x0,v=y-y0;
  pixels[j*width+i]=Math.round((1-v)*((1-u)*im[y0*w+x0]+u*im[y0*w+x1])+v*((1-u)*im[y1*w+x0]+u*im[y1*w+x1]));
 }
 const proposal=recoverLattice(pixels,width,height,{x:0,y:0,width,height});
 if(proposal.status!=='review-only'||proposal.automaticAcceptance!==false)return prior;
 const convert=c=>({...c,x:c.x*factor,y:c.y*factor,radius:c.radius*factor,ringRadius:c.ringRadius*factor});
 const centers=proposal.centers.map(convert),decimals=proposal.decimals.map(convert);
 const q=proposal.affine,pitch=[Math.hypot(q[2],q[5])*factor,Math.hypot(q[3],q[4])*factor];
 const grid={status:'provisional',centers:centers.map(c=>[c.x,c.y]),pitch};
 const witnesses=[...direct,...ring];
 for(const c of centers){
  const g=extractInterior(im,w,h,[c.x,c.y,c.ringRadius,c.ringRadius],classify);
  if(g)witnesses.push([...g.glyph,'ring-interior',c.ringRadius,c.ringRadius]);
 }
 const semantic=auditSites(grid,witnesses);
 if(semantic.status==='contradictory'||semantic.contradictions?.length)return {...prior,status:'blocked-symbols',grid,semantic,automaticAcceptance:false};
 if(semantic.status!=='review'||semantic.sites?.length!==40)return prior;
 return {status:'structural-review',automaticAcceptance:false,centers,decimals,score:proposal.score,semantic,geometry:{status:'structural-review'}};
}

// Inferred positional labels are deliberately not printed-digit classifications.
export function mapStructuralOutput(output,region,scale,validate){
 if(output?.status!=='structural-review'||output.automaticAcceptance!==false||output.semantic?.status!=='review'||output.semantic.contradictions?.length!==0||output.semantic.sites?.length!==40||output.centers?.length!==40||output.decimals?.length!==2||!Number.isFinite(scale)||scale<=0)return null;
 const cells=[...output.centers,...output.decimals];
 if(cells.some(c=>!c||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0||c.observed!==false))return null;
 if(output.centers.some((c,i)=>c.column!==i%4||c.symbol!==String(Math.floor(i/4)))||output.decimals.some((c,i)=>c.column!==i+1||c.symbol!=='.'))return null;
 const choice=c=>({x:region.x+c.x/scale,y:region.y+c.y/scale,radius:c.radius/scale,symbol:c.symbol,observed:false,provenance:'inferred'});
 const slots=Array.from({length:4},(_,i)=>({choices:[...(i===1||i===2?[choice(output.decimals[i-1])]:[]),...output.centers.filter(c=>c.column===i).map(choice)]}));
 try{validate(slots,region);}catch{return null;}
 return {semantic:true,structural:true,headerVerified:false,missingDecimals:0,numberSuggestion:null,slots};
}
