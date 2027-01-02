// AAA Settings & Keybind/Gamepad Remapping + Runtime Modules/Content-Pack UI Controller

import { t } from "../i18n.js";
import { REBINDABLE_ACTIONS, formatKeyCode } from "../core/settings_manager.js";

const SAMPLE_PACK_JSON = JSON.stringify({
  id: "community.spirit_pack",
  name: "靈界玄寶擴展包 · Spirit Relic Pack",
  version: "1.0.0",
  author: "Daoist Modder",
  artifacts: [
    { id: "art_spirit_fan", slot: 8, maxTier: 5, nameKey: "pack.sample.fan", accent: "#72f5d8" },
  ],
  zones: [
    { id: "zone_cloud_peak", zoneId: 9, nameKey: "pack.sample.zone", playableRadius: 72, isDungeon: true, accent: "#a8d8ff" },
  ],
}, null, 2);

export class SettingsUI {
  constructor({ settings, input, registry, packLoader, moduleManager, abiVersion, onClose, onApplyPerfMode }) {
    this.settings = settings;
    this.input = input;
    this.registry = registry;
    this.packLoader = packLoader;
    this.moduleManager = moduleManager;
    this.abiVersion = abiVersion;
    this.onClose = onClose;
    this.onApplyPerfMode = onApplyPerfMode;

    this.modal = document.getElementById("settings-modal");
    this.keybindGrid = document.getElementById("set-keybind-grid");
    this.gpStatus = document.getElementById("set-gp-status");
    this.modSummary = document.getElementById("aaa-mod-summary");
    this.packJson = document.getElementById("aaa-pack-json");
    this.packStatus = document.getElementById("aaa-pack-status");
    this.packList = document.getElementById("aaa-pack-list");
    this._capturingAction = null;

    this._bindEvents();
    this.syncFromSettings();
  }

  isOpen() {
    return Boolean(this.modal && !this.modal.classList.contains("hidden"));
  }

  open(tab = null) {
    if (!this.modal) return;
    this.modal.classList.remove("hidden");
    this.syncFromSettings();
    this.renderKeybinds();
    this.renderModulesAndPacks();
    if (tab) this.selectTab(tab);
  }

  close() {
    if (!this.modal) return;
    if (this.input?.isCapturing()) this.input.cancelKeyCapture();
    this._capturingAction = null;
    this.modal.classList.add("hidden");
    if (this.onClose) this.onClose();
  }

