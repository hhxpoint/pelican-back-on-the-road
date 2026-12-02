// A tiny synchronous event bus. No DOM, no async, no allocation per emit
// beyond the payload the caller already built.
export class Events {
  constructor() {
    this.map = new Map();
  }
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, []);
    this.map.get(type).push(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    const a = this.map.get(type);
    if (!a) return;
    const i = a.indexOf(fn);
    if (i >= 0) a.splice(i, 1);
  }
  emit(type, payload = {}) {
    const a = this.map.get(type);
    if (a) for (let i = 0; i < a.length; i++) a[i](payload, type);
    const all = this.map.get('*');
    if (all) for (let i = 0; i < all.length; i++) all[i](payload, type);
  }
  clear() {
    this.map.clear();
  }
}
