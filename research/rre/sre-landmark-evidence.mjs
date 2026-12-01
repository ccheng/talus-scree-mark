// RRE-23b: research-only SRE printed-landmark adapter preserving NCC evidence.
function instrumentLandmarks(src){
 const replace=(a,b)=>{if(src.split(a).length!==2)throw Error("Unexpected SRE landmark source shape");src=src.replace(a,b)};
 replace("function match(gray, transform, { x, y, patch }) {","export function shadowMatch(gray, transform, { x, y, patch }) {");
 replace("if (best < .78 || bx === 0 || by === 0 || bx === side - 1 || by === side - 1) return null;\n  if (scores.some((value, index) => value > best - .045 &&\n    (Math.abs(index % side - bx) > 3 || Math.abs(Math.floor(index / side) - by) > 3))) return null;\n  return { x: (bx - searchRadius) / scale, y: (by - searchRadius) / scale, scores, best };",`const boundary = bx === 0 || by === 0 || bx === side - 1 || by === side - 1;
  let distant = -1;
  for (let i=0;i<scores.length;i++) if(Math.abs(i%side-bx)>3 || Math.abs(Math.floor(i/side)-by)>3) distant=Math.max(distant,scores[i]);
  const ambiguous=scores.some((value,index)=>value>best-.045&&(Math.abs(index%side-bx)>3||Math.abs(Math.floor(index/side)-by)>3));
  const legacy = best < .78 || boundary || ambiguous ? null : {x:(bx-searchRadius)/scale,y:(by-searchRadius)/scale,scores,best};
  return {legacy, continuous:{x:(bx-searchRadius)/scale,y:(by-searchRadius)/scale,peak:best,distantPeak:distant,peakMargin:best-distant,boundary,ambiguous,zeroShift:scores[searchRadius*side+searchRadius],scores}};`);
 // Retain internal calls to the exact old decision contract, only research caller receives the richer observation.
 return src+"\nfunction match(...args){return shadowMatch(...args)?.legacy??null;}\n";
}
function landmarkFixture(seed,kind){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const width=128,height=128,x=32,y=32,matrix=[2,0,0,0,2,0,0,0,1],shift=[Math.round((u()-.5)*18),Math.round((u()-.5)*18)],shape=Array.from({length:7},()=>({x:-10+20*u(),y:-10+20*u(),w:1+4*u(),h:1+7*u()}));
 const draw=(a,b,rects)=>rects.some(q=>Math.abs(a-q.x)<=q.w&&Math.abs(b-q.y)<=q.h)?40:240;
 let patch="";for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++)patch+=(draw(i,j,shape)>>4).toString(16);
 const values=new Uint8Array(width*height),alt=shape.map(q=>({...q,x:-q.x,y:-q.y}));
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const px=i-64-shift[0],py=j-64-shift[1];let v=draw(px,py,kind==="different"?alt:shape);if(kind==="ambiguous")v=Math.min(v,draw(px-16,py,shape));if(kind==="weak")v=170+(v-170)*.17;if(kind==="occluded"&&px>0)v=240;if(kind==="blank")v=240;values[j*width+i]=Math.max(0,Math.min(255,Math.round(v+(kind==="weak"?18:5)*g())))}
 return {image:{width,height,values},matrix,site:{x,y,patch},shift:shift.map(x=>x/2)};
}
function benchmarkLandmarks(base,soft){
 const out={};for(const kind of ["ordinary","weak","ambiguous","different","occluded","blank"]){const m={n:24,legacyAccepted:0,continuousAvailable:0,legacyRejectedRecovered:0,meanPeak:0,meanMargin:0,meanOffsetError:0,parityFailures:0};let n=0;for(let i=0;i<m.n;i++){const f=landmarkFixture(61731+7919*i,kind),a=base.match(f.image,f.matrix,f.site),q=soft.shadowMatch(f.image,f.matrix,f.site);if(JSON.stringify(a)!==JSON.stringify(q?.legacy??null))throw Error("Landmark legacy parity failure");if(a)m.legacyAccepted++;if(q?.continuous){const c=q.continuous;m.continuousAvailable++;if(!a)m.legacyRejectedRecovered++;m.meanPeak+=c.peak;m.meanMargin+=c.peakMargin;if(kind==="ordinary"||kind==="weak"||kind==="occluded"||kind==="ambiguous"){m.meanOffsetError+=Math.hypot(c.x-f.shift[0],c.y-f.shift[1]);n++}}}m.meanPeak=+(m.meanPeak/Math.max(1,m.continuousAvailable)).toFixed(4);m.meanMargin=+(m.meanMargin/Math.max(1,m.continuousAvailable)).toFixed(4);m.meanOffsetError=n?+(m.meanOffsetError/n).toFixed(4):null;out[kind]=m}return out;
}
export {instrumentLandmarks,landmarkFixture,benchmarkLandmarks};
