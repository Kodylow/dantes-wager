/** node tools/lab/checks.mjs [out]. Make a portable test sheet from the audit.
 * No server or external scripts. Each sheet belongs to one revision and run. */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const out=resolve(process.argv[2] ?? 'shots/checks');
let build=process.env.VITE_BUILD || 'local';
try { build=execFileSync('git',['describe','--always','--dirty','--abbrev=9'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); }
catch { console.warn('Revision unavailable. Include the build in the session name.'); }
const audit=readFileSync(new URL('../../docs/GAME-CHECKS.md',import.meta.url),'utf8');
const rows=[];
for(const line of audit.split('\n')){
  const m=line.match(/^\| \[(\d+)\]\((https:\/\/davidnorman.dev\/game-checks\/\?check=\d+)\) \| (\w+) \| (.*) \|$/);
  if(m) rows.push({id:m[1],url:m[2],method:m[3],task:m[4].replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')});
}
if(rows.length!==50 || rows.some((r,i)=>+r.id!==i+1)) throw Error('Expected checks 01–50 in order');
mkdirSync(out,{recursive:true});
const template=readFileSync(new URL('./sheet.html',import.meta.url),'utf8');
writeFileSync(out+'/checks.html',template.replace('/*DATA*/',()=>JSON.stringify({build,rows}).replaceAll('<','\\u003c')));
console.log(out+'/checks.html');
