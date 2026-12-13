-- Disposable Supabase/Postgres test. Run AFTER migration on a throwaway DB only.
-- Everything runs in one transaction and rolls back. Requires roles anon/authenticated
-- and auth.users/auth.uid() (Supabase) or equivalent local stubs.
-- Fixed UUIDs are test-only.
begin;

create or replace function pg_temp.assert(p_cond boolean,p_msg text) returns void
language plpgsql as $$ begin if not coalesce(p_cond,false) then raise exception 'ASSERT FAILED: %',p_msg; end if; end $$;

-- Seed users (auth schema). Passwords are inert placeholders in a disposable DB.
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','admin@test.invalid','x',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','staff-a@test.invalid','x',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000003','authenticated','authenticated','staff-b@test.invalid','x',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000004','authenticated','authenticated','owner-a@test.invalid','x',now(),'{}','{}',now(),now())
on conflict(id) do nothing;

insert into public.company_admins(user_id) values('10000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.salons(id,slug,name,is_published) values
 ('20000000-0000-4000-8000-00000000000a','test-salon-a','Test A',true),
 ('20000000-0000-4000-8000-00000000000b','test-salon-b','Test B',true)
on conflict(id) do nothing;
insert into public.subscriptions(salon_id,status) values
 ('20000000-0000-4000-8000-00000000000a','active'),
 ('20000000-0000-4000-8000-00000000000b','active')
on conflict(salon_id) do update set status='active';
insert into public.salon_members(salon_id,user_id,role) values
 ('20000000-0000-4000-8000-00000000000a','10000000-0000-4000-8000-000000000002','staff'),
 ('20000000-0000-4000-8000-00000000000b','10000000-0000-4000-8000-000000000003','staff'),
 ('20000000-0000-4000-8000-00000000000a','10000000-0000-4000-8000-000000000004','salon_owner')
on conflict(salon_id,user_id) do update set role=excluded.role,is_active=true;
insert into public.services(id,salon_id,name_nb,duration_minutes) values
 ('30000000-0000-4000-8000-00000000000a','20000000-0000-4000-8000-00000000000a','Klipp',30),
 ('30000000-0000-4000-8000-00000000000b','20000000-0000-4000-8000-00000000000b','Klipp',30)
on conflict(id) do nothing;
insert into public.barbers(id,salon_id,display_name,status) values
 ('40000000-0000-4000-8000-0000000000a1','20000000-0000-4000-8000-00000000000a','Omar','free'),
 ('40000000-0000-4000-8000-0000000000a2','20000000-0000-4000-8000-00000000000a','Adam','free'),
 ('40000000-0000-4000-8000-0000000000b1','20000000-0000-4000-8000-00000000000b','Yusuf','free')
on conflict(id) do update set status='free',current_entry_id=null,is_active=true;
insert into public.customers(id,salon_id,name,phone_e164) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-00000000000a','Named Omar','+4790000001'),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-00000000000a','First Available','+4790000002'),
 ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-00000000000b','Salon B','+4790000003')
on conflict(id) do nothing;
insert into public.queue_entries(id,salon_id,customer_id,service_id,preferred_barber_id,ticket_code,ticket_token_hash,service_duration_minutes,joined_at) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-00000000000a','50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-00000000000a','40000000-0000-4000-8000-0000000000a1','A-01',encode(digest('tok1','sha256'),'hex'),30,now()-interval '10 minutes'),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-00000000000a','50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-00000000000a',null,'A-02',encode(digest('tok2','sha256'),'hex'),30,now()-interval '5 minutes'),
 ('60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-00000000000b','50000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-00000000000b',null,'A-01',encode(digest('tok3','sha256'),'hex'),30,now())
on conflict(id) do nothing;

-- Helper macros are expanded manually: set role + JWT claims per actor.
-- 1) Staff A RLS: sees salon A queue, not salon B.
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}';
select pg_temp.assert((select count(*) from public.queue_entries where salon_id='20000000-0000-4000-8000-00000000000a')>=2,'staff A sees own queue');
select pg_temp.assert((select count(*) from public.queue_entries where salon_id='20000000-0000-4000-8000-00000000000b')=0,'staff A cannot see salon B queue');
select pg_temp.assert((select count(*) from public.customers where salon_id='20000000-0000-4000-8000-00000000000b')=0,'staff A cannot see salon B customers');

-- 2) staff_call_next: Adam must skip Omar's named customer, take first-available.
select pg_temp.assert(
  (public.staff_call_next('40000000-0000-4000-8000-0000000000a2')->>'ticket_code')='A-02',
  'call_next skips named-barber customer');
