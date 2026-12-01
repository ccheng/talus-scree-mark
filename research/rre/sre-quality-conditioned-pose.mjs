// RRE-23e/g: quality-conditioned geometry provider mixtures. Experimental, not an identity gate.
function qualityPose(f,api,models){
 const witnesses=[],wrapped={...api,shadowMatch:(...a)=>{const q=api.shadowMatch(...a);witnesses.push(q?.continuous??null);return q;}};
 const s=api.translationEvidence(wrapped,()=>f,0,f.family,f.condition,null);
 const clamp=x=>Math.max(0,Math.min(1,x));
 // Continuous quality derived from existing SRE .78 peak / .045 margin checks.
 // Deliberately broad ramps, no fitted or calibrated reliability claim.
 const qualities=witnesses.map(w=>w?clamp((w.peak-.60)/.30)*clamp(w.peakMargin/.045)*(w.boundary?.25:1):0);
 const alpha=qualities.reduce((a,b)=>a+b,0)/Math.max(1,s.siteCount);
 const joint=models.joint.predict(s).p,ring=models.ring.predict(s).p,print=models.print.predict(s).p;
 const norm=a=>{const t=a.reduce((s,v)=>s+v,0);return a.map(x=>x/t);};
 const mixture=norm(joint.map((p,i)=>alpha*p+(1-alpha)*ring[i]));
 const geometric=norm(joint.map((p,i)=>Math.exp(alpha*Math.log(Math.max(p,1e-300))+(1-alpha)*Math.log(Math.max(ring[i],1e-300)))));
 return {s,alpha,qualities,distributions:{joint,ring,print,mixture,geometric}};
}
function poseMetrics(s,p,truth){
 const mean=[0,0];for(let i=0;i<p.length;i++){mean[0]+=s.candidates[i].dx*p[i];mean[1]+=s.candidates[i].dy*p[i];}
 const within=r=>p.reduce((a,v,i)=>a+(Math.hypot(s.candidates[i].dx-truth[0],s.candidates[i].dy-truth[1])<=r?v:0),0);
 return {mean,meanError:Math.hypot(mean[0]-truth[0],mean[1]-truth[1]),massWithinOne:within(1),edgeMass:p.reduce((a,v,i)=>a+(Math.abs(s.candidates[i].dx)===3||Math.abs(s.candidates[i].dy)===3?v:0),0)};
}
function maskPrinted(f,fraction){
 const {width:w,height:h,pixels}=f.photo,copy=new Uint8ClampedArray(pixels);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<w*fraction&&!f.profile.components.some(b=>x>=b.bounds.x-8&&x<=b.bounds.x+b.bounds.width+8&&y>=b.bounds.y-8&&y<=b.bounds.y+b.bounds.height+8)){const k=(y*w+x)*4;copy[k]=copy[k+1]=copy[k+2]=245;}
 return {...f,photo:{width:w,height:h,pixels:copy},condition:"mask-"+fraction};
}
export {qualityPose,poseMetrics,maskPrinted};
