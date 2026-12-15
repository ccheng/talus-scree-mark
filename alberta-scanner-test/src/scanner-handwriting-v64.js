// Research only. No key, bubble reading or grading API enters this module.
import {features} from './scanner-hog-v65.js';
import {inferHog,inferLinear,hogWord} from './scanner-ffn-v65.js';
import {grayAt} from './omr-image.js';
import {tinyHandRow,safeHandRowResult,tinyHandResult} from './scanner-glyph-ocr-client-v19.js';

export function normalizeFrame(box){
 if(!box)return null;
 const {pixels,width:w,height:h}=box;
 if(w<8||h<8||pixels.length!==w*h)return null;
 const bg=pixels.slice().sort()[Math.floor(.86*w*h)];
 if(bg<155)return null;
 // Remove long edge lines only. Retain short strokes, including decimal dots.
 const lines=(n,m,index)=>{
  const set=new Set();
  for(let i=0;i<n;i++){
   if(Math.min(i,n-1-i)>.13*n)continue;
   let dark=0;
   for(let j=0;j<m;j++)dark+=Number(bg-pixels[index(i,j)]>=18);
   if(dark>=.68*m)set.add(i);
  }
  return set;
 };
 const xs=lines(w,h,(x,y)=>y*w+x),ys=lines(h,w,(y,x)=>y*w+x);
 // A faint broken frame may survive line removal. Retain every connected
 // stroke that reaches the interior, including edge-touching handwriting.
 let edgeInk=false;
 const values=new Uint8Array(w*h),seen=new Uint8Array(w*h);
 for(let k=0;k<pixels.length;k++){
  if(xs.has(k%w)||ys.has(Math.floor(k/w)))continue;
  if(bg-pixels[k]>=12)values[k]=bg-pixels[k];
 }
 for(let k=0;k<values.length;k++){
  if(seen[k]||!values[k])continue;
  const part=[k];seen[k]=1;
  let interior=false;
  for(const pos of part){
   const x=pos%w,y=Math.floor(pos/w);
   if(Math.min(x,w-1-x)>=.10*w&&Math.min(y,h-1-y)>=.10*h)interior=true;
   for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)
    for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++){
     const index=j*w+i;
     if(values[index]&&!seen[index]){seen[index]=1;part.push(index);}
    }
  }
  // Faint corner fragments from intersecting borders are common on scans.
  const corner=part.every(pos=>{
   const x=pos%w,y=Math.floor(pos/w);
   return Math.min(x,w-1-x)<.19*w&&Math.min(y,h-1-y)<.19*h&&values[pos]<36;
  });
  if(!interior&&part.some(pos=>values[pos]>=16))edgeInk=true;
  if(!interior||corner)for(const pos of part)values[pos]=0;
 }
 let l=w,r=-1,t=h,b=-1,mass=0,cx=0,cy=0,peak=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(xs.has(x)||ys.has(y))continue;
  const i=y*w+x,d=values[i];
  if(d<12)continue;
  peak=Math.max(peak,d);
  if(d<23)continue;
  mass+=d;cx+=x*d;cy+=y*d;
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
 }
 const paper=new Uint8Array(1444).fill(255);
 const meta={frameLines:xs.size+ys.size,background:bg};
 if(!mass){
  // Uncertain faint ink must not be converted into a trailing blank.
  return {...meta,paper,kind:bg>=180&&peak<16&&!edgeInk?'blank':'uncertain'};
 }
 const size=Math.max(r-l+1,b-t+1);
 const dot=size<=Math.max(4,.20*Math.min(w,h));
 const scale=Math.min(28/size,dot?38/Math.max(w,h):4);
 const shift=(center,min,max)=>Math.max(3-min*scale,Math.min(34-max*scale,18.5-center*scale));
 const dx=shift(cx/mass,l,r),dy=shift(cy/mass,t,b);
 const image={values,width:w,height:h};
 for(let i=0;i<paper.length;i++){
  const v=grayAt(image,(i%38-dx)/scale,(Math.floor(i/38)-dy)/scale);
  if(Number.isFinite(v))paper[i]=255-Math.round(255*v/Math.max(80,peak));
 }
 return {...meta,paper,kind:dot?'small':'ink',scale};
}

