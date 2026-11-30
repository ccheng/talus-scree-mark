import test from 'node:test';
import assert from 'node:assert/strict';
import {deformableAffineFit,deformableBlockFits,deformableMcFits} from '../app/src/completed-structure.js';
const nr=(id,x,y)=>({id,kind:'nr',bounds:{x:x-5,y:y-5,width:50,height:100},items:[{id,kind:'nr',slots:Array.from({length:4},(_,c)=>({choices:Array.from({length:10},(_,r)=>({x:x+c*12,y:y+r*10,radius:3,symbol:String(r)}))}))}]});
const profile={components:[nr('n1',60,50),nr('n2',140,50),nr('n3',220,50),nr('n4',300,50)]};
const points=profile.components.flatMap(b=>b.items.flatMap(i=>i.slots.flatMap(s=>s.choices)));
test('DTR bounded coherent affine model improves reserved evidence',()=>{
 const observations=points.map(q=>({...q,x:q.x+1+.006*(q.y-90),y:q.y-1+.008*(q.x-180)}));
 const fit=deformableAffineFit(profile,observations);
 assert.ok(fit);assert.ok(fit.witnesses.after<.01);assert.ok(fit.witnesses.stable>=12);
});
test('DTR rejects missing evidence and full-lattice displacement',()=>{
 assert.equal(deformableAffineFit(profile,[]),null);
 const observations=points.map(q=>({...q,x:q.x,y:q.y+10}));
 assert.equal(deformableAffineFit(profile,observations),null);
});
test('DTR regional affine handles scale and shear with independent witnesses',()=>{
 const observations=points.map(q=>q.x<110?{...q,x:q.x+1+.02*(q.y-90),y:q.y-.02*(q.y-90)-.8}:q);
 const fits=deformableBlockFits(profile,observations,['n1']);
 assert.equal(fits.length,1);assert.ok(fits[0].witnesses.after<.01);
});

test('DTR jointly fits MC column and predicts a row with no visible correspondences',()=>{
 const blocks=Array.from({length:9},(_,r)=>({id:'m'+r,kind:'mc',bounds:{x:55,y:50+18*r,width:54,height:8},items:[{id:'MC'+(r+1),kind:'mc',choices:Array.from({length:4},(_,c)=>({x:60+c*14,y:54+18*r,radius:3.5,symbol:'ABCD'[c]}))}]}));
 const p={components:blocks},observed=blocks.slice(1).flatMap(b=>b.items[0].choices.map(q=>({...q,x:q.x+1-.014*(q.y-80),y:q.y-1-.018*(q.y-80)})));
 const fits=deformableMcFits(p,observed,['m0','m2']);
 assert.equal(fits.length,9);const fit=fits.find(f=>f.id==='m0');assert.ok(fit);assert.ok(fit.witnesses.after<.01);
 // Geometry is a proposal: final raster gates still reject an actually missing row.
});
