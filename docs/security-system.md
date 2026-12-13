# Security system — AgderTK AS Salon Kiosk
Registration/domain/Apple organization enrollment are LAST, after apps/sites/testing/security.

## Auth/session
Supabase Auth email+password/MFA for company_admin; invite-only salon_owner/staff; short JWT + rotating refresh; revoke on role change; Face ID app-lock is local convenience, never authorization. Tokens in iOS Keychain (Capacitor secure storage plugin), never localStorage in native builds. Web customer: no account, unguessable ticket token, HttpOnly cookie if server session added.
## RBAC/RLS
Roles company_admin/salon_owner/staff in DB; every salon row salon_id; RLS deny-by-default; anon only security-definer RPCs (get_public_salon/join_queue/ticket/cancel). UI checks are UX only. Tests: tests/core.test.mjs (adapter invariants) + supabase/tests/rls_test.sql harness for disposable DB.
## Abuse/rate limiting
Edge: join_queue 5/min/IP + 5/min/phone hash, ticket lookup 30/min, login lockout/backoff, CAPTCHA after threshold, payload size caps, duplicate active phone, closed/suspended salon rejection. Mock adapter implements phone rate limit + duplicate guard.
## Validation/encoding
Server-side allowlists (slug, phone E.164, lengths, service/barber belong to salon, image type/size), parameterized SQL/RPC only, output escaping in UI (esc()), no innerHTML with unescaped user data.
## Headers/CSP
security/_headers + CSP meta in bundled UIs: self-only scripts/styles, object-src none, frame-ancestors none, HSTS, nosniff, no-referrer, Permissions-Policy. Production connect-src adds only Supabase https/wss.
## Audit/logging
audit_log: actor, salon, action, before/after refs, IP/device, timestamp; append-only (no update/delete policy); alert on role/subscription changes, repeated auth failures, export. No phone/consent secrets in logs.
## Secrets/dependencies
Service-role/SMS/push keys only in provider secret store/Edge Functions. scripts/scan-secrets.mjs in CI; lockfiles + npm audit + Dependabot/Renovate before launch; pin Capacitor/Supabase versions.
## Backup/incident
Daily backups + PITR on paid plan (confirm), quarterly restore drill to disposable project, export salon config; incident: revoke keys/sessions, suspend salon, preserve audit, notify affected salons/customers per GDPR 72h assessment, postmortem. Retention: queue/customer/consent periods set in DPA before paid launch.
## Consent
Queue terms required; loyalty/marketing separate optional unchecked opt-in, booking works either way, max ~4/month, STOP from first marketing message, consent records separate with timestamp/locale.
