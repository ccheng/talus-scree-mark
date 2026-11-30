// Writing boxes provide independent evidence, not grading authority.
import {proposeHandwritingBoxes} from './cpas-recognition/handwriting-boxes.js';
import {observeHandwriting,handwritingAssets} from './cpas-recognition/handwriting.js';
import {toGrayImage} from './omr-image.js';
const numeric=/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/;
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
export function validatedWritingBoxes(raw,page,components){
 if(raw===undefined)return undefined;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid numerical writing box map');
 const known=components.filter(b=>b.kind==='nr').flatMap(b=>b.items);
 const entries=Object.entries(raw),bubbles=components.flatMap(b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)));
 if(entries.length>480)throw Error('Too many numerical writing boxes');
 const result=Object.create(null);
 for(const [id,box] of entries){
  const item=known.find(i=>i.slots.some(s=>s.id===id)),slot=item?.slots.find(s=>s.id===id);
  if(!slot||!box||![box.x,box.y,box.width,box.height].every(Number.isFinite)||box.width<5||box.height<5||box.width>45||box.height>32||
    box.x<0||box.y<0||box.x+box.width>page.width||box.y+box.height>page.height)throw Error('Invalid writing-box geometry');
  const cx=slot.choices.reduce((sum,c)=>sum+c.x,0)/slot.choices.length;
  const first=Math.min(...item.slots.flatMap(s=>s.choices.map(c=>c.y-c.radius)));
  if(Math.abs(cx-box.x-box.width/2)>Math.min(8,.45*box.width)||box.y<first-58||box.y+box.height>first+.2||
    bubbles.some(b=>Math.hypot(b.x-Math.max(box.x,Math.min(b.x,box.x+box.width)),b.y-Math.max(box.y,Math.min(b.y,box.y+box.height)))<=b.radius)||
    Object.values(result).some(b=>overlap(b,box)))throw Error('Writing box does not match its numerical column');
  result[id]={x:box.x,y:box.y,width:box.width,height:box.height};
 }
 for(const i of known){const n=i.slots.filter(s=>Object.hasOwn(result,s.id)).length;if(n!==0&&n!==4)throw Error('Numerical writing boxes must be a complete group of four');}
 return entries.length?Object.fromEntries(Object.entries(result)):undefined;
}
export function proposedWritingBoxes(gray,profile,registration,{allowInk=false}={}){
 const found=proposeHandwritingBoxes(gray,profile,registration,{allowInk});
 const result={};
 for(const item of found.items.filter(i=>i.status==='proposed')){
  const group=Object.fromEntries(item.boxes.map(({id,x,y,width,height})=>[id,{x:x+.35,y:y+.35,width:width-.7,height:height-.7}]));
  try{validatedWritingBoxes({...result,...group},profile.page,profile.components);Object.assign(result,group);}catch{/* Nonessential evidence: ignore unsafe proposals. */}
 }
 return Object.keys(result).length?result:undefined;
}
export function writingText(observations){
 if(!Array.isArray(observations)||observations.length!==4)return null;
 const symbols=observations.map(o=>o?.confident&&/^[0-9.]$/.test(o.symbol)?o.symbol:o?.gate?.blank>=.95?' ':null);
 if(symbols.some(s=>s===null))return null;
 const raw=symbols.join('');
 return numeric.test(raw)?raw.trimEnd():null;
}
export function applyWritingConsensus(item,observations){
 const text=writingText(observations);
 if(text===null)return item;
 const agrees=item.status==='single'&&!item.review&&item.rawText?.trimEnd()===text;
 const evidence={status:agrees?'agreement':'review',text,confidence:observations.map(o=>o.confidence)};
 if(agrees)return {...item,writingEvidence:evidence};
 // Never replace a marked answer, rescue a blank, or adjudicate multiple marks
 // using handwriting alone. The teacher can choose whether to use the suggestion.
 return {...item,review:true,writingEvidence:evidence,reasons:[...new Set([...(item.reasons??[]),'Writing boxes suggest '+text+'; verify against the marked bubbles'])]};
}
export async function corroborateWriting(image,profile,read,{writingModel,observe=observeHandwriting}={}){
 if(read.status!=='read'||read.registration?.status!=='registered'||!profile.components.some(b=>b.kind==='nr'))return read;
 const gray=toGrayImage(image);
 let enrolled;
 try{enrolled=validatedWritingBoxes(profile.writingBoxes,profile.page,profile.components);}catch{return read;}
 // Legacy profiles have no saved writing-box geometry. A complete, closed
 // frame detected in the registered photograph can offer review-only evidence.
 const legacy=profile.components.some(b=>b.kind==='nr'&&b.items.some(i=>!i.slots.every(s=>enrolled?.[s.id])))?proposedWritingBoxes(gray,profile,read.registration,{allowInk:true}):undefined;
 const boxes={...legacy,...enrolled};
 const groups=profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.filter(i=>i.slots.every(s=>boxes[s.id])).map(i=>({b,i})));
 if(!groups.length)return read;
 const model=writingModel??await handwritingAssets();if(!model)return read;
 const byId=new Map();
 for(const {b,i} of groups){
  const m=read.registration.refinedBlocks?.find(r=>r.id===b.id)?.matrix??read.registration.pageToSource;
  const current=read.items.find(q=>q.id===i.id);
  if(!current)continue;
  try{const observations=i.slots.map(s=>observe(gray,m,boxes[s.id],model.gate,model.weights));byId.set(i.id,applyWritingConsensus(current,observations));}catch{/* HWR failure cannot discard successful OMR. */}
 }
 return {...read,items:read.items.map(i=>byId.get(i.id)??i)};
}
