// RRE-23b: reference glyph controls, not a model of damaged photographs.
function varyNRReference(f,variant){
 const {width:w,height:h,pixels}=f.blank,copy=new Uint8ClampedArray(pixels);
 for(const b of f.rawProfile.components.filter(b=>b.kind==="nr"))for(const item of b.items)for(const [j,s] of item.slots.entries())for(const c of s.choices){
 const erase=variant==="no-glyph"||variant==="partial-glyph"&&j>=2;
 const dense=variant==="isolated-dense"&&j===0&&c.symbol==="8";
 if(!erase&&!dense)continue;
 for(let y=Math.floor(c.y-c.radius);y<=Math.ceil(c.y+c.radius);y++)for(let x=Math.floor(c.x-c.radius);x<=Math.ceil(c.x+c.radius);x++){
 if(Math.hypot(x-c.x,y-c.y)>.70*c.radius)continue;const k=(y*w+x)*4;for(let z=0;z<3;z++)copy[k+z]=erase?245:42;
 }
 }
 return {...f,blank:{width:w,height:h,pixels:copy}};
}
export {varyNRReference};
