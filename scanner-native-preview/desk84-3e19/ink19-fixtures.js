import {paperFixture} from './name-bg14-fixtures.js'
export function darkStroke(count=7,extra=0,size=3){
 const f=paperFixture()
 for(const [i,row] of f.rows.entries()){
  const p=row[f.index('B')]
  p.radius=11
  if(i!==2&&count--<=0)continue
  for(let y=-size;y<0;y++)for(let x=1;x<=size;x++){
   const k=(p.y+y)*f.g.width+p.x+x
   f.g.values[k]=i===2?151:154
  }
 }
 const p=f.rows[2][f.index('B')]
 f.g.values[(p.y-1)*f.g.width+p.x+1]-=extra
 return f
}
