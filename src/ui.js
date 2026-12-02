import { VW, VH, CFG, FONT_SERIF, FONT_HAND } from './core/config.js';
import { TAU, PI, clamp, lerp, smooth, smoothstep, hash2 } from './core/math.js';
import { mixHex, rgba } from './render/palette.js';
import { brushRibbon, softDab } from './render/paint.js';
import { drawFish, drawFeather, drawGoldHeart } from './render/props.js';

// A stroke alphabet, drawn the same way the scenery is painted: a loaded brush
// with a wobble, not a font file. It keeps the HUD and the title in the film.
const GLYPH = {
  A: [[[0, 10], [3, 0], [6, 10]], [[1.1, 6.2], [4.9, 6.2]]],
  B: [[[0, 0], [0, 10], [3.7, 10], [5, 8.7], [5, 6.1], [3.6, 5], [0, 5]], [[3.6, 5], [5.2, 3.8], [5.2, 1.2], [4, 0], [0, 0]]],
  C: [[[5.5, 1.2], [4.1, 0], [2, 0], [.4, 1.8], [.4, 8.2], [2, 10], [4.3, 10], [5.6, 8.5]]],
  D: [[[0, 0], [0, 10], [3.4, 10], [5.3, 8], [5.3, 2], [3.4, 0], [0, 0]]],
  E: [[[5.4, 0], [0, 0], [0, 10], [5.4, 10]], [[0, 5], [4.5, 5]]],
  F: [[[5.4, 0], [0, 0], [0, 10]], [[0, 5], [4.4, 5]]],
  G: [[[5.5, 1.2], [4.1, 0], [2, 0], [.4, 1.8], [.4, 8.2], [2, 10], [4.4, 10], [5.6, 8.4], [5.6, 5.3], [3.2, 5.3]]],
  H: [[[0, 0], [0, 10]], [[6, 0], [6, 10]], [[0, 5], [6, 5]]],
  I: [[[1.5, 0], [4.5, 0]], [[3, 0], [3, 10]], [[1.5, 10], [4.5, 10]]],
  J: [[[5, 0], [5, 8], [3.8, 10], [1.6, 10], [.3, 8.4]]],
  K: [[[0, 0], [0, 10]], [[5.6, 0], [0, 5.6]], [[1.7, 3.8], [5.8, 10]]],
  L: [[[0, 0], [0, 10], [5, 10]]],
  M: [[[0, 10], [0, 0], [3.3, 6.2], [6.6, 0], [6.6, 10]]],
  N: [[[0, 10], [0, 0], [6, 10], [6, 0]]],
  O: [[[3, 0], [1.1, 1], [0, 3], [0, 7], [1.1, 9], [3, 10], [4.9, 9], [6, 7], [6, 3], [4.9, 1], [3, 0]]],
  P: [[[0, 10], [0, 0], [4, 0], [5.4, 1.3], [5.4, 4], [4, 5.3], [0, 5.3]]],
  Q: [[[3, 0], [1.1, 1], [0, 3], [0, 7], [1.1, 9], [3, 10], [4.9, 9], [6, 7], [6, 3], [4.9, 1], [3, 0]], [[3.6, 7.5], [6.4, 11]]],
  R: [[[0, 10], [0, 0], [4, 0], [5.5, 1.4], [5.5, 4], [4, 5.4], [0, 5.4]], [[2.8, 5.4], [5.8, 10]]],
  S: [[[5.3, 1.2], [3.8, 0], [1.8, 0], [.4, 1.3], [.4, 3.8], [1.8, 5], [3.8, 5], [5.4, 6.4], [5.4, 8.8], [3.9, 10], [1.6, 10], [0, 8.6]]],
  T: [[[0, 0], [6, 0]], [[3, 0], [3, 10]]],
  U: [[[0, 0], [0, 7.8], [1.3, 9.7], [3, 10], [4.7, 9.7], [6, 7.8], [6, 0]]],
  V: [[[0, 0], [3, 10], [6, 0]]],
  W: [[[0, 0], [1.5, 10], [3.5, 4], [5.5, 10], [7, 0]]],
  X: [[[0, 0], [6, 10]], [[6, 0], [0, 10]]],
  Y: [[[0, 0], [3, 5], [6, 0]], [[3, 5], [3, 10]]],
  Z: [[[0, 0], [6, 0], [0, 10], [6, 10]]],
  0: [[[3, 0], [1.2, 1], [.4, 3], [.4, 7], [1.2, 9], [3, 10], [4.8, 9], [5.6, 7], [5.6, 3], [4.8, 1], [3, 0]]],
  1: [[[1.2, 2], [3, 0], [3, 10]], [[1.5, 10], [4.5, 10]]],
  2: [[[.4, 1.8], [1.8, 0], [3.8, 0], [5.3, 1.6], [5.3, 3.8], [.4, 10], [5.5, 10]]],
  3: [[[.5, 1], [2, 0], [4.1, 0], [5.5, 1.6], [5.5, 4], [3.8, 5.1], [5.4, 6.2], [5.4, 8.7], [3.8, 10], [1.8, 10], [.3, 9]]],
  4: [[[4.5, 10], [4.5, 0], [.3, 6.6], [5.7, 6.6]]],
  5: [[[5.2, 0], [1.1, 0], [.6, 4.4], [2.1, 3.8], [3.9, 3.8], [5.4, 5.2], [5.4, 8.4], [3.8, 10], [1.8, 10], [.4, 9.1]]],
  6: [[[5.1, 1.2], [3.5, 0], [1.8, 0], [.5, 1.8], [.3, 5.4], [1.2, 8.8], [3, 10], [4.6, 9.2], [5.5, 7.4], [5.5, 5.2], [4.5, 4], [2.9, 4], [1.4, 4.8], [.4, 6]]],
  7: [[[.3, 0], [5.6, 0], [2.2, 10]]],
  8: [[[3, 4.9], [1.3, 3.8], [1.3, 1.4], [3, 0], [4.7, 1.4], [4.7, 3.8], [3, 4.9], [1.1, 6.2], [1.1, 8.6], [3, 10], [4.9, 8.6], [4.9, 6.2], [3, 4.9]]],
  9: [[[5.2, 4.3], [3.6, 5.5], [2, 5.5], [.5, 4.2], [.5, 1.4], [2, 0], [3.9, 0], [5.4, 1.3], [5.4, 5.8], [4.3, 8.8], [2.9, 10], [1.3, 10], [.2, 9]]],
  '.': [[[2.8, 9.2], [3.2, 9.8]]],
  ',': [[[3.2, 9.2], [2.5, 11.2]]],
  ':': [[[3, 3.6], [3.2, 4.2]], [[3, 8.4], [3.2, 9]]],
  '-': [[[1, 5], [5, 5]]],
  '/': [[[.4, 10], [5.4, 0]]],
  '+': [[[3, 2.6], [3, 7.4]], [[.6, 5], [5.4, 5]]],
  '!': [[[3, 0], [3, 6.8]], [[3, 9.2], [3.2, 9.8]]],
  '?': [[[.5, 1.6], [1.8, 0], [4, 0], [5.4, 1.7], [5.4, 3.6], [3, 5.3], [3, 7]], [[3, 9.2], [3.2, 9.8]]],
  "'": [[[3, 0], [2.6, 2.2]]],
  '·': [[[3, 5], [3.3, 5.4]]],
  ' ': [],
};

