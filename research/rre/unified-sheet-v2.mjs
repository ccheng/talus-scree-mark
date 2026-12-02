// RRE-22c / RRE-23: full-sheet research candidate; no grading or deployment.
function unifiedSheetV2(ref,photo,groups,api,options={}){
 const sample=api.sample,med=a=>{const s=[...a].sort((a,b)=>a-b);return s.length?s[Math.floor(s.length/2)]:0},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const threshold=options.threshold??.985;
 const fail=reason=>({identity:{state:"unknown",reason},results:groups.map(g=>({id:g.id,state:"review",indices:[],reason})),researchOnly:true});
 if(ref.width!==photo.width||ref.height!==photo.height||ref.pixels.length!==ref.width*ref.height||photo.pixels.length!==photo.width*photo.height)return fail("incompatible-images");
 if(!groups.length||groups.some(g=>g.choices.length<2||g.choices.length>12||g.choices.some(b=>![b.x,b.y,b.r].every(Number.isFinite)||b.r<3)))return fail("unsupported-profile");
 const width=ref.width,height=ref.height,marks=groups.flatMap(g=>g.choices),step=Math.max(12,Math.round(width/45)),radius=Math.max(5,Math.round(width/140));
 // Content witnesses are independent of answer marks and selected only from reference.
 const tiles=[];
 const vector=(im,x,y)=>{const a=[];for(let j=-radius;j<=radius;j+=2)for(let i=-radius;i<=radius;i+=2)a.push(sample(im,x+i,y+j));return a};
 const texture=a=>{const m=a.reduce((s,v)=>s+v,0)/a.length;return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/a.length)};
 const corr=(a,b)=>{const ma=a.reduce((s,v)=>s+v,0)/a.length,mb=b.reduce((s,v)=>s+v,0)/b.length;let aa=0,bb=0,ab=0;for(let i=0;i<a.length;i++){const u=a[i]-ma,v=b[i]-mb;aa+=u*u;bb+=v*v;ab+=u*v}return aa*bb>1e-8?ab/Math.sqrt(aa*bb):0};
 for(let y=step;y<height-step;y+=step)for(let x=step;x<width-step;x+=step){if(marks.some(b=>Math.hypot(b.x-x,b.y-y)<b.r+radius*1.5+5))continue;const v=vector(ref,x,y),energy=texture(v);if(energy>.11)tiles.push({x,y,v,energy,hold:(Math.round(x/step)+2*Math.round(y/step))%3===0,cell:Math.floor(3*x/width)+3*Math.floor(4*y/height)})}
 if(tiles.filter(t=>t.hold).length<8||tiles.filter(t=>!t.hold).length<8)return fail("insufficient-printed-witnesses");
 const fitTiles=tiles.filter(t=>!t.hold).sort((a,b)=>b.energy-a.energy).slice(0,160);
 const range=Math.max(4,Math.min(16,Math.round(width*.015))),matches=[];
 for(const t of fitTiles){let best={s:-1,x:0,y:0},second=-1;const tested=[];for(let dy=-range;dy<=range;dy+=2)for(let dx=-range;dx<=range;dx+=2){const s=corr(t.v,vector(photo,t.x+dx,t.y+dy));tested.push({s,x:dx,y:dy});if(s>best.s)best={s,x:dx,y:dy}}for(const q of tested)if(Math.hypot(q.x-best.x,q.y-best.y)>3)second=Math.max(second,q.s);if(best.s<.55||best.s-second<.035)continue;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const x=best.x+i,y=best.y+j,s=corr(t.v,vector(photo,t.x+x,t.y+y));if(s>best.s)best={s,x,y}}
  matches.push({...t,dx:best.x,dy:best.y,quality:best.s});
 }
 if(matches.length<6)return fail("insufficient-fit-correspondence");
 const global={dx:med(matches.map(m=>m.dx)),dy:med(matches.map(m=>m.dy))};
 const field=(x,y)=>{const near=matches.map(m=>({...m,d:Math.hypot(m.x-x,m.y-y)})).sort((a,b)=>a.d-b.d).slice(0,12);const mx=med(near.map(m=>m.dx)),my=med(near.map(m=>m.dy));let sx=0,sy=0,w=0;for(const m of near){const z=m.quality/(1+(m.d/(width*.15))**2)/(1+(Math.hypot(m.dx-mx,m.dy-my)/2)**2);sx+=m.dx*z;sy+=m.dy*z;w+=z}return {dx:global.dx+clamp(sx/w-global.dx,-range,range),dy:global.dy+clamp(sy/w-global.dy,-range,range)}};
 // Validate content at frozen predicted positions, permitting <=1 pixel sampling uncertainty.
 const held=tiles.filter(t=>t.hold),byCell=new Map();
 for(const t of held){const q=field(t.x,t.y);let s=-1;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)s=Math.max(s,corr(t.v,vector(photo,t.x+q.dx+i,t.y+q.dy+j)));const arr=byCell.get(t.cell)??[];arr.push(s);byCell.set(t.cell,arr)}
 const cells=[...byCell.values()].filter(a=>a.length>=2),all=cells.flat(),good=all.filter(s=>s>=.60).length/Math.max(1,all.length),worst=Math.min(...cells.map(a=>a.filter(s=>s>=.45).length/a.length));
 const identity={state:"candidate",fit:matches.length,held:all.length,cells:cells.length,good,worst,reason:null};
 if(cells.length<3||all.length<8||good<.90||worst<.80){identity.state="unknown";identity.reason="printed-content-mismatch-or-insufficient-evidence";return {...fail(identity.reason),identity}}
 // Geometry cannot use answer evidence to choose document identity. Local ring witnesses verify the printed geometry before interpreting marks.
 const groupsEvidence=[];
 for(const g of groups){const bs=g.choices,priors=bs.map(b=>field(b.x,b.y));const ring=(b,t)=>{let v=0,n=0;for(let i=0;i<24;i++){const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a),at=(rr)=>sample(photo,b.x+t.dx+c*rr,b.y+t.dy+s*rr),expected=(rr)=>sample(ref,b.x+c*rr,b.y+s*rr);const re=(expected(b.r+2)+expected(b.r-1.8))/2-expected(b.r);if(re>.08){v+=clamp(((at(b.r+2)+at(b.r-1.8))/2-at(b.r))/re,0,1);n++}}return n>=8?v/n:0};
  let best={dx:0,dy:0,s:-1};const candidates=[];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const r=bs.map((b,i)=>ring(b,{dx:priors[i].dx+dx,dy:priors[i].dy+dy})),s=med(r)-.015*(dx*dx+dy*dy);candidates.push({dx,dy,s,r});if(s>best.s)best={dx,dy,s,r}}
  const ringGood=best.r.filter(v=>v>.35).length/bs.length;
  // One displaced ring row cannot silently become valid by refitting its own geometry.
  const initial=bs.map((b,i)=>ring(b,priors[i])),initialGood=initial.filter(v=>v>.25).length/bs.length;
  // Challenge with coherent, displaced ring hypotheses rather than allowing an incompatible row to disappear in a global average.
  let alternative=0; const jump=Math.max(4,Math.round(med(bs.map(b=>b.r))*1.4));for(const dy of [-jump,-Math.round(jump*.7),0,Math.round(jump*.7),jump])for(const dx of [-jump,0,jump]){if(Math.hypot(dx,dy)<4)continue;const r=bs.map((b,i)=>ring(b,{dx:priors[i].dx+dx,dy:priors[i].dy+dy}));if(r.filter(v=>v>.40).length>=Math.ceil(bs.length*.75))alternative=Math.max(alternative,med(r));}
  const contradiction=alternative>med(best.r)+.22&&alternative>.55;
  groupsEvidence.push({g,priors,best,candidates,ringGood,initialGood,contradiction});
 }
 const low=groupsEvidence.filter(q=>q.ringGood<.70||q.initialGood<.50);
 if(groupsEvidence.some(q=>q.contradiction)||low.length>Math.floor(groups.length*.10)){identity.state="unknown";identity.reason="inconsistent-printed-bubble-geometry";return {...fail(identity.reason),identity,ringRejected:low.length}}
 // Estimate contrast and null residual from non-response paper bands; never assume some bubbles are blank.
 function measure(q,pose){const scores=[],nulls=[];let reliable=true;for(const [k,b] of q.g.choices.entries()){const t={dx:q.priors[k].dx+pose.dx,dy:q.priors[k].dy+pose.dy},bg=[],refbg=[];
   for(let i=0;i<32;i++){const a=i*Math.PI/16,rr=b.r*1.6,x=b.x+rr*Math.cos(a),y=b.y+rr*Math.sin(a);if(x<2||x>width-3||y<2||y>height-3||marks.some(m=>m!==b&&Math.hypot(m.x-x,m.y-y)<m.r+2))continue;const v=sample(ref,x,y);if(v>.83){refbg.push(v);bg.push(sample(photo,x+t.dx,y+t.dy))}}
   if(bg.length<8){reliable=false;scores.push(0);continue}const p0=med(bg),r0=med(refbg);if(p0<.30){reliable=false;scores.push(0);continue}
   for(let j=0;j<bg.length;j++)nulls.push((1-bg[j]/p0)-(1-refbg[j]/r0));
   let residual=0,n=0;const lim=Math.ceil(b.r*1.32);for(let j=-lim;j<=lim;j++)for(let i=-lim;i<=lim;i++){if(Math.hypot(i,j)>b.r*1.32)continue;const a=sample(ref,b.x+i,b.y+j),v=sample(photo,b.x+t.dx+i,b.y+t.dy+j);residual+=(1-v/p0)-(1-a/r0);n++}if(n<8)reliable=false;scores.push(residual/Math.max(1,n));
  }const center=med(nulls),sigma=Math.max(.025,1.4826*med(nulls.map(v=>Math.abs(v-center))));return {scores,center,sigma,reliable:reliable&&nulls.length>0&&sigma<.09}}
 const results=groupsEvidence.map(q=>{const review=reason=>({id:q.g.id,state:"review",indices:[],reason});if(q.ringGood<.70||q.initialGood<.50)return review("local-geometry");const m=measure(q,q.best);if(!m.reliable)return review("photometry");const p=api.setDistribution(m.scores,{center:m.center,sigma:m.sigma,offsetScale:.018}),top=p.reduce((a,v,i)=>v>p[a]?i:a,0),indices=q.g.choices.flatMap((_,i)=>top&(1<<i)?[i]:[]);
  // Clean background can support blank, but weak/ghost evidence remains a review. This is a candidate policy, not calibrated confidence.
  const residual=Math.max(...m.scores.map(v=>Math.abs(v-m.center)));
  const clean=options.cleanBlank!==false&&residual<.025&&m.sigma<=.030&&q.ringGood===1;
  const accepted=p[top]>=threshold||clean;
  if(!accepted)return {...review("ambiguous-response"),p:p[top],scores:m.scores};
  if(clean&&indices.length&&p[top]>=threshold)return review("blank-model-disagreement");
  const ix=clean?[]:indices;
  return {id:q.g.id,state:ix.length===0?"blank":ix.length===1?"single":"multiple",index:ix.length===1?ix[0]:null,indices:ix,p:clean?null:p[top],reason:clean?"clean-background-control":"exact-set",scores:m.scores};
 });
 return {researchOnly:true,identity,results,ringRejected:low.length};
}
function renderSheet(seed,family,condition){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),clamp=v=>Math.max(0,Math.min(1,v));
 const width=520,height=660,ref=new Float32Array(width*height).fill(.96),wrong=new Float32Array(ref),groups=[],truth={};
 const glyphs={A:"0111010001111111000110001",B:"1111010001111101000111110",C:"0111110000100001000001111",D:"1111010001100011000111110",E:"1111110000111101000011111",F:"1111110000111101000010000",G:"0111110000101111000101111",H:"1000110001111111000110001",I:"1111100100001000010011111",J:"0011100010000101001001100",K:"1000110010111001001010001",L:"1000010000100001000011111",M:"1000111011101011000110001",N:"1000111001101011001110001",O:"0111010001100011000101110",P:"1111010001111101000010000",Q:"0111010001101011001001101",R:"1111010001111101001010001",S:"0111110000011100000111110",T:"1111100100001000010000100",U:"1000110001100011000101110",V:"1000110001100010101000100",W:"1000110001101011101110001",X:"1000101010001000101010001",Y:"1000101010001000010000100",Z:"1111100010001000100011111","0":"0111010001100011000101110","1":"0010001100001000010001110","2":"0111010001001100100011111","3":"1111000001011100000111110","4":"1000110001111110000100001","5":"1111110000111100000111110","6":"0111010000111101000101110","7":"1111100010001000100001000","8":"0111010001011101000101110","9":"0111010001011110000101110"};
 const put=(im,x,y,v)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<width&&y<height)im[y*width+x]=Math.min(im[y*width+x],v)};
 const text=(im,str,x,y,scale=2)=>{for(const [k,c] of [...str].entries()){const a=glyphs[c];if(!a)continue;for(let j=0;j<5;j++)for(let i=0;i<5;i++)if(a[j*5+i]==="1")for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)put(im,x+k*6*scale+i*scale+dx,y+j*scale+dy,.13)}};
 const layout=family%2;
 for(let block=0;block<4;block++){
  const y=28+block*155;
  const title=["PHYSICS MOTION","CHEMISTRY MATTER","BIOLOGY CELLS","ENERGY SYSTEMS"][block];
  text(ref,title,20,y,2);text(wrong,condition==="different-text"&&block===1?"HISTORY CULTURE":title,20,y,2);
  const line=["RECORD EACH ANSWER","SELECT ONE RESPONSE","USE PENCIL ONLY","CHECK QUESTION CODE"][block];text(ref,line,20,y+18,2);text(wrong,condition==="different-text"&&block===1?"RECORD OTHER VALUES":line,20,y+18,2);
  for(let j=0;j<3;j++){const n=block%2===0?4:10,r=layout?5.5:6.5,spacing=layout?20:22,x0=layout?100:85,yy=y+55+j*32,choices=[];
   text(ref,String(block*3+j+1).padStart(2,"0"),28,yy-5,2);text(wrong,String(block*3+j+1).padStart(2,"0"),28,yy-5,2);
   for(let k=0;k<n;k++){const b={x:x0+k*spacing,y:yy,r,symbol:String(k)},wb={...b,y:yy+(condition==="row-shift"&&block===2&&j===1?9:0)};choices.push(b);
    for(const [im,c] of [[ref,b],[wrong,wb]]){for(let dy=-Math.ceil(r+2);dy<=r+2;dy++)for(let dx=-Math.ceil(r+2);dx<=r+2;dx++){const d=Math.hypot(dx,dy);if(Math.abs(d-r)<1.1)put(im,c.x+dx,c.y+dy,.17)}if(n===10)text(im,String(k),c.x-2,c.y-2,1)}
   }
   const id="Q"+(block*3+j+1),kind=(block*3+j)%6,indices=kind===0?[]:kind===1?[1,Math.min(3,n-1)]:kind===2?[0,1,2]:[Math.floor(u()*n)];truth[id]={indices,kind:condition==="weak"&&kind===3?"weak":condition==="erasure"&&kind===0?"erasure":"normal"};groups.push({id,choices});
  }
 }
 const pixels=wrong;
 for(const group of groups){const t=truth[group.id];for(let k=0;k<group.choices.length;k++){const b=group.choices[k],marked=t.indices.includes(k),ghost=t.kind==="erasure"&&k===0;if(!marked&&!ghost)continue;const dy0=condition==="row-shift"&&group.id==="Q8"?9:0,amp=ghost?.11:t.kind==="weak"?.12:.46+.30*u(),cx=(u()-.5)*1.8,cy=(u()-.5)*1.8;
  for(let j=-Math.ceil(b.r);j<=b.r;j++)for(let i=-Math.ceil(b.r);i<=b.r;i++){const d=Math.hypot(i-cx,j-cy);if(d>b.r*.82)continue;const pos=Math.round(b.y+j+dy0)*width+Math.round(b.x+i);pixels[pos]=clamp(pixels[pos]-amp*(.70+.30*u()));}
 }}
 const photo=new Float32Array(width*height),level=condition==="warp"?1.6:1,dx0=(u()-.5)*5,dy0=(u()-.5)*5;
 const sample=(x,y)=>{if(x<0||y<0||x>=width-1||y>=height-1)return .96;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=j*width+i;return(1-b)*((1-a)*pixels[k]+a*pixels[k+1])+b*((1-a)*pixels[k+width]+a*pixels[k+width+1])};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const dx=dx0+level*2.4*Math.sin(y/height*4),dy=dy0+level*1.9*Math.sin(x/width*5),v=sample(x-dx,y-dy),blur=.10*(sample(x-dx-1,y-dy)+sample(x-dx+1,y-dy)+sample(x-dx,y-dy-1)+sample(x-dx,y-dy+1)-4*v),shadow=condition==="shadow"?.32:.09,light=1-shadow*Math.exp(-((x-180)**2+(y-410)**2)/21000)-.08*y/height;
  photo[y*width+x]=clamp((v+blur)*light+(condition==="noisy"?.035:.012)*g());
  if(condition==="crop"&&y>height*.70)photo[y*width+x]=.94;
 }
 return {reference:{width,height,pixels:ref},photo:{width,height,pixels:photo},groups,truth,valid:!["different-text","row-shift","crop"].includes(condition)};
}
function evaluateUnifiedV2(api,seedBase=31031){
 const out={};for(const condition of ["ordinary","warp","shadow","weak","erasure","noisy","different-text","row-shift","crop"]){const m={valid:0,identityAccepted:0,falseAccepted:0,correct:0,wrong:0,review:0,baselineCorrect:0,baselineWrong:0,baselineReview:0,wrongReasons:{},identityReasons:{}};for(let i=0;i<4;i++){const f=renderSheet(seedBase+i*1789,i,condition),r=unifiedSheetV2(f.reference,f.photo,f.groups,api),v=api.inferV4(f.reference,f.photo,f.groups),reason=r.identity.reason??"candidate";m.identityReasons[reason]=(m.identityReasons[reason]??0)+1;if(f.valid)m.valid++;if(r.identity.state==="candidate"){m.identityAccepted++;if(!f.valid)m.falseAccepted++}
 for(const [q,field] of [[r,""],[v,"baseline"]])for(const a of q.results){const t=f.truth[a.id].indices,ix=a.state==="single"?[a.index]:a.state==="multiple"?a.indices??[]:[],k=a.state==="review"?"review":ix.join()===t.join()?"correct":"wrong";const name=field?field+k[0].toUpperCase()+k.slice(1):k;m[name]++;if(!field&&k==="wrong")m.wrongReasons[a.reason??a.state]=(m.wrongReasons[a.reason??a.state]??0)+1}
 }out[condition]=m}return out;
}
export {unifiedSheetV2,renderSheet,evaluateUnifiedV2};
