import { VW, VH, PX_PER_M, HERO_X } from '../core/config.js';
import { TAU, PI, clamp, lerp, smooth, smoothstep, damp, hash2, makeRng, vnoise } from '../core/math.js';
import { paletteAt, BAKE_KEYS, mixHex, rgba } from './palette.js';
import { initPaint, makeCloudStrip, makeFarStrip, makeMidStrip, makeForeStrip, makeTextures, drawLargeTree, softDab, brushRibbon, contour } from './paint.js';
import { drawHero, drawFollower, drawLostPelican } from './hero.js';
import { drawObstacle, drawProp, drawFish, drawFeather, drawGoldHeart } from './props.js';
import { Effects, drawLooseFeather } from './effects.js';

const HERO_SCREEN_X = VW * HERO_X;
const BASE_GROUND = 566;
const PX = PX_PER_M;

const QUALITY = {
  high: { bakeW: 1920, cloudW: 1920, dpr: 1.75, grass: 1, stars: 130, copies: 2, maxParts: 420 },
  medium: { bakeW: 1600, cloudW: 1600, dpr: 1.4, grass: 0.72, stars: 80, copies: 2, maxParts: 300 },
  low: { bakeW: 1280, cloudW: 1280, dpr: 1.25, grass: 0.45, stars: 45, copies: 2, maxParts: 190 },
};

function chooseQuality(platform, requested, cssW, cssH, dpr) {
  if (requested && QUALITY[requested]) return requested;
  const mobile = platform.mobile;
  const pixels = cssW * cssH * dpr * dpr;
  if (mobile) return pixels > 3.4e6 ? 'medium' : 'low';
  return pixels > 6.2e6 ? 'medium' : 'high';
}

export class Scene {
  constructor({ platform, quality = 'auto', errors = [] }) {
    this.platform = platform;
    this.errors = errors;
    this.canvas = platform.canvas;
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    initPaint(platform);
    this.qualityName = chooseQuality(platform, quality, platform.size().w, platform.size().h, platform.size().dpr);
    this.q = QUALITY[this.qualityName];
    this.pal = paletteAt(0);
    this.camGround = 0;
    this.baseY = BASE_GROUND;
    this.shake = 0;
    this.ready = false;
    this.progress = 0;
    this.bakes = new Map();
    this.bakeQueue = [];
    this.snapshot = null;
    this.lastSeed = -1;
    this.snapshotCtx = null;
    this.effects = new Effects();
    this.effects.max = this.q.maxParts;
    this.view = null;
    this.resize(platform.size().w, platform.size().h, platform.size().dpr);
    this._makeTextures();
    this._queueBakes();
    this._makeStars();
    this.patterns = null;
    this.gullRng = makeRng(0x9a71);
    this.ambientRng = makeRng(0x2b17);
  }

  _makeTextures() {
    try {
      this.textures = makeTextures(this.platform, this.qualityName);
    } catch (err) {
      this.errors.push({ where: 'textures', msg: String(err) });
      this.textures = null;
    }
  }

  _queueBakes() {
    const w = this.q.bakeW;
    for (const b of BAKE_KEYS) {
      this.bakes.set(b.t, { t: b.t, pal: b.pal });
      this.bakeQueue.push({ t: b.t, kind: 'clouds', fn: () => makeCloudStrip(this.platform, this.q.cloudW, 400, b.pal, 31 + b.t * 100) });
      this.bakeQueue.push({ t: b.t, kind: 'far', fn: () => makeFarStrip(this.platform, w, 460, b.pal, 7 + b.t * 100) });
      this.bakeQueue.push({ t: b.t, kind: 'mid', fn: () => makeMidStrip(this.platform, w, 440, b.pal, 11 + b.t * 100) });
      this.bakeQueue.push({ t: b.t, kind: 'fore', fn: () => makeForeStrip(this.platform, w, 300, b.pal, 21 + b.t * 100) });
    }
    this.bakeTotal = this.bakeQueue.length;
  }

  _makeStars() {
    const r = makeRng(0x57a12);
    this.stars = [];
    for (let i = 0; i < this.q.stars; i++) {
      this.stars.push({ x: r() * VW, y: r() * 320 + 10, s: 0.4 + r() * 1.4, ph: r() * 6.28, sp: 0.4 + r() * 0.8 });
    }
  }

  // Bake in small slices, called from the boot screen. Each slice is one layer;
  // the caller decides how many milliseconds of painting is acceptable.
  bakeStep(budgetMs = 30) {
    const t0 = this.platform.now();
    let did = 0;
    while (this.bakeQueue.length && (did === 0 || this.platform.now() - t0 < budgetMs)) {
      const job = this.bakeQueue.shift();
      try {
        const canvas = job.fn();
        const b = this.bakes.get(job.t);
        b[job.kind] = canvas;
      } catch (err) {
        this.errors.push({ where: 'bake:' + job.kind, msg: String(err && err.stack ? err.stack : err) });
      }
      did++;
      this.progress = 1 - this.bakeQueue.length / this.bakeTotal;
    }
    if (!this.bakeQueue.length) {
      this.ready = true;
      this.progress = 1;
      this._makePatterns();
    }
    return this.ready;
  }

