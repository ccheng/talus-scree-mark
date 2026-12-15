// Keep previously located geometry only for this registered batch.
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
export function frameBank(){
 const bank=new Map();
 return function locate(g,grid,block){
  const centers=[0,1,2,3].map(j=>median(Array.from({length:10},(_,k)=>grid[2+4*k+j].x)));
  const pitch=(centers[3]-centers[0])/3,top=median(grid.slice(2,6).map(c=>c.y));
  if(!(pitch>=10&&pitch<=180))return {reason:'unsupported pitch'};
  const history=bank.get(block.id)??[];
  if(block.papers&&block.regions.length===4){
   if(history.length<12)history.push(block.regions.map(({x,y,width,height},j)=>
    [(x-centers[j])/pitch,(y-top)/pitch,width/pitch,height/pitch]));
   bank.set(block.id,history);return {reason:'direct'};
  }
  if(history.length<2)return {reason:'insufficient prior frames'};
  const predicted=centers.map((x,j)=>{
   const [a,b,width,height]=[0,1,2,3].map(k=>Math.round(pitch*median(history.map(row=>row[j][k]))));
   return {x:Math.round(x)+a,y:Math.round(top)+b,width,height};
  });
  // Require printed evidence on this sheet for both horizontal rules
  // and at least four of five vertical boundaries.
  const dark=(x,y)=>g.values[y*g.width+x]<175;
  function line(x,y,n,vertical){
   for(let d=-2;d<=2;d++){
    let hits=0;
    for(let i=0;i<n;i++)hits+=Number(vertical?dark(x+d,y+i):dark(x+i,y+d));
    if(hits>=.60*n)return true;
   }
   return false;
  }
  let best=null,score=-Infinity;
  for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
   const boxes=predicted.map(b=>({...b,x:b.x+dx,y:b.y+dy}));
   if(boxes.some(b=>b.x<3||b.y<3||b.x+b.width>=g.width-3||b.y+b.height>=g.height-3||
    b.y+b.height>=Math.min(...grid.map(c=>c.y-c.radius))||b.width<8||b.height<8))continue;
   let upper=0,lower=0,vertical=0;
   for(const {x,y,width:w,height:h} of boxes){
    upper+=Number(line(x,y,w,false));lower+=Number(line(x,y+h,w,false));
    vertical+=Number(line(x,y,h,true));
   }
   const last=boxes[3];vertical+=Number(line(last.x+last.width,last.y,last.height,true));
   if(upper<3||lower<3||vertical<4)continue;
   const rank=upper+lower+vertical-.05*(dx*dx+dy*dy);
   if(rank>score){score=rank;best={boxes,upper,lower,vertical,reason:'recovered'};}
  }
  return best??{reason:'insufficient printed boundaries'};
 };
}
