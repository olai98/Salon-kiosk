# API contract

Base: Supabase Auth + PostgREST/RPC/Realtime. All authenticated calls send the user JWT. RLS decides access; clients must not send a trusted role.

## Public customer RPCs (anon, security-definer, rate-limited at edge)
- `get_public_salon(p_slug text)` -> salon display config, services, barbers/status summary, opening state. No phone/consent/internal fields.
- `join_queue(p_slug, p_service_id, p_barber_id|null, p_name, p_phone, p_terms_accepted, p_loyalty_opt_in, p_locale)` -> `{ticket_code, ticket_token, position, wait_min, wait_max}`. Rejects closed salon, inactive subscription, duplicate active phone, missing terms. Loyalty opt-in optional.
- `get_queue_ticket(p_ticket_token)` -> own ticket status/position/wait only.
- `cancel_queue(p_ticket_token)` -> cancels own waiting ticket.

## Staff app (authenticated salon member)
- Read: own salon, services, barbers, active queue, own stats.
- Mutations (RPC only for transitions): `staff_call_next(p_barber_id)` -> earliest eligible waiting entry
  (preferred barber null or this barber; never steals a named-barber customer), atomically `waiting->called`
  with `assigned_barber_id`; one called entry per barber. `staff_add_walk_in(p_salon_id,p_service_id,
  p_barber_id|null,p_name,p_phone|null,p_locale)` -> waiting entry; phone optional (null allowed, no consent
  rows created, marketing never implied), duplicate active phone rejected, ticket issuance serialized per salon.
  Also `staff_start_entry`, `staff_finish_chair`, `staff_mark_no_show`, `staff_set_barber_status`.
  All staff RPCs: authenticated salon_owner/staff (or company admin) only, active subscription required,
  revoked from anon/public, audit_log row per transition.
- Invariants: a customer waiting for a named barber cannot be taken by another barber; transitions are atomic; finish records duration/stats once; no-show/cancel are terminal.
- Realtime: subscribe to `queue_entries` and `barbers` filtered by `salon_id`.

## Admin app (company_admin; salon_owner subset)
- Company admin: create salon, invite owner/staff, edit branding/services/barbers/hours, set subscription plan/status, suspend/reactivate, view audit log, generate customer QR/link.
- Salon owner: edit own salon operational config and invite staff; cannot change company subscription fields or access other salons.
- Image uploads go to Storage bucket `salon-branding/{salon_id}/...`; only validated image types/sizes.

## Errors
Use stable codes: `SALON_NOT_FOUND`, `SALON_CLOSED`, `SUBSCRIPTION_INACTIVE`, `DUPLICATE_ACTIVE_BOOKING`, `TERMS_REQUIRED`, `ENTRY_NOT_WAITING`, `WRONG_BARBER`, `FORBIDDEN`, `NO_ELIGIBLE_CUSTOMER`, `ENTRY_ALREADY_CALLED`, `BARBER_NOT_FREE`, `BARBER_NOT_FOUND`, `SERVICE_NOT_FOUND`, `PHONE_INVALID`, `DUPLICATE_ACTIVE_BOOKING`. Localize in app (Norwegian/English/Arabic); never expose SQL errors to customers.

## Next level (migration 202612130002)
- `salon_is_open(opening_hours, timezone)` — hours `{"mon":["09:00","18:00"],"sun":null}`, `{}` = always open (legacy), close<=open = overnight. `join_queue` raises `SALON_CLOSED`.
- `invite_salon_member(salon_id,email,role,name)` — company_admin or salon_owner only; roles staff/salon_owner; one open invite per email; token returned once, hash stored, 7-day expiry. Email sending is the provider's job later.
- `salon_analytics(salon_id)` — company_admin/salon_owner: visits, waiting_now, no_shows/no_show_rate, cancelled, avg_wait_minutes, revenue_kr, loyalty_opt_ins, by_barber[].
- Client mirrors in core.js: `salonOpenState`, `computeAnalytics`, `MockAdapter.onboard/invite/revokeMember/ticket/analytics`, `pollTicket` (backoff, stops on terminal status), `ticketStatus` (position/ahead/wait).
