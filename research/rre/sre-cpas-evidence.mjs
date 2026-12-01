// RRE-23c/e/g: shared actual SRE continuous and CPAS spatial feature extraction on structured synthetic classroom forms.
function markCorpus(fixture,seed,family,condition){
 const f=fixture(seed,family,"ordinary"),image=f.blank,values=new Uint8ClampedArray(image.pixels),w=image.width,h=image.height;let state=seed>>>0;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296},normal=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),truth=[];
 const groups=f.rawProfile.components.flatMap(b=>b.items.flatMap(i=>i.kind==="mc"?[{id:i.id,nr:false,choices:i.choices}]:i.slots.map(s=>({id:s.id,nr:true,choices:s.choices}))));
 const modes=["normal","normal","normal","blank","weak","ghost","multiple","normal","normal","normal","weak","normal","blank","normal"];
 for(const [j,group] of groups.entries()){
 const n=group.choices.length,mode=modes[(j+family*3)%modes.length],first=Math.floor(u()*n),second=(first+1+Math.floor(u()*(n-1)))%n,selected=mode==="blank"||mode==="ghost"?[]:mode==="multiple"?[first,second]:[first];
 truth.push({id:group.id,mode,selected});const draw=mode==="ghost"?[first]:selected;
 for(const k of draw){const c=group.choices[k],amp=mode==="weak"?.11+.12*u():mode==="ghost"?.035+.08*u():.45+.40*u(),rx=c.radius*(.55+.23*u()),ry=c.radius*(.55+.23*u()),dx=(u()-.5)*c.radius*.28,dy=(u()-.5)*c.radius*.28;
 for(let y=Math.floor(c.y-c.radius-1);y<=Math.ceil(c.y+c.radius+1);y++)for(let x=Math.floor(c.x-c.radius-1);x<=Math.ceil(c.x+c.radius+1);x++){const d=Math.hypot((x-c.x-dx)/rx,(y-c.y-dy)/ry),ink=amp*Math.exp(-(d**4))*(.7+.3*u()),idx=(y*w+x)*4;for(let i=0;i<3;i++)values[idx+i]=Math.round(values[idx+i]*(1-ink));}}
 }
 const shifted=new Uint8ClampedArray(values.length),dx=condition==="shift"?2.0:condition==="combined"?-1.7:0,dy=condition==="shift"?-1.6:condition==="combined"?1.4:0,scale=condition==="combined"?.40:condition==="lowContrast"?.22:1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sx=x-dx,sy=y-dy,ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,get=(a,b)=>a>=0&&a<w&&b>=0&&b<h?values[(b*w+a)*4]:245;const v=(1-fy)*((1-fx)*get(ix,iy)+fx*get(ix+1,iy))+fy*((1-fx)*get(ix,iy+1)+fx*get(ix+1,iy+1));const shade=condition==="shadow"?(.66+.34*x/w):1,p=Math.max(0,Math.min(255,Math.round((245-(245-v)*scale)*shade+normal()*(condition==="combined"?5:2))));const k=(y*w+x)*4;shifted[k]=shifted[k+1]=shifted[k+2]=p;shifted[k+3]=255}
 return {blank:f.blank,photo:{width:w,height:h,pixels:shifted},profile:f.rawProfile,groups,truth,family,condition,seed};
}
function collectMarkEvidence(fixture,spatial,base,soft,gray,seed,family,condition){
 const f=fixture(seed,family,condition),eye=[1,0,0,0,1,0,0,0,1],ref=gray.toGrayImage(f.blank),photo=gray.toGrayImage(f.photo),components=base.measureNumericalBlankInk(ref,eye,f.profile.components),choices=new Map(components.flatMap(b=>b.items.flatMap(i=>i.kind==="mc"?[[i.id,i.choices]]:i.slots.map(s=>[s.id,s.choices]))));
 const rows=f.groups.map((g,j)=>{const cs=choices.get(g.id),pitch=Math.min(...cs.flatMap((a,i)=>cs.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))))/cs[0].radius,strip=spatial.backgroundStrip(pitch),features=cs.map(c=>{const q=soft.observeBubble(photo,eye,c),a=q.research;const p=spatial.samplePatch(photo,eye,c,g.nr),r=spatial.samplePatch(ref,eye,c,g.nr),m=p&&spatial.completionFeatures(p,r,strip,g.nr);return {s:[Number(Boolean(a)),a?.signed??0,a?.rawScore??0,c.blankInk??0,(q.quality.contrast??0)/255,q.quality.outlineSupport??0,(q.quality.background??0)/255],p:m?Array.from(m):null}});
 const truth=f.truth[j],o=base.readBubbleRegions(photo,eye,[{id:g.id,kind:"mc",choices:cs}])[0];return {family,condition,id:g.id,nr:g.nr,mode:truth.mode,selected:truth.selected,legacy:o.review?-1:o.status==="blank"?0:cs.findIndex(c=>c.symbol===o.symbol)+1,features};});
 return rows;
}
export {markCorpus,collectMarkEvidence};
