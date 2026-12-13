// Native-ready layer for Admin/Staff. Framework-free, bundled locally.
// Uses Capacitor plugins when present (globalThis.Capacitor.Plugins),
// otherwise explicit web fallbacks. Nothing here creates accounts or sends
// data anywhere; push/session values are returned to the caller only.
const plugins=(env={})=>env.plugins||globalThis.Capacitor?.Plugins||{};
const isNative=(env={})=>env.native??!!globalThis.Capacitor?.isNativePlatform?.();
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
export const memoryStorage=mem;

// ---------- Secure session storage ----------
// Native: Keychain-backed plugin (SecureStorage) when installed.
// Web fallback: sessionStorage ONLY (tab-scoped, cleared on close) and
// flagged secure:false so UI can warn. Tokens are never put in localStorage.
export class SecureSessionStore{
 constructor(appId,env={}){if(!/^[a-z0-9.-]+$/i.test(appId||''))throw Error('APP_ID_INVALID');
  this.key=`agdertk.session.${appId}`;this.env=env;
  this.plugin=plugins(env).SecureStorage||null;
  this.web=env.sessionStorage||globalThis.sessionStorage||mem();}
 get secure(){return!!this.plugin;}
 async save(session){if(!session?.accessToken)throw Error('SESSION_INVALID');
  const payload=JSON.stringify({accessToken:session.accessToken,refreshToken:session.refreshToken||null,
   expiresAt:session.expiresAt||null,userId:session.userId||null,role:session.role||null});
  if(this.plugin)await this.plugin.set({key:this.key,value:payload});
  else this.web.setItem(this.key,payload);
  return{secure:this.secure};}
 async load(now=Date.now()){let raw=null;
  if(this.plugin)raw=(await this.plugin.get({key:this.key}))?.value;
  else raw=this.web.getItem(this.key);
  if(!raw)return null;let s;try{s=JSON.parse(raw);}catch{await this.clear();return null;}
  if(!s.accessToken||(s.expiresAt&&s.expiresAt<=now)){await this.clear();return null;}
  return s;}
 async clear(){if(this.plugin)await this.plugin.remove({key:this.key});
  else this.web.removeItem(this.key);}}
// ---------- Biometric lock ----------
// Native: BiometricAuth/NativeBiometric plugin. Web: no biometric unlock is
// claimed; caller must use PIN/password fallback (fail-closed).
export class BiometricLock{
 constructor(env={}){this.env=env;this.plugin=plugins(env).BiometricAuth||plugins(env).NativeBiometric||null;}
 async available(){if(this.plugin){try{const r=await this.plugin.checkBiometry?.()||await this.plugin.isAvailable?.();
   return{available:!!(r?.isAvailable??r?.available??true),type:r?.biometryType||'biometric'};}
  catch{return{available:false,type:null};}}
  return{available:false,type:null,reason:'WEB_NO_BIOMETRIC'};}
 async unlock(reason='Unlock Salon Kiosk'){if(!this.plugin)
   return{ok:false,reason:'WEB_NO_BIOMETRIC'}; // never fake a web unlock
  try{await (this.plugin.authenticate?.({reason,allowDeviceCredential:false})
    ||this.plugin.verifyIdentity?.({reason}));return{ok:true};}
  catch(e){return{ok:false,reason:/cancel/i.test(e?.message||'')?'CANCELLED':'FAILED'};}}}
// ---------- Push registration ----------
// Native: @capacitor/push-notifications. Web: Notification permission only,
// no token is invented. Token upload to backend is the caller's job.
export class PushRegistration{
 constructor(env={}){this.env=env;this.plugin=plugins(env).PushNotifications||null;
  this.notification=env.Notification||globalThis.Notification||null;}
 async register(){if(this.plugin){
   let perm=await this.plugin.checkPermissions();
   if(perm.receive==='prompt')perm=await this.plugin.requestPermissions();
   if(perm.receive!=='granted')return{platform:'ios',token:null,reason:'PERMISSION_DENIED'};
   const token=await new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(Error('PUSH_TIMEOUT')),15000);
    this.plugin.addListener('registration',r=>{clearTimeout(t);resolve(r.value);});
    this.plugin.addListener('registrationError',e=>{clearTimeout(t);reject(Error(e?.error||'PUSH_FAILED'));});
    this.plugin.register();});
   return{platform:'ios',token};}
  if(this.notification){const p=await this.notification.requestPermission();
   return{platform:'web',token:null,permission:p,reason:p==='granted'?'WEB_NO_TOKEN':'PERMISSION_DENIED'};}
  return{platform:'web',token:null,reason:'UNSUPPORTED'};}
 onNotification(cb){if(this.plugin){this.plugin.addListener('pushNotificationReceived',cb);
   this.plugin.addListener('pushNotificationActionPerformed',e=>cb(e.notification,e));return true;}
  return false;}}
