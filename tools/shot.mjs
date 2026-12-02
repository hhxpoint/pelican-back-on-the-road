// Screenshot + smoke-test a running build with headless Chromium.
//   node tools/shot.mjs --url http://127.0.0.1:5392/web/ --t 5 --out tmp/title.png
//   node tools/shot.mjs --url "...&autoplay=1&start=1" --t 9 --out tmp/run.png
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = new Map();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args.set(a.slice(2), process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : '1');
}
const url = args.get('url') || 'http://127.0.0.1:5392/web/';
const out = args.get('out') || 'tmp/shot.png';
const t = Number(args.get('t') || 4);
const size = (args.get('size') || '1280x720').split('x').map(Number);
const mobile = args.get('mobile') === '1';
const dpr = Number(args.get('dpr') || (mobile ? 2 : 1));
const evalJs = args.get('eval') || '';
const waitReady = args.get('ready') !== '0';
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
let executablePath = candidates.find((p) => fs.existsSync(p));
let browser;
if (executablePath) browser = await chromium.launch({ headless: true, executablePath, args: ['--hide-scrollbars', '--disable-dev-shm-usage'] });
else browser = await chromium.launch({ headless: true, args: ['--hide-scrollbars'] });
const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
const page = await context.newPage();
const logs = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'domcontentloaded' });
if (waitReady) await page.waitForFunction(() => window.__pelican && window.__pelican.scene && window.__pelican.scene.ready, { timeout: 45000 });
if (evalJs) await page.evaluate(evalJs);
await page.waitForTimeout(Math.max(0, t * 1000));
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await page.screenshot({ path: out, fullPage: false });
const info = await page.evaluate(() => {
  const p = window.__pelican;
  if (!p) return { error: 'no app' };
  return {
    fps: +p.stats.fps.toFixed(1),
    state: p.game.state,
    distance: +(p.game.r?.distance || 0).toFixed(1),
    speed: +(p.game.r?.speed || 0).toFixed(1),
    quality: p.scene.qualityName,
    bake: +p.scene.progress.toFixed(2),
    parts: p.scene.effects?.parts.length,
    errors: p.errors.slice(-6),
  };
});
console.log(JSON.stringify(info, null, 2));
if (logs.length) console.log('--- console ---\n' + logs.slice(-12).join('\n'));
await browser.close();
