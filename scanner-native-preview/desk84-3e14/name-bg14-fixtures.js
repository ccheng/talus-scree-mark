import {printedNameFixture} from './name-blank-fixtures84.js'
// Uniform additive image offset preserves added graphite contrasts until clipping.
// Replacing white only is the separate e13 reproduction.
export function paperFixture({gray=245,blankOption=true,mode='offset',gradient=0,adversary=null,kind=null,strength=0}={}){
 const f=printedNameFixture({blankOption,adversary})
 const {g}=f
 if(kind){
  const p=f.rows[2][f.index('Q')]
  for(let y=-15;y<=15;y++)for(let x=-15;x<=15;x++){
   const h=Math.hypot(x,y)
   if(kind==='broad'&&h<7||kind==='patch'&&x>=1&&x<6&&Math.abs(y)<4||kind==='halo'&&h<15){
    const k=(p.y+y)*g.width+p.x+x;g.values[k]=Math.max(0,g.values[k]-strength)
   }
  }
 }
 for(let i=0;i<g.values.length;i++){
  const delta=255-gray+Math.round(gradient*(i%g.width)/g.width)
  if(mode==='offset'||g.values[i]===255)g.values[i]=Math.max(0,g.values[i]-delta)
 }
 return f
}
