import {paperFixture} from './name-bg14-fixtures.js'
export function printedPatch18(count=7){
 const f=paperFixture()
 for(const [i,row] of f.rows.entries()){
  if(i!==2&&count--<=0)continue
  const p=row[f.index('B')]
  for(let y=-4;y<0;y++)for(let x=1;x<5;x++){
   if(i!==2&&x===1&&y===-4)continue
   const k=(p.y+y)*f.g.width+p.x+x
   f.g.values[k]=Math.min(f.g.values[k],220)
  }
 }
 return f
}
