import { TAU, PI, clamp, lerp, smooth, smoothstep, hash2, ellipse } from '../core/math.js';
import { softDab, brushRibbon } from './paint.js';
import { mixHex } from './palette.js';

// The hero. A pelican who came out right, on a small red bicycle.
// Local space: origin on the ground between the wheels, +x forward, +y down.
// Everything is painted at runtime: cel fills, two flat tones and a warm rim.
const HP = {
  body: '#f7efdd',
  bodyWarm: '#fff5df',
  shade: '#c8c1dc',
  shadeDeep: '#aaa5c7',
  rim: '#fff0bf',
  line: '#493225',
  lineSoft: '#6f5646',
  wing: '#e6dece',
  wingShade: '#b4aec9',
  wingTip: '#7f7a93',
  beak: '#f0a36e',
  beakLight: '#ffc08f',
  beakShade: '#d97960',
  beakTip: '#df654b',
  pouch: '#f6c98d',
  pouchShade: '#e19d73',
  foot: '#ed8d48',
  footShade: '#c76845',
  eye: '#fff8e7',
  iris: '#9a6634',
  pupil: '#251a1a',
  red: '#c94030',
  redShade: '#8e2c36',
  redLight: '#f59b6b',
  tyre: '#4b4046',
  tyreLight: '#776b74',
  metal: '#d8d0c1',
  metalShade: '#91899a',
  brass: '#d8a63b',
  brassLight: '#fff0a3',
  brassShade: '#9a6b29',
  saddle: '#674535',
  saddleLight: '#8c644f',
  wicker: '#cb9a59',
  wickerShade: '#8a6238',
  map: '#f1e8ce',
  mapInk: '#6389ac',
  white: '#fffaf0',
};

const WHEEL_R = 35;
const REAR = [-59, -WHEEL_R];
const FRONT = [61, -WHEEL_R];
const BB = [-7, -55];
const SEAT = [-37, -128];
const HEAD_TUBE = [45, -126];
const BAR = [61, -175];

const rot = (p, a, o = [0, 0]) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = p[0] - o[0];
  const y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
};

function path(ctx, pts, dx = 0, dy = 0, close = true) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
  if (close) ctx.closePath();
}

function contour(ctx, pts, color, width, seed = 1, alpha = 0.92) {
  const n = pts.length;
  const jit = (i) => (hash2(i, seed) - 0.5) * Math.min(1.6, width * 0.4);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i) ctx.lineTo(p[0] + jit(i), p[1] + jit(i + 9));
    else ctx.moveTo(p[0] + jit(i), p[1] + jit(i + 9));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function cel(ctx, pts, base, shade, rim, seed, o = {}) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  ctx.fillStyle = base;
  path(ctx, pts);
  ctx.fill();
  ctx.save();
  path(ctx, pts);
  ctx.clip();
  if (shade) {
    softDab(ctx, cx - w * (o.sx == null ? 0.18 : o.sx), cy + h * (o.sy == null ? 0.22 : o.sy), w * (o.sw || 0.52), h * (o.sh || 0.48), o.rot || 0, shade, o.sa == null ? 0.74 : o.sa);
    if (o.s2) softDab(ctx, cx + w * o.s2[0], cy + h * o.s2[1], w * o.s2[2], h * o.s2[3], 0, shade, 0.5);
  }
  if (rim) {
    const rw = o.rw == null ? Math.max(2.4, Math.min(w, h) * 0.07) : o.rw;
    ctx.globalAlpha = o.ra == null ? 0.9 : o.ra;
    ctx.fillStyle = rim;
    path(ctx, pts);
    path(ctx, pts, -rw, rw * 0.42);
    ctx.fill('evenodd');
  }
  ctx.restore();
  if (o.lw !== 0) contour(ctx, pts, o.line || HP.line, o.lw || 2.6, seed, o.la == null ? 0.94 : o.la);
}

function limb(ctx, pts, w0, w1, base, shade, rim, seed, o = {}) {
  const n = pts.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / d;
    const ny = (b[0] - a[0]) / d;
    const w = lerp(w0, w1, Math.pow(t, o.pow || 0.8)) * (o.bulge ? 1 + o.bulge * Math.sin(t * PI) : 1);
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  const poly = L.concat(R.slice().reverse());
  ctx.fillStyle = base;
  path(ctx, poly);
  ctx.fill();
  ctx.save();
  path(ctx, poly);
  ctx.clip();
  if (shade) for (let i = 1; i < n; i += 2) softDab(ctx, (L[i][0] + pts[i][0]) * 0.5, (L[i][1] + pts[i][1]) * 0.5, w0 * 0.72, w0 * 0.72, 0, shade, 0.5);
  if (rim) {
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = rim;
    path(ctx, poly);
    path(ctx, poly, -2.2, 1.2);
    ctx.fill('evenodd');
  }
  ctx.restore();
  const k = o.open == null ? 2 : o.open;
  contour(ctx, L.slice(k), HP.line, o.lw || 2.2, seed, 0.85);
  contour(ctx, R.slice(k), HP.line, o.lw || 2.2, seed + 1, 0.85);
  return [L, R];
}

function ik(a, b, l1, l2, bend = -1) {
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  let d = Math.hypot(dx, dy) || 1;
  const max = (l1 + l2) * 0.97;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
    b = [a[0] + dx, a[1] + dy];
  }
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const ux = dx / d;
  const uy = dy / d;
  return [[a[0] + ux * k - uy * h * bend, a[1] + uy * k + ux * h * bend], b];
}

