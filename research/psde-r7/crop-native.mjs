// Native Established detector's candidates, without truth or expected counts.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {discoverBlankLayout} from '../../app/src/layout-discovery.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {project} from '../../app/src/projective.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const folder=resolve(process.argv[2]),out=[];
for(const id of ['fresh-1','fresh-3']){
 const path=resolve(folder,id+'.png');
 const {width,height}=JSON.parse(execFileSync('python',['-c','from PIL import Image; import sys,json; i=Image.open(sys.argv[1]); print(json.dumps(dict(width=i.width,height=i.height)))',path],{encoding:'utf8'}));
 const im={width,height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',path],{maxBuffer:32*1024*1024}))};
 const initial=discoverBlankLayout(im,page,undefined,{});
 const matrix=initial.poseDiagnostics?.transform??pageTransform(page,initial.corners);
 const candidates=[];
 if(matrix)for(const b of initial.components??[])for(const it of b.items??[]){
  const choices=it.choices??it.slots?.flatMap(s=>s.choices)??[];
  const points=choices.flatMap(c=>[-1,1].flatMap(dx=>[-1,1].map(dy=>project(matrix,c.x+dx*c.radius,c.y+dy*c.radius)))).filter(Boolean);
  if(points.length!==4*choices.length||!points.length)continue;
  const box=[Math.min(...points.map(p=>p.x)),Math.min(...points.map(p=>p.y)),Math.max(...points.map(p=>p.x)),Math.max(...points.map(p=>p.y))];
  if(box.every(Number.isFinite)&&box[2]>box[0]&&box[3]>box[1])candidates.push({kind:it.kind.toUpperCase(),id:it.id,box});
 }
 candidates.sort((a,b)=>a.box[1]-b.box[1]||a.box[0]-b.box[0]);
 out.push({id,status:initial.status,candidates});
 console.log('R7_NATIVE_CANDIDATES '+JSON.stringify(out.at(-1)));
}
writeFileSync(process.argv[3],JSON.stringify(out,null,2));
