import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile,auditView,classifySites,contextualPage} from '../alberta-scanner-test/src/scanner-context-v62.js';
import {pencilDecision,allSites,structure} from '../alberta-scanner-test/src/scanner-collective.js';
import {stableHand} from '../alberta-scanner-test/src/scanner-collective-writing.js';
import {maskSites} from '../alberta-scanner-test/src/scanner-pixel-export.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const point=(x,y,radius=8)=>({x,y,radius});
const mc=Array.from({length:12},(_,i)=>[0,1,2,3].map(j=>point(110+40*j,120+48*i)));
const nr=[700,940].map(x=>[point(x+34,300),point(x+68,300),...Array.from({length:40},(_,i)=>point(x+34*(i%4),328+28*Math.floor(i/4),10))]);
const layout={mc,nr},all=allSites(layout);
const weak={mc:mc.filter((_,i)=>i!==4),nr};
const gray={width:1530,height:1980,values:new Uint8Array(1530*1980).fill(255)};
function draw(p){
 for(let x=-p.radius;x<=p.radius;x++)for(let y=-p.radius;y<=p.radius;y++){
  const d=Math.hypot(x,y);
  if(d<=p.radius&&d>p.radius-2)gray.values[(p.y+y)*gray.width+x+p.x]=20;
 }
}
all.forEach(draw);
test('Recover a weak row only when its missing site has support',()=>{
 const partial=all.filter(p=>p.y!==mc[4][0].y||p.x!==mc[4][0].x);
 const a=reconcile(weak,layout,partial,all,gray,[]);
 assert.equal(a.reason,'paired');assert.equal(a.details.restored,1);
 assert.ok(a.key.mc[4][0].projected);
 const blank={...gray,values:new Uint8Array(gray.values.length).fill(255)};
 assert.equal(reconcile(weak,layout,partial,all,blank,[]).reason,'missing-evidence');
 assert.equal(reconcile(layout,weak,all,partial,gray,[all,all,all,partial,partial,partial]).reason,'paired');
 assert.equal(reconcile(layout,weak,all,partial,gray,[partial,partial,partial]).reason,'missing-evidence');
});
test('Reject shifted lanes, incompatible options, missing grids and competing sites',()=>{
 assert.equal(reconcile(layout,{...layout,nr:[]}).reason,'nr-count');
 assert.equal(reconcile(layout,{...layout,mc:[mc[0].slice(1),...mc.slice(1)]}).reason,'choice-count');
 assert.equal(reconcile(weak,layout,[...all,mc[4][0]],all,gray,[]).reason,'ambiguous-site');
 const bad={mc:mc.map((r,i)=>i===3?r.map(p=>point(p.x+36,p.y)):r),nr};
 assert.equal(reconcile(layout,bad).reason,'held-out-contradiction');
});
test('Audit separates recorded geometry, text rejects and unpaired candidates',()=>{
 const noisy={...gray,values:gray.values.slice()};
 for(let x=500;x<520;x++)for(let y=100;y<700;y++)if((y+x)%11===0)noisy.values[y*1530+x]=10;
 const record={sites:all,complete:true};
 const a=auditView(noisy,record,'accepted'),raw=auditView(noisy,record,'raw'),reject=auditView(noisy,record,'rejected');
 assert.equal(a.sites.length,132);
 assert.equal(raw.sites.length,a.sites.length+reject.sites.length);
 assert.equal(auditView(noisy,undefined,'accepted').sites.length,0);
 assert.ok(auditView(noisy,undefined,'rejected').rejections.some(p=>p.reason==='unpaired'));
 const image={width:320,height:320,pixels:new Uint8ClampedArray(409600)};
 const masked=maskSites(image,[{...point(25,25),kind:'candidate'}]);
 assert.equal(masked.counts.candidate,1);assert.equal(masked.data[0],255);
});
test('Ambiguous letter in a row uses OCR only with neighbouring text evidence',async()=>{
 const g={...gray,values:gray.values.slice()};
 for(let y=112;y<=128;y++)for(let x=98;x<=99;x++)g.values[y*g.width+x]=0;
 for(let y=113;y<118;y++)for(let x=105;x<109;x++)g.values[y*g.width+x]=255;
 const {usable}=classifySites(g);
 assert.ok(usable.length>100);
 const counts={ocrChecked:0,ocrUnavailable:0,ocrRejected:0};
 const c=await contextualPage(g,new AbortController().signal,counts,()=>{throw Error('no assets')});
 assert.equal(counts.ocrUnavailable,1);
 assert.equal(c.usable.length,usable.length);
 const model=glyph=>()=>({readRaw:async crops=>crops.map(()=>({status:'glyph',glyph,score:.98})),close(){}});
 const o=await contextualPage(g,new AbortController().signal,counts,model('O'));
 assert.equal(o.usable.length,usable.length);
 const n=await contextualPage(g,new AbortController().signal,counts,model('n'));
 assert.equal(n.usable.length,usable.length-1);
 assert.equal(counts.ocrRejected,1);
 assert.equal(structure(classifySites(gray).usable).mc.length,12);
});
test('Broad pencil requires clean alternatives and calibrated page support',()=>{
 const q={reason:'uncertain',scores:[0,.4,0,0],ink:[.01,.34,.02,.01].map(mean=>({mean,coverage:mean>.3?.91:.01}))};
 assert.equal(pencilDecision(q,.02,.65).value,'B');
 assert.equal(pencilDecision(q,.12,.65),null);
 assert.equal(pencilDecision(q,.02,NaN),null);
 assert.equal(pencilDecision({...q,reason:'multiple'},.02,.65),null);
 assert.equal(pencilDecision({...q,scores:[0,.4,.2,0]},.02,.65),null);
});
test('Stable handwriting requires one whole pose, positive blank and no conflict',()=>{
 const slots=[...'123 '].map(ch=>ch===' '?{cnn:[['blank',.99],['blank',.86]],tiny:[['blank',0,'blank-evidence']]}:{cnn:[[ch,.93],[ch,.62]],tiny:[[ch,.99,'glyph']]});
 assert.equal(stableHand(slots),'123 ');
 slots[0].cnn.reverse();assert.equal(stableHand(slots),null);slots[0].cnn.reverse();
 slots[0].tiny.push(['8',.95,'glyph']);assert.equal(stableHand(slots),null);slots[0].tiny.pop();
 slots[3].tiny=[];assert.equal(stableHand(slots),null);
});
test('Diagnostics allow only aggregate counts and bounded pairing reasons',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v62({pairing:'mc-count',keyMc:10,studentMc:12,answers:'private',rms:.12345});
 d.finish(false);
 const report=JSON.parse(d.json());
 assert.equal(report.failure,'mc-count');assert.equal(report.v62.keyMc,10);
 assert.ok(!d.json().includes('private'));
});
test('Recurring circular text cannot establish an additional answer column',()=>{
 const g={...gray,values:gray.values.slice()};
 for(let y=0;y<gray.height;y++)for(let x=90;x<255;x++)g.values[y*g.width+x+320]=gray.values[y*g.width+x];
 for(const row of mc)for(const p of row)
  for(let j=-7;j<=7;j++)for(let k=10;k<=12;k++)g.values[(p.y+j)*g.width+p.x+320+k]=10;
 const a=classifySites(g);
 assert.equal(structure(a.raw).mc.length,24);
 assert.equal(structure(a.usable).mc.length,12);
 assert.equal(a.text.length,48);
 const rejected=auditView(g,{sites:all,complete:true},'rejected');
 assert.equal(rejected.rejections.filter(p=>p.reason==='text').length,48);
});
