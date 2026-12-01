// RRE-23c/h: validated mixed classroom fixture with exact four-slot Alberta NR decimals and original SRE enrollment/reading.
function classroomFixture(seed,family,condition){
 let state=seed>>>0;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296},gauss=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const width=600,height=710,r=7+(family%2)*.5,pitch=23+family%3,components=[],marks=new Map(),truth={};
 const glyph=["111101101101111","010110010010111","111001111100111","111001111001111","101101111001001","111100111001111","111100111101111","111001010010010","111101111101111","111101111001111"];
 const box=(cs,margin=3)=>{const x=Math.min(...cs.map(c=>c.x-c.radius))-margin,y=Math.min(...cs.map(c=>c.y-c.radius))-margin;return{x,y,width:Math.max(...cs.map(c=>c.x+c.radius))+margin-x,height:Math.max(...cs.map(c=>c.y+c.radius))+margin-y}};
 const mc=Array.from({length:6},(_,j)=>{const id="M"+(j+1),choices=Array.from({length:family%2?5:4},(_,i)=>({x:90+i*31+(family%3)*4,y:85+j*27,radius:r,symbol:String.fromCharCode(65+i)})),symbol=j===5?null:choices[Math.floor(u()*choices.length)].symbol;truth[id]=symbol;marks.set(id,symbol);return{id,kind:"mc",bounds:box(choices),choices}});
 components.push({id:"MC",kind:"mc",bounds:box(mc.flatMap(i=>i.choices),4),items:mc});
 for(let n=0;n<2;n++){const id="N"+(n+1),x0=90+n*280+(family%3)*3,y0=330+(family%2)*9,answer=n===0?"12.3":"4.56";truth[id]=answer;const slots=Array.from({length:4},(_,col)=>{const sid=id+"S"+col,choices=Array.from({length:10},(_,j)=>({x:x0+col*pitch,y:y0+j*pitch,radius:r,symbol:String(j)}));if(col===1||col===2)choices.unshift({x:x0+col*pitch,y:y0-pitch,radius:r,symbol:"."});marks.set(sid,answer[col]);return{id:sid,choices}});const bounds=box(slots.flatMap(s=>s.choices),4);components.push({id:"B"+id,kind:"nr",bounds,items:[{id,kind:"nr",slots,bounds:{...bounds}}]});}
 const page={width,height,units:"pt",origin:"top-left",orientation:"portrait"};
 const all=components.flatMap(b=>b.items.flatMap(i=>i.kind==="mc"?i.choices.map(c=>({...c,group:i.id,block:b.id,kind:i.kind})):i.slots.flatMap(s=>s.choices.map(c=>({...c,group:s.id,block:b.id,kind:i.kind})))));
 const headerShapes=Array.from({length:32},(_,i)=>({x:48+(i%8)*59+(family%3)*2,y:31+Math.floor(i/8)*11,w:4+Math.floor(u()*10),h:2+Math.floor(u()*4)}));
 function render(filled){
  const a=new Float32Array(width*height).fill(245);const low=filled&&condition==="lowContrast",blur=filled&&condition==="blur",strength=low?.20:.86,sigma=blur?1.6:.85;
  function dark(x,y,v){if(x>=0&&y>=0&&x<width&&y<height)a[y*width+x]=Math.min(a[y*width+x],245*(1-v));}
  for(const [i,h] of headerShapes.entries())for(let y=h.y;y<h.y+h.h;y++)for(let x=h.x;x<h.x+h.w;x++)dark(x,y,low?.22:.85);
  // Printed asymmetric fiducial-like rules and labels (not used as explicit markers).
  for(const b of components){const y0=Math.round(b.bounds.y-15),x0=Math.round(b.bounds.x);for(let x=x0;x<x0+Math.min(86,b.bounds.width);x++)for(let y=y0;y<y0+2;y++)dark(x,y,low?.22:.85);for(let y=y0-8;y<y0+2;y++)for(let x=x0;x<x0+3;x++)dark(x,y,low?.22:.85);}
  for(const c of all){
   const target=c.block==="BN2"&&c.symbol==="4",missing=filled&&condition==="occludedRow"&&target,shift=filled&&condition==="displacedRow"&&target?pitch*.5:0;if(missing)continue;
   const cx=c.x,cy=c.y+shift,selected=filled&&marks.get(c.group)===c.symbol,markStrength=filled&&condition==="weakMark"?.16:.78;
   const symbol=filled&&condition==="changedDigits"&&c.block==="BN2"&&/^[0-9]$/.test(c.symbol)?String((Number(c.symbol)+1)%10):c.symbol;
   for(let y=Math.floor(cy-r-5);y<=Math.ceil(cy+r+5);y++)for(let x=Math.floor(cx-r-5);x<=Math.ceil(cx+r+5);x++){
    const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy);let ink=strength*Math.exp(-((d-r)**2)/(2*sigma*sigma));
    if(c.kind==="nr"){const ix=Math.floor(dx/1.7+1.5),iy=Math.floor(dy/1.7+2.5);if(symbol==="."?d<1.35:ix>=0&&ix<3&&iy>=0&&iy<5&&glyph[Number(symbol)]?.[iy*3+ix]==="1")ink=Math.max(ink,low?.20:.79)}
    if(selected)ink=Math.max(ink,markStrength*Math.exp(-((d/(r*.77))**6)));dark(x,y,ink);
   }
  }
  const values=new Uint8Array(a.length);for(let i=0;i<a.length;i++){const x=i%width,y=Math.floor(i/width),shadow=filled&&condition==="shadow"?(.70+.30*x/width):1;values[i]=Math.max(0,Math.min(255,Math.round(a[i]*shadow+(filled?gauss()*2:0))))}
  const pixels=new Uint8ClampedArray(values.length*4);for(let i=0;i<values.length;i++){pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=values[i];pixels[4*i+3]=255}return{width,height,pixels};
 }
 return {blank:render(false),photo:render(true),rawProfile:{id:"SRE"+family,revision:1,name:"Synthetic classroom "+family,page,components},truth,identityValid:!["displacedRow","changedDigits"].includes(condition),condition,family,seed};
}
function classroomBenchmark(modules,trace,load,fixture,conditions,families){
 const base=load(modules),shadow=load(modules,{instrument:trace}),b=base.load("markerless-registration.js"),s=shadow.load("markerless-registration.js"),author=base.load("profile-authoring.js"),marks=base.load("marks.js"),semantic=base.load("semantic-registration.js"),landmark=base.load("printed-landmarks.js"),omr=base.load("profile-omr.js"),gray=base.load("omr-image.js"),eye=[1,0,0,0,1,0,0,0,1];
 const out=[];for(const family of families)for(const condition of conditions){
 const f=fixture(54131+family*7919,family,condition),bg=gray.toGrayImage(f.blank),pg=gray.toGrayImage(f.photo),components=marks.measureNumericalBlankInk(bg,eye,f.rawProfile.components),profile=author.createMarkerlessProfile({...f.rawProfile,components,printedLandmarks:landmark.enrollPrintedLandmarks(bg,eye,f.rawProfile.page,components),semanticReferences:semantic.enrollSemanticReferences(bg,eye,components)}),opts={batch:{profileId:profile.id,revision:profile.revision},corners:[{x:0,y:0},{x:f.photo.width-1,y:0},{x:f.photo.width-1,y:f.photo.height-1},{x:0,y:f.photo.height-1}]};
 const original=b.registerMarkerless(f.photo,profile,opts),traced=s.traceRegistration(f.photo,profile,opts);if(JSON.stringify(original)!==JSON.stringify(traced.result))throw Error("Registration trace changed outcome");
 const result=omr.readProfileSheet({...f.photo,id:"synthetic"},profile,opts),oracle=profile.components.flatMap(b=>marks.readBubbleRegions(pg,eye,b.items));
 const assess=items=>{const m={correct:0,wrong:0,review:0,notRead:0};for(const [id,target] of Object.entries(f.truth)){const q=items.find(i=>i.id===id);if(!q)m.notRead++;else if(q.review)m.review++;else if((q.rawText??null)===target)m.correct++;else m.wrong++;}return m};
 const providers={};for(const e of traced.events)providers[e.name]=(providers[e.name]??0)+1;
 out.push({family,condition,identityValid:f.identityValid,printedLandmarks:profile.printedLandmarks?.length??0,semanticSites:profile.semanticReferences?.reduce((n,q)=>n+q.sites.length,0)??0,blankInk:profile.components.flatMap(b=>b.kind==="nr"?b.items.flatMap(i=>i.slots.flatMap(s=>s.choices)):[]).filter(c=>c.blankInk!==undefined).length,registration:original.status,reasons:original.reasons,read:result.status,actual:assess(result.items),oracle:assess(oracle),providers,poseCount:providers.inspectPose??0});
 }return out;
}
export {classroomFixture,classroomBenchmark};
