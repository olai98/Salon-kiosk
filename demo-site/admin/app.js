import{MockAdapter,MockStorageAdapter,esc,cleanText,qrSvg,validateImage,normalizeHours,walletPassPreview,safeLink}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['list','salonCount','stats','preview','newSalon','name','slug','city','primary','bg','font','radius','subscription','services','barbers','logoFile','logoPrev','heroFile','heroPrev','save','msg','link','qr','audit','timezone','hoursGrid','crmSearch','crmList','crmCount','crmExport','giftList','giftCount','giftAmount','giftRecipient','giftCreate','giftMsg','depEnabled','depAmount','depProvider','depCancel','depNoShow','linkGoogle','linkInsta','shiftBarber','shiftDay','shiftStart','shiftEnd','shiftOff','shiftSave','shiftMsg','shiftList','revStats','revList','tvLink','googleReviews','googleMaps','googleCalendar','linkMaps','saveTheme','msgLook','saveGoogle','msgGoogle'].forEach(id=>els[id]=$(id));
const store=new MockStorageAdapter(localStorage);const db=new MockAdapter(localStorage);let cur=db.db.salons[0];
const ERR={SLUG_INVALID:'Slug må være små bokstaver/tall med bindestrek (3–50 tegn).',SLUG_TAKEN:'Slug er allerede i bruk av en annen salong.',NAME_REQUIRED:'Salongen må ha et navn.',SERVICES_REQUIRED:'Legg til minst én tjeneste.',BARBERS_REQUIRED:'Legg til minst én frisør.',SUBSCRIPTION_INVALID:'Ugyldig abonnementsstatus.'};
function fill(){els.name.value=cur.name;els.slug.value=cur.slug;els.city.value=cur.city||'';
 els.primary.value=/^#[0-9a-f]{6}$/i.test(cur.primary||'')?cur.primary:'#075ec9';
 els.bg.value=/^#[0-9a-f]{6}$/i.test(cur.bg||'')?cur.bg:'#f4f7fa';
 els.font.value=['Inter','System','Noto Sans Arabic'].includes(cur.font)?cur.font:'Inter';els.radius.value=cur.radius;els.subscription.value=cur.subscription;
 els.timezone.value=cur.timezone||'Europe/Oslo';
 const DAYN={mon:'Mandag',tue:'Tirsdag',wed:'Onsdag',thu:'Torsdag',fri:'Fredag',sat:'Lørdag',sun:'Søndag'};const hh=normalizeHours(cur.hours);els.hoursGrid.innerHTML=['mon','tue','wed','thu','fri','sat','sun'].map(d=>`<div class="hours-day"><b>${DAYN[d]}</b><input type="time" id="h-${d}-open" value="${hh[d]?.[0]||''}" aria-label="${DAYN[d]} åpner"><input type="time" id="h-${d}-close" value="${hh[d]?.[1]||''}" aria-label="${DAYN[d]} stenger"></div>`).join('');const dp=cur.depositPolicy||{};els.depEnabled.checked=!!dp.enabled;els.depAmount.value=dp.amountKr??100;els.depProvider.value=dp.provider||'vipps';els.depCancel.value=dp.cancelHours??4;els.depNoShow.value=dp.noShowFeeKr??0;els.linkGoogle.value=cur.links?.google||'';els.linkInsta.value=cur.links?.instagram||'';els.linkMaps.value=cur.links?.maps||'';els.googleReviews.checked=!!cur.links?.googleReviews;els.googleMaps.checked=!!cur.links?.googleMaps;els.googleCalendar.checked=!!cur.links?.googleCalendar;syncGoogleFields();const tvHref=((location.pathname||'').includes('/admin/')?'../tv/tv.html':'/tv/tv.html')+'?salon='+cur.slug;els.tvLink.href=tvHref;els.tvLink.textContent=tvHref;
 els.services.value=cur.services.map(s=>`${s.name}|${s.minutes}|${s.price}`).join('\n');
 els.barbers.value=cur.barbers.map(b=>b.name).join('\n');
 els.link.textContent=`/s/${cur.slug}`;
 try{els.qr.innerHTML=qrSvg(location.origin+'/s/'+cur.slug,{scale:5});}catch{els.qr.textContent='QR: lenken er for lang';}
 els.logoPrev.src=cur.logoUrl||'';els.logoPrev.hidden=!cur.logoUrl;
 els.heroPrev.src=cur.heroUrl||'';els.heroPrev.hidden=!cur.heroUrl;
 els.preview.innerHTML=`<div class="brand"><div class="logo" aria-hidden="true">${cur.logoUrl?`<img src="${esc(cur.logoUrl)}" alt="">`:esc((cur.name||'S').trim().charAt(0).toUpperCase())}</div><div><b>${esc(cur.name)}</b><span>${esc(cur.city||'')}</span></div></div><div class="preview-actions"><span>Nå</span><span>Bestill tid</span></div><p class="muted">${cur.barbers.map(b=>esc(b.name)).join(' · ')}</p>`;}
