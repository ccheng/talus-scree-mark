// Research only. The enrolled reference and registered page supply an initial
// pose. Refine it from distributed printed edges, never from response values.
import {toGrayImage} from './omr-image.js';
import {fitV47Transfer,qualifyV46Envelope} from './scanner-student-v28.js';
import {boundedAperture,integrateApertures} from './scanner-aperture-shadow-v20.js';
import {attachV24Variance} from './scanner-variance-v24.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const group=s=>JSON.stringify([s.itemId,s.slot]);
const directions=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);

// Locate the outer dark-to-paper transition along opposed rays. The inner
// disk is excluded. Only controls use this detector, never a missing target.
function edgeCenter(gray,p,r){
  const {values,width,height}=gray;
  if(p.x<2*r||p.y<2*r||p.x>=width-2*r||p.y>=height-2*r)return null;
  const radii=directions.map(([dx,dy])=>{
    let sum=0,weight=0,prev;
    for(let i=0;i<=12;i++){
      const t=r*(.70+i*.06),x=p.x+t*dx,y=p.y+t*dy;
      const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,k=b*width+a;
      const value=(1-v)*((1-u)*values[k]+u*values[k+1])+v*((1-u)*values[k+width]+u*values[k+width+1]);
      if(i&&value>prev){weight+=value-prev;sum+=(value-prev)*(t-.03*r);}
      prev=value;
    }
    return weight>=35?sum/weight:null;
  });
  let xx=0,xy=0,yy=0,bx=0,by=0,n=0;
  for(let i=0;i<8;i++){
    if(radii[i]==null||radii[i+8]==null)continue;
    const [x,y]=directions[i],d=(radii[i]-radii[i+8])/2;
    xx+=x*x;xy+=x*y;yy+=y*y;bx+=x*d;by+=y*d;n++;
  }
  const det=xx*yy-xy*xy;
  if(n<5||det<2)return null;
  return {x:p.x+(yy*bx-xy*by)/det,y:p.y+(xx*by-xy*bx)/det};
}

