// Calligraphic HUD Controller (Vitals, Realm, Relics, Buffs, Boss Bar, Style Rank, Cooldowns & Rebindable Keycaps)

import { t } from "../i18n.js";
import { formatKeyCode } from "../core/settings_manager.js";
import { HUD, INTERACT } from "../engine/abi_layout.js";
import {
  REALMS,
  ZONES,
  BGM_TRACKS,
  BOSS_INFO,
  BOSS_INTRO_META,
  SCHOOL_SHORT,
  STYLE_RANKS,
  NANGONG_STAGES,
  QUESTS,
  formatNotice,
  formatTimerClock,
} from "./locale_helpers.js";

const CT_DISMISS_KEY = "fanren_ct_dismissed_v1";

const SKILL_ACTION_TO_KEYBIND = {
  parry: "parry",
  execute: "execute",
  array: "skillArray",
  thunder: "skillThunder",
  bottle: "skillBottle",
  shield: "skillShield",
  cauldron: "skillCauldron",
  magnet: "skillMagnet",
  wings: "wings",
  flight: "flight",
  meditate: "meditate",
};

const PILL_INDEX_TO_KEYBIND = ["pillHeal", "pillBreak", "pillFury"];

export class HudController {
  constructor(settingsManager) {
    this.settings = settingsManager;
    this.bossIntroActive = false;
    this.lastInteractKind = 0;
    this.lastRegionId = -1;
    this._regionBannerTimer = null;
    this._cdState = new WeakMap();

    this.ctDismissed = false;
    try { this.ctDismissed = localStorage.getItem(CT_DISMISS_KEY) === "1"; } catch {}
    this.ctDone = { combo: false, lock: false, parry: false, exec: false };

    this.el = {
      titleOverlay: document.getElementById("title-overlay"),
      titleSavePill: document.getElementById("title-save-pill"),
      btnStart: document.getElementById("btn-start"),
      btnStartNew: document.getElementById("btn-start-new"),
      endOverlay: document.getElementById("end-overlay"),
      endSeal: document.getElementById("end-seal"),
      endTitle: document.getElementById("end-title"),
      endCouplet: document.getElementById("end-couplet"),
      endDesc: document.getElementById("end-desc"),
      endStats: document.getElementById("end-stats"),
      btnContinue: document.getElementById("btn-continue"),
      btnEndNgPlus: document.getElementById("btn-end-ngplus"),
      hud: document.getElementById("hud"),
      questVolBadge: document.getElementById("quest-vol-badge"),
      realmSeal: document.getElementById("realm-seal"),
      realmName: document.getElementById("realm-name"),
      realmEn: document.getElementById("realm-en"),
      swordCount: document.getElementById("sword-count"),
      hpText: document.getElementById("hp-text"),
      hpFill: document.getElementById("hp-fill"),
      hpTrail: document.getElementById("hp-trail"),
      hpBarWrap: document.getElementById("hp-bar-wrap"),
      qiText: document.getElementById("qi-text"),
      qiFill: document.getElementById("qi-fill"),
      xpText: document.getElementById("xp-text"),
      xpFill: document.getElementById("xp-fill"),
      xpBarWrap: document.getElementById("xp-bar-wrap"),
      bottleText: document.getElementById("bottle-text"),
      bottleFill: document.getElementById("bottle-fill"),
      bottleSlot: document.querySelector(".sk-bottle-slot"),
      stonesVal: document.getElementById("stones-val"),
      herbsVal: document.getElementById("herbs-val"),
      slainVal: document.getElementById("slain-val"),
      scoreVal: document.getElementById("score-val"),
      btnBreak: document.getElementById("btn-breakthrough"),
      altarPill: document.getElementById("altar-pill"),
      bossPanel: document.getElementById("boss-panel"),
      bossNameZh: document.getElementById("boss-name-zh"),
      bossNameEn: document.getElementById("boss-name-en"),
      bossPhaseTag: document.getElementById("boss-phase-tag"),
      bossFill: document.getElementById("boss-fill"),
      bossPostureFill: document.getElementById("boss-posture-fill"),
      bossPostureLbl: document.getElementById("boss-posture-lbl"),
      bossHpText: document.getElementById("boss-hp-text"),
      bossIntroBanner: document.getElementById("boss-intro-banner"),
      biSeal: document.getElementById("bi-seal"),
      biSub: document.getElementById("bi-sub"),
      biTitle: document.getElementById("bi-title"),
      biEn: document.getElementById("bi-en"),
      bossRushPill: document.getElementById("boss-rush-pill"),
      brStage: document.getElementById("br-stage"),
      brTimer: document.getElementById("br-timer"),
      brBest: document.getElementById("br-best"),
      styleRankPanel: document.getElementById("style-rank-panel"),
      srRingFill: document.getElementById("sr-ring-fill"),
      srKanji: document.getElementById("sr-kanji"),
      srTitle: document.getElementById("sr-title"),
      srBonus: document.getElementById("sr-bonus"),
      srComboDots: document.getElementById("sr-combo-dots"),
      combatTutorial: document.getElementById("combat-tutorial"),
      schoolMiniBadge: document.getElementById("school-mini-badge"),
      ngPlusBadge: document.getElementById("ng-plus-badge"),
      dTagRush: document.getElementById("d-tag-rush"),
      dTagNgPlus: document.getElementById("d-tag-ngplus"),
      slotParry: document.getElementById("slot-parry"),
      cdParry: document.getElementById("cd-parry"),
      slotExec: document.getElementById("slot-exec"),
      btnMExec: document.getElementById("btn-m-exec"),
      btnMLock: document.getElementById("btn-m-lock"),
      relic1: document.getElementById("relic-1"),
      relic2: document.getElementById("relic-2"),
      relic3: document.getElementById("relic-3"),
      buffSilver: document.getElementById("buff-silver"),
      buffFury: document.getElementById("buff-fury"),
      buffWard: document.getElementById("buff-ward"),
      buffShrine: document.getElementById("buff-shrine"),
      buffQuhun: document.getElementById("buff-quhun"),
      sealHudPill: document.getElementById("seal-hud-pill"),
      regionBanner: document.getElementById("region-discovery-banner"),
      regionBannerTitle: document.getElementById("region-banner-title"),
      regionBannerSub: document.getElementById("region-banner-sub"),
      skyMoodPill: document.getElementById("sky-mood-pill"),
      interactPrompt: document.getElementById("interact-prompt"),
      nangongModal: document.getElementById("nangong-modal"),
      nangongQuote: document.getElementById("nangong-quote"),
      nangongReq: document.getElementById("nangong-req"),
      nangongReward: document.getElementById("nangong-reward"),
      btnNangongClaim: document.getElementById("btn-nangong-claim"),
      qpill0: document.getElementById("qpill-0"),
      qpill1: document.getElementById("qpill-1"),
      qpill2: document.getElementById("qpill-2"),
      btnWingsToggle: document.getElementById("btn-wings-toggle"),
      wingsSlotName: document.getElementById("wings-slot-name"),
      wingsLvBadge: document.getElementById("wings-lv-badge"),
      slotFlightName: document.querySelector("#slot-flight .sk-name"),
      lblMDash: document.querySelector("#btn-m-dash small"),
      zonePill: document.getElementById("zone-pill"),
      zoneName: document.getElementById("zone-name"),
      zoneWave: document.getElementById("zone-wave"),
      zoneBgm: document.getElementById("zone-bgm"),
      dungeonProg: document.getElementById("dungeon-prog"),
      tribPanel: document.getElementById("trib-panel"),
      tribSub: document.getElementById("trib-sub"),
      noticeBanner: document.getElementById("notice-banner"),
      comboBadge: document.getElementById("combo-badge"),
      questZh: document.getElementById("quest-zh"),
      questEn: document.getElementById("quest-en"),
      cdArray: document.getElementById("cd-array"),
      cdThunder: document.getElementById("cd-thunder"),
      cdBottle: document.getElementById("cd-bottle"),
      cdShield: document.getElementById("cd-shield"),
      cdCauldron: document.getElementById("cd-cauldron"),
      cdMagnet: document.getElementById("cd-magnet"),
      slotFlight: document.getElementById("slot-flight"),
      slotMeditate: document.getElementById("slot-meditate"),
      btnMDescend: document.getElementById("btn-m-descend"),
      lblMJump: document.getElementById("lbl-m-jump"),
      pvpResult: document.getElementById("pvp-result"),
      fpsCrosshair: document.getElementById("fps-crosshair"),
    };

    document.getElementById("btn-ct-dismiss")?.addEventListener("click", () => {
      this.ctDismissed = true;
      try { localStorage.setItem(CT_DISMISS_KEY, "1"); } catch {}
      this.el.combatTutorial?.classList.add("hidden");
    });

    this.syncKeycapLabels();
  }

