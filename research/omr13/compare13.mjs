import {printedNameFixture} from '../../scanner-native-preview/desk84-3e12/name-blank-fixtures84.js'
import {readResponses,readPrintedGroups} from '../../scanner-native-preview/desk84-3e12/recognition15.js'
import {nameBubbleSlots} from '../../scanner-native-preview/desk84-3e12/name-bubbles84.js'
import assert from 'node:assert/strict'
for(const paper of [255,245])for(const variant of ['A','Z','all','clean'])for(const marked of [false,true]){
 const {g,rows,index}=printedNameFixture({word:'EF GH   ',variation:false})
 for(const [j,p] of rows[2].entries()){
 for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){
 const k=(p.y+y)*g.width+p.x+x
 if((variant==='all'||j===index(variant))&&g.values[k]===160)g.values[k]=80
 if(marked&&j===index('B'))g.values[k]=75
 }}
 for(let k=0;k<g.values.length;k++)if(g.values[k]===255)g.values[k]=paper
 const mc=rows.map(r=>r.slice(1,5)),methods=mc.map(()=>'printed')
 const a=readResponses(g,{mc,methods,nr:[]}).mc
 const group=rs=>readPrintedGroups(g,rs.map(r=>r.map((p,j)=>({p,symbol:(r.length===4?'ABCD':'*ABCDEFGHIJKLMNOPQRSTUVWXYZ')[j]}))))
 assert.deepEqual(a,group(mc))
 const b=group(rows)[2],s=nameBubbleSlots(g,rows)[2]
 assert.equal(a[2].state,marked?"MARKED":["A","all"].includes(variant)?"UNCERTAIN":"BLANK")
 assert.equal(b.state,marked?"MARKED":variant==="clean"?"BLANK":"UNCERTAIN")
 assert.equal(s.state,marked?"clear":paper===255||variant==="clean"?"blank":"ambiguous")
 if(marked)assert.equal(s.letter,"B")
 console.log(paper,variant,marked,a[2].state,b.state,s.state,b.qualification.filter(e=>e.groupReview).length,b.spatial.noise,b.qualification[1].observed)
}
