// 《凡人修仙傳 · 黃楓血禁》 七卷原著主線劇本、六大奇遇支線、三重仙緣羈絆、
// 十四位水墨鎏金人物立繪、十六枚古修玉簡、十二座上古碑文與五重飛升結局
// 100% 離線內建，零外部 CDN 依賴
import { t, registerStoryApplier } from "./i18n.js";
import { HUD, PERK } from "./engine/abi_layout.js";

export const STORY_STORAGE_KEY = "fanren_story_chronicle_v1";

// Exact 3D Overworld & Starry Sea landmark coordinates matching src/terrain.blood & src/world.blood
export const STORY_COORDS = {
  altar: { x: 0.0, z: 0.0, zone: 0, label: "太極靈台" },
  nangong: { x: 5.4, z: -3.8, zone: 0, label: "南宮婉" },
  lihuayuan: { x: -5.4, z: -22.2, zone: 0, label: "李化元師尊" },
  bloodRidge: { x: -34.0, z: -6.0, zone: 0, label: "血色禁地・墨蛟王" },
  sevenMysteries: { x: 20.0, z: 56.0, zone: 0, label: "七玄舊谷・厲飛雨碑" },
  quhunOverworld: { x: 14.0, z: 51.0, zone: 0, label: "七玄舊谷・曲魂" },
  northernRuins: { x: -28.0, z: -68.0, zone: 0, label: "古代傳送遺跡・星海古陣" },
  portalFrost: { x: 17.5, z: -15.5, zone: 0, label: "虛天冰殿傳送陣" },
  portalAbyss: { x: -20.5, z: 15.5, zone: 0, label: "墜魔古淵傳送陣" },
  portalTomb: { x: -15.5, z: -22.5, zone: 0, label: "九霄劍塚傳送陣" },
  herbGlen: { x: 8.0, z: 34.0, zone: 0, label: "千年靈草谷" },
  exitPortal: { x: 20.0, z: 42.0, zone: 1, label: "秘境歸返陣" },
  // Starry Sea Isles (ZONE_STARRY_SEA = 5)
  starryCenter: { x: 0.0, z: 0.0, zone: 5, label: "天星聖城・紫靈仙子" },
  starryEast: { x: 56.0, z: -10.0, zone: 5, label: "東鬼靈礁・元瑤" },
  starryWest: { x: -56.0, z: 10.0, zone: 5, label: "西落星礁・極陰老怪" },
  starryNorth: { x: 0.0, z: -56.0, zone: 5, label: "北虛天海門" },
  starrySouth: { x: 0.0, z: 54.0, zone: 5, label: "魁星港・曲魂" },
};

// 14 High-resolution offline 3D Donghua half-body WebP portraits (540x720 in web/assets/portraits/)
export const CHARACTERS = {
  hanli: {
    id: "hanli",
    name: "韓立",
    title: "黃楓谷修士・青竹劍主",
    faction: "黃楓谷 · 落雲宗",
    treasure: "掌天瓶 · 青竹蜂雲劍 · 風雷翅",
    seal: "韓",
    accent: "#5ce0b8",
    portraitSrc: "./assets/portraits/hanli.webp",
    facePos: "52% 33%",
    faceZoom: 1.42,
    quote: "「修仙大道本就逆天而行，謹小慎微方能活得長久；一旦出手，便絕不留情。」",
    bio: "出身七玄門凡俗山村，身具四偽靈根卻憑神秘掌天瓶與步步為營的道心，於天南與亂星海逆天改命。",
  },
  nangong: {
    id: "nangong",
    name: "南宮婉",
    title: "掩月宗長老・素女仙子",
    faction: "掩月宗",
    treasure: "朱雀環 · 素女輪迴功",
    seal: "婉",
    accent: "#f2a4c0",
    portraitSrc: "./assets/portraits/nangong.webp",
    facePos: "52% 37%",
    faceZoom: 1.42,
    quote: "「血禁初見不過百日之緣，卻是亂星海風波千重裡，始終未曾熄滅的一縷月色。」",
    bio: "掩月宗絕世奇才，修習《素女輪迴功》。與韓立初遇於血色禁地，歷經聚散仍成韓立此生唯一道侶。",
  },
  lihuayuan: {
    id: "lihuayuan",
    name: "李化元",
    title: "黃楓谷結丹師尊・丹器閣主",
    faction: "黃楓谷 · 結丹長老",
    treasure: "紅拂鐵精 · 丹器古閣",
    seal: "元",
    accent: "#e8c678",
    portraitSrc: "./assets/portraits/lihuayuan.webp",
    facePos: "52% 35%",
    faceZoom: 1.38,
    quote: "「你這小子心思沉得連為師都看不透，但只要還認黃楓谷這個根，為師便護你一程。」",
    bio: "黃楓谷結丹長老，韓立入門授業恩師。魔道大舉犯境之際毅然斷後護徒，通曉煉丹鍛寶與天南古史。",
  },
  yinyue: {
    id: "yinyue",
    name: "銀月",
    title: "天狼妖狐・器靈伴侶",
    faction: "天狼古族 · 古寶器靈",
    treasure: "銀月天狼魂 · 虛天秘聞",
    seal: "月",
    accent: "#9be4ff",
    portraitSrc: "./assets/portraits/yinyue.webp",
    facePos: "53% 38%",
    faceZoom: 1.40,
    quote: "「萬載孤寂藏於古寶，原以為只是借勢脫困，卻終究甘願喚你一聲——韓公子。」",
    bio: "原本棲身古寶中的銀髮妖狐器靈，靈智超凡、博覽上古奇聞；其身世與墜魔谷靈界古魔有著千絲萬縷之謎。",
  },
  ziling: {
    id: "ziling",
    name: "紫靈仙子",
    title: "妙音門主・亂星海第一美人",
    faction: "亂星海 · 妙音門",
    treasure: "天星紫紗 · 妙音靈閣",
    seal: "紫",
    accent: "#c98cff",
    portraitSrc: "./assets/portraits/ziling.webp",
    facePos: "52% 34%",
    faceZoom: 1.38,
    quote: "「亂星海千帆過盡，世人皆慕紫靈容顏，唯獨韓兄看透我心中求道之志。」",
    bio: "原名汪凝，亂星海妙音門掌門，容貌絕世而心智堅毅。於天星城與韓立共抗極陰與六道威逼，結下深厚仙緣。",
  },
  yuanyao: {
    id: "yuanyao",
    name: "元瑤",
    title: "魁星島奇女子・青陽門傳人",
    faction: "亂星海 · 鬼靈密友",
    treasure: "陰冥鬼火 · 還魂古陣",
    seal: "瑤",
    accent: "#6ef0d6",
    portraitSrc: "./assets/portraits/yuanyao.webp",
    facePos: "52% 35%",
    faceZoom: 1.40,
    quote: "「哪怕踏入陰冥絕地、逆轉生死輪迴，元瑤也誓要護師姐殘魂重歸人間！」",
    bio: "亂星海魁星島出身的女修，重情重義、機敏果敢。為尋還魂秘法與韓立聯手潛入鬼霧與虛天殿，最終飛升靈界。",
  },
  lifeiyu: {
    id: "lifeiyu",
    name: "厲飛雨",
    title: "七玄門故友・抽髓絕刀",
    faction: "七玄門 · 凡塵摯友",
    treasure: "抽髓丹約 · 血煞狂刀",
    seal: "厲",
    accent: "#f08e5a",
    portraitSrc: "./assets/portraits/lifeiyu.webp",
    facePos: "50% 34%",
    faceZoom: 1.38,
    quote: "「韓立，他日你若踏上長生大道，便拿我『厲飛雨』三個字去闖遍天下——莫讓我白活這一遭！」",
    bio: "韓立七玄門時期唯一生死之交，以凡人之軀行狂刀烈性之道。韓立此後每逢兇險皆以「厲飛雨」為化名，念茲在茲。",
  },
  quhun: {
    id: "quhun",
    name: "曲魂",
    title: "血煉靈傀・煞丹護主",
    faction: "韓立本命靈傀",
    treasure: "煞妖金丹 · 玄鐵古軀",
    seal: "魂",
    accent: "#9aa8b8",
    portraitSrc: "./assets/portraits/quhun.webp",
    facePos: "50% 34%",
    faceZoom: 1.36,
    quote: "「無言無怨，唯奉主命；刀鋒所指，雖萬魔亦當身先擋劫。」",
    bio: "由墨居仁遺軀經《大衍決》與煞妖妖丹血煉而成的忠誠靈傀，無數次在絕境中代韓立擋下致命一擊。",
  },
  mojiaowang: {
    id: "mojiaowang",
    name: "墨蛟王",
    title: "血色禁地・太古妖尊",
    faction: "血色禁地 · 妖族",
    treasure: "太古墨蛟內丹 · 血煞毒霧",
    seal: "蛟",
    accent: "#ff6654",
    portraitSrc: "./assets/portraits/mojiaowang.webp",
    facePos: "58% 41%",
    faceZoom: 1.34,
    quote: "「數百年血色禁地不知吞了多少天南英才，區區煉氣小修也敢直視本王雙瞳？」",
    bio: "盤踞血色禁地深處數百年的太古黑蛟，鱗甲堅若玄鐵、吞吐血煞毒霧，乃無數試煉弟子的夢魘。",
  },
  wentianren: {
    id: "wentianren",
    name: "溫天仁",
    title: "六道極聖親傳・魔道少主",
    faction: "亂星海 · 逆星盟",
    treasure: "六極真魔功 · 紫羅極火",
    seal: "溫",
    accent: "#ff4f7a",
    portraitSrc: "./assets/portraits/wentianren.webp",
    facePos: "52% 35%",
    faceZoom: 1.38,
    quote: "「星海之間，逆星盟與六道魔功無人敢攖鋒！姓韓的，把妙音門與虛天秘寶一併留下！」",
    bio: "亂星海第一魔頭六道極聖的得意門生，天資傲世卻陰狠霸道，垂涎紫靈與通天靈寶，是韓立亂星海宿敵。",
  },
  jiyin: {
    id: "jiyin",
    name: "極陰老怪",
    title: "極陰島主・天都屍火魔尊",
    faction: "亂星海 · 極陰島",
    treasure: "天都屍火 · 玄陰經",
    seal: "陰",
    accent: "#a85cff",
    portraitSrc: "./assets/portraits/jiyin.webp",
    facePos: "52% 35%",
    faceZoom: 1.38,
    quote: "「桀桀桀……韓立小兒，你當真以為憑幾把青竹飛劍，就能從老夫天都屍火下全身而退？」",
    bio: "亂星海兇名赫赫的元嬰初期魔道巨擘，極陰島之主。昔年背叛恩師玄骨，為奪虛天鼎布下重重殺局。",
  },
  xuangu: {
    id: "xuangu",
    name: "玄骨寒驪",
    title: "虛天冰殿・古修魔頭",
    faction: "亂星海 · 古修殘魂",
    treasure: "乾藍冰焰 · 玄魂陰火",
    seal: "玄",
    accent: "#6ad6ff",
    portraitSrc: "./assets/portraits/xuangu.webp",
    facePos: "53% 36%",
    faceZoom: 1.40,
    quote: "「世人皆貪虛天殿至寶，殊不知螳螂捕蟬，老夫早將這滿殿英傑算計入局。」",
    bio: "昔年縱橫亂星海的玄骨上人殘魂與寒驪妖氣融合之體，城府深不可測，執掌至陰至寒之「乾藍冰焰」。",
  },
  xueyan: {
    id: "xueyan",
    name: "血焰魔君",
    title: "墜魔古淵・上古古魔",
    faction: "墜魔古淵 · 靈界古魔",
    treasure: "血焰魔火 · 古魔戰軀",
    seal: "魔",
    accent: "#ff5c72",
    portraitSrc: "./assets/portraits/xueyan.webp",
    facePos: "57% 39%",
    faceZoom: 1.38,
    quote: "「區區人界靈脈也想困住本君萬年？待血焰焚盡此界，重歸靈界之日就在今朝！」",
    bio: "封印於墜魔谷空間裂縫的靈界古魔殘軀，掌握血焰魔火，企圖奪取虛天鼎並吞噬銀月殘魂重臨世間。",
  },
  leijiao: {
    id: "leijiao",
    name: "太古雷蛟",
    title: "九霄劍塚・雷劫鎮守",
    faction: "九霄劍塚 · 真雷靈尊",
    treasure: "辟邪神雷珠 · 九霄真雷",
    seal: "雷",
    accent: "#f3d27d",
    portraitSrc: "./assets/portraits/leijiao.webp",
    facePos: "57% 41%",
    faceZoom: 1.32,
    quote: "「凡骨欲叩靈界之門，先問過吾身萬載九霄神雷——能接三千雷霆者，方得真珠！」",
    bio: "鎮守九霄劍塚萬載的太古真雷龍魂，體內蘊含辟邪神雷真種，唯有無上劍意與渡劫決心方能折服。",
  },
};

