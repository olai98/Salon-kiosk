import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {safeLink,buildIcs,seed} from '../packages/shared/src/core.js';
const ROOT=new URL('..',import.meta.url).pathname;
const read=p=>readFileSync(join(ROOT,p),'utf8');

test('safeLink only allows https links',()=>{
 assert.equal(safeLink('g.page/r/abc'),'https://g.page/r/abc');
 assert.equal(safeLink('https://maps.google.com/?q=x'),'https://maps.google.com/?q=x');
 assert.equal(safeLink('javascript:alert(1)'),'');
 assert.equal(safeLink('http://example.com'),'');
 assert.equal(safeLink(''),'');});

test('buildIcs creates calendar event with duration',()=>{
 const salon=seed().salons[0];
 const ics=buildIcs(salon,{id:'a1',code:'T-01',serviceId:'cut',date:'2026-12-20',time:'10:00'});
 assert.match(ics,/BEGIN:VCALENDAR/);assert.match(ics,/SUMMARY:Elite Frisør/);
 assert.match(ics,/DTSTART:\d{8}T\d{6}Z/);assert.match(ics,/DTEND:\d{8}T\d{6}Z/);
 assert.match(ics,/LOCATION:Elite Frisør\\, Kristiansand/);});

test('customer first screen is only mode choice, rest step-hidden',()=>{
 const h=read('apps/customer/www/index.html');
 for(const id of['stepBarber','stepService','stepTime','stepDetails','giftBox'])
  assert.match(h,new RegExp(`id="${id}" hidden`),id+' hidden initially');
 assert.match(h,/id="backBtn" hidden/);assert.match(h,/id="dots"/);
 const js=read('apps/customer/www/app.js');
 assert.match(js,/step=1/);assert.match(js,/socialHtml/);assert.match(js,/buildIcs/);
 assert.match(js,/download="salon-kiosk-/);});

test('staff named-barber badge contrast and admin role separation',()=>{
 const css=read('packages/shared/src/app.css');
 assert.match(css,/\.qcard\.wait \.badge\{background:#064a9e;color:#ffffff\}/);
 const admin=read('apps/admin/www/index.html');
 assert.match(admin,/Salonger · AgderTK/);assert.match(admin,/Salong · Eier/);
 assert.match(admin,/Google vurderinger-lenke/);assert.match(admin,/Google Maps-lenke/);
 assert.match(admin,/Instagram-lenke/);});
