// Diagnostic-only comparison of common translation, axis scaling and affine.
import {fitGridAffine,applyAffine} from './scanner-grid-fit.js';
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
export function keyPoseSummary(pairs){
 if(pairs.length<9||new Set(pairs.map(p=>p.row)).size<3)return {sites:pairs.length,status:'insufficient-evidence'};
 const hold=new Set([...new Set(pairs.map(p=>p.row))].filter((_,i)=>i%3===1));
 const train=pairs.filter(p=>!hold.has(p.row)),test=pairs.filter(p=>hold.has(p.row));
 const dx=avg(train.map(p=>p.to.x-p.from.x)),dy=avg(train.map(p=>p.to.y-p.from.y));
 const axis=k=>{const a=avg(train.map(p=>p.from[k])),b=avg(train.map(p=>p.to[k])),v=train.reduce((s,p)=>s+(p.from[k]-a)**2,0);if(v<1e-9)return null;const scale=train.reduce((s,p)=>s+(p.from[k]-a)*(p.to[k]-b),0)/v;return [scale,b-scale*a];};
 const x=axis('x'),y=axis('y');
 const measure=m=>{if(!m)return null;const errors=test.map(p=>{const q=applyAffine(m,p.from);return Math.hypot(q.x-p.to.x,q.y-p.to.y);});return {rms:Math.sqrt(avg(errors.map(v=>v*v))),max:Math.max(...errors),supported:errors.filter(v=>v<=1.5).length};};
 const affine=fitGridAffine(pairs.slice(0,256),{tolerance:1.5});
 return {status:'compared',sites:pairs.length,heldSites:test.length,translation:measure([1,0,dx,0,1,dy]),axisScale:x&&y?measure([x[0],0,x[1],0,y[0],y[1]]):null,affineStatus:affine.status,affineHeldRms:affine.heldOut?.rms,affineSupported:affine.heldOut?.supported,affineHeldSites:affine.heldOut?.total};
}
export function keyMcEvidence(profile,rows,rings,glyphCount,structured){
 const expected=profile.components.filter(b=>b.kind==='mc').flatMap(b=>b.items);
 const matches=expected.map(i=>({i,rows:rows.filter(r=>r.number===Number(i.id.slice(2)))}));
 const pairs=[];
 for(const {i,rows:r} of matches){if(r.length!==1||r[0].points.length!==i.choices.length)continue;for(const [j,p] of r[0].points.entries())if(p.observed)pairs.push({row:i.id,from:i.choices[j],to:p});}
 return {expected:expected.length,outlines:rings.length,glyphs:glyphCount,proposals:structured.length,numbered:rows.length,complete:rows.filter(r=>r.points.every(p=>p.observed)).length,matched:matches.filter(m=>m.rows.length===1).length,missing:matches.filter(m=>!m.rows.length).length,duplicates:matches.filter(m=>m.rows.length>1).length,extra:rows.filter(r=>!expected.some(i=>Number(i.id.slice(2))===r.number)).length,choiceMismatch:matches.filter(m=>m.rows.length===1&&m.rows[0].points.length!==m.i.choices.length).length,pose:keyPoseSummary(pairs)};
}
