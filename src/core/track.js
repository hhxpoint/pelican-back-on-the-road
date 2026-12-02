import { CFG } from './config.js';
import { clamp, lerp, smoothstep, makeRng, vnoise, hash2 } from './math.js';

// ─────────────────────────────────────────────────────────────────────────────
// The coast road. Distance s is metres from the start. The track generator is
// deterministic: a seed plus a distance always produces the same road. It is
// also monotone (cursor only moves forward), which makes streaming and tests
// simple. Phrase templates are small, readable, hand-authored parkour beats;
// the generator is the editor that spaces them fairly.
// ─────────────────────────────────────────────────────────────────────────────

const RUN = CFG.runner;

export const KINDS = {
  log: { kind: 'jump', w: 1.45, h: 0.82, label: '漂流木' },
  rock: { kind: 'jump', w: 1.6, h: 1.12, label: '海蝕岩' },
  crab: { kind: 'jump', w: 1.0, h: 0.55, label: '过路蟹' },
  sheep: { kind: 'jump', w: 1.55, h: 1.05, label: '牧羊' },
  cart: { kind: 'jump', w: 2.25, h: 1.5, label: '魚車' },
  barrier: { kind: 'jump', w: 0.72, h: 1.0, label: '路障' },
  net: { kind: 'tuck', w: 1.3, h: 3.2, clearance: 1.3, label: '漁網' },
  branch: { kind: 'tuck', w: 1.65, h: 3.5, clearance: 1.36, label: '低枝' },
  banner: { kind: 'tuck', w: 0.9, h: 3.1, clearance: 1.32, label: '彩旗' },
  umbrella: { kind: 'tuck', w: 1.45, h: 3.3, clearance: 1.34, label: '野餐傘' },
  gap: { kind: 'gap', w: 4.5, h: 0, clearance: 0, label: '斷路' },
};

export function speedAt(s) {
  return RUN.speed0 + (RUN.speedMax - RUN.speed0) * (1 - Math.exp(-Math.max(0, s) / RUN.speedTau));
}
export function difficultyAt(s) {
  return clamp((s - 160) / 3100, 0, 1);
}
export function dayTAt(s) {
  return clamp(s / 3300, 0, 1);
}
export function dayIndexAt(s) {
  const d = CFG.days;
  let k = 0;
  for (let i = 0; i < d.length; i++) if (s >= d[i].at) k = i;
  return k;
}

// slow, legible undulation of the road relative to the camera. metres, up +.
export function roadProfile(s) {
  return (
    0.31 * Math.sin(s / 31.7 + 0.7) +
    0.19 * Math.sin(s / 13.9 + 2.1) +
    0.075 * Math.sin(s / 6.1 + 0.4) +
    0.11 * vnoise(s * 0.018, 19)
  );
}

class Track {
  constructor(seed = 1) {
    this.seed = seed >>> 0 || 1;
    this.rng = makeRng(this.seed);
    this.cursor = 0;
    this.obstacles = [];
    this.gaps = [];
    this.pickups = [];
    this.rescues = [];
    this.props = [];
    this.milestones = [];
    this.nextId = 1;
    this.nextRescue = 250;
    this.rescueCount = 0;
    this.nextFeather = 180;
    this.nextGolden = 300;
    this.phraseIndex = 0;
    this.lastKind = '';
    this.tutorial = true;
    this._buildOpening();
    this.ensure(520);
  }

  id() {
    return this.nextId++;
  }

  // ── terrain queries ───────────────────────────────────────────────────────
  groundY(s) {
    return roadProfile(s);
  }
  slopeAt(s) {
    return (roadProfile(s + 0.25) - roadProfile(s - 0.25)) / 0.5;
  }
  gapAt(s) {
    for (let i = this.gaps.length - 1; i >= 0; i--) {
      const g = this.gaps[i];
      if (g.s > s) continue;
      if (s < g.s + g.w) return g;
      if (g.s < s - 20) break;
    }
    return null;
  }
  onGap(s) {
    return !!this.gapAt(s);
  }

  // ── generation ────────────────────────────────────────────────────────────
  ensure(until) {
    let guard = 0;
    while (this.cursor < until && guard++ < 10000) {
      if (this.tutorial && this.cursor < 190) this._buildTutorial();
      else this._buildPhrase();
    }
  }

