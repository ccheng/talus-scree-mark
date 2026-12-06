// Scoring-only physical reference for explicitly printed but unkeyed NR banks.
// Parameters transcribed from the frozen R8c/d/e/j fixture renderers; no use
// during reconstruction or teacher-scope decisions.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {project,invertProjective} from '../../app/src/projective.js';
const read=p=>JSON.parse(readFileSync(p,'utf8')),pages=read(process.argv[2]),out=resolve(process.argv[3]),folder=resolve('tests/acceptance/m4/fixtures');
const layouts=['r8c','r8d','r8e','r8j'].flatMap(k=>read(resolve(folder,k+'-layouts.json')));
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const specs=[
 ['r8c-novel-4',111,18.4,214,14.1,160,24,4.3],
 ['r8d-transfer-4',111,18.4,214,14.1,160,24,4.3],
 ['r8e-fresh-4',96,19.2,472,13.5,420,22,4.35],
 ['r8e-fresh-5',175,19.2,221,13.5,169,22,4.35],
 ['r8j-fresh-5',105,18.4,205,13.6,154,23,4.2],
 ['r8j-fresh-6',105,18.4,474,13.6,423,23,4.2]
];
const refs=specs.map(([family,x,px,y,py,top,h,radius])=>{
 const p=pages.find(p=>p.family===family),f=layouts.find(f=>f.family===family),exact=pageTransform(page,f.blank.corners),inverse=invertProjective(p.matrix);
 const map=(x,y)=>{const v=project(exact,x,y);return project(inverse,v.x,v.y);};
 const item='unkeyed-printed-nr',truth=[],boxes=[];
 for(let slot=0;slot<4;slot++){
  for(let n=(slot===1||slot===2?-1:0);n<10;n++){
   const q=map(x+slot*px,y+n*py);truth.push({...q,radius,kind:2,item,symbol:n===-1?'.':String(n),slot});
  }
  const left=x+(slot-.5)*px,cs=[[left,top],[left+px,top],[left,top+h],[left+px,top+h]].map(([a,b])=>map(a,b));
  const xs=cs.map(q=>q.x),ys=cs.map(q=>q.y);boxes.push({x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)});
 }
 return {family,truth,truthFrames:[{id:item,boxes}],assessmentIntent:'outside-key'};
});
writeFileSync(resolve(out,'r8m-unkeyed-reference.json'),JSON.stringify(refs));
