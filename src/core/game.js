import { CFG } from './config.js';
import { clamp, lerp, damp, smoothstep, approach } from './math.js';
import { Track, speedAt, dayIndexAt, dayTAt } from './track.js';
import { Events } from './events.js';

const STEP = 1 / CFG.physicsHz;

function freshRunner(s = 0) {
  return {
    s,
    y: 0,
    vy: 0,
    speed: CFG.runner.speed0,
    grounded: true,
    wasGrounded: true,
    falling: false,
    fallT: 0,
    gliding: false,
    glideT: 0,
    flapUsed: false,
    flapT: 0,
    joyT: 0,
    tuckT: 0,
    pendingTuck: false,
    airT: 0,
    landT: 0,
    coyoteT: 0,
    jumpBuffer: 0,
    tuckBuffer: 0,
    holding: false,
    crashT: 0,
    invuln: 0,
    hearts: CFG.runner.startHearts,
    wheel: 0,
    crank: 0,
    lean: 0,
    squash: 0,
    shake: 0,
    tumble: 0,
    distance: 0,
    fish: 0,
    golden: 0,
    feathers: 0,
    rescues: 0,
    spills: 0,
    nearMisses: 0,
    scoreF: 0,
    flow: 0.12,
    flowT: 0,
    multiplier: 1,
    day: 0,
    hint: null,
    hintT: 0,
    crashCause: '',
    totalAir: 0,
    longestGlide: 0,
  };
}

export class Game {
  constructor({ save, seed = 1 } = {}) {
    this.save = save || null;
    this.events = new Events();
    this.state = 'title';
    this.stateT = 0;
    this.t = 0;
    this.acc = 0;
    this.seed = seed >>> 0 || 1;
    this.overFired = false;
    this.result = null;
    this.nextMilestone = 0;
    this.milestoneCount = 0;
    this.rescueSeen = new Set();
    this.lastDay = 0;
    this.pickupIndex = 0;
    this.rescueIndex = 0;
    this.best = {
      score: this.save ? this.save.data.bestScore : 0,
      distance: this.save ? this.save.data.bestDistance : 0,
    };
    this.newRun(this.seed, 'title');
  }

  get runner() {
    return this.r;
  }

  newRun(seed = this.seed, state = 'title') {
    this.seed = seed >>> 0 || 1;
    this.track = new Track(this.seed);
    this.r = freshRunner(0);
    this.r.hint = null;
    this.state = state;
    this.stateT = 0;
    this.acc = 0;
    this.overFired = false;
    this.result = null;
    this.nextMilestone = 0;
    this.milestoneCount = 0;
    this.rescueSeen.clear();
    this.lastDay = 0;
    this.pickupIndex = 0;
    this.rescueIndex = 0;
    this.runT = 0;
    this.events.emit('newrun', { seed: this.seed, state });
  }

  start(opts = {}) {
    if (this.state === 'run' || this.state === 'over') return;
    this.state = 'run';
    this.stateT = 0;
    this.acc = 0;
    this.overFired = false;
    if (this.save) this.save.beginRun();
    this.events.emit('start', { seed: this.seed, ...opts });
    if (this.r.hint == null) this.events.emit('intro', {});
  }

  restart(seed) {
    this.newRun(seed != null ? seed : ((this.seed * 1664525 + 1013904223) >>> 0), 'run');
    this.overFired = false;
    this.acc = 0;
    if (this.save) this.save.beginRun();
    this.events.emit('start', { seed: this.seed, restart: true });
  }

  again() {
    this.newRun(((Math.random() * 0x7fffffff) ^ Date.now()) >>> 0, 'run');
    this.overFired = false;
    this.acc = 0;
    if (this.save) this.save.beginRun();
    this.events.emit('start', { seed: this.seed, restart: true });
  }

  pause() {
    if (this.state !== 'run') return;
    this.prevState = 'run';
    this.state = 'pause';
    this.stateT = 0;
    this.events.emit('pause', {});
  }

  resume() {
    if (this.state !== 'pause') return;
    this.state = 'run';
    this.stateT = 0;
    this.acc = 0;
    this.events.emit('resume', {});
  }

  toTitle() {
    this.state = 'title';
    this.stateT = 0;
    this.newRun(this.seed, 'title');
    this.events.emit('title', {});
  }

