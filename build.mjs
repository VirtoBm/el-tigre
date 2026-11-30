// Bundles src/*.js + Three.js (plus the logo and the music in assets/) into a single standalone, offline HTML file (el-tigre-adventures.html).
// Usage: npm install && npm run build
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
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
// Background music, embedded so the HTML keeps working as a single offline file.
const MUSIC = { hub: 'El Solitario.mp3', run: 'MI NOMBRE ES JORGE - usesuno.com.mp3' };
const track = (file) => readFileSync(join(root, 'assets', 'music', file)).toString('base64');
const html = readFileSync(join(src, 'template.html'), 'utf8')
  .replace('<!--__LOGO_SVG__-->', () => logo)
  .replace('__MUSIC_HUB__', () => track(MUSIC.hub))
  .replace('__MUSIC_RUN__', () => track(MUSIC.run))
  .replace('/*__GAME__*/', () => code);
writeFileSync(join(root, 'el-tigre-adventures.html'), html);
console.log('OK -> el-tigre-adventures.html', (html.length / 1024 / 1024).toFixed(1) + ' MB');
