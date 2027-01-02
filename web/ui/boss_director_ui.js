// Modular Sovereign Boss Encounter & Telegraph Director UI
// Drives:
//  - Sovereign HP, Posture, Phase II Enrage Badge & Signature Move Pattern Pill
//  - Live Central Parryable (Gold-Jade) / Unblockable (Crimson Seal) / Ground AoE / Stagger Telegraph Bar
//  - Boss Intro Calligraphy Card with GameRegistry boss metadata

import { t } from "../i18n.js";
import { HUD, TELEGRAPH } from "../engine/abi_layout.js";
import { formatKeyCode } from "../core/settings_manager.js";

export class BossDirectorUI {
  constructor(settingsManager, registry, bus = null) {
    this.settings = settingsManager;
    this.registry = registry;
    this.bus = bus;

    this.teleRoot = document.getElementById("boss-telegraph-hud");
    this.teleIcon = document.getElementById("boss-tele-icon");
    this.teleLabel = document.getElementById("boss-tele-label");
    this.teleFill = document.getElementById("boss-tele-fill");
    this.patPill = document.getElementById("boss-pattern-pill");
    this._lastTeleKind = -1;
    this._lastPhase = 1;
  }

  update(hud) {
    const isPlaying = Math.round(hud[HUD.STATE]) === 1;
    const bossActive = isPlaying && hud[HUD.BOSS_ACTIVE] > 0.5;
    const bossPhase = Math.round(hud[HUD.BOSS_PHASE] || 1);
    const teleKind = Math.round(hud[HUD.BOSS_TELEGRAPH_KIND] || 0);
    const teleProg = Math.max(0, Math.min(1, hud[HUD.BOSS_TELEGRAPH_PROG] || 0));
    const patId = Math.round(hud[HUD.BOSS_PATTERN] || 0);

    // Emit phase change event cleanly for other modules (e.g. story whispers / analytics)
    if (bossActive && bossPhase !== this._lastPhase) {
      this._lastPhase = bossPhase;
      if (this.bus) this.bus.emit("boss:phaseChanged", { phase: bossPhase, uiId: Math.round(hud[HUD.BOSS_UI_KIND] || 1) });
    } else if (!bossActive) {
      this._lastPhase = 1;
    }

    // Signature Pattern Pill beside Boss Name
    if (this.patPill) {
      if (bossActive && patId >= 2 && patId <= 7) {
        this.patPill.textContent = t(`bossPat.${patId}`);
        this.patPill.classList.remove("hidden");
      } else {
        this.patPill.classList.add("hidden");
      }
    }

    // Central Boss Telegraph Bar & Action Callout
    if (!this.teleRoot) return;
    if (!isPlaying || teleKind === TELEGRAPH.NONE) {
      if (this._lastTeleKind !== TELEGRAPH.NONE) {
        this.teleRoot.classList.add("hidden");
        this._lastTeleKind = TELEGRAPH.NONE;
      }
      return;
    }

    this.teleRoot.classList.remove("hidden", "tele-parry", "tele-unblockable", "tele-aoe", "tele-stagger");
    const binds = this.settings?.get("controls")?.keybinds || {};
    const parryKey = formatKeyCode(binds.parry || "KeyQ");
    const dashKey = formatKeyCode(binds.dash || "ShiftLeft");
    const execKey = formatKeyCode(binds.execute || "KeyE");

    if (teleKind === TELEGRAPH.PARRYABLE) {
      this.teleRoot.classList.add("tele-parry");
      if (this.teleIcon) this.teleIcon.textContent = "✦";
      if (this.teleLabel) this.teleLabel.textContent = t("tele.parry", { key: parryKey });
    } else if (teleKind === TELEGRAPH.UNBLOCKABLE) {
      this.teleRoot.classList.add("tele-unblockable");
      if (this.teleIcon) this.teleIcon.textContent = "⚠";
      if (this.teleLabel) this.teleLabel.textContent = t("tele.unblockable", { key: dashKey });
    } else if (teleKind === TELEGRAPH.AOE) {
      this.teleRoot.classList.add("tele-aoe");
      if (this.teleIcon) this.teleIcon.textContent = "◈";
      const patLabel = patId >= 2 && patId <= 7 ? t(`bossPat.${patId}`) : t("tele.aoeDefault");
      if (this.teleLabel) this.teleLabel.textContent = t("tele.aoe", { pattern: patLabel, key: dashKey });
    } else if (teleKind === TELEGRAPH.STAGGER) {
      this.teleRoot.classList.add("tele-stagger");
      if (this.teleIcon) this.teleIcon.textContent = "⚔";
      if (this.teleLabel) this.teleLabel.textContent = t("tele.stagger", { key: execKey });
    }

    if (this.teleFill) {
      this.teleFill.style.width = `${Math.round(teleProg * 100)}%`;
    }
    this._lastTeleKind = teleKind;
  }
}
