-- Salon Kiosk production schema (Supabase/Postgres)
-- Apply to a new EU-region project. Review before production use.
create extension if not exists pgcrypto;

create type public.member_role as enum ('salon_owner','staff');
create type public.subscription_status as enum ('trialing','active','past_due','suspended','cancelled');
create type public.barber_status as enum ('free','busy','break','absent');
create type public.queue_status as enum ('waiting','called','in_service','completed','cancelled','no_show');
create type public.consent_type as enum ('queue_terms','loyalty_marketing');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  locale text not null default 'nb' check (locale in ('nb','en','ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.company_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.salons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 50),
  name text not null check (char_length(trim(name)) between 1 and 120),
  city text not null default '',
  timezone text not null default 'Europe/Oslo',
  branding jsonb not null default '{}'::jsonb,
  opening_hours jsonb not null default '{}'::jsonb,
  loyalty_after int not null default 3 check (loyalty_after between 1 and 20),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.salon_members (
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (salon_id,user_id)
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null unique references public.salons(id) on delete cascade,
  plan text not null default 'start',
  status public.subscription_status not null default 'trialing',
  current_period_end timestamptz,
  external_customer_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name_nb text not null, name_en text not null default '', name_ar text not null default '',
  duration_minutes int not null check (duration_minutes between 5 and 240),
  price_ore int not null default 0 check (price_ore >= 0),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  status public.barber_status not null default 'free',
  current_entry_id uuid,
  busy_until timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'), -- null only for staff-added walk-ins
  locale text not null default 'nb' check (locale in ('nb','en','ar')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (salon_id,phone_e164)
);
create table public.queue_entries (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  preferred_barber_id uuid references public.barbers(id) on delete set null,
  assigned_barber_id uuid references public.barbers(id) on delete set null,
  ticket_code text not null,
  ticket_token_hash text not null unique,
  status public.queue_status not null default 'waiting',
  service_duration_minutes int not null check (service_duration_minutes between 5 and 240),
  joined_at timestamptz not null default now(),
  called_at timestamptz, started_at timestamptz, finished_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.barbers add constraint barbers_current_entry_fk
  foreign key (current_entry_id) references public.queue_entries(id) on delete set null;
create unique index queue_one_active_per_customer on public.queue_entries(salon_id,customer_id)
  where status in ('waiting','called','in_service');
create unique index queue_one_called_per_barber on public.queue_entries(assigned_barber_id) where status='called' and assigned_barber_id is not null;
create index queue_salon_status_joined_idx on public.queue_entries(salon_id,status,joined_at);
create index members_user_idx on public.salon_members(user_id) where is_active;
create index services_salon_idx on public.services(salon_id,sort_order) where is_active;
create index barbers_salon_idx on public.barbers(salon_id,sort_order) where is_active;

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  type public.consent_type not null,
  granted boolean not null,
  locale text not null check (locale in ('nb','en','ar')),
  policy_version text not null,
  source text not null default 'qr_checkin',
  created_at timestamptz not null default now(), withdrawn_at timestamptz
);
create table public.loyalty_accounts (
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  stamps int not null default 0 check (stamps >= 0),
  rewards_redeemed int not null default 0 check (rewards_redeemed >= 0),
  updated_at timestamptz not null default now(),
  primary key (salon_id,customer_id)
);
create table public.loyalty_events (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  queue_entry_id uuid unique references public.queue_entries(id) on delete set null,
  delta int not null check (delta <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);
create table public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  salon_id uuid references public.salons(id) on delete cascade,
  platform text not null check (platform in ('ios','android','web')),
  token text not null unique,
  created_at timestamptz not null default now(), last_seen_at timestamptz not null default now()
);
create table public.audit_log (
  id bigint generated always as identity primary key,
  salon_id uuid references public.salons(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','salons','subscriptions','services','barbers','customers','queue_entries','loyalty_accounts'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()',t,t);
  end loop;
end $$;

create or replace function public.is_company_admin() returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.company_admins where user_id=auth.uid())
$$;
create or replace function public.has_salon_role(p_salon uuid,p_roles public.member_role[]) returns boolean
language sql stable security definer set search_path=public as $$
  select public.is_company_admin() or exists(
    select 1 from public.salon_members
    where salon_id=p_salon and user_id=auth.uid() and is_active and role=any(p_roles))
$$;
create or replace function public.salon_subscription_active(p_salon uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.subscriptions where salon_id=p_salon
    and status in ('trialing','active')
    and (current_period_end is null or current_period_end > now()))
$$;

create or replace function public.write_audit(p_salon uuid,p_action text,p_entity_type text,p_entity_id text,p_metadata jsonb default '{}'::jsonb)
returns void language sql security definer set search_path=public as $$
  insert into public.audit_log(salon_id,actor_user_id,action,entity_type,entity_id,metadata)
  values(p_salon,auth.uid(),p_action,p_entity_type,p_entity_id,coalesce(p_metadata,'{}'::jsonb))
$$;
revoke all on function public.write_audit(uuid,text,text,text,jsonb) from public,anon,authenticated;

alter table public.profiles enable row level security;
alter table public.company_admins enable row level security;
alter table public.salons enable row level security;
alter table public.salon_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.customers enable row level security;
alter table public.queue_entries enable row level security;
alter table public.consents enable row level security;
alter table public.loyalty_accounts enable row level security;
alter table public.loyalty_events enable row level security;
alter table public.device_tokens enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_self on public.profiles for all to authenticated
  using (id=auth.uid() or public.is_company_admin()) with check (id=auth.uid() or public.is_company_admin());
create policy company_admins_admin_only on public.company_admins for all to authenticated
  using (public.is_company_admin()) with check (public.is_company_admin());
create policy salons_member_read on public.salons for select to authenticated
  using (public.has_salon_role(id,array['salon_owner','staff']::public.member_role[]));
create policy salons_admin_write on public.salons for insert to authenticated with check (public.is_company_admin());
create policy salons_owner_update on public.salons for update to authenticated
  using (public.has_salon_role(id,array['salon_owner']::public.member_role[]))
  with check (public.has_salon_role(id,array['salon_owner']::public.member_role[]));
create policy salons_admin_delete on public.salons for delete to authenticated using (public.is_company_admin());
create policy members_read on public.salon_members for select to authenticated
  using (user_id=auth.uid() or public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy members_owner_write on public.salon_members for all to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]))
  with check (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy subscriptions_read on public.subscriptions for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy subscriptions_admin_write on public.subscriptions for all to authenticated
  using (public.is_company_admin()) with check (public.is_company_admin());

-- Operational tables: members read; owners configure; staff queue transitions should use RPCs below.
create policy services_read on public.services for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy services_owner_write on public.services for all to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]))
  with check (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy barbers_read on public.barbers for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy barbers_owner_write on public.barbers for all to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]))
  with check (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy customers_member_read on public.customers for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy queue_member_read on public.queue_entries for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy consents_owner_read on public.consents for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy loyalty_member_read on public.loyalty_accounts for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner','staff']::public.member_role[]));
create policy loyalty_events_owner_read on public.loyalty_events for select to authenticated
  using (public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
create policy devices_self on public.device_tokens for all to authenticated
  using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy audit_admin_owner_read on public.audit_log for select to authenticated
  using (public.is_company_admin() or (salon_id is not null and public.has_salon_role(salon_id,array['salon_owner']::public.member_role[])));
-- No direct anon policies: customers use RPCs. No direct staff queue writes: use transition RPCs.

create or replace function public.get_public_salon(p_slug text) returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object('slug',s.slug,'name',s.name,'city',s.city,'timezone',s.timezone,
    'branding',s.branding,'opening_hours',s.opening_hours,'loyalty_after',s.loyalty_after,
    'subscription_active',public.salon_subscription_active(s.id),
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name_nb',x.name_nb,'name_en',x.name_en,'name_ar',x.name_ar,'duration_minutes',x.duration_minutes,'price_ore',x.price_ore) order by x.sort_order) from public.services x where x.salon_id=s.id and x.is_active),'[]'::jsonb),
    'barbers',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'display_name',b.display_name,'status',b.status,'busy_until',b.busy_until) order by b.sort_order) from public.barbers b where b.salon_id=s.id and b.is_active),'[]'::jsonb),
    'waiting_count',(select count(*) from public.queue_entries q where q.salon_id=s.id and q.status='waiting'))
  from public.salons s where s.slug=lower(p_slug) and s.is_published
