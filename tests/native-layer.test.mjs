import test from 'node:test';import assert from 'node:assert';
import{SecureSessionStore,BiometricLock,PushRegistration,CameraQrScanner,parseQrPayload,
 OfflineQueue,TtlCache,haptic,shareLink,buildDeepLink,parseDeepLink,onDeepLink,
 nativeCapabilities,memoryStorage}from'../packages/shared/src/native.js';
const fakeStorage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),_m:m};};

test('secure session: native plugin preferred, web sessionStorage only, expiry clears',async()=>{
 const backing=fakeStorage();
 const plugin={set:async({key,value})=>backing.setItem(key,value),
  get:async({key})=>({value:backing.getItem(key)}),remove:async({key})=>backing.removeItem(key)};
 const s=new SecureSessionStore('no.agdertk.salonkiosk.staff',{plugins:{SecureStorage:plugin}});
 assert.equal(s.secure,true);
 await s.save({accessToken:'tok',expiresAt:2000,role:'staff'});
 assert.equal((await s.load(1000)).accessToken,'tok');
 assert.equal(await s.load(3000),null); // expired + cleared
 const webStore=fakeStorage();
 const w=new SecureSessionStore('no.agdertk.salonkiosk.admin',{plugins:{},sessionStorage:webStore});
 assert.equal(w.secure,false);
 await w.save({accessToken:'tok2'});assert.equal((await w.load()).accessToken,'tok2');
 await w.clear();assert.equal(await w.load(),null);
 await assert.rejects(()=>w.save({}),/SESSION_INVALID/);});
test('biometric: web fails closed, native success/cancel mapped',async()=>{
 const web=new BiometricLock({plugins:{}});
 assert.equal((await web.available()).available,false);
 assert.deepEqual(await web.unlock(),{ok:false,reason:'WEB_NO_BIOMETRIC'});
 const ok=new BiometricLock({plugins:{BiometricAuth:{checkBiometry:async()=>({isAvailable:true,biometryType:'faceId'}),authenticate:async()=>{}}}});
 assert.equal((await ok.available()).type,'faceId');assert.equal((await ok.unlock()).ok,true);
 const cancel=new BiometricLock({plugins:{BiometricAuth:{authenticate:async()=>{throw Error('User cancelled');}}}});
 assert.equal((await cancel.unlock()).reason,'CANCELLED');});
test('push: native token, denied, web no invented token',async()=>{
 const listeners={};
 const plugin={checkPermissions:async()=>({receive:'prompt'}),
  requestPermissions:async()=>({receive:'granted'}),
  addListener:(n,cb)=>listeners[n]=cb,
  register:async()=>listeners.registration({value:'apns-token'})};
 const r=await new PushRegistration({plugins:{PushNotifications:plugin}}).register();
 assert.deepEqual(r,{platform:'ios',token:'apns-token'});
 const denied=new PushRegistration({plugins:{PushNotifications:{checkPermissions:async()=>({receive:'denied'})}}});
 assert.equal((await denied.register()).reason,'PERMISSION_DENIED');
 const web=new PushRegistration({plugins:{},Notification:{requestPermission:async()=>'granted'}});
 const wr=await web.register();assert.equal(wr.token,null);assert.equal(wr.reason,'WEB_NO_TOKEN');});
test('camera QR: native scan, strict payload parse, manual fallback',async()=>{
 const scanner=new CameraQrScanner({plugins:{BarcodeScanner:{scan:async()=>({barcodes:[{rawValue:'https://example.no/s/elite-frisor?checkin=1'}]})}}});
 assert.deepEqual(await scanner.scan(),{salon:'elite-frisor',ticket:null,checkin:true});
 assert.equal(parseQrPayload('agdertk-staff://queue?ticket=A-08-xyz').ticket,'A-08-xyz');
 for(const bad of['javascript:alert(1)','https://x.no/?salon=../etc','not a url','https://x.no/','x'.repeat(600)])
  assert.throws(()=>parseQrPayload(bad),/QR_INVALID/,bad);
 const web=new CameraQrScanner({plugins:{},BarcodeDetector:null,mediaDevices:null});
 await assert.rejects(()=>web.scan(),/MANUAL_ENTRY_REQUIRED/);});
test('offline queue: dedupe, flush, backoff, dead-letter, persistence',async()=>{
 const st=fakeStorage();const q=new OfflineQueue(st,'staff',{maxAttempts:2});
 q.enqueue('queue.finish',{entryId:'e1'},'k1');
 assert.equal(q.enqueue('queue.finish',{entryId:'e1'},'k1').deduped,true);
 q.enqueue('queue.noshow',{entryId:'e2'},'k2');
 const sent=[];const r1=await q.flush(async i=>{if(i.key==='k2')throw Error('offline');sent.push(i.key);},1000);
 assert.deepEqual(sent,['k1']);assert.equal(r1.remaining,1);
 const q2=new OfflineQueue(st,'staff',{maxAttempts:2}); // survives reload
 assert.equal(q2.size,1);
 const r2=await q2.flush(async()=>{throw Error('still offline');},1000+10**9);
 assert.equal(r2.dead,1);
 assert.throws(()=>q.enqueue('',{}),/MUTATION_INVALID/);
 const full=new OfflineQueue(fakeStorage(),'staff',{max:1});full.enqueue('a',{});
 assert.throws(()=>full.enqueue('b',{}),/OFFLINE_QUEUE_FULL/);});
test('ttl cache expiry',()=>{const c=new TtlCache(fakeStorage(),'admin');
 c.set('salons',[1,2],1000,0);assert.deepEqual(c.get('salons',500),[1,2]);
 assert.equal(c.get('salons',2000),null);});
test('haptics/share/deep links with web fallbacks',async()=>{
 let vib=null;await haptic('success',{plugins:{},navigator:{vibrate:p=>vib=p}});
 assert.deepEqual(vib,[20,40,20]);
 let shared=null;const via=await shareLink({title:'T',url:'https://example.no/s/x'},
  {plugins:{},navigator:{share:async o=>shared=o}});
 assert.equal(via.via,'web-share');assert.equal(shared.url,'https://example.no/s/x');
 let copied=null;assert.equal((await shareLink({url:'https://example.no'},
  {plugins:{},navigator:{clipboard:{writeText:async t=>copied=t}}})).via,'clipboard');
 assert.equal(copied,'https://example.no');
 const link=buildDeepLink('staff','queue/entry',{id:'e1'});
 assert.equal(link,'agdertk-staff://queue/entry?id=e1');
 assert.deepEqual(parseDeepLink(link,'staff'),{route:'queue/entry',params:{id:'e1'}});
 assert.throws(()=>parseDeepLink(link,'admin'),/DEEP_LINK_INVALID/);
 assert.throws(()=>buildDeepLink('staff','../etc'),/ROUTE_INVALID/);
 let got=null;const listeners={};
 onDeepLink('admin',d=>got=d,{plugins:{App:{addListener:(n,cb)=>listeners[n]=cb}}});
 listeners.appUrlOpen({url:'agdertk-admin://salons?slug=elite-frisor'});
 assert.equal(got.params.slug,'elite-frisor');});
test('capabilities report honestly on web',()=>{const c=nativeCapabilities({plugins:{},native:false});
 assert.equal(c.native,false);assert.equal(c.secureStorage,false);assert.equal(c.push,false);});
