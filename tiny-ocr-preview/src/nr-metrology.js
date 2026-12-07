// Blank-only, local ring metrology. Never changes symbol/column identity.
import {grayAt,toGrayImage} from './omr-image.js';
import {project} from './projective.js';
const dirs=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function refinePrintedRing(sample,choice,neighbors,bounds,{strict=false,minRadius=0,maxRadius=Infinity,validationAligned=false}={}){
 const {x,y,radius:r}=choice;
 const pitch=Math.min(...neighbors.filter(q=>q!==choice).map(q=>Math.hypot(q.x-x,q.y-y)));
 if(!Number.isFinite(pitch)||r<=0)return strict?null:choice;
 const cap=Math.min(.48*pitch,1.65*r,maxRadius);
 const min=Math.max(.16*pitch,.58*r,minRadius);
 if(cap<=min)return strict?null:choice;
 function evaluate(X,Y,R){
  if(R<min||R>cap||Math.hypot(X-x,Y-y)>.24*pitch||X-R<bounds.x||Y-R<bounds.y||X+R>bounds.x+bounds.width||Y+R>bounds.y+bounds.height)return null;
  let hit=0,sum=0,inside=0;
  for(const [u,v] of dirs){
   const at=t=>sample(X+u*R*t,Y+v*R*t);
   const mid=(at(.97)+at(1)+at(1.03))/3,outer=(at(1.22)+at(1.31))/2,inner=(at(.73)+at(.80))/2;
   if(!Number.isFinite(mid+outer+inner))return null;
   const contrast=outer-mid,innerContrast=inner-mid;
   if(contrast>=22)hit++;
   if(innerContrast>=14)inside++;
   sum+=clamp(contrast,0,120)*.72+clamp(innerContrast,0,120)*.28;
  }
  let sectors=0;
  if(validationAligned)for(const [u,v] of dirs.filter((_,i)=>i%2===0)){
   const at=t=>sample(X+u*R*t,Y+v*R*t);
   if(at(1.55)-Math.min(at(.88),at(1.02),at(1.16))>=26)sectors++;
  }
  const ringScore=sum/24*(hit/24)**1.2;
  // A repair must have actual outer-ring evidence, not merely dark glyph ink.
  if(validationAligned&&(hit<15||inside<8||ringScore<20))return null;
  return {x:X,y:Y,radius:R,hit,inside,ringScore,sectors,score:validationAligned?sectors*100+ringScore:ringScore};
 }
 let best=null;
 const consider=(X,Y,R)=>{const v=evaluate(X,Y,R);if(v&&(!best||v.score>best.score))best=v;};
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=0;k<=12;k++)consider(x+i*.085*pitch,y+j*.085*pitch,min+(cap-min)*k/12);
 if(!best)return strict?null:choice;
 for(const step of [.045,.0225,.01125]){const p=best;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)consider(p.x+i*step*pitch,p.y+j*step*pitch,p.radius+k*step*pitch);}
 const baseline=evaluate(x,y,clamp(r,min,cap));
 if(best.hit<15||best.inside<8||best.score<20)return strict?null:choice;
 if(!strict&&best.score<(baseline?.score??0)+.5)return choice;
 return {...choice,x:best.x,y:best.y,radius:best.radius};
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;};
const overlap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<=a.radius+b.radius;
function refineAlbertaOutliers(sample,choices,bounds,eligible){
 // The printed 1–9 rings share a nominal scale; the zero and decimal rings
 // explicitly do not. A tiny fitted 8-loop is not a credible main digit ring.
 if(choices.length!==42)return choices;
 const rows=Array.from({length:10},(_,r)=>choices.filter(c=>c.symbol===String(r)).sort((a,b)=>a.x-b.x));
 if(rows.some(r=>r.length!==4)||choices.filter(c=>c.symbol==='.').length!==2)return choices;
 const ordinary=rows.slice(1).flat(),typical=median(ordinary.map(c=>c.radius));
 if(!Number.isFinite(typical)||typical<=0)return choices;
 const good=c=>c.radius>=.76*typical&&c.radius<=1.28*typical;
 const result=[...choices];
 for(let col=0;col<4;col++){
  const support=rows.map((r,i)=>({c:r[col],i})).filter(v=>v.i>0&&good(v.c));
  if(support.length<5)continue;
  const slopes=[];
  for(const a of support)for(const b of support)if(b.i-a.i>=2)slopes.push({x:(b.c.x-a.c.x)/(b.i-a.i),y:(b.c.y-a.c.y)/(b.i-a.i)});
  const dx=median(slopes.map(v=>v.x)),dy=median(slopes.map(v=>v.y)),ox=median(support.map(v=>v.c.x-v.i*dx)),oy=median(support.map(v=>v.c.y-v.i*dy));
  const pitch=Math.hypot(dx,dy);
  if(!Number.isFinite(pitch)||pitch<2*typical)continue;
  for(let row=1;row<10;row++){
   const c=rows[row][col];if(!eligible(c))continue;
   const predicted={x:ox+row*dx,y:oy+row*dy};
   if(good(c)&&Math.hypot(c.x-predicted.x,c.y-predicted.y)<=.12*pitch)continue;
   const x=ox+row*dx,y=oy+row*dy;
   if(Math.hypot(x-c.x,y-c.y)>.40*pitch)continue;
   const seed={...c,x,y,radius:typical},i=choices.indexOf(c);
   const neighbors=result.map((v,j)=>i===j?seed:v);
   const fit=refinePrintedRing(sample,seed,neighbors,bounds,{strict:true,minRadius:.85*typical,maxRadius:1.18*typical});
   if(fit&&!result.some((v,j)=>j!==i&&overlap(v,fit)))result[i]=fit;
  }
 }
 return result;
}
export function refineRingSet(sample,choices,bounds,eligible=()=>true){
 const proposed=choices.map(c=>eligible(c)?refinePrintedRing(sample,c,choices,bounds):c);
 // Retain the qualified baseline when ordinary refinement overlaps. Outlier
 // correction requires independently supported image evidence and no overlap.
 const safe=proposed.some((a,i)=>proposed.slice(0,i).some(b=>overlap(a,b)))?choices:proposed;
 const flags=new Set(choices.map((c,i)=>eligible(c)?safe[i]:null));
 return refineAlbertaOutliers(sample,safe,bounds,c=>flags.has(c));
}
export function refineEnrollment(image,matrix,components){
 const gray=toGrayImage(image);
 const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
 return components.map(block=>{
  if(block.kind!=='nr'||!block.items.some(i=>i.slots.some(s=>s.choices.some(c=>c.provenance==='inferred'))))return block;
  const items=block.items.map(item=>{
   const all=item.slots.flatMap(s=>s.choices),fitted=refineRingSet(sample,all,item.bounds,c=>c.provenance==='inferred');
   let i=0;
   const slots=item.slots.map(s=>({...s,choices:s.choices.map(()=>fitted[i++])}));
   const left=Math.max(item.bounds.x,Math.min(...fitted.map(c=>c.x-c.radius))-.25),top=Math.max(item.bounds.y,Math.min(...fitted.map(c=>c.y-c.radius))-.25);
   const right=Math.min(item.bounds.x+item.bounds.width,Math.max(...fitted.map(c=>c.x+c.radius))+.25),bottom=Math.min(item.bounds.y+item.bounds.height,Math.max(...fitted.map(c=>c.y+c.radius))+.25);
   return {...item,slots,bounds:{x:left,y:top,width:right-left,height:bottom-top}};
  });
  return {...block,items,...(items.length===1?{bounds:items[0].bounds}:{})};
 });
}

