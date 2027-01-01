// 《凡人修仙傳 · 黃楓血禁》 五卷原著主線劇本、水墨鎏金人物立繪、古修玉簡與三重飛升結局
// 100% 離線內建，零外部 CDN 依賴
import { t, registerStoryApplier } from "./i18n.js";

export const STORY_STORAGE_KEY = "fanren_story_chronicle_v1";

// Exact 3D Overworld landmark coordinates matching src/terrain.blood & src/world.blood
export const STORY_COORDS = {
  altar: { x: 0.0, z: 0.0, label: "太極靈台" },
  nangong: { x: 5.4, z: -3.8, label: "南宮婉" },
  lihuayuan: { x: -5.4, z: -22.2, label: "李化元師尊" },
  bloodRidge: { x: -34.0, z: -6.0, label: "血色禁地・墨蛟王" },
  portalFrost: { x: 17.5, z: -15.5, label: "虛天冰殿傳送陣" },
  portalAbyss: { x: -20.5, z: 15.5, label: "墜魔古淵傳送陣" },
  portalTomb: { x: -15.5, z: -22.5, label: "九霄劍塚傳送陣" },
  herbGlen: { x: 8.0, z: 34.0, label: "千年靈草谷" },
  exitPortal: { x: 20.0, z: 42.0, label: "秘境歸返陣" },
};

// High-resolution offline 3D Donghua half-body WebP portraits (540x720 in web/assets/portraits/)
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
    bio: "黃楓谷結丹長老，韓立入門授業恩師。性情豪爽護短，通曉煉丹鍛寶與天南各派古史秘聞。",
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
    bio: "原本棲身古寶中的銀髮妖狐器靈，靈智超凡、博覽上古奇聞；其身世竟與墜魔谷古魔界有著千絲萬縷之謎。",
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
    title: "血色禁地",
    en: "Act I · Blood Forbidden Trial",
    couplet: ["黃楓初試青竹鋒", "血禁深處遇霓裳"],
    accent: "#59d4b0",
    summary: "奉李化元師尊之命入黃楓血禁採藥試煉，於太極靈台初逢掩月宗南宮婉，力破西方墨蛟王並踏出築基大道。",
    awakening: "築基道基共鳴 · 開啟虛天冰殿指引",
    openingSceneId: "v1_intro",
    climaxSceneId: "v1_climax",
  },
  {
    vol: 2,
    numeral: "第二卷",
    title: "虛天奪寶",
    en: "Act II · Xu Tian Frost Palace",
    couplet: ["亂星寒殿玄骨謀", "銀月蘇醒乾藍焰"],
    accent: "#6ad6ff",
    summary: "循東側古傳送陣踏入虛天冰殿，識破玄骨寒驪算計、奪取至寶乾藍冰焰，喚醒天狼器靈「銀月」常伴左右。",
    awakening: "喚醒靈獸【銀月】全時傳音 · 乾藍冰焰真名共鳴",
    openingSceneId: "v2_intro",
    climaxSceneId: "v2_climax",
  },
  {
    vol: 3,
    numeral: "第三卷",
    title: "墜魔古淵",
    en: "Act III · Fallen Demon Abyss",
    couplet: ["古淵血焰鎖虛天", "雷鵬雙翼破萬魔"],
    accent: "#ff6e54",
    summary: "隨銀月追查上古魔氣深入墜魔古淵，斬殺血焰魔君、收服虛天鼎，並以古淵雷鵬遺羽引動風雷翅進階。",
    awakening: "虛天鼎真名共鳴 · 【風雷翅】自動進階 Lv+1",
    openingSceneId: "v3_intro",
    climaxSceneId: "v3_climax",
  },
  {
    vol: 4,
    numeral: "第四卷",
    title: "九霄雷劫",
    en: "Act IV · Nine-Heavens Sword Tomb",
    couplet: ["萬劍長眠辟邪雷", "元嬰問心立靈約"],
    accent: "#f3d27d",
    summary: "遠征上古九霄劍塚，以大庚劍陣折服太古雷蛟、奪取辟邪神雷珠，歸返黃楓谷與南宮婉共立靈界重逢之約。",
    awakening: "【青竹蜂雲劍】自動進階 Lv+1 · 辟邪神雷護劫共鳴",
    openingSceneId: "v4_intro",
    climaxSceneId: "v4_climax",
  },
  {
    vol: 5,
    numeral: "第五卷",
    title: "化神飛升",
    en: "Act V · Immortal Ascension",
    couplet: ["凡人一劍斬天劫", "破界飛升入靈途"],
    accent: "#ffe699",
    summary: "三界法寶齊聚、元嬰圓滿。拜別李化元師尊，攜南宮婉之諾與銀月護道，引動九霄化神天劫，破界飛升靈界！",
    awakening: "依道心傾向與仙緣解鎖三重專屬飛升結局與道號",
    openingSceneId: "v5_intro",
    climaxSceneId: null,
  },
];

