// Shared domain/security core. Framework-free; bundled locally into each app.
// Mock adapter is DEMO ONLY. Production adapter must call Supabase RPCs; RLS is the boundary.
export const ROLES={company_admin:['salon:create','salon:edit:any','subscription:edit','audit:read','queue:operate:any'],salon_owner:['salon:edit:own','queue:operate:own','audit:read:own'],staff:['queue:operate:own']};
export const can=(role,perm)=> (ROLES[role]||[]).includes(perm);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizePhone(raw){let d=String(raw||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[\s()-]/g,'');if(d.startsWith('00'))d='+'+d.slice(2);if(/^[0-9]{8}$/.test(d))d='+47'+d;return d;}
export const validPhone=p=>/^\+[1-9][0-9]{7,14}$/.test(normalizePhone(p));
export const validSlug=s=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s||'')&&(s.length>=3&&s.length<=50);
export const cleanText=(s,max=120)=>String(s||'').trim().slice(0,max);
export function validateJoin(x){const e=[];if(!cleanText(x.name,60))e.push('NAME_REQUIRED');if(!validPhone(x.phone))e.push('PHONE_INVALID');if(!x.serviceId)e.push('SERVICE_REQUIRED');if(x.terms!==true)e.push('TERMS_REQUIRED');return e;} // loyalty never required
export class RateLimiter{constructor(limit=5,windowMs=60000){this.limit=limit;this.windowMs=windowMs;this.hits=new Map();}allow(key,now=Date.now()){const a=(this.hits.get(key)||[]).filter(t=>now-t<this.windowMs);if(a.length>=this.limit){this.hits.set(key,a);return false;}a.push(now);this.hits.set(key,a);return true;}}
export const dateKeyOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// Calendar arithmetic (not +86400000ms) so DST never shifts the date.
export const todayKey=(plus=0,now=new Date())=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+plus);return dateKeyOf(d);};
export const dateKeyPlus=(dateStr,plus=0)=>{const d=new Date(dateStr+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+plus);return d.toISOString().slice(0,10);};
export const seed=()=>({salons:[{id:'s1',slug:'elite-frisor',name:'Elite Frisør',city:'Kristiansand',primary:'#075ec9',bg:'#f4f7fa',font:'Inter',radius:18,loyaltyAfter:3,subscription:'active',timezone:'Europe/Oslo',hours:{mon:['09:00','18:00'],tue:['09:00','18:00'],wed:['09:00','18:00'],thu:['09:00','20:00'],fri:['09:00','18:00'],sat:['10:00','16:00'],sun:['10:00','16:00']},services:[{id:'cut',name:'Hårklipp',minutes:30,price:450},{id:'beard',name:'Skjegg',minutes:20,price:300},{id:'both',name:'Klipp + skjegg',minutes:45,price:650}],depositPolicy:{enabled:false,amountKr:100,provider:'vipps',cancelHours:4,noShowFeeKr:0},links:{google:'',instagram:'',maps:'',googleReviews:false,googleMaps:false,googleCalendar:false},barbers:[{id:'omar',name:'Omar',status:'free',shifts:{mon:['09:00','18:00'],tue:['09:00','18:00'],wed:['09:00','18:00'],thu:['09:00','20:00'],fri:['09:00','18:00'],sat:['10:00','16:00'],sun:['10:00','16:00']}},{id:'adam',name:'Adam',status:'busy',busyUntil:Date.now()+12*60000,current:'Walk-in',shifts:{mon:['09:00','17:00'],tue:['09:00','17:00'],wed:null,thu:['09:00','20:00'],fri:['09:00','17:00'],sat:null,sun:null}},{id:'yusuf',name:'Yusuf',status:'free',shifts:{mon:['10:00','18:00'],tue:['10:00','18:00'],wed:['10:00','18:00'],thu:['10:00','20:00'],fri:['10:00','18:00'],sat:['10:00','16:00'],sun:['10:00','16:00']}}]}],queue:[{id:'q1',salonId:'s1',code:'A-06',name:'Lars',serviceId:'cut',barberId:null,status:'waiting',loyalty:true,createdAt:Date.now()-600000},{id:'h1',salonId:'s1',code:'A-01',name:'Per',serviceId:'cut',barberId:'omar',assignedBarberId:'omar',status:'completed',loyalty:true,createdAt:Date.now()-5400000,startedAt:Date.now()-4800000,completedAt:Date.now()-3000000},
{id:'h2',salonId:'s1',code:'A-02',name:'Sara',serviceId:'both',barberId:null,assignedBarberId:'yusuf',status:'completed',loyalty:true,createdAt:Date.now()-4200000,startedAt:Date.now()-3600000,completedAt:Date.now()-900000},
{id:'h3',salonId:'s1',code:'A-03',name:'Jonas',serviceId:'beard',barberId:'adam',status:'no_show',loyalty:false,createdAt:Date.now()-3600000,noShowAt:Date.now()-2400000},
{id:'h4',salonId:'s1',code:'A-04',name:'Aisha',serviceId:'cut',barberId:null,assignedBarberId:'omar',status:'completed',loyalty:false,createdAt:Date.now()-2700000,startedAt:Date.now()-2100000,completedAt:Date.now()-300000},
{id:'q2',salonId:'s1',code:'A-07',name:'Mina',serviceId:'both',barberId:'omar',status:'waiting',loyalty:false,createdAt:Date.now()-300000}],next:8,audit:[],consents:[],members:[{id:'m1',salonId:'s1',name:'Omar (eier)',email:'omar@elitefrisor.no',role:'salon_owner',status:'active'},{id:'m2',salonId:'s1',name:'Adam',email:'adam@elitefrisor.no',role:'staff',status:'active'}],appointments:[{id:'ap1',salonId:'s1',code:'T-01',name:'Kari Nordmann',phone:'+4791111111',serviceId:'cut',barberId:'omar',date:todayKey(),time:'11:00',status:'booked',loyalty:true,createdAt:Date.now()-86400000},{id:'ap2',salonId:'s1',code:'T-02',name:'Ali Hassan',phone:'+4792222222',serviceId:'both',barberId:null,date:todayKey(1),time:'10:30',status:'booked',loyalty:false,createdAt:Date.now()-43200000}],customers:[{id:'c1',salonId:'s1',name:'Per',phone:'+4793333333',notes:'Foretrekker Omar, kort på sidene',stamps:2,loyalty:true},{id:'c2',salonId:'s1',name:'Sara',phone:'+4794444444',notes:'',stamps:1,loyalty:true},{id:'c3',salonId:'s1',name:'Mina',phone:'+4795555555',notes:'Allergi mot parfyme',stamps:0,loyalty:false}],giftCards:[{id:'g1',salonId:'s1',code:'GC-DEMO-500',amountKr:500,balanceKr:500,buyer:'Demo',recipient:'',status:'active',createdAt:Date.now()}],reviews:[],nextAppt:3});
export class MockAdapter{
 constructor(storage){this.storage=storage;this.key='agdertk.mock.v1';this.limiter=new RateLimiter(5,60000);this.load();}
 load(){try{this.db=JSON.parse(this.storage.getItem(this.key))||seed();}catch{this.db=seed();} if(!this.db.salons)this.db=seed();for(const k of['appointments','customers','giftCards','reviews','members','consents','audit'])if(!Array.isArray(this.db[k]))this.db[k]=[];if(!this.db.nextAppt)this.db.nextAppt=1;for(const s of this.db.salons){s.depositPolicy=s.depositPolicy||{enabled:false,amountKr:100,provider:'vipps',cancelHours:4,noShowFeeKr:0};s.links={google:'',instagram:'',maps:'',googleReviews:false,googleMaps:false,googleCalendar:false,...(s.links||{})};if(!s.primary||s.primary.toLowerCase()==='#c9a227')s.primary='#075ec9';if(!s.bg||s.bg.toLowerCase()==='#111827')s.bg='#f4f7fa';s.hours=normalizeHours(s.hours);for(const b of s.barbers||[])b.shifts=b.shifts||{};}}
 save(){try{this.storage.setItem(this.key,JSON.stringify(this.db));}catch{}}
 audit(actor,action,detail){this.db.audit.unshift({at:new Date().toISOString(),actor,action,detail});this.db.audit=this.db.audit.slice(0,500);}
 salon(slug){return this.db.salons.find(s=>s.slug===slug)||this.db.salons[0];}
 join(slug,input,actor='customer'){if(!this.limiter.allow('join:'+normalizePhone(input.phone)))throw Error('RATE_LIMITED');const errs=validateJoin(input);if(errs.length)throw Error(errs[0]);const s=this.db.salons.find(x=>x.slug===slug);if(!s)throw Error('SALON_NOT_FOUND');if(!s.services.some(x=>x.id===input.serviceId))throw Error('SERVICE_NOT_FOUND');if(input.barberId&&!s.barbers.some(x=>x.id===input.barberId))throw Error('BARBER_NOT_FOUND');if(s.subscription!=='active'&&s.subscription!=='trialing')throw Error('SUBSCRIPTION_INACTIVE');if(!salonOpenState(s).open)throw Error('SALON_CLOSED');const phone=normalizePhone(input.phone);if(this.db.queue.some(q=>q.salonId===s.id&&q.phone===phone&&['waiting','called'].includes(q.status)))throw Error('DUPLICATE_ACTIVE_BOOKING');const entry={id:'q'+Date.now(),salonId:s.id,code:'A-'+String(this.db.next++).padStart(2,'0'),name:cleanText(input.name,60),phone,serviceId:input.serviceId,barberId:input.barberId||null,status:'waiting',loyalty:input.loyalty===true,createdAt:Date.now()};this.db.queue.push(entry);this.db.consents.push({entryId:entry.id,type:'queue_terms',at:new Date().toISOString(),locale:input.locale||'nb'});if(entry.loyalty)this.db.consents.push({entryId:entry.id,type:'loyalty_marketing',at:new Date().toISOString(),locale:input.locale||'nb',maxPerMonth:4,stopFromFirst:true});this.audit(actor,'queue.join',entry.code);this.save();return entry;}
 operate(role,action,payload={}){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');const s=this.db.salons[0];const q=this.db.queue;
  if(action==='walkin'){const phone=payload.phone?normalizePhone(payload.phone):null;if(phone&&!validPhone(phone))throw Error('PHONE_INVALID');if(phone&&q.some(x=>x.salonId===s.id&&x.phone===phone&&['waiting','called','in_service'].includes(x.status)))throw Error('DUPLICATE_ACTIVE_BOOKING');if(payload.serviceId&&!s.services.some(x=>x.id===payload.serviceId))throw Error('SERVICE_NOT_FOUND');if(payload.barberId&&!s.barbers.some(x=>x.id===payload.barberId))throw Error('BARBER_NOT_FOUND');if(!s.services.length)throw Error('SERVICE_NOT_FOUND');const e={id:'q'+Date.now(),salonId:s.id,code:'A-'+String(this.db.next++).padStart(2,'0'),name:cleanText(payload.name||'Walk-in',60),phone,serviceId:payload.serviceId||s.services[0].id,barberId:payload.barberId||null,status:'waiting',loyalty:false,createdAt:Date.now()};q.push(e);this.audit(role,'queue.walkin',e.code);this.save();return e;}
  if(action==='callnext'||action==='call_next'){const b=s.barbers.find(x=>x.id===payload.barberId);if(!b)throw Error('BARBER_NOT_FOUND');if(b.status!=='free'||q.some(x=>x.assignedBarberId===b.id&&['called','in_service'].includes(x.status)))throw Error(q.some(x=>x.assignedBarberId===b.id&&x.status==='called')?'ENTRY_ALREADY_CALLED':'BARBER_NOT_FREE');const e=q.filter(x=>x.status==='waiting'&&(!x.barberId||x.barberId===b.id)).sort((a,c)=>((c.barberId===b.id)-(a.barberId===b.id))||a.createdAt-c.createdAt)[0];if(!e)throw Error('NO_ELIGIBLE_CUSTOMER');e.status='called';e.assignedBarberId=b.id;e.calledAt=Date.now();b.status='busy';b.current=e.name;b.currentEntryId=e.id;const svc=s.services.find(x=>x.id===e.serviceId);b.busyUntil=Date.now()+(svc?.minutes||30)*60000;this.audit(role,'queue.call_next',e.code+'->'+b.name);this.save();return e;}
  if(action==='status'){const b=s.barbers.find(x=>x.id===payload.barberId);if(!b)throw Error('BARBER_NOT_FOUND');if(!['free','break'].includes(payload.status))throw Error('STATUS_INVALID');if(b.status==='busy')throw Error('BARBER_BUSY');b.status=payload.status;b.current=null;b.currentEntryId=null;b.busyUntil=null;this.audit(role,'barber.status',payload.barberId+':'+payload.status);}
  if(action==='start'){const b=s.barbers.find(x=>x.id===payload.barberId);if(!b)throw Error('BARBER_NOT_FOUND');const called=q.find(x=>x.assignedBarberId===b.id&&x.status==='called');if(!called&&(b.status!=='free'||q.some(x=>x.assignedBarberId===b.id&&x.status==='in_service')))throw Error('BARBER_NOT_FREE');const e=called||q.filter(x=>x.status==='waiting'&&(!x.barberId||x.barberId===b.id)).sort((a,c)=>((c.barberId===b.id)-(a.barberId===b.id))||a.createdAt-c.createdAt)[0];if(!e)throw Error('NO_ELIGIBLE_CUSTOMER');e.status='in_service';e.startedAt=Date.now();e.assignedBarberId=b.id;b.status='busy';b.current=e.name;b.currentEntryId=e.id;const svc=s.services.find(x=>x.id===e.serviceId);b.busyUntil=Date.now()+(svc?.minutes||30)*60000;this.audit(role,'queue.start',e.code+'->'+b.name);}
  if(action==='finish'){const b=s.barbers.find(x=>x.id===payload.barberId);if(!b)throw Error('BARBER_NOT_FOUND');if(b.status!=='busy'||!b.currentEntryId)throw Error('BARBER_NOT_BUSY');const e=q.find(x=>x.id===b.currentEntryId);if(e){e.status='completed';e.completedAt=Date.now();this._afterComplete(s,e);}b.status='free';b.current=null;b.currentEntryId=null;b.busyUntil=null;this.audit(role,'queue.finish',b.name);}
  if(action==='noshow'){const e=q.find(x=>x.id===payload.entryId);if(!e)throw Error('ENTRY_NOT_FOUND');if(['waiting','called'].includes(e.status)){e.status='no_show';e.noShowAt=Date.now();const bb=s.barbers.find(x=>x.id===e.assignedBarberId);if(bb&&bb.currentEntryId===e.id){bb.status='free';bb.current=null;bb.currentEntryId=null;bb.busyUntil=null;}}this.audit(role,'queue.noshow',e?.code||'');}
  if(action==='cancel'){const e=q.find(x=>x.id===payload.entryId);if(!e)throw Error('ENTRY_NOT_FOUND');if(['waiting','called'].includes(e.status)){e.status='cancelled';e.cancelledAt=Date.now();const bb=s.barbers.find(x=>x.id===e.assignedBarberId);if(bb&&bb.currentEntryId===e.id){bb.status='free';bb.current=null;bb.currentEntryId=null;bb.busyUntil=null;}}this.audit(role,'queue.cancel',e?.code||'');}
  this.save();return this.db;}
 adminSave(role,salon){if(!can(role,'salon:edit:any'))throw Error('FORBIDDEN');if(!validSlug(salon.slug))throw Error('SLUG_INVALID');if(!cleanText(salon.name))throw Error('NAME_REQUIRED');if(!Array.isArray(salon.services)||!salon.services.length)throw Error('SERVICES_REQUIRED');if(!Array.isArray(salon.barbers)||!salon.barbers.length)throw Error('BARBERS_REQUIRED');if(salon.subscription&&!['trialing','active','past_due','suspended','cancelled'].includes(salon.subscription))throw Error('SUBSCRIPTION_INVALID');if(this.db.salons.some(x=>x.slug===salon.slug&&x.id!==salon.id))throw Error('SLUG_TAKEN');const i=this.db.salons.findIndex(s=>s.id===salon.id);if(i>=0)this.db.salons[i]={...this.db.salons[i],...salon};else this.db.salons.push(salon);this.audit(role,'salon.save',salon.slug);this.save();return salon;} onboard(role,input={}){if(!can(role,'salon:create'))throw Error('FORBIDDEN');
  const name=cleanText(input.name,80);if(!name)throw Error('NAME_REQUIRED');
  const slug=(input.slug||slugify(name)).toLowerCase();if(!validSlug(slug))throw Error('SLUG_INVALID');
  if(this.db.salons.some(s=>s.slug===slug))throw Error('SLUG_TAKEN');
  const services=(input.services?.length?input.services:[{name:'Hårklipp',minutes:30,price:450},{name:'Skjegg',minutes:20,price:300}])
   .slice(0,50).map((x,i)=>({id:'svc'+i,name:cleanText(x.name,80),minutes:Math.min(240,Math.max(5,+x.minutes||30)),price:Math.max(0,+x.price||0)})).filter(x=>x.name);
  const barbers=(input.barbers?.length?input.barbers:['Frisør 1']).slice(0,30)
   .map((n,i)=>({id:'b'+i,name:cleanText(typeof n==='string'?n:n.name,80),status:'free'})).filter(b=>b.name);
  if(!services.length)throw Error('SERVICES_REQUIRED');if(!barbers.length)throw Error('BARBERS_REQUIRED');
  const salon={id:'s'+Date.now(),slug,name,city:cleanText(input.city||'',60),primary:input.primary||'#075ec9',bg:input.bg||'#f4f7fa',links:{google:'',instagram:'',maps:'',googleReviews:false,googleMaps:false,googleCalendar:false},depositPolicy:{enabled:false,amountKr:100,provider:'vipps',cancelHours:4,noShowFeeKr:0},
   font:input.font||'Inter',radius:18,loyaltyAfter:Math.min(10,Math.max(2,+input.loyaltyAfter||3)),subscription:'trialing',
   timezone:validTimezone(input.timezone)?input.timezone:'Europe/Oslo',hours:normalizeHours(input.hours),services,barbers};
  this.db.salons.push(salon);this.audit(role,'salon.onboard',slug);this.save();
  return{salon,checklist:onboardingChecklist(salon,this.db)};}
 invite(role,salonId,input={}){if(!can(role,'salon:edit:any')&&role!=='salon_owner')throw Error('FORBIDDEN');
  const email=String(input.email||'').trim().toLowerCase();if(!validEmail(email))throw Error('EMAIL_INVALID');
  if(!['staff','salon_owner'].includes(input.role))throw Error('ROLE_INVALID');
  if(!this.db.salons.some(s=>s.id===salonId))throw Error('SALON_NOT_FOUND');
  this.db.members=this.db.members||[];
  if(this.db.members.some(m=>m.salonId===salonId&&m.email===email&&m.status!=='revoked'))throw Error('MEMBER_EXISTS');
  const m={id:'m'+Date.now(),salonId,name:cleanText(input.name||'',60),email,role:input.role,status:'invited',invitedAt:new Date().toISOString()};
  this.db.members.push(m);this.audit(role,'member.invite',email+':'+input.role);this.save();return m;}
 revokeMember(role,memberId){if(!can(role,'salon:edit:any')&&role!=='salon_owner')throw Error('FORBIDDEN');
  const m=(this.db.members||[]).find(x=>x.id===memberId);if(!m)throw Error('MEMBER_NOT_FOUND');
  m.status='revoked';this.audit(role,'member.revoke',m.email);this.save();return m;}

