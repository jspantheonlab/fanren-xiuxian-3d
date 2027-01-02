// AAA Multi-Slot Save Manager (3 Cultivation Slots + Auto-Save + Legacy v1 Migration + JSON Export/Import)

import { SAVE_FLOATS } from "../engine/abi_layout.js";

const SAVES_V2_KEY = "fanren_saves_v2";
const LEGACY_SAVE_KEY = "fanren_xiuxian_save_v1";
const LEGACY_STORY_KEY = "fanren_story_v2";

export const SAVE_SLOT_IDS = ["slot-1", "slot-2", "slot-3", "autosave"];

function extractSummaryFromFloats(arr) {
  if (!Array.isArray(arr) || arr.length < 16) return null;
  return {
    realm: Math.max(0, Math.min(9, Math.round(arr[1] || 0))),
    stones: Math.round(arr[5] || 0),
    herbs: Math.round(arr[6] || 0),
    bossesSlain: Math.round(arr[11] || 0),
    score: Math.round(arr[19] || 0),
    zone: 0,
    ngPlus: Math.round(arr[34] || 0),
    dungeonsCleared: Math.round(arr[12] || 0),
  };
}

function hasMeaningfulProgress(arr) {
  if (!Array.isArray(arr) || arr.length < 24) return false;
  return (arr[1] > 0) || (arr[5] > 0) || (arr[10] > 0) || (arr[12] > 0)
    || (arr[14] > 0) || (arr[15] > 0) || (arr[16] > 0) || ((arr[24] || 0) > 0) || ((arr[45] || 0) > 0);
}

export class SaveManager {
  constructor(bus = null) {
    this.bus = bus;
    this.activeSlotId = "slot-1";
    this.sessionPlaytimeSec = 0;
    this.store = this._loadAndMigrate();
  }

  _emptyStore() {
    return {
      schemaVersion: 2,
      activeSlotId: "slot-1",
      legacyMigrated: false,
      slots: {
        "slot-1": null,
        "slot-2": null,
        "slot-3": null,
        autosave: null,
      },
    };
  }