function render(){const active=db.db.salons.filter(s=>s.subscription==='active').length;
 els.stats.innerHTML=`<div class="stat"><b class="accentv">${db.db.salons.length}</b><span>salonger</span></div><div class="stat"><b class="green">${active}</b><span>aktive abonnement</span></div><div class="stat"><b>${db.db.queue.filter(q=>q.status==='waiting').length}</b><span>i kø nå</span></div><div class="stat"><b>${db.db.audit.length}</b><span>hendelser logget</span></div>`;
 els.salonCount.textContent=db.db.salons.length+' salonger';
 els.list.innerHTML=db.db.salons.map(s=>`<button type="button" class="salon-item${s.id===cur.id?' sel':''}" data-id="${esc(s.id)}"><span class="avatar" aria-hidden="true">${esc((s.name||'?').charAt(0).toUpperCase())}</span><span><b>${esc(s.name)}</b><span>${esc(s.city||'')} · /s/${esc(s.slug)}</span></span><span class="pill">${esc(s.subscription)}</span></button>`).join('');
 els.audit.innerHTML=db.db.audit.slice(0,12).map(a=>`<div class="audit-row">${esc(a.at)} · ${esc(a.actor)} · ${esc(a.action)} · ${esc(a.detail)}</div>`).join('')||'<p class="muted">Ingen hendelser.</p>';
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{cur=db.db.salons.find(s=>s.id===b.dataset.id);els.msg.textContent='';render();});fill();}
els.newSalon.onclick=()=>{cur={id:'s'+Date.now(),slug:'ny-salong-'+Date.now()%10000,name:'Ny salong',city:'',primary:'#075ec9',bg:'#f4f7fa',font:'Inter',radius:18,loyaltyAfter:3,subscription:'trialing',services:[{id:'cut',name:'Hårklipp',minutes:30,price:450}],barbers:[{id:'b1',name:'Frisør 1',status:'free'}]};els.msg.textContent='';fill();};
function saveSalon(){try{
  const svc=els.services.value.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,50).map((l,i)=>{const[n,m,p]=l.split('|');return{id:cur.services[i]?.id||'svc'+i,name:cleanText(n,80),minutes:Math.min(240,Math.max(5,+m||30)),price:Math.max(0,+p||0)};}).filter(s=>s.name);
  const bar=els.barbers.value.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30).map((n,i)=>({id:cur.barbers[i]?.id||'b'+i,name:cleanText(n,80),status:cur.barbers[i]?.status||'free',current:cur.barbers[i]?.current||null,currentEntryId:cur.barbers[i]?.currentEntryId||null,busyUntil:cur.barbers[i]?.busyUntil||null,shifts:cur.barbers[i]?.shifts||{}}));
  cur=db.adminSave('company_admin',{...cur,name:cleanText(els.name.value),slug:els.slug.value.trim().toLowerCase(),city:cleanText(els.city.value),primary:els.primary.value,bg:els.bg.value,font:els.font.value,radius:Math.min(32,Math.max(0,+els.radius.value||0)),subscription:els.subscription.value,timezone:els.timezone.value,
   hours:(()=>{const h={};for(const d of['mon','tue','wed','thu','fri','sat','sun']){
     const o=document.getElementById('h-'+d+'-open'),c=document.getElementById('h-'+d+'-close');
     h[d]=(o&&c&&o.value&&c.value)?[o.value,c.value]:(o||c?null:(cur.hours?.[d]||null));}return h;})(),
   depositPolicy:{enabled:els.depEnabled.checked,amountKr:Math.max(0,+els.depAmount.value||0),provider:els.depProvider.value,cancelHours:Math.max(0,+els.depCancel.value||0),noShowFeeKr:Math.max(0,+els.depNoShow.value||0)},
   links:{google:safeLink(els.linkGoogle.value),instagram:safeLink(els.linkInsta.value),maps:safeLink(els.linkMaps.value),googleReviews:els.googleReviews.checked,googleMaps:els.googleMaps.checked,googleCalendar:els.googleCalendar.checked},
   services:svc,barbers:bar});
  cur=db.db.salons.find(x=>x.id===cur.id)||cur;render();for(const m of[els.msg,els.msgLook,els.msgGoogle]){m.textContent='Lagret ✓';m.className='msg-ok';}}
 catch(e){for(const m of[els.msg,els.msgLook,els.msgGoogle]){m.textContent=ERR[e.message]||e.message;m.className='err';}}}
