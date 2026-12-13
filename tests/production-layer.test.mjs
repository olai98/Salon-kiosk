import test from 'node:test';import assert from 'node:assert';
import{esc,validateImage,sniffImage,brandingPath,SupabaseAdapter,createAdapter,assertSupabaseConfig,qrMatrix,qrSvg,MockStorageAdapter}from'../packages/shared/src/core.js';
const anon='h.'+Buffer.from(JSON.stringify({role:'anon'})).toString('base64url')+'.s';
const svc='h.'+Buffer.from(JSON.stringify({role:'service'+'_role'})).toString('base64url')+'.s';
const cfg={url:'https://demo123.supabase.co',anonKey:anon};
test('fail-closed: placeholder/missing/service key',()=>{
 assert.throws(()=>new SupabaseAdapter({url:'https://YOUR_PROJECT.supabase.co',anonKey:'YOUR_PUBLIC_ANON_KEY'}),/NOT_CONFIGURED/);
 assert.throws(()=>createAdapter({},null),/NOT_CONFIGURED/);
 assert.throws(()=>assertSupabaseConfig({url:cfg.url,anonKey:svc}),/SERVICE_KEY/);
 assert.throws(()=>assertSupabaseConfig({url:'http://demo123.supabase.co',anonKey:anon}),/NOT_CONFIGURED/);});
test('supabase join: consent separate, payload, no SQL leak',async()=>{
 let seen;const fetchFn=async(u,o)=>{seen={u,body:JSON.parse(o.body)};return{ok:true,json:async()=>({ticket_code:'A-08'})};};
 const a=new SupabaseAdapter(cfg,fetchFn);
 await a.join('elite-frisor',{name:'<b>Ola</b>',phone:'٩٠٠٠٠٠٠٠',serviceId:'cut',barberId:'omar',terms:true,loyalty:false});
 assert.equal(seen.body.p_loyalty_opt_in,false);assert.equal(seen.body.p_terms_accepted,true);
 assert.equal(seen.body.p_phone,'+4790000000');assert.equal(seen.body.p_barber_id,'omar');
 await assert.rejects(()=>a.join('elite-frisor',{name:'X',phone:'90000001',serviceId:'cut',terms:false,loyalty:true}),/TERMS_REQUIRED/);
 const bad=new SupabaseAdapter(cfg,async()=>({ok:false,status:400,json:async()=>({message:'WRONG_BARBER: relation queue_entries secret sql'})}));
 bad.setSession('t');await assert.rejects(()=>bad.operate('staff','start',{entryId:'e',barberId:'adam'}),e=>e.message==='WRONG_BARBER');});
test('RBAC + session required for staff/admin/storage',async()=>{
 const a=new SupabaseAdapter(cfg,async()=>({ok:true,json:async()=>({})}));
 assert.throws(()=>a.operate('customer','start',{}),/FORBIDDEN/);
 assert.throws(()=>a.operate('staff','start',{entryId:'e',barberId:'omar'}),/FORBIDDEN/); // no session
 await assert.rejects(()=>a.adminSave('staff',{slug:'elite-frisor',name:'X'}),/FORBIDDEN/);
 assert.throws(()=>a.uploadBranding('s1','logo',{size:10,type:'image/png'},[0x89,0x50,0x4e,0x47],null),/FORBIDDEN/);});
test('rate limit on join',async()=>{const a=new SupabaseAdapter(cfg,async()=>({ok:true,json:async()=>({})}));
 for(let i=0;i<5;i++)await a.join('elite-frisor',{name:'A',phone:'90000000',serviceId:'cut',terms:true});
 await assert.rejects(()=>a.join('elite-frisor',{name:'A',phone:'90000000',serviceId:'cut',terms:true}),/RATE_LIMITED/);});
