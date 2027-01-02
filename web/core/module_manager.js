// Dependency-Ordered Game Subsystem Lifecycle & Module Manager

export class ModuleManager {
  constructor(context = {}) {
    this.ctx = context;
    this._modules = new Map();
    this._order = [];
    this._initialized = false;
  }

  register(name, mod, deps = []) {
    if (this._modules.has(name)) {
      throw new Error(`[ModuleManager] Duplicate module "${name}"`);
    }
    this._modules.set(name, { name, mod, deps: [...deps], state: "registered" });
    return this;
  }

  get(name) {
    return this._modules.get(name)?.mod ?? null;
  }

  listModules() {
    return [...this._modules.values()].map((m) => ({
      name: m.name,
      deps: m.deps,
      state: m.state,
    }));
  }

  _resolveOrder() {
    const visited = new Set();
    const visiting = new Set();
    const out = [];
    const visit = (name) => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`[ModuleManager] Cyclic dependency involving "${name}"`);
      const entry = this._modules.get(name);
      if (!entry) throw new Error(`[ModuleManager] Missing dependency "${name}"`);
      visiting.add(name);
      for (const dep of entry.deps) visit(dep);
      visiting.delete(name);
      visited.add(name);
      out.push(entry);
    };
    for (const name of this._modules.keys()) visit(name);
    return out;
  }

  async initAll() {
    this._order = this._resolveOrder();
    for (const entry of this._order) {
      if (typeof entry.mod.init === "function") {
        await entry.mod.init(this.ctx);
      }
      entry.state = "initialized";
    }
    this._initialized = true;
    return this._order.map((e) => e.name);
  }

  startAll() {
    for (const entry of this._order) {
      if (typeof entry.mod.start === "function") {
        entry.mod.start(this.ctx);
      }
      entry.state = "running";
    }
  }

  updateAll(dt, frameCtx) {
    for (let i = 0; i < this._order.length; i++) {
      const m = this._order[i].mod;
      if (typeof m.update === "function") m.update(dt, frameCtx);
    }
  }

  disposeAll() {
    for (let i = this._order.length - 1; i >= 0; i--) {
      const entry = this._order[i];
      if (typeof entry.mod.dispose === "function") entry.mod.dispose();
      entry.state = "disposed";
    }
  }
}
