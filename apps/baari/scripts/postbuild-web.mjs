// Adds the PWA manifest and home-screen icon links to the exported web app (dist/index.html).
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
const html = readFileSync(file, 'utf8');
const tags =
  '<link rel="manifest" href="/manifest.webmanifest"/>' +
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>' +
  '<meta name="apple-mobile-web-app-capable" content="yes"/>' +
  '<meta name="apple-mobile-web-app-title" content="Baari"/>';
if (!html.includes('rel="manifest"'))
  writeFileSync(file, html.replace('</head>', `${tags}</head>`));
