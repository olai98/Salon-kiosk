// Browser-like E2E/smoke for Admin/Staff/Customer UIs without a headless browser:
// serves apps/*/www over local HTTP, then executes each app.js against a minimal DOM
// shim (ids parsed from the real index.html, dynamic buttons/options parsed from
// innerHTML). Shared localStorage simulates the demo cross-app flow.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createServer} from 'node:http';
import {join,extname} from 'node:path';import vm from 'node:vm';
import * as core from '../apps/admin/www/core.js';

const ROOT=new URL('..',import.meta.url).pathname;
const APPS=['admin','staff','customer'];
const html=app=>readFileSync(join(ROOT,'apps',app,'www','index.html'),'utf8');

class El{
 constructor(id=''){this.id=id;this.value='';this.textContent='';this._html='';this.dataset={};
  this.style={};this.hidden=false;this.disabled=false;this.checked=false;this.files=[];
  this.options=[];this.onclick=null;this.onchange=null;this.src='';}
 set innerHTML(v){this._html=String(v);
  this.options=[...this._html.matchAll(/<option value="([^"]*)"/g)].map(m=>({value:m[1]}));
  if(this.options.length&&!this.options.some(o=>o.value===this.value))this.value=this.options[0].value;
  this._buttons=[...this._html.matchAll(/<button[^>]*>/g)].map(m=>{const b=new El();
   for(const a of m[0].matchAll(/(data-[a-z]+|id)="([^"]*)"/g)){
    if(a[1]==='id')b.id=a[2];else b.dataset[a[1].slice(5)]=a[2];}
   b.disabled=/\bdisabled\b/.test(m[0]);return b;});}
 get innerHTML(){return this._html;}
 click(){if(!this.disabled&&this.onclick)this.onclick();}
}
function makeDom(app,storage,search=''){
 const h=html(app),els={};
 for(const m of h.matchAll(/id="([^"]+)"/g))els[m[1]]=new El(m[1]);
 const langBtns=[...h.matchAll(/data-lang="([^"]+)"/g)].map(m=>{const b=new El();b.dataset.lang=m[1];return b;});
 const document={documentElement:{lang:'nb',dir:'ltr'},
  getElementById:id=>els[id]||Object.values(els).flatMap(e=>e._buttons||[]).find(b=>b.id===id)||null,
  querySelectorAll:sel=>{
   const dyn=Object.values(els).flatMap(e=>e._buttons||[]);
   if(sel==='[data-lang]')return langBtns;
   if(sel==='[data-act]')return dyn.filter(b=>b.dataset.act);
   if(sel==='[data-noshow]')return dyn.filter(b=>b.dataset.noshow);
   if(sel==='[data-id]')return dyn.filter(b=>b.dataset.id&&!b.dataset.act);
   return[];}};
 const ctx={document,localStorage:storage,navigator:{language:'nb-NO'},
  location:{search,origin:'http://127.0.0.1'},URLSearchParams,setInterval:()=>0,
  FileReader:class{},Image:class{},console};
 ctx.globalThis=ctx;vm.createContext(ctx);
 let src=readFileSync(join(ROOT,'apps',app,'www','app.js'),'utf8');
 src=src.replace(/import\{([^}]+)\}from'\.\/core\.js';/,(m,names)=>
  names.split(',').map(n=>`const ${n.trim()}=__core.${n.trim()};`).join(''));
 ctx.__core=core;
 vm.runInContext(src,ctx,{filename:app+'/app.js'});
 return{els,document,langBtns,
  btn:(sel,pred)=>document.querySelectorAll(sel).find(pred)};
}
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
// Deterministic clock independence: pre-seed demo salon open all day for UI flow tests.
const openMem=()=>{const st=mem();const db=new core.MockAdapter(st);
 const all={};['mon','tue','wed','thu','fri','sat','sun'].forEach(d=>all[d]=['00:00','23:59']);
 db.db.salons.forEach(s=>{s.hours=all;s.barbers.forEach(b=>b.shifts={...all});});db.save();return st;};

