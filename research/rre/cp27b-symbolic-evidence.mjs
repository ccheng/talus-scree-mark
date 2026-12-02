// CP27b: independent printed header and glyph observations, plus frozen handwriting.
// All evidence is extracted from registered pixels. No fixture truth is an input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {validNR} from './sre-complete-nr-inference.mjs';
const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
function checkBlob(root,p,hash){const b=readFileSync(resolve(root,p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hash,p);return b;}
function checkAsset(root,p,hash){const b=readFileSync(resolve(root,'app/assets',p));assert.equal(createHash('sha256').update(b).digest('hex'),hash,p);return b;}
export async function loadSymbolic(root){
 const mod=async(p,h)=>{checkBlob(root,'app/src/'+p,h);return import(pathToFileURL(resolve(root,'app/src',p)).href);};
 const L=await mod('psa-nr/semantic-lattice.js','704fa5d108161b7d01f4dd2aeb660a16c34117f3');
 const C=await mod('psa-nr/semantic-corrective.js','14d60b3dde25cbf5268e3b026ed735d9859db090');
 const structure=await mod('psa-nr/semantic-structure.js','379459c75b6cffad193c709c373639ced72d8efb');
 const {hog324}=await mod('psa-nr/hog.js','74ace0a46e9c7152007c2bcc69a2f8b64503c360');
 const {infer}=await mod('cpas-recognition/digit-cnn.js','bbbd5282bb6d732813c54a620a85c7e8607d15d0');
 const {classifyHandwriting}=await mod('cpas-recognition/handwriting.js','1dc479b5c8a4dbd2221cc7c13babe089157382bc');
 const floats=b=>Float32Array.from({length:b.length/4},(_,i)=>b.readFloatLE(i*4));
 const bank=floats(checkAsset(root,'psa-mc/glyph-bank.f32','7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'));
 const labels=JSON.parse(checkAsset(root,'psa-mc/glyph-bank.json','82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4')).labels;
 const weights=floats(checkAsset(root,'cpas/adapted.f32','cd0bb644a9d9a311d927f4e454eb1b1e4302978f64c95e3c9280858081d6563a'));
 const gate=JSON.parse(checkBlob(root,'app/assets/cpas/handwriting-gate.json','e540ef15976f7069a1ec5aecdb1ace2b0a2b5b3f'));
 return {L,C,structure,classify:L.createClassifier({hog324,infer,weights,bank,labels}),hand:paper=>classifyHandwriting(paper,gate,weights)};
}
const raster=im=>Uint8Array.from(im.pixels,v=>Math.round(255*v));
function crop(im,block,S,sample){
 const boxes=block.writingBoxes,cs=block.items[0].slots.flatMap(s=>s.choices),left=Math.max(0,Math.floor(Math.min(boxes[0].x,...cs.map(c=>c.x-c.radius))*S-8)),top=Math.max(0,Math.floor(Math.min(boxes[0].y,...cs.map(c=>c.y-c.radius))*S-8)),right=Math.min(im.width,Math.ceil(Math.max(boxes.at(-1).x+boxes.at(-1).width,...cs.map(c=>c.x+c.radius))*S+8)),bottom=Math.min(im.height,Math.ceil(Math.max(...cs.map(c=>c.y+c.radius))*S+8)),w=right-left,h=bottom-top;
 return {w,h,left,top,im:Uint8Array.from({length:w*h},(_,i)=>Math.round(255*sample(im,left+i%w,top+Math.floor(i/w))))};
}
// Free semantic discovery is evaluated separately on the enrolled blank crop.
export function discovery(ref,block,S,E,api){
 const q=crop(ref,block,S,E.sample),g=api.L.locateDigits(q.im,q.w,q.h,api.classify),grid=api.L.reconstructWithConsensus(g,q.w,q.h);
 const z=api.structure.corroborateStructure(q.im,q.w,q.h,grid);
 let rms=null;
 if(grid.centers){const actual=Array.from({length:40},(_,i)=>block.items[0].slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4))));rms=Math.sqrt(mean(grid.centers.map(([x,y],i)=>(x+q.left-actual[i].x*S)**2+(y+q.top-actual[i].y*S)**2)));}
 return {id:block.id,glyphs:g.length,status:grid.status,reason:grid.reason??null,matched:grid.matched??0,headerVerified:z.headerVerified??false,decimalSupported:z.decimalSupported??false,rms};
}
function edges(block,S){
 const boxes=block.writingBoxes,a=boxes[0],b=boxes.at(-1);
 return [[a.x,a.y,b.x+b.width,a.y],[a.x,a.y+a.height,b.x+b.width,a.y+a.height],...boxes.map(q=>[q.x,q.y,q.x,q.y+q.height]),[b.x+b.width,b.y,b.x+b.width,b.y+b.height]].map(v=>v.map(x=>x*S));
}
function lineSupport(im,line,predict,sample){
 const [x,y,u,v]=line,vertical=x===u;
 const points=Array.from({length:31},(_,i)=>{const f=(i+1)/32,a=x+f*(u-x),b=y+f*(v-y),t=predict(a,b);return [a+t.dx,b+t.dy];});
 const q=points.map(([a,b])=>Math.max(...[-2,-1,0,1,2].map(o=>{const x=a+(vertical?o:0),y=b+(vertical?0:o),p=sample(im,x,y);return Math.min(sample(im,x+(vertical?4:0),y+(vertical?0:4)),sample(im,x-(vertical?4:0),y-(vertical?0:4)))-p;})));
 return mean(q.map(v=>Number(v>.10)));
}
function glyphObservation(im,rasterImage,c,xy,api){
 const r=c.radius,obs=api.C.extractInterior(rasterImage,im.width,im.height,[xy[0],xy[1],r,r],api.classify);
 if(!obs)return null;
 const g=obs.glyph,qualified=g[6]>=.09&&g[4]===g[7]&&g[8]>0;
 return {digit:String(g[4]),hogMargin:g[6],cnn:g[7],cnnMargin:g[8],qualified};
}
export function enrollSymbolic(ref,block,S,E,api,rasterRef){
 const zero=()=>({dx:0,dy:0}),lines=edges(block,S).map(line=>({line,support:lineSupport(ref,line,zero,E.sample)}));
 const glyphs=block.items[0].slots.flatMap((sl,col)=>sl.choices.filter(c=>c.symbol!=='.').map(c=>{const v={...c,x:c.x*S,y:c.y*S,radius:c.radius*S};return {c:v,col,observed:glyphObservation(ref,rasterRef,v,[v.x,v.y],api)};}));
 return {lines,glyphs};
}
export function inspectSymbolic(ref,p,block,geo,enrolled,S,E,api,rasterPhoto){
 const pred=geo.predict,lines=enrolled.lines.map(({line,support})=>({reference:support,completed:lineSupport(p,line,pred,E.sample)}));
 const failures=lines.filter(q=>q.reference>=.60&&q.completed<.40).length,qualified=lines.filter(q=>q.reference>=.60).length;
 const glyphs=enrolled.glyphs.map(({c,col,observed})=>{const t=pred(c.x,c.y),photo=glyphObservation(p,rasterPhoto,c,[c.x+t.dx,c.y+t.dy],api);
  const referenceOK=observed?.qualified&&observed.digit===c.symbol;
  return {col,expected:c.symbol,reference:observed,photo,state:!referenceOK||!photo?.qualified?'unknown':photo.digit===c.symbol?'supported':'contradicted'};
 });
 const byRow=Object.fromEntries(Array.from({length:10},(_,i)=>[i,glyphs.filter(g=>g.expected===String(i)&&g.state==='contradicted').length]));
 const contradictGlyph=Object.values(byRow).some(n=>n>=3),contradictLine=qualified>=5&&failures>=2;
 const hand=block.writingBoxes.map(box=>[0,1].map(k=>{
  const model=geo.models[k===0?geo.degree-1:2-geo.degree]??pred;
  const paper=Float32Array.from({length:38*38},(_,i)=>{const x=(box.x+box.width*(i%38+5.5)/48)*S,y=(box.y+box.height*(Math.floor(i/38)+5.5)/48)*S,t=model(x,y);return E.sample(p,x+t.dx,y+t.dy);});
  return api.hand(paper);
 }));
 return {id:block.items[0].id,lines,qualified,failures,contradictLine,glyphs,byRow,contradictGlyph,hand};
}
export function handPolicy(q,item,evidence){
 // Handwriting never substitutes for bubbles. Agreement-only rescue is
 // explicitly experimental, and requires strong independent bubble support.
 const obs=evidence.hand.map(pair=>{
  const [a,b]=pair;
  if(a.confident&&b.confident&&a.symbol===b.symbol)return {symbol:a.symbol,confidence:Math.min(a.confidence,b.confidence)};
  if(a.gate.blank>=.95&&b.gate.blank>=.95)return {symbol:' ',confidence:Math.min(a.gate.blank,b.gate.blank)};
  return {symbol:null,confidence:0};
 });
 const word=obs.map(o=>o.symbol??'?').join(''),best=q.best??q.answer,conflict=typeof best==='string'&&obs.some((o,j)=>o.symbol!==null&&o.symbol!==' '&&o.symbol!==best[j]);
 const observable=item.groups.every(g=>g.frames.every(f=>f.observable)),agree=typeof best==='string'&&validNR(word)&&word===best&&word.trim()!==''&&obs.every(o=>o.symbol!==null),samePose=q.poses?.every(p=>p.best===best);
 const veto=conflict?{...q,answer:null,review:true,reason:'writing-disagrees'}:q;
 const rescue=q.review&&observable&&samePose&&agree&&q.p>=.80&&q.exception<=.02&&q.invalid<=.10&&!conflict;
 return {obs,word,conflict,agree,veto,corroborated:rescue?{...q,answer:best,review:false,reason:'experimental-handwriting-corroboration'}:veto,rescue};
}
export {raster};
