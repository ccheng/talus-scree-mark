import test from 'node:test';
import assert from 'node:assert/strict';
import {predictV47Peer,validateV47Transfer} from '../alberta-scanner-test/src/scanner-student-v28.js';
const rows=[];for(let i=0;i<2;i++)for(let slot=0;slot<4;slot++)for(let j=0;j<6;j++)rows.push({key:i+':'+slot+':'+j,itemId:'N'+i,slot,kind:'nr',symbol:String(j),x:60+i*200+slot*28,y:40+j*24,nominal:10,radius:11});
const make=(page,dx,dy)=>({page,valid:true,records:rows.map(s=>({...s,page,x:s.x+dx,y:s.y+dy,sourceX:s.x+dx+.3,sourceY:s.y+dy-.2}))});
test('matched peer geometry, withheld outer controls and donor disagreement',()=>{const full=make(1,3,4),s=full.records.find(s=>s.key==='0:1:0'),t={...s,x:s.sourceX,y:s.sourceY},p={...full,records:full.records.filter(s=>s.key!==t.key)},donors=[make(2,0,0),make(3,-2,3),make(4,2,1),make(5,1,2)],pred=predictV47Peer(t,p,donors);assert(pred&&Math.hypot(pred.x-s.x,pred.y-s.y)<1e-8);assert(validateV47Transfer(p,donors).qualified);assert.equal(predictV47Peer(t,p,[donors[0],donors[0],p]),null);assert.equal(predictV47Peer(t,p,donors.map((d,j)=>j===0?{...d,records:d.records.map(s=>s.key===t.key?{...s,x:s.x+2}:s)}:d)),null);assert(!validateV47Transfer(p,donors,{predict:(s,h)=>{assert(!h.records.some(v=>v.key===s.key));return null;}}).qualified);});

test('outer controls qualify the actual target column without leaking held coordinates',()=>{const full=make(1,3,4),donors=[make(2,0,0),make(3,-2,3),make(4,2,1),make(5,1,2)],c=validateV47Transfer(full,donors);assert(c.qualified);assert(c.qualifiedGroups.has(JSON.stringify(['N0',1])));});