  _loadAndMigrate() {
    let store = this._emptyStore();
    try {
      const raw = localStorage.getItem(SAVES_V2_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.slots) {
          store = {
            ...store,
            ...parsed,
            slots: { ...store.slots, ...parsed.slots },
          };
        }
      }
      // Seamless automatic migration from legacy single-save localStorage into Slot 1!
      // Supports BOTH bare JSON float arrays (legacy main.js v1-v4) AND wrapped { d: [...] } objects!
      if (!store.legacyMigrated && !store.slots["slot-1"]) {
        const legRaw = localStorage.getItem(LEGACY_SAVE_KEY);
        if (legRaw) {
          const leg = JSON.parse(legRaw);
          const legArr = Array.isArray(leg) ? leg : (leg && Array.isArray(leg.d) ? leg.d : null);
          if (legArr && legArr.length >= 24 && hasMeaningfulProgress(legArr)) {
            const clean = legArr.map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
            let storyChronicle = null;
            try {
              const sRaw = localStorage.getItem(LEGACY_STORY_KEY);
              if (sRaw) storyChronicle = JSON.parse(sRaw);
            } catch {}
            store.slots["slot-1"] = {
              slotId: "slot-1",
              name: "Slot 1",
              saveVersion: 2,
              updatedAt: (!Array.isArray(leg) && leg?.t) ? leg.t : Date.now(),
              playtimeSec: 0,
              summary: {
                ...(extractSummaryFromFloats(clean) || {}),
                realm: (!Array.isArray(leg) && leg?.realm !== undefined) ? leg.realm : Math.round(clean[1] || 0),
                stones: (!Array.isArray(leg) && leg?.stones !== undefined) ? leg.stones : Math.round(clean[5] || 0),
              },
              data: clean,
              storyChronicle,
              migratedFromV1: true,
            };
            store.legacyMigrated = true;
            this._persist(store);
          }
        }
      }
    } catch {}
    this.activeSlotId = store.activeSlotId || "slot-1";
    return store;
  }

  _persist(target = this.store) {
    try {
      localStorage.setItem(SAVES_V2_KEY, JSON.stringify(target));
    } catch {}
  }

  setActiveSlot(slotId) {
    if (!SAVE_SLOT_IDS.includes(slotId)) return;
    this.activeSlotId = slotId;
    this.store.activeSlotId = slotId;
    const slot = this.store.slots[slotId];
    this.sessionPlaytimeSec = slot?.playtimeSec || 0;
    this._persist();
  }

  tickPlaytime(dt) {
    this.sessionPlaytimeSec += dt;
  }

  listSlots() {
    return SAVE_SLOT_IDS.map((id) => ({
      slotId: id,
      isAuto: id === "autosave",
      active: id === this.activeSlotId,
      record: this.store.slots[id] || null,
    }));
  }

  getSlot(slotId = this.activeSlotId) {
    return this.store.slots[slotId] || null;
  }

  getLatestSlot() {
    let best = null;
    for (const id of SAVE_SLOT_IDS) {
      const rec = this.store.slots[id];
      if (rec && (!best || (rec.updatedAt || 0) > (best.updatedAt || 0))) {
        best = rec;
      }
    }
    return best;
  }

  saveToSlot(slotId, bridge, storyChronicle = null, customName = null) {
    if (!SAVE_SLOT_IDS.includes(slotId)) return null;
    const floats = bridge.exportSaveArray();
    if (!floats || floats.length < 24) return null;
    const hud = bridge.hud;
    const summary = {
      realm: Math.max(0, Math.min(9, Math.round(hud[7] || floats[1] || 0))),
      zone: Math.round(hud[150] || 0),
      stones: Math.round(hud[9] || 0),
      herbs: Math.round(hud[21] || 0),
      bossesSlain: Math.round(hud[23] || 0),
      score: Math.round(hud[20] || 0),
      ngPlus: Math.round(hud[214] || 0),
      dungeonsCleared: Math.round(hud[153] || 0),
    };
    const prev = this.store.slots[slotId];
    const record = {
      slotId,
      name: customName || prev?.name || slotId,
      saveVersion: 2,
      updatedAt: Date.now(),
      playtimeSec: Math.round(this.sessionPlaytimeSec),
      summary,
      data: floats,
      storyChronicle: storyChronicle ? JSON.parse(JSON.stringify(storyChronicle)) : (prev?.storyChronicle || null),
    };
    this.store.slots[slotId] = record;
    if (slotId !== "autosave") {
      this.activeSlotId = slotId;
      this.store.activeSlotId = slotId;
    }
    this._persist();
    // Mirror to legacy v1 key as a standard float array so older bookmarks remain compatible
    try {
      localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify(floats));
    } catch {}
    if (this.bus) this.bus.emit("save:written", { slotId, record });
    return record;
  }

  loadFromSlot(slotId, bridge, storyController = null) {
    const rec = this.store.slots[slotId];
    if (!rec || !Array.isArray(rec.data) || rec.data.length < 24) return false;
    const ok = bridge.importSaveArray(rec.data);
    if (!ok) return false;
    this.activeSlotId = slotId === "autosave" ? this.activeSlotId : slotId;
    this.store.activeSlotId = this.activeSlotId;
    this.sessionPlaytimeSec = rec.playtimeSec || 0;
    if (storyController && rec.storyChronicle && typeof storyController.restoreChronicle === "function") {
      storyController.restoreChronicle(rec.storyChronicle);
    }
    this._persist();
    if (this.bus) this.bus.emit("save:loaded", { slotId, record: rec });
    return true;
  }

  deleteSlot(slotId) {
    if (!SAVE_SLOT_IDS.includes(slotId)) return false;
    this.store.slots[slotId] = null;
    this._persist();
    if (this.bus) this.bus.emit("save:deleted", { slotId });
    return true;
  }

  exportSlotJson(slotId = this.activeSlotId) {
    const rec = this.store.slots[slotId];
    if (!rec) return null;
    return JSON.stringify({
      game: "fanren-xiuxian-3d",
      exportVersion: 2,
      exportedAt: new Date().toISOString(),
      slot: rec,
    }, null, 2);
  }

  importSlotJson(jsonText, targetSlotId = this.activeSlotId) {
    if (!SAVE_SLOT_IDS.includes(targetSlotId)) throw new Error("Invalid save slot");
    const parsed = JSON.parse(jsonText);
    const rawSlot = parsed?.slot || parsed;
    const data = Array.isArray(rawSlot)
      ? rawSlot
      : (Array.isArray(rawSlot?.data) ? rawSlot.data : (Array.isArray(rawSlot?.d) ? rawSlot.d : null));
    if (!data || data.length < 24 || data.length > SAVE_FLOATS + 16) {
      throw new Error("Invalid save payload float array");
    }
    const cleanData = data.map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
    const record = {
      slotId: targetSlotId,
      name: rawSlot?.name || targetSlotId,
      saveVersion: 2,
      updatedAt: Date.now(),
      playtimeSec: Number(rawSlot?.playtimeSec || 0) || 0,
      summary: rawSlot?.summary || extractSummaryFromFloats(cleanData) || { realm: 0, zone: 0, stones: 0 },
      data: cleanData,
      storyChronicle: rawSlot?.storyChronicle || null,
    };
    this.store.slots[targetSlotId] = record;
    this._persist();
    if (this.bus) this.bus.emit("save:imported", { slotId: targetSlotId, record });
    return record;
  }
}