// ---------- Camera QR scan ----------
// Native: BarcodeScanner/MLKit plugin. Web: BarcodeDetector+getUserMedia
// when available, else MANUAL_ENTRY_REQUIRED. Payload is parsed strictly.
export function parseQrPayload(raw){const s=String(raw||'').trim();if(!s||s.length>512)throw Error('QR_INVALID');
 let url;try{url=new URL(s);}catch{throw Error('QR_INVALID');}
 if(!['https:','agdertk-admin:','agdertk-staff:'].includes(url.protocol))throw Error('QR_INVALID');
 const salon=url.searchParams.get('salon')||url.pathname.match(/\/s\/([a-z0-9-]+)/)?.[1]||null;
 const ticket=url.searchParams.get('ticket')||null;
 if(salon&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(salon))throw Error('QR_INVALID');
 if(ticket&&!/^[A-Za-z0-9-]{4,64}$/.test(ticket))throw Error('QR_INVALID');
 if(!salon&&!ticket)throw Error('QR_INVALID');
 return{salon,ticket,checkin:url.searchParams.get('checkin')==='1'};}
export class CameraQrScanner{
 constructor(env={}){this.env=env;this.plugin=plugins(env).BarcodeScanner||plugins(env).MLKitBarcodeScanner||null;
  this.detector=env.BarcodeDetector||globalThis.BarcodeDetector||null;
  this.media=env.mediaDevices||globalThis.navigator?.mediaDevices||null;}
 async scan(){if(this.plugin){const r=await this.plugin.scan?.()||await this.plugin.startScan?.();
   const raw=r?.barcodes?.[0]?.rawValue||r?.content||r?.text;
   if(!raw)throw Error('QR_SCAN_CANCELLED');return parseQrPayload(raw);}
  if(this.detector&&this.media?.getUserMedia){
   const stream=await this.media.getUserMedia({video:{facingMode:'environment'}});
   try{const track=stream.getVideoTracks()[0];
    const bmp=await new (this.env.ImageCapture||globalThis.ImageCapture)(track).grabFrame();
    const codes=await new this.detector({formats:['qr_code']}).detect(bmp);
    if(!codes.length)throw Error('QR_NOT_FOUND');
    return parseQrPayload(codes[0].rawValue);}
   finally{stream.getTracks().forEach(t=>t.stop());}}
  throw Error('MANUAL_ENTRY_REQUIRED');}}
// ---------- Offline mutation queue + TTL cache ----------
// Persisted (non-secret) mutations with idempotency keys, bounded size,
// exponential backoff and dead-lettering. Sender is injected by the app.
export class OfflineQueue{
 constructor(storage,appId,{max=200,maxAttempts=5}={}){this.storage=storage||mem();
  this.key=`agdertk.offline.${appId}`;this.max=max;this.maxAttempts=maxAttempts;
  try{this.items=JSON.parse(this.storage.getItem(this.key))||[];}catch{this.items=[];}
  if(!Array.isArray(this.items))this.items=[];}
 persist(){try{this.storage.setItem(this.key,JSON.stringify(this.items));}catch{}}
 enqueue(type,payload,idempotencyKey){if(!type||typeof payload!=='object'||!payload)throw Error('MUTATION_INVALID');
  const key=idempotencyKey||`${type}:${Date.now()}:${Math.random().toString(36).slice(2,10)}`;
  if(this.items.some(i=>i.key===key))return{key,deduped:true};
  if(this.items.length>=this.max)throw Error('OFFLINE_QUEUE_FULL');
  this.items.push({key,type,payload,attempts:0,nextAt:0,createdAt:Date.now()});
  this.persist();return{key,deduped:false};}
 get size(){return this.items.length;}
 async flush(sender,now=Date.now()){let sent=0,dead=0;
  for(const item of[...this.items]){if(item.nextAt>now)continue;
   try{await sender(item);this.items=this.items.filter(i=>i.key!==item.key);sent++;}
   catch{item.attempts++;
    if(item.attempts>=this.maxAttempts){item.dead=true;dead++;}
    else item.nextAt=now+Math.min(300000,1000*2**item.attempts);}}
  this.items=this.items.filter(i=>!i.dead||i.attempts<this.maxAttempts+3);
  this.persist();return{sent,dead,remaining:this.items.length};}}
