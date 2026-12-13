import{MockAdapter,esc,waitEstimate,salonOpenState,pollTicket}from'./core.js';
const $=id=>document.getElementById(id);
const els={};['salonName','logoLetter','openText','eyebrow','title','lead','stats','status','waitLabel','waitValue','formTitle','lService','service','serviceCards','lBarber','barber','barberCards','detailsLabel','name','phone','terms','termsText','loyalty','loyaltyText','err','book','ticket','foot'].forEach(id=>els[id]=$(id));
const db=new MockAdapter(localStorage);
const slugParam=new URLSearchParams(location.search).get('salon');
const salon=db.db.salons.find(s=>s.slug===(slugParam||'elite-frisor'))||null;
const T={nb:{open:'Åpent nå',eyebrow:'Velkommen',title:'Reserver plassen din på 20 sekunder',lead:'Se ventetiden, velg tjeneste og frisør, og følg kønummeret ditt her.',form:'Dine detaljer',service:'Tjeneste',barber:'Frisør',any:'Første ledige',anySub:'Raskeste vei til stolen',freeNow:'Ledig nå',busy:'Opptatt',breakL:'Pause',details:'Navn og telefon',name:'Navn',phone:'Telefonnummer',terms:'Jeg godtar køvilkårene og at nummeret brukes til købekreftelse.',loyalty:'Valgfritt: aktiver lojalitet og tilbud (maks 4/mnd, STOP fra første melding).',book:'Reserver plass',free:'ledige stoler',busyS:'opptatte stoler',queue:'i kø',wait:'Estimert ventetid',waitS:'ventetid ca.',min:'min',ticket:'Din billett',cancel:'Avbryt plassen min',cancelled:'Avbrutt',noOffers:'uten tilbud',loyaltyOn:'lojalitet aktivert',notFound:'Salongen finnes ikke. Sjekk QR-lenken.',closed:'Stengt nå',opens:'Åpner',closes:'Stenger',position:'Din plass i køen',ahead:'foran deg',called:'Det er din tur! Kom til stolen.',inService:'Du er i stolen. God klipp!',done:'Ferdig — takk for besøket!',live:'Live status',booking:'Reserverer…',errClosed:'Salongen er stengt nå.',errs:{NAME_REQUIRED:'Skriv navnet ditt.',PHONE_INVALID:'Skriv et gyldig telefonnummer.',SERVICE_REQUIRED:'Velg en tjeneste.',TERMS_REQUIRED:'Du må godta køvilkårene.',DUPLICATE_ACTIVE_BOOKING:'Du har allerede en aktiv plass i køen.',RATE_LIMITED:'For mange forsøk. Vent litt.',SUBSCRIPTION_INACTIVE:'Salongen tar ikke imot bestillinger nå.',SALON_NOT_FOUND:'Salongen finnes ikke.',SALON_CLOSED:'Salongen er stengt nå.'}},
en:{open:'Open now',eyebrow:'Welcome',title:'Reserve your place in 20 seconds',lead:'See the wait, choose a service and barber, and follow your queue number here.',form:'Your details',service:'Service',barber:'Barber',any:'First available',anySub:'Fastest way to a chair',freeNow:'Available now',busy:'Busy',breakL:'On break',details:'Name and phone',name:'Name',phone:'Phone number',terms:'I accept queue terms and use of my number for queue confirmation.',loyalty:'Optional: enable loyalty and offers (max 4/month, STOP from first message).',book:'Reserve place',free:'free chairs',busyS:'busy chairs',queue:'in queue',wait:'Estimated wait',waitS:'wait approx.',min:'min',ticket:'Your ticket',cancel:'Cancel my place',cancelled:'Cancelled',noOffers:'no offers',loyaltyOn:'loyalty enabled',notFound:'Salon not found. Check the QR link.',closed:'Closed now',opens:'Opens',closes:'Closes',position:'Your place in queue',ahead:'ahead of you',called:'It is your turn! Come to the chair.',inService:'You are in the chair. Enjoy!',done:'Done — thanks for visiting!',live:'Live status',booking:'Booking…',errClosed:'The salon is closed now.',errs:{NAME_REQUIRED:'Enter your name.',PHONE_INVALID:'Enter a valid phone number.',SERVICE_REQUIRED:'Choose a service.',TERMS_REQUIRED:'You must accept the queue terms.',DUPLICATE_ACTIVE_BOOKING:'You already have an active place in the queue.',RATE_LIMITED:'Too many attempts. Wait a moment.',SUBSCRIPTION_INACTIVE:'This salon is not taking bookings now.',SALON_NOT_FOUND:'Salon not found.',SALON_CLOSED:'The salon is closed now.'}},
ar:{open:'مفتوح الآن',eyebrow:'أهلاً بك',title:'احجز دورك بـ20 ثانية',lead:'شوف وقت الانتظار، اختر الخدمة والحلاق، وتابع رقم دورك من هون.',form:'بياناتك',service:'الخدمة',barber:'الحلاق',any:'أول حلاق متاح',anySub:'أسرع طريق للكرسي',freeNow:'متاح الآن',busy:'مشغول',breakL:'استراحة',details:'الاسم والهاتف',name:'الاسم',phone:'رقم الهاتف',terms:'أوافق على شروط الدور واستخدام رقمي لتأكيد الحجز.',loyalty:'اختياري: تفعيل الولاء والعروض (حد أقصى 4 شهرياً، STOP من أول رسالة).',book:'احجز الدور',free:'كراسي متاحة',busyS:'كراسي مشغولة',queue:'بالدور',wait:'وقت الانتظار التقريبي',waitS:'الانتظار تقريباً',min:'دقيقة',ticket:'تذكرتك',cancel:'إلغاء حجزي',cancelled:'تم الإلغاء',noOffers:'بدون عروض',loyaltyOn:'تم تفعيل الولاء',notFound:'الصالون غير موجود. تحقق من رابط QR.',closed:'مغلق الآن',opens:'يفتح',closes:'يغلق',position:'مكانك بالدور',ahead:'قبلك',called:'إجا دورك! تعال على الكرسي.',inService:'أنت على الكرسي. نعيماً!',done:'خلصنا — شكراً لزيارتك!',live:'الحالة مباشرة',booking:'عم نحجز…',errClosed:'الصالون مغلق الآن.',errs:{NAME_REQUIRED:'اكتب اسمك.',PHONE_INVALID:'اكتب رقم هاتف صحيح.',SERVICE_REQUIRED:'اختر خدمة.',TERMS_REQUIRED:'يجب الموافقة على شروط الدور.',DUPLICATE_ACTIVE_BOOKING:'عندك دور فعّال بالفعل.',RATE_LIMITED:'محاولات كثيرة. انتظر قليلاً.',SUBSCRIPTION_INACTIVE:'الصالون لا يستقبل الحجوزات حالياً.',SALON_NOT_FOUND:'الصالون غير موجود.',SALON_CLOSED:'الصالون مغلق الآن.'}}};
let lang=localStorage.getItem('lang')||(navigator.language.startsWith('ar')?'ar':navigator.language.startsWith('en')?'en':'nb');
if(!T[lang])lang='nb';
function bindCards(container,attr,fn){const btns=container._buttons||container.querySelectorAll('button');btns.forEach(b=>{b.onclick=()=>fn(b.dataset[attr]);});}
function render(){const t=T[lang];document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 document.querySelectorAll('[data-lang]').forEach(b=>{b.className=b.dataset.lang===lang?'active':'';});
 els.eyebrow.textContent=t.eyebrow;els.title.textContent=t.title;els.lead.textContent=t.lead;
 els.formTitle.textContent=t.form;els.lService.textContent=t.service;els.lBarber.textContent=t.barber;
 els.detailsLabel.textContent=t.details;els.name.placeholder=t.name;els.phone.placeholder=t.phone;
 els.termsText.textContent=t.terms;els.loyaltyText.textContent=t.loyalty;els.book.textContent=t.book;
 els.waitLabel.textContent=t.wait;
 if(!salon){els.salonName.textContent='Salon Kiosk';els.openText.textContent='';els.status.textContent=t.notFound;els.waitValue.textContent='—';els.book.disabled=true;return;}
 els.salonName.textContent=salon.name;els.logoLetter.textContent=(salon.name||'S').trim().charAt(0).toUpperCase();
 const os=salonOpenState(salon);
 els.openText.textContent=(os.open?t.open+' · '+t.closes+' '+os.closesAt:t.closed+(os.opensAt?' · '+t.opens+' '+os.opensAt.time:''))+(salon.city?' · '+salon.city:'');
 els.book.disabled=!os.open;els.book.textContent=os.open?t.book:t.closed;
 els.foot.textContent=salon.name+(salon.city?' · '+salon.city:'');
 const free=salon.barbers.filter(b=>b.status==='free').length,busy=salon.barbers.filter(b=>b.status==='busy').length;
 const waiting=db.db.queue.filter(q=>q.status==='waiting').length,w=waitEstimate(salon,db.db.queue);
 els.stats.innerHTML=`<div class="stat"><b class="green">${free}</b><span>${t.free}</span></div><div class="stat"><b>${busy}</b><span>${t.busyS}</span></div><div class="stat"><b>${waiting}</b><span>${t.queue}</span></div><div class="stat"><b class="goldv">${w.min}–${w.max}</b><span>${t.waitS} (${t.min})</span></div>`;
 els.status.textContent=`${free} ${t.free} · ${t.waitS} ${w.min}–${w.max} ${t.min}`;
 els.waitValue.textContent=`${w.min}–${w.max} ${t.min}`;
 const svc=els.service.value,bar=els.barber.value;
 els.service.innerHTML=salon.services.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${s.minutes} min · ${s.price} kr</option>`).join('');
 els.barber.innerHTML=`<option value="">${t.any}</option>`+salon.barbers.map(b=>`<option value="${esc(b.id)}">${esc(b.name)} · ${esc(b.status)}</option>`).join('');
 if([...els.service.options].some(o=>o.value===svc))els.service.value=svc;
 if([...els.barber.options].some(o=>o.value===bar))els.barber.value=bar;
 els.serviceCards.innerHTML=salon.services.map(s=>`<button type="button" class="choice${els.service.value===s.id?' sel':''}" data-svc="${esc(s.id)}" aria-pressed="${els.service.value===s.id}"><b>${esc(s.name)}</b><span>${s.minutes} ${t.min} · </span><span class="price">${s.price} kr</span></button>`).join('');
 const stLabel=b=>b.status==='free'?`<span class="st-free">● ${t.freeNow}</span>`:b.status==='busy'?`<span class="st-busy">● ${t.busy}</span>`:`<span class="st-break">● ${t.breakL}</span>`;
 els.barberCards.innerHTML=`<button type="button" class="choice${els.barber.value===''?' sel':''}" data-bar="" aria-pressed="${els.barber.value===''}"><b>${t.any}</b><span>${t.anySub}</span></button>`+
  salon.barbers.map(b=>`<button type="button" class="choice${els.barber.value===b.id?' sel':''}" data-bar="${esc(b.id)}" aria-pressed="${els.barber.value===b.id}"><b>${esc(b.name)}</b>${stLabel(b)}</button>`).join('');
 bindCards(els.serviceCards,'svc',id=>{els.service.value=id;render();});
 bindCards(els.barberCards,'bar',id=>{els.barber.value=id;render();});}
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;localStorage.setItem('lang',lang);render();});
els.book.onclick=()=>{if(!salon||els.book.disabled)return;els.book.disabled=true;els.book.innerHTML='<span class="spin" aria-hidden="true"></span> '+T[lang].booking;
 try{const e=db.join(salon.slug,{name:els.name.value,phone:els.phone.value,serviceId:els.service.value,barberId:els.barber.value||null,terms:els.terms.checked,loyalty:els.loyalty.checked,locale:lang});
  const t=T[lang];els.ticket.hidden=false;
  const showTicket=st=>{const tt=T[lang];
   const line=st.status==='called'?tt.called:st.status==='in_service'?tt.inService:st.status==='completed'?tt.done
    :st.status==='cancelled'?tt.cancelled:`${tt.position}: <b>${st.position}</b> · ${st.ahead} ${tt.ahead} · ${tt.waitS} ${st.waitMin}–${st.waitMax} ${tt.min}`;
   els.ticket.innerHTML=`<div class="eyebrow"><span class="live-dot" aria-hidden="true"></span>${tt.live} · ${tt.ticket}</div><div class="no">${esc(e.code)}</div><p>${esc(e.name)} · ${e.loyalty?'★ '+tt.loyaltyOn:tt.noOffers}</p><p aria-live="polite">${line}</p>${['waiting','called'].includes(st.status)?`<button type="button" class="btn btn2" id="cx">${tt.cancel}</button>`:''}`;
   const cx=$('cx');if(cx)cx.onclick=()=>{try{db.operate('staff','cancel',{entryId:e.id});showTicket(db.ticket(e.id));render();}catch(x){els.err.textContent=T[lang].errs[x.message]||x.message;}};};
  showTicket(db.ticket(e.id));
  if(window._ticketPoll)window._ticketPoll.stop();
  window._ticketPoll=pollTicket(async()=>db.ticket(e.id),{intervalMs:5000,onUpdate:st=>{showTicket(st);render();}});
  els.err.textContent='';render();}
 catch(x){els.err.textContent=T[lang].errs[x.message]||x.message;}
 finally{render();}};
render();
