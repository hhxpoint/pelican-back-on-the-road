import { TAU, PI, clamp, lerp, hash2, makeRng, smooth, ellipse, catmullRom } from '../core/math.js';
import { mixHex, rgba } from './palette.js';

// ─────────────────────────────────────────────────────────────────────────────
// A small gouache toolkit. It is deliberately not a sprite loader: every mark
// is a brush decision made once at boot and baked into a strip. Runtime painting
// only composites those strips and adds live grass, glints and weather.
// ─────────────────────────────────────────────────────────────────────────────
let MK = null;
export function initPaint(platform) {
  MK = (w, h) => platform.createCanvas(w, h);
}
function cv(w, h) {
  const c = MK(w, h);
  const x = c.getContext('2d');
  x.lineCap = 'round';
  x.lineJoin = 'round';
  return { c, x };
}

const sprites = new Map();
function colorRgb(color) {
  if (color[0] === '#') {
    const h = color.slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const m = color.match(/\d+(\.\d+)?/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [200, 200, 200];
}
function softSprite(color) {
  let s = sprites.get(color);
  if (s) return s;
  const { c, x } = cv(64, 64);
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  const rgb = colorRgb(color);
  const q = `${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0}`;
  g.addColorStop(0, `rgba(${q},1)`);
  g.addColorStop(0.42, `rgba(${q},.9)`);
  g.addColorStop(0.72, `rgba(${q},.36)`);
  g.addColorStop(0.9, `rgba(${q},.08)`);
  g.addColorStop(1, `rgba(${q},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}

export function softDab(ctx, x, y, rx, ry, rot, color, alpha = 1) {
  const s = softSprite(color);
  if (rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.drawImage(s, -rx, -ry, rx * 2, ry * 2);
    ctx.restore();
  } else {
    ctx.globalAlpha = alpha;
    ctx.drawImage(s, x - rx, y - ry, rx * 2, ry * 2);
  }
  ctx.globalAlpha = 1;
}

export function wash(ctx, x, y, w, h, top, bottom, seed = 1, blots = 80) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  const r = makeRng(seed);
  const col = mixHex(top[0] === '#' ? top : '#ffffff', bottom[0] === '#' ? bottom : '#ffffff', 0.55);
  for (let i = 0; i < blots; i++) {
    const u = r();
    const v = r();
    softDab(ctx, x + u * w, y + v * h, 20 + r() * w * 0.08, 4 + r() * h * 0.04, (r() - 0.5) * 0.3, col, 0.05 + r() * 0.06);
  }
}

export function brushRibbon(ctx, pts, w0, w1, color, alpha = 1, seed = 1, wob = 1) {
  if (!pts || pts.length < 2) return;
  const n = pts.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const t = i / (n - 1);
    const w = lerp(w0, w1, t) * (1 + wob * 0.12 * Math.sin(i * 1.7 + seed)) * 0.5;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function wobbleLine(pts, seed, amp = 0.7) {
  return pts.map((p, i) => [p[0] + (hash2(i, seed) - 0.5) * amp, p[1] + (hash2(i, seed + 9) - 0.5) * amp]);
}

export function inkStroke(ctx, pts, width, color, alpha = 0.9, seed = 1) {
  brushRibbon(ctx, wobbleLine(pts, seed, width * 0.18), width, width * 0.82, color, alpha, seed, 0.4);
}

export function contour(ctx, pts, color, width = 2, alpha = 0.9, seed = 1) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i) ctx.lineTo(pts[i][0], pts[i][1]);
    else ctx.moveTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function blade(ctx, x, y, h, lean, width, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * h * 0.28, y - h * 0.58, x + lean * h, y - h);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function grassClump(ctx, x, y, r, pal, n = 22, size = 1, seed = 1) {
  const rng = makeRng(seed);
  const ramp = [pal.grassDark, pal.grass, pal.grassLight, pal.fieldLight];
  for (let i = 0; i < n; i++) {
    const dx = (rng() - 0.5) * r * 2;
    const h = (18 + rng() * 56) * size * (0.4 + 0.9 * (1 - Math.abs(dx) / r));
    const lean = dx / Math.max(12, r) * 0.7 + (rng() - 0.5) * 0.45;
    const col = ramp[(rng() * ramp.length) | 0];
    blade(ctx, x + dx, y + rng() * 5, h, lean, (1.4 + rng() * 2.8) * size, col, 0.55 + rng() * 0.4);
  }
}

export function flowers(ctx, x, y, r, pal, n = 10, seed = 1, size = 1) {
  const rng = makeRng(seed);
  const cols = [pal.flower, pal.flower, pal.flowerWarm, pal.flowerPink, pal.white];
  for (let i = 0; i < n; i++) {
    const fx = x + (rng() - 0.5) * r * 2;
    const fy = y - rng() * r * 0.7;
    const s = (2.5 + rng() * 4) * size;
    const c = cols[(rng() * cols.length) | 0];
    ctx.fillStyle = c;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + rng() * 0.2;
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * s * 0.7, fy + Math.sin(a) * s * 0.55, s * 0.8, s * 0.42, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = pal.flowerWarm;
    ctx.beginPath();
    ctx.arc(fx, fy, s * 0.28, 0, TAU);
    ctx.fill();
  }
}

function tree(ctx, x, y, h, pal, seed, o = {}) {
  const rng = makeRng(seed);
  const spread = o.spread || 0.58;
  const lean = (rng() - 0.5) * 0.12;
  const trunkTop = [x + lean * h * 0.45, y - h * 0.55];
  ctx.strokeStyle = pal.inkSoft;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = Math.max(2, h * 0.017);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * h * 0.2, y - h * 0.3, trunkTop[0], trunkTop[1]);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, h * 0.008);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(trunkTop[0], trunkTop[1] + i * h * 0.06);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * h * 0.25, y - h * (0.55 + i * 0.06), x + (rng() - 0.5) * h * spread, y - h * (0.6 + rng() * 0.22));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const clumps = o.clumps || 5;
  for (let i = 0; i < clumps; i++) {
    const cx = x + (rng() - 0.5) * h * spread * 1.4;
    const cy = y - h * (0.58 + rng() * 0.3);
    const rx = h * (0.12 + rng() * 0.14);
    const ry = rx * (0.65 + rng() * 0.3);
    // shadowed base, then two lit passes
    for (let k = 0; k < 12; k++) softDab(ctx, cx + (rng() - 0.5) * rx * 1.7, cy + (rng() - 0.2) * ry * 1.3, rx * 0.8, ry * 0.7, (rng() - 0.5) * 0.8, pal.grassDark, 0.25);
    for (let k = 0; k < 14; k++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng());
      softDab(ctx, cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, rx * 0.62, ry * 0.55, 0, k < 8 ? pal.grass : pal.midLand, 0.5);
    }
    for (let k = 0; k < 8; k++) {
      const a = -PI * (0.15 + rng() * 0.7);
      softDab(ctx, cx + Math.cos(a) * rx * 0.7, cy + Math.sin(a) * ry * 0.65, rx * 0.38, ry * 0.28, 0, k < 4 ? pal.grassLight : pal.fieldLight, 0.6);
    }
  }
}

function tinyHouse(ctx, x, y, w, h, pal, seed) {
  const rng = makeRng(seed);
  ctx.fillStyle = mixHex(pal.white, pal.road, 0.18 + rng() * 0.12);
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = mixHex(pal.roadShade, pal.white, 0.25);
  ctx.fillRect(x - w / 2, y - h, w * 0.34, h);
  ctx.fillStyle = rng() < 0.7 ? pal.roof : pal.brass;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - w * 0.12, y - h);
  ctx.lineTo(x, y - h - h * 0.55 - (rng() < 0.5 ? h * 0.2 : 0));
  ctx.lineTo(x + w / 2 + w * 0.12, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.roofDark;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.globalAlpha = 1;
  const nw = Math.max(1, Math.round(w / 7));
  for (let i = 0; i < nw; i++) {
    const wx = x - w / 2 + (i + 0.6) * (w / nw);
    const wy = y - h * 0.62;
    ctx.fillStyle = rng() < 0.28 ? pal.window : mixHex(pal.inkSoft, pal.skyLow, 0.35);
    ctx.fillRect(wx - w * 0.035, wy, w * 0.07, h * 0.18);
  }
  // one brush mark, so it reads painted rather than vector-cut
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = pal.roadShade;
  ctx.fillRect(x - w / 2, y - 1, w, 1.2);
  ctx.globalAlpha = 1;
}

function sailboat(ctx, x, y, s, pal) {
  ctx.fillStyle = pal.boat;
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, y - 9 * s);
  ctx.lineTo(x + 9 * s, y - 9 * s);
  ctx.lineTo(x + 5 * s, y - 4 * s);
  ctx.lineTo(x - 4 * s, y - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mixHex(pal.boat, pal.white, 0.4);
  ctx.beginPath();
  ctx.moveTo(x, y - 25 * s);
  ctx.lineTo(x + 1.5 * s, y - 10 * s);
  ctx.lineTo(x - 7 * s, y - 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.inkSoft;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y - 3 * s);
  ctx.quadraticCurveTo(x, y + 1 * s, x + 11 * s, y - 3 * s);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function mass(ctx, top, bottom, x0, x1, fill, step = 8) {
  ctx.beginPath();
  ctx.moveTo(x0, bottom(x0));
  for (let x = x0; x <= x1; x += step) ctx.lineTo(x, top(x));
  ctx.lineTo(x1, top(x1));
  for (let x = x1; x >= x0; x -= step * 2) ctx.lineTo(x, bottom(x));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintMassTexture(ctx, top, bottom, x0, x1, pal, seed, n, opts = {}) {
  const rng = makeRng(seed);
  const ramp = opts.ramp || [pal.midLandShade, pal.midLand, pal.midLandLight, pal.fieldLight];
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, rng());
    const t = top(x);
    const b = bottom(x);
    if (b <= t) continue;
    const y = lerp(t, b, Math.pow(rng(), 0.7));
    const v = rng();
    const c = ramp[(v * ramp.length) | 0];
    const len = (opts.len || 18) * (0.5 + rng() * 1.3);
    const w = (opts.wid || 4) * (0.5 + rng());
    const a = (opts.dir || -0.4) + (rng() - 0.5) * (opts.wobble || 0.6);
    ctx.globalAlpha = 0.24 + rng() * (opts.alpha || 0.45);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2);
    ctx.quadraticCurveTo(x + Math.sin(a) * 2, y - Math.cos(a) * 2, x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ─── cloud strip ─────────────────────────────────────────────────────────────
function cumulus(ctx, cx, base, w, h, pal, seed) {
  const rng = makeRng(seed);
  const lobes = [];
  const rows = 3 + ((h / 55) | 0);
  const n = 18 + ((w / 26) | 0);
  for (let i = 0; i < n; i++) {
    const u = Math.pow(rng(), 0.72);
    const spread = w * 0.48 * (1 - u * 0.72);
    const x = cx + (rng() * 2 - 1) * spread;
    const y = base - h * (0.18 + u * 0.75) + (rng() - 0.5) * h * 0.1;
    const r = Math.min(w, h) * (0.12 + rng() * 0.18) * (1 - u * 0.28);
    lobes.push({ x, y, r, u });
  }
  for (let i = 0; i < rows; i++) {
    const u = i / rows;
    for (let k = 0; k < 4; k++) lobes.push({ x: cx - w * 0.48 + rng() * w * 0.96, y: base - (1 - u) * h * 0.14, r: w * (0.08 + rng() * 0.08), u: 0.1 });
  }
  lobes.sort((a, b) => a.y - b.y);
  // deep violet belly: the volume that makes the sunlit crown sing
  for (const L of lobes) softDab(ctx, L.x + w * 0.004, L.y + L.r * 0.34, L.r * 1.18, L.r * 0.94, 0, pal.cloudShade, 0.42);
  for (const L of lobes) softDab(ctx, L.x + w * 0.005, L.y + L.r * 0.18, L.r * 0.92, L.r * 0.74, 0, pal.cloudDeep, 0.2);
  // A crisp painted core, not just a pile of radial gradients. The soft
  // passes above and below then give the lobe a wet-in-wet edge.
  for (const L of lobes) {
    const cx = L.x - L.r * 0.08;
    const cy = L.y - L.r * 0.16;
    const g = ctx.createRadialGradient(cx - L.r * 0.18, cy - L.r * 0.28, L.r * 0.08, cx, cy, L.r * 1.02);
    g.addColorStop(0, pal.cloudHi);
    g.addColorStop(0.42, pal.cloudLight);
    g.addColorStop(0.8, pal.cloudMid);
    g.addColorStop(1, pal.cloudShade);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, L.r * 1.01, L.r * 0.9, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // body in three light passes
  for (let pass = 0; pass < 3; pass++) {
    for (const L of lobes) {
      if (pass === 1 && rng() < 0.18) continue;
      const r = L.r * (1 + pass * 0.02);
      const ox = -r * 0.14;
      const oy = -r * 0.25 - pass * r * 0.035;
      const col = pass === 0 ? pal.cloudMid : pass === 1 ? pal.cloudLight : pal.cloudHi;
      softDab(ctx, L.x + ox, L.y + oy, r * 1.02, r * 0.88, 0, col, pass === 0 ? 0.82 : pass === 1 ? 0.68 : 0.66);
    }
  }
  // sunlit rim, dry-brushed
  const rng2 = makeRng(seed + 99);
  for (let i = 0; i < 54; i++) {
    const L = lobes[(rng2() * lobes.length) | 0];
    const a = -PI * (0.12 + rng2() * 0.72);
    const x = L.x + Math.cos(a) * L.r * 0.9;
    const y = L.y + Math.sin(a) * L.r * 0.8;
    ctx.globalAlpha = 0.28 + rng2() * 0.5;
    ctx.strokeStyle = pal.cloudHi;
    ctx.lineWidth = 1.1 + rng2() * 3.8;
    ctx.beginPath();
    ctx.moveTo(x - 10 * rng2(), y + 2);
    ctx.quadraticCurveTo(x, y - 5, x + 14 * rng2(), y + 1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // wispy, broken base: cloud bottoms should dissolve, not sit on a shelf
  for (let i = 0; i < 18; i++) {
    const x = cx - w * 0.48 + rng() * w * 0.96;
    softDab(ctx, x, base + (rng() - 0.3) * 9, 20 + rng() * 54, 7 + rng() * 8, 0, rng() < 0.6 ? pal.cloudShade : pal.cloudMid, 0.1 + rng() * 0.14);
  }
  for (let i = 0; i < 12; i++) {
    const x = cx - w * 0.4 + rng() * w * 0.8;
    softDab(ctx, x, base - 4 - rng() * 10, 30 + rng() * 70, 10 + rng() * 12, 0, pal.cloudLight, 0.12);
  }
  // Final volume pass, clipped to this cloud and source-atop so the violet
  // underside and cream crown only touch paint that is already there.
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w * 0.62, base - h * 1.18, w * 1.24, h * 1.24);
  ctx.clip();
  ctx.globalCompositeOperation = 'source-atop';
  const under = ctx.createLinearGradient(0, base - h * 0.52, 0, base + 10);
  under.addColorStop(0, rgba(pal.cloudShade, 0));
  under.addColorStop(0.7, rgba(pal.cloudShade, 0.2));
  under.addColorStop(1, rgba(pal.cloudDeep, 0.42));
  ctx.fillStyle = under;
  ctx.fillRect(cx - w * 0.62, base - h * 0.55, w * 1.24, h * 0.62);
  const crown = ctx.createRadialGradient(cx - w * 0.16, base - h * 0.76, 0, cx - w * 0.12, base - h * 0.64, w * 0.55);
  crown.addColorStop(0, rgba(pal.cloudHi, 0.32));
  crown.addColorStop(0.55, rgba(pal.cloudHi, 0.06));
  crown.addColorStop(1, rgba(pal.cloudHi, 0));
  ctx.fillStyle = crown;
  ctx.fillRect(cx - w * 0.62, base - h * 1.1, w * 1.24, h * 0.9);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

export function makeCloudStrip(platform, w, h, pal, seed = 1) {
  const { c, x } = cv(w, h);
  const rng = makeRng(seed);
  // Keep every cluster inside the strip so tiles meet in open sky, never
  // through a cloud. Three big cumuli and a few low wisps leave room to breathe.
  cumulus(x, w * 0.19, h * 0.84, w * 0.22, h * 0.58, pal, seed + 3);
  cumulus(x, w * 0.48, h * 0.9, w * 0.26, h * 0.7, pal, seed + 4);
  cumulus(x, w * 0.78, h * 0.86, w * 0.18, h * 0.44, pal, seed + 5);
  // the low, soft fringe near the horizon
  for (let i = 0; i < 5; i++) {
    const cx = w * (0.31 + i * 0.1 + (rng() - 0.5) * 0.03);
    cumulus(x, cx, h * (0.9 + rng() * 0.03), w * (0.08 + rng() * 0.05), h * (0.12 + rng() * 0.08), { ...pal, cloudMid: pal.cloudLight, cloudShade: pal.cloudMid }, seed + 20 + i);
  }
  // a veil just above the horizon, painted with a dry brush
  const rg = makeRng(seed + 61);
  for (let i = 0; i < 28; i++) {
    const cx = w * (0.04 + rg() * 0.92);
    softDab(x, cx, h * (0.83 + rg() * 0.08), 60 + rg() * 150, 4 + rg() * 7, 0, rg() < 0.5 ? pal.cloudLight : pal.cloudMid, 0.08 + rg() * 0.08);
  }
  return c;
}

// ─── far strip: sea, headland, town, lighthouse, tower ──────────────────────
export function makeFarStrip(platform, w, h, pal, seed = 7) {
  const { c: canvas, x } = cv(w, h);
  const rng = makeRng(seed);
  const hz = h * 0.17;
  const horizon = hz + 2;
  // sea
  const sea = x.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, pal.seaLight);
  sea.addColorStop(0.09, pal.seaMid);
  sea.addColorStop(0.55, pal.seaMid);
  sea.addColorStop(1, pal.seaDeep);
  x.fillStyle = sea;
  x.beginPath();
  x.moveTo(0, horizon);
  x.lineTo(w, horizon);
  x.lineTo(w, h);
  x.lineTo(0, h);
  x.closePath();
  x.fill();
  // long horizontal brush marks
  for (let i = 0; i < 500; i++) {
    const y = horizon + Math.pow(rng(), 1.8) * (h - horizon);
    const len = 40 + rng() * 220 * (0.4 + (y - horizon) / h);
    const x0 = rng() * w;
    x.globalAlpha = 0.12 + rng() * 0.3;
    x.strokeStyle = rng() < 0.45 ? pal.seaGlint : pal.seaMid;
    x.lineWidth = 0.8 + rng() * 2.2;
    x.beginPath();
    x.moveTo(x0, y);
    x.quadraticCurveTo(x0 + len * 0.5, y - 1.5, x0 + len, y);
    x.stroke();
  }
  x.globalAlpha = 1;
  // broad, slow swells, then whitecaps and the sun's path
  for (let i = 0; i < 22; i++) {
    const yy = horizon + Math.pow(rng(), 1.1) * (h - horizon) * 0.95;
    const xx = rng() * w;
    const len = 150 + rng() * 520;
    x.globalAlpha = 0.06 + rng() * 0.09;
    x.fillStyle = rng() < 0.55 ? pal.seaDeep : pal.seaLight;
    x.beginPath();
    x.ellipse(xx, yy, len, 5 + rng() * 10, 0.01, 0, TAU);
    x.fill();
  }
  for (let i = 0; i < 140; i++) {
    const yy = horizon + Math.pow(rng(), 1.5) * (h - horizon) * 0.9;
    const xx = rng() * w;
    const len = 6 + rng() * 38;
    x.globalAlpha = 0.14 + rng() * 0.35;
    x.strokeStyle = pal.white;
    x.lineWidth = 0.8 + rng() * 1.2;
    x.beginPath();
    x.moveTo(xx, yy);
    x.quadraticCurveTo(xx + len * 0.4, yy - 1.5, xx + len, yy);
    x.stroke();
  }
  x.globalAlpha = 1;
  // sun path
  const sx = w * 0.66;
  for (let i = 0; i < 120; i++) {
    const y = horizon + Math.pow(rng(), 1.5) * h * 0.62;
    const spread = 8 + (y - horizon) * 0.42;
    const cx = sx + (rng() - 0.5) * spread * 2.4;
    x.globalAlpha = 0.2 + rng() * 0.7;
    x.strokeStyle = pal.seaGlint;
    x.lineWidth = 0.8 + rng() * 2.6;
    x.beginPath();
    x.moveTo(cx - 2 - rng() * 14, y);
    x.lineTo(cx + 2 + rng() * 14, y - 0.4);
    x.stroke();
  }
  x.globalAlpha = 1;
  // horizon haze
  x.fillStyle = rgba(pal.skyHaze, 0.24);
  x.fillRect(0, horizon - 3, w, 9);

  // A small skerry off the point.
  const skerry = (u) => horizon - h * 0.048 * Math.pow(Math.max(0, 1 - Math.abs(u - 0.13) / 0.075), 0.8) + 1.5 * Math.sin(u * 60);
  mass(x, skerry, () => horizon + h * 0.016, w * 0.03, w * 0.24, pal.farLandShade, 10);
  for (let i = 0; i < 22; i++) {
    const u = 0.04 + rng() * 0.18;
    softDab(x, u * w, skerry(u) - 2, 8 + rng() * 14, 3 + rng() * 3, 0, rng() < 0.4 ? pal.farLand : pal.farLandLight, 0.23);
  }

  // The main headland is an island floating inside the strip: it never touches
  // the tile edge, so the repeated strip has no cliff-shaped seam. Its shape is
  // one long painted shoulder, with a harbour and a lighthouse at the end.
  const u0 = 0.4;
  const u1 = 0.965;
  const span = u1 - u0;
  const arch = (u) => Math.sin(clamp((u - u0) / span, 0, 1) * PI);
  const htop = (u) => horizon - h * (0.012 + 0.185 * Math.pow(arch(u), 0.9) + 0.012 * Math.sin((u - u0) * span * 31)) + h * 0.006 * Math.sin(u * 80);
  const hbot = (u) => horizon + h * (0.012 + 0.075 * Math.pow(arch(u), 0.5));
  x.beginPath();
  for (let u = u0; u <= u1; u += 0.002) x.lineTo(u * w, htop(u));
  for (let u = u1; u >= u0; u -= 0.003) x.lineTo(u * w, hbot(u));
  x.closePath();
  x.fillStyle = pal.farLandShade;
  x.fill();
  x.save();
  x.clip();
  paintMassTexture(x, htop, hbot, u0 * w, u1 * w, pal, seed + 1, 1800, {
    ramp: [pal.farLandShade, pal.farLand, pal.farLandLight, mixHex(pal.farLandLight, pal.fieldLight, 0.4)],
    len: 14,
    wid: 3.2,
    dir: -0.2,
    alpha: 0.34,
  });
  // the pale cliff face where the island meets the sea
  for (let i = 0; i < 260; i++) {
    const u = u0 + 0.03 + rng() * (span - 0.06);
    const y = htop(u) + h * (0.045 + rng() * 0.1);
    if (y > hbot(u)) continue;
    x.globalAlpha = 0.2 + rng() * 0.38;
    x.strokeStyle = rng() < 0.32 ? pal.roadLight : mixHex(pal.roadShade, pal.white, 0.2);
    x.lineWidth = 0.8 + rng() * 2.2;
    x.beginPath();
    x.moveTo(u * w, y);
    x.lineTo(u * w + 3 + rng() * 9, y + 1);
    x.stroke();
  }
  x.globalAlpha = 1;
  // dark trees and hedges on the shoulder
  for (let i = 0; i < 42; i++) {
    const u = u0 + 0.04 + rng() * (span - 0.08);
    const px = u * w;
    const py = htop(u) + 3 + rng() * 13;
    const r = 4 + rng() * 11;
    for (let k = 0; k < 6; k++) softDab(x, px + (rng() - 0.5) * r * 2, py - rng() * r, r * 0.7, r * 0.5, 0, k < 3 ? pal.grassDark : pal.midLand, 0.45);
  }
  x.restore();
  // an inked coastline, so the island does not dissolve into the sea
  x.strokeStyle = rgba(mixHex(pal.inkSoft, pal.farLandShade, 0.3), 0.38);
  x.lineWidth = 1.4;
  x.beginPath();
  for (let u = u0; u <= u1; u += 0.004) {
    if (u === u0) x.moveTo(u * w, htop(u));
    else x.lineTo(u * w, htop(u));
  }
  x.stroke();
  // a soft warm edge where the island catches the sun
  for (let i = 0; i < 90; i++) {
    const u = u0 + 0.03 + rng() * (span - 0.06);
    softDab(x, u * w, htop(u) + 1, 8 + rng() * 18, 1.2, 0, pal.farLandLight, 0.18);
  }
  // a dark windbreak along the ridge
  for (let i = 0; i < 130; i++) {
    const u = u0 + 0.03 + rng() * (span - 0.06);
    const px = u * w;
    const py = htop(u) + 2 + rng() * 12;
    const rr = 3 + rng() * 9;
    for (let k = 0; k < 5; k++) softDab(x, px + (rng() - 0.5) * rr * 2, py - rng() * rr, rr * 0.8, rr * 0.58, 0, k < 2 ? pal.grassDark : pal.midLandShade, 0.5);
  }

  // exposed pale rock in the cliff face
  for (let i = 0; i < 420; i++) {
    const u = u0 + 0.03 + rng() * (span - 0.06);
    const py = htop(u) + h * (0.02 + rng() * 0.09);
    if (py > hbot(u) - 1) continue;
    x.globalAlpha = 0.15 + rng() * 0.33;
    x.strokeStyle = rng() < 0.38 ? pal.roadLight : mixHex(pal.roadShade, pal.white, 0.18);
    x.lineWidth = 0.8 + rng() * 1.7;
    x.beginPath();
    x.moveTo(u * w, py);
    x.lineTo(u * w + 2 + rng() * 7, py + 1 + rng() * 3);
    x.stroke();
  }
  x.globalAlpha = 1;
  // a few terraced fields and a larger farmhouse
  for (let i = 0; i < 7; i++) {
    const uu = u0 + 0.12 + rng() * (span - 0.2);
    const yy = htop(uu) + h * (0.04 + rng() * 0.06);
    x.strokeStyle = rgba(pal.fieldShade, 0.4);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(uu * w - 20, yy);
    x.quadraticCurveTo(uu * w, yy - 3, uu * w + 18, yy + 1);
    x.stroke();
  }
  // town on the seaward slope
  const houses = [];
  for (let i = 0; i < 34; i++) {
    const u = 0.55 + Math.pow(rng(), 0.7) * 0.33;
    const yy = htop(u) + 8 + rng() * h * 0.08;
    houses.push({ u, yy, w: 7 + rng() * 12, h: 6 + rng() * 10 });
  }
  // a few civic buildings and a church give the town a shape
  houses.push({ u: 0.66, yy: htop(0.66) + 15, w: 24, h: 19 });
  houses.push({ u: 0.77, yy: htop(0.77) + 12, w: 17, h: 26 });
  houses.push({ u: 0.86, yy: htop(0.86) + 10, w: 20, h: 15 });
  houses.sort((a, b) => a.yy - b.yy);
  for (const H of houses) tinyHouse(x, H.u * w, H.yy, H.w, H.h, pal, (seed + H.u * 1000) | 0);
  // a pair of small dark cypresses give the headland a silhouette
  for (const [u, hh] of [[0.6, 28], [0.76, 34], [0.9, 24]]) {
    const px = u * w;
    const py = htop(u) + 4;
    x.strokeStyle = pal.inkSoft;
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px, py - hh);
    x.stroke();
    for (let k = 0; k < 8; k++) softDab(x, px + (rng() - 0.5) * 8, py - hh * (0.25 + k * 0.09), 4 + rng() * 3, 6, 0, k < 3 ? pal.grassDark : pal.midLand, 0.5);
  }
  // harbour
  x.strokeStyle = rgba(pal.roadLight, 0.45);
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(w * 0.56, hbot(0.58) - 2);
  x.quadraticCurveTo(w * 0.64, hbot(0.64) + 1, w * 0.7, hbot(0.7) - 3);
  x.stroke();
  for (let i = 0; i < 4; i++) sailboat(x, w * (0.58 + i * 0.038 + rng() * 0.015), horizon + h * (0.14 + rng() * 0.03), 0.62, pal);

  // lighthouse on the headland
  const lx = w * 0.84;
  const ly = htop(0.84) + 4;
  x.fillStyle = pal.lighthouse;
  x.beginPath();
  x.moveTo(lx - 7, ly);
  x.lineTo(lx - 4.6, ly - 44);
  x.lineTo(lx + 4.6, ly - 44);
  x.lineTo(lx + 7, ly);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba(pal.inkSoft, 0.3);
  x.lineWidth = 1;
  x.stroke();
  x.fillStyle = pal.lighthouseRed;
  x.fillRect(lx - 6, ly - 24, 12, 5.4);
  x.fillRect(lx - 4.6, ly - 37, 9.2, 3.4);
  x.fillStyle = pal.inkSoft;
  x.fillRect(lx - 6.2, ly - 46, 12.4, 2.6);
  x.fillStyle = pal.window;
  x.fillRect(lx - 3.4, ly - 44, 6.8, 5);
  x.fillStyle = pal.inkSoft;
  x.beginPath();
  x.moveTo(lx - 7.4, ly - 46);
  x.lineTo(lx, ly - 54);
  x.lineTo(lx + 7.4, ly - 46);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba(pal.window, 0.5);
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(lx, ly - 44);
  x.lineTo(lx - 30, ly - 84);
  x.moveTo(lx, ly - 44);
  x.lineTo(lx + 30, ly - 84);
  x.stroke();
  // the launch tower, a tiny homage to the film
  const tx = w * 0.915;
  const ty = htop(0.915) + 3;
  x.fillStyle = mixHex(pal.lighthouse, pal.roadShade, 0.18);
  x.fillRect(tx - 3.4, ty - 53, 6.8, 53);
  x.fillStyle = pal.lighthouseRed;
  for (let i = 0; i < 4; i++) x.fillRect(tx - 3.6, ty - 48 + i * 11.5, 7.2, 2.5);
  x.fillStyle = pal.inkSoft;
  x.fillRect(tx - 6, ty - 57, 12, 3.4);
  x.fillStyle = pal.window;
  x.fillRect(tx - 2.5, ty - 50, 5, 3.4);
  x.strokeStyle = pal.inkSoft;
  x.globalAlpha = 0.4;
  x.beginPath();
  x.moveTo(tx, ty - 57);
  x.lineTo(tx - 9, ty - 67);
  x.stroke();
  x.globalAlpha = 1;
  // distant sails and gulls
  for (let i = 0; i < 5; i++) sailboat(x, rng() * w, horizon + h * (0.12 + rng() * 0.28), 0.45 + rng() * 0.45, pal);
  // a thin line of spray where the land meets water
  for (let i = 0; i < 80; i++) {
    const u = u0 + 0.02 + rng() * (span - 0.04);
    softDab(x, u * w, hbot(u) - 1, 10 + rng() * 22, 1.2, 0, pal.white, 0.15);
  }
  return canvas;
}

// ─── mid strip: fields, hedges, houses, trees ───────────────────────────────
export function makeMidStrip(platform, w, h, pal, seed = 11) {
  const { c: canvas, x } = cv(w, h);
  const rng = makeRng(seed);
  // Three low, rolling planes. The top edges are periodic so the strip can
  // repeat without a cliff seam; every object stays away from the tile edges.
  const top0 = (u) => h * 0.19 + h * 0.1 * Math.cos(u * TAU + 0.3) + h * 0.03 * Math.cos(u * TAU * 3 + 1.1);
  const top1 = (u) => h * 0.33 + h * 0.14 * Math.cos(u * TAU + 0.3) + h * 0.045 * Math.cos(u * TAU * 3 + 1.1) + h * 0.012 * Math.cos(u * TAU * 7 + 0.2);
  const top2 = (u) => h * 0.43 + h * 0.045 * Math.sin(u * TAU * 2 + 2.2) + h * 0.018 * Math.sin(u * TAU * 5 + 0.4);
  const top3 = (u) => h * 0.5 + h * 0.03 * Math.sin(u * TAU * 3 + 1.4) + h * 0.01 * Math.sin(u * TAU * 7 + 0.8);
  // the faintest back ridge, almost dissolved into the sea air
  mass(x, top0, () => h, 0, w, mixHex(pal.farLand, pal.skyLow, 0.42), 10);
  paintMassTexture(x, top0, () => h, 0, w, pal, seed + 9, 700, {
    ramp: [mixHex(pal.farLand, pal.skyLow, 0.4), mixHex(pal.farLand, pal.skyMid, 0.28), mixHex(pal.midLand, pal.skyLow, 0.2)],
    len: 18,
    wid: 4,
    dir: 0.1,
    alpha: 0.16,
  });
  // far blue-green ridge, softened by the sea haze
  mass(x, top1, () => h, 0, w, mixHex(pal.midLandShade, pal.skyLow, 0.16), 10);
  paintMassTexture(x, top1, () => h * 0.9, 0, w, pal, seed + 1, 1600, {
    ramp: [mixHex(pal.midLandShade, pal.skyMid, 0.2), pal.midLand, pal.midLandLight, pal.fieldLight],
    len: 16,
    wid: 3.8,
    dir: 0.15,
    alpha: 0.3,
  });
  // a dry-brushed edge along the ridge, then a soft shadow beneath it
  for (let i = 0; i < 420; i++) {
    const u = rng();
    const px = u * w;
    const py = top1(u);
    x.globalAlpha = 0.16 + rng() * 0.3;
    x.strokeStyle = rng() < 0.5 ? pal.farLandLight : mixHex(pal.midLandShade, pal.skyLow, 0.35);
    x.lineWidth = 1 + rng() * 2.6;
    x.beginPath();
    x.moveTo(px - 6 - rng() * 12, py + rng() * 2);
    x.lineTo(px + 6 + rng() * 16, py - rng() * 1.5);
    x.stroke();
  }
  x.globalAlpha = 1;
  // a dark treeline breaks the horizon instead of a rectangular haze band
  for (let i = 0; i < 150; i++) {
    const u = 0.01 + rng() * 0.98;
    const px = u * w;
    const py = top1(u) + 5 + rng() * 9;
    const rr = 4 + rng() * 11;
    for (let k = 0; k < 5; k++) softDab(x, px + (rng() - 0.5) * rr, py - rng() * rr * 1.2, rr * 0.7, rr * 0.55, 0, k < 2 ? pal.grassDark : pal.midLandShade, 0.45);
    if (rng() < 0.15) {
      x.strokeStyle = pal.inkSoft;
      x.globalAlpha = 0.3;
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(px, py + 10);
      x.lineTo(px - 1, py - rr);
      x.stroke();
      x.globalAlpha = 1;
    }
  }
  // three larger trees anchor the field and break the horizon
  for (const [u, hh] of [[0.11, 120], [0.46, 96], [0.83, 138]]) {
    tree(x, w * u, top2(u) + 18, hh, pal, seed + 800 + u * 100, { spread: 0.58, clumps: 6 });
  }
  // a rocky cut in the hillside, like a place where the coast has given way
  {
    const cu = 0.68;
    const cx = w * cu;
    const cy = top1(cu) + 8;
    x.fillStyle = mixHex(pal.roadShade, pal.skyLow, 0.35);
    x.beginPath();
    x.moveTo(cx - 34, cy + 34);
    x.quadraticCurveTo(cx - 16, cy + 8, cx + 2, cy + 2);
    x.quadraticCurveTo(cx + 12, cy + 14, cx + 26, cy + 30);
    x.lineTo(cx + 18, cy + 48);
    x.quadraticCurveTo(cx - 2, cy + 38, cx - 22, cy + 54);
    x.closePath();
    x.fill();
    for (let i = 0; i < 28; i++) {
      x.globalAlpha = 0.2 + rng() * 0.3;
      x.strokeStyle = rng() < 0.5 ? pal.roadLight : pal.roadShade;
      x.lineWidth = 1 + rng() * 1.8;
      x.beginPath();
      x.moveTo(cx - 20 + rng() * 42, cy + 8 + rng() * 40);
      x.lineTo(cx - 12 + rng() * 42, cy + 26 + rng() * 26);
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  // sunlit field plane
  mass(x, top2, () => h, 0, w, pal.field, 8);
  paintMassTexture(x, top2, () => h, 0, w, pal, seed + 2, 2400, {
    ramp: [pal.fieldShade, pal.midLand, pal.field, pal.fieldLight, pal.grassLight],
    len: 23,
    wid: 4.6,
    dir: -0.7,
    alpha: 0.4,
  });
  // near meadow, a shade deeper and closer to the lens
  mass(x, top3, () => h, 0, w, mixHex(pal.field, pal.fieldShade, 0.22), 8);
  paintMassTexture(x, top3, () => h, 0, w, pal, seed + 3, 1200, {
    ramp: [pal.grassDark, pal.fieldShade, pal.field, pal.grassLight],
    len: 28,
    wid: 6,
    dir: -1.1,
    alpha: 0.32,
  });
  // cloud shadows across the fields
  for (let i = 0; i < 8; i++) {
    const cx = rng() * w;
    softDab(x, cx, h * (0.42 + rng() * 0.22), 170 + rng() * 280, 22 + rng() * 32, 0.03, pal.shadow, 0.1);
  }
  // furrows, grass and flowers: the field needs a painter's hand, not a fill
  const fr = makeRng(seed + 700);
  for (let i = 0; i < 26; i++) {
    const u = fr();
    const py = top2(u) + h * (0.06 + fr() * 0.14);
    const len = 40 + fr() * 170;
    x.strokeStyle = rgba(pal.fieldShade, 0.2 + fr() * 0.15);
    x.lineWidth = 1.2 + fr() * 2;
    x.beginPath();
    x.moveTo(u * w - len / 2, py);
    x.quadraticCurveTo(u * w, py + 4, u * w + len / 2, py - 2);
    x.stroke();
  }
  for (let i = 0; i < 280; i++) {
    const u = fr();
    const band = top3(u) + (fr() - 0.4) * h * 0.16;
    grassClump(x, u * w, band, 4 + fr() * 9, pal, 4 + ((fr() * 8) | 0), 0.22 + fr() * 0.4, seed + 900 + i);
  }
  for (let i = 0; i < 160; i++) {
    const u = fr();
    flowers(x, u * w, top3(u) + fr() * h * 0.1, 2 + fr() * 5, pal, 2 + ((fr() * 4) | 0), seed + 1200 + i, 0.25 + fr() * 0.35);
  }
  // field breaks / hedge rows
  for (let i = 0; i < 24; i++) {
    const u = rng();
    const px = u * w;
    const py = top2(u) + h * (0.02 + rng() * 0.18);
    const len = 25 + rng() * 90;
    for (let k = 0; k < len; k += 5) {
      const q = px + k;
      softDab(x, q, py - Math.abs(Math.sin(k * 0.1)) * 4, 4 + rng() * 3, 2.4 + rng() * 2, 0, rng() < 0.42 ? pal.grassDark : pal.midLand, 0.32);
    }
  }
  // a few farmhouses and a windmill, kept away from tile edges
  for (let i = 0; i < 9; i++) {
    const px = w * (0.12 + rng() * 0.76);
    const py = h * (0.44 + rng() * 0.08);
    tinyHouse(x, px, py, 13 + rng() * 22, 10 + rng() * 15, pal, seed + 50 + i);
  }
  {
    const px = w * 0.73;
    const py = h * 0.51;
    x.fillStyle = mixHex(pal.white, pal.road, 0.2);
    x.beginPath();
    x.moveTo(px - 12, py);
    x.lineTo(px - 7, py - 44);
    x.lineTo(px + 7, py - 44);
    x.lineTo(px + 12, py);
    x.closePath();
    x.fill();
    x.strokeStyle = mixHex(pal.inkSoft, pal.road, 0.35);
    x.lineWidth = 1;
    x.stroke();
    x.fillStyle = pal.roof;
    x.beginPath();
    x.moveTo(px - 11, py - 44);
    x.lineTo(px, py - 53);
    x.lineTo(px + 11, py - 44);
    x.closePath();
    x.fill();
    x.strokeStyle = pal.inkSoft;
    x.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + 0.3;
      x.beginPath();
      x.moveTo(px, py - 41);
      x.lineTo(px + Math.cos(a) * 25, py - 41 + Math.sin(a) * 25);
      x.stroke();
    }
    x.fillStyle = pal.window;
    x.fillRect(px - 3, py - 35, 6, 7);
  }
  // windbreak / trees, larger near the road
  for (let i = 0; i < 14; i++) {
    const px = w * (0.08 + rng() * 0.84);
    const py = h * (0.4 + rng() * 0.1);
    tree(x, px, py, 38 + rng() * 52, pal, seed + 200 + i, { spread: 0.42 + rng() * 0.2, clumps: 4 });
  }
  // field paths and a dry stone wall
  for (let i = 0; i < 3; i++) {
    const px = w * (0.2 + rng() * 0.6);
    const py = h * (0.5 + rng() * 0.1);
    x.strokeStyle = rgba(pal.roadLight, 0.3);
    x.lineWidth = 2.5 + rng() * 3;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + 20 + rng() * 40, py - 6, px + 70 + rng() * 80, py - 18 - rng() * 18);
    x.stroke();
  }
  // the ridge line gets a broken ink edge so it reads as land, not a stripe
  x.strokeStyle = rgba(mixHex(pal.inkSoft, pal.midLandShade, 0.4), 0.32);
  x.lineWidth = 1.4;
  x.beginPath();
  for (let u = 0; u <= 1; u += 0.006) {
    if (u === 0) x.moveTo(u * w, top1(u));
    else x.lineTo(u * w, top1(u));
  }
  x.stroke();
  // a handful of sheep in the middle distance
  for (let i = 0; i < 10; i++) {
    const px = w * (0.15 + rng() * 0.7);
    const py = h * (0.53 + rng() * 0.06);
    for (let k = 0; k < 6; k++) softDab(x, px + (k - 3) * 3, py - 8 - Math.abs(k - 3) * 1.4, 5.5, 4.2, 0, k % 2 ? pal.white : pal.roadLight, 0.55);
    x.fillStyle = pal.ink;
    x.beginPath();
    x.ellipse(px - 9, py - 8, 2.4, 3.2, -0.2, 0, TAU);
    x.fill();
  }
  // flower drift close to the road
  for (let i = 0; i < 36; i++) {
    const px = w * rng();
    const py = h * (0.55 + rng() * 0.12);
    flowers(x, px, py, 2 + rng() * 6, pal, 2 + ((rng() * 4) | 0), seed + 400 + i, 0.35 + rng() * 0.4);
  }
  // atmospheric haze at the foot of the ridge
  const fade = x.createLinearGradient(0, h * 0.2, 0, h * 0.4);
  fade.addColorStop(0, rgba(pal.skyLow, 0.16));
  fade.addColorStop(1, rgba(pal.skyLow, 0));
  x.fillStyle = fade;
  x.fillRect(0, h * 0.2, w, h * 0.22);
  return canvas;
}

// ─── foreground strip: a low fringe of wild grasses, seed heads, flowers ────
export function makeForeStrip(platform, w, h, pal, seed = 21) {
  const { c: canvas, x } = cv(w, h);
  const rng = makeRng(seed);
  // The bottom edge is a soft frame, not a wall: low clumps at the sides,
  // shorter blades in the middle so the wheels and road stay readable.
  const g = x.createLinearGradient(0, h * 0.36, 0, h);
  g.addColorStop(0, rgba(pal.grassDark, 0));
  g.addColorStop(0.45, rgba(pal.grassDark, 0.18));
  g.addColorStop(1, rgba(pal.grassDark, 0.56));
  x.fillStyle = g;
  x.fillRect(0, h * 0.3, w, h * 0.7);
  for (let i = 0; i < 34; i++) {
    const edge = i % 2 === 0;
    const px = edge ? w * (rng() * 0.26) : w * (0.74 + rng() * 0.26);
    const py = h * (0.72 + rng() * 0.24);
    grassClump(x, px, py, 12 + rng() * 18, pal, 10 + ((rng() * 12) | 0), 0.72 + rng() * 0.5, seed + 10 + i);
  }
  for (let i = 0; i < 22; i++) {
    const px = w * (0.06 + rng() * 0.88);
    const py = h * (0.82 + rng() * 0.16);
    grassClump(x, px, py, 8 + rng() * 14, pal, 6 + ((rng() * 8) | 0), 0.5 + rng() * 0.35, seed + 60 + i);
  }
  for (let i = 0; i < 18; i++) {
    const px = w * (rng() < 0.5 ? rng() * 0.3 : 0.7 + rng() * 0.3);
    const py = h * (0.82 + rng() * 0.15);
    flowers(x, px, py, 7 + rng() * 11, pal, 4 + ((rng() * 6) | 0), seed + 100 + i, 0.7 + rng() * 0.7);
  }
  for (let i = 0; i < 46; i++) {
    const px = w * (rng() < 0.55 ? rng() * 0.3 : 0.7 + rng() * 0.3);
    const py = h * (0.8 + rng() * 0.2);
    const hh = 12 + rng() * 42;
    const lean = 0.15 + rng() * 0.35;
    x.strokeStyle = rng() < 0.4 ? pal.grassLight : pal.grassDark;
    x.globalAlpha = 0.24 + rng() * 0.28;
    x.lineWidth = 0.8 + rng() * 1.4;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + lean * hh * 0.3, py - hh * 0.55, px + lean * hh, py - hh);
    x.stroke();
    if (rng() < 0.35) {
      x.fillStyle = pal.flower;
      x.beginPath();
      x.ellipse(px + lean * hh, py - hh, 2, 4.5, lean, 0, TAU);
      x.fill();
    }
  }
  x.globalAlpha = 1;
  // tall framing clumps at the extreme edges, a foreground plane that cannot
  // hide the rider in the middle of the road
  for (const side of [0, 1]) {
    const bx = side ? w - 18 : 18;
    for (let i = 0; i < 16; i++) {
      const px = bx + (side ? -1 : 1) * (rng() * 95);
      const py = h * (0.78 + rng() * 0.18);
      grassClump(x, px, py, 12 + rng() * 17, pal, 10 + ((rng() * 12) | 0), 1.2 + rng() * 0.7, seed + 500 + side * 30 + i);
    }
    for (let i = 0; i < 4; i++) {
      const px = bx + (side ? -1 : 1) * (rng() * 100);
      flowers(x, px, h * (0.82 + rng() * 0.12), 8 + rng() * 10, pal, 4 + ((rng() * 4) | 0), seed + 600 + side * 20 + i, 0.9 + rng() * 0.6);
    }
  }
  return canvas;
}

// A large, live tree for the middle distance. Unlike the baked field trees this
// can grow above the strip and break the horizon with a proper silhouette.
export function drawLargeTree(ctx, x, y, h, pal, seed = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  x = Math.round(x);
  // trunk and a few boughs
  ctx.strokeStyle = mixHex(pal.inkSoft, pal.saddle || '#5b4232', 0.3);
  ctx.lineWidth = Math.max(2.4, h * 0.018);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - h * 0.03, y - h * 0.34, x - h * 0.005, y - h * 0.55);
  ctx.stroke();
  const rng = makeRng(seed);
  ctx.lineWidth = Math.max(1.2, h * 0.008);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (rng() - 0.5) * h * 0.02, y - h * 0.4);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * h * 0.32, y - h * (0.57 + rng() * 0.1), x + (rng() - 0.5) * h * 0.62, y - h * (0.62 + rng() * 0.24));
    ctx.stroke();
  }
  // broad canopy in four light passes
  const clumps = 7;
  for (let c = 0; c < clumps; c++) {
    const cx = x + (rng() - 0.5) * h * 0.75;
    const cy = y - h * (0.58 + rng() * 0.3);
    const rx = h * (0.12 + rng() * 0.15);
    const ry = rx * (0.6 + rng() * 0.3);
    for (let k = 0; k < 18; k++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng());
      softDab(ctx, cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, rx * 0.55, ry * 0.45, (rng() - 0.5) * 0.6, k < 8 ? pal.grassDark : pal.midLand, 0.35);
    }
    for (let k = 0; k < 12; k++) {
      const a = -PI * (0.1 + rng() * 0.8);
      softDab(ctx, cx + Math.cos(a) * rx * 0.72, cy + Math.sin(a) * ry * 0.68, rx * 0.36, ry * 0.3, 0, k < 5 ? pal.grassLight : pal.fieldLight, 0.38);
    }
  }
  // a whisper of haze at the base
  softDab(ctx, x, y - h * 0.35, h * 0.5, h * 0.12, 0, pal.skyLow, 0.06);
  ctx.restore();
}

// ─── paper, grain, vignette ─────────────────────────────────────────────────
export function makePaper(platform, size = 512, seed = 5) {
  const { c, x } = cv(size, size);
  const rng = makeRng(seed);
  const img = x.createImageData(size, size);
  const d = img.data;
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++, k += 4) {
      const n = 6 * Math.sin(i * 0.07 + Math.sin(j * 0.023)) + 5 * Math.sin(j * 0.11) + (rng() - 0.5) * 14;
      const v = 240 + n;
      d[k] = clamp(v + 7, 0, 255);
      d[k + 1] = clamp(v + 3, 0, 255);
      d[k + 2] = clamp(v - 9, 0, 255);
      d[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  // fibres
  for (let i = 0; i < 160; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const a = rng() * PI;
    x.globalAlpha = 0.04 + rng() * 0.08;
    x.strokeStyle = rng() < 0.5 ? '#fff9e9' : '#ae9d8a';
    x.lineWidth = 0.6 + rng();
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a) * 14, py + Math.sin(a) * 14 + 4, px + Math.cos(a) * (20 + rng() * 24), py + Math.sin(a) * (20 + rng() * 24));
    x.stroke();
  }
  x.globalAlpha = 1;
  return c;
}

export function makeGrain(platform, size = 256, seed = 9) {
  const { c, x } = cv(size, size);
  const rng = makeRng(seed);
  const img = x.createImageData(size, size);
  const d = img.data;
  for (let k = 0; k < d.length; k += 4) {
    const v = 128 + (rng() + rng() + rng() - 1.5) * 60;
    d[k] = d[k + 1] = d[k + 2] = v;
    d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function makeVignette(platform, w, h) {
  const { c, x } = cv(w, h);
  const g = x.createRadialGradient(w / 2, h * 0.48, h * 0.26, w / 2, h * 0.5, h * 0.92);
  g.addColorStop(0, 'rgba(20,16,32,0)');
  g.addColorStop(0.56, 'rgba(20,16,32,0.04)');
  g.addColorStop(0.82, 'rgba(18,13,29,0.19)');
  g.addColorStop(1, 'rgba(14,10,24,0.46)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  return c;
}

export function makeGlow(platform, size = 256, color = '255,230,160') {
  const { c, x } = cv(size, size);
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${color},1)`);
  g.addColorStop(0.16, `rgba(${color},.72)`);
  g.addColorStop(0.42, `rgba(${color},.24)`);
  g.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}

export function makeTextures(platform, q = 'high') {
  return {
    paper: makePaper(platform, q === 'low' ? 256 : 512, 5),
    grain: [makeGrain(platform, 256, 9), makeGrain(platform, 256, 19), makeGrain(platform, 256, 29)],
    vignette: makeVignette(platform, 640, 360),
    glow: makeGlow(platform, 256, '255,224,150'),
  };
}