  selectTab(tabName) {
    if (!this.modal) return;
    this.modal.querySelectorAll(".aaa-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.stab === tabName);
    });
    this.modal.querySelectorAll(".aaa-tab-pane").forEach((p) => {
      p.classList.toggle("hidden", p.dataset.spane !== tabName);
    });
    if (tabName === "controls") this.renderKeybinds();
    if (tabName === "modules") this.renderModulesAndPacks();
  }

  _bindEvents() {
    if (!this.modal) return;
    this.modal.querySelectorAll(".aaa-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.selectTab(btn.dataset.stab));
    });
    const close = () => this.close();
    document.getElementById("btn-settings-close")?.addEventListener("click", close);
    document.getElementById("btn-settings-done")?.addEventListener("click", close);
    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal) close();
    });

    // Graphics controls
    const elQuality = document.getElementById("set-quality");
    const elScale = document.getElementById("set-render-scale");
    const elScaleVal = document.getElementById("set-render-scale-val");
    const elShadows = document.getElementById("set-shadows");
    const elShadowRes = document.getElementById("set-shadow-res");
    const elOutlines = document.getElementById("set-outlines");
    const elBloom = document.getElementById("set-bloom");
    const elFilm = document.getElementById("set-film");
    const elPerf = document.getElementById("set-perf-mode");

    elQuality?.addEventListener("change", () => this.settings.update("graphics", { qualityTier: Number(elQuality.value) }));
    elScale?.addEventListener("input", () => {
      const v = Number(elScale.value);
      if (elScaleVal) elScaleVal.textContent = `${Math.round(v * 100)}%`;
      this.settings.update("graphics", { renderScale: v });
    });
    elShadows?.addEventListener("change", () => this.settings.update("graphics", { shadowsEnabled: elShadows.checked }));
    elShadowRes?.addEventListener("change", () => this.settings.update("graphics", { shadowSize: Number(elShadowRes.value) }));
    elOutlines?.addEventListener("change", () => this.settings.update("graphics", { outlinesEnabled: elOutlines.checked }));
    elBloom?.addEventListener("change", () => this.settings.update("graphics", { bloomEnabled: elBloom.checked }));
    elFilm?.addEventListener("change", () => this.settings.update("graphics", { filmStock: Number(elFilm.value) }));
    elPerf?.addEventListener("change", () => {
      this.settings.update("graphics", { perfMode: elPerf.value });
      if (this.onApplyPerfMode) this.onApplyPerfMode(elPerf.value);
    });

    // Audio controls
    const bindAudioSlider = (id, valId, field) => {
      const el = document.getElementById(id);
      const valEl = document.getElementById(valId);
      el?.addEventListener("input", () => {
        const v = Number(el.value);
        if (valEl) valEl.textContent = `${Math.round(v * 100)}%`;
        this.settings.update("audio", { [field]: v });
      });
    };
    const elMute = document.getElementById("set-mute");
    const elSpatial = document.getElementById("set-spatial");
    elMute?.addEventListener("change", () => this.settings.update("audio", { muted: elMute.checked }));
    elSpatial?.addEventListener("change", () => this.settings.update("audio", { spatial3d: elSpatial.checked }));
    bindAudioSlider("set-vol-master", "set-vol-master-val", "master");
    bindAudioSlider("set-vol-bgm", "set-vol-bgm-val", "bgm");
    bindAudioSlider("set-vol-sfx", "set-vol-sfx-val", "sfx");
    bindAudioSlider("set-vol-amb", "set-vol-amb-val", "ambience");

    // Controls & Gamepad
    const elGp = document.getElementById("set-gamepad");
    const elMouse = document.getElementById("set-mouse-sens");
    const elMouseVal = document.getElementById("set-mouse-sens-val");
    const elTouch = document.getElementById("set-touch-sens");
    const elTouchVal = document.getElementById("set-touch-sens-val");
    const elInvY = document.getElementById("set-invert-y");
    elGp?.addEventListener("change", () => this.settings.update("controls", { gamepadEnabled: elGp.checked }));
    elMouse?.addEventListener("input", () => {
      const v = Number(elMouse.value);
      if (elMouseVal) elMouseVal.textContent = `${v.toFixed(2)}×`;
      this.settings.update("controls", { mouseSensitivity: v });
    });
    elTouch?.addEventListener("input", () => {
      const v = Number(elTouch.value);
      if (elTouchVal) elTouchVal.textContent = `${v.toFixed(2)}×`;
      this.settings.update("controls", { touchSensitivity: v });
    });
    elInvY?.addEventListener("change", () => this.settings.update("controls", { invertY: elInvY.checked }));
    document.getElementById("btn-reset-keybinds")?.addEventListener("click", () => {
      this.settings.resetKeybinds();
      this.renderKeybinds();
    });

    // Accessibility
    const elUiScale = document.getElementById("set-ui-scale");
    const elUiScaleVal = document.getElementById("set-ui-scale-val");
    const elDmgNums = document.getElementById("set-dmg-nums");
    const elShake = document.getElementById("set-reduced-shake");
    const elHcTele = document.getElementById("set-hc-tele");
    const elObjBeacon = document.getElementById("set-obj-beacon");
    elUiScale?.addEventListener("input", () => {
      const v = Number(elUiScale.value);
      if (elUiScaleVal) elUiScaleVal.textContent = `${Math.round(v * 100)}%`;
      this.settings.update("accessibility", { uiScale: v });
      this.settings.applyAccessibilityToDom();
    });
    elDmgNums?.addEventListener("change", () => this.settings.update("accessibility", { showDamageNumbers: elDmgNums.checked }));
    elShake?.addEventListener("change", () => {
      this.settings.update("accessibility", { reducedShake: elShake.checked });
      this.settings.applyAccessibilityToDom();
    });
    elHcTele?.addEventListener("change", () => {
      this.settings.update("accessibility", { highContrastTelegraph: elHcTele.checked });
      this.settings.applyAccessibilityToDom();
    });
    elObjBeacon?.addEventListener("change", () => {
      this.settings.update("accessibility", { showObjectiveBeacon: elObjBeacon.checked });
    });

    // Modules & Content Packs
    document.getElementById("btn-load-sample-pack")?.addEventListener("click", () => {
      if (this.packJson) this.packJson.value = SAMPLE_PACK_JSON;
    });
    document.getElementById("btn-apply-pack")?.addEventListener("click", async () => {
      if (!this.packJson || !this.packLoader) return;
      try {
        const rec = await this.packLoader.loadPackFromJson(this.packJson.value);
        if (this.packStatus) this.packStatus.textContent = t("settings.mod.loadedOk", { name: rec.name });
        this.renderModulesAndPacks();
      } catch (err) {
        if (this.packStatus) this.packStatus.textContent = `⚠ ${err.message}`;
      }
    });

    // Reset all
    document.getElementById("btn-settings-reset")?.addEventListener("click", () => {
      this.settings.resetAll();
      this.settings.applyAccessibilityToDom();
      this.syncFromSettings();
      this.renderKeybinds();
    });
  }

  syncFromSettings() {
    const g = this.settings.get("graphics");
    const a = this.settings.get("audio");
    const c = this.settings.get("controls");
    const acc = this.settings.get("accessibility");

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    setVal("set-quality", g.qualityTier);
    setVal("set-render-scale", g.renderScale);
    setTxt("set-render-scale-val", `${Math.round(g.renderScale * 100)}%`);
    setChk("set-shadows", g.shadowsEnabled);
    setVal("set-shadow-res", g.shadowSize);
    setChk("set-outlines", g.outlinesEnabled);
    setChk("set-bloom", g.bloomEnabled);
    setVal("set-film", g.filmStock);
    setVal("set-perf-mode", g.perfMode);

    setChk("set-mute", a.muted);
    setChk("set-spatial", a.spatial3d);
    setVal("set-vol-master", a.master); setTxt("set-vol-master-val", `${Math.round(a.master * 100)}%`);
    setVal("set-vol-bgm", a.bgm);       setTxt("set-vol-bgm-val", `${Math.round(a.bgm * 100)}%`);
    setVal("set-vol-sfx", a.sfx);       setTxt("set-vol-sfx-val", `${Math.round(a.sfx * 100)}%`);
    setVal("set-vol-amb", a.ambience);  setTxt("set-vol-amb-val", `${Math.round(a.ambience * 100)}%`);

    setChk("set-gamepad", c.gamepadEnabled);
    setVal("set-mouse-sens", c.mouseSensitivity); setTxt("set-mouse-sens-val", `${c.mouseSensitivity.toFixed(2)}×`);
    setVal("set-touch-sens", c.touchSensitivity); setTxt("set-touch-sens-val", `${c.touchSensitivity.toFixed(2)}×`);
    setChk("set-invert-y", c.invertY);

    setVal("set-ui-scale", acc.uiScale); setTxt("set-ui-scale-val", `${Math.round(acc.uiScale * 100)}%`);
    setChk("set-dmg-nums", acc.showDamageNumbers);
    setChk("set-reduced-shake", acc.reducedShake);
    setChk("set-hc-tele", acc.highContrastTelegraph);
    setChk("set-obj-beacon", acc.showObjectiveBeacon !== false);

    if (this.gpStatus) {
      this.gpStatus.textContent = this.input?.gamepadConnected
        ? t("settings.ctrl.gpConnected", { name: this.input.gamepadName })
        : t("settings.ctrl.gpWait");
    }
  }

  renderKeybinds() {
    if (!this.keybindGrid) return;
    const binds = this.settings.get("controls").keybinds;
    this.keybindGrid.innerHTML = "";
    for (const action of REBINDABLE_ACTIONS) {
      const row = document.createElement("div");
      row.className = "aaa-keybind-row";
      const lbl = document.createElement("span");
      lbl.textContent = t(`keybind.${action}`);
      const btn = document.createElement("button");
      btn.className = "aaa-keycap-btn" + (this._capturingAction === action ? " capturing" : "");
      btn.textContent = this._capturingAction === action ? t("settings.ctrl.pressKey") : formatKeyCode(binds[action]);
      btn.addEventListener("click", () => {
        this._capturingAction = action;
        this.renderKeybinds();
        this.input.startKeyCapture((code) => {
          this._capturingAction = null;
          if (code) this.settings.setKeybind(action, code);
          this.renderKeybinds();
        });
      });
      row.appendChild(lbl);
      row.appendChild(btn);
      this.keybindGrid.appendChild(row);
    }
  }

  renderModulesAndPacks() {
    if (this.modSummary && this.registry) {
      const snap = this.registry.snapshot();
      const modCount = this.moduleManager ? this.moduleManager.listModules().length : 0;
      const stats = [
        [`v${this.abiVersion}`, "WASM ABI"],
        [String(modCount), t("settings.mod.subsystems")],
        [String(snap.zones || 0), t("settings.mod.zones")],
        [String(snap.bosses || 0), t("settings.mod.bosses")],
        [String(snap.artifacts || 0), t("settings.mod.artifacts")],
        [String(snap.recipes || 0), t("settings.mod.recipes")],
        [String(snap.rigs || 0), t("settings.mod.rigs")],
        [String(snap.packs || 0), t("settings.mod.packs")],
      ];
      this.modSummary.innerHTML = stats
        .map(([val, lbl]) => `<div class="aaa-mod-stat"><b>${val}</b><span>${lbl}</span></div>`)
        .join("");
    }
    if (this.packList && this.packLoader) {
      const packs = this.packLoader.listPacks();
      if (packs.length === 0) {
        this.packList.innerHTML = `<div class="save-slot-empty">${t("settings.mod.noPacks")}</div>`;
      } else {
        this.packList.innerHTML = "";
        for (const p of packs) {
          const item = document.createElement("div");
          item.className = "aaa-pack-item";
          const info = document.createElement("span");
          info.textContent = `${p.name} (v${p.version}) · ${p.id}`;
          const btn = document.createElement("button");
          btn.className = "aaa-sm-btn danger";
          btn.textContent = t("settings.mod.unload");
          btn.addEventListener("click", () => {
            this.packLoader.unloadPack(p.id);
            this.renderModulesAndPacks();
          });
          item.appendChild(info);
          item.appendChild(btn);
          this.packList.appendChild(item);
        }
      }
    }
  }
}