export class TtlCache{
 constructor(storage,appId){this.storage=storage||mem();this.prefix=`agdertk.cache.${appId}.`;}
 set(key,value,ttlMs=300000,now=Date.now()){try{this.storage.setItem(this.prefix+key,
   JSON.stringify({value,expiresAt:now+ttlMs}));}catch{}}
 get(key,now=Date.now()){try{const r=JSON.parse(this.storage.getItem(this.prefix+key));
   if(!r||r.expiresAt<=now)return null;return r.value;}catch{return null;}}
 clear(key){this.storage.removeItem(this.prefix+key);}}
// ---------- Haptics / share / deep links ----------
export async function haptic(kind='light',env={}){const p=plugins(env).Haptics;
 if(p){const style={light:'LIGHT',medium:'MEDIUM',heavy:'HEAVY'}[kind]||'LIGHT';
  if(kind==='success')await p.notification?.({type:'SUCCESS'});
  else if(kind==='error')await p.notification?.({type:'ERROR'});
  else await p.impact?.({style});return{native:true};}
 const nav=env.navigator||globalThis.navigator;
 if(nav?.vibrate){nav.vibrate(kind==='error'?[40,40,40]:kind==='success'?[20,40,20]:15);return{native:false};}
 return{native:false,unsupported:true};}
export async function shareLink({title,text,url},env={}){if(!url)throw Error('SHARE_URL_REQUIRED');
 const p=plugins(env).Share;
 if(p){await p.share({title,text,url,dialogTitle:title});return{via:'native'};}
 const nav=env.navigator||globalThis.navigator;
 if(nav?.share){await nav.share({title,text,url});return{via:'web-share'};}
 if(nav?.clipboard?.writeText){await nav.clipboard.writeText(url);return{via:'clipboard'};}
 throw Error('SHARE_UNSUPPORTED');}
export const DEEP_LINK_SCHEMES={admin:'agdertk-admin',staff:'agdertk-staff'};
export function buildDeepLink(app,route,params={}){const scheme=DEEP_LINK_SCHEMES[app];
 if(!scheme)throw Error('APP_INVALID');
 if(!/^[a-z][a-z0-9/-]*$/.test(route||''))throw Error('ROUTE_INVALID');
 const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null)).toString();
 return`${scheme}://${route}${q?'?'+q:''}`;}
export function parseDeepLink(raw,app){const u=new URL(String(raw||'')); // throws on garbage
 if(u.protocol!==DEEP_LINK_SCHEMES[app]+':'&&u.protocol!=='https:')throw Error('DEEP_LINK_INVALID');
 const route=(u.hostname+u.pathname).replace(/^\/+|\/+$/g,'');
 if(!/^[a-z][a-z0-9/-]*$/.test(route))throw Error('DEEP_LINK_INVALID');
 return{route,params:Object.fromEntries(u.searchParams)};}
export function onDeepLink(app,cb,env={}){const p=plugins(env).App;
 if(p?.addListener){p.addListener('appUrlOpen',e=>{try{cb(parseDeepLink(e.url,app));}catch{}});
  return{native:true};}
 return{native:false};} // web: caller reads location on load
export function nativeCapabilities(env={}){const p=plugins(env);return{
 native:isNative(env),secureStorage:!!p.SecureStorage,
 biometric:!!(p.BiometricAuth||p.NativeBiometric),push:!!p.PushNotifications,
 cameraQr:!!(p.BarcodeScanner||p.MLKitBarcodeScanner),haptics:!!p.Haptics,
 share:!!p.Share,deepLinks:!!p.App};}
