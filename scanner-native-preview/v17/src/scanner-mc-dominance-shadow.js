// v14 shadow measurements; v15 operational qualification is separate.
// The scalar score and geometry are the existing independent MC reader's.
import { grayAt } from './omr-image.js';
export const mcRecoveryThresholds=Object.freeze({strongest:.60,separation:.45,dominance:.60,rival:.35,spatialWinnerCoverage:.60,spatialRivalCoverage:.65,spatialRivalSpread:.14,lightRival:.20,lightCoverage50:.05,lightCoverage75:.01,additionalRival:.144});
const clamp=x=>Math.max(0,Math.min(1,x));
const offsets=[];
for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)if(Math.hypot(i,j)<=6)offsets.push([i*.11,j*.11]);
export function spatialMcFeatures(gray,c){
 const p=c?.evidence?.source,r=c?.evidence?.sourceRadius,q=c?.quality;
 if(!gray||!p||!q?.usable||![p.x,p.y,r,q.background,q.contrast].every(Number.isFinite)||r<2.5||q.contrast<=0)return null;
 const samples=offsets.map(([u,v])=>grayAt(gray,p.x+u*r,p.y+v*r));
 if(samples.some(x=>!Number.isFinite(x)))return null;
 const a=samples.map(x=>clamp((q.background-x)/q.contrast)),n=a.length,mean=a.reduce((s,x)=>s+x,0)/n;
 const coverage=t=>a.filter(x=>x>=t).length/n;
 return {mean,spread:Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/n),coverage20:coverage(.20),coverage50:coverage(.50),coverage75:coverage(.75)};
}
export function evaluateMcRecovery(gray,reading,primary){
 const scores=reading?.choices??[],spatial=scores.map(c=>({symbol:c.symbol,features:spatialMcFeatures(gray,c)}));
 const base={status:'not-applicable',candidate:null,absolute:false,relative:false,capped:false,spatial:false,separation:null,dominance:null,strongest:null,rival:null,spatialFeatures:spatial};
 if(!reading||primary?.recognitionTrace?.unobservable||scores.length<2||scores.some(c=>!Number.isFinite(c.score)||!c.quality?.usable))return {...base,status:'unavailable'};
 const ranked=[...scores].sort((a,b)=>b.score-a.score),h=ranked[0],l=ranked[1],delta=h.score-l.score,dominance=h.score>0?delta/h.score:null;
 const values={...base,strongest:h.score,rival:l.score,separation:delta,dominance};
 if(!reading.review||!reading.reasons?.some(r=>r==='multiple-marks'||r==='competing-mark'))return values;
 // Preserve any decisive CP29 disagreement; the shadow cannot use answer keys.
 if(primary?.review===false&&(primary.status!=='single'||primary.rawText!==h.symbol))return {...values,status:'control-disagreement'};
 const t=mcRecoveryThresholds,absolute=h.score>=t.strongest&&delta>=.50;
 const relative=h.score>=t.strongest&&delta>=t.separation&&dominance>=t.dominance;
 const capped=relative&&l.score<=t.rival;
 const hf=spatial.find(v=>v.symbol===h.symbol)?.features,lf=spatial.find(v=>v.symbol===l.symbol)?.features;
 const spatialPass=!!(capped&&hf&&lf&&hf.coverage50>=t.spatialWinnerCoverage&&lf.coverage20<=t.spatialRivalCoverage&&lf.spread>=t.spatialRivalSpread);
 return {...values,status:capped?(spatialPass?'spatial-candidate':'scalar-candidate'):'rejected',candidate:capped?h.symbol:null,absolute,relative,capped,spatial:spatialPass};
}

// Only a previously rejected scanner MC response can qualify. No key values,
// correctness, or student scores are available to this function.
export function qualifyMcRecovery(recovery,reading){
 const fail=reason=>({accepted:false,method:null,reason});
 if(!recovery?.capped||!recovery.candidate||!reading?.review)return fail('not-eligible');
 const ranked=[...reading.choices].sort((a,b)=>b.score-a.score);
 const t=mcRecoveryThresholds;
 if(ranked.length<2||ranked[0].symbol!==recovery.candidate||ranked.some(c=>!Number.isFinite(c.score)||!c.quality?.usable))return fail('unavailable');
 if(ranked.slice(2).some(c=>c.score>t.additionalRival))return fail('additional-rival');
 const hf=recovery.spatialFeatures.find(v=>v.symbol===ranked[0].symbol)?.features;
 const lf=recovery.spatialFeatures.find(v=>v.symbol===ranked[1].symbol)?.features;
 if(!hf||!lf||![hf.coverage50,lf.coverage50,lf.coverage75,lf.coverage20,lf.spread].every(Number.isFinite))return fail('spatial-unavailable');
 if(hf.coverage50<t.spatialWinnerCoverage)return fail('winner-coverage');
 const light=ranked[1].score<=t.lightRival&&lf.coverage50<=t.lightCoverage50&&lf.coverage75<=t.lightCoverage75;
 const patchy=lf.coverage20<=t.spatialRivalCoverage&&lf.spread>=t.spatialRivalSpread;
 return light?{accepted:true,method:'light-residual',reason:'dominant-mark-recovery'}:patchy?{accepted:true,method:'patchy-residual',reason:'dominant-mark-recovery'}:fail('spatial-rejected');
}
