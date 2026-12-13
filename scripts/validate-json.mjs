import {readFileSync,readdirSync,statSync} from 'node:fs';import {join} from 'node:path';
const roots=['apps','packages'];let n=0;
function walk(d){for(const f of readdirSync(d)){const p=join(d,f);if(statSync(p).isDirectory())walk(p);else if(p.endsWith('.json')){JSON.parse(readFileSync(p,'utf8'));n++;console.log('OK',p)}}}
roots.forEach(walk);JSON.parse(readFileSync('package.json','utf8'));console.log(`Validated ${n+1} JSON files`);
