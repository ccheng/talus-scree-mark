// Approximate native raster front end, sharing the prior NR pixel and HOG routines.
import {ellipseCandidates,adaptive,components} from '../psa-nr/pixels.js';
import {hog324} from '../psa-nr/hog.js';
import {discoverFeatures} from './structure.js';
const quant=(a,p)=>{const q=[...a].sort((a,b)=>a-b),k=(q.length-1)*p,i=Math.floor(k);return q[i]+(q[Math.min(i+1,q.length-1)]-q[i])*(k-i);};
function valid(im,w,h){if(!(im instanceof Uint8Array)||!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<32||Math.max(w,h)>2400||w*h>4000000||im.length!==w*h)throw Error('Expected bounded grayscale raster');}
function sample(im,w,h,x,y,outside=255){if(x<0||x>w-1||y<0||y>h-1)return outside;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=Math.min(i+1,w-1),l=Math.min(j+1,h-1);return (im[j*w+i]*(1-u)+im[j*w+k]*u)*(1-v)+(im[l*w+i]*(1-u)+im[l*w+k]*u)*v;}
const angles=Array.from({length:48},(_,i)=>[Math.cos(i*2*Math.PI/48),Math.sin(i*2*Math.PI/48)]),radii=[0,.25,.50,.68,.78,.90,1,1.1,1.22,1.45,1.65];
function radial(im,w,h,x,y,r){const q=radii.map(k=>angles.map(([u,v])=>sample(im,w,h,x+r*k*u,y+r*k*v)));const bg=quant([0,1,2,9,10].flatMap(i=>q[i]),.8),dark=q.map(a=>a.map(z=>Math.max(0,Math.min(1,(bg-z)/Math.max(bg,50))))),rim=angles.map((_,i)=>Math.max(...dark.slice(4,9).map(a=>a[i]))),mean=a=>a.reduce((s,z)=>s+z,0)/a.length;return [rim.filter(z=>z>.13).length/48,mean(dark.slice(0,3).flat()),mean(dark.slice(9).flat()),mean(rim)];}
export function outlines(im,w,h,{marked=false,minRadius,maxRadius,scaleBasis}={}){valid(im,w,h);const s=scaleBasis??Math.min(w,h),out=[];for(const [x,y,rx,ry] of ellipseCandidates(im,w,h,false,marked&&maxRadius?Math.max(s,Math.ceil((2*maxRadius+3)/.07)):s)){const r0=(rx+ry)/2;if(Math.min(rx,ry)/Math.max(rx,ry)<.67)continue;for(const r of [r0,r0-.6,r0+.6]){if(r<(minRadius??s*.0027)||r>(maxRadius??s*.012))continue;const [c,i,o,k]=radial(im,w,h,x,y,r);if(c>=.65&&o<=.17&&k>=.15&&(i<=.12||marked&&c>=.80&&k>=.24))out.push([x,y,r,c+k-o-(marked?0:i)]);}}const keep=[];for(const p of out.sort((a,b)=>b[3]-a[3]))if(!keep.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<Math.max(2,.65*Math.min(p[2],q[2]))))keep.push(p);return keep;}
function canonical(p,w,h){const a=Float32Array.from(p,v=>v<.10?0:v),nz=Array.from(a).filter(v=>v>0),peak=nz.length?quant(nz,.9):0;if(peak<.025)return new Uint8Array(576);let x0=w,y0=h,x1=-1,y1=-1;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;a[k]=Math.min(1,a[k]/peak);if(a[k]>.3){x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,j);y1=Math.max(y1,j);}}if(x1<0)return new Uint8Array(576);const sw=x1-x0+1,sh=y1-y0+1,s=Math.min(20/sw,20/sh),nw=Math.max(1,Math.round(sw*s)),nh=Math.max(1,Math.round(sh*s)),z=new Uint8Array(576),ox=Math.floor((24-nw)/2),oy=Math.floor((24-nh)/2);for(let j=0;j<nh;j++)for(let i=0;i<nw;i++){const x=x0+Math.max(0,Math.min(sw-1,(i+.5)*sw/nw-.5)),y=y0+Math.max(0,Math.min(sh-1,(j+.5)*sh/nh-.5));z[(oy+j)*24+ox+i]=Math.floor(sample(a,w,h,x,y,0)*255);}return z;}
export function loadBank(meta,bytes){if(meta.dimension!==324||!Array.isArray(meta.labels)||meta.labels.length>1000||meta.labels.some(c=>!/^[0-9A-E]$/.test(c))||bytes.byteLength!==meta.labels.length*324*4)throw Error('Invalid bank');const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),features=new Float32Array(bytes.byteLength/4);for(let i=0;i<features.length;i++){features[i]=v.getFloat32(i*4,true);if(!Number.isFinite(features[i]))throw Error('Invalid feature');}return {labels:meta.labels,features};}
function classify(f,bank){const best=new Map();for(let i=0;i<bank.labels.length;i++){let d=0;for(let j=0;j<324;j++){const z=f[j]-bank.features[i*324+j];d+=z*z;}const c=bank.labels[i];if(d<(best.get(c)??Infinity))best.set(c,d);}const rank=[...best].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));return [rank[0][0],Math.sqrt(rank[0][1]),Math.sqrt(rank[1][1])-Math.sqrt(rank[0][1])];}
export function glyphs(im,w,h,bank,{scaleBasis}={}){valid(im,w,h);const s=scaleBasis??Math.min(w,h),bw=adaptive(im,w,h,Math.max(15,Math.floor(s*.025/2)*2+1),7),out=[];components(bw,w,h,1,true,(x,y,x1,y1,area)=>{const ww=x1-x+1,hh=y1-y+1;if(hh<s*.008||hh>s*.04||ww/hh<.13||ww/hh>1.15||area/(ww*hh)<.12||area/(ww*hh)>.9||x===0||y===0)return;if(out.length>=1400)throw Error('Glyph limit');const patch=[];for(let j=Math.max(0,y-2);j<Math.min(h,y+hh+2);j++)for(let i=Math.max(0,x-2);i<Math.min(w,x+ww+2);i++)patch.push(im[j*w+i]);const bg=quant(patch,.9),p=new Float32Array(ww*hh);for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)p[j*ww+i]=Math.max(bg-im[(y+j)*w+x+i],0)/255;const f=hog324(canonical(p,ww,hh));out.push([x+ww/2,y+hh/2,ww,hh,x,y,...classify(f,bank)]);});return out;}
export function discoverNative(im,w,h,bank,nr=[]){valid(im,w,h);const pts=outlines(im,w,h),g=glyphs(im,w,h,bank);return {...discoverFeatures(pts,g,nr),outlines:pts,observations:{outlines:pts.length,glyphs:g.length}};}