test('XSS escaping + image validation (svg/polyglot/mismatch/size)',()=>{
 assert.equal(esc('<script>alert("x")</script>'),'&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
 const png=[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a];
 assert.equal(validateImage('logo',{size:1000,type:'image/png'},png,{width:512,height:512}),null);
 assert.equal(validateImage('logo',{size:1000,type:'image/svg+xml'},[...'<svg onload=alert(1)'].map(c=>c.charCodeAt(0))),'IMAGE_TYPE_REJECTED');
 assert.equal(validateImage('logo',{size:1000,type:'image/png'},[0xff,0xd8,0xff]),'IMAGE_TYPE_MISMATCH');
 assert.equal(validateImage('logo',{size:3*1024*1024,type:'image/png'},png),'IMAGE_TOO_LARGE');
 assert.equal(validateImage('hero',{size:1000,type:'image/png'},png,{width:4000,height:100}),'IMAGE_DIMENSIONS_TOO_LARGE');
 assert.equal(sniffImage([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50]),'image/webp');
 assert.throws(()=>brandingPath('../etc','logo','png'),/SALON_ID/);
 assert.equal(brandingPath('abc-123','hero','webp'),'salon-branding/abc-123/hero.webp');});
test('mock storage upload validates',async()=>{let m={};const st=new MockStorageAdapter({setItem:(k,v)=>m[k]=v});
 const r=await st.uploadBranding('s1','logo',{size:10,type:'image/png'},[0x89,0x50,0x4e,0x47],'data:image/png;base64,x');
 assert(r.url.startsWith('data:'));await assert.rejects(()=>st.uploadBranding('s1','logo',{size:10,type:'image/svg+xml'},[60,115,118,103],'x'),/REJECTED/);});
// Independent QR verification: parse format, unmask, extract, RS syndrome, decode payload
test('local QR decodes back + RS valid + format BCH valid',()=>{
 for(const text of['HELLO','https://agdertk.example/s/elite-frisor?checkin=1','ÆØÅ-æøå-123']){
  const g=qrMatrix(text),n=g.length,ver=(n-17)/4;
  let fmt=0;for(let i=0;i<6;i++)fmt|=g[8][i]<<i;fmt|=g[8][7]<<6;fmt|=g[8][8]<<7;fmt|=g[7][8]<<8;
  for(let i=9;i<15;i++)fmt|=g[14-i][8]<<i;
  const un=fmt^0x5412,mask=un>>>10;assert(mask>=0&&mask<8);
  let rem=un;for(let i=14;i>=10;i--)if((rem>>>i)&1)rem^=0x537<<(i-10);assert.equal(rem,0,'format BCH');
  assert(g[0][0]&&g[0][6]&&g[6][0]&&!g[1][1]&&g[3][3],'finder');
  const fn=Array.from({length:n},()=>new Array(n).fill(false));
  const mark=(x,y)=>{if(x>=0&&x<n&&y>=0&&y<n)fn[y][x]=true;};
  const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)mark(cx+dx,cy+dy);};
  finder(3,3);finder(n-4,3);finder(3,n-4);
  for(let i=0;i<n;i++){mark(i,6);mark(6,i);}
  const align=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34]][ver];
  for(const cy of align)for(const cx of align){if((cx<9&&cy<9)||(cx>n-10&&cy<9)||(cx<9&&cy>n-10))continue;
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)mark(cx+dx,cy+dy);}
  for(let i=0;i<9;i++){mark(i,8);mark(8,i);}for(let i=0;i<8;i++){mark(n-1-i,8);mark(8,n-1-i);}
  const inv=(x,y)=>[(x+y)%2===0,y%2===0,x%3===0,(x+y)%3===0,(Math.floor(y/2)+Math.floor(x/3))%2===0,
   (x*y)%2+(x*y)%3===0,((x*y)%2+(x*y)%3)%2===0,((x+y)%2+(x*y)%3)%2===0][mask];
  const bits=[];
  for(let right=n-1;right>=1;right-=2){if(right===6)right=5;
   for(let vert=0;vert<n;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?n-1-vert:vert;
    if(!fn[y][x])bits.push(g[y][x]^inv(x,y)?1:0);}}
  const cw=[];for(let i=0;i+8<=bits.length;i+=8)cw.push(parseInt(bits.slice(i,i+8).join(''),2));
  const T=[null,{ec:10,blocks:1,data:16},{ec:16,blocks:1,data:28},{ec:26,blocks:1,data:44},
   {ec:18,blocks:2,data:32},{ec:24,blocks:2,data:43},{ec:16,blocks:4,data:27}][ver];
  const data=[],ecs=[];
  for(let b=0;b<T.blocks;b++){const blk=[];for(let i=0;i<T.data;i++)blk.push(cw[i*T.blocks+b]);data.push(...blk);
   const ec=[];for(let i=0;i<T.ec;i++)ec.push(cw[T.data*T.blocks+i*T.blocks+b]);ecs.push([...blk,...ec]);}
  // RS syndrome zero at alpha^0..alpha^(ec-1)
  const EXP=new Uint8Array(512),LOG=new Uint8Array(256);let x=1;
  for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d;}for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
  for(const poly of ecs)for(let root=0;root<T.ec;root++){let acc=0;
   for(const c of poly)acc=mul(acc,EXP[root])^c;assert.equal(acc,0,'RS syndrome');}
  const db=data.flatMap(b=>[...b.toString(2).padStart(8,'0')].map(Number));
  assert.equal(parseInt(db.slice(0,4).join(''),2),4,'byte mode');
  const len=parseInt(db.slice(4,12).join(''),2);const out=[];
  for(let i=0;i<len;i++)out.push(parseInt(db.slice(12+i*8,20+i*8).join(''),2));
  assert.equal(new TextDecoder().decode(new Uint8Array(out)),text);}});
