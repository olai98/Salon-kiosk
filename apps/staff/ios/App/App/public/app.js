import{MockAdapter,esc,todayKey,dayKeyOf,barberShift,barberAvailability,chairCounts}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['salonName','stats','chairs','queue','queueCount','wname','add','msg','calendar','calCount','crmSearch','crmList','crmCount'].forEach(id=>els[id]=$(id));
const db=new MockAdapter(localStorage);
const ERR={NO_ELIGIBLE_CUSTOMER:'Ingen ventende kunde for denne frisøren.',BARBER_NOT_FREE:'Frisøren er ikke ledig.',BARBER_BUSY:'Frisøren er opptatt — trykk Ferdig først.',BARBER_NOT_BUSY:'Frisøren har ingen aktiv kunde.',DUPLICATE_ACTIVE_BOOKING:'Kunden har allerede en aktiv plass.',NAME_REQUIRED:'Skriv navn på walk-in-kunden.',APPOINTMENT_NOT_BOOKED:'Timen er allerede sjekket inn eller avbestilt.',APPOINTMENT_NOT_FOUND:'Fant ikke timen.'};
const ST={free:['Ledig','st-free-pill'],busy:['Opptatt','st-busy-pill'],break:['Pause','st-break-pill'],off:['Fri','st-off-pill']};
const offLabel=b=>b.offReason==='before'?'Starter '+b.shiftStart:b.offReason==='after'?'Ferdig for i dag':'Fri i dag';
function render(){const s=db.db.salons[0];els.salonName.textContent=s.name;
 const avail=barberAvailability(s,db.db.queue);const counts=chairCounts(s,db.db.queue);
 const free=counts.free;
 const waiting=db.db.queue.filter(q=>q.salonId===s.id&&q.status==='waiting');const called=db.db.queue.filter(q=>q.salonId===s.id&&q.status==='called');const an=db.analytics(s.id);
 els.stats.innerHTML=`<div class="stat"><b class="green">${free}</b><span>ledige</span></div><div class="stat"><b class="accentv">${waiting.length}</b><span>i kø</span></div><div class="stat"><b>${an.visits}</b><span>ferdig i dag</span></div>`;
 els.queueCount.textContent=waiting.length+' venter';
 els.chairs.innerHTML=avail.map(b=>{const w=db.db.queue.filter(q=>q.status==='waiting'&&q.barberId===b.id);
  const st=b.status==='off'?[offLabel(b),'st-off-pill']:(ST[b.status]||ST.break);
  return`<article class="card chair"><div class="chair-head"><div class="avatar" aria-hidden="true">${esc((b.name||'?').charAt(0).toUpperCase())}</div><div><h3>${esc(b.name)}</h3><span class="status-pill ${st[1]}">${st[0]}</span></div></div>${(()=>{const sh=barberShift(s,b,dayKeyOf(todayKey()));return `<p class="sub muted">Vakt i dag: ${sh?sh[0]+'–'+sh[1]:'fri'}</p>`;})()}<div class="status-toggle" aria-hidden="true"><span class="${b.status==='free'?'on-free':''}">Ledig</span><span class="${b.status==='busy'?'on-busy':['break','off'].includes(b.status)?'on-break':''}">${b.status==='break'?'Pause':b.status==='off'?offLabel(b):'Opptatt'}</span></div>${b.current?`<p class="current">✂ ${esc(b.current)}</p>`:''}${w.length?`<p class="waiting-box">⏳ ${w.length} venter spesielt på ${esc(b.name)}: ${w.map(q=>esc(q.code+' '+q.name)).join(', ')}</p>`:''}<div class="row"><button type="button" class="btn btn-sm" data-act="callnext" data-id="${esc(b.id)}" ${['busy','break'].includes(b.status)?'disabled':''}>Kall inn</button><button type="button" class="btn btn2 btn-sm" data-act="start" data-id="${esc(b.id)}" ${['free','off'].includes(b.status)||b.seatedEntry?.status==='called'?'':'disabled'}>Start neste</button><button type="button" class="btn btn2 btn-sm" data-act="finish" data-id="${esc(b.id)}" ${b.status!=='busy'?'disabled':''}>Ferdig</button><button type="button" class="btn btn2 btn-sm" data-act="pause" data-id="${esc(b.id)}" ${['busy','off'].includes(b.status)?'disabled':''}>${b.status==='break'?'Tilbake':'Pause'}</button></div></article>`}).join('');
 els.queue.innerHTML=(called.length?called.map(q=>{const b=s.barbers.find(x=>x.id===q.assignedBarberId);return`<div class="qcard wait"><span class="qcode">${esc(q.code)}</span><div class="qmain"><b>${esc(q.name)}</b><div class="sub">Kalt inn til ${esc(b?.name||'')}</div></div><span class="badge">📣 Kalt inn</span></div>`}).join(''):'')+(waiting.length?waiting.map(q=>{const b=s.barbers.find(x=>x.id===q.barberId);
  return`<div class="qcard ${b?'wait':''}"><span class="qcode">${esc(q.code)}</span><div class="qmain"><b>${esc(q.code)} · ${esc(q.name)}</b><div class="sub">${esc(s.services.find(x=>x.id===q.serviceId)?.name||'')}${q.loyalty?' · ★ lojalitet':''}</div></div>${b?`<span class="badge">⏳ Venter spesielt på ${esc(b.name)}</span>`:'<span class="badge plain">Første ledige</span>'}<button type="button" class="btn btn2 btn-sm" data-noshow="${esc(q.id)}">Ikke møtt</button></div>`}).join(''):'<div class="empty"><b>Køen er tom 🎉</b></div>');

 const appts=db.appointmentsForDay(s.id,todayKey());
 els.calCount.textContent=appts.filter(a=>a.status==='booked').length+' timer igjen';
 els.calendar.innerHTML=appts.length?appts.map(a=>{const b=s.barbers.find(x=>x.id===a.barberId);
  return`<div class="cal-row"><span class="time">${esc(a.time)}</span><div class="grow"><b>${esc(a.name)}</b><div class="sub">${esc(s.services.find(x=>x.id===a.serviceId)?.name||'')} · ${b?'⏳ '+esc(b.name):'Første ledige'} · ${esc(a.code)}${a.deposit?' · depositum '+a.deposit.amountKr+' kr':''}</div></div>${a.status==='booked'?`<button type="button" class="btn btn-sm" data-checkin="${esc(a.id)}">Sjekk inn</button><button type="button" class="btn btn2 btn-sm" data-cancelappt="${esc(a.id)}">Avbestill</button>`:`<span class="badge plain">${a.status==='checked_in'?'Sjekket inn ✓':esc(a.status)}</span>`}</div>`;}).join('')
  :'<div class="empty"><b>Ingen timer i dag</b></div>';
 document.querySelectorAll('[data-checkin]').forEach(btn=>btn.onclick=()=>{try{db.checkInAppointment('staff',btn.dataset.checkin);els.msg.textContent='';}catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();});
 document.querySelectorAll('[data-cancelappt]').forEach(btn=>btn.onclick=()=>{try{db.cancelAppointment('staff',btn.dataset.cancelappt);}catch(e){els.msg.textContent=e.message;}render();});
 const crm=db.crm(s.id,els.crmSearch.value||'');
 els.crmCount.textContent=crm.length+' kunder';
 els.crmList.innerHTML=crm.length?crm.slice(0,30).map(c=>`<div class="crm-row"><span class="avatar" aria-hidden="true">${esc((c.name||'?').charAt(0).toUpperCase())}</span><div class="grow"><b>${esc(c.name)}</b><div class="sub">${esc(c.phone||'')} · ${c.visits} besøk · ${c.noShows} ikke møtt${c.preferredBarber?' · foretrekker '+esc(c.preferredBarber):''}${c.loyalty?' · ★ '+c.stamps+' stempler':''}${c.notes?'<br>📝 '+esc(c.notes):''}</div></div>${c.id?`<button type="button" class="btn btn2 btn-sm" data-note="${esc(c.id)}">Notat</button>`:''}</div>`).join('')
  :'<div class="empty"><b>Ingen treff</b></div>';
 document.querySelectorAll('[data-note]').forEach(btn=>btn.onclick=()=>{const c=db.db.customers.find(x=>x.id===btn.dataset.note);
  const note=typeof prompt==='function'?prompt('Notat om kunden',c?.notes||''):null;
  if(note!==null){try{db.updateCustomerNote('staff',btn.dataset.note,note);}catch(e){els.msg.textContent=e.message;}render();}});
 document.querySelectorAll('[data-act]').forEach(btn=>btn.onclick=()=>{try{const id=btn.dataset.id;
   if(btn.dataset.act==='pause'){const b=s.barbers.find(x=>x.id===id);db.operate('staff','status',{barberId:id,status:b.status==='break'?'free':'break'});}
   else db.operate('staff',btn.dataset.act,{barberId:id});els.msg.textContent='';}
  catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();});
 document.querySelectorAll('[data-noshow]').forEach(btn=>btn.onclick=()=>{try{db.operate('staff','noshow',{entryId:btn.dataset.noshow});els.msg.textContent='';}catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();});}
els.add.onclick=()=>{try{if(!els.wname.value.trim())throw Error('NAME_REQUIRED');
  db.operate('staff','walkin',{name:els.wname.value});els.wname.value='';els.msg.textContent='';}
 catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();};
els.crmSearch.oninput=()=>render();
if(typeof addEventListener==='function')addEventListener('storage',()=>{db.load();render();});
render();setInterval(()=>{db.load();render();},30000);

const staffTabs=[['tabQueue','panelQueue'],['tabCalendar','panelCalendar'],['tabCrm','panelCrm'],['tabWalkin','panelWalkin']];
for(const[tab,panel]of staffTabs){const b=$(tab);if(b)b.onclick=()=>{for(const[t2,p2]of staffTabs){const bb=$(t2),pp=$(p2);if(bb)bb.className=t2===tab?'active':'';if(pp)pp.hidden=p2!==panel;}};}
