// Fictional four-block geometry, no private assessment coordinates/content.
export function poseFixture(local=false){
 const width=1530,height=1200,radius=10
 const blocks=[200,450,700,1100].map(x=>({kind:'mc',detected:'empty',method:'empty',rows:Array.from({length:10},(_,i)=>Array.from({length:4},(_,j)=>({x:x+j*45,y:250+i*50,radius})))}))
 const model={revision:81,keySize:width+'x'+height,blocks}
 const points=blocks.flatMap((b,k)=>b.rows.flatMap((row,i)=>row.filter((p,j)=>!(k===1&&i===3&&j>=2)).map(p=>({...p,x:local?p.x-5-(k===3?15:0):p.x-4-.008*(p.x-200),y:p.y-8}))))
 const g={width,height,values:new Uint8Array(width*height).fill(255)}
 for(const p of points)for(let y=Math.floor(p.y-radius-2);y<=p.y+radius+2;y++)for(let x=Math.floor(p.x-radius-2);x<=p.x+radius+2;x++){
  const d=Math.hypot(x-p.x,y-p.y);if(d>=radius-1&&d<=radius+1)g.values[y*width+x]=0
 }
 return {g,model,input:{raw:points,usable:points,text:[]}}
}
// Imaginary four-block form with two horizontal rows outside the answer anchors.
export function laneFixture(kind='name',dx=0,dy=0){
 const width=1530,height=1200,radius=10
 const blocks=[200,450,700].map(x=>({kind:'mc',detected:'empty',method:'empty',rows:Array.from({length:5},(_,i)=>Array.from({length:4},(_,j)=>({x:x+j*45,y:250+i*50,radius})))}))
 const lane=Array.from({length:2},(_,i)=>Array.from({length:4},(_,j)=>({x:1100+j*(i?52:42),y:350+i*250,radius})))
 const model={revision:81,keySize:width+'x'+height,blocks:kind==='name'?[...blocks,{kind:'name',rows:lane}]:blocks}
 const points=[...blocks.flatMap(b=>b.rows),...(kind==='none'?[]:lane)].flat().map(p=>({...p,x:p.x+dx,y:p.y+dy}))
 const g={width,height,values:new Uint8Array(width*height).fill(255)}
 for(const p of points)for(let y=p.y-radius-2;y<=p.y+radius+2;y++)for(let x=p.x-radius-2;x<=p.x+radius+2;x++){
  const d=Math.hypot(x-p.x,y-p.y);if(d>=radius-1&&d<=radius+1)g.values[y*width+x]=0
 }
 return {g,model,input:{raw:points,usable:points,text:[]}}
}
