/* global wx, GameGlobal */
// The WeChat mini-game platform. The same app and renderer run here; this file
// is the only place that knows about wx. No DOM, no fetch, no image assets.
export function createWechatPlatform() {
  const canvas = wx.createCanvas();
  const info = (wx.getWindowInfo && wx.getWindowInfo()) || wx.getSystemInfoSync();
  const W = info.windowWidth || info.screenWidth || 844;
  const H = info.windowHeight || info.screenHeight || 390;
  const dpr = Math.min(2.5, info.pixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);

  const mem = new Map();
  const params = {};
  try {
    // devtools can pass query parameters to the mini-game
    const q = wx.getLaunchOptionsSync ? wx.getLaunchOptionsSync().query : null;
    if (q && typeof q === 'object') for (const k of Object.keys(q)) params[k] = String(q[k]);
  } catch {
    /* optional */
  }

  const platform = {
    name: 'wechat',
    canvas,
    context: null,
    mobile: true,
    params,
    now: () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()),
    raf: (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(() => fn(Date.now()), 16)),
    cancel: (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id)),
    size: () => ({ w: W, h: H, dpr }),
    safeArea() {
      const sa = info.safeArea || {};
      return { top: sa.top || 0, right: W - (sa.right || W), bottom: H - (sa.bottom || H), left: sa.left || 0 };
    },
    storage: {
      get(key) {
        try {
          const v = wx.getStorageSync(key);
          return v === '' || v == null ? (mem.has(key) ? mem.get(key) : null) : v;
        } catch {
          return mem.has(key) ? mem.get(key) : null;
        }
      },
      set(key, value) {
        try {
          wx.setStorageSync(key, value);
          mem.set(key, value);
        } catch {
          mem.set(key, value);
        }
      },
    },
    createCanvas(w = 1, h = 1) {
      const c = wx.createCanvas();
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    },
    onResize() {
      /* the mini-game canvas is fixed for the life of the session */
    },
    onPointer(h) {
      const pointers = new Map();
      const touch = (e, kind) => {
        const list = e.changedTouches || e.touches || [];
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          const id = t.identifier != null ? t.identifier : i;
          const x = t.clientX != null ? t.clientX : t.pageX;
          const y = t.clientY != null ? t.clientY : t.pageY;
          if (kind === 'down') {
            pointers.set(id, { x, y });
            h.down(id, x, y, platform.now());
          } else if (kind === 'move') {
            h.move(id, x, y, platform.now());
          } else if (kind === 'up') {
            pointers.delete(id);
            h.up(id, x, y, platform.now());
          } else {
            pointers.delete(id);
            h.cancel(id, platform.now());
          }
        }
      };
      wx.onTouchStart((e) => touch(e, 'down'));
      wx.onTouchMove((e) => touch(e, 'move'));
      wx.onTouchEnd((e) => touch(e, 'up'));
      wx.onTouchCancel((e) => touch(e, 'cancel'));
    },
    onKey() {
      /* no keyboard on a phone */
    },
    onVisibility(fn) {
      wx.onShow(() => fn(true));
      wx.onHide(() => fn(false));
    },
    vibrate(ms) {
      try {
        if (wx.vibrateShort) wx.vibrateShort({ type: ms > 18 ? 'heavy' : 'light' });
      } catch {
        /* optional */
      }
    },
    audioContext() {
      try {
        if (wx.createWebAudioContext) return wx.createWebAudioContext();
        if (typeof WebAudioContext !== 'undefined') return new WebAudioContext();
      } catch {
        /* silent fallback */
      }
      return null;
    },
    share() {
      try {
        if (wx.shareAppMessage) {
          wx.shareAppMessage({
            title: '鹈鹕再上路 · 我骑到了海边，你到哪一站？',
            imageUrl: '',
          });
        }
      } catch {
        /* sharing is optional */
      }
    },
    ready() {
      /* nothing to hide: the loading screen is painted by us */
    },
    log(level, ...args) {
      const fn = level === 'error' ? console.error : console.log;
      try {
        fn(...args);
      } catch {
        /* noop */
      }
    },
  };

  try {
    if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage', 'shareTimeline'] });
    if (wx.onShareAppMessage) wx.onShareAppMessage(() => ({ title: '鹈鹕再上路 · 手绘海岸跑酷' }));
    if (wx.setKeepScreenOn) wx.setKeepScreenOn({ keepScreenOn: true });
  } catch {
    /* optional */
  }

  return platform;
}
