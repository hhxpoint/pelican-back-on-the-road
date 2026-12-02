import { TAU, PI, clamp, lerp, hash2, smooth } from '../core/math.js';
import { softDab, brushRibbon, contour } from './paint.js';
import { mixHex, rgba } from './palette.js';

const INK = '#3b2b25';
const CREAM = '#fff4d9';

function shadow(ctx, x, y, rx, ry, a = 0.22) {
  softDab(ctx, x, y, rx, ry, 0, 'rgba(49,38,54,1)', a);
}

// driftwood log with a few mushrooms and a rope of seaweed
function log(ctx, o, pal, t) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 3, w * 0.65, 7, 0.3);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.fillStyle = mixHex(pal.saddle || '#7d5d44', pal.roadShade, 0.2);
  ctx.beginPath();
  ctx.moveTo(4, -h * 0.36);
  ctx.quadraticCurveTo(w * 0.16, -h * 0.7, w * 0.38, -h * 0.65);
  ctx.quadraticCurveTo(w * 0.72, -h * 0.74, w - 4, -h * 0.3);
  ctx.lineTo(w - 2, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.warmShadow || pal.shadow;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(w * 0.35, -h * 0.2, w * 0.3, h * 0.17, 0.04, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = mixHex(pal.ink, pal.roadShade, 0.25);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const y = -h * (0.22 + i * 0.09);
    ctx.beginPath();
    ctx.moveTo(w * (0.12 + i * 0.05), y);
    ctx.quadraticCurveTo(w * 0.35, y - 3, w * (0.68 - i * 0.02), y + 1);
    ctx.stroke();
  }
  // broken end grain
  ctx.fillStyle = mixHex(pal.roadLight, pal.roadShade, 0.25);
  ctx.beginPath();
  ctx.ellipse(w - 2, -h * 0.19, 6, h * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = pal.roadShade;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(w - 2, -h * 0.19, 3, 0, TAU);
  ctx.stroke();
  // seaweed
  ctx.strokeStyle = mixHex(pal.grassDark, pal.ink, 0.2);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(w * (0.2 + i * 0.16), -h * 0.55);
    ctx.quadraticCurveTo(w * 0.24 + Math.sin(t * 1.4 + i) * 3, -h * 0.8, w * 0.3, -h * 0.9);
    ctx.stroke();
  }
  // tiny mushrooms
  for (let i = 0; i < 2; i++) {
    const mx = w * (0.15 + i * 0.16);
    const my = -h * 0.62;
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(mx, my, 5, 2.4, 0, PI, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.roadShade;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 0.8, my + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function rock(ctx, o, pal) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 3, w * 0.62, 8, 0.3);
  const pts = [
    [3, 0],
    [w * 0.06, -h * 0.45],
    [w * 0.2, -h * 0.78],
    [w * 0.39, -h * 0.96],
    [w * 0.66, -h * 0.84],
    [w * 0.88, -h * 0.54],
    [w - 2, 0],
  ];
  ctx.fillStyle = mixHex(pal.farLand, pal.roadShade, 0.4);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = mixHex(pal.shadow, pal.farLandShade, 0.35);
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, -h * 0.45);
  ctx.lineTo(w * 0.2, 0);
  ctx.lineTo(w * 0.48, 0);
  ctx.lineTo(w * 0.4, -h * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = mixHex(pal.ink, pal.roadLight, 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, -h * 0.9);
  ctx.quadraticCurveTo(w * 0.55, -h * 0.95, w * 0.7, -h * 0.7);
  ctx.stroke();
  // barnacles
  ctx.fillStyle = pal.flower;
  for (let i = 0; i < 5; i++) {
    const x = w * (0.18 + hash2(i, 3) * 0.6);
    const y = -h * (0.12 + hash2(i, 5) * 0.45);
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + hash2(i, 7) * 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function crab(ctx, o, pal, t) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 0, w * 0.45, 4, 0.24);
  const step = Math.sin(t * 8 + o.s) * 1.5;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  // legs
  for (let i = 0; i < 3; i++) {
    const x = w * (0.22 + i * 0.19);
    ctx.beginPath();
    ctx.moveTo(x, -h * 0.4);
    ctx.lineTo(x - 11, -h * 0.16 + step * (i - 1));
    ctx.lineTo(x - 5, 0);
    ctx.moveTo(x, -h * 0.4);
    ctx.lineTo(x + 12, -h * 0.14 - step * (i - 1));
    ctx.lineTo(x + 6, 0);
    ctx.stroke();
  }
  // shell
  ctx.fillStyle = mixHex(pal.roof, pal.flowerWarm, 0.2);
  ctx.beginPath();
  ctx.ellipse(w / 2, -h * 0.48, w * 0.34, h * 0.35, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // claws
  for (const s of [-1, 1]) {
    const cx = w / 2 + s * w * 0.37;
    const cy = -h * 0.52;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + s * 10, cy - 9);
    ctx.stroke();
  }
  // eyes
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(w / 2 - 6, -h * 0.7, 2, 0, TAU);
  ctx.arc(w / 2 + 6, -h * 0.7, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function sheep(ctx, o, pal, t) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 1, w * 0.52, 5, 0.24);
  // legs
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  for (const lx of [w * 0.35, w * 0.65]) {
    ctx.beginPath();
    ctx.moveTo(lx, -h * 0.2);
    ctx.lineTo(lx - 4, 0);
    ctx.stroke();
  }
  // wool cloud
  const cy = -h * 0.55 + Math.sin(t * 2 + o.s) * 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    softDab(ctx, w / 2 + Math.cos(a) * w * 0.24, cy + Math.sin(a) * h * 0.28, w * 0.18, h * 0.25, 0, i % 3 ? pal.white : pal.roadLight, 0.9);
  }
  ctx.strokeStyle = pal.inkSoft;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(w / 2, cy, w * 0.36, h * 0.3, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // head
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.ellipse(w * 0.23, cy + h * 0.02, 8, 10, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.arc(w * 0.23, cy - 12, 2, 0, TAU);
  ctx.fill();
  // ear and nose
  ctx.fillStyle = pal.roadShade;
  ctx.beginPath();
  ctx.ellipse(w * 0.17, cy - 1, 5, 2.5, -0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function cart(ctx, o, pal, t) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 2, w * 0.6, 8, 0.3);
  // wheels
  for (const wx of [w * 0.23, w * 0.76]) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, -h * 0.2, h * 0.18, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = pal.roadShade;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + t * 0.2;
      ctx.beginPath();
      ctx.moveTo(wx, -h * 0.2);
      ctx.lineTo(wx + Math.cos(a) * h * 0.16, -h * 0.2 + Math.sin(a) * h * 0.16);
      ctx.stroke();
    }
  }
  // cart body
  ctx.fillStyle = mixHex(pal.saddle || '#6e4c39', pal.road, 0.35);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, -h * 0.28);
  ctx.lineTo(w * 0.92, -h * 0.28);
  ctx.lineTo(w * 0.85, -h * 0.62);
  ctx.lineTo(w * 0.14, -h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = pal.roadShade;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(w * (0.16 + i * 0.17), -h * 0.32);
    ctx.lineTo(w * (0.19 + i * 0.17), -h * 0.58);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // fish crates
  for (let i = 0; i < 3; i++) {
    const x = w * (0.22 + i * 0.22);
    const y = -h * 0.62;
    ctx.fillStyle = mixHex(pal.road, pal.white, 0.28);
    ctx.fillRect(x - 9, y - 18, 18, 18);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - 9, y - 18, 18, 18);
    ctx.fillStyle = pal.roof;
    ctx.beginPath();
    ctx.ellipse(x, y - 20, 7, 3, 0.1, 0, TAU);
    ctx.fill();
  }
  // handle
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.9, -h * 0.5);
  ctx.lineTo(w * 1.02, -h * 0.68);
  ctx.stroke();
  ctx.restore();
}

