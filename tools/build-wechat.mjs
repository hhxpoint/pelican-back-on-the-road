// Build the WeChat mini-game into release/wechat/. Import that folder in the
// WeChat DevTools as a mini-game (not a mini-program).
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'release', 'wechat');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(root, 'wechat/game.js')],
  bundle: true,
  format: 'cjs',
  platform: 'neutral',
  target: 'es2017',
  minify: true,
  legalComments: 'none',
  outfile: path.join(out, 'game.js'),
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
  metafile: true,
});

fs.writeFileSync(
  path.join(out, 'game.json'),
  JSON.stringify(
    {
      deviceOrientation: 'landscape',
      showStatusBar: false,
      networkTimeout: { request: 10000 },
      subpackages: [],
    },
    null,
    2,
  ),
);
fs.writeFileSync(
  path.join(out, 'project.config.json'),
  JSON.stringify(
    {
      description: '鹈鹕再上路 · The Pelican, Back on the Road — 手绘海岸跑酷，全部由代码画出',
      appid: 'touristappid',
      projectname: 'pelican-back-on-the-road',
      compileType: 'game',
      libVersion: '3.5.0',
      setting: {
        es6: false,
        minified: true,
        postcss: false,
        urlCheck: false,
        autoAudits: false,
        uploadWithSourceMap: false,
        ignoreDevUnusedFiles: false,
      },
      packOptions: { ignore: [] },
    },
    null,
    2,
  ),
);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const size = fs.statSync(path.join(out, 'game.js')).size;
console.log(`wechat: release/wechat/game.js ${(size / 1024).toFixed(0)} kB — import release/wechat in DevTools as a mini-game`);
void result;
