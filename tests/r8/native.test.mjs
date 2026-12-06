import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hogRing,classifyRing} from '../../app/src/r8/whole-ring.js';
import {affineScore,generateLattices,featurePool,selectPool,candidateConflict} from '../../app/src/r8/arbitration.js';
import {minimumAssignment,associate,mappingContract,lockedAlternatives} from '../../app/src/r8/association.js';
import {planR8Review,confirmR8Locks} from '../../app/src/r8/review.js';
import {planAssessmentExclusion} from '../../app/src/profile-authoring.js';
import {fitRing,ringEvidence} from '../../app/src/r8/ring.js';
import {nrLattice} from '../../app/src/r8/convention.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const group=read('../../app/assets/r8/group.json'),whole=read('../../app/assets/r8/whole-ring.json'),parity=read('./model-parity.json');
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const nr=(x=100,y=120)=>({kind:2,points:[0,1,2,3].flatMap(k=>Array.from({length:k===1||k===2?11:10},(_,j)=>[x+k*18,y+(j-((k===1||k===2)?1:0))*14,4])),symbols:[...'0123456789.0123456789.01234567890123456789'],slotCounts:[10,11,11,10],slotIds:['a','b','c','d']});
const mc=(x=100,y=500)=>({kind:1,points:[0,1,2,3].map(i=>[x+18*i,y,4]),symbols:[...'ABCD']});
const candidate=g=>({mapping:g,original:g,bounds:{x:95,y:101,width:65,height:150},automaticAcceptance:false,teacherSelectionRequired:true});
test('Frozen group affine values reproduce archived witnesses',()=>{for(const v of parity.group)assert(Math.abs(affineScore(v.x,group.affine[v.kind])-v.score)<1e-8);});
test('R5 native HOG and classifier compared with actual OpenCV calibration witnesses',()=>{
 let featureMax=0,scoreMax=0,marginMax=0;
 for(const r of parity.rings){
  const f=hogRing(Uint8Array.from(r.pixels)),z=classifyRing(Uint8Array.from(r.pixels),whole);
  featureMax=Math.max(featureMax,...f.map((v,i)=>Math.abs(v-r.features[i])));
  scoreMax=Math.max(scoreMax,...z.scores.map((v,i)=>Math.abs(v-r.scores[i])));
  marginMax=Math.max(marginMax,Math.abs(z.margin-r.margin));
  assert.equal(z.raw,r.label);
  assert.equal(z.label,r.margin>=whole.threshold?r.label:null);
 }
 console.log('R8_HOG_PARITY',JSON.stringify({featureMax,scoreMax,marginMax,samples:parity.rings.length}));
 assert(featureMax<.006&&scoreMax<.03&&marginMax<.03);
});
test('R8 one-to-one assignment, partial NR and competing options',()=>{
 assert.deepEqual(minimumAssignment([[9,1,8],[1,9,8]]),[[0,1],[1,0]]);
 const a=nr(),b={...a,points:a.points.filter((_,i)=>i!==10&&i!==21)};
 assert(mappingContract(a));assert.equal(associate(b,a,true).n,40);assert.equal(associate(b,a,false),null);
 const lock={x:90,y:100,width:80,height:170};
 assert.equal(lockedAlternatives([b],[b],[a],[lock])[0],a);
 assert.equal(lockedAlternatives([b],[b],[a,structuredClone(a)],[lock])[0],null);
});
test('R8 lattice generator, features and bounded selection',()=>{
 const a=nr(),b=mc(),tokens=[...a.points,...b.points].map(([x,y,radius])=>({x,y,radius,features:[0,0,0,1,.5,.5,1]}));
 const pool=featurePool({nativeGroups:[a,b],tokens,glyphObservations:[],raster:{pixels:new Uint8Array(612*792).fill(255),width:612,height:792,scale:1}});
 assert(pool.some(g=>g.kind===2&&g.points.length===42));assert(pool.every(g=>g.geom.length===77&&g.context.length===36));
 const model={affine:{1:{w:Array(113).fill(0),b:2},2:{w:Array(113).fill(0),b:2}},threshold:{1:0,2:0},scale:{1:1,2:1}};
 const result=selectPool(pool,model);assert(result.optimal);assert(!result.selected.some((a,i)=>result.selected.some((b,j)=>i!==j&&candidateConflict(a,b))));
 assert.equal(selectPool(pool,model,{budget:0}).optimal,false);
});
test('R8 radial recovery verifies physical rings and never invents absent sites',()=>{
 const sample=(x,y)=>Math.abs(Math.hypot(x-100,y-100)-4)<.4?20:245;
 assert(ringEvidence(sample,[100,100,4]).valid);
 assert(fitRing(sample,[100.2,100.1,4.3],[100,100,4],{missing:true}).point);
 assert.equal(fitRing(()=>245,[100,100,4],[100,100,4],{missing:true}).point,undefined);
 assert.equal(nrLattice(nr().points).expected.length,42);
});
test('Teacher selection is durable, bounded, and cannot swallow another mapping or warning',()=>{
 const bounds={x:90,y:100,width:80,height:170},block={id:'other',bounds:{x:100,y:110,width:10,height:10}},lock={bounds,reviewed:false,semanticBlocked:{sites:[{x:100,y:120,expected:'0'}]}};
 const empty=[];const next=planAssessmentExclusion({page,bounds,exclusions:empty});assert.deepEqual(next,[bounds]);assert.deepEqual(empty,[]);
 assert.throws(()=>planAssessmentExclusion({page,bounds,blocks:[block]}),/overlaps/);
 assert.throws(()=>planAssessmentExclusion({page,bounds,locks:[lock]}),/warning/);
 assert.deepEqual(planAssessmentExclusion({page,bounds,locks:[lock],targetLock:lock}),[bounds]);
 const a=candidate(nr()),plan=planR8Review({alternative:a,blocks:[],kept:new Set(),locks:[lock],exclusions:[],page,itemId:'NR1',newBlockId:'r8-review'});
 assert.equal(plan.next.length,1);assert.equal(plan.relevant.length,1);assert.throws(()=>confirmR8Locks([lock],plan,false),/Confirm/);
 assert.equal(lock.reviewed,false);assert.equal(confirmR8Locks([lock],plan,true)[0].reviewed,true);
 assert.throws(()=>planR8Review({alternative:a,blocks:plan.next,kept:new Set(['r8-review']),locks:[],exclusions:[],page,itemId:'NR1',newBlockId:'r8-review2'}),/protected/);
 assert.throws(()=>planR8Review({alternative:a,blocks:[],kept:new Set(),locks:[],exclusions:[bounds],page,itemId:'NR1',newBlockId:'r8-review'}),/exclusion/);
});

