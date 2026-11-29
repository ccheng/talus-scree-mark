
export function run({lat,c,ellipseCandidates,corroborateStructure,fonts,bitmap,classify}){
 const coord=[],raster=[],numbers=[];
 const base=(mode,k)=>Array.from({length:40},(_,i)=>{
 const r=Math.floor(i/4),col=i%4;if(mode==='missing'&&((i*13+k*7)%41)<10||mode==='missing-row'&&r===5)return null;
 const swap=mode==='swap'&&col===k%4&&(r===3||r===7),one=mode==='one-wrong'&&col===k%4&&r===4,uncertain=mode==='uncertain'&&r===0&&col<3;
 const d=swap?(r===3?7:3):one?8:uncertain?8:r,cnn=uncertain?r:d,margin=uncertain?.10:.65;
 const warp=mode==='nonlinear'?7*Math.sin(r*Math.PI/9)*(col/3):mode==='mild-warp'?2*Math.sin(r*Math.PI/9):0;
 return [34+col*42+warp+.22*Math.sin(i*2+k),55+r*28+.22*Math.cos(i*3+k),10,14,d,1,margin,cnn,3];
 }).filter(Boolean);
 for(const mode of ['clean','missing','missing-row','uncertain','swap','one-wrong','nonlinear','mild-warp'])for(let k=0;k<5;k++){
 const gs=base(mode,k),g=lat.reconstructWithConsensus(gs,205,350),a=c.evaluateProposal(g,gs);coord.push({mode,k,base:g.status,status:a.status,contradictions:a.semantic?.contradictions??[],geometry:a.geometry?.status??null,max:a.geometry?.maxResidual??null,cv:a.geometry?.affine?.max??null,quadratic:a.geometry?.quadratic?.max??null});
 }
 // Raster fixtures: use identical glyphs with changing outline intensity; ring radius
 // overlaps the legacy size band in this deliberately compact crop.
 for(let font=0;font<fonts.length;font++)for(const mode of ['no-rings','faint','strong','thick','strong-swapped']){
 const w=240,h=380,im=new Uint8Array(w*h).fill(245),ox=40,oy=92,dx=51,dy=29,rad=10;
 function put(x,y,v){x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)im[y*w+x]=Math.min(im[y*w+x],v)}
 function draw(x,y,d){const a=fonts[font][2*d],mask=bitmap(fonts[font][2*d+1]),hh=14,ww=Math.round(a*hh);for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)if(mask[Math.min(11,Math.floor(j*12/hh))*8+Math.min(7,Math.floor(i*8/ww))])put(x+i-(ww-1)/2,y+j-(hh-1)/2,32)}
 for(let r=0;r<10;r++)for(let j=0;j<4;j++){
 const x=ox+j*dx,y=oy+r*dy,d=mode==='strong-swapped'&&j===1?(r===3?7:r===7?3:r):r;
 if(mode!=='no-rings')for(let a=-rad-2;a<=rad+2;a++)for(let b=-rad-2;b<=rad+2;b++)if(Math.abs(Math.hypot(a,b)-rad)<(mode==='thick'?1.6:.9)&&!(mode==='faint'&&Math.sin(Math.atan2(b,a)*4)>.4))put(x+a,y+b,mode==='faint'?180:30);
 draw(x,y,d);
 }
 const direct=lat.locateDigits(im,w,h,classify),g=lat.reconstructWithConsensus(direct,w,h),rings=c.ringGlyphs(im,w,h,classify,ellipseCandidates),rg=lat.reconstructWithConsensus(rings.map(q=>q.slice(0,9)),w,h),a=c.discoverCorrective(im,w,h,classify,{...lat,ellipseCandidates,corroborateStructure});
 function correct(z){let n=0,ok=0;for(const q of z){const col=Math.round((q[0]-ox)/dx),r=Math.round((q[1]-oy)/dy);if(col<0||col>3||r<0||r>9||Math.hypot(q[0]-ox-col*dx,q[1]-oy-r*dy)>4)continue;n++;ok+=q[4]===(mode==='strong-swapped'&&col===1?(r===3?7:r===7?3:r):r)}return {n,ok}}
 raster.push({font,mode,direct:correct(direct),ring:correct(rings),baseline:g.status,ringGrid:rg.status,corrected:a.status,reason:a.reason??null,contradictions:a.semantic?.contradictions?.length??null});
 }
 const token=(d,x,y=20,margin=.6,cnn=d)=>[x,y,8,14,d,1,margin,cnn,3];
 for(const [name,ts] of [['7',[token(7,15)]],['9',[token(9,15)]],['17',[token(1,15),token(7,25)]],['two-groups',[token(7,15),token(9,45)]],['uncertain',[token(7,15,20,.1,9)]],['leading-zero',[token(0,15),token(7,25)]],['empty',[]]])numbers.push({name,...c.suggestNumber(ts)});
 return {coord,raster,numbers};
}