function barrier(ctx, o, pal) {
  const w = o.w * 74;
  const h = o.h * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 1, w * 0.6, 5, 0.25);
  ctx.fillStyle = mixHex(pal.road, pal.roadLight, 0.5);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(0, -h, w, h * 0.55);
  ctx.strokeRect(0, -h, w, h * 0.55);
  ctx.fillStyle = pal.roof;
  for (let i = 0; i < 3; i++) ctx.fillRect(i * w * 0.33 + 2, -h + 3, w * 0.2, h * 0.49);
  ctx.fillStyle = pal.roadShade;
  ctx.fillRect(w * 0.16, -h * 0.45, w * 0.08, h * 0.45);
  ctx.fillRect(w * 0.76, -h * 0.45, w * 0.08, h * 0.45);
  ctx.restore();
}

function net(ctx, o, pal, t) {
  const w = o.w * 74;
  const top = o.h * 74;
  const clear = o.clearance * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  shadow(ctx, w / 2, 1, w * 0.5, 5, 0.24);
  // poles
  for (const px of [0, w]) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px + (px ? -1 : 1), -top);
    ctx.stroke();
    ctx.strokeStyle = mixHex(pal.saddle || '#6f4d36', pal.road, 0.25);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px + (px ? -1 : 1), -top);
    ctx.stroke();
  }
  // hanging net with a sagging lower edge (above the road)
  const rope = (y, sag, alpha) => {
    ctx.strokeStyle = rgba(pal.white, alpha);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(w / 2, y + sag, w, y);
    ctx.stroke();
  };
  for (let i = 0; i < 7; i++) rope(-clear - i * 12, 9 + Math.sin(t * 1.2 + i) * 2, 0.55);
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = rgba(pal.white, 0.4);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo((i / 9) * w, -clear);
    ctx.quadraticCurveTo((i / 9) * w + 4, -clear - 32, (i / 9) * w + 2, -clear - 74);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const fx = (i + 0.5) * (w / 5);
    const fy = -clear - 30 - (i % 2) * 14;
    ctx.fillStyle = i % 2 ? pal.flowerWarm : pal.roof;
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  // little "DUCK" pennant
  ctx.fillStyle = pal.cream;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, -clear - 13);
  ctx.lineTo(w * 0.72, -clear - 10);
  ctx.lineTo(w * 0.5, -clear - 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

function branch(ctx, o, pal, t) {
  const w = o.w * 74;
  const top = o.h * 74;
  const clear = o.clearance * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  // trunk on the right, branch reaching left
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(w + 2, 0);
  ctx.quadraticCurveTo(w - 4, -top * 0.5, w * 0.25, -top);
  ctx.stroke();
  ctx.strokeStyle = mixHex(pal.saddle || '#6f4b37', pal.roadShade, 0.3);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w + 2, 0);
  ctx.quadraticCurveTo(w - 4, -top * 0.5, w * 0.25, -top);
  ctx.stroke();
  // side branches
  for (let i = 0; i < 3; i++) {
    const x = w * (0.36 + i * 0.18);
    const y = -top * (0.72 + i * 0.08);
    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 15, y - 20);
    ctx.stroke();
  }
  // foliage clumps
  for (let i = 0; i < 16; i++) {
    const x = w * (0.12 + hash2(i, 5) * 0.85);
    const y = -top * (0.58 + hash2(i, 9) * 0.35);
    const r = 8 + hash2(i, 11) * 12;
    softDab(ctx, x, y + Math.sin(t * 1.2 + i) * 1.2, r, r * 0.72, 0, i % 3 ? pal.grass : pal.grassDark, 0.8);
    softDab(ctx, x - 3, y - 4, r * 0.5, r * 0.36, 0, pal.grassLight, 0.5);
  }
  // hanging vines in the clearance
  ctx.strokeStyle = rgba(pal.grassDark, 0.8);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const x = w * (0.25 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(x, -clear + 2);
    ctx.quadraticCurveTo(x + Math.sin(t + i) * 2, -clear - 20, x - 3, -clear - 35);
    ctx.stroke();
  }
  ctx.restore();
}