$$;

create or replace function public.join_queue(
  p_slug text,p_service_id uuid,p_barber_id uuid,p_name text,p_phone text,
  p_terms_accepted boolean,p_loyalty_opt_in boolean,p_locale text default 'nb',p_policy_version text default 'draft-1'
) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_salon public.salons; v_service public.services; v_customer public.customers;
  v_token text; v_entry public.queue_entries; v_position int;
begin
  if not coalesce(p_terms_accepted,false) then raise exception 'TERMS_REQUIRED'; end if;
  select * into v_salon from public.salons where slug=lower(p_slug) and is_published;
  if not found then raise exception 'SALON_NOT_FOUND'; end if;
  if not public.salon_subscription_active(v_salon.id) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  perform pg_advisory_xact_lock(hashtextextended('salon-queue:'||v_salon.id::text,0));
  select * into v_service from public.services where id=p_service_id and salon_id=v_salon.id and is_active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  if p_barber_id is not null and not exists(select 1 from public.barbers where id=p_barber_id and salon_id=v_salon.id and is_active) then
    raise exception 'BARBER_NOT_FOUND'; end if;
  insert into public.customers(salon_id,name,phone_e164,locale) values(v_salon.id,trim(p_name),p_phone,p_locale)
  on conflict(salon_id,phone_e164) do update set name=excluded.name,locale=excluded.locale returning * into v_customer;
  if exists(select 1 from public.queue_entries where salon_id=v_salon.id and customer_id=v_customer.id and status in ('waiting','called','in_service')) then
    raise exception 'DUPLICATE_ACTIVE_BOOKING'; end if;
  insert into public.consents(salon_id,customer_id,type,granted,locale,policy_version)
    values(v_salon.id,v_customer.id,'queue_terms',true,p_locale,p_policy_version);
  if coalesce(p_loyalty_opt_in,false) then
    insert into public.consents(salon_id,customer_id,type,granted,locale,policy_version)
      values(v_salon.id,v_customer.id,'loyalty_marketing',true,p_locale,p_policy_version);
    insert into public.loyalty_accounts(salon_id,customer_id) values(v_salon.id,v_customer.id) on conflict do nothing;
  end if;
  v_token := encode(gen_random_bytes(32),'hex');
  insert into public.queue_entries(salon_id,customer_id,service_id,preferred_barber_id,ticket_code,ticket_token_hash,service_duration_minutes)
  values(v_salon.id,v_customer.id,v_service.id,p_barber_id,
    'A-'||lpad((select count(*)+1 from public.queue_entries where salon_id=v_salon.id and joined_at>=date_trunc('day',now()))::text,2,'0'),
    encode(digest(v_token,'sha256'),'hex'),v_service.duration_minutes) returning * into v_entry;
  select count(*) into v_position from public.queue_entries
   where salon_id=v_salon.id and status='waiting' and joined_at<=v_entry.joined_at;
  return jsonb_build_object('ticket_code',v_entry.ticket_code,'ticket_token',v_token,'position',v_position,'status',v_entry.status);
