// AAA Settings Manager (Graphics, Audio Mixers, Rebindable Keybinds, Gamepad, Touch & Accessibility)

const SETTINGS_KEY = "fanren_settings_v2";
const LEGACY_PERF_KEY = "fanren_perf_mode_v1";
const LEGACY_QUALITY_KEY = "fanren_quality_tier_v1";
const LEGACY_FILM_KEY = "fanren_film_stock_v1";

export const DEFAULT_KEYBINDS = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  descend: "KeyX",
  dash: "ShiftLeft",
  heavy: "KeyZ",
  parry: "KeyQ",
  execute: "KeyE",
  lockToggle: "Tab",
  lockNext: "KeyT",
  skillArray: "Digit1",
  skillThunder: "Digit2",
  skillBottle: "Digit3",
  skillShield: "Digit4",
  pillHeal: "Digit5",
  pillBreak: "Digit6",
  pillFury: "Digit7",
  skillCauldron: "Digit8",
  skillMagnet: "Digit9",
  flight: "KeyF",
  wings: "KeyV",
  meditate: "KeyC",
  breakthrough: "KeyB",
  interact: "KeyG",
  map: "KeyM",
  pavilion: "KeyP",
  chronicle: "KeyN",
  perfHud: "F3",
  settings: "KeyO",
};

export const REBINDABLE_ACTIONS = [
  "forward", "back", "left", "right",
  "jump", "descend", "dash", "heavy",
  "parry", "execute", "lockToggle",
  "skillArray", "skillThunder", "skillBottle", "skillShield",
  "skillCauldron", "skillMagnet",
  "flight", "wings", "meditate", "breakthrough", "interact",
  "map", "pavilion", "chronicle", "settings",
];

export function formatKeyCode(code) {
  if (!code) return "—";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code === "Space") return "SPACE";
  if (code === "ShiftLeft" || code === "ShiftRight") return "SHIFT";
  if (code === "ControlLeft" || code === "ControlRight") return "CTRL";
  if (code === "AltLeft" || code === "AltRight") return "ALT";
  if (code === "Tab") return "TAB";
  if (code === "Escape") return "ESC";
  return code.toUpperCase();
}

export function createDefaultSettings(isMobile = false) {
  return {
    version: 2,
    graphics: {
      qualityTier: isMobile ? 1 : 2, // 0=Medium/Low, 1=High, 2=Ultra
      renderScale: 1.0,
      shadowsEnabled: true,
      shadowSize: isMobile ? 1024 : 2048,
      outlinesEnabled: true,
      bloomEnabled: true,
      filmStock: 0,
      perfMode: "compact", // compact | expanded | hidden
    },
    audio: {
      muted: false,
      master: 0.85,
      bgm: 0.65,
      sfx: 0.90,
      ambience: 0.55,
      spatial3d: true,
    },
    controls: {
      mouseSensitivity: 1.0,
      touchSensitivity: 1.0,
      invertY: false,
      gamepadEnabled: true,
      keybinds: { ...DEFAULT_KEYBINDS },
    },
    accessibility: {
      uiScale: 1.0,
      reducedShake: false,
      showDamageNumbers: true,
      highContrastTelegraph: false,
      showObjectiveBeacon: true,
    },
  };
}

export class SettingsManager {
  constructor(bus = null, isMobile = false) {
    this.bus = bus;
    this.isMobile = isMobile;
    this.data = this._load();
  }

  _load() {
    const def = createDefaultSettings(this.isMobile);
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const gfx = { ...def.graphics, ...(parsed.graphics || {}) };
        if (gfx.perfMode === "detailed") gfx.perfMode = "expanded";
        return {
          version: 2,
          graphics: gfx,
          audio: { ...def.audio, ...(parsed.audio || {}) },
          controls: {
            ...def.controls,
            ...(parsed.controls || {}),
            keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.controls?.keybinds || {}) },
          },
          accessibility: { ...def.accessibility, ...(parsed.accessibility || {}) },
        };
      }
      // Migrate legacy individual localStorage preferences cleanly
      const legacyPm = localStorage.getItem(LEGACY_PERF_KEY);
      if (legacyPm === "compact" || legacyPm === "expanded" || legacyPm === "hidden") {
        def.graphics.perfMode = legacyPm;
      } else if (legacyPm === "detailed") {
        def.graphics.perfMode = "expanded";
      }
      const legacyQ = localStorage.getItem(LEGACY_QUALITY_KEY);
      if (legacyQ !== null && Number.isFinite(Number(legacyQ))) {
        def.graphics.qualityTier = Math.max(0, Math.min(2, Number(legacyQ) | 0));
      }
      const legacyF = localStorage.getItem(LEGACY_FILM_KEY);
      if (legacyF !== null && Number.isFinite(Number(legacyF))) {
        def.graphics.filmStock = Math.max(0, Math.min(2, Number(legacyF) | 0));
      }
    } catch {}
    return def;
  }

  save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.data));
      localStorage.setItem(LEGACY_PERF_KEY, this.data.graphics.perfMode);
    } catch {}
  }

  get(section) {
    return section ? this.data[section] : this.data;
  }

  update(section, patch) {
    if (!this.data[section]) return;
    Object.assign(this.data[section], patch);
    this.save();
    if (this.bus) {
      this.bus.emit("settings:changed", { section, patch, settings: this.data });
    }
  }

  setKeybind(action, code) {
    if (!DEFAULT_KEYBINDS[action] || !code) return;
    // Prevent duplicate binding collisions by swapping if another action already uses this key
    const binds = this.data.controls.keybinds;
    const prevCode = binds[action];
    for (const [k, v] of Object.entries(binds)) {
      if (k !== action && v === code) {
        binds[k] = prevCode;
      }
    }
    binds[action] = code;
    this.save();
    if (this.bus) {
      this.bus.emit("settings:changed", { section: "controls", patch: { keybinds: binds }, settings: this.data });
    }
  }

  resetKeybinds() {
    this.data.controls.keybinds = { ...DEFAULT_KEYBINDS };
    this.save();
    if (this.bus) {
      this.bus.emit("settings:changed", { section: "controls", patch: { keybinds: this.data.controls.keybinds }, settings: this.data });
    }
  }

  resetAll() {
    this.data = createDefaultSettings(this.isMobile);
    this.save();
    if (this.bus) {
      this.bus.emit("settings:changed", { section: "all", patch: this.data, settings: this.data });
    }
  }

  applyAccessibilityToDom() {
    if (typeof document === "undefined") return;
    const a = this.data.accessibility;
    document.documentElement.style.setProperty("--ui-scale", String(a.uiScale || 1.0));
    document.body.classList.toggle("hc-telegraph", Boolean(a.highContrastTelegraph));
    document.body.classList.toggle("reduced-shake", Boolean(a.reducedShake));
  }
}
