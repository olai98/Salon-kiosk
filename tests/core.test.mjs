import test from 'node:test';import assert from 'node:assert';
import{MockAdapter,can,validateJoin,normalizePhone,RateLimiter}from'../packages/shared/src/core.js';
const mem=()=>{let m={};return{getItem:k=>m[k]||null,setItem:(k,v)=>m[k]=v};};
test('RBAC',()=>{assert(can('company_admin','subscription:edit'));assert(!can('staff','subscription:edit'));assert(!can('staff','salon:edit:any'));});
test('consent: booking without loyalty, terms required',()=>{assert.deepEqual(validateJoin({name:'A',phone:'90000000',serviceId:'cut',terms:true,loyalty:false}),[]);assert(validateJoin({name:'A',phone:'90000000',serviceId:'cut',terms:false,loyalty:true}).includes('TERMS_REQUIRED'));});
test('phone normalize Arabic digits',()=>assert.equal(normalizePhone('٩٠٠٠٠٠٠٠'),'+4790000000'));
test('rate limiter',()=>{const r=new RateLimiter(2,1000);assert(r.allow('x',0)&&r.allow('x',1)&&!r.allow('x',2));});
test('named barber not stolen + duplicate + audit',()=>{const db=new MockAdapter(mem());db.db.salons[0].hours={};db.operate('staff','start',{barberId:'yusuf'});assert.equal(db.db.queue.find(q=>q.code==='A-07').status,'waiting');assert.equal(db.db.queue.find(q=>q.code==='A-06').status,'in_service');const e=db.join('elite-frisor',{name:'Test',phone:'91111111',serviceId:'cut',barberId:'omar',terms:true,loyalty:false});assert.throws(()=>db.join('elite-frisor',{name:'Test',phone:'+4791111111',serviceId:'cut',terms:true}),/DUPLICATE/);assert(db.db.audit.length>0);assert.equal(db.db.consents.filter(c=>c.entryId===e.id&&c.type==='loyalty_marketing').length,0);});
test('admin forbidden for staff role',()=>{const db=new MockAdapter(mem());assert.throws(()=>db.adminSave('staff',db.db.salons[0]),/FORBIDDEN/);});
test('mock walkin/callnext named-barber protection + audit',()=>{
 const db=new MockAdapter(mem());
 const called=db.operate('staff','callnext',{barberId:'yusuf'});
 assert.equal(called.code,'A-06'); // Lars first-available, Mina (Omar) not stolen
 assert.equal(db.db.queue.find(q=>q.code==='A-07').status,'waiting');
 assert.throws(()=>db.operate('staff','callnext',{barberId:'yusuf'}),/ENTRY_ALREADY_CALLED/);
 const w=db.operate('staff','walkin',{name:'Walk',serviceId:'cut',barberId:'omar',phone:'92222222'});
 assert.equal(w.status,'waiting');assert.equal(w.barberId,'omar');
 assert.throws(()=>db.operate('staff','walkin',{name:'Dup',phone:'+4792222222'}),/DUPLICATE/);
 assert(db.db.audit.some(a=>a.action==='queue.walkin')&&db.db.audit.some(a=>a.action==='queue.call_next'));});
