import { clamp, lerp } from '../core/math.js';

// A small synthesizer and a waltz for the coast. There are no audio files:
// every pad, pluck, wave and gull is generated at runtime, so the same score
// travels to the web, Electron and WeChat unchanged.
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [
  [50, 57, 62, 66], // D
  [47, 54, 59, 62], // Bm
  [43, 50, 55, 59], // G
  [45, 52, 57, 61], // A
  [50, 57, 62, 66],
  [47, 54, 59, 62],
  [43, 50, 55, 59],
  [45, 52, 57, 64],
];
const MELODY = [
  [[0, 74, 1.2], [2, 76, 0.5], [3, 78, 1.4], [5, 76, 0.7]],
  [[0, 71, 1.6], [2, 74, 0.7], [4, 71, 1.4]],
  [[0, 69, 1.2], [1.5, 71, 0.5], [3, 74, 1.8], [5, 76, 0.6]],
  [[0, 73, 2.1], [3, 71, 0.8], [4.5, 69, 1.4]],
  [[0, 78, 1.3], [1.5, 76, 0.5], [3, 74, 1.5], [5, 71, 0.6]],
  [[0, 74, 1.7], [2, 71, 0.7], [3, 69, 0.8], [4.5, 66, 1.2]],
  [[0, 67, 1.4], [1.5, 69, 0.6], [3, 71, 1.8], [5, 74, 0.7]],
  [[0, 73, 1.2], [2, 76, 0.7], [3, 74, 1.8]],
];
const PENTA = [74, 76, 78, 81, 83, 86, 88];