export const STORY_VOLUMES = [
  {
    vol: 1,
    numeral: "第一卷",
    title: "黃楓血禁",
    en: "Act I · Yellow Maple & Blood Trial",
    couplet: ["黃楓初試青竹鋒", "血禁深處遇霓裳"],
    accent: "#59d4b0",
    summary: "奉李化元師尊之命入黃楓血禁採藥試煉，於太極靈台初逢掩月宗南宮婉，力破西方墨蛟王並踏出築基大道。",
    awakening: "築基道基共鳴 · 揭開天南魔道烽煙序幕",
    openingSceneId: "v1_intro",
    climaxSceneId: "v1_climax",
  },
  {
    vol: 2,
    numeral: "第二卷",
    title: "魔道烽煙",
    en: "Act II · Demon Invasion & Ancient Gate",
    couplet: ["六宗烽火照天南", "古陣橫空渡星海"],
    accent: "#f08e5a",
    summary: "魔道六宗大舉犯境，李化元師尊挺身護徒。韓立踏訪七玄舊谷與北方古代傳送遺跡，修復古陣遠遁外海『亂星海』！",
    awakening: "開啟【亂星海・天星城】五島群島與跨界傳送碑",
    openingSceneId: "v2_intro",
    climaxSceneId: "v2_climax",
  },
  {
    vol: 3,
    numeral: "第三卷",
    title: "亂星風雲",
    en: "Act III · Starry Sea Storms",
    couplet: ["天星紫霧會妙音", "六道魔鋒試真金"],
    accent: "#c98cff",
    summary: "橫渡空間降臨亂星海天星城，結識妙音門紫靈仙子與元瑤，周旋極陰老怪並力挫六道少主溫天仁，直指虛天海門！",
    awakening: "解鎖紫靈坊市奇緣、元瑤陰冥火與虛天殿指引",
    openingSceneId: "v3_intro",
    climaxSceneId: "v3_climax",
  },
  {
    vol: 4,
    numeral: "第四卷",
    title: "虛天奪寶",
    en: "Act IV · Xu Tian Frost Palace",
    couplet: ["冰橋三印玄骨謀", "銀月蘇醒乾藍焰"],
    accent: "#6ad6ff",
    summary: "破除虛天冰殿三座冰火陣眼封印，識破玄骨寒驪百年算計、奪取至寶『乾藍冰焰』，喚醒天狼器靈「銀月」常伴左右。",
    awakening: "喚醒靈獸【銀月】全時傳音 · 乾藍冰焰真名共鳴",
    openingSceneId: "v4_intro",
    climaxSceneId: "v4_climax",
  },
  {
    vol: 5,
    numeral: "第五卷",
    title: "墜魔古淵",
    en: "Act V · Fallen Demon Abyss",
    couplet: ["古舟裂淵鎮魔焰", "雷鵬雙翼破萬軍"],
    accent: "#ff6e54",
    summary: "隨銀月深入墜魔古淵，踏過失落古玄舟甲板破除三道魔封，斬殺血焰魔君、收服虛天鼎，並以雷鵬真羽進階風雷翅！",
    awakening: "虛天鼎真名共鳴 · 【風雷翅】自動進階 Lv+1",
    openingSceneId: "v5_intro",
    climaxSceneId: "v5_climax",
  },
  {
    vol: 6,
    numeral: "第六卷",
    title: "九霄劍塚",
    en: "Act VI · Nine-Heavens Sword Tomb",
    couplet: ["階梯劍峽引神雷", "元嬰問心立靈約"],
    accent: "#f3d27d",
    summary: "攀登九霄劍峽直上雲巔雷壇，破除劍陣封印並以大庚劍陣折服太古雷蛟、奪取辟邪神雷珠，與南宮婉共立靈界重逢之約。",
    awakening: "【青竹蜂雲劍】自動進階 Lv+1 · 辟邪神雷護劫共鳴",
    openingSceneId: "v6_intro",
    climaxSceneId: "v6_climax",
  },
  {
    vol: 7,
    numeral: "第七卷",
    title: "化神飛升",
    en: "Act VII · Immortal Ascension",
    couplet: ["凡人一劍斬天劫", "破界飛升入靈途"],
    accent: "#ffe699",
    summary: "三界法寶齊聚、天南與星海群芳同心。拜別李化元恩師，攜道侶之諾與銀月護道，引動九霄化神天劫，證道飛升靈界！",
    awakening: "依道心傾向、支線與羈絆解鎖五重專屬飛升結局與隱藏真結局",
    openingSceneId: "v7_intro",
    climaxSceneId: null,
  },
];

// 6 Playable Side Quests with real mechanical WASM Perk bitflags (PERK_*)
export const SIDE_QUESTS = [
  {
    id: "sq_lifeiyu",
    title: "《假名厲飛雨》",
    subtitle: "七玄舊谷 · 凡塵生死約",
    npc: "lifeiyu",
    perkBit: PERK.LIFEIYU_AMBUSH,
    perkLabel: "初擊伏殺：對滿血敵人首擊傷害 +25%、暴擊 +10%",
    location: "黃楓谷南 · 七玄舊谷 (20, 56)",
    travelCoord: { zone: 0, x: 18.0, z: 52.0 },
    desc: "踏足黃楓谷南方七玄舊谷，祭奠故友厲飛雨遺碑，重溫當年抽髓狂刀的凡塵誓約，領悟「借名先手」絕殺心法。",
  },
  {
    id: "sq_quhun",
    title: "《血煉曲魂》",
    subtitle: "煞丹靈傀 · 替劫護主",
    npc: "quhun",
    perkBit: PERK.QUHUN_GUARD,
    perkLabel: "煞軀代劫：每 60 秒自動替韓立擋下一次致命傷害",
    location: "七玄舊谷 (14, 51) 或 亂星海魁星港 (0, 54)",
    travelCoord: { zone: 0, x: 14.0, z: 48.0 },
    desc: "尋訪守候於舊谷與魁星港的本命靈傀「曲魂」，以神識重鑄《大衍決》血煉禁制，啟用煞丹護主替身神通。",
  },
  {
    id: "sq_ziling",
    title: "《妙音仙緣》",
    subtitle: "天星聖城 · 紫靈坊市密約",
    npc: "ziling",
    perkBit: PERK.ZILING_MARKET,
    perkLabel: "妙音商路：洞府坊市煉丹與法寶鍛造靈石消耗 -25%",
    location: "亂星海 · 天星聖城 (0, 0)",
    travelCoord: { zone: 5, x: 2.0, z: 8.0 },
    desc: "遠渡亂星海赴天星城妙音閣會見紫靈仙子，助其穩固外海商盟並共抗六道魔修威脅，獲贈妙音門貴賓玉牌。",
  },
  {
    id: "sq_yuanyao",
    title: "《鬼靈陰冥》",
    subtitle: "東鬼靈礁 · 元瑤還魂陣",
    npc: "yuanyao",
    perkBit: PERK.YUANYAO_FLAME,
    perkLabel: "陰冥鬼火：全攻擊對敵方與魔尊架勢條破勢 +18%",
    location: "亂星海 · 東鬼靈礁 (56, -10)",
    travelCoord: { zone: 5, x: 52.0, z: -8.0 },
    desc: "渡過東側星石長堤探訪元瑤，以青竹雷火助她穩住陰冥鬼靈古陣，獲傳陰冥淬火破勢秘訣。",
  },
  {
    id: "sq_jiyin",
    title: "《虛天暗算》",
    subtitle: "西落星礁 · 極陰島對峙",
    npc: "jiyin",
    perkBit: PERK.JIYIN_TRUCE,
    perkLabel: "極陰屍符：虛天冰殿寒煞與全秘境受擊減傷 15%",
    location: "亂星海 · 西落星礁 (-56, 10)",
    travelCoord: { zone: 5, x: -50.0, z: 10.0 },
    desc: "於落星礁直面亂星海元嬰魔頭極陰老怪——可選擇「隱忍結盟」換取虛天寒玉護符，或「當場翻臉」與極陰血戰奪寶！",
  },
  {
    id: "sq_skytrial",
    title: "《九霄御風試煉》",
    subtitle: "懸空七峰 · 風雷極速試煉",
    npc: "hanli",
    perkBit: PERK.SKY_TRIAL,
    perkLabel: "天鵬御風：飛行移速 +20%，御空期間靈力恢復 +25%",
    location: "黃楓谷高空 · 穿行 7 道浮空風環",
    travelCoord: { zone: 0, x: 0.0, z: 4.0 },
    desc: "展開風雷翅 [V] 與御劍飛行 [F]，穿行懸浮於七座仙山之巔的七道「青金御風靈環」，凝練太古天鵬極速。",
  },
];

