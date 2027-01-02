// Lightweight Runtime Content & Mod Pack Loader API
// Allows dropping in JSON or JS content packs (zones, bosses, artifacts, schools,
// recipes, VRM character rigs, locales, or balance overrides) without modifying engine core!

const ALLOWED_DOMAINS = ["zones", "bosses", "artifacts", "schools", "recipes", "rigs", "story"];

export class PackLoader {
  constructor(registry, bus = null, hooks = {}) {
    this.registry = registry;
    this.bus = bus;
    this.hooks = hooks; // optional { applyLocalePack, loadVrmRig }
    this._packs = new Map();
  }

  validateManifest(manifest) {
    const errors = [];
    if (!manifest || typeof manifest !== "object") {
      return { ok: false, errors: ["Manifest must be a JSON object"] };
    }
    if (!manifest.id || typeof manifest.id !== "string" || !/^[a-z0-9._-]+$/i.test(manifest.id)) {
      errors.push("Manifest requires a valid alphanumeric 'id'");
    }
    if (!manifest.name || typeof manifest.name !== "string") {
      errors.push("Manifest requires a 'name' string");
    }
    if (!manifest.version || typeof manifest.version !== "string") {
      errors.push("Manifest requires a 'version' string");
    }
    for (const dom of ALLOWED_DOMAINS) {
      if (manifest[dom] !== undefined && !Array.isArray(manifest[dom])) {
        errors.push(`Domain '${dom}' must be an array of entries`);
      }
    }
    return { ok: errors.length === 0, errors };
  }

  async registerPack(manifest) {
    const check = this.validateManifest(manifest);
    if (!check.ok) {
      throw new Error(`[PackLoader] Invalid pack manifest: ${check.errors.join("; ")}`);
    }
    const source = `pack:${manifest.id}`;
    if (this._packs.has(manifest.id)) {
      this.unloadPack(manifest.id);
    }

    const counts = {};
    for (const dom of ALLOWED_DOMAINS) {
      const items = manifest[dom];
      if (!Array.isArray(items) || items.length === 0) continue;
      for (const item of items) {
        if (!item || item.id === undefined) continue;
        if (item.override) this.registry.override(dom, item.id, item, source);
        else this.registry.register(dom, item.id, item, source);
      }
      counts[dom] = items.length;
    }

    // Optional locale string overrides supplied by pack
    if (manifest.locales && typeof manifest.locales === "object" && typeof this.hooks.applyLocalePack === "function") {
      this.hooks.applyLocalePack(manifest.locales, manifest.id);
      counts.locales = Object.keys(manifest.locales).length;
    }

    // Optional VRM rig swaps supplied by pack
    if (Array.isArray(manifest.rigs) && typeof this.hooks.loadVrmRig === "function") {
      for (const rig of manifest.rigs) {
        if (rig.slot && rig.url && rig.autoLoad) {
          await this.hooks.loadVrmRig(rig.slot, rig.url, rig.restylePreset || null);
        }
      }
    }

    const record = {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      author: manifest.author || "Community",
      description: manifest.description || "",
      counts,
      loadedAt: Date.now(),
    };
    this._packs.set(manifest.id, record);
    this.registry.register("packs", manifest.id, record, source);
    if (this.bus) this.bus.emit("pack:loaded", record);
    return record;
  }

  async loadPackFromUrl(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`[PackLoader] HTTP ${res.status} loading ${url}`);
    const manifest = await res.json();
    return this.registerPack(manifest);
  }

  async loadPackFromJson(jsonText) {
    const manifest = JSON.parse(jsonText);
    return this.registerPack(manifest);
  }

  unloadPack(packId) {
    if (!this._packs.has(packId)) return false;
    this.registry.unregisterBySource(`pack:${packId}`);
    this._packs.delete(packId);
    if (this.bus) this.bus.emit("pack:unloaded", { id: packId });
    return true;
  }

  listPacks() {
    return [...this._packs.values()];
  }
}