 _salonById(id){return this.db.salons.find(x=>x.id===id)||this.db.salons[0];}
 _customerUpsert(salonId,name,phone,loyalty){const ph=phone?normalizePhone(phone):null;
  let c=this.db.customers.find(x=>x.salonId===salonId&&ph&&x.phone===ph);
  if(!c){c={id:'c'+Date.now()+Math.floor(Math.random()*999),salonId,name:cleanText(name,60),phone:ph,notes:'',stamps:0,loyalty:!!loyalty};this.db.customers.push(c);}
  if(name)c.name=cleanText(name,60);if(loyalty)c.loyalty=true;return c;}
 _afterComplete(s,e){ // every completed customer gets the same review ask (no gating)
  if(!this.db.reviews.some(r=>r.entryId===e.id))
   this.db.reviews.unshift({id:'r'+Date.now(),salonId:s.id,entryId:e.id,code:e.code,name:e.name,phone:e.phone||null,
    token:'rev-'+e.id+'-'+Math.random().toString(36).slice(2,10),status:'pending',rating:null,comment:'',createdAt:Date.now()});
  if(e.loyalty&&e.phone){const c=this._customerUpsert(s.id,e.name,e.phone,true);c.stamps=(c.stamps||0)+1;}}
 slots(slug,date,serviceId,barberId){this.load();const s=this.db.salons.find(x=>x.slug===slug);if(!s)throw Error('SALON_NOT_FOUND');
  return availableSlots(s,this.db,{date,serviceId,barberId});}
 bookAppointment(slug,input={}){if(!this.limiter.allow('appt:'+normalizePhone(input.phone)))throw Error('RATE_LIMITED');
  const errs=validateJoin(input);if(errs.length)throw Error(errs[0]);
  const s=this.db.salons.find(x=>x.slug===slug);if(!s)throw Error('SALON_NOT_FOUND');
  if(s.subscription!=='active'&&s.subscription!=='trialing')throw Error('SUBSCRIPTION_INACTIVE');
  const svc=s.services.find(x=>x.id===input.serviceId);if(!svc)throw Error('SERVICE_NOT_FOUND');
  if(input.barberId&&!s.barbers.some(b=>b.id===input.barberId))throw Error('BARBER_NOT_FOUND');
  const slot=availableSlots(s,this.db,{date:input.date,serviceId:input.serviceId,barberId:input.barberId||null})
    .find(x=>x.time===input.time&&x.available);
  if(!slot)throw Error('SLOT_UNAVAILABLE');
  const phone=normalizePhone(input.phone);
  if(this.db.appointments.some(a=>a.salonId===s.id&&a.phone===phone&&a.date===input.date&&a.status==='booked'))
   throw Error('DUPLICATE_ACTIVE_BOOKING');
  const barberId=input.barberId||slot.barberId;
  let deposit=null;
  if(s.depositPolicy?.enabled){const pay=createPaymentAdapter({provider:s.depositPolicy.provider,mode:'demo'});
   deposit=pay.authorizeDeposit({amountKr:s.depositPolicy.amountKr,reference:'appt-'+Date.now()});}
  const appt={id:'ap'+Date.now(),salonId:s.id,code:'T-'+String(this.db.nextAppt++).padStart(2,'0'),
   name:cleanText(input.name,60),phone,serviceId:input.serviceId,barberId,date:input.date,time:input.time,
   status:'booked',loyalty:input.loyalty===true,deposit,createdAt:Date.now()};
  this.db.appointments.push(appt);this._customerUpsert(s.id,appt.name,phone,appt.loyalty);
  this.db.consents.push({entryId:appt.id,type:'queue_terms',at:new Date().toISOString(),locale:input.locale||'nb'});
  if(appt.loyalty)this.db.consents.push({entryId:appt.id,type:'loyalty_marketing',at:new Date().toISOString(),locale:input.locale||'nb',maxPerMonth:4,stopFromFirst:true});
  this.audit('customer','appointment.book',appt.code+' '+appt.date+' '+appt.time);this.save();return appt;}
 checkInAppointment(role,apptId){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');
  const a=this.db.appointments.find(x=>x.id===apptId);if(!a)throw Error('APPOINTMENT_NOT_FOUND');
  if(a.status!=='booked')throw Error('APPOINTMENT_NOT_BOOKED');
  const s=this._salonById(a.salonId);
  if(a.phone&&this.db.queue.some(q=>q.salonId===s.id&&q.phone===a.phone&&['waiting','called','in_service'].includes(q.status)))
   throw Error('DUPLICATE_ACTIVE_BOOKING');
  const e={id:'q'+Date.now(),salonId:s.id,code:'A-'+String(this.db.next++).padStart(2,'0'),name:a.name,phone:a.phone,
   serviceId:a.serviceId,barberId:a.barberId||null,status:'waiting',loyalty:!!a.loyalty,appointmentId:a.id,createdAt:Date.now()};
  this.db.queue.push(e);a.status='checked_in';a.queueEntryId=e.id;
  this.audit(role,'appointment.checkin',a.code+'->'+e.code);this.save();return e;}
 cancelAppointment(role,apptId){const a=this.db.appointments.find(x=>x.id===apptId);if(!a)throw Error('APPOINTMENT_NOT_FOUND');
  if(a.status==='booked'){a.status='cancelled';a.cancelledAt=Date.now();}
  this.audit(role||'customer','appointment.cancel',a.code);this.save();return a;}
 appointmentsForDay(salonId,date){this.load();return this.db.appointments
  .filter(a=>a.salonId===salonId&&a.date===date&&a.status!=='cancelled')
  .sort((a,b)=>a.time.localeCompare(b.time));}
 crm(salonId,query=''){this.load();return crmList(this.db,salonId,query);}
 updateCustomerNote(role,customerId,notes){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');
  const c=this.db.customers.find(x=>x.id===customerId);if(!c)throw Error('CUSTOMER_NOT_FOUND');
  c.notes=cleanText(notes,500);this.audit(role,'crm.note',c.name);this.save();return c;}
 exportCustomersCsv(salonId){this.load();return customersCsv(this.db,salonId);}
 createGiftCard(role,salonId,input={}){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');
  const amount=Math.round(+input.amountKr||0);if(amount<50||amount>10000)throw Error('AMOUNT_INVALID');
  const code='GC-'+Math.random().toString(36).slice(2,6).toUpperCase()+'-'+amount;
  const g={id:'g'+Date.now(),salonId,code,amountKr:amount,balanceKr:amount,buyer:cleanText(input.buyer||'',60),
   recipient:cleanText(input.recipient||'',60),status:'active',createdAt:Date.now()};
  this.db.giftCards.unshift(g);this.audit(role,'giftcard.create',code);this.save();return g;}
 giftCard(code){this.load();const g=this.db.giftCards.find(x=>x.code===String(code||'').trim().toUpperCase());
  if(!g)throw Error('GIFTCARD_NOT_FOUND');return g;}
 redeemGiftCard(role,code,amountKr){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');
  const g=this.giftCard(code);const amt=Math.round(+amountKr||0);
  if(amt<=0||amt>g.balanceKr)throw Error('AMOUNT_INVALID');
  g.balanceKr-=amt;if(g.balanceKr===0)g.status='redeemed';
  this.audit(role,'giftcard.redeem',g.code+' -'+amt);this.save();return g;}
 submitReview(token,rating,comment=''){const r=this.db.reviews.find(x=>x.token===token);
  if(!r)throw Error('REVIEW_NOT_FOUND');if(r.status==='submitted')throw Error('REVIEW_ALREADY_SUBMITTED');
  const n=Math.round(+rating);if(n<1||n>5)throw Error('RATING_INVALID');
  r.rating=n;r.comment=cleanText(comment,500);r.status='submitted';r.submittedAt=Date.now();
  this.audit('customer','review.submit',r.code+' '+n);this.save();return r;}
 reviewStats(salonId){this.load();const rs=this.db.reviews.filter(r=>r.salonId===salonId);
  const done=rs.filter(r=>r.status==='submitted');
  return{asked:rs.length,submitted:done.length,avg:done.length?Math.round(done.reduce((a,r)=>a+r.rating,0)/done.length*10)/10:null,reviews:rs};}
 setShift(role,salonId,barberId,day,range){if(!can(role,'salon:edit:any')&&role!=='salon_owner')throw Error('FORBIDDEN');
  const s=this._salonById(salonId);const b=s.barbers.find(x=>x.id===barberId);if(!b)throw Error('BARBER_NOT_FOUND');
  if(!DAY_KEYS.includes(day))throw Error('DAY_INVALID');
  if(range!==null&&(!Array.isArray(range)||hhmm(range[0])===null||hhmm(range[1])===null||hhmm(range[1])<=hhmm(range[0])))
   throw Error('SHIFT_INVALID');
  b.shifts=b.shifts||{};b.shifts[day]=range;this.audit(role,'barber.shift',b.name+' '+day);this.save();return b;}
 tv(salonId){this.load();return tvDisplay(this.db,salonId);}
 ticket(entryId){this.load();const e=this.db.queue.find(q=>q.id===entryId);if(!e)throw Error('ENTRY_NOT_FOUND');
  const s=this.db.salons.find(x=>x.id===e.salonId);return ticketStatus(s,this.db.queue,e);}
 analytics(salonId){this.load();return computeAnalytics(this.db,salonId);}
}
// Effective chair availability: a called/in-service customer seated with a barber
// makes that barber busy even if barber.status is stale (legacy/pre-fix state).
// Shift-aware: day-off / shift not started / shift ended => 'off', never
// Ledig/Opptatt. A seated or actively-serving barber stays busy regardless.
export function barberAvailability(salon,queue=[],now=new Date()){const seated=new Map();for(const q of queue||[]){if(q.salonId===salon.id&&['called','in_service'].includes(q.status)&&q.assignedBarberId)seated.set(q.assignedBarberId,q);}
 const{day,minutes}=salonLocalNow(salon,now);
 return salon.barbers.map(b=>{const e=seated.get(b.id);const sh=barberShift(salon,b,day);
  let status=e?'busy':b.status,offReason=null;
  if(!e){ // off-shift wins over stale busy/free; seated customer wins over all
   if(!sh){status='off';offReason='dayoff';}
   else if(minutes<hhmm(sh[0])){status='off';offReason='before';}
   else if(hhmm(sh[1])>hhmm(sh[0])&&minutes>=hhmm(sh[1])){status='off';offReason='after';}}
  return{...b,status,offReason,shift:sh||null,shiftStart:sh?sh[0]:null,shiftEnd:sh?sh[1]:null,
   current:e?e.name:(b.current||null),currentEntryId:e?e.id:(b.currentEntryId||null),seatedEntry:e||null};});}