  /** Dynamically updates all HUD skill/pill/toolbar keycaps whenever the player rebinds keys in Settings. */
  syncKeycapLabels() {
    const binds = this.settings?.get("controls")?.keybinds;
    if (!binds) return;
    document.querySelectorAll(".skill-slot").forEach((slot) => {
      const act = slot.dataset.action;
      const bindName = SKILL_ACTION_TO_KEYBIND[act];
      if (!bindName || !binds[bindName]) return;
      const kEl = slot.querySelector(".sk-key");
      if (kEl) kEl.textContent = formatKeyCode(binds[bindName]);
    });
    document.querySelectorAll("[data-quick-pill]").forEach((slot) => {
      const idx = Number(slot.dataset.quickPill) | 0;
      const bindName = PILL_INDEX_TO_KEYBIND[idx];
      if (!bindName || !binds[bindName]) return;
      const kEl = slot.querySelector(".pl-key");
      if (kEl) kEl.textContent = formatKeyCode(binds[bindName]);
    });
    const pavKey = document.querySelector("#btn-pavilion .tr-key");
    if (pavKey && binds.pavilion) pavKey.textContent = formatKeyCode(binds.pavilion);
    const mapKey = document.getElementById("btn-map-expand");
    if (mapKey && binds.map) mapKey.textContent = formatKeyCode(binds.map);
  }

