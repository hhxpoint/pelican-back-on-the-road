// One gesture vocabulary for mouse, touch, pen and keyboard.
//
// A tap is arbitrated for 58 ms so that a downward swipe can become a tuck
// instead of accidentally spending the jump. Holding after the tap becomes a
// glide; a second tap in the air is the wing flap. The game only receives
// intents (jumpDown / jumpUp / tuck), never raw coordinates.
const TAP_DELAY = 58;
const SWIPE = 22;

export class InputRouter {
  constructor({ game, ui, now, platform, onAnyInput }) {
    this.game = game;
    this.ui = ui;
    this.now = now;
    this.platform = platform;
    this.onAnyInput = onAnyInput || (() => {});
    this.pointers = new Map();
    this.lastPausePress = 0;
  }

  down(id, x, y, t, vx, vy) {
    this.onAnyInput();
    if (this.ui && this.ui.pointerDown(vx, vy, this.game)) {
      this.pointers.set(id, { ui: true, x: vx, y: vy, t: this.now() });
      return;
    }
    if (this.game.state !== 'run') {
      if (this.ui) this.ui.tapAnywhere(vx, vy, this.game);
      this.pointers.set(id, { ui: true, x: vx, y: vy, t: this.now() });
      return;
    }
    this.pointers.set(id, {
      x: vx,
      y: vy,
      sx: vx,
      sy: vy,
      t: this.now(),
      fired: false,
      consumed: false,
      moved: false,
    });
  }

  move(id, x, y, t, vx, vy) {
    const p = this.pointers.get(id);
    if (!p || p.ui) return;
    const dx = vx - p.sx;
    const dy = vy - p.sy;
    if (!p.moved && Math.hypot(dx, dy) > 6) {
      p.moved = true;
      if (this.ui) this.ui.dragBegan(vx, vy, this.game);
    }
    if (!p.consumed && dy > SWIPE && dy > Math.abs(dx) * 1.15) {
      p.consumed = true;
      if (p.fired) this.game.action('release');
      this.game.action('tuck');
      if (this.ui) this.ui.gesture('tuck');
    }
    p.x = vx;
    p.y = vy;
  }

  up(id, x, y, t, vx, vy) {
    const p = this.pointers.get(id);
    if (!p) return;
    this.pointers.delete(id);
    if (p.ui) {
      if (this.ui) this.ui.pointerUp(vx, vy, this.game);
      return;
    }
    if (!p.consumed) {
      if (!p.fired) {
        this.game.action('jumpDown');
        p.fired = true;
        // A fast tap releases immediately; a press holds for glide.
        if (this.now() - p.t < TAP_DELAY + 18) this.game.action('jumpUp');
        else this.game.action('jumpUp');
      } else {
        this.game.action('jumpUp');
      }
    }
  }

  cancel(id) {
    const p = this.pointers.get(id);
    if (!p) return;
    this.pointers.delete(id);
    if (!p.ui) this.game.action('release');
  }

  update() {
    const t = this.now();
    for (const p of this.pointers.values()) {
      if (p.ui || p.fired || p.consumed) continue;
      if (t - p.t >= TAP_DELAY) {
        p.fired = true;
        this.game.action('jumpDown');
        if (this.ui) this.ui.gesture('jump');
      }
    }
  }

  key(code, down, repeat) {
    if (down) this.onAnyInput();
    if (!down) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') this.game.action('jumpUp');
      return;
    }
    if (repeat) return;
    if (this.ui && this.ui.key(code, this.game)) return;
    if (this.game.state !== 'run') {
      if (code === 'Space' || code === 'Enter') {
        if (this.ui) this.ui.tapAnywhere(0, 0, this.game);
      }
      return;
    }
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') this.game.action('jumpDown');
    else if (code === 'ArrowDown' || code === 'KeyS' || code === 'ShiftLeft' || code === 'ShiftRight') this.game.action('tuck');
    else if (code === 'KeyP' || code === 'Escape') this.game.action('pause');
  }

  clear() {
    for (const p of this.pointers.values()) if (!p.ui) this.game.action('release');
    this.pointers.clear();
  }
}