// Reward bitflags matching grant_story_reward in src/cultivation.blood:
// bit0 (1) = awaken Silver Moon, bit1 (2) = trib_ward, bit2 (4) = wings_tier+1,
// bit3 (8) = sword_tier+1, bit4 (16) = full HP/Qi restore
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
        text: "弟子謹記師尊提點。禁地之中魔修窺伺、太古墨蛟盤踞，我必先採靈草以掌天瓶淬煉修為，絕不打無把握之仗。",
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
        text: "南宮道友過譽了。墨蛟雖伏誅，但血禁煞氣未散，而且我察覺東北山坳有一道古傳送陣正隱隱震動——莫非是上古「虛天殿」氣息？",
      },
      {
        speaker: "nangong",
        text: "你神識果然敏銳！那處古陣通往「虛天冰殿」，傳聞藏有天南至寶『乾藍冰焰』。禁地餘煞正朝此聚攏，你打算如何應對？",
      },
    ],
    choices: [
      {
        id: "v1_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「暗佈青竹陣收斂妖丹與靈草，避開魔道耳目再赴虛天。」",
        effectText: "謹慎 +2 · 靈石 +35 · 藥材 +2 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 35, herbs: 2, xp: 45, pHeal: 1, pBreak: 1, pFury: 0, flags: 16 },
        reply: {
          speaker: "nangong",
          text: "你這份冷靜老練，倒真不像個初入仙途的弟子……好，這枚築基丹你收下，待虛天殿事了，我們太極靈台再敘。",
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
          text: "……多謝韓道友相護。此番血禁之緣我南宮婉記下了，前路兇險，切記保重自身，我在靈台候你凱旋。",
        },
      },
    ],
    nextVolume: 2,
  },

  v2_intro: {
    id: "v2_intro",
    vol: 2,
    title: "寒門啟封 · 虛天奪寶",
    showChapterCard: true,
    lines: [
      {
        speaker: "hanli",
        text: "東北方古石門寒霧沖霄，正是通往「虛天冰殿」的空間節點。羅盤上已浮現金蓮指引，看來該去會一會這亂星海秘境了。",
      },
      {
        speaker: "yinyue",
        text: "（一縷微弱卻清冷的神識忽自古寶深處傳來）……咦？這少年體內既有掌天靈韻，又有雷竹劍氣？若能踏入虛天冰殿破開玄骨冰封，妾身或可重見天日……",
      },
      {
        speaker: "hanli",
        text: "誰在神識傳音？！……莫非是藏於秘寶中的上古器靈？既如此，虛天冰殿走一遭，是福是禍一看便知。",
      },
    ],
    choices: null,
  },

  v2_climax: {
    id: "v2_climax",
    vol: 2,
    title: "乾藍易主 · 銀月蘇醒",
    showChapterCard: false,
    lines: [
      {
        speaker: "xuangu",
        text: "咳……好狠辣的小輩！竟敢奪我玄骨苦心謀劃百年的『乾藍冰焰』！你難道不怕極陰老怪與古魔清算嗎？",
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
        id: "v2_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「虛與委蛇套出虛天鼎下落，再以乾藍冰焰徹底煉化玄骨殘魂！」",
        effectText: "謹慎 +2 · 喚醒【銀月】· 靈石 +55 · 藥材 +3 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 55, herbs: 3, xp: 60, pHeal: 0, pBreak: 1, pFury: 0, flags: 1 | 16 },
        reply: {
          speaker: "yinyue",
          text: "主人果然滴水不漏！玄骨臨滅前洩露的秘密我都記下了——真正的「虛天鼎」與古魔異動，正藏在西南方『墜魔古淵』！",
        },
      },
      {
        id: "v2_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「廢話少說，一劍斬絕玄骨陰謀，乾藍冰焰歸我所有！」",
        effectText: "劍心 +2 · 喚醒【銀月】· 修為 +150 · 狂暴丹 ×1",
        dao: { cautious: 0, sword: 2 },
        reward: { stones: 45, herbs: 1, xp: 150, pHeal: 0, pBreak: 0, pFury: 1, flags: 1 | 16 },
        reply: {
          speaker: "yinyue",
          text: "好凌厲的一劍！玄骨魂飛魄散，乾藍冰焰也已認主。主人且聽我感應——西南方『墜魔古淵』似乎正傳來令我血脈悸動的古魔氣息……",
        },
      },
    ],
    nextVolume: 3,
  },

  v3_intro: {
    id: "v3_intro",
    vol: 3,
    title: "古淵魔湧 · 墜魔尋鼎",
    showChapterCard: true,
    lines: [
      {
        speaker: "yinyue",
        text: "主人，西南方「墜魔古淵」的空間裂縫正在擴張！我能聞到上古血焰魔君的氣息……還有，傳說中的通天靈寶「虛天鼎」就在古淵深處！",
      },
      {
        speaker: "hanli",
        text: "墜魔谷曾是上古修士與靈界古魔決戰之地，兇險遠勝虛天殿。不過若能取得虛天鼎鎮壓氣海，更能煉製雙倍靈丹，此行勢在必行。",
      },
      {
        speaker: "yinyue",
        text: "古淵裡還殘留著太古雷鵬的真羽氣息，也許能讓主人背後的「風雷翅」更進一步！我會隨時在神識裡提醒主人閃避魔君殺招。",
      },
    ],
    choices: null,
  },

  v3_climax: {
    id: "v3_climax",
    vol: 3,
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
        id: "v3_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「我以虛天鼎穩固主僕神識禁制；只要你無害我之心，過往既往不咎。」",
        effectText: "謹慎 +2 · 【風雷翅】Lv+1 · 護劫靈盾 · 靈石 +65 · 築基丹 ×1",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 65, herbs: 2, xp: 80, pHeal: 0, pBreak: 1, pFury: 0, flags: 2 | 4 | 16 },
        reply: {
          speaker: "yinyue",
          text: "主人果然還是那個步步謹慎的韓立……這樣也好，銀月心服口服。聽！黃楓古閣北側忽起萬劍長鳴，似有大機緣出世！",
        },
      },
      {
        id: "v3_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「前塵既散，何必執著分魂之說？你既與我並肩殺出古淵，便是道友！」",
        effectText: "劍心 +2 · 羈絆 +1 · 【風雷翅】Lv+1 · 修為 +180 · 狂暴丹 ×2",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 60, herbs: 1, xp: 180, pHeal: 0, pBreak: 0, pFury: 2, flags: 4 | 16 },
        reply: {
          speaker: "yinyue",
          text: "……謝謝你，韓立。能遇見你這位道友，是銀月萬載以來最不悔的事。快看北邊——「九霄劍塚」的古門正為你的青竹蜂雲劍而開！",
        },
      },
    ],
    nextVolume: 4,
  },

  v4_intro: {
    id: "v4_intro",
    vol: 4,
    title: "萬劍長眠 · 九霄雷考",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "韓立！你竟連虛天鼎都收入囊中，修為一日千里，連為師都快看不透你了！西北方「九霄劍塚」感應到你的劍氣，封印已徹底敞開。",
      },
      {
        speaker: "hanli",
        text: "師尊，據古修玉簡記載，九霄劍塚由「太古雷蛟」鎮守，其內藏有可抵禦半數天劫威力的【辟邪神雷珠】。",
      },
      {
        speaker: "lihuayuan",
        text: "不錯！元嬰以上每一步皆逆天而行。取回辟邪神雷珠，將你的青竹蜂雲劍淬至極境，便真正擁有叩開靈界之門的資格！",
      },
    ],
    choices: null,
  },

  v4_climax: {
    id: "v4_climax",
    vol: 4,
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
        id: "v4_climax_cautious",
        style: "cautious",
        tag: "謀",
        label: "「隱鋒藏拙，丹藥法寶皆備至萬全，步步穩健方能踏碎界壁！」",
        effectText: "謹慎 +2 · 【青竹蜂雲劍】Lv+1 · 護劫靈盾 · 靈石 +90 · 丹藥 ×4",
        dao: { cautious: 2, sword: 0 },
        reward: { stones: 90, herbs: 3, xp: 120, pHeal: 2, pBreak: 2, pFury: 0, flags: 2 | 8 | 16 },
        reply: {
          speaker: "nangong",
          text: "這便是你一以貫之的凡人大道。無論何時飛升靈界，記得你我太極靈台之約——若你先登靈界，切莫忘了尋我。",
        },
      },
      {
        id: "v4_climax_sword",
        style: "sword",
        tag: "劍",
        label: "「七十二口青竹劍已成，縱是九重化神天劫，我亦一劍斬破！」",
        effectText: "劍心 +2 · 南宮羈絆 +1 · 【青竹蜂雲劍】Lv+1 · 修為 +260 · 狂暴丹 ×2",
        dao: { cautious: 0, sword: 2, bond: 1 },
        reward: { stones: 80, herbs: 2, xp: 260, pHeal: 0, pBreak: 0, pFury: 2, flags: 8 | 16 },
        reply: {
          speaker: "nangong",
          text: "好一個一劍斬破天劫！有你這句承諾，南宮婉定在靈界等你重逢。去吧，去迎接屬於你的化神飛升！",
        },
      },
    ],
    nextVolume: 5,
  },

  v5_intro: {
    id: "v5_intro",
    vol: 5,
    title: "天劫臨頂 · 破界飛升",
    showChapterCard: true,
    lines: [
      {
        speaker: "lihuayuan",
        text: "三界至寶齊聚一身，黃楓谷千年以來，從未出過你這般驚艷的化神種子！去吧韓立，太極靈台靈脈正沸騰，隨時可沖破最後一道天劫！",
      },
      {
        speaker: "yinyue",
        text: "主人，銀月已將月華靈力催至極致；南宮姐姐也在靈台為你護法。待修為圓滿按下突破 [B]，咱們便一起闖過九霄雷劫、直入靈界！",
      },
      {
        speaker: "hanli",
        text: "從七玄門一介山村凡人，走到今日叩問九霄……這一戰，為恩師、為道侶、更為凡人逆天改命的本心！",
      },
    ],
    choices: null,
  },
};

