import assert from 'node:assert/strict';
import {recoverLattice} from './lattice.mjs';
// Fixed, deterministic mock fixture; not photographic qualification.
function fixture({x=30,y=25,dx=15,dy=12,sx=0,sy=0,rows=10,cols=4,kind='grid',noise=0,fade=1,decimal=true}={}){
 const w=240,h=390,im=new Uint8Array(w*h),b={x:x-9,y:y-42,width:Math.ceil(3*dx+26),height:Math.ceil(Math.max(9,rows-1)*dy+57)};
 b.y=Math.max(0,b.y);b.height=Math.min(h-b.y,b.height);const centers=[];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)im[j*w+i]=Math.max(0,Math.min(255,232+(noise?Math.round(noise*Math.sin(i*79+j*31)):0)-j*.06));
 function ring(X,Y,r,a=1){for(let j=Math.floor(Y-r-2);j<=Math.ceil(Y+r+2);j++)for(let i=Math.floor(X-r-2);i<=Math.ceil(X+r+2);i++){if(i<0||i>=w||j<0||j>=h)continue;let d=Math.abs(Math.hypot(i-X,j-Y)-r),v=Math.max(0,1-d/1.2)*175*a;im[j*w+i]=Math.max(0,im[j*w+i]-v)}}
 if(kind==='grid'){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const X=x+c*dx+r*sx,Y=y+r*dy+c*sy;ring(X,Y,Math.min(dx,dy)*(r===0?.29:.43),fade);centers.push([X,Y])}if(decimal)for(const c of [1,2])ring(x+c*dx-sx,y-dy+c*sy,Math.min(dx,dy)*.22,fade)}
 if(kind==='lines'){for(let j=b.y+5;j<b.y+b.height-4;j+=12)for(let i=b.x+3;i<b.x+b.width-3;i++)im[j*w+i]=25;}
 return {im,w,h,b,centers};
}
const tests=[['normal',{y:85}],['translated vertical',{x:155,y:235}],['skew',{y:90,sx:.22,sy:-.3}],['noise and fade',{x:95,y:110,noise:12,fade:.65}],['nine rows',{y:90,rows:9}],['three columns',{y:90,cols:3}],['blank',{y:90,kind:'blank'}],['lines',{y:90,kind:'lines'}],['eleven rows',{y:90,rows:11}],['missing decimals',{y:90,decimal:false}]];
let prior=null;for(const [name,opts] of tests){const f=fixture(opts),t=performance.now(),r=recoverLattice(f.im,f.w,f.h,f.b,{prior});if(name==='normal'&&r.status==='review-only')prior=r;const err=r.centers&&f.centers.length===40?Math.max(...r.centers.map((c,i)=>Math.hypot(c.x-f.centers[i][0],c.y-f.centers[i][1]))):null;console.log(JSON.stringify({name,status:r.status,reason:r.reason,score:r.score,maxError:err,decimals:r.decimals?.filter(Boolean).length,ms:Math.round(performance.now()-t)}));assert.notEqual(r.automaticAcceptance,true);if(r.status==='review-only')assert.equal(r.centers.length,40);if(tests.findIndex(v=>v[0]===name)<4){assert.equal(r.status,'review-only');assert.ok(err<1.5);assert.equal(r.decimals.filter(Boolean).length,2)}else assert.equal(r.status,'unresolved');}
