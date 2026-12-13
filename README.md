# Salon Kiosk Production

Two separate App Store apps, one shared production backend:

1. **Salon Kiosk Admin** — company-only. Creates/configures contracted salons, branding, services, barbers, subscriptions and support access.
2. **Salon Kiosk Staff** — subscribed salons only. Queue, chair/barber status, walk-ins, call/start/finish/no-show.
3. **Customer web check-in** — QR opens a clean web page; customers do not need an App Store app.

Status: usable local UIs on mock adapter; Supabase adapter + local QR + image-upload validation implemented and tested, backend NOT connected (fail-closed until configured). Company registration/domain/Apple enrollment LAST. No account has been created, no money spent, no secret added, and the overnight-audit app in `../app` was not modified.

Start with `docs/architecture.md`, then `docs/olai-payment-steps.md`.

Run locally: `python3 -m http.server 8080 --directory apps/customer/www` (swap admin/staff). Checks: `npm run check`.