end $$;

create or replace function public.get_queue_ticket(p_ticket_token text) returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object('ticket_code',q.ticket_code,'status',q.status,'joined_at',q.joined_at,
    'position',case when q.status='waiting' then (select count(*) from public.queue_entries x where x.salon_id=q.salon_id and x.status='waiting' and x.joined_at<=q.joined_at) else null end)
  from public.queue_entries q where q.ticket_token_hash=encode(digest(p_ticket_token,'sha256'),'hex')
$$;
create or replace function public.cancel_queue(p_ticket_token text) returns boolean
language plpgsql security definer set search_path=public as $$
begin
  update public.queue_entries set status='cancelled',finished_at=now()
   where ticket_token_hash=encode(digest(p_ticket_token,'sha256'),'hex') and status='waiting';
  return found;
end $$;

create or replace function public.staff_set_barber_status(p_barber_id uuid,p_status public.barber_status) returns void
language plpgsql security definer set search_path=public as $$
declare v_salon uuid;
begin
  select salon_id into v_salon from public.barbers where id=p_barber_id;
  if v_salon is null or not public.has_salon_role(v_salon,array['salon_owner','staff']::public.member_role[]) then raise exception 'FORBIDDEN'; end if;
  if not public.salon_subscription_active(v_salon) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  update public.barbers set status=p_status,
    busy_until=case when p_status='busy' then busy_until else null end,
    current_entry_id=case when p_status='busy' then current_entry_id else null end
  where id=p_barber_id;
  perform public.write_audit(v_salon,'barber.status','barber',p_barber_id::text,jsonb_build_object('status',p_status));
