// Controlled mechanisms only. Actual pinned CP29 detector imports below.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {refineRingSet} from '../../app/src/nr-metrology.js';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {countCases} from './count-ranking.mjs';
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const bounds={x:20,y:35,width:100,height:200};
const truth=[];
for(let c=0;c<4;c++){
 const x=40+c*20;
 if(c===1||c===2)truth.push({x,y:51,radius:2,symbol:'.',column:c});
 for(let i=0;i<10;i++)truth.push({x,y:67+i*15,radius:i===0?3.5:5.4,symbol:String(i),column:c});
}
const directions=Array.from({length:36},(_,i)=>[Math.cos(2*Math.PI*i/36),Math.sin(2*Math.PI*i/36)]);
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
function makeCase({offset=.32,ratio=.62,aspect=1,eligible=true,missing=false,glyphOffset=0,wholeRow=true}){
 const affected=c=>c.symbol==='1'&&(wholeRow||c.column===1);
 const seeds=truth.map(c=>affected(c)?{...c,x:c.x+15*offset*(c.column%2?-1:1),radius:c.radius*ratio,provenance:eligible?'inferred':'observed'}:{...c,provenance:'observed'});
 // Analytic grayscale ring/glyph surrogate, not a trained OCR or real font.
 // Digit-1 stem plus top flag supply a distractor, with independent control
 // over missing outer ring. Other glyph interiors are deliberately absent.
 function sample(x,y){
  let ink=0;
  for(const c of truth){
   if(Math.abs(x-c.x)>10||Math.abs(y-c.y)>10)continue;
   const ar=affected(c)?aspect:1;
   const d=Math.hypot((x-c.x)/c.radius,(y-c.y)/(c.radius*ar));
   if(!(missing&&affected(c)))ink=Math.max(ink,190*Math.exp(-(((d-1)*c.radius)**2)/.35));
   if(c.symbol==='1'){
    const gx=c.x+glyphOffset;
    const stem=Math.hypot(x-gx,Math.max(0,Math.abs(y-c.y)-3.2));
    ink=Math.max(ink,210*Math.exp(-stem*stem/.4));
    const flag=Math.hypot(x-(gx-1.1),y-(c.y-2.9));
    ink=Math.max(ink,160*Math.exp(-flag*flag/1.2));
   }
  }
  return clamp(245-ink+2*Math.sin(x*.3+y*.13),0,255);
 }
 return {seeds,sample,affected};
}
// Research-only local ellipse search. Leave the entire target row out of
// the lattice prior and estimate radius from ordinary peer rows. An optional
// oracle-like glyph observation exercises position/identity fusion in
// isolation; it is NOT an OCR accuracy result and cannot authorize acceptance.
function fitJoint(sample,seed,peers,glyph=null){
 if(glyph&&glyph.symbol!==seed.symbol)return {status:'contradiction'};
 const stable=peers.filter(c=>c.column===seed.column&&/^[2-9]$/.test(c.symbol));
 if(stable.length<5)return {status:'insufficient-peers'};
 const slopes=[];for(const a of stable)for(const b of stable){let d=Number(b.symbol)-Number(a.symbol);if(d>=2)slopes.push({x:(b.x-a.x)/d,y:(b.y-a.y)/d});}
 const dx=med(slopes.map(s=>s.x)),dy=med(slopes.map(s=>s.y)),pitch=Math.hypot(dx,dy),n=Number(seed.symbol);
 const px=med(stable.map(c=>c.x-Number(c.symbol)*dx))+n*dx,py=med(stable.map(c=>c.y-Number(c.symbol)*dy))+n*dy;
 const r0=med(stable.map(c=>c.radius));let best=null;
 if(!Number.isFinite(px+py+pitch+r0)||r0<=0)return {status:'insufficient-peers'};
 function tryFit(x,y,r,aspect){
  if(Math.hypot(x-px,y-py)>.22*pitch||x-r<bounds.x||x+r>bounds.x+bounds.width||y-r*aspect<bounds.y||y+r*aspect>bounds.y+bounds.height)return;
  // require measured outline on every quadrant and independent outer contrast
  const quadrants=[0,0,0,0];let sum=0,inner=0;
  for(const [i,[u,v]] of directions.entries()){
   const at=k=>sample(x+k*r*u,y+k*r*aspect*v);
   const mid=(at(.98)+at(1)+at(1.02))/3,outer=(at(1.23)+at(1.35))/2,inside=(at(.72)+at(.81))/2;
   if(outer-mid>28)quadrants[Math.floor(i/9)]++;
   if(inside-mid>16)inner++;
   sum+=clamp(outer-mid,0,130)+.3*clamp(inside-mid,0,130);
  }
  if(Math.min(...quadrants)<5||inner<12)return;
  const ring=sum/36;
  const lattice=12*(Math.hypot(x-px,y-py)/pitch)**2;
  const size=8*((r-r0)/r0)**2;
  const glyphPenalty=glyph?10*(Math.hypot(x-(glyph.x-glyph.dx),y-(glyph.y-glyph.dy))/pitch)**2:0;
  const score=ring-lattice-size-glyphPenalty;
  if(!best||score>best.score)best={status:'review',x,y,radius:r,aspect,ring,score,quadrants};
 }
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const scale of [.82,.9,.97,1,1.04,1.1,1.18])for(const aspect of [.78,.85,.92,1,1.08,1.16,1.24])tryFit(px+i*.055*pitch,py+j*.055*pitch,r0*scale,aspect);
 if(!best)return {status:'no-ring'};
 return best;
}
const errors=(arr,target)=>({center:dist(arr,target),radius:Math.abs(arr.radius-target.radius)});
const suite=[
 {name:'control',offset:0,ratio:1},{name:'observed-small-offcenter',eligible:false},
 {name:'inferred-small-offcenter'},{name:'beyond-existing-distance-cap',offset:.46,ratio:.57},
 {name:'elliptic',aspect:.8},{name:'isolated-outlier',wholeRow:false},{name:'missing-ring',missing:true},{name:'asymmetric-glyph',glyphOffset:1.4}
];
const ringResults=[];
for(const config of suite){
 const {seeds,sample,affected}=makeCase(config);
 const baseline=refineRingSet(sample,seeds,bounds,c=>c.provenance==='inferred');
 const rows=truth.flatMap((target,i)=>{
  if(!affected(target))return [];
  const joint=fitJoint(sample,seeds[i],seeds);
  const glyph={symbol:'1',x:target.x+(config.glyphOffset??0)+.4,y:target.y-.3,dx:config.glyphOffset??0,dy:0};
  const oracle=fitJoint(sample,seeds[i],seeds,glyph);
  return [{column:target.column,seed:errors(seeds[i],target),baseline:errors(baseline[i],target),baselineChanged:dist(baseline[i],seeds[i])>1e-6||baseline[i].radius!==seeds[i].radius,joint,jointError:joint.status==='review'?errors(joint,target):null,oracle,oracleError:oracle.status==='review'?errors(oracle,target):null}];
 });
 ringResults.push({config,rows,unaffectedChanged:truth.filter((c,i)=>!affected(c)&&(dist(baseline[i],seeds[i])>1e-6||baseline[i].radius!==seeds[i].radius)).length});
}
assert.equal(fitJoint(makeCase({}).sample,truth.find(c=>c.symbol==='1'),truth,{symbol:'7'}).status,'contradiction');
// R3: reuse exact existing synthetic writing-frame negative/control geometry.
const page={width:612,height:792};
const clean=[{id:'synthetic-nr',kind:'nr',items:[{id:'NR1',kind:'nr',slots:[40,60,80,100].map((x,i)=>({id:'NR1.'+(i+1),choices:Array.from({length:10},(_,j)=>({x,y:85+12*j,radius:3,symbol:String(j)}))}))}]}];
function frameImage(mode){
 const width=1224,height=1584,values=new Uint8Array(width*height).fill(245);
 const line=(x1,y1,x2,y2)=>{for(let y=y1*2;y<=y2*2;y++)for(let x=x1*2;x<=x2*2;x++)values[y*width+x]=20;};
 if(mode==='missing')return {width,height,values};
 line(30,30,110,30);line(30,56,110,56);
 for(const x of [30,50,...(mode==='ambiguous'?[69,71]:[70]),90,110])if(!(mode==='partial'&&x===110))line(x,30,x,56);
 return {width,height,values};
}
const reg={status:'registered',pageToSource:[2,0,0,0,2,0,0,0,1]},options={extendedFrame:true};
function robustFrameSearch(gray,components){
 // Search proxy only; no mutation or acceptance of misfit original geometry.
 const proxy=structuredClone(components);
 for(const block of proxy)for(const item of block.items)for(const s of item.slots){
  const x=med(s.choices.map(c=>c.x));
  const residuals=s.choices.map(c=>Math.abs(c.x-x));
  if(residuals.filter(r=>r<=1.1).length<Math.ceil(.8*residuals.length))return {status:'insufficient-axis-support'};
  for(const c of s.choices)c.x=x;
 }
 const out=proposeHandwritingBoxes(gray,{page,components:proxy},reg,options);
 if(out.items.some(i=>i.status!=='proposed'))return {status:'rejected',reasons:out.items.map(i=>i.reason)};
 const raw=Object.fromEntries(out.items.flatMap(i=>i.boxes.map(b=>[b.id,{x:b.x+.35,y:b.y+.35,width:b.width-.7,height:b.height-.7}])));
 try{return {status:'review-only',boxes:validatedWritingBoxes(raw,page,components)};}catch(e){return {status:'original-geometry-rejected',reason:e.message};}
}
const frames=[];
for(const mode of ['clean','missing','partial','ambiguous'])for(const perturb of [0,2,4,7]){
 const comps=structuredClone(clean);
 for(const s of comps[0].items[0].slots)s.choices[1].x+=perturb;
 const gray=frameImage(mode);
 const baseline=proposeHandwritingBoxes(gray,{page,components:comps},reg,options).items[0];
 const candidate=robustFrameSearch(gray,comps);
 frames.push({mode,perturb,baseline:{status:baseline.status,reason:baseline.reason},candidate});
}
const counts=countCases();
const report={scope:'synthetic mechanism tests; no full recognition or deployment claim',ringResults,frames,counts};
writeFileSync(process.argv[2]??'r1-r4-probe.json',JSON.stringify(report,null,2));
console.log('R1_R2 '+JSON.stringify(ringResults.map(({config,rows,unaffectedChanged})=>({name:config.name,baseline:rows.map(r=>r.baseline),joint:rows.map(r=>r.jointError??r.joint.status),oracle:rows.map(r=>r.oracleError??r.oracle.status),unaffectedChanged}))));
console.log('R3 '+JSON.stringify(frames.map(f=>({mode:f.mode,perturb:f.perturb,baseline:f.baseline,candidate:f.candidate.status}))));
console.log('R4 '+JSON.stringify(counts.map(c=>({name:c.name,top:c.result.alternatives[0],excluded:c.result.excluded}))));
assert(frames.filter(f=>f.mode!=='clean').every(f=>f.candidate.status!=='review-only'),'Negative frame incorrectly proposed');
assert(ringResults.find(r=>r.config.name==='missing-ring').rows.every(r=>r.joint.status!=='review'),'Missing ring must abstain');
assert(counts.every(c=>c.result.alternatives.every(a=>!a.ids.includes('fake')&&!a.ids.includes('wrong-symbol'))),'Count prior overrode hard evidence');
