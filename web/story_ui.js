// 《凡人修仙傳 · 黃楓血禁》 七卷劇情引擎：破框半身立繪劇院、側翼竹簡抉擇、水墨神識傳音、
// 六大奇遇支線、三重仙緣羈絆、十六枚古修玉簡、十二座古碑與五分頁仙途卷宗 [N]
import { t, onLocaleChange } from "./i18n.js";
import { HUD, PERK } from "./engine/abi_layout.js";
import {
  STORY_STORAGE_KEY,
  CHARACTERS,
  STORY_VOLUMES,
  SIDE_QUESTS,
  COMPANION_BONDS,
  STORY_SCENES,
  JADE_SLIPS,
  ANCIENT_STELES,
  STORY_WHISPERS,
  resolveStoryObjective,
  buildNpcConversation,
  resolveAscensionEnding,
} from "./story_data.js";

const CAST_ORDER = [
  "hanli", "nangong", "lihuayuan", "yinyue", "ziling", "yuanyao", "lifeiyu",
  "quhun", "mojiaowang", "wentianren", "jiyin", "xuangu", "xueyan", "leijiao",
];
const getVolKanji = (i) => t(`story.volKanji.${i}`);
const getSlipKanji = (i) => t(`story.slipKanji.${i}`);

function countBits(mask, bits = 16) {
  let c = 0;
  for (let i = 0; i < bits; i++) if ((mask & (1 << i)) !== 0) c++;
  return c;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPortraitImg(char, cls = "story-portrait-img", faceCrop = false) {
  if (!char || !char.portraitSrc) return "";
  const style = faceCrop
    ? `style="--face-pos:${char.facePos || "50% 35%"};--face-zoom:${char.faceZoom || 1.36}"`
    : "";
  return `<img class="${cls}" src="${char.portraitSrc}" alt="${escapeHtml(char.name)}" draggable="false" decoding="async" ${style} />`;
}

function defaultChronicle() {
  return {
    version: 2,
    currentVolume: 1,
    completedScenes: [],
    choices: {},
    dao: { cautious: 0, sword: 0, bond: 0 },
    sideQuests: {
      sq_lifeiyu: false,
      sq_quhun: false,
      sq_ziling: false,
      sq_yuanyao: false,
      sq_jiyin: false,
      sq_skytrial: false,
    },
    bonds: {
      nangong: 0,
      yinyue: 0,
      ziling: 0,
    },
    perksMask: 0,
    discoveredRegions: [0],
    stelesReadMask: 0,
    flags: {
      talkedNangong: false,
      talkedLi: false,
      talkedZiling: false,
      talkedYuanyao: false,
      talkedQuhun: false,
      talkedJiyin: false,
      talkedLifeiyu: false,
      defeatedWen: false,
      defeatedJiyin: false,
      whispersSeen: {},
    },
  };
}

function normalizeChronicle(parsed) {
  const base = defaultChronicle();
  if (!parsed || typeof parsed !== "object") return base;
  const sqSrc = parsed.sideQuests && typeof parsed.sideQuests === "object" ? parsed.sideQuests : {};
  const bSrc = parsed.bonds && typeof parsed.bonds === "object" ? parsed.bonds : {};
  const disc = Array.isArray(parsed.discoveredRegions)
    ? Array.from(new Set(parsed.discoveredRegions.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 0 && n < 16)))
    : [0];
  if (!disc.includes(0)) disc.unshift(0);

  // Smoothly migrate v1 (5 volumes) saves into v2 (7 volumes)
  let vol = Math.min(7, Math.max(1, Number(parsed.currentVolume) || 1));
  if ((Number(parsed.version) || 1) < 2 && vol >= 2) {
    // Old v2 (Frost) -> v4, v3 (Abyss) -> v5, v4 (Tomb) -> v6, v5 (Ascension) -> v7
    vol = Math.min(7, vol + 2);
  }

  const sideQuests = {
    sq_lifeiyu: Boolean(sqSrc.sq_lifeiyu),
    sq_quhun: Boolean(sqSrc.sq_quhun),
    sq_ziling: Boolean(sqSrc.sq_ziling),
    sq_yuanyao: Boolean(sqSrc.sq_yuanyao),
    sq_jiyin: Boolean(sqSrc.sq_jiyin),
    sq_skytrial: Boolean(sqSrc.sq_skytrial),
  };

  let perksMask = Number(parsed.perksMask) || 0;
  for (const sq of SIDE_QUESTS) {
    if (sideQuests[sq.id]) perksMask |= sq.perkBit;
  }

  return {
    version: 2,
    currentVolume: vol,
    completedScenes: Array.isArray(parsed.completedScenes) ? parsed.completedScenes.slice(0, 64) : [],
    choices: parsed.choices && typeof parsed.choices === "object" ? { ...parsed.choices } : {},
    dao: {
      cautious: Number(parsed.dao?.cautious) || 0,
      sword: Number(parsed.dao?.sword) || 0,
      bond: Number(parsed.dao?.bond) || 0,
    },
    sideQuests,
    bonds: {
      nangong: Math.min(3, Math.max(0, Number(bSrc.nangong) || 0)),
      yinyue: Math.min(3, Math.max(0, Number(bSrc.yinyue) || 0)),
      ziling: Math.min(3, Math.max(0, Number(bSrc.ziling) || 0)),
    },
    perksMask: perksMask & 63,
    discoveredRegions: disc,
    stelesReadMask: Number(parsed.stelesReadMask) || 0,
    flags: {
      talkedNangong: Boolean(parsed.flags?.talkedNangong),
      talkedLi: Boolean(parsed.flags?.talkedLi),
      talkedZiling: Boolean(parsed.flags?.talkedZiling),
      talkedYuanyao: Boolean(parsed.flags?.talkedYuanyao),
      talkedQuhun: Boolean(parsed.flags?.talkedQuhun),
      talkedJiyin: Boolean(parsed.flags?.talkedJiyin),
      talkedLifeiyu: Boolean(parsed.flags?.talkedLifeiyu),
      defeatedWen: Boolean(parsed.flags?.defeatedWen),
      defeatedJiyin: Boolean(parsed.flags?.defeatedJiyin),
      whispersSeen: parsed.flags?.whispersSeen && typeof parsed.flags?.whispersSeen === "object"
        ? { ...parsed.flags.whispersSeen }
        : {},
    },
  };
}

function loadChronicle() {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (!raw) return defaultChronicle();
    return normalizeChronicle(JSON.parse(raw));
  } catch {
    return defaultChronicle();
  }
}

export class StoryController {
  constructor(hooks) {
    this.hooks = hooks; // { audio, grantReward, setStoryPerks, spawnRival, fastTravel, saveNow, exitPointerLock, syncFpsUi, closeOtherModals, openPavilion, claimNangong, triggerInkPulse }
    this.chronicle = loadChronicle();
    this.lastHud = null;

    // Live runtime tracking for organic triggers
    this.prevState = -1;
    this.prevZone = 0;
    this.prevBossKind = 0;
    this.prevBossPhase = 0;
    this.prevBossesSlain = -1;
    this.prevClearedMask = -1;
    this.prevChestsMask = -1;
    this.prevSkyRingsMask = -1;
    this.prevRealm = -1;
    this.prevTrib = 0;
    this.prevNoticeCode = 0;
    this.pendingScenes = [];
    this.delayUntil = 0;

    // Active UI state
    this.chapterCardTimer = null;
    this.chapterCardCallback = null;
    this.activeScene = null;
    this.lastDlgSpeaker = null;
    this.typingFull = "";
    this.typingShown = 0;
    this.typingTimer = null;
    this.whisperTimer = null;
    this.chronicleTab = "volumes";
    this.selectedChronVol = this.chronicle.currentVolume || 1;
    this.showcaseCharId = null;

    // DOM elements
    this.dom = {
      chapterCard: document.getElementById("chapter-card"),
      chapterNum: document.getElementById("chapter-card-num"),
      chapterTitle: document.getElementById("chapter-card-title"),
      chapterCouplet1: document.getElementById("chapter-card-c1"),
      chapterCouplet2: document.getElementById("chapter-card-c2"),
      chapterEn: document.getElementById("chapter-card-en"),

      dlgWrap: document.getElementById("story-dialogue"),
      dlgStage: document.querySelector("#story-dialogue .story-stage"),
      dlgPortraitStage: document.getElementById("story-dlg-portrait-stage"),
      dlgPortrait: document.getElementById("story-dlg-portrait"),
      dlgSeal: document.getElementById("story-dlg-seal"),
      dlgName: document.getElementById("story-dlg-name"),
      dlgRole: document.getElementById("story-dlg-role"),
      dlgTag: document.getElementById("story-dlg-tag"),
      dlgText: document.getElementById("story-dlg-text"),
      dlgChoices: document.getElementById("story-dlg-choices"),
      dlgNext: document.getElementById("story-dlg-next"),
      dlgSkip: document.getElementById("story-dlg-skip"),

      whisperWrap: document.getElementById("story-whisper"),
      whisperPortrait: document.getElementById("story-whisper-portrait"),
      whisperSpeaker: document.getElementById("story-whisper-speaker"),
      whisperText: document.getElementById("story-whisper-text"),

      chronicleModal: document.getElementById("chronicle-modal"),
      chronicleBody: document.getElementById("chronicle-body"),
      chronicleShowcase: document.getElementById("chronicle-showcase"),
      chronicleVolBadge: document.getElementById("chronicle-vol-badge"),
      chronicleDaoCautious: document.getElementById("chronicle-dao-c"),
      chronicleDaoSword: document.getElementById("chronicle-dao-s"),
      chronicleDaoMarker: document.getElementById("chronicle-dao-marker"),
      chronicleDaoVerdict: document.getElementById("chronicle-dao-verdict"),
      chronicleQuestsCount: document.getElementById("chronicle-quests-count"),
      chronicleBondsCount: document.getElementById("chronicle-bonds-count"),
      chronicleSlipsCount: document.getElementById("chronicle-slips-count"),
      chronicleCastCount: document.getElementById("chronicle-cast-count"),
    };

    this._bindEvents();
    this._preloadPortraits();
    this.hooks.setStoryPerks?.(this.chronicle.perksMask || 0);
    onLocaleChange(() => this.refreshLocale());
  }