// 3 Companion Bond Tracks (Lv 0 -> Lv 3 Maxed)
export const COMPANION_BONDS = [
  {
    id: "nangong",
    charId: "nangong",
    title: "掩月紅線 · 南宮婉",
    location: "黃楓谷 · 太極靈台",
    travelCoord: { zone: 0, x: 4.0, z: -2.0 },
    stages: [
      "初逢血禁 · 掩月初見（與南宮婉對話結緣）",
      "共抗妖煞 · 雙劍合璧（完成掩月贈禮二階或血禁相護）",
      "靈界之約 · 仙侶同心（達成掩月圓滿並共立飛升之諾）",
    ],
    maxBonus: "太極靈台靈韻共鳴 · 解鎖「仙侶同途 / 靈界雙仙」結局條件",
  },
  {
    id: "yinyue",
    charId: "yinyue",
    title: "天狼魂契 · 銀月",
    location: "隨身器靈 · 虛天墜魔",
    travelCoord: { zone: 0, x: 0.0, z: 2.0 },
    stages: [
      "古寶蘇醒 · 初認韓主（喚醒銀月隨行護道）",
      "墜魔真相 · 不離不棄（破墜魔古淵並以道友相待）",
      "月華天狼 · 生死相依（破九霄劍塚後與銀月傾心定約）",
    ],
    maxBonus: "銀月月華劍氣加護 · 解鎖「靈界雙仙」隱藏真結局條件",
  },
  {
    id: "ziling",
    charId: "ziling",
    title: "妙音傾城 · 紫靈仙子",
    location: "亂星海 · 天星聖城",
    travelCoord: { zone: 5, x: 2.0, z: 8.0 },
    stages: [
      "天星初會 · 紫霧留香（赴亂星海天星城拜會紫靈）",
      "妙音密約 · 共禦六道（完成《妙音仙緣》支線或擊退溫天仁）",
      "星海知己 · 再約靈界（破虛天冰殿後重返天星城傾心共敘）",
    ],
    maxBonus: "坊市永久 25% 折扣 · 解鎖「星海巨擘 / 靈界雙仙」結局條件",
  },
];