export function chairCounts(salon,queue=[],now=new Date()){const bs=barberAvailability(salon,queue,now);return{free:bs.filter(b=>b.status==='free').length,busy:bs.filter(b=>b.status==='busy').length,break:bs.filter(b=>b.status==='break').length,off:bs.filter(b=>b.status==='off').length,waiting:(queue||[]).filter(q=>q.salonId===salon.id&&q.status==='waiting').length};}
export function waitEstimate(salon,queue,barberId,now=new Date()){const waiting=queue.filter(q=>q.salonId===salon.id&&q.status==='waiting'&&(!barberId||!q.barberId||q.barberId===barberId));const mins=waiting.reduce((a,q)=>a+(salon.services.find(s=>s.id===q.serviceId)?.minutes||30),0);const bs=barberAvailability(salon,queue,now);const free=bs.filter(b=>b.status==='free'&&(!barberId||b.id===barberId)).length;const base=free?0:10;const est=base+Math.round(mins/Math.max(1,bs.filter(b=>!['break','off'].includes(b.status)).length));return{min:est,max:est+5};}


// ---------- Opening hours + salon timezone ----------
export const DAY_KEYS=['sun','mon','tue','wed','thu','fri','sat'];
export const DEFAULT_HOURS={mon:['09:00','18:00'],tue:['09:00','18:00'],wed:['09:00','18:00'],thu:['09:00','18:00'],fri:['09:00','18:00'],sat:['10:00','16:00'],sun:null};
const hhmm=v=>{const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(v||''));return m?(+m[1])*60+(+m[2]):null;};
export function normalizeHours(h){if(h&&typeof h==='object'&&!Object.keys(h).length){const all={};DAY_KEYS.forEach(d=>all[d]=['00:00','23:59']);return all;}const out={};for(const d of DAY_KEYS.slice(1).concat('sun')){
  const v=h&&h[d];out[d]=(Array.isArray(v)&&hhmm(v[0])!==null&&hhmm(v[1])!==null)?[v[0],v[1]]:(h?null:DEFAULT_HOURS[d]);}return out;}
