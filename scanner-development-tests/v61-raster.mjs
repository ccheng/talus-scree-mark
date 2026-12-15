export function raster(offset=0,frames=true){
 const width=1635,height=1980,values=new Uint8Array(width*height).fill(250);
 const put=(x,y,v=15)=>values[(y+offset)*width+x+offset]=v;
 function disk(x,y,r,filled){
  for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
   const d=Math.hypot(u,v);
   if(d<=r&&(d>=r-1.6||filled))put(x+u,y+v);
  }
 }
 for(let i=0;i<17;i++)for(let j=0;j<4;j++)
  disk(180+320*Math.floor(i/9)+42*j,240+50*(i%9),9,j===(i+offset+4)%4);
 for(const [n,X] of [840,1150].entries()){
  for(let k=-1;k<=9;k++)for(let j=0;j<4;j++){
   if(k<0&&(j===0||j===3))continue;
   disk(X+36*j,480+30*k,k===-1?8:11,k===(n===0?[2,-1,2,2]:[3,9,7,1])[j]);
  }
  if(frames){
   for(let x=X-18;x<=X+126;x++)for(const y of [374,375,421,422])put(x,y);
   for(let j=0;j<=4;j++)for(let y=374;y<=422;y++)for(let w=0;w<2;w++)put(X-18+j*36+w,y);
   for(let j=0;j<4;j++)for(let y=385;y<=410;y++)put(X+j*36,y);
  }
 }
 return {width,height,values};
}