els.save.onclick=saveSalon;els.saveTheme.onclick=saveSalon;els.saveGoogle.onclick=saveSalon;
// Link fields follow their toggle: off => disabled (value kept, not editable).
function syncGoogleFields(){els.linkGoogle.disabled=!els.googleReviews.checked;els.linkMaps.disabled=!els.googleMaps.checked;}
els.googleReviews.onchange=syncGoogleFields;els.googleMaps.onchange=syncGoogleFields;
async function handleImg(kind,input,prev){const f=input.files[0];if(!f)return;
 const head=new Uint8Array(await f.slice(0,16).arrayBuffer());
 const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f);});
 const dims=await new Promise(r=>{const im=new Image();im.onload=()=>r({width:im.naturalWidth,height:im.naturalHeight});im.onerror=()=>r({});im.src=url;});
 const err=validateImage(kind,f,head,dims);if(err){els.msg.textContent=err;els.msg.className='err';input.value='';return;}
 try{const res=await store.uploadBranding(cur.id,kind,f,head,url,dims);
  cur[kind==='logo'?'logoUrl':'heroUrl']=res.url;prev.src=res.url;prev.hidden=false;els.msg.textContent=kind+' klar — trykk Lagre ✓';els.msg.className='msg-ok';}
 catch(e){els.msg.textContent=e.message;els.msg.className='err';}}
els.logoFile.onchange=()=>handleImg('logo',els.logoFile,els.logoPrev);
els.heroFile.onchange=()=>handleImg('hero',els.heroFile,els.heroPrev);
render();

