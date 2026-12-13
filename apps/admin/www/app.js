import{MockAdapter,MockStorageAdapter,esc,cleanText,qrSvg,validateImage}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['list','salonCount','stats','preview','newSalon','name','slug','city','primary','bg','font','radius','subscription','services','barbers','logoFile','logoPrev','heroFile','heroPrev','save','msg','link','qr','audit','timezone','openTime','closeTime','satTime'].forEach(id=>els[id]=$(id));
const store=new MockStorageAdapter(localStorage);const db=new MockAdapter(localStorage);let cur=db.db.salons[0];
const ERR={SLUG_INVALID:'Slug må være små bokstaver/tall med bindestrek (3–50 tegn).',SLUG_TAKEN:'Slug er allerede i bruk av en annen salong.',NAME_REQUIRED:'Salongen må ha et navn.',SERVICES_REQUIRED:'Legg til minst én tjeneste.',BARBERS_REQUIRED:'Legg til minst én frisør.',SUBSCRIPTION_INVALID:'Ugyldig abonnementsstatus.'};
function fill(){els.name.value=cur.name;els.slug.value=cur.slug;els.city.value=cur.city||'';
 els.primary.value=/^#[0-9a-f]{6}$/i.test(cur.primary||'')?cur.primary:'#c9a227';
 els.bg.value=/^#[0-9a-f]{6}$/i.test(cur.bg||'')?cur.bg:'#111827';
 els.font.value=cur.font;els.radius.value=cur.radius;els.subscription.value=cur.subscription;
 els.timezone.value=cur.timezone||'Europe/Oslo';
 els.openTime.value=cur.hours?.mon?.[0]||'09:00';els.closeTime.value=cur.hours?.mon?.[1]||'18:00';
 els.satTime.value=cur.hours?.sat?cur.hours.sat.join('-'):'stengt';
 els.services.value=cur.services.map(s=>`${s.name}|${s.minutes}|${s.price}`).join('\n');
 els.barbers.value=cur.barbers.map(b=>b.name).join('\n');
 els.link.textContent=`/s/${cur.slug}`;
 try{els.qr.innerHTML=qrSvg(location.origin+'/s/'+cur.slug,{scale:5});}catch{els.qr.textContent='QR: lenken er for lang';}
 els.logoPrev.src=cur.logoUrl||'';els.logoPrev.hidden=!cur.logoUrl;
 els.heroPrev.src=cur.heroUrl||'';els.heroPrev.hidden=!cur.heroUrl;
 els.preview.innerHTML=`<div class="brand"><div class="logo" aria-hidden="true">${esc((cur.name||'S').trim().charAt(0).toUpperCase())}</div><div><b>${esc(cur.name)}</b><span>${esc(cur.city||'')} · ${esc(cur.subscription)}</span></div></div><p class="muted">${cur.services.length} tjenester · ${cur.barbers.length} frisører · ${cur.services.map(s=>esc(s.name)).join(', ')}</p>`;}