const CHAR_W = 6;
function glyphWidth(ch) {
  return ch === 'M' ? 7.2 : ch === 'W' ? 7.8 : ch === ' ' ? 4.2 : 6.1;
}
function textWidth(text, size, track = 1.2) {
  let w = 0;
  for (const ch of text) w += (glyphWidth(ch) + track) * (size / 10);
  return Math.max(0, w - track * (size / 10));
}

function inkText(ctx, text, x, y, size, color, o = {}) {
  const track = o.track == null ? 1.1 : o.track;
  const jitter = o.jitter == null ? 0.6 : o.jitter;
  const alpha = o.alpha == null ? 1 : o.alpha;
  const align = o.align || 'left';
  let cx = x;
  const width = textWidth(text, size, track);
  if (align === 'center') cx -= width / 2;
  else if (align === 'right') cx -= width;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const g = GLYPH[ch];
    if (!g || !g.length) {
      cx += (glyphWidth(ch) + track) * (size / 10);
      continue;
    }
    ctx.save();
    const wob = Math.sin(i * 2.3 + (o.seed || 0)) * Math.min(1.6, size * 0.012);
    ctx.translate(cx, y + wob);
    const j = jitter * (size / 10);
    for (let p = 0; p < g.length; p++) {
      const path = g[p];
      const pts = path.map((q, k) => [q[0] * size / 10 + (hash2(i * 13 + p, k + (o.seed || 0)) - 0.5) * j, q[1] * size / 10 + (hash2(i * 7 + p, k + 9 + (o.seed || 0)) - 0.5) * j]);
      if (o.shadow !== false) {
        ctx.globalAlpha = alpha * 0.28;
        ctx.strokeStyle = o.shadowColor || '#2d211e';
        ctx.lineWidth = Math.max(1, size * 0.085);
        ctx.beginPath();
        pts.forEach((q, k) => (k ? ctx.lineTo(q[0] + size * 0.035, q[1] + size * 0.045) : ctx.moveTo(q[0] + size * 0.035, q[1] + size * 0.045)));
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.7, (o.weight || 0.065) * size);
      ctx.beginPath();
      pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.stroke();
      if (o.highlight) {
        ctx.globalAlpha = alpha * 0.35;
        ctx.strokeStyle = o.highlight;
        ctx.lineWidth = Math.max(0.5, size * 0.018);
        ctx.beginPath();
        pts.forEach((q, k) => (k ? ctx.lineTo(q[0] - size * 0.008, q[1] - size * 0.012) : ctx.moveTo(q[0] - size * 0.008, q[1] - size * 0.012)));
        ctx.stroke();
      }
    }
    ctx.restore();
    cx += (glyphWidth(ch) + track) * (size / 10);
  }
  return cx;
}

