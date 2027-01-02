// Cultivation Pavilion (Alchemy, 8-Artifact Forge, Runes, Schools, Relics, Sky/Film/Quality),
// Secret-Realm Dungeons Modal, Boss Rush / NG+ & VRM/GLB Character Swapper Controller

import { t } from "../i18n.js";
import {
  SCHOOL_NAMES,
  QUALITY_NAMES,
  PILL_NAMES,
  FORGE_NAMES,
  FORGE_GRADES,
  RUNE_NAMES,
  MAT_NAMES,
  AURA_NAMES,
  getFilmStockName,
} from "./locale_helpers.js";

const DEFAULT_VRM = {
  han_li: ["./assets/models/han_li.vrm", "han_li", "vrm.default.han_li"],
  blood_cult: ["./assets/models/blood_cult.vrm", "blood_cult", "vrm.default.blood_cult"],
  wraith: ["./assets/models/wraith.vrm", "wraith", "vrm.default.wraith"],
};

export class PavilionController {
  constructor({
    bridge,
    renderer,
    audio,
    settings,
    saveManager,
    getStory,
    closeAllModals,
    exitPointerLock,
    requestPointerLock,
    isDesktopMode,
    syncFpsUi,
    onSaveNow,
    onClearSave,
    onPlayCutscene,
  }) {
    this.bridge = bridge;
    this.renderer = renderer;
    this.audio = audio;
    this.settings = settings;
    this.saveManager = saveManager;
    this.getStory = getStory;
    this.closeAllModals = closeAllModals;
    this.exitPointerLock = exitPointerLock;
    this.requestPointerLock = requestPointerLock;
    this.isDesktopMode = isDesktopMode;
    this.syncFpsUi = syncFpsUi;
    this.onSaveNow = onSaveNow;
    this.onClearSave = onClearSave;
    this.onPlayCutscene = onPlayCutscene;

    this.pavilionModal = document.getElementById("pavilion-modal");
    this.pavStatusEl = document.getElementById("pav-status");
    this.dungeonModal = document.getElementById("dungeon-modal");
    this.vrmModal = document.getElementById("vrm-modal");
    this.vrmStatus = document.getElementById("vrm-status");
    this.vrmFileInput = document.getElementById("vrm-file-input");
    this.dropZone = document.getElementById("drop-zone");
    this._vrmPickSlot = "han_li";

    this.el = {
      pavStones: document.getElementById("pav-stones"),
      pavHerbs: document.getElementById("pav-herbs"),
      pavCauldron: document.getElementById("pav-cauldron-note"),
      pavPill0: document.getElementById("pav-pill-0"),
      pavPill1: document.getElementById("pav-pill-1"),
      pavPill2: document.getElementById("pav-pill-2"),
      pavTiers: Array.from({ length: 8 }, (_, i) => document.getElementById(`pav-tier-${i}`)),
      pavCosts: Array.from({ length: 8 }, (_, i) => document.getElementById(`pav-cost-${i}`)),
      pavMatIron: document.getElementById("pav-mat-iron"),
      pavMatJade: document.getElementById("pav-mat-jade"),
      pavMatCore: document.getElementById("pav-mat-core"),
      pavForgeCount: document.getElementById("pav-forge-count"),
      pavRelics: [
        document.getElementById("pav-relic-1"),
        document.getElementById("pav-relic-2"),
        document.getElementById("pav-relic-3"),
      ],
      pavRtags: [
        document.getElementById("pav-rtag-1"),
        document.getElementById("pav-rtag-2"),
        document.getElementById("pav-rtag-3"),
      ],
      pavStatCrits: document.getElementById("pav-stat-crits"),
      pavStatDodges: document.getElementById("pav-stat-dodges"),
      pavStatParries: document.getElementById("pav-stat-parries"),
      pavStatExecs: document.getElementById("pav-stat-execs"),
      pavChests: document.getElementById("pav-chests"),
      pavSilverStatus: document.getElementById("pav-silver-status"),
    };

    this._bindAll();
  }