// ---------- Next level: onboarding wizard, analytics, team invites ----------
const wz={step:0,name:'',city:'',barbers:'',open:'09:00',close:'18:00'};
const WZ_STEPS=['Salong','Frisører','Åpningstider','Ferdig'];
function renderWizard(){const box=$('wzBody'),steps=$('wzSteps');if(!box)return;
 steps.innerHTML=WZ_STEPS.map((t,i)=>`<div class="step${i===wz.step?' on':i<wz.step?' done':''}">${i<wz.step?'✓ ':''}${i+1}. ${t}</div>`).join('');
 if(wz.step===0)box.innerHTML=`<div class="form-grid"><div><label class="flabel" for="wzName">Salongnavn</label><input id="wzName" value="${esc(wz.name)}" placeholder="F.eks. Nordic Cut"></div><div><label class="flabel" for="wzCity">By</label><input id="wzCity" value="${esc(wz.city)}" placeholder="Kristiansand"></div></div><button type="button" class="btn btn-block" id="wzNext">Neste</button>`;
 else if(wz.step===1)box.innerHTML=`<label class="flabel" for="wzBarbers">Frisører (ett navn per linje)</label><textarea id="wzBarbers" rows="3" placeholder="Omar&#10;Adam">${esc(wz.barbers)}</textarea><div class="row"><button type="button" class="btn btn2" id="wzBack">Tilbake</button><button type="button" class="btn flex1" id="wzNext">Neste</button></div>`;
 else if(wz.step===2)box.innerHTML=`<div class="form-grid"><div><label class="flabel" for="wzOpen">Åpner man–fre</label><input id="wzOpen" type="time" value="${wz.open}"></div><div><label class="flabel" for="wzClose">Stenger man–fre</label><input id="wzClose" type="time" value="${wz.close}"></div></div><p class="muted">Lør–søn 10:00–16:00.</p><div class="row"><button type="button" class="btn btn2" id="wzBack">Tilbake</button><button type="button" class="btn flex1" id="wzCreate">Opprett salong + QR</button></div>`;
 const next=$('wzNext'),back=$('wzBack'),create=$('wzCreate');
 if(back)back.onclick=()=>{wz.step--;renderWizard();};
 if(next)next.onclick=()=>{try{
   if(wz.step===0){wz.name=$('wzName').value.trim();wz.city=$('wzCity').value.trim();if(!wz.name)throw Error('NAME_REQUIRED');}
   if(wz.step===1){wz.barbers=$('wzBarbers').value;if(!wz.barbers.trim())throw Error('BARBERS_REQUIRED');}
   wz.step++;$('wzMsg').textContent='';renderWizard();}
  catch(e){$('wzMsg').textContent=ERR[e.message]||e.message;}};
 if(create)create.onclick=()=>{try{wz.open=$('wzOpen').value||'09:00';wz.close=$('wzClose').value||'18:00';
   const hours={};['mon','tue','wed','thu','fri'].forEach(d=>hours[d]=[wz.open,wz.close]);hours.sat=['10:00','16:00'];hours.sun=['10:00','16:00'];
   const r=db.onboard('company_admin',{name:wz.name,city:wz.city,barbers:wz.barbers.split('\n').map(x=>x.trim()).filter(Boolean),hours});
   cur=r.salon;wz.step=3;render();renderWizard();
   const labels={services:'Tjenester lagt til',barbers:'Frisører lagt til',hours:'Åpningstider satt',team:'Inviter teamet',qr:'QR-lenke klar: /s/'+cur.slug,subscription:'Prøveperiode aktiv'};
   box.innerHTML=`<div class="empty"><b>✓ ${esc(cur.name)} er klar</b>QR-lenke: /s/${esc(cur.slug)}</div><div class="check-list">${r.checklist.map(c=>`<div class="check-item"><span class="${c.done?'ok':'todo'}">${c.done?'✓':'○'}</span>${esc(labels[c.key]||c.key)}</div>`).join('')}</div><button type="button" class="btn btn2 btn-block" id="wzAgain">Opprett en til</button>`;
   steps.innerHTML=WZ_STEPS.map((t,i)=>`<div class="step done">✓ ${i+1}. ${t}</div>`).join('');
   $('wzAgain').onclick=()=>{wz.step=0;wz.name='';wz.city='';wz.barbers='';renderWizard();};
   $('wzMsg').textContent='';}
  catch(e){$('wzMsg').textContent=ERR[e.message]||e.message;}};}
function renderAnalytics(){const box=$('anStats');if(!box||!cur)return;const a=db.analytics(cur.id);
 $('anSalon').textContent=cur.name;
 box.innerHTML=`<div class="stat"><b class="accentv">${a.visits}</b><span>ferdig</span></div><div class="stat"><b>${a.waitingNow}</b><span>i kø</span></div><div class="stat"><b class="green">${a.revenueKr} kr</b><span>omsetning</span></div><div class="stat"><b>${a.avgWaitMinutes??'—'}</b><span>ventetid min</span></div>`;
 const max=Math.max(1,...a.byBarber.map(b=>b.completed));
 $('anBars').innerHTML=a.byBarber.length?a.byBarber.map(b=>`<div class="bar-row"><span>${esc(b.name)}</span><div class="bar-track"><div class="bar-fill" data-w="${Math.round(b.completed/max*100)}"></div></div><span>${b.completed} klipp${b.avgMinutes?' · '+b.avgMinutes+'m':''}</span></div>`).join(''):'<div class="empty"><b>Ingen data ennå</b></div>';
 document.querySelectorAll('.bar-fill').forEach(el=>{el.style.width=el.dataset.w+'%';});}
