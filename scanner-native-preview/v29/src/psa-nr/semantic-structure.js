// Separate evidence from digit lattice. Never promotes a proposal to accepted.
const med=a=>{const z=[...a].sort((x,y)=>x-y);return z.length?(z[(z.length-1)>>1]+z[z.length>>1])/2:NaN};
const at=(m,c,r)=>[m[0][0]+c*m[1][0]+r*m[2][0],m[0][1]+c*m[1][1]+r*m[2][1]];
function raster(im,w,h,x,y){if(x<0||y<0||x>=w-1||y>=h-1)return NaN;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;return (im[j*w+i]*(1-u)+im[j*w+i+1]*u)*(1-v)+(im[(j+1)*w+i]*(1-u)+im[(j+1)*w+i+1]*u)*v}
export function corroborateStructure(im,w,h,grid){
 if(grid.status!=='provisional')return grid;
 const m=grid.affine,p=Math.min(...grid.pitch),atPixel=(c,r)=>raster(im,w,h,...at(m,c,r));
 function edge(c,r,vertical){const v=atPixel(c,r),a=vertical?atPixel(c-.075,r):atPixel(c,r-.075),b=vertical?atPixel(c+.075,r):atPixel(c,r+.075);return [v,a,b].every(Number.isFinite)?(Math.min(a,b)-v)/255:NaN}
 function line(a,b,f){const values=Array.from({length:25},(_,i)=>f(a+(b-a)*(i+.5)/25));return values.every(Number.isFinite)?values.filter(x=>x>.11).length/values.length:0}
 let best=null;
 // Search writing-box placement independently, within bounded offsets from the digit lattice.
 for(let offset=-.16;offset<=.161;offset+=.08)for(let width=.88;width<=1.121;width+=.06)for(let bottom=-1.05;bottom>=-2.201;bottom-=.10)for(let ht=.65;ht<=1.951;ht+=.10){
  const left=1.5-2*width+offset,right=left+4*width,top=bottom-ht;
  const across=[top,bottom].map(r=>line(left,right,c=>Math.max(...[-.04,0,.04].map(t=>edge(c,r+t,false)))));
  if(Math.min(...across)<.60)continue;
  const vertical=Array.from({length:5},(_,i)=>line(top,bottom,r=>Math.max(...[-.04,0,.04].map(t=>edge(left+i*width+t,r,true)))));
  const minimum=Math.min(...across,...vertical),score=(across.reduce((a,b)=>a+b,0)+vertical.reduce((a,b)=>a+b,0))/7;
  if(minimum>=.60&&(!best||score>best.score))best={left,right,top,bottom,score,minimum,cells:Array.from({length:4},(_,i)=>[at(m,left+i*width,top),at(m,left+(i+1)*width,bottom)])};
 }
 function dot(c,r,rad){
  const xy=at(m,c,r),a=[],b=[],rim=[];
  for(let i=0;i<24;i++){let t=i*Math.PI/12,dx=Math.cos(t),dy=Math.sin(t),v=raster(im,w,h,xy[0]+rad*dx,xy[1]+rad*dy),out=raster(im,w,h,xy[0]+1.30*rad*dx,xy[1]+1.30*rad*dy),mid=raster(im,w,h,xy[0]+.5*rad*dx,xy[1]+.5*rad*dy);if(![v,out,mid].every(Number.isFinite))return null;rim.push((out-v)/255);a.push(mid);b.push(out)}
  const core=raster(im,w,h,...xy);const ring=med(rim),dot=(med(a)-core)/255;
  return {x:xy[0],y:xy[1],radius:rad,ring,dot,score:ring+dot,c,r};
 }
 const ds=[0,1,2,3].map(c=>{let best=null;for(let dx=-.12;dx<=.121;dx+=.06)for(let r=-.55;r>=-1.451;r-=.075)for(const k of [.19,.23,.27,.31,.35,.39,.43]){const q=dot(c+dx,r,k*p);if(q&&q.ring>.10&&q.dot>.11&&(!best||q.score>best.score))best=q}return best});
 const decimalSupported=!!ds[1]&&!!ds[2]&&!ds[0]&&!ds[3]&&Math.abs(ds[1].r-ds[2].r)<.20;
 return {...grid,header:best,headerVerified:!!best,decimalEvidence:ds,decimalSupported,completeStructuralProposal:!!best&&decimalSupported,automaticAcceptance:false};
}