// RRE-23f: experimental provider wiring, actual SRE geometry/landmarks and existing RRE native matching.
function pageEvidence(api,seed,family,condition){
 const f=api.render(seed,family,condition),w=f.reference.width,h=f.reference.height,eye=[1,0,0,0,1,0,0,0,1],gray={width:w,height:h,values:Uint8Array.from(f.photo.pixels,v=>Math.round(v*255))};
 // Existing bitmap renderer uses horizontal digit groups, not Alberta NR. Only MC geometry is used here.
 const components=[0,6].map((start,i)=>{const items=f.groups.slice(start,start+3).map(g=>({id:g.id,kind:"mc",choices:g.choices.map(c=>({x:c.x,y:c.y,radius:c.r,symbol:c.symbol}))})),cs=items.flatMap(q=>q.choices),xs=cs.map(c=>c.x),ys=cs.map(c=>c.y),r=Math.max(...cs.map(c=>c.radius));return {id:"B"+i,kind:"mc",items,bounds:{x:Math.min(...xs)-2*r,y:Math.min(...ys)-2*r,width:Math.max(...xs)-Math.min(...xs)+4*r,height:Math.max(...ys)-Math.min(...ys)+4*r}}});
 const profile={page:{width:w,height:h},components},providers=[{name:"corner-seed",m:eye.slice(0,6),status:"candidate"},{name:"native-pyramid",...api.nativeAlign(f.reference,f.photo,f.groups)},{name:"visual-word",...api.nativeWordAlign(f.reference,f.photo)}];
 // One reference-only site per header, actual original patch encoding and NCC surface. No photo-dependent enrollment.
 const witnesses=[];
 for(let block=0;block<4;block++){const y0=28+155*block;let best=null;for(let y=y0+5;y<y0+25;y+=8)for(let x=28;x<185;x+=18){let patch="",sum=0,sq=0;for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){const a=Math.min(15,Math.floor(api.sample(f.reference,x+i/2,y+j/2)*255/16));patch+=a.toString(16);sum+=a;sq+=a*a;}const variance=sq/625-(sum/625)**2;if(!best||variance>best.variance)best={x,y,patch,variance}}if(best&&best.variance>2.25){const q=api.shadowMatch(gray,eye,best);if(q?.continuous)witnesses.push({...best,q:q.continuous})}}
 const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,poseDist=(a,b)=>mean(components.flatMap(c=>c.items.flatMap(i=>i.choices.map(q=>Math.hypot((a[0]-b[0])*q.x+(a[1]-b[1])*q.y+a[2]-b[2],(a[3]-b[3])*q.x+(a[4]-b[4])*q.y+a[5]-b[5])/q.radius))));
 const candidates=providers.filter(p=>p.m).map(p=>{
 const matrix=[...p.m,0,0,1],g=components.map(c=>api.blockGeometry(gray,profile,c,matrix,true)),sites=g.flatMap(b=>b.research.sites),spacing=g.flatMap(b=>b.research.spacing),total=g.reduce((s,b)=>s+b.checked,0),ratios=g.map(b=>b.supported/b.checked),contrasts=sites.flatMap(s=>s.contrasts.filter(v=>v!==null));
 const a=[mean(ratios),Math.min(...ratios),mean(sites.map(q=>q.sectors/12)),mean(contrasts)/255,mean(g.map(b=>b.research.centersObserved/b.checked)),mean(spacing.map(q=>q.difference)),Number(spacing.length>0),g.reduce((s,b)=>s+b.missingRows+b.missingColumns+b.extraRows,0)/Math.max(1,total),Math.max(...g.flatMap(b=>b.research.alternatives.map(t=>t.matching/Math.max(1,t.expected))),0)];
 const providerFeatures=providers.slice(1).flatMap(q=>{const m=q.metrics;return q.m?[1,m.fitInliers/Math.max(1,m.fit),m.heldInliers/Math.max(1,m.held),m.medianHeld*q.factor/5,m.coverage[0],m.coverage[1],poseDist(p.m,q.m)]:[0,0,0,0,0,0,0]});
 const correlations=witnesses.map(t=>{const dx=(p.m[0]-1)*t.x+p.m[1]*t.y+p.m[2],dy=p.m[3]*t.x+(p.m[4]-1)*t.y+p.m[5],ix=Math.round(dx*2)+20,iy=Math.round(dy*2)+20;return ix>=0&&ix<41&&iy>=0&&iy<41?t.q.scores[iy*41+ix]:-1});
 const c=[witnesses.length/4,mean(correlations),correlations.length?Math.min(...correlations):0,mean(witnesses.map(t=>t.q.peak)),mean(witnesses.map(t=>t.q.peakMargin)),mean(witnesses.map((t,i)=>t.q.peak-correlations[i]))];
 return {name:p.name,m:p.m,geometry:a,correspondence:providerFeatures,landmarks:c,legacy:g.every(b=>b.verified)};
 });
 return {family,seed,condition,valid:f.valid,candidates};
}
export {pageEvidence};