end $$;

create or replace function public.staff_start_entry(p_entry_id uuid,p_barber_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_entry public.queue_entries; v_barber public.barbers;
begin
  select * into v_entry from public.queue_entries where id=p_entry_id for update;
  select * into v_barber from public.barbers where id=p_barber_id for update;
  if v_entry.id is null or v_barber.id is null or v_entry.salon_id<>v_barber.salon_id then raise exception 'NOT_FOUND'; end if;
  if not public.has_salon_role(v_entry.salon_id,array['salon_owner','staff']::public.member_role[]) then raise exception 'FORBIDDEN'; end if;
  if not public.salon_subscription_active(v_entry.salon_id) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  if v_entry.status not in ('waiting','called') then raise exception 'ENTRY_NOT_WAITING'; end if;
  if v_entry.preferred_barber_id is not null and v_entry.preferred_barber_id<>p_barber_id then raise exception 'WRONG_BARBER'; end if;
  if v_entry.assigned_barber_id is not null and v_entry.assigned_barber_id<>p_barber_id then raise exception 'WRONG_BARBER'; end if;
  if v_barber.status<>'free' then raise exception 'BARBER_NOT_FREE'; end if;
  update public.queue_entries set status='in_service',assigned_barber_id=p_barber_id,started_at=now() where id=p_entry_id;
  update public.barbers set status='busy',current_entry_id=p_entry_id,
    busy_until=now()+make_interval(mins=>v_entry.service_duration_minutes) where id=p_barber_id;
  perform public.write_audit(v_entry.salon_id,'queue.start','queue_entry',p_entry_id::text,jsonb_build_object('barber_id',p_barber_id,'ticket_code',v_entry.ticket_code));
end $$;

create or replace function public.staff_finish_chair(p_barber_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_barber public.barbers; v_entry public.queue_entries;
begin
  select * into v_barber from public.barbers where id=p_barber_id for update;
  if v_barber.id is null then raise exception 'NOT_FOUND'; end if;
  if not public.has_salon_role(v_barber.salon_id,array['salon_owner','staff']::public.member_role[]) then raise exception 'FORBIDDEN'; end if;
  if v_barber.current_entry_id is not null then
    select * into v_entry from public.queue_entries where id=v_barber.current_entry_id for update;
    update public.queue_entries set status='completed',finished_at=now() where id=v_entry.id and status='in_service';
    if exists(select 1 from public.loyalty_accounts where salon_id=v_entry.salon_id and customer_id=v_entry.customer_id) then
      insert into public.loyalty_events(salon_id,customer_id,queue_entry_id,delta,reason)
      values(v_entry.salon_id,v_entry.customer_id,v_entry.id,1,'completed_visit') on conflict(queue_entry_id) do nothing;
      if found then update public.loyalty_accounts set stamps=stamps+1 where salon_id=v_entry.salon_id and customer_id=v_entry.customer_id; end if;
    end if;
  end if;
  update public.barbers set status='free',current_entry_id=null,busy_until=null where id=p_barber_id;
  perform public.write_audit(v_barber.salon_id,'queue.finish','barber',p_barber_id::text,
    jsonb_build_object('entry_id',v_barber.current_entry_id));
end $$;

create or replace function public.staff_mark_no_show(p_entry_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_salon uuid;
begin
  select salon_id into v_salon from public.queue_entries where id=p_entry_id;
  if v_salon is null or not public.has_salon_role(v_salon,array['salon_owner','staff']::public.member_role[]) then raise exception 'FORBIDDEN'; end if;
  update public.queue_entries set status='no_show',finished_at=now() where id=p_entry_id and status in ('waiting','called');
  if not found then raise exception 'ENTRY_NOT_WAITING'; end if;
  perform public.write_audit(v_salon,'queue.no_show','queue_entry',p_entry_id::text);
end $$;

create or replace function public.staff_add_walk_in(
  p_salon_id uuid,p_service_id uuid,p_barber_id uuid default null,
  p_name text default 'Walk-in',p_phone text default null,p_locale text default 'nb'
) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_service public.services; v_customer public.customers; v_entry public.queue_entries;
  v_name text:=trim(coalesce(p_name,'')); v_phone text:=nullif(trim(coalesce(p_phone,'')),'');
  v_locale text:=coalesce(nullif(p_locale,''),'nb'); v_position int;
begin
  if auth.uid() is null or p_salon_id is null
     or not public.has_salon_role(p_salon_id,array['salon_owner','staff']::public.member_role[])
  then raise exception 'FORBIDDEN'; end if;
  if not exists(select 1 from public.salons where id=p_salon_id) then raise exception 'SALON_NOT_FOUND'; end if;
  if not public.salon_subscription_active(p_salon_id) then raise exception 'SUBSCRIPTION_INACTIVE'; end if;
  if char_length(v_name) not between 1 and 60 then raise exception 'NAME_REQUIRED'; end if;
  if v_locale not in ('nb','en','ar') then raise exception 'LOCALE_INVALID'; end if;
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'PHONE_INVALID'; end if;
  -- Serialize ticket issuance per salon so concurrent joins/walk-ins cannot reuse a code.
  perform pg_advisory_xact_lock(hashtextextended('salon-queue:'||p_salon_id::text,0));
  select * into v_service from public.services
   where id=p_service_id and salon_id=p_salon_id and is_active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  if p_barber_id is not null and not exists(
    select 1 from public.barbers where id=p_barber_id and salon_id=p_salon_id and is_active)
  then raise exception 'BARBER_NOT_FOUND'; end if;
  if v_phone is not null then
    insert into public.customers(salon_id,name,phone_e164,locale) values(p_salon_id,v_name,v_phone,v_locale)
    on conflict(salon_id,phone_e164) do update set name=excluded.name,locale=excluded.locale
    returning * into v_customer;
  else
    insert into public.customers(salon_id,name,phone_e164,locale) values(p_salon_id,v_name,null,v_locale)
    returning * into v_customer;
  end if;
  if exists(select 1 from public.queue_entries where salon_id=p_salon_id and customer_id=v_customer.id
            and status in ('waiting','called','in_service'))
  then raise exception 'DUPLICATE_ACTIVE_BOOKING'; end if;
  -- No consent rows: a staff-added walk-in grants neither queue-terms nor marketing consent.
  insert into public.queue_entries(salon_id,customer_id,service_id,preferred_barber_id,ticket_code,
      ticket_token_hash,service_duration_minutes,created_by)
  values(p_salon_id,v_customer.id,v_service.id,p_barber_id,
    'A-'||lpad((select count(*)+1 from public.queue_entries
                  where salon_id=p_salon_id and joined_at>=date_trunc('day',now()))::text,2,'0'),
    encode(digest(encode(gen_random_bytes(32),'hex'),'sha256'),'hex'),
    v_service.duration_minutes,auth.uid())
  returning * into v_entry;
  perform public.write_audit(p_salon_id,'queue.walk_in','queue_entry',v_entry.id::text,
    jsonb_build_object('ticket_code',v_entry.ticket_code,'service_id',p_service_id,
      'preferred_barber_id',p_barber_id,'has_phone',v_phone is not null));
  select count(*) into v_position from public.queue_entries
   where salon_id=p_salon_id and status='waiting' and joined_at<=v_entry.joined_at;
  return jsonb_build_object('id',v_entry.id,'ticket_code',v_entry.ticket_code,'status',v_entry.status,
    'position',v_position,'preferred_barber_id',v_entry.preferred_barber_id,'joined_at',v_entry.joined_at);
end $$;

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
  -- Earliest eligible only: named-barber customers are never taken by another barber.
  select q.* into v_entry from public.queue_entries q
   where q.salon_id=v_barber.salon_id and q.status='waiting'
     and (q.preferred_barber_id is null or q.preferred_barber_id=p_barber_id)
   order by q.joined_at,q.id
   for update skip locked limit 1;
  if v_entry.id is null then raise exception 'NO_ELIGIBLE_CUSTOMER'; end if;
  update public.queue_entries
     set status='called',assigned_barber_id=p_barber_id,called_at=now()
   where id=v_entry.id and status='waiting'
  returning * into v_entry;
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


revoke all on all tables in schema public from anon;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant usage,select on all sequences in schema public to authenticated;
revoke all on function public.get_public_salon(text),public.join_queue(text,uuid,uuid,text,text,boolean,boolean,text,text),public.get_queue_ticket(text),public.cancel_queue(text) from public;
grant execute on function public.get_public_salon(text),public.join_queue(text,uuid,uuid,text,text,boolean,boolean,text,text),public.get_queue_ticket(text),public.cancel_queue(text) to anon,authenticated;
revoke all on function public.staff_set_barber_status(uuid,public.barber_status),public.staff_start_entry(uuid,uuid),
  public.staff_finish_chair(uuid),public.staff_mark_no_show(uuid),
  public.staff_add_walk_in(uuid,uuid,uuid,text,text,text),public.staff_call_next(uuid) from public,anon;
grant execute on function public.staff_set_barber_status(uuid,public.barber_status),public.staff_start_entry(uuid,uuid),
  public.staff_finish_chair(uuid),public.staff_mark_no_show(uuid),
  public.staff_add_walk_in(uuid,uuid,uuid,text,text,text),public.staff_call_next(uuid) to authenticated;

-- Realtime (ignore if already added in a managed project setup)
alter publication supabase_realtime add table public.queue_entries;
alter publication supabase_realtime add table public.barbers;

-- Storage bucket for salon branding. Public read; owner/company write by path prefix {salon_id}/.
insert into storage.buckets(id,name,public) values('salon-branding','salon-branding',true) on conflict(id) do nothing;
create policy branding_public_read on storage.objects for select to anon,authenticated using (bucket_id='salon-branding');
create policy branding_owner_write on storage.objects for all to authenticated
  using (bucket_id='salon-branding' and public.has_salon_role((storage.foldername(name))[1]::uuid,array['salon_owner']::public.member_role[]))
  with check (bucket_id='salon-branding' and public.has_salon_role((storage.foldername(name))[1]::uuid,array['salon_owner']::public.member_role[]));
