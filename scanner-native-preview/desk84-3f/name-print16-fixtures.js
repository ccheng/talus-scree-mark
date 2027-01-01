import {paperFixture} from './name-bg14-fixtures.js'
export function recurringPatch(count=7){
 const f=paperFixture()
 for(const [i,row] of f.rows.entries()){
  const p=row[0]
  if(i!==2&&count--<=0)continue
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
   if(i!==2&&x===0&&y===0)continue
   f.g.values[(p.y+y)*f.g.width+p.x+x]-=25
  }
 }
 return f
}
export function displacedReference(){
 const f=paperFixture()
 const p=f.rows[0][f.index('Q')]
 for(let y=-5;y<=5;y++)for(let x=6;x>=-5;x--){
  const k=(p.y+y)*f.g.width+p.x+x
  f.g.values[k]=x>=-2?f.g.values[k-3]:245
  if(f.g.values[k]===150)f.g.values[k]=130
 }
 return f
}
