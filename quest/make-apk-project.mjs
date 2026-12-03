// Generates the Meta Quest Android project (a Trusted Web Activity in "immersive" Horizon OS mode) with
// Meta's Bubblewrap core library, without the interactive CLI. Gradle then builds it and apksigner signs it.
// Usage: npm run build && node quest/build-site.mjs && node quest/make-apk-project.mjs <versionCode>
// Needs: npm install --no-save @meta-quest/bubblewrap-core@1.24.1
import { createServer } from 'node:http';
import { readFileSync, existsSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TwaManifest, TwaGenerator, ConsoleLog } from '@meta-quest/bubblewrap-core';
import { QUEST } from './quest-config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'dist', 'site');
const outDir = join(root, 'dist', 'quest-android');
const versionCode = Math.max(1, parseInt(process.argv[2] || process.env.VERSION_CODE || '1', 10));
if (!existsSync(join(site, 'icons', 'icon-512.png'))) throw new Error('Rode "node quest/build-site.mjs" antes.');

// Bubblewrap downloads the launcher icons from URLs: serve the local site for the duration of the generation.
const types = { '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  const file = join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(site) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const local = `http://127.0.0.1:${server.address().port}`;

const manifest = new TwaManifest({
  packageId: QUEST.packageId,
  host: QUEST.host,
  name: QUEST.name,
  launcherName: QUEST.launcherName,
  display: 'fullscreen',
  orientation: 'landscape',
  themeColor: '#2b1d14', navigationColor: '#2b1d14', backgroundColor: '#2b1d14',
  startUrl: QUEST.path + '?xr=1',
  fullScopeUrl: QUEST.origin + QUEST.path,
  // Copied into the APK only (Quest apps don't read it at launch), so the local copy is used.
  webManifestUrl: `${local}/manifest.webmanifest`,
  iconUrl: `${local}/icons/icon-512.png`,
  maskableIconUrl: `${local}/icons/maskable-512.png`,
  splashScreenFadeOutDuration: 300,
  signingKey: { path: join(root, 'android', 'keystore', 'eltigre.jks'), alias: process.env.KEY_ALIAS || 'eltigre' },
  appVersion: `1.0.${versionCode}`,
  appVersionCode: versionCode,
  shortcuts: [],
  generatorApp: 'el-tigre-adventures',
  fallbackType: 'customtabs',
  enableNotifications: false,
  enableSiteSettingsShortcut: false,
  features: {},
  // Meta Quest: launch straight into WebXR (no 2D window), passthrough splash between scenes.
  isMetaQuest: true,
  horizonOSAppMode: 'immersive',
});
const problem = manifest.validate();
if (problem) { server.closeAllConnections?.(); server.close(); throw new Error('twa-manifest inválido: ' + problem); }
rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true });
try {
  await new TwaGenerator().createTwaProject(outDir, manifest, new ConsoleLog('quest'));
  writeFileSync(join(outDir, 'twa-manifest.json'), JSON.stringify(manifest.toJson(), null, 2));
} finally { server.closeAllConnections?.(); server.close(); }
console.log(`OK -> dist/quest-android (${QUEST.packageId} ${manifest.appVersionName}, abre ${QUEST.origin}${QUEST.path})`);
