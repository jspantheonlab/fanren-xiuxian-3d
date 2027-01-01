import { XianxiaRenderer } from "./renderer.js";
import { P2PBattleNet, normalizeRoomCode } from "./p2p_net.js";
import { StoryController } from "./story_ui.js";
import {
  t,
  initLocale,
  setLocale,
  getLocale,
  onLocaleChange,
  bindLocaleButtons,
  SUPPORTED_LOCALES,
} from "./i18n.js";

// Input bitflags matching src/world.blood
const IN_FORWARD = 1;
const IN_BACK = 2;
const IN_LEFT = 4;
const IN_RIGHT = 8;
const IN_JUMP = 16;
const IN_DESCEND = 32;
const IN_DASH = 64;
const IN_ATTACK = 128;
const IN_SKILL_ARRAY = 256;
const IN_SKILL_THUNDER = 512;
const IN_SKILL_BOTTLE = 1024;
const IN_SKILL_SHIELD = 2048;
const IN_TOGGLE_FLIGHT = 4096;
const IN_TOGGLE_MEDITATE = 8192;
const IN_BREAKTHROUGH = 16384;
const IN_START_GAME = 32768;
const IN_RESTART = 65536;
const IN_PILL_HEAL = 131072;
const IN_PILL_BREAK = 262144;
const IN_PILL_FURY = 524288;
const IN_INTERACT = 1048576;
const IN_TOGGLE_WINGS = 2097152;
const IN_PARRY = 4194304;
const IN_EXECUTE = 8388608;
const IN_LOCK_TOGGLE = 16777216;
const IN_HEAVY_ATTACK = 33554432;
const IN_LOCK_NEXT = 67108864;
const IN_SKILL_CAULDRON = 134217728;
const IN_SKILL_MAGNET = 268435456;

const SCHOOL_NAMES = ["青竹劍修流", "神雷天師流", "乾藍冰魂流"];
const SCHOOL_SHORT = ["劍修", "雷師", "冰魂"];
const QUALITY_KEY = "fanren_quality_tier_v1";
const QUALITY_NAMES = ["流暢 Medium", "高畫質 High", "極致 Ultra"];
const STYLE_RANKS = [
  { kanji: "凡", title: "凡塵初試", bonus: "連招積勢" },
  { kanji: "靈", title: "靈動如風", bonus: "暴擊 +4%" },
  { kanji: "仙", title: "劍仙破空", bonus: "暴擊 +8%" },
  { kanji: "尊", title: "劍尊鎮世", bonus: "暴擊 +12%" },
  { kanji: "道", title: "大道無雙", bonus: "暴擊 +16%" },
];
const BOSS_INTRO_META = {
  1: { seal: "血禁", sub: "西方血色古戰場 · 妖氣貫日", zh: "血禁魔尊 · 墨蛟王", en: "INK-BLOOD DRAGON SOVEREIGN" },
  2: { seal: "虛天", sub: "虛天冰殿深處 · 寒潮封天", zh: "虛天冰尊 · 玄骨寒驪", en: "XUAN GU FROST SOVEREIGN" },
  3: { seal: "墜魔", sub: "墜魔古淵裂縫 · 魔焰焚空", zh: "墜魔古魔 · 血焰魔君", en: "ANCIENT DEVIL SOVEREIGN" },
  4: { seal: "九霄", sub: "九霄劍塚之巔 · 太古龍吟", zh: "九霄劍龍 · 太古雷蛟", en: "PRIMORDIAL THUNDER DRAGON" },
};
function formatTimerClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

const SAVE_STORAGE_KEY = "fanren_xiuxian_save_v1";
const PILL_NAMES = ["回春丹", "築基丹", "狂暴丹"];
const FORGE_NAMES = [
  "青竹蜂雲劍", "掌天瓶", "梵聖金光護體", "風雷翅",
  "虛天鼎", "元磁神光珠", "噬金蟲群", "金闕玉書護符",
];
const FORGE_GRADES = ["凡品", "法寶", "靈寶", "古寶", "通天靈寶", "玄天至寶"];
const RUNE_NAMES = ["未銘刻", "破軍銘文", "疾風銘文", "吸血魔紋", "辟邪雷紋"];
const MAT_NAMES = ["玄鐵精金", "金雷竹心", "太古妖丹"];
const RELIC_NAMES = { 1: "乾藍冰焰", 2: "虛天鼎", 3: "辟邪神雷珠" };
const AURA_NAMES = ["青竹蜂雲", "大庚金鋒", "乾藍冰焰", "梵聖血焰"];
const NANGONG_STAGES = [
  {
    quote: "「韓師弟，血色禁地煞氣愈發濃烈。我於太極靈台候你多時，這份掩月宗丹藥與靈石你且收下，切莫逞強。」",
    req: "仙緣條件：初次結識即可領取",
    reward: "贈禮：靈石 +25 · 藥材 +2 · 回春丹 ×1",
    btn: "✦ 接受掩月宗贈禮",
  },
  {
    quote: "「韓立，你劍意日漸凝練。這枚上古天狼殘魂『銀月』與你有緣，待你斬妖或採藥略有小成，我便為你喚醒她隨行護道！」",
    req: "仙緣條件：斬妖 ≥ 2 或 採藥 ≥ 2 或 達煉氣五層",
    reward: "贈禮：喚醒靈獸【銀月】隨行助戰 · 靈石 +35 · 築基丹 ×1",
    btn: "🌙 喚醒靈獸【銀月】",
  },
  {
    quote: "「不愧是能從血禁殺出的奇才！既已破境築基或力斬強敵，這份掩月秘寶且助你踏破虛天、飛升靈界，他日再會！」",
    req: "仙緣條件：達築基期 或 斬殺魔尊 ≥ 1 或 破境任一秘境",
    reward: "贈禮：靈石 +80 · 狂暴丹 ×2 · 築基丹 ×1",
    btn: "✨ 領取靈界之約厚禮",
  },
  {
    quote: "「大道漫漫，願你的青竹蜂雲劍與銀月始終照亮前路。太極靈台永遠為你敞開，隨時可歸來靜心吐納。」",
    req: "✦ 掩月宗全數仙緣已完成",
    reward: "太極靈台打坐常駐 2.5× 加速 · 靈獸銀月常伴左右",
    btn: "✦ 仙緣已圓滿",
  },
];
const ENEMY_SHORT_NAMES = {
  1: "金背妖螳",
  2: "血影魔修",
  3: "陰冥鬼魅",
  4: "墨蛟王",
  5: "玄骨寒驪",
  6: "血焰魔君",
  7: "太古雷蛟",
};

// Cultivation realm progression table (classic Daoist cultivation stages)
const REALMS = [
  { seal: "煉氣", zh: "煉氣一層", en: "Qi Condensation I" },
  { seal: "煉氣", zh: "煉氣五層", en: "Qi Condensation V" },
  { seal: "煉氣", zh: "煉氣大圓滿", en: "Qi Condensation Peak" },
  { seal: "築基", zh: "築基初期", en: "Foundation Establishment I" },
  { seal: "築基", zh: "築基後期", en: "Foundation Establishment II" },
  { seal: "結丹", zh: "結丹初期", en: "Core Formation Early" },
  { seal: "結丹", zh: "結丹後期", en: "Core Formation Late" },
  { seal: "元嬰", zh: "元嬰初期", en: "Nascent Soul" },
  { seal: "元嬰", zh: "元嬰大圓滿", en: "Nascent Soul Peak" },
  { seal: "化神", zh: "化神飛升", en: "Immortal Ascension" },
];

const QUESTS = [
  {
    zh: "採集千年靈草並御劍斬妖，積蓄修為踏入仙途",
    en: "Harvest Millennium Spirit Herbs & slay Forbidden Ground fiends to gather Cultivation XP.",
  },
  {
    zh: "前往中央太極靈台打坐 [C] 或繼續獵妖，突破「築基期」天劫 [B]",
    en: "Meditate at the Taiji Altar [C] & press [B] to survive Foundation Tribulation.",
  },
  {
    zh: "御劍飛行 [F] 探索懸空仙山，並赴西方血色禁地斬殺「墨蛟王」",
    en: "Ride your Flying Sword [F] to Floating Peaks & defeat the Ink-Blood Dragon in the West.",
  },
  {
    zh: "以掌天瓶 [3] 催熟靈草突破「元嬰期」，迎接九霄化神飛升大劫",
    en: "Mature Spirit Herbs [3], ascend through Nascent Soul & conquer the Ascension Tribulation.",
  },
  {
    zh: "化神大圓滿！已成靈界劍尊，可自由御劍遨遊並再戰墨蛟王",
    en: "Immortal Ascension complete! Roam the realm freely or challenge the reborn Ink-Blood Dragon.",
  },
];

const ZONES = [
  { id: 0, zh: "黃楓谷", en: "Yellow Maple Valley" },
  { id: 1, zh: "虛天冰殿", en: "Xu Tian Frost Palace" },
  { id: 2, zh: "墜魔古淵", en: "Fallen Demon Abyss" },
  { id: 3, zh: "九霄劍塚", en: "Nine-Heavens Sword Tomb" },
  { id: 4, zh: "天南論劍台", en: "Tiannan Duel Arena" },
];

const BGM_TRACKS = ["雲谷清晨", "寒殿流光", "深淵暗湧", "破陣", "萬劍長眠", "論劍"];
const BGM_MAX_SECONDS = 70; // longest piece in src/music.blood, rounded up
const BGM_VOLUME = 0.42;

const BOSS_INFO = {
  1: { zh: "血禁魔尊 · 墨蛟王", en: "Ink-Blood Dragon Sovereign" },
  2: { zh: "虛天冰尊 · 玄骨寒驪", en: "Xuan Gu Frost Sovereign" },
  3: { zh: "墜魔古魔 · 血焰魔君", en: "Ancient Devil Sovereign" },
  4: { zh: "九霄劍龍 · 太古雷蛟", en: "Primordial Thunder Dragon" },
};

function refreshLocaleTables() {
  for (let i = 0; i < 3; i++) {
    SCHOOL_NAMES[i] = t(`school.${i}`);
    SCHOOL_SHORT[i] = t(`school.short.${i}`);
    QUALITY_NAMES[i] = t(`quality.${i}`);
    PILL_NAMES[i] = t(`pill.${i}`);
    MAT_NAMES[i] = t(`mat.${i}`);
  }
  for (let i = 0; i < 5; i++) {
    STYLE_RANKS[i].kanji = t(`styleRank.${i}.kanji`);
    STYLE_RANKS[i].title = t(`styleRank.${i}.title`);
    STYLE_RANKS[i].bonus = t(`styleRank.${i}.bonus`);
    QUESTS[i].zh = t(`quest.${i}`);
    QUESTS[i].en = t(`quest.${i}`);
    ZONES[i].zh = t(`zone.${i}`);
    ZONES[i].en = t(`zone.en.${i}`);
  }
  for (let i = 1; i <= 4; i++) {
    BOSS_INTRO_META[i].seal = t(`boss.${i}.seal`);
    BOSS_INTRO_META[i].sub = t(`boss.${i}.sub`);
    BOSS_INTRO_META[i].zh = t(`boss.${i}.name`);
    BOSS_INTRO_META[i].en = t(`boss.${i}.en`);
    BOSS_INFO[i].zh = t(`boss.${i}.name`);
    BOSS_INFO[i].en = t(`boss.${i}.en`);
  }
  for (let i = 0; i < 8; i++) FORGE_NAMES[i] = t(`forge.${i}`);
  for (let i = 0; i < 6; i++) FORGE_GRADES[i] = t(`forge.grade.${i}`);
  for (let i = 0; i < 5; i++) RUNE_NAMES[i] = t(`rune.${i}`);
  for (let i = 1; i <= 3; i++) RELIC_NAMES[i] = t(`relic.${i}`);
  for (let i = 0; i < 4; i++) {
    AURA_NAMES[i] = t(`aura.${i}`);
    NANGONG_STAGES[i].quote = t(`nangong.${i}.quote`);
    NANGONG_STAGES[i].req = t(`nangong.${i}.req`);
    NANGONG_STAGES[i].reward = t(`nangong.${i}.reward`);
    NANGONG_STAGES[i].btn = t(`nangong.${i}.btn`);
  }
  for (let i = 1; i <= 7; i++) ENEMY_SHORT_NAMES[i] = t(`enemy.${i}`);
  for (let i = 0; i < 10; i++) {
    REALMS[i].seal = t(`realm.${i}.seal`);
    REALMS[i].zh = t(`realm.${i}.name`);
    REALMS[i].en = t(`realm.${i}.en`);
  }
  for (let i = 0; i < 6; i++) BGM_TRACKS[i] = t(`bgm.${i}`);
}

function formatNotice(code, val) {
  switch (code) {
    case 1: {
      const r = REALMS[Math.min(val, REALMS.length - 1)];
      return t("notice.1", { realm: r.zh });
    }
    case 2: return t("notice.2");
    case 3: return t("notice.3", { val });
    case 4: return t("notice.4", { val });
    case 5: return t("notice.5");
    case 6: return t("notice.6");
    case 7: return t("notice.7");
    case 8: return t("notice.8");
    case 10: return t("notice.9");
    case 11: return t("notice.10");
    case 12: {
      const zn = ZONES[Math.min(val, ZONES.length - 1)];
      return t("notice.11", { zone: zn.zh });
    }
    case 13:
      return val >= 3 ? t("notice.12.boss") : t("notice.12.wave", { val });
    case 14: {
      const zn = ZONES[Math.min(val, ZONES.length - 1)];
      return t("notice.13", { zone: zn.zh });
    }
    case 15: return t("notice.14");
    case 16: return t("notice.15");
    case 17: return t("notice.16", { val });
    case 18: return t("notice.17");
    case 19: return t("notice.18", { val });
    case 20: {
      const b = BOSS_INFO[val] || BOSS_INFO[1];
      return t("notice.19", { boss: b.zh });
    }
    case 21: return t("notice.20", { relic: RELIC_NAMES[val] || t("relic.fallback") });
    case 22: {
      const pid = Math.floor(val / 10);
      const qty = Math.max(1, val % 10);
      return t("notice.21", { pill: PILL_NAMES[pid] || t("pill.fallback"), qty });
    }
    case 23: {
      const slot = Math.floor(val / 10);
      const lv = val % 10;
      const grade = FORGE_GRADES[Math.min(5, Math.max(0, lv))];
      return t("notice.22", { forge: FORGE_NAMES[slot] || t("forge.fallback"), grade, lv });
    }
    case 24: return t("notice.23", { pill: PILL_NAMES[val] || t("pill.fallback") });
    case 25: return t("notice.24", { val });
    case 26: return t("notice.25");
    case 27: return val >= 3 ? t("notice.26.high") : t("notice.26.low");
    case 28: return t("notice.27", { aura: AURA_NAMES[val] || t("aura.fallback") });
    case 29: return t("notice.28");
    case 30: return val > 0 ? t("notice.29.on") : t("notice.29.off");
    case 31: return t("notice.30", { val });
    case 32: return t("notice.31");
    case 33: return t("notice.32", { val });
    case 34: return t("notice.33", { school: SCHOOL_NAMES[val] || SCHOOL_NAMES[0] });
    case 35: return val > 1 ? t("notice.34.up", { val }) : t("notice.34.start", { val });
    case 36: {
      const rank = val <= 95 ? "S+" : val <= 145 ? "S" : val <= 210 ? "A" : "B";
      return t("notice.35", { val, rank });
    }
    case 37: return t("notice.36", { cycle: val + 1 });
    case 38: return t("notice.37", { rune: RUNE_NAMES[val] || t("rune.fallback") });
    case 39: return t("notice.38", { mat: MAT_NAMES[val] || t("mat.fallback") });
    case 40: return t("notice.39", { val });
    case 41: return t("notice.40", { val });
    default:
      return "";
  }
}

// Composing a piece takes a few hundred ms (more on phones), so it runs off the main thread.
// Blood writes left then right, and uses the upper half of the buffer as reverb workspace.
const BGM_WORKER_SRC = `
let wasm, sr, len, ptr;
onmessage = ({ data }) => {
  if (data.module) {
    wasm = new WebAssembly.Instance(data.module).exports;
    if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();
    sr = data.sr;
    len = sr * data.seconds * 4;
    ptr = wasm.blood_alloc(len * 4, 16) >>> 0;
    return;
  }
  const frames = wasm.fanren_synth_bgm_track(data, sr, ptr, len) >>> 0;
  if (!frames) throw new Error("track " + data + " did not fit its buffer");
  const pcm = new Float32Array(wasm.memory.buffer, ptr, frames * 2).slice();
  postMessage({ trackId: data, pcm }, [pcm.buffer]);
};`;

const STUDIO_HERO_SFX = [
  [0, "sfx_sword"],
  [2, "sfx_thunder"],
  [7, "sfx_breakthrough"],
  [16, "sfx_chest"],
];

const AAA_SFX2_MAP = [
  [1, "sfx_parry", 0.56],
  [2, "sfx_stagger", 0.58],
  [4, "sfx_execute", 0.62],
  [8, "sfx_heavy", 0.52],
  [16, "sfx_boss_intro", 0.60],
  [32, "sfx_rank_up", 0.44],
  [64, "sfx_parry_guard", 0.34],
  [128, "sfx_forge_hammer", 0.58],
  [256, "sfx_cauldron_slam", 0.64],
];

class BloodAudioEngine {
  constructor(wasm, module) {
    this.wasm = wasm;
    this.module = module;
    this.ctx = null;
    this.muted = false;
    this.ducked = false;
    this.combatHeat = 0.0;
    this.ambTarget = 0.24;
    this.sfxBuffers = new Map();
    this.studioSfxBuffers = new Map();
    this.aaaSfxBuffers = new Map();
    this.ambBuffer = null;
    this.ambNode = null;
    this.ambGain = null;
    this.bgmBuffers = new Map();
    this.studioBgmBuffers = new Map();
    this.studioBgmPending = new Set();
    this.bgmMaster = null;
    this.bgmTone = null;
    this.activeTrack = -1;
    this.activeIsStudio = false;
    this.overrideTrack = -1;
    this.activeNode = null;
    this.activeGain = null;
    this.ready = false;
    this.sr = 22050;
  }

  _targetBgmGain() {
    if (this.muted) return 0;
    const base = this.ducked ? BGM_VOLUME * 0.14 : BGM_VOLUME;
    return base * (1.0 + this.combatHeat * 0.24);
  }

  _targetAmbGain() {
    if (this.muted || this.ducked) return 0;
    return this.ambTarget;
  }

  _requestStudioBgm(trackId) {
    if (!this.ctx || this.studioBgmBuffers.has(trackId) || this.studioBgmPending.has(trackId)) return;
    this.studioBgmPending.add(trackId);
    fetch(`./assets/audio/bgm_${trackId}.ogg`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (!buf) return;
        this.studioBgmBuffers.set(trackId, buf);
        // Seamlessly upgrade the live track from 22 kHz WASM fallback to 44.1 kHz Bloodshot studio master
        const wanted = this.overrideTrack >= 0 ? this.overrideTrack : this.activeTrack;
        if (this.ready && trackId === wanted && !this.activeIsStudio) {
          this._startBuffer(trackId, buf, true, 0.85);
        }
      })
      .catch(() => {});
  }

  _prefetchStudioSfx() {
    if (!this.ctx) return;
    for (const [id, name] of STUDIO_HERO_SFX) {
      if (this.studioSfxBuffers.has(id)) continue;
      fetch(`./assets/audio/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (buf) this.studioSfxBuffers.set(id, buf);
        })
        .catch(() => {});
    }
    for (const [, name] of AAA_SFX2_MAP) {
      if (this.aaaSfxBuffers.has(name)) continue;
      fetch(`./assets/audio/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (buf) this.aaaSfxBuffers.set(name, buf);
        })
        .catch(() => {});
    }
    if (!this.ambBuffer) {
      fetch("./assets/audio/amb_valley.ogg")
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (!buf || !this.ctx) return;
          this.ambBuffer = buf;
          this._startAmbienceLoop();
        })
        .catch(() => {});
    }
  }

  _startAmbienceLoop() {
    if (!this.ctx || !this.ambBuffer || this.ambNode) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(this._targetAmbGain(), this.ctx.currentTime + 1.4);
    g.connect(this.ctx.destination);
    const src = this.ctx.createBufferSource();
    src.buffer = this.ambBuffer;
    src.loop = true;
    src.connect(g);
    src.start(this.ctx.currentTime);
    this.ambGain = g;
    this.ambNode = src;
  }

  setCombatHeat(heat) {
    const h = Math.max(0, Math.min(1, Number(heat) || 0));
    if (Math.abs(h - this.combatHeat) < 0.02) return;
    this.combatHeat = h;
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.25);
    }
  }

  setAmbience(isOverworld, heat = 0, isTitle = false) {
    const want = isOverworld ? (isTitle ? 0.26 : Math.max(0.10, 0.22 - heat * 0.10)) : 0.04;
    if (Math.abs(want - this.ambTarget) < 0.015) return;
    this.ambTarget = want;
    if (this.ambGain && this.ctx) {
      this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), this.ctx.currentTime, 0.45);
    }
  }

  playMask2(mask2) {
    if (!this.ready || this.muted || !mask2) return;
    for (const [bit, name, vol] of AAA_SFX2_MAP) {
      if ((mask2 & bit) !== 0) {
        const b = this.aaaSfxBuffers.get(name);
        if (!b) continue;
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start();
      }
    }
  }

  // Returns studio-mastered 44.1 kHz stereo buffer if decoded; else instant Blood WASM fallback while fetching OGG.
  _trackBuffer(trackId) {
    this._requestStudioBgm(trackId);
    const studio = this.studioBgmBuffers.get(trackId);
    if (studio) return { buf: studio, isStudio: true };
    if (!this.bgmBuffers.has(trackId)) {
      this.bgmBuffers.set(trackId, null);
      this.bgmWorker.postMessage(trackId);
    }
    const fallback = this.bgmBuffers.get(trackId);
    return fallback ? { buf: fallback, isStudio: false } : null;
  }

  _startBgmWorker() {
    const url = URL.createObjectURL(new Blob([BGM_WORKER_SRC], { type: "text/javascript" }));
    this.bgmWorker = new Worker(url);
    this.bgmWorker.onmessage = ({ data: { trackId, pcm } }) => {
      const frames = pcm.length / 2;
      const buf = this.ctx.createBuffer(2, frames, this.sr);
      buf.copyToChannel(pcm.subarray(0, frames), 0);
      buf.copyToChannel(pcm.subarray(frames), 1);
      this.bgmBuffers.set(trackId, buf);
    };
    this.bgmWorker.onerror = (e) => console.error("BGM worker failed:", e.message);
    this.bgmWorker.postMessage({ module: this.module, sr: this.sr, seconds: BGM_MAX_SECONDS });
  }

  init() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    const sr = this.sr;

    // Synthesize all 18 SFX buffers directly inside Blood WASM (instant offline fallback)!
    const sfxMax = Math.floor(sr * 1.9);
    const sfxPtr = this.wasm.blood_alloc(sfxMax * 4, 16) >>> 0;
    for (let id = 0; id < 18; id++) {
      const count = this.wasm.fanren_synth_sfx(id, sr, sfxPtr, sfxMax) >>> 0;
      if (count > 0) {
        const buf = this.ctx.createBuffer(1, count, sr);
        const pcm = new Float32Array(this.wasm.memory.buffer, sfxPtr, count);
        buf.getChannelData(0).set(pcm);
        this.sfxBuffers.set(id, buf);
      }
    }
    this.wasm.blood_free(sfxPtr, sfxMax * 4);

    // Master BGM bus with smooth crossfade & gentle lowpass (opens to 18.5 kHz for 44.1 kHz studio OGGs)
    this.bgmMaster = this.ctx.createGain();
    this.bgmMaster.gain.value = this._targetBgmGain();
    this.bgmTone = this.ctx.createBiquadFilter();
    this.bgmTone.type = "lowpass";
    this.bgmTone.frequency.value = 18500;
    this.bgmMaster.connect(this.bgmTone);
    this.bgmTone.connect(this.ctx.destination);

    this._startBgmWorker();
    this._prefetchStudioSfx();
    this.ready = true;
    this.setTrack(this.overrideTrack >= 0 ? this.overrideTrack : 0);
  }

  _startBuffer(target, buf, isStudio, fadeSec = 1.35) {
    const now = this.ctx.currentTime;
    if (this.bgmTone) {
      this.bgmTone.frequency.setTargetAtTime(isStudio ? 18500 : 9000, now, 0.2);
    }

    // Fade out previous track smoothly
    if (this.activeNode && this.activeGain) {
      const oldNode = this.activeNode;
      const oldGain = this.activeGain;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        oldNode.stop(now + fadeSec + 0.1);
      } catch {}
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1.0, now + fadeSec);
    g.connect(this.bgmMaster);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(g);
    src.start(now);
    this.activeNode = src;
    this.activeGain = g;
    this.activeTrack = target;
    this.activeIsStudio = isStudio;
  }

  setTrack(trackId) {
    const target = this.overrideTrack >= 0 ? this.overrideTrack : trackId;
    if (!this.ready) return;
    if (target === this.activeTrack && this.activeIsStudio) return;
    const picked = this._trackBuffer(target);
    if (!picked) return;
    if (target === this.activeTrack && !picked.isStudio) return;
    this._startBuffer(target, picked.buf, picked.isStudio, target === this.activeTrack ? 0.85 : 1.35);
  }

  setOverride(trackId) {
    this.overrideTrack = trackId;
    if (this.ready && trackId >= 0) this.setTrack(trackId);
  }

  setDuck(ducked) {
    this.ducked = Boolean(ducked);
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.14);
    }
    if (this.ambGain && this.ctx) {
      this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), this.ctx.currentTime, 0.18);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.08);
    }
    if (this.ambGain && this.ctx) {
      this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), this.ctx.currentTime, 0.10);
    }
    return this.muted;
  }

  getStudioStatus() {
    return {
      ready: this.ready,
      activeTrack: this.activeTrack,
      activeIsStudio: this.activeIsStudio,
      studioBgmLoaded: Array.from(this.studioBgmBuffers.keys()).sort((a, b) => a - b),
      studioSfxLoaded: Array.from(this.studioSfxBuffers.keys()).sort((a, b) => a - b),
      aaaSfxLoaded: Array.from(this.aaaSfxBuffers.keys()).sort(),
      ambienceLoaded: Boolean(this.ambBuffer),
    };
  }

  playMask(mask) {
    if (!this.ready || this.muted || mask === 0) return;
    const map = [
      [1, 0, 0.28],      // SFX_SWORD
      [2, 1, 0.36],      // SFX_ARRAY
      [4, 2, 0.42],      // SFX_THUNDER
      [8, 3, 0.36],      // SFX_BOTTLE
      [16, 4, 0.36],     // SFX_SHIELD
      [32, 5, 0.34],     // SFX_HERB
      [64, 6, 0.22],     // SFX_HIT
      [128, 7, 0.48],    // SFX_BREAKTHROUGH
      [256, 2, 0.46],    // SFX_TRIBULATION
      [512, 8, 0.32],    // SFX_HURT
      [1024, 9, 0.44],   // SFX_BOSS_ROAR
      [2048, 10, 0.26],  // SFX_FLIGHT
      [4096, 11, 0.42],  // SFX_PORTAL
      [8192, 12, 0.50],  // SFX_DUNGEON_CLEAR
      [16384, 13, 0.36], // SFX_CRIT
      [32768, 14, 0.48], // SFX_PERFECT_DODGE
      [65536, 15, 0.44], // SFX_ALCHEMY
      [131072, 16, 0.48], // SFX_CHEST
      [262144, 17, 0.36], // SFX_NPC
    ];
    for (const [bit, id, vol] of map) {
      if ((mask & bit) !== 0) {
        const b = this.studioSfxBuffers.get(id) || this.sfxBuffers.get(id);
        if (!b) continue;
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start();
      }
    }
  }
}

