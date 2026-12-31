export function makeFixture({angle=0,dx=0,dy=0,omit=()=>false,radius=6,long=false,large=false,compact=false,sx=1,sy=1,shear=0,local=()=>({dx:0,dy:0})}={}) {
 const width=1200,height=1200;
 const grid=large?Array.from({length:62},(_,i)=>Array.from({length:i>=60?3:5},(_,j)=>({x:80+j*42+Math.floor(i/31)*500,y:70+i%31*33,radius}))):Array.from({length:compact?6:long?20:12},(_,i)=>Array.from({length:5},(_,j)=>({x:80+j*42+(long||compact?0:(i%2)*300),y:80+i*(compact?30:long?50:90),radius})));
 // Build an unequal sparse/nonsequential map so affine fits must span the page.
 const model={revision:81,keySize:width+'x'+height,blocks:[{kind:'mc',rows:grid,detected:'empty',method:'empty'}]};
 const sites=grid.flat();
 const cx=sites.reduce((a,p)=>a+p.x,0)/sites.length,cy=sites.reduce((a,p)=>a+p.y,0)/sites.length;
 const points=sites.map((p,i)=>{const d=local(i,p),u=(p.x-cx)*sx+(p.y-cy)*shear,v=(p.y-cy)*sy;return {...p,x:cx+u*Math.cos(angle)-v*Math.sin(angle)+dx+d.dx,y:cy+u*Math.sin(angle)+v*Math.cos(angle)+dy+d.dy}}).filter((_,i)=>!omit(i));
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
 ['partial single-row loss',{omit:i=>i===2}],
 ['global beyond translation gate',{dx:35,dy:12}],
 ['global beyond rotation gate',{angle:.036,long:true}],
 ['global beyond shear gate',{shear:.033}],
 ['global beyond scale gate',{sx:1.038,sy:1.04}],
 ['local three rows displaced',{local:i=>i>=20&&i<35?{dx:13,dy:8}:{dx:0,dy:0}}],
 ['local row shifted plus global translation',{dx:2,dy:2,local:i=>i>=20&&i<35?{dx:14,dy:-10}:{dx:0,dy:0}}],
 ['local alternate shifts',{local:i=>Math.floor(i/5)%2?{dx:12,dy:-5}:{dx:-10,dy:6}}],
 ['partial nonaffine warp',{local:(i,p)=>({dx:14*Math.sin(p.y/140),dy:0})}],
 ['compact global shear affine gate',{compact:true,shear:.045}],
 ['compact local row affine residual',{compact:true,local:i=>i>=10&&i<20?{dx:5,dy:3}:{dx:0,dy:0}}]
];
export function multiBlocks({type='coherent'}={}) {
 const width=1200,height=1200,radius=6;
 const blocks=[200,350,500,1000].map((center,i)=>({kind:'mc',detected:'empty',method:'empty',rows:Array.from({length:3},(_,j)=>Array.from({length:5},(_,k)=>({x:400+k*42,y:center+(j-1)*28,radius})))}));
 const model={revision:81,keySize:width+'x'+height,blocks};
 const siteRows=blocks.flatMap(b=>b.rows),sites=siteRows.flat();
 const cy=sites.reduce((s,p)=>s+p.y,0)/sites.length;
 const points=sites.map((p,i)=>type==='coherent'?{...p,y:cy+(p.y-cy)*1.023}:i>=45?{...p,x:p.x+16,y:p.y+12}:{...p});
 const values=new Uint8Array(width*height).fill(255);
 for(const p of points){for(let y=Math.floor(p.y-radius-2);y<=p.y+radius+2;y++)for(let x=Math.floor(p.x-radius-2);x<=p.x+radius+2;x++)if(Math.abs(Math.hypot(x-p.x,y-p.y)-radius)<=1)values[y*width+x]=0;}
 return {g:{width,height,values},model,input:{raw:points,usable:points,text:[]}}
}