  _buildOpening() {
    // A calm, wide opening: room to meet the bird before anything asks for input.
    this.cursor = 8;
    this._ambientFish(12, 30, 0.72, 1.1);
    this.cursor = 34;
    this._jump('log', this.cursor, { hint: 'jump', variant: 1 });
    this.cursor += 34;
    this._ambientFish(this.cursor - 16, this.cursor + 4, 0.8, 1.6);
    this.cursor += 8;
    this._gap(this.cursor, 3.4, { hint: 'glide' });
    this.cursor += 3.4 + 32;
    this._tuck('net', this.cursor, { hint: 'tuck' });
    this.cursor += 34;
    this._ambientFish(this.cursor - 18, this.cursor + 2, 0.6, 1.2);
    this.cursor += 8;
    this._prop('milestone', this.cursor - 4, { label: '190', big: false });
    this.cursor += 0;
    this.tutorial = false;
  }

  _buildTutorial() {
    this.tutorial = false;
    this._buildPhrase(true);
  }

  _addObstacle(type, s, opts = {}) {
    const def = KINDS[type];
    if (!def) throw new Error(`unknown obstacle: ${type}`);
    const o = {
      id: this.id(),
      type,
      kind: def.kind,
      s,
      w: opts.w != null ? opts.w : def.w,
      h: opts.h != null ? opts.h : def.h,
      clearance: opts.clearance != null ? opts.clearance : def.clearance || 0,
      label: def.label,
      variant: opts.variant != null ? opts.variant : (hash2(Math.floor(s), this.seed) * 4) | 0,
      hint: opts.hint || null,
      hit: false,
      near: false,
      passed: false,
    };
    this.obstacles.push(o);
    return o;
  }

  _jump(type, s, opts = {}) {
    const o = this._addObstacle(type, s, opts);
    this._arcFish(s - 3.2, s + o.w + 3.2, 2.15, 5, 0.18);
    this._prop('tuft', s + o.w + 1.2, { side: 'right' });
    this._prop('tuft', s - 1.1, { side: 'left' });
    return o;
  }

  _tuck(type, s, opts = {}) {
    const o = this._addObstacle(type, s, opts);
    this._lineFish(s - 2.5, s + o.w + 2.5, 0.46, 5);
    return o;
  }

  _gap(s, w, opts = {}) {
    const g = {
      id: this.id(),
      type: 'gap',
      kind: 'gap',
      s,
      w,
      h: 0,
      clearance: 0,
      label: '斷路',
      hint: opts.hint || null,
      hit: false,
      near: false,
      passed: false,
    };
    this.gaps.push(g);
    this._arcFish(s - 3, s + w + 3, 2.45, Math.max(6, Math.round(w + 5)), 0.24);
    this._prop('warning', s + 0.4, { side: 'right' });
    this._prop('warning', s + w - 0.7, { side: 'left' });
    return g;
  }

  _pickup(kind, s, y, opts = {}) {
    const p = {
      id: this.id(),
      kind,
      s,
      y,
      taken: false,
      phase: hash2(Math.floor(s * 10), this.seed) * 6.28,
      golden: kind === 'golden',
      ...opts,
    };
    this.pickups.push(p);
    return p;
  }

  _fish(s, y, opts = {}) {
    return this._pickup('fish', s, y, opts);
  }

