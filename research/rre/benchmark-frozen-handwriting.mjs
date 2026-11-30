// RRE-19b: frozen handwriting CNN and gate on stylized digit and negative controls.
import {readFileSync} from 'node:fs';
import {classifyHandwriting,handwritingFeatures} from '../../app/src/cpas-recognition/handwriting.js';
import {infer} from '../../app/src/cpas-recognition/digit-cnn.js';
function renderCell(symbol,seed,shift){
 // Stylized vector digits are only an out-of-distribution stress control, not human handwriting.
 const digits=[
 [[.30,.12],[.68,.08],[.84,.28],[.82,.70],[.67,.91],[.34,.91],[.17,.67],[.18,.31],[.30,.12]],
 [[.32,.26],[.51,.08],[.51,.91]],
 [[.21,.30],[.32,.12],[.65,.10],[.80,.26],[.74,.44],[.21,.88],[.85,.88]],
 [[.20,.16],[.67,.10],[.80,.28],[.55,.48],[.78,.59],[.80,.76],[.63,.91],[.23,.86]],
 [[.65,.10],[.20,.60],[.84,.60],[.65,.10],[.65,.92]],
 [[.78,.13],[.29,.13],[.24,.46],[.63,.43],[.81,.61],[.72,.84],[.54,.92],[.21,.84]],
 [[.74,.12],[.42,.14],[.20,.48],[.20,.76],[.39,.91],[.66,.89],[.82,.68],[.68,.50],[.42,.47],[.20,.59]],
 [[.19,.13],[.83,.13],[.43,.92]],
 [[.45,.48],[.22,.29],[.31,.13],[.67,.09],[.80,.25],[.62,.43],[.45,.48],[.19,.67],[.26,.86],[.48,.93],[.77,.83],[.80,.63],[.62,.50],[.45,.48]],
 [[.78,.43],[.58,.56],[.31,.55],[.18,.35],[.31,.14],[.58,.10],[.79,.24],[.79,.52],[.62,.85],[.36,.91]]
 ];
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),sq=x=>x*x;
 let strokes=[];
 if(/^[0-9]$/.test(symbol))strokes=[digits[Number(symbol)]];
 else if(symbol==='dot')strokes=[[[.52,.83],[.52,.83]]];
 else if(symbol==='cross')strokes=[[[.2,.2],[.8,.8]],[[.8,.2],[.2,.8]]];
 else if(symbol==='stroke')strokes=[[[.16,.65],[.82,.35]]];
 else if(symbol==='fragment')strokes=[[[.16,.23],[.60,.17],[.74,.34]]];
 else if(symbol==='scribble')strokes=[Array.from({length:8},()=>[.16+.68*u(),.16+.68*u()])];
 else if(symbol==='two-digits')strokes=[digits[2].map(([x,y])=>[.05+.43*x,y]),digits[7].map(([x,y])=>[.50+.43*x,y])];
 else if(symbol==='erased')strokes=[digits[Math.floor(u()*10)]];
 const opacity=symbol==='erased'?.03+.09*u():shift?.15+.55*u():.50+.43*u(),scale=21+5*u(),tx=19+(u()-.5)*5,ty=18+(u()-.5)*5,slant=(u()-.5)*(shift?.8:.35),angle=(u()-.5)*(shift?.5:.15),radius=symbol==='dot'?1.25+1.4*u():.75+1.25*u(),noise=shift?.018:.007;
 const transform=p=>{let x=(p[0]-.5)*scale,y=(p[1]-.5)*scale;x+=slant*y;return [tx+x*Math.cos(angle)-y*Math.sin(angle),ty+x*Math.sin(angle)+y*Math.cos(angle)]};
 const seg=strokes.flatMap(stroke=>stroke.slice(1).map((p,i)=>[transform(stroke[i]),transform(p)]));
 const dist=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d)):0;return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)};
 return Float32Array.from({length:38*38},(_,i)=>{const x=i%38,y=Math.floor(i/38),d=Math.min(Infinity,...seg.map(([a,b])=>dist(x,y,a,b))),ink=opacity*Math.exp(-sq(Math.max(0,d-radius*.55)/Math.max(.3,radius*.48))/2);return Math.max(0,Math.min(1,.94-(shift?.08:.02)*(x/38)-ink+noise*g()))});
}
function evaluateCNN(classifyHandwriting,handwritingFeatures,infer,gate,weights){
 const cases=[...'0123456789','blank','dot','cross','stroke','fragment','scribble','two-digits','erased'],out={};
 for(const shifted of [false,true]){const key=shifted?'shift':'ordinary',m={digit:{correct:0,wrong:0,review:0},dot:{correct:0,wrong:0,review:0},negative:{accepted:0,rejected:0},negativeByType:{},ungatedDigitTop1:{correct:0,wrong:0},confidentNegativeExamples:[]};for(const [j,symbol] of cases.entries()){const negative=!/^[0-9]$/.test(symbol)&&symbol!=='dot';if(negative)m.negativeByType[symbol]={accepted:0,rejected:0};
 for(let k=0;k<16;k++){const paper=renderCell(symbol,7011+3571*k+7919*j,shifted),r=classifyHandwriting(paper,gate,weights);
 if(negative){const state=r.confident?'accepted':'rejected';m.negative[state]++;m.negativeByType[symbol][state]++;if(r.confident&&m.confidentNegativeExamples.length<8)m.confidentNegativeExamples.push({kind:symbol,seed:7011+3571*k+7919*j,symbol:r.symbol,confidence:+r.confidence.toFixed(4)});continue}
 const c=symbol==='dot'?m.dot:m.digit,truth=symbol==='dot'?'.':symbol;if(!r.confident)c.review++;else if(r.symbol===truth)c.correct++;else c.wrong++;
 if(symbol!=='dot'){const scores=infer(handwritingFeatures(paper).normalized,weights),prediction=String(scores.indexOf(Math.max(...scores)));m.ungatedDigitTop1[prediction===truth?'correct':'wrong']++}
 }}
 out[key]=m;
 }return out;
}
const assets=new URL('../../app/assets/cpas/',import.meta.url),raw=readFileSync(new URL('adapted.f32',assets)),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),weights=Float32Array.from({length:9098},(_,i)=>view.getFloat32(i*4,true)),gate=JSON.parse(readFileSync(new URL('handwriting-gate.json',assets),'utf8'));
console.log(JSON.stringify(evaluateCNN(classifyHandwriting,handwritingFeatures,infer,gate,weights),null,2));