function banner(ctx, o, pal, t) {
  const w = o.w * 74;
  const top = o.h * 74;
  const clear = o.clearance * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  // two poles
  for (const px of [0, w]) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, -top);
    ctx.stroke();
  }
  const n = 6;
  const col = [pal.roof, pal.flowerWarm, pal.cream, pal.grassLight, pal.flowerPink, pal.roof];
  for (let i = 0; i < n; i++) {
    const x = (i / n) * w;
    const y = -clear + Math.sin(t * 1.5 + i * 0.7) * 2;
    ctx.fillStyle = col[i % col.length];
    ctx.beginPath();
    ctx.moveTo(x + 1, y);
    ctx.lineTo(x + w / n - 1, y);
    ctx.lineTo(x + w / n * 0.5, y + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(pal.inkSoft, 0.75);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -clear);
  ctx.quadraticCurveTo(w / 2, -clear + 9, w, -clear);
  ctx.stroke();
  ctx.restore();
}

function umbrella(ctx, o, pal, t) {
  const w = o.w * 74;
  const top = o.h * 74;
  const clear = o.clearance * 74;
  ctx.save();
  ctx.translate(-w / 2, 0);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(w * 0.18, 0);
  ctx.lineTo(w * 0.3, -top * 0.7);
  ctx.stroke();
  // canopy, tilted and low
  const cx = w * 0.5;
  const cy = -clear;
  ctx.fillStyle = mixHex(pal.roof, pal.flowerWarm, 0.32);
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.6, top * 0.18, -0.12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba(pal.cream, 0.7);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const a = -0.8 + i * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * w * 0.57, cy + Math.sin(a) * top * 0.17);
    ctx.stroke();
  }
  // tassels swaying
  for (let i = 0; i < 4; i++) {
    const x = cx - w * 0.45 + i * w * 0.3;
    ctx.strokeStyle = pal.flowerWarm;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, cy + 4);
    ctx.lineTo(x + Math.sin(t * 2 + i) * 3, cy + 14);
    ctx.stroke();
  }
  ctx.restore();
}