function bez(p0, p1, p2, p3, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

function wheel(ctx, hub, R, angle, far, pal) {
  const ink = far ? mixHex(HP.line, HP.shade, 0.22) : HP.line;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8.6;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], R, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = far ? HP.tyre : HP.tyre;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], R, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = HP.tyreLight;
  ctx.globalAlpha = far ? 0.24 : 0.5;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], R - 1, -2.65, -0.8);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = mixHex(HP.metal, HP.shade, far ? 0.4 : 0.08);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], R - 7, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = far ? mixHex(HP.metalShade, HP.shade, 0.4) : HP.metalShade;
  ctx.lineWidth = 1.1;
  const blur = 1;
  for (let i = 0; i < 12; i++) {
    const a = angle + (i / 12) * TAU;
    ctx.globalAlpha = far ? 0.36 : 0.72;
    ctx.beginPath();
    ctx.moveTo(hub[0] + Math.cos(a + 0.3) * 4, hub[1] + Math.sin(a + 0.3) * 4);
    ctx.lineTo(hub[0] + Math.cos(a) * (R - 8), hub[1] + Math.sin(a) * (R - 8));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], 5.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.metal;
  ctx.beginPath();
  ctx.arc(hub[0], hub[1], 3.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.brass;
  const va = angle + 0.9;
  ctx.beginPath();
  ctx.arc(hub[0] + Math.cos(va) * (R - 10), hub[1] + Math.sin(va) * (R - 10), 1.5, 0, TAU);
  ctx.fill();
  void blur;
  void pal;
}

