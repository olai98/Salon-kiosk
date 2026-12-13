import{MockAdapter,MockStorageAdapter,esc,cleanText,qrSvg,validateImage}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['list','salonCount','stats','preview','newSalon','name','slug','city','primary','bg','font','radius','subscription','services','barbers','logoFile','logoPrev','heroFile','heroPrev','save','msg','link','qr','audit'].forEach(id=>els[id]=$(id));
const store=new MockStorageAdapter(localStorage);const db=new MockAdapter(localStorage);let cur=db.db.salons[0];
const ERR={SLUG_INVALID:'Slug må være små bokstaver/tall med bindestrek (3–50 tegn).',SLUG_TAKEN:'Slug er allerede i bruk av en annen salong.',NAME_REQUIRED:'Salongen må ha et navn.',SERVICES_REQUIRED:'Legg til minst én tjeneste.',BARBERS_REQUIRED:'Legg til minst én frisør.',SUBSCRIPTION_INVALID:'Ugyldig abonnementsstatus.'};
function fill(){els.name.value=cur.name;els.slug.value=cur.slug;els.city.value=cur.city||'';
 els.primary.value=/^#[0-9a-f]{6}$/i.test(cur.primary||'')?cur.primary:'#c9a227';
 els.bg.value=/^#[0-9a-f]{6}$/i.test(cur.bg||'')?cur.bg:'#111827';
 els.font.value=cur.font;els.radius.value=cur.radius;els.subscription.value=cur.subscription;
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
  cur=db.adminSave('company_admin',{...cur,name:cleanText(els.name.value),slug:els.slug.value.trim().toLowerCase(),city:cleanText(els.city.value),primary:els.primary.value,bg:els.bg.value,font:els.font.value,radius:Math.min(32,Math.max(0,+els.radius.value||0)),subscription:els.subscription.value,services:svc,barbers:bar});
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