// 8 Collectible Ancient Jade Slips mapped 1-to-1 to the 8 Overworld Spirit Chests (bitmask 0..7)
export const JADE_SLIPS = [
  {
    id: 0,
    title: "《七玄門・墨居仁殘卷》",
    location: "竹湖古橋畔",
    body: "「神手谷七載學醫，方知世間哪有白來仙緣。墨老奪舍一役教會我的第一條鐵律：人心險惡甚於妖獸，凡事必留後手。」",
  },
  {
    id: 1,
    title: "《掌天瓶・星光綠液考》",
    location: "翡翠靈池畔",
    body: "「墨綠小瓶夜吸星月精華，七日凝成一滴參天造化露。滴於凡草可催百年靈韻，乃韓立得以偽靈根逆轉乾坤的最大隱秘。」",
  },
  {
    id: 2,
    title: "《金雷竹與大庚劍陣》",
    location: "黃楓古閣側",
    body: "「取萬年金雷竹煉製七十二口青竹蜂雲劍，佐以大庚劍陣與青磐魔功，陣成之日萬道劍絲化絲成網，同階魔修莫敢櫻鋒。」",
  },
  {
    id: 3,
    title: "《掩月霓裳・素女輪迴》",
    location: "太極靈林間",
    body: "「血色禁地共抗墨蛟，一縷素女輪迴氣牽起百年紅線。任憑亂星海風浪翻湧，唯獨掩月那抹月色始終留在心底。」",
  },
  {
    id: 4,
    title: "《太古雷鵬・風雷翅遺羽》",
    location: "懸空仙山東峰",
    body: "「取天鵬真羽與辟邪金雷淬骨，左翼引九霄電弧、右翼捲蒼穹罡風；展開之時化作雷遁瞬閃，元嬰老怪亦難追其影。」",
  },
  {
    id: 5,
    title: "《虛天殿・乾藍冰焰錄》",
    location: "懸空仙山西峰",
    body: "「亂星海三百年一開虛天殿，正魔齊聚勾心鬥角。乾藍冰焰冷冽刺骨，可凍元嬰、碎法寶，唯深謀遠慮者方得全身而退。」",
  },
  {
    id: 6,
    title: "《墜魔谷・靈界古魔紀》",
    location: "懸空仙山北峰",
    body: "「上古一役靈界古魔撕裂蒼穹，先賢以虛天鼎鎮封魔淵。殘魂化作銀髮靈狐沉眠古寶，靜候有緣人重續前緣。」",
  },
  {
    id: 7,
    title: "《空間節點・飛升靈界卷》",
    location: "懸空仙山主峰",
    body: "「化神非是終點，而是跳出人界樊籠之始。唯有集齊護劫秘寶、凝練無瑕道心，方能在虛空亂流中安渡飛升之門。」",
  },
];