// Reward bitflags matching grant_story_reward in src/cultivation.blood:
// bit0 (1) = awaken Silver Moon, bit1 (2) = trib_ward, bit2 (4) = wings_tier+1,
// bit3 (8) = sword_tier+1, bit4 (16) = full HP/Qi restore, bit5 (32) = level up realm
export const STORY_SCENES = {
  v1_intro: {
    id: "v1_intro",
    vol: 1,
    title: "黃楓初試 · 血禁啟程",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "韓立，你雖是四偽靈根出身，但入我黃楓谷以來心性沉穩，更練成青竹蜂雲劍初胚。如今「血色禁地」開放在即，靈草與妖煞皆在谷西。",
      },
      {
        speaker: "hanli",
        text: "弟子謹記師尊提點。谷南七玄舊谷與北側荒野亦有古修遺跡，我必先採靈草以掌天瓶淬煉修為，絕不打無把握之仗。",
      },
      {
        speaker: "lihuayuan",
        text: "好小子！太極靈台那邊似有掩月宗女修「南宮婉」駐足，你可先去結個善緣；若需煉丹鍛寶，隨時來古閣坊市尋我便是。",
      },
    ],
    choices: [
      {
        id: "v1_init_cautious",
        style: "cautious",
        tag: "謀",
        label: "「凡事留三分後手，先備靈丹靈石再探血禁。」",
        effectText: "謹慎 +1 · 回春丹 ×1 · 靈石 +15",
        dao: { cautious: 1, sword: 0 },
        reward: { stones: 15, herbs: 1, xp: 0, pHeal: 1, pBreak: 0, pFury: 0, flags: 0 },
        reply: {
          speaker: "lihuayuan",
          text: "哈哈，好一個步步為營！這顆回春丹與靈石你且收好，在修仙界活得久，才笑到最後。",
        },
      },
      {
        id: "v1_init_sword",
        style: "sword",
        tag: "劍",
        label: "「弟子願以青竹劍意直斬妖煞，磨礪無上鋒芒！」",
        effectText: "劍心 +1 · 修為 +40 · 靈石 +15",
        dao: { cautious: 0, sword: 1 },
        reward: { stones: 15, herbs: 0, xp: 40, pHeal: 0, pBreak: 0, pFury: 0, flags: 0 },
        reply: {
          speaker: "lihuayuan",
          text: "有此銳氣甚好！為師以一縷結丹靈氣助你開脈，切記劍走偏鋒時莫忘護體金光。",
        },
      },
    ],
  },

  v1_climax: {
    id: "v1_climax",
    vol: 1,
    title: "血禁斬蛟 · 霓裳初約",
    showChapterCard: false,
    lines: [
      {
        speaker: "nangong",
        text: "韓師弟好身手！連盤踞禁地數百年的墨蛟王都折在你的青竹蜂雲劍下，黃楓谷竟藏著你這般深藏不露的奇才。",
      },
      {
        speaker: "hanli",
        text: "南宮道友過譽了。墨蛟雖伏誅，但天南邊境魔氣驟起，剛才古閣方向似有師尊的傳音緊急召喚……",
      },
      {
        speaker: "nangong",
        text: "你神識果然敏銳！魔道六宗已兵臨越國邊境，血禁餘煞亦正朝此聚攏。臨行之前，你打算如何應對？",
      },
    ],
    choices: [
      {
        id: "v1_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「暗佈青竹陣收斂妖丹與靈草，隱匿行蹤先查古陣退路。」",
        effectText: "謹慎 +2 · 靈石 +35 · 藥材 +2 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 35, herbs: 2, xp: 45, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
        reply: {
          speaker: "nangong",
          text: "你這份冷靜老練，倒真不像個初入仙途的弟子……好，這枚築基丹你收下，無論亂世如何翻湧，莫忘太極靈台之約。",
        },
      },
      {
        id: "v1_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「道友不必擔憂，我以大庚劍氣掃清餘煞，護你安然脫身！」",
        effectText: "劍心 +2 · 南宮羈絆 +1 · 修為 +95 · 狂暴丹 ×1",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 40, herbs: 0, xp: 95, pHeal: 0, pBreak: 0, pFury: 1, flags: 16 },
        reply: {
          speaker: "nangong",
          text: "……多謝韓道友相護。此番血禁之緣我南宮婉記下了，前路兇險，切記保重自身。",
        },
      },
    ],
    nextVolume: 2,
  },

  v2_intro: {
    id: "v2_intro",
    vol: 2,
    title: "魔道犯境 · 古陣孤途",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "韓立！鬼靈門、合歡宗等魔道六宗已攻破天南防線，黃楓谷高層竟決定捨棄越國基業……為師身為結丹修士，決意留守斷後！",
      },
      {
        speaker: "hanli",
        text: "師尊！魔道勢大，徒兒願與您並肩死守古閣！豈能獨自苟活？",
      },
      {
        speaker: "lihuayuan",
        text: "胡鬧！留得青山在不怕沒柴燒！谷北深處『古代傳送遺跡』藏著一座跨界古傳送陣，傳聞直通海外無盡汪洋「亂星海」。你速去尋訪古陣（或開輿圖 [M] 傳送），活著結丹歸來，便是報答為師！",
      },
      {
        speaker: "lifeiyu",
        text: "（風過谷南七玄舊碑，恍惚似聽舊友豪笑）韓立，莫忘了帶上我『厲飛雨』的威名，去海外闖出一片天地吧！",
      },
    ],
    choices: null,
  },

  v2_climax: {
    id: "v2_climax",
    vol: 2,
    title: "古陣橫空 · 遠渡亂星海",
    showChapterCard: false,
    lines: [
      {
        speaker: "hanli",
        text: "北方古代傳送陣靈光轟鳴！空間撕裂的眩暈散去後，眼前竟是萬頃星輝大海與五座星玉長堤相連的巨城——這便是外海「亂星海・天星城」！",
      },
      {
        speaker: "quhun",
        text: "（魁星港石階旁，本命靈傀曲魂無聲現身拱衛身側，煞丹隱隱流轉）",
      },
      {
        speaker: "hanli",
        text: "天南戰火暫且拋在身後。亂星海靈氣濃郁十倍，正適合潛修結丹，但也龍蛇混雜、強敵環伺。初入星海，當以何策立身？",
      },
    ],
    choices: [
      {
        id: "v2_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「化名『厲飛雨』隱居魁星港，暗探妙音門商路與虛天殿傳聞。」",
        effectText: "謹慎 +2 · 靈石 +45 · 藥材 +2 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 45, herbs: 2, xp: 85, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
        reply: {
          speaker: "hanli",
          text: "借厲兄大名行走外海，既遮掩天南出身，又能從容觀察局勢——正是穩妥之策。",
        },
      },
      {
        id: "v2_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「仗青竹蜂雲劍直入天星聖城，以實力震懾星海群魔！」",
        effectText: "劍心 +2 · 修為 +120 · 狂暴丹 ×1 · 靈石 +40",
        dao: { cautious: 0, sword: 2 },
        reward: { stones: 40, herbs: 1, xp: 120, pHeal: 0, pBreak: 0, pFury: 1, flags: 16 },
        reply: {
          speaker: "hanli",
          text: "亂星海本就是弱肉強食之地，既然踏上天星城，便讓此界見識天南劍修的鋒芒！",
        },
      },
    ],
    nextVolume: 3,
  },

  v3_intro: {
    id: "v3_intro",
    vol: 3,
    title: "天星紫霧 · 妙音風波",
    showChapterCard: true,
    lines: [
      {
        speaker: "ziling",
        text: "這位道友氣度沉穩、劍意內斂，可是來自外域的青竹劍修？小女子妙音門紫靈，久候於天星聖城中心玉壇。",
      },
      {
        speaker: "hanli",
        text: "紫靈仙子盛名傳遍星海。只是我觀貴派天星城外暗流湧動，西側落星礁與東側鬼靈礁似乎各藏殺機？",
      },
      {
        speaker: "ziling",
        text: "道友慧眼如炬！逆星盟少主『溫天仁』與『極陰老怪』皆盯上了妙音門與即將現世的虛天殿海門。若道友願助小女子周旋破局，妙音門願傾全閣資源相報！",
      },
      {
        speaker: "yuanyao",
        text: "（遠自東鬼靈礁傳來清脆傳音）韓道友，若欲探虛天殿秘寶，別忘了來東礁尋元瑤一敘，我有對付陰寒禁制的妙法！",
      },
    ],
    choices: null,
  },

  v3_climax: {
    id: "v3_climax",
    vol: 3,
    title: "力挫六道 · 虛天海門開",
    showChapterCard: false,
    lines: [
      {
        speaker: "wentianren",
        text: "咳……！區區外海散修，竟能憑青竹劍陣與辟邪金雷破我『六極真魔功』？！韓立……今日之辱，六道魔宗他日必百倍奉還！",
      },
      {
        speaker: "ziling",
        text: "溫天仁倉皇遁逃，妙音門之危終於暫解！韓兄方才那幾手劍訣著實驚艷，連極陰老怪在西礁都不敢輕舉妄動了。",
      },
      {
        speaker: "hanli",
        text: "北方海面寒霧沖霄——三百年一開的「虛天海門」已徹底洞開！紫靈仙子，此番虛天殿內正魔雲集，你作何打算？",
      },
    ],
    choices: [
      {
        id: "v3_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「請仙子坐鎮天星城接應，我獨身隱匿氣息潛入虛天冰殿奪寶！」",
        effectText: "謹慎 +2 · 紫靈羈絆 +1 · 靈石 +60 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0, bond: 1 },
        reward: { stones: 60, herbs: 2, xp: 110, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
        reply: {
          speaker: "ziling",
          text: "韓兄處處為妙音門著想，紫靈銘感五內。這枚妙音靈玉你且帶著，願君於虛天殿滿載而歸。",
        },
      },
      {
        id: "v3_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「極陰也好、玄骨也罷，敢擋我求道之路者，皆以青竹劍斬之！」",
        effectText: "劍心 +2 · 紫靈羈絆 +1 · 修為 +160 · 狂暴丹 ×1",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 55, herbs: 1, xp: 160, pHeal: 0, pBreak: 0, pFury: 1, flags: 16 },
        reply: {
          speaker: "ziling",
          text: "好一個一往無前的劍修豪情！紫靈便在天星城備好靈茶，靜候韓兄斬妖奪寶凱旋。",
        },
      },
    ],
    nextVolume: 4,
  },

  v4_intro: {
    id: "v4_intro",
    vol: 4,
    title: "寒門啟封 · 虛天奪寶",
    showChapterCard: true,
    lines: [
      {
        speaker: "hanli",
        text: "北側虛天海門與黃楓谷東北古門皆指向同一座上古秘境——「虛天冰殿」。殿中冰橋懸空，更設有三座『陣眼封印』鎮壓寒脈。",
      },
      {
        speaker: "yinyue",
        text: "（一縷微弱卻清冷的神識忽自古寶深處傳來）……咦？這少年體內既有掌天靈韻，又有金雷竹劍氣？若能踏入虛天冰殿破開玄骨冰封，妾身或可重見天日……",
      },
      {
        speaker: "hanli",
        text: "誰在神識傳音？！……莫非是藏於秘寶中的上古器靈？既如此，先破三道冰殿陣眼、再會玄骨寒驪，是福是禍一看便知！",
      },
    ],
    choices: null,
  },

  v4_climax: {
    id: "v4_climax",
    vol: 4,
    title: "乾藍易主 · 銀月蘇醒",
    showChapterCard: false,
    lines: [
      {
        speaker: "xuangu",
        text: "咳……好狠辣的小輩！竟敢奪我玄骨苦心謀劃百年的『乾藍冰焰』！你難道不怕極陰老怪與靈界古魔清算嗎？",
      },
      {
        speaker: "yinyue",
        text: "嘻嘻，玄骨老鬼，你自己算計過頭，反倒成了韓公子的墊腳石。多謝主人破除冰殿禁制，靈獸「銀月」願從今起常伴左右、隨行護道！",
      },
      {
        speaker: "hanli",
        text: "玄骨殘魂狡詐多端，絕不可留後患；至於你這妖狐器靈……我倒要看看你是否真心相助。",
      },
    ],
    choices: [
      {
        id: "v4_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「虛與委蛇套出虛天鼎下落，再以乾藍冰焰徹底煉化玄骨殘魂！」",
        effectText: "謹慎 +2 · 喚醒【銀月】· 靈石 +65 · 藥材 +3 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 65, herbs: 3, xp: 90, pHeal: 0, pBreak: 1, pFury: 0, flags: 1 | 16 },
        reply: {
          speaker: "yinyue",
          text: "主人果然滴水不漏！玄骨臨滅前洩露的秘密我都記下了——真正的「虛天鼎」與古魔異動，正藏在西南方『墜魔古淵』！",
        },
      },
      {
        id: "v4_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「廢話少說，一劍斬絕玄骨陰謀，乾藍冰焰歸我所有！」",
        effectText: "劍心 +2 · 喚醒【銀月】· 修為 +160 · 狂暴丹 ×1",
        dao: { cautious: 0, sword: 2 },
        reward: { stones: 55, herbs: 1, xp: 160, pHeal: 0, pBreak: 0, pFury: 1, flags: 1 | 16 },
        reply: {
          speaker: "yinyue",
          text: "好凌厲的一劍！玄骨魂飛魄散，乾藍冰焰也已認主。主人且聽我感應——西南方『墜魔古淵』正傳來令我血脈悸動的古魔氣息……",
        },
      },
    ],
    nextVolume: 5,
  },

  v5_intro: {
    id: "v5_intro",
    vol: 5,
    title: "古淵魔湧 · 墜魔尋鼎",
    showChapterCard: true,
    lines: [
      {
        speaker: "yinyue",
        text: "主人，西南方「墜魔古淵」的熔岩裂縫正在擴張！那裡殘留著上古大戰墜毀的巨型『古玄舟』殘骸，血焰魔君與通天靈寶「虛天鼎」就在裂淵深處！",
      },
      {
        speaker: "hanli",
        text: "墜魔谷曾是上古修士與靈界古魔決戰之地，兇險遠勝虛天殿。若能破除古淵三道魔印並取得虛天鼎鎮壓氣海，此行勢在必行。",
      },
      {
        speaker: "yinyue",
        text: "古淵裡還殘留著太古雷鵬的真羽氣息，定能讓主人背後的「風雷翅」更進一步！我會隨時在神識裡提醒主人閃避魔君殺招。",
      },
    ],
    choices: null,
  },

  v5_climax: {
    id: "v5_climax",
    vol: 5,
    title: "虛天鎮魔 · 風雷翼鳴",
    showChapterCard: false,
    lines: [
      {
        speaker: "xueyan",
        text: "不可能……本君乃靈界古魔，怎會敗於一介人界修士的雷竹劍陣與虛天鼎之下？！銀月，你本是聖祖分魂，竟甘願追隨這凡人？！",
      },
      {
        speaker: "yinyue",
        text: "（銀月身形微顫，低聲嘆道）主人……對不起，我確實曾是上古靈界妖族分魂。如今古魔已滅，古淵中的太古雷鵬真羽也已匯入你的「風雷翅」……主人若忌憚我，現在便可抹去我這縷器靈。",
      },
      {
        speaker: "hanli",
        text: "（望著背後雷鳴暴漲的風雷雙翼與沉靜的虛天鼎，韓立沉默片刻……）",
      },
    ],
    choices: [
      {
        id: "v5_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「我以虛天鼎穩固主僕神識禁制；只要你無害我之心，過往既往不咎。」",
        effectText: "謹慎 +2 · 【風雷翅】Lv+1 · 護劫靈盾 · 靈石 +75 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 75, herbs: 2, xp: 100, pHeal: 0, pBreak: 1, pFury: 0, flags: 2 | 4 | 16 },
        reply: {
          speaker: "yinyue",
          text: "主人果然還是那個步步謹慎的韓立……這樣也好，銀月心服口服。聽！黃楓古閣西北忽起萬劍長鳴，似有大機緣出世！",
        },
      },
      {
        id: "v5_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「前塵既散，何必執著分魂之說？你既與我並肩殺出古淵，便是道友！」",
        effectText: "劍心 +2 · 銀月羈絆 +1 · 【風雷翅】Lv+1 · 修為 +190 · 狂暴丹 ×2",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 65, herbs: 1, xp: 190, pHeal: 0, pBreak: 0, pFury: 2, flags: 4 | 16 },
        reply: {
          speaker: "yinyue",
          text: "……謝謝你，韓立。能遇見你這位道友，是銀月萬載以來最不悔的事。快看西北——「九霄劍塚」的古門正為你的青竹蜂雲劍而開！",
        },
      },
    ],
    nextVolume: 6,
  },

  v6_intro: {
    id: "v6_intro",
    vol: 6,
    title: "萬劍長眠 · 九霄雷考",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "韓立！你竟從亂星海重返天南，更將乾藍冰焰與虛天鼎收入囊中，修為一日千里，連為師都快看不透你了！西北方「九霄劍塚」感應到你的劍氣，階梯劍峽已徹底敞開。",
      },
      {
        speaker: "hanli",
        text: "師尊，據古修玉簡記載，九霄劍塚頂端由「太古雷蛟」鎮守，其內藏有可抵禦半數天劫威力的【辟邪神雷珠】。",
      },
      {
        speaker: "lihuayuan",
        text: "不錯！元嬰以上每一步皆逆天而行。藉風雷翅御雲直上劍塚雷壇、取回辟邪神雷珠，便真正擁有叩開靈界之門的資格！",
      },
    ],
    choices: null,
  },

  v6_climax: {
    id: "v6_climax",
    vol: 6,
    title: "辟邪歸劍 · 靈界之約",
    showChapterCard: false,
    lines: [
      {
        speaker: "leijiao",
        text: "昂——！九霄真雷竟被你的青竹大庚劍陣反噬吞納！小輩，辟邪神雷珠既歸你手，九重飛升天劫……便看你能否一劍斬開！",
      },
      {
        speaker: "nangong",
        text: "（歸返黃楓谷時，南宮婉立於太極靈台光幕之下）乾藍冰焰、虛天鼎、辟邪神雷珠三寶齊聚……韓立，你離「化神飛升」已僅一步之遙。臨登九霄之際，你的道心究竟為何？",
      },
    ],
    choices: [
      {
        id: "v6_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「隱鋒藏拙，丹藥法寶皆備至萬全，步步穩健方能踏碎界壁！」",
        effectText: "謹慎 +2 · 【青竹蜂雲劍】Lv+1 · 護劫靈盾 · 靈石 +95 · 丹藥 ×4",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 95, herbs: 3, xp: 140, pHeal: 2, pBreak: 2, pFury: 0, flags: 2 | 8 | 16 },
        reply: {
          speaker: "nangong",
          text: "這便是你一以貫之的凡人大道。無論何時飛升靈界，記得你我太極靈台之約——若你先登靈界，切莫忘了尋我。",
        },
      },
      {
        id: "v6_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「七十二口青竹劍已成，縱是九重化神天劫，我亦一劍斬破！」",
        effectText: "劍心 +2 · 南宮羈絆 +1 · 【青竹蜂雲劍】Lv+1 · 修為 +280 · 狂暴丹 ×2",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 85, herbs: 2, xp: 280, pHeal: 0, pBreak: 0, pFury: 2, flags: 8 | 16 },
        reply: {
          speaker: "nangong",
          text: "好一個一劍斬破天劫！有你這句承諾，南宮婉定在靈界等你重逢。去吧，去迎接屬於你的化神飛升！",
        },
      },
    ],
    nextVolume: 7,
  },

  v7_intro: {
    id: "v7_intro",
    vol: 7,
    title: "天劫臨頂 · 破界飛升",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "三界至寶齊聚一身，更連亂星海妙音門與鬼靈奇緣都為你護道！黃楓谷千年以來，從未出過你這般驚艷的化神種子！",
      },
      {
        speaker: "yinyue",
        text: "主人，銀月已將月華靈力催至極致；南宮姐姐與紫靈妹妹也各自遙望九霄為你祝福。待修為圓滿按下突破 [B]，咱們便一起闖過九霄雷劫、直入靈界！",
      },
      {
        speaker: "hanli",
        text: "從七玄門一介山村凡人，走過血色禁地、遠渡亂星海，直至今日叩問九霄……這一戰，為恩師、為故友、為道侶，更為凡人逆天改命的本心！",
      },
    ],
    choices: null,
  },
};

