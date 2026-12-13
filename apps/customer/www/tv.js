import{MockAdapter,esc}from'./core.js';
const $=id=>document.getElementById(id);
const db=new MockAdapter(localStorage);
const slug=new URLSearchParams(location.search).get('salon')||'elite-frisor';
function render(){db.load();const salon=db.db.salons.find(s=>s.slug===slug)||db.db.salons[0];
 const tv=db.tv(salon.id);
 $('tvSalon').textContent=tv.salon;
 $('tvWait').textContent=tv.open?`Ventetid ca. ${tv.waitMin}–${tv.waitMax} min · ${tv.queueCount} i kø`:'Stengt nå';
 $('tvNow').innerHTML=tv.nowServing.length?tv.nowServing.map(x=>
  `<div class="tv-now">${esc(x.code)}</div><p class="lead">${esc(x.service)}${x.barber?' · '+esc(x.barber):''}${x.status==='called'?' · kom til stolen!':''}</p>`).join('')
  :'<div class="tv-now">—</div><p class="lead">Ingen i stolen akkurat nå. Skann QR ved inngangen.</p>';
 $('tvNext').innerHTML=tv.next.length?tv.next.slice(0,8).map((x,i)=>
  `<div class="tv-next">${i+1}. ${esc(x.code)} <span class="muted">${esc(x.service)}${x.barber?' · venter på '+esc(x.barber):''}</span></div>`).join('')
  :'<p class="lead">Køen er tom 🎉</p>';
 $('tvFoot').textContent='Følg kønummeret ditt på skjermen. Ingen telefonnumre vises.';}
if(typeof addEventListener==='function')addEventListener('storage',render);
render();setInterval(render,5000);