  refreshTitleSaveBanner(latestSlot) {
    const { titleSavePill: pill, btnStart, btnStartNew: btnNew } = this.el;
    if (!pill || !btnStart || !btnNew) return;
    if (latestSlot && latestSlot.data) {
      const sm = latestSlot.summary || {};
      const rIdx = Math.min(REALMS.length - 1, Math.max(0, Math.round(sm.realm ?? latestSlot.data[1] ?? 0)));
      const stones = Math.round(sm.stones ?? latestSlot.data[5] ?? 0);
      const clr = Math.round(sm.dungeonsCleared ?? latestSlot.data[12] ?? 0);
      const clrCnt = ((clr & 1) ? 1 : 0) + ((clr & 2) ? 1 : 0) + ((clr & 4) ? 1 : 0);
      pill.textContent = t("title.savePill", { realm: REALMS[rIdx].zh, stones, cleared: clrCnt });
      pill.classList.remove("hidden");
      btnStart.textContent = t("title.continue");
      btnNew.classList.remove("hidden");
    } else {
      pill.classList.add("hidden");
      btnStart.textContent = t("title.start");
      btnNew.classList.add("hidden");
    }
  }

  _setCd(node, sec, baseMax = 6.5) {
    if (!node) return;
    let st = this._cdState.get(node);
    if (!st) {
      st = { max: baseMax, wasOn: false };
      this._cdState.set(node, st);
    }
    if (sec > 0.08) {
      if (!st.wasOn || sec > st.max) st.max = Math.max(baseMax, sec);
      const frac = Math.max(0, Math.min(1, sec / Math.max(0.5, st.max)));
      node.style.setProperty("--cd-p", frac.toFixed(3));
      node.classList.add("on");
      node.textContent = sec >= 10 ? String(Math.ceil(sec)) : sec.toFixed(1);
      st.wasOn = true;
    } else {
      if (st.wasOn) {
        st.wasOn = false;
        st.max = baseMax;
        const slot = node.parentElement;
        if (slot) {
          slot.classList.remove("just-ready");
          void slot.offsetWidth;
          slot.classList.add("just-ready");
        }
      }
      node.classList.remove("on");
      node.style.setProperty("--cd-p", "0");
    }
  }

