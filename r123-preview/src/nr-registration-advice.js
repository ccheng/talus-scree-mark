// CR2: advisory NR translation from bounded, one-to-one printed ring associations.
// No grade or registration decision may depend on this module.
import {pageRingCandidates} from './profile-authoring.js';
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:NaN};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function fitNrTranslation(block,outlines,allChoices){
 if(block?.kind!=='nr'||block.items?.length!==1||block.items[0].slots?.length!==4||!Array.isArray(outlines)||outlines.length<20||outlines.length>=240)return null;
 const slots=block.items[0].slots;
 if(slots.some(s=>![10,11].includes(s.choices.length)))return null;
 const sites=slots.flatMap((s,c)=>s.choices.map((choice,r)=>({choice,c,r,held:(c+r)%2===0})));
 if(sites.length!==42||sites.some(s=>![s.choice.x,s.choice.y,s.choice.radius].every(Number.isFinite)||s.choice.radius<=0))return null;
 const limit=sites.map(s=>Math.min(.80*s.choice.radius,.24*Math.min(...allChoices.filter(other=>other!==s.choice).map(other=>dist(other,s.choice)))));
 if(limit.some(l=>!Number.isFinite(l)||l<=0))return null;
 const radius=med(sites.map(s=>s.choice.radius));
 const fitSites=sites.filter(s=>!s.held),holdSites=sites.filter(s=>s.held);
 function associate(group,dx,dy,tolerance,excluded=new Set()){
  const pairs=[];
  for(const s of group)for(const o of outlines){
   if(excluded.has(o)||![o.x,o.y,o.radius].every(Number.isFinite)||o.radius<.65*s.choice.radius||o.radius>1.4*s.choice.radius)continue;
   const error=Math.hypot(o.x-s.choice.x-dx,o.y-s.choice.y-dy);
   if(error<=tolerance(s))pairs.push({s,o,error});
  }
  pairs.sort((a,b)=>a.error-b.error);
  const usedSites=new Set(),usedOutlines=new Set(excluded);
  return pairs.filter(({s,o})=>{if(usedSites.has(s)||usedOutlines.has(o))return false;usedSites.add(s);usedOutlines.add(o);return true;});
 }
 const seed=associate(fitSites,0,0,s=>limit[sites.indexOf(s)]);
 if(seed.length<15||[0,1,2,3].some(c=>seed.filter(p=>p.s.c===c).length<3))return null;
 const dx=med(seed.map(p=>p.o.x-p.s.choice.x)),dy=med(seed.map(p=>p.o.y-p.s.choice.y)),shift=Math.hypot(dx,dy);
 if(shift<.12*radius||shift>.65*radius||limit.some(l=>shift>l))return null;
 const fitted=associate(fitSites,dx,dy,s=>.28*s.choice.radius);
 if(fitted.length<15||[0,1,2,3].some(c=>fitted.filter(p=>p.s.c===c).length<3))return null;
 const used=new Set(fitted.map(p=>p.o));
 const held=associate(holdSites,dx,dy,s=>.28*s.choice.radius,used);
 if(held.length<15||[0,1,2,3].some(c=>held.filter(p=>p.s.c===c).length<3))return null;
 const before=med(held.map(p=>dist(p.s.choice,p.o))),after=med(held.map(p=>p.error));
 if(before-after<.12*radius)return null;
 return {dx,dy,fit:fitted.length,held:held.length,expectedHeld:holdSites.length,before,after,diagnosticOnly:true};
}
export function refineNrBlockAdvisory(gray,matrix,page,block,allChoices){
 if(block?.kind!=='nr'||block.items?.length!==1)return null;
 const choices=block.items[0].slots.flatMap(s=>s.choices),maxRadius=Math.max(...choices.map(c=>c.radius)),minRadius=Math.min(...choices.map(c=>c.radius));
 const b=block.bounds,pad=maxRadius*2,x=Math.max(0,b.x-pad),y=Math.max(0,b.y-pad);
 const region={x,y,width:Math.min(page.width,b.x+b.width+pad)-x,height:Math.min(page.height,b.y+b.height+pad)-y};
 const outlines=pageRingCandidates(gray,matrix,page,{region,minRadius:minRadius*.60,maxRadius:maxRadius*1.4,printedCenters:true,markedCenters:true,fineOutlines:true,limit:240});
 return fitNrTranslation(block,outlines,allChoices);
}
