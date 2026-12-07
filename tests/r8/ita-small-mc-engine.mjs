// Full browser engine enrollment/reading path with an intentionally isolated
// two-question block. No OCR participates in registration or grading.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright'),browser=await PW[process.env.CP29_BROWSER].launch({headless:true});
const server=await openServer(resolve(process.argv[2]));
try{
 const context=await browser.newContext(),page=await context.newPage();
 await page.goto(server.origin+projectPath);
 await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent),null,{timeout:120000});
 const evidence=await page.evaluate(async()=>{
  const {prepareComponents}=await import('./src/cp29/adapter.js');
  const {requestCandidate}=await import('./src/cp29/local.js');
  const {pageTransform}=await import('./src/markerless-registration.js');
  const paper={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},S=2.5,W=1530,H=1980;
  const corners=[{x:0,y:0},{x:W-1,y:0},{x:W-1,y:H-1},{x:0,y:H-1}],matrix=pageTransform(paper,corners);
  const items=[1,2].map((n,j)=>({id:'MC'+n,kind:'mc',bounds:{x:137,y:200+j*24-3,width:48,height:6},choices:[...'ABCD'].map((symbol,k)=>({x:140+k*14,y:200+j*24,radius:3,symbol,provenance:'observed'}))}));
  const profile={id:'ita-isolated',name:'Two isolated questions',revision:1,page:paper,components:[{id:'two',kind:'mc',bounds:{x:137,y:197,width:48,height:30},items}]};
  const draw=({filled=false,missing=false,displaced=false,wrong=false}={})=>{
   const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,W,H);g.scale((W-1)/612,(H-1)/792);g.fillStyle='black';g.font='9px Arial';
   for(let y=48;y<735;y+=26){if(y>175&&y<250)continue;for(let x=40;x<540;x+=95)g.fillText((wrong?'OTHER':'FORM')+' '+x+'-'+y,x,y);}
   for(const [j,i] of items.entries()){
    const y=i.choices[0].y;
    if(!(missing&&j===0)){g.font='bold 11px Arial';g.fillText(String(j+1)+'.',117,y+4);}
    for(const [k,q] of i.choices.entries()){
     const yy=q.y+(displaced&&j===0?3:0);
     g.beginPath();g.arc(q.x,yy,q.radius,0,Math.PI*2);g.strokeStyle='black';g.lineWidth=.8;g.stroke();
     if(filled&&k===(j===0?0:2)){g.beginPath();g.arc(q.x,yy,q.radius-.5,0,Math.PI*2);g.fill();}
    }
   }
   return {id:'synthetic',width:W,height:H,pixels:g.getImageData(0,0,W,H).data};
  };
  const blank=draw();
  if(!prepareComponents(profile)[0].smallMc)throw Error('ITA adapter did not activate isolated registration');
  const envelope=await requestCandidate('enroll-profile',{profile,reference:{image:blank,corners,matrix}});
  const batch={profileId:profile.id,revision:1};
  const read=options=>requestCandidate('read-profile',{profile,envelope,image:draw(options),options:{corners,batch}});
  const good=await read({filled:true}),bad=[];for(const options of [{filled:true,missing:true},{filled:true,displaced:true},{filled:true,wrong:true}])bad.push(await read(options));
  return {good:{status:good.status,items:good.items.map(i=>({id:i.id,answer:i.rawText,review:i.review}))},bad:bad.map(q=>({status:q.status,reasons:q.registration.reasons})),anchors:envelope.model.smallAnchors.two.length};
 });
 assert.equal(evidence.anchors,2);assert.equal(evidence.good.status,'read',JSON.stringify(evidence));assert.equal(evidence.good.items.length,2);
 for(const [i,q] of evidence.good.items.entries())assert(q.review||q.answer===(i===0?'A':'C'),JSON.stringify(evidence));
 assert(evidence.good.items.some(q=>!q.review),'No positive recognition witness');
 assert(evidence.bad.every(q=>q.status==='retake'),JSON.stringify(evidence));console.log('ITA_SMALL_MC_ENGINE '+JSON.stringify(evidence));
}finally{await browser.close();await server.close();}
