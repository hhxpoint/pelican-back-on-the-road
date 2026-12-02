// Bundle the web build into dist/. A static folder: GitHub Pages, a USB stick,
// a local server, or the Electron client all serve exactly this.
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const t0 = Date.now();
const result = await esbuild.build({
  entryPoints: [path.join(root, 'web/main.js')],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  outfile: path.join(dist, 'app.js'),
  metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});
const html = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8').replace('./main.js', './app.js');
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
fs.writeFileSync(
  path.join(dist, 'site.webmanifest'),
  JSON.stringify(
    {
      name: '鹈鹕再上路 · The Pelican, Back on the Road',
      short_name: '鹈鹕再上路',
      description: '一部可玩的手绘海岸跑酷，全部由代码画出。',
      start_url: './',
      display: 'standalone',
      orientation: 'landscape',
      background_color: '#0d121b',
      theme_color: '#233345',
      icons: [{ src: './icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    null,
    2,
  ),
);
fs.writeFileSync(
  path.join(dist, 'icon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#e9d4a8"/><path d="M20 78c20-24 47-32 81-26-14 10-21 22-38 26l-6 18-10-2 2-14c-10 0-18-1-29-2z" fill="#f6efdd" stroke="#4b3528" stroke-width="4"/><path d="M84 49l29-4-4 14-25 4z" fill="#ef9b61" stroke="#4b3528" stroke-width="3"/><circle cx="79" cy="57" r="4" fill="#2b1b1c"/><path d="M31 43c8-11 21-15 38-12" stroke="#4b3528" stroke-width="3" fill="none"/></svg>`,
);
fs.writeFileSync(
  path.join(dist, 'sw.js'),
  `// A tiny offline shell. The game is a single bundle; no network is needed after load.\nconst C='pelican-road-v1';self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const res=await fetch(e.request);if(res.ok&&new URL(e.request.url).origin===location.origin)c.put(e.request,res.clone());return res;}).catch(()=>fetch(e.request)))});`,
);
const size = fs.statSync(path.join(dist, 'app.js')).size;
console.log(`dist/ built in ${Date.now() - t0} ms: app.js ${(size / 1024).toFixed(0)} kB, index.html ${(html.length / 1024).toFixed(1)} kB`);
void result;
