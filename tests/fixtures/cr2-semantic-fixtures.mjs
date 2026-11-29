export function makeFixture(font,{mode='clean',scale=3,shift=0,local=0,landmarks=false}={}){
 const page={width:300,height:400,units:'pt',origin:'top-left',orientation:'portrait'},width=page.width*scale,height=page.height*scale,values=new Uint8Array(width*height).fill(245),matrix=[scale,0,0,0,scale,0,0,0,1];
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bitmap=s=>{let n=0,b=0,out=[];for(const c of s){if(c==='=')break;const v=alphabet.indexOf(c);if(v<0)continue;n=(n<<6)|v;b+=6;if(b>=8){b-=8;out.push(...Array.from({length:8},(_,i)=>((n>>b)>>(7-i))&1))}}return out;};
 const glyph=(d)=>{const hh=Math.round(scale*5.0),ww=Math.round(font[2*d]*hh);return {hh,ww,mask:bitmap(font[2*d+1])}};
 const put=(x,y,v)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<width&&y<height)values[y*width+x]=Math.min(values[y*width+x],v)};
 const components=Array.from({length:2},(_,k)=>{const bounds={x:40+k*145,y:70,width:72,height:180},slots=Array.from({length:4},(_,c)=>{const choices=[];for(let d=0;d<10;d++)choices.push({x:50+k*145+c*17,y:90+d*17,radius:5.4,symbol:String(d)});if(c===1||c===2)choices.unshift({x:50+k*145+c*17,y:76,radius:4,symbol:'.'});return {id:'NR'+(k+1)+'.'+(c+1),choices}});return {id:'block'+k,kind:'nr',bounds,items:[{id:'NR'+(k+1),kind:'nr',bounds,slots}]};});
 // Outer non-response features: varied line junctions and asymmetric short bars.
 const points=[[23,33],[108,33],[180,31],[276,39],[22,68],[125,64],[170,65],[278,81],[20,112],[126,121],[169,143],[278,146],[22,204],[128,212],[171,202],[279,218],[23,266],[123,268],[172,272],[277,280]];
 if(landmarks)for(const [i,[px,py]] of points.entries()){
  const k=px<150?0:1,delta=shift+local*(k===0?1:-1),dx=(px+delta)*scale,dy=(py+shift*.4)*scale,sgn=px<40||px>260?(px<40?-1:1):(i%2?1:-1);
  for(let j=-1;j<=1;j++)for(let a=0;a<23*scale;a++){put(dx+sgn*a,dy+j,32);put(dx+j,dy+a,32);}
  for(let a=1*scale;a<5*scale+(i%4)*scale;a++)for(let j=0;j<2;j++)put(dx+sgn*a,dy+((i%3)+2)*scale+j,36);
  for(let a=0;a<scale*4;a++)for(let j=0;j<scale;j++)if((i>>((a/scale)|0))&1)put(dx+sgn*(2*scale+a),dy-4*scale+j,36);
 }
 for(const [k,block] of components.entries())for(const [c,slot] of block.items[0].slots.entries())for(const choice of slot.choices){
  const x=(choice.x+shift+local*(k===0?1:-1))*scale,y=(choice.y+shift*.4)*scale,r=choice.radius*scale;
  for(let j=-Math.ceil(r+2);j<=r+2;j++)for(let i=-Math.ceil(r+2);i<=r+2;i++)if(Math.abs(Math.hypot(i,j)-r)<scale*.43)put(x+i,y+j,35);
  if(choice.symbol==='.'){put(x,y,30);continue}
  const d=Number(choice.symbol),actual=(mode==='swapped'&&k===0&&c===1&&(d===3||d===7))?(d===3?7:3):d;
  const {hh,ww,mask}=glyph(actual);
  const filled=(mode==='filled'||mode==='shadow'||mode==='swapped')&&d===(c*3+k+1)%10&&!(k===0&&c===1&&(d===3||d===7));
  if(filled){for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(Math.hypot(i,j)<r*.83)put(x+i,y+j,28);continue;}
  if(mode==='occluded'&&c<2)continue;
  for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)if(mask[Math.min(11,Math.floor(j*12/hh))*8+Math.min(7,Math.floor(i*8/ww))])put(x+i-(ww-1)/2,y+j-(hh-1)/2,36);
  if(mode==='partial'&&d===(2*c+k)%10){for(let j=-r*.45;j<=r*.45;j++)put(x+r*.20+j*.2,y+j,65);}
 }
 if(mode==='shadow')for(let j=0;j<height;j++)for(let i=0;i<width;i++)values[j*width+i]=Math.round(values[j*width+i]*(.66+.29*i/width)+12);
 const image=()=>{const pixels=new Uint8ClampedArray(width*height*4);for(let i=0;i<values.length;i++){pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=values[i];pixels[4*i+3]=255;}return {id:'authored',width,height,pixels};};
 return {gray:{width,height,values},page,components,matrix,image,corners:[{x:0,y:0},{x:width-1,y:0},{x:width-1,y:height-1},{x:0,y:height-1}]};
}
export const fonts=[[0.71,"PH7Cw8PDw8PDwn48",0.64,"OHjYGBgYGBgYGBj/",0.68,"PG7CAwIGDDhwYMD/",0.71,"PG7CAgYcHgMDw248",0.79,"DAwcFDRkZMT/fgQE",0.71,"fmDAwPz+QwMDw+48",0.68,"PH5CwNz+w8PDw348",0.68,"/wcGBgwYGBAwMDAw",0.71,"PGbDw2Y8fsPDw2Y8",0.71,"PG7Cw8PDfzsCRm48"],[0.7,"PGbDw8PDw8PDY348",0.62,"+PgYGBgYGBgYGBz/",0.67,"fMYDAwMGDBgwYOD/",0.67,"/MYCAgY8HgMDA/78",0.79,"Dh4WNiZmRsb/BgYG",0.66,"/sDAwPx+AwMDA/78",0.7,"PnJgwP7n48PDY348",0.69,"/wYGBgwMDBgYMDAw",0.7,"PmfDw2Y8fsPDw388",0.7,"PGbDw8PDfz8DBn54"],[0.72,"PH7Dw8PDw8PDw348",0.62,"GDh42BgYGBgYGBx/",0.69,"PH5DQwMGBgwYMGD/",0.69,"PH5DQwYcDgMDw348",0.79,"BAwcNCRkRP//BAQE",0.66,"fmBgQHx+AwMDA/58",0.69,"DBgYMHh+xsODw348",0.69,"/wcGBgwMCBgQMCBg",0.72,"PH5DQ2Y8fsPDw348",0.66,"PH7Dw8PnfgYMGDAw"]];
