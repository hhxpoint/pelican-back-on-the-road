import { CFG } from './config.js';

const DEFAULT = {
  version: 1,
  bestScore: 0,
  bestDistance: 0,
  totalFish: 0,
  totalRescues: 0,
  totalRuns: 0,
  tutorialDone: false,
  settings: { sound: true, music: true, shake: true, quality: 'auto' },
};

const num = (v, fallback = 0, lo = 0, hi = 1e12) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const bool = (v, fallback = true) => (typeof v === 'boolean' ? v : fallback);

export class Save {
  constructor(storage) {
    this.storage = storage;
    this.data = this.load();
    this.runStart = null;
  }

  load() {
    let raw = null;
    try {
      raw = this.storage.get(CFG.saveKey);
      if (typeof raw === 'string') raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
    const d = raw && typeof raw === 'object' ? raw : {};
    const s = d.settings && typeof d.settings === 'object' ? d.settings : {};
    return {
      version: 1,
      bestScore: num(d.bestScore),
      bestDistance: num(d.bestDistance),
      totalFish: num(d.totalFish),
      totalRescues: num(d.totalRescues),
      totalRuns: num(d.totalRuns),
      tutorialDone: bool(d.tutorialDone, false),
      settings: {
        sound: bool(s.sound, true),
        music: bool(s.music, true),
        shake: bool(s.shake, true),
        quality: ['auto', 'low', 'medium', 'high'].includes(s.quality) ? s.quality : 'auto',
      },
    };
  }

  flush() {
    try {
      this.storage.set(CFG.saveKey, JSON.stringify(this.data));
    } catch {
      /* storage is a nicety, never a crash */
    }
  }

  beginRun() {
    this.runStart = { at: Date.now() };
  }

  finishRun(result) {
    const d = this.data;
    d.totalRuns += 1;
    d.totalFish += Math.max(0, Math.round(result.fish || 0));
    d.totalRescues += Math.max(0, Math.round(result.rescues || 0));
    const newBest = result.score > d.bestScore;
    const newDistance = result.distance > d.bestDistance;
    if (newBest) d.bestScore = Math.round(result.score);
    if (newDistance) d.bestDistance = Math.round(result.distance);
    this.flush();
    return { newBest, newDistance };
  }

  set(key, value) {
    this.data[key] = value;
    this.flush();
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.flush();
  }
}

export function defaultSave() {
  return JSON.parse(JSON.stringify(DEFAULT));
}
