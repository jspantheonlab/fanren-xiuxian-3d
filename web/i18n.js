// 100% Offline Multi-Locale i18n Engine for 《凡人修仙傳 · 黃楓血禁》
// Supports: zh-TW (繁體中文), zh-CN (简体中文), en (English), ja (日本語)

export const LOCALE_STORAGE_KEY = "fanren_locale_v1";

export const SUPPORTED_LOCALES = [
  { code: "zh-TW", htmlLang: "zh-Hant", native: "繁體中文", short: "繁" },
  { code: "zh-CN", htmlLang: "zh-Hans", native: "简体中文", short: "简" },
  { code: "en", htmlLang: "en", native: "English", short: "EN" },
  { code: "ja", htmlLang: "ja", native: "日本語", short: "日" },
];

// Canonical Traditional Chinese (zh-TW) dynamic dictionary
export const BASE_STRINGS = {
  "doc.title": "凡人修仙傳 · 黃楓血禁 — 3D Donghua Xianxia in Blood",

  // Performance & FPS Metrics HUD
  "perf.title": "效能監控",
  "perf.fps": "FPS",
  "perf.low1": "1% 低幀",
  "perf.frame": "幀耗時",
  "perf.sim": "WASM 模擬",
  "perf.render": "WebGL 繪製",
  "perf.draws": "Draw Calls",
  "perf.tris": "三角形",
  "perf.inst": "實例數",
  "perf.parts": "粒子 / 光源",
  "perf.res": "解析度",
  "perf.preset": "畫質",
  "perf.heap": "JS 記憶體",
  "perf.gpu": "GPU",
  "perf.hint": "點擊切換展開/隱藏 · [F3]",
  "perf.sysOn": "效能指標：精簡 [F3]",
  "perf.sysFull": "效能指標：詳情 [F3]",
  "perf.sysOff": "效能指標：隱藏 [F3]",

  // Schools / Quality / Film
  "school.0": "青竹劍修流",
  "school.1": "神雷天師流",
  "school.2": "乾藍冰魂流",
  "school.short.0": "劍修",
  "school.short.1": "雷師",
  "school.short.2": "冰魂",
  "quality.0": "流暢 Medium",
  "quality.1": "高畫質 High",
  "quality.2": "極致 Ultra",
  "quality.btn": "畫質：{name}",
  "film.0": "AgX 國漫電影",
  "film.1": "水墨丹青",
  "film.2": "經典 ACES",

  // Style Ranks
  "styleRank.0.kanji": "凡",
  "styleRank.0.title": "凡塵初試",
  "styleRank.0.bonus": "連招積勢",
  "styleRank.1.kanji": "靈",
  "styleRank.1.title": "靈動如風",
  "styleRank.1.bonus": "暴擊 +4%",
  "styleRank.2.kanji": "仙",
  "styleRank.2.title": "劍仙破空",
  "styleRank.2.bonus": "暴擊 +8%",
  "styleRank.3.kanji": "尊",
  "styleRank.3.title": "劍尊鎮世",
  "styleRank.3.bonus": "暴擊 +12%",
  "styleRank.4.kanji": "道",
  "styleRank.4.title": "大道無雙",
  "styleRank.4.bonus": "暴擊 +16%",

  // Boss Intro & Bar
  "boss.1.seal": "血禁",
  "boss.1.sub": "西方血色古戰場 · 妖氣貫日",
  "boss.1.name": "血禁魔尊 · 墨蛟王",
  "boss.1.en": "INK-BLOOD DRAGON SOVEREIGN",
  "boss.2.seal": "虛天",
  "boss.2.sub": "虛天冰殿深處 · 寒潮封天",
  "boss.2.name": "虛天冰尊 · 玄骨寒驪",
  "boss.2.en": "XUAN GU FROST SOVEREIGN",
  "boss.3.seal": "墜魔",
  "boss.3.sub": "墜魔古淵裂縫 · 魔焰焚空",
  "boss.3.name": "墜魔古魔 · 血焰魔君",
  "boss.3.en": "ANCIENT DEVIL SOVEREIGN",
  "boss.4.seal": "九霄",
  "boss.4.sub": "九霄劍塚之巔 · 太古龍吟",
  "boss.4.name": "九霄劍龍 · 太古雷蛟",
  "boss.4.en": "PRIMORDIAL THUNDER DRAGON",
  "boss.5.seal": "六道",
  "boss.5.sub": "六道極聖親傳 · 紫雷魔威",
  "boss.5.name": "六道少主 · 溫天仁",
  "boss.5.en": "WEN TIANREN · SIX-PATHS SCION",
  "boss.6.seal": "極陰",
  "boss.6.sub": "亂星海魔道巨擘 · 陰火蝕骨",
  "boss.6.name": "魔道巨擘 · 極陰老祖",
  "boss.6.en": "JIYIN PATRIARCH · GHOST-FLAME LORD",

  // Pills / Forge / Runes / Materials / Relics / Auras
  "pill.0": "回春丹",
  "pill.1": "築基丹",
  "pill.2": "狂暴丹",
  "pill.fallback": "靈丹",
  "forge.0": "青竹蜂雲劍",
  "forge.1": "掌天瓶",
  "forge.2": "梵聖金光護體",
  "forge.3": "風雷翅",
  "forge.4": "虛天鼎",
  "forge.5": "元磁神光珠",
  "forge.6": "噬金蟲群",
  "forge.7": "金闕玉書護符",
  "forge.fallback": "法寶",
  "forge.grade.0": "凡品",
  "forge.grade.1": "法寶",
  "forge.grade.2": "靈寶",
  "forge.grade.3": "古寶",
  "forge.grade.4": "通天靈寶",
  "forge.grade.5": "玄天至寶",
  "forge.max": "✦ 玄天至寶 MAX",
  "forge.matIronShort": "玄鐵",
  "forge.matJadeShort": "竹心",
  "forge.costCore": "{stones}石 · {matCount}{matLabel} · {cores}妖丹",
  "forge.costBasic": "{stones}石 · {matCount}{matLabel}",
  "rune.0": "未銘刻",
  "rune.1": "破軍銘文",
  "rune.2": "疾風銘文",
  "rune.3": "吸血魔紋",
  "rune.4": "辟邪雷紋",
  "rune.fallback": "器靈銘文",
  "rune.equipped": "✦ 已銘刻",
  "rune.free": "免費切換",
  "rune.cost": "20石+1鐵1竹",
  "mat.0": "玄鐵精金",
  "mat.1": "金雷竹心",
  "mat.2": "太古妖丹",
  "mat.fallback": "靈材",
  "relic.1": "乾藍冰焰",
  "relic.2": "虛天鼎",
  "relic.3": "辟邪神雷珠",
  "relic.fallback": "上古法寶",
  "relic.unlocked": "✓ 已解鎖",
  "relic.locked": "未解鎖",
  "aura.0": "青竹蜂雲",
  "aura.1": "大庚金鋒",
  "aura.2": "乾藍冰焰",
  "aura.3": "梵聖血焰",
  "aura.4": "紫靈星輝",
  "aura.fallback": "劍意",
  "aura.hint.0": "預設解鎖",
  "aura.hint.1": "築基期解鎖",
  "aura.hint.2": "虛天冰殿解鎖",
  "aura.hint.3": "斬殺魔尊解鎖",
  "aura.hint.4": "六尊連戰或80%探索解鎖",
  "aura.equipped": "✦ 已裝備",
  "aura.clickEquip": "點擊幻化",

  // Nangong modal fallback stages
  "nangong.0.quote": "「韓師弟，血色禁地煞氣愈發濃烈。我於太極靈台候你多時，這份掩月宗丹藥與靈石你且收下，切莫逞強。」",
  "nangong.0.req": "仙緣條件：初次結識即可領取",
  "nangong.0.reward": "贈禮：靈石 +25 · 藥材 +2 · 回春丹 ×1",
  "nangong.0.btn": "✦ 接受掩月宗贈禮",
  "nangong.1.quote": "「韓立，你劍意日漸凝練。這枚上古天狼殘魂『銀月』與你有緣，待你斬妖或採藥略有小成，我便為你喚醒她隨行護道！」",
  "nangong.1.req": "仙緣條件：斬妖 ≥ 2 或 採藥 ≥ 2 或 達煉氣五層",
  "nangong.1.reward": "贈禮：喚醒靈獸【銀月】隨行助戰 · 靈石 +35 · 築基丹 ×1",
  "nangong.1.btn": "🌙 喚醒靈獸【銀月】",
  "nangong.2.quote": "「不愧是能從血禁殺出的奇才！既已破境築基或力斬強敵，這份掩月秘寶且助你踏破虛天、飛升靈界，他日再會！」",
  "nangong.2.req": "仙緣條件：達築基期 或 斬殺魔尊 ≥ 1 或 破境任一秘境",
  "nangong.2.reward": "贈禮：靈石 +80 · 狂暴丹 ×2 · 築基丹 ×1",
  "nangong.2.btn": "✨ 領取靈界之約厚禮",
  "nangong.3.quote": "「大道漫漫，願你的青竹蜂雲劍與銀月始終照亮前路。太極靈台永遠為你敞開，隨時可歸來靜心吐納。」",
  "nangong.3.req": "✦ 掩月宗全數仙緣已完成",
  "nangong.3.reward": "太極靈台打坐常駐 2.5× 加速 · 靈獸銀月常伴左右",
  "nangong.3.btn": "✦ 仙緣已圓滿",

  // Enemies
  "enemy.1": "金背妖螳",
  "enemy.2": "血影魔修",
  "enemy.3": "陰冥鬼魅",
  "enemy.4": "墨蛟王",
  "enemy.5": "玄骨寒驪",
  "enemy.6": "血焰魔君",
  "enemy.7": "太古雷蛟",
  "enemy.8": "溫天仁",
  "enemy.9": "極陰老祖",
  "enemy.fallback": "妖魔",

  // Realms
  "realm.0.seal": "煉氣",
  "realm.0.name": "煉氣一層",
  "realm.0.en": "Qi Condensation I",
  "realm.1.seal": "煉氣",
  "realm.1.name": "煉氣五層",
  "realm.1.en": "Qi Condensation V",
  "realm.2.seal": "煉氣",
  "realm.2.name": "煉氣大圓滿",
  "realm.2.en": "Qi Condensation Peak",
  "realm.3.seal": "築基",
  "realm.3.name": "築基初期",
  "realm.3.en": "Foundation Establishment I",
  "realm.4.seal": "築基",
  "realm.4.name": "築基後期",
  "realm.4.en": "Foundation Establishment II",
  "realm.5.seal": "結丹",
  "realm.5.name": "結丹初期",
  "realm.5.en": "Core Formation Early",
  "realm.6.seal": "結丹",
  "realm.6.name": "結丹後期",
  "realm.6.en": "Core Formation Late",
  "realm.7.seal": "元嬰",
  "realm.7.name": "元嬰初期",
  "realm.7.en": "Nascent Soul",
  "realm.8.seal": "元嬰",
  "realm.8.name": "元嬰大圓滿",
  "realm.8.en": "Nascent Soul Peak",
  "realm.9.seal": "化神",
  "realm.9.name": "化神飛升",
  "realm.9.en": "Immortal Ascension",

  // Legacy quests
  "quest.0": "採集千年靈草並御劍斬妖，積蓄修為踏入仙途",
  "quest.1": "前往中央太極靈台打坐 [C] 或繼續獵妖，突破「築基期」天劫 [B]",
  "quest.2": "風雷翼飛 [F] 探索懸空仙山，並赴西方血色禁地斬殺「墨蛟王」",
  "quest.3": "以掌天瓶 [3] 催熟靈草突破「元嬰期」，迎接九霄化神飛升大劫",
  "quest.4": "化神大圓滿！已成靈界劍尊，可自由御劍遨遊並再戰墨蛟王",

  // Zones & BGM
  "zone.0": "黃楓谷",
  "zone.1": "虛天冰殿",
  "zone.2": "墜魔古淵",
  "zone.3": "九霄劍塚",
  "zone.4": "天南論劍台",
  "zone.5": "亂星海 · 天星城",
  "zone.en.0": "Yellow Maple Valley",
  "zone.en.1": "Xu Tian Frost Palace",
  "zone.en.2": "Fallen Demon Abyss",
  "zone.en.3": "Nine-Heavens Sword Tomb",
  "zone.en.4": "Tiannan Duel Arena",
  "zone.en.5": "Scattered Star Seas",
  "zone.full.0": "黃楓谷 · 血色禁地",
  "zone.full.1": "秘境 · 虛天冰殿",
  "zone.full.2": "秘境 · 墜魔古淵",
  "zone.full.3": "秘境 · 九霄劍塚",
  "zone.full.4": "天南論劍台",
  "zone.full.5": "亂星海 · 天星聖城",
  "zone.tag.1": "煉氣後期",
  "zone.tag.2": "築基~結丹",
  "zone.tag.3": "結丹~元嬰",
  "zone.tag.5": "外海群島",
  "zone.cleared": "✓ 已破境",
  "bgm.0": "雲谷清晨",
  "bgm.1": "寒殿流光",
  "bgm.2": "深淵暗湧",
  "bgm.3": "破陣",
  "bgm.4": "萬劍長眠",
  "bgm.5": "論劍",
  "bgm.6": "星海夜潮",

  // Notices (WASM notice IDs 1..36)
  "notice.1": "✦ 破境成功！踏入【{realm}】✦",
  "notice.2": "⚡ 天威降世！閃避紫色雷環或開啟金光護體 [4] ⚡",
  "notice.3": "🌿 採得千年靈草！修為 +{val}",
  "notice.4": "🏺 掌天瓶靈液催熟 {val} 株千年靈草（雙倍修為）！",
  "notice.5": "🐉 血色禁地劇震！「墨蛟王」蘇醒！",
  "notice.6": "⚔ 斬殺秘境魔尊！獲得太古妖丹！",
  "notice.7": "✨ 九霄天光降臨！化神大圓滿 · 飛升靈界！ ✨",
  "notice.8": "靈力或掌天瓶靈液不足 — 按 [C] 打坐吐納恢復",
  "notice.9": "❂ 大庚劍陣 · 展開！",
  "notice.10": "⚡ 辟邪神雷 · 誅邪！",
  "notice.11": "⛩ 踏入秘境【{zone}】！斬盡三波妖魔！",
  "notice.12.boss": "✦ 境界晉升！秘境最終首領降臨，迎戰太古魔尊！",
  "notice.12.wave": "✦ 境界晉升！秘境試煉 · 第 {val} / 3 波妖潮現身！",
  "notice.13": "✨ 【{zone}】破境成功・境界晉升！天靈果現世！ ✨",
  "notice.14": "✦ 空間傳送完成 · 歸返黃楓谷 ✦",
  "notice.15": "⚔ 天南論劍 · 開戰！青竹蜂雲劍一決勝負！",
  "notice.16": "🏆 論劍獲勝！道友承讓了！（總勝場 {val}）",
  "notice.17": "⚔ 惜敗一招！調息靈力再戰一局！",
  "notice.18": "✦ 神行反擊！精準閃避觸發三劍反擊・回靈（第 {val} 次）✦",
  "notice.19": "🔥 【{boss}】踏入二階狂暴！閃避地面紅藍雷警示陣！ 🔥",
  "notice.20": "✨ 秘境破境！獲得永久傳世法寶【{relic}】！ ✨",
  "notice.21": "🔥 煉丹成丹！【{pill}】×{qty}",
  "notice.22": "⚒ 煉器祭煉成功！【{forge}】進階 {grade} Lv {lv}！",
  "notice.23": "✦ 服用【{pill}】，靈力澎湃！ ✦",
  "notice.24": "🗝 開啟古修洞府寶箱！獲得靈石 +{val}、藥材與靈丹！",
  "notice.25": "🌙 靈獸【銀月】蘇醒隨行！自動施放月華靈彈助戰！",
  "notice.26.high": "✨ 接受【南宮婉】靈界之約厚禮！修仙之路再添助力！",
  "notice.26.low": "🌸 接受【南宮婉】掩月宗贈禮！靈石、藥材與靈丹入袋！",
  "notice.27": "⚔ 解鎖新飛劍劍意【{aura}】！可於洞府坊市 [P] 幻化！",
  "notice.28": "🏮 黃楓坊市執事：道友請入洞府坊市煉丹鍛寶！",
  "notice.29.on": "⚡ 風雷翅展開！雷鵬骨翼引辟邪金雷，神行化為【雷遁瞬閃】！",
  "notice.29.off": "風雷翅已收入丹田靈竅",
  "notice.30": "⚔ 禦劍化勁！完美彈反震碎敵勢・三劍反擊（第 {val} 次）",
  "notice.31": "✦ 架勢崩碎！立即按 [E] 發動【七十二劍誅魔處決】！",
  "notice.32": "🔥 七十二劍誅魔處決！斬斷魔尊真元！（累計 {val} 次）",
  "notice.33": "☯ 已轉修功法流派：【{school}】！",
  "notice.34.up": "✦ 境界晉升！萬妖極境第 {val} / 6 尊魔尊降臨！",
  "notice.34.start": "🔥 萬妖極境 · Boss Rush 第 {val} / 6 尊魔尊降臨！",
  "notice.35": "🏆 萬妖極境制霸！耗時 {val}s · 評級【{rank}】· 賞賜 260+ 靈石！",
  "notice.36": "⚡ 踏入第 {cycle} 周目「九霄化神劫」NG+！萬妖皆強，靈石修為大增！",
  "notice.37": "✦ 器靈淬火成功！已銘刻【{rune}】於諸天法寶！",
  "notice.38": "🔥 熔爐靈材提煉成功！獲得【{mat}】！",
  "notice.39": "【虛天鼎】巨鼎鎮壓！範圍破勢 65%（Lv {val}）！",
  "notice.40": "【元磁神光】展開！反制飛彈並壓制群魔（Lv {val}）！",
  "notice.42": "📜 參悟上古石碑拓文！已收錄至【仙途卷宗 [N]】！",
  "notice.43": "✦ 聚靈古壇加持！45 秒內攻擊 +15%、氣血靈力疾速回湧！",
  "notice.44": "❖ 秘境陣眼封印已破（{val} / 3）！魔尊護盾劇烈震盪！",
  "notice.45": "⚡ 貫穿九霄御風靈環（{val} / 7）！風雷翅靈光暴漲！",
  "notice.46": "✦ 傳送碑靈光閃耀 · 已瞬移抵達【{zone}】！",
  "notice.47": "🔥 亂星海強敵【{boss}】攔路現身！準備迎戰！",

  // Title / System / Map
  "title.savePill": "✦ 洞府存檔：{realm} · 靈石 {stones} · 秘境 {cleared}/3",
  "title.continue": "續修仙途 · Continue Cultivation",
  "title.start": "踏入仙途 · Enter Cultivation",
  "sys.fsExit": "退出全螢幕",
  "sys.fsEnter": "沉浸全螢幕",
  "sys.audioMuted": "仙音靜音",
  "sys.audioOn": "仙音開啟",
  "map.northShort": "北",
  "map.rotShort": "旋",
  "map.northTip": "目前：固定上北下南（點擊切換隨視角旋轉）",
  "map.rotTip": "目前：隨視角旋轉（點擊鎖定上北下南）",
  "map.fullNorth": "羅盤：固定北上",
  "map.fullRot": "羅盤：隨視角旋轉",
  "map.coords": "座標 ({x}, {z})",
  "map.compass.n": "北",
  "map.compass.e": "東",
  "map.compass.s": "南",
  "map.compass.w": "西",
  "map.lm.pagoda": "黃楓寶塔",
  "map.lm.altar": "太極聚靈台",
  "map.lm.pond": "翡翠靈池",
  "map.lm.ridge": "血色禁嶺",
  "map.lm.arena": "天南論劍台",
  "map.lm.boss": "北峰魔尊台",
  "map.lm.westLey": "西靈脈殿",
  "map.lm.eastLey": "東靈脈殿",
  "map.lm.exit": "歸返傳送陣",
  "map.lm.seven": "七玄舊谷",
  "map.lm.ruins": "古代傳送遺跡",
  "map.lm.spire": "天星聖城",
  "map.lm.ghost": "東鬼靈礁",
  "map.lm.reef": "西落星礁",
  "map.lm.seagate": "北虛天海門",
  "map.lm.harbor": "魁星港",
  "map.explore": "探索度 {pct}%",
  "map.clickTravel": "點擊立即傳送",
  "map.wpStrip": "快速傳送碑：",
  "map.fltAll": "全部",
  "map.fltWp": "傳送碑",
  "map.fltStory": "仙緣",
  "map.fltLoot": "秘寶",
  "map.fltFoes": "妖魔",

  // 16 Canonical World Regions & Subtitles
  "region.0": "太極靈台",
  "region.1": "竹湖靈池",
  "region.2": "黃楓古閣",
  "region.3": "血色禁嶺",
  "region.4": "七玄舊谷",
  "region.5": "古代傳送遺跡",
  "region.6": "懸空仙山",
  "region.7": "天星聖城",
  "region.8": "東鬼靈礁",
  "region.9": "西落星礁",
  "region.10": "北虛天海門",
  "region.11": "魁星港",
  "region.12": "虛天冰殿",
  "region.13": "墜魔古淵",
  "region.14": "九霄劍塚",
  "region.15": "天南論劍台",
  "region.sub.0": "黃楓靈脈中樞 · 陰陽聚靈古壇",
  "region.sub.1": "千年靈草谷 · 翡翠靈霧深潭",
  "region.sub.2": "丹器閣坊市 · 結丹長老道場",
  "region.sub.3": "西方妖煞絕境 · 太古墨蛟盤踞",
  "region.sub.4": "厲飛雨故碑 · 凡塵仙途初憶",
  "region.sub.5": "上古星海古陣 · 跨界空間節點",
  "region.sub.6": "七峰雲巔 · 御風試煉靈環",
  "region.sub.7": "亂星海核心 · 星宮與妙音閣",
  "region.sub.8": "陰冥霧島 · 元瑤還魂古壇",
  "region.sub.9": "逆星盟據點 · 極陰天都屍火",
  "region.sub.10": "三百年一啟 · 通往虛天冰殿",
  "region.sub.11": "外海古船碼頭 · 曲魂駐守",
  "region.sub.12": "冰火雙翼古殿 · 玄骨寒驪伏筆",
  "region.sub.13": "熔岩裂淵與墜毀古玄舟 · 血焰古魔",
  "region.sub.14": "階梯萬劍峽 · 雲巔太古雷壇",
  "region.sub.15": "凌空八卦石台 · P2P 雙雄論劍",

  // 14 Fast-Travel Waypoint Steles
  "wp.altar": "太極靈台碑",
  "wp.pagoda": "黃楓古閣碑",
  "wp.lake": "靈草竹湖碑",
  "wp.blood": "血色禁嶺碑",
  "wp.seven": "七玄舊谷碑",
  "wp.ruins": "古代遺跡碑",
  "wp.spire": "天星聖城碑",
  "wp.ghost": "東鬼靈礁碑",
  "wp.reef": "西落星礁碑",
  "wp.seagate": "虛天海門碑",
  "wp.harbor": "魁星古港碑",
  "wp.frost": "虛天冰殿門",
  "wp.abyss": "墜魔古淵門",
  "wp.tomb": "九霄劍塚門",

  // Cinema
  "cinema.opening.tag": "BLOODSHOT PATH-TRACED · 開篇仙景",
  "cinema.opening.title": "黃楓血禁 · 仙途初啟",
  "cinema.opening.sub": "虛天鼎鎮壇，掌天瓶凌空，青竹蜂雲劍陣護道",
  "cinema.breakthrough.tag": "BLOODSHOT PATH-TRACED · 破境渡劫",
  "cinema.breakthrough.title": "破境渡劫 · 飛升大道",
  "cinema.breakthrough.sub": "十二青竹劍陣沖霄，掌天瓶引九霄天光淬鍊元神",
  "cinema.sovereign.tag": "BLOODSHOT PATH-TRACED · 秘境魔尊",
  "cinema.sovereign.title": "秘境魔尊 · 劍斬蒼穹",
  "cinema.sovereign.sub": "赤金劍影橫空破煞，古修洞府寶箱與虛天鼎共鳴",

  // Pavilion dynamic statuses
  "pav.elderGreet": "🏮 李化元師尊：韓立，丹爐與鍛器台皆已備妥，儘管煉製！",
  "pav.schoolSwitched": "☯ 已轉修【{school}】並自動存檔！",
  "pav.qualitySwitched": "⚡ 已切換 3D 畫質：【{quality}】",
  "pav.filmSwitched": "🎞 已切換膠片色調：【{film}】",
  "pav.auraEquipped": "⚔ 已幻化飛劍劍意【{aura}】！",
  "pav.auraLocked": "【{aura}】尚未解鎖 — 突破境界或破境秘境即可解鎖",
  "pav.pillCraftOk": "✦ 煉丹成功！已煉得【{pill}】並自動存檔",
  "pav.pillCraftFail": "靈石或藥材不足，無法煉製【{pill}】",
  "pav.pillUseOk": "✦ 已服用【{pill}】！",
  "pav.pillUseFail": "【{pill}】庫存不足或冷卻中",
  "pav.forgeOk": "⚒ 祭煉成功！【{forge}】品階進升並已自動存檔！",
  "pav.forgeFail": "靈石或煉器靈材不足（或【{forge}】已臻玄天至寶 Lv 5）",
  "pav.runeOk": "✦ 器靈淬火完成！已銘刻【{rune}】！",
  "pav.runeFail": "解鎖【{rune}】需 20 靈石 + 1 玄鐵精金 + 1 金雷竹心",
  "pav.matOk": "🔥 熔爐提煉完成！獲得【{mat}】！",
  "pav.matCoreFail": "凝煉太古妖丹需 28 靈石 + 1 玄鐵精金 + 1 金雷竹心",
  "pav.matBasicFail": "提煉【{mat}】需 14 靈石 + 1 靈草",
  "pav.saveOk": "💾 已將當前修為、靈石、丹藥與法寶存檔至本機！",
  "pav.saveFail": "存檔失敗（請檢查瀏覽器儲存權限）",
  "pav.clearOk": "↻ 已清除舊存檔並重開仙途！",
  "pav.held": "持有 {n}",
  "pav.schoolActive": "✦ 修煉中",
  "pav.schoolPick": "點擊轉修",
  "pav.silverOn": "✦ 已覺醒 · 隨行施放月華靈彈",
  "pav.silverOff": "未覺醒（對話南宮婉或達煉氣大圓滿）",

  // HUD dynamic strings
  "hud.xpMax": "大圓滿 MAX",
  "hud.buffFury": "狂暴 {sec}s",
  "hud.buffShrine": "✦ 聚靈古壇 {sec}s",
  "hud.buffQuhunReady": "🛡 曲魂護主 就緒",
  "hud.buffQuhunCd": "🛡 曲魂護主 {sec}s",
  "hud.regionNew": "✦ 探索新區域",
  "hud.sealsActive": "❖ 秘境陣眼封印：{done} / 3 已破",
  "hud.sealsClear": "✦ 三座陣眼全破 · 魔尊護盾崩解！",
  "hud.interactNangong": "🌸 [G] 與【南宮婉】論道 · Talk",
  "hud.interactElder": "🏮 [G] 拜見【李化元師尊】· Master & Pavilion",
  "hud.interactChest": "🗝 [G] 開啟【古修洞府寶箱】· Jade Slip",
  "hud.interactZiling": "💜 [G] 拜會【紫靈仙子】· Miaoyin Pavilion",
  "hud.interactYuanyao": "🕯 [G] 與【元瑤】商議陰冥古陣 · Talk",
  "hud.interactQuhun": "🛡 [G] 檢視本命靈傀【曲魂】· Puppet Guard",
  "hud.interactJiyin": "☠ [G] 與【極陰老怪】對峙 · Confront",
  "hud.interactLifeiyu": "⚔ [G] 祭奠【厲飛雨故碑】· Monument",
  "hud.interactStele": "📜 [G] 參悟【上古石碑】· Read Lore Stele",
  "hud.interactShrine": "✦ [G] 觸發【聚靈古壇】· Spirit Blessing",
  "hud.interactSeal": "❖ [G] 破除【秘境陣眼封印】· Shatter Seal",
  "hud.skyRain": "靈雨",
  "hud.skyDawn": "晨曦",
  "hud.skyNoon": "晴空",
  "hud.skyDusk": "楓霞",
  "hud.skyNight": "霜月",
  "hud.skyMood": "{mood} · 寶箱 {chests}/16",
  "hud.altarLey": "✦ 東西靈脈陣眼 · 氣血靈力恢復 2.2×",
  "hud.altarTaiji": "太極聚靈陣 · 打坐修煉 2.5×",
  "hud.bossPostureExec": "✦ 破勢 [E] 處決!",
  "hud.bossPosturePct": "架勢 {pct}%",
  "hud.brStage": "第 {stage} / 6 尊",
  "hud.brBest": "最佳 {time}",
  "hud.brEndgame": "終局挑戰",
  "hud.ngCycle": "第 {cycle} 周目",
  "hud.zoneWaveDone": "✦ 秘境已破 · 南門歸返",
  "hud.zoneWaveActive": "第 {wave}/3 波 · 餘 {rem} 妖",
  "hud.pvpModeCoop": "共修",
  "hud.pvpRivalPvp": "對手氣血 · 天南論劍台",
  "hud.pvpRivalCoop": "道友氣血 · 協力共修",
  "hud.pvpWin": "🏆 論劍獲勝！",
  "hud.pvpLose": "⚔ 惜敗一招！",
  "hud.pvpWinSub": "【{me}】技冠天南，擊破【{peer}】！",
  "hud.pvpLoseSub": "【{peer}】劍意凌厲，調息靈力再戰一局！",
  "hud.tribSub": "閃避紫色雷環或開啟金光護體 [4] · 剩餘天雷 {left} 道",
  "hud.combo": "{combo} 連劍訣 · COMBO",
  "hud.wingsTipOn": "風雷翅展開中{lv} [V] · 點擊收入靈竅",
  "hud.wingsTipOff": "風雷翅已收起 [V] · 點擊展開雷鵬骨翼",
  "hud.wingsOn": "風雷翅",
  "hud.wingsOff": "收翅",
  "hud.flightWings": "風雷翼飛",
  "hud.flightSword": "風雷翼飛",
  "hud.mDashWings": "風雷閃",
  "hud.mDash": "神行",
  "hud.mJumpUp": "上升",
  "hud.mJump": "跳躍",
  "hud.endSealWin": "飛升靈界 · IMMORTAL ASCENSION",
  "hud.endSealLose": "道消身隕 · FALLEN",
  "hud.endTitleWin": "化神大圓滿",
  "hud.endTitleLose": "魂歸血色禁地",
  "hud.endDescWin": "你已踏碎虛空、渡過九霄化神天劫，成就《凡人修仙傳》不朽劍尊之位！",
  "hud.endDescLose": "血色禁地兇險萬分，韓立重傷撤離。調整法寶與金光護體，再踏仙途！",
  "hud.endStatDao": "飛升道號",
  "hud.endStatScore": "道果積分",
  "hud.endStatSlain": "斬妖除魔",
  "hud.endStatParryExec": "彈反 / 處決",

  // Floating combat VFX & Canvas2D prompts
  "vfx.crit": "暴擊 {v}!",
  "vfx.frost": "❄ 碎冰 {v}",
  "vfx.chain": "⚡ 連雷 {v}",
  "vfx.hp": "+{v} 氣血",
  "vfx.xp": "+{v} 修為",
  "vfx.qi": "+{v} 靈力",
  "vfx.dodgeCounter": "✦ 神行反擊! +{v}靈",
  "vfx.stones": "+{v} 靈石",
  "vfx.phase2": "🔥 二階狂暴!",
  "vfx.silverMoon": "🌙 銀月 {v}",
  "vfx.parry": "⚔ 禦劍化勁! +{v}靈",
  "vfx.stagger": "✦ 架勢崩碎! [E] 處決",
  "vfx.execute": "🔥 誅魔處決 {v}!",
  "vfx.heavy": "⚡ 重劍斬 {v}!",
  "vfx.realmMax": "✦ 化神圓滿 · 靈力暴漲! +45靈石",
  "vfx.realmUp": "✦ 破境晉升 · {realm}!",
  "vfx.beetle": "✦ 噬金蟲 {v}",
  "vfx.cauldron": "✦ 虛天鎮壓 {v}!",
  "vfx.magnetReflect": "✦ 元磁反彈 ×{n}!",
  "vfx.magnetPulse": "✦ 元磁神光 {v}!",
  "vfx.npcNangong": "🌸 南宮婉 · 掩月宗",
  "vfx.npcElder": "🏮 黃楓坊市執事",
  "vfx.npcQuhun": "🛡 曲魂 · 血煉鐵傀",
  "vfx.npcLifeiyu": "⚔ 厲飛雨故碑",
  "vfx.npcZiling": "✨ 紫靈仙子 · 妙音門",
  "vfx.npcYuanyao": "🏮 元瑤 · 鬼靈魁陰",
  "vfx.npcJiyin": "☠ 極陰老祖 · 魔道巨擘",
  "vfx.quhunGuard": "🛡 曲魂護主 -45%!",
  "vfx.ambush": "⚔ 初擊伏殺 -{v}!",
  "vfx.chargeRelease": "放開施放 · 重劍斬",
  "vfx.execGlyph": "誅",
  "vfx.execPrompt": "[E] 處決",
  "vfx.dangerGlyph": "危",
  "vfx.parryPrompt": "[Q] 彈反",
  "vfx.tagStaggered": "✦ 破勢 ",
  "vfx.demoWhisper": "主人，前方似有上古靈力波動！",

  // VRM Swapper
  "vrm.default.han_li": "CC0 VRoid 韓立",
  "vrm.default.blood_cult": "CC0 VRoid 妖修",
  "vrm.default.wraith": "CC0 VRoid 水魅",
  "vrm.loading": "載入中 {name} ...",
  "vrm.loaded": "✦ 已載入自訂動漫角色：{name}",
  "vrm.loadFail": "載入失敗：{err}",
  "vrm.restoring": "還原中 {name} ...",
  "vrm.restored": "✦ 已還原預設：{name}",
  "vrm.restoreFail": "還原失敗：{err}",

  // P2P Networking
  "p2p.defaultMe": "韓立",
  "p2p.defaultPeer": "天南道友",
  "p2p.defaultJoiner": "南宮道友",
  "p2p.defaultCoopJoiner": "玄骨道友",
  "p2p.defaultHost": "房主道友",
  "p2p.idle": "尚未連線",
  "p2p.disconnected": "已中斷連線",
  "p2p.connectedPvp": "已連線 · 論劍對決 ({peer})",
  "p2p.connectedCoop": "已連線 · 協力共修 ({peer})",
  "p2p.dcError": "P2P 資料通道異常，請重試或使用離線直連密鑰",
  "p2p.hostingPrep": "正在建立房間 {code}（收集 NAT 穿透路徑）...",
  "p2p.peerAnswered": "道友【{peer}】已回應，建立直連中...",
  "p2p.connFail": "連線失敗：{err}",
  "p2p.hostingWait": "房間 {code} 已開啟，等待道友加入...",
  "p2p.invalidCode": "請輸入有效的 6 碼房號",
  "p2p.searching": "正在搜尋房間 {code}...",
  "p2p.foundPeer": "已找到【{peer}】，正在穿越 NAT 建立直連...",
  "p2p.sentCreds": "已回傳連線憑證，等待 P2P 通道開啟...",
  "p2p.joinFail": "加入失敗：{err}",
  "p2p.offGenOffer": "正在生成離線直連邀戰密鑰...",
  "p2p.offShareOffer": "請將邀戰密鑰傳給對手，並貼回對手的回應密鑰",
  "p2p.offBadOffer": "無效的邀戰密鑰",
  "p2p.offGenAns": "正在生成離線回應密鑰...",
  "p2p.offShareAns": "請將回應密鑰傳回給房主，等待直連開啟...",
  "p2p.offNeedOffer": "請先生成離線邀戰密鑰",
  "p2p.offBadAns": "無效的回應密鑰",
  "p2p.offConnecting": "正在與【{peer}】建立直連...",
  "p2p.badToken": "密鑰格式無效",
  "p2p.noDecomp": "此瀏覽器不支援壓縮密鑰解碼",
  "p2p.hostFail": "開房失敗：{err}",
  "p2p.copied": "✦ 已複製邀戰連結！傳給好友點擊即直連房號 {code}",
  "p2p.shareManual": "請手動分享此連結：{url}",
  "p2p.genFail": "生成失敗：{err}",
  "p2p.decodeFail": "解碼失敗：{err}",
  "p2p.applyFail": "套用失敗：{err}",
  "p2p.autoJoinFail": "自動加入失敗：{err}",

  // Story UI Chrome & Dynamic Objectives / NPC Conversations
  "story.volKanji.0": "壹",
  "story.volKanji.1": "貳",
  "story.volKanji.2": "參",
  "story.volKanji.3": "肆",
  "story.volKanji.4": "伍",
  "story.volKanji.5": "陸",
  "story.volKanji.6": "柒",
  "story.slipKanji.0": "簡壹",
  "story.slipKanji.1": "簡貳",
  "story.slipKanji.2": "簡參",
  "story.slipKanji.3": "簡肆",
  "story.slipKanji.4": "簡伍",
  "story.slipKanji.5": "簡陸",
  "story.slipKanji.6": "簡柒",
  "story.slipKanji.7": "簡捌",
  "story.volBadge.1": "第一卷",
  "story.volBadge.2": "第二卷",
  "story.volBadge.3": "第三卷",
  "story.volBadge.4": "第四卷",
  "story.volBadge.5": "第五卷",
  "story.volBadge.6": "第六卷",
  "story.volBadge.7": "第七卷",
  "story.volBadgeAscended": "飛升圓滿",
  "story.tagFallback": "仙途",
  "story.btnChoose": "道心抉擇 ▾",
  "story.btnNext": "繼續 [Space] ▸",
  "story.btnEnd": "收卷 [Space] ✦",
  "story.rackNpc": "仙緣應對",
  "story.rackChoice": "道心抉擇 · 擇一而行",
  "story.prevChoice": "（前次抉擇）",
  "story.replayNoReward": "重溫模式（不重複領獎）",
  "story.nangongGiftWhisper": "仙緣已入囊中，願此禮助韓道友早破瓶頸！",
  "story.whisperTitle": "{name} · 神識傳音",
  "story.scBack": "返回畫軸 ✕",
  "story.scFaction": "所屬勢力",
  "story.scFactionFallback": "天南修仙界",
  "story.scTreasure": "本命神通",
  "story.scTreasureFallback": "上古秘法",
  "story.scPrev": "‹ 上一位：{name}",
  "story.scNext": "下一位：{name} ›",
  "story.daoCautious": "謹慎謀定 {n}",
  "story.daoSword": "劍心通明 {n}",
  "story.daoUnset": "道心未定 · 仙途初啟",
  "story.daoLeanCautious": "步步為營 · 趨近【{title}】",
  "story.daoLeanSword": "劍意凌霄 · 趨近【{title}】",
  "story.daoLeanBalanced": "陰陽調和 · 趨近【{title}】",
  "story.volStateDone": "已歷",
  "story.volStateCur": "今卷",
  "story.volStateLock": "未啟",
  "story.volStatusDone": "✓ 已歷練",
  "story.volStatusCur": "✦ 進行中",
  "story.volStatusLock": "未啟封",
  "story.ledgerLocked": "本卷尚未解封，待歷練至此方顯因果。",
  "story.ledgerVol5": "依當前道心傾向，渡劫飛升將成【{title}】道果。",
  "story.ledgerEmpty": "本卷尚未立下道心抉擇，推進劇情以刻寫命途。",
  "story.folioObjTag": "今卷指引",
  "story.folioLockedDesc": "推進前卷主線或踏入對應古秘境後解封此卷真容。",
  "story.folioChoicesLbl": "本卷因果抉擇",
  "story.folioAwakeLbl": "✦ 卷末覺醒",
  "story.replayOpen": "重溫卷首劇院",
  "story.replayClimax": "重溫終章劇院",
  "story.bmAria": "五卷書籤",
  "story.slipLockedTitle": "封存竹簡 · #{n}",
  "story.slipLockedBody": "於黃楓谷或懸空仙山開啟【{loc}】古修洞府寶箱後解封此篇拓文。",
  "story.castUnmet": "未曾謀面",
  "story.castLockedRole": "推進仙途後解封",
  "story.castHint": "點擊已結緣人物畫軸，可展開高精立繪大圖賞析與原著判詞",
  "story.slipFoundWhisper": "拾得古修玉簡{title}！已收錄至【仙途卷宗 [N]】。",
  "story.sqDone.lifeiyu": "「借我『厲飛雨』威名闖天下吧！」——已覺醒【初擊伏殺】：對滿血敵人首擊傷害 +25%！",
  "story.sqDone.quhun": "本命靈傀曲魂血煉完成！已覺醒【煞軀代劫】：每 60 秒自動替韓立擋下一次致命傷！",
  "story.sqDone.ziling": "紫靈贈予妙音貴賓玉牌！已覺醒【妙音商路】：坊市煉丹與法寶鍛造靈石消耗永久 -25%！",
  "story.sqDone.yuanyao": "元瑤贈予陰冥淬火秘術！已覺醒【陰冥鬼火】：全攻擊對敵人與魔尊破勢 +18%！",
  "story.sqDone.jiyinTruce": "極陰老怪冷笑拋來一枚寒玉屍符——已覺醒【極陰屍符】：秘境受擊減傷 15%！",
  "story.bondMax.nangong": "南宮婉與韓立於太極靈台共誓靈界重逢——【掩月紅線】羈絆已臻圓滿 Lv 3！",
  "story.bondMax.ziling": "紫靈於天星城舉盞相送，約定靈界再敘前緣——【妙音傾城】羈絆已臻圓滿 Lv 3！",
  "chron.sqDone": "✓ 已完成",
  "chron.sqActive": "進行中",
  "chron.sqTravel": "✦ 前往指引",
  "chron.bondVisit": "✦ 前往尋訪",
  "chron.stelesHdr": "📜 十二座上古石碑拓文 · Ancient Lore Steles",
  "chron.steleLockedTitle": "未拓古碑 · #{n}",
  "chron.steleLockedBody": "前往【{loc}】尋訪石碑並按 [G] 參悟後收錄此碑銘文。",

  // Dynamic Story Objectives (7-Volume Saga)
  "obj.dungeonDone": "秘境魔尊已伏誅！前往東南歸返陣或開 [M] 輿圖推進劇情",
  "obj.dungeonSeals": "先破三座陣眼封印 ({broken}/3) 削弱魔尊護盾 · 第 {wave}/3 波",
  "obj.dungeonBoss": "直面秘境首領【{boss}】，奪取上古傳世法寶！",
  "obj.dungeonWave": "蕩平秘境第 {wave}/3 波妖潮，直逼北方魔尊高台",
  "obj.ascended": "化神飛升大圓滿！可自由御劍遨遊兩界、集齊 16 枚古修玉簡或重溫七卷史詩",
  "obj.v1.nangong": "赴靈台 [G] 訪南宮婉，採藥斬妖",
  "obj.v1.break": "修為圓滿！按 [B] 破境衝擊築基",
  "obj.v1.boss": "赴西方血禁斬【墨蛟王】或破境築基",
  "obj.v1.return": "歸返靈台與南宮婉共議天南變局",
  "obj.v2.gate": "赴北方【古代傳送遺跡】或開 [M] 遠渡亂星海",
  "obj.v2.arrived": "已抵亂星海！踏入天星聖城開啟新篇",
  "obj.v3.toStarry": "開 [M] 傳送或經北方古陣赴【亂星海】",
  "obj.v3.ziling": "赴天星聖城中心 [G] 拜會【紫靈仙子】",
  "obj.v3.wen": "擊退六道少主【溫天仁】解救妙音門",
  "obj.v3.gate": "北赴【虛天海門】踏入虛天冰殿",
  "obj.v4.enter": "入【虛天冰殿】破三座陣眼、奪乾藍冰焰",
  "obj.v4.next": "銀月已蘇醒，啟程探訪墜魔古淵",
  "obj.v5.enter": "入西南【墜魔古淵】破魔印、奪虛天鼎",
  "obj.v5.next": "虛天鼎鎮魔，北赴古閣拜見李化元",
  "obj.v6.enter": "入西北【九霄劍塚】奪辟邪神雷珠",
  "obj.v6.next": "三寶齊聚！返靈台立靈界之約",
  "obj.v7.break": "按 [B] 渡九霄天劫，化神飛升！",
  "obj.v7.meditate": "太極靈台打坐 [C] 突破化神飛升",

  // Contextual NPC Conversations (All 7 Interactable NPCs)
  "npc.elder.title": "李化元師尊 · {vol}指點",
  "npc.elder.v1": "韓立，血色禁地兇險異常。採得的千年靈草切莫浪費，來我丹器閣煉成【回春丹】與【築基丹】，再鍛造你的青竹蜂雲劍，方有把握硬撼墨蛟王！",
  "npc.elder.v2": "魔道六宗兵臨越國，黃楓谷已難獨善其身！北方『古代傳送遺跡』藏著通往【亂星海】的古陣——快去探尋出路，為師會為你斷後！",
  "npc.elder.v3": "想不到你已成功橫渡亂星海、結識妙音門紫靈！外海魔道極陰與六道極聖心狠手辣，務必多備丹藥與法寶，步步為營。",
  "npc.elder.v4": "虛天冰殿三百年一啟，玄骨寒驪盤踞殿內！切記先破三座『陣眼封印』削弱冰煞護盾，再奪乾藍冰焰！",
  "npc.elder.v5": "連玄骨都被你斬於劍下，還喚醒了上古器靈銀月！西南「墜魔古淵」魔氣沖天，若能取回虛天鼎，你的煉丹之術便能成倍暴漲！",
  "npc.elder.v6": "虛天鼎鎮魔、風雷雙翼大成，連為師都要刮目相看！西北「九霄劍塚」的辟邪神雷珠可抵消半數飛升天劫，務必收入囊中！",
  "npc.elder.v7": "三寶齊聚、兩界揚名！為師一生修仙，最得意之事便是收了你這個謹慎又狠辣的弟子。放手衝擊化神飛升吧，黃楓谷永遠是你的根！",
  "npc.elder.actPavTag": "坊",
  "npc.elder.actPavLbl": "進入丹器坊市",
  "npc.elder.actPavSub": "煉丹・鍛寶・切換劍意與天象",
  "npc.elder.actStarTag": "海",
  "npc.elder.actStarLbl": "借古陣直渡【亂星海】",
  "npc.elder.actStarSub": "跨界傳送至天星聖城五島群島",
  "npc.elder.actCloseTag": "辭",
  "npc.elder.actCloseLbl": "謹記師尊教誨",
  "npc.elder.actCloseSub": "退出對話返回黃楓谷",
  "npc.nangong.bondTag": "誓",
  "npc.nangong.bondLbl": "共立靈界重逢之誓（羈絆圓滿）",
  "npc.nangong.bondSub": "南宮婉羈絆升至 Lv 3 · 靈石 +50 · 築基丹 ×1",
  "npc.ziling.title": "紫靈仙子 · 亂星海妙音閣",
  "npc.ziling.q0": "韓兄遠涉重洋蒞臨天星城，真令妙音門蓬蓽生輝！近來逆星盟與極陰島步步緊逼，若韓兄願與妙音門結盟互助，紫靈願奉上貴賓商路玉牌！",
  "npc.ziling.q1": "妙音商路已為韓兄敞開！只是六道極聖門下少主『溫天仁』此刻正在城外虎視眈眈，不知韓兄可願一戰挫其銳氣？",
  "npc.ziling.q2": "溫天仁敗遁而去，天星城上下皆敬韓兄劍威！無論日後韓兄身在天南抑或飛升靈界，妙音閣永遠為君留一盞清茶。",
  "npc.ziling.sqTag": "盟",
  "npc.ziling.sqLbl": "締結《妙音仙緣》商盟密約",
  "npc.ziling.sqSub": "永久解鎖【妙音商路】：坊市煉丹鍛寶靈石 -25% · 靈石 +55",
  "npc.ziling.wenTag": "戰",
  "npc.ziling.wenLbl": "⚔ 迎戰六道少主【溫天仁】",
  "npc.ziling.wenSub": "召喚亂星海宿敵溫天仁於星城決戰（推進第三卷主線！）",
  "npc.ziling.bondTag": "盞",
  "npc.ziling.bondLbl": "與紫靈傾心共敘星海前程（羈絆圓滿）",
  "npc.ziling.bondSub": "紫靈羈絆升至 Lv 3 · 靈石 +60 · 築基丹 ×1",
  "npc.ziling.pavLbl": "借用妙音閣丹器坊市",
  "npc.ziling.pavSub": "開啟洞府坊市（已結盟享 75 折靈石優惠）",
  "npc.yuanyao.title": "元瑤 · 東鬼靈礁陰冥壇",
  "npc.yuanyao.q0": "韓道友來得正好！這座鬼靈古陣陰寒反噬劇烈，唯有借道友純陽金雷竹劍氣一震，方能穩住陣基。事成後，元瑤願傳你『陰冥淬火』破勢秘訣！",
  "npc.yuanyao.q1": "多虧韓道友相助，陰冥古陣已徹底穩固！日後若有幸同闖虛天或飛升靈界，元瑤定當再報大恩。",
  "npc.yuanyao.sqTag": "火",
  "npc.yuanyao.sqLbl": "以金雷竹劍氣穩固《鬼靈陰冥》古陣",
  "npc.yuanyao.sqSub": "永久解鎖【陰冥鬼火】：全攻擊破勢 +18% · 靈石 +50 · 狂暴丹 ×1",
  "npc.quhun.title": "曲魂 · 本命血煉靈傀",
  "npc.quhun.q0": "（玄鐵靈傀單膝跪地，丹田煞丹隱隱赤紅，正等待主人以《大衍決》神識重鑄血煉護主禁制。）",
  "npc.quhun.q1": "（曲魂靜立護衛左右，煞丹流轉不息。每當致命殺招臨身，必以鐵軀為韓立代受死劫！）",
  "npc.quhun.sqTag": "傀",
  "npc.quhun.sqLbl": "以《大衍決》重鑄《血煉曲魂》替劫禁制",
  "npc.quhun.sqSub": "永久解鎖【煞軀代劫】：每 60s 擋下一次致命傷 · 靈石 +40",
  "npc.lifeiyu.title": "厲飛雨故碑 · 七玄舊谷",
  "npc.lifeiyu.q0": "（碑前斑駁長刀寒光猶存，石上刻著「七玄門厲飛雨」。耳畔彷彿重現當年山村摯友的豪爽叮嚀——『拿我厲飛雨的名字去闖蕩修仙界吧！』）",
  "npc.lifeiyu.q1": "（清風拂過七玄舊碑。借『厲飛雨』之名行走天南與亂星海，那份凡人一往無前的伏殺銳氣已徹底融入劍心。）",
  "npc.lifeiyu.sqTag": "刀",
  "npc.lifeiyu.sqLbl": "祭酒立誓 · 繼承《假名厲飛雨》遺志",
  "npc.lifeiyu.sqSub": "永久解鎖【初擊伏殺】：對滿血敵人首擊 +25% 傷害與 +10% 暴擊",
  "npc.jiyin.title": "極陰老怪 · 西落星礁對峙",
  "npc.jiyin.q0": "桀桀桀……這不是妙音門請來的天南小子嗎？虛天殿開放在即，識相的便乖乖與老夫暫結盟約替我探路，否則休怪『天都屍火』不留全屍！",
  "npc.jiyin.q1": "哼！算你小子有幾分手段，老夫暫且記下這筆帳。虛天冰殿之中，咱們各憑本事！",
  "npc.jiyin.truceTag": "謀",
  "npc.jiyin.truceLbl": "「虛與委蛇 · 暫結盟約換取寒玉屍符」",
  "npc.jiyin.truceSub": "謹慎 +2 · 解鎖【極陰屍符】秘境減傷 15% · 靈石 +45",
  "npc.jiyin.fightTag": "誅",
  "npc.jiyin.fightLbl": "⚔ 「魔頭休狂！以辟邪金雷當場翻臉決戰！」",
  "npc.jiyin.fightSub": "召喚元嬰強敵【極陰老祖】開戰 · 斬殺得劍心 +2、極陰屍符與厚禮！",
  "npc.jiyin.rematchLbl": "⚔ 再次向【極陰老祖】發起決戰！",
  "npc.nangong.title": "南宮婉 · 掩月仙緣 ({stage}/3)",
  "npc.nangong.s0.q": "韓師弟，血色禁地煞氣愈發濃烈。我於太極靈台候你多時，這份掩月宗靈石、藥材與回春丹你且收下，切莫獨自涉險。",
  "npc.nangong.s0.tag": "緣",
  "npc.nangong.s0.btn": "接受掩月宗仙緣贈禮",
  "npc.nangong.s0.sub": "靈石 +25 · 藥材 +2 · 回春丹 ×1",
  "npc.nangong.s0.req": "隨時可領取",
  "npc.nangong.s1.q": "你的青竹劍意愈發凝練，神識亦遠勝同階。待你斬妖或採藥略有小成，我便以掩月秘法助你喚醒古寶中的天狼器靈「銀月」！",
  "npc.nangong.s1.tag": "月",
  "npc.nangong.s1.btn": "喚醒靈獸【銀月】",
  "npc.nangong.s1.sub": "靈石 +35 · 築基丹 ×1 · 銀月隨行",
  "npc.nangong.s1.req": "需斬妖 ≥ 2 或採藥 ≥ 2 或達煉氣五層",
  "npc.nangong.s2.q": "不愧是從血禁與古秘境殺出的奇才！既已築基破境或力斬魔尊，這份掩月秘藏便贈予韓道友，助你早日踏破九霄、飛升靈界！",
  "npc.nangong.s2.tag": "約",
  "npc.nangong.s2.btn": "領取靈界之約厚禮",
  "npc.nangong.s2.sub": "靈石 +80 · 狂暴丹 ×2 · 築基丹 ×1",
  "npc.nangong.s2.req": "需達築基期 或 斬殺魔尊 或 破境任一秘境",
  "npc.nangong.s3.q5": "天劫將至，願你的青竹蜂雲劍與風雷翅照徹九霄。無論人界還是靈界，我都在大道盡頭等你重逢。",
  "npc.nangong.s3.q": "大道漫漫，太極靈台永遠為你敞開。累了便歸來打坐吐納，莫忘了你我血禁之約。",
  "npc.nangong.unmet": "未達成：{req}",
  "npc.nangong.closeTag": "辭",
  "npc.nangong.closeLbl": "告辭道友",
  "npc.nangong.closeSub": "返回太極靈台繼續修行",

  // Resources (shared with Save Slots UI)
  "res.stones": "靈石",

  // AAA Settings Modal & Tabs
  "settings.titleBtn": "⚙ 設定 · Settings",
  "settings.drawerBtn": "系統設定 [O]",
  "settings.heading": "系統設定 · AAA 引擎設定",
  "settings.sub": "畫質渲染管線 · 空間 3D 音效 · 鍵位手把改鍵 · 模組與內容包",
  "settings.resetAll": "全部恢復預設",
  "settings.done": "完成並返回",
  "settings.tab.graphics": "畫質渲染",
  "settings.tab.audio": "3D 音效",
  "settings.tab.controls": "鍵位與手把",
  "settings.tab.access": "無障礙輔助",
  "settings.tab.modules": "模組與內容包",
  "settings.gfx.quality": "畫質檔位",
  "settings.gfx.scale": "渲染解析度縮放",
  "settings.gfx.shadows": "即時日光陰影",
  "settings.gfx.shadowRes": "陰影解析度",
  "settings.gfx.outlines": "動漫水墨描邊",
  "settings.gfx.bloom": "HDR 劍氣輝光 (Bloom)",
  "settings.gfx.film": "膠片色彩風格",
  "settings.gfx.perf": "FPS 效能監控面板",
  "settings.perf.compact": "精簡顯示",
  "settings.perf.detailed": "完整監控",
  "settings.perf.hidden": "隱藏",
  "settings.aud.mute": "全局靜音",
  "settings.aud.spatial": "3D 空間 HRTF 音場",
  "settings.aud.master": "主音量 Master",
  "settings.aud.bgm": "配樂音量 BGM",
  "settings.aud.sfx": "戰鬥音效 SFX",
  "settings.aud.amb": "山谷環境音 Ambience",
  "settings.ctrl.gpWait": "手把狀態：未偵測（插入 Xbox / PlayStation 手把即自動啟用）",
  "settings.ctrl.gpConnected": "手把已連線：{name}",
  "settings.ctrl.gpEnable": "啟用手把",
  "settings.ctrl.mouseSens": "滑鼠視角靈敏度",
  "settings.ctrl.touchSens": "觸控視角靈敏度",
  "settings.ctrl.invertY": "反轉垂直視角 (Invert Y)",
  "settings.ctrl.rebindHint": "點擊任意鍵位後按下新按鍵改鍵",
  "settings.ctrl.resetKeys": "恢復預設鍵位",
  "settings.ctrl.pressKey": "請按新鍵…",
  "settings.acc.uiScale": "介面字體縮放",
  "settings.acc.dmgNum": "顯示 3D 浮動傷害數字",
  "settings.acc.reducedShake": "減輕鏡頭震動",
  "settings.acc.hcTele": "高對比破綻／紅光警示",
  "settings.acc.objBeacon": "顯示 3D 任務目標距離指針",
  "settings.mod.subsystems": "核心子系統",
  "settings.mod.zones": "場景與秘境",
  "settings.mod.bosses": "魔尊首領",
  "settings.mod.artifacts": "法寶條目",
  "settings.mod.recipes": "煉丹煉器",
  "settings.mod.rigs": "VRM 角色",
  "settings.mod.packs": "動態擴展包",
  "settings.mod.packTitle": "動態載入內容包 / Mod Manifest (JSON)",
  "settings.mod.sample": "填入範例 Pack",
  "settings.mod.load": "載入並註冊內容包",
  "settings.mod.loadedOk": "✦ 已註冊內容包：{name}",
  "settings.mod.noPacks": "尚未載入任何自訂內容包（可透過上方 JSON 或 window.FanrenModAPI 動態註冊）",
  "settings.mod.unload": "卸載",

  // Rebindable Keybind Labels
  "keybind.forward": "前進",
  "keybind.back": "後退",
  "keybind.left": "左移",
  "keybind.right": "右移",
  "keybind.jump": "跳躍 / 升空",
  "keybind.descend": "翼飛下降",
  "keybind.dash": "雷遁閃避",
  "keybind.heavy": "大庚重劍斬",
  "keybind.parry": "禦劍彈反",
  "keybind.execute": "七十二劍處決",
  "keybind.lockToggle": "鎖定敵酋",
  "keybind.skillArray": "大庚劍陣",
  "keybind.skillThunder": "辟邪神雷",
  "keybind.skillBottle": "掌天瓶靈液",
  "keybind.skillShield": "金光護體",
  "keybind.skillCauldron": "虛天鼎鎮壓",
  "keybind.skillMagnet": "元磁神光",
  "keybind.flight": "風雷翼飛",
  "keybind.wings": "展開風雷翅",
  "keybind.meditate": "打坐修煉",
  "keybind.breakthrough": "破境渡劫",
  "keybind.interact": "互動 / 對話",
  "keybind.map": "山海輿圖",
  "keybind.pavilion": "洞府坊市",
  "keybind.chronicle": "仙途卷宗",
  "keybind.settings": "系統設定",

  // AAA Multi-Slot Save Manager
  "saves.titleBtn": "💾 存檔管理 · Saves",
  "saves.drawerBtn": "多槽存檔管理",
  "saves.heading": "仙途玉簡 · 多槽存檔管理",
  "saves.sub": "支援 3 個獨立修仙存檔槽 + 自動存檔，以及 JSON 備份匯出／匯入",
  "saves.done": "關閉",
  "saves.slot.auto": "自動存檔 · Auto-Save",
  "saves.slot.named": "修仙玉簡槽 {num}",
  "saves.activeBadge": "使用中",
  "saves.playtime": "修行時長",
  "saves.empty": "空玉簡（尚無修行紀錄）",
  "saves.btn.save": "覆寫保存",
  "saves.btn.load": "讀取",
  "saves.btn.export": "匯出 JSON",
  "saves.btn.import": "匯入 JSON",
  "saves.btn.delete": "刪除",
  "saves.savedOk": "✦ 已保存至 {slot}！",
  "saves.exportedOk": "✦ 已下載 JSON 存檔備份！",
  "saves.importedOk": "✦ 已成功匯入存檔玉簡！",
  "saves.deletedOk": "已清除該存檔槽位。",

  // Boss Encounter & Telegraph Director
  "tele.parry": "破綻金閃 · 按 [{key}] 禦劍彈反！",
  "tele.unblockable": "危 · 不可格擋！按 [{key}] 雷遁閃避！",
  "tele.aoeDefault": "魔尊絕陣",
  "tele.aoe": "{pattern} 蓄勢降臨 · 按 [{key}] 脫離危區！",
  "tele.stagger": "✦ 魔尊破勢崩解 · 按 [{key}] 七十二劍誅魔處決！",
  "bossPat.2": "乾藍寒獄陣",
  "bossPat.3": "魔淵血焰墜",
  "bossPat.4": "九霄天雷劫",
  "bossPat.5": "墨血毒爆",
  "bossPat.6": "紫羅極火陣",
  "bossPat.7": "天都屍火陣",

  // 3D Photo Mode (仙境留影) & Chronicle Mastery Banner
  "photo.drawerBtn": "仙境留影 [F9]",
  "photo.badge": "📷 仙境留影",
  "photo.orbitHint": "拖曳旋轉視角 · 滾輪縮放焦距",
  "photo.filmLbl": "膠片",
  "photo.skyLbl": "天象",
  "photo.hideUi": "隱藏工具 [H]",
  "photo.snap": "📷 截取原圖 PNG",
  "photo.exit": "退出 [F9]",
  "photo.hiddenHint": "按 [H] 顯示工具列 · 按 [F9 / ESC] 退出留影",
  "photo.saved": "✦ 已保存高清 PNG 留影！",
  "chron.masteryTitle": "✦ 仙途萬象探索進度（80% 解鎖「紫靈星輝」劍意）",
  "chron.m.regions": "輿圖 {cur}/{max}",
  "chron.m.slips": "玉簡 {cur}/{max}",
  "chron.m.steles": "古碑 {cur}/{max}",
  "chron.m.quests": "支線 {cur}/{max}",
  "chron.m.bonds": "羈絆 {cur}/{max}",
  "chron.m.rush": "六尊 {cur}/{max}",
};