export function projectV48(image,observation,geometry,page){
  const trace={pages:1,heldPlanned:0,edgeUnavailable:0,targets:0},fail=k=>({trace:{...trace,[k]:1},rows:[],envelopes:[]});
  if(observation.status!=='read')return fail('registrationRejected');
  const gray=toGrayImage(image),sites=[],seen=new Set(),train=[],held=[];
  for(const item of observation.items){
    if(!['mc','nr'].includes(item.kind))continue;
    for(const [j,g] of (item.kind==='mc'?[item]:item.slots).entries()){
      for(const [i,c] of g.choices.entries()){
        const key=JSON.stringify([item.id,j,c.symbol]),ref=geometry.byKey.get(key);
        if(!ref||seen.has(key)||ref.kind!==item.kind)return fail('identityRejected');
        seen.add(key);
        const p=c.evidence?.source,r=c.evidence?.sourceRadius;
        if(![ref.x,ref.y,ref.nominalRadius,ref.cap,ref.ratio].every(Number.isFinite)||
           ref.nominalRadius<2.5||ref.ratio<=0||ref.cap<=0)return fail('referenceRejected');
        const missing=item.kind==='nr'&&c.evidence?.choiceObservable!==true;
        const s={key,itemId:item.id,kind:item.kind,slot:j,symbol:c.symbol,page,ref,missing};
        sites.push(s);
        if(missing){trace.targets++;continue;}
        const withheld=item.kind==='nr'?(i===0||i===g.choices.length-1||i===4):i===1;
        if(withheld)trace.heldPlanned++;
        if(![p?.x,p?.y,r].every(Number.isFinite)||r<2.5){trace.edgeUnavailable++;continue;}
        const to=edgeCenter(gray,p,r);
        if(!to){trace.edgeUnavailable++;continue;}
        const control={from:ref,to,s,r};
        // Fixed partition by position, independent of pixel scores.
        if(withheld)held.push(control);
        else train.push(control);
      }
    }
  }
  if(seen.size!==geometry.byKey.size)return fail('identityRejected');
  trace.sites=sites.length;trace.anchors=train.length;trace.held=held.length;
  const seed=fitV47Transfer(train);
  if(!seed)return fail('fitRejected');
  const anchors=train.filter(a=>distance(seed(a.from),a.to)<=.18*a.r);
  const f=fitV47Transfer(anchors);
  trace.inliers=anchors.length;
  if(!f||anchors.length<12||anchors.length<.75*train.length||
     anchors.filter(a=>a.s.kind==='mc').length<4||anchors.filter(a=>a.s.kind==='nr').length<8)return fail('supportRejected');
  const passed=held.filter(a=>distance(f(a.from),a.to)<=.12*a.r);
  // Evaluate local translation residuals against the SAME held controls.
  // No held coordinate is used to fit the shadow challenger.
  const counts={mcHeld:0,mcFailed:0,nrHeld:0,nrFailed:0,nearMiss:0,largeMiss:0,
    localPassed:0,localGained:0,localLost:0,localSupported:0};
  for(const a of held){
    const kind=a.s.kind,pt=f(a.from),err=distance(pt,a.to)/a.r;
    counts[kind+'Held']++;
    if(err>.12){counts[kind+'Failed']++;counts[err<=.18?'nearMiss':'largeMiss']++;}
    const nearby=anchors.filter(b=>b.s.kind===kind&&b.from.block===a.from.block)
      .sort((u,v)=>distance(u.from,a.from)-distance(v.from,a.from)).slice(0,10);
    let estimate=pt;
    if(nearby.length>=6){
      counts.localSupported++;
      const adjust=k=>{
        const values=nearby.map(b=>b.to[k]-f(b.from)[k]).sort((x,y)=>x-y);
        return (values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
      };
      estimate={x:pt.x+adjust('x'),y:pt.y+adjust('y')};
    }
    const ok=distance(estimate,a.to)<=.12*a.r;
    counts.localPassed+=Number(ok);counts.localGained+=Number(ok&&err>.12);counts.localLost+=Number(!ok&&err<=.12);
  }
  Object.assign(trace,counts);
  const nr=passed.filter(a=>a.s.kind==='nr');
  trace.passed=passed.length;trace.failed=held.length-passed.length;
  const groups=new Set(nr.map(a=>group(a.s)));
  const qualified=held.length>=.5*trace.heldPlanned&&passed.length>=.9*held.length&&nr.length>=6&&passed.length-nr.length>=3&&
    new Set(nr.map(a=>a.s.itemId)).size>=2&&new Set(nr.map(a=>a.s.slot)).size>=3;
  trace.qualifiedPages=Number(qualified);
  // Acquire even if the holdout fails, but never release such measurements
  // to a reader. No retained coordinates, crops or answer-derived fit inputs.
  for(const s of sites){
    const p=f(s.ref),r=distance(p,f({...s.ref,x:s.ref.x+s.ref.nominalRadius}));
    if(![p.x,p.y,r].every(Number.isFinite)||r<2.5)return fail('projectionRejected');
    Object.assign(s,p,{radius:r*s.ref.ratio,nominal:r});
  }
  const rows=[],envelopes=[];
  function measure(s,x,y,grid=sites){
    const q={...s,x,y},cap=boundedAperture(q,grid),used=s.ref.cap;
    if(!Number.isFinite(cap)||cap+1e-8<used-.035){trace.capRejected++;return null;}
    if(grid.some(n=>n.key!==s.key&&distance(q,n)<Math.max(2*used*q.radius,used*q.radius+1.08*n.radius))||
       sites.some(n=>n.key!==s.key&&distance(q,n)<used*q.radius+1.08*n.radius)){
      trace.overlapRejected++;return null;
    }
    const measure=integrateApertures(gray,q,grid,used);
    if(!measure){trace.integrationRejected++;return null;}
    const {key,itemId,kind,slot,symbol,page}=s;
    return {key,itemId,kind,slot,symbol,page,low:null,ocrMatch:false,measure};
  }
  trace.capRejected=trace.overlapRejected=trace.integrationRejected=0;
  trace.measured=trace.targetMeasured=trace.groupRejected=trace.envelopeRejected=0;
  for(const s of sites){
    const row=measure(s,s.x,s.y);
    if(row)trace.measured++;
    if(s.kind!=='nr')continue;
    if(!s.missing){if(qualified&&row)rows.push(row);continue;}
    if(row)trace.targetMeasured++;
    if(!groups.has(group(s))){trace.groupRejected++;continue;}
    const samples=[];
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      // Perturb the fitted page translation, preserving grid spacing.
      // Also veto any sample entering a neighbour's original printed disk.
      const dx=i*.06*s.nominal,dy=j*.06*s.nominal;
      const grid=sites.map(n=>({...n,x:n.x+dx,y:n.y+dy}));
      const m=measure(s,s.x+dx,s.y+dy,grid);
      if(m)samples.push(m);
    }
    if(samples.length!==25)trace.envelopeRejected++;
    else if(qualified)envelopes.push({samples});
  }
  return {trace,rows,envelopes};
}

export function attachV48(observation,projection,bank,geometry){
  const rows=[...projection.rows];
  let accepted=0;const recovered=new Map(),proofs=new Map();
  for(const e of projection.envelopes){
    const v=qualifyV46Envelope(e.samples,bank,geometry);
    if(v){
      rows.push(v.measurement);accepted++;
      const m=v.measurement;
      if(projection.trace?.qualifiedPages===1&&e.samples.every(s=>s.key===JSON.stringify([m.itemId,m.slot,m.symbol])&&s.page===m.page)){
        recovered.set(m.itemId,{page:m.page,slot:m.slot,symbol:m.symbol,state:v.state,count:e.samples.length});
      }
    }
  }
  const result=attachV24Variance(observation,rows,bank,geometry).observation;
  const items=observation.items.map((item,i)=>{
    if(item.kind!=='nr')return item;
    const complete=item.slots.every((g,j)=>g.choices.every(c=>rows.some(s=>s.itemId===item.id&&s.slot===j&&s.symbol===c.symbol)));
    const reading=complete?result.items[i].nrStudentAudit.v24GeometryAdaptive18:{status:'unreadable',review:true,rawText:null};
    if(complete&&recovered.has(item.id)){
      const audit=result.items[i].bubbleAudit.findLast(e=>e.engine==='v24-geometry-adaptive-.18');
      proofs.set(item.id,{...recovered.get(item.id),audit});
    }
    return {...item,nrStudentAudit:{...item.nrStudentAudit,v48Projected:reading}};
  });
  return {items,proofs,trace:{envelopes:projection.envelopes.length,accepted}};
}
