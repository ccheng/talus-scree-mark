import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const get=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)))
const box={versions:()=>[],holds:v=>v.holds||[]}
vm.createContext(box)
vm.runInContext(get('function reviewCounts84(','function assessmentContext84('),box)
test('outstanding counts aggregate versions without counting held responses twice',()=>{
 const q=[{}, {}, {disabled:true}]
 const first={qs:q,holds:[{i:0,p:0}],rows:[{check:true,cells:[{held:true,score:null},{score:null},{score:null}]}]}
 const second={qs:q,holds:[],rows:[{check:false,cells:[{score:0},{score:null},{score:null}]}]}
 assert.deepEqual({...box.reviewCounts84([first,second])},{responses:2,held:1,identities:1,total:4})
 assert.deepEqual({...box.reviewCounts84([first])},{responses:1,held:1,identities:1,total:3})
})
test('navigation has five destinations and legacy Overview remains accessible through setup',()=>{
 assert.match(html,/const navTabs=\['Library','Setup','Papers','Review','Results'\]/)
 assert.match(html,/if\(t==='Overview'\)t='Setup'/)
 assert.match(html,/Activity, source files and diagnostics/)
})
test('source rejection remains in the active form and only commits after verification',()=>{
 const prepare=get('async function prepare81(','function profileStatus(')
 assert.match(prepare,/setupError84\(error,message\)/)
 assert.match(prepare,/status\.isConnected/)
 assert.ok(prepare.indexOf('await createProfile')<prepare.indexOf('await tx((w,f)=>'))
 assert.match(prepare,/ctl\.signal\.throwIfAborted\(\)/)
 const preflight=get('async function newDesk(','function sources(')
 assert.match(preflight,/if\(!active\(\)\)return/)
 assert.match(preflight,/setupError84\(error,e\.message/)
})
test('roster suggestions retain per-paper index and confirmed identities remain inspectable',()=>{
 const code=get('function smartRoster(','function keepRoster84(')
 assert.match(code,/data-paper="/)
 assert.match(code,/r\.check\?card\(r,i\)/)
 assert.match(code,/!r\.check\?card\(r,i\)/)
 assert.match(code,/<details><summary>Confirmed/)
})
test('decision queue has separate categories and grid navigation uses one roving tab stop',()=>{
 assert.match(html,/reviewQueues84/)
 assert.match(html,/x\.b\.tabIndex=x===e\?0:-1/)
 assert.match(html,/event\.key==='ArrowLeft'/)
 assert.match(html,/event\.key==='ArrowDown'/)
 assert.match(html,/modalTitle84/)
 assert.match(html,/focusDecision84\(\)/)
})
