import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as nameFusion84 from './name-fusion84.js'

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
const stub={focus(){},scrollIntoView(){},isConnected:true,textContent:''}
const evalIn=(ctx,code)=>{vm.createContext(ctx);vm.runInContext(code,ctx);return ctx}

test('all-version decision counts count each held page once, exclude held and disabled responses, and include unchecked identities',()=>{
 const qs=[{part:0},{part:0},{part:1},{part:1,disabled:true}]
 const rows=[{check:true,cells:[{held:true,score:null},{held:true,score:null},{score:null},{score:null}]}]
 const other={qs,rows:[{check:false,cells:[{score:0},{score:1},{score:null},{score:null}]}]}
 const a={qs,rows,others:[other]}
 const ctx=evalIn({a,versions:()=>[a,other]},slice('function holds(v=a)','function showHeld()')+slice('function reviewCounts84(','function assessmentContext84()'))
 const out=JSON.parse(JSON.stringify(ctx.reviewCounts84()))
 assert.deepEqual(out,{responses:2,held:1,identities:1,total:4})
})

test('recoverable preparation failure retains original title and selected inputs; no transaction or dialog replacement',async()=>{
 const f={arrayBuffer:async()=>new ArrayBuffer(0)}
 const title={value:'Synthetic assessment'},key={files:[f]},blank={files:[f]}
 const fields={inert:false},error={...stub},status={...stub}
 const m={open:true,addEventListener(){},removeEventListener(){}}
 const el={'#profileTitle':title,'#key81':key,'#blank81':blank,'#profileFields84':fields,'#profileError84':error,'#profileStatus84':status,'#modal':m}
 let commits=0,closes=0
 const ctx=evalIn({$:s=>el[s],busy:false,a:{id:'old'},AbortController,DOMException,models:async()=>{throw Error('Reader setup failed')},tx:async()=>commits++,closeModal:()=>closes++},slice('function setupError84(','function profileStatus()'))
 await ctx.prepare81()
 assert.match(error.textContent,/No assessment changes were saved/)
 assert.equal(title.value,'Synthetic assessment')
 assert.equal(key.files[0],f);assert.equal(blank.files[0],f)
 assert.equal(fields.inert,false);assert.equal(ctx.busy,false)
 assert.equal(commits,0);assert.equal(closes,0)
})

test('mismatched stack preflight retains source selections and order acknowledgement without commit',async()=>{
 const f={type:'application/pdf',arrayBuffer:async()=>new ArrayBuffer(0)}
 const files=[{files:[f]},{files:[f]}],title={value:'Synthetic assessment'},order={checked:true},error={...stub},status={...stub},fields={inert:false,isConnected:true}
 const el={'#title':title,'#v81':{checked:true},'#order':order,'#mode':{value:'consecutive'},'#count':{value:'2'},'#stackError84':error,'#stackStatus84':status,'#stackFields84':fields,'#modal':{open:true}}
 let commits=0,closes=0
 const ctx=evalIn({$:s=>el[s],document:{querySelectorAll:()=>files},busy:false,pdfOpen:async()=>({count:1,close:async()=>{}}),tx:async()=>commits++,closeModal:()=>closes++},slice('function setupError84(','async function prepare81(')+slice('async function newDesk(){','function sources()'))
 await ctx.newDesk()
 assert.match(error.textContent,/Key page count differs/)
 assert.equal(title.value,'Synthetic assessment');assert.equal(order.checked,true)
 assert.equal(files[0].files[0],f);assert.equal(files[1].files[0],f)
 assert.equal(fields.inert,false);assert.equal(ctx.busy,false)
 assert.equal(commits,0);assert.equal(closes,0)
})

test('exception-first roster order keeps a confirmed paper out of the pending list and routes selection to original index',()=>{
 const a={rows:[{check:false,name:'Avery Brooks',cells:[{score:1}]},{check:true,name:'Paper 2',nameRead:{text:'NOD'},cells:[{score:1}]},{check:true,name:'Paper 3',nameRead:{text:'???'},cells:[{score:0}]}],roster:[],log:[]}
 const list=['Noor Davis','Liam Gray','Avery Brooks'],selects=[{dataset:{paper:'1'},value:'-1'},{dataset:{paper:'2'},value:'-1'},{dataset:{paper:'0'},value:'-1',disabled:true}]
 let output='',alerts=[]
 const ctx=evalIn({a,rosterNames:[],nameFusion84,document:{querySelectorAll:()=>selects},$:()=>({value:list.join('\n')}),esc:String,button:(t,action)=>'<button onclick="'+action+'">'+t+'</button>',displayName84:r=>r.name,modal:(title,body)=>output=body,alert:e=>alerts.push(e),log:t=>a.log.push(t),closeModal(){},change(){}},slice('function norm(','function similarity(')+slice('function rosterMatchLabel84(','function putCells81('))
 ctx.smartRoster()
 assert.match(output,/Needs confirmation \(2\)/)
 assert.ok(output.indexOf('Paper 2')<output.indexOf('Confirmed (1)'))
 assert.ok(output.indexOf('Confirmed (1)')<output.indexOf('Paper 1'))
 ctx.selectRosterSuggestion84(1,0);assert.equal(selects[0].value,'0')
 ctx.applyMatches()
 assert.equal(a.rows[0].name,'Avery Brooks');assert.equal(a.rows[1].name,'Noor Davis');assert.equal(a.rows[1].check,false);assert.equal(a.rows[2].check,true)
 assert.deepEqual(a.rows.map(r=>r.cells),[[{score:1}],[{score:1}],[{score:0}]])
 assert.equal(alerts.length,0)
})
