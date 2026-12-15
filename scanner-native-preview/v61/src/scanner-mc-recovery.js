// Recover only a uniquely identified incomplete Established MC row using
// independently observed native outlines. Never create an unobserved bubble.
export function recoverScannerMcRow(item,rows,outlines,scale,page){
 if(!Array.isArray(item.choices)||item.choices.length<2||item.choices.length>5||!Number.isFinite(scale)||scale<=0)return null;
 const old=item.choices;
 const matches=rows.filter(row=>{
  if(![4,5].includes(row.points?.length)||!row.observed?.every(Boolean)||row.observed.length!==row.points.length||
     !Number.isSafeInteger(row.number)||row.number<1||row.arbitration||['choice-count-conflict','sequence-conflict'].includes(row.source))return false;
  const used=new Set();
  for(const c of old){
   const candidates=row.points.flatMap(([x,y],j)=>Math.hypot(c.x-x/scale,c.y-y/scale)<=Math.max(.9,.65*c.radius)?[j]:[]);
   if(candidates.length!==1||used.has(candidates[0]))return false;
   used.add(candidates[0]);
  }
  return true;
 });
 if(matches.length!==1)return null;
 const row=matches[0];
 const choices=row.points.map(([x,y],j)=>{
  const ring=outlines.filter(p=>Math.hypot(p[0]-x,p[1]-y)<.02);
  if(ring.length!==1||!Number.isFinite(ring[0][2])||ring[0][2]<=0)return null;
  return {symbol:'ABCDE'[j],x:x/scale,y:y/scale,radius:ring[0][2]/scale,provenance:'observed'};
 });
 if(choices.some(c=>!c||c.x-c.radius<0||c.y-c.radius<0||c.x+c.radius>page.width||c.y+c.radius>page.height))return null;
 if(choices.some((c,j)=>j>0&&(c.x<=choices[j-1].x||Math.hypot(c.x-choices[j-1].x,c.y-choices[j-1].y)<=c.radius+choices[j-1].radius)))return null;
 const x=Math.max(0,Math.min(...choices.map(c=>c.x-c.radius))-1.25),y=Math.max(0,Math.min(...choices.map(c=>c.y-c.radius))-1.25);
 const right=Math.min(page.width,Math.max(...choices.map(c=>c.x+c.radius))+1.25),bottom=Math.min(page.height,Math.max(...choices.map(c=>c.y+c.radius))+1.25);
 return {...item,choices,bounds:{x,y,width:right-x,height:bottom-y}};
}
export function expandScannerMcBlock(block,items){
 const b=block.bounds,x=Math.min(b.x,...items.map(i=>i.bounds.x)),y=Math.min(b.y,...items.map(i=>i.bounds.y));
 return {...block,items,bounds:{x,y,width:Math.max(b.x+b.width,...items.map(i=>i.bounds.x+i.bounds.width))-x,height:Math.max(b.y+b.height,...items.map(i=>i.bounds.y+i.bounds.height))-y}};
}