function renderTeam(){const box=$('team');if(!box||!cur)return;
 const members=(db.db.members||[]).filter(m=>m.salonId===cur.id&&m.status!=='revoked');
 $('teamCount').textContent=members.length+' personer';
 box.innerHTML=members.length?members.map(m=>`<div class="member"><span class="avatar" aria-hidden="true">${esc((m.name||m.email).charAt(0).toUpperCase())}</span><span class="grow"><b>${esc(m.name||m.email)}</b><span>${esc(m.email)} · ${m.role==='salon_owner'?'Eier':'Ansatt'} · ${m.status==='invited'?'Invitert ⏳':'Aktiv ✓'}</span></span><button type="button" class="btn btn2 btn-sm" data-revoke="${esc(m.id)}">Fjern</button></div>`).join('')
  :'<div class="empty"><b>Ingen i teamet ennå</b></div>';
 document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=()=>{try{db.revokeMember('company_admin',b.dataset.revoke);renderTeam();}catch(e){$('invMsg').textContent=e.message;}});}
const _render=render;render=function(){_render();renderAnalytics();renderTeam();};
$('inviteBtn').onclick=()=>{try{const m=db.invite('company_admin',cur.id,{name:$('invName').value,email:$('invEmail').value,role:$('invRole').value});
 $('invName').value='';$('invEmail').value='';$('invMsg').textContent='Invitert: '+m.email+' ✓';$('invMsg').className='msg-ok';renderTeam();}
 catch(e){$('invMsg').textContent={EMAIL_INVALID:'Skriv en gyldig e-post.',MEMBER_EXISTS:'Personen er allerede invitert.',ROLE_INVALID:'Ugyldig rolle.'}[e.message]||e.message;$('invMsg').className='err';}};
renderWizard();renderAnalytics();renderTeam();

// ---------- Competitor-grade: CRM, gift cards, shifts, reviews ----------
function renderExtra(){if(!cur||!els.crmList)return;
 const crm=db.crm(cur.id,els.crmSearch.value||'');
 els.crmCount.textContent=crm.length+' kunder';
 els.crmList.innerHTML=crm.length?crm.slice(0,30).map(c=>`<div class="crm-row"><span class="avatar" aria-hidden="true">${esc((c.name||'?').charAt(0).toUpperCase())}</span><div class="grow"><b>${esc(c.name)}</b><div class="sub">${esc(c.phone||'')} · ${c.visits} besøk · ${c.noShows} ikke møtt${c.preferredBarber?' · foretrekker '+esc(c.preferredBarber):''}${c.loyalty?' · ★ '+c.stamps+' stempler':''}${c.notes?'<br>📝 '+esc(c.notes):''}</div></div></div>`).join('')
  :'<div class="empty"><b>Ingen treff</b></div>';
 const gifts=db.db.giftCards.filter(g=>g.salonId===cur.id);
 els.giftCount.textContent=gifts.length+' kort';
 els.giftList.innerHTML=gifts.length?gifts.map(g=>`<div class="crm-row"><div class="grow"><b dir="ltr">${esc(g.code)}</b><div class="sub">Saldo ${g.balanceKr} / ${g.amountKr} kr${g.recipient?' · til '+esc(g.recipient):''} · ${esc(g.status)}</div></div>${g.balanceKr>0?`<button type="button" class="btn btn2 btn-sm" data-redeem="${esc(g.code)}">Bruk 100 kr</button>`:''}</div>`).join('')
  :'<div class="empty"><b>Ingen gavekort</b></div>';
 document.querySelectorAll('[data-redeem]').forEach(b=>b.onclick=()=>{try{db.redeemGiftCard('company_admin',b.dataset.redeem,100);}catch(e){els.giftMsg.textContent=e.message;}renderExtra();});
 const sb=els.shiftBarber.value;
 els.shiftBarber.innerHTML=cur.barbers.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');
 if(cur.barbers.some(b=>b.id===sb))els.shiftBarber.value=sb;
 const DAYN={mon:'Man',tue:'Tir',wed:'Ons',thu:'Tor',fri:'Fre',sat:'Lør',sun:'Søn'};
 els.shiftList.innerHTML=cur.barbers.map(b=>`<div class="audit-row"><b>${esc(b.name)}</b> · ${['mon','tue','wed','thu','fri','sat','sun'].map(d=>DAYN[d]+' '+((b.shifts&&d in b.shifts)?(b.shifts[d]?b.shifts[d].join('–'):'fri'):'salongtid')).join(' · ')}</div>`).join('');
 const rs=db.reviewStats(cur.id);
 els.revStats.textContent=rs.submitted+' svar · snitt '+(rs.avg??'—');
 els.revList.innerHTML=rs.reviews.length?rs.reviews.slice(0,10).map(r=>`<div class="audit-row">${r.status==='submitted'?'★'.repeat(r.rating)+' ':'⏳ '}${esc(r.name)} · ${esc(r.code)}${r.comment?' · '+esc(r.comment):''}</div>`).join('')
  :'<p class="muted">Ingen vurderinger ennå.</p>';}
