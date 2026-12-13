-- Competitor-grade: appointments+queue, CRM, gift cards, reviews, shifts,
-- deposit policy, TV display. Mirrors core.js. Concepts only; original code.
-- Real Vipps/Stripe charging is server-side only: deposit_intents records the
-- intent, no card data or secret keys ever reach this schema from a client.

alter table public.salons add column if not exists deposit_policy jsonb not null
  default '{"enabled":false,"amount_kr":100,"provider":"vipps","cancel_hours":4,"no_show_fee_kr":0}'::jsonb;
alter table public.salons add column if not exists links jsonb not null default '{}'::jsonb;
alter table public.customers add column if not exists notes text not null default '';
alter table public.customers add column if not exists preferred_barber_id uuid
  references public.barbers(id) on delete set null;

create type public.appointment_status as enum ('booked','checked_in','completed','cancelled','no_show');

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  barber_id uuid references public.barbers(id) on delete set null,
  queue_entry_id uuid references public.queue_entries(id) on delete set null,
  code text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status public.appointment_status not null default 'booked',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index appointments_salon_start_idx on public.appointments(salon_id,starts_at)
  where status in ('booked','checked_in');
create index appointments_barber_start_idx on public.appointments(barber_id,starts_at)
  where status in ('booked','checked_in');

create table public.barber_shifts (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0=Sunday
  start_time time, end_time time,
  is_off boolean not null default false,
  check (is_off or (start_time is not null and end_time is not null and end_time > start_time)),
  unique (barber_id,weekday)
);

