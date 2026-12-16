// Local comparison only. No key, bubble observation, or grading entry point.
import {occupancy,assess} from './scanner-evidence-v67.js';
import {wholeHandStrips} from './cp29/symbolic.js';
import {grayAt} from './omr-image.js';
import {tinyHandRow,safeStripResult} from './scanner-glyph-ocr-client-v19.js';

export const views=[
 ['raw','Continuous +6%'],['padded','Continuous +14%'],['attenuated','Continuous +14% / lines faded'],
 ['full','Stitched 0%'],['two','Stitched 2%'],['four','Stitched 4%'],
 ['eight','Stitched 8%'],['fourteen','Stitched 14%'],['normalized','Normalized row']
];

// Estimate only long, straight frame segments. A recurring run has no blank
// reference image. Do not treat an arbitrary edge stroke as printed matter.
function frame(box){
 const {width:w,height:h,pixels}=box;
 const bg=pixels.slice().sort()[Math.floor(.85*w*h)];
 function axis(n,m,index){
  const lines=new Set();
  for(let i=0;i<n;i++){
   if(Math.min(i,n-i-1)>.12*n)continue;
   let support=0;
   for(let j=0;j<m;j++)support+=Number(bg-pixels[index(i,j)]>=16);
   if(support>=m*.74)lines.add(i);
  }
  return lines;
 }
 return {bg,xs:axis(w,h,(x,y)=>y*w+x),ys:axis(h,w,(y,x)=>y*w+x)};
}

export function inspectBlank(box){
 if(!box)return 'unknown';
 const {width:w,height:h,pixels}=box,{bg,xs,ys}=frame(box);
 if(bg<180||w<8||h<8)return 'unknown';
 const seen=new Uint8Array(w*h);
 let weak=0,cluster=false;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(xs.has(x)||ys.has(y))continue;
  const i=y*w+x,d=bg-pixels[i];
  if(d<12)continue;
  if(d>=25)return 'ink';
  seen[i]=1;weak++;
  if((x&&seen[i-1])||(y&&(seen[i-w]||(x&&seen[i-w-1])||(x<w-1&&seen[i-w+1]))))cluster=true;
 }
 return !cluster&&weak<=Math.max(2,w*h*.004)?'blank':'unknown';
}

// Retain native aspect ratios, using a common scale for all four slots.
function stitch(boxes,inset){
 const h=Math.max(...boxes.map(b=>b.height)),w=boxes.reduce((s,b)=>s+b.width,0);
 const scale=Math.min(48/h,176/w);
 const height=Math.round(h*scale),widths=boxes.map(b=>Math.round(b.width*scale));
 const width=widths.reduce((a,b)=>a+b,0)+12;
 if(height<8||width>192||Math.min(...widths)<2)return null;
 const pixels=new Uint8Array(width*height).fill(255);
 let left=0;
 boxes.forEach((b,k)=>{
  const g={...b,values:b.pixels},dw=widths[k],dh=Math.round(b.height*scale);
  const at=(j,n,size)=>Math.max(0,Math.min(size-1,size*(inset+(1-2*inset)*(j+.5)/n)-.5));
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
   pixels[(y+Math.floor((height-dh)/2))*width+left+x]=Math.round(grayAt(g,at(x,dw,b.width),at(y,dh,b.height)));
  }
  left+=dw+4;
 });
 return {width,height,pixels,sequence:true,preserveFrame:true};
}

export function acquireSequences(gray,boxes,originals){
 if(boxes.length!==4||!boxes.every(Boolean)||!originals.every(Boolean))return {};
 const masks=originals.map(frame);
 const reference=(x,y)=>{
  for(const [i,b] of boxes.entries()){
   const u=Math.floor(x)-b.x,v=Math.floor(y)-b.y;
   if(u>=0&&u<b.width&&v>=0&&v<b.height&&(masks[i].xs.has(u)||masks[i].ys.has(v)))return 0;
  }
  return 1;
 };
 const strip=wholeHandStrips(boxes,1,()=>({dx:0,dy:0}),(x,y)=>grayAt(gray,x,y)/255,reference,gray.width,gray.height);
 return {...strip,full:stitch(originals,0),two:stitch(originals,.02),four:stitch(originals,.04)};
}

export function arbitrate(reads,states){
 const families=[new Set(),new Set()];
 const rejected={};
 for(const [i,[key]] of views.entries()){
  const s=reads[key]?.sequence;
  if(!s)continue;
  if(!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(s)||s.length>4){rejected[key]='format';continue;}
  if(states.length!==4||states.some((v,j)=>v!==(j<s.length?'ink':'blank'))){
   rejected[key]='slot evidence';continue;
  }
  families[Number(i>=3)].add(s.padEnd(4));
 }
 const common=[...families[0]].filter(w=>families[1].has(w));
 const words=new Set(families.flatMap(f=>[...f]));
 const reason=words.size>1?'conflict':common.length?'corroborated':words.size?'one family':'insufficient evidence';
 return {word:reason==='corroborated'?common[0]:null,reason,rejected};
}

export async function compareSequences(audit,byId,ocr,counts){
 const jobs=[],active=[];
 for(const block of audit){
  const h=byId.get(block.id);
  if(!h||!block.papers)continue;
  const inputs=block.inputs??={};
  const evidence=block.originals.map(occupancy);
  const states=block.originals.map(inspectBlank);
  const reads={eight:h.rows?.[0],fourteen:h.rows?.[1],normalized:h.comparison?.row};
  for(const [key,crop] of Object.entries(inputs))if(crop)jobs.push({key,crop,reads});
  // Reconstruct old inputs for display only. Reuse their recorded predictions.
  inputs.eight=tinyHandRow(block.papers.map(p=>p[0]));
  inputs.fourteen=tinyHandRow(block.papers.map(p=>p[1]));
  inputs.normalized=tinyHandRow(block.normal?.map(n=>n?.paper));
  block.sequences=h.sequences={states,reads,evidence};
  active.push([h.sequences,h.comparison?.slots]);
 }
 if(!jobs.length&&active.length)throw Error('Missing sequence inputs');
 if(!jobs.length)return;
 const results=await ocr(jobs.map(({crop})=>({...crop,pixels:crop.pixels.slice()})));
 if(results.length!==jobs.length)throw Error('Incomplete sequence comparison');
 jobs.forEach(({reads,key,crop},i)=>{reads[key]=safeStripResult(results[i],crop.changed);});
 for(const [item,slots] of active){
  const {states,reads}=item;
  item.decision=arbitrate(reads,states);
  item.shadow=assess(reads,item.evidence,slots);
  counts.sequenceFrames++;
  counts.sequenceBlanks+=states.filter(v=>v==='blank').length;
  if(item.decision.word)counts.sequenceShared++;
  if(item.decision.reason==='conflict')counts.sequenceConflicts++;
  for(const [key] of views)if(reads[key]?.sequence)counts['read_'+key]++;
 }
}
