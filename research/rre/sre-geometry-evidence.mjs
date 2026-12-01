// RRE-23b: pinned SRE geometry source adapter, not a substitute geometry algorithm.
function geometrySlice(src){
 const from=src.indexOf("const outlineDirections ="),to=src.indexOf("function inspectPose(",from);
 if(from<0||to<0)throw Error("SRE geometry source changed");
 return "const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);\n"+src.slice(from,to);
}
function instrumentGeometry(src){
 let s=geometrySlice(src);
 const replace=(a,b)=>{if(s.split(a).length!==2)throw Error("SRE source contract mismatch "+a);s=s.replace(a,b)};
 replace("function outlineSupport(gray, transform, { x, y, radius }) {\n  let sectors = 0;","function sectorEvidence(gray, transform, { x, y, radius }) {\n  const contrasts = [];\n  let sectors = 0;");
 replace("if (sample(1.55) - Math.min(sample(.88), sample(1.02), sample(1.16)) >= 26) sectors++;","const contrast=sample(1.55) - Math.min(sample(.88), sample(1.02), sample(1.16));\n    contrasts.push(Number.isFinite(contrast)?contrast:null);\n    if (contrast >= 26) sectors++;");
 replace("  return sectors;\n}","  return {sectors,contrasts};\n}\nfunction outlineSupport(...args){return sectorEvidence(...args).sectors;}");
 replace("function extraRows(gray, transform, band, bounds, expectedChoices, neighbors, page) {","function extraRows(gray, transform, band, bounds, expectedChoices, neighbors, page, trace) {");
 replace("return proposals.filter(({ row, offsets, extension }) => offsets.some((delta) => {","return proposals.filter(({ row, offsets, extension }) => offsets.map((delta) => {");
 replace("const matching = eligible.filter((choice) => outlineSupport(gray, transform, choice) >= (extension ? 10 : 8)).length;\n    return matching >= Math.max(2, Math.ceil(row.choices.length * .70));\n  })).length;","const counts=eligible.map(choice=>outlineSupport(gray,transform,choice));\n    const matching = counts.filter(v=>v >= (extension ? 10 : 8)).length;\n    const required=Math.max(2,Math.ceil(row.choices.length*.70));\n    if(trace)trace.push({delta,extension:Boolean(extension),eligible:eligible.length,expected:row.choices.length,counts,matching,required});\n    return matching >= required;\n  }).some(Boolean)).length;");
 replace("function blockGeometry(gray, profile, block, transform, detailed=false) {","function blockGeometry(gray, profile, block, transform, detailed=false) {\n  const alternatives=[];");
 replace("excess = extraRows(gray, transform, band, block.bounds, choices, neighbors, profile.page);","excess = extraRows(gray, transform, band, block.bounds, choices, neighbors, profile.page, alternatives);");
 replace("excess += extraRows(gray, transform, band, bounds, choices, [...neighbors, ...siblingBounds], profile.page);","excess += extraRows(gray, transform, band, bounds, choices, [...neighbors, ...siblingBounds], profile.page, alternatives);");
 replace("const relocatedChoices = basic ? choices.filter","const allCenters=basic?centers:new Map(choices.map(choice=>[choice,outlineCenter(gray,transform,choice)]));\n  const allDifferences=basic?differences:spacingDifferences(spacingGroups,allCenters);\n  const relocatedChoices = basic ? choices.filter");
 replace("id: block.id, checked: choices.length, supported, missingRows, missingSlots, missingColumns, extraRows: excess,","research:{basic,alternatives,sites:choices.map(c=>({x:c.x,y:c.y,symbol:c.symbol,...sectorEvidence(gray,transform,c),center:allCenters.get(c)??null})),spacing:allDifferences.map(d=>({a:d.a.symbol,b:d.b.symbol,difference:d.difference})),centersObserved:[...allCenters.values()].filter(Boolean).length},\n    id: block.id, checked: choices.length, supported, missingRows, missingSlots, missingColumns, extraRows: excess,");
 return s;
}
function geometryFixture(seed,family,condition){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),clamp=x=>Math.max(0,Math.min(255,x));
 const width=350,height=420,r=6+(family%2),pitch=19+family%3,components=[],actual=[];
 const make=(id,kind,items)=>{const cs=items.flatMap(i=>i.kind==="mc"?i.choices:i.slots.flatMap(s=>s.choices)),xs=cs.map(c=>c.x),ys=cs.map(c=>c.y),bounds={x:Math.min(...xs)-r*2,y:Math.min(...ys)-r*2,width:Math.max(...xs)-Math.min(...xs)+4*r,height:Math.max(...ys)-Math.min(...ys)+4*r};components.push({id,kind,items:items.map(i=>({...i,bounds})),bounds});return cs;};
 const mc=Array.from({length:5},(_,j)=>({id:"M"+j,kind:"mc",choices:Array.from({length:family%2?5:4},(_,i)=>({x:56+i*pitch,y:48+j*pitch,radius:r,symbol:String(i)}))}));
 const nr=[{id:"N0",kind:"nr",slots:Array.from({length:4},(_,i)=>({id:"S"+i,choices:Array.from({length:10},(_,j)=>({x:180+i*pitch,y:155+j*pitch,radius:r,symbol:String(j)}))}))}];
 for(const [cs,block] of [[make("MC","mc",mc),"MC"],[make("NR","nr",nr),"NR"]])for(const c of cs){const moved=condition==="displaced"&&block==="NR"&&c.symbol==="4",x=c.x,y=c.y+(moved?pitch*.5:0),missing=condition==="occlusion"&&block==="NR"&&c.symbol==="6";actual.push({...c,x,y,missing,marked:!missing&&u()<.14})}
 if(condition==="extra")for(const c of mc[4].choices)actual.push({...c,y:c.y+pitch,marked:false});
 const dx=(u()-.5)*3,dy=(u()-.5)*3,contrast=condition==="weak"?.19:condition==="blur"?.65:.85,sigma=condition==="blur"?1.7:.9;
 const values=new Uint8Array(width*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){let ink=0;for(const c of actual){if(c.missing||Math.abs(x-c.x-dx)>r+5||Math.abs(y-c.y-dy)>r+5)continue;const d=Math.hypot(x-c.x-dx,y-c.y-dy);ink=Math.max(ink,contrast*Math.exp(-((d-r)**2)/(2*sigma*sigma)),c.marked?.65*Math.exp(-((d/(r*.74))**6)):0)}values[y*width+x]=Math.round(clamp(235*(1-ink)+g()*2.5));}
 const profile={page:{width,height},components},matrix=[1,0,dx,0,1,dy,0,0,1];return {image:{width,height,values},profile,matrix,valid:!["displaced","extra"].includes(condition)};
}
function benchmarkGeometry(base,shadow){
 const out={};for(const cond of ["ordinary","weak","blur","occlusion","displaced","extra"]){const m={sheets:6,blocks:12,legacyVerified:0,failedBlocks:0,failedWithCenters:0,failedSpacingObservations:0,sectorObservations:0,alternativeProbes:0,meanContrast:0,maxAlternativeSupport:0,legacyParityFailures:0};let contrastCount=0;for(let i=0;i<6;i++){const f=geometryFixture(31591+i*7919,i,cond);for(const block of f.profile.components){const a=base.blockGeometry(f.image,f.profile,block,f.matrix,true),b=shadow.blockGeometry(f.image,f.profile,block,f.matrix,true),{research,...legacy}=b;if(JSON.stringify(a)!==JSON.stringify(legacy))throw Error("legacy geometry parity failed");m.legacyVerified+=Number(a.verified);m.failedBlocks+=Number(!a.verified);m.failedWithCenters+=Number(!a.verified&&research.centersObserved>0);if(!a.verified)m.failedSpacingObservations+=research.spacing.length;m.alternativeProbes+=research.alternatives.length;for(const t of research.alternatives)m.maxAlternativeSupport=Math.max(m.maxAlternativeSupport,t.matching/Math.max(1,t.expected));for(const t of research.sites){m.sectorObservations+=t.contrasts.filter(x=>x!==null).length;for(const c of t.contrasts)if(c!==null){m.meanContrast+=c;contrastCount++}}}}m.meanContrast=+(m.meanContrast/contrastCount).toFixed(3);out[cond]=m}return out;
}
export {geometrySlice,instrumentGeometry,geometryFixture,benchmarkGeometry};
