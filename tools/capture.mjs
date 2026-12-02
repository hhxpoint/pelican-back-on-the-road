// Reproducible marketing / documentation screenshots from the actual game.
//   node tools/capture.mjs
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5392/web/?seed=7&quality=high', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__pelican && window.__pelican.scene && window.__pelican.scene.ready, { timeout: 45000 });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${OUT}/title.png` });

await page.evaluate(() => {
  const g = window.__pelican.game;
  if (g.state !== 'run') g.start();
  g.r.invuln = 9999;
});
await page.waitForTimeout(400);
async function teleport(s) {
  await page.evaluate((s) => {
    const p = window.__pelican;
    const g = p.game;
    g.r.s = s; g.r.distance = s; g.r.y = 0; g.r.vy = 0; g.r.grounded = true; g.r.tuckT = 0; g.r.gliding = false; g.r.crashT = 0; g.r.tumble = 0; g.r.flow = 0; g.r.flowT = 0; g.r.speed = 9.8; g.r.invuln = 9999;
    g.track.ensure(s + 400);
    p.scene.camGround = g.track.groundY(s);
    p.scene.gameDay = g.r.day;
    p.ui.toasts.length = 0;
    p.ui.bigCard = null;
    // the screenshot is a still: no transient banners or cards
    if (!p.ui._origBig) p.ui._origBig = p.ui._drawBigCard;
    p.ui._drawBigCard = () => {};
    if (!p.ui._origToasts) p.ui._origToasts = p.ui._drawToasts;
    p.ui._drawToasts = () => {};
  }, s);
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__pelican.ui.toasts.length = 0; window.__pelican.ui.bigCard = null; });
  await page.waitForTimeout(120);
}
await teleport(103);
await page.screenshot({ path: `${OUT}/run.png` });
await teleport(278);
await page.screenshot({ path: `${OUT}/rescue.png` });
await teleport(1780);
await page.evaluate(() => { window.__pelican.game.r.day = 0.54; window.__pelican.scene.gameDay = 0.54; });
await page.waitForTimeout(500);
await page.evaluate(() => { window.__pelican.ui.toasts.length = 0; window.__pelican.ui.bigCard = null; });
await page.waitForTimeout(150);
await page.screenshot({ path: `${OUT}/sunset.png` });
await page.evaluate(() => {
  const g = window.__pelican.game;
  g.r.rescues = 3; g.r.fish = 41; g.r.nearMisses = 8; g.r.feathers = 2; g.r.scoreF = 18450;
  g.forceEnd('postcard');
});
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/postcard.png` });
await browser.close();
console.log('screenshots written to ' + OUT);
