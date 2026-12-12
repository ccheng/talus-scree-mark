// ITA-only two-row registration. Independent printed-label patches predict
// translation; bubble rings are held out, not used to fit their own pose.
// No OCR during marking. Global print/NR gates remain in the caller.
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
function samples(im,a,dx,dy,E){
 const out=[];for(let y=0;y<a.height;y+=1)for(let x=0;x<a.width;x+=1)out.push(E.sample(im,a.x+x+dx,a.y+y+dy));return out;
}
export function smallMcAnchors(ref,block,components,S,E){
 if(block.kind!=='mc'||block.items.length!==2)return [];
 const occupied=components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices))).map(c=>({x:(c.x-c.radius-2)*S,y:(c.y-c.radius-2)*S,width:2*(c.radius+2)*S,height:2*(c.radius+2)*S}));
 const boxes=components.flatMap(b=>b.writingBoxes??[]).map(b=>({x:b.x*S,y:b.y*S,width:b.width*S,height:b.height*S}));
 const out=[];
 for(const i of block.items){
  const first=i.choices[0],right=(first.x-first.radius-3)*S,h=Math.max(9,first.radius*2.2)*S;
  // A fixed left-of-row print window; do not search for a desired number.
  const a={x:Math.max(1,Math.floor(right-30*S)),y:Math.floor(first.y*S-h/2),width:Math.floor(right-Math.max(1,Math.floor(right-30*S))),height:Math.floor(h)};
  if(a.width<12||a.y<1||a.y+a.height>=ref.height-1||[...occupied,...boxes].some(b=>overlap(a,b)))return [];
  const values=samples(ref,a,0,0,E),ink=values.filter(v=>v<.65).length/values.length;
  if(ink<.025||ink>.55)return [];
  let gx=0,gy=0;for(let y=1;y<a.height-1;y++)for(let x=1;x<a.width-1;x++){const j=y*a.width+x;gx+=Math.abs(values[j-1]-values[j+1]);gy+=Math.abs(values[j-a.width]-values[j+a.width]);}
  if(Math.min(gx,gy)<4||Math.min(gx,gy)<.15*Math.max(gx,gy))return [];
  out.push({...a,values,row:i.id});
 }
 return out.length===2&&!overlap(out[0],out[1])?out:[];
}
function match(ref,photo,a,E){
 const trials=[];
 for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++)trials.push({dx,dy,score:E.ncc(a.values,samples(photo,a,dx,dy,E))});
 trials.sort((a,b)=>b.score-a.score);
 const first=trials[0],rival=trials.find(t=>Math.hypot(t.dx-first.dx,t.dy-first.dy)>=3);
 if(first.score<.78||!rival||first.score-rival.score<.035||Math.abs(first.dx)===6||Math.abs(first.dy)===6)return null;
 return first;
}
export function smallMcEvidence(ref,photo,block,anchors,S,E){
 const missing=(reason)=>({id:block.id,kind:block.kind,available:false,unobserved:[0,1],displaced:[],rows:[],candidates:[],degree:1,predict:null,models:[null,null],reason});
 if(!anchors||anchors.length!==2||block.items.length!==2||anchors.some((a,j)=>a.row!==block.items[j].id))return missing('small-mc-print-unavailable');
 const observed=anchors.map(a=>match(ref,photo,a,E));
 if(observed.some(a=>!a))return missing('small-mc-print-unmatched');
 if(Math.hypot(observed[0].dx-observed[1].dx,observed[0].dy-observed[1].dy)>2.5)return missing('small-mc-print-disagreement');
 const offset={dx:mean(observed.map(a=>a.dx)),dy:mean(observed.map(a=>a.dy))},predict=()=>offset;
 const rows=block.items.map((i,row)=>{
  const checks=i.choices.map(c=>{
   const b={x:c.x*S,y:c.y*S,r:c.radius*S},sig=E.exteriorSignature(ref,b),w=E.findRingWitness(photo,b,sig,offset);
   const base=E.contourScore(photo,sig,offset.dx,offset.dy);
   return w.score>.38&&base>.38&&Math.hypot(w.dx-offset.dx,w.dy-offset.dy)<=2.5;
  });
  return {row,expected:checks.length,strong:checks.filter(Boolean).length,baseSupported:checks.filter(Boolean).length,missing:checks.some(v=>!v),alternatives:[]};
 });
 const unobserved=rows.filter(r=>r.missing).map(r=>r.row);
 return {id:block.id,kind:block.kind,available:!unobserved.length,unobserved,displaced:[],rows,candidates:[],degree:1,predict,models:[predict,predict],reason:unobserved.length?'small-mc-ring-disagreement':undefined,printAnchors:observed};
}