  _makePatterns() {
    if (!this.textures || !this.ctx) return;
    try {
      this.patterns = {
        paper: this.ctx.createPattern(this.textures.paper, 'repeat'),
        grain: this.textures.grain.map((g) => this.ctx.createPattern(g, 'repeat')),
        vignette: this.textures.vignette,
        glow: this.textures.glow,
      };
    } catch {
      this.patterns = null;
    }
  }

  resize(cssW, cssH, dpr) {
    const q = this.q || QUALITY.high;
    const dprCap = Math.min(dpr || 1, q.dpr);
    const scale = Math.min(cssW / VW, cssH / VH);
    const ox = (cssW - VW * scale) / 2;
    const oy = (cssH - VH * scale) / 2;
    this.view = { cssW, cssH, dpr: dpr || 1, dprCap, scale, ox, oy };
    this.canvas.width = Math.max(1, Math.round(cssW * dprCap));
    this.canvas.height = Math.max(1, Math.round(cssH * dprCap));
    if (this.ctx) this.ctx.imageSmoothingEnabled = true;
    this._makePatterns();
  }

  screenToVirtual(x, y) {
    const v = this.view;
    return { x: (x - v.ox) / v.scale, y: (y - v.oy) / v.scale };
  }

  toX(s, game) {
    return HERO_SCREEN_X + (s - game.r.s) * PX;
  }
  groundAt(s, game) {
    return this.baseY + (game.track.groundY(s) - this.camGround) * PX;
  }
  viewFor(game) {
    return {
      px: PX,
      heroX: HERO_SCREEN_X,
      baseY: this.baseY,
      toX: (s) => this.toX(s, game),
      groundY: (s) => this.groundAt(s, game),
      camGround: this.camGround,
    };
  }

  update(dt, game) {
    const r = game.r;
    const ground = game.track.groundY(r.s);
    this.camGround = damp(this.camGround || ground, ground, 3.2, dt);
    this.shake = damp(this.shake, 0, 9, dt);
    if (r.shake > this.shake) this.shake = Math.max(this.shake, r.shake * 0.7);
    this.effects.update(dt, game);
    if (game.state === 'over' && this.lastSeed !== game.seed) {
      this.snapshot = null;
      this.lastSeed = game.seed;
    }
    if (game.state === 'title' || game.state === 'run') {
      if (this.snapshotSeed !== game.seed && game.state === 'run') {
        this.snapshot = null;
        this.snapshotSeed = game.seed;
      }
    }
    if (r.shake > 0.02) r.shake = damp(r.shake, 0, 7, dt);
  }

