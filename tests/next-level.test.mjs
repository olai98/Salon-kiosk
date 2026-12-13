import test from 'node:test';import assert from 'node:assert';
import{MockAdapter,salonOpenState,slugify,computeAnalytics,pollTicket,normalizeHours}from'../packages/shared/src/core.js';
const mem=()=>{let m={};return{getItem:k=>m[k]||null,setItem:(k,v)=>m[k]=v};};
const salon={timezone:'Europe/Oslo',hours:{mon:['09:00','18:00'],sun:null,sat:['20:00','02:00']}};
test('opening hours + timezone + overnight',()=>{
 assert.equal(salonOpenState(salon,new Date('2026-12-14T10:00:00Z')).open,true); // Mon 11:00 Oslo
 assert.equal(salonOpenState(salon,new Date('2026-12-14T20:00:00Z')).open,false);
 assert.equal(salonOpenState(salon,new Date('2026-12-13T10:00:00Z')).open,false); // Sunday closed
 const night=salonOpenState(salon,new Date('2026-12-13T00:30:00Z')); // Sun 01:30 Oslo, Sat overnight
 assert.equal(night.open,true);assert.equal(night.closesAt,'02:00');
 assert.equal(salonOpenState({timezone:'Bad/Zone',hours:{}},new Date()).open,true);});
test('join blocked when closed, consent still separate',()=>{
 const db=new MockAdapter(mem());db.db.salons[0].hours={mon:null,tue:null,wed:null,thu:null,fri:null,sat:null,sun:null};
 assert.throws(()=>db.join('elite-frisor',{name:'A',phone:'90000000',serviceId:'cut',terms:true,loyalty:false}),/SALON_CLOSED/);});
test('onboarding wizard core: slugify, checklist, duplicate',()=>{
 const db=new MockAdapter(mem());
 const r=db.onboard('company_admin',{name:'Frisør Ærlig Øst',city:'Arendal',barbers:['Kari','Lars']});
 assert.equal(r.salon.slug,'frisor-arlig-ost');assert.equal(r.salon.subscription,'trialing');
 assert(r.checklist.find(c=>c.key==='qr').done);assert(!r.checklist.find(c=>c.key==='team').done);
 assert.throws(()=>db.onboard('company_admin',{name:'Frisør Ærlig Øst'}),/SLUG_TAKEN/);
 assert.throws(()=>db.onboard('staff',{name:'X Salong'}),/FORBIDDEN/);
 assert.equal(slugify('  Nordic   Cut!! '),'nordic-cut');});
test('staff invites roles + revoke',()=>{
 const db=new MockAdapter(mem());
 const m=db.invite('company_admin','s1',{name:'Kari',email:'Kari@X.no',role:'staff'});
 assert.equal(m.status,'invited');assert.equal(m.email,'kari@x.no');
 assert.throws(()=>db.invite('company_admin','s1',{email:'kari@x.no',role:'staff'}),/MEMBER_EXISTS/);
 assert.throws(()=>db.invite('company_admin','s1',{email:'bad',role:'staff'}),/EMAIL_INVALID/);
 assert.throws(()=>db.invite('staff','s1',{email:'a@b.no',role:'staff'}),/FORBIDDEN/);
 db.revokeMember('company_admin',m.id);
 assert.equal(db.db.members.find(x=>x.id===m.id).status,'revoked');});
test('analytics from state',()=>{
 const db=new MockAdapter(mem());const a=db.analytics('s1');
 assert.equal(a.visits,3);assert.equal(a.noShows,1);assert.equal(a.noShowRate,25);
 assert.equal(a.revenueKr,1550);assert.equal(a.avgWaitMinutes,10);
 assert.equal(a.byBarber.find(b=>b.barberId==='omar').completed,2);
 assert.equal(a.byBarber.find(b=>b.barberId==='omar').waitingFor,1);});
test('live ticket status + polling stops at terminal',async()=>{
 const db=new MockAdapter(mem());const st=db.ticket('q2');
 assert.equal(st.position,2);assert.equal(st.ahead,1);
 let calls=0;const seen=[];
 const p=pollTicket(async()=>{calls++;return{status:calls<2?'waiting':'completed'};},
  {intervalMs:5,onUpdate:s=>seen.push(s.status)});
 for(let i=0;i<200&&seen.length<2;i++)await new Promise(r=>setTimeout(r,10));p.stop();
 assert.deepEqual(seen,['waiting','completed']);});
test('normalizeHours defaults + invalid',()=>{
 assert.deepEqual(normalizeHours(null).sun,null);
 assert.equal(normalizeHours({mon:['25:00','26:00']}).mon,null);});