create table public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  code_hash text not null unique, -- plaintext code returned once at creation
  amount_ore int not null check (amount_ore between 5000 and 1000000),
  balance_ore int not null check (balance_ore >= 0),
  buyer text not null default '', recipient text not null default '',
  status text not null default 'active' check (status in ('active','redeemed','void')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.review_requests (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  queue_entry_id uuid not null unique references public.queue_entries(id) on delete cascade,
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending','submitted')),
  rating int check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(), submitted_at timestamptz
);

create table public.deposit_intents (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  provider text not null check (provider in ('vipps','stripe')),
  amount_ore int not null check (amount_ore > 0),
  status text not null default 'requires_payment'
    check (status in ('requires_payment','authorized','captured','released','failed')),
  external_ref text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['appointments','gift_cards','deposit_intents'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()',t,t);
  end loop;
end $$;

alter table public.appointments enable row level security;
alter table public.barber_shifts enable row level security;
alter table public.gift_cards enable row level security;
alter table public.review_requests enable row level security;
alter table public.deposit_intents enable row level security;

create policy appointments_member_read on public.appointments for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy shifts_member_read on public.barber_shifts for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy shifts_owner_write on public.barber_shifts for all to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]))
  with check (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy gift_member_read on public.gift_cards for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy reviews_owner_read on public.review_requests for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy deposits_owner_read on public.deposit_intents for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
revoke all on public.appointments,public.barber_shifts,public.gift_cards,
  public.review_requests,public.deposit_intents from anon;
grant select,insert,update,delete on public.appointments,public.barber_shifts,
  public.gift_cards,public.review_requests,public.deposit_intents to authenticated;
-- Writes go through RPCs below; RLS policies above are read/owner-config only.

-- Slot computation: opening hours x barber shift x service duration x overlap.
create or replace function public.get_available_slots(
  p_slug text,p_date date,p_service_id uuid,p_barber_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_salon public.salons; v_service public.services; v_day text; v_range jsonb;
  v_open int; v_close int; v_result jsonb := '[]'::jsonb; t int; v_free uuid; v_free_name text;
begin
  select * into v_salon from public.salons where slug=lower(p_slug) and is_published;
  if not found then raise exception 'SALON_NOT_FOUND'; end if;
  select * into v_service from public.services
   where id=p_service_id and salon_id=v_salon.id and is_active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  v_day := lower(to_char(p_date,'dy'));
  v_range := coalesce(v_salon.opening_hours,'{}'::jsonb) -> v_day;
  if v_salon.opening_hours='{}'::jsonb then v_open:=0; v_close:=1439;
  elsif jsonb_typeof(v_range)<>'array' then return '[]'::jsonb;
  else v_open:=extract(epoch from (v_range->>0)::time)/60;
       v_close:=extract(epoch from (v_range->>1)::time)/60;
       if v_close<=v_open then v_close:=v_close+1440; end if; end if;
  t:=v_open;
  while t+v_service.duration_minutes<=v_close loop
    select b.id,b.display_name into v_free,v_free_name from public.barbers b
     where b.salon_id=v_salon.id and b.is_active
       and (p_barber_id is null or b.id=p_barber_id)
       and not exists(select 1 from public.barber_shifts sh where sh.barber_id=b.id
         and sh.weekday=extract(dow from p_date)::int
         and (sh.is_off or t<extract(epoch from sh.start_time)/60
              or t+v_service.duration_minutes>extract(epoch from sh.end_time)/60))
       and not exists(select 1 from public.appointments a where a.barber_id=b.id
         and a.status in ('booked','checked_in')
         and a.starts_at < ((p_date + make_interval(mins=>t+v_service.duration_minutes))::timestamp
                             at time zone v_salon.timezone)
         and a.ends_at > ((p_date + make_interval(mins=>t))::timestamp
                          at time zone v_salon.timezone))
     order by b.sort_order limit 1;
    if p_date > (now() at time zone v_salon.timezone)::date
       or t > extract(hour from now() at time zone v_salon.timezone)*60
              +extract(minute from now() at time zone v_salon.timezone) then
      v_result := v_result || jsonb_build_object(
        'time',to_char(make_interval(mins=>t%1440),'HH24:MI'),
        'available',v_free is not null,'barber_id',v_free,'barber_name',v_free_name);
    end if;
    v_free:=null; t:=t+15;
  end loop;
  return v_result;
end $$;

create or replace function public.book_appointment(
  p_slug text,p_service_id uuid,p_barber_id uuid,p_name text,p_phone text,
  p_date date,p_time time,p_terms_accepted boolean,p_loyalty_opt_in boolean,
  p_locale text default 'nb',p_policy_version text default 'draft-1')
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_salon public.salons; v_service public.services; v_customer public.customers;
  v_appt public.appointments; v_barber uuid; v_starts timestamptz; v_deposit jsonb;
begin
  if not coalesce(p_terms_accepted,false) then raise exception 'TERMS_REQUIRED'; end if;
  select * into v_salon from public.salons where slug=lower(p_slug) and is_published;
  if not found then raise exception 'SALON_NOT_FOUND'; end if;
  if not public.salon_subscription_active(v_salon.id) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  perform pg_advisory_xact_lock(hashtextextended('salon-appt:'||v_salon.id::text,0));
  select * into v_service from public.services
   where id=p_service_id and salon_id=v_salon.id and is_active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  -- Re-verify the exact slot inside the lock: no double-booking.
  select (x->>'barber_id')::uuid into v_barber
    from jsonb_array_elements(public.get_available_slots(p_slug,p_date,p_service_id,p_barber_id)) x
   where x->>'time'=to_char(p_time,'HH24:MI') and (x->>'available')::boolean limit 1;
  if v_barber is null then raise exception 'SLOT_UNAVAILABLE'; end if;
  insert into public.customers(salon_id,name,phone_e164,locale)
  values(v_salon.id,trim(p_name),p_phone,p_locale)
  on conflict(salon_id,phone_e164) do update set name=excluded.name,locale=excluded.locale
  returning * into v_customer;
  if exists(select 1 from public.appointments where salon_id=v_salon.id
            and customer_id=v_customer.id and status='booked'
            and (starts_at at time zone v_salon.timezone)::date=p_date)
  then raise exception 'DUPLICATE_ACTIVE_BOOKING'; end if;
  insert into public.consents(salon_id,customer_id,type,granted,locale,policy_version)
    values(v_salon.id,v_customer.id,'queue_terms',true,p_locale,p_policy_version);
  if coalesce(p_loyalty_opt_in,false) then
    insert into public.consents(salon_id,customer_id,type,granted,locale,policy_version)
      values(v_salon.id,v_customer.id,'loyalty_marketing',true,p_locale,p_policy_version);
    insert into public.loyalty_accounts(salon_id,customer_id)
      values(v_salon.id,v_customer.id) on conflict do nothing;
  end if;
  v_starts := (p_date+p_time)::timestamp at time zone v_salon.timezone;
  insert into public.appointments(salon_id,customer_id,service_id,barber_id,code,starts_at,ends_at)
  values(v_salon.id,v_customer.id,v_service.id,v_barber,
    'T-'||lpad((select count(*)+1 from public.appointments where salon_id=v_salon.id)::text,2,'0'),
    v_starts,v_starts+make_interval(mins=>v_service.duration_minutes))
  returning * into v_appt;
  if coalesce((v_salon.deposit_policy->>'enabled')::boolean,false) then
    insert into public.deposit_intents(salon_id,appointment_id,provider,amount_ore)
    values(v_salon.id,v_appt.id,coalesce(v_salon.deposit_policy->>'provider','vipps'),
      coalesce((v_salon.deposit_policy->>'amount_kr')::int,100)*100);
    v_deposit:=jsonb_build_object('provider',v_salon.deposit_policy->>'provider',
      'amount_kr',(v_salon.deposit_policy->>'amount_kr')::int,'status','requires_payment');
  end if;
  perform public.write_audit(v_salon.id,'appointment.book','appointment',v_appt.id::text,
    jsonb_build_object('code',v_appt.code,'starts_at',v_appt.starts_at));
  return jsonb_build_object('id',v_appt.id,'code',v_appt.code,'starts_at',v_appt.starts_at,
    'barber_id',v_barber,'status',v_appt.status,'deposit',v_deposit);
end $$;

create or replace function public.staff_check_in_appointment(p_appointment_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_appt public.appointments; v_service public.services; v_entry public.queue_entries;
begin
  select * into v_appt from public.appointments where id=p_appointment_id for update;
  if v_appt.id is null then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  if not public.has_salon_role(v_appt.salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if v_appt.status<>'booked' then raise exception 'APPOINTMENT_NOT_BOOKED'; end if;
  perform pg_advisory_xact_lock(hashtextextended('salon-queue:'||v_appt.salon_id::text,0));
  if exists(select 1 from public.queue_entries where salon_id=v_appt.salon_id
            and customer_id=v_appt.customer_id and status in ('waiting','called','in_service'))
  then raise exception 'DUPLICATE_ACTIVE_BOOKING'; end if;
  select * into v_service from public.services where id=v_appt.service_id;
  insert into public.queue_entries(salon_id,customer_id,service_id,preferred_barber_id,
      ticket_code,ticket_token_hash,service_duration_minutes,created_by)
  values(v_appt.salon_id,v_appt.customer_id,v_appt.service_id,v_appt.barber_id,
    'A-'||lpad((select count(*)+1 from public.queue_entries where salon_id=v_appt.salon_id
                 and joined_at>=date_trunc('day',now()))::text,2,'0'),
    encode(digest(encode(gen_random_bytes(32),'hex'),'sha256'),'hex'),
    v_service.duration_minutes,auth.uid())
  returning * into v_entry;
  update public.appointments set status='checked_in',queue_entry_id=v_entry.id where id=v_appt.id;
  perform public.write_audit(v_appt.salon_id,'appointment.checkin','appointment',v_appt.id::text,
    jsonb_build_object('ticket_code',v_entry.ticket_code));
  return jsonb_build_object('id',v_entry.id,'ticket_code',v_entry.ticket_code,'status',v_entry.status,
    'preferred_barber_id',v_entry.preferred_barber_id);
end $$;

create or replace function public.staff_cancel_appointment(p_appointment_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_salon uuid;
begin
  select salon_id into v_salon from public.appointments where id=p_appointment_id;
  if v_salon is null then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  if not public.has_salon_role(v_salon,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  update public.appointments set status='cancelled' where id=p_appointment_id and status='booked';
  perform public.write_audit(v_salon,'appointment.cancel','appointment',p_appointment_id::text);
end $$;

create or replace function public.staff_day_calendar(p_salon_id uuid,p_date date)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_tz text;
begin
  if not public.has_salon_role(p_salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  select timezone into v_tz from public.salons where id=p_salon_id;
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'code',a.code,
      'name',c.name,'service_id',a.service_id,'barber_id',a.barber_id,'status',a.status,
      'time',to_char(a.starts_at at time zone v_tz,'HH24:MI')) order by a.starts_at)
    from public.appointments a join public.customers c on c.id=a.customer_id
    where a.salon_id=p_salon_id and a.status<>'cancelled'
      and (a.starts_at at time zone v_tz)::date=p_date),'[]'::jsonb);
end $$;

create or replace function public.salon_customers(p_salon_id uuid,p_query text default '')
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not public.has_salon_role(p_salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(row_to_json(x) order by x.last_visit desc nulls last) from (
    select c.id,c.name,c.phone_e164 as phone,c.notes,
      count(q.id) filter (where q.status='completed') as visits,
      count(q.id) filter (where q.status='no_show') as no_shows,
      max(q.finished_at) filter (where q.status='completed') as last_visit,
      coalesce((select stamps from public.loyalty_accounts l
        where l.salon_id=c.salon_id and l.customer_id=c.id),0) as stamps
    from public.customers c left join public.queue_entries q on q.customer_id=c.id
    where c.salon_id=p_salon_id
      and (coalesce(p_query,'')='' or c.name ilike '%'||p_query||'%'
           or coalesce(c.phone_e164,'') like '%'||replace(p_query,' ','')||'%')
    group by c.id) x),'[]'::jsonb);
end $$;

create or replace function public.update_customer_note(p_customer_id uuid,p_notes text)
returns void language plpgsql security definer set search_path=public as $$
declare v_salon uuid;
begin
  select salon_id into v_salon from public.customers where id=p_customer_id;
  if v_salon is null then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  if not public.has_salon_role(v_salon,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  update public.customers set notes=left(coalesce(p_notes,''),500) where id=p_customer_id;
  perform public.write_audit(v_salon,'crm.note','customer',p_customer_id::text);
end $$;

create or replace function public.create_gift_card(
  p_salon_id uuid,p_amount_ore int,p_buyer text default '',p_recipient text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_code text; v_card public.gift_cards;
begin
  if not public.has_salon_role(p_salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if p_amount_ore<5000 or p_amount_ore>1000000 then raise exception 'AMOUNT_INVALID'; end if;
  v_code:='GC-'||upper(substr(encode(gen_random_bytes(4),'hex'),1,6))||'-'||(p_amount_ore/100)::text;
  insert into public.gift_cards(salon_id,code_hash,amount_ore,balance_ore,buyer,recipient)
  values(p_salon_id,encode(digest(v_code,'sha256'),'hex'),p_amount_ore,p_amount_ore,
    left(coalesce(p_buyer,''),60),left(coalesce(p_recipient,''),60))
  returning * into v_card;
  perform public.write_audit(p_salon_id,'giftcard.create','gift_card',v_card.id::text,
    jsonb_build_object('amount_ore',p_amount_ore));
  return jsonb_build_object('id',v_card.id,'code',v_code,'balance_ore',v_card.balance_ore);
end $$;

create or replace function public.redeem_gift_card(p_code text,p_amount_ore int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_card public.gift_cards;
begin
  select * into v_card from public.gift_cards
   where code_hash=encode(digest(upper(trim(p_code)),'sha256'),'hex') for update;
  if v_card.id is null then raise exception 'GIFTCARD_NOT_FOUND'; end if;
  if not public.has_salon_role(v_card.salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if p_amount_ore<=0 or p_amount_ore>v_card.balance_ore then raise exception 'AMOUNT_INVALID'; end if;
  update public.gift_cards set balance_ore=balance_ore-p_amount_ore,
    status=case when balance_ore-p_amount_ore=0 then 'redeemed' else status end
   where id=v_card.id returning * into v_card;
  perform public.write_audit(v_card.salon_id,'giftcard.redeem','gift_card',v_card.id::text,
    jsonb_build_object('amount_ore',p_amount_ore));
  return jsonb_build_object('balance_ore',v_card.balance_ore,'status',v_card.status);
end $$;

create or replace function public.submit_review(p_token text,p_rating int,p_comment text default '')
returns void language plpgsql security definer set search_path=public as $$
declare v_req public.review_requests;
begin
  if p_rating<1 or p_rating>5 then raise exception 'RATING_INVALID'; end if;
  select * into v_req from public.review_requests
   where token_hash=encode(digest(p_token,'sha256'),'hex') for update;
  if v_req.id is null then raise exception 'REVIEW_NOT_FOUND'; end if;
  if v_req.status='submitted' then raise exception 'REVIEW_ALREADY_SUBMITTED'; end if;
  update public.review_requests set status='submitted',rating=p_rating,
    comment=left(coalesce(p_comment,''),500),submitted_at=now() where id=v_req.id;
end $$;

create or replace function public.set_barber_shift(
  p_barber_id uuid,p_weekday text,p_start time,p_end time)
returns void language plpgsql security definer set search_path=public as $$
declare v_salon uuid; v_dow int;
begin
  select salon_id into v_salon from public.barbers where id=p_barber_id;
  if v_salon is null then raise exception 'BARBER_NOT_FOUND'; end if;
  if not public.has_salon_role(v_salon,array['salon_owner']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  v_dow:=case p_weekday when 'sun' then 0 when 'mon' then 1 when 'tue' then 2
    when 'wed' then 3 when 'thu' then 4 when 'fri' then 5 when 'sat' then 6 end;
  if v_dow is null then raise exception 'DAY_INVALID'; end if;
  if p_start is not null and (p_end is null or p_end<=p_start) then raise exception 'SHIFT_INVALID'; end if;
  insert into public.barber_shifts(salon_id,barber_id,weekday,start_time,end_time,is_off)
  values(v_salon,p_barber_id,v_dow,p_start,p_end,p_start is null)
  on conflict(barber_id,weekday) do update set start_time=excluded.start_time,
    end_time=excluded.end_time,is_off=excluded.is_off;
  perform public.write_audit(v_salon,'barber.shift','barber',p_barber_id::text,
    jsonb_build_object('weekday',p_weekday));
end $$;

-- TV display: codes/services/barbers only. Never names or phone numbers.
create or replace function public.get_tv_display(p_slug text)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('salon',s.name,
    'now_serving',coalesce((select jsonb_agg(jsonb_build_object('code',q.ticket_code,
        'service',sv.name_nb,'barber',b.display_name,'status',q.status) order by q.joined_at)
      from public.queue_entries q join public.services sv on sv.id=q.service_id
      left join public.barbers b on b.id=coalesce(q.assigned_barber_id,q.preferred_barber_id)
      where q.salon_id=s.id and q.status in ('called','in_service')),'[]'::jsonb),
    'next',coalesce((select jsonb_agg(jsonb_build_object('code',q.ticket_code,
        'service',sv.name_nb,'barber',b.display_name) order by q.joined_at)
      from public.queue_entries q join public.services sv on sv.id=q.service_id
      left join public.barbers b on b.id=q.preferred_barber_id
      where q.salon_id=s.id and q.status='waiting'),'[]'::jsonb),
    'queue_count',(select count(*) from public.queue_entries q
      where q.salon_id=s.id and q.status='waiting'))
  from public.salons s where s.slug=lower(p_slug) and s.is_published
$$;

-- Finish: same as migration 1 plus an equal-ask review request for EVERY
-- completed customer (no rating gating) and the loyalty stamp.
create or replace function public.staff_finish_chair(p_barber_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_barber public.barbers; v_entry public.queue_entries;
begin
  select * into v_barber from public.barbers where id=p_barber_id for update;
  if v_barber.id is null then raise exception 'NOT_FOUND'; end if;
  if not public.has_salon_role(v_barber.salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if v_barber.current_entry_id is not null then
    select * into v_entry from public.queue_entries where id=v_barber.current_entry_id for update;
    update public.queue_entries set status='completed',finished_at=now()
     where id=v_entry.id and status='in_service';
    if found then
      insert into public.review_requests(salon_id,customer_id,queue_entry_id,token_hash)
      values(v_entry.salon_id,v_entry.customer_id,v_entry.id,
        encode(digest(encode(gen_random_bytes(32),'hex'),'sha256'),'hex'))
      on conflict(queue_entry_id) do nothing;
      if exists(select 1 from public.loyalty_accounts
                where salon_id=v_entry.salon_id and customer_id=v_entry.customer_id) then
        insert into public.loyalty_events(salon_id,customer_id,queue_entry_id,delta,reason)
        values(v_entry.salon_id,v_entry.customer_id,v_entry.id,1,'completed_visit')
        on conflict(queue_entry_id) do nothing;
        if found then update public.loyalty_accounts set stamps=stamps+1
          where salon_id=v_entry.salon_id and customer_id=v_entry.customer_id; end if;
      end if;
    end if;
  end if;
  update public.barbers set status='free',current_entry_id=null,busy_until=null where id=p_barber_id;
  perform public.write_audit(v_barber.salon_id,'queue.finish','barber',p_barber_id::text,
    jsonb_build_object('entry_id',v_barber.current_entry_id));
end $$;

-- Call next: customers waiting specifically for THIS barber go first, then
-- first-available. Another barber's named customer is never taken.
create or replace function public.staff_call_next(p_barber_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare v_barber public.barbers; v_entry public.queue_entries; v_customer_name text;
begin
  select * into v_barber from public.barbers where id=p_barber_id for update;
  if auth.uid() is null or v_barber.id is null
     or not public.has_salon_role(v_barber.salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if not public.salon_subscription_active(v_barber.salon_id) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  if not v_barber.is_active then raise exception 'BARBER_NOT_FOUND'; end if;
  if v_barber.status<>'free' or v_barber.current_entry_id is not null then raise exception 'BARBER_NOT_FREE'; end if;
  if exists(select 1 from public.queue_entries
             where assigned_barber_id=p_barber_id and status='called')
  then raise exception 'ENTRY_ALREADY_CALLED'; end if;
  select q.* into v_entry from public.queue_entries q
   where q.salon_id=v_barber.salon_id and q.status='waiting'
     and (q.preferred_barber_id is null or q.preferred_barber_id=p_barber_id)
   order by case when q.preferred_barber_id=p_barber_id then 0 else 1 end, q.joined_at, q.id
   for update skip locked limit 1;
  if v_entry.id is null then raise exception 'NO_ELIGIBLE_CUSTOMER'; end if;
  update public.queue_entries set status='called',assigned_barber_id=p_barber_id,called_at=now()
   where id=v_entry.id and status='waiting' returning * into v_entry;
  if v_entry.id is null then raise exception 'NO_ELIGIBLE_CUSTOMER'; end if;
  select name into v_customer_name from public.customers where id=v_entry.customer_id;
  perform public.write_audit(v_barber.salon_id,'queue.call_next','queue_entry',v_entry.id::text,
    jsonb_build_object('barber_id',p_barber_id,'ticket_code',v_entry.ticket_code,
      'preferred_barber_id',v_entry.preferred_barber_id));
  return jsonb_build_object('id',v_entry.id,'ticket_code',v_entry.ticket_code,'status',v_entry.status,
    'customer_name',v_customer_name,'service_id',v_entry.service_id,
    'preferred_barber_id',v_entry.preferred_barber_id,'assigned_barber_id',p_barber_id,
    'called_at',v_entry.called_at);
end $$;

revoke all on function public.get_available_slots(text,date,uuid,uuid),
  public.book_appointment(text,uuid,uuid,text,text,date,time,boolean,boolean,text,text),
  public.submit_review(text,int,text),public.get_tv_display(text) from public;
grant execute on function public.get_available_slots(text,date,uuid,uuid),
  public.book_appointment(text,uuid,uuid,text,text,date,time,boolean,boolean,text,text),
  public.submit_review(text,int,text),public.get_tv_display(text) to anon,authenticated;
revoke all on function public.staff_check_in_appointment(uuid),
  public.staff_cancel_appointment(uuid),public.staff_day_calendar(uuid,date),
  public.salon_customers(uuid,text),public.update_customer_note(uuid,text),
  public.create_gift_card(uuid,int,text,text),public.redeem_gift_card(text,int),
  public.set_barber_shift(uuid,text,time,time) from public,anon;
grant execute on function public.staff_check_in_appointment(uuid),
  public.staff_cancel_appointment(uuid),public.staff_day_calendar(uuid,date),
  public.salon_customers(uuid,text),public.update_customer_note(uuid,text),
  public.create_gift_card(uuid,int,text,text),public.redeem_gift_card(text,int),
  public.set_barber_shift(uuid,text,time,time) to authenticated;