  draw(game) {
    const ctx = this.ctx;
    const v = this.view;
    if (!ctx || !v) return;
    const dpr = v.dprCap;
    this.gameDay = game.r.day || 0;
    this.pal = paletteAt(this.gameDay);
    const pal = this.pal;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#10131b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // letterbox: a quiet, dark paper edge rather than pure black
    const lw = Math.max(0, v.ox * dpr);
    const lh = Math.max(0, v.oy * dpr);
    if (lw > 0) {
      ctx.fillStyle = '#10131b';
      ctx.fillRect(0, 0, lw, this.canvas.height);
      ctx.fillRect(this.canvas.width - lw, 0, lw, this.canvas.height);
    }
    if (lh > 0) {
      ctx.fillStyle = '#10131b';
      ctx.fillRect(0, 0, this.canvas.width, lh);
      ctx.fillRect(0, this.canvas.height - lh, this.canvas.width, lh);
    }
    ctx.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.ox, dpr * v.oy);
    ctx.beginPath();
    ctx.rect(0, 0, VW, VH);
    ctx.clip();
    this._drawStage(game, pal);
    // a hairline of light at the edge of the painted world
    ctx.strokeStyle = 'rgba(255,241,198,0.13)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, VW - 1, VH - 1);
    if (game.state === 'over' && !this.snapshot) this._capture();
  }

  _drawStage(game, pal) {
    const ctx = this.ctx;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const perf = (this.perf = {});
    let t0 = now();
    ctx.save();
    const sx = Math.sin(game.t * 67) * 7 * this.shake;
    const sy = Math.cos(game.t * 81) * 4.5 * this.shake;
    ctx.translate(sx, sy);
    this._drawSky(game, pal);
    this._drawStarField(game, pal);
    this._drawSun(game, pal);
    perf.sky = now() - t0;
    t0 = now();
    this._drawClouds(game, pal);
    perf.clouds = now() - t0;
    t0 = now();
    this._drawFar(game, pal);
    this._drawSeaGlints(game, pal);
    this._drawGulls(game, pal);
    perf.far = now() - t0;
    t0 = now();
    this._drawMid(game, pal);
    perf.mid = now() - t0;
    t0 = now();
    this._drawFence(game, pal);
    this._drawRoad(game, pal);
    this._drawRoadGrass(game, pal);
    this._drawLayer('fore', 480, 0.78, 1.2, game);
    perf.road = now() - t0;
    t0 = now();
    this._drawWorldObjects(game, pal);
    this._drawFollowers(game, pal);
    this._drawHero(game, pal);
    perf.actors = now() - t0;
    t0 = now();
    this._drawForeground(game, pal);
    this.effects.draw(ctx, this.viewFor(game), pal, game);
    this._drawAtmosphere(game, pal);
    perf.front = now() - t0;
    ctx.restore();
    t0 = now();
    this._drawPost(ctx, game, pal);
    perf.post = now() - t0;
    perf.total = Object.values(perf).reduce((a, b) => a + b, 0);
  }

  _drawSky(game, pal) {
    const ctx = this.ctx;
    const t = game.r.day || 0;
    const g = ctx.createLinearGradient(0, 0, 0, VH * 0.62);
    g.addColorStop(0, pal.skyTop);
    g.addColorStop(0.36, pal.skyUpper);
    g.addColorStop(0.7, pal.skyMid);
    g.addColorStop(0.9, pal.skyLow);
    g.addColorStop(1, pal.skyHaze);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, VW + 40, VH + 40);
    // soft horizontal brush bands in the sky, so it is never a flat CSS gradient
    for (let i = 0; i < 9; i++) {
      const y = 20 + i * 32 + Math.sin(t * 0.2 + i) * 6;
      ctx.globalAlpha = 0.045 + (i % 3) * 0.02;
      ctx.fillStyle = i < 4 ? pal.skyUpper : pal.skyHaze;
      ctx.beginPath();
      ctx.ellipse(VW * (0.2 + (i * 0.13) % 0.7), y, 520, 16 + i * 2, 0.02, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // horizon haze, the film's warm seam between sea and sky
    const hz = ctx.createLinearGradient(0, 250, 0, 350);
    hz.addColorStop(0, rgba(pal.skyHaze, 0));
    hz.addColorStop(0.68, rgba(pal.skyHaze, 0.32));
    hz.addColorStop(1, rgba(pal.skyLow, 0.06));
    ctx.fillStyle = hz;
    ctx.fillRect(0, 250, VW, 110);
  }

  _drawStarField(game, pal) {
    const n = pal.night || 0;
    if (n < 0.01) return;
    const ctx = this.ctx;
    for (const s of this.stars) {
      const tw = 0.5 + 0.5 * Math.sin(game.t * s.sp + s.ph);
      ctx.globalAlpha = n * (0.25 + tw * 0.75) * (0.4 + s.s * 0.4);
      ctx.fillStyle = s.s > 1.2 ? pal.flower : pal.white;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.s * (0.7 + tw * 0.35), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawSun(game, pal) {
    const ctx = this.ctx;
    const t = clamp(game.r.day || 0, 0, 1);
    const isNight = t > 0.88;
    const sx = lerp(1010, 760, clamp((t - 0.08) / 0.8));
    const sy = lerp(150, 318, clamp((t - 0.08) / 0.82));
    const size = isNight ? 180 : 470 + (1 - t) * 220;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const halo = ctx.createRadialGradient(sx, sy, 6, sx, sy, size * 0.5);
    halo.addColorStop(0, rgba(pal.sunGlow, isNight ? 0.1 : 0.28));
    halo.addColorStop(0.36, rgba(pal.sunGlow, isNight ? 0.04 : 0.1));
    halo.addColorStop(1, rgba(pal.sunGlow, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, size * 0.5, 0, TAU);
    ctx.fill();
    if (this.patterns && this.patterns.glow) {
      ctx.globalAlpha = isNight ? 0.26 : 0.78;
      ctx.drawImage(this.patterns.glow, sx - size / 2, sy - size / 2, size, size);
    }
    ctx.restore();
    if (!isNight) {
      const r = 44 - t * 10;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, pal.sun);
      g.addColorStop(0.72, pal.sun);
      g.addColorStop(1, rgba(pal.sunGlow, 0.2));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, TAU);
      ctx.fill();
    } else {
      // the moon rises as the sun goes under the sea
      const r = 25;
      ctx.fillStyle = mixHex(pal.sun, pal.white, 0.4);
      ctx.beginPath();
      ctx.arc(930, 125, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(pal.skyMid, 0.42);
      ctx.beginPath();
      ctx.arc(940, 116, r * 0.42, 0, TAU);
      ctx.arc(918, 136, r * 0.22, 0, TAU);
      ctx.fill();
    }
    // a few broad light shafts at golden hour
    if (t < 0.55) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.025 + (1 - t) * 0.018;
        ctx.fillStyle = pal.sunGlow;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(-100 + i * 160, 720);
        ctx.lineTo(180 + i * 180, 720);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawClouds(game, pal) {
    const ctx = this.ctx;
    const t = game.r.s || 0;
    const time = game.t;
    const idx = this._variant();
    const cloudBase = this.bakes.get(BAKE_KEYS[idx.base].t);
    const cloudOver = idx.alpha > 0 ? this.bakes.get(BAKE_KEYS[idx.over].t) : null;
    if (!cloudBase || !cloudBase.clouds) return;
    const draw = (canvas, alpha, y) => {
      if (!canvas) return;
      const W = canvas.width;
      const drift = time * 2.2 + t * PX * 0.012;
      const off = ((drift % W) + W) % W;
      ctx.globalAlpha = alpha;
      this._blitVisible(canvas, off, y);
    };
    draw(cloudBase.clouds, 0.98, -58);
    if (cloudOver) draw(cloudOver.clouds, idx.alpha * 0.98, -58);
    ctx.globalAlpha = 1;
    void pal;
  }

  _variant() {
    const t = this.gameDay || 0;
    const ts = BAKE_KEYS.map((b) => b.t);
    if (t <= ts[0]) return { base: 0, over: 0, alpha: 0 };
    if (t < ts[1]) return { base: 0, over: 1, alpha: smooth((t - ts[0]) / (ts[1] - ts[0])) };
    if (t < ts[2]) return { base: 1, over: 2, alpha: smooth((t - ts[1]) / (ts[2] - ts[1])) };
    return { base: 2, over: 2, alpha: 0 };
  }

  _drawLayer(kind, y, factor, drift, game, alphaMul = 1) {
    const ctx = this.ctx;
    const t = game.r.s || 0;
    this.gameDay = game.r.day || 0;
    const baseIdx = this._variant().base;
    const overIdx = this._variant().over;
    const u = this._variant().alpha;
    const b0 = this.bakes.get(BAKE_KEYS[baseIdx].t);
    const b1 = this.bakes.get(BAKE_KEYS[overIdx].t);
    if (!b0 || !b0[kind]) return;
    const draw = (canvas, alpha) => {
      if (!canvas) return;
      const W = canvas.width;
      const off = (((t * PX * factor + game.t * drift) % W) + W) % W;
      ctx.globalAlpha = alpha * alphaMul;
      this._blitVisible(canvas, off, y);
    };
    draw(b0[kind], 1);
    if (u > 0.001 && b1 && b1[kind]) draw(b1[kind], u);
    ctx.globalAlpha = 1;
  }

  _blitVisible(canvas, off, y) {
    const ctx = this.ctx;
    const W = canvas.width;
    const H = canvas.height;
    const sx = off;
    const sw = Math.min(W - sx, VW);
    if (sw > 0) ctx.drawImage(canvas, sx, 0, sw, H, 0, y, sw, H);
    const rest = VW - sw;
    if (rest > 0) {
      const sw2 = Math.min(W, rest);
      ctx.drawImage(canvas, 0, 0, sw2, H, sw, y, sw2, H);
    }
  }

  _drawFar(game, pal) {
    this.gameDay = game.r.day || 0;
    this._drawLayer('far', 230, 0.12, 0.6, game);
    void pal;
  }

  _drawSeaGlints(game, pal) {
    const ctx = this.ctx;
    const t = game.t;
    const top = 308;
    const n = Math.floor(70 * (this.q.grass + 0.4));
    for (let i = 0; i < n; i++) {
      const x = ((hash2(i, 7) * VW + t * (3 + hash2(i, 3) * 11)) % (VW + 40)) - 20;
      const y = top + 12 + Math.pow(hash2(i, 11), 1.4) * 86;
      const len = 5 + hash2(i, 13) * 26;
      ctx.globalAlpha = 0.16 + hash2(i, 17) * 0.44;
      ctx.strokeStyle = pal.seaGlint;
      ctx.lineWidth = 0.7 + hash2(i, 19) * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  _drawGulls(game, pal) {
    const ctx = this.ctx;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 250 + game.t * (8 + i * 2)) % 1600) - 160;
      const y = 212 + i * 22 + Math.sin(game.t * 0.4 + i) * 12;
      const s = 0.7 + (i % 3) * 0.2;
      const flap = Math.sin(game.t * 1.9 + i * 1.7);
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = pal.white;
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y - flap * 5);
      ctx.quadraticCurveTo(x - 4 * s, y - 4 * s, x, y);
      ctx.quadraticCurveTo(x + 4 * s, y - 4 * s, x + 10 * s, y - flap * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  _drawMid(game, pal) {
    this._drawLayer('mid', 390, 0.32, 0.9, game);
    const ctx = this.ctx;
    // large middle-distance trees, live, so they can break the horizon
    const t = game.r.s * PX;
    const span = 1580;
    const bases = [170, 760, 1240];
    for (let i = 0; i < bases.length; i++) {
      let x = ((bases[i] - t * 0.36) % span + span) % span;
      const y = 560;
      const h = 155 + (i % 2) * 55;
      drawLargeTree(ctx, x, y, h, pal, 900 + i * 17, 0.9);
      if (x < 120) drawLargeTree(ctx, x + span, y, h, pal, 1200 + i * 19, 0.7);
    }
  }

  _drawFence(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    const s0 = r.s - HERO_SCREEN_X / PX - 4;
    const s1 = r.s + (VW - HERO_SCREEN_X) / PX + 4;
    const start = Math.floor(s0 / 9) * 9;
    const baseY = (s) => this.groundAt(s, game) - 2;
    ctx.strokeStyle = rgba(pal.shadow, 0.28);
    ctx.lineWidth = 1.2;
    for (let s = start; s < s1 + 9; s += 9) {
      const x = this.toX(s, game);
      const y = baseY(s);
      if (x < -20 || x > VW + 20) continue;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 2);
      ctx.lineTo(x + 12, y + 8);
      ctx.stroke();
    }
    for (let s = start; s < s1; s += 9) {
      const a = [this.toX(s, game), baseY(s)];
      const b = [this.toX(s + 9, game), baseY(s + 9)];
      if (b[0] < -20 || a[0] > VW + 20) continue;
      for (const h of [21, 40]) {
        const pts = [];
        for (let k = 0; k <= 4; k++) {
          const u = k / 4;
          pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - h + Math.sin((a[0] + u * (b[0] - a[0])) * 0.01) * 0.8]);
        }
        brushRibbon(ctx, pts.map((p) => [p[0], p[1] + 1.8]), 3.2, 3.2, rgba(pal.inkSoft, 0.55), 0.6, s + h + 4, 0.3);
        brushRibbon(ctx, pts, 2.3, 2.3, pal.white, 0.92, s + h, 0.4);
        brushRibbon(ctx, pts.map((p) => [p[0], p[1] + 1.2]), 0.8, 0.8, rgba(pal.roadShade, 0.8), 0.7, s + h + 2, 0.3);
      }
    }
    for (let s = start; s < s1 + 9; s += 9) {
      const x = this.toX(s, game);
      const y = baseY(s);
      if (x < -20 || x > VW + 20) continue;
      ctx.strokeStyle = rgba(pal.shadow, 0.32);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 1, y - 39);
      ctx.lineTo(x - 4, y + 2);
      ctx.stroke();
      brushRibbon(ctx, [[x, y], [x - 1, y - 22], [x - 2, y - 42]], 5.6, 4.8, pal.inkSoft, 0.55, s, 0.5);
      brushRibbon(ctx, [[x, y], [x - 1, y - 22], [x - 2, y - 42]], 4.4, 3.6, pal.white, 0.98, s + 1, 0.5);
      brushRibbon(ctx, [[x - 1, y], [x - 1, y - 21]], 1.2, 1, rgba(pal.roadShade, 0.5), 0.6, s + 2, 0.2);
      ctx.fillStyle = pal.inkSoft;
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 42, 3.2, 1.2, 0, 0, TAU);
      ctx.fill();
    }
  }

  _drawRoad(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    const s0 = r.s - HERO_SCREEN_X / PX - 4;
    const s1 = r.s + (VW - HERO_SCREEN_X) / PX + 6;
    // gaps first: the sea shines at the bottom of the broken coast
    for (const g of game.track.gaps) {
      if (g.s + g.w < s0 - 2) continue;
      if (g.s > s1 + 2) break;
      const x0 = Math.max(-30, this.toX(g.s, game));
      const x1 = Math.min(VW + 30, this.toX(g.s + g.w, game));
      if (x1 < -20 || x0 > VW + 20) continue;
      const top = Math.min(this.groundAt(g.s, game), this.groundAt(g.s + g.w, game));
      const grad = ctx.createLinearGradient(0, top, 0, 760);
      grad.addColorStop(0, pal.seaMid);
      grad.addColorStop(0.22, pal.seaDeep);
      grad.addColorStop(0.62, mixHex(pal.seaDeep, pal.ink, 0.55));
      grad.addColorStop(1, pal.ink);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x0, top);
      ctx.lineTo(x1, top);
      ctx.lineTo(x1, 760);
      ctx.lineTo(x0, 760);
      ctx.closePath();
      ctx.fill();
      // current lines and glints in the broken water
      for (let i = 0; i < 18; i++) {
        const yy = top + 8 + Math.pow(hash2(i, 7), 1.6) * 130;
        const xx = lerp(x0 + 8, x1 - 8, hash2(i, 11));
        const len = 12 + hash2(i, 13) * (x1 - x0) * 0.4;
        ctx.globalAlpha = 0.12 + hash2(i, 17) * 0.25;
        ctx.strokeStyle = i % 3 ? pal.seaGlint : pal.seaLight;
        ctx.lineWidth = 0.8 + hash2(i, 19) * 1.8;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.quadraticCurveTo(xx + len * 0.5, yy - 1.2, xx + len, yy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // a painted earth lip, and foam breaking around the stones
      for (const x of [x0, x1]) {
        const side = x === x0 ? 1 : -1;
        ctx.fillStyle = mixHex(pal.roadShade, pal.warmShadow, 0.3);
        ctx.beginPath();
        ctx.moveTo(x, top - 4);
        ctx.lineTo(x + side * 15, top + 4);
        ctx.lineTo(x + side * 12, 760);
        ctx.lineTo(x, 760);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, top - 4);
        ctx.lineTo(x + side * 15, top + 4);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          softDab(ctx, x + side * (6 + hash2(i, 3) * 14), top + 2 + hash2(i, 5) * 10, 9 + hash2(i, 9) * 12, 2, 0, pal.white, 0.18);
        }
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x + side * 4, top - 2);
        for (let k = 1; k < 8; k++) ctx.lineTo(x + side * (4 + (k % 2 ? 5 : -2) + hash2(k, 13) * 3), top + k * 17);
        ctx.stroke();
      }
    }
    // road intervals between gaps
    const cuts = [];
    for (const g of game.track.gaps) {
      const a = this.toX(g.s, game);
      const b = this.toX(g.s + g.w, game);
      if (b > -40 && a < VW + 40) cuts.push([a, b]);
    }
    cuts.sort((a, b) => a[0] - b[0]);
    const ranges = [];
    let cursor = -30;
    for (const [a, b] of cuts) {
      if (a > cursor) ranges.push([cursor, Math.max(cursor, a)]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < VW + 30) ranges.push([cursor, VW + 30]);
    for (const [x0, x1] of ranges) {
      if (x1 - x0 < 2) continue;
      this._drawRoadRange(x0, x1, game, pal);
    }
    // fence-post shadows fall across the warm road
    const firstPost = Math.ceil((r.s - HERO_SCREEN_X / PX - 3) / 9) * 9;
    for (let s = firstPost; s < r.s + (VW - HERO_SCREEN_X) / PX + 4; s += 9) {
      const x = this.toX(s, game);
      if (x < -30 || x > VW + 30) continue;
      softDab(ctx, x + 24, this.groundAt(s, game) + 8, 28, 3.4, 0.06, pal.shadow, 0.16);
    }
    // a thin drifting veil of wind
    const wind = ctx.createLinearGradient(0, 540, 0, 610);
    wind.addColorStop(0, rgba(pal.white, 0));
    wind.addColorStop(0.5, rgba(pal.white, 0.025));
    wind.addColorStop(1, rgba(pal.white, 0));
    ctx.fillStyle = wind;
    ctx.fillRect(0, 540, VW, 70);
  }

  _drawRoadRange(x0, x1, game, pal) {
    const ctx = this.ctx;
    if (x1 < -20 || x0 > VW + 20) return;
    const pts = [];
    const step = 7;
    for (let x = x0; x <= x1 + step; x += step) {
      const s = game.r.s + (x - HERO_SCREEN_X) / PX;
      pts.push([x, this.groundAt(s, game)]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.lineTo(x1, 760);
    ctx.lineTo(x0, 760);
    ctx.closePath();
    const topY = Math.min(...pts.map((p) => p[1]));
    const g = ctx.createLinearGradient(0, topY, 0, 740);
    g.addColorStop(0, pal.roadLight);
    g.addColorStop(0.26, pal.road);
    g.addColorStop(0.72, pal.road);
    g.addColorStop(1, mixHex(pal.roadShade, pal.shadow, 0.32));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // long pale brush marks follow the road surface
    for (let i = 0; i < 58; i++) {
      const x = lerp(x0, x1, hash2(i, 3));
      const y = topY + 8 + hash2(i, 5) * 150;
      ctx.globalAlpha = 0.08 + hash2(i, 7) * 0.2;
      ctx.strokeStyle = hash2(i, 11) < 0.55 ? pal.roadLight : pal.roadShade;
      ctx.lineWidth = 1.4 + hash2(i, 13) * 7;
      ctx.beginPath();
      ctx.moveTo(x - 25 - hash2(i, 17) * 50, y);
      ctx.quadraticCurveTo(x, y - 2, x + 30 + hash2(i, 19) * 60, y + 1);
      ctx.stroke();
    }
    // two worn wheel tracks, soft and warm, following the road's undulation
    ctx.lineCap = 'round';
    for (const off of [42, 93]) {
      ctx.strokeStyle = rgba(pal.roadShade, 0.16);
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 22) {
        const s = game.r.s + (x - HERO_SCREEN_X) / PX;
        const yy = this.groundAt(s, game) + off + Math.sin(s * 0.7) * 1.2;
        if (x === x0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
      ctx.strokeStyle = rgba(pal.roadLight, 0.09);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // moss and grass spilling onto the edge
    for (let i = 0; i < 16; i++) {
      const x = lerp(x0, x1, hash2(i, 61));
      const y = topY + 24 + hash2(i, 67) * 40;
      softDab(ctx, x, y, 7 + hash2(i, 71) * 18, 2 + hash2(i, 73) * 5, 0, pal.grassDark, 0.1 + hash2(i, 79) * 0.12);
    }
    // pebbles and small cracks
    for (let i = 0; i < 42; i++) {
      const x = lerp(x0, x1, hash2(i, 23));
      const y = topY + 16 + hash2(i, 29) * 130;
      ctx.globalAlpha = 0.18 + hash2(i, 31) * 0.28;
      ctx.fillStyle = hash2(i, 37) < 0.5 ? pal.roadShade : pal.roadInk;
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + hash2(i, 41) * 2.2, 0.6 + hash2(i, 43) * 1.2, hash2(i, 47) * PI, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const x = lerp(x0, x1, hash2(i, 53));
      const y = topY + 34 + hash2(i, 59) * 90;
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = pal.roadInk;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8, y + 3);
      ctx.lineTo(x + 13, y + 13);
      ctx.stroke();
    }
    // a pale gravel shoulder at the bottom
    const gravel = ctx.createLinearGradient(0, topY + 116, 0, topY + 154);
    gravel.addColorStop(0, rgba(pal.roadShade, 0));
    gravel.addColorStop(1, rgba(pal.roadShade, 0.3));
    ctx.fillStyle = gravel;
    ctx.fillRect(x0, topY + 110, x1 - x0, 60);
    ctx.globalAlpha = 1;
    // wheel-worn center light
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = pal.roadLight;
    ctx.beginPath();
    ctx.moveTo(x0, topY + 34);
    for (let x = x0; x <= x1; x += 20) ctx.lineTo(x, topY + 42 + Math.sin(x * 0.01) * 6);
    ctx.lineTo(x1, topY + 88);
    for (let x = x1; x >= x0; x -= 20) ctx.lineTo(x, topY + 78 + Math.sin(x * 0.013) * 5);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    // the top lip is the lightest line in the frame
    ctx.strokeStyle = pal.roadInk;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.strokeStyle = pal.roadLight;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1] + 2);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1] + 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // a soft shadow below the lip
    const sh = ctx.createLinearGradient(0, topY + 4, 0, topY + 24);
    sh.addColorStop(0, rgba(pal.shadow, 0.16));
    sh.addColorStop(1, rgba(pal.shadow, 0));
    ctx.fillStyle = sh;
    ctx.fillRect(x0, topY + 3, x1 - x0, 24);
  }

  _drawRoadGrass(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    const s0 = r.s - HERO_SCREEN_X / PX;
    const s1 = r.s + (VW - HERO_SCREEN_X) / PX;
    const n = Math.floor(95 * this.q.grass);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const s = s0 + (i / n) * (s1 - s0) + hash2(i, 5) * 0.5;
      const x = this.toX(s, game);
      if (x < -10 || x > VW + 10) continue;
      const y = this.groundAt(s, game) + 1;
      const h = (5 + hash2(i, 9) * 15) * (0.7 + 0.6 * this.q.grass);
      const lean = -0.25 + hash2(i, 11) * 0.55 + Math.sin(game.t * 2 + i) * 0.05;
      const c = hash2(i, 13) < 0.45 ? pal.grassDark : hash2(i, 15) < 0.5 ? pal.grass : pal.grassLight;
      ctx.globalAlpha = 0.55 + hash2(i, 17) * 0.3;
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.9 + hash2(i, 19) * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * h * 0.3, y - h * 0.6, x + lean * h, y - h);
      ctx.stroke();
      if (hash2(i, 23) < 0.07) {
        ctx.fillStyle = hash2(i, 29) < 0.5 ? pal.flowerWarm : pal.flower;
        ctx.beginPath();
        ctx.arc(x + lean * h, y - h, 1.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawWorldObjects(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    const x0 = -80;
    const x1 = VW + 80;
    // small hand-painted mile boards every 100 m; the road should feel surveyed
    const firstBoard = Math.ceil((r.s - 2) / 100) * 100;
    for (let m = firstBoard; m < r.s + 44; m += 100) {
      if (m <= 0) continue;
      const x = this.toX(m, game);
      if (x < -40 || x > VW + 40) continue;
      const y = this.groundAt(m, game) - 3;
      softDab(ctx, x + 2, y + 1, 14, 3, 0, 'rgba(49,38,54,1)', 0.22);
      brushRibbon(ctx, [[x, y], [x - 1, y - 25]], 3.2, 2.7, pal.inkSoft, 0.85, m, 0.4);
      brushRibbon(ctx, [[x, y], [x - 1, y - 25]], 2.4, 2, pal.cream, 0.9, m + 1, 0.4);
      ctx.fillStyle = mixHex(pal.roadLight, pal.white, 0.4);
      ctx.strokeStyle = rgba(pal.ink, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 40);
      ctx.lineTo(x + 14, y - 40);
      ctx.lineTo(x + 12, y - 25);
      ctx.lineTo(x - 12, y - 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.uiInk;
      ctx.font = '8px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m), x, y - 32);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    // props behind the play line
    for (const p of game.track.props) {
      const s = p.s;
      if (s < r.s - 25) continue;
      if (s > r.s + 52) break;
      const x = this.toX(s, game);
      if (x < x0 || x > x1) continue;
      if (p.kind === 'tuft' || p.kind === 'flowers') continue;
      const y = this.groundAt(s, game);
      drawProp(ctx, p, x, y, game.t, pal);
    }
    // lost siblings wait at the verge until they are seen
    for (const re of game.track.rescues) {
      if (re.rescued) continue;
      if (re.s < r.s - 20) continue;
      if (re.s > r.s + 44) break;
      const x = this.toX(re.s, game);
      if (x < -80 || x > VW + 100) continue;
      softDab(ctx, x, this.groundAt(re.s, game) - 8, 38, 26, 0, pal.flowerWarm, 0.12);
      drawLostPelican(ctx, x + 22, this.groundAt(re.s, game), game.t, re.index, pal);
      if (Math.abs(re.s - r.s) < 14) {
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = pal.flowerWarm;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x + 20, this.groundAt(re.s, game) - 115, 26 + Math.sin(game.t * 3) * 2, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    // obstacles
    for (const o of game.track.obstacles) {
      if (o.s + o.w < r.s - 16) continue;
      if (o.s > r.s + 44) break;
      const x = this.toX(o.s, game);
      if (x + o.w * PX < -40 || x > VW + 40) continue;
      drawObstacle(ctx, o, x, this.groundAt(o.s, game), game.t, pal);
    }
    // pickups
    for (const p of game.track.pickups) {
      if (p.taken) continue;
      if (p.s < r.s - 14) continue;
      if (p.s > r.s + 44) break;
      const x = this.toX(p.s, game);
      if (x < -40 || x > VW + 40) continue;
      const y = this.groundAt(p.s, game) - p.y * PX;
      if (p.kind === 'fish') drawFish(ctx, x, y, game.t, p.phase, pal, false);
      else if (p.kind === 'golden') drawFish(ctx, x, y, game.t, p.phase, pal, true);
      else if (p.kind === 'feather') drawFeather(ctx, x, y, game.t, p.phase, pal, 1.15);
    }
  }

  _drawFollowers(game, pal) {
    const rescued = game.track.rescues.filter((r) => r.rescued).slice(-4);
    for (let i = rescued.length - 1; i >= 0; i--) {
      const d = (i + 1) * 0.95;
      const x = this.toX(game.r.s - d, game);
      const y = this.groundAt(game.r.s - d, game);
      if (x < -80) continue;
      drawFollower(this.ctx, x, y, game.t, i, pal, rescued[i].id);
    }
  }

  _drawHero(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    const x = HERO_SCREEN_X;
    const y = this.groundAt(r.s, game);
    ctx.save();
    ctx.translate(x, y);
    const slope = game.track.slopeAt(r.s);
    drawHero(ctx, r, game.t, pal, { slope, shadowY: 6 });
    // joy: a small warm halo and a musical note, not a HUD element
    if (r.joyT > 0) {
      const a = clamp(r.joyT / 0.8, 0, 1);
      softDab(ctx, 0, -150, 90, 70, 0, pal.flowerWarm, a * 0.08);
    }
    ctx.restore();
  }

  _drawForeground(game, pal) {
    const ctx = this.ctx;
    const r = game.r;
    // a few animated blades on the very front edge, below the wheels
    const n = Math.floor(40 * this.q.grass);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const s = r.s - 2 + (i / n) * 20 + hash2(i, 5) * 0.4;
      const x = this.toX(s, game);
      if (x < -20 || x > VW + 20) continue;
      const base = this.groundAt(s, game) + 122 + hash2(i, 9) * 36;
      const h = 12 + hash2(i, 11) * 34;
      const lean = -0.45 + hash2(i, 13) * 0.5 + Math.sin(game.t * 1.8 + i * 0.4) * 0.05;
      ctx.globalAlpha = 0.35 + hash2(i, 17) * 0.25;
      ctx.strokeStyle = hash2(i, 19) < 0.5 ? pal.grassDark : pal.grass;
      ctx.lineWidth = 1.3 + hash2(i, 23) * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + lean * h * 0.3, base - h * 0.55, x + lean * h, base - h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // loose feathers from the title drift in the foreground
    if (game.state === 'title') {
      for (let i = 0; i < 3; i++) drawLooseFeather(ctx, 970 + i * 37, 210 + i * 34, game.t, i, pal, 0.8);
    }
  }

  _drawAtmosphere(game, pal) {
    const ctx = this.ctx;
    const n = pal.night || 0;
    if (n > 0.02) {
      const g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, `rgba(10,16,38,${0.26 * n})`);
      g.addColorStop(0.5, `rgba(25,24,54,${0.1 * n})`);
      g.addColorStop(1, `rgba(10,12,28,${0.24 * n})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
    // warm light pooling at the horizon
    if (pal.sunset > 0.02 && this.patterns) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(760, 322, 0, 760, 322, 500);
      g.addColorStop(0, `rgba(255,194,113,${0.08 * pal.sunset})`);
      g.addColorStop(1, 'rgba(255,194,113,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }
  }

  _drawPost(ctx, game, pal) {
    if (!this.patterns) return;
    // paper tooth and film grain: very low opacity, but they unify every mark
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = this.patterns.paper;
    ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.055;
    const gi = (Math.floor(game.t * 12) % 3 + 3) % 3;
    ctx.fillStyle = this.patterns.grain[gi];
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
    // vignette
    if (this.patterns.vignette) {
      ctx.globalAlpha = 0.94;
      ctx.drawImage(this.patterns.vignette, 0, 0, VW, VH);
      ctx.globalAlpha = 1;
    }
    // a warm/cool grade that keeps the middle values intact
    if (pal.night > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.24 * pal.night;
      ctx.fillStyle = '#4b4f74';
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }
  }

  _capture() {
    const v = this.view;
    if (!v || !this.canvas) return;
    const c = this.platform.createCanvas(960, 540);
    const x = c.getContext('2d');
    const sx = v.ox * v.dprCap;
    const sy = v.oy * v.dprCap;
    const sw = VW * v.scale * v.dprCap;
    const sh = VH * v.scale * v.dprCap;
    try {
      x.drawImage(this.canvas, sx, sy, sw, sh, 0, 0, 960, 540);
      this.snapshot = c;
    } catch {
      this.snapshot = c;
    }
  }
}

export { HERO_SCREEN_X, BASE_GROUND, PX };
