// A small deterministic autopilot. It is not a replacement for a player: it
// is a QA tool and the "autoplay" screenshot mode. It reads the same track and
// physics the player sees, so if it cannot survive a seed, that seed is likely
// unfair.
export class Bot {
  constructor(game, { seed = 1 } = {}) {
    this.game = game;
    this.seed = seed;
    this.cool = 0;
    this.hold = 0;
    this.holdFor = 0;
    this.lastHazard = null;
    this.jumpHeld = false;
    this.tuckCool = 0;
    this.stats = { jumps: 0, tucks: 0, flaps: 0 };
  }

  think(dt) {
    const g = this.game;
    const r = g.r;
    if (g.state !== 'run') return;
    this.cool = Math.max(0, this.cool - dt);
    this.tuckCool = Math.max(0, this.tuckCool - dt);
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0 && this.jumpHeld) {
        g.action('jumpUp');
        this.jumpHeld = false;
      }
    }
    const hazards = [];
    for (const o of g.track.obstacles) {
      if (o.s + o.w < r.s) continue;
      if (o.s > r.s + 30) break;
      if (o.hit) continue;
      hazards.push({ s: o.s, kind: o.kind, w: o.w, o });
    }
    for (const gap of g.track.gaps) {
      if (gap.s + gap.w < r.s) continue;
      if (gap.s > r.s + 30) break;
      hazards.push({ s: gap.s, kind: 'gap', w: gap.w, o: gap });
    }
    hazards.sort((a, b) => a.s - b.s);
    const next = hazards.find((h) => h.s + h.w > r.s + 0.1);
    if (!next) return;

    const dist = next.s - r.s;
    const speed = r.speed || 8;
    const lead = speed * 0.3 + 1.4;
    if (next.kind === 'jump') {
      if (next.o.type === 'cart') {
        // the tall cart needs a hop and a flap
        if (!r.grounded && !r.flapUsed && dist < speed * 0.2 + 1 && this.cool <= 0) {
          g.action('jumpDown');
          this.cool = 0.45;
          this.stats.flaps++;
        }
      }
      if (dist < lead && r.grounded && this.cool <= 0) {
        g.action('jumpDown');
        this.jumpHeld = true;
        this.hold = 0.18;
        this.holdFor = 0.18;
        this.cool = 0.38;
        this.stats.jumps++;
      }
    } else if (next.kind === 'tuck') {
      if (dist < speed * 0.14 + 1.15 && r.grounded && this.tuckCool <= 0) {
        g.action('tuck');
        this.tuckCool = 0.65;
        this.stats.tucks++;
      }
    } else if (next.kind === 'gap') {
      if (dist < speed * 0.22 + 0.9 && r.grounded && this.cool <= 0) {
        g.action('jumpDown');
        this.jumpHeld = true;
        this.hold = 0.7;
        this.cool = 0.6;
        this.stats.jumps++;
      }
      if (!r.grounded && dist < speed * 0.1 + 0.4 && !r.flapUsed && r.vy < 1.2 && this.cool <= 0) {
        g.action('jumpDown');
        this.cool = 0.5;
        this.stats.flaps++;
      }
    }
    this.lastHazard = next;
  }
}