export function classifyIsolatedDigit(im,w,h,bank){
 valid(im,w,h);
 const bg=quant(im,.85),ink=Float32Array.from(im,v=>Math.max(0,bg-v)/255);
 const mass=ink.filter(v=>v>.18).length;
 if(bg<90||mass<.012*w*h||mass>.44*w*h)return null;
 const [symbol,distance,margin]=classify(hog324(canonical(ink,w,h)),bank);
 return /^[0-9]$/.test(symbol)&&distance<1.42&&margin>.12?{symbol,distance,margin}:null;
}
let bankPromise;
export function isolatedDigitBank(){
 bankPromise??=Promise.all(['glyph-bank.json','glyph-bank.f32'].map(async(file,i)=>{
   const response=await fetch(new URL('../../assets/psa-mc/'+file,import.meta.url));
   if(!response.ok)throw Error('PSA digit bank unavailable');return i===0?response.json():response.arrayBuffer();
 })).then(async([meta,bytes])=>{
   const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
   if(hex(await crypto.subtle.digest('SHA-256',bytes))!=='7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'||hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(meta.labels.join(''))))!=='59e8beda9dba535847a043cc1b5dde2e03ce2389511b05b4b827d139a0576905')throw Error('PSA digit bank integrity failure');
   return loadBank(meta,new Uint8Array(bytes));
 }).catch(()=>{bankPromise=undefined;return null;});
 return bankPromise;
}
