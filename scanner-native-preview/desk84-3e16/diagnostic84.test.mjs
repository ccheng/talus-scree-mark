import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectTrace,recoverySummary,heldReport,diagnosticFilename,provenance} from './diagnostic84.js'
import {readFileSync} from 'node:fs'
const p=(x,y=20,radius=10)=>({x,y,radius})
const row=[p(10),p(40),p(70),p(100)]
const model=[{kind:'name',rows:[[p(5)]]},{kind:'nr',rows:[row]}]
const attempts={direct:false,offsetAttempted:true,offset:false,rotationAttempted:true,rotation:false}
const failed={source:'confirmed key',referenceSites:4,fitSites:3,nearbySites:1,weakRows:1,stop:'student registration failed',
 geometry:{reference:[row],rows:[[row[0],row[2],row[3]]],landmarks:[p(10),p(70,20,20)],attempts,pose:null}}
test('failed support is the original locator proximity predicate, with block and row identity',()=>{
 const e=inspectTrace(failed,model)
 assert.deepEqual(e.attempts,{direct:'failed',offset:'failed',rotation:'failed'})
 assert.deepEqual(e.rows,[{block:2,kind:'nr',row:1,index:1,reference:4,selected:3,nearby:1,unsupported:2,weak:true}])
 assert.deepEqual(e.anchors.map(q=>q.supported),[true,false,false])
 assert.equal(e.supportFrame,'untransformed')
 assert.equal(e.reference.length,4)
})
test('qualified pose uses composed seed and matrix without changing the original reference',()=>{
 const trace=structuredClone(failed)
 trace.geometry.pose={matrix:[1,0,10,0,1,20,0,0,1],seed:[3,4]}
 trace.geometry.attempts={...attempts,offset:true,rotationAttempted:false}
 trace.geometry.landmarks=[p(23,44),p(83,44),p(113,44)]
 const e=inspectTrace(trace,model)
 assert.deepEqual(e.attempts,{direct:'failed',offset:'passed',rotation:'not attempted'})
 assert.equal(e.rows[0].nearby,3);assert.equal(e.rows[0].weak,false)
 assert.equal(e.reference[0].x,23);assert.equal(trace.geometry.reference[0][0].x,10)
 assert.equal(e.supportFrame,'fitted')
})
test('held export allowlists counts and stage outcomes, never pixels or coordinates',()=>{
 const evidence=inspectTrace(failed,model)
 const r=heldReport([{paper:16,position:1,sourcePage:31,savedReason:'Layout mismatch',status:'Layout mismatch',
  name:'DO NOT EXPORT',image:'data:image/private',region:{index:2,origin:[11,22],nearest:[22,33],expectedRows:2,observedRows:1},
  panel:{origin:[10,11],pitch:[12,13],rowsLinked:3},recovery:{...recoverySummary(failed,evidence),geometry:failed.geometry},coordinates:[1,2]}])
 const text=JSON.stringify(r)
 assert.deepEqual({...provenance},{build:'84.3e.16',omrPolicy:'83.18a.2',registration:'83.19f+reference-aware-veto'})
 assert.equal(r.build,provenance.build);assert.equal(r.pages[0].recovery.rows[0].unsupported,2)
 assert.doesNotMatch(text,/"(geometry|origin|nearest|pitch|coordinates|name|image|x|y|radius|matrix|seed)"\s*:|DO NOT EXPORT|data:image/)
 assert.equal(diagnosticFilename('held'),'held-layouts-v84-3e-16.json')
})
test('legacy trace cannot imply stages were attempted',()=>{assert.equal(inspectTrace({method:'regional'},[]),null)})
test('current diagnostic labels share provenance; worker explicitly caches module',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),sw=readFileSync(new URL('./sw.js',import.meta.url),'utf8')
 assert.match(html,/diagnostic84\.heldReport\(report\.pages\)/)
 assert.match(html,/diagnostic84\.diagnosticFilename\('fresh'\)/)
 assert.match(html,/\.\.\.diagnostic84\.provenance,totals:result\.totals/)
 assert.doesNotMatch(html,/held-layouts-v83|fresh-layouts-v83/)
 assert.match(sw,/'diagnostic84\.js'/)
 assert.match(sw,/843e16r1/)
})
