// RRE-14 score-domain falsification, research only.
import {adaptiveResponse,posteriorGroup} from './engine.mjs';
function median(a){if(!a.length)return 0;const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]}
function nullModel(rows){const v=rows.flatMap(row=>[...row.scores].sort((a,b)=>a-b).slice(0,Math.max(1,row.scores.length-2)));const center=median(v),sigma=Math.max(.026,1.4826*median(v.map(x=>Math.abs(x-center))));return {center,sigma}}
function runBenchmark(adaptiveResponse,posteriorGroup,nullModel){
  // Independent score-domain stress generator; not an image benchmark.
  const scenarios=[
    {name:'ordinary',mix:[.15,.80,.05],amp:.22,noise:.018,offset:.018,ghost:0},
    {name:'blank-heavy',mix:[.80,.18,.02],amp:.22,noise:.018,offset:.018,ghost:0},
    {name:'all-blank',mix:[1,0,0],amp:.22,noise:.018,offset:.018,ghost:0},
    {name:'weak-marks',mix:[.15,.80,.05],amp:.075,noise:.018,offset:.018,ghost:0},
    {name:'erasure-ghosts',mix:[.35,.60,.05],amp:.22,noise:.018,offset:.018,ghost:.065},
    {name:'large-local-offset',mix:[.15,.80,.05],amp:.22,noise:.025,offset:.070,ghost:0},
    {name:'triple-marks',mix:[.10,.70,.10],amp:.22,noise:.018,offset:.018,ghost:0}
  ];
  function sheet(s,seed){let x=seed>>>0;const u=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return (x+.5)/4294967296};const gauss=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
    const rows=[],truth=[];
    for(let i=0;i<60;i++){
      const n=i%2===0?4:10,p=u(),count=p<s.mix[0]?0:p<s.mix[0]+s.mix[1]?1:p<s.mix[0]+s.mix[1]+s.mix[2]?2:3;
      const indices=[];while(indices.length<count){const j=Math.floor(u()*n);if(!indices.includes(j))indices.push(j)}indices.sort((a,b)=>a-b);
      const common=s.offset*gauss(),scores=Array.from({length:n},(_,j)=>common+s.noise*gauss()+(indices.includes(j)?Math.max(.015,s.amp*(.6+.8*u())):0));
      if(s.ghost&&count===0)scores[Math.floor(u()*n)]+=s.ghost*(.5+u());
      rows.push({id:'row'+i,scores});truth.push(indices);
    }return {results:rows,truth};
  }
  const methods={
    'v4':f=>({results:f.results.map(r=>posteriorGroup(r.scores,nullModel(f.results)))}),
    'em026':f=>adaptiveResponse(f,{sigmaFloor:.026,blank:.90}),
    'em018':f=>adaptiveResponse(f,{sigmaFloor:.018,blank:.90}),
    'em018strict':f=>adaptiveResponse(f,{sigmaFloor:.018,blank:.95}),
    'em018fixed':f=>adaptiveResponse(f,{sigmaFloor:.018,blank:.90,pseudoCount:1e9})
  };
  const output={};
  for(const s of scenarios){output[s.name]={};for(const name of Object.keys(methods))output[s.name][name]={correct:0,wrong:0,review:0,falseBlank:0,falseMark:0,wrongSet:0,wrongMultiple:0};for(let k=0;k<12;k++){const f=sheet(s,140031+7919*k);for(const [name,method] of Object.entries(methods)){const q=method({results:f.results}),m=output[s.name][name];for(let i=0;i<q.results.length;i++){const r=q.results[i],t=f.truth[i];if(r.state==='review'){m.review++;continue}const a=r.state==='single'?[r.index]:r.state==='multiple'?r.indices:[];if(a.join(',')===t.join(',')){m.correct++;continue}m.wrong++;if(a.length===0)m.falseBlank++;else if(t.length===0)m.falseMark++;else m.wrongSet++;if(r.state==='multiple')m.wrongMultiple++;}}}}
  return output;
}
console.log(JSON.stringify(runBenchmark(adaptiveResponse,posteriorGroup,nullModel),null,2));