let currentLocale = "zh-TW";
const loadedPacks = new Map();
const runtimePackOverrides = new Map(); // localeCode -> { key: string }
const listeners = new Set();
let storyApplier = null;
const domBaseline = new Map();
let domCaptured = false;

function normalizeLocale(raw) {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/_/g, "-");
  if (s === "zh-tw" || s === "zh-hk" || s === "zh-mo" || s.startsWith("zh-hant")) return "zh-TW";
  if (s === "zh-cn" || s === "zh-sg" || s.startsWith("zh-hans") || s === "zh") return "zh-CN";
  if (s === "ja" || s.startsWith("ja-")) return "ja";
  if (s === "en" || s.startsWith("en-")) return "en";
  return null;
}

export function detectInitialLocale() {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    const fromQuery = normalizeLocale(q);
    if (fromQuery) return fromQuery;
  } catch {}
  try {
    const saved = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
    if (saved) return saved;
  } catch {}
  try {
    const langs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language];
    for (const l of langs) {
      const m = normalizeLocale(l);
      if (m) return m;
    }
  } catch {}
  return "zh-TW";
}

export function getLocale() {
  return currentLocale;
}

export function getLocaleMeta(code = currentLocale) {
  return SUPPORTED_LOCALES.find((l) => l.code === code) || SUPPORTED_LOCALES[0];
}

