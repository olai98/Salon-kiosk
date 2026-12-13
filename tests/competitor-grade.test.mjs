import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {MockAdapter,seed,todayKey,dayKeyOf,availableSlots,barberShift,crmList,customersCsv,
 tvDisplay,walletPassPreview,createPaymentAdapter,SupabaseAdapter} from '../packages/shared/src/core.js';
const fresh=()=>{const m=new Map();return new MockAdapter({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)});};
const salon=a=>a.db.salons[0];

test('Kall inn: named-barber customer first, never stolen (Lars/Mina regression)',()=>{
 const a=fresh();
 const r=a.operate('staff','callnext',{barberId:'omar'});assert.equal(r.code,'A-07');assert.equal(r.name,'Mina');
 const a2=fresh();const r2=a2.operate('staff','callnext',{barberId:'yusuf'});
 assert.equal(r2.code,'A-06','Yusuf takes first-available, not Mina');});

test('slots respect Sunday hours, shifts/day-off, duration, overlap',()=>{
 const a=fresh();const s=salon(a);
 // find next Sunday
 let d=todayKey(1);while(dayKeyOf(d)!=='sun')d=todayKey((new Date(d)-new Date(todayKey()))/864e5+1);
 const sun=a.slots('elite-frisor',d,'cut','omar');
 assert.ok(sun.some(x=>x.available&&x.time>='10:00'),'Sunday open 10:00 for Omar');
 assert.ok(a.slots('elite-frisor',d,'cut','adam').every(x=>!x.available),'Adam off Sunday');
 const tom=todayKey(2);
 const before=a.slots('elite-frisor',tom,'cut','omar').find(x=>x.time==='10:00');
 assert.ok(before.available);
 a.bookAppointment('elite-frisor',{name:'Test',phone:'+4798765432',serviceId:'cut',barberId:'omar',date:tom,time:'10:00',terms:true,loyalty:false,locale:'nb'});
 assert.equal(a.slots('elite-frisor',tom,'cut','omar').find(x=>x.time==='10:00').available,false,'overlap blocked');
 assert.throws(()=>a.bookAppointment('elite-frisor',{name:'D',phone:'+4791112222',serviceId:'cut',barberId:'omar',date:tom,time:'10:00',terms:true,locale:'nb'}),/SLOT_UNAVAILABLE/);
 assert.throws(()=>a.bookAppointment('elite-frisor',{name:'T',phone:'+4798765432',serviceId:'cut',barberId:'adam',date:tom,time:'12:00',terms:true,locale:'nb'}),/DUPLICATE/);
 assert.throws(()=>a.bookAppointment('elite-frisor',{name:'N',phone:'+4793334444',serviceId:'cut',barberId:'adam',date:tom,time:'12:00',terms:false,locale:'nb'}),/TERMS/);});

test('appointment check-in converts to queue preserving barber; cancel frees slot',()=>{
 const a=fresh();const tom=todayKey(2);
 const ap=a.bookAppointment('elite-frisor',{name:'Sjekk',phone:'+4795556666',serviceId:'cut',barberId:'yusuf',date:tom,time:'11:00',terms:true,loyalty:true,locale:'nb'});
 assert.ok(ap.code.startsWith('T-'));assert.equal(ap.loyalty,true);
 const q=a.checkInAppointment('staff',ap.id);assert.equal(q.status,'waiting');assert.equal(q.barberId,'yusuf');
 assert.throws(()=>a.checkInAppointment('staff',ap.id),/NOT_BOOKED/);
 const ap2=a.bookAppointment('elite-frisor',{name:'Avb',phone:'+4797778888',serviceId:'cut',barberId:'omar',date:tom,time:'13:00',terms:true,locale:'nb'});
 a.cancelAppointment('staff',ap2.id);
 assert.equal(a.slots('elite-frisor',tom,'cut','omar').find(x=>x.time==='13:00').available,true);
 assert.equal(a.appointmentsForDay('s1',tom).length>=1,true);});

test('CRM search/notes/CSV with formula guard, no duplicate seed customer',()=>{
 const a=fresh();const list=a.crm('s1','');
 assert.equal(list.filter(c=>c.name==='Mina').length,1);
 assert.ok(a.crm('s1','per').some(c=>c.name.includes('Per')));
 const per=list.find(c=>c.name.includes('Per'));a.updateCustomerNote('staff',per.id,'=SUM(A1)');
 const csv=a.exportCustomersCsv('s1');assert.ok(csv.startsWith('"name","phone"'));
 assert.ok(csv.includes("'=SUM"),'csv formula injection guarded');assert.ok(per.visits>=1);});

