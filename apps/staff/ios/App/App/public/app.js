import{MockAdapter,esc}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['salonName','stats','chairs','queue','queueCount','wname','add','msg'].forEach(id=>els[id]=$(id));
const db=new MockAdapter(localStorage);
const ERR={NO_ELIGIBLE_CUSTOMER:'Ingen ventende kunde for denne frisøren.',BARBER_NOT_FREE:'Frisøren er ikke ledig.',BARBER_BUSY:'Frisøren er opptatt — trykk Ferdig først.',BARBER_NOT_BUSY:'Frisøren har ingen aktiv kunde.',DUPLICATE_ACTIVE_BOOKING:'Kunden har allerede en aktiv plass.',NAME_REQUIRED:'Skriv navn på walk-in-kunden.'};
const ST={free:['Ledig','st-free-pill'],busy:['Opptatt','st-busy-pill'],break:['Pause','st-break-pill']};
function render(){const s=db.db.salons[0];els.salonName.textContent=s.name;
 const free=s.barbers.filter(b=>b.status==='free').length,busy=s.barbers.filter(b=>b.status==='busy').length;
 const waiting=db.db.queue.filter(q=>q.status==='waiting');const called=db.db.queue.filter(q=>q.status==='called');const an=db.analytics(s.id);
 els.stats.innerHTML=`<div class="stat"><b class="green">${free}</b><span>ledige stoler</span></div><div class="stat"><b class="goldv">${busy}</b><span>opptatte stoler</span></div><div class="stat"><b>${waiting.length}</b><span>i kø</span></div><div class="stat"><b>${an.visits}</b><span>fullført i dag</span></div><div class="stat"><b>${an.avgWaitMinutes??'—'}</b><span>snitt ventetid min</span></div><div class="stat"><b>${an.noShowRate}%</b><span>ikke møtt</span></div><div class="stat"><b class="goldv">${an.revenueKr} kr</b><span>omsetning kø</span></div><div class="stat"><b>${an.loyaltyOptIns}</b><span>lojalitet</span></div>`;
 els.queueCount.textContent=waiting.length+' venter';
 els.chairs.innerHTML=s.barbers.map(b=>{const w=db.db.queue.filter(q=>q.status==='waiting'&&q.barberId===b.id);
  const st=ST[b.status]||ST.break;
  return`<article class="card chair"><div class="chair-head"><div class="avatar" aria-hidden="true">${esc((b.name||'?').charAt(0).toUpperCase())}</div><div><h3>${esc(b.name)}</h3><span class="status-pill ${st[1]}">${st[0]}</span></div></div>${b.current?`<p class="current">✂ ${esc(b.current)}</p>`:''}${w.length?`<p class="waiting-box">⏳ ${w.length} venter spesielt på ${esc(b.name)}: ${w.map(q=>esc(q.code+' '+q.name)).join(', ')}</p>`:''}<div class="row"><button type="button" class="btn btn-sm" data-act="start" data-id="${esc(b.id)}" ${b.status!=='free'?'disabled':''}>Start neste</button><button type="button" class="btn btn2 btn-sm" data-act="callnext" data-id="${esc(b.id)}" ${b.status!=='free'?'disabled':''}>Kall inn</button><button type="button" class="btn btn2 btn-sm" data-act="finish" data-id="${esc(b.id)}" ${b.status!=='busy'?'disabled':''}>Ferdig</button><button type="button" class="btn btn2 btn-sm" data-act="pause" data-id="${esc(b.id)}" ${b.status==='busy'?'disabled':''}>${b.status==='break'?'Tilbake':'Pause'}</button></div></article>`}).join('');
 els.queue.innerHTML=(called.length?called.map(q=>{const b=s.barbers.find(x=>x.id===q.assignedBarberId);return`<div class="qcard wait"><span class="qcode">${esc(q.code)}</span><div class="qmain"><b>${esc(q.name)}</b><div class="sub">Kalt inn til ${esc(b?.name||'')}</div></div><span class="badge">📣 Kalt inn</span></div>`}).join(''):'')+(waiting.length?waiting.map(q=>{const b=s.barbers.find(x=>x.id===q.barberId);
  return`<div class="qcard ${b?'wait':''}"><span class="qcode">${esc(q.code)}</span><div class="qmain"><b>${esc(q.code)} · ${esc(q.name)}</b><div class="sub">${esc(s.services.find(x=>x.id===q.serviceId)?.name||'')}${q.loyalty?' · ★ lojalitet':''}</div></div>${b?`<span class="badge">⏳ Venter spesielt på ${esc(b.name)}</span>`:'<span class="badge plain">Første ledige</span>'}<button type="button" class="btn btn2 btn-sm" data-noshow="${esc(q.id)}">Ikke møtt</button></div>`}).join(''):'<div class="empty"><b>Køen er tom 🎉</b>Neste kunde som skanner QR dukker opp her automatisk.</div>');
 document.querySelectorAll('[data-act]').forEach(btn=>btn.onclick=()=>{try{const id=btn.dataset.id;
   if(btn.dataset.act==='pause'){const b=s.barbers.find(x=>x.id===id);db.operate('staff','status',{barberId:id,status:b.status==='break'?'free':'break'});}
   else db.operate('staff',btn.dataset.act,{barberId:id});els.msg.textContent='';}
  catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();});
 document.querySelectorAll('[data-noshow]').forEach(btn=>btn.onclick=()=>{try{db.operate('staff','noshow',{entryId:btn.dataset.noshow});els.msg.textContent='';}catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();});}
els.add.onclick=()=>{try{if(!els.wname.value.trim())throw Error('NAME_REQUIRED');
  db.operate('staff','walkin',{name:els.wname.value});els.wname.value='';els.msg.textContent='';}
 catch(e){els.msg.textContent=ERR[e.message]||e.message;}render();};
render();setInterval(render,30000);
