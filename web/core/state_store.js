// Lightweight Reactive UI & Session StateStore

export class StateStore {
  constructor(initial = {}, bus = null) {
    this._state = { ...initial };
    this._subs = new Map();
    this._bus = bus;
  }

  get(key) {
    return key === undefined ? { ...this._state } : this._state[key];
  }

  set(key, value) {
    const prev = this._state[key];
    if (Object.is(prev, value)) return false;
    this._state[key] = value;
    const set = this._subs.get(key);
    if (set) {
      for (const fn of [...set]) fn(value, prev);
    }
    if (this._bus) this._bus.emit(`state:${key}`, { value, prev });
    return true;
  }

  patch(obj) {
    for (const [k, v] of Object.entries(obj)) {
      this.set(k, v);
    }
  }

  subscribe(key, fn, immediate = false) {
    let set = this._subs.get(key);
    if (!set) {
      set = new Set();
      this._subs.set(key, set);
    }
    set.add(fn);
    if (immediate) fn(this._state[key], undefined);
    return () => set.delete(fn);
  }
}
