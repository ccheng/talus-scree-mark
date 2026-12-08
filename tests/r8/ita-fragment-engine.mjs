// Full actual worker enrollment and recognition on rasterized PO geometry.
// Only the geometry is real; blank and marked photographs are synthetic.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
import {fragmentProfile} from './ita-fragment-fixture.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright'),browser=await PW[process.env.CP29_BROWSER].launch({headless:true});
const server=await openServer(resolve(process.argv[2]));
try{
 const context=await browser.newContext(),page=await context.newPage();
 await page.goto(server.origin+projectPath);
 await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent),null,{timeout:120000});
 const evidence=await page.evaluate(async profile=>{
  const {prepareComponents}=await import('./src/cp29/adapter.js');
  const {requestCandidate}=await import('./src/cp29/local.js');
  const {pageTransform}=await import('./src/markerless-registration.js');
  const W=1530,H=1980,corners=[{x:0,y:0},{x:W-1,y:0},{x:W-1,y:H-1},{x:0,y:H-1}],matrix=pageTransform(profile.page,corners),items=profile.components.flatMap(b=>b.items);
  const target=i=>'ABCD'[(Number(i.id.slice(2))-1)%4];
  const draw=({filled=false,missing=false,displaced=false,wrong=false}={})=>{
   const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,W,H);g.scale((W-1)/612,(H-1)/792);g.fillStyle='black';g.font='9px Arial';
   for(let y=48;y<735;y+=26){if(y>96&&y<329)continue;for(let x=40;x<540;x+=95)g.fillText((wrong?'OTHER':'FORM')+' '+x+'-'+y,x,y);}
   for(const i of items){
    const first=i.choices[0];g.font='bold 10px Arial';g.fillText(i.id.slice(2)+'.',first.x-25,first.y+3);
    if(missing&&i.id==='MC10')continue;
    for(const q of i.choices){const y=q.y+(displaced&&i.id==='MC10'?10:0);
     g.beginPath();g.arc(q.x,y,q.radius,0,Math.PI*2);g.strokeStyle='black';g.lineWidth=.8;g.stroke();
     if(filled&&q.symbol===target(i)){g.beginPath();g.arc(q.x,y,q.radius-.5,0,Math.PI*2);g.fill();}
    }
   }return {id:'synthetic',width:W,height:H,pixels:g.getImageData(0,0,W,H).data};
  };
  const groups=prepareComponents(profile).map(b=>b.items.map(i=>i.id));if(groups.length!==2)throw Error('Fragment grouping inactive');
  const envelope=await requestCandidate('enroll-profile',{profile,reference:{image:draw(),corners,matrix}});
  const batch={profileId:profile.id,revision:1},read=options=>requestCandidate('read-profile',{profile,envelope,image:draw(options),options:{corners,batch}});
  const good=await read({filled:true}),bad=[];for(const options of [{filled:true,missing:true},{filled:true,displaced:true},{filled:true,wrong:true}])bad.push(await read(options));
  return {groups,good:{status:good.status,items:good.items.map(i=>({id:i.id,answer:i.rawText,review:i.review,target:target(i)}))},bad:bad.map(q=>({status:q.status,reasons:q.registration.reasons}))};
 },fragmentProfile());
 console.log('ITA_FRAGMENT_ENGINE '+JSON.stringify(evidence));
 assert.equal(evidence.good.status,'read');assert.equal(evidence.good.items.length,14);
 assert(evidence.good.items.every(q=>!q.review&&q.answer===q.target),'All 14 synthetic marks must be correct');
 assert(evidence.bad.every(q=>q.status==='retake'),'Missing/displaced row and wrong form must be rejected');
}finally{await browser.close();await server.close();}