// Refine a review overlay in original photo coordinates, before teacher review.
export function refineReviewSlots(image,matrix,slots,bounds){
 const gray=toGrayImage(image),sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
 const all=slots.flatMap(s=>s.choices),fitted=refineRingSet(sample,all,bounds,c=>c.observed===false||c.provenance==='inferred');let i=0;
 return slots.map(s=>({...s,choices:s.choices.map(()=>fitted[i++])}));
}

// Repair only sites implicated by blank-sheet validation. Keep symbol/slot
// identity fixed and require independently measured outer-ring evidence.
export function refineFailedNr(image,matrix,block,diagnostic,{validationAligned=false}={}){
 if(block.kind!=='nr'||!diagnostic?.sites?.length||diagnostic.extraRows||diagnostic.inFrame===false)return block;
 const gray=toGrayImage(image),sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
 let changed=false;
 const items=block.items.map(item=>{
  const all=item.slots.flatMap(s=>s.choices),proposals=[...all];
  for(const [column,slot] of item.slots.entries()){
   const evidence=diagnostic.sites.filter(s=>s.item===item.id&&s.column===column+1);
   const stable=slot.choices.filter(c=>/^[0-9]$/.test(c.symbol)&&evidence.some(s=>s.symbol===c.symbol&&!s.weak));
   const slopes=[];
   for(const a of stable)for(const b of stable)if(Number(b.symbol)-Number(a.symbol)>=2){const d=Number(b.symbol)-Number(a.symbol);slopes.push({x:(b.x-a.x)/d,y:(b.y-a.y)/d});}
   const dx=median(slopes.map(s=>s.x)),dy=median(slopes.map(s=>s.y)),ox=median(stable.map(c=>c.x-Number(c.symbol)*dx)),oy=median(stable.map(c=>c.y-Number(c.symbol)*dy));
   for(const choice of slot.choices){
    const site=evidence.find(s=>s.symbol===choice.symbol);
    if(!site||(!site.weak&&!site.spacingSuspect)||validationAligned&&choice.provenance==='manual')continue;
    const i=all.indexOf(choice),ordinary=/^[1-9]$/.test(choice.symbol);
    const radii=stable.filter(c=>/^[1-9]$/.test(c.symbol)).map(c=>c.radius);
    const typical=ordinary&&radii.length>=4?median(radii):choice.radius;
    const seeds=[{...choice,radius:typical}];
    if(ordinary&&stable.length>=5&&Number.isFinite(ox+oy+dx+dy)){
      const x=ox+Number(choice.symbol)*dx,y=oy+Number(choice.symbol)*dy;
      if(Math.hypot(x-choice.x,y-choice.y)<=.42*Math.hypot(dx,dy))seeds.unshift({...choice,x,y,radius:typical});
    }
    for(const seed of seeds){
     const near=proposals.map((c,j)=>j===i?seed:c);
     const fit=refinePrintedRing(sample,seed,near,item.bounds,{strict:true,minRadius:(validationAligned&&ordinary ? .82 : .72)*typical,maxRadius:(validationAligned&&ordinary?1.18:1.30)*typical,validationAligned});
     if(fit&&!proposals.some((c,j)=>j!==i&&overlap(c,fit))){
      proposals[i]=fit;changed=changed||fit.x!==choice.x||fit.y!==choice.y||fit.radius!==choice.radius;break;
     }
    }
   }
  }
  let i=0;return {...item,slots:item.slots.map(s=>({...s,choices:s.choices.map(()=>proposals[i++])}))};
 });
 return changed?{...block,items}:block;
}

// Partial improvements are usable for further teacher editing, never for
// enrollment authorization. Do not trade away an already supported site.
export function preferNrRepair(before,after){
 if(!before||!after||after.inFrame===false||after.checked!==before.checked)return false;
 if(after.verified)return true;
 for(const k of ['missingRows','missingSlots','missingColumns','extraRows','relocatedChoices'])if((after[k]??0)>(before[k]??0))return false;
 if(after.spacingMismatch&&!before.spacingMismatch)return false;
 const key=s=>s.item+'/'+s.column+'/'+s.symbol;
 const supported=new Set((before.sites??[]).filter(s=>!s.weak).map(key));
 if((after.sites??[]).some(s=>s.weak&&supported.has(key(s))))return false;
 return after.supported>before.supported||after.missingRows<before.missingRows||after.missingSlots<before.missingSlots;
}