export function registerStoryApplier(fn) {
  storyApplier = fn;
  const pack = loadedPacks.get(currentLocale);
  if (storyApplier) storyApplier(pack?.story || null);
}

export function onLocaleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function interpolate(str, vars) {
  if (!vars || typeof str !== "string") return str;
  return str.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""));
}

export function t(key, vars = null) {
  const rt = runtimePackOverrides.get(currentLocale);
  if (rt && rt[key] !== undefined) return interpolate(rt[key], vars);
  const pack = loadedPacks.get(currentLocale);
  let val = pack?.strings?.[key];
  if (val === undefined) val = pack?.dom?.[key];
  if (val === undefined) val = BASE_STRINGS[key];
  if (val === undefined) val = key;
  return interpolate(val, vars);
}

export function applyLocalePack(localeMap, _packId = "custom") {
  if (!localeMap || typeof localeMap !== "object") return;
  for (const [locCode, dict] of Object.entries(localeMap)) {
    const norm = normalizeLocale(locCode) || locCode;
    if (!dict || typeof dict !== "object") continue;
    if (!runtimePackOverrides.has(norm)) runtimePackOverrides.set(norm, {});
    Object.assign(runtimePackOverrides.get(norm), dict);
  }
  applyDomTranslations();
}

function captureDomBaseline() {
  if (domCaptured || typeof document === "undefined") return;
  domCaptured = true;
  const attrs = [
    ["data-i18n", "text"],
    ["data-i18n-html", "html"],
    ["data-i18n-title", "title"],
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-aria", "aria"],
  ];
  for (const [attr, kind] of attrs) {
    document.querySelectorAll(`[${attr}]`).forEach((el) => {
      const key = el.getAttribute(attr);
      if (!key) return;
      const storeKey = `${kind}:${key}`;
      if (!domBaseline.has(storeKey)) {
        if (kind === "text") domBaseline.set(storeKey, el.textContent);
        else if (kind === "html") domBaseline.set(storeKey, el.innerHTML);
        else if (kind === "title") domBaseline.set(storeKey, el.getAttribute("title") || "");
        else if (kind === "placeholder") domBaseline.set(storeKey, el.getAttribute("placeholder") || "");
        else if (kind === "aria") domBaseline.set(storeKey, el.getAttribute("aria-label") || "");
      }
    });
  }
}