// Non-blocking real-time Spiritual-Sense Transmissions during exploration & boss fights
export const STORY_WHISPERS = {
  enter_frost: { speaker: "yinyue", text: "寒氣刺骨……主人小心，此處便是「虛天冰殿」，玄骨老怪的乾藍冰焰就在北方高台！" },
  enter_abyss: { speaker: "yinyue", text: "古淵魔氣好重！虛天鼎與血焰魔君皆在此地，善用風雷瞬閃 [Shift] 避開火隕陣！" },
  enter_tomb: { speaker: "hanli", text: "萬劍齊鳴……這便是九霄劍塚。青竹蜂雲劍正與辟邪神雷共鳴，來吧！" },
  boss_awaken_1: { speaker: "mojiaowang", text: "嘶——！小小黃楓谷煉氣弟子，也敢踏足本王的血色禁地？成為我血煞養分吧！" },
  boss_awaken_2: { speaker: "xuangu", text: "桀桀桀……又來一個貪圖虛天至寶的後輩！且試試本座的乾藍冰煞！" },
  boss_awaken_3: { speaker: "xueyan", text: "哈哈哈哈！人界螻蟻竟敢闖入墜魔古淵，正好以你元神祭我血焰魔火！" },
  boss_awaken_4: { speaker: "leijiao", text: "昂——！欲取辟邪神雷珠者，先接下本尊九霄真雷三千道！" },
  boss_phase2_1: { speaker: "mojiaowang", text: "可惡！竟能傷我墨鱗——血禁妖域，給我徹底狂暴吧！" },
  boss_phase2_2: { speaker: "xuangu", text: "小輩逼我至此！乾藍冰焰・萬里冰封，凍碎你的元神！" },
  boss_phase2_3: { speaker: "xueyan", text: "古魔真身覺醒！墜魔火隕降世，看你這凡人往哪裡逃！" },
  boss_phase2_4: { speaker: "leijiao", text: "好強的劍意！那便讓太古真雷徹底降臨，試你化神道心！" },
  boss_slain_1: { speaker: "hanli", text: "墨蛟王終於伏誅！這顆太古妖丹煞氣醇厚，收好莫要浪費。" },
  boss_slain_2: { speaker: "yinyue", text: "乾藍冰焰到手了！玄骨再也興不起風浪，咱們可從南門歸返黃楓谷。" },
  boss_slain_3: { speaker: "yinyue", text: "虛天鼎鎮壓魔淵！古魔已滅，煉丹與護體威能皆已大漲！" },
  boss_slain_4: { speaker: "hanli", text: "辟邪神雷珠歸位！九霄天劫之下，我已有五成以上把握全身而退。" },
  realm_foundation: { speaker: "lihuayuan", text: "好！成功跨過築基天劫！從今日起御劍破空，才算真正踏入仙途！" },
  realm_core: { speaker: "nangong", text: "韓道友竟已凝結金丹！這般破境速度，放眼整個天南也是鳳毛麟角。" },
  realm_nascent: { speaker: "yinyue", text: "元嬰成矣！主人如今已是天南頂尖大修士，化神飛升指日可待！" },
  tribulation_start: { speaker: "yinyue", text: "天威壓頂！主人快看地面紫色雷環，施展神行步 [Shift] 或開啟金光護體 [4]！" },
  first_wings: { speaker: "yinyue", text: "這對左雷右風的雷鵬羽翼好生威風！施展神行步即可觸發雷遁瞬閃！" },
  first_array: { speaker: "hanli", text: "大庚劍陣，起！七十二道青竹劍絲，困敵於無形！" },
  first_thunder: { speaker: "hanli", text: "辟邪神雷專克天下陰魔邪煞，接我一擊九霄神雷！" },
};