function chinese(ctx, text, x, y, size, color, o = {}) {
  ctx.save();
  ctx.font = `${o.weight || 500} ${size}px ${o.font || FONT_SERIF}`;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  ctx.letterSpacing = o.tracking ? `${o.tracking}px` : '0px';
  if (o.shadow !== false) {
    ctx.fillStyle = o.shadowColor || 'rgba(36,24,26,.28)';
    ctx.fillText(text, x + 1.5, y + 2);
  }
  ctx.fillStyle = color;
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function card(ctx, x, y, w, h, o = {}) {
  ctx.save();
  if (o.rot) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(o.rot);
    ctx.translate(-w / 2, -h / 2);
    x = 0;
    y = 0;
  }
  ctx.shadowColor = 'rgba(20,14,25,.28)';
  ctx.shadowBlur = o.shadow == null ? 20 : o.shadow;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = o.fill || '#f3e3c2';
  roundRect(ctx, x, y, w, h, o.r || 5);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = o.stroke || 'rgba(65,45,34,.72)';
  ctx.lineWidth = o.lw || 1.4;
  roundRect(ctx, x, y, w, h, o.r || 5);
  ctx.stroke();
  if (o.inner) {
    ctx.strokeStyle = 'rgba(255,250,225,.45)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 3);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.72);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.22, x - s * 0.62, y - s * 0.95, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.62, y - s * 0.95, x + s * 1.25, y - s * 0.22, x, y + s * 0.72);
  ctx.closePath();
}

export class UI {
  constructor({ game, save, audio, scene, platform }) {
    this.game = game;
    this.save = save;
    this.audio = audio;
    this.scene = scene;
    this.platform = platform;
    this.buttons = [];
    this.pressed = null;
    this.toasts = [];
    this.bigCard = null;
    this.hintSeen = new Set();
    this.introT = 0;
    this.onRunStart = null;
    this.shareHandler = null;
  }

  resetUi() {
    this.toasts.length = 0;
    this.bigCard = null;
    this.buttons.length = 0;
    this.pressed = null;
    this.introT = 0;
  }

  event(type, p) {
    const pal = this.scene.pal;
    switch (type) {
      case 'rescue':
        this.toasts.push({ text: `${p.name} 跟上了`, sub: `第 ${p.rescues} 只 · 心之羽 +1`, ttl: 3.4, life: 3.4, style: 'rescue' });
        break;
      case 'fish':
        if (p.fish % 10 === 0) this.toasts.push({ text: `鱼群 × ${p.fish}`, sub: '继续沿着海岸线', ttl: 1.7, life: 1.7, style: 'small' });
        break;
      case 'golden':
        this.toasts.push({ text: '金色鱼', sub: '心之羽 +1', ttl: 2.3, life: 2.3, style: 'gold' });
        break;
      case 'feather':
        this.toasts.push({ text: '一片羽毛', sub: '收藏在车篮里', ttl: 1.8, life: 1.8, style: 'small' });
        break;
      case 'day':
        this.bigCard = { title: p.en || '', cn: p.name || '', ttl: 3.1, life: 3.1 };
        break;
      case 'flow_start':
        this.bigCard = { title: 'TAILWIND', cn: '顺风', ttl: 2.2, life: 2.2, wind: true };
        break;
      case 'milestone':
        this.toasts.push({ text: `${p.metres} M`, sub: p.metres === 1440 ? 'a last good frame' : '海岸在脚下展开', ttl: 2.6, life: 2.6, style: 'milestone' });
        break;
      case 'crash':
        this.toasts.push({ text: '稳住', sub: p.cause === 'duck' ? '要俯身' : '要跃起', ttl: 1.8, life: 1.8, style: 'warn' });
        break;
      case 'near_miss':
        if (this.game.r.nearMisses % 3 === 0) this.toasts.push({ text: '擦身而过', sub: '顺风 +', ttl: 1.4, life: 1.4, style: 'small' });
        break;
      case 'pause':
        this.bigCard = null;
        this.toasts.length = 0;
        this.pressed = null;
        break;
      default:
        break;
    }
    void pal;
  }

  update(dt) {
    this.introT += dt;
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const t = this.toasts[i];
      t.life -= dt;
      if (t.life <= 0) this.toasts.splice(i, 1);
    }
    if (this.bigCard) {
      this.bigCard.life -= dt;
      if (this.bigCard.life <= 0) this.bigCard = null;
    }
    for (const b of this.buttons) b.hover = false;
    this.buttons = this.buttons.filter((b) => b.state === this.game.state || b.state === '*');
  }

  pointerDown(x, y, game) {
    for (const b of this.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.pressed = b;
        b.press = 1;
        if (this.audio) this.audio.ui('down');
        return true;
      }
    }
    this.pressed = null;
    return false;
  }

  pointerUp(x, y, game) {
    const b = this.pressed;
    this.pressed = null;
    if (!b) return false;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      this._act(b.id, game);
      return true;
    }
    return false;
  }

  dragBegan() {}

  gesture() {}

  tapAnywhere(x, y, game) {
    if (game.state === 'title') {
      this._act('start', game);
      return true;
    }
    return false;
  }

  key(code, game) {
    if (code === 'KeyM') {
      this.toggleSound();
      return true;
    }
    if (game.state === 'title' && (code === 'Space' || code === 'Enter')) {
      this._act('start', game);
      return true;
    }
    if (game.state === 'run' && (code === 'KeyP' || code === 'Escape')) {
      game.pause();
      return true;
    }
    if (game.state === 'pause') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Space' || code === 'Enter') {
        game.resume();
        return true;
      }
      if (code === 'KeyR') {
        game.restart();
        return true;
      }
    }
    if (game.state === 'over') {
      if (code === 'KeyR' || code === 'Enter' || code === 'Space') {
        this._act('restart', game);
        return true;
      }
    }
    return false;
  }

  _act(id, game) {
    if (this.audio) this.audio.ui('up');
    switch (id) {
      case 'start':
        if (this.audio) this.audio.unlock();
        this.resetUi();
        game.start();
        break;
      case 'restart':
        this.resetUi();
        game.restart();
        if (this.audio) this.audio.unlock();
        break;
      case 'resume':
        this.resetUi();
        game.resume();
        break;
      case 'home':
        this.resetUi();
        game.toTitle();
        break;
      case 'pause':
        game.pause();
        break;
      case 'sound':
        this.toggleSound();
        break;
      case 'music':
        this.toggleMusic();
        break;
      case 'quality':
        this.cycleQuality();
        break;
      case 'share':
        if (this.shareHandler) this.shareHandler();
        else if (this.platform && this.platform.share) this.platform.share();
        break;
      default:
        break;
    }
  }

  toggleSound() {
    const v = !this.save.data.settings.sound;
    this.save.setSetting('sound', v);
    if (this.audio) this.audio.setEnabled(v);
  }
  toggleMusic() {
    const v = !this.save.data.settings.music;
    this.save.setSetting('music', v);
    if (this.audio) this.audio.setMusic(v);
  }
  cycleQuality() {
    const order = ['auto', 'low', 'medium', 'high'];
    const cur = this.save.data.settings.quality;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.save.setSetting('quality', next);
    this.toasts.push({ text: `画质 · ${next}`, sub: '下次启动时生效', ttl: 2, life: 2, style: 'small' });
  }

  resize(w, h, dpr, safe) {
    this.safe = safe || { top: 0, right: 0, bottom: 0, left: 0 };
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  draw(ctx, game) {
    this.buttons = [];
    const pal = this.scene ? this.scene.pal : null;
    if (!pal) return;
    switch (game.state) {
      case 'title':
        this._drawTitle(ctx, game, pal);
        break;
      case 'run':
        this._drawHud(ctx, game, pal);
        break;
      case 'pause':
        this._drawPause(ctx, game, pal);
        break;
      case 'over':
        this._drawOver(ctx, game, pal);
        break;
      default:
        break;
    }
    this._drawButtons(ctx, game, pal);
    if (game.state === 'run') {
      this._drawToasts(ctx, game, pal);
      this._drawBigCard(ctx, game, pal);
      this._drawCornerMark(ctx, game, pal);
    }
  }

  _button(id, x, y, w, h, label, sub, state, style = 'paper') {
    this.buttons.push({ id, x, y, w, h, label, sub, state, style, press: 0, dark: state === 'pause' || state === 'over' });
  }

  _drawButtons(ctx, game, pal) {
    for (const b of this.buttons) {
      const down = this.pressed === b || b.press > 0;
      if (b.press > 0) b.press = Math.max(0, b.press - 0.08);
      ctx.save();
      const dy = down ? 2 : 0;
      if (b.style === 'icon') {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = down ? rgba(pal.uiInk, 0.12) : b.dark ? rgba(pal.uiInk, 0.05) : rgba(pal.cream, 0.14);
        roundRect(ctx, b.x, b.y, b.w, b.h, b.w / 2);
        ctx.fill();
        ctx.strokeStyle = b.dark ? rgba(pal.uiInk, 0.3) : rgba(pal.cream, 0.38);
        ctx.lineWidth = 1;
        roundRect(ctx, b.x, b.y, b.w, b.h, b.w / 2);
        ctx.stroke();
        this._icon(ctx, b.id, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.34, pal, b.dark ? pal.uiInk : pal.cream);
      } else {
        const big = b.h >= 72;
        card(ctx, b.x, b.y + dy, b.w, b.h, { fill: b.id === 'start' || b.id === 'restart' ? '#f5e4bf' : 'rgba(244,229,199,.9)', rot: b.id === 'start' ? -0.01 : 0, shadow: 12, r: 3 });
        inkText(ctx, b.label, b.x + b.w / 2, b.y + (big ? 16 : 11) + dy, big ? 30 : 18, pal.uiInk, { align: 'center', weight: 0.08, track: 1.6, seed: b.id.length * 9 });
        if (b.sub) chinese(ctx, b.sub, b.x + b.w / 2, b.y + b.h - (big ? 8 : 6) + dy, big ? 12 : 9, rgba(pal.ink, 0.68), { align: 'center', weight: 400, shadow: false });
      }
      ctx.restore();
    }
  }

  _icon(ctx, id, x, y, s, pal, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color || pal.cream;
    ctx.fillStyle = color || pal.cream;
    ctx.lineWidth = 1.7;
    if (id === 'sound') {
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.35);
      ctx.lineTo(-s * 0.35, -s * 0.35);
      ctx.lineTo(s * 0.15, -s * 0.8);
      ctx.lineTo(s * 0.15, s * 0.8);
      ctx.lineTo(-s * 0.35, s * 0.35);
      ctx.lineTo(-s, s * 0.35);
      ctx.closePath();
      ctx.stroke();
      if (this.save.data.settings.sound) {
        ctx.beginPath();
        ctx.arc(0, 0, s * 1.1, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, s * 1.6, -0.7, 0.7);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(s * 0.6, -s * 0.6);
        ctx.lineTo(s * 1.4, s * 0.6);
        ctx.moveTo(s * 1.4, -s * 0.6);
        ctx.lineTo(s * 0.6, s * 0.6);
        ctx.stroke();
      }
    } else if (id === 'music') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, s * 0.5);
      ctx.lineTo(-s * 0.8, -s);
      ctx.lineTo(s * 0.9, -s * 1.3);
      ctx.lineTo(s * 0.9, s * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-s * 1.2, s * 0.65, s * 0.55, s * 0.4, -0.3, 0, TAU);
      ctx.ellipse(s * 0.5, s * 0.35, s * 0.55, s * 0.4, -0.3, 0, TAU);
      ctx.stroke();
      if (!this.save.data.settings.music) {
        ctx.beginPath();
        ctx.moveTo(-s * 1.3, -s * 1.2);
        ctx.lineTo(s * 1.3, s * 1.2);
        ctx.stroke();
      }
    } else if (id === 'quality') {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.8 + i * s * 0.8);
        ctx.lineTo(s, -s * 0.8 + i * s * 0.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-s * 0.2 + i * s * 0.45, -s * 0.8 + i * s * 0.8, s * 0.18, 0, TAU);
        ctx.fill();
      }
    } else if (id === 'share') {
      ctx.beginPath();
      ctx.arc(-s * 0.7, 0, s * 0.35, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.7, -s * 0.7, s * 0.35, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.7, s * 0.7, s * 0.35, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.4, -s * 0.45);
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.4, s * 0.45);
      ctx.stroke();
    } else if (id === 'pause') {
      ctx.lineWidth = s * 0.55;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.7);
      ctx.lineTo(-s * 0.35, s * 0.7);
      ctx.moveTo(s * 0.35, -s * 0.7);
      ctx.lineTo(s * 0.35, s * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }

  _titleButtonRects(game) {
    this._button('sound', 1150, 30, 36, 36, '', '', 'title', 'icon');
    this._button('music', 1192, 30, 36, 36, '', '', 'title', 'icon');
    this._button('quality', 1234, 30, 36, 36, '', '', 'title', 'icon');
    this._button('start', 902, 526, 292, 78, 'RIDE', '出发 · 轻触 / SPACE', 'title');
  }

  _drawTitle(ctx, game, pal) {
    this._titleButtonRects(game);
    const t = game.t;
    // A soft, painterly readability wash; not a panel, but enough separation
    // for cream type over clouds and sea.
    const g = ctx.createLinearGradient(0, 0, 900, 0);
    g.addColorStop(0, 'rgba(20,28,40,0.44)');
    g.addColorStop(0.58, 'rgba(20,28,40,0.14)');
    g.addColorStop(1, 'rgba(20,28,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1040, 440);
    const bottom = ctx.createLinearGradient(0, 590, 0, 720);
    bottom.addColorStop(0, 'rgba(17,23,32,0)');
    bottom.addColorStop(0.55, 'rgba(17,23,32,.36)');
    bottom.addColorStop(1, 'rgba(17,23,32,.74)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 580, 1280, 140);
    // slow sunlit motes
    for (let i = 0; i < 22; i++) {
      const x = (i * 137 + t * (7 + (i % 4) * 3)) % 1280;
      const y = 110 + (i * 73) % 360 + Math.sin(t * 0.5 + i) * 14;
      softDab(ctx, x, y, 2.2, 1.6, 0, pal.flower, 0.1 + 0.1 * Math.sin(t + i));
    }
    inkText(ctx, 'A HAND-PAINTED COASTAL RIDE', 92, 88, 13, rgba(pal.cream, 0.82), { weight: 0.08, track: 2.2, shadow: false });
    inkText(ctx, 'THE PELICAN', 86, 116, 70, pal.ui, { weight: 0.108, track: 1.15, highlight: pal.brassLight, shadowColor: 'rgba(30,21,26,.72)', seed: 3 });
    inkText(ctx, 'BACK ON THE ROAD', 90, 206, 39, pal.ui, { weight: 0.11, track: 1.55, highlight: pal.brassLight, shadowColor: 'rgba(30,21,26,.64)', seed: 8 });
    // a painted rule with a small fish on it
    ctx.strokeStyle = rgba(pal.brass, 0.72);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(92, 228);
    ctx.bezierCurveTo(250, 225, 430, 231, 604, 226);
    ctx.stroke();
    ctx.save();
    ctx.translate(618, 226);
    ctx.scale(0.55, 0.55);
    ctx.fillStyle = pal.flowerWarm;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, -0.1, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-19, -6);
    ctx.lineTo(-17, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    chinese(ctx, '鹈鹕再上路', 90, 278, 33, pal.ui, { weight: 600, font: FONT_HAND, shadow: true });
    // red seal
    ctx.save();
    ctx.translate(348, 252);
    ctx.rotate(0.03);
    ctx.fillStyle = 'rgba(148,43,35,.9)';
    roundRect(ctx, 0, 0, 27, 27, 2);
    ctx.fill();
    chinese(ctx, '归', 13.5, 20, 17, '#f4ddbc', { align: 'center', font: FONT_HAND, shadow: false });
    ctx.restore();
    chinese(ctx, '为那些没能画完的鹈鹕，再骑一程。', 92, 314, 16, rgba(pal.ui, 0.86), { weight: 400, shadow: true });
    // start button is drawn in _drawButtons; under it sits a small best-of slip
    const bestD = this.save.data.bestDistance ? `${this.save.data.bestDistance.toLocaleString('en-US').replace(/,/g, ' ')} M` : '—';
    ctx.fillStyle = 'rgba(246,232,203,.9)';
    roundRect(ctx, 902, 616, 292, 32, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(73,51,37,.25)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    chinese(ctx, '最远', 910, 636, 10, rgba(pal.uiInk, 0.52), { shadow: false });
    inkText(ctx, bestD, 944, 627, 13, pal.uiInk, { weight: 0.06, track: 0.7, shadow: false });
    chinese(ctx, '最高分', 1092, 636, 10, rgba(pal.uiInk, 0.52), { shadow: false });
    inkText(ctx, String(this.save.data.bestScore || 0), 1140, 627, 13, pal.uiInk, { weight: 0.06, track: 0.7, shadow: false });
    // control pills sit on the dark bottom band
    this._controlPills(ctx, pal);
    chinese(ctx, '致敬 ChetasLua《The Pelican, Tired of the Road》· 全部画面与声音由代码生成', 92, 696, 10, rgba(pal.ui, 0.48), { shadow: false });
    // small "first ride" ribbon
    if (!this.save.data.tutorialDone) {
      ctx.save();
      ctx.translate(900, 470);
      ctx.rotate(-0.015);
      ctx.fillStyle = 'rgba(249,236,208,.94)';
      roundRect(ctx, 0, 0, 298, 30, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(74,51,38,.35)';
      ctx.stroke();
      chinese(ctx, '第一次上路？轻触屏幕开始，跟着路标学。', 149, 20, 11, pal.uiInk, { align: 'center', shadow: false });
      ctx.restore();
    }
    void t;
  }

  _controlPills(ctx, pal) {
    const labels = [['轻触', '跃起'], ['下滑', '俯冲'], ['按住', '滑翔']];
    for (let i = 0; i < 3; i++) {
      const x = 92 + i * 156;
      const y = 634;
      ctx.fillStyle = 'rgba(246,232,203,.9)';
      roundRect(ctx, x, y, 140, 38, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(73,51,37,.28)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      chinese(ctx, labels[i][0], x + 13, y + 24, 14, pal.uiInk, { weight: 600, shadow: false });
      chinese(ctx, labels[i][1], x + 55, y + 24, 12, rgba(pal.uiInk, 0.58), { weight: 400, shadow: false });
    }
  }

  _drawHud(ctx, game, pal) {
    const r = game.r;
    // a quiet top and bottom wash keeps cream type readable over any weather
    const top = ctx.createLinearGradient(0, 0, 0, 168);
    top.addColorStop(0, 'rgba(13,20,30,.46)');
    top.addColorStop(0.55, 'rgba(13,20,30,.12)');
    top.addColorStop(1, 'rgba(13,20,30,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, 1280, 168);
    const bottom = ctx.createLinearGradient(0, 612, 0, 720);
    bottom.addColorStop(0, 'rgba(13,20,30,0)');
    bottom.addColorStop(0.62, 'rgba(13,20,30,.22)');
    bottom.addColorStop(1, 'rgba(13,20,30,.46)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 600, 1280, 120);
    // distance, printed like a milepost
    const distLabel = String(Math.floor(r.distance)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    inkText(ctx, distLabel, 44, 38, 32, pal.ui, { weight: 0.085, track: 1.1, seed: 4, highlight: pal.brassLight, shadowColor: 'rgba(20,20,29,.6)' });
    inkText(ctx, 'M', 44 + textWidth(distLabel, 32, 1.1) + 10, 38, 15, rgba(pal.ui, 0.7), { weight: 0.06, track: 0.8, shadow: false });
    // hearts as feathers
    for (let i = 0; i < CFG.runner.maxHearts; i++) {
      const x = 50 + i * 22;
      const y = 85;
      if (i < r.hearts) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.2);
        ctx.fillStyle = pal.flowerWarm;
        ctx.strokeStyle = rgba(pal.ink, 0.7);
        ctx.lineWidth = 1;
        heartPath(ctx, 0, 0, 7.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = rgba(pal.ui, 0.25);
        ctx.lineWidth = 0.9;
        heartPath(ctx, x, y, 7.5);
        ctx.stroke();
      }
    }
    if (r.rescues > 0) {
      this._pelicanMark(ctx, 47, 108, 0.28, pal);
      inkText(ctx, '×' + r.rescues, 60, 112, 11, rgba(pal.ui, 0.78), { weight: 0.05, shadow: false });
    }
    // day arc at the top
    this._dayArc(ctx, game, pal);
    // fish counter top right
    this._fishMark(ctx, 1092, 47, pal);
    inkText(ctx, String(r.fish), 1118, 55, 23, pal.ui, { weight: 0.08, track: 0.8, shadow: true });
    // pause
    this._button('pause', 1208, 28, 42, 42, '', '', 'run', 'icon');
    // flow meter
    this._flowMeter(ctx, game, pal);
    // hint
    if (r.hint && r.hint.hint && r.hintT > 0.3 && !this.bigCard) this._hint(ctx, game, pal);
    // tailwind progress line at bottom
    ctx.strokeStyle = rgba(pal.ui, 0.15);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, 676);
    ctx.lineTo(1236, 676);
    ctx.stroke();
    ctx.strokeStyle = rgba(pal.flowerWarm, 0.5);
    ctx.beginPath();
    ctx.moveTo(44, 676);
    ctx.lineTo(44 + 1192 * clamp(r.flow, 0, 1), 676);
    ctx.stroke();
  }

  _fishMark(ctx, x, y, pal) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.06);
    softDab(ctx, 0, 0, 22, 17, 0, pal.flowerWarm, 0.22);
    ctx.fillStyle = mixHex(pal.flowerWarm, pal.white, 0.52);
    ctx.strokeStyle = rgba(pal.inkSoft, 0.62);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 5.8, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.roof;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-19, -6);
    ctx.lineTo(-17, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(pal.inkSoft, 0.45);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.fillStyle = pal.pupil || pal.ink;
    ctx.beginPath();
    ctx.arc(5.5, -1.2, 1.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _pelicanMark(ctx, x, y, s, pal) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = pal.white;
    ctx.strokeStyle = rgba(pal.ink, 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, -0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -13, 7, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.flowerWarm;
    ctx.beginPath();
    ctx.moveTo(13, -15);
    ctx.lineTo(32, -12);
    ctx.lineTo(17, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _dayArc(ctx, game, pal) {
    const cx = 640;
    const cy = 68;
    const R = 56;
    const t = clamp(game.r.day || 0, 0, 1);
    ctx.strokeStyle = rgba(pal.ui, 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy + 44, R, -PI + 0.48, -0.48);
    ctx.stroke();
    const a = -PI + 0.48 + (PI - 0.96) * t;
    const sx = cx + Math.cos(a) * R;
    const sy = cy + 44 + Math.sin(a) * R;
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = t > 0.78 ? pal.white : pal.flowerWarm;
    ctx.beginPath();
    ctx.arc(sx, sy, 4.2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    const days = CFG.days;
    let label = days[0].name;
    for (let i = 0; i < days.length; i++) if (game.r.distance >= days[i].at) label = days[i].name;
    ctx.fillStyle = 'rgba(13,20,30,.2)';
    roundRect(ctx, cx - 58, 127, 116, 33, 2);
    ctx.fill();
    chinese(ctx, label, cx, 142, 12, rgba(pal.ui, 0.85), { align: 'center', weight: 500, shadow: true });
    chinese(ctx, 'COAST ROAD · 15:40', cx, 154, 9, rgba(pal.ui, 0.46), { align: 'center', weight: 400, shadow: false });
  }

  _flowMeter(ctx, game, pal) {
    const r = game.r;
    const x = 76;
    const y = 640;
    const R = 27;
    const active = r.flowT > 0;
    ctx.fillStyle = 'rgba(13,20,30,.28)';
    ctx.beginPath();
    ctx.arc(x, y, R + 8, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = active ? 0.95 : 0.72;
    ctx.strokeStyle = rgba(pal.ui, 0.18);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, R, -PI * 0.5, PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = active ? pal.brassLight : pal.flowerWarm;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, R, -PI * 0.5, -PI * 0.5 + TAU * (active ? clamp(r.flowT / CFG.flow.duration, 0, 1) : clamp(r.flow, 0, 1)));
    ctx.stroke();
    // feather in the middle
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    ctx.fillStyle = active ? pal.flowerWarm : rgba(pal.ui, 0.8);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 10, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(pal.ink, 0.5);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.restore();
    chinese(ctx, active ? '顺风' : '顺风', 112, 636, 11, rgba(pal.ui, active ? 0.9 : 0.55), { weight: 500, shadow: false });
    chinese(ctx, active ? 'TAILWIND' : 'FILL THE WIND', 112, 650, 8, rgba(pal.ui, 0.36), { weight: 500, shadow: false });
    ctx.globalAlpha = 1;
  }

  _hint(ctx, game, pal) {
    const h = game.r.hint.hint;
    const labels = {
      jump: ['轻触 · 跃起', 'TAP · HOP'],
      glide: ['按住 · 滑翔', 'HOLD · GLIDE'],
      tuck: ['下滑 · 俯冲', 'SWIPE DOWN · TUCK'],
    };
    const [cn, en] = labels[h] || labels.jump;
    const ttl = clamp(game.r.hintT / 1.4, 0, 1);
    const y = 168;
    ctx.save();
    ctx.globalAlpha = ttl * 0.96;
    card(ctx, 472, y, 336, 54, { fill: 'rgba(247,234,205,.94)', shadow: 10, r: 3 });
    // gesture icon
    const cx = 505;
    const cy = y + 27;
    ctx.strokeStyle = rgba(pal.ink, 0.65);
    ctx.lineWidth = 1.5;
    if (h === 'jump') {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 14, cy + 10);
      ctx.quadraticCurveTo(cx + 12, cy - 10, cx + 27, cy - 15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 27, cy - 15);
      ctx.lineTo(cx + 20, cy - 14);
      ctx.moveTo(cx + 27, cy - 15);
      ctx.lineTo(cx + 24, cy - 8);
      ctx.stroke();
    } else if (h === 'glide') {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 8);
      ctx.lineTo(cx + 8, cy - 8);
      ctx.lineTo(cx + 12, cy - 1);
      ctx.lineTo(cx + 2, cy - 1);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 8);
      ctx.lineTo(cx - 4, cy + 2);
      ctx.moveTo(cx + 2, cy + 8);
      ctx.lineTo(cx + 8, cy + 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy - 13);
      ctx.lineTo(cx + 10, cy + 12);
      ctx.moveTo(cx + 10, cy + 12);
      ctx.lineTo(cx + 4, cy + 6);
      ctx.moveTo(cx + 10, cy + 12);
      ctx.lineTo(cx + 16, cy + 6);
      ctx.stroke();
    }
    chinese(ctx, cn, 540, y + 27, 17, pal.uiInk, { weight: 600, shadow: false });
    chinese(ctx, en, 540, y + 43, 9, rgba(pal.uiInk, 0.55), { weight: 500, shadow: false });
    ctx.restore();
  }

  _tutorialFirst(ctx, pal) {
    const a = clamp(this.introT / 0.6, 0, 1) * (1 - smoothstep(12, 18, this.game.r.distance));
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;
    card(ctx, 470, 430, 340, 56, { fill: 'rgba(247,234,205,.9)', shadow: 10, r: 3 });
    chinese(ctx, '轻触屏幕 · 让鹈鹕跃起来', 640, 456, 17, pal.uiInk, { align: 'center', weight: 600, shadow: false });
    chinese(ctx, 'TAP THE SCREEN TO HOP', 640, 473, 9, rgba(pal.uiInk, 0.5), { align: 'center', weight: 500, shadow: false });
    ctx.restore();
  }

  _drawPause(ctx, game, pal) {
    ctx.fillStyle = 'rgba(15,18,28,.55)';
    ctx.fillRect(0, 0, VW, VH);
    card(ctx, 360, 118, 560, 470, { fill: '#f2e2c1', shadow: 32, r: 4 });
    inkText(ctx, 'PAUSED', 640, 172, 32, pal.uiInk, { align: 'center', weight: 0.08, track: 2, seed: 9 });
    chinese(ctx, '停一停，海风还在。', 640, 226, 15, rgba(pal.uiInk, 0.58), { align: 'center', weight: 400, shadow: false });
    ctx.strokeStyle = 'rgba(77,55,39,.25)';
    ctx.beginPath();
    ctx.moveTo(424, 236);
    ctx.lineTo(856, 236);
    ctx.stroke();
    this._button('resume', 470, 260, 340, 58, 'RESUME', '继续 · 空格 / 轻触', 'pause');
    this._button('restart', 470, 330, 340, 52, 'RIDE AGAIN', '重新出发 · R', 'pause');
    this._button('home', 470, 394, 340, 52, 'TITLE', '回到路口', 'pause');
    this._button('sound', 482, 470, 76, 38, '', '', 'pause', 'icon');
    this._button('music', 574, 470, 76, 38, '', '', 'pause', 'icon');
    this._button('quality', 666, 470, 140, 38, '', '', 'pause', 'icon');
    chinese(ctx, '声音', 482, 530, 10, rgba(pal.uiInk, 0.5), { align: 'center', shadow: false });
    chinese(ctx, '音乐', 574, 530, 10, rgba(pal.uiInk, 0.5), { align: 'center', shadow: false });
    chinese(ctx, '画质 ' + this.save.data.settings.quality, 666, 530, 10, rgba(pal.uiInk, 0.5), { align: 'center', shadow: false });
    chinese(ctx, '当前的风景会等你回来。', 640, 564, 11, rgba(pal.uiInk, 0.42), { align: 'center', shadow: false });
  }

  _drawOver(ctx, game, pal) {
    const result = game.result || { distance: 0, fish: 0, rescues: 0, score: 0, best: {}, records: {} };
    ctx.fillStyle = 'rgba(14,17,26,.58)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.save();
    ctx.translate(210, 64);
    ctx.rotate(-0.009);
    card(ctx, 0, 0, 860, 592, { fill: '#f3e3c2', shadow: 38, r: 3, inner: true });
    // photo
    const px = 30;
    const py = 32;
    const pw = 472;
    const ph = 266;
    ctx.save();
    ctx.shadowColor = 'rgba(30,22,28,.25)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#d8c5a5';
    ctx.fillRect(px - 6, py - 6, pw + 12, ph + 12);
    ctx.shadowColor = 'transparent';
    if (this.scene && this.scene.snapshot) {
      ctx.drawImage(this.scene.snapshot, 0, 0, 960, 540, px, py, pw, ph);
    } else {
      ctx.fillStyle = '#46505e';
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.strokeStyle = 'rgba(74,52,36,.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px, py, pw, ph);
    // sun-faded corner
    softDab(ctx, px + pw - 40, py + 34, 54, 44, 0, pal.flowerWarm, 0.12);
    ctx.restore();
    chinese(ctx, '海岸明信片', 540, 68, 22, pal.uiInk, { weight: 600, font: FONT_HAND, shadow: false });
    inkText(ctx, 'A POSTCARD FROM THE COAST', 540, 92, 10, rgba(pal.uiInk, 0.55), { weight: 0.06, track: 1.5, shadow: false });
    // stamp
    ctx.save();
    ctx.translate(774, 36);
    ctx.rotate(0.06);
    ctx.fillStyle = '#ead2ad';
    ctx.strokeStyle = 'rgba(155,48,39,.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.rect(0, i * 15, 52, 2);
    ctx.fill();
    ctx.strokeRect(0, 0, 52, 58);
    chinese(ctx, '鹈鹕', 26, 34, 13, '#9b3027', { align: 'center', font: FONT_HAND, shadow: false });
    chinese(ctx, '海岸', 26, 49, 8, 'rgba(155,48,39,.7)', { align: 'center', font: FONT_HAND, shadow: false });
    ctx.restore();
    // handwritten note + stats
    chinese(ctx, result.records && result.records.newBest ? '今天骑得比任何时候都远。' : '海风把路吹得很长。', 540, 132, 13, rgba(pal.uiInk, 0.66), { weight: 400, font: FONT_HAND, shadow: false });
    const stats = [
      ['里程', `${result.distance.toLocaleString('en-US').replace(/,/g, ' ')} m`],
      ['鱼', String(result.fish)],
      ['同行的鹈鹕', String(result.rescues)],
      ['擦身而过', String(result.nearMisses)],
      ['心之羽', String(result.feathers)],
    ];
    for (let i = 0; i < stats.length; i++) {
      const yy = 168 + i * 27;
      chinese(ctx, stats[i][0], 540, yy, 11, rgba(pal.uiInk, 0.5), { shadow: false });
      inkText(ctx, stats[i][1], 804, yy, 15, pal.uiInk, { align: 'right', weight: 0.055, track: 0.8, shadow: false });
      ctx.strokeStyle = 'rgba(83,59,40,.12)';
      ctx.beginPath();
      ctx.moveTo(540, yy + 8);
      ctx.lineTo(814, yy + 8);
      ctx.stroke();
    }
    // score stripe
    ctx.fillStyle = 'rgba(83,59,40,.07)';
    ctx.fillRect(30, 340, 798, 52);
    chinese(ctx, '本程得分', 50, 372, 12, rgba(pal.uiInk, 0.55), { shadow: false });
    inkText(ctx, result.score.toLocaleString('en-US').replace(/,/g, ' '), 180, 379, 34, pal.uiInk, { weight: 0.075, track: 1, shadow: false });
    if (result.records && result.records.newBest) {
      ctx.save();
      ctx.translate(660, 349);
      ctx.rotate(0.05);
      ctx.strokeStyle = 'rgba(155,48,39,.8)';
      ctx.lineWidth = 2;
      roundRect(ctx, 0, 0, 142, 32, 3);
      ctx.stroke();
      chinese(ctx, '新的最远', 71, 23, 15, 'rgba(155,48,39,.9)', { align: 'center', font: FONT_HAND, shadow: false });
      ctx.restore();
    }
    const bestLine = `最远 ${this.save.data.bestDistance || result.distance} m · 最高分 ${this.save.data.bestScore || result.score}`;
    chinese(ctx, bestLine, 50, 424, 11, rgba(pal.uiInk, 0.48), { shadow: false });
    // small pressed flower
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#d7957e' : '#e8bf75';
      ctx.beginPath();
      ctx.ellipse(438 + i * 5, 418 + Math.sin(i) * 3, 6, 2.5, i, 0, TAU);
      ctx.fill();
    }
    this._button('restart', 240, 544, 360, 64, 'RIDE AGAIN', '再骑一程 · R / 轻触', 'over');
    this._button('home', 620, 544, 300, 64, 'TITLE', '回到路口', 'over');
    this._button('share', 946, 555, 42, 42, '', '', 'over', 'icon');
    chinese(ctx, '按 R 重来 · 轻触继续', 210, 566, 10, rgba(pal.uiInk, 0.38), { align: 'center', shadow: false });
    ctx.restore();
  }

  _drawToasts(ctx, game, pal) {
    let y = this.bigCard ? 386 : 172;
    let shown = 0;
    for (const t of this.toasts) {
      if (shown++ > 2) break;
      const a = clamp(Math.min(t.life / 0.35, (t.ttl - t.life) / 0.25), 0, 1);
      const isWarn = t.style === 'warn';
      const isGold = t.style === 'gold' || t.style === 'rescue' || t.style === 'milestone';
      ctx.save();
      ctx.globalAlpha = a;
      const w = Math.max(230, Math.max(t.text.length * 16, t.sub.length * 9) + 48);
      card(ctx, 640 - w / 2, y, w, 48, { fill: isWarn ? 'rgba(122,57,48,.92)' : isGold ? 'rgba(250,234,197,.97)' : 'rgba(246,232,203,.94)', shadow: 8, r: 2, lw: 0.8 });
      chinese(ctx, t.text, 640, y + 22, 15, isWarn ? '#f7e1c4' : pal.uiInk, { align: 'center', weight: 600, shadow: false });
      chinese(ctx, t.sub, 640, y + 38, 9, isWarn ? 'rgba(247,225,196,.62)' : 'rgba(58,45,36,.55)', { align: 'center', weight: 400, shadow: false });
      ctx.restore();
      y += 56;
    }
  }

  _drawBigCard(ctx, game, pal) {
    const b = this.bigCard;
    if (!b) return;
    const t = b.ttl - b.life;
    const a = clamp(Math.min(t / 0.35, b.life / 0.6), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    if (b.wind) {
      ctx.fillStyle = 'rgba(247,228,186,.12)';
      ctx.fillRect(0, 282, VW, 74);
      ctx.strokeStyle = 'rgba(247,228,186,.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(220, 282);
      ctx.quadraticCurveTo(640, 276, 1060, 282);
      ctx.moveTo(260, 356);
      ctx.quadraticCurveTo(640, 362, 1020, 356);
      ctx.stroke();
      inkText(ctx, b.title, 640, 292, 34, pal.ui, { align: 'center', weight: 0.085, track: 3.4, highlight: pal.brassLight, seed: 14 });
      chinese(ctx, b.cn + ' · 让风替你骑一会儿', 640, 344, 13, rgba(pal.ui, 0.82), { align: 'center', weight: 500, shadow: true });
    } else {
      card(ctx, 410, 224, 460, 150, { fill: 'rgba(247,233,204,.93)', shadow: 20, r: 3 });
      inkText(ctx, b.title, 640, 264, 27, pal.uiInk, { align: 'center', weight: 0.08, track: 2.4, seed: 12 });
      chinese(ctx, b.cn, 640, 335, 20, rgba(pal.uiInk, 0.72), { align: 'center', weight: 500, shadow: false });
      ctx.strokeStyle = 'rgba(78,56,40,.2)';
      ctx.beginPath();
      ctx.moveTo(474, 350);
      ctx.lineTo(806, 350);
      ctx.stroke();
      chinese(ctx, '海岸线继续向前', 640, 364, 9, rgba(pal.uiInk, 0.38), { align: 'center', shadow: false });
    }
    ctx.restore();
  }

  drawBoot(ctx, progress, quality) {
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#263e55');
    g.addColorStop(0.52, '#6f8c8a');
    g.addColorStop(1, '#ddc79f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    // soft clouds and horizon while the painted strips are being made
    for (let i = 0; i < 7; i++) {
      softDab(ctx, 120 + i * 190, 250 + Math.sin(i) * 42, 150, 44, 0, '#f6e7c7', 0.08);
    }
    ctx.fillStyle = 'rgba(20,28,38,.36)';
    ctx.fillRect(0, 0, VW, VH);
    inkText(ctx, 'THE PELICAN', 640, 250, 62, '#f8eac9', { align: 'center', weight: 0.075, track: 1.6, highlight: '#f5c46a', shadowColor: 'rgba(20,15,19,.55)', seed: 4 });
    inkText(ctx, 'BACK ON THE ROAD', 640, 306, 28, 'rgba(248,234,201,.9)', { align: 'center', weight: 0.075, track: 2.3, shadow: false, seed: 7 });
    chinese(ctx, '正在铺开海岸…', 640, 372, 16, 'rgba(248,234,201,.72)', { align: 'center', weight: 400, shadow: false });
    // a brush line that fills as the bakes complete
    const x0 = 430;
    const x1 = 850;
    ctx.strokeStyle = 'rgba(248,234,201,.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, 404);
    ctx.lineTo(x1, 404);
    ctx.stroke();
    ctx.strokeStyle = '#f2c66f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, 404);
    ctx.quadraticCurveTo(lerp(x0, x1, progress * 0.5), 400, lerp(x0, x1, progress), 404);
    ctx.stroke();
    inkText(ctx, String(Math.round(progress * 100)).padStart(2, '0') + '%', 640, 438, 12, 'rgba(248,234,201,.55)', { align: 'center', weight: 0.05, shadow: false });
    chinese(ctx, `手绘海岸 · ${quality.toUpperCase()}`, 640, 466, 9, 'rgba(248,234,201,.34)', { align: 'center', shadow: false });
    chinese(ctx, 'WEB / DESKTOP / WECHAT', 640, 680, 9, 'rgba(248,234,201,.22)', { align: 'center', shadow: false });
  }

  _drawCornerMark(ctx, game, pal) {
    if (game.state !== 'run') return;
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = pal.ui;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, 20);
    ctx.lineTo(42, 20);
    ctx.moveTo(20, 20);
    ctx.lineTo(20, 42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1260, 700);
    ctx.lineTo(1238, 700);
    ctx.moveTo(1260, 700);
    ctx.lineTo(1260, 678);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
