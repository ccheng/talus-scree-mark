// RRE-18–20: patch morphology and data-efficient learned fusion, research only.
import {readFileSync} from 'node:fs';
import {completionFeatures,backgroundStrip} from '../../app/src/cpas-recognition/spatial.js';
import {createPredictor} from '../../app/src/cpas-recognition/forest.js';
function generate(seed,n,shift=false){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),sq=x=>x*x;
 const out=[],clamp=v=>Math.max(0,Math.min(255,v));
 for(let k=0;k<n;k++){
  const kind=k%5,label=kind>=2?1:0,nr=(k%2)===0,angle=2*Math.PI*u(),dx=(u()-.5)*(shift?.30:.14),dy=(u()-.5)*(shift?.30:.14),cx=(u()-.5)*.45,cy=(u()-.5)*.45,amp=kind===0?0:kind===1?.06+.14*u():kind===2?.07+.15*u():kind===3?.24+.32*u():.55+.35*u(),bg=190+65*u(),tiltX=(u()-.5)*(shift?40:16),tiltY=(u()-.5)*(shift?40:16);
  const ref=new Float32Array(1681),obs=new Float32Array(1681);
  for(let i=0;i<1681;i++){const x=(i%41-20)/12,y=(Math.floor(i/41)-20)/12,rx=x-dx,ry=y-dy;
   const outline=(a,b)=>.68*Math.exp(-sq((Math.hypot(a,b)-1)/.065)/2);
   const printed=(a,b)=>nr?(.42*Math.exp(-sq((a+.13)/.045)/2)*Number(Math.abs(b)<.44)+.28*Math.exp(-sq((b-.31)/.05)/2)*Number(Math.abs(a)<.23)):0;
   const X=(rx-cx)*Math.cos(angle)+(ry-cy)*Math.sin(angle),Y=-(rx-cx)*Math.sin(angle)+(ry-cy)*Math.cos(angle);
   const fill=Math.exp(-(Math.hypot(X/(kind===3?.50:.83),Y/.72)**6));
   const ghost=shift?(.35+.65*u())*fill:(.15+.85*(Math.sin(31*X+12*Y)>0?1:0))*Math.exp(-(Math.hypot(X/.86,Y/.73)**4));
   const mark=amp*(kind===1?ghost:fill)*(.82+.18*u());
   const smear=shift?.035*Math.exp(-sq((ry-.3)/.18))*Math.exp(-sq((rx+.2)/.8)):0;
   ref[i]=clamp(250*(1-Math.min(.9,outline(x,y)+printed(x,y))));
   obs[i]=clamp((bg+tiltX*x+tiltY*y)*(1-Math.min(.97,outline(rx,ry)+printed(rx,ry)+mark+smear))+(shift?4:2)*g());
  }
  out.push({kind,label,nr,ref,obs});
 }return out;
}
function fitLogistic(rows,idx,epochs=500){
 const m=idx.map(i=>rows.reduce((a,r)=>a+r.f[i],0)/rows.length),sd=idx.map((i,j)=>Math.max(.01,Math.sqrt(rows.reduce((a,r)=>a+(r.f[i]-m[j])**2,0)/rows.length)));
 const vec=r=>[1,...idx.map((i,j)=>Math.max(-8,Math.min(8,(r.f[i]-m[j])/sd[j])))],data=rows.map(r=>({x:vec(r),y:r.label})),w=Array(idx.length+1).fill(0),sig=z=>1/(1+Math.exp(-Math.max(-35,Math.min(35,z))));
 for(let e=0;e<epochs;e++){const grad=Array(w.length).fill(0);for(const d of data){const p=sig(w.reduce((a,b,i)=>a+b*d.x[i],0)),err=p-d.y;for(let j=0;j<w.length;j++)grad[j]+=err*d.x[j]}for(let j=0;j<w.length;j++)w[j]-=.12*(grad[j]/data.length+(j?.012*w[j]:0))}
 return r=>w.reduce((a,b,i)=>a+b*vec(r)[i],0);
}
function experimentB(completionFeatures,backgroundStrip,predict){
 const prepare=(seed,n,shift)=>generate(seed,n,shift).map(r=>{const f=Array.from(completionFeatures(r.obs,r.ref,backgroundStrip(3),r.nr)),p=predict(f);return {kind:r.kind,label:r.label,p,f:[...f,...p]}});
 const train=prepare(8201,400,false),cal=prepare(8503,200,false),same=prepare(9127,300,false),shift=prepare(9239,300,true);
 const morph=Array.from({length:train[0].f.length-3},(_,i)=>i),full=Array.from({length:train[0].f.length},(_,i)=>i);
 const models={ink:fitLogistic(train,[6]),morphology:fitLogistic(train,morph),joint:fitLogistic(train,full),forest:r=>Math.log(Math.max(.001,r.p[2])/Math.max(.001,1-r.p[2]))};
 const sigmoid=z=>1/(1+Math.exp(-Math.max(-35,Math.min(35,z))));
 const nll=(data,score,t)=>data.reduce((a,r)=>{const p=Math.max(1e-8,Math.min(1-1e-8,sigmoid(score(r)/t)));return a-(r.label?Math.log(p):Math.log(1-p))},0)/data.length;
 const out={train:train.length,cal:cal.length,features:morph.length,same:{},shift:{},temperatures:{}};
 for(const [name,score] of Object.entries(models)){const t=[.5,.7,1,1.4,2,3,4].sort((a,b)=>nll(cal,score,a)-nll(cal,score,b))[0];out.temperatures[name]=t;
  for(const [label,data] of [["same",same],["shift",shift]]){const r={n:data.length,nll:+nll(data,score,t).toFixed(4),brier:0,policies:{}};
   const ps=data.map(d=>sigmoid(score(d)/t));r.brier=+(data.reduce((a,d,i)=>a+(ps[i]-d.label)**2,0)/data.length).toFixed(4);
   for(const threshold of [.90,.95,.99]){const m={correct:0,wrong:0,review:0,falseBlank:0,falseMark:0,ghostFalseMark:0,weakFalseBlank:0};data.forEach((d,i)=>{const p=ps[i];if(p<threshold&&p>1-threshold){m.review++;return}const a=Number(p>=threshold);if(a===d.label){m.correct++;return}m.wrong++;if(a){m.falseMark++;if(d.kind===1)m.ghostFalseMark++}else{m.falseBlank++;if(d.kind===2)m.weakFalseBlank++}});r.policies[threshold]=m}out[label][name]=r;
  }
 }return out;
}
const assets=new URL('../../app/assets/cpas/',import.meta.url);const predict=createPredictor(JSON.parse(readFileSync(new URL('completion-native.json',assets),'utf8')),new Uint8Array(readFileSync(new URL('completion.bin',assets))));
console.log(JSON.stringify(experimentB(completionFeatures,backgroundStrip,predict),null,2));