  _arcFish(s0, s1, apex, n, base = 0.35) {
    const count = Math.max(3, n | 0);
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const y = base + (apex - base) * Math.sin(u * Math.PI) * (0.92 + 0.08 * Math.sin(i * 3.1));
      this._fish(lerp(s0, s1, u), Math.max(0.32, y), { arc: true });
    }
  }

  _lineFish(s0, s1, y, n) {
    const count = Math.max(2, n | 0);
    for (let i = 0; i < count; i++) this._fish(lerp(s0, s1, count === 1 ? 0.5 : i / (count - 1)), y + 0.06 * Math.sin(i), { arc: false });
  }

  _ambientFish(s0, s1, base, amp) {
    const r = this.rng;
    let s = s0;
    while (s < s1) {
      const cluster = 3 + r.int(0, 3);
      const y = base + r() * amp;
      for (let i = 0; i < cluster; i++) this._pickup('fish', s + i * 1.15, y + Math.sin(i * 0.9) * 0.18);
      s += 7 + r() * 12;
    }
  }

  _prop(kind, s, opts = {}) {
    const p = { id: this.id(), kind, s, ...opts };
    this.props.push(p);
    if (kind === 'milestone') this.milestones.push(p);
    return p;
  }

  _addRescue(s) {
    const base = clamp(this.groundY(s), -9, 9);
    const r = {
      id: this.id(),
      s,
      y: base,
      side: 'right',
      rescued: false,
      phase: this.rng() * 6.28,
      index: this.rescueCount,
      name: ['方块轮', '倒立喙', '面条颈', '反身背', '新模型', '海风', '迟到者'][this.rescueCount % 7],
    };
    this.rescues.push(r);
    this.rescueCount++;
    this._prop('rescue_basket', s + 1.8);
    this._prop('feather_trail', s - 7, { n: 4 });
    this._arcFish(s - 8, s + 2.5, 1.7, 5, 0.55);
    return r;
  }

  _buildPhrase(forceEasy = false) {
    const s = this.cursor;
    const d = forceEasy ? 0 : difficultyAt(s);
    const r = this.rng;
    const speed = speedAt(s);
    const nearRescue = s > this.nextRescue - 34;

    if (nearRescue) {
      // A breath, a small shrine of feathers, and a sibling waiting to be seen.
      this._ambientFish(s + 4, s + 24, 0.65, 1.3);
      this._addRescue(s + 16);
      this.nextRescue += 690 + r() * 150;
      this.cursor = s + 42 + r() * 10;
      this._maybeFeather(this.cursor - 10);
      return;
    }

    const phrase = this._choosePhrase(d);
    const offset = 0;
    let cursor = s + 12 + r() * 7;
    const hint = phrase.hint;
    switch (phrase.id) {
      case 'log': {
        this._jump(r.pick(['log', 'crab', 'rock']), cursor, { hint: hint || null });
        cursor += this._gapAfter(3.1, speed);
        break;
      }
      case 'hop2': {
        this._jump(r.pick(['log', 'crab', 'sheep']), cursor);
        cursor += Math.max(12, speed * 1.25);
        this._jump(r.pick(['log', 'rock']), cursor);
        cursor += this._gapAfter(2.8, speed);
        break;
      }
      case 'duck': {
        this._tuck(r.pick(['net', 'banner', 'branch']), cursor, { hint: hint || null });
        cursor += this._gapAfter(3.2, speed);
        break;
      }
      case 'jumpduck': {
        this._jump(r.pick(['log', 'crab']), cursor);
        cursor += Math.max(13.5, speed * 1.28);
        this._tuck(r.pick(['net', 'banner']), cursor);
        cursor += this._gapAfter(3, speed);
        break;
      }
      case 'duckjump': {
        this._tuck(r.pick(['net', 'branch']), cursor);
        cursor += Math.max(13.5, speed * 1.28);
        this._jump(r.pick(['rock', 'log', 'sheep']), cursor);
        cursor += this._gapAfter(3, speed);
        break;
      }
      case 'gap': {
        const w = 3.2 + r() * 1.4 + d * 1.9;
        this._gap(cursor, w, { hint: hint || null });
        cursor += w + 7 + speed * 0.9;
        break;
      }
      case 'gap_hop': {
        const w = 3.0 + r() * 1.1;
        this._gap(cursor, w);
        cursor += w + 7 + speed * 0.75;
        this._jump(r.pick(['crab', 'rock']), cursor);
        cursor += this._gapAfter(3, speed);
        break;
      }
      case 'hop_gap': {
        this._jump(r.pick(['log', 'crab']), cursor);
        cursor += Math.max(13, speed * 1.2);
        const w = 3.0 + r() * 1.2;
        this._gap(cursor, w);
        cursor += w + 8 + speed * 0.8;
        break;
      }
      case 'triple': {
        this._jump(r.pick(['log', 'crab']), cursor);
        cursor += Math.max(12.5, speed * 1.2);
        this._tuck(r.pick(['net', 'banner']), cursor);
        cursor += Math.max(13, speed * 1.24);
        this._jump(r.pick(['rock', 'sheep']), cursor);
        cursor += this._gapAfter(3.1, speed);
        break;
      }
      case 'cart_duck': {
        this._jump('cart', cursor);
        cursor += Math.max(15, speed * 1.35);
        this._tuck(r.pick(['umbrella', 'net']), cursor);
        cursor += this._gapAfter(3.2, speed);
        break;
      }
      case 'twin_duck': {
        this._tuck(r.pick(['net', 'banner']), cursor);
        cursor += Math.max(12.8, speed * 1.2);
        this._tuck(r.pick(['branch', 'umbrella']), cursor);
        cursor += this._gapAfter(3, speed);
        break;
      }
      default: {
        this._jump('log', cursor);
        cursor += this._gapAfter(3, speed);
      }
    }

    this._maybeFeather(cursor - 6);
    this._maybeGolden(cursor - 10);

    // A view of the sea between beats. The long breath is what makes the fast
    // bits feel fast; it also gives the rescue vignettes room.
    const rest = 16 + r() * 18 + (phrase.id === 'triple' || phrase.id === 'cart_duck' ? 12 : 0);
    this.cursor = cursor + rest;
    if (r() < 0.34) this._ambientFish(cursor + 2, this.cursor - 8, 0.65, 1.5);
    if (r() < 0.18) this._prop(r.chance(0.5) ? 'sheep_group' : 'flowers', this.cursor - 12);
    this.phraseIndex++;
  }

  _gapAfter(base, speed) {
    return Math.max(base, 9 + speed * 0.32);
  }

  _maybeFeather(s) {
    if (s < this.nextFeather) return;
    this.nextFeather = s + 310 + this.rng() * 160;
    const y = 2.4 + this.rng() * 0.7;
    this._pickup('feather', s, y);
    // a little constellation around the feather
    this._fish(s - 2.2, 1.0);
    this._fish(s - 1.1, 1.8);
    this._fish(s + 1.1, 1.8);
    this._fish(s + 2.2, 1.0);
  }

  _maybeGolden(s) {
    if (s < this.nextGolden) return;
    this.nextGolden = s + 440 + this.rng() * 240;
    this._pickup('golden', s, 2.9);
  }

  _choosePhrase(d) {
    const r = this.rng;
    const pool = [{ id: 'log', w: 5, hint: null }];
    if (d > 0.02) pool.push(
      { id: 'log', w: 3.4, hint: null },
      { id: 'hop2', w: 3.2, hint: null },
      { id: 'duck', w: 2.8, hint: null },
    );
    if (d > 0.1) pool.push(
      { id: 'jumpduck', w: 3.2, hint: null },
      { id: 'duckjump', w: 2.7, hint: null },
      { id: 'gap', w: 3.0, hint: null },
      { id: 'gap_hop', w: 2.2, hint: null },
      { id: 'duckjump', w: 2.0, hint: null },
    );
    if (d > 0.26) pool.push(
      { id: 'hop_gap', w: 2.7, hint: null },
      { id: 'twin_duck', w: 2.1, hint: null },
      { id: 'cart_duck', w: 1.5, hint: null },
      { id: 'triple', w: 1.5, hint: null },
    );
    if (d > 0.55) pool.push(
      { id: 'triple', w: 2.2, hint: null },
      { id: 'cart_duck', w: 1.8, hint: null },
      { id: 'twin_duck', w: 1.6, hint: null },
    );
    // Avoid repeating the same shape three times in a row.
    let choice = pool[0];
    for (let i = 0; i < 6; i++) {
      let total = 0;
      for (const p of pool) total += p.w;
      let x = r() * total;
      for (const p of pool) {
        x -= p.w;
        if (x <= 0) {
          choice = p;
          break;
        }
      }
      if (choice.id !== this.lastKind || r() < 0.35) break;
    }
    this.lastKind = choice.id;
    return choice;
  }

  // ── runtime events ────────────────────────────────────────────────────────
  markPassed(s) {
    // Called by the game once per physics step. Cheap: objects are sorted and
    // the important range is tiny, so a reverse scan with an early break is fine.
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.s > s) continue;
      if (o.s + o.w < s - 4) break;
      if (!o.passed && o.s + o.w < s) o.passed = true;
    }
  }

  findObstacleAt(s) {
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      if (o.s > s + 1.5) break;
      if (s > o.s - 1.5 && s < o.s + o.w + 1.5) return o;
    }
    return null;
  }

  prune(before) {
    // Keep the arrays small during a very long run. Rescue history stays.
    const cut = (arr, key = 's') => {
      let n = 0;
      while (n < arr.length && arr[n][key] < before) n++;
      if (n > 400) arr.splice(0, n - 200);
    };
    cut(this.obstacles);
    cut(this.pickups);
    cut(this.gaps);
    cut(this.props);
    cut(this.rescues);
  }
}

export { Track };