const _render2=render;render=function(){_render2();renderExtra();};
els.crmSearch.oninput=()=>renderExtra();
els.crmExport.onclick=()=>{const csv=db.exportCustomersCsv(cur.id);
 if(typeof Blob!=='undefined'&&typeof URL!=='undefined'&&URL.createObjectURL){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download=cur.slug+'-kunder.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
 els.msg.textContent='CSV eksportert ✓';els.msg.className='msg-ok';};
els.giftCreate.onclick=()=>{try{const g=db.createGiftCard('company_admin',cur.id,
  {amountKr:+els.giftAmount.value,recipient:els.giftRecipient.value});
  const pass=walletPassPreview(cur,{kind:'giftcard',code:g.code,balanceKr:g.balanceKr});
  els.giftMsg.textContent='Gavekort '+g.code+' · '+g.balanceKr+' kr · Wallet-klar (demo)';els.giftMsg.className='msg-ok';
  els.giftRecipient.value='';renderExtra();}
 catch(e){els.giftMsg.textContent=e.message==='AMOUNT_INVALID'?'Beløp må være 50–10000 kr.':e.message;els.giftMsg.className='err';}};
els.shiftSave.onclick=()=>{try{db.setShift('company_admin',cur.id,els.shiftBarber.value,els.shiftDay.value,
  els.shiftOff.checked?null:[els.shiftStart.value,els.shiftEnd.value]);
  cur=db.db.salons.find(x=>x.id===cur.id)||cur;
  els.shiftMsg.textContent='Vakt lagret ✓';els.shiftMsg.className='msg-ok';renderExtra();}
 catch(e){els.shiftMsg.textContent=e.message==='SHIFT_INVALID'?'Ugyldig vakt — til må være etter fra.':e.message;els.shiftMsg.className='err';}};
if(typeof addEventListener==='function')addEventListener('storage',()=>{db.load();cur=db.db.salons.find(x=>x.id===cur.id)||db.db.salons[0];render();});
renderExtra();

const adminTabs=[['tabToday','panelToday'],['tabSalons','panelSalons'],['tabSalon','panelSalon'],['tabLook','panelLook'],['tabMore','panelMore']];
function showAdminTab(tab){const target=adminTabs.find(x=>x[0]===tab)[1];for(const[t2,p2]of adminTabs){const bb=$(t2),pp=$(p2);if(bb)bb.className=t2===tab?'active':'';if(pp)pp.hidden=p2!==target;}}
for(const[tab]of adminTabs){const b=$(tab);if(b)b.onclick=()=>showAdminTab(tab);}
const _newSalon=els.newSalon.onclick;els.newSalon.onclick=()=>{_newSalon();showAdminTab('tabSalon');};