export function validTimezone(tz){try{new Intl.DateTimeFormat('en',{timeZone:tz});return !!tz;}catch{return false;}}
export function salonLocalNow(salon,now=new Date()){const tz=validTimezone(salon?.timezone)?salon.timezone:'Europe/Oslo';
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:tz,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const get=t=>parts.find(p=>p.type===t)?.value;
  const day={Sun:'sun',Mon:'mon',Tue:'tue',Wed:'wed',Thu:'thu',Fri:'fri',Sat:'sat'}[get('weekday')];
  return{day,minutes:(+get('hour'))*60+(+get('minute')),timezone:tz};}
export function salonOpenState(salon,now=new Date()){const hours=normalizeHours(salon?.hours);
  const{day,minutes,timezone}=salonLocalNow(salon,now);const today=hours[day];
  const inRange=r=>{if(!r)return false;const[a,b]=[hhmm(r[0]),hhmm(r[1])];
    return b>a?(minutes>=a&&minutes<b):(minutes>=a||minutes<b);}; // b<=a = overnight
  const prev=DAY_KEYS[(DAY_KEYS.indexOf(day)+6)%7],pr=hours[prev];
  const overnightTail=pr&&hhmm(pr[1])<=hhmm(pr[0])&&minutes<hhmm(pr[1]);
  const open=inRange(today)||!!overnightTail;
  let closesAt=null,opensAt=null;
  if(open)closesAt=overnightTail?pr[1]:today[1];
  else{for(let i=0;i<7;i++){const d=DAY_KEYS[(DAY_KEYS.indexOf(day)+i)%7],r=hours[d];
    if(r&&(i>0||minutes<hhmm(r[0]))){opensAt={day:d,time:r[0]};break;}}}
  return{open,closesAt,opensAt,timezone,day};}