test('QR svg local, no external refs, too-long rejected',()=>{
 const s=qrSvg('https://example.no/s/x');assert(s.startsWith('<svg'));assert(!/https?:\/\/(?!www\.w3\.org)/.test(s.replace('http://www.w3.org/2000/svg','')));
 assert.throws(()=>qrMatrix('x'.repeat(200)),/QR_TOO_LONG/);});
test('supabase walkin/callnext adapter payloads + error mapping',async()=>{
 const calls=[];const a=new SupabaseAdapter(cfg,async(u,o)=>{calls.push({u,body:JSON.parse(o.body)});return{ok:true,json:async()=>({ticket_code:'A-09',status:'waiting'})};});
 a.setSession('t');
 await a.operate('staff','walkin',{salonId:'s1',serviceId:'cut',barberId:'omar',name:' Ola ',phone:'٩٠٠٠٠٠٠٠',locale:'ar'});
 assert(calls[0].u.endsWith('/rpc/staff_add_walk_in'));
 assert.deepEqual(calls[0].body,{p_salon_id:'s1',p_service_id:'cut',p_barber_id:'omar',p_name:'Ola',p_phone:'+4790000000',p_locale:'ar'});
 await a.operate('staff','callnext',{barberId:'adam'});
 assert(calls[1].u.endsWith('/rpc/staff_call_next'));assert.deepEqual(calls[1].body,{p_barber_id:'adam'});
 assert.throws(()=>a.operate('staff','walkin',{salonId:'s1',serviceId:'cut',phone:'123'}),/PHONE_INVALID/);
 const bad=new SupabaseAdapter(cfg,async()=>({ok:false,status:400,json:async()=>({message:'NO_ELIGIBLE_CUSTOMER sql detail'})}));
 bad.setSession('t');await assert.rejects(()=>bad.operate('staff','callnext',{barberId:'adam'}),e=>e.message==='NO_ELIGIBLE_CUSTOMER');});
test('migration: new RPCs guarded, audited, anon revoked (static; no local Postgres)',async()=>{
 const {readFileSync}=await import('fs');
 const sql=readFileSync(new URL('../supabase/migrations/202612130001_init.sql',import.meta.url),'utf8');
 const rls=readFileSync(new URL('../supabase/tests/rls_test.sql',import.meta.url),'utf8');
 for(const fn of['staff_add_walk_in','staff_call_next']){
  assert(sql.includes(`create or replace function public.${fn}`),fn+' exists');
  assert(sql.includes(`public.${fn}(`),fn+' granted');}
 assert.match(sql,/staff_call_next[\s\S]*preferred_barber_id is null or q\.preferred_barber_id=p_barber_id/);
 assert.match(sql,/staff_call_next[\s\S]*for update skip locked/);
 assert.match(sql,/queue_one_called_per_barber/);
 assert.match(sql,/staff_add_walk_in[\s\S]*has_salon_role[\s\S]*SUBSCRIPTION_INACTIVE[\s\S]*pg_advisory_xact_lock/);
 assert.match(sql,/write_audit\(p_salon_id,'queue\.walk_in'/);
 assert.match(sql,/write_audit\(v_barber\.salon_id,'queue\.call_next'/);
 assert.match(sql,/staff_add_walk_in\(uuid,uuid,uuid,text,text,text\),public\.staff_call_next\(uuid\) from public,anon/);
 assert(!/insert into public\.consents[\s\S]{0,200}walk_in/.test(sql),'walk-in must not create consent');
 for(const needle of['ENTRY_ALREADY_CALLED','DUPLICATE_ACTIVE_BOOKING','SUBSCRIPTION_INACTIVE','queue.walk_in','queue.call_next','TERMS_REQUIRED'])
  assert(rls.includes(needle),'rls test covers '+needle);});