  refreshLocale() {
    if (this.dom.chronicleModal && !this.dom.chronicleModal.classList.contains("hidden")) {
      this.renderChronicle();
      if (this.showcaseCharId) this.openShowcase(this.showcaseCharId);
    }
    if (this.activeScene && this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden")) {
      if (this.activeScene.steleId !== undefined) {
        const st = ANCIENT_STELES[this.activeScene.steleId];
        if (st) {
          this.activeScene.title = `${st.region} · ${st.title}`;
          this.activeScene.lines = [{ speaker: st.speaker, text: st.text }];
          this._renderDialogueLine();
        }
      } else if (this.activeScene.npcMode && this.activeScene.npcId && this.lastHud) {
        const convo = buildNpcConversation(this.activeScene.npcId, this.lastHud, this.chronicle);
        this.activeScene.title = convo.title;
        this.activeScene.lines = [{ speaker: convo.speaker, text: convo.text }];
        this.activeScene.npcActions = convo.actions;
        this._renderDialogueLine();
      } else if (STORY_SCENES[this.activeScene.id]) {
        const sc = STORY_SCENES[this.activeScene.id];
        this.activeScene.title = sc.title;
        if (this.activeScene.idx < sc.lines.length) {
          this.activeScene.lines = sc.lines.map((l) => ({ ...l }));
        }
        if (Array.isArray(sc.choices)) this.activeScene.choices = sc.choices;
        this._renderDialogueLine();
      }
    }
    if (this.activeChapterVol && this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden")) {
      const vObj = STORY_VOLUMES[Math.min(STORY_VOLUMES.length - 1, Math.max(0, this.activeChapterVol - 1))];
      if (vObj) {
        if (this.dom.chapterNum) this.dom.chapterNum.textContent = vObj.numeral;
        if (this.dom.chapterTitle) this.dom.chapterTitle.textContent = vObj.title;
        if (this.dom.chapterCouplet1) this.dom.chapterCouplet1.textContent = vObj.couplet[0] || "";
        if (this.dom.chapterCouplet2) this.dom.chapterCouplet2.textContent = vObj.couplet[1] || "";
        if (this.dom.chapterEn) this.dom.chapterEn.textContent = vObj.en || "";
      }
    }
  }

  _preloadPortraits() {
    for (const id of CAST_ORDER) {
      const src = CHARACTERS[id]?.portraitSrc;
      if (!src) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    }
  }