function tube(ctx, a, b, w, color, shade, hi, seed) {
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = w + 3.4;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  if (shade) {
    ctx.strokeStyle = shade;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = w * 0.36;
    ctx.beginPath();
    ctx.moveTo(a[0] - 0.5, a[1] + w * 0.25);
    ctx.lineTo(b[0] - 0.5, b[1] + w * 0.25);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (hi) {
    ctx.strokeStyle = hi;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = Math.max(0.8, w * 0.19);
    ctx.beginPath();
    ctx.moveTo(a[0] + 0.6, a[1] - w * 0.24);
    ctx.lineTo(b[0] + 0.6, b[1] - w * 0.24);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  void seed;
}

function pelicanLeg(ctx, hip, pedal, near, seed) {
  const l1 = 59;
  const l2 = 60;
  const [knee, foot] = ik(hip, pedal, l1, l2, near ? 0.62 : -0.72);
  const pts = bez(hip, [lerp(hip[0], knee[0], 0.3) + 3, lerp(hip[1], knee[1], 0.3)], [lerp(hip[0], knee[0], 0.72) + 2, lerp(hip[1], knee[1], 0.72)], knee, 8);
  limb(ctx, pts, 16, 7.5, near ? HP.body : mixHex(HP.body, HP.shade, 0.5), near ? HP.shade : null, near ? HP.rim : null, seed, { open: 2, bulge: 0.14, lw: near ? 2.4 : 1.8 });
  // orange shank: two visible sides read as a small cel limb
  const shank = [knee, [lerp(knee[0], foot[0], 0.55) - 1, lerp(knee[1], foot[1], 0.55)], foot];
  limb(ctx, shank, 6.4, 5, near ? HP.foot : mixHex(HP.foot, HP.footShade, 0.5), near ? HP.footShade : null, null, seed + 3, { open: 1, lw: 1.8 });
  // webbed foot on the pedal
  const fx = foot[0];
  const fy = foot[1];
  const web = [
    [fx - 10, fy - 2],
    [fx - 3, fy - 6],
    [fx + 10, fy - 5],
    [fx + 18, fy - 1],
    [fx + 11, fy + 2],
    [fx + 17, fy + 4],
    [fx + 7, fy + 5],
    [fx - 7, fy + 5],
  ];
  cel(ctx, web, near ? HP.foot : mixHex(HP.foot, HP.footShade, 0.55), HP.footShade, near ? HP.pouch : null, seed + 8, { lw: 1.8, rw: 1.2, sx: -0.1, sy: 0.4, sw: 0.3, sh: 0.3 });
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = mixHex(HP.footShade, HP.line, 0.35);
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(fx + 1, fy);
    ctx.lineTo(fx + 13 + i * 2, fy + i * 2 - 0.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function tail(ctx, root, angle, spread, seed) {
  for (let i = 0; i < 5; i++) {
    const a = angle + (i - 2) * 0.2 + spread * 0.1 * Math.sin(i * 1.7);
    const len = 38 - Math.abs(i - 2) * 5;
    const tip = [root[0] + Math.cos(a) * len, root[1] + Math.sin(a) * len + 2];
    const pts = [
      [root[0] + 2, root[1] - 9 + i * 2],
      [root[0] + Math.cos(a) * len * 0.5, root[1] + Math.sin(a) * len * 0.5 - 11],
      tip,
      [root[0] + Math.cos(a) * len * 0.55, root[1] + Math.sin(a) * len * 0.55 + 8],
      [root[0] + 1, root[1] + 8 - i * 1.5],
    ];
    cel(ctx, pts, i === 2 ? HP.wing : i > 2 ? mixHex(HP.body, HP.wingShade, 0.24) : HP.body, HP.shade, null, seed + i, { lw: 1.9, sx: 0, sy: 0.4, sw: 0.3, sh: 0.3 });
  }
}

function wingFolded(ctx, shoulder, bodyRot, lag, seed) {
  const X = (x, y) => rot([shoulder[0] + x, shoulder[1] + y], bodyRot, shoulder);
  const wing = [X(5, -10), X(-16, -23), X(-49, -22), X(-77, -8), X(-88, 9), X(-70, 25), X(-44, 36), X(-14, 35), X(8, 21), X(13, 2)];
  cel(ctx, wing, mixHex(HP.body, HP.wingShade, 0.4), HP.shadeDeep, HP.rim, seed, { lw: 2.7, sx: -0.24, sy: 0.36, sw: 0.58, sh: 0.56, rw: 2.2, ra: 0.8 });
  // overlapping feather bands: three long painted shapes with dry edges
  for (let i = 0; i < 3; i++) {
    const pts = [X(-10 - i * 10, 28 - i * 5), X(-36 - i * 13, 31 - i * 6), X(-63 - i * 10, 25 - i * 6), X(-76 - i * 7, 17 - i * 5), X(-62 - i * 10, 12 - i * 4), X(-34 - i * 12, 17 - i * 4)];
    cel(ctx, pts, i === 0 ? mixHex(HP.wing, HP.shade, 0.34) : mixHex(HP.wing, HP.shadeDeep, 0.36), HP.shadeDeep, null, seed + 20 + i, { lw: 1.6, sx: 0, sy: 0.4, sw: 0.3, sh: 0.3 });
  }
  // a dark, ragged trailing edge
  for (let i = 0; i < 5; i++) {
    const pts = [X(-61 - i * 4, 31 + i), X(-78 - i * 3, 24 - i * 2), X(-95 - i * 2, 19 - i * 3), X(-84, 24), X(-70, 29)];
    cel(ctx, pts, mixHex(HP.wingTip, HP.wingShade, i * 0.12), HP.wingShade, null, seed + 30 + i, { lw: 1.2, sx: 0, sy: 0.3, sw: 0.3, sh: 0.3 });
  }
  // grey primaries at the trailing edge
  const prim = [X(-62, 25), X(-79, 13), X(-96 - lag * 0.2, 8), X(-85, 17), X(-91, 24), X(-77, 25), X(-81, 32), X(-61, 33)];
  cel(ctx, prim, HP.wingTip, HP.wingShade, null, seed + 4, { lw: 1.8, sx: -0.1, sy: 0.4, sw: 0.3, sh: 0.3 });
  for (let i = 0; i < 4; i++) {
    const a = [X(-15 - i * 15, 21 - i * 8), X(-45 - i * 12, 23 - i * 7), X(-63 - i * 8, 19 - i * 5)];
    brushRibbon(ctx, a, 1.6, 0.8, mixHex(HP.shade, HP.line, 0.35), 0.6, seed + 10 + i);
  }
  // a pale shoulder highlight so the wing separates from the body
  brushRibbon(ctx, [X(6, -8), X(-18, -20), X(-46, -19)], 3.2, 1.2, HP.rim, 0.65, seed + 39);
}

function wingSpread(ctx, shoulder, angle, flap, far, seed) {
  // angle: 0 = folded at the body, 1 = full span. flap: -1..1 downstroke.
  // One broad, painted wing, with four rounded primary fingers. No long
  // isolated spikes: this is a wing you can read at a glance.
  const span = 108 + angle * 38;
  const a = -0.08 - angle * 0.08 + flap * 0.16;
  const X = (x, y) => [shoulder[0] + x, shoulder[1] + y];
  const root = X(4, -10);
  const dir = [Math.cos(a), Math.sin(a)];
  const norm = [-dir[1], dir[0]];
  const top = [root[0] + dir[0] * span * 0.45 - norm[0] * 35, root[1] + dir[1] * span * 0.45 - norm[1] * 35];
  const tip = [root[0] + dir[0] * span - norm[0] * 8, root[1] + dir[1] * span - norm[1] * 8 - 6];
  const wing = [
    root,
    [root[0] - 8, root[1] - 16],
    top,
    tip,
    [tip[0] + norm[0] * 16, tip[1] + norm[1] * 16 + 5],
    [root[0] + dir[0] * span * 0.6 + norm[0] * 22, root[1] + dir[1] * span * 0.6 + norm[1] * 22 + 4],
    [root[0] + 8, root[1] + 17],
  ];
  const base = far ? mixHex(HP.body, HP.wingShade, 0.32) : HP.body;
  const shade = far ? HP.shadeDeep : HP.shade;
  cel(ctx, wing, base, shade, HP.rim, seed, { lw: 2.5, sx: -0.12, sy: 0.34, sw: 0.5, sh: 0.44, rw: 3.2, ra: far ? 0.5 : 0.85 });
  // four rounded primaries along the trailing edge
  for (let i = 0; i < 4; i++) {
    const u = 0.35 + i * 0.15;
    const center = [root[0] + dir[0] * span * u + norm[0] * 18, root[1] + dir[1] * span * u + norm[1] * 18];
    const L = 34 - i * 3;
    const aa = a - 0.1 - i * 0.08;
    const p0 = [center[0] - 7, center[1] + 4];
    const p1 = [p0[0] + Math.cos(aa) * L * 0.55, p0[1] + Math.sin(aa) * L * 0.55];
    const p2 = [p0[0] + Math.cos(aa) * L, p0[1] + Math.sin(aa) * L];
    const pts = [p0, p1, p2, [p2[0] + 8, p2[1] + 5], [p1[0] + 8, p1[1] + 8], [p0[0] + 4, p0[1] + 8]];
    cel(ctx, pts, i < 2 ? HP.wingTip : mixHex(HP.wingTip, HP.wingShade, 0.32), HP.wingShade, null, seed + 20 + i, { lw: 1.7, sx: 0, sy: 0.4, sw: 0.3, sh: 0.3 });
  }
  // sunlit leading edge
  brushRibbon(ctx, [root, [root[0] - 7, root[1] - 15], top], 3.2, 1.5, HP.rim, far ? 0.4 : 0.85, seed + 39);
}

function head(ctx, x, y, tilt, o) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // crest: three loose, curved plumes, not spikes
  const crest = o.crest || 0;
  for (let i = 0; i < 3; i++) {
    const a = PI + 0.78 - i * 0.2 - crest * 0.48;
    const l = 25 + crest * 6 - Math.abs(i - 1) * 5;
    const base = [-16 + i * 4, -8 + i * 3.5];
    const tip = [base[0] + Math.cos(a) * l, base[1] + Math.sin(a) * l - 1];
    const mid = [base[0] + Math.cos(a - 0.16) * l * 0.55 - 2, base[1] + Math.sin(a - 0.16) * l * 0.55 - 4];
    const pts = [
      [base[0] + 2, base[1] - 2.6],
      mid,
      tip,
      [mid[0] + 2, mid[1] + 5.2],
      [base[0] + 2, base[1] + 3.4],
    ];
    cel(ctx, pts, i === 1 ? HP.bodyWarm : HP.body, HP.shade, null, 50 + i, { lw: 1.7, sx: 0, sy: 0.4, sw: 0.3, sh: 0.3 });
  }
  // skull
  const skull = ellipse(0, 0, 24, 20, -0.08, 24).map((p, i) => [p[0] + Math.sin(i * 1.7) * 0.6, p[1] + Math.cos(i * 1.3) * 0.5]);
  cel(ctx, skull, HP.body, HP.shade, HP.rim, 60, { lw: 2.5, sx: -0.3, sy: 0.3, sw: 0.5, sh: 0.5, rw: 3.1 });
  // beak
  const beakAng = o.beak || 0.12;
  ctx.save();
  ctx.translate(15, 3);
  ctx.rotate(beakAng);
  ctx.scale(0.86, 1);
  // pouch first: a deep, weighty golden throat that hangs below the mandible
  const sag = 25 + (o.pouchSwing || 0) * 0.55 + (o.gape || 0) * 12;
  const pouch = [
    [-9, 3],
    [13, 6],
    [48, 7],
    [82, 6],
    [106, 5],
    [112, 8],
    [104, 17],
    [84, 23 + sag * 0.55],
    [56, 28 + sag],
    [32, 30 + sag * 0.92],
    [14, 24 + sag * 0.55],
    [-8, 15],
  ];
  cel(ctx, pouch, HP.pouch, HP.pouchShade, mixHex(HP.pouch, HP.rim, 0.65), 70, { lw: 2.1, sx: -0.16, sy: 0.45, sw: 0.55, sh: 0.55, rw: 2.5 });
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 20;
    brushRibbon(ctx, [[x, 8], [x - 2, 12 + sag * (0.22 + i * 0.08)], [x - 5, 18 + sag * (0.36 + i * 0.05)]], 1.1, 0.55, mixHex(HP.pouchShade, HP.line, 0.32), 0.4, 80 + i);
  }
  // upper mandible: a long, gently hooked bill
  const upper = [
    [-10, -8],
    [12, -10],
    [50, -8],
    [86, -6],
    [108, -4],
    [116, 0],
    [118, 4],
    [113, 7],
    [106, 3.6],
    [88, 1.2],
    [52, 0],
    [20, 1.5],
    [-8, 2],
  ];
  cel(ctx, upper, HP.beak, HP.beakShade, mixHex(HP.beak, HP.rim, 0.62), 90, { lw: 2.2, sx: -0.1, sy: 0.4, sw: 0.5, sh: 0.45, rw: 2.1 });
  // hooked nail
  const nail = [
    [102, -4.4],
    [110, -3],
    [117, 0.2],
    [118, 4],
    [113, 7],
    [107, 3.8],
    [102, 2],
  ];
  ctx.fillStyle = HP.beakTip;
  path(ctx, nail);
  ctx.fill();
  contour(ctx, nail, HP.line, 1.4, 93, 0.75);
  // mouth line and smile
  brushRibbon(ctx, [[2, 2], [45, 1.5], [103, 2]], 1.8, 1.2, mixHex(HP.beakShade, HP.line, 0.4), 0.7, 95);
  if (o.smile) brushRibbon(ctx, [[-2, 4], [-10, 7 + o.smile * 2], [-18, 4 + o.smile * 3]], 1.5, 0.8, HP.line, 0.6, 96);
  // nostril
  ctx.fillStyle = mixHex(HP.beakShade, HP.line, 0.5);
  ctx.beginPath();
  ctx.ellipse(28, -6.2, 2.2, 0.9, 0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
  // eye: made of four painted discs, not a vector icon
  const ex = 9;
  const ey = -5.5;
  const blink = o.blink || 0;
  const worry = o.worry || 0;
  softDab(ctx, ex + 1, ey + 1, 14, 12, 0, HP.shade, 0.28);
  ctx.fillStyle = HP.line;
  ctx.beginPath();
  ctx.arc(ex, ey, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.eye;
  ctx.beginPath();
  ctx.arc(ex, ey, 9.7, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(ex, ey, 9.7, 0, TAU);
  ctx.clip();
  softDab(ctx, ex - 3, ey - 5, 11, 7.5, 0, HP.shade, 0.48);
  const px = ex + 1.8 + (o.lookX || 0) * 2;
  const py = ey + 0.5 + (o.lookY || 0) * 1.6;
  ctx.fillStyle = HP.iris;
  ctx.beginPath();
  ctx.arc(px, py, 6.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = mixHex(HP.iris, HP.line, 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(px, py, 5.7, 0, TAU);
  ctx.stroke();
  softDab(ctx, px + 1.6, py + 2.4, 4.6, 3, 0, mixHex(HP.iris, HP.brassLight, 0.45), 0.55);
  ctx.fillStyle = HP.pupil;
  ctx.beginPath();
  ctx.arc(px, py, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.white;
  ctx.beginPath();
  ctx.ellipse(px + 2.5, py - 2.9, 2.1, 1.6, -0.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(px - 2.3, py + 2.3, 0.7, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // upper lid: a body-coloured lid with a brush line
  const lidY = lerp(ey - 9.5, ey + 8, clamp(blink));
  ctx.fillStyle = mixHex(HP.body, HP.pouch, 0.18);
  ctx.beginPath();
  ctx.moveTo(ex - 12, ey - 12);
  ctx.lineTo(ex + 12, ey - 12);
  ctx.lineTo(ex + 12, lidY + worry * 2);
  ctx.quadraticCurveTo(ex, lidY - 2, ex - 12, lidY - worry * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ex + 10, lidY + worry * 2);
  ctx.quadraticCurveTo(ex, lidY - 2, ex - 11, lidY - worry * 2);
  ctx.stroke();
  ctx.restore();
  // brow
  if (worry > 0.05) {
    brushRibbon(ctx, [[-1, -15 + worry * 1.5], [8, -14 + worry * 1], [17, -12 + worry * 3]], 2.8, 1.1, HP.shadeDeep, 0.8, 110);
  }
  // neck junction marks
  ctx.restore();
}

function basket(ctx, x, y, t, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.05 + Math.sin(t * 1.2) * 0.008);
  // mounting strut
  tube(ctx, [-14, 22], [2, 34], 2.5, HP.metalShade, null, HP.metal, seed);
  // map sticking out
  const map = [
    [-13, -8],
    [-10, -38],
    [1, -33],
    [10, -40],
    [14, -9],
  ];
  cel(ctx, map, HP.map, mixHex(HP.map, HP.shade, 0.55), null, seed + 2, { lw: 1.7, sx: -0.2, sy: 0.3, sw: 0.4, sh: 0.3 });
  brushRibbon(ctx, [[-7, -20], [1, -14], [10, -23]], 1.2, 0.8, HP.mapInk, 0.7, seed + 3);
  // wicker body
  const box = [
    [-18, -10],
    [15, -12],
    [13, 20],
    [-15, 22],
  ];
  cel(ctx, box, HP.wicker, HP.wickerShade, mixHex(HP.wicker, HP.rim, 0.4), seed + 4, { lw: 2.1, sx: -0.2, sy: 0.25, sw: 0.5, sh: 0.6, rw: 2 });
  ctx.save();
  path(ctx, box);
  ctx.clip();
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 5; i++) {
      const wx = -16 + i * 7 + (j & 1 ? 3.5 : 0);
      const wy = -7 + j * 7;
      ctx.strokeStyle = (i + j) & 1 ? HP.wickerShade : mixHex(HP.wicker, HP.rim, 0.5);
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 3, wy - 2.5, wx + 6, wy);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  brushRibbon(ctx, [[-18, -8], [15, -10]], 3.4, 3.4, HP.line, 0.85, seed + 9);
  brushRibbon(ctx, [[-17, -9], [14, -11]], 1.6, 1.6, mixHex(HP.wicker, HP.rim, 0.5), 0.8, seed + 10);
  // a fish tail peeking out
  const fishTail = [[8, -9], [18, -18], [23, -10], [18, -4]];
  cel(ctx, fishTail, mixHex(HP.metal, HP.white, 0.35), HP.metalShade, null, seed + 12, { lw: 1.2, sx: 0, sy: 0.3, sw: 0.3, sh: 0.3 });
  ctx.restore();
}

function bike(ctx, o) {
  const angle = o.wheelAngle;
  const crank = o.crank;
  // rear wheel and chain
  wheel(ctx, REAR, WHEEL_R, angle, true, o.pal);
  wheel(ctx, FRONT, WHEEL_R, angle + 0.6, false, o.pal);
  // chain
  ctx.strokeStyle = mixHex(HP.line, HP.tyre, 0.25);
  ctx.lineWidth = 1.9;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(REAR[0] + 3, REAR[1] - 7);
  ctx.lineTo(BB[0] - 1, BB[1] - 13);
  ctx.moveTo(REAR[0] + 3, REAR[1] + 7);
  ctx.lineTo(BB[0] - 1, BB[1] + 13);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // rear mudguard
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.arc(REAR[0], REAR[1], WHEEL_R + 6, -2.8, -0.55);
  ctx.stroke();
  ctx.strokeStyle = HP.red;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(REAR[0], REAR[1], WHEEL_R + 6, -2.8, -0.55);
  ctx.stroke();
  ctx.strokeStyle = HP.redLight;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(REAR[0], REAR[1], WHEEL_R + 7, -2.65, -0.85);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // front mudguard
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.arc(FRONT[0], FRONT[1], WHEEL_R + 6, -2.25, -0.32);
  ctx.stroke();
  ctx.strokeStyle = HP.red;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(FRONT[0], FRONT[1], WHEEL_R + 6, -2.25, -0.32);
  ctx.stroke();
  // frame
  tube(ctx, BB, REAR, 4.2, HP.red, HP.redShade, null, 2);
  tube(ctx, SEAT, REAR, 3.8, HP.red, HP.redShade, null, 3);
  tube(ctx, BB, [SEAT[0] + 2, SEAT[1] + 5], 5.2, HP.red, HP.redShade, HP.redLight, 4);
  tube(ctx, BB, HEAD_TUBE, 5.8, HP.red, HP.redShade, HP.redLight, 5);
  tube(ctx, SEAT, HEAD_TUBE, 5.4, HP.red, HP.redShade, HP.redLight, 6);
  tube(ctx, [HEAD_TUBE[0] - 2, HEAD_TUBE[1] - 2], [HEAD_TUBE[0] + 1, HEAD_TUBE[1] + 8], 6.2, HP.red, HP.redShade, HP.redLight, 7);
  tube(ctx, [HEAD_TUBE[0] + 1, HEAD_TUBE[1] + 3], FRONT, 3.4, HP.metal, HP.metalShade, HP.metal, 8);
  // chainring and crank
  ctx.fillStyle = HP.line;
  ctx.beginPath();
  ctx.arc(BB[0], BB[1], 14.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.metalShade;
  ctx.beginPath();
  ctx.arc(BB[0], BB[1], 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.line;
  for (let i = 0; i < 5; i++) {
    const a = crank + i * TAU / 5;
    ctx.beginPath();
    ctx.arc(BB[0] + Math.cos(a) * 7.2, BB[1] + Math.sin(a) * 7.2, 2.3, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = HP.brass;
  ctx.beginPath();
  ctx.arc(BB[0], BB[1], 2.8, 0, TAU);
  ctx.fill();
  // pedals
  const pedalNear = [BB[0] + Math.cos(crank) * 17, BB[1] + Math.sin(crank) * 17];
  const pedalFar = [BB[0] + Math.cos(crank + PI) * 17, BB[1] + Math.sin(crank + PI) * 17];
  for (const [p, near] of [[pedalFar, false], [pedalNear, true]]) {
    ctx.strokeStyle = HP.line;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(BB[0], BB[1]);
    ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    ctx.fillStyle = near ? HP.metal : HP.metalShade;
    ctx.fillRect(p[0] - 8, p[1] - 2.6, 16, 5.2);
    ctx.fillStyle = HP.line;
    ctx.fillRect(p[0] - 8.4, p[1] - 3.2, 1.2, 6.4);
  }
  // saddle
  const saddle = [
    [SEAT[0] - 24, SEAT[1] - 3],
    [SEAT[0] - 15, SEAT[1] - 8],
    [SEAT[0] + 8, SEAT[1] - 7],
    [SEAT[0] + 19, SEAT[1] - 2],
    [SEAT[0] + 4, SEAT[1] + 3],
    [SEAT[0] - 18, SEAT[1] + 3],
  ];
  cel(ctx, saddle, HP.saddle, HP.saddleLight, HP.rim, 15, { lw: 2, sx: 0.1, sy: 0.3, sw: 0.4, sh: 0.4, rw: 1.6 });
  // handlebar
  const bar = bez([HEAD_TUBE[0] + 2, HEAD_TUBE[1] + 2], [58, -157], [55, -170], [BAR[0], BAR[1]], 9);
  brushRibbon(ctx, bar, 6.4, 6.4, HP.line, 1, 20);
  brushRibbon(ctx, bar, 4, 4, HP.metal, 1, 21);
  brushRibbon(ctx, bar.slice(3), 5.8, 6.4, HP.saddle, 1, 22);
  // bell
  const bx = 51;
  const by = -183;
  ctx.fillStyle = HP.line;
  ctx.beginPath();
  ctx.arc(bx, by, 7.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.brass;
  ctx.beginPath();
  ctx.arc(bx, by, 6.1, 0, TAU);
  ctx.fill();
  softDab(ctx, bx + 2, by - 2, 4, 3, 0, HP.brassLight, 0.8);
  ctx.fillStyle = HP.line;
  ctx.beginPath();
  ctx.arc(bx, by, 1.1, 0, TAU);
  ctx.fill();
  // brass plate
  ctx.save();
  ctx.translate(22, -107);
  ctx.rotate(0.16);
  ctx.fillStyle = HP.brass;
  ctx.fillRect(-18, -5, 36, 10);
  ctx.strokeStyle = HP.brassShade;
  ctx.lineWidth = 1;
  ctx.strokeRect(-18, -5, 36, 10);
  ctx.fillStyle = HP.brassShade;
  ctx.font = '700 6px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('5.2', 0, 0.5);
  ctx.restore();
  // far pedal and leg are drawn before body by caller
  return { pedalNear, pedalFar };
}

export function drawHero(ctx, r, t, pal, options = {}) {
  const HS = 0.82;
  const speed = r.speed || 0;
  const crank = r.crank || 0;
  const wheelAngle = r.wheel || 0;
  const grounded = r.grounded;
  const air = clamp((r.y || 0) / 2, 0, 1);
  const tuck = clamp((r.tuckT || 0) / 0.16, 0, 1);
  const glide = r.gliding ? 1 : 0;
  const flap = clamp((r.flapT || 0) / 0.32, 0, 1);
  const crash = clamp((r.crashT || 0) / 1.02, 0, 1);
  const tumble = r.tumble || 0;
  const boil = Math.floor(t * 8) % 997;
  const lean = clamp((speed - 7) / 10, 0, 0.2);
  const slope = options.slope || 0;
  const squash = r.squash || 0;
  const land = clamp((r.landT || 0) / 0.22, 0, 1);
  const bob = grounded ? Math.sin(crank * 2) * 1.8 + Math.sin(t * 2.1) * 0.8 : 0;
  const vy = r.vy || 0;
  const bodyTilt = grounded ? -lean * 0.6 + slope * 0.75 : clamp(-vy * 0.014, -0.28, 0.28) - 0.04;
  const headLag = clamp(-vy * 0.02, -0.16, 0.2);
  const crashRot = crash > 0 ? Math.sin((1 - crash) * PI * 1.4) * 0.55 + (1 - crash) * 0.4 : 0;
  const bounce = crash > 0 ? -Math.sin((1 - crash) * PI) * 20 : 0;
  const hop = r.y > 0 ? -((r.y * 74) / HS) : 0;

  // shadow on the road
  const shadowY = options.shadowY == null ? 5 : options.shadowY;
  const shA = clamp(0.34 - air * 0.17, 0.08, 0.34);
  softDab(ctx, 0, shadowY, 78 + (1 - air) * 10, 7.5 + (1 - air) * 2.4, 0, 'rgba(53,40,55,1)', shA);

  ctx.save();
  const yOff = options.yOff || 0;
  ctx.translate(0, hop + yOff + bounce);
  ctx.scale(HS, HS);
  if (crash > 0) {
    ctx.translate(-6, -50);
    ctx.rotate(-crashRot);
    ctx.translate(6, 50);
  }
  if (tuck > 0) {
    ctx.translate(0, 16 * tuck);
    ctx.rotate(0.02 * tuck);
  }
  if (land > 0) {
    ctx.translate(0, 2 * Math.sin(land * PI));
    ctx.scale(1 + 0.018 * land, 1 - 0.025 * land);
  }
  ctx.scale(1 + 0.006 * Math.sin(t * 1.7), 1 + 0.006 * Math.cos(t * 1.4));
  ctx.rotate(bodyTilt * 0.33);

  const bodyRot = bodyTilt * 0.6;
  const shoulder = [-19, -160 + bob];
  const hip = [-23, -137 + bob * 0.4];
  const headBase = [27, -226 + bob + headLag * 14 - tuck * 8];
  const beakSwing = clamp(-vy * 0.015, -0.2, 0.2) + (r.gliding ? -0.04 : 0);

  const wingOut = clamp(glide + flap * 0.8, 0, 1);
  // far wing behind everything
  if (wingOut > 0.05) wingSpread(ctx, [shoulder[0] + 3, shoulder[1] - 4], wingOut * 0.8, Math.sin(t * 9) * 0.2, true, 110);
  // tail
  tail(ctx, [-52, -151 + bob], PI + 0.05 - bodyRot * 0.3, Math.sin(t * 2.2) * 0.4, 120);

  // far leg and pedal, behind the frame so the bicycle has real depth
  const pedalFar = [BB[0] + Math.cos(crank + PI) * 17, BB[1] + Math.sin(crank + PI) * 17];
  pelicanLeg(ctx, [hip[0] + 9, hip[1] + 6], pedalFar, false, 140);
  const bikeParts = bike(ctx, { wheelAngle, crank, pal, t });

  // body
  const bodyPts = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = 47 + 6 * Math.max(0, ca) + 8 * Math.max(0, -ca) * Math.max(0, sa);
    const ry = 37 + 4 * Math.max(0, sa) - 3 * Math.max(0, -ca) * Math.max(0, -sa);
    const p = [0 + ca * rx, -168 + sa * ry + bob];
    bodyPts.push(rot(p, bodyRot, [0, -168 + bob]));
  }
  cel(ctx, bodyPts, HP.body, HP.shade, HP.rim, 160 + boil, { lw: 2.8, sx: -0.28, sy: 0.28, sw: 0.6, sh: 0.52, rw: 4.6, ra: 0.88 });
  // a few feather strokes and the chest line
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const a = PI * (0.16 + i * 0.065);
    const x = Math.cos(a) * 34;
    const y = -168 + Math.sin(a) * 28 + bob;
    ctx.strokeStyle = mixHex(HP.shade, HP.line, 0.25);
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 9, y + 2, x - 16, y + 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = HP.shadeDeep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, -198 + bob);
  ctx.quadraticCurveTo(12, -178 + bob, 18, -156 + bob);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // neck: long enough to read as a pelican, with a visible shadow side
  const N = [9, -185 + bob - tuck * 6];
  const HD = headBase;
  const neckPts = bez(N, [N[0] + 10, N[1] - 24 - headLag * 4], [HD[0] - 24, HD[1] + 20], [HD[0] - 6, HD[1] + 9], 16);
  const nl = [];
  const nr = [];
  for (let i = 0; i < neckPts.length; i++) {
    const a = neckPts[Math.max(0, i - 1)];
    const b = neckPts[Math.min(neckPts.length - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / d;
    const ny = (b[0] - a[0]) / d;
    const w = lerp(21, 12, Math.pow(i / (neckPts.length - 1), 0.8));
    nl.push([neckPts[i][0] + nx * w, neckPts[i][1] + ny * w]);
    nr.push([neckPts[i][0] - nx * w, neckPts[i][1] - ny * w]);
  }
  const neck = nl.concat(nr.slice().reverse());
  ctx.fillStyle = HP.body;
  path(ctx, neck);
  ctx.fill();
  ctx.save();
  path(ctx, neck);
  ctx.clip();
  for (let i = 2; i < nl.length; i += 3) softDab(ctx, nr[i][0], nr[i][1], 7, 10, 0, HP.shade, 0.4);
  for (let i = 3; i < nl.length - 1; i += 4) softDab(ctx, nl[i][0] - 2, nl[i][1] + 2, 5, 7, 0, HP.rim, 0.3);
  ctx.restore();
  contour(ctx, nl.slice(2), HP.line, 1.8, 180, 0.72);
  contour(ctx, nr.slice(2), HP.line, 1.8, 181, 0.72);
  // a tiny neckerchief, the one bit of coral that travels with him
  {
    const knot = [12, -191 + bob];
    ctx.save();
    ctx.translate(knot[0], knot[1]);
    ctx.rotate(-0.08 + Math.sin(t * 1.4) * 0.02);
    ctx.fillStyle = mixHex(HP.red, HP.redLight, 0.12);
    ctx.strokeStyle = HP.line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -3);
    ctx.quadraticCurveTo(4, -12, 17, -4);
    ctx.quadraticCurveTo(14, 2, 6, 1);
    ctx.quadraticCurveTo(1, 2, -5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const tail = [
        [0, 0],
        [-18 - i * 5, 2 + i * 4 + Math.sin(t * 3 + i) * 2],
        [-34 - i * 7, 7 + i * 5 + Math.sin(t * 3.4 + i) * 3],
        [-24 - i * 5, 10 + i * 4],
        [-8, 5],
      ];
      ctx.fillStyle = i ? mixHex(HP.red, HP.redShade, 0.25) : HP.red;
      ctx.beginPath();
      tail.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // near wing over body, or spread out; drawn before the head so gliding
  // never puts a wing over the bird's face
  if (wingOut > 0.12) {
    wingSpread(ctx, [shoulder[0] + 17, shoulder[1] - 12], wingOut, flap > 0.2 ? Math.sin((1 - flap) * PI) : 0.25, false, 200);
  } else {
    wingFolded(ctx, [shoulder[0] + 9, shoulder[1] + 3], bodyRot, Math.sin(crank * 2) * 2, 210);
  }

  // head + beak
  head(ctx, HD[0], HD[1], bodyRot * 0.5 + headLag * 0.5, {
    blink: blinkAt(t),
    worry: crash > 0 ? 0.8 : 0,
    crest: clamp(0.2 + speed / 24 + (r.flowT > 0 ? 0.4 : 0), 0, 1),
    beak: 0.1 + beakSwing + (tuck > 0 ? -0.04 : 0),
    gape: flap > 0.1 ? 0.14 : 0,
    pouchSwing: Math.sin(t * 4.2) * 2 + (-vy * 0.4),
    lookX: 0.6,
    lookY: 0.1,
    smile: 0.3,
  });

  // scarf tails stream behind the wing, the only coral against the cream
  {
    const root = [-36, -174 + bob];
    for (let i = 0; i < 2; i++) {
      const tail = [
        root,
        [root[0] - 24 - i * 4, root[1] + 2 + i * 6 + Math.sin(t * 3.1 + i) * 3],
        [root[0] - 52 - i * 6, root[1] + 11 + i * 8 + Math.sin(t * 3.5 + i) * 4],
        [root[0] - 72 - i * 5, root[1] + 20 + i * 9 + Math.sin(t * 3.2 + i) * 4],
        [root[0] - 54 - i * 6, root[1] + 23 + i * 8],
        [root[0] - 22, root[1] + 11 + i * 5],
      ];
      ctx.fillStyle = i ? mixHex(HP.red, HP.redShade, 0.24) : HP.red;
      ctx.strokeStyle = HP.line;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      tail.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // near leg in front of the frame
  pelicanLeg(ctx, [hip[0] + 2, hip[1] + 3], bikeParts.pedalNear, true, 230);

  // basket in front of the handlebar
  basket(ctx, 82, -168 + bob * 0.3, t, 250);
  // wing tip reaching the grip when riding
  if (wingOut < 0.4) {
    const wingTip = [-10, -151 + bob];
    const grip = [BAR[0] - 1, BAR[1] + 2];
    const arc = bez(wingTip, [10, -180 + bob], [40, -185], grip, 9);
    limb(ctx, arc, 9, 4.5, HP.body, HP.shade, HP.rim, 260, { open: 2, bulge: 0.12, lw: 1.7 });
    ctx.fillStyle = HP.body;
    ctx.beginPath();
    ctx.ellipse(grip[0], grip[1] + 1, 6, 4, 0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = HP.line;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // heart particles when the bird is proud; handled by the scene, not the rig
  ctx.restore();
  void tumble;
}

function blinkAt(t) {
  const p = (t + 1.3) % 4.8;
  if (p < 0.07) return smooth(p / 0.07);
  if (p < 0.15) return 1 - smooth((p - 0.07) / 0.08);
  return 0;
}

// Compact follower used for rescued "wrong" pelicans. They ride small
// bicycles behind the hero, a little out of phase, and are deliberately simpler.
export function drawFollower(ctx, x, y, t, i, pal, seed = 0) {
  const bob = Math.sin(t * 5 + i * 1.5) * 2.5;
  const wheel = t * 7 + i * 2.3;
  ctx.save();
  ctx.translate(x, y + bob);
  const s = 0.58 - i * 0.035;
  ctx.scale(s, s);
  // shadow
  softDab(ctx, 0, 4, 48, 5, 0, 'rgba(52,40,50,1)', 0.24);
  // wheels
  for (const hx of [-34, 36]) {
    ctx.strokeStyle = HP.line;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(hx, -26, 25, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = HP.tyre;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.arc(hx, -26, 25, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = HP.metalShade;
    ctx.lineWidth = 1;
    for (let k = 0; k < 8; k++) {
      const a = wheel + (k / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(hx, -26);
      ctx.lineTo(hx + Math.cos(a) * 23, -26 + Math.sin(a) * 23);
      ctx.stroke();
    }
  }
  // frame
  ctx.strokeStyle = i % 2 ? HP.red : mixHex(HP.red, HP.brass, 0.4);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, -26);
  ctx.lineTo(-4, -58);
  ctx.lineTo(36, -26);
  ctx.moveTo(-4, -58);
  ctx.lineTo(24, -58);
  ctx.stroke();
  // tiny bird body
  ctx.fillStyle = i % 2 ? HP.body : mixHex(HP.body, HP.pouch, 0.25);
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-3, -92, 26, 20, -0.1, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // head, beak
  ctx.beginPath();
  ctx.arc(20, -121, 12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = i % 3 === 0 ? HP.pouch : HP.beak;
  ctx.beginPath();
  ctx.moveTo(28, -124);
  ctx.lineTo(62, -120);
  ctx.lineTo(54, -111);
  ctx.lineTo(28, -114);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // wing
  ctx.strokeStyle = HP.wingShade;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(-17, -92, 15, 9, -0.35, 0, TAU);
  ctx.stroke();
  // eye
  ctx.fillStyle = HP.pupil;
  ctx.beginPath();
  ctx.arc(23, -124, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
  void pal;
  void seed;
}

// A seated, forlorn pelican by the roadside. Rescuing them is the story beat.
export function drawLostPelican(ctx, x, y, t, index, pal) {
  ctx.save();
  ctx.translate(x, y);
  const breathe = Math.sin(t * 1.6 + index) * 1.8;
  softDab(ctx, 0, 3, 46, 5, 0, 'rgba(48,36,50,1)', 0.25);
  // suitcase
  ctx.fillStyle = HP.saddle;
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-19, -18);
  ctx.lineTo(19, -18);
  ctx.quadraticCurveTo(22, -18, 22, -15);
  ctx.lineTo(22, 0);
  ctx.lineTo(-22, 0);
  ctx.lineTo(-22, -15);
  ctx.quadraticCurveTo(-22, -18, -19, -18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = HP.brass;
  ctx.fillRect(-3, -21, 6, 5);
  // body
  ctx.fillStyle = HP.body;
  ctx.beginPath();
  ctx.ellipse(0, -56 + breathe, 28, 34, -0.08, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = HP.shade;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.ellipse(-10, -49 + breathe, 16, 24, -0.2, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // head drooped
  ctx.fillStyle = HP.body;
  ctx.beginPath();
  ctx.arc(12, -99 + breathe, 14, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // beak resting on the ground
  ctx.fillStyle = HP.beak;
  ctx.beginPath();
  ctx.moveTo(18, -100 + breathe);
  ctx.quadraticCurveTo(47, -92, 57, -64);
  ctx.quadraticCurveTo(42, -62, 43, -72);
  ctx.quadraticCurveTo(34, -88, 18, -92 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = HP.pouch;
  ctx.beginPath();
  ctx.moveTo(20, -94 + breathe);
  ctx.quadraticCurveTo(46, -86, 55, -65);
  ctx.quadraticCurveTo(41, -61, 38, -74);
  ctx.quadraticCurveTo(30, -82, 20, -86 + breathe);
  ctx.closePath();
  ctx.fill();
  // wing
  ctx.fillStyle = HP.wing;
  ctx.beginPath();
  ctx.ellipse(-12, -56 + breathe, 21, 15, -0.45, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // sad eye
  ctx.fillStyle = HP.eye;
  ctx.beginPath();
  ctx.arc(15, -102 + breathe, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = HP.pupil;
  ctx.beginPath();
  ctx.arc(16.5, -101 + breathe, 2.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = HP.line;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(9, -108 + breathe);
  ctx.quadraticCurveTo(15, -111 + breathe, 20, -107 + breathe);
  ctx.stroke();
  // a lone feather on the ground
  ctx.strokeStyle = mixHex(HP.shade, HP.line, 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(28, -3);
  ctx.quadraticCurveTo(39, -8, 46, -4);
  ctx.stroke();
  ctx.restore();
  void pal;
}
