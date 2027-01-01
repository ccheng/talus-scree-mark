import {paperFixture} from './name-bg14-fixtures.js'
import {rim} from '../v73/src/scanner-collective.js'
export function weakContours(){
 const f=paperFixture()
 for(const p of f.rows[2].slice(0,16)){
  const {x,y,radius}=p
  Object.assign(p,{projected:true,ringDetected:false,expected:{x,y,radius},rim:rim(f.g,p)})
 }
 return f
}
export function variedPrint(){
 const f=paperFixture()
 for(const p of f.rows.flat()){
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  const k=(p.y+y)*f.g.width+p.x+x
  if(f.g.values[k]===150&&y%2===0)f.g.values[k]=222
 }
 }
 return f
 
}