  _bindEvents() {
    if (this.dom.chapterCard) {
      this.dom.chapterCard.addEventListener("click", () => this.finishChapterCard());
    }
    if (this.dom.dlgNext) {
      this.dom.dlgNext.addEventListener("click", (e) => {
        e.stopPropagation();
        this.advanceDialogue();
      });
    }
    if (this.dom.dlgSkip) {
      this.dom.dlgSkip.addEventListener("click", (e) => {
        e.stopPropagation();
        this.skipDialogue();
      });
    }
    if (this.dom.dlgWrap) {
      this.dom.dlgWrap.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        if (!this.activeScene) return;
        const showingChoices = this.dom.dlgChoices && !this.dom.dlgChoices.classList.contains("hidden");
        if (!showingChoices || this.typingShown < this.typingFull.length) {
          this.advanceDialogue();
        }
      });
    }
    if (this.dom.whisperWrap) {
      this.dom.whisperWrap.addEventListener("click", () => this.hideWhisper());
    }
    if (this.dom.chronicleShowcase) {
      this.dom.chronicleShowcase.addEventListener("click", (e) => {
        if (e.target === this.dom.chronicleShowcase) this.closeShowcase();
      });
    }
    document.querySelectorAll("[data-chron-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.closeShowcase();
        this.chronicleTab = btn.dataset.chronTab || "volumes";
        document.querySelectorAll("[data-chron-tab]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.renderChronicle();
      });
    });
  }

  saveChronicle() {
    try {
      localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(this.chronicle));
    } catch {}
  }

  restoreChronicle(saved) {
    if (!saved || typeof saved !== "object") return;
    this.chronicle = normalizeChronicle(saved);
    this.selectedChronVol = this.chronicle.currentVolume;
    this.hooks.setStoryPerks?.(this.chronicle.perksMask || 0);
    this.saveChronicle();
    if (this.dom.chronicleModal && !this.dom.chronicleModal.classList.contains("hidden")) {
      this.renderChronicle();
    }
  }

  resetChronicle() {
    this.chronicle = defaultChronicle();
    this.pendingScenes = [];
    this.prevState = -1;
    this.prevBossesSlain = -1;
    this.prevClearedMask = -1;
    this.prevChestsMask = -1;
    this.prevSkyRingsMask = -1;
    this.prevRealm = -1;
    this.hooks.setStoryPerks?.(0);
    this.closeAllStoryOverlays();
    try { localStorage.removeItem(STORY_STORAGE_KEY); } catch {}
  }

  markRegionDiscovered(regionId) {
    const rid = Math.round(regionId);
    if (rid < 0 || rid >= 16) return false;
    if (!Array.isArray(this.chronicle.discoveredRegions)) this.chronicle.discoveredRegions = [0];
    if (!this.chronicle.discoveredRegions.includes(rid)) {
      this.chronicle.discoveredRegions.push(rid);
      this.saveChronicle();
      return true;
    }
    return false;
  }

  completeSideQuest(sqId, opts = {}) {
    const sq = SIDE_QUESTS.find((q) => q.id === sqId);
    if (!sq) return false;
    const alreadyDone = Boolean(this.chronicle.sideQuests[sqId]);
    this.chronicle.sideQuests[sqId] = true;
    this.chronicle.perksMask = (this.chronicle.perksMask | sq.perkBit) & 127;
    this.hooks.setStoryPerks?.(this.chronicle.perksMask);
    if (!alreadyDone) {
      if (opts.dao) {
        this.chronicle.dao.cautious += opts.dao.cautious || 0;
        this.chronicle.dao.sword += opts.dao.sword || 0;
        this.chronicle.dao.bond += opts.dao.bond || 0;
      }
      if (opts.reward) {
        this.hooks.grantReward?.(opts.reward);
      }
      if (sqId === "sq_ziling") {
        this.chronicle.bonds.ziling = Math.max(this.chronicle.bonds.ziling || 0, 2);
      }
      this._playTone("choice");
      this.saveChronicle();
      this.hooks.saveNow?.(true);
    }
    return true;
  }

  isBlockingOpen() {
    const chOpen = this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden");
    const dlgOpen = this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden");
    const crOpen = this.dom.chronicleModal && !this.dom.chronicleModal.classList.contains("hidden");
    return Boolean(chOpen || dlgOpen || crOpen);
  }

  isDialogueOrCardOpen() {
    const chOpen = this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden");
    const dlgOpen = this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden");
    return Boolean(chOpen || dlgOpen);
  }

  closeAllStoryOverlays() {
    this.finishChapterCard(true);
    this.closeDialogue(true);
    this.closeChronicle();
  }

  _playTone(kind = "tick") {
    const audio = this.hooks.audio;
    if (!audio || !audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    if (ctx.state === "suspended") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === "chapter") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(293.66, now);
      osc.frequency.exponentialRampToValueAtTime(292.0, now + 1.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.3);
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = "sine";
      o2.frequency.setValueAtTime(440.0, now);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.055, now + 0.04);
      g2.gain.exponentialRampToValueAtTime(0.0006, now + 1.1);
      o2.connect(g2);
      g2.connect(ctx.destination);
      o2.start(now);
      o2.stop(now + 1.15);
      return;
    }
    if (kind === "choice") {
      [587.33, 880.0].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(freq, now + i * 0.06);
        g.gain.setValueAtTime(0.001, now + i * 0.06);
        g.gain.linearRampToValueAtTime(0.065, now + i * 0.06 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.42);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.06);
        o.stop(now + i * 0.06 + 0.45);
      });
      return;
    }
    if (kind === "whisper") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(739.99, now);
      osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }
    const penta = [587.33, 659.25, 739.99, 880.0, 987.77];
    osc.type = "triangle";
    osc.frequency.setValueAtTime(penta[Math.floor(Math.random() * penta.length)], now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0007, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // ---- Volume Title Card ----
  showChapterCard(volNum, onDone) {
    const v = STORY_VOLUMES[Math.min(STORY_VOLUMES.length - 1, Math.max(0, volNum - 1))];
    if (!this.dom.chapterCard || !v) {
      if (onDone) onDone();
      return;
    }
    this.closeChronicle();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    this.activeChapterVol = volNum;
    this.chapterCardCallback = onDone || null;
    if (this.dom.chapterNum) this.dom.chapterNum.textContent = v.numeral;
    if (this.dom.chapterTitle) this.dom.chapterTitle.textContent = v.title;
    if (this.dom.chapterCouplet1) this.dom.chapterCouplet1.textContent = v.couplet[0] || "";
    if (this.dom.chapterCouplet2) this.dom.chapterCouplet2.textContent = v.couplet[1] || "";
    if (this.dom.chapterEn) this.dom.chapterEn.textContent = v.en;
    this.dom.chapterCard.style.setProperty("--ch-accent", v.accent || "#e8c678");
    this.dom.chapterCard.classList.remove("hidden");
    document.body.classList.add("story-dialogue-open");
    this._playTone("chapter");
    this.hooks.triggerInkPulse?.(0.08, 0.24, 0.22, 0.55);
    this.hooks.syncFpsUi?.();
    clearTimeout(this.chapterCardTimer);
    this.chapterCardTimer = setTimeout(() => this.finishChapterCard(), 2800);
  }

  finishChapterCard(silent = false) {
    clearTimeout(this.chapterCardTimer);
    this.chapterCardTimer = null;
    if (this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden")) {
      this.dom.chapterCard.classList.add("hidden");
    }
    const cb = this.chapterCardCallback;
    this.chapterCardCallback = null;
    if (!silent && cb) {
      cb();
    } else {
      if (!this.activeScene) document.body.classList.remove("story-dialogue-open");
      if (!silent) this.hooks.syncFpsUi?.();
    }
  }

  // ---- Interactive Story Scene Playback ----
  playScene(sceneId, { replay = false } = {}) {
    const scene = STORY_SCENES[sceneId];
    if (!scene) return false;
    if (!replay && this.chronicle.completedScenes.includes(sceneId)) return false;

    const startDialog = () => {
      this.closeChronicle();
      this.hooks.closeOtherModals?.();
      this.hooks.exitPointerLock?.();
      this.hideWhisper();
      document.body.classList.add("story-dialogue-open");
      this.activeScene = {
        id: scene.id,
        vol: scene.vol,
        title: scene.title,
        lines: scene.lines.slice(),
        idx: 0,
        choices: scene.choices || null,
        replay,
        choiceDone: false,
        nextVolume: scene.nextVolume || null,
        npcMode: false,
        npcActions: null,
      };
      this._renderDialogueLine();
      this.hooks.syncFpsUi?.();
    };

    if (scene.showChapterCard) {
      this.showChapterCard(scene.vol, startDialog);
    } else {
      startDialog();
    }
    return true;
  }

  openSteleLore(steleId) {
    const idx = Math.max(0, Math.min(ANCIENT_STELES.length - 1, Math.round(steleId || 0)));
    const st = ANCIENT_STELES[idx];
    if (!st) return;
    this.chronicle.stelesReadMask = (this.chronicle.stelesReadMask | (1 << idx)) >>> 0;
    this.saveChronicle();

    this.closeChronicle();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    this.hideWhisper();
    document.body.classList.add("story-dialogue-open");
    this.activeScene = {
      id: `stele_${idx}`,
      steleId: idx,
      vol: this.chronicle.currentVolume,
      title: `${st.region} · ${st.title}`,
      lines: [{ speaker: st.speaker, text: st.text }],
      idx: 0,
      choices: null,
      replay: true,
      choiceDone: true,
      nextVolume: null,
      npcMode: false,
      npcActions: null,
    };
    this._renderDialogueLine();
    this.hooks.syncFpsUi?.();
  }

  openNpcDialogue(npcId, hud) {
    if (npcId === "nangong") {
      this.chronicle.flags.talkedNangong = true;
      this.chronicle.bonds.nangong = Math.max(this.chronicle.bonds.nangong || 0, 1);
    }
    if (npcId === "lihuayuan") this.chronicle.flags.talkedLi = true;
    if (npcId === "ziling") {
      this.chronicle.flags.talkedZiling = true;
      this.chronicle.bonds.ziling = Math.max(this.chronicle.bonds.ziling || 0, 1);
    }
    if (npcId === "yuanyao") this.chronicle.flags.talkedYuanyao = true;
    if (npcId === "quhun") this.chronicle.flags.talkedQuhun = true;
    if (npcId === "jiyin") this.chronicle.flags.talkedJiyin = true;
    if (npcId === "lifeiyu") this.chronicle.flags.talkedLifeiyu = true;
    this.saveChronicle();

    const conv = buildNpcConversation(npcId, hud || this.lastHud || [], this.chronicle);
    this.closeChronicle();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    this.hideWhisper();
    document.body.classList.add("story-dialogue-open");
    this.activeScene = {
      id: `npc_${npcId}`,
      npcId,
      vol: this.chronicle.currentVolume,
      title: conv.title,
      lines: [{ speaker: conv.speaker, text: conv.text }],
      idx: 0,
      choices: null,
      replay: true,
      choiceDone: true,
      nextVolume: null,
      npcMode: true,
      npcActions: conv.actions,
    };
    this._renderDialogueLine();
    this.hooks.syncFpsUi?.();
  }

  _renderDialogueLine() {
    if (!this.activeScene || !this.dom.dlgWrap) return;
    const line = this.activeScene.lines[this.activeScene.idx];
    if (!line) {
      this._completeActiveScene();
      return;
    }
    const char = CHARACTERS[line.speaker] || CHARACTERS.hanli;
    this.dom.dlgWrap.style.setProperty("--dlg-accent", char.accent || "#e8c678");
    const speakerChanged = this.lastDlgSpeaker !== char.id;
    this.lastDlgSpeaker = char.id;
    if (this.dom.dlgPortrait) {
      this.dom.dlgPortrait.innerHTML = renderPortraitImg(char, "story-portrait-img", false);
    }
    if (speakerChanged && this.dom.dlgPortraitStage) {
      this.dom.dlgPortraitStage.classList.remove("speaker-enter");
      void this.dom.dlgPortraitStage.offsetWidth;
      this.dom.dlgPortraitStage.classList.add("speaker-enter");
    }
    if (this.dom.dlgSeal) this.dom.dlgSeal.textContent = char.seal;
    if (this.dom.dlgName) this.dom.dlgName.textContent = char.name;
    if (this.dom.dlgRole) this.dom.dlgRole.textContent = char.title;
    if (this.dom.dlgTag) {
      const volObj = STORY_VOLUMES[Math.max(0, (this.activeScene.vol || 1) - 1)];
      this.dom.dlgTag.textContent = (this.activeScene.npcMode || this.activeScene.steleId !== undefined)
        ? this.activeScene.title
        : `${volObj ? volObj.numeral : t("story.tagFallback")} · ${this.activeScene.title}`;
    }

    if (this.dom.dlgChoices) {
      this.dom.dlgChoices.innerHTML = "";
      this.dom.dlgChoices.classList.add("hidden");
    }
    if (this.dom.dlgStage) this.dom.dlgStage.classList.remove("has-choices");
    if (this.dom.dlgSkip) {
      this.dom.dlgSkip.classList.toggle("hidden", Boolean(this.activeScene.npcMode || this.activeScene.steleId !== undefined));
    }
    this.dom.dlgWrap.classList.remove("hidden");

    clearInterval(this.typingTimer);
    this.typingFull = line.text || "";
    this.typingShown = 0;
    if (this.dom.dlgText) this.dom.dlgText.textContent = "";
    this._playTone("tick");

    const isLastBeforeChoice =
      this.activeScene.idx === this.activeScene.lines.length - 1 &&
      !this.activeScene.choiceDone &&
      Array.isArray(this.activeScene.choices) &&
      this.activeScene.choices.length > 0;

    if (this.dom.dlgNext) {
      this.dom.dlgNext.classList.toggle("hidden", Boolean(this.activeScene.npcMode));
      this.dom.dlgNext.classList.remove("ready");
      this.dom.dlgNext.textContent = isLastBeforeChoice
        ? t("story.btnChoose")
        : (this.activeScene.idx < this.activeScene.lines.length - 1 ? t("story.btnNext") : t("story.btnEnd"));
    }

    this.typingTimer = setInterval(() => {
      this.typingShown = Math.min(this.typingFull.length, this.typingShown + 2);
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull.slice(0, this.typingShown);
      if (this.typingShown >= this.typingFull.length) {
        clearInterval(this.typingTimer);
        this.typingTimer = null;
        this._onLineFullyRevealed();
      }
    }, 18);
  }

  _onLineFullyRevealed() {
    if (!this.activeScene) return;
    if (this.activeScene.npcMode && Array.isArray(this.activeScene.npcActions)) {
      this._renderNpcActionButtons(this.activeScene.npcActions);
      return;
    }
    const isLast = this.activeScene.idx === this.activeScene.lines.length - 1;
    if (isLast && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("ready");
  }

  _renderNpcActionButtons(actions) {
    if (!this.dom.dlgChoices) return;
    this.dom.dlgChoices.innerHTML = `<div class="sc-rack-head"><span>${escapeHtml(t("story.rackNpc"))}</span></div>`;
    for (const act of actions) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `story-choice-btn npc-act-${act.style || "ghost"}`;
      btn.disabled = Boolean(act.disabled);
      btn.innerHTML = `
        <span class="sc-seal">${escapeHtml(act.tag || t("npc.nangong.s0.tag"))}</span>
        <span class="sc-body">
          <span class="sc-label">${escapeHtml(act.label)}</span>
          ${act.sub ? `<span class="sc-effect">${escapeHtml(act.sub)}</span>` : ""}
        </span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this._handleNpcAction(act.id);
      });
      this.dom.dlgChoices.appendChild(btn);
    }
    this.dom.dlgChoices.classList.remove("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.add("has-choices");
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("hidden");
  }

  _handleNpcAction(actId) {
    if (actId === "open_pavilion") {
      this.closeDialogue();
      this.hooks.openPavilion?.();
      return;
    }
    if (actId === "claim_nangong") {
      const ok = this.hooks.claimNangong?.();
      if (ok) {
        this.chronicle.bonds.nangong = Math.min(3, Math.max(this.chronicle.bonds.nangong || 0, 1) + 1);
        this._playTone("choice");
        this.saveChronicle();
        this.hooks.saveNow?.(true);
        this.closeDialogue();
        this.showWhisper("nangong", t("story.nangongGiftWhisper"));
      }
      return;
    }
    if (actId === "travel_starry_sea") {
      this.closeDialogue();
      this.hooks.fastTravel?.(5, 0.0, 10.0);
      return;
    }
    if (actId === "complete_sq_lifeiyu") {
      this.completeSideQuest("sq_lifeiyu", {
        dao: { cautious: 1, sword: 1 },
        reward: { stones: 35, herbs: 1, xp: 85, pHeal: 1, pBreak: 0, pFury: 1, flags: 16 },
      });
      this.closeDialogue();
      this.showWhisper("lifeiyu", t("story.sqDone.lifeiyu"), 5600);
      return;
    }
    if (actId === "complete_sq_quhun") {
      this.completeSideQuest("sq_quhun", {
        dao: { cautious: 1, sword: 0 },
        reward: { stones: 40, herbs: 1, xp: 90, pHeal: 1, pBreak: 0, pFury: 0, flags: 16 },
      });
      this.closeDialogue();
      this.showWhisper("quhun", t("story.sqDone.quhun"), 5600);
      return;
    }
    if (actId === "complete_sq_ziling") {
      this.completeSideQuest("sq_ziling", {
        dao: { cautious: 1, bond: 1 },
        reward: { stones: 55, herbs: 2, xp: 110, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
      });
      this.closeDialogue();
      this.showWhisper("ziling", t("story.sqDone.ziling"), 5800);
      return;
    }
    if (actId === "complete_sq_yuanyao") {
      this.completeSideQuest("sq_yuanyao", {
        dao: { sword: 1, bond: 1 },
        reward: { stones: 50, herbs: 2, xp: 110, pHeal: 0, pBreak: 0, pFury: 1, flags: 16 },
      });
      this.closeDialogue();
      this.showWhisper("yuanyao", t("story.sqDone.yuanyao"), 5800);
      return;
    }
    if (actId === "spawn_wen") {
      this.closeDialogue();
      this.hooks.spawnRival?.(1);
      this.showWhisper("wentianren", STORY_WHISPERS.boss_awaken_5.text, 5400);
      return;
    }
    if (actId === "jiyin_truce") {
      this.completeSideQuest("sq_jiyin", {
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 45, herbs: 1, xp: 95, pHeal: 0, pBreak: 1, pFury: 0, flags: 2 },
      });
      this.closeDialogue();
      this.showWhisper("jiyin", t("story.sqDone.jiyinTruce"), 5600);
      return;
    }
    if (actId === "jiyin_fight") {
      this.closeDialogue();
      this.hooks.spawnRival?.(2);
      this.showWhisper("jiyin", STORY_WHISPERS.boss_awaken_6.text, 5400);
      return;
    }
    if (actId === "bond_nangong") {
      this.chronicle.bonds.nangong = 3;
      this.chronicle.dao.bond += 1;
      this.hooks.grantReward?.({ stones: 50, herbs: 2, xp: 120, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 });
      this._playTone("choice");
      this.saveChronicle();
      this.hooks.saveNow?.(true);
      this.closeDialogue();
      this.showWhisper("nangong", t("story.bondMax.nangong"), 5800);
      return;
    }
    if (actId === "bond_ziling") {
      this.chronicle.bonds.ziling = 3;
      this.chronicle.dao.bond += 1;
      this.hooks.grantReward?.({ stones: 60, herbs: 2, xp: 130, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 });
      this._playTone("choice");
      this.saveChronicle();
      this.hooks.saveNow?.(true);
      this.closeDialogue();
      this.showWhisper("ziling", t("story.bondMax.ziling"), 5800);
      return;
    }
    this.closeDialogue();
  }

  _renderChoiceButtons(choices) {
    if (!this.dom.dlgChoices) return;
    this.dom.dlgChoices.innerHTML = `<div class="sc-rack-head"><span>${escapeHtml(t("story.rackChoice"))}</span></div>`;
    for (const ch of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `story-choice-btn dao-${ch.style}`;
      const prevPicked = this.chronicle.choices[this.activeScene.id] === ch.id;
      btn.innerHTML = `
        <span class="sc-seal">${escapeHtml(ch.tag)}</span>
        <span class="sc-body">
          <span class="sc-label">${escapeHtml(ch.label)}${prevPicked ? ` <em>${escapeHtml(t("story.prevChoice"))}</em>` : ""}</span>
          <span class="sc-effect">${this.activeScene.replay ? escapeHtml(t("story.replayNoReward")) : escapeHtml(ch.effectText)}</span>
        </span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this._pickChoice(ch);
      });
      this.dom.dlgChoices.appendChild(btn);
    }
    this.dom.dlgChoices.classList.remove("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.add("has-choices");
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("hidden");
  }

  _pickChoice(choice) {
    if (!this.activeScene || this.activeScene.choiceDone) return;
    this.activeScene.choiceDone = true;
    this._playTone("choice");

    if (!this.activeScene.replay) {
      this.chronicle.choices[this.activeScene.id] = choice.id;
      if (choice.dao) {
        this.chronicle.dao.cautious += choice.dao.cautious || 0;
        this.chronicle.dao.sword += choice.dao.sword || 0;
        this.chronicle.dao.bond += choice.dao.bond || 0;
      }
      // Advance companion bond organically on volume climax bond choices
      if (this.activeScene.id === "v1_climax" && choice.dao?.bond) {
        this.chronicle.bonds.nangong = Math.min(3, Math.max(this.chronicle.bonds.nangong, 2));
      } else if (this.activeScene.id === "v3_climax") {
        this.chronicle.bonds.ziling = Math.min(3, Math.max(this.chronicle.bonds.ziling, 2));
      } else if (this.activeScene.id === "v5_climax" && choice.dao?.bond) {
        this.chronicle.bonds.yinyue = Math.min(3, Math.max(this.chronicle.bonds.yinyue, 2));
      } else if (this.activeScene.id === "v6_climax" && choice.dao?.bond) {
        this.chronicle.bonds.nangong = 3;
      }

      if (choice.reward && this.hooks.grantReward) {
        this.hooks.grantReward(choice.reward);
      }
      this.saveChronicle();
      this.hooks.saveNow?.(true);
    }

    if (choice.reply) {
      this.activeScene.lines.push(choice.reply);
      this.activeScene.idx = this.activeScene.lines.length - 1;
      this._renderDialogueLine();
    } else {
      this._completeActiveScene();
    }
  }

  advanceDialogue() {
    if (!this.activeScene) return;
    if (this.typingShown < this.typingFull.length) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.typingShown = this.typingFull.length;
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull;
      this._onLineFullyRevealed();
      return;
    }
    if (this.activeScene.npcMode) {
      this.closeDialogue();
      return;
    }
    const isLast = this.activeScene.idx === this.activeScene.lines.length - 1;
    if (isLast && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    if (this.activeScene.idx < this.activeScene.lines.length - 1) {
      this.activeScene.idx += 1;
      this._renderDialogueLine();
    } else {
      this._completeActiveScene();
    }
  }

  skipDialogue() {
    if (!this.activeScene) return;
    if (!this.activeScene.replay && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.activeScene.idx = this.activeScene.lines.length - 1;
      const line = this.activeScene.lines[this.activeScene.idx];
      this.typingFull = line.text || "";
      this.typingShown = this.typingFull.length;
      this._renderDialogueLine();
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.typingShown = this.typingFull.length;
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull;
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    this._completeActiveScene();
  }

  _completeActiveScene() {
    const sc = this.activeScene;
    this.closeDialogue(true);
    if (!sc) return;

    if (!sc.replay && !sc.npcMode && sc.steleId === undefined) {
      if (!this.chronicle.completedScenes.includes(sc.id)) {
        this.chronicle.completedScenes.push(sc.id);
      }
      if (sc.nextVolume && sc.nextVolume > this.chronicle.currentVolume) {
        this.chronicle.currentVolume = sc.nextVolume;
        this.hooks.grantReward?.({ flags: 32 });
        const nextVol = STORY_VOLUMES[sc.nextVolume - 1];
        if (nextVol && nextVol.openingSceneId && !this.chronicle.completedScenes.includes(nextVol.openingSceneId)) {
          this.pendingScenes.push(nextVol.openingSceneId);
        }
      }
      this.saveChronicle();
      this.hooks.saveNow?.(true);
    }

    if (this.pendingScenes.length > 0) {
      const nextId = this.pendingScenes.shift();
      this.playScene(nextId);
      return;
    }
    this.hooks.syncFpsUi?.();
  }

  closeDialogue(silent = false) {
    clearInterval(this.typingTimer);
    this.typingTimer = null;
    this.activeScene = null;
    this.lastDlgSpeaker = null;
    if (this.dom.dlgWrap) this.dom.dlgWrap.classList.add("hidden");
    if (this.dom.dlgPortrait) this.dom.dlgPortrait.innerHTML = "";
    if (this.dom.dlgChoices) this.dom.dlgChoices.classList.add("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.remove("has-choices");
    document.body.classList.remove("story-dialogue-open");
    if (!silent) this.hooks.syncFpsUi?.();
  }

  // ---- Non-Blocking Real-Time Spiritual-Sense Transmissions ----
  showWhisper(speakerId, text, durationMs = 5200) {
    if (!this.dom.whisperWrap || this.isDialogueOrCardOpen()) return;
    const char = CHARACTERS[speakerId] || CHARACTERS.yinyue;
    this.dom.whisperWrap.style.setProperty("--wh-accent", char.accent || "#9be4ff");
    if (this.dom.whisperPortrait) {
      this.dom.whisperPortrait.innerHTML = renderPortraitImg(char, "story-whisper-img", true);
    }
    if (this.dom.whisperSpeaker) this.dom.whisperSpeaker.textContent = t("story.whisperTitle", { name: char.name });
    if (this.dom.whisperText) this.dom.whisperText.textContent = text;
    this.dom.whisperWrap.classList.remove("hidden");
    this._playTone("whisper");
    clearTimeout(this.whisperTimer);
    this.whisperTimer = setTimeout(() => this.hideWhisper(), durationMs);
  }

  showWhisperOnce(key, durationMs = 5200) {
    if (this.chronicle.flags.whispersSeen[key]) return;
    const w = STORY_WHISPERS[key];
    if (!w) return;
    this.chronicle.flags.whispersSeen[key] = true;
    this.saveChronicle();
    this.showWhisper(w.speaker, w.text, durationMs);
  }

  hideWhisper() {
    clearTimeout(this.whisperTimer);
    this.whisperTimer = null;
    if (this.dom.whisperWrap) this.dom.whisperWrap.classList.add("hidden");
    if (this.dom.whisperPortrait) this.dom.whisperPortrait.innerHTML = "";
  }

  // ---- [N] 仙途卷宗 (5-Tab Codex: 7 Volumes, 6 Side Quests, 3 Bonds, 16 Slips + 12 Steles, 14 Cast) ----
  _isCastUnlocked(id, hud) {
    const vol = this.chronicle.currentVolume || 1;
    const clearedMask = Math.round(hud[153] || 0);
    const silverOn = (hud[183] || 0) > 0.5;
    const visited = Math.round(hud[HUD.VISITED_REALMS] || 1);
    const starVisited = (visited & 32) !== 0 || Math.round(hud[150] || 0) === 5;
    const f = this.chronicle.flags || {};
    return (
      id === "hanli" || id === "nangong" || id === "lihuayuan" || id === "lifeiyu" || id === "mojiaowang" ||
      (id === "quhun" && (f.talkedQuhun || vol >= 2 || starVisited || this.chronicle.sideQuests.sq_quhun)) ||
      (id === "ziling" && (f.talkedZiling || vol >= 3 || starVisited)) ||
      (id === "yuanyao" && (f.talkedYuanyao || vol >= 3 || starVisited)) ||
      (id === "wentianren" && (f.defeatedWen || vol >= 3 || starVisited)) ||
      (id === "jiyin" && (f.talkedJiyin || f.defeatedJiyin || vol >= 3 || starVisited)) ||
      (id === "yinyue" && (silverOn || vol >= 4)) ||
      (id === "xuangu" && (vol >= 4 || (clearedMask & 1) !== 0)) ||
      (id === "xueyan" && (vol >= 5 || (clearedMask & 2) !== 0)) ||
      (id === "leijiao" && (vol >= 6 || (clearedMask & 4) !== 0))
    );
  }

  isShowcaseOpen() {
    return Boolean(this.dom.chronicleShowcase && !this.dom.chronicleShowcase.classList.contains("hidden"));
  }

  openShowcase(charId) {
    const ch = CHARACTERS[charId];
    if (!ch || !this.dom.chronicleShowcase) return;
    const hud = this.lastHud || new Float32Array(256);
    const unlockedIds = CAST_ORDER.filter((id) => this._isCastUnlocked(id, hud));
    if (!unlockedIds.includes(charId)) return;
    this.showcaseCharId = charId;
    const idx = unlockedIds.indexOf(charId);
    const prevId = unlockedIds[(idx - 1 + unlockedIds.length) % unlockedIds.length];
    const nextId = unlockedIds[(idx + 1) % unlockedIds.length];

    this.dom.chronicleShowcase.style.setProperty("--sc-accent", ch.accent || "#e8c678");
    this.dom.chronicleShowcase.innerHTML = `
      <div class="chron-showcase-card">
        <div class="chron-sc-art-col">
          <div class="chron-sc-scroll-rod top" aria-hidden="true"></div>
          <div class="chron-sc-art-frame">
            ${renderPortraitImg(ch, "chron-sc-img", false)}
            <span class="chron-sc-seal">${escapeHtml(ch.seal)}</span>
          </div>
          <div class="chron-sc-scroll-rod bot" aria-hidden="true"></div>
        </div>
        <div class="chron-sc-info-col">
          <div class="chron-sc-top">
            <div>
              <h3 class="chron-sc-name">${escapeHtml(ch.name)}</h3>
              <div class="chron-sc-role">${escapeHtml(ch.title)}</div>
            </div>
            <button type="button" class="chron-sc-back" data-sc-close>${escapeHtml(t("story.scBack"))}</button>
          </div>
          <div class="chron-sc-meta">
            <div class="chron-sc-meta-item"><span>${escapeHtml(t("story.scFaction"))}</span><b>${escapeHtml(ch.faction || t("story.scFactionFallback"))}</b></div>
            <div class="chron-sc-meta-item"><span>${escapeHtml(t("story.scTreasure"))}</span><b>${escapeHtml(ch.treasure || t("story.scTreasureFallback"))}</b></div>
          </div>
          <blockquote class="chron-sc-quote">${escapeHtml(ch.quote || "")}</blockquote>
          <p class="chron-sc-bio">${escapeHtml(ch.bio)}</p>
          <div class="chron-sc-nav">
            <button type="button" class="chron-sc-nav-btn" data-sc-jump="${prevId}">${escapeHtml(t("story.scPrev", { name: CHARACTERS[prevId].name }))}</button>
            <span class="chron-sc-idx">${idx + 1} / ${unlockedIds.length}</span>
            <button type="button" class="chron-sc-nav-btn" data-sc-jump="${nextId}">${escapeHtml(t("story.scNext", { name: CHARACTERS[nextId].name }))}</button>
          </div>
        </div>
      </div>
    `;
    this.dom.chronicleShowcase.querySelector("[data-sc-close]")?.addEventListener("click", () => this.closeShowcase());
    this.dom.chronicleShowcase.querySelectorAll("[data-sc-jump]").forEach((btn) => {
      btn.addEventListener("click", () => this.openShowcase(btn.dataset.scJump));
    });
    this.dom.chronicleShowcase.classList.remove("hidden");
    this._playTone("tick");
  }

  closeShowcase() {
    this.showcaseCharId = null;
    if (this.dom.chronicleShowcase) {
      this.dom.chronicleShowcase.classList.add("hidden");
      this.dom.chronicleShowcase.innerHTML = "";
    }
  }

  openChronicle(tab = null) {
    if (!this.dom.chronicleModal) return;
    if (tab) this.chronicleTab = tab;
    this.selectedChronVol = this.chronicle.currentVolume || 1;
    this.closeShowcase();
    this.hideWhisper();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    document.querySelectorAll("[data-chron-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.chronTab === this.chronicleTab);
    });
    this.renderChronicle();
    this.dom.chronicleModal.classList.remove("hidden");
    this.hooks.syncFpsUi?.();
  }

  closeChronicle() {
    this.closeShowcase();
    if (this.dom.chronicleModal) this.dom.chronicleModal.classList.add("hidden");
  }

  toggleChronicle() {
    if (!this.dom.chronicleModal) return;
    if (this.dom.chronicleModal.classList.contains("hidden")) {
      this.openChronicle();
    } else {
      this.closeChronicle();
      this.hooks.syncFpsUi?.();
    }
  }

  _collectVolumeChoices(volNum) {
    const picked = [];
    for (const scene of Object.values(STORY_SCENES)) {
      if (scene.vol !== volNum || !Array.isArray(scene.choices)) continue;
      const cid = this.chronicle.choices[scene.id];
      if (!cid) continue;
      const found = scene.choices.find((ch) => ch.id === cid);
      if (found) picked.push({ sceneTitle: scene.title, choice: found });
    }
    return picked;
  }

  _syncBondLevelsFromHud(hud) {
    const ngStage = Math.round(hud[184] || 0);
    const silverOn = (hud[183] || 0) > 0.5;
    const cleared = Math.round(hud[153] || 0);
    if (ngStage >= 1) this.chronicle.bonds.nangong = Math.max(this.chronicle.bonds.nangong, 1);
    if (ngStage >= 2) this.chronicle.bonds.nangong = Math.max(this.chronicle.bonds.nangong, 2);
    if (ngStage >= 3 && (cleared & 4) !== 0) this.chronicle.bonds.nangong = 3;
    if (silverOn) this.chronicle.bonds.yinyue = Math.max(this.chronicle.bonds.yinyue, 1);
    if ((cleared & 2) !== 0) this.chronicle.bonds.yinyue = Math.max(this.chronicle.bonds.yinyue, 2);
    if ((cleared & 4) !== 0 && silverOn) this.chronicle.bonds.yinyue = 3;
    if (this.chronicle.flags.talkedZiling) this.chronicle.bonds.ziling = Math.max(this.chronicle.bonds.ziling, 1);
    if (this.chronicle.sideQuests.sq_ziling || this.chronicle.flags.defeatedWen) {
      this.chronicle.bonds.ziling = Math.max(this.chronicle.bonds.ziling, 2);
    }
  }

  renderChronicle() {
    if (!this.dom.chronicleBody) return;
    const hud = this.lastHud || new Float32Array(256);
    this._syncBondLevelsFromHud(hud);
    const chestsMask = Math.round(hud[182] || 0);
    const stelesMask = Math.round(hud[HUD.STELES_READ] || 0) | (this.chronicle.stelesReadMask || 0);
    const skyRingsMask = Math.round(hud[HUD.SKY_RINGS] || 0);
    const realm = Math.round(hud[7] || 0);
    const vol = this.chronicle.currentVolume;
    const obj = resolveStoryObjective(hud, this.chronicle);

    if (this.dom.chronicleVolBadge) {
      const vObj = STORY_VOLUMES[Math.min(STORY_VOLUMES.length - 1, Math.max(0, vol - 1))];
      this.dom.chronicleVolBadge.textContent = `${vObj.numeral} · ${vObj.title}`;
    }

    const c = this.chronicle.dao.cautious || 0;
    const s = this.chronicle.dao.sword || 0;
    const total = c + s;
    const pct = total > 0 ? Math.min(94, Math.max(6, Math.round((s / total) * 100))) : 50;
    if (this.dom.chronicleDaoCautious) this.dom.chronicleDaoCautious.textContent = t("story.daoCautious", { n: c });
    if (this.dom.chronicleDaoSword) this.dom.chronicleDaoSword.textContent = t("story.daoSword", { n: s });
    if (this.dom.chronicleDaoMarker) this.dom.chronicleDaoMarker.style.left = `${pct}%`;
    if (this.dom.chronicleDaoVerdict) {
      const ending = resolveAscensionEnding(hud, this.chronicle);
      const verdictTxt = total === 0
        ? t("story.daoUnset")
        : (c > s
          ? t("story.daoLeanCautious", { title: ending.daoTitle })
          : (s > c
            ? t("story.daoLeanSword", { title: ending.daoTitle })
            : t("story.daoLeanBalanced", { title: ending.daoTitle })));
      this.dom.chronicleDaoVerdict.textContent = verdictTxt;
    }

    const sqDoneCount = SIDE_QUESTS.filter((q) => Boolean(this.chronicle.sideQuests[q.id])).length;
    if (this.dom.chronicleQuestsCount) this.dom.chronicleQuestsCount.textContent = `${sqDoneCount}/${SIDE_QUESTS.length}`;
    const maxedBonds = COMPANION_BONDS.filter((b) => (this.chronicle.bonds[b.id] || 0) >= 3).length;
    if (this.dom.chronicleBondsCount) this.dom.chronicleBondsCount.textContent = `${maxedBonds}/${COMPANION_BONDS.length}`;
    const slipFound = countBits(chestsMask, 16);
    if (this.dom.chronicleSlipsCount) this.dom.chronicleSlipsCount.textContent = `${slipFound}/${JADE_SLIPS.length}`;
    const castUnlockedCount = CAST_ORDER.filter((id) => this._isCastUnlocked(id, hud)).length;
    if (this.dom.chronicleCastCount) this.dom.chronicleCastCount.textContent = `${castUnlockedCount}/${CAST_ORDER.length}`;

    // Compact Exploration & Mastery Progress Banner (6 canonical pillars + 80% Starlight Aura unlock!)
    const mastery = this.computeMastery(hud);
    const mPctEl = document.getElementById("chron-mastery-pct");
    const mFillEl = document.getElementById("chron-mastery-fill");
    const mChipsEl = document.getElementById("chron-mastery-chips");
    if (mPctEl) mPctEl.textContent = `${mastery.pct}%`;
    if (mFillEl) mFillEl.style.width = `${mastery.pct}%`;
    if (mChipsEl) {
      const chip = (key, cur, max) => `<span class="chron-mastery-chip${cur >= max ? " done" : ""}">${escapeHtml(t(key, { cur, max }))}</span>`;
      mChipsEl.innerHTML = [
        chip("chron.m.regions", mastery.regions, 16),
        chip("chron.m.slips", mastery.slips, 16),
        chip("chron.m.steles", mastery.steles, 12),
        chip("chron.m.quests", mastery.quests, 6),
        chip("chron.m.bonds", mastery.bonds, 3),
        chip("chron.m.rush", mastery.rush, 6),
      ].join("");
    }

    // ---- Tab 1: 7 Canonical Volumes ----
    if (this.chronicleTab === "volumes") {
      const selVolNum = Math.min(7, Math.max(1, this.selectedChronVol || vol));
      const selVol = STORY_VOLUMES[selVolNum - 1];
      const isDone = selVol.vol < vol || (selVol.vol === 7 && realm >= 9);
      const isCur = selVol.vol === vol && !(selVol.vol === 7 && realm >= 9);
      const isLocked = selVol.vol > vol;
      const canReplayOpen = !isLocked && selVol.openingSceneId && this.chronicle.completedScenes.includes(selVol.openingSceneId);
      const canReplayClimax = !isLocked && selVol.climaxSceneId && this.chronicle.completedScenes.includes(selVol.climaxSceneId);
      const volChoices = this._collectVolumeChoices(selVol.vol);

      const bookmarks = STORY_VOLUMES.map((v) => {
        const vDone = v.vol < vol || (v.vol === 7 && realm >= 9);
        const vCur = v.vol === vol && !(v.vol === 7 && realm >= 9);
        const vLocked = v.vol > vol;
        const stCls = vDone ? "done" : (vCur ? "current" : "locked");
        const stSeal = vDone ? t("story.volStateDone") : (vCur ? t("story.volStateCur") : t("story.volStateLock"));
        return `
          <button type="button" class="chron-bm-item ${stCls} ${v.vol === selVolNum ? "selected" : ""}" data-select-vol="${v.vol}" style="--vol-accent:${v.accent}">
            <span class="chron-bm-kanji">${escapeHtml(getVolKanji(v.vol - 1))}</span>
            <span class="chron-bm-meta">
              <em>${escapeHtml(v.numeral)}</em>
              <strong>${escapeHtml(v.title)}</strong>
            </span>
            <span class="chron-bm-seal ${stCls}">${escapeHtml(stSeal)}</span>
          </button>
        `;
      }).join("");

      const choiceLedger = volChoices.length > 0
        ? volChoices.map(({ sceneTitle, choice }) => `
            <div class="chron-ledger-row dao-${choice.style}">
              <span class="chron-ledger-seal">${escapeHtml(choice.tag)}</span>
              <div>
                <div class="chron-ledger-scene">${escapeHtml(sceneTitle)}</div>
                <div class="chron-ledger-text">${escapeHtml(choice.label)}</div>
              </div>
            </div>
          `).join("")
        : `<div class="chron-ledger-empty">${escapeHtml(isLocked ? t("story.ledgerLocked") : (selVol.vol === 7 ? t("story.ledgerVol5", { title: resolveAscensionEnding(hud, this.chronicle).daoTitle }) : t("story.ledgerEmpty")))}</div>`;

      const liveObjBanner = isCur
        ? `
          <div class="chron-folio-objective">
            <span class="chron-folio-obj-tag">${escapeHtml(t("story.folioObjTag"))}</span>
            <span class="chron-folio-obj-txt">${escapeHtml(obj.zh)}</span>
            ${obj.waypoint ? `<span class="chron-folio-obj-wp">◈ ${escapeHtml(obj.waypoint.label)}</span>` : ""}
          </div>
        `
        : "";

      const folioHtml = `
        <div class="chron-folio ${isLocked ? "locked" : ""}" style="--vol-accent:${selVol.accent}">
          <div class="chron-folio-wm" aria-hidden="true">${escapeHtml(getVolKanji(selVol.vol - 1))}</div>
          ${liveObjBanner}
          <div class="chron-folio-head">
            <div>
              <div class="chron-folio-num">${escapeHtml(selVol.numeral)} · ${escapeHtml(selVol.en)}</div>
              <h3 class="chron-folio-title">${escapeHtml(selVol.title)}</h3>
            </div>
            <span class="chron-status ${isDone ? "done" : (isCur ? "current" : "locked")}">
              ${escapeHtml(isDone ? t("story.volStatusDone") : (isCur ? t("story.volStatusCur") : t("story.volStatusLock")))}
            </span>
          </div>
          <div class="chron-folio-couplet">
            <span>「${escapeHtml(selVol.couplet[0])}」</span>
            <i>·</i>
            <span>「${escapeHtml(selVol.couplet[1])}」</span>
          </div>
          <p class="chron-folio-desc">${escapeHtml(isLocked ? t("story.folioLockedDesc") : selVol.summary)}</p>
          <div class="chron-folio-block">
            <div class="chron-folio-label">${escapeHtml(t("story.folioChoicesLbl"))}</div>
            <div class="chron-ledger-list">${choiceLedger}</div>
          </div>
          <div class="chron-folio-foot">
            <div class="chron-folio-awake"><span>${escapeHtml(t("story.folioAwakeLbl"))}</span><b>${escapeHtml(selVol.awakening)}</b></div>
            <div class="chron-vol-btns">
              ${canReplayOpen ? `<button type="button" class="chron-replay-btn" data-replay-scene="${selVol.openingSceneId}">${escapeHtml(t("story.replayOpen"))}</button>` : ""}
              ${canReplayClimax ? `<button type="button" class="chron-replay-btn" data-replay-scene="${selVol.climaxSceneId}">${escapeHtml(t("story.replayClimax"))}</button>` : ""}
            </div>
          </div>
        </div>
      `;

      this.dom.chronicleBody.innerHTML = `
        <div class="chron-codex-split">
          <div class="chron-bm-rail" role="listbox" aria-label="${escapeHtml(t("story.bmAria"))}">${bookmarks}</div>
          <div class="chron-folio-pane">${folioHtml}</div>
        </div>
      `;
      this.dom.chronicleBody.querySelectorAll("[data-select-vol]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.selectedChronVol = Number(btn.dataset.selectVol) || 1;
          this.renderChronicle();
        });
      });
      this.dom.chronicleBody.querySelectorAll("[data-replay-scene]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sid = btn.dataset.replayScene;
          this.closeChronicle();
          this.playScene(sid, { replay: true });
        });
      });
      return;
    }

    // ---- Tab 2: 6 Playable Side Quests with Mechanical Perks & Quick Fast-Travel ----
    if (this.chronicleTab === "sidequests") {
      const ringsDone = countBits(skyRingsMask, 7);
      const cards = SIDE_QUESTS.map((sq) => {
        const done = Boolean(this.chronicle.sideQuests[sq.id]);
        const npc = CHARACTERS[sq.npc] || CHARACTERS.hanli;
        const statusTxt = done
          ? t("chron.sqDone")
          : (sq.id === "sq_skytrial" ? `${ringsDone} / 7` : t("chron.sqActive"));
        return `
          <div class="sq-card ${done ? "done" : ""}">
            <div class="bond-portrait-row">
              <img class="bond-mini-avatar" src="${npc.portraitSrc}" alt="${escapeHtml(npc.name)}" draggable="false" />
              <div style="flex:1;min-width:0">
                <div class="sq-head">
                  <div>
                    <div class="sq-title">${escapeHtml(sq.title)}</div>
                    <div class="sq-sub">${escapeHtml(sq.subtitle)}</div>
                  </div>
                  <span class="sq-badge">${escapeHtml(statusTxt)}</span>
                </div>
                <p class="sq-desc">${escapeHtml(sq.desc)}</p>
                <div class="sq-perk-row">
                  <span>✦ ${escapeHtml(sq.perkLabel)}</span>
                  <button type="button" class="fm-wp-btn" data-sq-travel="${sq.id}">${escapeHtml(t("chron.sqTravel"))}</button>
                </div>
                <div class="sq-loc">◈ ${escapeHtml(sq.location)}</div>
              </div>
            </div>
          </div>
        `;
      }).join("");
      this.dom.chronicleBody.innerHTML = `<div class="sq-grid">${cards}</div>`;
      this.dom.chronicleBody.querySelectorAll("[data-sq-travel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sq = SIDE_QUESTS.find((q) => q.id === btn.dataset.sqTravel);
          if (!sq?.travelCoord) return;
          this.closeChronicle();
          this.hooks.fastTravel?.(sq.travelCoord.zone, sq.travelCoord.x, sq.travelCoord.z);
        });
      });
      return;
    }

    // ---- Tab 3: 3 Companion Bond Tracks ----
    if (this.chronicleTab === "bonds") {
      const cards = COMPANION_BONDS.map((b) => {
        const lv = Math.min(3, Math.max(0, this.chronicle.bonds[b.id] || 0));
        const ch = CHARACTERS[b.charId] || CHARACTERS.nangong;
        const pctFill = Math.round((lv / 3) * 100);
        const stageList = b.stages.map((txt, idx) => `
          <li class="${lv >= idx + 1 ? "reached" : ""}">${lv >= idx + 1 ? "✦" : "○"} ${escapeHtml(txt)}</li>
        `).join("");
        return `
          <div class="bond-card ${lv >= 3 ? "maxed" : ""}">
            <div class="bond-portrait-row">
              <img class="bond-mini-avatar" src="${ch.portraitSrc}" alt="${escapeHtml(ch.name)}" draggable="false" />
              <div style="flex:1;min-width:0">
                <div class="bond-head">
                  <div class="bond-name">${escapeHtml(b.title)}</div>
                  <span class="bond-lv-badge">Lv ${lv} / 3</span>
                </div>
                <div class="bond-bar"><div class="bond-bar-fill" style="width:${pctFill}%"></div></div>
                <ul class="bond-stages">${stageList}</ul>
                <div class="bond-perk-row">
                  <span>◈ ${escapeHtml(b.maxBonus)}</span>
                  <button type="button" class="fm-wp-btn" data-bond-travel="${b.id}">${escapeHtml(t("chron.bondVisit"))}</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join("");
      this.dom.chronicleBody.innerHTML = `<div class="bond-list">${cards}</div>`;
      this.dom.chronicleBody.querySelectorAll("[data-bond-travel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const b = COMPANION_BONDS.find((x) => x.id === btn.dataset.bondTravel);
          if (!b?.travelCoord) return;
          this.closeChronicle();
          this.hooks.fastTravel?.(b.travelCoord.zone, b.travelCoord.x, b.travelCoord.z);
        });
      });
      return;
    }

    // ---- Tab 4: 16 Ancient Jade Slips + 12 Ancient Lore Steles ----
    if (this.chronicleTab === "slips") {
      const items = JADE_SLIPS.map((sl) => {
        const owned = (chestsMask & (1 << sl.id)) !== 0;
        return `
          <div class="chron-slip-card ${owned ? "owned" : "sealed"}">
            <div class="chron-slip-rail" aria-hidden="true">${escapeHtml(getSlipKanji(sl.id % 8))}</div>
            <div class="chron-slip-inner">
              <div class="chron-slip-head">
                <strong>${escapeHtml(owned ? sl.title : t("story.slipLockedTitle", { n: sl.id + 1 }))}</strong>
                <span>${escapeHtml(sl.location)}</span>
              </div>
              <p>${escapeHtml(owned ? sl.body : t("story.slipLockedBody", { loc: sl.location }))}</p>
            </div>
          </div>
        `;
      }).join("");
      const steleReadCnt = countBits(stelesMask, 12);
      const steleItems = ANCIENT_STELES.map((st) => {
        const read = (stelesMask & (1 << st.id)) !== 0;
        return `
          <div class="chron-slip-card ${read ? "owned" : "sealed"}">
            <div class="chron-slip-rail" aria-hidden="true">${escapeHtml(st.seal)}</div>
            <div class="chron-slip-inner">
              <div class="chron-slip-head">
                <strong>${escapeHtml(read ? st.title : t("chron.steleLockedTitle", { n: st.id + 1 }))}</strong>
                <span>${escapeHtml(st.region)}</span>
              </div>
              <p>${escapeHtml(read ? st.text : t("chron.steleLockedBody", { loc: st.region }))}</p>
            </div>
          </div>
        `;
      }).join("");
      this.dom.chronicleBody.innerHTML = `
        <div class="chron-slip-grid">${items}</div>
        <div class="chron-section-div">
          <span>${escapeHtml(t("chron.stelesHdr"))}</span>
          <em>${steleReadCnt} / ${ANCIENT_STELES.length}</em>
        </div>
        <div class="chron-slip-grid">${steleItems}</div>
      `;
      return;
    }

    // ---- Tab 5: 14-Cast Hanging-Scroll Portrait Gallery ----
    const castHtml = CAST_ORDER.map((id) => {
      const ch = CHARACTERS[id];
      const unlocked = this._isCastUnlocked(id, hud);
      return `
        <button type="button" class="chron-scroll-card ${unlocked ? "unlocked" : "sealed"}" data-inspect-char="${id}" ${unlocked ? "" : "disabled"} style="--cast-accent:${ch.accent}">
          <span class="chron-scroll-rod top" aria-hidden="true"></span>
          <div class="chron-scroll-art">
            ${renderPortraitImg(ch, "chron-scroll-img", false)}
            <div class="chron-scroll-veil" aria-hidden="true"></div>
            ${unlocked ? `<span class="chron-scroll-seal">${escapeHtml(ch.seal)}</span>` : `<span class="chron-scroll-lock">${escapeHtml(t("story.castUnmet"))}</span>`}
            <div class="chron-scroll-cap">
              <strong>${unlocked ? escapeHtml(ch.name) : "？？？"}</strong>
              <span>${unlocked ? escapeHtml(ch.title) : escapeHtml(t("story.castLockedRole"))}</span>
            </div>
          </div>
          <span class="chron-scroll-rod bot" aria-hidden="true"></span>
        </button>
      `;
    }).join("");
    this.dom.chronicleBody.innerHTML = `
      <div class="chron-cast-hint">${escapeHtml(t("story.castHint"))}</div>
      <div class="chron-scroll-grid">${castHtml}</div>
    `;
    this.dom.chronicleBody.querySelectorAll("[data-inspect-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        this.openShowcase(btn.dataset.inspectChar);
      });
    });
  }

  // ---- Main Per-Frame Telemetry Sync & Automatic 7-Volume Story Event Triggering ----
  syncFromHud(hud, { anyOtherModalOpen = false, pvpConnected = false } = {}) {
    this.lastHud = hud;
    const state = Math.round(hud[0] || 0);
    const realm = Math.round(hud[7] || 0);
    const bossesSlain = Math.round(hud[23] || 0);
    const tribOn = hud[25] > 0.5 ? 1 : 0;
    const noticeCode = Math.round(hud[30] || 0);
    const bossOn = hud[36] > 0.5;
    const bossKind = bossOn ? Math.round(hud[155] || 1) : 0;
    const bossPhase = bossOn ? Math.round(hud[174] || 1) : 0;
    const zone = Math.round(hud[150] || 0);
    const wave = Math.round(hud[151] || 0);
    const clearedMask = Math.round(hud[153] || 0);
    const chestsMask = Math.round(hud[182] || 0);
    const skyRingsMask = Math.round(hud[HUD.SKY_RINGS] || 0);
    const wasmPerks = Math.round(hud[HUD.STORY_PERKS] || 0);
    const now = performance.now();

    // Keep Blood WASM mechanical Story Perks in lockstep with Chronicle
    if (wasmPerks !== (this.chronicle.perksMask & 63)) {
      this.hooks.setStoryPerks?.(this.chronicle.perksMask & 63);
    }

    if (this.prevState === -1) {
      this.prevState = state;
      this.prevZone = zone;
      this.prevBossKind = bossKind;
      this.prevBossPhase = bossPhase;
      this.prevBossesSlain = bossesSlain;
      this.prevClearedMask = clearedMask;
      this.prevChestsMask = chestsMask;
      this.prevSkyRingsMask = skyRingsMask;
      this.prevRealm = realm;
      this.prevTrib = tribOn;
      this.prevNoticeCode = noticeCode;
      this._syncLegacyProgress(realm, bossesSlain, clearedMask, zone);
      if (state === 1 && !pvpConnected && this.chronicle.currentVolume === 1 && !this.chronicle.completedScenes.includes("v1_intro")) {
        this.delayUntil = now + 500;
        this.pendingScenes.push("v1_intro");
      }
      return resolveStoryObjective(hud, this.chronicle);
    }

    if (this.prevState === 0 && state === 1 && !pvpConnected) {
      this._syncLegacyProgress(realm, bossesSlain, clearedMask, zone);
      if (this.chronicle.currentVolume === 1 && !this.chronicle.completedScenes.includes("v1_intro")) {
        this.delayUntil = now + 550;
        this.pendingScenes.push("v1_intro");
      }
    }

    if (state === 1 && !pvpConnected && zone !== 4) {
      // 1. Entering Starry Sea or Secret-Realm Dungeons
      if (zone !== this.prevZone) {
        if (zone === 5) this.showWhisperOnce("enter_starry_sea", 5800);
        else if (zone === 1) this.showWhisperOnce("enter_frost", 5600);
        else if (zone === 2) this.showWhisperOnce("enter_abyss", 5600);
        else if (zone === 3) this.showWhisperOnce("enter_tomb", 5600);
      }

      // 2. Boss Awakening & Phase 2 Enrage (supports all 6 bosses incl. Wen Tianren & Jiyin!)
      if (bossKind > 0 && bossKind !== this.prevBossKind) {
        const w = STORY_WHISPERS[`boss_awaken_${bossKind}`];
        if (w) this.showWhisper(w.speaker, w.text, 5200);
      }
      if (bossKind > 0 && bossPhase >= 2 && this.prevBossPhase < 2) {
        const w = STORY_WHISPERS[`boss_phase2_${bossKind}`];
        if (w) this.showWhisper(w.speaker, w.text, 5200);
      }

      // 3. Boss & Rival Defeat tracking
      if (bossesSlain > this.prevBossesSlain) {
        if (this.prevBossKind === 5) {
          this.chronicle.flags.defeatedWen = true;
          this.chronicle.bonds.ziling = Math.max(this.chronicle.bonds.ziling || 0, 2);
          this.saveChronicle();
          this.showWhisper(STORY_WHISPERS.boss_slain_5.speaker, STORY_WHISPERS.boss_slain_5.text, 5400);
        } else if (this.prevBossKind === 6) {
          this.chronicle.flags.defeatedJiyin = true;
          this.completeSideQuest("sq_jiyin", {
            dao: { sword: 2 },
            reward: { stones: 75, herbs: 2, xp: 150, pHeal: 1, pBreak: 0, pFury: 1, flags: 16 },
          });
          this.showWhisper(STORY_WHISPERS.boss_slain_6.speaker, STORY_WHISPERS.boss_slain_6.text, 5400);
        } else if (zone === 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_1.speaker, STORY_WHISPERS.boss_slain_1.text, 5000);
        }
      }
      if (clearedMask !== this.prevClearedMask) {
        const added = clearedMask & ~this.prevClearedMask;
        if ((added & 1) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_2.speaker, STORY_WHISPERS.boss_slain_2.text, 5400);
        } else if ((added & 2) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_3.speaker, STORY_WHISPERS.boss_slain_3.text, 5400);
        } else if ((added & 4) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_4.speaker, STORY_WHISPERS.boss_slain_4.text, 5400);
        }
      }

      // 4. All 16 Spirit Chests -> reveal exact Ancient Jade Slip name!
      if (chestsMask !== this.prevChestsMask) {
        const diff = chestsMask & ~this.prevChestsMask;
        for (let i = 0; i < JADE_SLIPS.length; i++) {
          if ((diff & (1 << i)) !== 0) {
            const slip = JADE_SLIPS[i];
            if (slip) {
              this.showWhisper("hanli", t("story.slipFoundWhisper", { title: slip.title }), 5600);
            }
            break;
          }
        }
      }

      // 5. Sky-Flight 7 Wind Rings Side Quest auto-completion!
      if ((skyRingsMask & 127) === 127 && !this.chronicle.sideQuests.sq_skytrial) {
        this.completeSideQuest("sq_skytrial", {
          dao: { cautious: 1, sword: 1 },
          reward: { stones: 65, herbs: 2, xp: 140, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
        });
        this.showWhisper(STORY_WHISPERS.sky_trial_done.speaker, STORY_WHISPERS.sky_trial_done.text, 5600);
      }

      // 6. Realm breakthrough, Tribulation & First Signature Skill whispers
      if (realm > this.prevRealm) {
        if (realm === 3) this.showWhisperOnce("realm_foundation", 5400);
        else if (realm === 5) this.showWhisperOnce("realm_core", 5400);
        else if (realm === 7) this.showWhisperOnce("realm_nascent", 5400);
      }
      if (tribOn === 1 && this.prevTrib === 0) {
        this.showWhisperOnce("tribulation_start", 5200);
      }
      if (noticeCode !== this.prevNoticeCode) {
        if (noticeCode === 10) this.showWhisperOnce("first_array", 4600);
        else if (noticeCode === 11) this.showWhisperOnce("first_thunder", 4600);
        else if (noticeCode === 30) this.showWhisperOnce("first_wings", 4800);
      }

      // 7. Queue 7-Volume Climax scenes safely when not mid-boss/tribulation
      const safeToTriggerClimax =
        !anyOtherModalOpen &&
        !this.isBlockingOpen() &&
        tribOn === 0 &&
        (!bossOn || (zone === 0 && wave === 0)) &&
        now >= this.delayUntil;

      if (safeToTriggerClimax) {
        const vol = this.chronicle.currentVolume;
        const done = this.chronicle.completedScenes;
        if (vol === 1 && done.includes("v1_intro") && !done.includes("v1_climax") && zone === 0 && (bossesSlain >= 1 || realm >= 3)) {
          this.pendingScenes.push("v1_climax");
        } else if (vol === 2 && !done.includes("v2_climax") && (zone === 5 || (clearedMask & 1) !== 0)) {
          this.pendingScenes.push("v2_climax");
        } else if (vol === 3 && !done.includes("v3_climax") && (this.chronicle.flags.defeatedWen || (clearedMask & 1) !== 0)) {
          this.pendingScenes.push("v3_climax");
        } else if (vol === 4 && !done.includes("v4_climax") && (clearedMask & 1) !== 0 && (zone === 0 || zone === 5 || wave >= 4)) {
          this.pendingScenes.push("v4_climax");
        } else if (vol === 5 && !done.includes("v5_climax") && (clearedMask & 2) !== 0 && (zone === 0 || zone === 5 || wave >= 4)) {
          this.pendingScenes.push("v5_climax");
        } else if (vol === 6 && !done.includes("v6_climax") && (clearedMask & 4) !== 0 && (zone === 0 || zone === 5 || wave >= 4)) {
          this.pendingScenes.push("v6_climax");
        }

        if (this.pendingScenes.length > 0 && !this.isBlockingOpen()) {
          const nextId = this.pendingScenes.shift();
          this.playScene(nextId);
        }
      }
    }

    this.prevState = state;
    this.prevZone = zone;
    this.prevBossKind = bossKind;
    this.prevBossPhase = bossPhase;
    this.prevBossesSlain = bossesSlain;
    this.prevClearedMask = clearedMask;
    this.prevChestsMask = chestsMask;
    this.prevSkyRingsMask = skyRingsMask;
    this.prevRealm = realm;
    this.prevTrib = tribOn;
    this.prevNoticeCode = noticeCode;

    return resolveStoryObjective(hud, this.chronicle);
  }

  _syncLegacyProgress(realm, bossesSlain, clearedMask, zone = 0) {
    let targetVol = this.chronicle.currentVolume;
    if ((clearedMask & 4) !== 0 || realm >= 9) targetVol = Math.max(targetVol, 7);
    else if ((clearedMask & 2) !== 0) targetVol = Math.max(targetVol, 6);
    else if ((clearedMask & 1) !== 0) targetVol = Math.max(targetVol, 5);
    else if (zone === 5) targetVol = Math.max(targetVol, 3);
    else if (bossesSlain >= 1 && realm >= 3) targetVol = Math.max(targetVol, 2);

    if (targetVol > this.chronicle.currentVolume) {
      for (let v = 1; v < targetVol; v++) {
        const vo = STORY_VOLUMES[v - 1];
        if (vo.openingSceneId && !this.chronicle.completedScenes.includes(vo.openingSceneId)) {
          this.chronicle.completedScenes.push(vo.openingSceneId);
        }
        if (vo.climaxSceneId && !this.chronicle.completedScenes.includes(vo.climaxSceneId)) {
          this.chronicle.completedScenes.push(vo.climaxSceneId);
        }
      }
      this.chronicle.currentVolume = targetVol;
      this.saveChronicle();
    }
  }

  computeMastery(hud = null) {
    const h = hud || this.lastHud || [];
    const regions = Array.isArray(this.chronicle.discoveredRegions)
      ? Math.min(16, this.chronicle.discoveredRegions.length)
      : 1;
    const slips = countBits(Math.round(h[182] || 0), 16);
    const steles = countBits(Math.round(h[249] || 0), 12);
    const quests = SIDE_QUESTS.filter((q) => Boolean(this.chronicle.sideQuests[q.id])).length;
    const bonds = COMPANION_BONDS.filter((b) => (this.chronicle.bonds[b.id] || 0) >= 3).length;
    const rushBest = h[213] || 0;
    const rushStage = Math.round(h[211] || 0);
    const rush = (rushBest > 0.1 || rushStage >= 7) ? 6 : Math.max(0, Math.min(6, rushStage > 0 ? rushStage - 1 : 0));
    const pct = Math.min(100, Math.round((((regions / 16) + (slips / 16) + (steles / 12) + (quests / 6) + (bonds / 3) + (rush / 6)) / 6) * 100));
    if (pct >= 80 && ((this.chronicle.perksMask || 0) & 64) === 0) {
      this.chronicle.perksMask = ((this.chronicle.perksMask || 0) | 64) & 127;
      this.hooks.setStoryPerks?.(this.chronicle.perksMask);
      this.saveChronicle();
    }
    return { regions, slips, steles, quests, bonds, rush, pct };
  }

  getAscensionEnding(hud) {
    return resolveAscensionEnding(hud || this.lastHud || [], this.chronicle);
  }
}