export const slugify=s=>String(s||'').toLowerCase().replace(/[æå]/g,'a').replace(/ø/g,'o')
  .normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
export function safeLink(v){let u=String(v||'').trim();if(!u)return'';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const x=new URL(u);return x.protocol==='https:'?x.href:'';}catch{return'';}}
export function buildIcs(salon,appt){const escI=v=>String(v||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');const svc=(salon.services||[]).find(x=>x.id===appt.serviceId);const mins=svc?.minutes||30;const start=new Date(appt.date+'T'+appt.time+':00');const end=new Date(start.getTime()+mins*60000);const f=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AgderTK//Salon Kiosk//NB','BEGIN:VEVENT','UID:'+(appt.id||appt.code)+'@salonkiosk','DTSTAMP:'+f(new Date()),'DTSTART:'+f(start),'DTEND:'+f(end),'SUMMARY:'+escI(salon.name+' — '+(svc?.name||'Time')),'LOCATION:'+escI([salon.name,salon.city].filter(Boolean).join(', ')),'DESCRIPTION:'+escI('Kode '+(appt.code||'')),'END:VEVENT','END:VCALENDAR'].join('\r\n');}
export const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e||''));
export function onboardingChecklist(salon,db){const members=(db?.members||[]).filter(m=>m.salonId===salon.id);
  return[{key:'services',done:salon.services.length>0},{key:'barbers',done:salon.barbers.length>0},
   {key:'hours',done:Object.values(normalizeHours(salon.hours)).some(Boolean)},
   {key:'team',done:members.length>0},{key:'qr',done:validSlug(salon.slug)},
   {key:'subscription',done:['trialing','active'].includes(salon.subscription)}];}

// ---------- Analytics (derived from queue state; SQL view mirrors this) ----------
export function computeAnalytics(db,salonId){const salon=db.salons.find(s=>s.id===salonId)||db.salons[0];
  const q=db.queue.filter(x=>x.salonId===salon.id);
  const done=q.filter(x=>x.status==='completed'),noShow=q.filter(x=>x.status==='no_show');
  const cancelled=q.filter(x=>x.status==='cancelled'),waiting=q.filter(x=>['waiting','called'].includes(x.status));
  const waits=done.filter(x=>x.startedAt&&x.createdAt).map(x=>(x.startedAt-x.createdAt)/60000);
  const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length*10)/10:null;
  const price=id=>salon.services.find(s=>s.id===id)?.price||0;
  const loyaltyOptIns=(db.consents||[]).filter(c=>c.type==='loyalty_marketing').length
    +q.filter(x=>x.loyalty&&!(db.consents||[]).some(c=>c.entryId===x.id)).length;
  const byBarber=salon.barbers.map(b=>{const mine=done.filter(x=>x.assignedBarberId===b.id||x.barberId===b.id);
    const durs=mine.filter(x=>x.completedAt&&x.startedAt).map(x=>(x.completedAt-x.startedAt)/60000);
    return{barberId:b.id,name:b.name,completed:mine.length,avgMinutes:avg(durs),
      waitingFor:q.filter(x=>x.status==='waiting'&&x.barberId===b.id).length};});
  const decided=done.length+noShow.length;
  return{salonId:salon.id,visits:done.length,waitingNow:waiting.length,noShows:noShow.length,
    noShowRate:decided?Math.round(noShow.length/decided*100):0,cancelled:cancelled.length,
    avgWaitMinutes:avg(waits),revenueKr:done.reduce((a,x)=>a+price(x.serviceId),0),
    loyaltyOptIns,loyaltyRate:q.length?Math.round(q.filter(x=>x.loyalty).length/q.length*100):0,byBarber};}

// ---------- Live ticket status + polling abstraction ----------
export function ticketStatus(salon,queue,entry){const ahead=queue.filter(x=>x.salonId===entry.salonId
    &&x.status==='waiting'&&x.createdAt<entry.createdAt
    &&(!entry.barberId||!x.barberId||x.barberId===entry.barberId)).length;
  const w=salon?waitEstimate(salon,queue,entry.barberId):{min:0,max:0};
  return{code:entry.code,status:entry.status,position:entry.status==='waiting'?ahead+1:null,
    ahead:entry.status==='waiting'?ahead:0,waitMin:w.min,waitMax:w.max,
    barberId:entry.barberId||null,assignedBarberId:entry.assignedBarberId||null,serviceId:entry.serviceId||null};}
export function pollTicket(fetchStatus,{intervalMs=5000,onUpdate,onError,maxBackoffMs=60000}={}){
  let stopped=false,timer=null,delay=intervalMs;
  const tick=async()=>{if(stopped)return;
    try{const st=await fetchStatus();delay=intervalMs;onUpdate&&onUpdate(st);
      if(['completed','no_show','cancelled'].includes(st?.status))return stop();}
    catch(e){onError&&onError(e);delay=Math.min(maxBackoffMs,delay*2);}
    if(!stopped)timer=setTimeout(tick,delay);};
  const stop=()=>{stopped=true;if(timer)clearTimeout(timer);};
  timer=setTimeout(tick,intervalMs);return{stop};}


// ---------- Appointments merged with walk-in queue + shifts ----------
// Slots derive from opening hours, per-barber shifts, service duration and
// existing appointments. A named barber's slot is only that barber's; "any"
// is available when at least one barber on shift is free for the whole service.
export const minsToHHMM=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export function salonLocalDate(salon,now=new Date()){const tz=validTimezone(salon?.timezone)?salon.timezone:'Europe/Oslo';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const g=t=>parts.find(x=>x.type===t)?.value;return g('year')+'-'+g('month')+'-'+g('day');}
export function dayKeyOf(dateStr){const d=new Date(dateStr+'T12:00:00Z');return DAY_KEYS[d.getUTCDay()];}
export function barberShift(salon,barber,day){const sh=barber.shifts||{};
 if(day in sh)return sh[day]; // explicit null = day off
 return normalizeHours(salon.hours)[day];}
