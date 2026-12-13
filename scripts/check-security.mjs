import{readFileSync,existsSync}from'fs';
let bad=0;for(const a of['admin','staff','customer']){const h=readFileSync(`apps/${a}/www/index.html`,'utf8');for(const need of['Content-Security-Policy',"object-src 'none'","frame-ancestors 'none'"])if(!h.includes(need)){console.error(a,'missing',need);bad++;}if(/https?:\/\//.test(h)){console.error(a,'external URL in bundled UI');bad++;}}
console.log(bad?'FAIL':'CSP/external check OK');process.exit(bad?1:0);
