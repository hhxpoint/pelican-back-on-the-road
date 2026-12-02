// Browser + Electron. Everything that touches the DOM lives here.
export function createWebPlatform(canvas) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua) || (coarse && (navigator.maxTouchPoints || 0) > 0);
  const params = {};
  try {
    for (const [k, v] of new URLSearchParams(location.search)) params[k] = v === '' ? '1' : v;
  } catch {
    /* file:// or a stripped URL */
  }
  let storageOk = true;
  try {
    localStorage.setItem('pelican-road.probe', '1');
    localStorage.removeItem('pelican-road.probe');
  } catch {
    storageOk = false;
  }
  const mem = new Map();

  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);

  const platform = {
    name: 'web',
    canvas,
    context: null,
    mobile,
    params,
    now: () => performance.now(),
    raf: (fn) => requestAnimationFrame(fn),
    cancel: (id) => cancelAnimationFrame(id),
    size: () => ({ w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 }),
    safeArea() {
      const cs = getComputedStyle(probe);
      return {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0,
      };
    },
    storage: {
      get: (k) => {
        try {
          return storageOk ? localStorage.getItem(k) : mem.has(k) ? mem.get(k) : null;
        } catch {
          return mem.has(k) ? mem.get(k) : null;
        }
      },
      set: (k, v) => {
        try {
          if (storageOk) localStorage.setItem(k, v);
          else mem.set(k, v);
        } catch {
          mem.set(k, v);
        }
      },
    },
    createCanvas(w = 1, h = 1) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    },
    onResize(fn) {
      let pending = 0;
      const go = () => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(fn);
      };
      window.addEventListener('resize', go);
      window.addEventListener('orientationchange', go);
      return () => {
        window.removeEventListener('resize', go);
        window.removeEventListener('orientationchange', go);
      };
    },
    onPointer(h) {
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (e) => {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* not fatal */
        }
        h.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
      });
      canvas.addEventListener('pointermove', (e) => h.move(e.pointerId, e.clientX, e.clientY, e.timeStamp));
      canvas.addEventListener('pointerup', (e) => h.up(e.pointerId, e.clientX, e.clientY, e.timeStamp));
      canvas.addEventListener('pointercancel', (e) => h.cancel(e.pointerId, e.timeStamp));
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    onKey(fn) {
      window.addEventListener('keydown', (e) => {
        if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) e.preventDefault();
        fn(e.code, true, e.repeat);
      });
      window.addEventListener('keyup', (e) => fn(e.code, false, false));
    },
    onVisibility(fn) {
      document.addEventListener('visibilitychange', () => fn(document.visibilityState === 'visible'));
      window.addEventListener('blur', () => fn(false));
    },
    vibrate(ms) {
      try {
        if (navigator.vibrate) navigator.vibrate(ms);
      } catch {
        /* optional */
      }
    },
    audioContext() {
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        return AC ? new AC({ latencyHint: 'interactive' }) : null;
      } catch {
        return null;
      }
    },
    ready() {
      const splash = document.getElementById('splash');
      if (splash) {
        splash.classList.add('gone');
        setTimeout(() => splash.remove(), 760);
      }
    },
    share() {
      /* on the web, sharing is the URL bar */
    },
    log(level, ...args) {
      // eslint-disable-next-line no-console
      (console[level] || console.log)(...args);
    },
  };
  return platform;
}
