// Assembles the hosted web version (GitHub Pages) used by the Meta Quest app: dist/site/
//   index.html (the built game + PWA manifest + service worker), manifest, icons and .well-known/assetlinks.json.
// Usage: npm run build && node quest/build-site.mjs [sha256-fingerprint]
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { QUEST } from './quest-config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'site');
const game = join(root, 'el-tigre-adventures.html');
if (!existsSync(game)) throw new Error('Rode "npm run build" antes.');
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, '.well-known'), { recursive: true });
let version = process.env.GITHUB_SHA || '';
try { if (!version) version = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch (e) { version = String(Date.now()); }
const head = `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-192.png">
<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>
</head>`;
writeFileSync(join(out, 'index.html'), readFileSync(game, 'utf8').replace('</head>', () => head));
cpSync(join(root, 'web', 'icons'), join(out, 'icons'), { recursive: true });
writeFileSync(join(out, 'manifest.webmanifest'), readFileSync(join(root, 'web', 'manifest.webmanifest')));
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'web', 'sw.js'), 'utf8').replace('__VERSION__', version.slice(0, 12)));
// Jekyll would hide .well-known; .nojekyll publishes the folder as is.
writeFileSync(join(out, '.nojekyll'), '');
const fingerprint = process.argv[2] || process.env.QUEST_CERT_SHA256 || QUEST.certSha256;
writeFileSync(join(out, '.well-known', 'assetlinks.json'), assetLinks(fingerprint));
console.log('OK -> dist/site (' + QUEST.origin + QUEST.path + ')');

export function assetLinks(fp) {
  return JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: QUEST.packageId, sha256_cert_fingerprints: [fp] } }], null, 2) + '\n';
}
