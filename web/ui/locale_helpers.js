// Localized Runtime Lookup Tables & Notice Formatter

import { t } from "../i18n.js";

export const SCHOOL_NAMES = ["青竹劍修流", "神雷天師流", "乾藍冰魂流"];
export const SCHOOL_SHORT = ["劍修", "雷師", "冰魂"];
export const QUALITY_NAMES = ["流暢 Medium", "高畫質 High", "極致 Ultra"];
export const STYLE_RANKS = [
  { kanji: "凡", title: "凡塵初試", bonus: "連招積勢" },
  { kanji: "靈", title: "靈動如風", bonus: "暴擊 +4%" },
  { kanji: "仙", title: "劍仙破空", bonus: "暴擊 +8%" },
  { kanji: "尊", title: "劍尊鎮世", bonus: "暴擊 +12%" },
  { kanji: "道", title: "大道無雙", bonus: "暴擊 +16%" },
];
export const BOSS_INTRO_META = {
  1: { seal: "血禁", sub: "西方血色古戰場 · 妖氣貫日", zh: "血禁魔尊 · 墨蛟王", en: "INK-BLOOD DRAGON SOVEREIGN" },
  2: { seal: "虛天", sub: "虛天冰殿深處 · 寒潮封天", zh: "虛天冰尊 · 玄骨寒驪", en: "XUAN GU FROST SOVEREIGN" },
  3: { seal: "墜魔", sub: "墜魔古淵裂縫 · 魔焰焚空", zh: "墜魔古魔 · 血焰魔君", en: "ANCIENT DEVIL SOVEREIGN" },
  4: { seal: "九霄", sub: "九霄劍塚之巔 · 太古龍吟", zh: "九霄劍龍 · 太古雷蛟", en: "PRIMORDIAL THUNDER DRAGON" },
  5: { seal: "六道", sub: "六道極聖親傳 · 紫雷魔威", zh: "六道少主 · 溫天仁", en: "WEN TIANREN · SIX-PATHS SCION" },
  6: { seal: "極陰", sub: "亂星海魔道巨擘 · 陰火蝕骨", zh: "魔道巨擘 · 極陰老祖", en: "JIYIN PATRIARCH · GHOST-FLAME LORD" },
};
export const PILL_NAMES = ["回春丹", "築基丹", "狂暴丹"];
export const FORGE_NAMES = [
  "青竹蜂雲劍", "掌天瓶", "梵聖金光護體", "風雷翅",
  "虛天鼎", "元磁神光珠", "噬金蟲群", "金闕玉書護符",
];
export const FORGE_GRADES = ["凡品", "法寶", "靈寶", "古寶", "通天靈寶", "玄天至寶"];
export const RUNE_NAMES = ["未銘刻", "破軍銘文", "疾風銘文", "吸血魔紋", "辟邪雷紋"];
export const MAT_NAMES = ["玄鐵精金", "金雷竹心", "太古妖丹"];
export const RELIC_NAMES = { 1: "乾藍冰焰", 2: "虛天鼎", 3: "辟邪神雷珠" };
export const AURA_NAMES = ["青竹蜂雲", "大庚金鋒", "乾藍冰焰", "梵聖血焰", "紫靈星輝"];
export const NANGONG_STAGES = [
  { quote: "", req: "", reward: "", btn: "" },
  { quote: "", req: "", reward: "", btn: "" },
  { quote: "", req: "", reward: "", btn: "" },
  { quote: "", req: "", reward: "", btn: "" },
];
export const ENEMY_SHORT_NAMES = {
  1: "金背妖螳", 2: "血影魔修", 3: "陰冥鬼魅",
  4: "墨蛟王", 5: "玄骨寒驪", 6: "血焰魔君", 7: "太古雷蛟",
  8: "溫天仁", 9: "極陰老祖",
};
export const REALMS = [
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
export const QUESTS = [
  { zh: "", en: "" }, { zh: "", en: "" }, { zh: "", en: "" }, { zh: "", en: "" }, { zh: "", en: "" },
];
export const ZONES = [
  { id: 0, zh: "黃楓谷", en: "Yellow Maple Valley" },
  { id: 1, zh: "虛天冰殿", en: "Xu Tian Frost Palace" },
  { id: 2, zh: "墜魔古淵", en: "Fallen Demon Abyss" },
  { id: 3, zh: "九霄劍塚", en: "Nine-Heavens Sword Tomb" },
  { id: 4, zh: "天南論劍台", en: "Tiannan Duel Arena" },
  { id: 5, zh: "亂星海 · 天星城", en: "Scattered Star Seas" },
];
export const BGM_TRACKS = ["雲谷清晨", "寒殿流光", "深淵暗湧", "破陣", "萬劍長眠", "論劍", "星海夜潮"];
export const BOSS_INFO = {
  1: { zh: "血禁魔尊 · 墨蛟王", en: "Ink-Blood Dragon Sovereign" },
  2: { zh: "虛天冰尊 · 玄骨寒驪", en: "Xuan Gu Frost Sovereign" },
  3: { zh: "墜魔古魔 · 血焰魔君", en: "Ancient Devil Sovereign" },
  4: { zh: "九霄劍龍 · 太古雷蛟", en: "Primordial Thunder Dragon" },
  5: { zh: "六道少主 · 溫天仁", en: "Wen Tianren · Six-Paths Scion" },
  6: { zh: "魔道巨擘 · 極陰老祖", en: "Jiyin Patriarch · Ghost-Flame Lord" },
};

export function getFilmStockName(idx) {
  return t(`film.${Math.max(0, Math.min(2, idx | 0))}`);
}

export function formatTimerClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

export function refreshLocaleTables() {
  for (let i = 0; i < 3; i++) {
    SCHOOL_NAMES[i] = t(`school.${i}`);
    SCHOOL_SHORT[i] = t(`school.short.${i}`);
    QUALITY_NAMES[i] = t(`quality.${i}`);
    PILL_NAMES[i] = t(`pill.${i}`);
    MAT_NAMES[i] = t(`mat.${i}`);
  }
  for (let i = 0; i < 6; i++) {
    ZONES[i].zh = t(`zone.${i}`);
    ZONES[i].en = t(`zone.en.${i}`);
  }
  for (let i = 0; i < 5; i++) {
    STYLE_RANKS[i].kanji = t(`styleRank.${i}.kanji`);
    STYLE_RANKS[i].title = t(`styleRank.${i}.title`);
    STYLE_RANKS[i].bonus = t(`styleRank.${i}.bonus`);
    QUESTS[i].zh = t(`quest.${i}`);
    QUESTS[i].en = t(`quest.${i}`);
  }
  for (let i = 1; i <= 6; i++) {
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
  for (let i = 0; i < 5; i++) AURA_NAMES[i] = t(`aura.${i}`);
  for (let i = 0; i < 4; i++) {
    NANGONG_STAGES[i].quote = t(`nangong.${i}.quote`);
    NANGONG_STAGES[i].req = t(`nangong.${i}.req`);
    NANGONG_STAGES[i].reward = t(`nangong.${i}.reward`);
    NANGONG_STAGES[i].btn = t(`nangong.${i}.btn`);
  }
  for (let i = 1; i <= 9; i++) ENEMY_SHORT_NAMES[i] = t(`enemy.${i}`);
  for (let i = 0; i < 10; i++) {
    REALMS[i].seal = t(`realm.${i}.seal`);
    REALMS[i].zh = t(`realm.${i}.name`);
    REALMS[i].en = t(`realm.${i}.en`);
  }
  for (let i = 0; i < 7; i++) BGM_TRACKS[i] = t(`bgm.${i}`);
}

export function formatNotice(code, val) {
  switch (code) {
    case 1: return t("notice.1", { realm: REALMS[Math.min(val, REALMS.length - 1)].zh });
    case 2: return t("notice.2");
    case 3: return t("notice.3", { val });
    case 4: return t("notice.4", { val });
    case 5: return t("notice.5");
    case 6: return t("notice.6");
    case 7: return t("notice.7");
    case 8: return t("notice.8");
    case 10: return t("notice.9");
    case 11: return t("notice.10");
    case 12: return t("notice.11", { zone: ZONES[Math.min(val, ZONES.length - 1)].zh });
    case 13: return val >= 3 ? t("notice.12.boss") : t("notice.12.wave", { val });
    case 14: return t("notice.13", { zone: ZONES[Math.min(val, ZONES.length - 1)].zh });
    case 15: return t("notice.14");
    case 16: return t("notice.15");
    case 17: return t("notice.16", { val });
    case 18: return t("notice.17");
    case 19: return t("notice.18", { val });
    case 20: return t("notice.19", { boss: (BOSS_INFO[val] || BOSS_INFO[1]).zh });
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
      const rank = val <= 140 ? "S++" : val <= 180 ? "S+" : val <= 230 ? "S" : val <= 300 ? "A" : "B";
      return t("notice.35", { val, rank });
    }
    case 37: return t("notice.36", { cycle: val + 1 });
    case 38: return t("notice.37", { rune: RUNE_NAMES[val] || t("rune.fallback") });
    case 39: return t("notice.38", { mat: MAT_NAMES[val] || t("mat.fallback") });
    case 40: return t("notice.39", { val });
    case 41: return t("notice.40", { val });
    case 42: return t("notice.42", { val });
    case 43: return t("notice.43");
    case 44: return t("notice.44", { val });
    case 45: return t("notice.45", { val });
    case 46: return t("notice.46", { zone: (ZONES[Math.min(val, ZONES.length - 1)] || ZONES[0]).zh });
    case 47: return t("notice.47", { boss: (BOSS_INFO[val] || BOSS_INFO[5]).zh });
    default: return "";
  }
}
