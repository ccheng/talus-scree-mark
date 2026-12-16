// Only frozen outputs and occupancy measurements enter this function.
const rowKeys=['raw','padded','attenuated','full','two','four','eight','fourteen','normalized'];
export const families=['continuous','stitched','normalized','cnn','hog','glyph','physical'];
const symbol=l=>l==='blank'?' ':/^[0-9.]$/.test(l)?l:'?';
const valid=w=>/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(w)&&w.length===4;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;

export function features68({slots,raw,reads,evidence},omit=''){
 const experts=[];
 for(const [i,k] of rowKeys.entries()){
  const r=reads?.[k],w=r?.sequence?.padEnd(4)??'????';
  experts.push({family:i<3?'continuous':i===8?'normalized':'stitched',w,s:Array(4).fill(r?.confidence??0)});
 }
 function glyph(family,read){
  const pairs=Array.from({length:4},(_,j)=>read(slots?.[j],raw?.[j])??[]);
  experts.push({family,w:pairs.map(p=>symbol(p[0])).join(''),s:pairs.map(p=>p[1]??0)});
 }
 glyph('cnn',s=>s?.cnn);
 for(let k=0;k<2;k++)glyph('cnn',(_,r)=>r?.cnn?.[k]);
 for(const key of ['hog','linear','tiny'])glyph(key==='tiny'?'glyph':'hog',s=>[s?.[key]?.label,s?.[key]?.confidence]);
 for(let k=0;k<4;k++)glyph('glyph',(_,r)=>r?.tiny?.[k]);
 for(const e of experts)if(e.family===omit){e.w='????';e.s=[0,0,0,0];}
 const candidates=[...new Set(experts.map(e=>e.w).filter(valid))];
 const vectors=candidates.map(word=>{
  const x=[word.trim().length/4,Number(word.includes('.')),new Set(word).size/4];
  const matches=experts.map(({w,s})=>{
   const exact=Number(w===word),support=s.map((v,j)=>w[j]===word[j]?v:w[j]==='?'?0:-v);
   x.push(exact,Number(valid(w)),mean(s),exact*mean(s),mean(support),Math.min(...support));
   return exact;
  });
  const familyHits=families.slice(0,-1).map(f=>Number(experts.some(e=>e.family===f&&e.w===word)));
  for(let j=0;j<4;j++){
   const e=omit==='physical'?null:evidence?.[j];
   x.push(Number(word[j]===' '),Number(word[j]==='.'),Number(e?.state==='blank'),Number(e?.state==='ink'),
    Number(e?.reason==='dot'),Math.min(1,(e?.largest??0)/120),Math.min(1,(e?.dust??0)/20));
   for(const f of ['cnn','hog','glyph']){
    const group=experts.filter(t=>t.family===f);
    x.push(Math.max(...group.map(t=>t.w[j]===word[j]?t.s[j]:0)),Math.max(...group.map(t=>t.w[j]!==word[j]&&t.w[j]!=='?'?t.s[j]:0)));
   }
  }
  const basic=x.length;
  x.push(...familyHits,mean(familyHits),mean(matches));
  familyHits.forEach((a,i)=>familyHits.slice(i+1).forEach(b=>x.push(a*b)));
  return {word,x,basic};
 });
 return {vectors,votes:experts.map(t=>t.w)};
}
