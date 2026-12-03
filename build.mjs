// Bundles src/*.js + Three.js into a single standalone, offline HTML file (el-tigre-adventures.html),
// plus dist/web/: the same page as an installable web app (PWA) for GitHub Pages — iPhone/iPad and Android.
// Usage: npm install && npm run build
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const js = readdirSync(src).filter((f) => f.endsWith('.js')).sort()
  .map((f) => `// ---- ${f} ----\n` + readFileSync(join(src, f), 'utf8')).join('\n');

const result = await build({
  stdin: { contents: js, resolveDir: root, sourcefile: 'game.js', loader: 'js' },
  bundle: true, format: 'esm', minify: true, target: 'es2020', write: false, legalComments: 'none',
});
const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const logo = readFileSync(join(root, 'assets', 'el-tigre-logo.svg'), 'utf8');
// Music tracks (assets/audio/game/*.mp3) are embedded as base64 so the game stays a single offline file.
const audioDir = join(root, 'assets', 'audio', 'game');
const audio = {};
// The Pool Party track is "pool": pool.mp3 or any file named after "Bum Bum na Água" works.
const trackKey = (f) => { const n = f.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return n.includes('bum bum') ? 'pool' : f.replace(/\.mp3$/i, ''); };
if (existsSync(audioDir)) for (const f of readdirSync(audioDir).filter((n) => /\.mp3$/i.test(n))) audio[trackKey(f)] = readFileSync(join(audioDir, f)).toString('base64');
if (!audio.pool) console.warn('! Pool Party: sem assets/audio/game/pool.mp3 ("Bum Bum na Água") — a fase 2 usa a música de combate.');
// UI fonts (SIL OFL, see assets/fonts/*-OFL.txt) are inlined so the game keeps working offline.
const FONTS = [['Lilita One', 400, 'lilita-one-latin-400-normal.woff2'], ['Nunito', 700, 'nunito-latin-700-normal.woff2'], ['Nunito', 800, 'nunito-latin-800-normal.woff2'], ['Nunito', 900, 'nunito-latin-900-normal.woff2']];
const fonts = FONTS.map(([family, weight, file]) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(join(root, 'assets', 'fonts', file)).toString('base64')}) format('woff2')}`).join('\n');
const html = readFileSync(join(src, 'template.html'), 'utf8')
  .replace('/*__FONTS__*/', () => fonts)
  .replace('<!--__LOGO_SVG__-->', () => logo)
  .replace('/*__AUDIO__*/', () => JSON.stringify(audio))
  .replace('/*__GAME__*/', () => code);
writeFileSync(join(root, 'el-tigre-adventures.html'), html);
console.log('OK -> el-tigre-adventures.html', (html.length / 1024).toFixed(1) + ' KB');

// ---- Web app (dist/web) ----
// The page gets a manifest, home-screen icons and a service worker, so on iPhone/iPad it can be added to the home
// screen from Safari (Share -> Add to Home Screen) and opens full screen, like an app, working offline after the
// first visit. The worker's cache is named after the build hash: a new build replaces the old one on the next launch.
const web = join(root, 'dist', 'web');
mkdirSync(web, { recursive: true });
const build_id = createHash('sha256').update(html).digest('hex').slice(0, 12);
const ICONS = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
for (const f of ICONS) copyFileSync(join(root, 'assets', 'icons', f), join(web, f));
const pwaHead = `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="El Tigre">
<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));</script>
`;
writeFileSync(join(web, 'index.html'), html.replace('</head>', () => pwaHead + '</head>'));
writeFileSync(join(web, 'manifest.webmanifest'), JSON.stringify({
  name: 'El Tigre - Adventures', short_name: 'El Tigre', lang: 'pt-BR', start_url: './', scope: './',
  display: 'fullscreen', orientation: 'landscape', background_color: '#2b1d14', theme_color: '#2b1d14',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }],
}, null, 2));
writeFileSync(join(web, 'sw.js'), `// El Tigre Adventures — offline cache (build ${build_id}).
const CACHE = 'el-tigre-${build_id}';
const FILES = ['./', 'manifest.webmanifest', ${ICONS.map((f) => `'${f}'`).join(', ')}];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('el-tigre-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const req = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
`);
console.log('OK -> dist/web (PWA, build ' + build_id + ')');
