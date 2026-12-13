// Builds demo-site/ (Admin + Staff + Customer UIs, mock adapter only) and
// dist/salon-kiosk-demo-site.zip. No secrets, no network calls, no backend:
// every UI runs on MockAdapter/localStorage. Customer/TV stay banner-free.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'demo-site');
const dist = join(root, 'dist');
const zipPath = join(dist, 'salon-kiosk-demo-site.zip');
const APPS = [
  { id: 'customer', icon: '✂️', title: 'Kunde' },
  { id: 'staff', icon: '🪑', title: 'Ansatt' },
  { id: 'tv', icon: '📺', title: 'TV', src: 'customer', page: 'tv.html' },
  { id: 'admin', icon: '🛡️', title: 'Admin' },
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
mkdirSync(dist, { recursive: true });

// Customer + TV stay clean: no demo banner. Staff/Admin get a small demo pill.
const banner = () =>
  `<div class="demo-banner" role="note">Demo · <a href="../index.html">← Alle visninger</a></div>`;

for (const app of APPS) {
  const src = join(root, 'apps', app.src || app.id, 'www');
  const dst = join(out, app.id);
  mkdirSync(dst, { recursive: true });
  for (const f of (app.page ? [app.page, 'tv.js', 'app.css', 'core.js'] : ['index.html', 'app.css', 'app.js', 'core.js'])) {
    if (!existsSync(join(src, f))) throw new Error(`missing ${app.id}/www/${f}`);
    cpSync(join(src, f), join(dst, f));
  }
  const pageFile = app.page || 'index.html';
  if (app.id === 'staff' || app.id === 'admin') {
    let html = readFileSync(join(dst, pageFile), 'utf8');
    html = html.replace('</head>', '<link rel="stylesheet" href="../demo.css"></head>');
    html = html.replace(/<body>/, `<body>${banner()}`);
    if (!html.includes('demo-banner')) throw new Error(`banner injection failed for ${app.id}`);
    writeFileSync(join(dst, pageFile), html);
  }
}

// Admin TV link (../tv/tv.html from admin/) must resolve inside the package.
if (!existsSync(join(out, 'tv', 'tv.html'))) throw new Error('packaged demo missing tv/tv.html (admin TV link would 404)');
if (!readFileSync(join(out, 'admin', 'app.js'), 'utf8').includes('../tv/tv.html'))
  throw new Error('admin app.js does not link ../tv/tv.html for the demo layout');

writeFileSync(join(out, 'demo.css'),
`.demo-banner{position:fixed;right:14px;bottom:14px;z-index:60;background:rgba(255,255,255,.86);color:#526078;border:1px solid rgba(15,23,42,.1);border-radius:999px;padding:9px 15px;font:750 13px/1.4 system-ui,sans-serif;box-shadow:0 14px 36px rgba(15,23,42,.12);backdrop-filter:blur(18px)}
.demo-banner a{color:#075ec9;font-weight:900;text-decoration:none}
`);

const cards = APPS.map(a =>
  `<a class="card demo-card" href="${a.id}/${a.page || 'index.html'}"><div class="icon" aria-hidden="true">${a.icon}</div><h2>${a.title}</h2></a>`).join('\n');

writeFileSync(join(out, 'index.html'),
`<!doctype html>
<html lang="nb" dir="ltr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f4f7fa">
<title>Salon Kiosk — Demo (AgderTK AS)</title><link rel="stylesheet" href="customer/app.css"><link rel="stylesheet" href="demo.css"></head>
<body>
<main class="app">
<header class="topbar">
 <div class="brand"><div class="logo" aria-hidden="true">✂</div>
 <div><b>Salon Kiosk</b><span>AgderTK AS</span></div></div>
 <span class="pill">Demo</span>
</header>
<section class="hero"><h1>Velg flate</h1></section>
<div class="grid mt">
${cards}
</div>
<footer>Salon Kiosk · AgderTK AS · Demo</footer>
</main></body></html>
`);

writeFileSync(join(out, 'README.md'),
`# Salon Kiosk — demo site (AgderTK AS)

**DEMO MODE.** Static package combining the three production UIs with a
navigation index. Everything runs on the mock adapter + \`localStorage\` in the
visitor's browser: no backend, no accounts, no secrets, no SMS/Wallet, no real
bookings. Do not enter real customer data.

## Structure
- \`index.html\` — navigation index (start here)
- \`customer/\` — QR check-in UI (Norsk / English / العربية)
- \`staff/\` — staff queue / chairs UI
- \`admin/\` — company admin UI (salon customisation)\n- \`tv/\` — waiting-room TV display (no phone numbers)
- \`demo.css\` — demo-mode banner styles

Each app folder contains \`index.html\`, \`app.css\`, \`app.js\`, \`core.js\`
(copied from \`production/apps/<app>/www/\` by \`scripts/package-demo.mjs\`,
customer/TV copies stay clean; staff/admin copies get a small demo pill).

## Run
Serve this folder over HTTP(S) (ES modules do not load from \`file://\` in most
browsers), e.g. \`npx serve .\` or any static host. Open \`index.html\`.

## Rebuild
From \`production/\`: \`npm run package:demo\`
`);

rmSync(zipPath, { force: true });
execFileSync('python3', ['-c', `
import os, zipfile, sys
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(src):
        for f in sorted(files):
            p = os.path.join(base, f)
            z.write(p, os.path.relpath(p, src))
`, out, zipPath]);

const walk = (d) => readdirSync(d).flatMap(f => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [relative(root, p)];
});
console.log('demo-site files:');
for (const f of walk(out).sort()) console.log('  ' + f);
console.log(`zip: ${relative(root, zipPath)} (${statSync(zipPath).size} bytes)`);