test('static smoke: CSP allows bundled scripts, no inline script/style, assets exist',()=>{
 for(const app of APPS){const h=html(app);
  assert.match(h,/Content-Security-Policy[^>]*script-src 'self'/,app);
  assert.doesNotMatch(h,/unsafe-inline/,app+' CSP must not need unsafe-inline');
  assert.doesNotMatch(h,/<script(?![^>]*src=)/,app+' inline script would be CSP-blocked');
  assert.doesNotMatch(h,/\sstyle=/,app+' inline style would be CSP-blocked');
  assert.match(h,/<script type="module" src="app\.js"><\/script>/,app);
  for(const f of['app.js','app.css','core.js'])
   assert.ok(readFileSync(join(ROOT,'apps',app,'www',f),'utf8').length>0,app+'/'+f);
  assert.doesNotMatch(readFileSync(join(ROOT,'apps',app,'www','app.js'),'utf8'),/\sstyle=/,app+' app.js inline style');
 }
 const cores=APPS.map(a=>readFileSync(join(ROOT,'apps',a,'www','core.js'),'utf8'));
 assert.equal(cores[0],cores[1]);assert.equal(cores[0],cores[2]);
});

test('serves all three UIs over local HTTP',async()=>{
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
 const srv=createServer((req,res)=>{const[app,file]=req.url.slice(1).split('/');
  if(!APPS.includes(app)||!['index.html','app.js','app.css','core.js','native.js'].includes(file)){res.writeHead(404);return res.end();}
  try{res.writeHead(200,{'content-type':types[extname(file)]||'text/plain'});
   res.end(readFileSync(join(ROOT,'apps',app,'www',file)));}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 try{const base=`http://127.0.0.1:${srv.address().port}`;
  for(const app of APPS)for(const f of['index.html','app.js','app.css','core.js']){
   const r=await fetch(`${base}/${app}/${f}`);assert.equal(r.status,200,`${app}/${f}`);
   assert.ok((await r.text()).length>0);}
 }finally{srv.close();}
});

test('customer -> staff -> admin flow on shared demo storage',()=>{
 const storage=openMem();
 // Customer: validation, language/RTL + selection preserved, named-barber booking
 let c=makeDom('customer',storage);
 assert.equal(c.els.salonName.textContent,'Elite Frisør');
 assert.match(c.els.status.textContent,/ledige stoler/);
 c.els.book.click();assert.match(c.els.err.textContent,/navnet/i); // localized, not NAME_REQUIRED
 c.els.name.value='Omar Test';c.els.phone.value='٩٠٠٠٠٠٠٠'; // Arabic-Indic digits
 c.els.service.value='both';c.els.barber.value='omar';
 c.langBtns.find(b=>b.dataset.lang==='ar').click();
 assert.equal(c.document.documentElement.dir,'rtl');
 assert.equal(c.els.service.value,'both','service selection kept across language switch');
 assert.equal(c.els.barber.value,'omar','barber selection kept across language switch');
 c.langBtns.find(b=>b.dataset.lang==='nb').click();
 c.els.book.click();assert.match(c.els.err.textContent,/køvilkårene/); // terms required
 c.els.terms.checked=true;c.els.loyalty.checked=false; // loyalty optional
 c.els.book.click();
 assert.equal(c.els.ticket.hidden,false);assert.match(c.els.ticket.innerHTML,/A-08/);
 assert.match(c.els.ticket.innerHTML,/uten tilbud/);
 c.els.book.click();assert.match(c.els.err.textContent,/allerede/); // duplicate blocked

 // Staff: named-barber waiting is explicit and not stolen
 let s=makeDom('staff',storage);
 assert.match(s.els.chairs.innerHTML,/venter spesielt på Omar/);
 assert.match(s.els.queue.innerHTML,/A-08 · Omar Test/);
 assert.match(s.els.queue.innerHTML,/Venter spesielt på Omar/);
 // Busy barber (Adam) cannot start/finish/pause via UI (disabled) or core
 assert.equal(s.btn('[data-act]',b=>b.dataset.act==='start'&&b.dataset.id==='adam').disabled,true);
 assert.equal(s.btn('[data-act]',b=>b.dataset.act==='pause'&&b.dataset.id==='adam').disabled,true);
 const db=new core.MockAdapter(storage);
 assert.throws(()=>db.operate('staff','start',{barberId:'adam'}),/BARBER_NOT_FREE/);
 assert.throws(()=>db.operate('staff','status',{barberId:'adam',status:'break'}),/BARBER_BUSY/);
 assert.throws(()=>db.operate('staff','finish',{barberId:'omar'}),/BARBER_NOT_BUSY/);
 // Yusuf starts: takes first-available Lars, not Omar's customers
 s.btn('[data-act]',b=>b.dataset.act==='start'&&b.dataset.id==='yusuf').click();
 let state=JSON.parse(storage.getItem('agdertk.mock.v1'));
 assert.equal(state.queue.find(q=>q.code==='A-06').status,'in_service');
 assert.equal(state.queue.find(q=>q.code==='A-08').status,'waiting');
 // Omar starts: takes Mina (earliest waiting for Omar / any), A-08 still waiting for Omar
 s=makeDom('staff',storage);
 s.btn('[data-act]',b=>b.dataset.act==='start'&&b.dataset.id==='omar').click();
 state=JSON.parse(storage.getItem('agdertk.mock.v1'));
 assert.equal(state.queue.find(q=>q.code==='A-07').status,'in_service');
 assert.equal(state.queue.find(q=>q.code==='A-08').status,'waiting');
 // Finish Omar, start again -> A-08 served; walk-in validation + add; no-show
 s=makeDom('staff',storage);
 s.btn('[data-act]',b=>b.dataset.act==='finish'&&b.dataset.id==='omar').click();
 s=makeDom('staff',storage);
 s.btn('[data-act]',b=>b.dataset.act==='start'&&b.dataset.id==='omar').click();
 state=JSON.parse(storage.getItem('agdertk.mock.v1'));
 assert.equal(state.queue.find(q=>q.code==='A-08').status,'in_service');
 s=makeDom('staff',storage);
 s.els.add.click();assert.match(s.els.msg.textContent,/navn/i);
 s.els.wname.value='Walk-in Ola';s.els.add.click();
 assert.match(s.els.queue.innerHTML,/Walk-in Ola/);
 const ns=s.btn('[data-noshow]',()=>true);ns.click();
 assert.doesNotMatch(s.els.queue.innerHTML,/Walk-in Ola/);

 // Admin: fill (window.name collision regression), QR, create+save, validation
 const a=makeDom('admin',storage);
 assert.equal(a.els.name.value,'Elite Frisør');
 assert.match(a.els.qr.innerHTML,/<svg/);
 assert.match(a.els.audit.innerHTML,/queue\.join/);
 a.els.newSalon.click();a.els.name.value='Test Salon';a.els.slug.value='test-salon';
 a.els.services.value='Klipp|30|400';a.els.barbers.value='Sara';
 a.els.save.click();assert.equal(a.els.msg.textContent,'Lagret ✓');
 assert.match(a.els.list.innerHTML,/Test Salon/);
 a.els.slug.value='elite-frisor';a.els.save.click();
 assert.match(a.els.msg.textContent,/allerede i bruk/); // duplicate slug rejected
 a.els.slug.value='test-salon';a.els.services.value='';a.els.save.click();
 assert.match(a.els.msg.textContent,/minst én tjeneste/);

 // Customer for the new salon + unknown salon fails closed
 c=makeDom('customer',storage,'?salon=test-salon');
 assert.equal(c.els.salonName.textContent,'Test Salon');
 c=makeDom('customer',storage,'?salon=finnes-ikke');
 assert.match(c.els.status.textContent,/finnes ikke/);
 assert.equal(c.els.book.disabled,true);
});

test('customer cancel own booking frees the phone',()=>{
 const storage=openMem();const c=makeDom('customer',storage);
 c.els.name.value='Kari';c.els.phone.value='90000001';c.els.terms.checked=true;
 c.els.book.click();assert.match(c.els.ticket.innerHTML,/A-08/);
 c.document.getElementById('cx').click();
 assert.match(c.els.ticket.innerHTML,/Avbrutt/);
 c.els.book.click();assert.match(c.els.ticket.innerHTML,/A-09/);
});