  applyQualityTier(tier, persist = true) {
    const q = Math.max(0, Math.min(2, Math.round(tier)));
    this.renderer.setQualityTier(q);
    document.querySelectorAll("[data-quality-pick]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.qualityPick) === q);
    });
    const qLbl = document.getElementById("btn-quality-lbl");
    if (qLbl) qLbl.textContent = t("quality.btn", { name: QUALITY_NAMES[q] || QUALITY_NAMES[2] });
    if (persist && this.settings) {
      this.settings.update("graphics", { qualityTier: q });
    }
  }

  applyFilmStock(stockIdx, persist = true) {
    const s = Math.max(0, Math.min(2, Math.round(stockIdx || 0)));
    this.renderer.setFilmStock(s);
    document.querySelectorAll("[data-film-stock]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.filmStock) === s);
    });
    if (persist && this.settings) {
      this.settings.update("graphics", { filmStock: s });
    }
  }

  openPavilion(tab = null, statusMessage = null) {
    if (!this.pavilionModal) return;
    this.closeAllModals();
    this.pavilionModal.classList.remove("hidden");
    if (tab) this.selectPavilionTab(tab);
    if (statusMessage && this.pavStatusEl) this.pavStatusEl.textContent = statusMessage;
    this.exitPointerLock();
    this.syncFpsUi();
  }

  togglePavilion() {
    if (!this.pavilionModal) return;
    this.audio.init();
    const willOpen = this.pavilionModal.classList.contains("hidden");
    this.closeAllModals();
    if (willOpen) {
      this.pavilionModal.classList.remove("hidden");
      this.exitPointerLock();
    } else if (this.isDesktopMode()) {
      this.requestPointerLock();
    }
    this.syncFpsUi();
  }

  selectPavilionTab(tab) {
    document.querySelectorAll("[data-pav-tab]").forEach((b) => b.classList.toggle("active", b.dataset.pavTab === tab));
    for (const name of ["alchemy", "forge", "school", "relics", "style"]) {
      const panel = document.getElementById(`pav-panel-${name}`);
      if (panel) panel.classList.toggle("hidden", name !== tab);
    }
  }

  triggerBossRush() {
    this.audio.init();
    const story = this.getStory?.();
    if (story) story.closeAllStoryOverlays();
    this.bridge.startBossRush();
    this.renderer.resetFxTrails();
    this.closeAllModals();
    if (this.isDesktopMode()) this.requestPointerLock();
    this.syncFpsUi();
  }

  triggerNgPlus() {
    this.audio.init();
    const story = this.getStory?.();
    if (story) story.closeAllStoryOverlays();
    this.bridge.startNgPlus();
    this.renderer.resetFxTrails();
    this.onSaveNow(true);
    this.closeAllModals();
    document.getElementById("end-overlay")?.classList.remove("visible");
    if (this.isDesktopMode()) this.requestPointerLock();
    this.syncFpsUi();
  }

  async loadCustomVrmFile(slot, file) {
    if (!file) return;
    if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.loading", { name: file.name });
    try {
      const buf = await file.arrayBuffer();
      const m = await this.renderer.vrm.loadSlotFromBuffer(slot, buf, null, file.name, true);
      const lbl = document.getElementById(`vrm-name-${slot}`);
      if (lbl) lbl.textContent = file.name;
      if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.loaded", { name: m.title || file.name });
    } catch (err) {
      console.error(err);
      if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.loadFail", { err: err.message });
    }
  }

  _bindAll() {
    document.getElementById("btn-pavilion")?.addEventListener("click", () => this.togglePavilion());
    document.getElementById("btn-dungeons")?.addEventListener("click", () => {
      this.audio.init();
      const wasHidden = this.dungeonModal?.classList.contains("hidden");
      this.closeAllModals();
      if (wasHidden && this.dungeonModal) {
        this.dungeonModal.classList.remove("hidden");
        this.exitPointerLock();
      }
      this.syncFpsUi();
    });
    document.getElementById("btn-vrm")?.addEventListener("click", () => {
      const wasHidden = this.vrmModal?.classList.contains("hidden");
      this.closeAllModals();
      if (wasHidden && this.vrmModal) {
        this.vrmModal.classList.remove("hidden");
        this.exitPointerLock();
      }
      this.syncFpsUi();
    });

    document.querySelectorAll("[data-pav-tab]").forEach((btn) => {
      btn.addEventListener("click", () => this.selectPavilionTab(btn.dataset.pavTab));
    });

    document.querySelectorAll("[data-school-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const s = Number(btn.dataset.schoolPick) >>> 0;
        this.bridge.setSchool(s);
        this.onSaveNow(true);
        if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.schoolSwitched", { school: SCHOOL_NAMES[s] || SCHOOL_NAMES[0] });
      });
    });

    document.querySelectorAll("[data-quality-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const q = Number(btn.dataset.qualityPick);
        this.applyQualityTier(q, true);
        if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.qualitySwitched", { quality: QUALITY_NAMES[q] || QUALITY_NAMES[2] });
      });
    });

    document.getElementById("btn-quality-cycle")?.addEventListener("click", () => {
      this.audio.init();
      const nextQ = (this.renderer.qualityTier + 2) % 3;
      this.applyQualityTier(nextQ, true);
    });

    document.querySelectorAll("[data-film-stock]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const s = Number(btn.dataset.filmStock);
        this.applyFilmStock(s, true);
        if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.filmSwitched", { film: getFilmStockName(s) });
      });
    });

    document.querySelectorAll("[data-cinema-play]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        this.onPlayCutscene(btn.dataset.cinemaPlay);
      });
    });

    document.querySelectorAll("[data-sky-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        this.bridge.setSkyPreset(Number(btn.dataset.skyPick) >>> 0);
        this.onSaveNow(true);
      });
    });

    document.querySelectorAll("[data-aura-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const st = Number(btn.dataset.auraPick) >>> 0;
        const ok = this.bridge.setAuraStyle(st);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.auraEquipped", { aura: AURA_NAMES[st] });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = t("pav.auraLocked", { aura: AURA_NAMES[st] });
        }
      });
    });

    document.querySelectorAll("[data-craft-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const pid = Number(btn.dataset.craftPill) >>> 0;
        const ok = this.bridge.craftPill(pid);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.pillCraftOk", { pill: PILL_NAMES[pid] });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = t("pav.pillCraftFail", { pill: PILL_NAMES[pid] });
        }
      });
    });

    document.querySelectorAll("[data-use-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const pid = Number(btn.dataset.usePill) >>> 0;
        const ok = this.bridge.usePill(pid);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.pillUseOk", { pill: PILL_NAMES[pid] });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = t("pav.pillUseFail", { pill: PILL_NAMES[pid] });
        }
      });
    });

    document.querySelectorAll("[data-upgrade-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const slot = Number(btn.dataset.upgradeSlot) >>> 0;
        const ok = this.bridge.upgradeArtifact(slot);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.forgeOk", { forge: FORGE_NAMES[slot] || t("forge.fallback") });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = t("pav.forgeFail", { forge: FORGE_NAMES[slot] || t("forge.fallback") });
        }
      });
    });

    document.querySelectorAll("[data-engrave-rune]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const rid = Number(btn.dataset.engraveRune) >>> 0;
        const ok = this.bridge.engraveRune(rid);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.runeOk", { rune: RUNE_NAMES[rid] || t("rune.fallback") });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = t("pav.runeFail", { rune: RUNE_NAMES[rid] || t("rune.fallback") });
        }
      });
    });

    document.querySelectorAll("[data-refine-mat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        const rec = Number(btn.dataset.refineMat) >>> 0;
        const ok = this.bridge.refineMaterial(rec);
        if (ok) {
          this.onSaveNow(true);
          if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.matOk", { mat: MAT_NAMES[rec] || t("mat.fallback") });
        } else if (this.pavStatusEl) {
          this.pavStatusEl.textContent = rec === 2
            ? t("pav.matCoreFail")
            : t("pav.matBasicFail", { mat: MAT_NAMES[rec] });
        }
      });
    });

    document.getElementById("btn-save-now")?.addEventListener("click", () => {
      this.audio.init();
      const saved = this.onSaveNow(true);
      if (this.pavStatusEl) this.pavStatusEl.textContent = saved ? t("pav.saveOk") : t("pav.saveFail");
    });

    document.getElementById("btn-clear-save")?.addEventListener("click", () => {
      this.audio.init();
      this.onClearSave();
      this.bridge.init((Date.now() & 0xffffffff) >>> 0, true);
      if (this.pavStatusEl) this.pavStatusEl.textContent = t("pav.clearOk");
    });

    // Secret-Realm Dungeons, Boss Rush, NG+, BGM Picker
    document.querySelectorAll("[data-enter-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        this.bridge.enterZone(Number(btn.dataset.enterZone));
        this.dungeonModal?.classList.add("hidden");
        if (this.isDesktopMode()) this.requestPointerLock();
        this.syncFpsUi();
      });
    });

    document.getElementById("btn-start-boss-rush")?.addEventListener("click", () => this.triggerBossRush());
    document.getElementById("btn-start-ngplus")?.addEventListener("click", () => this.triggerNgPlus());
    document.getElementById("btn-end-ngplus")?.addEventListener("click", () => this.triggerNgPlus());

    document.querySelectorAll("[data-bgm-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.init();
        this.audio.setOverride(Number(btn.dataset.bgmPick));
        document.querySelectorAll("[data-bgm-pick]").forEach((c) => c.classList.toggle("active", c === btn));
      });
    });

    // VRM / GLB Character Swapper + Global Drag & Drop
    document.querySelectorAll("[data-vrm-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._vrmPickSlot = btn.dataset.vrmPick;
        if (this.vrmFileInput) {
          this.vrmFileInput.value = "";
          this.vrmFileInput.click();
        }
      });
    });
    this.vrmFileInput?.addEventListener("change", () => {
      const f = this.vrmFileInput.files?.[0];
      if (f) this.loadCustomVrmFile(this._vrmPickSlot, f);
    });
    document.querySelectorAll("[data-vrm-reset]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const slot = btn.dataset.vrmReset;
        const [url, preset, nameKey] = DEFAULT_VRM[slot];
        const name = t(nameKey);
        if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.restoring", { name });
        try {
          await this.renderer.vrm.loadSlotFromUrl(slot, url, preset);
          const lbl = document.getElementById(`vrm-name-${slot}`);
          if (lbl) lbl.textContent = name;
          if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.restored", { name });
        } catch (err) {
          if (this.vrmStatus) this.vrmStatus.textContent = t("vrm.restoreFail", { err: err.message });
        }
      });
    });
    for (const slot of ["han_li", "blood_cult", "wraith"]) {
      const chk = document.getElementById(`vrm-acc-${slot}`);
      if (chk) chk.addEventListener("change", () => { this.renderer.vrm.accessoryEnabled[slot] = chk.checked; });
    }

    let dragDepth = 0;
    window.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragDepth++;
      this.dropZone?.classList.remove("hidden");
    });
    window.addEventListener("dragover", (e) => e.preventDefault());
    window.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) this.dropZone?.classList.add("hidden");
    });
    window.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      this.dropZone?.classList.add("hidden");
      const file = e.dataTransfer?.files?.[0];
      if (file && /\.(vrm|glb)$/i.test(file.name)) {
        this.vrmModal?.classList.remove("hidden");
        this.loadCustomVrmFile("han_li", file);
      }
    });
  }

  syncFromHud(hud) {
    if (!this.pavilionModal || this.pavilionModal.classList.contains("hidden")) return;
    const el = this.el;
    const stonesNow = Math.round(hud[9] || 0);
    const herbStock = Math.round(hud[164] || 0);
    const relicMask = Math.round(hud[173] || 0);
    const hasIce = (relicMask & 1) !== 0;
    const hasCauldron = (relicMask & 2) !== 0;
    const hasOrb = (relicMask & 4) !== 0;
    const silverOn = (hud[183] || 0) > 0.5;
    const skyPreset = Math.round(hud[188] || 0);
    const chestsCount = Math.round(hud[252] || hud[190] || 0);
    const storyPerks = Math.round(hud[250] || 0);
    const hasZiLingDiscount = (storyPerks & 4) !== 0;

    if (el.pavStones) el.pavStones.textContent = String(stonesNow);
    if (el.pavHerbs) el.pavHerbs.textContent = String(herbStock);
    if (el.pavCauldron) el.pavCauldron.classList.toggle("hidden", !hasCauldron);
    if (el.pavPill0) el.pavPill0.textContent = t("pav.held", { n: Math.round(hud[165] || 0) });
    if (el.pavPill1) el.pavPill1.textContent = t("pav.held", { n: Math.round(hud[166] || 0) });
    if (el.pavPill2) el.pavPill2.textContent = t("pav.held", { n: Math.round(hud[167] || 0) });

    const wingsRaw = Math.round(hud[191] || 0);
    const wingsTier = (wingsRaw >> 1) & 7;
    const tiers = [
      Math.round(hud[170] || 0), Math.round(hud[171] || 0), Math.round(hud[172] || 0), wingsTier,
      Math.round(hud[220] || 0), Math.round(hud[221] || 0), Math.round(hud[222] || 0), Math.round(hud[223] || 0),
    ];
    if (el.pavMatIron) el.pavMatIron.textContent = String(Math.round(hud[226] || 0));
    if (el.pavMatJade) el.pavMatJade.textContent = String(Math.round(hud[227] || 0));
    if (el.pavMatCore) el.pavMatCore.textContent = String(Math.round(hud[228] || 0));
    if (el.pavForgeCount) el.pavForgeCount.textContent = String(Math.round(hud[231] || 0));

    for (let s = 0; s < 8; s++) {
      const lv = Math.max(0, Math.min(5, tiers[s]));
      if (el.pavTiers[s]) el.pavTiers[s].textContent = `Lv ${lv} / 5`;
      const gEl = document.getElementById(`pav-grade-${s}`);
      if (gEl) {
        gEl.textContent = FORGE_GRADES[lv];
        gEl.className = `forge-grade grade-${lv}`;
      }
      if (el.pavCosts[s]) {
        if (lv >= 5) {
          el.pavCosts[s].textContent = t("forge.max");
        } else {
          const baseStCost = 18 + lv * 22;
          const stCost = hasZiLingDiscount ? Math.max(1, Math.floor((baseStCost * 3) / 4)) : baseStCost;
          const mCost = lv <= 1 ? 1 : (lv <= 3 ? 2 : 3);
          const cCost = lv <= 1 ? 0 : (lv <= 3 ? 1 : 2);
          const mLbl = (s % 2 === 0) ? t("forge.matIronShort") : t("forge.matJadeShort");
          el.pavCosts[s].textContent = cCost > 0
            ? t("forge.costCore", { stones: stCost, matCount: mCost, matLabel: mLbl, cores: cCost })
            : t("forge.costBasic", { stones: stCost, matCount: mCost, matLabel: mLbl });
        }
      }
    }

    const activeRune = Math.round(hud[229] || 0);
    const runeMask = Math.round(hud[230] || 0);
    for (let r = 1; r <= 4; r++) {
      const rCard = document.getElementById(`rune-card-${r}`);
      const rTag = document.getElementById(`rune-tag-${r}`);
      const unlocked = (runeMask & (1 << (r - 1))) !== 0;
      const equipped = activeRune === r;
      if (rCard) {
        rCard.classList.toggle("active", equipped);
        rCard.classList.toggle("unlocked", unlocked);
      }
      if (rTag) {
        rTag.classList.toggle("cleared", equipped);
        rTag.textContent = equipped ? t("rune.equipped") : (unlocked ? t("rune.free") : t("rune.cost"));
      }
    }

    const rUnlocked = [hasIce, hasCauldron, hasOrb];
    for (let r = 0; r < 3; r++) {
      if (el.pavRelics[r]) el.pavRelics[r].classList.toggle("unlocked", rUnlocked[r]);
      if (el.pavRtags[r]) {
        el.pavRtags[r].classList.toggle("cleared", rUnlocked[r]);
        el.pavRtags[r].textContent = rUnlocked[r] ? t("relic.unlocked") : t("relic.locked");
      }
    }
    if (el.pavStatCrits) el.pavStatCrits.textContent = String(Math.round(hud[179] || 0));
    if (el.pavStatDodges) el.pavStatDodges.textContent = String(Math.round(hud[178] || 0));
    if (el.pavStatParries) el.pavStatParries.textContent = String(Math.round(hud[196] || 0));
    if (el.pavStatExecs) el.pavStatExecs.textContent = String(Math.round(hud[215] || 0));

    const curSchool = Math.max(0, Math.min(2, Math.round(hud[199] || 0)));
    for (let sc = 0; sc < 3; sc++) {
      const sCard = document.getElementById(`school-card-${sc}`);
      const sTag = document.getElementById(`school-tag-${sc}`);
      if (sCard) sCard.classList.toggle("active", sc === curSchool);
      if (sTag) {
        sTag.classList.toggle("cleared", sc === curSchool);
        sTag.textContent = sc === curSchool ? t("pav.schoolActive") : t("pav.schoolPick");
      }
    }

    document.querySelectorAll("[data-sky-pick]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.skyPick) === skyPreset);
    });
    const auraCur = Math.round(hud[185] || 0);
    const auraMask = Math.round(hud[186] || 1);
    for (let a = 0; a < 5; a++) {
      const card = document.getElementById(`aura-card-${a}`);
      const tag = document.getElementById(`aura-tag-${a}`);
      const unlocked = (auraMask & (1 << a)) !== 0;
      if (card) {
        card.classList.toggle("locked", !unlocked);
        card.classList.toggle("active", unlocked && auraCur === a);
      }
      if (tag) {
        tag.textContent = !unlocked ? t(`aura.hint.${a}`) : (auraCur === a ? t("aura.equipped") : t("aura.clickEquip"));
      }
    }
    if (el.pavChests) el.pavChests.textContent = `${chestsCount} / 16`;
    if (el.pavSilverStatus) el.pavSilverStatus.textContent = silverOn ? t("pav.silverOn") : t("pav.silverOff");
  }
}
