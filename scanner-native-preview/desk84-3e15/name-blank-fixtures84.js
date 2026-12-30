// Public synthetic fixtures only. Coordinates and content are invented.
export function printedNameFixture({word='AL ICE  ',blankOption=true,variation=true,adversary=null}={}){
 const symbols=(blankOption?'*':'')+'ABCDEFGHIJKLMNOPQRSTUVWXYZ',r=10,pitch=28
 const width=(symbols.length+5)*pitch,height=(word.length+2)*pitch
 const values=new Uint8Array(width*height).fill(255)
 const rows=Array.from(word,(mark,i)=>Array.from(symbols,(symbol,j)=>{
  const x=(j+4)*pitch,y=(i+1)*pitch
  for(let v=-r-1;v<=r+1;v++)for(let u=-r-1;u<=r+1;u++){
   const h=Math.hypot(u,v),k=(y+v)*width+x+u
   if(Math.abs(h-r)<.9)values[k]=35
   // Different repeated label shapes; some blank slots have darker printing.
   const label=symbol!=='*'&&((u===j%3-3&&Math.abs(v)<=4)||(v===j%3-1&&Math.abs(u)<=4))
   if(label)values[k]=variation&&mark===' '&&i%2===0?60:160
   if(mark===symbol&&h<.83*r)values[k]=75
   // Added graphite distinct from printing, at a blank physical slot.
   if(adversary?.slot===i&&adversary.symbol===symbol){
    if(adversary.kind==='broad'&&h<.7*r)values[k]=Math.min(values[k],241)
    if(adversary.kind==='stray'&&u>=3&&u<=5&&Math.abs(v)<=3)values[k]=Math.min(values[k],170)
    if(adversary.kind==='light'&&h<.8*r)values[k]=Math.min(values[k],215)
    if(adversary.kind==='dark'&&h<.83*r)values[k]=75
   }
  }
  return {x,y,radius:r,registered:true,ringDetected:true}
 }))
 return {g:{width,height,values},rows,index:s=>symbols.indexOf(s),word}
}
export const displaySlots=slots=>slots.map(s=>s.state==='blank'?' ':s.letter??'?').join('')
