export function checkStructures({fonts,classify,bitmap,discoverSemantic,corroborateStructure}){
 const cases=[];
 for(let f=0;f<fonts.length;f++)for(const scenario of ['complete','no-digit-rings','missing-header','missing-dot','extra-dot','different-header','skew']){
 const w=254,h=560,im=new Uint8Array(w*h).fill(247),ox=39+f*2,oy=137,dx=53,dy=43,shear=scenario==='skew'?1.5:0.2,uy=.6;
 const at=(c,r)=>[ox+c*dx+r*shear,oy+c*uy+r*dy];
 function put(x,y,v){x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)im[y*w+x]=Math.min(v,im[y*w+x])}
 function line(a,b){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2);for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;put(x,y,35);put(x+.5,y,35);put(x,y+.5,35)}}
 function ring(x,y,r){for(let j=-r-1;j<=r+1;j++)for(let i=-r-1;i<=r+1;i++)if(Math.abs(Math.hypot(i,j)-r)<1)put(x+i,y+j,65)}
 function glyph(x,y,d){const a=fonts[f][d*2],b=bitmap(fonts[f][d*2+1]),hh=22,ww=Math.round(hh*a);for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)if(b[Math.min(11,Math.floor(j*12/hh))*8+Math.min(7,Math.floor(i*8/ww))])put(x+i-ww/2,y+j-hh/2,25)}
 for(let r=0;r<10;r++)for(let c=0;c<4;c++){const [x,y]=at(c,r);glyph(x,y,r);if(scenario!=='no-digit-rings')ring(x,y,16)}
 const dots=scenario==='missing-dot'?[1]:scenario==='extra-dot'?[0,1,2]:[1,2],decTruth=[];
 for(const c of dots){const [x,y]=at(c,-.90);decTruth.push([x,y]);ring(x,y,11);for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(i*i+j*j<=4)put(x+i,y+j,20)}
 if(scenario!=='missing-header'){const n=scenario==='different-header'?3:4,ww=4/n,left=-.5,top=-2.80,bot=-1.75;
 for(let c=0;c<=n;c++)line(at(left+c*ww,top),at(left+c*ww,bot));
 for(const r of [top,bot])line(at(left,r),at(left+4,r))}
 const initial=discoverSemantic(im,w,h,classify),q=corroborateStructure(im,w,h,initial);
 const d=q.decimalSupported?decTruth.map((v,i)=>Math.hypot(v[0]-q.decimalEvidence[i+1].x,v[1]-q.decimalEvidence[i+1].y)):null;
 cases.push({font:f,scenario,expectedComplete:['complete','no-digit-rings','skew'].includes(scenario),grid:q.status,header:!!q.headerVerified,decimal:!!q.decimalSupported,complete:!!q.completeStructuralProposal,maxDecimalError:d?Math.max(...d):null,automaticAcceptance:q.automaticAcceptance??false});
 }
 return cases;
}