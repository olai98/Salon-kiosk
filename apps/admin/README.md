# Salon Kiosk Admin

Company-only administration. Bundle ID: `no.agdertk.salonkiosk.admin` — AgderTK AS. Native: push, Face ID lock, camera QR, offline cache/queued mutations, Keychain secure storage, haptics, share sheet, deep links.

Native layer: `www/native.js` (shared `packages/shared/src/native.js`) — secure session store (Keychain plugin when installed, sessionStorage-only web fallback flagged insecure), biometric lock (fail-closed on web), push registration, camera QR scan (strict payload parse, manual-entry fallback), offline mutation queue + TTL cache, haptics/share/deep links (`agdertk-admin://`). Icons/splash in `../../assets/` and iOS asset catalogs. Metadata drafts: `../../docs/app-store-metadata/admin-{nb,en,ar}.md`. Plugins still to install before release build: SecureStorage, BiometricAuth, BarcodeScanner (interfaces already wired; absence degrades honestly).
