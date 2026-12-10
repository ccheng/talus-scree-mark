import { observeBubble, readBubbleRegions } from './marks.js';
import { toGrayImage } from './omr-image.js';

const groups=i=>i.kind==='mc'?[i.choices]:i.slots.map(s=>s.choices);
const valid=p=>p&&[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0;
const signature=i=>JSON.stringify([i.kind,groups(i).map(g=>g.map(c=>c.symbol))]);
const unresolved=(reason,details={})=>({status:'unresolved',reason,...details});

// Student reference is used only as a normalized photometric baseline.
// Its positions do not determine the sampling locations on the key.
// An independently recovered key is never automatically authorized.
export function readIndependentKey({profile,geometry,keyGray,keyMatrix,blankGray,blankMatrix,observe=observeBubble,read=readBubbleRegions}){
 if(geometry?.authorization!=='geometry-proposal-only'||!keyMatrix||!blankMatrix)return unresolved('missing-key-geometry');
 const expected=profile.components.flatMap(b=>b.items);
 const proposed=[];
 for(const kind of ['mc','nr']){
  const result=geometry[kind],required=expected.some(i=>i.kind===kind);
  if(!required){if(result?.blocks?.length)return unresolved('unexpected-key-block');continue;}
  if(result?.status!=='review'||result.authorization!=='geometry-proposal-only')return unresolved(result?.reason??'unverified-key-geometry',{kind});
  proposed.push(...result.blocks.flatMap(b=>b.items));
 }
 const map=new Map(proposed.map(i=>[i.id,i]));
 if(map.size!==proposed.length||map.size!==expected.length||new Set(expected.map(i=>i.id)).size!==expected.length||
    expected.some(i=>!map.has(i.id)))return unresolved('key-question-mismatch');
 const all=proposed.flatMap(i=>groups(i).flat());
 if(all.some(p=>!valid(p)||!['measured','fitted'].includes(p.provenance)))return unresolved('invalid-key-bubble');
 if(all.some((a,i)=>all.slice(i+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<=a.radius+b.radius)))return unresolved('overlapping-key-bubbles');
 const items=expected.map(item=>{
  const key=map.get(item.id);
  if(signature(item)!==signature(key))return {id:item.id,kind:item.kind,status:'unreadable',review:true,rawText:null,reasons:['key-symbol-mismatch']};
  const sourceGroups=groups(item),targetGroups=groups(key);
  let unsafe=false;
  const calibrated=targetGroups.map((target,j)=>target.map((c,k)=>{
   const {blankInk:ignored,...source}=sourceGroups[j][k];
   const baseline=observe(blankGray,blankMatrix,source);
   // A dark or unsupported reference is not a trusted blank. Do not
   // subtract potentially filled student ink or invent a missing baseline.
   if(!baseline.quality?.usable||!Number.isFinite(baseline.score)||baseline.score<0||baseline.score>.55){unsafe=true;return c;}
   return {...c,blankInk:baseline.score};
  }));
  if(unsafe)return {id:item.id,kind:item.kind,status:'unreadable',review:true,rawText:null,reasons:['unreliable-blank-baseline']};
  const candidate=item.kind==='mc'?{...key,choices:calibrated[0]}:{...key,slots:key.slots.map((s,j)=>({...s,choices:calibrated[j]}))};
  const [observed]=read(keyGray,keyMatrix,[candidate]);
  return {...observed,geometryInferred:targetGroups.flat().some(c=>c.provenance==='fitted')};
 });
 // Symbol contradictions are structural failures, not editable mark readings.
 if(items.some(i=>i.reasons?.includes('key-symbol-mismatch')))return unresolved('key-symbol-mismatch');
 return {status:'review',authorization:'teacher-key-confirmation-required',items};
}
export function readIndependentScannerImage(profile,geometry,keyImage,keyMatrix,blankImage,blankMatrix){
 return readIndependentKey({profile,geometry,keyGray:toGrayImage(keyImage),keyMatrix,blankGray:toGrayImage(blankImage),blankMatrix});
}

// Only explicit teacher-confirmed complete answers can leave the recovery path.
export function validateConfirmedKey(template,answers,normalize){
 if(!answers||typeof answers!=='object'||Array.isArray(answers))throw Error('The recovered key was not confirmed.');
 const ids=new Set(template.items.map(i=>i.id));
 if(ids.size!==template.items.length||Object.keys(answers).length!==ids.size||Object.keys(answers).some(id=>!ids.has(id))||
    template.items.some(i=>!Object.hasOwn(answers,i.id)||normalize(i,answers[i.id]).status!=='valid'))throw Error('Confirm a valid answer for every question before marking.');
 return Object.fromEntries(template.items.map(i=>[i.id,answers[i.id]]));
}
