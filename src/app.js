import { VW, VH, CFG } from './core/config.js';
import { Game } from './core/game.js';
import { Bot } from './core/bot.js';
import { Save } from './core/save.js';
import { InputRouter } from './input.js';
import { Scene } from './render/scene.js';
import { UI } from './ui.js';
import { createAudio } from './audio/audio.js';

export function createApp(platform) {
  const errors = [];
  const onError = (err, where) => {
    errors.push({ where, msg: String(err && err.message ? err.message : err) });
    if (errors.length > 24) errors.shift();
    if (platform.log) platform.log('error', `[${where}]`, err);
  };
  const params = platform.params || {};
  const save = new Save(platform.storage);
  if (params.fresh) save.data.tutorialDone = false;
  if (params.tutorial === '0' || params.autoplay) save.data.tutorialDone = true;
  const seed = params.seed ? Number(params.seed) >>> 0 : ((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
  const quality = params.quality || save.data.settings.quality || 'auto';
  const game = new Game({ save, seed });
  const scene = new Scene({ platform, quality, errors });
  const audio = createAudio({ platform, save });
  const ui = new UI({ game, save, audio, scene, platform });
  const input = new InputRouter({ game, ui, now: platform.now, platform, onAnyInput: () => audio.unlock() });
  let bot = null;
  let booting = true;
  let bootT = 0;
  let started = false;
  let last = platform.now();
  const stats = { fps: 60, ms: 16.7, frames: 0, minFps: 999, sceneMs: 0, uiMs: 0 };
  let fpsAcc = 0;
  let fpsFrames = 0;
  let autoQualityDone = false;
  let tutorialSaved = false;

  const emitAll = (payload, type) => {
    try {
      ui.event(type, payload);
    } catch (err) {
      onError(err, 'ui:' + type);
    }
    try {
      audio.event(type, payload, game);
    } catch (err) {
      onError(err, 'audio:' + type);
    }
    try {
      scene.effects.event(type, payload, game);
    } catch (err) {
      onError(err, 'fx:' + type);
    }
  };
  game.events.on('*', emitAll);
  game.events.on('newrun', () => {
    scene.snapshot = null;
    ui.resetUi();
  });

  if (params.autoplay) {
    bot = new Bot(game, { seed });
  }

  ui.shareHandler = () => {
    const text = `我在《鹈鹕再上路》骑了 ${game.result ? game.result.distance : Math.floor(game.r.distance)} 米，救回了 ${game.result ? game.result.rescues : game.r.rescues} 只鹈鹕。`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) navigator.share({ title: '鹈鹕再上路 · The Pelican, Back on the Road', text, url: location.href }).catch(() => {});
      else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text + ' ' + location.href).catch(() => {});
        ui.toasts.push({ text: '已复制到剪贴板', sub: '把这段海岸寄给朋友', ttl: 2.2, life: 2.2, style: 'small' });
      } else if (platform.share) platform.share();
    } catch {
      if (platform.share) platform.share();
    }
  };

  function resize() {
    const s = platform.size();
    const dpr = s.dpr || 1;
    scene.resize(s.w, s.h, dpr);
    ui.resize(s.w, s.h, dpr, platform.safeArea ? platform.safeArea() : {});
  }
  if (platform.onResize) platform.onResize(resize);
  resize();

  if (platform.onPointer) {
    platform.onPointer({
      down: (id, x, y, t) => {
        const p = scene.screenToVirtual(x, y);
        input.down(id, x, y, t, p.x, p.y);
      },
      move: (id, x, y, t) => {
        const p = scene.screenToVirtual(x, y);
        input.move(id, x, y, t, p.x, p.y);
      },
      up: (id, x, y, t) => {
        const p = scene.screenToVirtual(x, y);
        input.up(id, x, y, t, p.x, p.y);
      },
      cancel: (id) => input.cancel(id),
    });
  }
  if (platform.onKey) platform.onKey((code, down, repeat) => input.key(code, down, repeat));
  if (platform.onVisibility) {
    platform.onVisibility((visible) => {
      if (!visible) {
        if (game.state === 'run') game.pause();
        audio.suspend();
        input.clear();
      } else {
        audio.resume();
      }
    });
  }

  function frame() {
    const tn = platform.now();
    let dt = (tn - last) / 1000;
    last = tn;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.08);
    stats.frames++;
    stats.ms += (dt * 1000 - stats.ms) * 0.06;
    stats.fps = 1000 / Math.max(0.1, stats.ms);
    stats.minFps = Math.min(stats.minFps, stats.fps);
    fpsAcc += dt;
    fpsFrames++;
    if (fpsAcc > 1.5) {
      fpsAcc = 0;
      fpsFrames = 0;
    }

    if (booting) {
      bootT += dt;
      try {
        if (platform.log && params.debug && stats.frames % 30 === 0) platform.log('log', `[boot] ${(scene.progress * 100) | 0}% q=${scene.qualityName}`);
        scene.bakeStep(params.fastboot ? 160 : 34);
        drawBoot();
        if (scene.ready && bootT > 0.35) {
          booting = false;
          platform.ready();
          if (params.start || params.autoplay) {
            game.start();
            started = true;
          }
        } else if (bootT > 30) {
          booting = false;
          platform.ready();
        }
      } catch (err) {
        onError(err, 'boot');
        booting = false;
        platform.ready();
      }
      platform.raf(frame);
      return;
    }

    try {
      input.update();
      if (game.state === 'run') {
        if (bot) bot.think(dt);
        game.update(dt);
        scene.update(dt, game);
        if (!tutorialSaved && game.r.distance > 80 && !save.data.tutorialDone) {
          save.data.tutorialDone = true;
          save.flush();
          tutorialSaved = true;
        }
        if (bot && game.state === 'over') {
          setTimeout(() => {
            if (bot && game.state === 'over') game.again();
          }, 1500);
        }
      } else if (game.state === 'title') {
        game.update(dt);
        scene.update(dt, game);
      } else if (game.state === 'over') {
        game.update(dt);
        scene.update(dt, game);
      } else if (game.state === 'pause') {
        // the world holds its breath
      }
      audio.update(dt, game);
      ui.update(dt);
      const drawT0 = platform.now();
      scene.draw(game);
      const drawT1 = platform.now();
      const ctx = scene.ctx;
      ui.draw(ctx, game);
      const drawT2 = platform.now();
      stats.sceneMs += (drawT1 - drawT0 - stats.sceneMs) * 0.08;
      stats.uiMs += (drawT2 - drawT1 - stats.uiMs) * 0.08;
      if (params.debug && stats.frames % 60 === 0) {
        onError(new Error(`fps=${stats.fps.toFixed(0)} scene=${stats.sceneMs.toFixed(1)}ms ui=${stats.uiMs.toFixed(1)}ms state=${game.state} s=${game.r.s.toFixed(0)}`), 'stats');
      }
      if (!autoQualityDone && stats.fps < 42 && stats.frames > 300) {
        autoQualityDone = true;
        if (params.debug) platform.log('log', '[quality] low fps; keeping the painted stage stable.');
      }
    } catch (err) {
      onError(err, 'frame');
    }
    platform.raf(frame);
  }

  function drawBoot() {
    const ctx = scene.ctx;
    if (!ctx) return;
    const v = scene.view;
    const dpr = v.dprCap;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0d121b';
    ctx.fillRect(0, 0, scene.canvas.width, scene.canvas.height);
    ctx.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.ox, dpr * v.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VW, VH);
    ctx.clip();
    ui.drawBoot(ctx, scene.progress, scene.qualityName);
    ctx.restore();
  }

  const app = {
    platform,
    game,
    scene,
    ui,
    audio,
    save,
    input,
    stats,
    errors,
    params,
    started: () => started,
    setBot(on) {
      bot = on ? new Bot(game, { seed: game.seed }) : null;
    },
    forceStart() {
      game.start();
    },
    _frame: frame,
  };
  if (typeof window !== 'undefined') window.__pelican = app;
  if (typeof globalThis !== 'undefined') globalThis.__pelican = app;
  platform.raf(frame);
  return app;
}

export { VW, VH, CFG };
