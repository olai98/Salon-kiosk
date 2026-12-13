import{readdirSync,readFileSync,statSync}from'fs';import{join}from'path';
const pats=[/service_role/i,/sk_live/,/-----BEGIN (RSA |EC )?PRIVATE KEY-----/,/AKIA[0-9A-Z]{16}/,/(password|secret|api[_-]?key)\s*[:=]\s*['"][^'"]{12,}['"]/i];
let bad=0;const walk=d=>{for(const f of readdirSync(d)){if(f==='node_modules'||f==='.git'||f==='scan-secrets.mjs')continue;const p=join(d,f);if(statSync(p).isDirectory())walk(p);else{const s=readFileSync(p,'utf8');for(const re of pats){if(re.test(s)&&!/redacted|YOUR_|placeholder|only|never/i.test(s.slice(Math.max(0,s.search(re)-80),s.search(re)+80))){console.error('SECRET?',p,re);bad++;}}}}};
walk(process.cwd());console.log(bad?`FAIL ${bad}`:'secret scan OK');process.exit(bad?1:0);
