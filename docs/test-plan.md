# Test plan

## Database/RLS
- Company admin sees all; salon owner/staff see only own salon; cross-salon read/write attempts fail.
- Anon cannot select tables directly; public RPCs expose only intended fields and own-ticket data.
- Inactive subscription blocks join/staff mutations; suspended salon data remains inaccessible to staff.
- Duplicate active phone, wrong-barber start/call, double finish, cancel/no-show terminal states, queue position/wait, loyalty stamp once, consent separation.
- `supabase/tests/rls_test.sql`: self-seeding, rollback-only assertions (cross-salon RLS, call_next named-barber skip + already-called, walk-in auth/cross-salon-barber/phone/duplicate/no-consent, audit rows, suspended subscription, anon denial, terms/loyalty separation, owner vs company-admin subscription). Run on disposable Supabase/Postgres after migration; not yet executed locally (no Postgres in this environment).
- Migration applies cleanly to empty DB and upgrades from previous version; backup restore drill.

## Apps/devices
- Fresh install, login, Face ID lock, logout, revoked membership, expired subscription.
- Push delivery, camera QR, offline queue view + reconnect conflict handling, secure storage after reboot.
- iPhone + iPad layouts, NO/EN/AR + RTL, Arabic-Indic digits, large text, VoiceOver labels.
- Two-device realtime: customer joins -> staff sees; staff calls -> customer ticket updates; named-barber customer not stealable.

## Release
- TestFlight internal then pilot salon; App Store review accounts work from a fresh install; privacy labels/support/privacy URLs verified; rollback and incident contacts documented.

## Executed locally 2026-12-13 (no accounts/spending)
- No system Postgres/Docker on the VM; used PGlite (Postgres WASM, devDependency)
  via `npm run test:sql` (scripts/test-sql-pglite.mjs): Supabase stubs
  (supabase/tests/local_stubs.sql: auth/storage/realtime/roles) + real migration
  + supabase/tests/rls_test.sql — ALL PASSED, incl. negative control (broken
  assert correctly fails). Included in `npm run check`.
- `.github/workflows/ci.yml` additionally runs the same migration+RLS on a real
  postgres:16 service, since PGlite stubs are not identical to Supabase
  (auth triggers, storage internals, realtime). Still required before launch:
  apply to a disposable Supabase project and re-run rls_test.sql there.
- Capacitor iOS native projects generated for both apps (apps/admin/ios,
  apps/staff/ios; bundle IDs no.agdertk.salonkiosk.admin/.staff; camera usage
  string + remote-notification background mode added; `cap sync ios` passes).
  Cannot compile/sign here: no macOS/Xcode/CocoaPods — needs Mac or CI macOS
  runner + Apple Developer account (Olai, later; company registration is last).
- Next level: tests/next-level.test.mjs (hours/timezone/overnight, closed join, onboarding slug/checklist, invites, analytics, ticket polling); SQL salon_is_open asserts in scripts/test-sql-pglite.mjs. UI flow tests pre-seed all-day hours for clock independence.
