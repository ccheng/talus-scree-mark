import fs from 'node:fs';
import {readPrintedGroups} from '../../e19/recognition15.js';
import {nameBubbleSlots} from '../../e19/name-bubbles84.js';
const s='*ABCDEFGHIJKLMNOPQRSTUVWXYZ';
for(const [id,w,h] of [['8',1206,355],['90',1206,327]]){
 const values=fs.readFileSync('../../private/pix'+id),rows=JSON.parse(fs.readFileSync('../../private/rows'+id));
 const g={width:w,height:values.length/w,values};
 const a=readPrintedGroups(g,rows.map(row=>row.map((p,i)=>({p,symbol:s[i]}))));
 const b=nameBubbleSlots(g,rows);
 console.log(id,rows.length,a.map(q=>q.state),b.map(q=>q.state));
}
