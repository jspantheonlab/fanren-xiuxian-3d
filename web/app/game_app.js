// AAA Full Modular Game Application Orchestrator
// Coordinates Core Kernel, Blood WASM ABI v2 Bridge, Instanced WebGL2 RenderGraph,
// Spatial 3D Audio + Adaptive Music Director, Story Engine, Multi-Slot Saves,
// Rebindable Input + Gamepad, Boss Telegraph Director, Settings, Pavilion & P2P Lobby!

import {
  t,
  initLocale,
  setLocale,
  getLocale,
  bindLocaleButtons,
  onLocaleChange,
  applyLocalePack,
  SUPPORTED_LOCALES,
} from "../i18n.js";
import { EventBus } from "../core/event_bus.js";
import { StateStore } from "../core/state_store.js";
import { ModuleManager } from "../core/module_manager.js";
import { GameRegistry } from "../core/game_registry.js";
import { PackLoader } from "../core/pack_loader.js";
import { SettingsManager } from "../core/settings_manager.js";
import { SaveManager } from "../core/save_manager.js";
import { InputManager } from "../core/input_manager.js";
import { registerBuiltInContent } from "../content/index.js";
import { WasmEngineBridge } from "../engine/wasm_bridge.js";
import { GameLoop } from "../engine/game_loop.js";
import { IN, HUD, INTERACT } from "../engine/abi_layout.js";
import { XianxiaRenderer } from "../render/render_graph.js";
import { SpatialAudioEngine } from "../audio/spatial_audio.js";
import { AdaptiveMusicDirector } from "../audio/adaptive_music.js";
import { StoryController } from "../story_ui.js";
import { STORY_VOLUMES } from "../story_data.js";
import { mountAaaTemplates } from "../ui/dom_templates.js";
import { refreshLocaleTables } from "../ui/locale_helpers.js";
import { PerfHudController } from "../ui/perf_hud.js";
import { CombatOverlayRenderer } from "../ui/combat_canvas.js";
import { MinimapController } from "../ui/minimap_controller.js";
import { MobileControlsController } from "../ui/mobile_controls.js";
import { BossDirectorUI } from "../ui/boss_director_ui.js";
import { SettingsUI } from "../ui/settings_ui.js";
import { SaveSlotsUI } from "../ui/save_slots_ui.js";
import { PavilionController } from "../ui/pavilion_ui.js";
import { LobbyController } from "../ui/lobby_ui.js";
import { HudController } from "../ui/hud_controller.js";
import { PhotoModeController } from "../ui/photo_mode.js";

const CINEMAS = {
  opening: {
    src: "./assets/cinema/title_opening.webm",
    get tag() { return t("cinema.opening.tag"); },
    get title() { return t("cinema.opening.title"); },
    get sub() { return t("cinema.opening.sub"); },
    muted: true,
    ink: [0.06, 0.32, 0.28],
  },
  breakthrough: {
    src: "./assets/cinema/breakthrough_ascension.webm",
    get tag() { return t("cinema.breakthrough.tag"); },
    get title() { return t("cinema.breakthrough.title"); },
    get sub() { return t("cinema.breakthrough.sub"); },
    muted: false,
    ink: [0.46, 0.34, 0.08],
  },
  sovereign: {
    src: "./assets/cinema/sovereign_climax.webm",
    get tag() { return t("cinema.sovereign.tag"); },
    get title() { return t("cinema.sovereign.title"); },
    get sub() { return t("cinema.sovereign.sub"); },
    muted: false,
    ink: [0.42, 0.06, 0.12],
  },
};