function render(){const active=db.db.salons.filter(s=>s.subscription==='active').length;
 els.stats.innerHTML=`<div class="stat"><b class="goldv">${db.db.salons.length}</b><span>salonger</span></div><div class="stat"><b class="green">${active}</b><span>aktive abonnement</span></div><div class="stat"><b>${db.db.queue.filter(q=>q.status==='waiting').length}</b><span>i kø nå</span></div><div class="stat"><b>${db.db.audit.length}</b><span>hendelser logget</span></div>`;
 els.salonCount.textContent=db.db.salons.length+' salonger';
 els.list.innerHTML=db.db.salons.map(s=>`<button type="button" class="salon-item${s.id===cur.id?' sel':''}" data-id="${esc(s.id)}"><span class="avatar" aria-hidden="true">${esc((s.name||'?').charAt(0).toUpperCase())}</span><span><b>${esc(s.name)}</b><span>${esc(s.city||'')} · /s/${esc(s.slug)}</span></span><span class="pill">${esc(s.subscription)}</span></button>`).join('');
 els.audit.innerHTML=db.db.audit.slice(0,12).map(a=>`<div class="audit-row">${esc(a.at)} · ${esc(a.actor)} · ${esc(a.action)} · ${esc(a.detail)}</div>`).join('')||'<p class="muted">Ingen hendelser.</p>';
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{cur=db.db.salons.find(s=>s.id===b.dataset.id);els.msg.textContent='';render();});fill();}
els.newSalon.onclick=()=>{cur={id:'s'+Date.now(),slug:'ny-salong-'+Date.now()%10000,name:'Ny salong',city:'',primary:'#c9a227',bg:'#111827',font:'Inter',radius:18,loyaltyAfter:3,subscription:'trialing',services:[{id:'cut',name:'Hårklipp',minutes:30,price:450}],barbers:[{id:'b1',name:'Frisør 1',status:'free'}]};els.msg.textContent='';fill();};
els.save.onclick=()=>{try{
  const svc=els.services.value.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,50).map((l,i)=>{const[n,m,p]=l.split('|');return{id:cur.services[i]?.id||'svc'+i,name:cleanText(n,80),minutes:Math.min(240,Math.max(5,+m||30)),price:Math.max(0,+p||0)};}).filter(s=>s.name);
  const bar=els.barbers.value.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30).map((n,i)=>({id:cur.barbers[i]?.id||'b'+i,name:cleanText(n,80),status:cur.barbers[i]?.status||'free',current:cur.barbers[i]?.current||null,currentEntryId:cur.barbers[i]?.currentEntryId||null,busyUntil:cur.barbers[i]?.busyUntil||null}));
  cur=db.adminSave('company_admin',{...cur,name:cleanText(els.name.value),slug:els.slug.value.trim().toLowerCase(),city:cleanText(els.city.value),primary:els.primary.value,bg:els.bg.value,font:els.font.value,radius:Math.min(32,Math.max(0,+els.radius.value||0)),subscription:els.subscription.value,timezone:els.timezone.value,
   hours:(()=>{const h={};['mon','tue','wed','thu','fri'].forEach(d=>h[d]=[els.openTime.value||'09:00',els.closeTime.value||'18:00']);
    const sat=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(els.satTime.value.trim());h.sat=sat?[sat[1],sat[2]]:null;h.sun=cur.hours?.sun||null;return h;})(),
   services:svc,barbers:bar});
  render();els.msg.textContent='Lagret ✓';els.msg.className='msg-ok';}
 catch(e){els.msg.textContent=ERR[e.message]||e.message;els.msg.className='err';}};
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
 else if(wz.step===2)box.innerHTML=`<div class="form-grid"><div><label class="flabel" for="wzOpen">Åpner man–fre</label><input id="wzOpen" type="time" value="${wz.open}"></div><div><label class="flabel" for="wzClose">Stenger man–fre</label><input id="wzClose" type="time" value="${wz.close}"></div></div><p class="muted">Tidssone Europe/Oslo. Lørdag 10:00–16:00, søndag stengt — kan endres etterpå.</p><div class="row"><button type="button" class="btn btn2" id="wzBack">Tilbake</button><button type="button" class="btn flex1" id="wzCreate">Opprett salong + QR</button></div>`;
 const next=$('wzNext'),back=$('wzBack'),create=$('wzCreate');
 if(back)back.onclick=()=>{wz.step--;renderWizard();};
 if(next)next.onclick=()=>{try{
   if(wz.step===0){wz.name=$('wzName').value.trim();wz.city=$('wzCity').value.trim();if(!wz.name)throw Error('NAME_REQUIRED');}
   if(wz.step===1){wz.barbers=$('wzBarbers').value;if(!wz.barbers.trim())throw Error('BARBERS_REQUIRED');}
   wz.step++;$('wzMsg').textContent='';renderWizard();}
  catch(e){$('wzMsg').textContent=ERR[e.message]||e.message;}};
 if(create)create.onclick=()=>{try{wz.open=$('wzOpen').value||'09:00';wz.close=$('wzClose').value||'18:00';
   const hours={};['mon','tue','wed','thu','fri'].forEach(d=>hours[d]=[wz.open,wz.close]);hours.sat=['10:00','16:00'];hours.sun=null;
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
 box.innerHTML=`<div class="stat"><b class="goldv">${a.visits}</b><span>besøk fullført</span></div><div class="stat"><b>${a.avgWaitMinutes??'—'}</b><span>snitt ventetid (min)</span></div><div class="stat"><b>${a.noShowRate}%</b><span>ikke møtt (${a.noShows})</span></div><div class="stat"><b class="green">${a.revenueKr} kr</b><span>omsetning kø</span></div><div class="stat"><b>${a.loyaltyOptIns}</b><span>lojalitet påmeldt</span></div><div class="stat"><b>${a.loyaltyRate}%</b><span>lojalitetsandel</span></div><div class="stat"><b>${a.waitingNow}</b><span>i kø nå</span></div><div class="stat"><b>${a.cancelled}</b><span>avbrutt</span></div>`;
 const max=Math.max(1,...a.byBarber.map(b=>b.completed));
 $('anBars').innerHTML=a.byBarber.length?a.byBarber.map(b=>`<div class="bar-row"><span>${esc(b.name)}</span><div class="bar-track"><div class="bar-fill" data-w="${Math.round(b.completed/max*100)}"></div></div><span>${b.completed} klipp${b.avgMinutes?' · '+b.avgMinutes+'m':''}</span></div>`).join(''):'<div class="empty"><b>Ingen data ennå</b>Fullfør første kunde for å se analyse.</div>';
 document.querySelectorAll('.bar-fill').forEach(el=>{el.style.width=el.dataset.w+'%';});}
function renderTeam(){const box=$('team');if(!box||!cur)return;
 const members=(db.db.members||[]).filter(m=>m.salonId===cur.id&&m.status!=='revoked');
 $('teamCount').textContent=members.length+' personer';
 box.innerHTML=members.length?members.map(m=>`<div class="member"><span class="avatar" aria-hidden="true">${esc((m.name||m.email).charAt(0).toUpperCase())}</span><span class="grow"><b>${esc(m.name||m.email)}</b><span>${esc(m.email)} · ${m.role==='salon_owner'?'Eier':'Ansatt'} · ${m.status==='invited'?'Invitert ⏳':'Aktiv ✓'}</span></span><button type="button" class="btn btn2 btn-sm" data-revoke="${esc(m.id)}">Fjern</button></div>`).join('')
  :'<div class="empty"><b>Ingen i teamet ennå</b>Inviter eier og ansatte med e-post. De får egen innlogging — ingen delt PIN.</div>';
 document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=()=>{try{db.revokeMember('company_admin',b.dataset.revoke);renderTeam();}catch(e){$('invMsg').textContent=e.message;}});}
const _render=render;render=function(){_render();renderAnalytics();renderTeam();};
$('inviteBtn').onclick=()=>{try{const m=db.invite('company_admin',cur.id,{name:$('invName').value,email:$('invEmail').value,role:$('invRole').value});
 $('invName').value='';$('invEmail').value='';$('invMsg').textContent='Invitasjon klar til '+m.email+' ✓ (demo: ingen e-post sendt)';$('invMsg').className='msg-ok';renderTeam();}
 catch(e){$('invMsg').textContent={EMAIL_INVALID:'Skriv en gyldig e-post.',MEMBER_EXISTS:'Personen er allerede invitert.',ROLE_INVALID:'Ugyldig rolle.'}[e.message]||e.message;$('invMsg').className='err';}};
renderWizard();renderAnalytics();renderTeam();