// pickups
export function drawFish(ctx, x, y, t, phase, pal, golden = false) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3.2 + phase) * 3);
  ctx.rotate(Math.sin(t * 2 + phase) * 0.1);
  const s = golden ? 1.45 : 1.16;
  ctx.scale(s, s);
  const glow = golden ? pal.flowerWarm : pal.seaGlint;
  softDab(ctx, 0, 0, 30, 23, 0, glow, golden ? 0.45 : 0.22);
  softDab(ctx, 0, 0, 16, 12, 0, golden ? pal.brassLight : pal.white, 0.22);
  // forked tail, cool and translucent against the warm body
  ctx.fillStyle = golden ? mixHex(pal.brass, pal.flowerWarm, 0.35) : mixHex(pal.roof, pal.flowerWarm, 0.25);
  ctx.strokeStyle = mixHex(pal.inkSoft, pal.seaMid, 0.25);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-25, -9);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-23, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba(pal.white, 0.42);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-21, -4);
  ctx.stroke();
  // body: a small koi, warm against the blue sea
  const grad = ctx.createLinearGradient(0, -8, 0, 7);
  if (golden) {
    grad.addColorStop(0, pal.brassLight);
    grad.addColorStop(0.5, pal.brass);
    grad.addColorStop(1, mixHex(pal.brass, pal.roof, 0.3));
  } else {
    grad.addColorStop(0, mixHex(pal.roof, pal.flowerWarm, 0.24));
    grad.addColorStop(0.36, pal.flowerWarm);
    grad.addColorStop(0.76, pal.roadLight);
    grad.addColorStop(1, pal.white);
  }
  ctx.fillStyle = grad;
  ctx.strokeStyle = mixHex(pal.inkSoft, pal.seaMid, 0.25);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 6.5, 0.02, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // lit upper side
  ctx.fillStyle = golden ? pal.brassLight : mixHex(pal.white, pal.flowerWarm, 0.24);
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.ellipse(1, -2.2, 11, 2.4, -0.12, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // dorsal fin
  ctx.fillStyle = golden ? pal.flowerWarm : mixHex(pal.roof, pal.flowerPink, 0.3);
  ctx.beginPath();
  ctx.moveTo(-2, -4.5);
  ctx.quadraticCurveTo(0, -11, 8, -7);
  ctx.quadraticCurveTo(5, -4.5, 4, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(pal.inkSoft, 0.5);
  ctx.lineWidth = 0.6;
  ctx.stroke();
  // mouth and a warm side stripe
  ctx.strokeStyle = rgba(pal.inkSoft, 0.55);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(15, -0.8);
  ctx.lineTo(11, 1);
  ctx.stroke();
  ctx.strokeStyle = rgba(pal.white, 0.35);
  ctx.beginPath();
  ctx.moveTo(-9, 2.4);
  ctx.quadraticCurveTo(0, 4.4, 10, 2);
  ctx.stroke();
  // gill and eye
  ctx.strokeStyle = rgba(pal.inkSoft, 0.4);
  ctx.beginPath();
  ctx.arc(3, 0, 5, -0.6, 0.6);
  ctx.stroke();
  ctx.fillStyle = pal.pupil || pal.ink;
  ctx.beginPath();
  ctx.arc(6.4, -1.7, 1.35, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.arc(6.8, -2.2, 0.5, 0, TAU);
  ctx.fill();
  // a tiny sparkle on the back
  ctx.strokeStyle = pal.white;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2, -5.2);
  ctx.lineTo(2, -5.4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawFeather(ctx, x, y, t, phase, pal, scale = 1) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.4 + phase) * 5);
  ctx.rotate(-0.45 + Math.sin(t * 1.7 + phase) * 0.15);
  ctx.scale(scale, scale);
  softDab(ctx, 0, 0, 22, 19, 0, pal.golden ? pal.flowerWarm : pal.white, 0.18);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.3;
  ctx.fillStyle = mixHex(pal.white, pal.flowerWarm, 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.quadraticCurveTo(-8, 0, -2, -14);
  ctx.quadraticCurveTo(4, -8, 4, 0);
  ctx.quadraticCurveTo(9, 2, 7, 7);
  ctx.quadraticCurveTo(4, 10, 0, 14);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = mixHex(pal.roadShade, pal.ink, 0.3);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.quadraticCurveTo(-3, 2, -2, -13);
  ctx.stroke();
  ctx.restore();
}

export function drawGoldHeart(ctx, x, y, s, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = pal.flowerWarm;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.8);
  ctx.bezierCurveTo(-s * 1.3, -s * 0.2, -s * 0.6, -s, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.6, -s, s * 1.3, -s * 0.2, 0, s * 0.8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.brassLight;
  ctx.beginPath();
  ctx.arc(-s * 0.3, -s * 0.25, s * 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// world props: mileposts, signs, tufts, stranded suitcase
export function drawProp(ctx, p, x, groundY, t, pal) {
  if (p.kind === 'milestone') {
    const big = p.big;
    ctx.save();
    ctx.translate(x, groundY);
    shadow(ctx, 0, 2, 16, 4, 0.25);
    const h = big ? 54 : 38;
    ctx.fillStyle = mixHex(pal.roadLight, pal.road, 0.4);
    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-7, -h);
    ctx.quadraticCurveTo(0, -h - 6, 7, -h);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.font = `${big ? 16 : 12}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.label || ''), 0, -h * 0.55);
    ctx.fillStyle = mixHex(pal.roadShade, pal.ink, 0.2);
    ctx.font = '8px Georgia, serif';
    ctx.fillText('M', 0, -h * 0.25);
    ctx.restore();
  } else if (p.kind === 'warning') {
    ctx.save();
    ctx.translate(x + (p.side === 'left' ? -14 : 14), groundY);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -27);
    ctx.stroke();
    ctx.fillStyle = pal.flowerWarm;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(16, -22);
    ctx.lineTo(0, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.inkSoft;
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.font = 'bold 8px Georgia, serif';
    ctx.fillText('!', 4, -21);
    ctx.restore();
  } else if (p.kind === 'tuft' || p.kind === 'flowers') {
    // these are painted by the foreground system in the scene
    void p;
  } else if (p.kind === 'sheep_group') {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      const sx = x + (i - 1) * 32;
      const sy = groundY + (i - 1) * 8;
      shadow(ctx, sx, sy + 1, 17, 3, 0.15);
      for (let k = 0; k < 7; k++) {
        softDab(ctx, sx + (k - 3) * 4, sy - 14 - Math.abs(k - 3) * 2, 8, 6, 0, k % 2 ? pal.white : pal.roadLight, 0.8);
      }
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.ellipse(sx - 13, sy - 15, 4.5, 6, -0.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  } else if (p.kind === 'rescue_basket') {
    ctx.save();
    ctx.translate(x, groundY);
    shadow(ctx, 0, 2, 13, 3, 0.2);
    ctx.fillStyle = pal.roadShade;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -6, 12, 5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -9, 10, PI, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (p.kind === 'feather_trail') {
    for (let i = 0; i < (p.n || 3); i++) drawFeather(ctx, x + i * 9, groundY - 8 - Math.sin(t * 2 + i) * 4, t, i * 1.3, pal, 0.5);
  }
}

export function drawObstacle(ctx, o, x, groundY, t, pal) {
  ctx.save();
  ctx.translate(x + (o.w * 74) / 2, groundY);
  switch (o.type) {
    case 'log':
      log(ctx, o, pal, t);
      break;
    case 'rock':
      rock(ctx, o, pal);
      break;
    case 'crab':
      crab(ctx, o, pal, t);
      break;
    case 'sheep':
      sheep(ctx, o, pal, t);
      break;
    case 'cart':
      cart(ctx, o, pal, t);
      break;
    case 'barrier':
      barrier(ctx, o, pal);
      break;
    case 'net':
      net(ctx, o, pal, t);
      break;
    case 'branch':
      branch(ctx, o, pal, t);
      break;
    case 'banner':
      banner(ctx, o, pal, t);
      break;
    case 'umbrella':
      umbrella(ctx, o, pal, t);
      break;
    default:
      break;
  }
  // a hint glyph is a small warm halo so the eye learns the obstacle type
  if (o.hint && !o.passed) {
    const hy = o.kind === 'tuck' ? -o.clearance * 74 - 18 : -o.h * 74 - 22;
    softDab(ctx, (o.w * 74) / 2, hy, 18, 12, 0, pal.flowerWarm, 0.22);
  }
  ctx.restore();
}

export { shadow, INK, CREAM };
