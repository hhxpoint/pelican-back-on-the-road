import { createWebPlatform } from '../src/platform/web.js';
import { createApp } from '../src/app.js';

function boot() {
  const canvas = document.getElementById('game');
  if (!canvas) throw new Error('missing #game canvas');
  const platform = createWebPlatform(canvas);
  createApp(platform);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

// The game is a single bundle; cache it for offline rides when served over http(s).
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
} catch {
  /* offline is a bonus, never a requirement */
}
