import test from 'node:test';
import assert from 'node:assert/strict';
import {deformableAffineFit,deformableBlockFits} from '../app/src/completed-structure.js';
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