function isTypingField(target) {
  if (!target || !target.tagName) return false;
  const tag = target.tagName.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export class GameApp {
  constructor() {
    this.bus = new EventBus();
    this.state = new StateStore({ playing: false, zone: 0, realm: 0 });
    this.registry = new GameRegistry(this.bus);
    this.modules = new ModuleManager({ app: this, bus: this.bus, registry: this.registry });

    this.isTouchEnv = Boolean(
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 1024)
    );
    if (this.isTouchEnv) document.body.classList.add("touch-mode");

    this.settings = new SettingsManager(this.bus, this.isTouchEnv);
    this.saves = new SaveManager(this.bus);
    this.input = new InputManager(this.settings, this.bus);
    this.bridge = new WasmEngineBridge();

    this.canvas = null;
    this.renderer = null;
    this.audio = null;
    this.musicDirector = null;
    this.story = null;
    this.lobby = null;
    this.pavilion = null;
    this.hud = null;
    this.bossDirector = null;
    this.combatOverlay = null;
    this.minimap = null;
    this.mobile = null;
    this.perfHud = null;
    this.settingsUi = null;
    this.saveSlotsUi = null;
    this.packLoader = null;
    this.loop = null;

    this.vrmBoot = null;
    this.studioBoot = null;
    this.activeStoryObj = null;
    this.latestHudBuf = null;
    this.pendingSlotIdToResume = null;
    this._lastAutoSaveAt = performance.now();
    this._lastSavedHash = "";
    this._prevInkZone = undefined;
    this._prevInkRealm = undefined;
    this._prevInkBossP2 = false;
    this._prevHeroYaw = Math.PI;
    this._smoothYawVel = 0;

    // Mouse / Charge state
    this._dragging = false;
    this._dragMoved = 0;
    this._dragButton = 0;
    this._lastMx = 0;
    this._lastMy = 0;
    this._lmbDownAt = 0;
    this._lmbChargeFrac = 0;
    this._lmbHeavyFired = false;

    // Cinema state
    this._activeCinemaId = null;
    this._playedBreakthroughCutscenes = new Set();
    this._playedSovereignCutscene = false;
  }

  async boot() {
    // 1. Mount AAA dynamic templates (Settings, Multi-Slot Saves, Boss Telegraph HUD) BEFORE i18n apply
    mountAaaTemplates();
    await initLocale();
    refreshLocaleTables();
    bindLocaleButtons();
    this.settings.applyAccessibilityToDom();

    // 2. Register built-in declarative content packs & story volumes into central GameRegistry
    registerBuiltInContent(this.registry);
    if (Array.isArray(STORY_VOLUMES)) {
      this.registry.registerMany(
        "story",
        STORY_VOLUMES.map((v, i) => ({ id: `vol_${v.vol || i + 1}`, volume: v.vol || i + 1, ...v })),
        "core",
      );
    }

    // 3. Boot WebGL2 Instanced RenderGraph & async VRM/Studio assets
    this.canvas = document.getElementById("gl-canvas");
    this.renderer = new XianxiaRenderer(this.canvas);
    this.vrmBoot = this.renderer.initDefaultVrms("./assets/models");

    // 4. Load Blood WASM with strict ABI v2 handshake & build procedural meshes
    await this.bridge.load();
    this.bridge.init((Date.now() & 0xffffffff) >>> 0, false);
    this.bridge.buildAllMeshes((mid, vSlice, iSlice) => this.renderer.uploadMesh(mid, vSlice, iSlice));
    this.studioBoot = this.renderer.initStudioAssets("./assets");

    // 5. Runtime Content / Mod Pack Loader API
    this.packLoader = new PackLoader(this.registry, this.bus, {
      applyLocalePack: (localeMap, packId) => applyLocalePack(localeMap, packId),
      loadVrmRig: (slot, url, preset) => this.renderer.vrm.loadSlotFromUrl(slot, url, preset),
    });

    // 6. Spatial 3D Audio Engine & Adaptive Music Director
    this.audio = new SpatialAudioEngine(this.bridge.wasm, this.bridge.module, this.settings);
    this.musicDirector = new AdaptiveMusicDirector(this.audio, this.bus);

    // 7. Apply saved Graphics settings immediately to RenderGraph
    this.renderer.applyGraphicsSettings(this.settings.get("graphics"));

    // 8. Instantiate modular UI & gameplay controllers
    const closeAllModals = () => this.closeAllModals();
    const exitPointerLock = () => this.exitFpsPointerLock();
    const requestPointerLock = () => this.requestFpsPointerLock();
    const isDesktopMode = () => this.isDesktopMode();
    const syncFpsUi = () => this.syncFpsUi();

    this.hud = new HudController(this.settings);
    this.perfHud = new PerfHudController(this.renderer, this.settings);
    this.combatOverlay = new CombatOverlayRenderer(document.getElementById("combat-overlay"), this.settings);
    this.bossDirector = new BossDirectorUI(this.settings, this.registry, this.bus);

    this.lobby = new LobbyController({
      bridge: this.bridge,
      audio: this.audio,
      input: this.input,
      closeAllModals,
      exitPointerLock,
      requestPointerLock,
      isDesktopMode,
      syncFpsUi,
    });

    this.pavilion = new PavilionController({
      bridge: this.bridge,
      renderer: this.renderer,
      audio: this.audio,
      settings: this.settings,
      saveManager: this.saves,
      getStory: () => this.story,
      closeAllModals,
      exitPointerLock,
      requestPointerLock,
      isDesktopMode,
      syncFpsUi,
      onSaveNow: (force) => this.saveProgressNow(force),
      onClearSave: () => this.clearActiveSave(),
      onPlayCutscene: (id) => this.playCutscene(id),
    });
    this.pavilion.applyQualityTier(this.settings.get("graphics").qualityTier, false);
    this.pavilion.applyFilmStock(this.settings.get("graphics").filmStock, false);

    this.story = new StoryController({
      audio: this.audio,
      grantReward: (r) => {
        if (!r) return;
        this.bridge.grantStoryReward(r.stones, r.herbs, r.xp, r.pHeal, r.pBreak, r.pFury, r.flags);
      },
      setStoryPerks: (mask) => this.bridge.setStoryPerks(mask),
      spawnRival: (rivalId) => this.bridge.spawnRival(rivalId),
      fastTravel: (zone, x, z) => {
        this.bridge.fastTravel(zone, x, z);
        this.renderer.resetFxTrails();
        this.renderer.triggerInkPulse(0.10, 0.34, 0.38, 0.85);
      },
      saveNow: (force) => this.saveProgressNow(force),
      exitPointerLock,
      syncFpsUi,
      closeOtherModals: () => this.closeNonStoryModals(),
      openPavilion: () => this.pavilion.openPavilion(null, t("pav.elderGreet")),
      claimNangong: () => this.bridge.claimNangong(),
      triggerInkPulse: (r, g, b, s) => this.renderer.triggerInkPulse(r, g, b, s),
    });

    this.minimap = new MinimapController({
      p2p: this.lobby.p2p,
      getStoryObjective: () => this.activeStoryObj,
      getStoryState: () => this.story?.chronicle || null,
      onToggleModal: () => this.toggleMapModal(),
      onFastTravel: (zone, x, z) => {
        this.audio.init();
        if (this.bridge.fastTravel(zone, x, z)) {
          this.renderer.resetFxTrails();
          this.renderer.triggerInkPulse(zone === 5 ? 0.24 : 0.08, zone === 5 ? 0.16 : 0.34, zone === 5 ? 0.44 : 0.32, 0.88);
          this.closeAllModals();
          this.saveProgressNow(true);
          if (this.isDesktopMode()) this.requestFpsPointerLock();
          this.syncFpsUi();
        }
      },
    });

    this.mobile = new MobileControlsController({
      canvas: this.canvas,
      input: this.input,
      settings: this.settings,
      audio: this.audio,
      onTouchActivate: () => {
        this.exitFpsPointerLock();
        this.syncFpsUi();
      },
    });

    this.settingsUi = new SettingsUI({
      settings: this.settings,
      input: this.input,
      registry: this.registry,
      packLoader: this.packLoader,
      moduleManager: this.modules,
      abiVersion: this.bridge.abiVersion,
      onClose: () => this.syncFpsUi(),
      onApplyPerfMode: (m) => this.perfHud.setMode(m, false),
    });

    this.saveSlotsUi = new SaveSlotsUI({
      saveManager: this.saves,
      bridge: this.bridge,
      getStory: () => this.story,
      onSlotLoaded: () => {
        this.pendingSlotIdToResume = null;
        this._pauseTitleBackdrop();
        this.input.pulseBit(IN.START_GAME);
        document.getElementById("title-overlay")?.classList.remove("visible");
        this.renderer.resetFxTrails();
        this._refreshTitleSaveBanner();
        if (this.isDesktopMode()) this.requestFpsPointerLock();
        this.syncFpsUi();
      },
      onClose: () => {
        this._refreshTitleSaveBanner();
        this.syncFpsUi();
      },
    });

    this.photoMode = new PhotoModeController({
      canvas: this.canvas,
      renderer: this.renderer,
      bridge: this.bridge,
      onSetFilmStock: (s) => this.pavilion.applyFilmStock(s, true),
      onSetSkyPreset: (p) => { this.bridge.setSkyPreset(p); this.saveProgressNow(true); },
      onExitPointerLock: () => this.exitFpsPointerLock(),
      onSyncFpsUi: () => this.syncFpsUi(),
      onRenderFrame: () => this._renderPhotoSnapshotFrame(),
    });

    // 9. Register every subsystem into ModuleManager in clean dependency order
    this.modules
      .register("registry", this.registry, [])
      .register("settings", this.settings, [])
      .register("saves", this.saves, [])
      .register("input", this.input, ["settings"])
      .register("wasm", this.bridge, [])
      .register("renderer", this.renderer, ["settings"])
      .register("audio", this.audio, ["wasm", "settings"])
      .register("musicDirector", this.musicDirector, ["audio"])
      .register("story", this.story, ["wasm", "audio"])
      .register("lobby", this.lobby, ["wasm", "audio", "input"])
      .register("pavilion", this.pavilion, ["wasm", "renderer", "settings", "saves"])
      .register("hud", this.hud, ["settings"])
      .register("bossDirector", this.bossDirector, ["settings", "registry"])
      .register("combatOverlay", this.combatOverlay, ["settings"])
      .register("minimap", this.minimap, ["lobby"])
      .register("mobile", this.mobile, ["input", "settings"])
      .register("perfHud", this.perfHud, ["renderer", "settings"])
      .register("settingsUi", this.settingsUi, ["settings", "input", "registry"])
      .register("saveSlotsUi", this.saveSlotsUi, ["saves", "wasm"]);
    await this.modules.initAll();
    this.modules.startAll();

    // 10. Wire reactive settings, global UI events, orientation guard, cinema & debug/mod APIs
    this._wireReactiveSettings();
    this._wireOrientationAndFullscreen();
    this._wireCinema();
    this._wireGlobalButtonsAndInputs();
    this._wireLocaleRefresh();
    this._refreshTitleSaveBanner();
    this._exposeGlobalApis();

    // 11. Launch deterministic frame loop!
    this.loop = new GameLoop((timing) => this._tick(timing));
    this.loop.start();
    return this;
  }

  _wireReactiveSettings() {
    this.bus.on("settings:changed", ({ section, settings }) => {
      if (section === "graphics" || section === "all") {
        this.renderer.applyGraphicsSettings(settings.graphics);
        this.pavilion.applyQualityTier(settings.graphics.qualityTier, false);
        this.pavilion.applyFilmStock(settings.graphics.filmStock, false);
        this.perfHud.setMode(settings.graphics.perfMode, false);
      }
      if (section === "audio" || section === "all") {
        this.audio.applySettings(settings.audio);
        this._syncAudioUi();
      }
      if (section === "controls" || section === "all") {
        this.hud.syncKeycapLabels();
      }
      if (section === "accessibility" || section === "all") {
        this.settings.applyAccessibilityToDom();
      }
    });
    this.bus.on("ui:toggleSettings", () => this.toggleSettingsModal());
  }

  // ---- Orientation Guard, Desktop Fullscreen & FPS Pointer Lock ----
  isPortraitBlocked() {
    return window.innerHeight > window.innerWidth && window.innerWidth <= 900;
  }

  isDesktopMode() {
    return (
      !document.body.classList.contains("touch-mode") &&
      !(window.matchMedia && window.matchMedia("(pointer: coarse)").matches) &&
      window.innerWidth > 960
    );
  }

  isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  anyOverlayOrModalOpen() {
    const isVis = (id) => Boolean(document.getElementById(id)?.classList.contains("visible"));
    const isOpen = (id) => {
      const n = document.getElementById(id);
      return Boolean(n && !n.classList.contains("hidden"));
    };
    return (
      isVis("title-overlay") ||
      isVis("end-overlay") ||
      isOpen("cinema-overlay") ||
      isOpen("help-modal") ||
      isOpen("vrm-modal") ||
      isOpen("dungeon-modal") ||
      isOpen("pavilion-modal") ||
      isOpen("nangong-modal") ||
      isOpen("map-modal") ||
      isOpen("p2p-modal") ||
      isOpen("pvp-result") ||
      this.settingsUi?.isOpen() ||
      this.saveSlotsUi?.isOpen() ||
      Boolean(this.photoMode?.active) ||
      Boolean(this.story && this.story.isBlockingOpen())
    );
  }

  closeSysDrawer() {
    document.getElementById("sys-drawer")?.classList.add("hidden");
    document.getElementById("btn-sys-drawer")?.setAttribute("aria-expanded", "false");
  }

  closeNonStoryModals() {
    for (const id of ["vrm-modal", "help-modal", "dungeon-modal", "pavilion-modal", "nangong-modal", "map-modal", "p2p-modal"]) {
      document.getElementById(id)?.classList.add("hidden");
    }
    this.settingsUi?.close();
    this.saveSlotsUi?.close();
    this.closeSysDrawer();
  }

  closeAllModals() {
    this.closeNonStoryModals();
    if (this.story) {
      this.story.closeChronicle();
      this.story.closeAllStoryOverlays();
    }
  }

  syncFullscreenUi() {
    const fs = this.isFullscreen();
    const btn = document.getElementById("btn-fullscreen");
    const lbl = document.getElementById("btn-fullscreen-lbl");
    if (btn) btn.classList.toggle("active", fs);
    if (lbl) lbl.textContent = fs ? t("sys.fsExit") : t("sys.fsEnter");
  }

  syncFpsUi() {
    const desktop = this.isDesktopMode();
    const blocked = this.anyOverlayOrModalOpen();
    document.body.classList.toggle("modal-open", blocked);
    const locked = document.pointerLockElement === this.canvas && desktop && !blocked;
    document.body.classList.toggle("fps-locked", locked);
    if (!locked) this.input.mouseAttackHeld = false;
    document.getElementById("fps-crosshair")?.classList.toggle("hidden", !locked);
    document.getElementById("fps-lock-hint")?.classList.toggle("hidden", !desktop || blocked || locked);
  }

  requestFpsPointerLock() {
    if (!this.isDesktopMode() || this.anyOverlayOrModalOpen() || document.pointerLockElement === this.canvas) return;
    if (typeof this.canvas?.requestPointerLock !== "function") return;
    try {
      const res = this.canvas.requestPointerLock();
      if (res && typeof res.catch === "function") res.catch(() => {});
    } catch {}
  }

  exitFpsPointerLock() {
    this.input.mouseAttackHeld = false;
    if (document.pointerLockElement && typeof document.exitPointerLock === "function") {
      try { document.exitPointerLock(); } catch {}
    }
  }

  requestDesktopFullscreen(andLockPointer = false) {
    if (!this.isDesktopMode()) return;
    if (this.isFullscreen()) {
      if (andLockPointer) this.requestFpsPointerLock();
      return;
    }
    const root = document.documentElement;
    const fn = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!fn) {
      if (andLockPointer) this.requestFpsPointerLock();
      return;
    }
    try {
      const p = fn.call(root, { navigationUI: "hide" });
      if (p && typeof p.then === "function") {
        p.then(() => { if (andLockPointer) this.requestFpsPointerLock(); })
          .catch(() => { if (andLockPointer) this.requestFpsPointerLock(); });
      } else if (andLockPointer) {
        this.requestFpsPointerLock();
      }
    } catch {
      if (andLockPointer) this.requestFpsPointerLock();
    }
  }

  toggleFullscreen() {
    if (this.isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) { try { exit.call(document)?.catch?.(() => {}); } catch {} }
    } else {
      const root = document.documentElement;
      const fn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (fn) { try { fn.call(root, { navigationUI: "hide" })?.catch?.(() => {}); } catch {} }
    }
  }

  async tryLockLandscape() {
    try {
      const root = document.documentElement;
      const reqFs = root.requestFullscreen || root.webkitRequestFullscreen;
      if (reqFs && !document.fullscreenElement && !document.webkitFullscreenElement) {
        await reqFs.call(root, { navigationUI: "hide" });
      }
    } catch {}
    try {
      if (screen.orientation && typeof screen.orientation.lock === "function") {
        await screen.orientation.lock("landscape");
      }
    } catch {}
    this._syncPortraitGuard();
  }

  _syncPortraitGuard() {
    const blocked = this.isPortraitBlocked();
    document.body.classList.toggle("portrait-blocked", blocked);
    if (blocked && document.pointerLockElement) {
      try { document.exitPointerLock(); } catch {}
    }
    return blocked;
  }

  _wireOrientationAndFullscreen() {
    window.addEventListener("resize", () => { this._syncPortraitGuard(); this.syncFpsUi(); });
    window.addEventListener("orientationchange", () => setTimeout(() => this._syncPortraitGuard(), 120));
    this._syncPortraitGuard();
    document.getElementById("btn-lock-landscape")?.addEventListener("click", () => this.tryLockLandscape());
    document.addEventListener("fullscreenchange", () => this.syncFullscreenUi());
    document.addEventListener("webkitfullscreenchange", () => this.syncFullscreenUi());
    document.addEventListener("pointerlockchange", () => {
      if (document.pointerLockElement === this.canvas) this._dragging = false;
      this.syncFpsUi();
    });
    document.addEventListener("pointerlockerror", () => this.syncFpsUi());
    document.getElementById("btn-fullscreen")?.addEventListener("click", () => {
      this.audio.init();
      this.toggleFullscreen();
    });
    this.syncFullscreenUi();
  }

  // ---- Save Helpers ----
  _refreshTitleSaveBanner() {
    const latest = this.saves.getLatestSlot();
    this.pendingSlotIdToResume = latest ? latest.slotId : null;
    this.hud.refreshTitleSaveBanner(latest);
  }

  applyPendingSaveIfAny() {
    if (!this.pendingSlotIdToResume) return false;
    const ok = this.saves.loadFromSlot(this.pendingSlotIdToResume, this.bridge, this.story);
    this.pendingSlotIdToResume = null;
    return ok;
  }

  saveProgressNow(force = false) {
    const floats = this.bridge.exportSaveArray();
    if (!floats) return false;
    const hash = floats.join(",");
    if (!force && hash === this._lastSavedHash) return false;
    this._lastSavedHash = hash;
    this._lastAutoSaveAt = performance.now();
    const targetSlot = force ? this.saves.activeSlotId : "autosave";
    const rec = this.saves.saveToSlot(targetSlot, this.bridge, this.story?.chronicle || null);
    if (force && targetSlot !== "autosave") {
      this.saves.saveToSlot("autosave", this.bridge, this.story?.chronicle || null);
    }
    return Boolean(rec);
  }

  clearActiveSave() {
    this.saves.deleteSlot(this.saves.activeSlotId);
    this.saves.deleteSlot("autosave");
    this.pendingSlotIdToResume = null;
    this._lastSavedHash = "";
    try { localStorage.removeItem("fanren_xiuxian_save_v1"); } catch {}
    this._refreshTitleSaveBanner();
  }

  // ---- Cutscene Player ----
  _wireCinema() {
    const titleBg = document.getElementById("title-cinema-bg");
    if (titleBg) {
      const markReady = () => titleBg.classList.add("ready");
      titleBg.addEventListener("loadeddata", markReady);
      titleBg.addEventListener("canplay", markReady);
      setTimeout(() => {
        if (!document.getElementById("title-overlay")?.classList.contains("visible")) return;
        titleBg.src = "./assets/cinema/title_opening.webm";
        titleBg.play()?.catch?.(() => {});
      }, 180);
    }
    const video = document.getElementById("cinema-video");
    const prog = document.getElementById("cinema-progress-fill");
    if (video) {
      video.addEventListener("timeupdate", () => {
        if (!prog || !video.duration || !isFinite(video.duration)) return;
        const pct = Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100));
        prog.style.width = `${pct.toFixed(1)}%`;
      });
      video.addEventListener("ended", () => this.closeCutscene());
      video.addEventListener("error", () => { if (this._activeCinemaId) this.closeCutscene(); });
      video.addEventListener("click", () => this.closeCutscene());
    }
    document.getElementById("btn-cinema-skip")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.closeCutscene();
    });
  }

  _pauseTitleBackdrop() {
    const titleBg = document.getElementById("title-cinema-bg");
    if (titleBg && !titleBg.paused) {
      try { titleBg.pause(); } catch {}
    }
  }

  playCutscene(id) {
    const cfg = CINEMAS[id];
    const overlay = document.getElementById("cinema-overlay");
    const video = document.getElementById("cinema-video");
    if (!cfg || !overlay || !video) return false;
    this.closeAllModals();
    this.exitFpsPointerLock();
    this._activeCinemaId = id;
    const setTxt = (elId, txt) => { const n = document.getElementById(elId); if (n) n.textContent = txt; };
    setTxt("cinema-tag", cfg.tag);
    setTxt("cinema-title", cfg.title);
    setTxt("cinema-sub", cfg.sub);
    const prog = document.getElementById("cinema-progress-fill");
    if (prog) prog.style.width = "0%";
    video.muted = Boolean(cfg.muted || this.audio.muted);
    video.loop = false;
    video.src = cfg.src;
    video.currentTime = 0;
    overlay.classList.remove("hidden");
    if (!cfg.muted) this.audio.setDuck(true);
    this.syncFpsUi();
    video.play()?.catch?.(() => {
      video.muted = true;
      video.play()?.catch?.(() => {});
    });
    return true;
  }

  closeCutscene() {
    const overlay = document.getElementById("cinema-overlay");
    const video = document.getElementById("cinema-video");
    if (!overlay || overlay.classList.contains("hidden")) return;
    const prev = CINEMAS[this._activeCinemaId];
    this._activeCinemaId = null;
    if (video) {
      try { video.pause(); } catch {}
      video.removeAttribute("src");
      try { video.load(); } catch {}
    }
    const prog = document.getElementById("cinema-progress-fill");
    if (prog) prog.style.width = "0%";
    overlay.classList.add("hidden");
    this.audio.setDuck(false);
    if (prev?.ink) this.renderer.triggerInkPulse(prev.ink[0], prev.ink[1], prev.ink[2], 0.85);
    this.syncFpsUi();
  }

  // ---- Modals & Global Controls ----
  toggleMapModal() {
    const mm = document.getElementById("map-modal");
    if (!mm) return;
    this.audio.init();
    const willOpen = mm.classList.contains("hidden");
    this.closeAllModals();
    if (willOpen) {
      mm.classList.remove("hidden");
      const liveZ = this.latestHudBuf ? Math.round(this.latestHudBuf[150] || 0) : 0;
      this.minimap?.onOpenFullMap(liveZ);
      this.exitFpsPointerLock();
    } else if (this.isDesktopMode()) {
      this.requestFpsPointerLock();
    }
    this.syncFpsUi();
  }

  toggleSettingsModal(tab = null) {
    this.audio.init();
    if (this.settingsUi.isOpen()) {
      this.settingsUi.close();
      if (this.isDesktopMode() && !document.getElementById("title-overlay")?.classList.contains("visible")) {
        this.requestFpsPointerLock();
      }
      this.syncFpsUi();
    } else {
      this.closeAllModals();
      this.settingsUi.open(tab);
      this.exitFpsPointerLock();
      this.syncFpsUi();
    }
  }

  openSavesModal() {
    this.audio.init();
    this.closeAllModals();
    const inGame = !document.getElementById("title-overlay")?.classList.contains("visible");
    this.saveSlotsUi.open(inGame);
    this.exitFpsPointerLock();
    this.syncFpsUi();
  }

  triggerWorldInteract() {
    this.audio.init();
    const prevId = this.latestHudBuf ? Math.round(this.latestHudBuf[181] || 0) : 0;
    const prevExtra = this.latestHudBuf ? Math.round(this.latestHudBuf[HUD.INTERACT_EXTRA] || 0) : 0;
    const res = this.bridge.interact();
    if (res === INTERACT.NANGONG && this.story) this.story.openNpcDialogue("nangong", this.latestHudBuf);
    else if (res === INTERACT.ELDER && this.story) this.story.openNpcDialogue("lihuayuan", this.latestHudBuf);
    else if (res === INTERACT.ZILING && this.story) this.story.openNpcDialogue("ziling", this.latestHudBuf);
    else if (res === INTERACT.YUANYAO && this.story) this.story.openNpcDialogue("yuanyao", this.latestHudBuf);
    else if (res === INTERACT.QUHUN && this.story) this.story.openNpcDialogue("quhun", this.latestHudBuf);
    else if (res === INTERACT.JIYIN && this.story) this.story.openNpcDialogue("jiyin", this.latestHudBuf, prevExtra);
    else if (res === INTERACT.LIFEIYU && this.story) this.story.openNpcDialogue("lifeiyu", this.latestHudBuf);
    else if (res === INTERACT.STELE && this.story) {
      this.story.openSteleLore(prevId);
      this.saveProgressNow(true);
    } else if (res === INTERACT.CHEST || res === INTERACT.SHRINE || res === INTERACT.SEAL) {
      this.saveProgressNow(true);
    }
  }

  _syncAudioUi() {
    const audioBtn = document.getElementById("btn-audio");
    const audioLbl = document.getElementById("btn-audio-lbl");
    if (audioLbl) audioLbl.textContent = this.audio.muted ? t("sys.audioMuted") : t("sys.audioOn");
    if (audioBtn) audioBtn.classList.toggle("active", !this.audio.muted);
  }

  _wireGlobalButtonsAndInputs() {
    // Modal close buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal)?.classList.add("hidden");
        this.syncFpsUi();
      });
    });

    // Title & End overlay actions
    document.getElementById("btn-start")?.addEventListener("click", () => {
      this.audio.init();
      this.applyPendingSaveIfAny();
      this._pauseTitleBackdrop();
      this.input.pulseBit(IN.START_GAME);
      document.getElementById("title-overlay")?.classList.remove("visible");
      if (this.isDesktopMode()) this.requestDesktopFullscreen(true);
      else if (this.isTouchEnv) this.tryLockLandscape();
      this.syncFpsUi();
    });
    document.getElementById("btn-start-new")?.addEventListener("click", () => {
      this.audio.init();
      this.clearActiveSave();
      this.story?.resetChronicle();
      this._pauseTitleBackdrop();
      this.bridge.init((Date.now() & 0xffffffff) >>> 0, true);
      this._refreshTitleSaveBanner();
      document.getElementById("title-overlay")?.classList.remove("visible");
      if (this.isDesktopMode()) this.requestDesktopFullscreen(true);
      this.syncFpsUi();
    });
    document.getElementById("btn-start-p2p")?.addEventListener("click", () => {
      this.audio.init();
      this._pauseTitleBackdrop();
      this.input.pulseBit(IN.START_GAME);
      document.getElementById("title-overlay")?.classList.remove("visible");
      this.lobby.openModal();
      if (this.isDesktopMode()) this.requestDesktopFullscreen();
    });
    document.getElementById("btn-title-settings")?.addEventListener("click", () => this.toggleSettingsModal());
    document.getElementById("btn-title-saves")?.addEventListener("click", () => this.openSavesModal());
    document.getElementById("btn-open-settings")?.addEventListener("click", () => this.toggleSettingsModal());
    document.getElementById("btn-open-saves")?.addEventListener("click", () => this.openSavesModal());
    document.getElementById("btn-open-photo")?.addEventListener("click", () => this.togglePhotoMode());

    document.getElementById("btn-continue")?.addEventListener("click", () => {
      this.input.pulseBit(IN.START_GAME);
      document.getElementById("end-overlay")?.classList.remove("visible");
      if (this.isDesktopMode()) this.requestFpsPointerLock();
      this.syncFpsUi();
    });
    document.getElementById("btn-restart")?.addEventListener("click", () => {
      this.audio.init();
      this.story?.resetChronicle();
      this.input.pulseBit(IN.RESTART);
      document.getElementById("end-overlay")?.classList.remove("visible");
      if (this.isDesktopMode()) this.requestFpsPointerLock();
      this.syncFpsUi();
    });
    document.getElementById("btn-reset-top")?.addEventListener("click", () => {
      this.closeSysDrawer();
      this.input.pulseBit(IN.RESTART);
    });
    document.getElementById("btn-breakthrough")?.addEventListener("click", () => this.input.pulseBit(IN.BREAKTHROUGH));
    document.getElementById("btn-skip-boss-intro")?.addEventListener("click", () => this.bridge.skipCinematic());
    document.getElementById("interact-prompt")?.addEventListener("click", () => this.triggerWorldInteract());
    document.getElementById("btn-nangong-claim")?.addEventListener("click", () => {
      this.audio.init();
      if (this.bridge.claimNangong()) this.saveProgressNow(true);
    });

    // System Drawer, Chronicle, Help, Audio Mute
    const sysDrawer = document.getElementById("sys-drawer");
    const btnSysDrawer = document.getElementById("btn-sys-drawer");
    if (btnSysDrawer && sysDrawer) {
      btnSysDrawer.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = sysDrawer.classList.contains("hidden");
        sysDrawer.classList.toggle("hidden", !willOpen);
        btnSysDrawer.setAttribute("aria-expanded", willOpen ? "true" : "false");
        if (willOpen) this.exitFpsPointerLock();
      });
      document.addEventListener("click", (e) => {
        if (!sysDrawer.classList.contains("hidden") && !sysDrawer.contains(e.target) && !btnSysDrawer.contains(e.target)) {
          this.closeSysDrawer();
        }
      });
    }
    document.getElementById("btn-chronicle")?.addEventListener("click", () => {
      this.audio.init();
      this.closeSysDrawer();
      this.story?.openChronicle();
    });
    document.getElementById("btn-quest-open")?.addEventListener("click", () => {
      this.audio.init();
      this.story?.openChronicle("volumes");
    });
    document.getElementById("btn-help")?.addEventListener("click", () => {
      const hm = document.getElementById("help-modal");
      const wasHidden = hm?.classList.contains("hidden");
      this.closeAllModals();
      if (wasHidden && hm) {
        hm.classList.remove("hidden");
        this.exitFpsPointerLock();
      }
      this.syncFpsUi();
    });
    document.getElementById("btn-audio")?.addEventListener("click", () => {
      this.audio.init();
      this.audio.toggleMute();
      this._syncAudioUi();
    });
    this._syncAudioUi();

    // Skill dock & Quick pill buttons
    const skillMap = {
      attack: IN.ATTACK,
      parry: IN.PARRY,
      execute: IN.EXECUTE,
      array: IN.SKILL_ARRAY,
      thunder: IN.SKILL_THUNDER,
      bottle: IN.SKILL_BOTTLE,
      shield: IN.SKILL_SHIELD,
      cauldron: IN.SKILL_CAULDRON,
      magnet: IN.SKILL_MAGNET,
      wings: IN.TOGGLE_WINGS,
      flight: IN.TOGGLE_FLIGHT,
      meditate: IN.TOGGLE_MEDITATE,
    };
    document.querySelectorAll(".skill-slot").forEach((btn) => {
      let lastTouchTs = 0;
      const fire = () => {
        this.audio.init();
        const bit = skillMap[btn.dataset.action];
        if (bit) this.input.pulseBit(bit);
      };
      btn.addEventListener("touchstart", (e) => { e.preventDefault(); lastTouchTs = performance.now(); fire(); }, { passive: false });
      btn.addEventListener("click", () => { if (performance.now() - lastTouchTs < 400) return; fire(); });
    });
    document.querySelectorAll("[data-quick-pill]").forEach((btn) => {
      let lastTs = 0;
      const fire = () => {
        this.audio.init();
        const pid = Number(btn.dataset.quickPill) | 0;
        const bit = pid === 0 ? IN.PILL_HEAL : (pid === 1 ? IN.PILL_BREAK : IN.PILL_FURY);
        this.input.pulseBit(bit);
      };
      btn.addEventListener("touchstart", (e) => { e.preventDefault(); lastTs = performance.now(); fire(); }, { passive: false });
      btn.addEventListener("click", () => { if (performance.now() - lastTs < 400) return; fire(); });
    });

    // Keyboard routing (supports live keybind remapping + modals + story + cinema)
    window.addEventListener("keydown", (e) => {
      if (this.input.isCapturing()) {
        this.input.handleKeyDown(e);
        return;
      }
      if (isTypingField(e.target)) return;

      const cinemaEl = document.getElementById("cinema-overlay");
      if (cinemaEl && !cinemaEl.classList.contains("hidden")) {
        if (e.code === "Escape" || e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          this.closeCutscene();
        }
        return;
      }

      if (this.story && this.story.isDialogueOrCardOpen()) {
        const cardEl = document.getElementById("chapter-card");
        const cardOpen = Boolean(cardEl && !cardEl.classList.contains("hidden"));
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          if (cardOpen) this.story.finishChapterCard();
          else this.story.advanceDialogue();
        } else if (e.code === "Escape") {
          e.preventDefault();
          if (cardOpen) this.story.finishChapterCard();
          else this.story.skipDialogue();
        }
        return;
      }

      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
      if (this.hud.bossIntroActive && (e.code === "Space" || e.code === "Escape" || e.code === "Enter")) {
        this.bridge.skipCinematic();
        return;
      }

      const action = this.input.getActionForCode(e.code);
      const titleVisible = Boolean(document.getElementById("title-overlay")?.classList.contains("visible"));
      const blocked = this.anyOverlayOrModalOpen();

      if (e.code === "Escape") {
        if (this.photoMode?.active) { this.photoMode.exit(); return; }
        if (this.story?.isShowcaseOpen?.()) { this.story.closeShowcase(); return; }
        if (blocked || !document.getElementById("sys-drawer")?.classList.contains("hidden")) {
          this.closeAllModals();
          this.syncFpsUi();
        }
        return;
      }

      if (e.code === "F9" && !titleVisible && !e.repeat) {
        e.preventDefault();
        this.togglePhotoMode();
        return;
      }
      if (this.photoMode?.active) {
        if (e.code === "KeyH" && !e.repeat) {
          e.preventDefault();
          this.photoMode.toggleToolbarHidden();
        }
        return;
      }

      if (e.code === "Enter" && titleVisible && !this.settingsUi.isOpen() && !this.saveSlotsUi.isOpen()) {
        this.audio.init();
        this.applyPendingSaveIfAny();
        this._pauseTitleBackdrop();
        this.input.pulseBit(IN.START_GAME);
        document.getElementById("title-overlay")?.classList.remove("visible");
        if (this.isDesktopMode()) this.requestDesktopFullscreen(true);
        this.syncFpsUi();
        return;
      }

      if (action === "perfHud" || e.code === "F3") {
        e.preventDefault();
        this.perfHud.cycleMode();
        return;
      }
      if (action === "settings" && !e.repeat) {
        this.toggleSettingsModal();
        return;
      }

      if (!titleVisible) {
        if (action === "interact" && !e.repeat && !blocked) { this.triggerWorldInteract(); return; }
        if (action === "pavilion" && !e.repeat) { this.pavilion.togglePavilion(); return; }
        if (action === "map" && !e.repeat) { this.toggleMapModal(); return; }
        if (action === "chronicle" && !e.repeat && this.story) { this.story.toggleChronicle(); return; }
        if (e.code === "KeyH" || e.code === "Slash") {
          const hm = document.getElementById("help-modal");
          if (hm) {
            const willOpen = hm.classList.contains("hidden");
            hm.classList.toggle("hidden");
            if (willOpen) this.exitFpsPointerLock();
            this.syncFpsUi();
          }
          return;
        }
      }

      if (!blocked && !e.repeat) {
        if (action === "lockToggle") { this.input.pulseBit(e.shiftKey ? IN.LOCK_NEXT : IN.LOCK_TOGGLE); return; }
        if (action === "lockNext") { this.input.pulseBit(IN.LOCK_NEXT); return; }
        if (action === "parry") { this.input.pulseBit(IN.PARRY); return; }
        if (action === "execute") { this.input.pulseBit(IN.EXECUTE); return; }
        if (action === "heavy") { this.input.pulseBit(IN.HEAVY_ATTACK); return; }
      }

      this.input.handleKeyDown(e);
    });

    window.addEventListener("keyup", (e) => this.input.handleKeyUp(e));
    window.addEventListener("blur", () => {
      this.input.clearAll();
      this._dragging = false;
    });

    // Mouse / Pointer-Lock / Drag-Orbit / Charged Heavy Cleave
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("mousedown", (e) => {
      this.audio.init();
      if (document.pointerLockElement === this.canvas) {
        if (e.button === 0) {
          this.input.mouseAttackHeld = true;
          this._lmbDownAt = performance.now();
          this._lmbHeavyFired = false;
          this.input.pulseBit(IN.ATTACK);
        } else if (e.button === 2) {
          this.input.pulseBit(IN.SKILL_ARRAY);
        } else if (e.button === 1) {
          e.preventDefault();
          this.input.pulseBit(IN.LOCK_TOGGLE);
        }
        return;
      }
      if (e.button === 1 && !this.anyOverlayOrModalOpen()) {
        e.preventDefault();
        this.input.pulseBit(IN.LOCK_TOGGLE);
        return;
      }
      if (this.isDesktopMode() && !this.anyOverlayOrModalOpen()) {
        if (e.button === 0) {
          this._lmbDownAt = performance.now();
          this._lmbHeavyFired = false;
          this.requestFpsPointerLock();
        } else if (e.button === 2) {
          this.input.pulseBit(IN.SKILL_ARRAY);
          this.requestFpsPointerLock();
          return;
        }
      }
      this._dragging = true;
      this._dragMoved = 0;
      this._dragButton = e.button;
      this._lastMx = e.clientX;
      this._lastMy = e.clientY;
    });

    window.addEventListener("mousemove", (e) => {
      const sens = this.settings.get("controls").mouseSensitivity || 1.0;
      if (document.pointerLockElement === this.canvas) {
        const mx = Math.max(-180, Math.min(180, e.movementX || 0));
        const my = Math.max(-180, Math.min(180, e.movementY || 0));
        this.input.addCameraDelta(-mx * 0.0028 * sens, my * 0.0024 * sens, 0);
        return;
      }
      if (!this._dragging) return;
      const dx = e.clientX - this._lastMx;
      const dy = e.clientY - this._lastMy;
      this._lastMx = e.clientX;
      this._lastMy = e.clientY;
      this._dragMoved += Math.abs(dx) + Math.abs(dy);
      this.input.addCameraDelta(-dx * 0.0058 * sens, dy * 0.0046 * sens, 0);
    });

    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) {
        const heldMs = this._lmbDownAt > 0 ? (performance.now() - this._lmbDownAt) : 0;
        if (heldMs >= 420 && !this._lmbHeavyFired && !this.anyOverlayOrModalOpen()) {
          this.input.pulseBit(IN.HEAVY_ATTACK);
          this._lmbHeavyFired = true;
        }
        this.input.mouseAttackHeld = false;
        this._lmbDownAt = 0;
        this._lmbChargeFrac = 0;
      }
      if (this._dragging && this._dragMoved < 8 && !this.photoMode?.active) {
        if (this._dragButton === 0 && !this._lmbHeavyFired) this.input.pulseBit(IN.ATTACK);
        else if (this._dragButton === 2) this.input.pulseBit(IN.SKILL_ARRAY);
      }
      this._dragging = false;
    });

    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.input.addCameraDelta(0, 0, Math.sign(e.deltaY) * 1.45);
    }, { passive: false });
  }

  _wireLocaleRefresh() {
    onLocaleChange(() => {
      refreshLocaleTables();
      this._refreshTitleSaveBanner();
      this.pavilion.applyQualityTier(this.renderer.qualityTier, false);
      this.syncFullscreenUi();
      this.minimap.syncLockButtons();
      this._syncAudioUi();
      this.perfHud.syncModeUi(false);
      this.perfHud.lastUiUpdate = 0;
      this.lobby.syncLocale();
      this.hud.syncKeycapLabels();
      if (this.settingsUi.isOpen()) {
        this.settingsUi.syncFromSettings();
        this.settingsUi.renderKeybinds();
        this.settingsUi.renderModulesAndPacks();
      }
      if (this.saveSlotsUi.isOpen()) this.saveSlotsUi.render();
      if (this.photoMode?.active) this.photoMode.syncState(this.latestHudBuf);
    });
  }

  togglePhotoMode(force) {
    if (!this.photoMode) return false;
    const willEnter = force !== undefined ? Boolean(force) : !this.photoMode.active;
    if (willEnter) {
      this.closeAllModals();
      return this.photoMode.enter();
    }
    return this.photoMode.exit();
  }

  _renderPhotoSnapshotFrame() {
    const aspect = this.renderer.resize();
    this.bridge.packRender(aspect);
    this.bridge.packHud();
    const { header, instances, particles, lights, hud } = this.bridge;
    const wingsRaw = Math.round(hud[191] || 0);
    this.renderer.render(header, instances, particles, lights, {
      flying: hud[11] > 0.5,
      meditating: hud[12] > 0.5,
      casting: hud[40],
      hitFlash: hud[41],
      arrayActive: hud[42] > 0.5,
      dashing: hud[43] > 0.02,
      grounded: hud[44] > 0.5,
      vy: hud[45] || 0,
      yawVel: 0,
      wingsActive: (wingsRaw & 1) !== 0,
      wingsTier: (wingsRaw >> 1) & 7,
      castSkill: Math.round(hud[160] || 0),
      castProgress: hud[161] || 0,
      attackSeq: Math.round(hud[162] || 0),
      comboStep: Math.round(hud[193] || 0),
      heavyCharge: 0,
      impactFlash: 0,
      execTimer: 0,
      bossIntroTimer: 0,
      auraStyle: Math.round(hud[185] || 0),
      school: Math.round(hud[199] || 0),
      dayPhase: hud[187] || 0.56,
      rain: hud[189] || 0.0,
      zone: Math.round(hud[150] || 0),
    }, this.lobby.p2p.isConnected ? this.lobby.p2p.getRemoteVrmState() : null);
  }

  // ---- Main Frame Pipeline ----
  _tick({ now, rawDtMs, dt }) {
    // 1. Incoming WebRTC remote player interpolation
    this.lobby.stepIncoming(dt);

    // 2. Unified rebindable keyboard / mouse / gamepad / touch input
    const inputBlocked = Boolean(
      (this.story && this.story.isDialogueOrCardOpen()) ||
      this.isPortraitBlocked() ||
      this.settingsUi.isOpen() ||
      this.saveSlotsUi.isOpen()
    );
    const frameIn = this.input.sampleFrame(dt, inputBlocked);

    if (this.input.mouseAttackHeld && this._lmbDownAt > 0 && !this.anyOverlayOrModalOpen()) {
      const heldMs = now - this._lmbDownAt;
      this._lmbChargeFrac = heldMs > 140 ? Math.min(1, (heldMs - 140) / 280) : 0;
    } else {
      this._lmbChargeFrac = 0;
    }

    // 3. Blood WASM deterministic simulation + buffer packing (frozen in Photo Mode, allowing live orbit/zoom!)
    const aspect = this.renderer.resize();
    const simT0 = performance.now();
    const inPhoto = Boolean(this.photoMode?.active);
    if (inPhoto) {
      const hasCamMove = Math.abs(frameIn.camDyaw) + Math.abs(frameIn.camDpitch) + Math.abs(frameIn.camDzoom) > 1e-5;
      if (hasCamMove) {
        this.bridge.step(0.001, 0, frameIn.camDyaw, frameIn.camDpitch, frameIn.camDzoom);
      }
    } else {
      this.bridge.step(dt, frameIn.buttons, frameIn.camDyaw, frameIn.camDpitch, frameIn.camDzoom);
      this.lobby.stepOutgoing();
    }
    this.bridge.packRender(aspect);
    this.bridge.packHud();
    const enemyHudCount = this.bridge.packEnemies();
    const combatEvCount = inPhoto ? 0 : this.bridge.consumeEvents();
    const simMs = performance.now() - simT0;

    const { header, instances, particles, lights, hud, enemyHud, events } = this.bridge;
    this.latestHudBuf = hud;

    // 4. Outgoing WebRTC telemetry
    this.lobby.broadcastLocal(hud, header, dt, now);

    // 5. Spatial 3D Audio + Dynamic Adaptive Combat Music Director
    this.musicDirector.update(hud, header);

    // 6. Ink-Wash transition pulses & milestone cinematics
    const curZone = Math.round(hud[150] || 0);
    const realmNow = Math.round(hud[7] || 0);
    const bossP2Now = hud[36] > 0.5 && (hud[174] || 0) >= 1.5;
    if (this._prevInkZone !== undefined && curZone !== this._prevInkZone) {
      this.renderer.resetFxTrails();
      if (curZone === 2) this.renderer.triggerInkPulse(0.42, 0.06, 0.12, 0.95);
      else if (curZone === 3) this.renderer.triggerInkPulse(0.42, 0.32, 0.08, 0.95);
      else this.renderer.triggerInkPulse(0.06, 0.32, 0.30, 0.95);
    }
    if (this._prevInkRealm !== undefined && realmNow > this._prevInkRealm) {
      this.renderer.triggerInkPulse(0.48, 0.36, 0.08, 0.85);
      const realmCluster = document.querySelector(".ink-realm-cluster");
      if (realmCluster) {
        realmCluster.classList.remove("realm-up-pop");
        void realmCluster.offsetWidth;
        realmCluster.classList.add("realm-up-pop");
      }
      if (Math.round(hud[210] || 0) === 0 && (realmNow === 5 || realmNow === 7 || realmNow === 9) && !this._playedBreakthroughCutscenes.has(realmNow)) {
        this._playedBreakthroughCutscenes.add(realmNow);
        this.playCutscene("breakthrough");
      }
    }
    if (bossP2Now && !this._prevInkBossP2) {
      this.renderer.triggerInkPulse(0.48, 0.06, 0.10, 1.0);
      if (!this._playedSovereignCutscene && !this.lobby.p2p.isConnected) {
        this._playedSovereignCutscene = true;
        this.playCutscene("sovereign");
      }
    }
    this._prevInkZone = curZone;
    this._prevInkRealm = realmNow;
    this._prevInkBossP2 = bossP2Now;

    // 7. Instanced/Culled WebGL2 RenderGraph + 2D Combat Overlay
    const heroYawNow = hud[46] || 0;
    let dYawHero = heroYawNow - this._prevHeroYaw;
    while (dYawHero > Math.PI) dYawHero -= Math.PI * 2;
    while (dYawHero < -Math.PI) dYawHero += Math.PI * 2;
    this._prevHeroYaw = heroYawNow;
    this._smoothYawVel += ((dYawHero / dt) - this._smoothYawVel) * Math.min(1, dt * 10);

    const wingsRaw = Math.round(hud[191] || 0);
    const renderT0 = performance.now();
    this.renderer.render(header, instances, particles, lights, {
      flying: hud[11] > 0.5,
      meditating: hud[12] > 0.5,
      casting: hud[40],
      hitFlash: hud[41],
      arrayActive: hud[42] > 0.5,
      dashing: hud[43] > 0.02,
      grounded: hud[44] > 0.5,
      vy: hud[45] || 0,
      yawVel: this._smoothYawVel,
      wingsActive: (wingsRaw & 1) !== 0,
      wingsTier: (wingsRaw >> 1) & 7,
      castSkill: Math.round(hud[160] || 0),
      castProgress: hud[161] || 0,
      attackSeq: Math.round(hud[162] || 0),
      comboStep: Math.round(hud[193] || 0),
      heavyCharge: Math.max(hud[217] || 0, this._lmbChargeFrac),
      impactFlash: hud[200] || 0,
      execTimer: hud[203] || 0,
      bossIntroTimer: hud[204] || 0,
      auraStyle: Math.round(hud[185] || 0),
      school: Math.round(hud[199] || 0),
      dayPhase: hud[187] || 0.56,
      rain: hud[189] || 0.0,
      zone: curZone,
    }, this.lobby.p2p.isConnected ? this.lobby.p2p.getRemoteVrmState() : null);

    this.combatOverlay.render(header, hud, enemyHud, enemyHudCount, events, combatEvCount, dt, this._lmbChargeFrac, {
      objective: this.activeStoryObj,
      chronicle: this.story?.chronicle || null,
      photoMode: inPhoto,
    });
    const renderMs = performance.now() - renderT0;

    // 8. Story Engine, Calligraphic HUD, Boss Telegraph Director, Pavilion, P2P HUD & Bagua Minimap
    const otherModalOpen = this.anyOverlayOrModalOpen() && !this.story.isBlockingOpen();
    this.activeStoryObj = this.story.syncFromHud(hud, {
      anyOtherModalOpen: otherModalOpen,
      pvpConnected: Boolean(hud[138] > 0.5 && this.lobby.p2p.isConnected),
    });

    this.hud.update(hud, {
      story: this.story,
      activeStoryObj: this.activeStoryObj,
      anyOverlayOrModalOpen: this.anyOverlayOrModalOpen(),
      activeBgmTrack: this.audio.activeTrack,
      onExitPointerLock: () => this.exitFpsPointerLock(),
    });
    this.bossDirector.update(hud);
    this.pavilion.syncFromHud(hud);
    this.lobby.updateHud(hud);
    this.syncFpsUi();
    this.minimap.draw(hud);
    this.perfHud.recordFrame(now, rawDtMs, simMs, renderMs);

    // 9. Playtime tracking & periodic autosave (never during PvP duels)
    const stNow = Math.round(hud[0]);
    const isPvpZone = curZone === 4 || (hud[139] > 0.5 && this.lobby.p2p.isConnected);
    if (stNow === 1 || stNow === 2) {
      this.saves.tickPlaytime(dt);
      if (!isPvpZone && now - this._lastAutoSaveAt > 4000) {
        this.saveProgressNow(false);
      }
    }
  }

  _exposeGlobalApis() {
    // Public Content / Mod Pack API
    window.FanrenModAPI = {
      version: 2,
      abiVersion: this.bridge.abiVersion,
      registerPack: (manifest) => this.packLoader.registerPack(manifest),
      loadPackFromUrl: (url) => this.packLoader.loadPackFromUrl(url),
      loadPackFromJson: (json) => this.packLoader.loadPackFromJson(json),
      unloadPack: (id) => this.packLoader.unloadPack(id),
      listPacks: () => this.packLoader.listPacks(),
      registry: this.registry,
      bus: this.bus,
      modules: this.modules,
    };

    // Full backward-compatible automation / inspection hook + AAA modular subsystem accessors
    window.__fanren = {
      abiVersion: this.bridge.abiVersion,
      sendPulse: (mask) => this.input.pulseBit(mask),
      stepDemo: (frames, mask = 0) => {
        for (let i = 0; i < frames; i++) this.bridge.step(1 / 60, mask, 0, 0, 0);
      },
      turnCam: (dyaw = 0, dpitch = 0) => this.input.addCameraDelta(dyaw, dpitch, 0),
      zoomCam: (dz = 0) => this.input.addCameraDelta(0, 0, dz),
      getFpsState: () => ({
        locked: document.pointerLockElement === this.canvas,
        fullscreen: this.isFullscreen(),
        desktop: this.isDesktopMode(),
      }),
      getHud: () => {
        this.bridge.packHud();
        return Array.from(this.bridge.hud);
      },
      enterZone: (z) => this.bridge.enterZone(z),
      fastTravel: (z, x = 0, pz = 0) => {
        const ok = this.bridge.fastTravel(z, x, pz);
        if (ok) this.renderer.resetFxTrails();
        return ok;
      },
      spawnRival: (rid) => this.bridge.spawnRival(rid),
      setStoryPerks: (mask) => this.bridge.setStoryPerks(mask),
      openSteleLore: (sid = 0) => this.story?.openSteleLore(sid),
      craftPill: (pid) => this.bridge.craftPill(pid),
      usePill: (pid) => this.bridge.usePill(pid),
      upgradeArtifact: (slot) => this.bridge.upgradeArtifact(slot),
      engraveRune: (rid) => this.bridge.engraveRune(rid),
      refineMaterial: (rec) => this.bridge.refineMaterial(rec),
      isPortraitBlocked: () => this.isPortraitBlocked(),
      saveNow: () => this.saveProgressNow(true),
      clearSave: () => this.clearActiveSave(),
      saveToSlot: (id) => this.saves.saveToSlot(id, this.bridge, this.story?.chronicle || null),
      loadFromSlot: (id) => this.saves.loadFromSlot(id, this.bridge, this.story),
      exportSlotJson: (id) => this.saves.exportSlotJson(id),
      importSlotJson: (json, id) => this.saves.importSlotJson(json, id),
      listSaveSlots: () => this.saves.listSlots(),
      openSettings: (tab = null) => this.toggleSettingsModal(tab),
      openSaves: () => this.openSavesModal(),
      togglePhotoMode: (force) => this.togglePhotoMode(force),
      isPhotoMode: () => Boolean(this.photoMode?.active),
      openPavilion: (tab = "alchemy") => this.pavilion.openPavilion(tab),
      openNangong: () => {
        const m = document.getElementById("nangong-modal");
        if (!m) return;
        this.closeAllModals();
        m.classList.remove("hidden");
        this.exitFpsPointerLock();
        this.syncFpsUi();
      },
      openFullMap: () => this.toggleMapModal(),
      openChronicle: (tab = "volumes") => this.story?.openChronicle(tab),
      playStoryScene: (id = "v1_intro", replay = true) => (this.story ? this.story.playScene(id, { replay }) : false),
      showStoryWhisper: (speaker = "yinyue", text = t("vfx.demoWhisper")) => this.story?.showWhisper(speaker, text, 6500),
      setLocale: (code) => setLocale(code),
      getLocale: () => getLocale(),
      getSupportedLocales: () => SUPPORTED_LOCALES.map((l) => l.code),
      setPerfMode: (mode) => this.perfHud.setMode(mode, true),
      getPerfStats: () => this.perfHud.getStats(),
      openNpcStory: (npcId = "nangong") => this.story?.openNpcDialogue(npcId, this.latestHudBuf),
      getStoryState: () => (this.story ? { chronicle: this.story.chronicle, objective: this.activeStoryObj, open: this.story.isBlockingOpen() } : null),
      story: this.story,
      toggleSysDrawer: (force) => {
        const d = document.getElementById("sys-drawer");
        const b = document.getElementById("btn-sys-drawer");
        if (!d || !b) return;
        const open = force !== undefined ? Boolean(force) : d.classList.contains("hidden");
        d.classList.toggle("hidden", !open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
      },
      toggleNorthLock: () => this.minimap.toggleNorthLock(),
      claimNangong: () => this.bridge.claimNangong(),
      interact: () => this.triggerWorldInteract(),
      setSkyPreset: (p) => this.bridge.setSkyPreset(p),
      setAuraStyle: (a) => this.bridge.setAuraStyle(a),
      setSchool: (s) => this.bridge.setSchool(s),
      startBossRush: () => this.pavilion.triggerBossRush(),
      startNgPlus: () => this.pavilion.triggerNgPlus(),
      skipCinematic: () => this.bridge.skipCinematic(),
      setQualityTier: (q) => { this.pavilion.applyQualityTier(q, false); return this.renderer.qualityTier; },
      getQualityTier: () => this.renderer.qualityTier,
      toggleWings: () => this.input.pulseBit(IN.TOGGLE_WINGS),
      setFilmStock: (s) => { this.pavilion.applyFilmStock(s, false); return this.renderer.filmStock; },
      triggerInkPulse: (kind = 0) => {
        if (kind === 1) this.renderer.triggerInkPulse(0.42, 0.06, 0.12, 1.0);
        else if (kind === 2) this.renderer.triggerInkPulse(0.46, 0.34, 0.08, 1.0);
        else this.renderer.triggerInkPulse(0.06, 0.32, 0.28, 1.0);
      },
      studioReady: () => this.studioBoot,
      playCutscene: (id = "breakthrough") => this.playCutscene(id),
      closeCutscene: () => this.closeCutscene(),
      getCinemaState: () => {
        const overlay = document.getElementById("cinema-overlay");
        const video = document.getElementById("cinema-video");
        const titleBg = document.getElementById("title-cinema-bg");
        return {
          open: Boolean(overlay && !overlay.classList.contains("hidden")),
          currentId: this._activeCinemaId,
          paused: video ? video.paused : true,
          readyState: video ? video.readyState : 0,
          currentTime: video ? video.currentTime : 0,
          duration: video ? (video.duration || 0) : 0,
          titleBgReadyState: titleBg ? titleBg.readyState : 0,
          titleBgPlaying: Boolean(titleBg && !titleBg.paused && titleBg.readyState >= 2),
        };
      },
      getStudioAudioStatus: () => this.audio.getStudioStatus(),
      getMusicState: () => this.musicDirector.state,
      getModules: () => this.modules.listModules(),
      getRegistrySnapshot: () => this.registry.snapshot(),
      getSettings: () => this.settings.get(),
      closeModals: () => { this.closeAllModals(); this.syncFpsUi(); },
      audioEngine: this.audio,
      p2p: this.lobby.p2p,
      vrmReady: () => this.vrmBoot.then(() => ({
        han_li: Boolean(this.renderer.vrm.slots.han_li),
        rival: Boolean(this.renderer.vrm.slots.rival),
        blood_cult: Boolean(this.renderer.vrm.slots.blood_cult),
        wraith: Boolean(this.renderer.vrm.slots.wraith),
        nangong: Boolean(this.renderer.vrm.slots.nangong),
        elder: Boolean(this.renderer.vrm.slots.elder),
      })),
      vrmEngine: this.renderer.vrm,
    };
  }
}
