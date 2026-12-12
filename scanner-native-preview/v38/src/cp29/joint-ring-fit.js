// Research-only estimator extracted from controlled mechanism experiment.
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const directions=Array.from({length:36},(_,i)=>[Math.cos(2*Math.PI*i/36),Math.sin(2*Math.PI*i/36)]);
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
export function fitJoint(sample,seed,peers,bounds,glyph=null){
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
