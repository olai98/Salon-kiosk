// Builds demo-site/ (Admin + Staff + Customer UIs, mock adapter only) and
// dist/salon-kiosk-demo-site.zip. No secrets, no network calls, no backend:
// every UI runs on MockAdapter/localStorage. Demo mode is labelled on each page.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'demo-site');
const dist = join(root, 'dist');
const zipPath = join(dist, 'salon-kiosk-demo-site.zip');
const APPS = [
  { id: 'customer', icon: '✂️', title: 'Customer — QR check-in', desc: 'Kunden skanner QR, velger tjeneste og frisør, og får kønummer. Norsk / English / العربية.' },
  { id: 'staff', icon: '🪑', title: 'Staff — kø og stoler', desc: 'Personalet styrer stoler, kaller inn neste kunde og ser hvem som venter på en bestemt frisør.' },
  { id: 'tv', icon: '📺', title: 'TV — venterom', desc: 'Storskjerm til venterommet: nå betjenes, neste i køen og ventetid. Ingen telefonnumre.', src: 'customer', page: 'tv.html' },
  { id: 'admin', icon: '🛡️', title: 'Admin — AgderTK AS', desc: 'Selskapets panel for å opprette og tilpasse salonger: farger, tjenester, frisører og QR-lenke.' },
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
mkdirSync(dist, { recursive: true });

const banner = (label) =>
  `<div class="demo-banner" role="note"><strong>DEMO MODE</strong> — ${label}. ` +
  `Mock data only, stored in this browser (localStorage). No backend, no SMS, no real bookings. ` +
  `<a href="../index.html">← All demo views</a></div>`;

for (const app of APPS) {
  const src = join(root, 'apps', app.src || app.id, 'www');
  const dst = join(out, app.id);
  mkdirSync(dst, { recursive: true });
  for (const f of (app.page ? [app.page, 'tv.js', 'app.css', 'core.js'] : ['index.html', 'app.css', 'app.js', 'core.js'])) {
    if (!existsSync(join(src, f))) throw new Error(`missing ${app.id}/www/${f}`);
    cpSync(join(src, f), join(dst, f));
  }
  // Inject explicit demo banner + shared banner stylesheet into the copy only.
  const pageFile = app.page || 'index.html';
  let html = readFileSync(join(dst, pageFile), 'utf8');
  html = html.replace('</head>', '<link rel="stylesheet" href="../demo.css"></head>');
  html = html.replace(/<body>/, `<body>${banner(app.title)}`);
  if (!html.includes('DEMO MODE')) throw new Error(`banner injection failed for ${app.id}`);
  writeFileSync(join(dst, pageFile), html);
}

// Admin TV link (../tv/tv.html from admin/) must resolve inside the package.
if (!existsSync(join(out, 'tv', 'tv.html'))) throw new Error('packaged demo missing tv/tv.html (admin TV link would 404)');
if (!readFileSync(join(out, 'admin', 'app.js'), 'utf8').includes('../tv/tv.html'))
  throw new Error('admin app.js does not link ../tv/tv.html for the demo layout');

writeFileSync(join(out, 'demo.css'),
`.demo-banner{background:linear-gradient(90deg,#3a2f0b,#57430e,#3a2f0b);color:#fde68a;border-bottom:1px solid #d4af37;padding:10px 16px;font:600 13.5px/1.5 system-ui,sans-serif;text-align:center;letter-spacing:.01em}
.demo-banner strong{letter-spacing:.12em}
.demo-banner a{color:#fff;font-weight:800}
`);

const cards = APPS.map(a =>
  `<a class="card demo-card" href="${a.id}/${a.page || 'index.html'}"><div class="icon" aria-hidden="true">${a.icon}</div><h2>${a.title}</h2><p class="muted">${a.desc}</p>` +
  `<span class="btn btn-block">Open ${a.id} demo</span></a>`).join('\n');

writeFileSync(join(out, 'index.html'),
`<!doctype html>
<html lang="nb" dir="ltr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#0b0e14">
<title>Salon Kiosk — Demo (AgderTK AS)</title><link rel="stylesheet" href="customer/app.css"><link rel="stylesheet" href="demo.css"></head>
<body>
<div class="demo-banner" role="note"><strong>DEMO MODE</strong> — mock data only, stored in this browser (localStorage). No backend, no accounts, no SMS, no real bookings.</div>
<main class="app">
<header class="topbar">
 <div class="brand"><div class="logo" aria-hidden="true">✂</div>
 <div><b>Salon Kiosk</b><span>AgderTK AS</span></div></div>
 <span class="pill"><span class="dot" aria-hidden="true"></span>Demo</span>
</header>
<section class="hero">
 <div class="eyebrow">AgderTK AS · Salon Kiosk</div>
 <h1>Fire flater, <em>én kø</em></h1>
 <p class="lead">Book as a customer, then see the queue in Staff. Customise salons in Admin. All three share one mock state in this browser.</p>
</section>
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
with an explicit demo banner injected into the copy).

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