  // Input intent. The gesture layer arbitrates taps/swipes; the game only sees
  // intent, which makes keyboard, touch and the bot use exactly one path.
  action(name) {
    if (this.state !== 'run') return false;
    const r = this.r;
    switch (name) {
      case 'jump':
      case 'jumpDown':
        r.jumpBuffer = CFG.runner.jumpBuffer;
        if (name === 'jumpDown') r.holding = true;
        return true;
      case 'jumpUp':
        r.holding = false;
        if (r.vy > 4 && !r.grounded && !r.flapUsed && r.airT > 0.14) r.vy *= 0.56;
        return true;
      case 'hold':
        r.holding = true;
        return true;
      case 'release':
        r.holding = false;
        return true;
      case 'tuck':
        r.tuckBuffer = CFG.runner.tuckBuffer;
        return true;
      case 'pause':
        this.pause();
        return true;
      default:
        return false;
    }
  }

  update(dt) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    this.t += dt;
    this.stateT += dt;
    if (this.state === 'run') {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= STEP && guard++ < 18) {
        this.step(STEP);
        this.acc -= STEP;
        if (this.state !== 'run') {
          this.acc = 0;
          break;
        }
      }
      this._updateVisual(dt);
    } else if (this.state === 'title') {
      this.r.wheel += dt * 1.2;
      this.r.lean = damp(this.r.lean, 0, 3, dt);
      this.r.hintT = Math.max(0, this.r.hintT - dt);
    } else if (this.state === 'over') {
      this.r.wheel += dt * 0.25;
      this.r.tumble = Math.min(1, this.r.tumble + dt * 0.3);
    } else if (this.state === 'pause') {
      // frozen
    }
    return this;
  }

  _updateVisual(dt) {
    const r = this.r;
    r.wheel += (r.speed / 2.05) * dt;
    if (!r.tuckT) r.crank += (r.speed / 3.4) * dt * CFG.physicsHz / 60;
    r.squash = damp(r.squash, 0, 12, dt);
    r.landT = Math.max(0, r.landT - dt);
    r.hintT = Math.max(0, r.hintT - dt);
    r.shake = damp(r.shake, 0, 8, dt);
    if (r.crashT <= 0 && r.tumble > 0) r.tumble = damp(r.tumble, 0, 4, dt);
    if (r.crashT > 0) r.tumble = Math.min(1, r.tumble + dt * 2.6);
    r.day = dayTAt(r.distance);
  }

  _updateHint() {
    const r = this.r;
    if (r.hint && r.hint.s + r.hint.w + 1 < r.s) {
      r.hint = null;
      this.events.emit('hint_end', {});
    }
    if (r.hint) return;
    for (const o of this.track.obstacles) {
      if (o.s < r.s + 2) continue;
      if (o.s > r.s + 28) break;
      if (o.hint && !o.hintShown) {
        o.hintShown = true;
        r.hint = o;
        r.hintT = 5;
        this.events.emit('hint', { kind: o.hint, obstacle: o });
        break;
      }
    }
  }

  step(dt) {
    const r = this.r;
    if (this.state !== 'run') return;
    r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);
    r.tuckBuffer = Math.max(0, r.tuckBuffer - dt);
    r.coyoteT = Math.max(0, r.coyoteT - dt);
    r.glideT = Math.max(0, r.glideT - dt);
    r.tuckT = Math.max(0, r.tuckT - dt);
    r.flapT = Math.max(0, r.flapT - dt);
    r.joyT = Math.max(0, r.joyT - dt);
    r.airT += r.grounded ? 0 : dt;
    r.totalAir += r.grounded ? 0 : dt;
    this.runT = (this.runT || 0) + dt;

    // timers live in the fixed step, never in the render loop: this is what
    // makes a crash, a glide and a tailwind identical at 30, 60 or 120 fps.
    const wasFlow = r.flowT > 0;
    r.flowT = Math.max(0, r.flowT - dt);
    r.invuln = Math.max(0, r.invuln - dt);
    if (wasFlow && r.flowT <= 0) {
      this.events.emit('flow_end', {});
      r.flow = 0;
    }
    if (r.flowT <= 0 && r.flow >= 1 && r.crashT <= 0) {
      r.flow = 1;
      r.flowT = CFG.flow.duration;
      this.events.emit('flow_start', { duration: r.flowT });
    }
    if (r.flowT > 0) r.multiplier = CFG.flow.scoreMul;
    else {
      r.multiplier = 1 + Math.min(0.8, r.rescues * 0.1);
      r.flow = Math.max(0, r.flow - (CFG.flow.decay / 100) * dt);
    }

    const crashBefore = r.crashT;
    r.crashT = Math.max(0, r.crashT - dt);
    if (crashBefore > 0 && r.crashT <= 0) {
      if (r.hearts <= 0) {
        this._endRun('spills');
        return;
      }
      r.invuln = Math.max(r.invuln, 0.7);
    }

    // ── forward motion ───────────────────────────────────────────────────
    const hurt = r.crashT > 0 || r.falling;
    let target = speedAt(r.distance) * (r.flowT > 0 ? CFG.flow.speed : 1);
    if (hurt) target *= 0.52;
    if (r.tuckT > 0) target *= 0.965;
    r.speed = damp(r.speed, target, hurt ? 2.4 : 1.5, dt);
    if (r.speed < 1.2) r.speed = 1.2;
    r.s += r.speed * dt;
    r.distance = Math.max(r.distance, r.s);
    r.scoreF += r.speed * dt * CFG.score.perMetre * r.multiplier;

    const gap = this.track.gapAt(r.s);
    const ground = this.track.groundY(r.s);

    // ── intention: jump / flap ───────────────────────────────────────────
    if (r.jumpBuffer > 0 && r.crashT <= 0 && !r.falling) {
      if (r.grounded || r.coyoteT > 0) {
        this._jump();
        r.jumpBuffer = 0;
      } else if (!r.flapUsed) {
        this._flap();
        r.jumpBuffer = 0;
      }
    }

    // ── intention: tuck / fast-fall ──────────────────────────────────────
    if (r.tuckBuffer > 0 && r.crashT <= 0 && !r.falling) {
      if (r.grounded) {
        r.tuckT = CFG.runner.tuckTime;
        r.pendingTuck = false;
        r.tuckBuffer = 0;
        this.events.emit('tuck', { air: false });
      } else {
        r.vy = Math.min(r.vy, -CFG.runner.fastFall);
        r.pendingTuck = true;
        r.gliding = false;
        r.tuckBuffer = 0;
        this.events.emit('dive', {});
      }
    }

    // ── vertical simulation ──────────────────────────────────────────────
    if (r.grounded) {
      if (gap) {
        r.grounded = false;
        r.wasGrounded = true;
        r.coyoteT = CFG.runner.coyote;
        r.vy = Math.min(0, r.vy);
        r.airT = 0;
      } else {
        r.y = 0;
        r.vy = 0;
        r.coyoteT = CFG.runner.coyote;
        if (r.pendingTuck) {
          r.pendingTuck = false;
          r.tuckT = CFG.runner.tuckTime;
          this.events.emit('tuck', { air: false, landing: true });
        }
      }
    }

    if (!r.grounded) {
      const canGlide = r.holding && r.vy < 1.4 && r.glideT < CFG.runner.glideMax && r.crashT <= 0 && !r.falling;
      if (canGlide) {
        if (!r.gliding) this.events.emit('glide_start', {});
        r.gliding = true;
        r.glideT += dt;
        r.vy -= CFG.runner.glideGravity * dt;
        if (r.vy < -CFG.runner.glideFall) r.vy = -CFG.runner.glideFall;
        r.longestGlide = Math.max(r.longestGlide, r.glideT);
        r.scoreF += dt * 6;
      } else {
        if (r.gliding) this.events.emit('glide_end', {});
        r.gliding = false;
        r.vy -= CFG.runner.gravity * dt;
      }
      r.y += r.vy * dt;
      if (!gap && r.y <= 0 && r.vy <= 0) {
        r.y = 0;
        r.vy = 0;
        r.grounded = true;
        r.gliding = false;
        r.landT = 0.22;
        r.squash = 1;
        const air = r.airT;
        r.airT = 0;
        r.flapUsed = false;
        r.glideT = 0;
        r.coyoteT = CFG.runner.coyote;
        if (air > 0.18) {
          this.events.emit('land', { air, tuck: r.tuckT > 0 });
          if (air > 0.7) r.scoreF += 14;
          if (r.pendingTuck) {
            r.pendingTuck = false;
            r.tuckT = CFG.runner.tuckTime;
            this.events.emit('tuck', { air: false, landing: true });
          }
        }
      }
    }

    // ── gaps: wings catch the rider after a short, readable fall ─────────
    if (gap && !r.grounded) {
      if (r.y < -1.35) {
        if (!r.falling) {
          r.falling = true;
          r.fallT = 0;
          r.gliding = false;
          this.events.emit('fall', { gap });
        }
        r.fallT += dt;
        r.speed = damp(r.speed, 2.2, 3, dt);
        if (r.fallT > CFG.runner.fallRescue) {
          this._gapRescue(gap);
        }
      }
    }

    // ── collisions, pickups, story ───────────────────────────────────────
    if (!r.falling) this._collide();
    if (!r.falling) this._collect();
    this._rescues();
    this._milestones();
    this._updateHint();
    this._trackDay();

    this.track.ensure(r.s + 320);
    this.track.markPassed(r.s);
    if (r.s > 500 && Math.floor(r.s / 900) !== Math.floor((r.s - r.speed * dt) / 900)) {
      this.track.prune(r.s - 180);
      this.pickupIndex = 0;
      this.rescueIndex = 0;
    }
  }

  _jump() {
    const r = this.r;
    r.grounded = false;
    r.coyoteT = 0;
    r.vy = CFG.runner.jumpV;
    r.flapUsed = false;
    r.glideT = 0;
    r.gliding = false;
    r.airT = 0.0001;
    r.pendingTuck = false;
    this.events.emit('jump', {});
  }

  _flap() {
    const r = this.r;
    r.vy = CFG.runner.flapV;
    r.flapUsed = true;
    r.gliding = false;
    r.pendingTuck = false;
    r.flapT = 0.34;
    this.events.emit('flap', {});
  }

  _collide() {
    const r = this.r;
    if (r.invuln > 0 || r.crashT > 0) return;
    const height = r.tuckT > 0 ? CFG.runner.tuckHeight : CFG.runner.height;
    const x0 = r.s - CFG.runner.width / 2;
    const x1 = r.s + CFG.runner.width / 2;
    const y0 = r.y;
    const y1 = r.y + height;
    for (const o of this.track.obstacles) {
      if (o.s > x1 + 2) break;
      if (o.s + o.w < x0 - 2) continue;
      if (o.hit) continue;
      if (x1 <= o.s || x0 >= o.s + o.w) {
        // A near miss is judged as the obstacle exits behind the rider.
        if (!o.near && !o.hit && o.s + o.w < x0 && o.s + o.w > x0 - 2.4) {
          const margin = o.kind === 'jump' ? y0 - o.h : o.clearance - y1;
          if (margin > -0.01 && margin < 0.34) {
            o.near = true;
            r.nearMisses++;
            this._flow(CFG.flow.near);
            r.scoreF += CFG.score.nearMiss * r.multiplier;
            this.events.emit('near_miss', { obstacle: o, margin });
          }
        }
        continue;
      }
      const overlap = o.kind === 'jump' ? y0 < o.h - 0.02 : y1 > o.clearance + 0.02;
      if (!overlap) continue;
      if (r.flowT > 0) {
        o.hit = true;
        r.scoreF += 60 * r.multiplier;
        this._flow(0.01);
        this.events.emit('smash', { obstacle: o });
        continue;
      }
      this._crash(o);
      return;
    }
  }

  _crash(o) {
    const r = this.r;
    r.crashT = CFG.runner.crashTime;
    r.invuln = CFG.runner.invuln;
    r.hearts = Math.max(0, r.hearts - 1);
    r.spills++;
    r.speed *= 0.58;
    r.tumble = 0.01;
    r.shake = 1;
    r.flow = Math.max(0, r.flow - 0.25);
    r.crashCause = o.kind === 'tuck' ? 'duck' : 'jump';
    o.hit = true;
    this.events.emit('crash', { obstacle: o, cause: r.crashCause, hearts: r.hearts });
  }

  _gapRescue(gap) {
    const r = this.r;
    const shielded = r.invuln > 0;
    if (!shielded) {
      r.hearts = Math.max(0, r.hearts - 1);
      r.spills++;
    }
    r.falling = false;
    r.grounded = true;
    r.y = 0;
    r.vy = 0;
    r.s = gap.s + gap.w + 1.2;
    r.speed = Math.max(4.5, r.speed);
    r.invuln = CFG.runner.invuln;
    r.crashT = 0;
    r.tumble = 0.01;
    r.shake = 1;
    r.flow = Math.max(0, r.flow - 0.2);
    r.fallT = 0;
    r.crashCause = 'gap';
    this.events.emit('gap_rescue', { gap, hearts: r.hearts });
    if (r.hearts <= 0) this._endRun('gap');
  }

  _collect() {
    const r = this.r;
    const list = this.track.pickups;
    const yc = r.y + (r.tuckT > 0 ? 0.58 : 1.15);
    // Find roughly where we are; the pointer only moves forward.
    while (this.pickupIndex < list.length && list[this.pickupIndex].s < r.s - 6) this.pickupIndex++;
    for (let i = this.pickupIndex; i < list.length; i++) {
      const p = list[i];
      if (p.s > r.s + 3) break;
      if (p.taken) continue;
      if (Math.abs(p.s - r.s) > 0.95) continue;
      const dy = Math.abs(p.y - yc);
      if (dy > 1.02) continue;
      p.taken = true;
      if (p.kind === 'fish') {
        r.fish++;
        r.joyT = 0.7;
        r.scoreF += CFG.score.fish * r.multiplier;
        this._flow(CFG.flow.fish);
        this.events.emit('fish', { pickup: p, fish: r.fish });
      } else if (p.kind === 'golden') {
        r.fish++;
        r.golden++;
        r.hearts = Math.min(CFG.runner.maxHearts, r.hearts + 1);
        r.scoreF += CFG.score.goldenFish * r.multiplier;
        this._flow(CFG.flow.golden);
        this.events.emit('golden', { pickup: p, hearts: r.hearts });
      } else if (p.kind === 'feather') {
        r.feathers++;
        r.scoreF += CFG.score.feather * r.multiplier;
        this._flow(0.08);
        this.events.emit('feather', { pickup: p, feathers: r.feathers });
      }
    }
  }

  _flow(amount) {
    const r = this.r;
    if (r.flowT > 0) return;
    r.flow = clamp(r.flow + amount, 0, 1);
  }

  _rescues() {
    const r = this.r;
    const list = this.track.rescues;
    while (this.rescueIndex < list.length && list[this.rescueIndex].s < r.s - 8) this.rescueIndex++;
    for (let i = this.rescueIndex; i < list.length; i++) {
      const re = list[i];
      if (re.s > r.s + 4) break;
      if (re.rescued) continue;
      if (Math.abs(re.s - r.s) > 1.8) continue;
      if (r.crashT > 0 || r.falling) continue;
      re.rescued = true;
      r.rescues++;
      r.joyT = 1.2;
      r.hearts = Math.min(CFG.runner.maxHearts, r.hearts + 1);
      r.scoreF += CFG.score.rescue * r.multiplier;
      this._flow(CFG.flow.rescue);
      this.events.emit('rescue', { rescue: re, rescues: r.rescues, name: re.name });
    }
  }

  _milestones() {
    const r = this.r;
    while (this.nextMilestone < CFG.milestones.length && r.distance >= CFG.milestones[this.nextMilestone]) {
      const m = CFG.milestones[this.nextMilestone];
      this.nextMilestone++;
      this.milestoneCount++;
      r.scoreF += CFG.score.milestone * this.milestoneCount;
      this.events.emit('milestone', { metres: m, n: this.milestoneCount });
    }
  }

  _trackDay() {
    const r = this.r;
    const d = dayIndexAt(r.distance);
    if (d !== this.lastDay) {
      this.lastDay = d;
      this.events.emit('day', { index: d, ...CFG.days[d] });
    }
  }

  _endRun(reason = 'spills') {
    if (this.state === 'over' || this.overFired) return;
    this.overFired = true;
    this.state = 'over';
    this.stateT = 0;
    const r = this.r;
    r.scoreF = Math.floor(r.scoreF);
    const result = {
      reason,
      distance: Math.floor(r.distance),
      fish: r.fish,
      golden: r.golden,
      feathers: r.feathers,
      rescues: r.rescues,
      spills: r.spills,
      nearMisses: r.nearMisses,
      score: Math.floor(r.scoreF),
      duration: Math.floor(this.runT || 0),
      best: this.best,
      date: new Date().toISOString(),
      seed: this.seed,
    };
    const records = this.save ? this.save.finishRun(result) : { newBest: false, newDistance: false };
    result.records = records;
    this.result = result;
    this.events.emit('over', result);
    this.events.emit('state', { from: 'run', to: 'over' });
  }

  forceEnd(reason = 'debug') {
    this._endRun(reason);
  }

  snapshot() {
    const r = this.r;
    return {
      state: this.state,
      s: r.s,
      y: r.y,
      speed: r.speed,
      hearts: r.hearts,
      distance: r.distance,
      fish: r.fish,
      score: Math.floor(r.scoreF),
      flow: r.flow,
      flowT: r.flowT,
      rescues: r.rescues,
      track: this.track,
      runner: r,
    };
  }
}