// 16 Collectible Ancient Jade Slips mapped 1-to-1 to all 16 Spirit Chests (Overworld 0..11 + Starry Sea 12..15)
export const JADE_SLIPS = [
  { id: 0, title: "《七玄門・墨居仁殘卷》", location: "黃楓谷 · 竹湖古橋畔", body: "「神手谷七載學醫，方知世間哪有白來仙緣。墨老奪舍一役教會我的第一條鐵律：人心險惡甚於妖獸，凡事必留後手。」" },
  { id: 1, title: "《掌天瓶・星光綠液考》", location: "黃楓谷 · 翡翠靈池畔", body: "「墨綠小瓶夜吸星月精華，七日凝成一滴參天造化露。滴於凡草可催百年靈韻，乃韓立得以偽靈根逆轉乾坤的最大隱秘。」" },
  { id: 2, title: "《金雷竹與大庚劍陣》", location: "黃楓谷 · 黃楓古閣側", body: "「取萬年金雷竹煉製七十二口青竹蜂雲劍，佐以大庚劍陣與青磐魔功，陣成之日萬道劍絲化絲成網，同階魔修莫敢攖鋒。」" },
  { id: 3, title: "《掩月霓裳・素女輪迴》", location: "黃楓谷 · 太極靈林間", body: "「血色禁地共抗墨蛟，一縷素女輪迴氣牽起百年紅線。任憑亂星海風浪翻湧，唯獨掩月那抹月色始終留在心底。」" },
  { id: 4, title: "《太古雷鵬・風雷翅遺羽》", location: "懸空仙山 · 東峰", body: "「取天鵬真羽與辟邪金雷淬骨，左翼引九霄電弧、右翼捲蒼穹罡風；展開之時化作雷遁瞬閃，元嬰老怪亦難追其影。」" },
  { id: 5, title: "《虛天殿・乾藍冰焰錄》", location: "懸空仙山 · 西峰", body: "「亂星海三百年一開虛天殿，正魔齊聚勾心鬥角。乾藍冰焰冷冽刺骨，可凍元嬰、碎法寶，唯深謀遠慮者方得全身而退。」" },
  { id: 6, title: "《墜魔谷・靈界古魔紀》", location: "懸空仙山 · 北峰", body: "「上古一役靈界古魔撕裂蒼穹，先賢以虛天鼎鎮封魔淵。殘魂化作銀髮靈狐沉眠古寶，靜候有緣人重續前緣。」" },
  { id: 7, title: "《空間節點・飛升靈界卷》", location: "懸空仙山 · 雲巔主峰", body: "「化神非是終點，而是跳出人界樊籠之始。唯有集齊護劫秘寶、凝練無瑕道心，方能在虛空亂流中安渡飛升之門。」" },
  { id: 8, title: "《厲飛雨・抽髓刀譜》", location: "黃楓谷南 · 七玄舊谷", body: "「凡人壽元不過百載，厲飛雨以命搏武換來快意恩仇。韓立立碑為記，自此星海天南凡遇險事，皆報『厲飛雨』之名。」" },
  { id: 9, title: "《上古跨界傳送陣圖》", location: "黃楓谷北 · 古代傳送遺跡", body: "「太古修士曾以此陣橫跨百萬里汪洋直達亂星海。需以高階靈石與神識校準星位，方能於空間亂流中全身而渡。」" },
  { id: 10, title: "《大衍決・神識分神篇》", location: "懸空仙山 · 霧嵐南峰", body: "「大衍神君畢生心血所著，修至高層可分神控傀、同御百劍，乃是韓立能同時操縱七十二口青竹劍與曲魂之根本。」" },
  { id: 11, title: "《辟邪神雷・降魔真解》", location: "懸空仙山 · 楓霄北峰", body: "「萬年金雷竹孕育之辟邪神雷乃天地至剛至陽之力，專克陰鬼血焰與域外古魔，亦是韓立立足靈界的立身之本。」" },
  { id: 12, title: "《天星雙聖・元磁神山志》", location: "亂星海 · 天星聖城", body: "「星宮兩位大修士憑元磁神山鎮壓亂星海千年，正魔兩道表面臣服，實則在逆星盟推波助瀾下暗流洶湧。」" },
  { id: 13, title: "《鬼霧陰冥・還魂古訣》", location: "亂星海 · 東鬼靈礁", body: "「元瑤歷盡千辛求得的秘傳古法，於陰冥絕地借還魂聖水重塑靈軀，卻意外撞破六道極聖與古魔的驚天布局。」" },
  { id: 14, title: "《玄陰經・天都屍火考》", location: "亂星海 · 西落星礁", body: "「極陰老怪與玄骨師徒反目之根源。天都屍火雖陰毒霸道，然遇韓立金雷竹辟邪神雷與乾藍冰焰，終究棋差一著。」" },
  { id: 15, title: "《魁星海圖・碧靈島秘錄》", location: "亂星海 · 魁星港古船", body: "「韓立初抵亂星海於魁星島閉關甲子、凝結金丹。昔日凡人小子，自此正式躋身星海高階修士之列！」" },
];

// 12 Readable Ancient Lore Steles across Overworld (0..5), Starry Sea (6..9), Frost Palace (10), Sword Tomb (11)
export const ANCIENT_STELES = [
  { id: 0, seal: "源", title: "《黃楓祖師靈脈碑》", region: "太極靈台", speaker: "lihuayuan", text: "「黃楓谷立於太極陰陽地脈之上。在此盤坐吐納可享二倍半靈氣湧動，凡我門下弟子破境渡劫，皆宜歸此靈台借地脈護持。」" },
  { id: 1, seal: "藥", title: "《百草閣靈植碑》", region: "千年靈草谷", speaker: "hanli", text: "「血禁南谷靈霧長年不散，千年黃精與紫猴花層出不窮。若以神秘掌天小瓶靈液催熟，更能得雙倍純粹修為。」" },
  { id: 2, seal: "煞", title: "《血色禁地古誓碑》", region: "血色禁地", speaker: "nangong", text: "「天南七派每六十載共啟血色禁地，門人入內採藥煉築基丹。然西方血煞谷盤踞太古墨蛟，非築基神通或合擊劍陣切莫輕闖！」" },
  { id: 3, seal: "友", title: "《七玄舊谷・厲飛雨故碑》", region: "七玄舊谷", speaker: "lifeiyu", text: "「『七玄門厲飛雨之墓——生死相託，名傳仙途。』碑文猶新，旁置一柄斑駁長刀，見證凡人小子踏出山村的第一步。」" },
  { id: 4, seal: "星", title: "《上古跨界古陣殘碑》", region: "古代傳送遺跡", speaker: "hanli", text: "「『星海萬里，一念橫渡。』此乃上古修士遺留之超遠距空間傳送陣。觸陣而入，便可跨越無盡海域直抵『亂星海・天星城』！」" },
  { id: 5, seal: "霄", title: "《天鵬御風試煉碑》", region: "懸空仙山", speaker: "yinyue", text: "「七座浮空仙峰之間懸有七道『青金御風靈環』。展風雷翅盡數穿行者，將獲太古天鵬御風加護，飛遁如電！」" },
  { id: 6, seal: "聖", title: "《天星聖城・星宮勅碑》", region: "天星聖城", speaker: "ziling", text: "「天星城聳立亂星海核心，星玉長堤四通八達，南接魁星港、東連鬼靈礁、西望落星礁、北鎮虛天海門，乃外海修仙第一盛地。」" },
  { id: 7, seal: "鬼", title: "《東鬼靈礁・陰冥古碑》", region: "東鬼靈礁", speaker: "yuanyao", text: "「海潮退去時常聞陰冥鬼語，相傳此礁之下暗通上古鬼霧。唯有心志堅定與懷懷辟邪真雷者，方能窺得陰冥破勢之秘。」" },
  { id: 8, seal: "魔", title: "《西落星礁・逆星盟戰碑》", region: "西落星礁", speaker: "jiyin", text: "「極陰島與六道魔修常於此礁議事奪寶，星隕礁石間殘留天都屍火灼痕。外來劍修踏足此地，務必提防魔頭暗算！」" },
  { id: 9, seal: "虛", title: "《北虛天海門・三百年封碑》", region: "北虛天海門", speaker: "xuangu", text: "「『三百年一現，虛天殿重開；乾藍藏寒髓，九曲鎖靈鼎。』無數元嬰老怪畢生執念，皆葬身於此門之後的冰火絕境。」" },
  { id: 10, seal: "寒", title: "《虛天冰殿・冰火陣眼碑》", region: "虛天冰殿", speaker: "yinyue", text: "「冰殿深處佈有三座上古『陣眼封印』。先行擊碎或解印全部三座陣眼，將大幅削弱玄骨寒驪的乾藍護盾並引動靈脈回氣！」" },
  { id: 11, seal: "劍", title: "《九霄劍塚・萬劍歸宗碑》", region: "九霄劍塚", speaker: "leijiao", text: "「昔年萬名劍修飛升前埋劍於此，階梯劍峽直插雲霄雷壇。唯有破除三道劍陣封印並接下九霄神雷者，方配承接辟邪神雷珠！」" },
];

