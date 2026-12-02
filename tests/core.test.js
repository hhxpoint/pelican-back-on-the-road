import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.js';
import { Bot } from '../src/core/bot.js';
import { Track, speedAt, dayIndexAt } from '../src/core/track.js';
import { Save } from '../src/core/save.js';
import { CFG } from '../src/core/config.js';

function memStorage() {
  const m = new Map();
  return {
    get: (k) => (m.has(k) ? m.get(k) : null),
    set: (k, v) => m.set(k, v),
    dump: () => m,
  };
}
function saveStub() {
  return {
    data: { bestScore: 0, bestDistance: 0, tutorialDone: true, settings: { sound: true, music: true, quality: 'auto' } },
    beginRun() {},
    finishRun() {
      return { newBest: false, newDistance: false };
    },
    flush() {},
    set() {},
    setSetting() {},
  };
}

test('track generation is deterministic, sorted and bounded', () => {
  const a = new Track(7);
  const b = new Track(7);
  a.ensure(4200);
  b.ensure(4200);
  assert.deepEqual(a.obstacles.map((o) => [o.type, +o.s.toFixed(2)]), b.obstacles.map((o) => [o.type, +o.s.toFixed(2)]));
  assert.ok(a.obstacles.length > 20);
  for (let i = 1; i < a.obstacles.length; i++) assert.ok(a.obstacles[i].s >= a.obstacles[i - 1].s);
  for (let i = 1; i < a.gaps.length; i++) assert.ok(a.gaps[i].s >= a.gaps[i - 1].s);
  for (const o of a.obstacles) {
    assert.ok(Number.isFinite(o.s) && Number.isFinite(o.w) && Number.isFinite(o.h));
    assert.ok(o.s >= 0 && o.w > 0);
  }
  for (const g of a.gaps) assert.ok(g.s > 40 && g.w >= 3 && g.w < 10);
  // rescues should be far enough apart to be events, not a crowd
  for (let i = 1; i < a.rescues.length; i++) assert.ok(a.rescues[i].s - a.rescues[i - 1].s > 300);
  assert.ok(a.rescues.length >= 3);
  // no generated obstacle should sit inside a gap
  for (const g of a.gaps) {
    for (const o of a.obstacles) assert.ok(o.s + o.w < g.s || o.s > g.s + g.w, `obstacle ${o.type} inside gap ${g.s}`);
  }
});

test('speed curve and day arc are monotone', () => {
  let last = 0;
  for (let s = 0; s <= 5000; s += 100) {
    const v = speedAt(s);
    assert.ok(v >= last - 1e-9);
    assert.ok(v <= CFG.runner.speedMax + 1e-9);
    last = v;
  }
  assert.equal(dayIndexAt(0), 0);
  assert.ok(dayIndexAt(3800) >= 3);
});

test('jump rises and lands, jump cut shortens the arc', () => {
  const game = new Game({ save: saveStub(), seed: 3 });
  game.start();
  for (let i = 0; i < 30; i++) game.update(1 / 120);
  game.action('jumpDown');
  game.update(1 / 120);
  assert.equal(game.r.grounded, false);
  assert.ok(game.r.y > 0);
  for (let i = 0; i < 20; i++) game.update(1 / 120);
  assert.ok(game.r.y > 0.8);
  game.action('jumpUp');
  for (let i = 0; i < 100; i++) game.update(1 / 120);
  assert.equal(game.r.grounded, true);
  assert.ok(Math.abs(game.r.y) < 1e-6);
});

test('tuck lowers the hitbox and survives a low net', () => {
  const game = new Game({ save: saveStub(), seed: 4 });
  game.start();
  game.r.s = 20;
  game.r.distance = 20;
  game.track.obstacles = [
    { id: 1, type: 'net', kind: 'tuck', s: 22, w: 1.3, h: 3.2, clearance: 1.3, variant: 0, hint: null, hit: false, near: false, passed: false },
  ];
  game.track.obstacles.sort((a, b) => a.s - b.s);
  game.r.tuckT = 0.6;
  for (let i = 0; i < 40; i++) game.update(1 / 120);
  assert.equal(game.r.hearts, CFG.runner.startHearts);
  assert.equal(game.state, 'run');
});

test('autopilot survives several seeds for a meaningful distance', () => {
  for (const seed of [1, 3, 7, 21, 42]) {
    const game = new Game({ save: saveStub(), seed });
    const bot = new Bot(game, { seed });
    game.start();
    let max = 0;
    for (let i = 0; i < 120 * 34 && game.state === 'run'; i++) {
      bot.think(1 / 120);
      game.update(1 / 120);
      max = Math.max(max, game.r.s);
      assert.ok(Number.isFinite(game.r.y));
      assert.ok(Number.isFinite(game.r.s));
    }
    assert.ok(max > 180, `seed ${seed} only reached ${max}`);
    assert.ok(game.r.hearts >= 1);
  }
});

test('save sanitizes corrupted input and persists bests', () => {
  const st = memStorage();
  st.set(CFG.saveKey, JSON.stringify({ bestScore: -5, bestDistance: 'oops', totalFish: 1e99, tutorialDone: 'yes', settings: { sound: 'no', music: false, quality: 'ultra' } }));
  const save = new Save(st);
  assert.equal(save.data.bestScore, 0);
  assert.equal(save.data.bestDistance, 0);
  assert.ok(save.data.totalFish <= 1e12);
  assert.equal(typeof save.data.tutorialDone, 'boolean');
  assert.equal(save.data.settings.sound, true);
  assert.equal(save.data.settings.music, false);
  assert.equal(save.data.settings.quality, 'auto');
  const res = save.finishRun({ score: 100, distance: 50, fish: 3, rescues: 1 });
  assert.equal(res.newBest, true);
  assert.equal(save.data.bestScore, 100);
  assert.equal(save.data.bestDistance, 50);
});

test('game over produces a result exactly once', () => {
  const game = new Game({ save: saveStub(), seed: 2 });
  let count = 0;
  game.events.on('over', () => count++);
  game.start();
  game.r.distance = 500;
  game.r.scoreF = 1000;
  game.forceEnd('test');
  assert.equal(game.state, 'over');
  assert.equal(count, 1);
  game.forceEnd('again');
  assert.equal(count, 1);
  assert.ok(game.result && game.result.score >= 1000);
});