do $$ begin
  begin perform public.staff_call_next('40000000-0000-4000-8000-0000000000a2');
    raise exception 'ASSERT FAILED: second call_next should fail';
  exception when others then
    if sqlerrm not like '%ENTRY_ALREADY_CALLED%' then raise; end if; end;
  begin select public.staff_start_entry('60000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-0000000000a1');
    raise exception 'ASSERT FAILED: called entry start by other barber should fail';
  exception when others then
    if sqlerrm not like '%WRONG_BARBER%' then raise; end if; end;
  begin perform public.staff_call_next('40000000-0000-4000-8000-0000000000b1');
    raise exception 'ASSERT FAILED: staff A calling salon B barber should fail';
  exception when others then
    if sqlerrm not like '%FORBIDDEN%' then raise; end if; end;
end $$;

-- 3) staff_add_walk_in: own salon ok (no phone, named barber), audit written, no consent rows.
select pg_temp.assert(
  (public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',
     '40000000-0000-4000-8000-0000000000a1','Walk In',null,'nb')->>'status')='waiting',
  'walk-in added');
do $$ begin
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000b','30000000-0000-4000-8000-00000000000b',null,'X',null,'nb');
    raise exception 'ASSERT FAILED: walk-in into salon B should fail';
  exception when others then if sqlerrm not like '%FORBIDDEN%' then raise; end if; end;
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000b1','X',null,'nb');
    raise exception 'ASSERT FAILED: cross-salon barber should fail';
  exception when others then if sqlerrm not like '%BARBER_NOT_FOUND%' then raise; end if; end;
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',null,'X','123','nb');
    raise exception 'ASSERT FAILED: invalid phone should fail';
  exception when others then if sqlerrm not like '%PHONE_INVALID%' then raise; end if; end;
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',null,'Dup','+4790000001','nb');
    raise exception 'ASSERT FAILED: duplicate active phone should fail';
  exception when others then if sqlerrm not like '%DUPLICATE_ACTIVE_BOOKING%' then raise; end if; end;
end $$;
reset role;
select pg_temp.assert(exists(select 1 from public.audit_log where action='queue.walk_in'
  and salon_id='20000000-0000-4000-8000-00000000000a'
  and actor_user_id='10000000-0000-4000-8000-000000000002'),'walk-in audit row');
select pg_temp.assert(exists(select 1 from public.audit_log where action='queue.call_next'
  and salon_id='20000000-0000-4000-8000-00000000000a'),'call_next audit row');
select pg_temp.assert(not exists(select 1 from public.consents c join public.customers cu on cu.id=c.customer_id
  where cu.name='Walk In'),'walk-in creates no consent (marketing never implied)');

-- 4) Suspended subscription blocks walk-in and call_next.
update public.subscriptions set status='suspended' where salon_id='20000000-0000-4000-8000-00000000000a';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',null,'X',null,'nb');
    raise exception 'ASSERT FAILED: suspended walk-in should fail';
  exception when others then if sqlerrm not like '%SUBSCRIPTION_INACTIVE%' then raise; end if; end;
  begin perform public.staff_call_next('40000000-0000-4000-8000-0000000000a1');
    raise exception 'ASSERT FAILED: suspended call_next should fail';
  exception when others then if sqlerrm not like '%SUBSCRIPTION_INACTIVE%' then raise; end if; end;
end $$;
reset role;
update public.subscriptions set status='active' where salon_id='20000000-0000-4000-8000-00000000000a';

-- 5) Anon: no direct table reads, no staff RPCs, terms required, loyalty optional.
set local role anon;
set local request.jwt.claim.sub='';
set local request.jwt.claims='{"role":"anon"}';
do $$ begin
  begin perform count(*) from public.customers;
    raise exception 'ASSERT FAILED: anon customers read should fail';
  exception when insufficient_privilege then null; end;
  begin perform public.staff_add_walk_in('20000000-0000-4000-8000-00000000000a','30000000-0000-4000-8000-00000000000a',null,'X',null,'nb');
    raise exception 'ASSERT FAILED: anon walk-in should fail';
  exception when insufficient_privilege then null;
    when others then if sqlerrm not like '%FORBIDDEN%' then raise; end if; end;
  begin perform public.join_queue('test-salon-a','30000000-0000-4000-8000-00000000000a',null,'Anon','+4791111111',false,true,'nb');
    raise exception 'ASSERT FAILED: join without terms should fail';
  exception when others then if sqlerrm not like '%TERMS_REQUIRED%' then raise; end if; end;
end $$;
select pg_temp.assert(
  (public.join_queue('test-salon-a','30000000-0000-4000-8000-00000000000a',null,'Anon','+4791111111',true,false,'nb')->>'status')='waiting',
  'join with terms and no loyalty succeeds');