// Non-blocking real-time Spiritual-Sense Transmissions during exploration & boss fights
export const STORY_WHISPERS = {
  enter_starry_sea: { speaker: "ziling", text: "星海蒼茫，歡迎蒞臨「亂星海・天星城」！我在中心星光廣場候君，東西兩礁亦各藏奇緣與殺機。" },
  enter_frost: { speaker: "yinyue", text: "寒氣刺骨……主人小心，此處便是「虛天冰殿」！先破三座『陣眼封印』再戰北方高台的玄骨寒驪！" },
  enter_abyss: { speaker: "yinyue", text: "古淵魔氣好重！沿失落古玄舟甲板破除三座魔印，善用風雷瞬閃 [Shift] 避開血焰火隕陣！" },
  enter_tomb: { speaker: "hanli", text: "萬劍齊鳴……這便是九霄劍塚階梯劍峽。借風雷氣流躍上雷壇，青竹蜂雲劍正與辟邪神雷共鳴！" },
  boss_awaken_1: { speaker: "mojiaowang", text: "嘶——！小小黃楓谷煉氣弟子，也敢踏足本王的血色禁地？成為我血煞養分吧！" },
  boss_awaken_2: { speaker: "xuangu", text: "桀桀桀……又來一個貪圖虛天至寶的後輩！且試試本座的乾藍冰煞！" },
  boss_awaken_3: { speaker: "xueyan", text: "哈哈哈哈！人界螻蟻竟敢闖入墜魔古淵，正好以你元神祭我血焰魔火！" },
  boss_awaken_4: { speaker: "leijiao", text: "昂——！欲取辟邪神雷珠者，先接下本尊九霄真雷三千道！" },
  boss_awaken_5: { speaker: "wentianren", text: "哼！原來你就是壞我妙音門好事的韓立！且接本少主一記『六極真魔功』！" },
  boss_awaken_6: { speaker: "jiyin", text: "桀桀桀！小輩竟敢與老夫翻臉？看我『天都屍火』將你連人帶劍煉成飛灰！" },
  boss_phase2_1: { speaker: "mojiaowang", text: "可惡！竟能傷我墨鱗——血禁妖域，給我徹底狂暴吧！" },
  boss_phase2_2: { speaker: "xuangu", text: "小輩逼我至此！乾藍冰焰・萬里冰封，凍碎你的元神！" },
  boss_phase2_3: { speaker: "xueyan", text: "古魔真身覺醒！墜魔火隕降世，看你這凡人往哪裡逃！" },
  boss_phase2_4: { speaker: "leijiao", text: "好強的劍意！那便讓太古真雷徹底降臨，試你化神道心！" },
  boss_phase2_5: { speaker: "wentianren", text: "不可能！我的紫羅極火竟壓不住你？六極魔域——全面爆發！" },
  boss_phase2_6: { speaker: "jiyin", text: "好個陰險小子！玄陰魔陣起——老夫今日必抽你元神煉屍！" },
  boss_slain_1: { speaker: "hanli", text: "墨蛟王終於伏誅！這顆太古妖丹煞氣醇厚，收好莫要浪費。" },
  boss_slain_2: { speaker: "yinyue", text: "乾藍冰焰到手了！玄骨再也興不起風浪，咱們可從南門歸返或傳送。" },
  boss_slain_3: { speaker: "yinyue", text: "虛天鼎鎮壓魔淵！古魔已滅，煉丹與護體威能皆已大漲！" },
  boss_slain_4: { speaker: "hanli", text: "辟邪神雷珠歸位！九霄天劫之下，我已有七成把握全身而退。" },
  boss_slain_5: { speaker: "ziling", text: "溫天仁敗走星海！韓兄此戰揚名天星城，紫靈先行謝過大恩！" },
  boss_slain_6: { speaker: "hanli", text: "極陰老怪的天都屍火也不過如此！這枚極陰寒玉護符，便歸我韓立笑納了。" },
  realm_foundation: { speaker: "lihuayuan", text: "好！成功跨過築基天劫！從今日起御劍破空，才算真正踏入仙途！" },
  realm_core: { speaker: "nangong", text: "韓道友竟已凝結金丹！這般破境速度，放眼天南與亂星海也是鳳毛麟角。" },
  realm_nascent: { speaker: "yinyue", text: "元嬰成矣！主人如今已是名動兩界的元嬰大修士，化神飛升指日可待！" },
  tribulation_start: { speaker: "yinyue", text: "天威壓頂！主人快看地面紫色雷環，施展神行步 [Shift] 或開啟金光護體 [4]！" },
  first_wings: { speaker: "yinyue", text: "這對左雷右風的雷鵬羽翼好生威風！穿行懸空七峰風環還能解鎖天鵬極速！" },
  first_array: { speaker: "hanli", text: "大庚劍陣，起！七十二道青竹劍絲，困敵於無形！" },
  first_thunder: { speaker: "hanli", text: "辟邪神雷專克天下陰魔邪煞，接我一擊九霄神雷！" },
  sky_trial_done: { speaker: "yinyue", text: "七道懸空御風靈環盡數貫穿！太古天鵬極速已融入風雷翅，飛行更勝流光！" },
};

// 5 Distinct Ascension Endings (including Secret True Ending & Starry Sea Sovereign!)
export const ASCENSION_ENDINGS = {
  true_ascension: {
    id: "true_ascension",
    seal: "隱藏真結局 · 靈界雙仙",
    daoTitle: "太虛青竹道祖",
    headline: "靈界雙仙 · 凡人證道",
    couplet: "「七玄山村起微末，天南星海共長生；不負青竹不負卿！」",
    desc: "你遍歷天南黃楓與亂星海五島，集齊三界至寶、了卻厲飛雨故約與群芳心願，道心澄明無瑕！九霄飛升金橋貫通天地之際，南宮婉白衣踏月並肩而立，銀月天狼開道，紫靈與元瑤於星海遙舉清酒相送——凡人修仙，終證無上大道！",
  },
  starry_sovereign: {
    id: "starry_sovereign",
    seal: "星海結局 · 妙音同遊",
    daoTitle: "天星青竹巨擘",
    headline: "星海巨擘 · 妙音同遊",
    couplet: "「橫渡亂星壓六道，紫霧青竹共飛升。」",
    desc: "你以『厲飛雨』之名崛起亂星海，力挫溫天仁、算盡極陰與玄骨，並與紫靈仙子結成莫逆知己。化神破界之日，天星城百萬修士仰望青金劍光撕裂蒼穹，從此星海千載流傳青竹道祖與妙音仙子的絕世傳說！",
  },
  immortal_duo: {
    id: "immortal_duo",
    seal: "飛升結局 · 仙侶同途",
    daoTitle: "太虛青竹真君",
    headline: "仙侶同途 · 道心雙飛",
    couplet: "「凡人一步一印證大道，不負青竹不負卿。」",
    desc: "你集齊乾藍冰焰、虛天鼎與辟邪神雷珠三界至寶，道心圓融而不失凡人本色。九霄飛升天光降下之際，青竹蜂雲劍護道、風雷雙翼破界，南宮婉立誓靈界相逢，銀月隨伴身側，共赴萬載長生之約！",
  },
  cautious_master: {
    id: "cautious_master",
    seal: "飛升結局 · 謹慎老魔",
    daoTitle: "天南韓老魔",
    headline: "韓老魔 · 步步為營",
    couplet: "「無利不起早，出手必絕殺；笑看群雄爭鋒，唯我笑到飛升。」",
    desc: "從七玄門到黃楓血禁，再從亂星海到墜魔古淵，你始終謹守凡人本心、謀定而後動。暗藏七十二口青竹蜂雲劍、掌天瓶與虛天鼎，在無數強敵驚愕目光中從容渡劫，低調踏碎空間節點飛升靈界！",
  },
  sword_sovereign: {
    id: "sword_sovereign",
    seal: "飛升結局 · 劍破虛空",
    daoTitle: "九霄青竹劍尊",
    headline: "青竹劍尊 · 一劍破空",
    couplet: "「七十二口青竹劃破九霄，一劍斬斷人界樊籠！」",
    desc: "你以無上劍意橫掃血色禁地、亂星海與三大上古秘境，直面溫天仁、玄骨、血焰古魔與太古雷蛟毫無退意。化神大劫降臨之日，大庚劍陣引辟邪神雷反劈蒼穹，劍氣威震兩界百宗，傲然踏破虛空飛升靈界！",
  },
};

/**
 * Computes the active volume (1..7), concise objective text, and 3D world waypoint
 * directly from live Blood ABI v3 HUD telemetry + story chronicle flags.
 */
