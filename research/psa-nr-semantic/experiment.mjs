
export function experiment({fonts,classify,bitmap,discoverSemantic,reconstruct}){
 const cases=[],classRows=[];
 for(let f=0;f<fonts.length;f++)for(let d=0;d<10;d++){const aspect=fonts[f][2*d],mask=bitmap(fonts[f][2*d+1]);classRows.push({f,d,...classify(mask,8,12,aspect)})}
 const scenarios=['clean','no-rings','broken-rings','missing-glyphs','skew','permuted','five-columns','clutter','no-grid'];
 for(let f=0;f<fonts.length;f++)for(const scenario of scenarios){
  const w=242,h=482,im=new Uint8Array(w*h).fill(243),ox=37,oy=62,dx=scenario==='five-columns'?40:54,dy=43,shear=scenario==='skew'?2.1:.3,cols=scenario==='five-columns'?5:4,truth=[];
  function put(x,y,val){x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)im[y*w+x]=Math.min(im[y*w+x],val)}
  function glyph(x,y,d){const a=fonts[f][d*2],b=bitmap(fonts[f][d*2+1]),hh=22,ww=Math.round(hh*a);for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)if(b[Math.min(11,Math.floor(j*12/hh))*8+Math.min(7,Math.floor(i*8/ww))])put(x+i-ww/2,y+j-hh/2,30)}
  function ring(x,y,r,broken){for(let j=-r-1;j<=r+1;j++)for(let i=-r-1;i<=r+1;i++)if(Math.abs(Math.hypot(i,j)-r)<.8&&(!broken||Math.sin(Math.atan2(j,i)*3)>.1))put(x+i,y+j,80)}
  if(scenario!=='no-grid'){
   for(let r=0;r<10;r++)for(let c=0;c<cols;c++){const x=ox+c*dx+shear*r,y=oy+r*dy+c*.5;truth.push([x,y]);
    if(scenario!=='missing-glyphs'||(r+c*3)%5!==0)glyph(x,y,scenario==='permuted'?(r===3?7:r===7?3:r):r);
    if(scenario!=='no-rings')ring(x,y,16,scenario==='broken-rings');
   }
   for(const c of [1,2]){const x=ox+c*dx,y=oy-34;ring(x,y,12,false);for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(i*i+j*j<=4)put(x+i,y+j,30)}
   if(scenario==='clutter')for(let i=0;i<10;i++)glyph(12+(i%2)*216,30+i*42,(i*3)%10);
  }
  const q=discoverSemantic(im,w,h,classify),positive=!['permuted','five-columns','no-grid'].includes(scenario);
  const errors=q.centers&&cols===4?truth.map((p,i)=>Math.hypot(p[0]-q.centers[i][0],p[1]-q.centers[i][1])):null;
  cases.push({font:f,scenario,positive,status:q.status,reason:q.reason??null,matched:q.matched??0,rings:q.ringsObserved??0,decimalSupported:q.decimalSupported??false,meanError:errors?errors.reduce((a,b)=>a+b,0)/errors.length:null,maxError:errors?Math.max(...errors):null,automaticAcceptance:q.automaticAcceptance??false});
 }
 return {classRows,cases};
}