async function boot() {
  // Initialize multi-locale i18n pack before building dynamic HUD / Title labels
  await initLocale();
  refreshLocaleTables();
  bindLocaleButtons();

  const canvas = document.getElementById("gl-canvas");
  const renderer = new XianxiaRenderer(canvas);
  // Kick off async loading of built-in CC0 VRoid anime models right away (zero blocking!)
  const vrmBoot = renderer.initDefaultVrms("./assets/models");

  // Load Blood-compiled WebAssembly 3D engine (works in both workspace /web/ & standalone static deploy!)
  const wasmCandidates = location.pathname.includes("/web/")
    ? ["../dist/fanren.wasm", "./fanren.wasm"]
    : ["./fanren.wasm", "../dist/fanren.wasm"];
  let resp = null;
  for (const wUrl of wasmCandidates) {
    const r = await fetch(wUrl);
    if (r.ok) { resp = r; break; }
  }
  if (!resp) throw new Error(`Failed to load fanren.wasm (${wasmCandidates.join(", ")})`);
  const bytes = await resp.arrayBuffer();
  const { instance, module } = await WebAssembly.instantiate(bytes);
  const wasm = instance.exports;
  if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();

  // Allocate persistent Blood World & GPU transfer buffers in WASM linear memory
  const worldSize = wasm.fanren_world_bytes() >>> 0;
  const worldPtr = wasm.blood_alloc(worldSize, 16) >>> 0;
  wasm.fanren_init(worldPtr, (Date.now() & 0xffffffff) >>> 0, 0);

  // Build & upload all procedural 3D meshes straight from Blood WASM!
  const meshCount = wasm.fanren_mesh_count() >>> 0;
  // Same capacities as MESH_MAX_FLOATS / MESH_MAX_INDICES in src/mesh.blood (12 floats/vert with UV)
  const maxVertFloats = 720000;
  const maxIndices = 400000;
  const vertPtr = wasm.blood_alloc(maxVertFloats * 4, 16) >>> 0;
  const idxPtr = wasm.blood_alloc(maxIndices * 4, 16) >>> 0;
  const cntPtr = wasm.blood_alloc(8, 16) >>> 0;

  for (let mid = 0; mid < meshCount; mid++) {
    const ok = wasm.fanren_build_mesh(mid, vertPtr, maxVertFloats, idxPtr, maxIndices, cntPtr, 2) >>> 0;
    if (ok) {
      const counts = new Uint32Array(wasm.memory.buffer, cntPtr, 2);
      const vc = counts[0];
      const ic = counts[1];
      const vSlice = new Float32Array(wasm.memory.buffer, vertPtr, vc * 12);
      const iSlice = new Uint32Array(wasm.memory.buffer, idxPtr, ic);
      renderer.uploadMesh(mid, vSlice, iSlice);
    }
  }
  wasm.blood_free(vertPtr, maxVertFloats * 4);
  wasm.blood_free(idxPtr, maxIndices * 4);
  wasm.blood_free(cntPtr, 8);

  // Kick off async loading of bloodshot-baked hero artifact GLBs, seamless PBR maps & physical skies!
  const studioBoot = renderer.initStudioAssets("./assets");
  const FILM_STOCK_KEY = "fanren_film_stock_v1";
  const getFilmStockName = (idx) => t(`film.${Math.max(0, Math.min(2, idx | 0))}`);
  const applyFilmStock = (stockIdx, persist = true) => {
    const s = Math.max(0, Math.min(2, Math.round(stockIdx || 0)));
    renderer.setFilmStock(s);
    document.querySelectorAll("[data-film-stock]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.filmStock) === s);
    });
    if (persist) {
      try { localStorage.setItem(FILM_STOCK_KEY, String(s)); } catch {}
    }
  };
  try {
    const savedStock = localStorage.getItem(FILM_STOCK_KEY);
    applyFilmStock(savedStock !== null ? Number(savedStock) : 0, false);
  } catch {
    applyFilmStock(0, false);
  }

  // Graphics Quality Preset Controller (Ultra / High / Medium)
  const applyQualityTier = (tier, persist = true) => {
    const q = Math.max(0, Math.min(2, Math.round(tier)));
    renderer.setQualityTier(q);
    document.querySelectorAll("[data-quality-pick]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.qualityPick) === q);
    });
    const qLbl = document.getElementById("btn-quality-lbl");
    if (qLbl) qLbl.textContent = t("quality.btn", { name: QUALITY_NAMES[q] || QUALITY_NAMES[2] });
    if (persist) {
      try { localStorage.setItem(QUALITY_KEY, String(q)); } catch {}
    }
  };
  try {
    const savedQ = localStorage.getItem(QUALITY_KEY);
    applyQualityTier(savedQ !== null ? Number(savedQ) : (renderer.isMobile ? 1 : 2), false);
  } catch {
    applyQualityTier(renderer.isMobile ? 1 : 2, false);
  }

  const HEADER_FLOATS = 64;
  const INST_FLOATS = 960 * 28;
  const PART_FLOATS = 220 * 12;
  const LIGHT_FLOATS = 8 * 8;
  const HUD_FLOATS = 256;
  const ENEMY_HUD_FLOATS = 20 * 10;
  const EVENT_FLOATS = 24 * 6;
  const SAVE_FLOATS = 48;

  const headerPtr = wasm.blood_alloc(HEADER_FLOATS * 4, 16) >>> 0;
  const instPtr = wasm.blood_alloc(INST_FLOATS * 4, 16) >>> 0;
  const partPtr = wasm.blood_alloc(PART_FLOATS * 4, 16) >>> 0;
  const lightPtr = wasm.blood_alloc(LIGHT_FLOATS * 4, 16) >>> 0;
  const hudPtr = wasm.blood_alloc(HUD_FLOATS * 4, 16) >>> 0;
  const remoteInPtr = wasm.blood_alloc(25 * 4, 16) >>> 0;
  const pvpOutPtr = wasm.blood_alloc(6 * 4, 16) >>> 0;
  const enemyHudPtr = wasm.blood_alloc(ENEMY_HUD_FLOATS * 4, 16) >>> 0;
  const eventPtr = wasm.blood_alloc(EVENT_FLOATS * 4, 16) >>> 0;
  const savePtr = wasm.blood_alloc(SAVE_FLOATS * 4, 16) >>> 0;

  // ---- Persistent localStorage Auto-Save / Resume Controller (supports v1 24-float & v2 32-float!) ----
  const readStoredSave = () => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length < 24) return null;
      const ver = Number(arr[0]);
      if (Math.abs(ver - 1) > 0.1 && Math.abs(ver - 2) > 0.1 && Math.abs(ver - 3) > 0.1 && Math.abs(ver - 4) > 0.1) return null;
      const hasProgress = (arr[1] > 0) || (arr[5] > 0) || (arr[10] > 0) || (arr[12] > 0) || (arr[14] > 0) || (arr[15] > 0) || (arr[16] > 0) || ((arr[24] || 0) > 0) || ((arr[45] || 0) > 0);
      return hasProgress ? arr.map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0)) : null;
    } catch {
      return null;
    }
  };
  let pendingSaveData = readStoredSave();
  let lastAutoSaveAt = performance.now();
  let lastSavedKeyHash = "";

  const applyPendingSaveIfAny = () => {
    if (!pendingSaveData || !wasm.fanren_import_save) return false;
    const len = Math.min(SAVE_FLOATS, pendingSaveData.length);
    const buf = new Float32Array(wasm.memory.buffer, savePtr, SAVE_FLOATS);
    buf.fill(0);
    buf.set(pendingSaveData.slice(0, len));
    const ok = wasm.fanren_import_save(worldPtr, savePtr, len) >>> 0;
    pendingSaveData = null;
    return ok === 1;
  };
  const saveProgressNow = (force = false) => {
    if (!wasm.fanren_export_save) return false;
    const written = wasm.fanren_export_save(worldPtr, savePtr, SAVE_FLOATS) >>> 0;
    if (written < SAVE_FLOATS) return false;
    const arr = Array.from(new Float32Array(wasm.memory.buffer, savePtr, SAVE_FLOATS)).map((v) => Math.round(v * 100) / 100);
    const hash = arr.join(",");
    if (!force && hash === lastSavedKeyHash) return false;
    lastSavedKeyHash = hash;
    lastAutoSaveAt = performance.now();
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(arr));
      return true;
    } catch {
      return false;
    }
  };
  const clearSavedProgress = () => {
    pendingSaveData = null;
    lastSavedKeyHash = "";
    try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch {}
  };
  const refreshTitleSaveBanner = () => {
    const pill = document.getElementById("title-save-pill");
    const btnStart = document.getElementById("btn-start");
    const btnNew = document.getElementById("btn-start-new");
    if (!pill || !btnStart || !btnNew) return;
    if (pendingSaveData) {
      const rIdx = Math.min(REALMS.length - 1, Math.max(0, Math.round(pendingSaveData[1])));
      const stones = Math.round(pendingSaveData[5] || 0);
      const clr = Math.round(pendingSaveData[12] || 0);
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
  };
  refreshTitleSaveBanner();

  const audio = new BloodAudioEngine(wasm, module);

  // ---- WebRTC P2P Multiplayer Battle & Co-op Controller ----
  let selectedP2pMode = "pvp";
  let localKoSentForRound = false;
  let lastSyncedZone = 0;
  let suppressZoneBroadcast = false;
  let wasRemoteConnected = false;

  const p2pModal = document.getElementById("p2p-modal");
  const p2pStatusEl = document.getElementById("p2p-status");
  const p2pNameInput = document.getElementById("p2p-name-input");
  const p2pJoinInput = document.getElementById("p2p-join-input");
  const p2pRoomBox = document.getElementById("p2p-room-box");
  const p2pRoomCodeEl = document.getElementById("p2p-room-code");
  const p2pConnectedBar = document.getElementById("p2p-connected-bar");
  const p2pSdpBox = document.getElementById("p2p-sdp-box");
  const p2pBtn = document.getElementById("btn-p2p");
  const p2pBtnBadge = document.getElementById("p2p-btn-badge");

  const updateP2pUi = (summary) => {
    if (p2pStatusEl) p2pStatusEl.textContent = summary.statusText;
    if (p2pConnectedBar) p2pConnectedBar.classList.toggle("hidden", !summary.connected);
    if (p2pBtn) p2pBtn.classList.toggle("connected", summary.connected);
    if (p2pBtnBadge) {
      p2pBtnBadge.textContent = summary.connected
        ? (summary.rttMs > 0 ? `${summary.rttMs}ms` : "LIVE")
        : "P2P";
    }
    const rttEl = document.getElementById("pvp-rtt");
    if (rttEl) rttEl.textContent = summary.rttMs > 0 ? `P2P ${summary.rttMs} ms` : "P2P LIVE";
  };

  const p2p = new P2PBattleNet({
    onStatus: (summary) => updateP2pUi(summary),
    onConnect: () => {
      audio.init();
      p2pModal.classList.add("hidden");
    },
    onStartRound: (isHost, isPvp) => {
      localKoSentForRound = false;
      audio.init();
      p2pModal.classList.add("hidden");
      if (wasm.fanren_pvp_start_round) {
        wasm.fanren_pvp_start_round(worldPtr, isHost ? 1 : 0, isPvp ? 1 : 0);
      }
      lastSyncedZone = isPvp ? 4 : 0;
    },
    onPvpHit: (dmg, fx, x, z) => {
      if (!wasm.fanren_pvp_apply_hit) return;
      const newHp = wasm.fanren_pvp_apply_hit(worldPtr, dmg, fx >>> 0, x, z);
      if (newHp <= 0.001 && !localKoSentForRound) {
        localKoSentForRound = true;
        p2p.sendLocalKo();
      }
    },
    onRemoteKo: () => {
      if (wasm.fanren_pvp_local_win) wasm.fanren_pvp_local_win(worldPtr);
    },
    onCoopEnemyDmg: (idx, dmg) => {
      if (wasm.fanren_coop_apply_enemy_dmg) wasm.fanren_coop_apply_enemy_dmg(worldPtr, idx | 0, dmg);
    },
    onCoopZone: (zone) => {
      if (wasm.fanren_enter_zone && zone >= 0 && zone <= 3) {
        suppressZoneBroadcast = true;
        wasm.fanren_enter_zone(worldPtr, zone >>> 0);
        lastSyncedZone = zone;
        suppressZoneBroadcast = false;
      }
    },
    onDisconnect: () => {
      localKoSentForRound = false;
      if (p2pRoomBox) p2pRoomBox.classList.add("hidden");
      const zeros = new Float32Array(wasm.memory.buffer, remoteInPtr, 25);
      zeros.fill(0);
      if (wasm.fanren_net_set_remote) wasm.fanren_net_set_remote(worldPtr, remoteInPtr, 25);
    },
  });

  // Input state (Desktop FPS Pointer-Lock + Drag Fallback + Mobile Touch)
  const keys = new Set();
  let pulseMask = 0;
  let camDyaw = 0;
  let camDpitch = 0;
  let camDzoom = 0;
  let dragging = false;
  let dragMoved = 0;
  let dragButton = 0;
  let lastMx = 0;
  let lastMy = 0;
  let mouseAttackHeld = false;
  let lmbDownAt = 0;
  let lmbChargeFrac = 0;
  let lmbHeavyFired = false;
  let bossIntroActive = false;

  const isTypingField = (target) => {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
  };

  // Mobile & Multi-Touch Environment Detection + Landscape-Only Orientation Guard (Portrait Mode Removed!)
  const isTouchEnv = Boolean(
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
    (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 1024)
  );
  if (isTouchEnv) document.body.classList.add("touch-mode");

  const isPortraitBlocked = () => window.innerHeight > window.innerWidth && window.innerWidth <= 900;
  const syncPortraitGuard = () => {
    const blocked = isPortraitBlocked();
    document.body.classList.toggle("portrait-blocked", blocked);
    if (blocked && document.pointerLockElement) {
      try { document.exitPointerLock(); } catch {}
    }
    return blocked;
  };
  const tryLockLandscape = async () => {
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
    syncPortraitGuard();
  };
  window.addEventListener("resize", syncPortraitGuard);
  window.addEventListener("orientationchange", () => setTimeout(syncPortraitGuard, 120));
  syncPortraitGuard();
  const btnLockLandscape = document.getElementById("btn-lock-landscape");
  if (btnLockLandscape) {
    btnLockLandscape.addEventListener("click", () => { tryLockLandscape(); });
  }

  // Desktop Fullscreen & FPS Pointer-Lock Controllers (never interferes with mobile touch!)
  const fpsCrosshairEl = document.getElementById("fps-crosshair");
  const fpsLockHintEl = document.getElementById("fps-lock-hint");
  const fullscreenBtn = document.getElementById("btn-fullscreen");
  const fullscreenLbl = document.getElementById("btn-fullscreen-lbl");

  const isDesktopMode = () => (
    !document.body.classList.contains("touch-mode") &&
    !(window.matchMedia && window.matchMedia("(pointer: coarse)").matches) &&
    window.innerWidth > 960
  );
  const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  let story = null;
  let activeStoryObj = null;
  let latestHudBuf = null;
  const anyOverlayOrModalOpen = () => {
    const titleOpen = document.getElementById("title-overlay").classList.contains("visible");
    const endOpen = document.getElementById("end-overlay").classList.contains("visible");
    const cinemaEl = document.getElementById("cinema-overlay");
    const cinemaOpen = Boolean(cinemaEl && !cinemaEl.classList.contains("hidden"));
    const helpOpen = !document.getElementById("help-modal").classList.contains("hidden");
    const vrmOpen = !document.getElementById("vrm-modal").classList.contains("hidden");
    const dungOpen = !document.getElementById("dungeon-modal").classList.contains("hidden");
    const pavOpen = !document.getElementById("pavilion-modal").classList.contains("hidden");
    const ngOpen = !document.getElementById("nangong-modal").classList.contains("hidden");
    const mapEl = document.getElementById("map-modal");
    const mapOpen = Boolean(mapEl && !mapEl.classList.contains("hidden"));
    const p2pOpen = !p2pModal.classList.contains("hidden");
    const pvpRes = document.getElementById("pvp-result");
    const pvpResOpen = Boolean(pvpRes && !pvpRes.classList.contains("hidden"));
    const storyOpen = Boolean(story && story.isBlockingOpen());
    return titleOpen || endOpen || cinemaOpen || helpOpen || vrmOpen || dungOpen || pavOpen || ngOpen || mapOpen || p2pOpen || pvpResOpen || storyOpen;
  };
  const syncFullscreenUi = () => {
    const fs = isFullscreen();
    if (fullscreenBtn) fullscreenBtn.classList.toggle("active", fs);
    if (fullscreenLbl) fullscreenLbl.textContent = fs ? t("sys.fsExit") : t("sys.fsEnter");
  };
  const requestDesktopFullscreen = (andLockPointer = false) => {
    if (!isDesktopMode()) return;
    if (isFullscreen()) {
      if (andLockPointer) requestFpsPointerLock();
      return;
    }
    const root = document.documentElement;
    const fn = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!fn) {
      if (andLockPointer) requestFpsPointerLock();
      return;
    }
    try {
      const p = fn.call(root, { navigationUI: "hide" });
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (andLockPointer) requestFpsPointerLock();
        }).catch(() => {
          if (andLockPointer) requestFpsPointerLock();
        });
      } else if (andLockPointer) {
        requestFpsPointerLock();
      }
    } catch {
      if (andLockPointer) requestFpsPointerLock();
    }
  };
  const toggleFullscreen = () => {
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try {
          const p = exit.call(document);
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch {}
      }
    } else {
      const root = document.documentElement;
      const fn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (fn) {
        try {
          const p = fn.call(root, { navigationUI: "hide" });
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch {}
      }
    }
  };
  const syncFpsUi = () => {
    const desktop = isDesktopMode();
    const blocked = anyOverlayOrModalOpen();
    document.body.classList.toggle("modal-open", blocked);
    const locked = document.pointerLockElement === canvas && desktop && !blocked;
    document.body.classList.toggle("fps-locked", locked);
    if (!locked) mouseAttackHeld = false;
    if (fpsCrosshairEl) fpsCrosshairEl.classList.toggle("hidden", !locked);
    if (fpsLockHintEl) fpsLockHintEl.classList.toggle("hidden", !desktop || blocked || locked);
  };
  const requestFpsPointerLock = () => {
    if (!isDesktopMode() || anyOverlayOrModalOpen() || document.pointerLockElement === canvas) return;
    if (typeof canvas.requestPointerLock !== "function") return;
    try {
      const res = canvas.requestPointerLock();
      if (res && typeof res.catch === "function") res.catch(() => {});
    } catch {}
  };
  const exitFpsPointerLock = () => {
    mouseAttackHeld = false;
    if (document.pointerLockElement && typeof document.exitPointerLock === "function") {
      try { document.exitPointerLock(); } catch {}
    }
  };

  document.addEventListener("fullscreenchange", syncFullscreenUi);
  document.addEventListener("webkitfullscreenchange", syncFullscreenUi);
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) dragging = false;
    syncFpsUi();
  });
  document.addEventListener("pointerlockerror", () => syncFpsUi());
  window.addEventListener("resize", syncFpsUi);
  if (fullscreenBtn) {
    fullscreenBtn.addEventListener("click", () => {
      audio.init();
      toggleFullscreen();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (isTypingField(e.target)) return;
    const cinemaEl = document.getElementById("cinema-overlay");
    if (cinemaEl && !cinemaEl.classList.contains("hidden")) {
      if (e.code === "Escape" || e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        closeCutscene();
      }
      return;
    }
    if (story && story.isDialogueOrCardOpen()) {
      const cardEl = document.getElementById("chapter-card");
      const cardOpen = Boolean(cardEl && !cardEl.classList.contains("hidden"));
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (cardOpen) story.finishChapterCard();
        else story.advanceDialogue();
      } else if (e.code === "Escape") {
        e.preventDefault();
        if (cardOpen) story.finishChapterCard();
        else story.skipDialogue();
      }
      return;
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) {
      e.preventDefault();
    }
    if (bossIntroActive && (e.code === "Space" || e.code === "Escape" || e.code === "Enter")) {
      if (wasm.fanren_skip_cinematic) wasm.fanren_skip_cinematic(worldPtr);
      return;
    }
    if (e.code === "Tab" && !anyOverlayOrModalOpen()) {
      pulseMask |= e.shiftKey ? IN_LOCK_NEXT : IN_LOCK_TOGGLE;
      return;
    }
    if (e.code === "KeyQ" && !e.repeat && !anyOverlayOrModalOpen()) {
      pulseMask |= IN_PARRY;
      return;
    }
    if (e.code === "KeyE" && !e.repeat && !anyOverlayOrModalOpen()) {
      pulseMask |= IN_EXECUTE;
      return;
    }
    if (e.code === "KeyZ" && !e.repeat && !anyOverlayOrModalOpen()) {
      pulseMask |= IN_HEAVY_ATTACK;
      return;
    }
    if (e.code === "Escape") {
      if (story && story.isShowcaseOpen && story.isShowcaseOpen()) {
        story.closeShowcase();
        return;
      }
      const helpOpen = !document.getElementById("help-modal").classList.contains("hidden");
      const vrmOpen = !document.getElementById("vrm-modal").classList.contains("hidden");
      const dungOpen = !document.getElementById("dungeon-modal").classList.contains("hidden");
      const pavOpen = !document.getElementById("pavilion-modal").classList.contains("hidden");
      const ngOpen = !document.getElementById("nangong-modal").classList.contains("hidden");
      const mapEl = document.getElementById("map-modal");
      const mapOpen = Boolean(mapEl && !mapEl.classList.contains("hidden"));
      const chronEl = document.getElementById("chronicle-modal");
      const chronOpen = Boolean(chronEl && !chronEl.classList.contains("hidden"));
      const sysEl = document.getElementById("sys-drawer");
      const sysOpen = Boolean(sysEl && !sysEl.classList.contains("hidden"));
      const p2pOpen = !p2pModal.classList.contains("hidden");
      if (helpOpen || vrmOpen || dungOpen || pavOpen || ngOpen || mapOpen || chronOpen || sysOpen || p2pOpen) {
        closeAllModals();
        syncFpsUi();
      }
      return;
    }
    if (e.code === "Enter" && document.getElementById("title-overlay").classList.contains("visible")) {
      audio.init();
      applyPendingSaveIfAny();
      pulseMask |= IN_START_GAME;
      document.getElementById("title-overlay").classList.remove("visible");
      if (isDesktopMode()) {
        requestDesktopFullscreen(true);
      }
      syncFpsUi();
      return;
    }
    keys.add(e.code);
    if (e.code === "KeyG" && !document.getElementById("title-overlay").classList.contains("visible")) {
      triggerWorldInteract();
      return;
    }
    if (e.code === "KeyP" && !document.getElementById("title-overlay").classList.contains("visible")) {
      const pm = document.getElementById("pavilion-modal");
      const willOpen = pm.classList.contains("hidden");
      closeAllModals();
      if (willOpen) {
        pm.classList.remove("hidden");
        exitFpsPointerLock();
      } else if (isDesktopMode()) {
        requestFpsPointerLock();
      }
      syncFpsUi();
      return;
    }
    if (e.code === "KeyM" && !document.getElementById("title-overlay").classList.contains("visible")) {
      const mm = document.getElementById("map-modal");
      if (mm) {
        const willOpen = mm.classList.contains("hidden");
        closeAllModals();
        if (willOpen) {
          mm.classList.remove("hidden");
          exitFpsPointerLock();
        } else if (isDesktopMode()) {
          requestFpsPointerLock();
        }
        syncFpsUi();
      }
      return;
    }
    if (e.code === "KeyN" && !document.getElementById("title-overlay").classList.contains("visible") && story) {
      story.toggleChronicle();
      return;
    }
    if (e.code === "F3") {
      e.preventDefault();
      cyclePerfMode();
      return;
    }
    if (e.code === "KeyH" || e.code === "Slash") {
      const hm = document.getElementById("help-modal");
      const willOpen = hm.classList.contains("hidden");
      hm.classList.toggle("hidden");
      if (willOpen) exitFpsPointerLock();
      syncFpsUi();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    mouseAttackHeld = false;
    dragging = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    audio.init();
    if (document.pointerLockElement === canvas) {
      // Action combat mouse bindings: LMB tap = 4-hit combo, hold >= 0.42s release = Great Geng Heavy Cleave!
      if (e.button === 0) {
        mouseAttackHeld = true;
        lmbDownAt = performance.now();
        lmbHeavyFired = false;
        pulseMask |= IN_ATTACK;
      } else if (e.button === 2) {
        pulseMask |= IN_SKILL_ARRAY;
      } else if (e.button === 1) {
        e.preventDefault();
        pulseMask |= IN_LOCK_TOGGLE;
      }
      return;
    }
    if (e.button === 1 && !anyOverlayOrModalOpen()) {
      e.preventDefault();
      pulseMask |= IN_LOCK_TOGGLE;
      return;
    }
    if (isDesktopMode() && !anyOverlayOrModalOpen()) {
      if (e.button === 0) {
        lmbDownAt = performance.now();
        lmbHeavyFired = false;
        requestFpsPointerLock();
      } else if (e.button === 2) {
        pulseMask |= IN_SKILL_ARRAY;
        requestFpsPointerLock();
        return;
      }
    }
    // Seamless drag-orbit fallback when pointer lock is inactive/unavailable
    dragging = true;
    dragMoved = 0;
    dragButton = e.button;
    lastMx = e.clientX;
    lastMy = e.clientY;
  });
  window.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas) {
      // Clamp anomalous first-frame pointer-lock spikes for rock-solid FPS mouselook
      const mx = Math.max(-180, Math.min(180, e.movementX || 0));
      const my = Math.max(-180, Math.min(180, e.movementY || 0));
      camDyaw -= mx * 0.0028;
      camDpitch += my * 0.0024;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastMx;
    const dy = e.clientY - lastMy;
    lastMx = e.clientX;
    lastMy = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    camDyaw -= dx * 0.0058;
    camDpitch += dy * 0.0046;
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) {
      const heldMs = lmbDownAt > 0 ? (performance.now() - lmbDownAt) : 0;
      if (heldMs >= 420 && !lmbHeavyFired && !anyOverlayOrModalOpen()) {
        pulseMask |= IN_HEAVY_ATTACK;
        lmbHeavyFired = true;
      }
      mouseAttackHeld = false;
      lmbDownAt = 0;
      lmbChargeFrac = 0;
    }
    if (dragging && dragMoved < 8) {
      if (dragButton === 0 && !lmbHeavyFired) pulseMask |= IN_ATTACK;
      else if (dragButton === 2) pulseMask |= IN_SKILL_ARRAY;
    }
    dragging = false;
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    camDzoom += Math.sign(e.deltaY) * 1.45;
  }, { passive: false });

  // Mobile & Multi-Touch Input State (Virtual Joystick + Orbit + Pinch Zoom + Action Pad)

  let joyX = 0;
  let joyY = 0;
  let joyTouchId = null;
  let joyOriginX = 0;
  let joyOriginY = 0;
  let joyFloating = false;
  let touchJumpHeld = false;
  let touchDescendHeld = false;
  let touchAttackHeld = false;

  // Unlock WebAudio cleanly on first touch on iOS / Android
  window.addEventListener("touchstart", () => {
    document.body.classList.add("touch-mode");
    exitFpsPointerLock();
    syncFpsUi();
    audio.init();
  }, { passive: true, once: true });

  // Virtual Analog Joystick: Left Side of Screen = Dynamic Movement!
  // Works both on #touch-joy AND anywhere on the left half of the canvas so the left thumb never misses!
  const joyEl = document.getElementById("touch-joy");
  const joyKnob = document.getElementById("touch-joy-knob");
  const beginJoyAt = (touch, floating) => {
    if (!joyEl) return;
    joyTouchId = touch.identifier;
    joyFloating = floating;
    if (floating) {
      const w = joyEl.offsetWidth || 88;
      const h = joyEl.offsetHeight || 88;
      const cx = Math.max(w * 0.55, Math.min(window.innerWidth * 0.44, touch.clientX));
      const cy = Math.max(h * 0.55 + 48, Math.min(window.innerHeight - h * 0.55 - 8, touch.clientY));
      joyOriginX = cx;
      joyOriginY = cy;
      joyEl.style.left = `${(cx - w * 0.5).toFixed(1)}px`;
      joyEl.style.top = `${(cy - h * 0.5).toFixed(1)}px`;
      joyEl.style.bottom = "auto";
      joyEl.classList.add("active-float");
    } else {
      const rect = joyEl.getBoundingClientRect();
      joyOriginX = rect.left + rect.width * 0.5;
      joyOriginY = rect.top + rect.height * 0.5;
      joyEl.classList.add("active-float");
    }
    updateJoyFromPoint(touch.clientX, touch.clientY);
  };
  const updateJoyFromPoint = (clientX, clientY) => {
    if (!joyEl || !joyKnob) return;
    const maxR = (joyEl.offsetWidth || 96) * 0.38;
    let dx = clientX - joyOriginX;
    let dy = clientY - joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyX = dx / maxR;
    joyY = dy / maxR;
    joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };
  const resetJoy = () => {
    joyTouchId = null;
    joyX = 0;
    joyY = 0;
    if (joyKnob) joyKnob.style.transform = "translate3d(0, 0, 0)";
    if (joyEl) {
      joyEl.classList.remove("active-float");
      if (joyFloating) {
        joyEl.style.left = "";
        joyEl.style.top = "";
        joyEl.style.bottom = "";
      }
    }
    joyFloating = false;
  };
  if (joyEl) {
    joyEl.addEventListener("touchstart", (e) => {
      e.preventDefault();
      audio.init();
      if (joyTouchId !== null) return;
      beginJoyAt(e.changedTouches[0], false);
    }, { passive: false });
    joyEl.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) updateJoyFromPoint(t.clientX, t.clientY);
      }
    }, { passive: false });
    const onJoyEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoy();
      }
    };
    joyEl.addEventListener("touchend", onJoyEnd, { passive: true });
    joyEl.addEventListener("touchcancel", onJoyEnd, { passive: true });
  }

  // Split-Screen Mobile Touch Controls on Canvas:
  //   - LEFT HALF (< 48% width): Dynamic floating movement joystick (never fires accidental attacks!)
  //   - RIGHT HALF (>= 48% width): Tap for Normal Attack (4-hit combo), hold for Charged Heavy Cleave, drag to orbit camera, 2-finger pinch to zoom!
  const camTouches = new Map();
  let camTapMoved = 0;
  let camTapTime = 0;
  let lastPinchDist = 0;
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    audio.init();
    const splitX = window.innerWidth * 0.48;
    for (const t of e.changedTouches) {
      if (t.clientX < splitX && joyTouchId === null) {
        beginJoyAt(t, true);
      } else {
        camTouches.set(t.identifier, { x: t.clientX, y: t.clientY, startX: t.clientX });
        if (camTouches.size === 1) {
          camTapMoved = 0;
          camTapTime = performance.now();
          lastPinchDist = 0;
        } else if (camTouches.size >= 2) {
          const pts = Array.from(camTouches.values());
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          camTapMoved = 999; // never fire attack during 2-finger pinch
        }
      }
    }
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        updateJoyFromPoint(t.clientX, t.clientY);
        continue;
      }
      const prev = camTouches.get(t.identifier);
      if (!prev) continue;
      if (camTouches.size === 1) {
        const dx = t.clientX - prev.x;
        const dy = t.clientY - prev.y;
        prev.x = t.clientX;
        prev.y = t.clientY;
        camTapMoved += Math.abs(dx) + Math.abs(dy);
        camDyaw -= dx * 0.0072;
        camDpitch += dy * 0.0056;
      } else {
        prev.x = t.clientX;
        prev.y = t.clientY;
      }
    }
    if (camTouches.size >= 2) {
      const pts = Array.from(camTouches.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 1) {
        camDzoom -= (dist - lastPinchDist) * 0.025;
      }
      lastPinchDist = dist;
    }
  }, { passive: false });
  const onCamTouchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        resetJoy();
        continue;
      }
      const wasSingle = camTouches.size === 1 && camTouches.has(t.identifier);
      const info = camTouches.get(t.identifier);
      camTouches.delete(t.identifier);
      if (wasSingle && camTouches.size === 0 && info && info.startX >= window.innerWidth * 0.48 && camTapMoved < 14) {
        const heldMs = performance.now() - camTapTime;
        if (heldMs >= 420) {
          pulseMask |= IN_HEAVY_ATTACK;
        } else {
          pulseMask |= IN_ATTACK;
        }
      }
    }
    if (camTouches.size < 2) lastPinchDist = 0;
  };
  canvas.addEventListener("touchend", onCamTouchEnd, { passive: true });
  canvas.addEventListener("touchcancel", onCamTouchEnd, { passive: true });

  // Mobile Right-Side Action Pad: Big Primary Normal Attack (tap/hold combo), Jump/Ascend, Wind-Thunder Dash, Parry, Lock-On & Execute!
  const bindHoldBtn = (id, onChange, onPulse = null) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const down = (e) => {
      e.preventDefault();
      audio.init();
      btn.classList.add("pressed");
      if (onChange) onChange(true);
      if (onPulse) onPulse();
    };
    const up = (e) => {
      if (e) e.preventDefault();
      btn.classList.remove("pressed");
      if (onChange) onChange(false);
    };
    btn.addEventListener("touchstart", down, { passive: false });
    btn.addEventListener("touchend", up, { passive: false });
    btn.addEventListener("touchcancel", up, { passive: false });
    btn.addEventListener("mousedown", down);
    window.addEventListener("mouseup", () => { btn.classList.remove("pressed"); if (onChange) onChange(false); });
  };
  bindHoldBtn("btn-m-attack", (v) => { touchAttackHeld = v; }, () => { pulseMask |= IN_ATTACK; });
  bindHoldBtn("btn-m-jump", (v) => { touchJumpHeld = v; }, () => { pulseMask |= IN_JUMP; });
  bindHoldBtn("btn-m-descend", (v) => { touchDescendHeld = v; });
  bindHoldBtn("btn-m-dash", null, () => { pulseMask |= IN_DASH; });
  bindHoldBtn("btn-m-parry", null, () => { pulseMask |= IN_PARRY; });
  bindHoldBtn("btn-m-exec", null, () => { pulseMask |= IN_EXECUTE; });
  bindHoldBtn("btn-m-lock", null, () => { pulseMask |= IN_LOCK_TOGGLE; });

  // Modal close buttons
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) target.classList.add("hidden");
      syncFpsUi();
    });
  });

  // DOM buttons
  const pavilionModal = document.getElementById("pavilion-modal");
  const nangongModal = document.getElementById("nangong-modal");
  const pavStatusEl = document.getElementById("pav-status");
  const mapModal = document.getElementById("map-modal");
  const sysDrawer = document.getElementById("sys-drawer");
  const btnSysDrawer = document.getElementById("btn-sys-drawer");
  const closeSysDrawer = () => {
    if (sysDrawer) sysDrawer.classList.add("hidden");
    if (btnSysDrawer) btnSysDrawer.setAttribute("aria-expanded", "false");
  };
  const closeNonStoryModals = () => {
    document.getElementById("vrm-modal").classList.add("hidden");
    document.getElementById("help-modal").classList.add("hidden");
    document.getElementById("dungeon-modal").classList.add("hidden");
    if (pavilionModal) pavilionModal.classList.add("hidden");
    if (nangongModal) nangongModal.classList.add("hidden");
    if (mapModal) mapModal.classList.add("hidden");
    closeSysDrawer();
    p2pModal.classList.add("hidden");
  };
  const closeAllModals = () => {
    closeNonStoryModals();
    if (story) {
      story.closeChronicle();
      story.closeAllStoryOverlays();
    }
  };
  story = new StoryController({
    audio,
    grantReward: (r) => {
      if (!r || !wasm.fanren_grant_story_reward) return;
      wasm.fanren_grant_story_reward(
        worldPtr,
        (r.stones || 0) >>> 0,
        (r.herbs || 0) >>> 0,
        Number(r.xp || 0),
        (r.pHeal || 0) >>> 0,
        (r.pBreak || 0) >>> 0,
        (r.pFury || 0) >>> 0,
        (r.flags || 0) >>> 0,
      );
    },
    saveNow: (force) => saveProgressNow(force),
    exitPointerLock: () => exitFpsPointerLock(),
    syncFpsUi: () => syncFpsUi(),
    closeOtherModals: () => closeNonStoryModals(),
    openPavilion: () => {
      if (!pavilionModal) return;
      closeAllModals();
      pavilionModal.classList.remove("hidden");
      if (pavStatusEl) pavStatusEl.textContent = t("pav.elderGreet");
      exitFpsPointerLock();
      syncFpsUi();
    },
    claimNangong: () => (wasm.fanren_claim_nangong ? (wasm.fanren_claim_nangong(worldPtr) >>> 0) : 0),
    triggerInkPulse: (r, g, b, s) => renderer.triggerInkPulse(r, g, b, s),
  });
  const btnChronicle = document.getElementById("btn-chronicle");
  if (btnChronicle) {
    btnChronicle.addEventListener("click", () => {
      audio.init();
      closeSysDrawer();
      story.openChronicle();
    });
  }
  const btnQuestOpen = document.getElementById("btn-quest-open");
  if (btnQuestOpen) {
    btnQuestOpen.addEventListener("click", () => {
      audio.init();
      story.openChronicle("volumes");
    });
  }
  if (btnSysDrawer && sysDrawer) {
    btnSysDrawer.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = sysDrawer.classList.contains("hidden");
      sysDrawer.classList.toggle("hidden", !willOpen);
      btnSysDrawer.setAttribute("aria-expanded", willOpen ? "true" : "false");
      if (willOpen) exitFpsPointerLock();
    });
    document.addEventListener("click", (e) => {
      if (!sysDrawer.classList.contains("hidden") && !sysDrawer.contains(e.target) && !btnSysDrawer.contains(e.target)) {
        closeSysDrawer();
      }
    });
  }
  let minimapNorthLock = false;
  const syncMapLockButtons = () => {
    const btnNorth = document.getElementById("btn-map-north");
    const btnFullLock = document.getElementById("btn-fullmap-lock");
    if (btnNorth) {
      btnNorth.textContent = minimapNorthLock ? t("map.northShort") : t("map.rotShort");
      btnNorth.classList.toggle("locked", minimapNorthLock);
      btnNorth.title = minimapNorthLock ? t("map.northTip") : t("map.rotTip");
    }
    if (btnFullLock) {
      btnFullLock.textContent = minimapNorthLock ? t("map.fullNorth") : t("map.fullRot");
    }
  };
  const toggleMapModal = () => {
    if (!mapModal) return;
    audio.init();
    const wasHidden = mapModal.classList.contains("hidden");
    closeAllModals();
    if (wasHidden) {
      mapModal.classList.remove("hidden");
      exitFpsPointerLock();
    }
    syncFpsUi();
  };
  const minimapCanvas = document.getElementById("minimap");
  if (minimapCanvas) {
    minimapCanvas.addEventListener("click", toggleMapModal);
    minimapCanvas.addEventListener("keydown", (e) => {
      if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); toggleMapModal(); }
    });
  }
  const btnMapExpand = document.getElementById("btn-map-expand");
  if (btnMapExpand) btnMapExpand.addEventListener("click", toggleMapModal);
  const btnMapNorth = document.getElementById("btn-map-north");
  if (btnMapNorth) {
    btnMapNorth.addEventListener("click", (e) => {
      e.stopPropagation();
      minimapNorthLock = !minimapNorthLock;
      syncMapLockButtons();
    });
  }
  const btnFullmapLock = document.getElementById("btn-fullmap-lock");
  if (btnFullmapLock) {
    btnFullmapLock.addEventListener("click", () => {
      minimapNorthLock = !minimapNorthLock;
      syncMapLockButtons();
    });
  }
  syncMapLockButtons();
  let lastInteractKind = 0;
  const triggerWorldInteract = () => {
    audio.init();
    if (!wasm.fanren_interact) return;
    const res = wasm.fanren_interact(worldPtr) >>> 0;
    if (res === 1 && story) {
      story.openNpcDialogue("nangong", latestHudBuf);
    } else if (res === 2 && story) {
      story.openNpcDialogue("lihuayuan", latestHudBuf);
    } else if (res === 3) {
      saveProgressNow(true);
    }
  };
  const interactBtn = document.getElementById("interact-prompt");
  if (interactBtn) {
    interactBtn.addEventListener("click", () => triggerWorldInteract());
  }
  const btnNangongClaim = document.getElementById("btn-nangong-claim");
  if (btnNangongClaim) {
    btnNangongClaim.addEventListener("click", () => {
      audio.init();
      const ok = wasm.fanren_claim_nangong ? (wasm.fanren_claim_nangong(worldPtr) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
      }
    });
  }
  // Milestone 2: Bloodshot Path-Traced Title Backdrop & Fullscreen Skippable Cutscene Player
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
  const titleCinemaBg = document.getElementById("title-cinema-bg");
  const cinemaOverlay = document.getElementById("cinema-overlay");
  const cinemaVideo = document.getElementById("cinema-video");
  const cinemaTagEl = document.getElementById("cinema-tag");
  const cinemaTitleEl = document.getElementById("cinema-title");
  const cinemaSubEl = document.getElementById("cinema-sub");
  const cinemaProgressEl = document.getElementById("cinema-progress-fill");
  const btnCinemaSkip = document.getElementById("btn-cinema-skip");
  let activeCinemaId = null;
  const playedBreakthroughCutscenes = new Set();
  let playedSovereignCutscene = false;

  if (titleCinemaBg) {
    const markTitleBgReady = () => titleCinemaBg.classList.add("ready");
    titleCinemaBg.addEventListener("loadeddata", markTitleBgReady);
    titleCinemaBg.addEventListener("canplay", markTitleBgReady);
    // Attach lazily AFTER WebGL2 + Blood WASM boot so video decode never competes with engine init
    setTimeout(() => {
      if (!document.getElementById("title-overlay").classList.contains("visible")) return;
      titleCinemaBg.src = "./assets/cinema/title_opening.webm";
      const p = titleCinemaBg.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }, 180);
  }
  const pauseTitleBackdrop = () => {
    if (titleCinemaBg && !titleCinemaBg.paused) {
      try { titleCinemaBg.pause(); } catch {}
    }
  };
  const closeCutscene = () => {
    if (!cinemaOverlay || cinemaOverlay.classList.contains("hidden")) return;
    const prev = CINEMAS[activeCinemaId];
    activeCinemaId = null;
    if (cinemaVideo) {
      try { cinemaVideo.pause(); } catch {}
      cinemaVideo.removeAttribute("src");
      try { cinemaVideo.load(); } catch {}
    }
    if (cinemaProgressEl) cinemaProgressEl.style.width = "0%";
    cinemaOverlay.classList.add("hidden");
    audio.setDuck(false);
    if (prev && prev.ink) {
      renderer.triggerInkPulse(prev.ink[0], prev.ink[1], prev.ink[2], 0.85);
    }
    syncFpsUi();
  };
  const playCutscene = (id) => {
    const cfg = CINEMAS[id];
    if (!cfg || !cinemaOverlay || !cinemaVideo) return false;
    closeAllModals();
    exitFpsPointerLock();
    activeCinemaId = id;
    if (cinemaTagEl) cinemaTagEl.textContent = cfg.tag;
    if (cinemaTitleEl) cinemaTitleEl.textContent = cfg.title;
    if (cinemaSubEl) cinemaSubEl.textContent = cfg.sub;
    if (cinemaProgressEl) cinemaProgressEl.style.width = "0%";
    cinemaVideo.muted = Boolean(cfg.muted || audio.muted);
    cinemaVideo.loop = false;
    cinemaVideo.src = cfg.src;
    cinemaVideo.currentTime = 0;
    cinemaOverlay.classList.remove("hidden");
    if (!cfg.muted) audio.setDuck(true);
    syncFpsUi();
    const playPromise = cinemaVideo.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Autoplay with audio blocked -> retry muted cleanly so the visual still plays!
        cinemaVideo.muted = true;
        const p2 = cinemaVideo.play();
        if (p2 && typeof p2.catch === "function") p2.catch(() => {});
      });
    }
    return true;
  };
  if (cinemaVideo) {
    cinemaVideo.addEventListener("timeupdate", () => {
      if (!cinemaProgressEl || !cinemaVideo.duration || !isFinite(cinemaVideo.duration)) return;
      const pct = Math.min(100, Math.max(0, (cinemaVideo.currentTime / cinemaVideo.duration) * 100));
      cinemaProgressEl.style.width = `${pct.toFixed(1)}%`;
    });
    cinemaVideo.addEventListener("ended", () => closeCutscene());
    cinemaVideo.addEventListener("error", () => {
      if (activeCinemaId) closeCutscene();
    });
    cinemaVideo.addEventListener("click", () => closeCutscene());
  }
  if (btnCinemaSkip) {
    btnCinemaSkip.addEventListener("click", (e) => {
      e.stopPropagation();
      closeCutscene();
    });
  }

  document.getElementById("btn-start").addEventListener("click", () => {
    audio.init();
    applyPendingSaveIfAny();
    pauseTitleBackdrop();
    pulseMask |= IN_START_GAME;
    document.getElementById("title-overlay").classList.remove("visible");
    if (isDesktopMode()) {
      requestDesktopFullscreen(true);
    } else if (isTouchEnv) {
      tryLockLandscape();
    }
    syncFpsUi();
  });
  const btnStartNew = document.getElementById("btn-start-new");
  if (btnStartNew) {
    btnStartNew.addEventListener("click", () => {
      audio.init();
      clearSavedProgress();
      if (story) story.resetChronicle();
      pauseTitleBackdrop();
      wasm.fanren_init(worldPtr, (Date.now() & 0xffffffff) >>> 0, 1);
      refreshTitleSaveBanner();
      document.getElementById("title-overlay").classList.remove("visible");
      if (isDesktopMode()) requestDesktopFullscreen(true);
      syncFpsUi();
    });
  }
  document.getElementById("btn-start-p2p").addEventListener("click", () => {
    audio.init();
    pauseTitleBackdrop();
    pulseMask |= IN_START_GAME;
    document.getElementById("title-overlay").classList.remove("visible");
    closeAllModals();
    p2pModal.classList.remove("hidden");
    exitFpsPointerLock();
    if (isDesktopMode()) requestDesktopFullscreen();
    syncFpsUi();
  });
  document.getElementById("btn-continue").addEventListener("click", () => {
    pulseMask |= IN_START_GAME;
    document.getElementById("end-overlay").classList.remove("visible");
    if (isDesktopMode()) requestFpsPointerLock();
    syncFpsUi();
  });
  document.getElementById("btn-restart").addEventListener("click", () => {
    audio.init();
    if (story) story.resetChronicle();
    pulseMask |= IN_RESTART;
    document.getElementById("end-overlay").classList.remove("visible");
    if (isDesktopMode()) requestFpsPointerLock();
    syncFpsUi();
  });
  document.getElementById("btn-reset-top").addEventListener("click", () => {
    closeSysDrawer();
    pulseMask |= IN_RESTART;
  });
  document.getElementById("btn-breakthrough").addEventListener("click", () => {
    pulseMask |= IN_BREAKTHROUGH;
  });
  const dungeonModal = document.getElementById("dungeon-modal");
  document.getElementById("btn-help").addEventListener("click", () => {
    const wasHidden = document.getElementById("help-modal").classList.contains("hidden");
    closeAllModals();
    if (wasHidden) {
      document.getElementById("help-modal").classList.remove("hidden");
      exitFpsPointerLock();
    }
    syncFpsUi();
  });
  document.getElementById("btn-dungeons").addEventListener("click", () => {
    audio.init();
    const wasHidden = dungeonModal.classList.contains("hidden");
    closeAllModals();
    if (wasHidden) {
      dungeonModal.classList.remove("hidden");
      exitFpsPointerLock();
    }
    syncFpsUi();
  });
  const btnPavilion = document.getElementById("btn-pavilion");
  if (btnPavilion && pavilionModal) {
    btnPavilion.addEventListener("click", () => {
      audio.init();
      const wasHidden = pavilionModal.classList.contains("hidden");
      closeAllModals();
      if (wasHidden) {
        pavilionModal.classList.remove("hidden");
        exitFpsPointerLock();
      }
      syncFpsUi();
    });
  }
  document.querySelectorAll("[data-pav-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.pavTab;
      document.querySelectorAll("[data-pav-tab]").forEach((b) => b.classList.toggle("active", b === btn));
      for (const name of ["alchemy", "forge", "school", "relics", "style"]) {
        const panel = document.getElementById(`pav-panel-${name}`);
        if (panel) panel.classList.toggle("hidden", name !== tab);
      }
    });
  });
  document.querySelectorAll("[data-school-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const s = Number(btn.dataset.schoolPick) >>> 0;
      if (wasm.fanren_set_school) wasm.fanren_set_school(worldPtr, s);
      saveProgressNow(true);
      if (pavStatusEl) pavStatusEl.textContent = t("pav.schoolSwitched", { school: SCHOOL_NAMES[s] || SCHOOL_NAMES[0] });
    });
  });
  document.querySelectorAll("[data-quality-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const q = Number(btn.dataset.qualityPick);
      applyQualityTier(q, true);
      if (pavStatusEl) pavStatusEl.textContent = t("pav.qualitySwitched", { quality: QUALITY_NAMES[q] || QUALITY_NAMES[2] });
    });
  });
  const btnQualityCycle = document.getElementById("btn-quality-cycle");
  if (btnQualityCycle) {
    btnQualityCycle.addEventListener("click", () => {
      audio.init();
      const nextQ = (renderer.qualityTier + 2) % 3; // Ultra -> High -> Medium -> Ultra
      applyQualityTier(nextQ, true);
    });
  }

  // ---- Live FPS & WebGL2 Performance Metrics Telemetry Controller ([F3] / Click Pill) ----
  const PERF_MODE_KEY = "fanren_perf_mode_v1";
  let perfMode = "compact"; // "compact" | "expanded" | "hidden"
  try {
    const savedPm = localStorage.getItem(PERF_MODE_KEY);
    if (savedPm === "compact" || savedPm === "expanded" || savedPm === "hidden") perfMode = savedPm;
  } catch {}
  const pmEl = {
    root: document.getElementById("perf-metrics"),
    dot: document.getElementById("pm-dot"),
    fps: document.getElementById("pm-fps"),
    ms: document.getElementById("pm-ms"),
    miniTris: document.getElementById("pm-mini-tris"),
    spark: document.getElementById("perf-spark"),
    low1: document.getElementById("pm-low1"),
    frame: document.getElementById("pm-frame"),
    sim: document.getElementById("pm-sim"),
    render: document.getElementById("pm-render"),
    draws: document.getElementById("pm-draws"),
    tris: document.getElementById("pm-tris"),
    inst: document.getElementById("pm-inst"),
    parts: document.getElementById("pm-parts"),
    res: document.getElementById("pm-res"),
    preset: document.getElementById("pm-preset"),
    heapK: document.getElementById("pm-heap-k"),
    heap: document.getElementById("pm-heap"),
    gpu: document.getElementById("pm-gpu"),
    sysBtn: document.getElementById("btn-perf-toggle"),
    sysLbl: document.getElementById("btn-perf-lbl"),
  };
  const pmSparkCtx = pmEl.spark ? pmEl.spark.getContext("2d") : null;
  const perfFrameBuf = new Float32Array(60);
  let perfBufIdx = 0;
  let perfBufCount = 0;
  let perfLastPaint = 0;
  let perfSmoothFps = 60;
  let perfSmoothMs = 16.7;
  let perfSmoothSim = 0;
  let perfSmoothRender = 0;
  let perfLow1Fps = 60;

  const formatCompactCount = (n) => (n >= 1000000 ? `${(n / 1000000).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

  const syncPerfModeUi = (persist = false) => {
    if (pmEl.root) {
      pmEl.root.classList.toggle("perf-hidden", perfMode === "hidden");
      pmEl.root.classList.toggle("expanded", perfMode === "expanded");
    }
    if (pmEl.sysBtn) pmEl.sysBtn.classList.toggle("active", perfMode !== "hidden");
    if (pmEl.sysLbl) {
      pmEl.sysLbl.textContent = perfMode === "expanded"
        ? t("perf.sysFull")
        : perfMode === "hidden"
        ? t("perf.sysOff")
        : t("perf.sysOn");
    }
    if (persist) {
      try { localStorage.setItem(PERF_MODE_KEY, perfMode); } catch {}
    }
  };
  const setPerfMode = (mode, persist = true) => {
    if (mode !== "compact" && mode !== "expanded" && mode !== "hidden") return;
    perfMode = mode;
    syncPerfModeUi(persist);
  };
  const cyclePerfMode = () => {
    const next = perfMode === "compact" ? "expanded" : perfMode === "expanded" ? "hidden" : "compact";
    setPerfMode(next, true);
  };
  if (pmEl.root) {
    let lastPerfTouchTs = 0;
    pmEl.root.addEventListener("touchstart", (e) => {
      e.stopPropagation();
      e.preventDefault();
      lastPerfTouchTs = performance.now();
      cyclePerfMode();
    }, { passive: false });
    pmEl.root.addEventListener("click", (e) => {
      e.stopPropagation();
      if (performance.now() - lastPerfTouchTs < 400) return;
      cyclePerfMode();
    });
    pmEl.root.addEventListener("keydown", (e) => {
      if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); cyclePerfMode(); }
    });
  }
  if (pmEl.sysBtn) {
    pmEl.sysBtn.addEventListener("click", () => {
      cyclePerfMode();
    });
  }
  syncPerfModeUi(false);

  const drawPerfSparkline = () => {
    if (!pmSparkCtx || !pmEl.spark || perfBufCount < 2) return;
    const w = pmEl.spark.width;
    const h = pmEl.spark.height;
    pmSparkCtx.clearRect(0, 0, w, h);
    // 60 FPS & 30 FPS subtle guide lines
    pmSparkCtx.strokeStyle = "rgba(232, 198, 120, 0.16)";
    pmSparkCtx.lineWidth = 1;
    pmSparkCtx.beginPath();
    pmSparkCtx.moveTo(0, h * 0.25); pmSparkCtx.lineTo(w, h * 0.25);
    pmSparkCtx.moveTo(0, h * 0.625); pmSparkCtx.lineTo(w, h * 0.625);
    pmSparkCtx.stroke();

    const n = perfBufCount;
    const start = (perfBufIdx - n + 60) % 60;
    pmSparkCtx.beginPath();
    for (let i = 0; i < n; i++) {
      const fms = perfFrameBuf[(start + i) % 60];
      const fpsVal = Math.min(80, 1000 / Math.max(4, fms));
      const x = (i / 59) * w;
      const y = h - 2 - (fpsVal / 80) * (h - 4);
      if (i === 0) pmSparkCtx.moveTo(x, y);
      else pmSparkCtx.lineTo(x, y);
    }
    pmSparkCtx.strokeStyle = perfSmoothFps >= 52 ? "#64f0c4" : perfSmoothFps >= 32 ? "#f4cc66" : "#ff6c6c";
    pmSparkCtx.lineWidth = 1.8;
    pmSparkCtx.stroke();
  };

  const recordPerfFrame = (now, rawDtMs, simMs, renderMs) => {
    const clampedMs = Math.max(1, Math.min(250, rawDtMs));
    perfFrameBuf[perfBufIdx] = clampedMs;
    perfBufIdx = (perfBufIdx + 1) % 60;
    if (perfBufCount < 60) perfBufCount++;

    const alpha = 0.12;
    perfSmoothMs += (clampedMs - perfSmoothMs) * alpha;
    perfSmoothFps = 1000 / Math.max(1, perfSmoothMs);
    perfSmoothSim += (simMs - perfSmoothSim) * alpha;
    perfSmoothRender += (renderMs - perfSmoothRender) * alpha;

    if (perfMode === "hidden" || now - perfLastPaint < 180) return;
    perfLastPaint = now;

    // 1% low (99th percentile worst frame time across sliding 60-frame window)
    if (perfBufCount >= 4) {
      const sorted = Array.from(perfFrameBuf.subarray(0, perfBufCount)).sort((a, b) => b - a);
      const worstMs = sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * 0.03)))];
      perfLow1Fps = 1000 / Math.max(1, worstMs);
    } else {
      perfLow1Fps = perfSmoothFps;
    }

    const st = renderer.frameStats;
    const fpsRound = Math.round(perfSmoothFps);
    const tierCls = fpsRound >= 52 ? "" : fpsRound >= 32 ? "warn" : "crit";
    if (pmEl.dot) pmEl.dot.className = `perf-dot ${tierCls}`.trim();
    if (pmEl.fps) {
      pmEl.fps.className = `perf-fps-val ${tierCls}`.trim();
      pmEl.fps.textContent = `${fpsRound} FPS`;
    }
    if (pmEl.ms) pmEl.ms.textContent = `${perfSmoothMs.toFixed(1)}ms`;
    if (pmEl.miniTris) pmEl.miniTris.textContent = `${formatCompactCount(st.triangles)} tris`;
    drawPerfSparkline();

    if (perfMode === "expanded") {
      if (pmEl.low1) pmEl.low1.textContent = `${Math.round(perfLow1Fps)} FPS`;
      if (pmEl.frame) pmEl.frame.textContent = `${perfSmoothMs.toFixed(2)} ms`;
      if (pmEl.sim) pmEl.sim.textContent = `${perfSmoothSim.toFixed(2)} ms`;
      if (pmEl.render) pmEl.render.textContent = `${perfSmoothRender.toFixed(2)} ms`;
      if (pmEl.draws) pmEl.draws.textContent = String(st.drawCalls);
      if (pmEl.tris) pmEl.tris.textContent = formatCompactCount(st.triangles);
      if (pmEl.inst) pmEl.inst.textContent = `${st.instances} (${st.vrmModels} VRM)`;
      if (pmEl.parts) pmEl.parts.textContent = `${st.particles} / ${st.lights}`;
      if (pmEl.res) pmEl.res.textContent = `${st.width}×${st.height} @${Number(st.dpr).toFixed(1)}x`;
      if (pmEl.preset) pmEl.preset.textContent = QUALITY_NAMES[renderer.qualityTier] || QUALITY_NAMES[2];
      const memInfo = performance.memory;
      if (pmEl.heap && pmEl.heapK) {
        if (memInfo && memInfo.usedJSHeapSize) {
          pmEl.heapK.style.display = "";
          pmEl.heap.style.display = "";
          pmEl.heap.textContent = `${(memInfo.usedJSHeapSize / 1048576).toFixed(1)} MB`;
        } else {
          pmEl.heapK.style.display = "none";
          pmEl.heap.style.display = "none";
        }
      }
      if (pmEl.gpu) pmEl.gpu.textContent = `${t("perf.gpu")}: ${st.gpu}`;
    }
  };
  const btnSkipBossIntro = document.getElementById("btn-skip-boss-intro");
  if (btnSkipBossIntro) {
    btnSkipBossIntro.addEventListener("click", () => {
      if (wasm.fanren_skip_cinematic) wasm.fanren_skip_cinematic(worldPtr);
    });
  }
  const btnStartBossRush = document.getElementById("btn-start-boss-rush");
  if (btnStartBossRush) {
    btnStartBossRush.addEventListener("click", () => {
      audio.init();
      if (wasm.fanren_start_boss_rush) wasm.fanren_start_boss_rush(worldPtr);
      renderer.resetFxTrails();
      closeAllModals();
      if (isDesktopMode()) requestFpsPointerLock();
      syncFpsUi();
    });
  }
  const triggerNgPlus = () => {
    audio.init();
    if (wasm.fanren_start_ng_plus) wasm.fanren_start_ng_plus(worldPtr);
    renderer.resetFxTrails();
    saveProgressNow(true);
    closeAllModals();
    document.getElementById("end-overlay").classList.remove("visible");
    if (isDesktopMode()) requestFpsPointerLock();
    syncFpsUi();
  };
  const btnStartNgPlus = document.getElementById("btn-start-ngplus");
  if (btnStartNgPlus) btnStartNgPlus.addEventListener("click", triggerNgPlus);
  const btnEndNgPlus = document.getElementById("btn-end-ngplus");
  if (btnEndNgPlus) btnEndNgPlus.addEventListener("click", triggerNgPlus);

  // First-Combat Non-Intrusive Micro-Tutorial State
  const CT_DISMISS_KEY = "fanren_ct_dismissed_v1";
  let ctDismissed = false;
  try { ctDismissed = localStorage.getItem(CT_DISMISS_KEY) === "1"; } catch {}
  const ctDone = { combo: false, lock: false, parry: false, exec: false };
  const btnCtDismiss = document.getElementById("btn-ct-dismiss");
  if (btnCtDismiss) {
    btnCtDismiss.addEventListener("click", () => {
      ctDismissed = true;
      try { localStorage.setItem(CT_DISMISS_KEY, "1"); } catch {}
      const elCt = document.getElementById("combat-tutorial");
      if (elCt) elCt.classList.add("hidden");
    });
  }
  document.querySelectorAll("[data-film-stock]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const s = Number(btn.dataset.filmStock);
      applyFilmStock(s, true);
      if (pavStatusEl) pavStatusEl.textContent = t("pav.filmSwitched", { film: getFilmStockName(s) });
    });
  });
  document.querySelectorAll("[data-cinema-play]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      playCutscene(btn.dataset.cinemaPlay);
    });
  });
  document.querySelectorAll("[data-sky-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const preset = Number(btn.dataset.skyPick) >>> 0;
      if (wasm.fanren_set_sky_preset) wasm.fanren_set_sky_preset(worldPtr, preset);
      saveProgressNow(true);
    });
  });
  document.querySelectorAll("[data-aura-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const st = Number(btn.dataset.auraPick) >>> 0;
      const ok = wasm.fanren_set_aura_style ? (wasm.fanren_set_aura_style(worldPtr, st) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.auraEquipped", { aura: AURA_NAMES[st] });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = t("pav.auraLocked", { aura: AURA_NAMES[st] });
      }
    });
  });
  document.querySelectorAll("[data-craft-pill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const pid = Number(btn.dataset.craftPill) >>> 0;
      const ok = wasm.fanren_craft_pill ? (wasm.fanren_craft_pill(worldPtr, pid) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.pillCraftOk", { pill: PILL_NAMES[pid] });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = t("pav.pillCraftFail", { pill: PILL_NAMES[pid] });
      }
    });
  });
  document.querySelectorAll("[data-use-pill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const pid = Number(btn.dataset.usePill) >>> 0;
      const ok = wasm.fanren_use_pill ? (wasm.fanren_use_pill(worldPtr, pid) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.pillUseOk", { pill: PILL_NAMES[pid] });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = t("pav.pillUseFail", { pill: PILL_NAMES[pid] });
      }
    });
  });
  document.querySelectorAll("[data-upgrade-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const slot = Number(btn.dataset.upgradeSlot) >>> 0;
      const ok = wasm.fanren_upgrade_artifact ? (wasm.fanren_upgrade_artifact(worldPtr, slot) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.forgeOk", { forge: FORGE_NAMES[slot] || t("forge.fallback") });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = t("pav.forgeFail", { forge: FORGE_NAMES[slot] || t("forge.fallback") });
      }
    });
  });
  document.querySelectorAll("[data-engrave-rune]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const rid = Number(btn.dataset.engraveRune) >>> 0;
      const ok = wasm.fanren_engrave_rune ? (wasm.fanren_engrave_rune(worldPtr, rid) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.runeOk", { rune: RUNE_NAMES[rid] || t("rune.fallback") });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = t("pav.runeFail", { rune: RUNE_NAMES[rid] || t("rune.fallback") });
      }
    });
  });
  document.querySelectorAll("[data-refine-mat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const rec = Number(btn.dataset.refineMat) >>> 0;
      const ok = wasm.fanren_refine_material ? (wasm.fanren_refine_material(worldPtr, rec) >>> 0) : 0;
      if (ok) {
        saveProgressNow(true);
        if (pavStatusEl) pavStatusEl.textContent = t("pav.matOk", { mat: MAT_NAMES[rec] || t("mat.fallback") });
      } else if (pavStatusEl) {
        pavStatusEl.textContent = rec === 2
          ? t("pav.matCoreFail")
          : t("pav.matBasicFail", { mat: MAT_NAMES[rec] });
      }
    });
  });
  document.querySelectorAll("[data-quick-pill]").forEach((btn) => {
    let lastTs = 0;
    const fire = () => {
      audio.init();
      const pid = Number(btn.dataset.quickPill) | 0;
      if (pid === 0) pulseMask |= IN_PILL_HEAL;
      else if (pid === 1) pulseMask |= IN_PILL_BREAK;
      else if (pid === 2) pulseMask |= IN_PILL_FURY;
    };
    btn.addEventListener("touchstart", (e) => { e.preventDefault(); lastTs = performance.now(); fire(); }, { passive: false });
    btn.addEventListener("click", () => { if (performance.now() - lastTs < 400) return; fire(); });
  });
  const btnSaveNow = document.getElementById("btn-save-now");
  if (btnSaveNow) {
    btnSaveNow.addEventListener("click", () => {
      audio.init();
      const saved = saveProgressNow(true);
      if (pavStatusEl) pavStatusEl.textContent = saved ? t("pav.saveOk") : t("pav.saveFail");
    });
  }
  const btnClearSave = document.getElementById("btn-clear-save");
  if (btnClearSave) {
    btnClearSave.addEventListener("click", () => {
      audio.init();
      clearSavedProgress();
      wasm.fanren_init(worldPtr, (Date.now() & 0xffffffff) >>> 0, 1);
      if (pavStatusEl) pavStatusEl.textContent = t("pav.clearOk");
    });
  }
  p2pBtn.addEventListener("click", () => {
    audio.init();
    const wasHidden = p2pModal.classList.contains("hidden");
    closeAllModals();
    if (wasHidden) {
      p2pModal.classList.remove("hidden");
      exitFpsPointerLock();
    }
    syncFpsUi();
  });

  // P2P Lobby Modal Wiring
  document.querySelectorAll("[data-p2p-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedP2pMode = btn.dataset.p2pMode === "coop" ? "coop" : "pvp";
      document.querySelectorAll("[data-p2p-mode]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });
  document.getElementById("btn-p2p-host").addEventListener("click", async () => {
    audio.init();
    try {
      const code = await p2p.hostRoom(selectedP2pMode, p2pNameInput.value);
      p2pRoomCodeEl.textContent = code;
      p2pRoomBox.classList.remove("hidden");
    } catch (err) {
      p2pStatusEl.textContent = t("p2p.hostFail", { err: err.message || err });
    }
  });
  const buildInviteUrl = () => {
    const param = p2p.mode === "coop" ? "coop" : "duel";
    return `${location.origin}${location.pathname}?${param}=${encodeURIComponent(p2p.roomCode)}`;
  };
  document.getElementById("btn-p2p-copy").addEventListener("click", async () => {
    if (!p2p.roomCode) return;
    const url = buildInviteUrl();
    try {
      await navigator.clipboard.writeText(url);
      p2pStatusEl.textContent = t("p2p.copied", { code: p2p.roomCode });
    } catch {
      p2pStatusEl.textContent = t("p2p.shareManual", { url });
    }
  });
  document.getElementById("btn-p2p-dualtab").addEventListener("click", () => {
    if (!p2p.roomCode) return;
    window.open(buildInviteUrl(), "_blank", "noopener");
  });
  document.getElementById("btn-p2p-join").addEventListener("click", async () => {
    audio.init();
    const code = normalizeRoomCode(p2pJoinInput.value);
    p2pJoinInput.value = code;
    try {
      await p2p.joinRoom(code, p2pNameInput.value);
    } catch (err) {
      p2pStatusEl.textContent = t("p2p.joinFail", { err: err.message || err });
    }
  });
  document.getElementById("btn-p2p-start-pvp").addEventListener("click", () => {
    p2p.startRound("pvp");
    if (isDesktopMode()) { p2pModal.classList.add("hidden"); requestFpsPointerLock(); syncFpsUi(); }
  });
  document.getElementById("btn-p2p-start-coop").addEventListener("click", () => {
    p2p.startRound("coop");
    if (isDesktopMode()) { p2pModal.classList.add("hidden"); requestFpsPointerLock(); syncFpsUi(); }
  });
  document.getElementById("btn-p2p-disconnect").addEventListener("click", () => {
    p2p.disconnect();
    if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, 0);
  });
  document.getElementById("btn-pvp-rematch").addEventListener("click", () => {
    if (p2p.isConnected) {
      p2p.startRound("pvp");
      if (isDesktopMode()) { el.pvpResult.classList.add("hidden"); requestFpsPointerLock(); syncFpsUi(); }
    }
  });
  document.getElementById("btn-pvp-leave").addEventListener("click", () => {
    p2p.disconnect();
    if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, 0);
  });
  // Offline Manual Compressed SDP Direct Connect (Zero Internet / LAN / Tailscale!)
  document.getElementById("btn-p2p-off-offer").addEventListener("click", async () => {
    audio.init();
    try {
      const token = await p2p.createOfflineOffer(selectedP2pMode, p2pNameInput.value);
      p2pSdpBox.value = token;
      p2pSdpBox.select();
      try { await navigator.clipboard.writeText(token); } catch {}
    } catch (err) {
      p2pStatusEl.textContent = t("p2p.genFail", { err: err.message || err });
    }
  });
  document.getElementById("btn-p2p-off-accept").addEventListener("click", async () => {
    audio.init();
    try {
      const ans = await p2p.acceptOfflineOffer(p2pSdpBox.value, p2pNameInput.value);
      p2pSdpBox.value = ans;
      p2pSdpBox.select();
      try { await navigator.clipboard.writeText(ans); } catch {}
    } catch (err) {
      p2pStatusEl.textContent = t("p2p.decodeFail", { err: err.message || err });
    }
  });
  document.getElementById("btn-p2p-off-apply").addEventListener("click", async () => {
    audio.init();
    try {
      await p2p.applyOfflineAnswer(p2pSdpBox.value);
    } catch (err) {
      p2pStatusEl.textContent = t("p2p.applyFail", { err: err.message || err });
    }
  });

  // Auto-join from shared invite URL (?duel=XXXXXX or ?coop=XXXXXX)
  const urlParams = new URLSearchParams(location.search);
  const inviteCode = normalizeRoomCode(urlParams.get("duel") || urlParams.get("coop") || "");
  if (inviteCode.length >= 4) {
    const isCoopLink = Boolean(urlParams.get("coop") && !urlParams.get("duel"));
    selectedP2pMode = isCoopLink ? "coop" : "pvp";
    p2pNameInput.value = isCoopLink ? t("p2p.defaultCoopJoiner") : t("p2p.defaultJoiner");
    p2pJoinInput.value = inviteCode;
    pulseMask |= IN_START_GAME;
    p2pModal.classList.remove("hidden");
    p2p.joinRoom(inviteCode, p2pNameInput.value).catch((err) => {
      p2pStatusEl.textContent = t("p2p.autoJoinFail", { err: err.message || err });
    });
  }
  document.querySelectorAll("[data-enter-zone]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const z = Number(btn.dataset.enterZone);
      if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, z);
      dungeonModal.classList.add("hidden");
      if (isDesktopMode()) requestFpsPointerLock();
      syncFpsUi();
    });
  });
  document.querySelectorAll("[data-bgm-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const tid = Number(btn.dataset.bgmPick);
      audio.setOverride(tid);
      document.querySelectorAll("[data-bgm-pick]").forEach((c) => c.classList.toggle("active", c === btn));
    });
  });
  const vrmModal = document.getElementById("vrm-modal");
  const vrmStatus = document.getElementById("vrm-status");
  const vrmFileInput = document.getElementById("vrm-file-input");
  let vrmPickSlot = "han_li";
  const DEFAULT_VRM = {
    han_li: ["./assets/models/han_li.vrm", "han_li", "vrm.default.han_li"],
    blood_cult: ["./assets/models/blood_cult.vrm", "blood_cult", "vrm.default.blood_cult"],
    wraith: ["./assets/models/wraith.vrm", "wraith", "vrm.default.wraith"],
  };
  document.getElementById("btn-vrm").addEventListener("click", () => {
    const wasHidden = vrmModal.classList.contains("hidden");
    closeAllModals();
    if (wasHidden) {
      vrmModal.classList.remove("hidden");
      exitFpsPointerLock();
    }
    syncFpsUi();
  });
  const loadCustomVrmFile = async (slot, file) => {
    if (!file) return;
    vrmStatus.textContent = t("vrm.loading", { name: file.name });
    try {
      const buf = await file.arrayBuffer();
      // Custom dropped VRM/GLB renders with its exact original textures untouched!
      const m = await renderer.vrm.loadSlotFromBuffer(slot, buf, null, file.name, true);
      const lbl = document.getElementById(`vrm-name-${slot}`);
      if (lbl) lbl.textContent = file.name;
      vrmStatus.textContent = t("vrm.loaded", { name: m.title || file.name });
    } catch (err) {
      console.error(err);
      vrmStatus.textContent = t("vrm.loadFail", { err: err.message });
    }
  };
  document.querySelectorAll("[data-vrm-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      vrmPickSlot = btn.dataset.vrmPick;
      vrmFileInput.value = "";
      vrmFileInput.click();
    });
  });
  vrmFileInput.addEventListener("change", () => {
    const f = vrmFileInput.files?.[0];
    if (f) loadCustomVrmFile(vrmPickSlot, f);
  });
  document.querySelectorAll("[data-vrm-reset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const slot = btn.dataset.vrmReset;
      const [url, preset, nameKey] = DEFAULT_VRM[slot];
      const name = t(nameKey);
      vrmStatus.textContent = t("vrm.restoring", { name });
      try {
        await renderer.vrm.loadSlotFromUrl(slot, url, preset);
        const lbl = document.getElementById(`vrm-name-${slot}`);
        if (lbl) lbl.textContent = name;
        vrmStatus.textContent = t("vrm.restored", { name });
      } catch (err) {
        vrmStatus.textContent = t("vrm.restoreFail", { err: err.message });
      }
    });
  });
  for (const slot of ["han_li", "blood_cult", "wraith"]) {
    const chk = document.getElementById(`vrm-acc-${slot}`);
    if (chk) chk.addEventListener("change", () => { renderer.vrm.accessoryEnabled[slot] = chk.checked; });
  }
  // Global drag-and-drop .vrm / .glb anywhere on window to immediately swap Han Li!
  const dropZone = document.getElementById("drop-zone");
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    dropZone.classList.remove("hidden");
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropZone.classList.add("hidden");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropZone.classList.add("hidden");
    const file = e.dataTransfer?.files?.[0];
    if (file && /\.(vrm|glb)$/i.test(file.name)) {
      vrmModal.classList.remove("hidden");
      loadCustomVrmFile("han_li", file);
    }
  });
  const audioBtn = document.getElementById("btn-audio");
  const audioLbl = document.getElementById("btn-audio-lbl");
  const syncAudioUi = () => {
    if (audioLbl) audioLbl.textContent = audio.muted ? t("sys.audioMuted") : t("sys.audioOn");
    if (audioBtn) audioBtn.classList.toggle("active", !audio.muted);
  };
  audioBtn.addEventListener("click", () => {
    audio.init();
    audio.toggleMute();
    syncAudioUi();
  });
  syncAudioUi();

  // Live refresh all dynamic labels & tables whenever user switches locale
  onLocaleChange(() => {
    refreshLocaleTables();
    refreshTitleSaveBanner();
    applyQualityTier(renderer.qualityTier, false);
    syncFullscreenUi();
    syncMapLockButtons();
    syncAudioUi();
    syncPerfModeUi(false);
    if (p2pNameInput && (p2pNameInput.value === "韓立" || p2pNameInput.value === "韩立" || p2pNameInput.value === "Han Li")) {
      p2pNameInput.value = t("p2p.defaultMe");
    }
    perfLastPaint = 0;
  });

  document.querySelectorAll(".skill-slot").forEach((btn) => {
    let lastTouchTs = 0;
    const triggerSkill = () => {
      audio.init();
      const act = btn.dataset.action;
      if (act === "attack") pulseMask |= IN_ATTACK;
      else if (act === "parry") pulseMask |= IN_PARRY;
      else if (act === "execute") pulseMask |= IN_EXECUTE;
      else if (act === "array") pulseMask |= IN_SKILL_ARRAY;
      else if (act === "thunder") pulseMask |= IN_SKILL_THUNDER;
      else if (act === "bottle") pulseMask |= IN_SKILL_BOTTLE;
      else if (act === "shield") pulseMask |= IN_SKILL_SHIELD;
      else if (act === "cauldron") pulseMask |= IN_SKILL_CAULDRON;
      else if (act === "magnet") pulseMask |= IN_SKILL_MAGNET;
      else if (act === "wings") pulseMask |= IN_TOGGLE_WINGS;
      else if (act === "flight") pulseMask |= IN_TOGGLE_FLIGHT;
      else if (act === "meditate") pulseMask |= IN_TOGGLE_MEDITATE;
    };
    btn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      lastTouchTs = performance.now();
      triggerSkill();
    }, { passive: false });
    btn.addEventListener("click", () => {
      if (performance.now() - lastTouchTs < 400) return;
      triggerSkill();
    });
  });

  // Expose lightweight debug hook for automated playtesting/inspection
  window.__fanren = {
    sendPulse: (mask) => { pulseMask |= mask; },
    stepDemo: (frames, mask = 0) => {
      for (let i = 0; i < frames; i++) wasm.fanren_step(worldPtr, 1 / 60, mask, 0, 0, 0);
    },
    turnCam: (dyaw = 0, dpitch = 0) => {
      camDyaw += dyaw;
      camDpitch += dpitch;
    },
    zoomCam: (dz = 0) => {
      camDzoom += dz;
    },
    getFpsState: () => ({
      locked: document.pointerLockElement === canvas,
      fullscreen: isFullscreen(),
      desktop: isDesktopMode(),
    }),
    getHud: () => {
      wasm.fanren_pack_hud(worldPtr, hudPtr, HUD_FLOATS);
      return Array.from(new Float32Array(wasm.memory.buffer, hudPtr, HUD_FLOATS));
    },
    enterZone: (z) => {
      if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, z >>> 0);
    },
    craftPill: (pid) => (wasm.fanren_craft_pill ? (wasm.fanren_craft_pill(worldPtr, pid >>> 0) >>> 0) : 0),
    usePill: (pid) => (wasm.fanren_use_pill ? (wasm.fanren_use_pill(worldPtr, pid >>> 0) >>> 0) : 0),
    upgradeArtifact: (slot) => (wasm.fanren_upgrade_artifact ? (wasm.fanren_upgrade_artifact(worldPtr, slot >>> 0) >>> 0) : 0),
    engraveRune: (rid) => (wasm.fanren_engrave_rune ? (wasm.fanren_engrave_rune(worldPtr, rid >>> 0) >>> 0) : 0),
    refineMaterial: (rec) => (wasm.fanren_refine_material ? (wasm.fanren_refine_material(worldPtr, rec >>> 0) >>> 0) : 0),
    isPortraitBlocked,
    saveNow: () => saveProgressNow(true),
    clearSave: () => clearSavedProgress(),
    openPavilion: (tab = "alchemy") => {
      if (!pavilionModal) return;
      closeAllModals();
      pavilionModal.classList.remove("hidden");
      document.querySelectorAll("[data-pav-tab]").forEach((b) => b.classList.toggle("active", b.dataset.pavTab === tab));
      for (const name of ["alchemy", "forge", "school", "relics", "style"]) {
        const panel = document.getElementById(`pav-panel-${name}`);
        if (panel) panel.classList.toggle("hidden", name !== tab);
      }
      exitFpsPointerLock();
      syncFpsUi();
    },
    openNangong: () => {
      if (!nangongModal) return;
      closeAllModals();
      nangongModal.classList.remove("hidden");
      exitFpsPointerLock();
      syncFpsUi();
    },
    openFullMap: () => {
      if (!mapModal) return;
      closeAllModals();
      mapModal.classList.remove("hidden");
      exitFpsPointerLock();
      syncFpsUi();
    },
    openChronicle: (tab = "volumes") => { if (story) story.openChronicle(tab); },
    playStoryScene: (id = "v1_intro", replay = true) => (story ? story.playScene(id, { replay }) : false),
    showStoryWhisper: (speaker = "yinyue", text = t("vfx.demoWhisper")) => {
      if (story) story.showWhisper(speaker, text, 6500);
    },
    setLocale: (code) => setLocale(code),
    getLocale: () => getLocale(),
    getSupportedLocales: () => SUPPORTED_LOCALES.map((l) => l.code),
    setPerfMode: (mode) => setPerfMode(mode, true),
    getPerfStats: () => ({
      mode: perfMode,
      fps: Math.round(perfSmoothFps),
      low1Fps: Math.round(perfLow1Fps),
      frameMs: Number(perfSmoothMs.toFixed(2)),
      simMs: Number(perfSmoothSim.toFixed(2)),
      renderMs: Number(perfSmoothRender.toFixed(2)),
      ...renderer.frameStats,
    }),
    openNpcStory: (npcId = "nangong") => { if (story) story.openNpcDialogue(npcId, latestHudBuf); },
    getStoryState: () => (story ? { chronicle: story.chronicle, objective: activeStoryObj, open: story.isBlockingOpen() } : null),
    story,
    toggleSysDrawer: (force) => {
      if (!sysDrawer || !btnSysDrawer) return;
      const open = force !== undefined ? Boolean(force) : sysDrawer.classList.contains("hidden");
      sysDrawer.classList.toggle("hidden", !open);
      btnSysDrawer.setAttribute("aria-expanded", open ? "true" : "false");
    },
    toggleNorthLock: () => {
      minimapNorthLock = !minimapNorthLock;
      syncMapLockButtons();
      return minimapNorthLock;
    },
    claimNangong: () => (wasm.fanren_claim_nangong ? (wasm.fanren_claim_nangong(worldPtr) >>> 0) : 0),
    interact: () => triggerWorldInteract(),
    setSkyPreset: (p) => (wasm.fanren_set_sky_preset ? (wasm.fanren_set_sky_preset(worldPtr, p >>> 0) >>> 0) : 0),
    setAuraStyle: (a) => (wasm.fanren_set_aura_style ? (wasm.fanren_set_aura_style(worldPtr, a >>> 0) >>> 0) : 0),
    setSchool: (s) => (wasm.fanren_set_school ? (wasm.fanren_set_school(worldPtr, s >>> 0) >>> 0) : 0),
    startBossRush: () => {
      if (story) story.closeAllStoryOverlays();
      closeAllModals();
      if (wasm.fanren_start_boss_rush) wasm.fanren_start_boss_rush(worldPtr);
      renderer.resetFxTrails();
    },
    startNgPlus: () => {
      if (story) story.closeAllStoryOverlays();
      closeAllModals();
      if (wasm.fanren_start_ng_plus) wasm.fanren_start_ng_plus(worldPtr);
      renderer.resetFxTrails();
    },
    skipCinematic: () => { if (wasm.fanren_skip_cinematic) wasm.fanren_skip_cinematic(worldPtr); },
    setQualityTier: (q) => { applyQualityTier(q, false); return renderer.qualityTier; },
    getQualityTier: () => renderer.qualityTier,
    toggleWings: () => { pulseMask |= IN_TOGGLE_WINGS; },
    setFilmStock: (s) => { applyFilmStock(s, false); return renderer.filmStock; },
    triggerInkPulse: (kind = 0) => {
      if (kind === 1) renderer.triggerInkPulse(0.42, 0.06, 0.12, 1.0); // Crimson Abyss / Boss Phase 2
      else if (kind === 2) renderer.triggerInkPulse(0.46, 0.34, 0.08, 1.0); // Sovereign Gold Breakthrough
      else renderer.triggerInkPulse(0.06, 0.32, 0.28, 1.0); // Jade-Ink Teleport
    },
    studioReady: () => studioBoot,
    playCutscene: (id = "breakthrough") => playCutscene(id),
    closeCutscene: () => closeCutscene(),
    getCinemaState: () => ({
      open: Boolean(cinemaOverlay && !cinemaOverlay.classList.contains("hidden")),
      currentId: activeCinemaId,
      paused: cinemaVideo ? cinemaVideo.paused : true,
      readyState: cinemaVideo ? cinemaVideo.readyState : 0,
      currentTime: cinemaVideo ? cinemaVideo.currentTime : 0,
      duration: cinemaVideo ? (cinemaVideo.duration || 0) : 0,
      titleBgReadyState: titleCinemaBg ? titleCinemaBg.readyState : 0,
      titleBgPlaying: Boolean(titleCinemaBg && !titleCinemaBg.paused && titleCinemaBg.readyState >= 2),
    }),
    getStudioAudioStatus: () => audio.getStudioStatus(),
    closeModals: () => { closeAllModals(); syncFpsUi(); },
    audioEngine: audio,
    p2p,
    vrmReady: () => vrmBoot.then(() => ({
      han_li: Boolean(renderer.vrm.slots.han_li),
      rival: Boolean(renderer.vrm.slots.rival),
      blood_cult: Boolean(renderer.vrm.slots.blood_cult),
      wraith: Boolean(renderer.vrm.slots.wraith),
      nangong: Boolean(renderer.vrm.slots.nangong),
      elder: Boolean(renderer.vrm.slots.elder),
    })),
    vrmEngine: renderer.vrm,
  };

  // DOM element cache
  const el = {
    titleOverlay: document.getElementById("title-overlay"),
    endOverlay: document.getElementById("end-overlay"),
    endSeal: document.getElementById("end-seal"),
    endTitle: document.getElementById("end-title"),
    endCouplet: document.getElementById("end-couplet"),
    endDesc: document.getElementById("end-desc"),
    endStats: document.getElementById("end-stats"),
    questVolBadge: document.getElementById("quest-vol-badge"),
    btnContinue: document.getElementById("btn-continue"),
    hud: document.getElementById("hud"),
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
    btnEndNgPlus: document.getElementById("btn-end-ngplus"),
    dTagRush: document.getElementById("d-tag-rush"),
    dTagNgPlus: document.getElementById("d-tag-ngplus"),
    slotParry: document.getElementById("slot-parry"),
    cdParry: document.getElementById("cd-parry"),
    slotExec: document.getElementById("slot-exec"),
    btnMExec: document.getElementById("btn-m-exec"),
    btnMLock: document.getElementById("btn-m-lock"),
    pavStatParries: document.getElementById("pav-stat-parries"),
    pavStatExecs: document.getElementById("pav-stat-execs"),
    relic1: document.getElementById("relic-1"),
    relic2: document.getElementById("relic-2"),
    relic3: document.getElementById("relic-3"),
    buffSilver: document.getElementById("buff-silver"),
    buffFury: document.getElementById("buff-fury"),
    buffWard: document.getElementById("buff-ward"),
    skyMoodPill: document.getElementById("sky-mood-pill"),
    interactPrompt: document.getElementById("interact-prompt"),
    pavChests: document.getElementById("pav-chests"),
    pavSilverStatus: document.getElementById("pav-silver-status"),
    nangongQuote: document.getElementById("nangong-quote"),
    nangongReq: document.getElementById("nangong-req"),
    nangongReward: document.getElementById("nangong-reward"),
    btnNangongClaim: document.getElementById("btn-nangong-claim"),
    qpill0: document.getElementById("qpill-0"),
    qpill1: document.getElementById("qpill-1"),
    qpill2: document.getElementById("qpill-2"),
    pavStones: document.getElementById("pav-stones"),
    pavHerbs: document.getElementById("pav-herbs"),
    pavCauldron: document.getElementById("pav-cauldron-note"),
    pavPill0: document.getElementById("pav-pill-0"),
    pavPill1: document.getElementById("pav-pill-1"),
    pavPill2: document.getElementById("pav-pill-2"),
    pavTier0: document.getElementById("pav-tier-0"),
    pavTier1: document.getElementById("pav-tier-1"),
    pavTier2: document.getElementById("pav-tier-2"),
    pavTier3: document.getElementById("pav-tier-3"),
    pavTier4: document.getElementById("pav-tier-4"),
    pavTier5: document.getElementById("pav-tier-5"),
    pavTier6: document.getElementById("pav-tier-6"),
    pavTier7: document.getElementById("pav-tier-7"),
    pavCost0: document.getElementById("pav-cost-0"),
    pavCost1: document.getElementById("pav-cost-1"),
    pavCost2: document.getElementById("pav-cost-2"),
    pavCost3: document.getElementById("pav-cost-3"),
    pavCost4: document.getElementById("pav-cost-4"),
    pavCost5: document.getElementById("pav-cost-5"),
    pavCost6: document.getElementById("pav-cost-6"),
    pavCost7: document.getElementById("pav-cost-7"),
    pavMatIron: document.getElementById("pav-mat-iron"),
    pavMatJade: document.getElementById("pav-mat-jade"),
    pavMatCore: document.getElementById("pav-mat-core"),
    pavForgeCount: document.getElementById("pav-forge-count"),
    btnWingsToggle: document.getElementById("btn-wings-toggle"),
    wingsSlotName: document.getElementById("wings-slot-name"),
    wingsLvBadge: document.getElementById("wings-lv-badge"),
    slotFlightName: document.querySelector("#slot-flight .sk-name"),
    lblMDash: document.querySelector("#btn-m-dash small"),
    pavRelic1: document.getElementById("pav-relic-1"),
    pavRelic2: document.getElementById("pav-relic-2"),
    pavRelic3: document.getElementById("pav-relic-3"),
    pavRtag1: document.getElementById("pav-rtag-1"),
    pavRtag2: document.getElementById("pav-rtag-2"),
    pavRtag3: document.getElementById("pav-rtag-3"),
    pavStatCrits: document.getElementById("pav-stat-crits"),
    pavStatDodges: document.getElementById("pav-stat-dodges"),
    zonePill: document.getElementById("zone-pill"),
    zoneName: document.getElementById("zone-name"),
    zoneWave: document.getElementById("zone-wave"),
    zoneBgm: document.getElementById("zone-bgm"),
    dungeonProg: document.getElementById("dungeon-prog"),
    pvpHud: document.getElementById("pvp-hud"),
    pvpMeName: document.getElementById("pvp-me-name"),
    pvpPeerName: document.getElementById("pvp-peer-name"),
    pvpScoreMe: document.getElementById("pvp-score-me"),
    pvpScorePeer: document.getElementById("pvp-score-peer"),
    pvpModeLbl: document.getElementById("pvp-mode-lbl"),
    pvpRivalStatus: document.getElementById("pvp-rival-status"),
    pvpRivalShield: document.getElementById("pvp-rival-shield"),
    pvpRivalHpText: document.getElementById("pvp-rival-hp-text"),
    pvpRivalFill: document.getElementById("pvp-rival-fill"),
    pvpCountdown: document.getElementById("pvp-countdown"),
    pvpResult: document.getElementById("pvp-result"),
    pvpResultTitle: document.getElementById("pvp-result-title"),
    pvpResultSub: document.getElementById("pvp-result-sub"),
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
    minimap: document.getElementById("minimap").getContext("2d"),
    fullmap: document.getElementById("fullmap") ? document.getElementById("fullmap").getContext("2d") : null,
    fullmapZoneTitle: document.getElementById("fullmap-zone-title"),
    fullmapCoords: document.getElementById("fullmap-coords"),
  };

  // ---- 3D-Projected Combat Juice Overlay (Floating Damage/Crit Numbers, Overhead Enemy HP Bars & Target Reticle) ----
  const combatCanvas = document.getElementById("combat-overlay");
  const combatCtx = combatCanvas ? combatCanvas.getContext("2d") : null;
  const floatingPopups = [];
  let combatCw = 0;
  let combatCh = 0;

  function projectToScreen(vp, x, y, z, w, h) {
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.15) return null;
    const invW = 1 / cw;
    const nz = cz * invW;
    if (nz < -1.05 || nz > 1.02) return null;
    return {
      sx: (cx * invW * 0.5 + 0.5) * w,
      sy: (0.5 - cy * invW * 0.5) * h,
      depth: cw,
    };
  }

  function pushPopupFromEvent(kind, val, x, y, z, aux) {
    const v = Math.max(1, Math.round(val));
    let text = `-${v}`;
    let color = "#eefaf4";
    let stroke = "rgba(8, 16, 22, 0.92)";
    let size = 16;
    let life = 0.88;
    let rise = 1.45;
    let big = false;
    if (kind === 2) {
      text = t("vfx.crit", { v });
      color = "#ffd954";
      stroke = "rgba(92, 24, 10, 0.96)";
      size = 23;
      life = 1.12;
      rise = 1.95;
      big = true;
    } else if (kind === 3) {
      text = t("vfx.frost", { v });
      color = "#6ef0ff";
      stroke = "rgba(8, 34, 52, 0.95)";
      size = 19;
      life = 1.05;
      rise = 1.7;
      big = true;
    } else if (kind === 4) {
      text = t("vfx.chain", { v });
      color = "#e8b4ff";
      stroke = "rgba(42, 14, 66, 0.95)";
      size = 18;
      life = 1.0;
      rise = 1.7;
    } else if (kind === 5) {
      text = t("vfx.hp", { v });
      color = "#54f5a8";
      size = 17;
      life = 1.0;
      rise = 1.6;
    } else if (kind === 6) {
      text = aux === 1 ? t("vfx.xp", { v }) : t("vfx.qi", { v });
      color = "#7de6ff";
      size = 17;
      life = 1.0;
      rise = 1.6;
    } else if (kind === 7) {
      text = t("vfx.dodgeCounter", { v });
      color = "#ffe47a";
      stroke = "rgba(88, 32, 8, 0.96)";
      size = 24;
      life = 1.35;
      rise = 2.1;
      big = true;
    } else if (kind === 8) {
      text = t("vfx.stones", { v });
      color = "#f6d274";
      size = 15;
      life = 1.1;
      rise = 1.5;
    } else if (kind === 9) {
      text = `-${v}`;
      color = "#ff5a64";
      stroke = "rgba(46, 6, 12, 0.96)";
      size = 19;
      life = 0.95;
      rise = 1.55;
    } else if (kind === 10) {
      text = t("vfx.phase2");
      color = "#ff8a4c";
      stroke = "rgba(74, 8, 14, 0.96)";
      size = 26;
      life = 1.55;
      rise = 2.2;
      big = true;
    } else if (kind === 11) {
      text = t("vfx.silverMoon", { v });
      color = "#b8f0ff";
      stroke = "rgba(18, 34, 62, 0.96)";
      size = 18;
      life = 0.98;
      rise = 1.75;
    } else if (kind === 12) {
      text = t("vfx.parry", { v });
      color = "#ffe678";
      stroke = "rgba(68, 28, 6, 0.98)";
      size = 26;
      life = 1.38;
      rise = 2.15;
      big = true;
    } else if (kind === 13) {
      text = t("vfx.stagger");
      color = "#ffbe48";
      stroke = "rgba(86, 18, 8, 0.98)";
      size = 25;
      life = 1.50;
      rise = 2.0;
      big = true;
    } else if (kind === 14) {
      text = t("vfx.execute", { v });
      color = "#ff684a";
      stroke = "rgba(62, 4, 8, 0.98)";
      size = 30;
      life = 1.65;
      rise = 2.35;
      big = true;
    } else if (kind === 15) {
      text = t("vfx.heavy", { v });
      color = "#74ffda";
      stroke = "rgba(10, 38, 36, 0.98)";
      size = 24;
      life = 1.25;
      rise = 1.95;
      big = true;
    } else if (kind === 16) {
      const rInfo = REALMS[Math.min(REALMS.length - 1, Math.max(0, Math.round(val)))];
      text = aux === 1 ? t("vfx.realmMax") : t("vfx.realmUp", { realm: rInfo.zh });
      color = "#ffea78";
      stroke = "rgba(84, 24, 6, 0.98)";
      size = 28;
      life = 1.85;
      rise = 2.15;
      big = true;
    } else if (kind === 17) {
      text = t("vfx.beetle", { v });
      color = "#ffd95e";
      stroke = "rgba(68, 38, 4, 0.95)";
      size = 18;
      life = 0.95;
      rise = 1.65;
    } else if (kind === 18) {
      text = t("vfx.cauldron", { v });
      color = "#ffe170";
      stroke = "rgba(74, 26, 6, 0.98)";
      size = 25;
      life = 1.35;
      rise = 2.05;
      big = true;
    } else if (kind === 19) {
      text = aux > 0 ? t("vfx.magnetReflect", { n: aux }) : t("vfx.magnetPulse", { v });
      color = "#70e8ff";
      stroke = "rgba(8, 36, 56, 0.98)";
      size = 23;
      life = 1.25;
      rise = 1.95;
      big = true;
    } else if (kind === 20) {
      const mName = MAT_NAMES[Math.min(2, Math.max(0, aux))] || t("mat.fallback");
      text = `⛏ +${v} ${mName}`;
      color = aux === 2 ? "#ff9ef2" : (aux === 1 ? "#78ffbe" : "#ffd278");
      stroke = "rgba(28, 18, 42, 0.95)";
      size = 19;
      life = 1.35;
      rise = 1.75;
    }
    floatingPopups.push({
      text, color, stroke, size, big,
      x: x + (Math.random() - 0.5) * 0.75,
      y,
      z: z + (Math.random() - 0.5) * 0.75,
      vx: (Math.random() - 0.5) * 0.85,
      vy: rise,
      vz: (Math.random() - 0.5) * 0.85,
      age: 0,
      life,
    });
    if (floatingPopups.length > 48) floatingPopups.splice(0, floatingPopups.length - 48);
  }

  function renderCombatOverlay(header, hud, enemiesArr, enemyCount, eventsArr, eventCount, dt) {
    if (!combatCanvas || !combatCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pw = Math.floor(w * dpr);
    const ph = Math.floor(h * dpr);
    if (combatCw !== pw || combatCh !== ph) {
      combatCw = pw;
      combatCh = ph;
      combatCanvas.width = pw;
      combatCanvas.height = ph;
    }
    const ctx = combatCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Ingest new Blood combat events regardless of state
    for (let i = 0; i < eventCount; i++) {
      const o = i * 6;
      pushPopupFromEvent(Math.round(eventsArr[o]), eventsArr[o + 1], eventsArr[o + 2], eventsArr[o + 3], eventsArr[o + 4], Math.round(eventsArr[o + 5]));
    }

    const state = Math.round(hud[0]);
    if (state === 0) return;

    // 1. Perfect-Dodge Golden Edge Pulse Vignette
    const pdFlash = hud[175] || 0;
    if (pdFlash > 0.02) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, "rgba(255, 220, 110, 0)");
      grad.addColorStop(1, `rgba(255, 212, 92, ${(pdFlash * 0.34).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    const nowSec = header[51] || 0;

    // 1b. Overworld Friendly NPC Floating Nameplates (南宮婉 & 黃楓坊市執事)
    const curZoneOv = Math.round(hud[150] || 0);
    if (curZoneOv === 0) {
      const npcs = [
        { name: t("vfx.npcNangong"), x: 5.4, y: 4.35, z: -3.8, col: "#ffc8dc" },
        { name: t("vfx.npcElder"), x: -5.4, y: 7.05, z: -22.2, col: "#ffe494" },
      ];
      ctx.font = "700 12px 'Noto Serif TC', 'PingFang TC', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const npc of npcs) {
        const pt = projectToScreen(header, npc.x, npc.y, npc.z, w, h);
        if (!pt || pt.depth > 34) continue;
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = "rgba(8, 14, 20, 0.90)";
        ctx.strokeText(npc.name, pt.sx, pt.sy);
        ctx.fillStyle = npc.col;
        ctx.fillText(npc.name, pt.sx, pt.sy);
      }
    }

    // 1c. Charged Heavy Sword Cleave Arc around Screen Center while holding LMB
    if (lmbChargeFrac > 0.04) {
      const cx0 = w * 0.5;
      const cy0 = h * 0.5;
      const r0 = 24;
      ctx.save();
      ctx.strokeStyle = "rgba(12, 22, 28, 0.58)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx0, cy0, r0, 0, Math.PI * 2);
      ctx.stroke();
      const ready = lmbChargeFrac >= 0.99;
      ctx.strokeStyle = ready ? "#ffd95c" : "#62f2c8";
      ctx.lineWidth = ready ? 4.2 : 3.2;
      ctx.shadowColor = ready ? "rgba(255, 217, 92, 0.9)" : "rgba(98, 242, 200, 0.7)";
      ctx.shadowBlur = ready ? 12 : 6;
      ctx.beginPath();
      ctx.arc(cx0, cy0, r0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, lmbChargeFrac));
      ctx.stroke();
      if (ready) {
        ctx.font = "800 12px 'Noto Serif TC', serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe684";
        ctx.fillText(t("vfx.chargeRelease"), cx0, cy0 + r0 + 16);
      }
      ctx.restore();
    }

    // 2. Overhead Enemy HP Bars, Posture Bars, Bagua Lock-On Reticle, Gold/Crimson Telegraphs & [E] Execution Prompt!
    for (let i = 0; i < enemyCount; i++) {
      const o = i * 10;
      const ek = Math.round(enemiesArr[o + 1]);
      const ex = enemiesArr[o + 2];
      const eyTop = enemiesArr[o + 3];
      const ez = enemiesArr[o + 4];
      const hp = Math.max(0, enemiesArr[o + 5]);
      const maxHp = Math.max(1, enemiesArr[o + 6]);
      const flags = Math.round(enemiesArr[o + 7]);
      const posRatio = Math.max(0, Math.min(1, enemiesArr[o + 8] || 0));
      const staggerSec = enemiesArr[o + 9] || 0;
      const isAimed = (flags & 1) !== 0;
      const isFrosted = (flags & 2) !== 0;
      const isDamaged = (flags & 8) !== 0;
      const isLocked = (flags & 16) !== 0;
      const isParryable = (flags & 32) !== 0;
      const isUnblockable = (flags & 64) !== 0;
      const isStaggered = (flags & 128) !== 0 || staggerSec > 0.05;
      const isBoss = ek >= 4;

      const centerY = eyTop - (isBoss ? 1.7 : 1.15);
      const pc = (isLocked || isAimed || isStaggered || isParryable || isUnblockable)
        ? projectToScreen(header, ex, centerY, ez, w, h)
        : null;

      // 2a. Rotating Golden Bagua Lock-On Reticle (Tab / Middle-Click) or Soft Aimed Diamond
      if (pc && pc.depth < 52) {
        if (isLocked) {
          const pulse = 1 + Math.sin(nowSec * 8.0) * 0.08;
          const r = Math.max(19, Math.min(34, (320 / Math.max(6, pc.depth)))) * pulse;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          // Outer rotating octagonal Bagua ring
          ctx.rotate(nowSec * 1.4);
          ctx.strokeStyle = "rgba(255, 224, 114, 0.96)";
          ctx.lineWidth = 2.2;
          ctx.shadowColor = "rgba(255, 196, 68, 0.85)";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const px1 = Math.cos(a) * r;
            const py1 = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px1, py1);
            else ctx.lineTo(px1, py1);
          }
          ctx.closePath();
          ctx.stroke();
          // Inner counter-rotating jade diamond
          ctx.rotate(-nowSec * 3.1);
          ctx.strokeStyle = "rgba(92, 245, 200, 0.94)";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-r * 0.44, -r * 0.44, r * 0.88, r * 0.88);
          ctx.restore();
          ctx.fillStyle = "#fff4bd";
          ctx.beginPath();
          ctx.arc(pc.sx, pc.sy, 3.0, 0, Math.PI * 2);
          ctx.fill();
        } else if (isAimed) {
          const pulse = 1 + Math.sin(nowSec * 9.5) * 0.10;
          const r = Math.max(13, Math.min(25, (250 / Math.max(6, pc.depth)))) * pulse;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          ctx.rotate(Math.PI * 0.25);
          ctx.strokeStyle = "rgba(255, 224, 118, 0.85)";
          ctx.lineWidth = 1.8;
          ctx.shadowColor = "rgba(60, 232, 181, 0.78)";
          ctx.shadowBlur = 7;
          ctx.strokeRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
          ctx.restore();
          ctx.fillStyle = "#59f2c8";
          ctx.beginPath();
          ctx.arc(pc.sx, pc.sy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2b. Vermilion-Gold [E] 誅 Execution Finisher Seal on Posture-Broken Enemies!
        if (isStaggered) {
          const ep = 1 + Math.sin(nowSec * 14.0) * 0.12;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          ctx.scale(ep, ep);
          ctx.fillStyle = "rgba(176, 22, 28, 0.92)";
          ctx.strokeStyle = "#ffe482";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "rgba(255, 92, 62, 0.95)";
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "900 20px 'Noto Serif TC', serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fff5d0";
          ctx.fillText(t("vfx.execGlyph"), 0, -1);
          ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = "#ffd966";
          ctx.strokeStyle = "rgba(8, 12, 16, 0.94)";
          ctx.lineWidth = 3;
          const execPrompt = t("vfx.execPrompt");
          ctx.strokeText(execPrompt, 0, 30);
          ctx.fillText(execPrompt, 0, 30);
          ctx.restore();
        } else if (isUnblockable) {
          // 2c. Crimson Unblockable Danger Telegraph (危 · 閃避!)
          const up = 1 + Math.sin(nowSec * 18.0) * 0.14;
          ctx.save();
          ctx.translate(pc.sx, pc.sy - 34);
          ctx.scale(up, up);
          ctx.font = "900 30px 'Noto Serif TC', serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineWidth = 5;
          ctx.strokeStyle = "rgba(42, 4, 8, 0.96)";
          ctx.shadowColor = "rgba(255, 42, 52, 0.95)";
          ctx.shadowBlur = 16;
          const dGlyph = t("vfx.dangerGlyph");
          ctx.strokeText(dGlyph, 0, 0);
          ctx.fillStyle = "#ff3c46";
          ctx.fillText(dGlyph, 0, 0);
          ctx.restore();
        } else if (isParryable && pc.depth < 34) {
          // 2d. Golden Parryable Attack Spark Flare (閃 · [Q] 化勁!)
          const gp = 0.85 + Math.sin(nowSec * 22.0) * 0.20;
          ctx.save();
          ctx.translate(pc.sx, pc.sy - 28);
          ctx.scale(gp, gp);
          ctx.strokeStyle = "#ffe678";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "rgba(255, 214, 72, 0.95)";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
          ctx.moveTo(0, -14); ctx.lineTo(0, 14);
          ctx.stroke();
          ctx.font = "800 11px 'Noto Serif TC', serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(12, 16, 20, 0.94)";
          const parryPrompt = t("vfx.parryPrompt");
          ctx.strokeText(parryPrompt, 0, -18);
          ctx.fillStyle = "#ffe98c";
          ctx.fillText(parryPrompt, 0, -18);
          ctx.restore();
        }
      }

      // Compact overhead HP + Posture bar for regular enemies when aimed, locked, damaged, staggered or frosted
      if (!isBoss && (isAimed || isLocked || isDamaged || isFrosted || posRatio > 0.04)) {
        const pt = projectToScreen(header, ex, eyTop + 0.30, ez, w, h);
        if (pt && pt.depth < 44) {
          const bw = (isAimed || isLocked) ? 70 : 54;
          const bh = (isAimed || isLocked) ? 6 : 5;
          const bx = pt.sx - bw * 0.5;
          const by = pt.sy - bh;
          const ratio = Math.max(0, Math.min(1, hp / maxHp));
          if (isAimed || isLocked || isFrosted || isStaggered) {
            const label = (isStaggered ? t("vfx.tagStaggered") : isFrosted ? "❄ " : "") + (ENEMY_SHORT_NAMES[ek] || t("enemy.fallback"));
            ctx.font = "600 11px 'Noto Serif TC', 'Songti TC', serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "rgba(6, 12, 18, 0.88)";
            ctx.strokeText(label, pt.sx, by - 4);
            ctx.fillStyle = isStaggered ? "#ffd966" : isFrosted ? "#86f3ff" : "#ffe9b8";
            ctx.fillText(label, pt.sx, by - 4);
          }
          ctx.fillStyle = "rgba(8, 14, 20, 0.82)";
          ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle = isFrosted ? "#4ce4ff" : (ratio > 0.35 ? "#ea4b42" : "#ff923a");
          ctx.fillRect(bx, by, bw * ratio, bh);
          ctx.strokeStyle = (isLocked || isAimed) ? "rgba(255, 224, 122, 0.88)" : "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
          // Golden Posture Strip directly underneath HP bar
          if (posRatio > 0.01 || isStaggered) {
            const py = by + bh + 2;
            ctx.fillStyle = "rgba(8, 12, 18, 0.78)";
            ctx.fillRect(bx - 0.5, py, bw + 1, 3.5);
            ctx.fillStyle = isStaggered ? "#ff6e42" : "#ffd654";
            ctx.fillRect(bx, py + 0.5, bw * (isStaggered ? 1.0 : posRatio), 2.5);
          }
        }
      }
    }

    // 3. 3D-Projected Floating Combat Text Popups
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const p = floatingPopups[i];
      p.age += dt;
      if (p.age >= p.life) {
        floatingPopups.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= Math.max(0.2, 1 - dt * 1.4);

      const proj = projectToScreen(header, p.x, p.y, p.z, w, h);
      if (!proj) continue;
      const t = p.age / p.life;
      const alpha = t < 0.14 ? t / 0.14 : (t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1);
      const popScale = p.big
        ? (t < 0.14 ? 0.7 + (t / 0.14) * 0.62 : Math.max(1.0, 1.32 - (t - 0.14) * 1.1))
        : (t < 0.12 ? 0.82 + (t / 0.12) * 0.24 : 1.0);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(proj.sx, proj.sy);
      ctx.scale(popScale, popScale);
      ctx.font = `800 ${p.size}px 'Noto Serif TC', 'PingFang TC', system-ui, sans-serif`;
      ctx.lineWidth = p.big ? 4.2 : 3.2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = p.stroke;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  const cdState = new WeakMap();
  function setCd(node, sec, baseMax = 6.5) {
    if (!node) return;
    let st = cdState.get(node);
    if (!st) {
      st = { max: baseMax, wasOn: false };
      cdState.set(node, st);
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

  // Shared HiDPI Ink-Wash Cartography Renderer for Rotating Bagua Compass (#minimap) & Full Scroll Map (#fullmap)
  function renderInkMap(ctx, size, hud, opts = {}) {
    if (!ctx) return;
    const isFull = Boolean(opts.full);
    const rotateWorld = !isFull && !minimapNorthLock;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const rClip = isFull ? size * 0.48 : size * 0.485;
    const zone = Math.round(hud[150] || 0);
    const pxW = hud[33] || 0;
    const pzW = hud[34] || 0;
    const camYaw = hud[35] || 0;
    const baseScale = zone === 0 ? 0.88 : (zone === 4 ? 1.72 : 0.98);
    const scale = baseScale * (size / 144) * (isFull ? 1.26 : (rotateWorld ? 1.18 : 0.96));
    const nowPulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);

    ctx.clearRect(0, 0, size, size);

    // Clip to circle (minimap) or rounded scroll frame (fullmap)
    ctx.save();
    if (!isFull) {
      ctx.beginPath();
      ctx.arc(cx, cy, rClip, 0, Math.PI * 2);
      ctx.clip();
    }

    // Subtle Daoist ink-parchment / obsidian backdrop + concentric topographic rings
    const bgGrad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.52);
    if (zone === 1) {
      bgGrad.addColorStop(0, "rgba(18, 44, 58, 0.86)");
      bgGrad.addColorStop(1, "rgba(6, 14, 22, 0.96)");
    } else if (zone === 2) {
      bgGrad.addColorStop(0, "rgba(42, 16, 28, 0.86)");
      bgGrad.addColorStop(1, "rgba(10, 6, 12, 0.96)");
    } else if (zone === 3) {
      bgGrad.addColorStop(0, "rgba(38, 32, 18, 0.86)");
      bgGrad.addColorStop(1, "rgba(10, 10, 14, 0.96)");
    } else {
      bgGrad.addColorStop(0, "rgba(18, 34, 38, 0.84)");
      bgGrad.addColorStop(1, "rgba(6, 12, 18, 0.95)");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Faint Bagua radial spokes & range rings
    ctx.strokeStyle = zone === 1 ? "rgba(86, 224, 248, 0.16)" : zone === 2 ? "rgba(230, 68, 122, 0.16)" : "rgba(232, 198, 120, 0.13)";
    ctx.lineWidth = isFull ? 1.2 : 1.0;
    for (const frac of [0.18, 0.34, 0.45]) {
      ctx.beginPath();
      ctx.arc(cx, cy, size * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isFull) {
      ctx.strokeStyle = "rgba(232, 198, 120, 0.08)";
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * size * 0.06, cy + Math.sin(ang) * size * 0.06);
        ctx.lineTo(cx + Math.cos(ang) * size * 0.46, cy + Math.sin(ang) * size * 0.46);
        ctx.stroke();
      }
    }

    // World-space transform: centered on player & rotated by +camYaw in Rotate mode, or centered on origin in North-Up / Full mode
    const toScreen = (wx, wz) => {
      if (rotateWorld) {
        const dx = (wx - pxW) * scale;
        const dz = (wz - pzW) * scale;
        const c = Math.cos(camYaw);
        const s = Math.sin(camYaw);
        return [cx + dx * c - dz * s, cy + dx * s + dz * c];
      }
      return [cx + wx * scale, cy + wz * scale];
    };

    // ---- Terrain Topography & Iconic Xianxia Landmarks ----
    ctx.save();
    if (rotateWorld) {
      ctx.translate(cx, cy);
      ctx.rotate(camYaw);
      ctx.translate(-pxW * scale, -pzW * scale);
    } else {
      ctx.translate(cx, cy);
    }
    const u = scale;
    if (zone === 0) {
      // Mountain Valley outer ink contour rings
      ctx.strokeStyle = "rgba(210, 198, 168, 0.14)";
      ctx.lineWidth = isFull ? 2.2 : 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 68 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.10)";
      ctx.beginPath(); ctx.arc(0, 0, 46 * u, 0, Math.PI * 2); ctx.stroke();

      // Imperial Stone Flagstone Road (Taiji Altar -> Maple Pagoda)
      ctx.strokeStyle = "rgba(232, 198, 120, 0.22)";
      ctx.lineWidth = Math.max(2, 4.5 * u);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -36 * u); ctx.stroke();

      // Jade Spirit Pond (24, 12) with layered ink water shimmer
      const pondG = ctx.createRadialGradient(24 * u, 12 * u, 2 * u, 24 * u, 12 * u, 16 * u);
      pondG.addColorStop(0, "rgba(62, 210, 214, 0.42)");
      pondG.addColorStop(1, "rgba(32, 122, 134, 0.08)");
      ctx.fillStyle = pondG;
      ctx.beginPath(); ctx.arc(24 * u, 12 * u, 15 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Western Blood Ridge (-34, -6) crimson corruption zone
      const brG = ctx.createRadialGradient(-34 * u, -6 * u, 2 * u, -34 * u, -6 * u, 15 * u);
      brG.addColorStop(0, "rgba(236, 62, 72, 0.36)");
      brG.addColorStop(1, "rgba(180, 32, 42, 0.02)");
      ctx.fillStyle = brG;
      ctx.beginPath(); ctx.arc(-34 * u, -6 * u, 14 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(242, 86, 86, 0.62)";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Yellow Maple Pagoda (0, -36)
      const pgR = Math.max(4, 4.4 * u);
      ctx.fillStyle = "#f2cb6e";
      ctx.strokeStyle = "#3c2408";
      ctx.lineWidth = 1.2;
      ctx.fillRect(-pgR, -36 * u - pgR, pgR * 2, pgR * 2);
      ctx.strokeRect(-pgR, -36 * u - pgR, pgR * 2, pgR * 2);

      // Central Taiji Altar (0, 0)
      ctx.fillStyle = "rgba(60, 232, 181, 0.25)";
      ctx.beginPath(); ctx.arc(0, 0, 8.5 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#48f2c2";
      ctx.beginPath(); ctx.arc(0, 0, Math.max(3.6, 3.6 * u), 0, Math.PI * 2); ctx.fill();
    } else if (zone === 4) {
      ctx.strokeStyle = "rgba(255, 212, 88, 0.68)";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 33 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.30)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 14 * u, 0, Math.PI * 2); ctx.stroke();
    } else {
      const accent = zone === 1 ? "rgba(80, 225, 255, 0.64)" : zone === 2 ? "rgba(240, 74, 126, 0.64)" : "rgba(255, 214, 92, 0.66)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 60 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 22.5 * u, 0, Math.PI * 2); ctx.stroke();
      // Cardinal causeways
      ctx.strokeStyle = "rgba(232, 198, 120, 0.20)";
      ctx.lineWidth = Math.max(2, 4 * u);
      ctx.beginPath();
      ctx.moveTo(-42 * u, 0); ctx.lineTo(42 * u, 0);
      ctx.moveTo(0, 44 * u); ctx.lineTo(0, -44 * u);
      ctx.stroke();
      for (const sx of [-42, 42]) {
        ctx.fillStyle = "rgba(60, 232, 181, 0.28)";
        ctx.strokeStyle = "#3ce8b5";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx * u, 0, 8.2 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = zone === 1 ? "rgba(72, 218, 255, 0.45)" : zone === 2 ? "rgba(255, 62, 108, 0.45)" : "rgba(255, 212, 82, 0.48)";
      ctx.fillRect(-8 * u, -44 * u - 6 * u, 16 * u, 12 * u);
    }
    ctx.restore();

    // ---- Entity Blips from Blood HUD Buffer ----
    const dprK = isFull ? (size / 275) : (size / 144);
    const blips = Math.floor(hud[47]);
    for (let i = 0; i < blips; i++) {
      const o = 48 + i * 3;
      const [mx, mz] = toScreen(hud[o], hud[o + 1]);
      const kind = Math.round(hud[o + 2]);
      if (kind === 3) {
        ctx.fillStyle = "#8bf970";
        ctx.beginPath(); ctx.arc(mx, mz, 2.2 * dprK, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 1) {
        ctx.fillStyle = "#ff7654";
        ctx.beginPath(); ctx.arc(mx, mz, 2.5 * dprK, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 2) {
        const br = (5.0 + nowPulse * 1.4) * dprK;
        ctx.fillStyle = "rgba(255, 36, 72, 0.28)";
        ctx.beginPath(); ctx.arc(mx, mz, br * 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff2446";
        ctx.strokeStyle = "#ffd6a0";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, mz - br);
        ctx.lineTo(mx + br, mz);
        ctx.lineTo(mx, mz + br);
        ctx.lineTo(mx - br, mz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind >= 4 && kind <= 7) {
        ctx.strokeStyle = kind === 4 ? "#4ee8ff" : kind === 5 ? "#f452d6" : kind === 6 ? "#ffd954" : "#3ce8b5";
        ctx.lineWidth = 1.8 * Math.min(1.5, dprK * 0.7);
        ctx.beginPath(); ctx.arc(mx, mz, 4.2 * dprK, 0, Math.PI * 2); ctx.stroke();
      } else if (kind === 8) {
        const rr = 4.8 * dprK;
        ctx.fillStyle = p2p.isPvp ? "#ff466e" : "#4ef2ff";
        ctx.strokeStyle = "#fff4d2";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(mx, mz - rr);
        ctx.lineTo(mx + rr, mz);
        ctx.lineTo(mx, mz + rr);
        ctx.lineTo(mx - rr, mz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind === 9) {
        const cr = 2.5 * dprK;
        ctx.fillStyle = "#ffd954";
        ctx.strokeStyle = "#4b2c08";
        ctx.lineWidth = 1;
        ctx.fillRect(mx - cr, mz - cr, cr * 2, cr * 2);
        ctx.strokeRect(mx - cr, mz - cr, cr * 2, cr * 2);
      } else if (kind === 10) {
        ctx.fillStyle = "#ff9ec4";
        ctx.strokeStyle = "#fff4dd";
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(mx, mz, 3.0 * dprK, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // ---- Full Map Calligraphic Landmark Labels (drawn above blips with crisp ink pill backdrop) ----
    if (isFull) {
      ctx.save();
      ctx.font = '600 13.5px "Noto Serif TC", "PingFang TC", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const drawLabel = (wx, wz, txt, col = "rgba(245, 218, 148, 0.96)") => {
        const [lx, ly] = toScreen(wx, wz);
        const tw = ctx.measureText(txt).width + 12;
        ctx.fillStyle = "rgba(6, 11, 16, 0.78)";
        ctx.beginPath();
        ctx.roundRect(lx - tw * 0.5, ly - 10, tw, 20, 4);
        ctx.fill();
        ctx.strokeStyle = "rgba(232, 198, 120, 0.28)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(txt, lx, ly);
      };
      if (zone === 0) {
        drawLabel(0, -45, t("map.lm.pagoda"), "#f7da88");
        drawLabel(0, 12, t("map.lm.altar"), "#72f5cc");
        drawLabel(24, 29, t("map.lm.pond"), "#7aeef5");
        drawLabel(-34, 13, t("map.lm.ridge"), "#ff9696");
      } else if (zone === 4) {
        drawLabel(0, -39, t("map.lm.arena"), "#f7da88");
      } else {
        drawLabel(0, -54, t("map.lm.boss"), "#ffa4aa");
        drawLabel(-42, 14, t("map.lm.westLey"), "#72f5cc");
        drawLabel(42, 14, t("map.lm.eastLey"), "#72f5cc");
        drawLabel(0, 50, t("map.lm.exit"), "#90f5d4");
      }
      ctx.restore();
    }

    // ---- Pulsing Golden Story Waypoint Beacon on Bagua Compass & Full Map ----
    if (activeStoryObj && activeStoryObj.waypoint && activeStoryObj.waypoint.zone === zone) {
      let [wx, wy] = toScreen(activeStoryObj.waypoint.x, activeStoryObj.waypoint.z);
      const dx = wx - cx;
      const dy = wy - cy;
      const dist = Math.hypot(dx, dy);
      const edgeR = isFull ? size * 0.45 : size * 0.39;
      const clamped = !isFull && dist > edgeR;
      if (clamped) {
        wx = cx + (dx / dist) * edgeR;
        wy = cy + (dy / dist) * edgeR;
      }
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0055);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 128, ${0.42 + pulse * 0.48})`;
      ctx.lineWidth = (isFull ? 1.8 : 1.5) * dprK * 0.72;
      ctx.beginPath();
      ctx.arc(wx, wy, (6.2 + pulse * 4.2) * (size / 312), 0, Math.PI * 2);
      ctx.stroke();

      // Golden 4-point lotus star marker
      const sr = (isFull ? 5.6 : 4.8) * (size / 312);
      ctx.fillStyle = "#ffe68a";
      ctx.strokeStyle = "#4d2f07";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wx, wy - sr * 1.45);
      ctx.lineTo(wx + sr * 0.55, wy - sr * 0.55);
      ctx.lineTo(wx + sr * 1.45, wy);
      ctx.lineTo(wx + sr * 0.55, wy + sr * 0.55);
      ctx.lineTo(wx, wy + sr * 1.45);
      ctx.lineTo(wx - sr * 0.55, wy + sr * 0.55);
      ctx.lineTo(wx - sr * 1.45, wy);
      ctx.lineTo(wx - sr * 0.55, wy - sr * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ---- Translucent Camera FOV Vision Cone + Player Jade-Gold Arrow ----
    const [plx, plz] = toScreen(pxW, pzW);
    const arrowRot = rotateWorld ? 0 : -camYaw;
    const fovR = (isFull ? 58 : 42) * (size / 312);
    ctx.save();
    ctx.translate(plx, plz);
    ctx.rotate(arrowRot);
    const coneG = ctx.createRadialGradient(0, 0, 2, 0, 0, fovR);
    coneG.addColorStop(0, "rgba(116, 240, 206, 0.36)");
    coneG.addColorStop(0.65, "rgba(232, 198, 120, 0.14)");
    coneG.addColorStop(1, "rgba(89, 212, 176, 0)");
    ctx.fillStyle = coneG;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, fovR, -Math.PI * 0.5 - 0.52, -Math.PI * 0.5 + 0.52);
    ctx.closePath();
    ctx.fill();

    const ar = (isFull ? 9.5 : 8.5) * (size / 312);
    ctx.fillStyle = "#fff9e6";
    ctx.strokeStyle = "#165c52";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -ar * 1.15);
    ctx.lineTo(ar * 0.78, ar * 0.85);
    ctx.lineTo(0, ar * 0.42);
    ctx.lineTo(-ar * 0.78, ar * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // ---- Rotating Cardinal Ink Marks (北 / 東 / 南 / 西 or N / E / S / W) inside Compass Rim ----
    const cardinals = [
      { ch: t("map.compass.n"), ang: -Math.PI / 2, north: true },
      { ch: t("map.compass.e"), ang: 0, north: false },
      { ch: t("map.compass.s"), ang: Math.PI / 2, north: false },
      { ch: t("map.compass.w"), ang: Math.PI, north: false },
    ];
    const cardR = isFull ? size * 0.455 : size * 0.422;
    const rotOffset = rotateWorld ? camYaw : 0;
    ctx.font = `${isFull ? 700 : 700} ${Math.round(size * (isFull ? 0.025 : 0.056))}px "Noto Serif TC", "PingFang TC", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const c of cardinals) {
      const a = c.ang + rotOffset;
      const tx = cx + Math.cos(a) * cardR;
      const ty = cy + Math.sin(a) * cardR;
      ctx.fillStyle = "rgba(4, 8, 13, 0.82)";
      ctx.fillText(c.ch, tx + 1, ty + 1);
      ctx.fillStyle = c.north ? "#f5947a" : "rgba(232, 198, 120, 0.78)";
      ctx.fillText(c.ch, tx, ty);
    }

    ctx.restore();
  }

  function drawMinimap(hud) {
    renderInkMap(el.minimap, 312, hud, { full: false });
    if (el.fullmap && mapModal && !mapModal.classList.contains("hidden")) {
      renderInkMap(el.fullmap, 640, hud, { full: true });
      const z = Math.round(hud[150] || 0);
      if (el.fullmapZoneTitle) el.fullmapZoneTitle.textContent = t(`zone.full.${Math.max(0, Math.min(4, z))}`);
      if (el.fullmapCoords) el.fullmapCoords.textContent = t("map.coords", { x: Math.round(hud[33] || 0), z: Math.round(hud[34] || 0) });
    }
  }

  function updateHud(hud) {
    latestHudBuf = hud;
    const state = Math.round(hud[0]);
    const isTitle = state === 0;
    const isVictory = state === 2;
    const isDefeated = state === 3;

    // Step 5-Act Story Engine telemetry & dynamic waypoint before rendering HUD/map
    if (story) {
      const otherModalOpen = anyOverlayOrModalOpen() && !story.isBlockingOpen();
      activeStoryObj = story.syncFromHud(hud, {
        anyOtherModalOpen: otherModalOpen,
        pvpConnected: Boolean(hud[138] > 0.5 && p2p.isConnected),
      });
    }

    el.titleOverlay.classList.toggle("visible", isTitle);
    document.body.classList.toggle("in-game", !isTitle);
    el.endOverlay.classList.toggle("visible", isVictory || isDefeated);
    el.hud.classList.toggle("hidden", isTitle);

    if (isVictory || isDefeated) {
      exitFpsPointerLock();
      if (story) story.closeAllStoryOverlays();
      const ending = isVictory && story ? story.getAscensionEnding(hud) : null;
      const chestsFound = Math.round(hud[190] || 0);
      el.endSeal.textContent = ending ? ending.seal : (isVictory ? t("hud.endSealWin") : t("hud.endSealLose"));
      el.endTitle.textContent = ending ? ending.headline : (isVictory ? t("hud.endTitleWin") : t("hud.endTitleLose"));
      if (el.endCouplet) {
        el.endCouplet.textContent = ending ? ending.couplet : "";
        el.endCouplet.classList.toggle("hidden", !ending);
      }
      el.endDesc.textContent = ending
        ? ending.desc
        : (isVictory ? t("hud.endDescWin") : t("hud.endDescLose"));
      el.btnContinue.classList.toggle("hidden", isDefeated);
      if (el.btnEndNgPlus) el.btnEndNgPlus.classList.toggle("hidden", isDefeated);
      el.endStats.innerHTML = `
        ${ending ? `<div>${t("hud.endStatDao")}<b>${ending.daoTitle}</b></div>` : ""}
        <div>${t("hud.endStatScore")}<b>${Math.round(hud[20])}</b></div>
        <div>${t("hud.endStatSlain")}<b>${Math.round(hud[22])}</b></div>
        <div>${t("hud.endStatParryExec")}<b>${Math.round(hud[196] || 0)} / ${Math.round(hud[215] || 0)}</b></div>
      `;
    }

    const realmIdx = Math.min(REALMS.length - 1, Math.max(0, Math.round(hud[7])));
    const rInfo = REALMS[realmIdx];
    el.realmSeal.textContent = rInfo.seal;
    el.realmName.textContent = rInfo.zh;
    el.realmEn.textContent = rInfo.en;
    el.swordCount.textContent = String(Math.round(hud[8]));

    const hp = Math.max(0, hud[1]), maxHp = Math.max(1, hud[2]);
    const qi = Math.max(0, hud[3]), maxQi = Math.max(1, hud[4]);
    const xp = Math.max(0, hud[5]), xpNeed = Math.max(1, hud[6]);
    const bottle = Math.max(0, Math.min(100, hud[10]));

    const hpPct = (hp / maxHp) * 100;
    el.hpText.textContent = `${Math.round(hp)} / ${Math.round(maxHp)}`;
    el.hpFill.style.width = `${hpPct}%`;
    if (el.hpTrail) el.hpTrail.style.width = `${hpPct}%`;
    if (el.hpBarWrap) el.hpBarWrap.classList.toggle("low-hp", hpPct < 28);
    el.qiText.textContent = `${Math.round(qi)} / ${Math.round(maxQi)}`;
    el.qiFill.style.width = `${(qi / maxQi) * 100}%`;
    el.xpText.textContent = realmIdx >= 9 ? t("hud.xpMax") : `${Math.round(xp)} / ${Math.round(xpNeed)}`;
    el.xpFill.style.width = realmIdx >= 9 ? "100%" : `${Math.min(100, (xp / xpNeed) * 100)}%`;
    if (el.xpBarWrap) el.xpBarWrap.classList.toggle("xp-ready", hud[24] >= 0.5);
    el.bottleText.textContent = `${Math.round(bottle)}%`;
    el.bottleFill.style.height = `${bottle}%`;
    if (el.bottleSlot) el.bottleSlot.classList.toggle("bottle-full", bottle >= 99.5);

    const stonesNow = Math.round(hud[9]);
    const herbStock = Math.round(hud[164] || 0);
    el.stonesVal.textContent = String(stonesNow);
    el.herbsVal.textContent = String(herbStock);
    el.slainVal.textContent = String(Math.round(hud[22]));
    el.scoreVal.textContent = String(Math.round(hud[20]));

    // Relics, Buff Chips, Quick Pills & Pavilion Live Sync
    const relicMask = Math.round(hud[173] || 0);
    const hasIce = (relicMask & 1) !== 0;
    const hasCauldron = (relicMask & 2) !== 0;
    const hasOrb = (relicMask & 4) !== 0;
    if (el.relic1) el.relic1.classList.toggle("unlocked", hasIce);
    if (el.relic2) el.relic2.classList.toggle("unlocked", hasCauldron);
    if (el.relic3) el.relic3.classList.toggle("unlocked", hasOrb);

    const furySec = hud[168] || 0;
    const silverOn = (hud[183] || 0) > 0.5;
    if (el.buffSilver) el.buffSilver.classList.toggle("hidden", !silverOn);
    if (el.buffFury) {
      el.buffFury.classList.toggle("hidden", furySec <= 0.1);
      if (furySec > 0.1) el.buffFury.textContent = t("hud.buffFury", { sec: Math.ceil(furySec) });
    }
    if (el.buffWard) el.buffWard.classList.toggle("hidden", (hud[169] || 0) < 0.5);

    // Milestone 2: Dynamic Atmosphere Mood Pill, Floating Interact Prompt, Nangong Dialogue & Pavilion Style Sync
    const interactKind = Math.round(hud[180] || 0);
    lastInteractKind = interactKind;
    if (el.interactPrompt) {
      const showPrompt = interactKind > 0 && !anyOverlayOrModalOpen();
      el.interactPrompt.classList.toggle("hidden", !showPrompt);
      if (showPrompt) {
        el.interactPrompt.textContent = interactKind === 1
          ? t("hud.interactNangong")
          : interactKind === 2
          ? t("hud.interactElder")
          : t("hud.interactChest");
      }
    }
    const dayPhase = hud[187] || 0.56;
    const skyPreset = Math.round(hud[188] || 0);
    const rainVal = hud[189] || 0;
    const chestsCount = Math.round(hud[190] || 0);
    if (el.skyMoodPill) {
      const moodTxt = rainVal > 0.3
        ? t("hud.skyRain")
        : dayPhase < 0.25
        ? t("hud.skyDawn")
        : dayPhase < 0.50
        ? t("hud.skyNoon")
        : dayPhase < 0.75
        ? t("hud.skyDusk")
        : t("hud.skyNight");
      el.skyMoodPill.textContent = t("hud.skyMood", { mood: moodTxt, chests: chestsCount });
    }
    const ngStage = Math.min(3, Math.max(0, Math.round(hud[184] || 0)));
    if (nangongModal && !nangongModal.classList.contains("hidden")) {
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

    const p0 = Math.round(hud[165] || 0);
    const p1 = Math.round(hud[166] || 0);
    const p2 = Math.round(hud[167] || 0);
    const qCounts = [p0, p1, p2];
    [el.qpill0, el.qpill1, el.qpill2].forEach((node, idx) => {
      if (!node) return;
      node.textContent = String(qCounts[idx]);
      if (node.parentElement) node.parentElement.classList.toggle("empty", qCounts[idx] <= 0);
    });
    if (pavilionModal && !pavilionModal.classList.contains("hidden")) {
      if (el.pavStones) el.pavStones.textContent = String(stonesNow);
      if (el.pavHerbs) el.pavHerbs.textContent = String(herbStock);
      if (el.pavCauldron) el.pavCauldron.classList.toggle("hidden", !hasCauldron);
      if (el.pavPill0) el.pavPill0.textContent = t("pav.held", { n: p0 });
      if (el.pavPill1) el.pavPill1.textContent = t("pav.held", { n: p1 });
      if (el.pavPill2) el.pavPill2.textContent = t("pav.held", { n: p2 });
      const wingsRaw = Math.round(hud[191] || 0);
      const wingsTier = (wingsRaw >> 1) & 7;
      const tiers = [
        Math.round(hud[170] || 0), Math.round(hud[171] || 0), Math.round(hud[172] || 0), wingsTier,
        Math.round(hud[220] || 0), Math.round(hud[221] || 0), Math.round(hud[222] || 0), Math.round(hud[223] || 0),
      ];
      const tierEls = [
        el.pavTier0, el.pavTier1, el.pavTier2, el.pavTier3,
        el.pavTier4, el.pavTier5, el.pavTier6, el.pavTier7,
      ];
      const costEls = [
        el.pavCost0, el.pavCost1, el.pavCost2, el.pavCost3,
        el.pavCost4, el.pavCost5, el.pavCost6, el.pavCost7,
      ];
      if (el.pavMatIron) el.pavMatIron.textContent = String(Math.round(hud[226] || 0));
      if (el.pavMatJade) el.pavMatJade.textContent = String(Math.round(hud[227] || 0));
      if (el.pavMatCore) el.pavMatCore.textContent = String(Math.round(hud[228] || 0));
      if (el.pavForgeCount) el.pavForgeCount.textContent = String(Math.round(hud[231] || 0));
      for (let s = 0; s < 8; s++) {
        const lv = Math.max(0, Math.min(5, tiers[s]));
        if (tierEls[s]) tierEls[s].textContent = `Lv ${lv} / 5`;
        const gEl = document.getElementById(`pav-grade-${s}`);
        if (gEl) {
          gEl.textContent = FORGE_GRADES[lv];
          gEl.className = `forge-grade grade-${lv}`;
        }
        if (costEls[s]) {
          if (lv >= 5) {
            costEls[s].textContent = t("forge.max");
          } else {
            const stCost = 18 + lv * 22;
            const mCost = lv <= 1 ? 1 : (lv <= 3 ? 2 : 3);
            const cCost = lv <= 1 ? 0 : (lv <= 3 ? 1 : 2);
            const mLbl = (s % 2 === 0) ? t("forge.matIronShort") : t("forge.matJadeShort");
            costEls[s].textContent = cCost > 0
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
      const rCards = [el.pavRelic1, el.pavRelic2, el.pavRelic3];
      const rTags = [el.pavRtag1, el.pavRtag2, el.pavRtag3];
      for (let r = 0; r < 3; r++) {
        if (rCards[r]) rCards[r].classList.toggle("unlocked", rUnlocked[r]);
        if (rTags[r]) {
          rTags[r].classList.toggle("cleared", rUnlocked[r]);
          rTags[r].textContent = rUnlocked[r] ? t("relic.unlocked") : t("relic.locked");
        }
      }
      if (el.pavStatCrits) el.pavStatCrits.textContent = String(Math.round(hud[179] || 0));
      if (el.pavStatDodges) el.pavStatDodges.textContent = String(Math.round(hud[178] || 0));
      if (el.pavStatParries) el.pavStatParries.textContent = String(Math.round(hud[196] || 0));
      if (el.pavStatExecs) el.pavStatExecs.textContent = String(Math.round(hud[215] || 0));
      // Sync 三大功法流派 (Schools) tab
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
      // Sync 天象與劍意 (Style) tab
      document.querySelectorAll("[data-sky-pick]").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.skyPick) === skyPreset);
      });
      const auraCur = Math.round(hud[185] || 0);
      const auraMask = Math.round(hud[186] || 1);
      for (let a = 0; a < 4; a++) {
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
      if (el.pavChests) el.pavChests.textContent = `${chestsCount} / 8`;
      if (el.pavSilverStatus) {
        el.pavSilverStatus.textContent = silverOn ? t("pav.silverOn") : t("pav.silverOff");
      }
    }

    el.btnBreak.classList.toggle("hidden", hud[24] < 0.5);
    const inWingOrAltar = hud[39] >= 0.5;
    el.altarPill.classList.toggle("hidden", !inWingOrAltar);
    if (inWingOrAltar) {
      const zNow = Math.round(hud[150] || 0);
      el.altarPill.textContent = zNow >= 1 && zNow <= 3
        ? t("hud.altarLey")
        : t("hud.altarTaiji");
    }

    // Boss bar (supports Overworld Ink-Blood Dragon + all 3 Dungeon Sovereign Bosses + Phase 2 + Posture Bar!)
    const bossOn = hud[36] > 0.5;
    const bossPhase2 = bossOn && (hud[174] || 0) >= 1.5;
    const bossPosture = hud[206] || 0;
    const bossMaxPosture = Math.max(1, hud[207] || 100);
    const bossStagger = hud[208] || 0;
    el.bossPanel.classList.toggle("hidden", !bossOn);
    el.bossPanel.classList.toggle("phase2", bossPhase2);
    el.bossPanel.classList.toggle("staggered", bossOn && bossStagger > 0.05);
    if (el.bossPhaseTag) el.bossPhaseTag.classList.toggle("hidden", !bossPhase2);
    if (bossOn) {
      const bKind = Math.round(hud[155] || 1);
      const bInfo = BOSS_INFO[bKind] || BOSS_INFO[1];
      if (el.bossNameZh) el.bossNameZh.textContent = bInfo.zh;
      if (el.bossNameEn) el.bossNameEn.textContent = bInfo.en;
      const bhp = Math.max(0, hud[37]), bmax = Math.max(1, hud[38]);
      el.bossFill.style.width = `${(bhp / bmax) * 100}%`;
      el.bossHpText.textContent = `${Math.round(bhp)} / ${Math.round(bmax)}`;
      const posPct = bossStagger > 0.05 ? 100 : Math.min(100, (bossPosture / bossMaxPosture) * 100);
      if (el.bossPostureFill) el.bossPostureFill.style.width = `${posPct.toFixed(1)}%`;
      if (el.bossPostureLbl) el.bossPostureLbl.textContent = bossStagger > 0.05 ? t("hud.bossPostureExec") : t("hud.bossPosturePct", { pct: Math.round(posPct) });
    }

    // AAA Boss Reveal 2.15s Cinematic Letterbox Banner (hud[204..205]) — cleanly hides HUD chrome during letterbox!
    const bIntroTimer = hud[204] || 0;
    const bIntroKind = Math.round(hud[205] || 0);
    bossIntroActive = bIntroTimer > 0.05 && bIntroKind > 0 && !isTitle;
    document.body.classList.toggle("boss-intro-cinematic", bossIntroActive);
    if (bossIntroActive && story && story.isDialogueOrCardOpen()) {
      story.closeAllStoryOverlays();
    }
    if (el.bossIntroBanner) {
      el.bossIntroBanner.classList.toggle("hidden", !bossIntroActive);
      if (bossIntroActive) {
        const meta = BOSS_INTRO_META[bIntroKind] || BOSS_INTRO_META[1];
        if (el.biSeal) el.biSeal.textContent = meta.seal;
        if (el.biSub) el.biSub.textContent = meta.sub;
        if (el.biTitle) el.biTitle.textContent = meta.zh;
        if (el.biEn) el.biEn.textContent = meta.en;
      }
    }

    // 萬妖極境 · Boss Rush Live Timer Pill & NG+ Badges (hud[210..214])
    const rushOn = (hud[210] || 0) > 0.5;
    const rushStage = Math.max(1, Math.min(4, Math.round(hud[211] || 1)));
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

    // Action Style Rank Calligraphic Stamp (凡 -> 靈 -> 仙 -> 尊 -> 道) & 4-Hit Combo Step Dots
    const styleScore = hud[197] || 0;
    const styleRank = Math.max(0, Math.min(4, Math.round(hud[198] || 0)));
    const comboStep = Math.round(hud[193] || 0);
    if (el.styleRankPanel) {
      const showRank = !isTitle && !bossIntroActive && !anyOverlayOrModalOpen() && styleScore > 8;
      el.styleRankPanel.classList.toggle("hidden", !showRank);
      if (showRank) {
        const sr = STYLE_RANKS[styleRank] || STYLE_RANKS[0];
        el.styleRankPanel.className = `style-rank-panel rank-${styleRank}`;
        if (el.srKanji) el.srKanji.textContent = sr.kanji;
        if (el.srTitle) el.srTitle.textContent = sr.title;
        if (el.srBonus) el.srBonus.textContent = sr.bonus;
        const pctRing = Math.max(0, Math.min(1, styleScore / 1000));
        if (el.srRingFill) el.srRingFill.setAttribute("stroke-dashoffset", String((188.5 * (1 - pctRing)).toFixed(1)));
        if (el.srComboDots) {
          el.srComboDots.querySelectorAll("i").forEach((dot) => {
            dot.classList.toggle("lit", Number(dot.dataset.cstep) <= comboStep);
          });
        }
      }
    }

    // Parry Cooldown, Execution Ready Glow & Lock-On Button Sync
    setCd(el.cdParry, hud[195] || 0, 0.85);
    if (el.slotParry) el.slotParry.classList.toggle("parry-active", (hud[194] || 0) > 0.02);
    const execReady = (hud[209] ?? -1) >= 0;
    if (el.slotExec) el.slotExec.classList.toggle("hidden", !execReady);
    if (el.btnMExec) el.btnMExec.classList.toggle("hidden", !execReady);
    const isLockedOn = (hud[192] ?? -1) >= 0;
    if (el.btnMLock) el.btnMLock.classList.toggle("locked", isLockedOn);

    // First-Combat Non-Intrusive Micro-Tutorial Strip Auto-Check
    if (el.combatTutorial) {
      if (comboStep >= 3) ctDone.combo = true;
      if (isLockedOn) ctDone.lock = true;
      if ((hud[196] || 0) >= 1) ctDone.parry = true;
      if ((hud[215] || 0) >= 1) ctDone.exec = true;
      const allDone = ctDone.combo && ctDone.lock && ctDone.parry && ctDone.exec;
      const showCt = !isTitle && !ctDismissed && !allDone && !bossIntroActive && !anyOverlayOrModalOpen();
      el.combatTutorial.classList.toggle("hidden", !showCt);
      if (showCt) {
        const setRow = (id, done) => {
          const row = document.getElementById(id);
          if (!row) return;
          row.classList.toggle("done", done);
          const chk = row.querySelector(".ct-chk");
          if (chk) chk.textContent = done ? "✓" : "○";
        };
        setRow("ct-combo", ctDone.combo);
        setRow("ct-lock", ctDone.lock);
        setRow("ct-parry", ctDone.parry);
        setRow("ct-exec", ctDone.exec);
      }
    }

    // Secret-Realm Dungeon Wave Pill, Clear Badges & Adaptive BGM Track Crossfade!
    const curZone = Math.round(hud[150] || 0);
    const curWave = Math.round(hud[151] || 0);
    const remEnemies = Math.round(hud[152] || 0);
    const clearedMask = Math.round(hud[153] || 0);
    const desiredTrack = Math.round(hud[154] || 0);
    if (audio.ready) audio.setTrack(desiredTrack);

    const clearedCount = ((clearedMask & 1) ? 1 : 0) + ((clearedMask & 2) ? 1 : 0) + ((clearedMask & 4) ? 1 : 0);
    if (el.dungeonProg) el.dungeonProg.textContent = `${clearedCount}/3`;
    if (el.zonePill) {
      el.zonePill.classList.toggle("hidden", curZone === 0 || curZone === 4 || rushOn);
      if (curZone > 0 && curZone !== 4) {
        const zInfo = ZONES[Math.min(curZone, ZONES.length - 1)];
        const tInfo = BGM_TRACKS[audio.activeTrack >= 0 ? audio.activeTrack : desiredTrack] || BGM_TRACKS[0];
        el.zoneName.textContent = zInfo.zh;
        el.zoneWave.textContent = curWave >= 4 ? t("hud.zoneWaveDone") : t("hud.zoneWaveActive", { wave: curWave, rem: remEnemies });
        el.zoneBgm.textContent = `♪ ${tInfo}`;
      }
    }

    // Live WebRTC P2P Duel / Co-op HUD, Countdown & Victory/Defeat Rematch Overlay!
    const netOn = hud[138] > 0.5 && p2p.isConnected;
    const isPvpMode = hud[139] > 0.5;
    const matchState = Math.round(hud[140] || 0);
    const matchTimer = hud[141] || 0;
    if (el.pvpHud) {
      el.pvpHud.classList.toggle("hidden", !netOn);
      el.pvpHud.classList.toggle("coop-mode", !isPvpMode);
      if (netOn) {
        el.pvpMeName.textContent = p2p.localName;
        el.pvpPeerName.textContent = p2p.peerName;
        el.pvpScoreMe.textContent = String(Math.round(hud[142] || 0));
        el.pvpScorePeer.textContent = String(Math.round(hud[143] || 0));
        el.pvpModeLbl.textContent = isPvpMode ? "VS" : t("hud.pvpModeCoop");
        const rHp = Math.max(0, hud[144] || 0);
        const rMax = Math.max(1, hud[145] || 600);
        el.pvpRivalStatus.textContent = isPvpMode ? t("hud.pvpRivalPvp") : t("hud.pvpRivalCoop");
        el.pvpRivalShield.classList.toggle("hidden", (hud[148] || 0) <= 0.05);
        el.pvpRivalHpText.textContent = `${Math.round(rHp)} / ${Math.round(rMax)}`;
        el.pvpRivalFill.style.width = `${Math.min(100, (rHp / rMax) * 100)}%`;
      }
    }
    if (el.pvpCountdown) {
      const showCd = netOn && isPvpMode && matchState === 1;
      el.pvpCountdown.classList.toggle("hidden", !showCd);
      if (showCd) {
        el.pvpCountdown.textContent = String(Math.max(1, Math.ceil(matchTimer)));
      }
    }
    if (el.pvpResult) {
      const showRes = netOn && isPvpMode && (matchState === 3 || matchState === 4);
      el.pvpResult.classList.toggle("hidden", !showRes);
      if (showRes) {
        exitFpsPointerLock();
        const won = matchState === 3;
        el.pvpResultTitle.textContent = won ? t("hud.pvpWin") : t("hud.pvpLose");
        el.pvpResultSub.textContent = won
          ? t("hud.pvpWinSub", { me: p2p.localName, peer: p2p.peerName })
          : t("hud.pvpLoseSub", { peer: p2p.peerName });
      }
    }
    for (let z = 0; z < 4; z++) {
      const row = document.querySelector(`[data-zone-card="${z}"]`);
      if (row) row.classList.toggle("active-zone", z === curZone);
      if (z >= 1) {
        const tag = document.getElementById(`d-tag-${z}`);
        const isClr = (clearedMask & (1 << (z - 1))) !== 0;
        if (tag) {
          tag.classList.toggle("cleared", isClr);
          tag.textContent = isClr ? t("zone.cleared") : t(`zone.tag.${z}`);
        }
      }
    }

    // Heavenly Tribulation bar
    const tribOn = hud[25] > 0.5;
    el.tribPanel.classList.toggle("hidden", !tribOn);
    if (tribOn) {
      const left = Math.max(0, Math.round(hud[27] - hud[26]));
      el.tribSub.textContent = t("hud.tribSub", { left });
    }

    // Calligraphic Notice Banner (suppressed while Victory/Defeat rematch card is shown to avoid duplicate text)
    const noticeCode = Math.round(hud[30]);
    const noticeVal = Math.round(hud[31]);
    const pvpResultVisible = el.pvpResult && !el.pvpResult.classList.contains("hidden");
    if (noticeCode > 0 && hud[32] > 0.05 && !pvpResultVisible) {
      el.noticeBanner.textContent = formatNotice(noticeCode, noticeVal);
      el.noticeBanner.classList.remove("hidden");
    } else {
      el.noticeBanner.classList.add("hidden");
    }

    // Combo
    const combo = Math.round(hud[19]);
    if (combo >= 2) {
      el.comboBadge.textContent = t("hud.combo", { combo });
      el.comboBadge.classList.remove("hidden");
    } else {
      el.comboBadge.classList.add("hidden");
    }

    // Dynamic 5-Act Story Objective Whisper (clicks through to [N] 仙途卷宗)
    if (activeStoryObj) {
      if (el.questVolBadge) el.questVolBadge.textContent = activeStoryObj.badge;
      el.questZh.textContent = activeStoryObj.zh;
      el.questEn.textContent = activeStoryObj.zh;
    } else {
      const qIdx = Math.min(QUESTS.length - 1, Math.max(0, Math.round(hud[28])));
      el.questZh.textContent = QUESTS[qIdx].zh;
      el.questEn.textContent = QUESTS[qIdx].en;
    }

    // Cooldowns (with conic-gradient radial sweep) & stance toggles
    setCd(el.cdArray, hud[14], 6.5);
    setCd(el.cdThunder, hud[15], 5.0);
    setCd(el.cdBottle, hud[16], Math.max(3.0, 7.0 - Math.round(hud[171] || 0) * 0.8));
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
    if (el.slotFlightName) el.slotFlightName.textContent = wingsActive ? t("hud.flightWings") : t("hud.flightSword");
    if (el.lblMDash) el.lblMDash.textContent = wingsActive ? t("hud.mDashWings") : t("hud.mDash");

    setCd(el.cdShield, hud[17], Math.max(5.5, 10.0 - Math.round(hud[172] || 0) * 0.8));
    setCd(el.cdCauldron, hud[224] || 0, Math.max(5.0, 9.0 - Math.round(hud[220] || 0) * 0.7));
    setCd(el.cdMagnet, hud[225] || 0, Math.max(4.8, 8.5 - Math.round(hud[221] || 0) * 0.65));
    const isFlying = hud[11] > 0.5;
    el.slotFlight.classList.toggle("active-toggle", isFlying);
    el.slotMeditate.classList.toggle("active-toggle", hud[12] > 0.5);
    if (el.btnMDescend) el.btnMDescend.classList.toggle("hidden", !isFlying);
    if (el.lblMJump) el.lblMJump.textContent = isFlying ? t("hud.mJumpUp") : t("hud.mJump");

    if (fpsCrosshairEl) fpsCrosshairEl.classList.toggle("firing", (hud[40] || 0) > 0.05);
    syncFpsUi();
    drawMinimap(hud);
  }

  let lastTime = performance.now();
  let prevPx = 0;
  let prevPz = 0;
  let prevHeroYaw = Math.PI;
  let smoothYawVel = 0;

  function frame(now) {
    const rawDtMs = Math.max(0.5, now - lastTime);
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    lastTime = now;

    // 1. Push 60 FPS interpolated WebRTC remote player state into Blood WASM!
    if (p2p.isConnected) {
      wasRemoteConnected = true;
      const rFloats = p2p.stepInterpolation(dt);
      new Float32Array(wasm.memory.buffer, remoteInPtr, 25).set(rFloats);
      if (wasm.fanren_net_set_remote) wasm.fanren_net_set_remote(worldPtr, remoteInPtr, 25);
    } else if (wasRemoteConnected) {
      wasRemoteConnected = false;
      new Float32Array(wasm.memory.buffer, remoteInPtr, 25).fill(0);
      if (wasm.fanren_net_set_remote) wasm.fanren_net_set_remote(worldPtr, remoteInPtr, 25);
    }

    // Collect keyboard + mouse + mobile touch buttons (suppressed while story dialogue/card is active)
    let buttons = pulseMask;
    pulseMask = 0;
    const storyFrozen = Boolean((story && story.isDialogueOrCardOpen()) || isPortraitBlocked());
    if (storyFrozen) {
      buttons = 0;
      camDyaw = 0;
      camDpitch = 0;
      camDzoom = 0;
    } else {
      if (keys.has("KeyW") || keys.has("ArrowUp") || joyY < -0.22) buttons |= IN_FORWARD;
      if (keys.has("KeyS") || keys.has("ArrowDown") || joyY > 0.22) buttons |= IN_BACK;
      if (keys.has("KeyA") || joyX < -0.22) buttons |= IN_LEFT;
      if (keys.has("KeyD") || joyX > 0.22) buttons |= IN_RIGHT;
      if (keys.has("Space") || touchJumpHeld) buttons |= IN_JUMP;
      if (keys.has("KeyX") || keys.has("ControlLeft") || keys.has("ControlRight") || touchDescendHeld) buttons |= IN_DESCEND;
      if (keys.has("ShiftLeft") || keys.has("ShiftRight")) buttons |= IN_DASH;
      if (keys.has("KeyJ") || touchAttackHeld) buttons |= IN_ATTACK;
      if (keys.has("Digit1") || keys.has("KeyK")) buttons |= IN_SKILL_ARRAY;
      if (keys.has("Digit2") || keys.has("KeyL")) buttons |= IN_SKILL_THUNDER;
      if (keys.has("Digit3") || keys.has("KeyU")) buttons |= IN_SKILL_BOTTLE;
      if (keys.has("Digit4") || keys.has("KeyI")) buttons |= IN_SKILL_SHIELD;
      if (keys.has("Digit5")) buttons |= IN_PILL_HEAL;
      if (keys.has("Digit6")) buttons |= IN_PILL_BREAK;
      if (keys.has("Digit7")) buttons |= IN_PILL_FURY;
      if (keys.has("Digit8") || keys.has("KeyO")) buttons |= IN_SKILL_CAULDRON;
      if (keys.has("Digit9") || keys.has("KeyY")) buttons |= IN_SKILL_MAGNET;
      if (keys.has("KeyF")) buttons |= IN_TOGGLE_FLIGHT;
      if (keys.has("KeyV")) buttons |= IN_TOGGLE_WINGS;
      if (keys.has("KeyC")) buttons |= IN_TOGGLE_MEDITATE;
      if (keys.has("KeyB")) buttons |= IN_BREAKTHROUGH;
      if (keys.has("KeyR")) buttons |= IN_RESTART;
      if (keys.has("Enter")) buttons |= IN_START_GAME;

      // Keyboard camera-pan fallback via ArrowLeft / ArrowRight (Q=Parry & E=Execute!)
      if (keys.has("ArrowLeft")) camDyaw += 2.2 * dt;
      if (keys.has("ArrowRight")) camDyaw -= 2.2 * dt;

      // Charged Heavy Sword Cleave progress while holding LMB
      if (mouseAttackHeld && lmbDownAt > 0 && !anyOverlayOrModalOpen()) {
        const heldMs = now - lmbDownAt;
        lmbChargeFrac = heldMs > 140 ? Math.min(1, (heldMs - 140) / 280) : 0;
      } else {
        lmbChargeFrac = 0;
      }
    }

    const aspect = renderer.resize();
    const simT0 = performance.now();
    wasm.fanren_step(worldPtr, dt, buttons, camDyaw, camDpitch, camDzoom);
    camDyaw = 0;
    camDpitch = 0;
    camDzoom = 0;

    // 2. Drain outgoing P2P PvP hits & Co-op enemy damage from Blood WASM -> send reliably over WebRTC!
    if (p2p.isConnected && wasm.fanren_pvp_consume_out) {
      const hasOut = wasm.fanren_pvp_consume_out(worldPtr, pvpOutPtr, 6) >>> 0;
      if (hasOut) {
        const out = new Float32Array(wasm.memory.buffer, pvpOutPtr, 6);
        if (out[0] > 0.01) p2p.sendPvpHit(out[0], out[1], out[2], out[3]);
        if (out[5] > 0.01 && out[4] >= 0) p2p.sendCoopEnemyDmg(Math.round(out[4]), out[5]);
      }
    }

    wasm.fanren_pack_render(
      worldPtr, aspect,
      headerPtr, HEADER_FLOATS,
      instPtr, INST_FLOATS,
      partPtr, PART_FLOATS,
      lightPtr, LIGHT_FLOATS,
    );
    wasm.fanren_pack_hud(worldPtr, hudPtr, HUD_FLOATS);
    const enemyHudCount = wasm.fanren_pack_enemies
      ? (wasm.fanren_pack_enemies(worldPtr, enemyHudPtr, ENEMY_HUD_FLOATS) >>> 0)
      : 0;
    const combatEvCount = wasm.fanren_consume_events
      ? (wasm.fanren_consume_events(worldPtr, eventPtr, EVENT_FLOATS) >>> 0)
      : 0;
    const simMs = performance.now() - simT0;

    const mem = wasm.memory.buffer;
    const header = new Float32Array(mem, headerPtr, HEADER_FLOATS);
    const instances = new Float32Array(mem, instPtr, INST_FLOATS);
    const particles = new Float32Array(mem, partPtr, PART_FLOATS);
    const lights = new Float32Array(mem, lightPtr, LIGHT_FLOATS);
    const hud = new Float32Array(mem, hudPtr, HUD_FLOATS);
    const enemiesHud = new Float32Array(mem, enemyHudPtr, ENEMY_HUD_FLOATS);
    const combatEvents = new Float32Array(mem, eventPtr, EVENT_FLOATS);

    // 3. Broadcast local cultivator state over WebRTC DataChannel (~28 Hz) & sync Co-op dungeon transitions!
    const px = header[58], py = header[59], pz = header[60];
    const vx = (px - prevPx) / dt;
    const vz = (pz - prevPz) / dt;
    prevPx = px;
    prevPz = pz;
    const curZone = Math.round(hud[150] || 0);
    if (p2p.isConnected) {
      if (!suppressZoneBroadcast && !p2p.isPvp && curZone !== lastSyncedZone && curZone <= 3) {
        lastSyncedZone = curZone;
        p2p.sendZoneSync(curZone);
      }
      p2p.sendLocalState({
        zone: curZone,
        alive: hud[1] > 0.01,
        x: px, y: py, z: pz,
        vx, vz,
        yaw: hud[46],
        hp: hud[1], maxHp: hud[2],
        qi: hud[3], maxQi: hud[4],
        realm: Math.round(hud[7]),
        flying: hud[11] > 0.5,
        meditating: hud[12] > 0.5,
        wingsActive: (Math.round(hud[191] || 0) & 1) !== 0,
        shieldTimer: hud[156] || 0,
        arrayActive: hud[42] > 0.5,
        arrayX: hud[157] || px,
        arrayY: hud[158] || py,
        arrayZ: hud[159] || pz,
        attackCd: hud[40] || 0,
        hitFlash: hud[41] || 0,
        walkPhase: header[61] || 0,
        moveSpeed: header[57] || 0,
      }, now);
    }

    audio.playMask(Math.round(hud[29]));
    audio.playMask2(Math.round(hud[218] || 0));
    audio.setCombatHeat(hud[219] || 0);
    audio.setAmbience(curZone === 0, hud[219] || 0, Math.round(hud[0]) === 0);
    // Trigger bloodshot InkWater calligraphic pulse on Zone Teleport, Boss Phase 2 Enrage & Realm Breakthrough!
    const realmNow = Math.round(hud[7] || 0);
    const bossP2Now = (hud[36] > 0.5 && (hud[174] || 0) >= 1.5);
    if (window._prevInkZone !== undefined && curZone !== window._prevInkZone) {
      renderer.resetFxTrails();
      if (curZone === 2) renderer.triggerInkPulse(0.42, 0.06, 0.12, 0.95);
      else if (curZone === 3) renderer.triggerInkPulse(0.42, 0.32, 0.08, 0.95);
      else renderer.triggerInkPulse(0.06, 0.32, 0.30, 0.95);
    }
    if (window._prevInkRealm !== undefined && realmNow > window._prevInkRealm) {
      renderer.triggerInkPulse(0.48, 0.36, 0.08, 0.85);
      // Animate golden level-up pulse on Realm Seal & Name in bottom HUD!
      const realmCluster = document.querySelector(".ink-realm-cluster");
      if (realmCluster) {
        realmCluster.classList.remove("realm-up-pop");
        void realmCluster.offsetWidth;
        realmCluster.classList.add("realm-up-pop");
      }
      // Auto-play skippable Breakthrough Ascension cinematic on major realm leaps (結丹 / 元嬰 / 化神) when not inside Boss Rush
      if (Math.round(hud[210] || 0) === 0 && (realmNow === 5 || realmNow === 7 || realmNow === 9) && !playedBreakthroughCutscenes.has(realmNow)) {
        playedBreakthroughCutscenes.add(realmNow);
        playCutscene("breakthrough");
      }
    }
    if (bossP2Now && !window._prevInkBossP2) {
      renderer.triggerInkPulse(0.48, 0.06, 0.10, 1.0);
      if (!playedSovereignCutscene && !p2p.isConnected) {
        playedSovereignCutscene = true;
        playCutscene("sovereign");
      }
    }
    window._prevInkZone = curZone;
    window._prevInkRealm = realmNow;
    window._prevInkBossP2 = bossP2Now;

    const heroYawNow = hud[46] || 0;
    let dYawHero = heroYawNow - prevHeroYaw;
    while (dYawHero > Math.PI) dYawHero -= Math.PI * 2;
    while (dYawHero < -Math.PI) dYawHero += Math.PI * 2;
    prevHeroYaw = heroYawNow;
    smoothYawVel += ((dYawHero / dt) - smoothYawVel) * Math.min(1, dt * 10);

    const wingsStateRaw = Math.round(hud[191] || 0);
    const renderT0 = performance.now();
    renderer.render(header, instances, particles, lights, {
      flying: hud[11] > 0.5,
      meditating: hud[12] > 0.5,
      casting: hud[40],
      hitFlash: hud[41],
      arrayActive: hud[42] > 0.5,
      dashing: hud[43] > 0.02,
      grounded: hud[44] > 0.5,
      vy: hud[45] || 0,
      yawVel: smoothYawVel,
      wingsActive: (wingsStateRaw & 1) !== 0,
      wingsTier: (wingsStateRaw >> 1) & 7,
      castSkill: Math.round(hud[160] || 0),
      castProgress: hud[161] || 0,
      attackSeq: Math.round(hud[162] || 0),
      comboStep: Math.round(hud[193] || 0),
      heavyCharge: Math.max(hud[217] || 0, lmbChargeFrac),
      impactFlash: hud[200] || 0,
      execTimer: hud[203] || 0,
      bossIntroTimer: hud[204] || 0,
      auraStyle: Math.round(hud[185] || 0),
      school: Math.round(hud[199] || 0),
      dayPhase: hud[187] || 0.56,
      rain: hud[189] || 0.0,
      zone: curZone,
    }, p2p.isConnected ? p2p.getRemoteVrmState() : null);
    renderCombatOverlay(header, hud, enemiesHud, enemyHudCount, combatEvents, combatEvCount, dt);
    const renderMs = performance.now() - renderT0;
    updateHud(hud);
    recordPerfFrame(now, rawDtMs, simMs, renderMs);

    // Periodic localStorage auto-save during active single-player / co-op cultivation (never overwrite during PvP duel)
    const stNow = Math.round(hud[0]);
    const isPvpZone = curZone === 4 || (hud[139] > 0.5 && p2p.isConnected);
    if ((stNow === 1 || stNow === 2) && !isPvpZone && now - lastAutoSaveAt > 4000) {
      saveProgressNow(false);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<div style="color:#ff9090;padding:32px;font-family:monospace">Failed to launch 《凡人修仙傳》 Blood 3D Engine:<br>${err.message}</div>`;
});
