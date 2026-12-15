import test from 'node:test';
import assert from 'node:assert/strict';
import {occupancy,assess} from '../alberta-scanner-test/src/scanner-evidence-v67.js';
import {frameBank} from '../alberta-scanner-test/src/scanner-frame-v67.js';
import {writingCrops} from '../alberta-scanner-test/src/scanner-collective-writing.js';
import {circles,structure} from '../alberta-scanner-test/src/scanner-collective.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {raster} from './v61-raster.mjs';

function sample(){
 const pixels=Uint8Array.from({length:32*48},(_,i)=>250-i%7);
 for(let j=0;j<48;j++)if(j%8<5)pixels[j*32]=55;
 pixels.fill(40,0,32);
 pixels[700]=0;
 return {width:32,height:48,pixels};
}
test('Broken rules, dust and weak strokes',()=>{
 const b=sample();
 assert.equal(occupancy(b).state,'blank');
 for(let j=10;j<28;j++)b.pixels[j*32+10]=227;
 assert.equal(occupancy(b).state,'unknown');
 for(let j=10;j<28;j++)b.pixels[j*32+10]=85;
 assert.equal(occupancy(b).reason,'stroke');
});
test('Lower decimal survives residual frame suppression',()=>{
 const b=sample();
 for(let j=34;j<37;j++)b.pixels.fill(45,32*j+12,32*j+15);
 assert.equal(occupancy(b).reason,'dot');
});
const slots=word=>[...word].map(c=>({cnn:[c===' '?'blank':c,.91]}));
const read=sequence=>({sequence,confidence:.96});
const evidence=[{state:'ink'},{state:'ink',reason:'dot'},{state:'ink'},{state:'blank'}];
test('An entire repeated decimal sequence requires independent CNN agreement and physical support',()=>{
 const r={two:read('8.8')};
 assert.equal(assess(r,evidence,slots('8.8 ')).word,'8.8 ');
 assert.equal(assess(r,evidence,slots('8.9 ')).word,null);
 assert.equal(assess({...r,raw:read('8.9')},evidence,slots('8.8 ')).word,null);
 assert.equal(assess(r,evidence.slice(0,3),slots('8.8 ')).word,null);
 assert.equal(assess({two:read('828')},evidence,slots('828 ')).word,null);
 assert.equal(assess({two:read('8.')},evidence,slots('8.  ')).word,null);
});
test('A hidden vertical rule can be recovered only with prior geometry and printed support',()=>{
 const g=raster(),layout=structure(circles(g)),audit=[],page={width:612,height:741.36};
 writingCrops(g,page,layout,audit);
 const locate=frameBank(),grid=layout.nr[1],missing={id:'NR2'};
 assert.ok(!locate(g,grid,missing).boxes);
 for(let i=0;i<2;i++)locate(g,grid,{...audit[1],papers:true});
 for(let j=376;j<421;j++)g.values.fill(250,j*g.width+1168,j*g.width+1170);
 const after=[];writingCrops(g,page,layout,after);
 assert.equal(after[1].regions.length,0);
 const recovered=locate(g,grid,missing);
 assert.equal(recovered.boxes.length,4);
 assert.ok(recovered.boxes.every((b,j)=>Math.abs(b.x-audit[1].regions[j].x)<=2));
 assert.ok(!locate(raster(0,false),grid,missing).boxes);
});
test('Shadow agreement never awards points or exports answers in diagnostic JSON',()=>{
 const hand={status:'uncertain',sequences:{shadow:{word:'8877'}}};
 const g=provisional(makeTemplate({mc:[],nr:[[]]}),{NR1:'8877'},{mc:[],nr:[{value:'1111',hand}]},true);
 assert.equal(g.score,0);assert.equal(g.pending,1);
 const d=createScannerDiagnostics('12345678');
 d.v67({shadowWords:3,word:'secret',evidence:['secret']});d.finish(true);
 assert.equal(JSON.parse(d.json()).v67.shadowWords,3);
 assert.ok(!d.json().includes('secret'));
});