export function resolveStoryObjective(hud, chronicle) {
  const realm = Math.round(hud[7] || 0);
  const bossesSlain = Math.round(hud[23] || 0);
  const zone = Math.round(hud[150] || 0);
  const wave = Math.round(hud[151] || 0);
  const cleared = Math.round(hud[153] || 0);
  const herbs = Math.round(hud[21] || 0);
  const slain = Math.round(hud[22] || 0);
  const canBreak = (hud[24] || 0) >= 0.5;
  const sealsMask = Math.round(hud[HUD.DUNGEON_SEALS] || 0);
  const sealsBroken = ((sealsMask & 1) ? 1 : 0) + ((sealsMask & 2) ? 1 : 0) + ((sealsMask & 4) ? 1 : 0);
  const vol = Math.min(7, Math.max(1, chronicle.currentVolume || 1));
  const badge = t(`story.volBadge.${vol}`);

  // Inside a dungeon: guide toward breaking Spirit Seals -> wave clear -> exit portal
  if (zone >= 1 && zone <= 3) {
    if (wave >= 4) {
      return {
        vol,
        badge,
        zh: t("obj.dungeonDone"),
        waypoint: { ...STORY_COORDS.exitPortal, zone },
      };
    }
    const zBoss = zone === 1 ? CHARACTERS.xuangu.name : zone === 2 ? CHARACTERS.xueyan.name : CHARACTERS.leijiao.name;
    if (wave < 3 && sealsBroken < 3) {
      return {
        vol,
        badge,
        zh: t("obj.dungeonSeals", { broken: sealsBroken, wave: Math.max(1, wave) }),
        waypoint: { x: 0.0, z: -26.0, label: zBoss, zone },
      };
    }
    return {
      vol,
      badge,
      zh: wave >= 3 ? t("obj.dungeonBoss", { boss: zBoss }) : t("obj.dungeonWave", { wave: Math.max(1, wave) }),
      waypoint: { x: 0.0, z: -44.0, label: zBoss, zone },
    };
  }

  if (realm >= 9) {
    return {
      vol: 7,
      badge: t("story.volBadgeAscended"),
      zh: t("obj.ascended"),
      waypoint: null,
    };
  }

  if (vol === 1) {
    if (!chronicle.flags.talkedNangong && Math.round(hud[184] || 0) === 0 && slain < 2 && herbs < 2) {
      return { vol: 1, badge, zh: t("obj.v1.nangong"), waypoint: { ...STORY_COORDS.nangong } };
    }
    if (canBreak && realm < 3) {
      return { vol: 1, badge, zh: t("obj.v1.break"), waypoint: { ...STORY_COORDS.altar } };
    }
    if (bossesSlain === 0) {
      return { vol: 1, badge, zh: t("obj.v1.boss"), waypoint: { ...STORY_COORDS.bloodRidge } };
    }
    return { vol: 1, badge, zh: t("obj.v1.return"), waypoint: { ...STORY_COORDS.nangong } };
  }

  if (vol === 2) {
    // Vol. II: Travel north to Ancient Teleportation Ruins -> enter Starry Sea!
    return {
      vol: 2,
      badge,
      zh: zone === 5 ? t("obj.v2.arrived") : t("obj.v2.gate"),
      waypoint: zone === 5 ? { ...STORY_COORDS.starryCenter } : { ...STORY_COORDS.northernRuins },
    };
  }

  if (vol === 3) {
    // Vol. III: Meet Zi Ling in Starry Sea & defeat Wen Tianren / open Xu Tian Sea Gate
    if (zone !== 5) {
      return { vol: 3, badge, zh: t("obj.v3.toStarry"), waypoint: { ...STORY_COORDS.northernRuins } };
    }
    if (!chronicle.flags.talkedZiling) {
      return { vol: 3, badge, zh: t("obj.v3.ziling"), waypoint: { ...STORY_COORDS.starryCenter } };
    }
    if (!chronicle.flags.defeatedWen) {
      return { vol: 3, badge, zh: t("obj.v3.wen"), waypoint: { ...STORY_COORDS.starryWest } };
    }
    return { vol: 3, badge, zh: t("obj.v3.gate"), waypoint: { ...STORY_COORDS.starryNorth } };
  }

  if (vol === 4) {
    if ((cleared & 1) === 0) {
      return {
        vol: 4,
        badge,
        zh: t("obj.v4.enter"),
        waypoint: zone === 5 ? { ...STORY_COORDS.starryNorth } : { ...STORY_COORDS.portalFrost },
      };
    }
    return { vol: 4, badge, zh: t("obj.v4.next"), waypoint: { ...STORY_COORDS.portalAbyss } };
  }

  if (vol === 5) {
    if ((cleared & 2) === 0) {
      return { vol: 5, badge, zh: t("obj.v5.enter"), waypoint: { ...STORY_COORDS.portalAbyss } };
    }
    return { vol: 5, badge, zh: t("obj.v5.next"), waypoint: { ...STORY_COORDS.lihuayuan } };
  }

  if (vol === 6) {
    if ((cleared & 4) === 0) {
      return { vol: 6, badge, zh: t("obj.v6.enter"), waypoint: { ...STORY_COORDS.portalTomb } };
    }
    return { vol: 6, badge, zh: t("obj.v6.next"), waypoint: { ...STORY_COORDS.nangong } };
  }

  // Volume 7: Immortal Ascension
  if (canBreak) {
    return { vol: 7, badge, zh: t("obj.v7.break"), waypoint: { ...STORY_COORDS.altar } };
  }
  return { vol: 7, badge, zh: t("obj.v7.meditate"), waypoint: { ...STORY_COORDS.altar } };
}

/**
 * Generates contextual interactive Ink-Gold dialogue for ALL 7 interactable NPCs:
 * `lihuayuan`, `nangong`, `ziling`, `yuanyao`, `quhun`, `jiyin`, `lifeiyu`
 */
export function buildNpcConversation(npcId, hud, chronicle) {
  const vol = Math.min(7, Math.max(1, chronicle.currentVolume || 1));
  const realm = Math.round(hud[7] || 0);
  const ngStage = Math.min(3, Math.max(0, Math.round(hud[184] || 0)));
  const slain = Math.round(hud[22] || 0);
  const herbs = Math.round(hud[21] || 0);
  const bosses = Math.round(hud[23] || 0);
  const cleared = Math.round(hud[153] || 0);
  const sq = chronicle.sideQuests || {};
  const closeAct = { id: "close", style: "ghost", tag: t("npc.nangong.closeTag"), label: t("npc.nangong.closeLbl"), sub: t("npc.nangong.closeSub") };

  if (npcId === "lihuayuan") {
    const actions = [
      { id: "open_pavilion", style: "gold", tag: t("npc.elder.actPavTag"), label: t("npc.elder.actPavLbl"), sub: t("npc.elder.actPavSub") },
    ];
    if (vol >= 2) {
      actions.push({ id: "travel_starry_sea", style: "cautious", tag: t("npc.elder.actStarTag"), label: t("npc.elder.actStarLbl"), sub: t("npc.elder.actStarSub") });
    }
    actions.push({ id: "close", style: "ghost", tag: t("npc.elder.actCloseTag"), label: t("npc.elder.actCloseLbl"), sub: t("npc.elder.actCloseSub") });
    return {
      speaker: "lihuayuan",
      title: t("npc.elder.title", { vol: t(`story.volBadge.${vol}`) }),
      text: t(`npc.elder.v${vol}`),
      actions,
    };
  }

  if (npcId === "ziling") {
    const sqDone = Boolean(sq.sq_ziling);
    const wenDone = Boolean(chronicle.flags?.defeatedWen);
    const actions = [];
    if (!sqDone) {
      actions.push({ id: "complete_sq_ziling", style: "gold", tag: t("npc.ziling.sqTag"), label: t("npc.ziling.sqLbl"), sub: t("npc.ziling.sqSub") });
    }
    if (!wenDone) {
      actions.push({ id: "spawn_wen", style: "sword", tag: t("npc.ziling.wenTag"), label: t("npc.ziling.wenLbl"), sub: t("npc.ziling.wenSub") });
    } else if ((chronicle.bonds?.ziling || 0) < 3 && (cleared & 1) !== 0) {
      actions.push({ id: "bond_ziling", style: "gold", tag: t("npc.ziling.bondTag"), label: t("npc.ziling.bondLbl"), sub: t("npc.ziling.bondSub") });
    }
    actions.push({ id: "open_pavilion", style: "cautious", tag: t("npc.elder.actPavTag"), label: t("npc.ziling.pavLbl"), sub: t("npc.ziling.pavSub") });
    actions.push(closeAct);
    const quote = !sqDone
      ? t("npc.ziling.q0")
      : (!wenDone ? t("npc.ziling.q1") : t("npc.ziling.q2"));
    return { speaker: "ziling", title: t("npc.ziling.title"), text: quote, actions };
  }

  if (npcId === "yuanyao") {
    const sqDone = Boolean(sq.sq_yuanyao);
    const actions = [];
    if (!sqDone) {
      actions.push({ id: "complete_sq_yuanyao", style: "gold", tag: t("npc.yuanyao.sqTag"), label: t("npc.yuanyao.sqLbl"), sub: t("npc.yuanyao.sqSub") });
    }
    actions.push(closeAct);
    return {
      speaker: "yuanyao",
      title: t("npc.yuanyao.title"),
      text: sqDone ? t("npc.yuanyao.q1") : t("npc.yuanyao.q0"),
      actions,
    };
  }

  if (npcId === "quhun") {
    const sqDone = Boolean(sq.sq_quhun);
    const actions = [];
    if (!sqDone) {
      actions.push({ id: "complete_sq_quhun", style: "gold", tag: t("npc.quhun.sqTag"), label: t("npc.quhun.sqLbl"), sub: t("npc.quhun.sqSub") });
    }
    actions.push(closeAct);
    return {
      speaker: "quhun",
      title: t("npc.quhun.title"),
      text: sqDone ? t("npc.quhun.q1") : t("npc.quhun.q0"),
      actions,
    };
  }

  if (npcId === "lifeiyu") {
    const sqDone = Boolean(sq.sq_lifeiyu);
    const actions = [];
    if (!sqDone) {
      actions.push({ id: "complete_sq_lifeiyu", style: "gold", tag: t("npc.lifeiyu.sqTag"), label: t("npc.lifeiyu.sqLbl"), sub: t("npc.lifeiyu.sqSub") });
    }
    actions.push(closeAct);
    return {
      speaker: "lifeiyu",
      title: t("npc.lifeiyu.title"),
      text: sqDone ? t("npc.lifeiyu.q1") : t("npc.lifeiyu.q0"),
      actions,
    };
  }

  if (npcId === "jiyin") {
    const sqDone = Boolean(sq.sq_jiyin);
    const actions = [];
    if (!sqDone) {
      actions.push({ id: "jiyin_truce", style: "cautious", tag: t("npc.jiyin.truceTag"), label: t("npc.jiyin.truceLbl"), sub: t("npc.jiyin.truceSub") });
      actions.push({ id: "jiyin_fight", style: "sword", tag: t("npc.jiyin.fightTag"), label: t("npc.jiyin.fightLbl"), sub: t("npc.jiyin.fightSub") });
    } else if (!chronicle.flags?.defeatedJiyin) {
      actions.push({ id: "jiyin_fight", style: "sword", tag: t("npc.jiyin.fightTag"), label: t("npc.jiyin.rematchLbl"), sub: t("npc.jiyin.fightSub") });
    }
    actions.push(closeAct);
    return {
      speaker: "jiyin",
      title: t("npc.jiyin.title"),
      text: sqDone ? t("npc.jiyin.q1") : t("npc.jiyin.q0"),
      actions,
    };
  }

  // 南宮婉 (nangong)
  const canClaim =
    ngStage === 0 ||
    (ngStage === 1 && (slain >= 2 || herbs >= 2 || realm >= 1)) ||
    (ngStage === 2 && (realm >= 3 || bosses >= 1 || cleared > 0));
  const actions = [];
  let quote = "";
  if (ngStage <= 2) {
    quote = t(`npc.nangong.s${ngStage}.q`);
    actions.push({
      id: "claim_nangong",
      style: canClaim ? "gold" : "disabled",
      tag: t(`npc.nangong.s${ngStage}.tag`),
      disabled: !canClaim,
      label: t(`npc.nangong.s${ngStage}.btn`),
      sub: canClaim ? t(`npc.nangong.s${ngStage}.sub`) : t("npc.nangong.unmet", { req: t(`npc.nangong.s${ngStage}.req`) }),
    });
  } else {
    quote = vol >= 7 ? t("npc.nangong.s3.q5") : t("npc.nangong.s3.q");
    if ((chronicle.bonds?.nangong || 0) < 3 && cleared >= 1) {
      actions.push({ id: "bond_nangong", style: "gold", tag: t("npc.nangong.bondTag"), label: t("npc.nangong.bondLbl"), sub: t("npc.nangong.bondSub") });
    }
  }
  actions.push(closeAct);
  return {
    speaker: "nangong",
    title: t("npc.nangong.title", { stage: Math.min(3, ngStage) }),
    text: quote,
    actions,
  };
}