export function createAudio({ platform, save }) {
  let ac = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let ambBus = null;
  let delay = null;
  let delayGain = null;
  let noise = null;
  let unlocked = false;
  let enabled = save ? save.data.settings.sound : true;
  let musicOn = save ? save.data.settings.music : true;
  let nextBar = 0;
  let bar = 0;
  let lastState = '';
  let ambNodes = null;
  let fishRun = 0;
  let lastFishAt = -10;
  let gustT = 0;

  function makeNoise() {
    const len = Math.floor(ac.sampleRate * 1.8);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      d[i] = last * 0.9;
    }
    return buf;
  }

  function unlock() {
    if (unlocked) {
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
      return;
    }
    try {
      ac = platform.audioContext();
      if (!ac) return;
      unlocked = true;
      master = ac.createGain();
      master.gain.value = 0.62;
      master.connect(ac.destination);
      try {
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 20;
        comp.ratio.value = 3;
        comp.attack.value = 0.01;
        comp.release.value = 0.24;
        comp.connect(master);
        master = comp;
      } catch {
        /* compression is optional */
      }
      musicBus = ac.createGain();
      musicBus.gain.value = musicOn ? 0.4 : 0;
      musicBus.connect(master);
      sfxBus = ac.createGain();
      sfxBus.gain.value = enabled ? 0.7 : 0;
      sfxBus.connect(master);
      ambBus = ac.createGain();
      ambBus.gain.value = musicOn ? 0.08 : 0;
      ambBus.connect(master);
      delay = ac.createDelay(1);
      delay.delayTime.value = 0.31;
      delayGain = ac.createGain();
      delayGain.gain.value = 0.26;
      delay.connect(delayGain);
      delayGain.connect(master);
      const fb = ac.createGain();
      fb.gain.value = 0.25;
      delayGain.connect(fb);
      fb.connect(delay);
      try {
        if (ac.state === 'suspended') ac.resume().catch(() => {});
      } catch {
        /* noop */
      }
      noise = makeNoise();
      startAmbience();
      nextBar = ac.currentTime + 0.1;
      if (musicOn) schedule(0.6);
    } catch {
      ac = null;
    }
  }

  function startAmbience() {
    try {
      const src = ac.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      lp.Q.value = 0.4;
      const g = ac.createGain();
      g.gain.value = 0.18;
      const lfo = ac.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.085;
      const lfoGain = ac.createGain();
      lfoGain.gain.value = 0.06;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(lp);
      lp.connect(g);
      g.connect(ambBus);
      src.start();
      lfo.start();
      ambNodes = { src, lfo, g };
    } catch {
      ambNodes = null;
    }
  }

  function tone(freq, t, dur, gain, type = 'triangle', bus = sfxBus, filter = 0) {
    if (!ac || !bus) return;
    try {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      const atk = Math.min(0.04, dur * 0.1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      if (filter) {
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = filter;
        o.connect(f);
        f.connect(g);
      } else o.connect(g);
      g.connect(bus);
      if (delay && bus === musicBus) g.connect(delay);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* audio can fail silently */
    }
  }

  function pluck(note, t, dur = 0.7, gain = 0.12) {
    const f = midi(note);
    tone(f, t, dur, gain, 'triangle', musicBus, 2600);
    tone(f * 2, t, dur * 0.6, gain * 0.24, 'sine', musicBus, 3500);
  }

  function pad(notes, t, dur = 2.4, gain = 0.035) {
    if (!ac) return;
    for (const n of notes) {
      tone(midi(n), t, dur, gain, 'sine', musicBus, 1600);
      tone(midi(n) * 1.004, t + 0.015, dur, gain * 0.4, 'triangle', musicBus, 1200);
    }
  }

  function bell(freq, t, gain = 0.16) {
    if (!ac) return;
    try {
      const car = ac.createOscillator();
      const mod = ac.createOscillator();
      const mg = ac.createGain();
      const g = ac.createGain();
      car.type = 'sine';
      mod.type = 'sine';
      car.frequency.value = freq;
      mod.frequency.value = freq * 2.01;
      mg.gain.value = freq * 0.7;
      mod.connect(mg);
      mg.connect(car.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      car.connect(g);
      g.connect(sfxBus);
      g.connect(delay);
      car.start(t);
      mod.start(t);
      car.stop(t + 1.9);
      mod.stop(t + 1.9);
    } catch {
      /* noop */
    }
  }

  function noiseBurst(t, dur, gain, freq, q = 1, type = 'bandpass', bus = sfxBus) {
    if (!ac || !noise) return;
    try {
      const s = ac.createBufferSource();
      s.buffer = noise;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ac.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(bus);
      s.start(t);
      s.stop(t + dur + 0.02);
    } catch {
      /* noop */
    }
  }

  function schedule(lookahead = 0.3) {
    if (!ac || !musicOn || !unlocked) return;
    const now = ac.currentTime;
    if (nextBar < now + 0.05) nextBar = now + 0.1;
    while (nextBar < now + lookahead) {
      const day = clamp(gustT, 0, 1);
      const tempo = lerp(86, 68, day);
      const beat = 60 / tempo;
      const b = bar % 8;
      const chord = CHORDS[b];
      const t = nextBar;
      pad(chord, t, beat * 2.8, 0.026);
      // waltz: bass on the downbeat, soft plucks on two and three
      tone(midi(chord[0] - 12), t, beat * 1.9, 0.09, 'sine', musicBus, 500);
      pluck(chord[1] + 12, t + beat * 1.02, 0.45, 0.045);
      pluck(chord[2] + 12, t + beat * 2.02, 0.5, 0.04);
      const mel = MELODY[b % MELODY.length];
      for (const [step, note, dur] of mel) {
        pluck(note - (day > 0.65 ? 12 : 0), t + step * (beat / 2), Math.min(1.8, dur * beat * 0.55), 0.075);
      }
      // a sparse high answer at sunset and night
      if (b % 4 === 2) pluck(chord[2] + 24, t + beat * 2.5, 1.3, 0.045);
      bar++;
      nextBar += beat * 3;
    }
  }

  function event(type, p, game) {
    if (!unlocked || !ac) return;
    if (!enabled) return;
    const t = ac.currentTime + 0.005;
    try {
      switch (type) {
        case 'jump':
          noiseBurst(t, 0.16, 0.05, 1400, 0.7, 'highpass');
          tone(midi(69), t, 0.1, 0.03, 'sine', sfxBus, 1200);
          break;
        case 'flap':
          noiseBurst(t, 0.28, 0.09, 900, 0.6, 'bandpass');
          tone(midi(57), t, 0.2, 0.05, 'sine', sfxBus, 600);
          break;
        case 'land':
          noiseBurst(t, 0.13, 0.07, 240, 0.8, 'lowpass');
          tone(midi(45), t, 0.11, 0.06, 'sine', sfxBus, 420);
          break;
        case 'tuck':
          noiseBurst(t, 0.2, 0.05, 2200, 0.4, 'highpass');
          break;
        case 'fish':
          fishRun = t - lastFishAt < 0.4 ? Math.min(6, fishRun + 1) : 0;
          lastFishAt = t;
          bell(midi(PENTA[fishRun % PENTA.length]), t, 0.095);
          break;
        case 'golden':
          for (let i = 0; i < 4; i++) bell(midi(PENTA[3 + i]), t + i * 0.055, 0.075);
          break;
        case 'feather':
          bell(midi(88), t, 0.12);
          bell(midi(83), t + 0.07, 0.08);
          break;
        case 'rescue':
          bell(midi(74), t, 0.16);
          bell(midi(78), t + 0.18, 0.12);
          bell(midi(81), t + 0.36, 0.1);
          noiseBurst(t + 0.05, 0.4, 0.025, 3200, 0.5, 'highpass');
          break;
        case 'crash':
          noiseBurst(t, 0.45, 0.18, 160, 1.2, 'lowpass');
          noiseBurst(t + 0.02, 0.16, 0.08, 2400, 0.8, 'highpass');
          tone(midi(38), t, 0.32, 0.12, 'sine', sfxBus, 300);
          tone(midi(43), t + 0.04, 0.2, 0.08, 'triangle', sfxBus, 600);
          break;
        case 'gap_rescue':
          noiseBurst(t, 0.6, 0.14, 500, 0.6, 'lowpass');
          bell(midi(62), t + 0.25, 0.13);
          break;
        case 'near_miss':
          bell(midi(86), t, 0.035);
          break;
        case 'flow_start':
          noiseBurst(t, 1.2, 0.12, 700, 0.35, 'bandpass');
          for (let i = 0; i < 6; i++) bell(midi(PENTA[i]), t + i * 0.06, 0.07);
          break;
        case 'flow_end':
          bell(midi(81), t, 0.07);
          break;
        case 'milestone':
          bell(midi(74), t, 0.14);
          bell(midi(81), t + 0.2, 0.11);
          break;
        case 'day':
          bell(midi(69), t, 0.08);
          break;
        case 'smash':
          noiseBurst(t, 0.22, 0.1, 900, 0.7, 'bandpass');
          break;
        case 'pause':
          tone(midi(57), t, 0.3, 0.05, 'sine', sfxBus, 600);
          break;
        case 'resume':
          tone(midi(64), t, 0.2, 0.04, 'sine', sfxBus, 900);
          break;
        case 'start':
          bell(midi(69), t, 0.1);
          bell(midi(74), t + 0.12, 0.09);
          break;
        case 'over':
          bell(midi(62), t + 0.2, 0.12);
          bell(midi(57), t + 0.55, 0.1);
          break;
        default:
          break;
      }
      if (type === 'day' && p && p.index != null) gustT = p.index / 4;
      if (game) gustT = clamp(game.r.day || 0, 0, 1);
    } catch {
      /* noop */
    }
  }

  function ui(kind = 'up') {
    if (!unlocked || !ac || !enabled) return;
    const t = ac.currentTime + 0.002;
    try {
      tone(midi(kind === 'down' ? 69 : 74), t, 0.09, 0.03, 'sine', sfxBus, 1200);
    } catch {
      /* noop */
    }
  }

  function setEnabled(v) {
    enabled = !!v;
    if (sfxBus) sfxBus.gain.value = enabled ? 0.7 : 0;
  }
  function setMusic(v) {
    musicOn = !!v;
    if (musicBus) musicBus.gain.value = musicOn ? 0.4 : 0;
    if (ambBus) ambBus.gain.value = musicOn ? 0.08 : 0;
    if (musicOn && ac) nextBar = Math.max(nextBar, ac.currentTime + 0.08);
  }

  function update(dt, game) {
    if (!ac || !unlocked) return;
    gustT = clamp(game.r.day || 0, 0, 1);
    if (musicOn) schedule(0.35);
    if (game.state !== lastState) {
      if (game.state === 'run') {
        if (lastState === 'pause' || lastState === 'title' || lastState === 'over') nextBar = ac.currentTime + 0.1;
      }
      lastState = game.state;
    }
    // a gull now and then, only in the quiet
    if (game.state === 'title' || game.state === 'run') {
      if (Math.random() < dt * 0.035) {
        const t = ac.currentTime + 0.02;
        if (enabled) {
          try {
            const o = ac.createOscillator();
            const g = ac.createGain();
            o.type = 'sine';
            const f = 900 + Math.random() * 500;
            o.frequency.setValueAtTime(f, t);
            o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.28);
            g.gain.setValueAtTime(0.015, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
            o.connect(g);
            g.connect(ambBus);
            o.start(t);
            o.stop(t + 0.32);
          } catch {
            /* noop */
          }
        }
      }
    }
    void dt;
  }

  function suspend() {
    try {
      if (ac && ac.state === 'running') ac.suspend();
    } catch {
      /* noop */
    }
  }
  function resume() {
    try {
      if (unlocked && ac && ac.state === 'suspended') ac.resume();
    } catch {
      /* noop */
    }
  }

  return {
    unlock,
    event,
    ui,
    update,
    setEnabled,
    setMusic,
    suspend,
    resume,
    get ready() {
      return !!ac;
    },
    get enabled() {
      return enabled;
    },
  };
}
