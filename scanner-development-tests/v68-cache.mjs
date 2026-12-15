import {readFileSync} from 'node:fs';
import {features68} from '../alberta-scanner-test/src/scanner-features-v68.js';
for(const file of process.argv.slice(2)){
 for(const line of readFileSync(file,'utf8').trim().split('\n')){
  const r=JSON.parse(line);
  if(r.split==='test'&&!process.env.FINAL)continue;
  if(process.env.OMIT&&r.split!=='valid')continue;
  if(process.env.DROP&&r.split!=='train')continue;
  const family=['continuous','stitched','normalized','cnn','hog','glyph','physical'][r.id%7];
  const {votes,vectors}=features68(r,process.env.DROP?family:process.env.OMIT);
  console.log(JSON.stringify([r.id,r.split,r.word,r.base,r.hard,votes,vectors]));
 }
}