test('Conditioned model preserves frozen MC exactly and has no numerically degenerate learned NR weights',()=>{
 const stable=read('../../app/assets/r8/group-stable.json');
 assert.equal(stable.version,2);assert.deepEqual(stable.affine['1'],group.affine['1']);
 assert.equal(stable.threshold['1'],group.threshold['1']);assert.equal(stable.scale['1'],group.scale['1']);
 assert(stable.removedNRFeatures.includes(8)&&stable.removedNRFeatures.includes(12));
 assert(stable.removedNRFeatures.every(i=>stable.affine['2'].w[i]===0));
 assert(Math.max(...stable.affine['2'].w.map(Math.abs))<1e6);
 const f=Array(113).fill(0),g=f.slice();g[8]=2e-15;g[12]=3e-15;
 assert.equal(affineScore(f,stable.affine['2']),affineScore(g,stable.affine['2']));
 assert(Math.abs(affineScore(f,group.affine['2'])-affineScore(g,group.affine['2']))>.5);
});

test('Recover complete MC row inside existing multi-row block without deleting or relocating other rows',()=>{
 const row=(id,points)=>({id,kind:'mc',bounds:{x:Math.min(...points.map(p=>p[0]))-5,y:points[0][1]-5,width:Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))+10,height:10},choices:points.map(([x,y,radius],i)=>({symbol:'ABCDE'[i],x,y,radius,provenance:'observed'}))});
 const bounds=items=>{const x=Math.min(...items.map(i=>i.bounds.x)),y=Math.min(...items.map(i=>i.bounds.y));return {x,y,width:Math.max(...items.map(i=>i.bounds.x+i.bounds.width))-x,height:Math.max(...items.map(i=>i.bounds.y+i.bounds.height))-y};};
 for(const indices of [[0,2],[2,3,4]]){
  const pts=Array.from({length:indices.length===2?4:5},(_,i)=>[100+i*18,150,3]),a=candidate({kind:1,points:pts,symbols:[...'ABCDE'].slice(0,pts.length)});
  const before=row('MC1',pts.map(([x,y,r])=>[x,y-35,r])),partial=row('MC2',indices.map(i=>pts[i])),after=row('MC3',pts.map(([x,y,r])=>[x,y+35,r]));
  const items=[before,partial,after],b={id:'multi',kind:'mc',items,bounds:bounds(items)},blocks=[b],snapshot=JSON.stringify(blocks);
  const args={alternative:a,blocks,kept:new Set(),locks:[],exclusions:[],page,itemId:'MC2',newBlockId:'new'};
  const plan=planR8Review(args);
  assert.equal(plan.next.length,1);assert.equal(plan.targetBlock.id,'multi');assert.equal(plan.next[0].items[0],before);assert.equal(plan.next[0].items[2],after);
  assert.equal(plan.item.choices.length,pts.length);assert.equal(JSON.stringify(blocks),snapshot);
  assert.deepEqual(plan.removed,['MC2']);assert.throws(()=>planR8Review({...args,kept:new Set(['multi'])}),/protected/);
  assert.throws(()=>planR8Review({...args,itemId:'MC3'}),/already mapped/);
  const neighbor=row('MC4',pts.map(([x,y,r])=>[x,y+18,r])),foreign={id:'foreign',kind:'mc',items:[neighbor],bounds:neighbor.bounds};
  assert.throws(()=>planR8Review({...args,blocks:[b,foreign]}),/may not overlap/);
 }
});