export function resolveAscensionEnding(hud, chronicle) {
  const cleared = Math.round(hud[153] || 0);
  const clearCount = ((cleared & 1) ? 1 : 0) + ((cleared & 2) ? 1 : 0) + ((cleared & 4) ? 1 : 0);
  const ngStage = Math.round(hud[184] || 0);
  const c = chronicle.dao?.cautious || 0;
  const s = chronicle.dao?.sword || 0;
  const bond = chronicle.dao?.bond || 0;
  const sqDoneCount = Object.values(chronicle.sideQuests || {}).filter(Boolean).length;
  const bonds = chronicle.bonds || {};
  const maxedBonds = ["nangong", "yinyue", "ziling"].filter((k) => (bonds[k] || 0) >= 3).length;

  // 1. Secret True Ending: All 3 Dungeons + >=2 Maxed Bonds + >=4 Side Quests!
  if (clearCount >= 3 && maxedBonds >= 2 && sqDoneCount >= 4) {
    return ASCENSION_ENDINGS.true_ascension;
  }
  // 2. Starry Sea Sovereign Ending: Starry Sea Zi Ling quest & bond maxed
  if ((bonds.ziling || 0) >= 3 && chronicle.sideQuests?.sq_ziling && clearCount >= 2) {
    return ASCENSION_ENDINGS.starry_sovereign;
  }
  // 3. Immortal Duo Ending
  if ((clearCount >= 3 && (ngStage >= 2 || bond >= 2)) || (clearCount >= 2 && Math.abs(c - s) <= 1 && bond >= 1)) {
    return ASCENSION_ENDINGS.immortal_duo;
  }
  // 4. Cautious Master vs Sword Sovereign
  if (c > s) return ASCENSION_ENDINGS.cautious_master;
  return ASCENSION_ENDINGS.sword_sovereign;
}

// Snapshot canonical zh-TW baseline and register in-place multi-locale overlay applier
const BASE_STORY_SNAPSHOT = JSON.parse(JSON.stringify({
  coords: STORY_COORDS,
  characters: CHARACTERS,
  volumes: STORY_VOLUMES,
  sideQuests: SIDE_QUESTS,
  bonds: COMPANION_BONDS,
  scenes: STORY_SCENES,
  slips: JADE_SLIPS,
  steles: ANCIENT_STELES,
  whispers: STORY_WHISPERS,
  endings: ASCENSION_ENDINGS,
}));

function applyStoryLocale(patch) {
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.coords)) {
    if (STORY_COORDS[k]) STORY_COORDS[k].label = v.label;
  }
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.characters)) {
    if (CHARACTERS[k]) Object.assign(CHARACTERS[k], v);
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.volumes.length; i++) {
    if (STORY_VOLUMES[i]) Object.assign(STORY_VOLUMES[i], JSON.parse(JSON.stringify(BASE_STORY_SNAPSHOT.volumes[i])));
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.sideQuests.length; i++) {
    if (SIDE_QUESTS[i]) Object.assign(SIDE_QUESTS[i], JSON.parse(JSON.stringify(BASE_STORY_SNAPSHOT.sideQuests[i])));
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.bonds.length; i++) {
    if (COMPANION_BONDS[i]) Object.assign(COMPANION_BONDS[i], JSON.parse(JSON.stringify(BASE_STORY_SNAPSHOT.bonds[i])));
  }
  for (const [sid, sc] of Object.entries(BASE_STORY_SNAPSHOT.scenes)) {
    if (!STORY_SCENES[sid]) continue;
    STORY_SCENES[sid].title = sc.title;
    sc.lines.forEach((ln, idx) => {
      if (STORY_SCENES[sid].lines[idx]) STORY_SCENES[sid].lines[idx].text = ln.text;
    });
    if (Array.isArray(sc.choices) && Array.isArray(STORY_SCENES[sid].choices)) {
      sc.choices.forEach((ch, idx) => {
        const dst = STORY_SCENES[sid].choices[idx];
        if (!dst) return;
        dst.tag = ch.tag;
        dst.label = ch.label;
        dst.effectText = ch.effectText;
        if (ch.reply && dst.reply) dst.reply.text = ch.reply.text;
      });
    }
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.slips.length; i++) {
    if (JADE_SLIPS[i]) Object.assign(JADE_SLIPS[i], BASE_STORY_SNAPSHOT.slips[i]);
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.steles.length; i++) {
    if (ANCIENT_STELES[i]) Object.assign(ANCIENT_STELES[i], BASE_STORY_SNAPSHOT.steles[i]);
  }
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.whispers)) {
    if (STORY_WHISPERS[k]) STORY_WHISPERS[k].text = v.text;
  }
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.endings)) {
    if (ASCENSION_ENDINGS[k]) Object.assign(ASCENSION_ENDINGS[k], v);
  }

  if (!patch) return;

  if (patch.coords) {
    for (const [k, label] of Object.entries(patch.coords)) {
      if (STORY_COORDS[k]) STORY_COORDS[k].label = label;
    }
  }
  if (patch.characters) {
    for (const [k, ch] of Object.entries(patch.characters)) {
      if (CHARACTERS[k]) Object.assign(CHARACTERS[k], ch);
    }
  }
  if (Array.isArray(patch.volumes)) {
    patch.volumes.forEach((v, i) => {
      if (STORY_VOLUMES[i]) Object.assign(STORY_VOLUMES[i], v);
    });
  }
  if (Array.isArray(patch.sideQuests)) {
    patch.sideQuests.forEach((q, i) => {
      if (SIDE_QUESTS[i]) Object.assign(SIDE_QUESTS[i], q);
    });
  }
  if (Array.isArray(patch.bonds)) {
    patch.bonds.forEach((b, i) => {
      if (COMPANION_BONDS[i]) Object.assign(COMPANION_BONDS[i], b);
    });
  }
  if (patch.scenes) {
    for (const [sid, sc] of Object.entries(patch.scenes)) {
      const dst = STORY_SCENES[sid];
      if (!dst) continue;
      if (sc.title) dst.title = sc.title;
      if (Array.isArray(sc.lines)) {
        sc.lines.forEach((txt, idx) => {
          if (dst.lines[idx]) dst.lines[idx].text = txt;
        });
      }
      if (Array.isArray(sc.choices) && Array.isArray(dst.choices)) {
        sc.choices.forEach((ch, idx) => {
          const dc = dst.choices[idx];
          if (!dc) return;
          if (ch.tag) dc.tag = ch.tag;
          if (ch.label) dc.label = ch.label;
          if (ch.effectText) dc.effectText = ch.effectText;
          if (ch.reply && dc.reply) dc.reply.text = ch.reply;
        });
      }
    }
  }
  if (Array.isArray(patch.slips)) {
    patch.slips.forEach((sl, i) => {
      if (JADE_SLIPS[i]) Object.assign(JADE_SLIPS[i], sl);
    });
  }
  if (Array.isArray(patch.steles)) {
    patch.steles.forEach((st, i) => {
      if (ANCIENT_STELES[i]) Object.assign(ANCIENT_STELES[i], st);
    });
  }
  if (patch.whispers) {
    for (const [k, text] of Object.entries(patch.whispers)) {
      if (STORY_WHISPERS[k]) STORY_WHISPERS[k].text = text;
    }
  }
  if (patch.endings) {
    for (const [k, ed] of Object.entries(patch.endings)) {
      if (ASCENSION_ENDINGS[k]) Object.assign(ASCENSION_ENDINGS[k], ed);
    }
  }
}

registerStoryApplier(applyStoryLocale);