reset role;
select pg_temp.assert(not exists(select 1 from public.consents where type='loyalty_marketing'
  and customer_id in (select id from public.customers where phone_e164='+4791111111')),
  'no loyalty consent when opt-in false');

-- 6) Salon owner cannot edit subscription; company admin can.
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}';
do $$ declare n int; begin
  update public.subscriptions set status='cancelled' where salon_id='20000000-0000-4000-8000-00000000000a';
  get diagnostics n=row_count;
  if n<>0 then raise exception 'ASSERT FAILED: owner updated subscription'; end if;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ declare n int; begin
  update public.subscriptions set status='active' where salon_id='20000000-0000-4000-8000-00000000000a';
  get diagnostics n=row_count;
  if n<>1 then raise exception 'ASSERT FAILED: company admin cannot update subscription'; end if;
end $$;
reset role;


-- 7) Competitor-grade: appointments, check-in, gift cards, shifts, TV, reviews.
reset role;
update public.salons set opening_hours='{}'::jsonb where id='20000000-0000-4000-8000-00000000000a';
set local role anon;
set local request.jwt.claim.sub='';
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.assert(jsonb_array_length(public.get_available_slots(
  'test-salon-a',(now()+interval '1 day')::date,
  '30000000-0000-4000-8000-00000000000a','40000000-0000-4000-8000-0000000000a1'))>0,'slots available');
select pg_temp.assert((public.book_appointment('test-salon-a',
  '30000000-0000-4000-8000-00000000000a','40000000-0000-4000-8000-0000000000a1',
  'Appt Kunde','+4792222222',(now()+interval '1 day')::date,'10:00'::time,true,false,'nb')->>'status')='booked',
  'appointment booked');
do $$ begin
  begin perform public.book_appointment('test-salon-a',
    '30000000-0000-4000-8000-00000000000a','40000000-0000-4000-8000-0000000000a1',
    'Double','+4793333333',(now()+interval '1 day')::date,'10:00'::time,true,false,'nb');
    raise exception 'ASSERT FAILED: double booking should fail';
  exception when others then if sqlerrm not like '%SLOT_UNAVAILABLE%' then raise; end if; end;
  begin perform count(*) from public.appointments;
    raise exception 'ASSERT FAILED: anon appointments read should fail';
  exception when insufficient_privilege then null; end;
end $$;
select pg_temp.assert((public.get_tv_display('test-salon-a')::text) not like '%4790000001%',
  'TV display has no phone numbers');
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}';
select pg_temp.assert((public.staff_check_in_appointment(
  (select id from public.appointments where code like 'T-%' limit 1))->>'status')='waiting',
  'appointment check-in converts to queue');
select pg_temp.assert(jsonb_array_length(public.staff_day_calendar(
  '20000000-0000-4000-8000-00000000000a',(now()+interval '1 day')::date))>=1,'day calendar');
select pg_temp.assert((public.salon_customers('20000000-0000-4000-8000-00000000000a','Appt')::text)
  like '%Appt Kunde%','CRM search');
do $$ declare v_code text; v_bal int; begin
  v_code:=public.create_gift_card('20000000-0000-4000-8000-00000000000a',50000,'','Mottaker')->>'code';
  v_bal:=(public.redeem_gift_card(v_code,10000)->>'balance_ore')::int;
  if v_bal<>40000 then raise exception 'ASSERT FAILED: gift balance %',v_bal; end if;
end $$;
-- Named-barber priority: Omar calls A-01 (waiting for Omar), not a general entry.
do $$ declare v jsonb; begin
  v:=public.staff_call_next('40000000-0000-4000-8000-0000000000a1');
  raise notice 'CALL_NEXT_RESULT %',v;
  if (v->>'ticket_code')<>'A-01' then raise exception 'ASSERT FAILED: call_next prioritizes named-barber customer got %',v; end if;
end $$;
select public.staff_start_entry('60000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-0000000000a1');
select public.staff_finish_chair('40000000-0000-4000-8000-0000000000a1');
reset role;
select pg_temp.assert(exists(select 1 from public.review_requests
  where queue_entry_id='60000000-0000-4000-8000-000000000001'),
  'review request created on finish (equal ask)');
-- Shift off blocks slots for that barber that weekday.
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}';
select public.set_barber_shift('40000000-0000-4000-8000-0000000000a1',
  lower(to_char(now()+interval '1 day','dy')),null,null);
reset role;
select pg_temp.assert(not exists(
  select 1 from jsonb_array_elements(public.get_available_slots('test-salon-a',
    (now()+interval '1 day')::date,'30000000-0000-4000-8000-00000000000a',
    '40000000-0000-4000-8000-0000000000a1')) x where (x->>'available')::boolean),
  'shift off blocks all slots');

select 'RLS/RPC TESTS PASSED' as result;
rollback;