const valid=w=>typeof w==='string'&&w.length===4&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(w);
export function agreement(poses,rows){
 const words=new Set(poses.map(p=>p.word).filter(valid));
 const shared=[...words].filter(w=>rows.some(r=>r?.sequence===w.trimEnd()));
 return {word:shared.length===1?shared[0]:null,reason:shared.length>1?'competing':shared.length?'unique':!words.size?'no complete pose':'no row agreement'};
}
export async function compareWriting(blocks,byId,cnn,ocr,counts){
 const active=blocks.filter(b=>b.papers&&byId.has(b.id));
 for(const block of active){
  const h=byId.get(block.id);
  h.comparison={original:agreement(h.candidates,h.rows)};
  if(h.comparison.original.word)counts.originalShared++;
  block.normal=block.originals.map(normalizeFrame);
 }
 const ready=active.filter(b=>b.normal.every(Boolean));
 if(!ready.length)return;
 const papers=ready.flatMap(b=>b.normal.map(n=>n.paper));
 const poses=await cnn(papers);
 const glyphs=await ocr(papers.map(p=>({width:38,height:38,pixels:p.slice()})));
 const rows=await ocr(ready.map(b=>tinyHandRow(b.normal.map(n=>n.paper))));
 if(poses?.length!==papers.length||glyphs.length!==papers.length||rows.length!==ready.length)throw Error('Incomplete normalized inputs');
 ready.forEach((block,i)=>{
  const h=byId.get(block.id);
  const slots=block.normal.map(({kind,frameLines},j)=>{
   const k=4*i+j,c=poses[k];
   return {kind,frameLines,distribution:c?.distribution,cnn:c?[c.label,c.confidence]:null,tiny:tinyHandResult(glyphs[k],kind==='blank')};
  });
  const candidates=['cnn','tiny'].map(model=>{
   const word=slots.map(s=>{
    if(s.kind==='blank')return ' ';
    const ch=model==='cnn'?s.cnn?.[0]:s.tiny.label;
    return s.kind!=='uncertain'&&/^[0-9.]$/.test(ch)?ch:'?';
   }).join('');
   return {model,word};
  });
  const row=safeHandRowResult(rows[i]);
  const normalized=agreement(candidates,[row]);
  const combined=agreement([...h.candidates,...candidates],[...h.rows,row]);
  Object.assign(h.comparison,{slots,candidates,row,normalized,combined});
  if(combined.word)counts.combinedShared++;
  block.comparison=h.comparison;
  // Separate experiment, with no access to the key or bubble decisions.
  try{
   const started=performance.now();
   for(const [j,s] of slots.entries()){
    const x=features(block.originals[j],block.normal[j]);
    s.hog=inferHog(x);
    s.linear=inferLinear(x);
   }
   const word=hogWord(slots);
   h.comparison.hog={word,complete:valid(word),rowAgreement:valid(word)&&row.sequence===word.trimEnd()};
   const control=hogWord(slots.map(s=>({...s,hog:s.linear})));
   h.comparison.linear={word:control,complete:valid(control)};
   if(valid(control))counts.linearWords++;
   if(valid(control)&&valid(word)&&word===control)counts.hogLinearAgree++;
   counts.hogMs+=performance.now()-started;
   counts.hogFrames++;
   if(valid(word)){
    counts.hogWords++;
    if(h.comparison.hog.rowAgreement)counts.hogRowAgree++;
    if(valid(candidates[0].word)){
     if(candidates[0].word===word)counts.hogCnnAgree++;
     else counts.hogCnnConflict++;
    }
   }
  }catch{counts.hogFailures++;}
  counts.normalRead++;
  if(normalized.word)counts.normalShared++;
  if(normalized.word&&h.comparison.original.word&&normalized.word!==h.comparison.original.word)counts.handDisagree++;
 });
}