  update(hud, ctx) {
    const { el } = this;
    const { story, activeStoryObj, anyOverlayOrModalOpen, activeBgmTrack, onExitPointerLock } = ctx;
    const state = Math.round(hud[0]);
    const isTitle = state === 0;
    const isVictory = state === 2;
    const isDefeated = state === 3;

    el.titleOverlay?.classList.toggle("visible", isTitle);
    document.body.classList.toggle("in-game", !isTitle);
    el.endOverlay?.classList.toggle("visible", isVictory || isDefeated);
    el.hud?.classList.toggle("hidden", isTitle);

    if (isVictory || isDefeated) {
      onExitPointerLock?.();
      if (story) story.closeAllStoryOverlays();
      const ending = isVictory && story ? story.getAscensionEnding(hud) : null;
      if (el.endSeal) el.endSeal.textContent = ending ? ending.seal : (isVictory ? t("hud.endSealWin") : t("hud.endSealLose"));
      if (el.endTitle) el.endTitle.textContent = ending ? ending.headline : (isVictory ? t("hud.endTitleWin") : t("hud.endTitleLose"));
      if (el.endCouplet) {
        el.endCouplet.textContent = ending ? ending.couplet : "";
        el.endCouplet.classList.toggle("hidden", !ending);
      }
      if (el.endDesc) el.endDesc.textContent = ending ? ending.desc : (isVictory ? t("hud.endDescWin") : t("hud.endDescLose"));
      el.btnContinue?.classList.toggle("hidden", isDefeated);
      el.btnEndNgPlus?.classList.toggle("hidden", isDefeated);
      if (el.endStats) {
        el.endStats.innerHTML = `
          ${ending ? `<div>${t("hud.endStatDao")}<b>${ending.daoTitle}</b></div>` : ""}
          <div>${t("hud.endStatScore")}<b>${Math.round(hud[20])}</b></div>
          <div>${t("hud.endStatSlain")}<b>${Math.round(hud[22])}</b></div>
          <div>${t("hud.endStatParryExec")}<b>${Math.round(hud[196] || 0)} / ${Math.round(hud[215] || 0)}</b></div>
        `;
      }
    }

    const realmIdx = Math.min(REALMS.length - 1, Math.max(0, Math.round(hud[7])));
    const rInfo = REALMS[realmIdx];
    if (el.realmSeal) el.realmSeal.textContent = rInfo.seal;
    if (el.realmName) el.realmName.textContent = rInfo.zh;
    if (el.realmEn) el.realmEn.textContent = rInfo.en;
    if (el.swordCount) el.swordCount.textContent = String(Math.round(hud[8]));

    const hp = Math.max(0, hud[1]), maxHp = Math.max(1, hud[2]);
    const qi = Math.max(0, hud[3]), maxQi = Math.max(1, hud[4]);
    const xp = Math.max(0, hud[5]), xpNeed = Math.max(1, hud[6]);
    const bottle = Math.max(0, Math.min(100, hud[10]));

    const hpPct = (hp / maxHp) * 100;
    if (el.hpText) el.hpText.textContent = `${Math.round(hp)} / ${Math.round(maxHp)}`;
    if (el.hpFill) el.hpFill.style.width = `${hpPct}%`;
    if (el.hpTrail) el.hpTrail.style.width = `${hpPct}%`;
    el.hpBarWrap?.classList.toggle("low-hp", hpPct < 28);
    if (el.qiText) el.qiText.textContent = `${Math.round(qi)} / ${Math.round(maxQi)}`;
    if (el.qiFill) el.qiFill.style.width = `${(qi / maxQi) * 100}%`;
    if (el.xpText) el.xpText.textContent = realmIdx >= 9 ? t("hud.xpMax") : `${Math.round(xp)} / ${Math.round(xpNeed)}`;
    if (el.xpFill) el.xpFill.style.width = realmIdx >= 9 ? "100%" : `${Math.min(100, (xp / xpNeed) * 100)}%`;
    el.xpBarWrap?.classList.toggle("xp-ready", hud[24] >= 0.5);
    if (el.bottleText) el.bottleText.textContent = `${Math.round(bottle)}%`;
    if (el.bottleFill) el.bottleFill.style.height = `${bottle}%`;
    el.bottleSlot?.classList.toggle("bottle-full", bottle >= 99.5);

    if (el.stonesVal) el.stonesVal.textContent = String(Math.round(hud[9]));
    if (el.herbsVal) el.herbsVal.textContent = String(Math.round(hud[164] || 0));
    if (el.slainVal) el.slainVal.textContent = String(Math.round(hud[22]));
    if (el.scoreVal) el.scoreVal.textContent = String(Math.round(hud[20]));

    const relicMask = Math.round(hud[173] || 0);
    el.relic1?.classList.toggle("unlocked", (relicMask & 1) !== 0);
    el.relic2?.classList.toggle("unlocked", (relicMask & 2) !== 0);
    el.relic3?.classList.toggle("unlocked", (relicMask & 4) !== 0);

    const furySec = hud[168] || 0;
    const silverOn = (hud[183] || 0) > 0.5;
    el.buffSilver?.classList.toggle("hidden", !silverOn);
    if (el.buffFury) {
      el.buffFury.classList.toggle("hidden", furySec <= 0.1);
      if (furySec > 0.1) el.buffFury.textContent = t("hud.buffFury", { sec: Math.ceil(furySec) });
    }
    el.buffWard?.classList.toggle("hidden", (hud[169] || 0) < 0.5);
    const shrineSec = hud[HUD.SHRINE_BUFF] || 0;
    if (el.buffShrine) {
      el.buffShrine.classList.toggle("hidden", shrineSec <= 0.1);
      if (shrineSec > 0.1) el.buffShrine.textContent = t("hud.buffShrine", { sec: Math.ceil(shrineSec) });
    }
    const storyPerksHud = Math.round(hud[HUD.STORY_PERKS] || 0);
    const hasQuhunPerk = (storyPerksHud & 2) !== 0;
    if (el.buffQuhun) {
      el.buffQuhun.classList.toggle("hidden", !hasQuhunPerk);
      if (hasQuhunPerk) {
        const qCd = hud[HUD.QUHUN_CD] || 0;
        el.buffQuhun.classList.toggle("ready", qCd <= 0.1);
        el.buffQuhun.textContent = qCd <= 0.1
          ? t("hud.buffQuhunReady")
          : t("hud.buffQuhunCd", { sec: Math.ceil(qCd) });
      }
    }

    // Region Discovery Calligraphic Banner when crossing into a new biome / Starry Sea island!
    const regionId = Math.max(0, Math.min(15, Math.round(hud[HUD.REGION_ID] || 0)));
    if (!isTitle && regionId !== this.lastRegionId) {
      const prevR = this.lastRegionId;
      this.lastRegionId = regionId;
      const isNewDiscovery = story?.markRegionDiscovered ? story.markRegionDiscovered(regionId) : false;
      if (prevR >= 0 && el.regionBanner) {
        if (el.regionBannerTitle) el.regionBannerTitle.textContent = t(`region.${regionId}`);
        if (el.regionBannerSub) {
          el.regionBannerSub.textContent = isNewDiscovery
            ? `${t("hud.regionNew")} · ${t(`region.sub.${regionId}`)}`
            : t(`region.sub.${regionId}`);
        }
        el.regionBanner.classList.remove("hidden");
        el.regionBanner.classList.remove("show");
        void el.regionBanner.offsetWidth;
        el.regionBanner.classList.add("show");
        clearTimeout(this._regionBannerTimer);
        this._regionBannerTimer = setTimeout(() => {
          el.regionBanner?.classList.remove("show");
          el.regionBanner?.classList.add("hidden");
        }, 3200);
      }
    }

    // Dungeon Spirit Locks (陣眼封印) HUD Pill in Dungeons 1..3
    const curZoneNow = Math.round(hud[150] || 0);
    if (el.sealHudPill) {
      const inDungeon = curZoneNow >= 1 && curZoneNow <= 3 && !isTitle && (hud[210] || 0) < 0.5;
      el.sealHudPill.classList.toggle("hidden", !inDungeon);
      if (inDungeon) {
        const packedSeals = Math.round(hud[HUD.DUNGEON_SEALS] || 0);
        const brokenCnt = (packedSeals >> 3) & 3;
        const barrierOn = (packedSeals & 32) !== 0;
        el.sealHudPill.classList.toggle("seals-broken", !barrierOn);
        el.sealHudPill.textContent = barrierOn
          ? t("hud.sealsActive", { done: brokenCnt })
          : t("hud.sealsClear");
      }
    }

    const interactKind = Math.round(hud[180] || 0);
    this.lastInteractKind = interactKind;
    if (el.interactPrompt) {
      const showPrompt = interactKind > 0 && !anyOverlayOrModalOpen;
      el.interactPrompt.classList.toggle("hidden", !showPrompt);
      if (showPrompt) {
        const promptMap = {
          [INTERACT.NANGONG]: "hud.interactNangong",
          [INTERACT.ELDER]: "hud.interactElder",
          [INTERACT.CHEST]: "hud.interactChest",
          [INTERACT.ZILING]: "hud.interactZiling",
          [INTERACT.YUANYAO]: "hud.interactYuanyao",
          [INTERACT.QUHUN]: "hud.interactQuhun",
          [INTERACT.JIYIN]: "hud.interactJiyin",
          [INTERACT.STELE]: "hud.interactStele",
          [INTERACT.SHRINE]: "hud.interactShrine",
          [INTERACT.SEAL]: "hud.interactSeal",
          [INTERACT.LIFEIYU]: "hud.interactLifeiyu",
        };
        el.interactPrompt.textContent = t(promptMap[interactKind] || "hud.interactChest");
      }
    }

    const dayPhase = hud[187] || 0.56;
    const rainVal = hud[189] || 0;
    const chestsCount = Math.round(hud[HUD.CHESTS_TOTAL] || hud[190] || 0);
    if (el.skyMoodPill) {
      const moodTxt = curZoneNow === 5
        ? t(`region.${regionId}`)
        : rainVal > 0.3
        ? t("hud.skyRain")
        : dayPhase < 0.25 ? t("hud.skyDawn")
        : dayPhase < 0.50 ? t("hud.skyNoon")
        : dayPhase < 0.75 ? t("hud.skyDusk") : t("hud.skyNight");
      el.skyMoodPill.textContent = t("hud.skyMood", { mood: moodTxt, chests: chestsCount });
    }

    const ngStage = Math.min(3, Math.max(0, Math.round(hud[184] || 0)));
    if (el.nangongModal && !el.nangongModal.classList.contains("hidden")) {
      const info = NANGONG_STAGES[ngStage];
      if (el.nangongQuote) el.nangongQuote.textContent = info.quote;
      if (el.nangongReq) el.nangongReq.textContent = info.req;
      if (el.nangongReward) el.nangongReward.textContent = info.reward;
      if (el.btnNangongClaim) {
        el.btnNangongClaim.textContent = info.btn;
        const canClaim = ngStage === 0
          || (ngStage === 1 && (hud[22] >= 2 || hud[21] >= 2 || hud[7] >= 1))
          || (ngStage === 2 && (hud[7] >= 3 || hud[23] >= 1 || Math.round(hud[153] || 0) > 0));
        el.btnNangongClaim.disabled = !canClaim;
        el.btnNangongClaim.style.opacity = canClaim ? "1" : "0.52";
      }
    }

    const qCounts = [Math.round(hud[165] || 0), Math.round(hud[166] || 0), Math.round(hud[167] || 0)];
    [el.qpill0, el.qpill1, el.qpill2].forEach((node, idx) => {
      if (!node) return;
      node.textContent = String(qCounts[idx]);
      node.parentElement?.classList.toggle("empty", qCounts[idx] <= 0);
    });

    el.btnBreak?.classList.toggle("hidden", hud[24] < 0.5);
    const inWingOrAltar = hud[39] >= 0.5;
    el.altarPill?.classList.toggle("hidden", !inWingOrAltar);
    if (inWingOrAltar && el.altarPill) {
      const zNow = Math.round(hud[150] || 0);
      el.altarPill.textContent = zNow >= 1 && zNow <= 3 ? t("hud.altarLey") : t("hud.altarTaiji");
    }

    // Boss HP, Posture, Phase II & Boss Intro Letterbox
    const bossOn = hud[36] > 0.5;
    const bossPhase2 = bossOn && (hud[174] || 0) >= 1.5;
    const bossPosture = hud[206] || 0;
    const bossMaxPosture = Math.max(1, hud[207] || 100);
    const bossStagger = hud[208] || 0;
    el.bossPanel?.classList.toggle("hidden", !bossOn);
    el.bossPanel?.classList.toggle("phase2", bossPhase2);
    el.bossPanel?.classList.toggle("staggered", bossOn && bossStagger > 0.05);
    el.bossPhaseTag?.classList.toggle("hidden", !bossPhase2);
    if (bossOn) {
      const bKind = Math.round(hud[155] || 1);
      const bInfo = BOSS_INFO[bKind] || BOSS_INFO[1];
      if (el.bossNameZh) el.bossNameZh.textContent = bInfo.zh;
      if (el.bossNameEn) el.bossNameEn.textContent = bInfo.en;
      const bhp = Math.max(0, hud[37]), bmax = Math.max(1, hud[38]);
      if (el.bossFill) el.bossFill.style.width = `${(bhp / bmax) * 100}%`;
      if (el.bossHpText) el.bossHpText.textContent = `${Math.round(bhp)} / ${Math.round(bmax)}`;
      const posPct = bossStagger > 0.05 ? 100 : Math.min(100, (bossPosture / bossMaxPosture) * 100);
      if (el.bossPostureFill) el.bossPostureFill.style.width = `${posPct.toFixed(1)}%`;
      if (el.bossPostureLbl) el.bossPostureLbl.textContent = bossStagger > 0.05 ? t("hud.bossPostureExec") : t("hud.bossPosturePct", { pct: Math.round(posPct) });
    }

    const bIntroTimer = hud[204] || 0;
    const bIntroKind = Math.round(hud[205] || 0);
    this.bossIntroActive = bIntroTimer > 0.05 && bIntroKind > 0 && !isTitle;
    document.body.classList.toggle("boss-intro-cinematic", this.bossIntroActive);
    if (this.bossIntroActive && story && story.isDialogueOrCardOpen()) {
      story.closeAllStoryOverlays();
    }
    if (el.bossIntroBanner) {
      el.bossIntroBanner.classList.toggle("hidden", !this.bossIntroActive);
      if (this.bossIntroActive) {
        const meta = BOSS_INTRO_META[bIntroKind] || BOSS_INTRO_META[1];
        if (el.biSeal) el.biSeal.textContent = meta.seal;
        if (el.biSub) el.biSub.textContent = meta.sub;
        if (el.biTitle) el.biTitle.textContent = meta.zh;
        if (el.biEn) el.biEn.textContent = meta.en;
      }
    }

    // Boss Rush & NG+ (6 Sovereigns)
    const rushOn = (hud[210] || 0) > 0.5;
    const rushStage = Math.max(1, Math.min(6, Math.round(hud[211] || 1)));
    const rushTimer = hud[212] || 0;
    const rushBest = hud[213] || 0;
    const ngCycle = Math.round(hud[214] || 0);
    if (el.bossRushPill) {
      el.bossRushPill.classList.toggle("hidden", !rushOn);
      if (rushOn) {
        if (el.brStage) el.brStage.textContent = t("hud.brStage", { stage: rushStage });
        if (el.brTimer) el.brTimer.textContent = formatTimerClock(rushTimer);
        if (el.brBest) {
          el.brBest.classList.toggle("hidden", rushBest <= 0.1);
          if (rushBest > 0.1) el.brBest.textContent = t("hud.brBest", { time: formatTimerClock(rushBest) });
        }
      }
    }
    if (el.dTagRush) {
      el.dTagRush.textContent = rushBest > 0.1 ? t("hud.brBest", { time: formatTimerClock(rushBest) }) : t("hud.brEndgame");
      el.dTagRush.classList.toggle("cleared", rushBest > 0.1);
    }
    if (el.dTagNgPlus) el.dTagNgPlus.textContent = t("hud.ngCycle", { cycle: ngCycle + 1 });
    if (el.ngPlusBadge) {
      el.ngPlusBadge.classList.toggle("hidden", ngCycle <= 0);
      if (ngCycle > 0) el.ngPlusBadge.textContent = `NG+${ngCycle}`;
    }
    const curSchoolHud = Math.max(0, Math.min(2, Math.round(hud[199] || 0)));
    if (el.schoolMiniBadge) el.schoolMiniBadge.textContent = SCHOOL_SHORT[curSchoolHud] || SCHOOL_SHORT[0];

    // Style Rank Stamp & 4-Hit Combo Dots
    const styleScore = hud[197] || 0;
    const styleRank = Math.max(0, Math.min(4, Math.round(hud[198] || 0)));
    const comboStep = Math.round(hud[193] || 0);
    if (el.styleRankPanel) {
      const showRank = !isTitle && !this.bossIntroActive && !anyOverlayOrModalOpen && styleScore > 8;
      el.styleRankPanel.classList.toggle("hidden", !showRank);
      if (showRank) {
        const sr = STYLE_RANKS[styleRank] || STYLE_RANKS[0];
        el.styleRankPanel.className = `style-rank-panel rank-${styleRank}`;
        if (el.srKanji) el.srKanji.textContent = sr.kanji;
        if (el.srTitle) el.srTitle.textContent = sr.title;
        if (el.srBonus) el.srBonus.textContent = sr.bonus;
        const pctRing = Math.max(0, Math.min(1, styleScore / 1000));
        if (el.srRingFill) el.srRingFill.setAttribute("stroke-dashoffset", String((188.5 * (1 - pctRing)).toFixed(1)));
        el.srComboDots?.querySelectorAll("i").forEach((dot) => {
          dot.classList.toggle("lit", Number(dot.dataset.cstep) <= comboStep);
        });
      }
    }

    this._setCd(el.cdParry, hud[195] || 0, 0.85);
    el.slotParry?.classList.toggle("parry-active", (hud[194] || 0) > 0.02);
    const execReady = (hud[209] ?? -1) >= 0;
    el.slotExec?.classList.toggle("hidden", !execReady);
    el.btnMExec?.classList.toggle("hidden", !execReady);
    const isLockedOn = (hud[192] ?? -1) >= 0;
    el.btnMLock?.classList.toggle("locked", isLockedOn);

    if (el.combatTutorial) {
      if (comboStep >= 3) this.ctDone.combo = true;
      if (isLockedOn) this.ctDone.lock = true;
      if ((hud[196] || 0) >= 1) this.ctDone.parry = true;
      if ((hud[215] || 0) >= 1) this.ctDone.exec = true;
      const allDone = this.ctDone.combo && this.ctDone.lock && this.ctDone.parry && this.ctDone.exec;
      const showCt = !isTitle && !this.ctDismissed && !allDone && !this.bossIntroActive && !anyOverlayOrModalOpen;
      el.combatTutorial.classList.toggle("hidden", !showCt);
      if (showCt) {
        const setRow = (id, done) => {
          const row = document.getElementById(id);
          if (!row) return;
          row.classList.toggle("done", done);
          const chk = row.querySelector(".ct-chk");
          if (chk) chk.textContent = done ? "✓" : "○";
        };
        setRow("ct-combo", this.ctDone.combo);
        setRow("ct-lock", this.ctDone.lock);
        setRow("ct-parry", this.ctDone.parry);
        setRow("ct-exec", this.ctDone.exec);
      }
    }

    const curZone = Math.round(hud[150] || 0);
    const curWave = Math.round(hud[151] || 0);
    const remEnemies = Math.round(hud[152] || 0);
    const clearedMask = Math.round(hud[153] || 0);
    const desiredTrack = Math.round(hud[154] || 0);
    const clearedCount = ((clearedMask & 1) ? 1 : 0) + ((clearedMask & 2) ? 1 : 0) + ((clearedMask & 4) ? 1 : 0);
    if (el.dungeonProg) el.dungeonProg.textContent = `${clearedCount}/3`;
    if (el.zonePill) {
      el.zonePill.classList.toggle("hidden", curZone === 0 || curZone === 4 || rushOn);
      if (curZone > 0 && curZone !== 4) {
        const zInfo = ZONES[Math.min(curZone, ZONES.length - 1)];
        const tInfo = BGM_TRACKS[activeBgmTrack >= 0 ? activeBgmTrack : desiredTrack] || BGM_TRACKS[0];
        if (el.zoneName) el.zoneName.textContent = zInfo.zh;
        if (el.zoneWave) {
          el.zoneWave.textContent = curZone === 5
            ? t(`region.${regionId}`)
            : (curWave >= 4 ? t("hud.zoneWaveDone") : t("hud.zoneWaveActive", { wave: curWave, rem: remEnemies }));
        }
        if (el.zoneBgm) el.zoneBgm.textContent = `♪ ${tInfo}`;
      }
    }

    for (const z of [0, 5, 1, 2, 3]) {
      const row = document.querySelector(`[data-zone-card="${z}"]`);
      if (row) row.classList.toggle("active-zone", z === curZone);
      if (z >= 1 && z <= 3) {
        const tag = document.getElementById(`d-tag-${z}`);
        const isClr = (clearedMask & (1 << (z - 1))) !== 0;
        if (tag) {
          tag.classList.toggle("cleared", isClr);
          tag.textContent = isClr ? t("zone.cleared") : t(`zone.tag.${z}`);
        }
      }
    }

    const tribOn = hud[25] > 0.5;
    el.tribPanel?.classList.toggle("hidden", !tribOn);
    if (tribOn && el.tribSub) {
      el.tribSub.textContent = t("hud.tribSub", { left: Math.max(0, Math.round(hud[27] - hud[26])) });
    }

    const noticeCode = Math.round(hud[30]);
    const noticeVal = Math.round(hud[31]);
    const pvpResultVisible = el.pvpResult && !el.pvpResult.classList.contains("hidden");
    if (el.noticeBanner) {
      if (noticeCode > 0 && hud[32] > 0.05 && !pvpResultVisible) {
        el.noticeBanner.textContent = formatNotice(noticeCode, noticeVal);
        el.noticeBanner.classList.remove("hidden");
      } else {
        el.noticeBanner.classList.add("hidden");
      }
    }

    const combo = Math.round(hud[19]);
    if (el.comboBadge) {
      if (combo >= 2) {
        el.comboBadge.textContent = t("hud.combo", { combo });
        el.comboBadge.classList.remove("hidden");
      } else {
        el.comboBadge.classList.add("hidden");
      }
    }

    if (activeStoryObj) {
      if (el.questVolBadge) el.questVolBadge.textContent = activeStoryObj.badge;
      if (el.questZh) el.questZh.textContent = activeStoryObj.zh;
      if (el.questEn) el.questEn.textContent = activeStoryObj.zh;
    } else {
      const qIdx = Math.min(QUESTS.length - 1, Math.max(0, Math.round(hud[28])));
      if (el.questZh) el.questZh.textContent = QUESTS[qIdx].zh;
      if (el.questEn) el.questEn.textContent = QUESTS[qIdx].en;
    }

    this._setCd(el.cdArray, hud[14], 6.5);
    this._setCd(el.cdThunder, hud[15], 5.0);
    this._setCd(el.cdBottle, hud[16], Math.max(3.0, 7.0 - Math.round(hud[171] || 0) * 0.8));

    const wingsPacked = Math.round(hud[191] || 0);
    const wingsActive = (wingsPacked & 1) !== 0;
    const wingsLv = (wingsPacked >> 1) & 7;
    if (el.btnWingsToggle) {
      el.btnWingsToggle.classList.toggle("active", wingsActive);
      el.btnWingsToggle.title = wingsActive
        ? t("hud.wingsTipOn", { lv: wingsLv > 0 ? ` (Lv${wingsLv})` : "" })
        : t("hud.wingsTipOff");
    }
    if (el.wingsSlotName) el.wingsSlotName.textContent = wingsActive ? t("hud.wingsOn") : t("hud.wingsOff");
    if (el.wingsLvBadge) {
      el.wingsLvBadge.classList.toggle("hidden", wingsLv <= 0);
      if (wingsLv > 0) el.wingsLvBadge.textContent = `Lv${wingsLv}`;
    }
    if (el.slotFlightName) el.slotFlightName.textContent = t("hud.flightWings");
    if (el.lblMDash) el.lblMDash.textContent = wingsActive ? t("hud.mDashWings") : t("hud.mDash");

    this._setCd(el.cdShield, hud[17], Math.max(5.5, 10.0 - Math.round(hud[172] || 0) * 0.8));
    this._setCd(el.cdCauldron, hud[224] || 0, Math.max(5.0, 9.0 - Math.round(hud[220] || 0) * 0.7));
    this._setCd(el.cdMagnet, hud[225] || 0, Math.max(4.8, 8.5 - Math.round(hud[221] || 0) * 0.65));

    const isFlying = hud[11] > 0.5;
    el.slotFlight?.classList.toggle("active-toggle", isFlying);
    el.slotMeditate?.classList.toggle("active-toggle", hud[12] > 0.5);
    el.btnMDescend?.classList.toggle("hidden", !isFlying);
    if (el.lblMJump) el.lblMJump.textContent = isFlying ? t("hud.mJumpUp") : t("hud.mJump");
    el.fpsCrosshair?.classList.toggle("firing", (hud[40] || 0) > 0.05);
  }
}
