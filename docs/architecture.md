# Architecture decision

## Decision
Use **Supabase in an EU region** (choose the EU region closest to Norway available at project creation; verify the exact region in the dashboard before creating it): Postgres + Auth + Row Level Security + Realtime + Storage + Edge Functions where server-side secrets are needed.

Why: one managed backend covers accounts, per-salon authorization, live queue updates, image storage and SQL migrations. It avoids building/operating a custom auth and realtime server before the first paying salon.

## Apps
- `apps/admin`: Capacitor iOS app, company-only. Bundle ID `no.agdertk.salonkiosk.admin`.
- `apps/staff`: Capacitor iOS app, subscribed salons. Bundle ID `no.agdertk.salonkiosk.staff`.
- Customer check-in stays web/QR on the permanent domain, e.g. `https://DOMAIN/s/{salon-slug}`.
- Shared TypeScript domain/API code lives in `packages/shared`; each app bundles its own UI locally. Do not ship a shell that merely loads a remote website.

## Roles
- `company_admin`: Olai/company team; all salons, provisioning, branding, subscription state, support/audit.
- `salon_owner`: one or more contracted salons; staff/services/branding within subscription limits.
- `staff`: queue operations for assigned salon only.
- Customer: no account. Public access only through narrowly-scoped RPCs with an unguessable ticket token; no direct anonymous table access.

## Data/security rules
- Every salon-owned row carries `salon_id`; RLS is the security boundary, not the app UI.
- Service-role key only in Edge Functions/server jobs, never in either app or git.
- Phone numbers and consent records are private; staff sees only what queue operation needs.
- Queue terms consent and optional loyalty/marketing consent are separate records. Booking works without marketing consent. Marketing requires explicit opt-in, max about 4 messages/month, STOP from the first message.
- Subscription status gates staff operations server-side. Expired/cancelled salons keep data for the contractual retention period but cannot operate the queue.
- Audit log records provisioning, role, branding, subscription and queue-operator changes.
- Backups, point-in-time recovery, log retention and DPA/sub-processor review must be confirmed on the chosen Supabase plan before paid launch.

## Native features (both apps where relevant)
Push notifications (new queue customer, called customer, subscription/support alerts), Face ID/Touch ID app lock, camera QR/barcode scanning (staff/admin provisioning), offline read cache + queued mutations with conflict handling, secure token storage in iOS Keychain, haptics, native share sheet for salon links/QR, keep-screen-awake/kiosk guidance for staff iPad, deep links (`salonkiosk-admin://`, `salonkiosk-staff://`) and universal links on the permanent domain.

## Migration path from demo
Keep demo as reference only. Replace localStorage/ntfy/cfg links with Auth session + salon membership + RLS + Realtime subscriptions. Import a salon's demo config through Admin after validation; never import demo queue/customer data into production.

## Adapter layer (implemented, not connected)
- `createAdapter(env, storage, fetchFn)`: mock only when `mode==='demo'` explicitly; otherwise `SupabaseAdapter`, which **fails closed** (`SUPABASE_NOT_CONFIGURED`) on missing/placeholder/non-HTTPS config and rejects a service-role key in the client. Staff/admin/storage mutations additionally require a session token; RLS remains the server boundary.
- Supabase adapter calls the existing RPCs (`get_public_salon`, `join_queue`, `get_queue_ticket`, `cancel_queue`, `staff_*`), maps errors to stable codes without leaking SQL, rate-limits joins client-side (edge limiting still required), and upserts salons via PostgREST. Branding uploads go to Storage `salon-branding/{salon_id}/{logo|hero}.{png|jpg|webp}` after magic-byte/size/dimension validation; SVG is rejected.
- QR codes are generated locally (`qrMatrix`/`qrSvg`, byte mode, EC-M, versions 1–6, max ~106 bytes) — no external QR service. Longer URLs throw `QR_TOO_LONG`.
- Admin mock UI: logo/hero file inputs with validation + preview (data-URL via `MockStorageAdapter` in demo), local QR rendering for the salon link.
