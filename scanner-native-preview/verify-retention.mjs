// Run from the checked-out publishing branch against a proposed Git tree.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const policy=JSON.parse(readFileSync(new URL('./retention.json',import.meta.url)));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const candidate=process.argv[2]||'HEAD';
assert.match(candidate,/^(HEAD|[a-f0-9]{40})$/);
const root=candidate+':scanner-native-preview';
const versions=git('ls-tree','--name-only',root).split('\n').filter(x=>/^v\d+(\.\d+)?$/.test(x));
const latest=versions.sort((a,b)=>Number(b.slice(1))-Number(a.slice(1)))[0];
assert(versions.length<=policy.maxLive,'Archive the oldest unpinned version first');
for(const [name,pin] of Object.entries(policy.pins)){
  assert(versions.includes(name),'Missing pinned release '+name);
  assert.equal(git('rev-parse',root+'/'+name),pin.tree,'Changed pinned release '+name);
}
assert(git('show',root+'/latest/index.html').includes('href="../'+latest+'/"'),'Incorrect latest link');
console.log('Retention verified',versions);
