// Central Declarative Content Registry (Zones, Bosses, Artifacts, Schools, Recipes, Rigs, Story, Packs)

const DEFAULT_DOMAINS = ["zones", "bosses", "artifacts", "schools", "recipes", "rigs", "story", "packs"];

export class GameRegistry {
  constructor(bus = null) {
    this._bus = bus;
    this._domains = new Map();
    for (const d of DEFAULT_DOMAINS) this._domains.set(d, new Map());
  }

  ensureDomain(domain) {
    if (!this._domains.has(domain)) this._domains.set(domain, new Map());
    return this._domains.get(domain);
  }

  register(domain, id, definition, source = "core") {
    const map = this.ensureDomain(domain);
    const entry = { ...definition, id, _source: source };
    map.set(id, entry);
    if (this._bus) this._bus.emit("registry:updated", { domain, id, entry, source });
    return entry;
  }

  registerMany(domain, list, source = "core") {
    for (const item of list) {
      this.register(domain, item.id, item, source);
    }
  }

  override(domain, id, patch, source = "pack") {
    const map = this.ensureDomain(domain);
    const prev = map.get(id);
    if (!prev) return this.register(domain, id, patch, source);
    const merged = { ...prev, ...patch, id, _source: source };
    map.set(id, merged);
    if (this._bus) this._bus.emit("registry:updated", { domain, id, entry: merged, source });
    return merged;
  }

  unregisterBySource(source) {
    let removed = 0;
    for (const [domain, map] of this._domains.entries()) {
      for (const [id, entry] of [...map.entries()]) {
        if (entry._source === source) {
          map.delete(id);
          removed++;
        }
      }
      if (removed > 0 && this._bus) {
        this._bus.emit("registry:updated", { domain, source, removed });
      }
    }
    return removed;
  }

  get(domain, id) {
    return this._domains.get(domain)?.get(id) ?? null;
  }

  list(domain) {
    const map = this._domains.get(domain);
    return map ? [...map.values()] : [];
  }

  find(domain, predicate) {
    for (const v of this.list(domain)) {
      if (predicate(v)) return v;
    }
    return null;
  }

  snapshot() {
    const out = {};
    for (const [d, map] of this._domains.entries()) {
      out[d] = map.size;
    }
    return out;
  }
}
