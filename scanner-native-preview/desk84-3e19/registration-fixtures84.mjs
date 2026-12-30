export function makeFixture({angle=0,dx=0,dy=0,omit=()=>false,radius=6,long=false,large=false}={}) {
 const width=1200,height=1200;
 const grid=large?Array.from({length:62},(_,i)=>Array.from({length:i>=60?3:5},(_,j)=>({x:80+j*42+Math.floor(i/31)*500,y:70+i%31*33,radius}))):Array.from({length:long?20:12},(_,i)=>Array.from({length:5},(_,j)=>({x:80+j*42+(long?0:(i%2)*300),y:80+i*(long?50:90),radius})));
 // Build an unequal sparse/nonsequential map so affine fits must span the page.
 const model={revision:81,keySize:width+'x'+height,blocks:[{kind:'mc',rows:grid,detected:'empty',method:'empty'}]};
 const sites=grid.flat();
 const cx=sites.reduce((a,p)=>a+p.x,0)/sites.length,cy=sites.reduce((a,p)=>a+p.y,0)/sites.length;
 const points=sites.map((p,i)=>({...p,x:cx+(p.x-cx)*Math.cos(angle)-(p.y-cy)*Math.sin(angle)+dx,y:cy+(p.x-cx)*Math.sin(angle)+(p.y-cy)*Math.cos(angle)+dy})).filter((_,i)=>!omit(i));
 const values=new Uint8Array(width*height).fill(255);
 for (const p of points) {
  for(let y=Math.floor(p.y-radius-2);y<=p.y+radius+2;y++)for(let x=Math.floor(p.x-radius-2);x<=p.x+radius+2;x++){
   if(x<0||y<0||x>=width||y>=height)continue;
   const d=Math.hypot(x-p.x,y-p.y);
   if (d>=radius-1&&d<=radius+1) values[y*width+x]=0;
  }
 }
 const input={raw:points,usable:points,text:[]};
 const g={width,height,values};
 return {g,model,input};
}
export const cases=[
 ['direct',{}],
 ['offset',{dx:0,dy:15}],
 ['rotation',{angle:.018,long:true}],
 ['rotation with offset',{angle:.02,dx:3,dy:5,long:true}],
 ['failure far translation',{dx:85,dy:82}],
 ['failure missing landmarks',{omit:i=>i%3!==0}],
 ['failure sparse landmarks',{radius:6,omit:i=>i>=5}],
 ['306 reference positions',{large:true}],
 ['306 positions, weak rows',{large:true,omit:i=>i<15}],
 ['partial single-row loss',{omit:i=>i===2}]
];