test('gift card + wallet pass preview; review equal-ask; TV privacy',()=>{
 const a=fresh();const g=a.createGiftCard('staff','s1',{amountKr:300,recipient:'X'});
 assert.equal(a.redeemGiftCard('staff',g.code,100).balanceKr,200);
 assert.throws(()=>a.redeemGiftCard('staff',g.code,999),/AMOUNT/);
 assert.ok(walletPassPreview(salon(a),{kind:'giftcard',code:g.code,balanceKr:g.balanceKr}).fields[0].value.includes('300'));
 assert.ok(walletPassPreview(salon(a),{kind:'loyalty',stamps:2,name:'Per'}).fields[0].value.includes('2'));
 const tv=a.tv('s1');const txt=JSON.stringify(tv);
 assert.ok(!txt.includes('+47')&&!txt.includes('Lars')&&!txt.includes('Mina'),'TV: no phones/names');
 assert.ok(tv.next.length>=1);
 // finish creates review request for every completed customer
 a.operate('staff','start',{barberId:'omar'});a.operate('staff','finish',{barberId:'omar'});
 const rev=a.db.reviews.find(r=>r.status==='pending');assert.ok(rev,'review request created');
 assert.equal(a.submitReview(rev.token,5).rating,5);
 assert.throws(()=>a.submitReview(rev.token,5),/ALREADY/);
 assert.throws(()=>a.submitReview('nope',9),/REVIEW_NOT_FOUND|RATING/);});

test('shifts affect availability; payment fail-closed, no secret in client',async()=>{
 const a=fresh();const tom=todayKey(2),dk=dayKeyOf(tom);
 a.setShift('company_admin','s1','omar',dk,null);
 assert.ok(a.slots('elite-frisor',tom,'cut','omar').every(x=>!x.available));
 assert.throws(()=>a.setShift('company_admin','s1','omar','xyz',['09:00','10:00']),/DAY_INVALID/);
 assert.equal(barberShift(salon(a),salon(a).barbers[0],dk),null);
 assert.throws(()=>createPaymentAdapter({provider:'vipps'}),/PAYMENT_NOT_CONFIGURED/);
 assert.throws(()=>createPaymentAdapter({provider:'stripe',secretKey:'x'}),/SECRET_IN_CLIENT/);
 const mock=createPaymentAdapter({provider:'vipps',mode:'demo'}).authorizeDeposit({amountKr:100});
 assert.equal(mock.status,'authorized_mock');});

test('deposit policy mock authorization on booking',()=>{
 const a=fresh();salon(a).depositPolicy={enabled:true,amountKr:100,provider:'vipps',cancelHours:4,noShowFeeKr:50};
 const ap=a.bookAppointment('elite-frisor',{name:'Dep',phone:'+4792223333',serviceId:'cut',barberId:'omar',date:todayKey(2),time:'14:00',terms:true,locale:'nb'});
 assert.equal(ap.deposit.status,'authorized_mock');assert.equal(ap.deposit.amountKr,100);});

test('browser defects: per-weekday hours incl Sunday, propagation, overflow, themed inputs',()=>{
 const admin=readFileSync(new URL('../apps/admin/www/index.html',import.meta.url),'utf8');
 const adminJs=readFileSync(new URL('../apps/admin/www/app.js',import.meta.url),'utf8');
 const custJs=readFileSync(new URL('../apps/customer/www/app.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../apps/customer/www/app.css',import.meta.url),'utf8');
 assert.ok(admin.includes('hoursGrid')&&adminJs.includes("'sun'"),'Sunday in admin hours');
 assert.ok(custJs.includes("addEventListener('storage'")&&adminJs.includes("addEventListener('storage'"),'shared-state propagation');
 assert.ok(custJs.includes('tomorrow')||custJs.includes('i morgen'),'next-open names the day');
 assert.ok(css.includes('overflow-x:clip')&&css.includes('.hero{overflow:hidden'),'no decorative overflow scroll');
 assert.ok(css.includes('scroll-margin-top')&&css.includes('color-scheme:dark'),'sticky header + dark inputs');
 assert.ok(css.includes('input[type=time]')&&css.includes('input[type=file]'),'themed time/file inputs');
 const s=seed().salons[0];assert.deepEqual(s.hours.sun,['10:00','16:00'],'demo open Sunday');});

test('Supabase contract: new RPC names, fail-closed without session',async()=>{
 const calls=[];const fakeFetch=async(url,opt)=>{calls.push(url);return{ok:true,json:async()=>[]};};
 const sb=new SupabaseAdapter({url:'https://x.supabase.co',anonKey:'anon'},fakeFetch);
 await sb.slots('elite-frisor',todayKey(1),'cut','omar');
 await sb.tv('elite-frisor');
 assert.ok(calls.some(u=>u.includes('get_available_slots'))&&calls.some(u=>u.includes('get_tv_display')));
 assert.throws(()=>sb.crm('s1',''),/FORBIDDEN/);
 assert.throws(()=>sb.createGiftCard('staff','s1',{amountKr:100}),/FORBIDDEN/);});
