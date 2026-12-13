# Salon Kiosk — demo site (AgderTK AS)

**DEMO MODE.** Static package combining the three production UIs with a
navigation index. Everything runs on the mock adapter + `localStorage` in the
visitor's browser: no backend, no accounts, no secrets, no SMS/Wallet, no real
bookings. Do not enter real customer data.

## Structure
- `index.html` — navigation index (start here)
- `customer/` — QR check-in UI (Norsk / English / العربية)
- `staff/` — staff queue / chairs UI
- `admin/` — company admin UI (salon customisation)
- `tv/` — waiting-room TV display (no phone numbers)
- `demo.css` — demo-mode banner styles

Each app folder contains `index.html`, `app.css`, `app.js`, `core.js`
(copied from `production/apps/<app>/www/` by `scripts/package-demo.mjs`,
customer/TV copies stay clean; staff/admin copies get a small demo pill).

## Run
Serve this folder over HTTP(S) (ES modules do not load from `file://` in most
browsers), e.g. `npx serve .` or any static host. Open `index.html`.

## Rebuild
From `production/`: `npm run package:demo`
