-- Next level: opening-hours enforcement, staff invites, analytics.
-- Mirrors packages/shared/src/core.js (salonOpenState / computeAnalytics / invite).

create table public.salon_invites (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  display_name text not null default '',
  role public.member_role not null check (role in ('salon_owner','staff')),
  token_hash text not null unique,
  status text not null default 'invited' check (status in ('invited','accepted','revoked','expired')),
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create unique index salon_invites_one_open on public.salon_invites(salon_id,lower(email))
  where status='invited';
alter table public.salon_invites enable row level security;
create policy invites_admin_read on public.salon_invites for select to authenticated
  using (public.is_company_admin() or public.has_salon_role(salon_id,array['salon_owner']::public.member_role[]));
revoke all on public.salon_invites from anon;

-- opening_hours: {"mon":["09:00","18:00"],...,"sun":null}; {} = always open (legacy).
-- close <= open means overnight (e.g. ["20:00","02:00"]).
create or replace function public.salon_is_open(p_hours jsonb,p_tz text,p_now timestamptz default now())
returns boolean language plpgsql stable set search_path=public as $$
declare v_local timestamp; v_day text; v_prev text; v_range jsonb; v_prev_range jsonb; v_mins int;
begin
  if p_hours is null or p_hours='{}'::jsonb then return true; end if;
  v_local := p_now at time zone coalesce(nullif(p_tz,''),'Europe/Oslo');
  v_day := lower(to_char(v_local,'dy'));
  v_prev := lower(to_char(v_local - interval '1 day','dy'));
  v_mins := extract(hour from v_local)*60 + extract(minute from v_local);
  v_range := p_hours -> v_day; v_prev_range := p_hours -> v_prev;
  if jsonb_typeof(v_range)='array' then
    if (v_range->>1)::time > (v_range->>0)::time then
      if v_mins >= extract(epoch from (v_range->>0)::time)/60
         and v_mins < extract(epoch from (v_range->>1)::time)/60 then return true; end if;
    elsif v_mins >= extract(epoch from (v_range->>0)::time)/60 then return true; end if;
  end if;
  if jsonb_typeof(v_prev_range)='array'
     and (v_prev_range->>1)::time <= (v_prev_range->>0)::time
     and v_mins < extract(epoch from (v_prev_range->>1)::time)/60 then return true; end if;
  return false;
end $$;

create or replace function public.invite_salon_member(
  p_salon_id uuid,p_email text,p_role public.member_role,p_name text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_token text; v_invite public.salon_invites;
begin
  if not (public.is_company_admin()
          or public.has_salon_role(p_salon_id,array['salon_owner']::public.member_role[])) then
    raise exception 'FORBIDDEN'; end if;
  if p_role not in ('salon_owner','staff') then raise exception 'ROLE_INVALID'; end if;
  if lower(trim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'EMAIL_INVALID'; end if;
  if exists(select 1 from public.salon_invites where salon_id=p_salon_id
            and lower(email)=lower(trim(p_email)) and status='invited') then
    raise exception 'MEMBER_EXISTS'; end if;
  v_token := encode(gen_random_bytes(32),'hex');
  insert into public.salon_invites(salon_id,email,display_name,role,token_hash,invited_by)
  values(p_salon_id,lower(trim(p_email)),trim(coalesce(p_name,'')),p_role,
         encode(digest(v_token,'sha256'),'hex'),auth.uid())
  returning * into v_invite;
  perform public.write_audit(p_salon_id,'member.invite','salon_invite',v_invite.id::text,
    jsonb_build_object('email',v_invite.email,'role',p_role));
  -- Token returned once to the inviter to share via the email provider; only its hash is stored.
  return jsonb_build_object('invite_id',v_invite.id,'email',v_invite.email,'role',p_role,
    'status','invited','expires_at',v_invite.expires_at,'invite_token',v_token);
end $$;

create or replace function public.salon_analytics(p_salon_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v jsonb;
begin
  if not (public.is_company_admin()
          or public.has_salon_role(p_salon_id,array['salon_owner']::public.member_role[])) then
    raise exception 'FORBIDDEN'; end if;
  select jsonb_build_object(
    'visits', count(*) filter (where status='completed'),
    'waiting_now', count(*) filter (where status in ('waiting','called')),
    'no_shows', count(*) filter (where status='no_show'),
    'no_show_rate', case when count(*) filter (where status in ('completed','no_show'))>0
      then round(100.0*count(*) filter (where status='no_show')
           /count(*) filter (where status in ('completed','no_show'))) else 0 end,
    'cancelled', count(*) filter (where status='cancelled'),
    'avg_wait_minutes', round(avg(extract(epoch from (started_at-joined_at))/60)
      filter (where status='completed' and started_at is not null)::numeric,1),
    'revenue_kr', coalesce(sum(s.price_ore) filter (where q.status='completed'),0)/100,
    'loyalty_opt_ins', (select count(*) from public.consents c
      where c.salon_id=p_salon_id and c.type='loyalty_marketing' and c.granted),
    'by_barber', coalesce((select jsonb_agg(jsonb_build_object(
        'barber_id',b.id,'name',b.display_name,
        'completed',count(q.id) filter (where q.status='completed'),
        'avg_minutes',round(avg(extract(epoch from (q.finished_at-q.started_at))/60)
          filter (where q.status='completed' and q.started_at is not null)::numeric,1),
        'waiting_for',count(q.id) filter (where q.status='waiting' and q.preferred_barber_id=b.id)))
      from public.barbers b left join public.queue_entries q
        on q.salon_id=p_salon_id and (q.assigned_barber_id=b.id or q.preferred_barber_id=b.id)
      where b.salon_id=p_salon_id group by b.id,b.display_name),'[]'::jsonb)
  ) into v
  from public.queue_entries q join public.services s on s.id=q.service_id
  where q.salon_id=p_salon_id;
  return coalesce(v,'{}'::jsonb);
end $$;

-- join_queue: same as migration 1 plus opening-hours enforcement.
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
  if not public.salon_is_open(v_salon.opening_hours,v_salon.timezone) then
    raise exception 'SALON_CLOSED'; end if;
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

revoke all on function public.salon_is_open(jsonb,text,timestamptz),
  public.invite_salon_member(uuid,text,public.member_role,text),
  public.salon_analytics(uuid) from public,anon;
grant execute on function public.invite_salon_member(uuid,text,public.member_role,text),
  public.salon_analytics(uuid) to authenticated;