// Three distinct Ascension Endings based on Dao-Heart (cautious vs sword) & narrative completion
export const ASCENSION_ENDINGS = {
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
    desc: "從七玄門到黃楓血禁，再從虛天冰殿到墜魔古淵，你始終謹守凡人本心、謀定而後動。暗藏七十二口青竹蜂雲劍、掌天瓶與虛天鼎，在無數強敵驚愕目光中從容渡劫，低調踏碎空間節點飛升靈界！",
  },
  sword_sovereign: {
    id: "sword_sovereign",
    seal: "飛升結局 · 劍破虛空",
    daoTitle: "九霄青竹劍尊",
    headline: "青竹劍尊 · 一劍破空",
    couplet: "「七十二口青竹劃破九霄，一劍斬斷人界樊籠！」",
    desc: "你以無上劍意橫掃血色禁地與三大上古秘境，直面玄骨、血焰古魔與太古雷蛟毫無退意。化神大劫降臨之日，大庚劍陣引辟邪神雷反劈蒼穹，劍氣威震天南百宗，傲然踏破虛空飛升靈界！",
  },
};

/**
 * Computes the active volume (1..5), concise objective text, and 3D world waypoint
 * directly from live Blood HUD telemetry + story chronicle flags.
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
  const vol = Math.min(5, Math.max(1, chronicle.currentVolume || 1));
  const badge = t(`story.volBadge.${vol}`);

  // Inside a dungeon: always guide toward wave clear -> exit portal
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
    return {
      vol,
      badge,
      zh: wave >= 3 ? t("obj.dungeonBoss", { boss: zBoss }) : t("obj.dungeonWave", { wave: Math.max(1, wave) }),
      waypoint: { x: 0.0, z: -44.0, label: zBoss, zone },
    };
  }

  if (realm >= 9) {
    return {
      vol: 5,
      badge: t("story.volBadgeAscended"),
      zh: t("obj.ascended"),
      waypoint: null,
    };
  }

  if (vol === 1) {
    if (!chronicle.flags.talkedNangong && Math.round(hud[184] || 0) === 0 && slain < 2 && herbs < 2) {
      return {
        vol: 1,
        badge: t("story.volBadge.1"),
        zh: t("obj.v1.nangong"),
        waypoint: { ...STORY_COORDS.nangong, zone: 0 },
      };
    }
    if (canBreak && realm < 3) {
      return {
        vol: 1,
        badge: t("story.volBadge.1"),
        zh: t("obj.v1.break"),
        waypoint: { ...STORY_COORDS.altar, zone: 0 },
      };
    }
    if (bossesSlain === 0) {
      return {
        vol: 1,
        badge: t("story.volBadge.1"),
        zh: t("obj.v1.boss"),
        waypoint: { ...STORY_COORDS.bloodRidge, zone: 0 },
      };
    }
    return {
      vol: 1,
      badge: t("story.volBadge.1"),
      zh: t("obj.v1.return"),
      waypoint: { ...STORY_COORDS.nangong, zone: 0 },
    };
  }

  if (vol === 2) {
    if ((cleared & 1) === 0) {
      return {
        vol: 2,
        badge: t("story.volBadge.2"),
        zh: t("obj.v2.enter"),
        waypoint: { ...STORY_COORDS.portalFrost, zone: 0 },
      };
    }
    return {
      vol: 2,
      badge: t("story.volBadge.2"),
      zh: t("obj.v2.next"),
      waypoint: { ...STORY_COORDS.portalAbyss, zone: 0 },
    };
  }

  if (vol === 3) {
    if ((cleared & 2) === 0) {
      return {
        vol: 3,
        badge: t("story.volBadge.3"),
        zh: t("obj.v3.enter"),
        waypoint: { ...STORY_COORDS.portalAbyss, zone: 0 },
      };
    }
    return {
      vol: 3,
      badge: t("story.volBadge.3"),
      zh: t("obj.v3.next"),
      waypoint: { ...STORY_COORDS.lihuayuan, zone: 0 },
    };
  }

  if (vol === 4) {
    if ((cleared & 4) === 0) {
      return {
        vol: 4,
        badge: t("story.volBadge.4"),
        zh: t("obj.v4.enter"),
        waypoint: { ...STORY_COORDS.portalTomb, zone: 0 },
      };
    }
    return {
      vol: 4,
      badge: t("story.volBadge.4"),
      zh: t("obj.v4.next"),
      waypoint: { ...STORY_COORDS.nangong, zone: 0 },
    };
  }

  // Volume 5: Immortal Ascension
  if (canBreak) {
    return {
      vol: 5,
      badge: t("story.volBadge.5"),
      zh: t("obj.v5.break"),
      waypoint: { ...STORY_COORDS.altar, zone: 0 },
    };
  }
  return {
    vol: 5,
    badge: t("story.volBadge.5"),
    zh: t("obj.v5.meditate"),
    waypoint: { ...STORY_COORDS.altar, zone: 0 },
  };
}

/**
 * Generates contextual interactive Ink-Gold dialogue when talking to 李化元師尊 (`elder`) or 南宮婉 (`nangong`).
 */