export function applyDomTranslations() {
  if (typeof document === "undefined") return;
  captureDomBaseline();
  const pack = loadedPacks.get(currentLocale);
  const domMap = pack?.dom || null;
  const strMap = pack?.strings || null;
  const rtMap = runtimePackOverrides.get(currentLocale) || null;
  const meta = getLocaleMeta(currentLocale);

  document.documentElement.lang = meta.htmlLang;
  document.documentElement.setAttribute("data-locale", currentLocale);
  document.title = t("doc.title");

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = (rtMap && rtMap[key] !== undefined)
      ? rtMap[key]
      : (domMap && domMap[key] !== undefined)
      ? domMap[key]
      : (strMap && strMap[key] !== undefined)
      ? strMap[key]
      : domBaseline.get(`text:${key}`);
    if (val !== undefined) el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    const val = (domMap && domMap[key] !== undefined) ? domMap[key] : domBaseline.get(`html:${key}`);
    if (val !== undefined) el.innerHTML = val;
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    const val = (domMap && domMap[key] !== undefined) ? domMap[key] : domBaseline.get(`title:${key}`);
    if (val !== undefined) el.setAttribute("title", val);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    const val = (domMap && domMap[key] !== undefined) ? domMap[key] : domBaseline.get(`placeholder:${key}`);
    if (val !== undefined) el.setAttribute("placeholder", val);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria");
    const val = (domMap && domMap[key] !== undefined) ? domMap[key] : domBaseline.get(`aria:${key}`);
    if (val !== undefined) el.setAttribute("aria-label", val);
  });

  // Sync active state on all locale buttons
  document.querySelectorAll("[data-set-locale]").forEach((btn) => {
    const active = btn.getAttribute("data-set-locale") === currentLocale;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

async function ensureLocalePack(code) {
  if (code === "zh-TW" || loadedPacks.has(code)) return loadedPacks.get(code) || null;
  let mod = null;
  if (code === "en") mod = await import("./locales/en.js");
  else if (code === "ja") mod = await import("./locales/ja.js");
  else if (code === "zh-CN") mod = await import("./locales/zh-CN.js");
  const pack = mod?.default || mod || null;
  if (pack) loadedPacks.set(code, pack);
  return pack;
}

export async function setLocale(code, { persist = true } = {}) {
  const norm = normalizeLocale(code) || "zh-TW";
  captureDomBaseline();
  const pack = await ensureLocalePack(norm);
  currentLocale = norm;
  if (persist) {
    try { localStorage.setItem(LOCALE_STORAGE_KEY, norm); } catch {}
  }
  if (storyApplier) storyApplier(pack?.story || null);
  applyDomTranslations();
  for (const fn of listeners) {
    try { fn(norm); } catch (e) { console.error("i18n listener error:", e); }
  }
  return norm;
}

export async function initLocale() {
  captureDomBaseline();
  const initial = detectInitialLocale();
  return setLocale(initial, { persist: false });
}

export function bindLocaleButtons() {
  if (typeof document === "undefined") return;
  document.querySelectorAll("[data-set-locale]").forEach((btn) => {
    if (btn.dataset.i18nBound) return;
    btn.dataset.i18nBound = "1";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = btn.getAttribute("data-set-locale");
      if (target) setLocale(target);
    });
  });
}