export function availableSlots(salon,db,{date,serviceId,barberId=null,stepMinutes=15,now=new Date()}={}){
 const svc=salon.services.find(x=>x.id===serviceId);if(!svc||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return[];
 const day=dayKeyOf(date),hours=normalizeHours(salon.hours)[day];if(!hours)return[];
 const open=hhmm(hours[0]);let close=hhmm(hours[1]);if(close<=open)close+=1440; // overnight
 const today=salonLocalDate(salon,now),nowMins=salonLocalNow(salon,now).minutes;
 if(date<today)return[];
 const appts=(db.appointments||[]).filter(a=>a.salonId===salon.id&&a.date===date&&['booked','checked_in'].includes(a.status));
 const barbers=salon.barbers.filter(b=>!barberId||b.id===barberId);
 const out=[];
 for(let t=open;t+svc.minutes<=close;t+=stepMinutes){
  if(date===today&&t<=nowMins)continue;
  const free=barbers.filter(b=>{const sh=barberShift(salon,b,day);if(!sh)return false;
   const a=hhmm(sh[0]);let z=hhmm(sh[1]);if(z<=a)z+=1440;
   if(t<a||t+svc.minutes>z)return false;
   return !appts.some(ap=>ap.barberId===b.id&&(()=>{const s0=hhmm(ap.time);
     const d0=salon.services.find(x=>x.id===ap.serviceId)?.minutes||30;
     return t<s0+d0&&s0<t+svc.minutes;})());});
  out.push({time:minsToHHMM(t%1440),available:free.length>0,barberId:free[0]?.id||null,
   barberName:free[0]?.name||null});}
 return out;}

// ---------- CRM ----------
export function crmList(db,salonId,query=''){const salon=db.salons.find(s=>s.id===salonId)||db.salons[0];
 const byKey=new Map();
 const ensure=(name,phone)=>{let key=phone||('name:'+String(name||'').toLowerCase());if(!phone){const hit=[...byKey.values()].find(r=>r.name.toLowerCase()===String(name||'').toLowerCase());if(hit)key=hit.phone||key;}
  if(!byKey.has(key))byKey.set(key,{id:null,salonId:salon.id,name:name||'',phone:phone||null,notes:'',
   stamps:0,loyalty:false,visits:0,noShows:0,cancelled:0,lastVisit:null,preferredBarber:null,_barbers:{}});
  return byKey.get(key);};
 for(const c of db.customers||[])if(c.salonId===salon.id){
  const r=ensure(c.name,c.phone);r.id=c.id;r.notes=c.notes||'';r.stamps=c.stamps||0;r.loyalty=!!c.loyalty;}
 for(const q of db.queue||[])if(q.salonId===salon.id){
  const r=ensure(q.name,q.phone);if(q.loyalty)r.loyalty=true;
  if(q.status==='completed'){r.visits++;r.lastVisit=Math.max(r.lastVisit||0,q.completedAt||q.createdAt||0);
   const b=q.assignedBarberId||q.barberId;if(b)r._barbers[b]=(r._barbers[b]||0)+1;}
  if(q.status==='no_show')r.noShows++;if(q.status==='cancelled')r.cancelled++;}
 for(const a of db.appointments||[])if(a.salonId===salon.id){const r=ensure(a.name,a.phone);
  if(a.loyalty)r.loyalty=true;}
 const q=String(query||'').trim().toLowerCase();
 return[...byKey.values()].map(r=>{const top=Object.entries(r._barbers).sort((a,b)=>b[1]-a[1])[0];
   r.preferredBarber=top?salon.barbers.find(b=>b.id===top[0])?.name||null:null;delete r._barbers;return r;})
  .filter(r=>!q||r.name.toLowerCase().includes(q)||(r.phone||'').includes(q.replace(/\s/g,'')))
  .sort((a,b)=>(b.lastVisit||0)-(a.lastVisit||0)||a.name.localeCompare(b.name));}
const csvCell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s; // formula-injection guard
 return '"'+s.replace(/"/g,'""')+'"';};
export function customersCsv(db,salonId){
 const rows=[['name','phone','visits','no_shows','last_visit','preferred_barber','loyalty_stamps','notes']];
 for(const r of crmList(db,salonId))rows.push([r.name,r.phone||'',r.visits,r.noShows,
  r.lastVisit?new Date(r.lastVisit).toISOString().slice(0,10):'',r.preferredBarber||'',r.stamps,r.notes]);
 return rows.map(r=>r.map(csvCell).join(',')).join('\n');}

// ---------- TV waiting-room display (no phone numbers, no full names) ----------
export function tvDisplay(db,salonId){const salon=db.salons.find(s=>s.id===salonId)||db.salons[0];
 const svc=id=>salon.services.find(x=>x.id===id)?.name||'';
 const barber=id=>salon.barbers.find(b=>b.id===id)?.name||'';
 const q=(db.queue||[]).filter(x=>x.salonId===salon.id);
 const nowServing=q.filter(x=>['called','in_service'].includes(x.status))
  .map(x=>({code:x.code,service:svc(x.serviceId),barber:barber(x.assignedBarberId||x.barberId),status:x.status}));
 const next=q.filter(x=>x.status==='waiting').sort((a,b)=>a.createdAt-b.createdAt)
  .map(x=>({code:x.code,service:svc(x.serviceId),barber:x.barberId?barber(x.barberId):null}));
 const w=waitEstimate(salon,db.queue);
 return{salon:salon.name,nowServing,next,queueCount:next.length,waitMin:w.min,waitMax:w.max,
  open:salonOpenState(salon).open};}

// ---------- Gift card / loyalty Wallet-ready pass preview (mock) ----------
export function walletPassPreview(salon,{kind='loyalty',code,stamps=0,balanceKr=null,name=''}={}){
 const after=salon.loyaltyAfter||3;
 return{provider:'wallet-ready-mock',platforms:['apple-wallet','google-wallet'],kind,
  organization:salon.name,serial:code||('LOY-'+salon.slug),barcodePayload:code||salon.slug,
  fields:kind==='giftcard'
   ?[{label:'Saldo',value:(balanceKr??0)+' kr'},{label:'Kode',value:code||''}]
   :[{label:'Stempler',value:Math.min(stamps,after)+' / '+after},
     {label:'Belønning',value:'Klipp nr. '+(after+1)+' gratis'}],
  holder:name||null,note:'Preview only — real pass signing needs Apple/Google developer accounts.'};}

// ---------- Payments: deposit abstraction, fail-closed ----------
// Real Vipps/Stripe charging must happen server-side. The client never holds
// secret keys; without a configured server endpoint this refuses to charge.
export function createPaymentAdapter(cfg={}){
 const provider=cfg.provider||'vipps';
 if(!['vipps','stripe'].includes(provider))throw Error('PAYMENT_PROVIDER_INVALID');
 if(cfg.secretKey||cfg.apiKey)throw Error('SECRET_IN_CLIENT');
 if(cfg.mode==='demo')return{provider,mock:true,
  authorizeDeposit({amountKr,reference}){const amt=Math.round(+amountKr||0);
   if(amt<=0)throw Error('AMOUNT_INVALID');
   return{provider,status:'authorized_mock',amountKr:amt,reference:reference||null,
    note:'Demo only — no money moved.'};}};
 if(!cfg.serverEndpoint||!/^https:\/\//.test(cfg.serverEndpoint))throw Error('PAYMENT_NOT_CONFIGURED');
 return{provider,mock:false,async authorizeDeposit({amountKr,reference},fetchFn){
  const f=fetchFn||globalThis.fetch;if(!f)throw Error('PAYMENT_NOT_CONFIGURED');
  const r=await f(cfg.serverEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({provider,amountKr:Math.round(+amountKr||0),reference})}).catch(()=>{throw Error('NETWORK_ERROR');});
  if(!r.ok)throw Error('PAYMENT_FAILED');return r.json();}};}

// ---------- Image upload validation (logo/hero) ----------
// SVG is rejected: it can carry script. Magic bytes must match declared type.
export const IMAGE_LIMITS={logo:{maxBytes:2*1024*1024,maxDim:1024},hero:{maxBytes:5*1024*1024,maxDim:2400}};
const MAGIC={ 'image/png':[0x89,0x50,0x4e,0x47], 'image/jpeg':[0xff,0xd8,0xff] };
export function sniffImage(bytes){const b=bytes||[];for(const[t,m]of Object.entries(MAGIC))if(m.every((v,i)=>b[i]===v))return t;
 if(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return'image/webp';return null;}
export function validateImage(kind,file,headBytes,dims={}){const lim=IMAGE_LIMITS[kind];if(!lim)return'IMAGE_KIND_INVALID';
 if(!file||!file.size)return'IMAGE_EMPTY';if(file.size>lim.maxBytes)return'IMAGE_TOO_LARGE';
 const sniffed=sniffImage(headBytes);if(!sniffed)return'IMAGE_TYPE_REJECTED'; // covers svg/gif/html polyglots
 if(file.type&&file.type!==sniffed)return'IMAGE_TYPE_MISMATCH';
 if(dims.width&&dims.height&&(dims.width>lim.maxDim||dims.height>lim.maxDim))return'IMAGE_DIMENSIONS_TOO_LARGE';
 return null;}
export const brandingPath=(salonId,kind,ext)=>{if(!/^[A-Za-z0-9-]{1,64}$/.test(salonId||''))throw Error('SALON_ID_INVALID');
 if(!IMAGE_LIMITS[kind])throw Error('IMAGE_KIND_INVALID');if(!['png','jpg','webp'].includes(ext))throw Error('IMAGE_TYPE_REJECTED');
 return `salon-branding/${salonId}/${kind}.${ext}`;};

// ---------- Storage adapters ----------
export class MockStorageAdapter{ // demo only: data-URL in localStorage
 constructor(storage){this.storage=storage;}
 async uploadBranding(salonId,kind,file,headBytes,dataUrl,dims){const err=validateImage(kind,file,headBytes,dims);if(err)throw Error(err);
  brandingPath(salonId,kind,'png');try{this.storage.setItem(`agdertk.img.${salonId}.${kind}`,dataUrl);}catch{throw Error('STORAGE_QUOTA');}
  return{url:dataUrl,path:`mock/${salonId}/${kind}`};}}
export class SupabaseStorageAdapter{
 constructor(cfg,fetchFn){this.cfg=assertSupabaseConfig(cfg);this.fetch=fetchFn||globalThis.fetch;}
 async uploadBranding(salonId,kind,file,headBytes,body,dims,accessToken){const err=validateImage(kind,file,headBytes,dims);if(err)throw Error(err);
  const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[sniffImage(headBytes)];
  const path=brandingPath(salonId,kind,ext);
  const r=await this.fetch(`${this.cfg.url}/storage/v1/object/${path}`,{method:'POST',
   headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${accessToken||this.cfg.anonKey}`,'Content-Type':sniffImage(headBytes),'x-upsert':'true'},body});
  if(!r.ok)throw Error(r.status===403?'FORBIDDEN':'UPLOAD_FAILED');
  return{path,url:`${this.cfg.url}/storage/v1/object/public/${path}`};}}

// ---------- Supabase adapter (fail-closed) ----------
export function assertSupabaseConfig(cfg={}){const url=String(cfg.url||'').replace(/\/+$/,'');const key=String(cfg.anonKey||'');
 if(!url||/YOUR_|PLACEHOLDER/i.test(url)||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))throw Error('SUPABASE_NOT_CONFIGURED');
 if(!key||/YOUR_|PLACEHOLDER/i.test(key))throw Error('SUPABASE_NOT_CONFIGURED');
 // A service-role key in a client would bypass RLS. JWT payload role check (no secret logged).
 try{const p=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(p.role&&p.role!=='anon')throw Error('SERVICE_KEY_IN_CLIENT');}catch(e){if(e.message==='SERVICE_KEY_IN_CLIENT')throw e;}
 return{url,anonKey:key};}
const RPC_ERRORS=['SALON_NOT_FOUND','SALON_CLOSED','SUBSCRIPTION_INACTIVE','DUPLICATE_ACTIVE_BOOKING','TERMS_REQUIRED','ENTRY_NOT_WAITING','WRONG_BARBER','FORBIDDEN','RATE_LIMITED','NO_ELIGIBLE_CUSTOMER','ENTRY_ALREADY_CALLED','BARBER_NOT_FREE','BARBER_NOT_FOUND','SERVICE_NOT_FOUND','PHONE_INVALID','NAME_REQUIRED','EMAIL_INVALID','ROLE_INVALID','MEMBER_EXISTS','SLUG_TAKEN','SLOT_UNAVAILABLE','APPOINTMENT_NOT_FOUND','APPOINTMENT_NOT_BOOKED','CUSTOMER_NOT_FOUND','GIFTCARD_NOT_FOUND','AMOUNT_INVALID','REVIEW_NOT_FOUND','REVIEW_ALREADY_SUBMITTED','RATING_INVALID','SHIFT_INVALID','DAY_INVALID','PAYMENT_NOT_CONFIGURED'];
export class SupabaseAdapter{
 constructor(cfg,fetchFn){this.cfg=assertSupabaseConfig(cfg);this.fetch=fetchFn||globalThis.fetch;this.limiter=new RateLimiter(5,60000);this.accessToken=null;
  this.storage=new SupabaseStorageAdapter(this.cfg,this.fetch);}
 setSession(accessToken){this.accessToken=accessToken||null;}
 async rpc(name,args={}){let r;try{r=await this.fetch(`${this.cfg.url}/rest/v1/rpc/${name}`,{method:'POST',
   headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${this.accessToken||this.cfg.anonKey}`,'Content-Type':'application/json'},
   body:JSON.stringify(args)});}catch{throw Error('NETWORK_ERROR');}
  const data=await r.json().catch(()=>null);
  if(!r.ok){const msg=String(data?.message||'');const code=RPC_ERRORS.find(c=>msg.includes(c));
   throw Error(code||(r.status===401||r.status===403?'FORBIDDEN':'REQUEST_FAILED'));} // never surface SQL text
  return data;}
 salon(slug){if(!validSlug(slug))throw Error('SLUG_INVALID');return this.rpc('get_public_salon',{p_slug:slug});}
 async join(slug,input){if(!this.limiter.allow('join:'+normalizePhone(input.phone)))throw Error('RATE_LIMITED');
  const errs=validateJoin(input);if(errs.length)throw Error(errs[0]); // terms required; loyalty separate optional
  return this.rpc('join_queue',{p_slug:slug,p_service_id:input.serviceId,p_barber_id:input.barberId||null,
   p_name:cleanText(input.name,60),p_phone:normalizePhone(input.phone),p_terms_accepted:true,
   p_loyalty_opt_in:input.loyalty===true,p_locale:input.locale||'nb'});}
 ticket(token){return this.rpc('get_queue_ticket',{p_ticket_token:String(token||'')});}
 cancelOwn(token){return this.rpc('cancel_queue',{p_ticket_token:String(token||'')});}
 operate(role,action,payload={}){if(!can(role,'queue:operate:own')&&!can(role,'queue:operate:any'))throw Error('FORBIDDEN');
  if(!this.accessToken)throw Error('FORBIDDEN'); // staff mutations need a real session; RLS re-checks server-side
  const phone=payload.phone?normalizePhone(payload.phone):null;
  if(action==='walkin'&&phone&&!validPhone(phone))throw Error('PHONE_INVALID');
  const map={walkin:['staff_add_walk_in',{p_salon_id:payload.salonId,p_service_id:payload.serviceId,p_barber_id:payload.barberId||null,p_name:cleanText(payload.name||'Walk-in',60),p_phone:phone,p_locale:payload.locale||'nb'}],
   callnext:['staff_call_next',{p_barber_id:payload.barberId}],call_next:['staff_call_next',{p_barber_id:payload.barberId}],
   status:['staff_set_barber_status',{p_barber_id:payload.barberId,p_status:payload.status}],
   start:['staff_start_entry',{p_entry_id:payload.entryId,p_barber_id:payload.barberId}],
   finish:['staff_finish_chair',{p_barber_id:payload.barberId}],
   noshow:['staff_mark_no_show',{p_entry_id:payload.entryId}]};
  if(!map[action])throw Error('ACTION_UNSUPPORTED');return this.rpc(map[action][0],map[action][1]);}
 async adminSave(role,salon){if(!can(role,'salon:edit:any'))throw Error('FORBIDDEN');if(!this.accessToken)throw Error('FORBIDDEN');
  if(!validSlug(salon.slug))throw Error('SLUG_INVALID');
  const body={slug:salon.slug,name:cleanText(salon.name),city:cleanText(salon.city||''),branding:salon.branding||{}};
  const r=await this.fetch(`${this.cfg.url}/rest/v1/salons?on_conflict=slug`,{method:'POST',
   headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${this.accessToken}`,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=representation'},
   body:JSON.stringify(body)}).catch(()=>{throw Error('NETWORK_ERROR');});
  if(!r.ok)throw Error(r.status===403?'FORBIDDEN':'REQUEST_FAILED');return r.json().catch(()=>null);}
 analytics(salonId){if(!this.accessToken)throw Error('FORBIDDEN');return this.rpc('salon_analytics',{p_salon_id:salonId});}
 invite(role,salonId,input={}){if(!this.accessToken)throw Error('FORBIDDEN');
  const email=String(input.email||'').trim().toLowerCase();if(!validEmail(email))throw Error('EMAIL_INVALID');
  if(!['staff','salon_owner'].includes(input.role))throw Error('ROLE_INVALID');
  return this.rpc('invite_salon_member',{p_salon_id:salonId,p_email:email,p_role:input.role,p_name:cleanText(input.name||'',60)});}

 slots(slug,date,serviceId,barberId){return this.rpc('get_available_slots',{p_slug:slug,p_date:date,p_service_id:serviceId,p_barber_id:barberId||null});}
 async bookAppointment(slug,input={}){if(!this.limiter.allow('appt:'+normalizePhone(input.phone)))throw Error('RATE_LIMITED');
  const errs=validateJoin(input);if(errs.length)throw Error(errs[0]);
  return this.rpc('book_appointment',{p_slug:slug,p_service_id:input.serviceId,p_barber_id:input.barberId||null,
   p_name:cleanText(input.name,60),p_phone:normalizePhone(input.phone),p_date:input.date,p_time:input.time,
   p_terms_accepted:true,p_loyalty_opt_in:input.loyalty===true,p_locale:input.locale||'nb'});}
 checkInAppointment(role,apptId){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('staff_check_in_appointment',{p_appointment_id:apptId});}
 cancelAppointment(role,apptId){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('staff_cancel_appointment',{p_appointment_id:apptId});}
 appointmentsForDay(salonId,date){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('staff_day_calendar',{p_salon_id:salonId,p_date:date});}
 crm(salonId,query=''){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('salon_customers',{p_salon_id:salonId,p_query:query});}
 updateCustomerNote(role,customerId,notes){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('update_customer_note',{p_customer_id:customerId,p_notes:cleanText(notes,500)});}
 createGiftCard(role,salonId,input={}){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('create_gift_card',{p_salon_id:salonId,p_amount_ore:Math.round((+input.amountKr||0)*100),
   p_buyer:cleanText(input.buyer||'',60),p_recipient:cleanText(input.recipient||'',60)});}
 redeemGiftCard(role,code,amountKr){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('redeem_gift_card',{p_code:String(code||'').trim().toUpperCase(),p_amount_ore:Math.round((+amountKr||0)*100)});}
 submitReview(token,rating,comment=''){const n=Math.round(+rating);if(n<1||n>5)throw Error('RATING_INVALID');
  return this.rpc('submit_review',{p_token:token,p_rating:n,p_comment:cleanText(comment,500)});}
 setShift(role,salonId,barberId,day,range){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.rpc('set_barber_shift',{p_barber_id:barberId,p_weekday:day,
   p_start:range?range[0]:null,p_end:range?range[1]:null});}
 tv(slug){return this.rpc('get_tv_display',{p_slug:slug});}
 uploadBranding(salonId,kind,file,headBytes,body,dims){if(!this.accessToken)throw Error('FORBIDDEN');
  return this.storage.uploadBranding(salonId,kind,file,headBytes,body,dims,this.accessToken);}}
export function createAdapter(env={},storage,fetchFn){ // demo must be explicit; production fails closed
 if(env.mode==='demo')return new MockAdapter(storage);
 return new SupabaseAdapter({url:env.supabaseUrl,anonKey:env.supabaseAnonKey},fetchFn);}

// ---------- Local QR encoder (byte mode, EC level M, versions 1-6, no external service) ----------
const QR_T=[null,{ec:10,blocks:1,data:16,align:[],rem:0},{ec:16,blocks:1,data:28,align:[6,18],rem:7},
 {ec:26,blocks:1,data:44,align:[6,22],rem:7},{ec:18,blocks:2,data:32,align:[6,26],rem:7},
 {ec:24,blocks:2,data:43,align:[6,30],rem:7},{ec:16,blocks:4,data:27,align:[6,34],rem:7}];
const GF_EXP=new Uint8Array(512),GF_LOG=new Uint8Array(256);
{let x=1;for(let i=0;i<255;i++){GF_EXP[i]=x;GF_LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d;}for(let i=255;i<512;i++)GF_EXP[i]=GF_EXP[i-255];}
const gfMul=(a,b)=>a&&b?GF_EXP[GF_LOG[a]+GF_LOG[b]]:0;
function rsDivisor(deg){const r=new Uint8Array(deg);r[deg-1]=1;let root=1;
 for(let i=0;i<deg;i++){for(let j=0;j<deg;j++){r[j]=gfMul(r[j],root);if(j+1<deg)r[j]^=r[j+1];}root=gfMul(root,2);}return r;}
function rsRemainder(data,div){const r=new Uint8Array(div.length);
 for(const b of data){const factor=b^r[0];r.copyWithin(0,1);r[r.length-1]=0;
  for(let i=0;i<div.length;i++)r[i]^=gfMul(div[i],factor);}return r;}
export function qrMatrix(text){const bytes=[...new TextEncoder().encode(String(text))];
 let ver=0;for(let v=1;v<=6;v++)if(bytes.length<=QR_T[v].data*QR_T[v].blocks-2){ver=v;break;}
 if(!ver)throw Error('QR_TOO_LONG');const T=QR_T[ver],totalData=T.data*T.blocks;
 const bits=[];const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1);};
 push(0b0100,4);push(bytes.length,8);bytes.forEach(b=>push(b,8));
 push(0,Math.min(4,totalData*8-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
 for(let pad=0xec;data.length<totalData;pad^=0xec^0x11)data.push(pad);
 const div=rsDivisor(T.ec),blocks=[],ecs=[];
 for(let i=0;i<T.blocks;i++){const blk=data.slice(i*T.data,(i+1)*T.data);blocks.push(blk);ecs.push(rsRemainder(blk,div));}
 const final=[];for(let i=0;i<T.data;i++)blocks.forEach(b=>final.push(b[i]));
 for(let i=0;i<T.ec;i++)ecs.forEach(e=>final.push(e[i]));
 const size=ver*4+17,m=Array.from({length:size},()=>new Array(size).fill(null));
 const set=(x,y,v)=>{if(x>=0&&x<size&&y>=0&&y<size)m[y][x]=v;};
 const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));
  if(d!==2&&d!==4)set(cx+dx,cy+dy,true);else if(d===2||d===4)set(cx+dx,cy+dy,false);}};
 finder(3,3);finder(size-4,3);finder(3,size-4);
 for(let i=0;i<size;i++){if(m[6][i]===null)set(i,6,i%2===0);if(m[i][6]===null)set(6,i,i%2===0);}
 for(const cy of T.align)for(const cx of T.align){if(m[cy][cx]!==null)continue;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
 for(let i=0;i<9;i++){if(m[8][i]===null)set(i,8,false);if(m[i][8]===null)set(8,i,false);}
 for(let i=0;i<8;i++){set(size-1-i,8,false);set(8,size-1-i,false);}set(8,size-8,true);
 const allBits=[];final.forEach(b=>{for(let i=7;i>=0;i--)allBits.push((b>>>i)&1);});
 for(let i=0;i<T.rem;i++)allBits.push(0);
 let best=null,bestScore=Infinity;
 for(let mask=0;mask<8;mask++){const g=m.map(r=>[...r]);let idx=0;
  for(let right=size-1;right>=1;right-=2){if(right===6)right=5;
   for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j;
    const upward=((right+1)&2)===0;const y=upward?size-1-vert:vert;
    if(g[y][x]===null){let bit=idx<allBits.length?allBits[idx++]:0;
     const inv=[(x+y)%2===0,y%2===0,x%3===0,(x+y)%3===0,(Math.floor(y/2)+Math.floor(x/3))%2===0,
      (x*y)%2+(x*y)%3===0,((x*y)%2+(x*y)%3)%2===0,((x+y)%2+(x*y)%3)%2===0][mask];
     g[y][x]=inv?!bit:!!bit;}}}
  // format info (EC M = 00)
  let d=mask,rem=d;for(let i=0;i<10;i++)rem=(rem<<1)^(((rem>>>9)&1)*0x537);
  const fmt=((d<<10)|rem)^0x5412;const fb=i=>(fmt>>>i)&1;
  for(let i=0;i<6;i++)g[8][i]=!!fb(i);g[8][7]=!!fb(6);g[8][8]=!!fb(7);g[7][8]=!!fb(8);
  for(let i=9;i<15;i++)g[14-i][8]=!!fb(i);
  for(let i=0;i<8;i++)g[size-1-i][8]=!!fb(i);
  for(let i=8;i<15;i++)g[8][size-15+i]=!!fb(i);g[size-8][8]=true;
  const score=qrPenalty(g);if(score<bestScore){bestScore=score;best=g;}}
 return best;}
function qrPenalty(g){const n=g.length;let s=0;
 const runPenalty=line=>{let p=0,run=1;for(let i=1;i<=n;i++){if(i<n&&line[i]===line[i-1])run++;
  else{if(run>=5)p+=3+run-5;run=1;}}return p;};
 for(let i=0;i<n;i++){s+=runPenalty(g[i]);s+=runPenalty(g.map(r=>r[i]));}
 for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++)
  if(g[y][x]===g[y][x+1]&&g[y][x]===g[y+1][x]&&g[y][x]===g[y+1][x+1])s+=3;
 const pat=[true,false,true,true,true,false,true,false,false,false,false];
 const patR=[...pat].reverse();
 const match=(line,i,p)=>p.every((v,j)=>line[i+j]===v);
 for(let i=0;i<n;i++){const row=g[i],col=g.map(r=>r[i]);
  for(let j=0;j+11<=n;j++){if(match(row,j,pat)||match(row,j,patR))s+=40;
   if(match(col,j,pat)||match(col,j,patR))s+=40;}}
 let dark=0;g.forEach(r=>r.forEach(c=>dark+=c?1:0));
 const pct=dark*100/(n*n);s+=Math.floor(Math.abs(pct-50)/5)*10;return s;}
export function qrSvg(text,{margin=4,scale=8,dark='#111827',light='#ffffff'}={}){
 const m=qrMatrix(text),n=m.length,size=(n+margin*2)*scale;let d='';
 m.forEach((row,y)=>row.forEach((c,x)=>{if(c)d+=`M${(x+margin)*scale} ${(y+margin)*scale}h${scale}v${scale}h-${scale}z`;}));
 return `<svg class="qr-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR"><rect width="${size}" height="${size}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;}
