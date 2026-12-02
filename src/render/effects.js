import { TAU, clamp, lerp, hash2, makeRng } from '../core/math.js';
import { softDab, brushRibbon } from './paint.js';
import { mixHex, rgba } from './palette.js';

// Everything that moves but is not a character: dust, feathers, sea spray,
// paper confetti, fireflies, wind streaks. Stored in world space where it
// belongs, so it scrolls with the road rather than sticking to the lens.
export class Effects {
  constructor() {
    this.parts = [];
    this.lines = [];
    this.max = 380;
    this.rng = makeRng(0x51f15e);
    this.windT = 0;
  }

  clear() {
    this.parts.length = 0;
    this.lines.length = 0;
  }

  add(p) {
    if (this.parts.length >= this.max) this.parts.shift();
    this.parts.push(p);
  }

  burst(kind, s, y, n = 1, pal, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = (this.rng() - 0.5) * 2.4 + (opts.dir || 0);
      const sp = (opts.speed || 1) * (20 + this.rng() * 110);
      const life = (opts.life || 0.8) * (0.6 + this.rng() * 0.8);
      this.add({
        kind,
        s: s + (this.rng() - 0.5) * 0.4,
        y: y + (this.rng() - 0.5) * 0.3,
        vx: Math.sin(a) * sp,
        vy: (opts.up || 0.5) * sp + this.rng() * 30,
        g: kind === 'feather' ? -14 : kind === 'confetti' ? -5 : -26,
        life,
        maxLife: life,
        size: (opts.size || 1) * (0.6 + this.rng() * 0.9),
        rot: this.rng() * TAU,
        vr: (this.rng() - 0.5) * 7,
        color: opts.color || null,
        pal,
      });
    }
  }

  event(type, p, game) {
    const r = game.r;
    if (!r) return;
    const pal = p && p.pal;
    switch (type) {
      case 'jump':
        this.burst('dust', r.s, 0.04, 7, pal, { speed: 0.55, up: 0.25, life: 0.6, size: 0.9, color: '#d8c39f' });
        break;
      case 'flap':
        this.burst('feather', r.s - 0.2, r.y + 1.3, 4, pal, { speed: 0.65, up: 0.4, life: 1, size: 0.7 });
        break;
      case 'land':
        this.burst('dust', r.s, 0.03, 9 + Math.min(7, (p.air || 0) * 4), pal, { speed: 0.8, up: 0.2, life: 0.7, size: 1 });
        break;
      case 'smash':
        this.burst('dust', r.s, 0.4, 10, pal, { speed: 1, up: 0.6, life: 0.7, size: 1.2 });
        this.burst('confetti', r.s, 0.7, 8, pal, { speed: 0.8, up: 0.5, life: 0.9, size: 0.7 });
        break;
      case 'crash':
        this.burst('feather', r.s, r.y + 1.2, 15, pal, { speed: 1.2, up: 0.8, life: 1.4, size: 0.9 });
        this.burst('dust', r.s, 0.08, 14, pal, { speed: 1, up: 0.4, life: 0.9, size: 1.2 });
        break;
      case 'gap_rescue':
        this.burst('drop', r.s - 1, 0.1, 22, pal, { speed: 1.3, up: 0.8, life: 1, size: 1 });
        this.burst('feather', r.s, r.y + 1, 8, pal, { speed: 0.8, up: 0.8, life: 1.2, size: 0.8 });
        break;
      case 'fish':
        this.burst('spark', r.s, r.y + 1.1, 8, pal, { speed: 0.7, up: 0.3, life: 0.55, size: 0.9, color: pal ? pal.seaGlint : '#fff4c9' });
        break;
      case 'golden':
        this.burst('spark', r.s, r.y + 1.1, 18, pal, { speed: 1, up: 0.5, life: 0.9, size: 1.3, color: pal ? pal.flowerWarm : '#f3c85b' });
        this.burst('confetti', r.s, r.y + 1, 10, pal, { speed: 0.8, up: 0.7, life: 1.2, size: 0.7 });
        break;
      case 'feather':
        this.burst('spark', r.s, r.y + 1.8, 10, pal, { speed: 0.5, up: 0.2, life: 0.9, size: 1, color: '#fffaf0' });
        break;
      case 'rescue':
        this.burst('confetti', p.rescue.s, 0.9, 26, pal, { speed: 0.9, up: 0.9, life: 1.8, size: 0.8 });
        this.burst('spark', p.rescue.s, 1.1, 16, pal, { speed: 0.7, up: 0.6, life: 1.2, size: 1, color: pal ? pal.flowerWarm : '#f3c85b' });
        break;
      case 'near_miss':
        this.burst('spark', r.s, r.y + 1.4, 5, pal, { speed: 0.4, up: 0.3, life: 0.4, size: 0.7, color: pal ? pal.seaGlint : '#fff4c9' });
        break;
      case 'flow_start':
        for (let i = 0; i < 18; i++) {
          this.lines.push({ x: Math.random(), y: 0.25 + Math.random() * 0.55, len: 0.08 + Math.random() * 0.22, a: 0.1 + Math.random() * 0.3, sp: 0.6 + Math.random() * 0.6 });
        }
        break;
      case 'milestone':
        this.burst('confetti', r.s + 2, 1.5, 20, pal, { speed: 0.8, up: 1.1, life: 2, size: 0.8 });
        break;
      default:
        break;
    }
  }

  update(dt, game) {
    const r = game.r;
    this.windT += dt;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.s -= (r.speed * dt * 0.03);
      p.x = (p.x || 0) + p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'feather') {
        p.x += Math.sin(p.life * 8 + p.s) * 8 * dt;
        p.vy += -6 * dt;
      }
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.x -= dt * (0.3 + l.sp);
      l.a -= dt * 0.22;
      if (l.x < -0.3 || l.a <= 0) this.lines.splice(i, 1);
    }
  }

  draw(ctx, view, pal, game) {
    const t = game.t;
    // ambient wind: a few translucent strands moving with the coast
    const speed = game.r.speed || 0;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.27);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (t * (0.03 + i * 0.011) + i * 0.37) % 1.4 - 0.2;
      const x = u * 1280;
      const y = 260 + i * 52 + Math.sin(t * 0.4 + i) * 8;
      ctx.globalAlpha = 0.07 + gust * 0.04;
      ctx.strokeStyle = pal.cream;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 60, y - 7, x + 150 + speed * 5, y + 1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of this.parts) {
      const x = view.toX(p.s) + (p.x || 0);
      const y = view.groundY(p.s) - p.y * view.px;
      if (x < -80 || x > 1380) continue;
      const life = clamp(p.life / p.maxLife, 0, 1);
      switch (p.kind) {
        case 'dust':
          softDab(ctx, x, y, 10 * p.size * (1.5 - life), 5 * p.size * (1.5 - life), 0, p.color || pal.roadShade, 0.22 * life);
          break;
        case 'spark':
          ctx.globalAlpha = life * 0.9;
          ctx.fillStyle = p.color || pal.flowerWarm;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 + p.size * 2.2 * life, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = life * 0.25;
          ctx.beginPath();
          ctx.arc(x, y, 4 + p.size * 5 * (1 - life), 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        case 'feather': {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.min(1, life * 1.8) * 0.9;
          ctx.fillStyle = pal.white;
          ctx.strokeStyle = pal.inkSoft;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.ellipse(0, 0, 2.2 * p.size, 8 * p.size, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, -8 * p.size);
          ctx.lineTo(0, 8 * p.size);
          ctx.strokeStyle = pal.roadShade;
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'confetti': {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = life * 0.9;
          const cols = [pal.flowerWarm, pal.roof, pal.cream, pal.grassLight, pal.flowerPink, pal.seaGlint];
          ctx.fillStyle = cols[(p.s * 7 + p.rot * 3 | 0) % cols.length];
          ctx.fillRect(-2.4 * p.size, -1.2 * p.size, 4.8 * p.size, 2.4 * p.size);
          ctx.restore();
          break;
        }
        case 'drop':
          ctx.globalAlpha = life * 0.7;
          ctx.fillStyle = pal.seaGlint;
          ctx.beginPath();
          ctx.ellipse(x, y, 1.3, 4, 0.2, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        default:
          break;
      }
    }
    // tailwind speed streaks
    if (game.r.flowT > 0) {
      const a = Math.min(0.3, game.r.flowT);
      for (const l of this.lines) {
        const x = l.x * 1280;
        const y = l.y * 720;
        ctx.globalAlpha = l.a * 0.7;
        ctx.strokeStyle = pal.cream;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + l.len * 1280, y - 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      void a;
    }
    // night fireflies: cheap, alive, and tied to the palette
    if (pal.night > 0.05) {
      for (let i = 0; i < 26; i++) {
        const x = ((i * 173 + t * (9 + (i % 4) * 3)) % 1400) - 60;
        const y = 390 + Math.sin(t * 0.6 + i * 1.7) * 38 + (i % 5) * 28;
        const a = (0.2 + 0.8 * Math.abs(Math.sin(t * 0.9 + i))) * pal.night;
        softDab(ctx, x, y, 3.6, 3, 0, pal.flowerWarm, a * 0.5);
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = pal.flowerWarm;
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
}

// Tiny helper used by the UI and the title screen: a drifting feather.
export function drawLooseFeather(ctx, x, y, t, i, pal, scale = 1) {
  const a = Math.sin(t * 0.9 + i * 1.7) * 0.4 + (i % 2 ? 0.5 : -0.4);
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.5 + i) * 12, y + Math.sin(t * 1.3 + i) * 8);
  ctx.rotate(a);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t + i);
  ctx.fillStyle = pal.white;
  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3, 11, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = mixHex(pal.roadShade, pal.ink, 0.3);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 11);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

export { rgba, brushRibbon };
