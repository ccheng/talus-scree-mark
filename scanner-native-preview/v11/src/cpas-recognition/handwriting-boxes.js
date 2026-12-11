// REC-R2: conservative proposals for teacher review, never an authoritative handwriting map.
import { grayAt } from '../omr-image.js';
import { project } from '../projective.js';
const med=a=>{const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]};
const step=.25;
function peaks(samples){
  const out=[];let cluster=[];
  const flush=()=>{if(!cluster.length)return;const best=Math.max(...cluster.map(q=>q.score));const ties=cluster.filter(q=>q.score>=best-.015);out.push({at:ties.reduce((n,q)=>n+q.at,0)/ties.length,score:best});cluster=[]};
  for(const q of samples){if(q.score>=.72)cluster.push(q);else flush()}flush();return out;
}
function commonInterior(configurations) {
  if (configurations.length < 2 || configurations.some(boxes => !boxes)) return null;
  const limit = 1.35;
  const spread = edges => Math.max(...edges) - Math.min(...edges);
  const interior = configurations[0].map(({ id }, column) => {
    const options = configurations.map(boxes => boxes[column]);
    const edges = [
      options.map(box => box.x), options.map(box => box.y),
      options.map(box => box.x + box.width), options.map(box => box.y + box.height),
    ];
    if (edges.some(values => spread(values) > limit)) return null;
    const [x, y, right, bottom] = edges.map((values, i) => i < 2 ? Math.max(...values) : Math.min(...values));
    return right - x >= 6 && bottom - y >= 6 ? { id, x, y, width: right - x, height: bottom - y } : null;
  });
  return interior.every(Boolean) ? interior : null;
}
export function proposeHandwritingBoxes(gray,profile,registration,{allowInk=false,extendedFrame=false,robustFrame=false,stableInterior=false}={}){
 if(registration?.status!=='registered')return {status:'unavailable',items:[]};
 const allBubbles=profile.components.flatMap(b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)));
 const results=[];
 for(const block of profile.components.filter(b=>b.kind==='nr'))for(const item of block.items){
  const unavailable=reason=>({id:item.id,status:'unavailable',reason,boxes:[]});
  if(item.slots?.length!==4||item.slots.some(s=>s.choices.length<10)){results.push(unavailable('not-four-digit-columns'));continue}
  const centers=item.slots.map(s=>med(s.choices.map(c=>c.x))),pitch=med(centers.slice(1).map((x,i)=>x-centers[i]));
  // R8 retry: tolerate isolated lateral outliers only with a strongly
  // supported column. Do not move any bubble or relax the printed-edge tests.
  const supported=item.slots.every((s,i)=>{
   const errors=s.choices.map(c=>Math.abs(c.x-centers[i]));
   return robustFrame?errors.filter(e=>e<=1.1).length>=Math.ceil(.8*errors.length)&&errors.every(e=>e<=.22*pitch):errors.every(e=>e<=1.1);
  });
  if(!Number.isFinite(pitch)||pitch<9||pitch>45||centers.slice(1).some((x,i)=>Math.abs(x-centers[i]-pitch)>pitch*.12)||!supported){results.push(unavailable('unsupported-column-geometry'));continue}
  // Estimate residual page skew from corresponding printed digit rows,
  // not from the outlier bubble or the writing-box hypothesis.
  const origin=med(centers),slopes=[];
  if(robustFrame)for(const digit of '23456789'){
   const row=item.slots.map(s=>s.choices.find(c=>c.symbol===digit));
   if(row.some(c=>!c))continue;
   for(let a=0;a<3;a++)for(let b=a+1;b<4;b++)if(row[b].x-row[a].x>=pitch*.8)slopes.push((row[b].y-row[a].y)/(row[b].x-row[a].x));
  }
  const slope=slopes.length?med(slopes):0;
  if(robustFrame&&(!Number.isFinite(slope)||Math.abs(slope)>.065||slopes.filter(s=>Math.abs(s-slope)<=.025).length<Math.ceil(.75*slopes.length))){results.push(unavailable('unsupported-row-skew'));continue}
  const offset=x=>slope*(x-origin);
  const first=Math.min(...item.slots.flatMap(s=>s.choices.map(c=>c.y-offset(c.x)-c.radius)));
  const matrix=registration.refinedBlocks?.find(b=>b.id===block.id)?.matrix??registration.pageToSource;
  const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN};
  const strength=(x,y,horizontal)=>{
    const v=sample(x,y),a=sample(x+(horizontal?0:1.4),y+(horizontal?1.4:0)),b=sample(x-(horizontal?0:1.4),y-(horizontal?1.4:0));
    return Number.isFinite(v)&&Number.isFinite(a)&&Number.isFinite(b)&&Math.min(a,b)-v>=22;
  };
  const support=(cx,y,half)=>{let hits=0,n=0;for(let dx=-half;dx<=half+.001;dx+=.5){n++;hits+=Number(strength(cx+dx,y+offset(cx+dx),true))}return hits/n};
  const rows=[];
  // CP29 requires complete writing-region exclusion. Search the full
  // geometry range supported by the profile validator, not just the older
  // optional handwriting advisory's compact boxes.
  for(let y=Math.max(1,first-(extendedFrame?58:43));y<=first-1;y+=step)rows.push({at:y,score:Math.min(...centers.map(x=>support(x,y,pitch*.25)))});
  const horizontal=peaks(rows);
  if(horizontal.length>10){results.push(unavailable('too-many-lines'));continue}
  const possibilities=[];
  const configurationLimit=stableInterior?32:1;
  for(const top of horizontal)for(const bottom of horizontal){
   const height=bottom.at-top.at;if(height<6||height>(extendedFrame?32:26))continue;
   const candidates=[];let failed=false;
   for(const [i,cx] of centers.entries()){
    function vertical(side){
      const samples=[];
      for(let d=pitch*.27;d<=pitch*.57;d+=step){
        const x=cx+side*d;let hits=0,n=0;
        for(let y=top.at+height*.2;y<=bottom.at-height*.2;y+=.5){n++;hits+=Number(strength(x,y+offset(x),false))}
        samples.push({at:x,score:hits/n});
      }
      const lines=peaks(samples);return lines;
    }
    const left=vertical(-1),right=vertical(1);
    // The legacy optional advisory keeps its exact singleton-edge rule.
    // CP29 may resolve an ambiguous *internal* side only with a matching
    // independently detected side of the adjacent writing box.
    if(!left.length||!right.length||left.length>8||right.length>8||
       (!extendedFrame&&(left.length!==1||right.length!==1))||
       (i===0&&left.length!==1)||(i===3&&right.length!==1)){failed=true;break}
    const options=[];
    for(const l of left)for(const r of right){
      if(r.at-l.at<5||Math.abs((r.at+l.at)/2-cx)>pitch*.13)continue;
      // Use a conservative axis-aligned envelope of the measured sloping
      // horizontal edges. Keep actual original bubbles in overlap checks.
      const low=Math.min(offset(l.at),offset(r.at)),high=Math.max(offset(l.at),offset(r.at));
      const box={id:item.slots[i].id,x:l.at,y:top.at+low,width:r.at-l.at,height:height+high-low};
      if(box.x<0||box.y<0||box.x+box.width>profile.page.width||box.y+box.height>profile.page.height||
         allBubbles.some(b=>Math.hypot(b.x-Math.max(box.x,Math.min(b.x,box.x+box.width)),b.y-Math.max(box.y,Math.min(b.y,box.y+box.height)))<=b.radius))continue;
      // Retain the original blank-interior test for every candidate.
      const inner=[];for(let a=1;a<=5;a++)for(let b=1;b<=5;b++)inner.push(sample(box.x+box.width*a/6,top.at+offset(box.x+box.width*a/6)+height*b/6));
      if(inner.some(v=>!Number.isFinite(v))||(!allowInk&&inner.filter(v=>v<med(inner)-40).length>3))continue;
      options.push({box,ambiguousLeft:left.length>1,ambiguousRight:right.length>1});
    }
    if(!options.length){failed=true;break}
    candidates.push(options);
   }
   if(failed)continue;
   // A matching shared edge is evidence, not a guessed midpoint. Leave
   // unambiguous separate boxes supported. Reject any competing complete
   // configurations, with bounded work even on noisy or adversarial images.
   const complete=[];let visits=0,overflow=false;
   function search(chosen){
     if(overflow||complete.length>configurationLimit)return;
     if(++visits>4096){overflow=true;return}
     if(chosen.length===4){complete.push(chosen.map(q=>q.box));return}
     for(const next of candidates[chosen.length]){
       const prior=chosen.at(-1);
       if(prior){
         const gap=next.box.x-(prior.box.x+prior.box.width);
         if(gap<-.6)continue;
         if((prior.ambiguousRight||next.ambiguousLeft)&&Math.abs(gap)>.6)continue;
       }
       search([...chosen,next]);
       if(overflow||complete.length>configurationLimit)return;
     }
   }
   search([]);
   // More than one complete configuration anywhere is a hard ambiguity.
   if(overflow||complete.length>configurationLimit){possibilities.push(null,null);break;}
   possibilities.push(...complete);
  }
  // Auto batch grading may use the shared interior when nearby outlines
  // disagree only on which of two close printed strokes defines an edge.
  // Competing rows or materially different frames remain unresolved.
  const boxes = possibilities.length === 1 ? possibilities[0] :
    stableInterior && possibilities.length <= configurationLimit ? commonInterior(possibilities) : null;
  if(!boxes){results.push(unavailable(possibilities.length?'competing-box-rows':'no-complete-frame'));continue}
  results.push({id:item.id,status:'proposed',boxes,teacherConfirmationRequired:true});
 }
 return {status:'evaluated',items:results};
}
