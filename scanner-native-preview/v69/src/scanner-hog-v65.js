import {hog324} from './psa-nr/hog.js';
import {grayAt} from './omr-image.js';

// Shared by training and inference. Use the original dimensions for geometry.
export function features(box,normal){
 const {width:w,height:h,pixels}=box,{paper,background:bg}=normal;
 const glyph=new Uint8Array(576),g={width:38,height:38,values:paper};
 for(let j=0;j<24;j++)for(let i=0;i<24;i++)
  glyph[24*j+i]=Math.round(255-grayAt(g,(i+.5)*38/24-.5,(j+.5)*38/24-.5));
 const hog=hog324(glyph);
 let l=w,t=h,r=-1,b=-1,n=0,m=0,cx=0,cy=0,peak=0;
 const rows=new Set(),cols=new Set();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(Math.min(x,w-1-x)<.1*w||Math.min(y,h-1-y)<.1*h)continue;
  const v=bg-pixels[y*w+x];
  if(v<25)continue;
  n++;m+=v;cx+=x*v;cy+=y*v;peak=Math.max(peak,v);
  rows.add(y);cols.add(x);
  l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
 }
 const a=n?r-l+1:0,d=n?b-t+1:0;
 return Float32Array.from([...hog,a/w,d/h,a/(a+d||1),n/(w*h),n/(a*d||1),
  cx/((m||1)*w),cy/((m||1)*h),peak/255,m/((n||1)*255),rows.size/h,cols.size/w,
  n?l/w:0,n?t/h:0,Number(normal.kind==='blank'),Number(normal.kind==='small'),Number(normal.kind==='uncertain')]);
}
