// Numeric OCR output only. A missing emission is not a blank observation.
export const alphabet='0123456789. X';
const keys=['raw','padded','attenuated','full','two','four','eight','fourteen','normalized'];
const zeros=n=>Array(n).fill(0);
export function align(read){
 const out=Array(4).fill(null);
 if(!read?.tokens?.length||read.tokens.map(t=>t.label).join('')!==read.sequence)return out;
 let last=-1;
 for(const t of read.tokens){
  const pos=4*t.x,j=Math.floor(pos);
  if(!Number.isFinite(pos)||j<0||j>3||j<=last||Math.abs(pos-j-.5)>.46)return Array(4).fill(null);
  out[j]=t;last=j;
 }
 return out;
}
function pair([name,value]=[]){
 const index=name==='blank'?11:name==='other'?12:/^[0-9.]$/.test(name)?alphabet.indexOf(name):-1;
 const v=zeros(13);if(index>=0)v[index]=1;
 return [...v,Number.isFinite(value)?value:0];
}
export function buildSlots({slots,raw,evidence,reads}){
 const aligned=keys.map(k=>align(reads?.[k]));
 return Array.from({length:4},(_,j)=>{
  const s=slots?.[j],r=raw?.[j],e=evidence?.[j];
  const x=[j/3,Number(e?.state==='blank'),Number(e?.state==='ink'),Number(e?.reason==='dot'),
    Math.min(1,(e?.largest??0)/100),Math.min(1,(e?.dust??0)/30)];
  for(const a of [s?.distribution,s?.hog?.distribution,s?.linear?.distribution])
   x.push(...(a?.length===13?a:zeros(13)));
  x.push(...pair([s?.tiny?.label,s?.tiny?.confidence]));
  for(let i=0;i<2;i++)x.push(...pair(r?.cnn?.[i]??[]));
  for(let i=0;i<4;i++)x.push(...pair(r?.tiny?.[i]??[]));
  for(const [i,key] of keys.entries()){
   const t=aligned[i][j],read=reads?.[key];
   x.push(...(t?.scores?.length===11?t.scores:zeros(11)),t?.score??0,
     t?Math.abs(4*t.x-j-.5):0,read?.confidence??0,(read?.sequence?.length??0)/4);
  }
  if(!x.every(Number.isFinite))throw Error('Invalid slot feature');
  return x;
 });
}
export function support(reads){
 return keys.map(k=>align(reads?.[k]).map(t=>t?.label??' ').join(''));
}
