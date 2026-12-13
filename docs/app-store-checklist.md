# App Store checklist — two apps

## Before building release candidates
- [ ] Permanent domain + support email + public website/privacy/support URLs live.
- [ ] Supabase EU production project, migrations applied, RLS tests pass, backups confirmed.
- [ ] Real accounts/roles; demo PINs removed; reviewer demo accounts for Admin and Staff with seeded salon data.
- [x] Native layer implemented with web fallbacks + tests (`packages/shared/src/native.js`): push registration, biometric lock interface, camera QR scan interface, offline queue/cache, secure session store interface, haptics/share/deep links. Still: install SecureStorage/BiometricAuth/BarcodeScanner plugins and verify on real devices.
- [ ] Account deletion path if users can create accounts; data export/retention process documented.
- [ ] Privacy labels match actual data collection; privacy policy in app and App Store Connect.
- [x] Icons + splash generated (`assets/`, iOS catalogs); metadata drafts NO/EN/AR (`docs/app-store-metadata/`). Still: screenshots (iPhone + iPad), final age rating/category/keywords, support/marketing URLs after domain.
- [ ] TestFlight on real iPhone + iPad; two-device realtime test; poor-network/offline test.
- [ ] Review notes explain company-only Admin vs subscribed-salon Staff, reviewer credentials, and how to reach every feature.
- [ ] Subscription selling model checked against App Store rules: if digital subscriptions are sold in-app, use In-App Purchase unless an applicable exception/entitlement is confirmed; B2B contracts invoiced outside the app need legal/review confirmation. Do not add external purchase links without checking current rules.

## App records
- Admin: name placeholder `Salon Kiosk Admin`, bundle `no.agdertk.salonkiosk.admin`, unlisted/private distribution considered if truly company-only; otherwise public listing with invite-only login and clear review notes.
- Staff: name placeholder `Salon Kiosk Staff`, bundle `no.agdertk.salonkiosk.staff`, public listing, login only for subscribed salons.
- Replace `COMPANY` with the registered domain/company identifier before first upload; bundle IDs cannot be casually changed later.