export function buildNpcConversation(npcId, hud, chronicle) {
  const vol = Math.min(5, Math.max(1, chronicle.currentVolume || 1));
  const realm = Math.round(hud[7] || 0);
  const ngStage = Math.min(3, Math.max(0, Math.round(hud[184] || 0)));
  const slain = Math.round(hud[22] || 0);
  const herbs = Math.round(hud[21] || 0);
  const bosses = Math.round(hud[23] || 0);
  const cleared = Math.round(hud[153] || 0);

  if (npcId === "lihuayuan") {
    return {
      speaker: "lihuayuan",
      title: t("npc.elder.title", { vol: t(`story.volBadge.${vol}`) }),
      text: t(`npc.elder.v${vol}`),
      actions: [
        { id: "open_pavilion", style: "gold", tag: t("npc.elder.actPavTag"), label: t("npc.elder.actPavLbl"), sub: t("npc.elder.actPavSub") },
        { id: "close", style: "ghost", tag: t("npc.elder.actCloseTag"), label: t("npc.elder.actCloseLbl"), sub: t("npc.elder.actCloseSub") },
      ],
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
    quote = vol >= 5 ? t("npc.nangong.s3.q5") : t("npc.nangong.s3.q");
  }
  actions.push({ id: "close", style: "ghost", tag: t("npc.nangong.closeTag"), label: t("npc.nangong.closeLbl"), sub: t("npc.nangong.closeSub") });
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
  const c = chronicle.dao.cautious || 0;
  const s = chronicle.dao.sword || 0;
  const bond = chronicle.dao.bond || 0;

  if ((clearCount >= 3 && (ngStage >= 2 || bond >= 2)) || (clearCount >= 2 && Math.abs(c - s) <= 1 && bond >= 1)) {
    return ASCENSION_ENDINGS.immortal_duo;
  }
  if (c > s) {
    return ASCENSION_ENDINGS.cautious_master;
  }
  return ASCENSION_ENDINGS.sword_sovereign;
}

// Snapshot canonical zh-TW baseline and register in-place multi-locale overlay applier
const BASE_STORY_SNAPSHOT = JSON.parse(JSON.stringify({
  coords: STORY_COORDS,
  characters: CHARACTERS,
  volumes: STORY_VOLUMES,
  scenes: STORY_SCENES,
  slips: JADE_SLIPS,
  whispers: STORY_WHISPERS,
  endings: ASCENSION_ENDINGS,
}));

function applyStoryLocale(patch) {
  // 1. Restore canonical zh-TW baseline first
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.coords)) {
    if (STORY_COORDS[k]) STORY_COORDS[k].label = v.label;
  }
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.characters)) {
    if (CHARACTERS[k]) Object.assign(CHARACTERS[k], v);
  }
  for (let i = 0; i < BASE_STORY_SNAPSHOT.volumes.length; i++) {
    if (STORY_VOLUMES[i]) Object.assign(STORY_VOLUMES[i], JSON.parse(JSON.stringify(BASE_STORY_SNAPSHOT.volumes[i])));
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
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.whispers)) {
    if (STORY_WHISPERS[k]) STORY_WHISPERS[k].text = v.text;
  }
  for (const [k, v] of Object.entries(BASE_STORY_SNAPSHOT.endings)) {
    if (ASCENSION_ENDINGS[k]) Object.assign(ASCENSION_ENDINGS[k], v);
  }

  if (!patch) return;

  // 2. Apply locale overlay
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
