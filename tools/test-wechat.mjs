// A headless smoke test for the WeChat bundle: the same game code, a mock wx
// canvas backed by Skia, no DOM. It catches platform-specific mistakes (a
// stray document, an unsupported canvas API) before importing into DevTools.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createCanvas } from '@napi-rs/canvas';

const require = createRequire(import.meta.url);
const W = 844;
const H = 390;
const dpr = 2;
let mainCanvas = null;
const touches = { start: null, move: null, end: null, cancel: null };
const storage = new Map();

globalThis.wx = {
  createCanvas() {
    if (!mainCanvas) {
      mainCanvas = createCanvas(W * dpr, H * dpr);
      return mainCanvas;
    }
    return createCanvas(2, 2);
  },
  getWindowInfo: () => ({ windowWidth: W, windowHeight: H, screenWidth: W, screenHeight: H, pixelRatio: dpr, safeArea: { top: 0, bottom: H, left: 0, right: W } }),
  getSystemInfoSync: () => ({ windowWidth: W, windowHeight: H, screenWidth: W, screenHeight: H, pixelRatio: dpr }),
  getStorageSync: (k) => (storage.has(k) ? storage.get(k) : ''),
  setStorageSync: (k, v) => storage.set(k, v),
  onTouchStart: (fn) => (touches.start = fn),
  onTouchMove: (fn) => (touches.move = fn),
  onTouchEnd: (fn) => (touches.end = fn),
  onTouchCancel: (fn) => (touches.cancel = fn),
  onShow: () => {},
  onHide: () => {},
  vibrateShort: () => {},
  showShareMenu: () => {},
  onShareAppMessage: () => {},
  setKeepScreenOn: () => {},
  getLaunchOptionsSync: () => ({ query: { seed: '7', start: '1', quality: 'low' } }),
  createWebAudioContext: undefined,
};
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 16);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

let fatal = null;
try {
  // The minigame runtime is CommonJS even though the project uses ESM.
  const src = fs.readFileSync(new URL('../release/wechat/game.js', import.meta.url), 'utf8');
  const module = { exports: {} };
  new Function('module', 'exports', 'require', src)(module, module.exports, require);
} catch (err) {
  fatal = err;
  console.error('BUNDLE LOAD FAILED', err);
  process.exit(1);
}

const app = globalThis.__pelican;
if (!app) {
  console.error('app not exposed');
  process.exit(1);
}
const t0 = Date.now();
while (!app.scene.ready && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 120));
console.log('ready', {
  bake: app.scene.ready,
  progress: app.scene.progress,
  platform: app.platform.name,
  size: app.platform.size(),
  canvas: [mainCanvas.width, mainCanvas.height],
  errors: app.errors.slice(0, 4),
});
if (!app.scene.ready) {
  console.error('bake did not finish');
  process.exit(1);
}
app.game.start();
await new Promise((r) => setTimeout(r, 900));
// swipe down: should register as tuck, not a jump
touches.start && touches.start({ changedTouches: [{ identifier: 1, clientX: 420, clientY: 180 }], touches: [] });
await new Promise((r) => setTimeout(r, 30));
touches.move && touches.move({ changedTouches: [{ identifier: 1, clientX: 420, clientY: 230 }], touches: [] });
await new Promise((r) => setTimeout(r, 80));
touches.end && touches.end({ changedTouches: [{ identifier: 1, clientX: 420, clientY: 230 }], touches: [] });
await new Promise((r) => setTimeout(r, 450));
// tap: jump (pointer is released quickly; must still clear obstacles)
touches.start && touches.start({ changedTouches: [{ identifier: 2, clientX: 420, clientY: 180 }], touches: [] });
await new Promise((r) => setTimeout(r, 90));
touches.end && touches.end({ changedTouches: [{ identifier: 2, clientX: 420, clientY: 180 }], touches: [] });
await new Promise((r) => setTimeout(r, 500));
const state = {
  state: app.game.state,
  distance: +app.game.r.distance.toFixed(1),
  speed: +app.game.r.speed.toFixed(1),
  y: +app.game.r.y.toFixed(2),
  grounded: app.game.r.grounded,
  tuck: +app.game.r.tuckT.toFixed(2),
  hearts: app.game.r.hearts,
  audio: app.audio.ready,
  errors: app.errors.slice(-8),
};
console.log('state', state);
fs.mkdirSync('tmp', { recursive: true });
fs.writeFileSync('tmp/wechat-mock.png', mainCanvas.toBuffer('image/png'));
if (state.errors.length) console.error('RUNTIME ERRORS', state.errors);
if (app.game.state !== 'run') {
  console.error('game did not stay running');
  process.exit(1);
}
console.log('WECHAT MOCK OK');
process.exit(0);
