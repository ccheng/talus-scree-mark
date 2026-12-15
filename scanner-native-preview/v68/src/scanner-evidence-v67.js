// Independent of the key and bubble readings. All decisions are for review only.
export function occupancy(box){
 const unknown=reason=>({state:'unknown',reason});
 if(!box)return unknown('no frame');
 const {pixels:p,width:w,height:h}=box;
 if(w<8||h<8||p.length!==w*h)return unknown('invalid frame');
 const bg=p.slice().sort()[Math.floor(.85*p.length)];
 if(bg<180)return unknown('low background');
 const mask=Uint8Array.from(p,v=>bg-v>=12?1:0);
 // Identify broken rules by long-axis support near the boundary.
 let rules=0;
 function suppress(n,m,index){
  for(let i=0;i<Math.ceil(.12*n);i++)for(const a of [i,n-1-i]){
   let hits=0;
   for(let b=0;b<m;b++)hits+=mask[index(a,b)];
   if(hits<m*.45)continue;
   rules++;
   for(let b=0;b<m;b++)mask[index(a,b)]=0;
  }
 }
 suppress(w,h,(x,y)=>y*w+x);suppress(h,w,(y,x)=>y*w+x);
 let dust=0,fragments=0,uncertain=0,dots=0,strokes=0,largest=0;
 for(let i=0;i<p.length;i++){
  if(!mask[i])continue;
  const queue=[i];mask[i]=0;
  let l=w,r=0,t=h,b=0,strong=0;
  for(let k=0;k<queue.length;k++){
   const j=queue[k],x=j%w,y=Math.floor(j/w);
   strong+=Number(bg-p[j]>=30);
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)
    for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
     const z=v*w+u;if(mask[z]){mask[z]=0;queue.push(z);}
    }
  }
  const n=queue.length,dx=r-l+1,dy=b-t+1;
  if(n===1){dust++;continue;}
  if(((r<.12*w||l>=.88*w)&&dy>=2*dx)||((b<.12*h||t>=.88*h)&&dx>=2*dy)){
   fragments++;continue;
  }
  largest=Math.max(largest,n);
  if(strong>=2&&n>=3&&dx>=2&&dy>=2&&dx<=.22*w&&dy<=.20*h&&t>=.48*h)dots++;
  else if(strong>=3&&n>=4&&(dy>=.16*h||dx>=.22*w))strokes++;
  else uncertain++;
 }
 const reason=strokes?'stroke':dots?'dot':uncertain||dust>Math.max(3,p.length*.005)?'ambiguous residue':'clear';
 return {state:strokes||dots?'ink':reason==='clear'?'blank':'unknown',reason,rules,fragments,dust,largest};
}

export function assess(reads,evidence,slots){
 const candidates=[],reasons=[];
 const cnn=Array.from({length:4},(_,j)=>{
  const [label,score]=slots?.[j]?.cnn??[];
  if(!Number.isFinite(score)||score<.5||!(/^[0-9.]$/.test(label)||label==='blank'))return '?';
  return label==='blank'?' ':label;
 }).join('');
 for(const [view,r] of Object.entries(reads)){
  const s=r?.sequence;
  if(!s)continue;
  const word=s.padEnd(4);
  const issues=[];
  if(s.length>4||!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(s))issues.push('format');
  for(let j=0;j<4;j++){
   const e=evidence[j];
   if(e?.state!==(word[j]===' '?'blank':'ink')||(e?.reason==='dot'&&word[j]!=='.'))issues.push('occupancy '+(j+1));
  }
  const compatible=!issues.length;
  if(!(r.confidence>=.8))issues.push('weak sequence');
  for(let j=0;j<4;j++)if(cnn[j]!==word[j])
   issues.push((cnn[j]==='?'?'CNN uncertain ':'CNN differs ')+(j+1));
  candidates.push({view,word,compatible,issues});
 }
 const words=new Set(candidates.filter(c=>c.compatible).map(c=>c.word));
 if(!words.size)reasons.push(candidates.length?'no compatible sequence':'no numeric sequence');
 if(words.size>1)reasons.push('competing sequences');
 if(cnn.includes('?'))reasons.push('incomplete CNN');
 else if(words.size&&!words.has(cnn))reasons.push('CNN disagreement');
 if(words.size&&!candidates.some(c=>!c.issues.length)&&words.has(cnn))reasons.push('weak sequence');
 return {cnn,candidates,word:reasons.length?null:cnn,reason:reasons.join(', ')||'complete TinyOCR and CNN match'};
}
