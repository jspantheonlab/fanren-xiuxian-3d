#!/usr/bin/env node
// AAA Modular Architecture Validator & ABI/Locale/Content Integrity Gate
// Runs zero-dependency checks across Blood WASM schema, ES module graph, CSS imports,
// 4-locale i18n parity & runtime Content Pack API!

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(ROOT, "web");
const SRC_DIR = path.join(ROOT, "src");

let failures = 0;
function pass(msg) { console.log(`  [PASS] ${msg}`); }
function fail(msg) { console.error(`  [FAIL] ${msg}`); failures++; }

function walkFiles(dir, extFilter) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "assets") continue;
      out.push(...walkFiles(full, extFilter));
    } else if (entry.isFile() && (!extFilter || entry.name.endsWith(extFilter))) {
      out.push(full);
    }
  }
  return out.sort();
}

console.log("=== 1. ES Module Syntax & Import Resolution ===");
const jsFiles = walkFiles(WEB_DIR, ".js");
let syntaxOk = 0;
let importCount = 0;
const importRe = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["'](\.[^'"]+)["']/g;
const namedImportRe = /import\s*\{([^}]+)\}\s*from\s*["'](\.[^'"]+)["']/g;
const dynImportRe = /import\(\s*["'](\.[^'"]+)["']\s*\)/g;

const fileExportsCache = new Map();
function collectExportedNames(filePath, seen = new Set()) {
  if (fileExportsCache.has(filePath)) return fileExportsCache.get(filePath);
  if (seen.has(filePath) || !fs.existsSync(filePath)) return new Set();
  seen.add(filePath);
  const src = fs.readFileSync(filePath, "utf8");
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
    names.add(m[1]);
  }
  for (const m of src.matchAll(/export\s*\{([^}]+)\}(?:\s*from\s*["'](\.[^'"]+)["'])?/g)) {
    for (const part of m[1].split(",")) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const asMatch = cleaned.match(/^[A-Za-z_$][A-Za-z0-9_$]*\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
      names.add(asMatch ? asMatch[1] : cleaned);
    }
  }
  for (const m of src.matchAll(/export\s+\*\s+from\s*["'](\.[^'"]+)["']/g)) {
    const sub = path.resolve(path.dirname(filePath), m[1]);
    for (const n of collectExportedNames(sub, seen)) names.add(n);
  }
  fileExportsCache.set(filePath, names);
  return names;
}

for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    syntaxOk++;
  } catch (err) {
    fail(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`);
  }
  const src = fs.readFileSync(file, "utf8");
  for (const re of [importRe, dynImportRe]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      const target = path.resolve(path.dirname(file), m[1]);
      importCount++;
      if (!fs.existsSync(target)) {
        fail(`Broken ES import in ${rel}: "${m[1]}" -> ${path.relative(ROOT, target)} not found`);
      }
    }
  }
  namedImportRe.lastIndex = 0;
  let nm;
  while ((nm = namedImportRe.exec(src)) !== null) {
    const target = path.resolve(path.dirname(file), nm[2]);
    if (!fs.existsSync(target)) continue;
    const exportsSet = collectExportedNames(target);
    for (const part of nm[1].split(",")) {
      const cleaned = part.trim().replace(/\s+as\s+[A-Za-z_$][A-Za-z0-9_$]*$/, "").trim();
      if (!cleaned) continue;
      if (!exportsSet.has(cleaned)) {
        fail(`Missing named export "${cleaned}" imported by ${rel} from ${nm[2]}`);
      }
    }
  }
}
pass(`Checked ${syntaxOk}/${jsFiles.length} ES modules and ${importCount} relative imports`);

console.log("\n=== 2. Modular CSS @import Resolution ===");
const styleEntry = path.join(WEB_DIR, "style.css");
const cssSrc = fs.readFileSync(styleEntry, "utf8");
const cssImportRe = /@import\s+["']([^"']+)["']\s*;/g;
let cssImports = 0;
let cm;
while ((cm = cssImportRe.exec(cssSrc)) !== null) {
  const target = path.resolve(WEB_DIR, cm[1]);
  cssImports++;
  if (!fs.existsSync(target)) {
    fail(`Broken CSS @import in web/style.css: "${cm[1]}"`);
  }
}
if (cssImports === 0) fail("web/style.css has zero @import rules");
else pass(`Resolved ${cssImports} modular CSS layers from web/style.css`);

console.log("\n=== 3. Blood WASM <-> JS ABI v3 Schema Parity ===");
const bloodSchema = fs.readFileSync(path.join(SRC_DIR, "abi_schema.blood"), "utf8");
const bloodConsts = new Map();
for (const m of bloodSchema.matchAll(/pub\s+const\s+([A-Z0-9_]+)\s*:\s*[a-z0-9_]+\s*=\s*(\d+)/g)) {
  bloodConsts.set(m[1], Number(m[2]));
}
const abiJs = await import(pathToFileURL(path.join(WEB_DIR, "engine/abi_layout.js")).href);
const abiChecks = [
  ["ABI_VERSION", abiJs.ABI_VERSION],
  ["HEADER_FLOATS", abiJs.HEADER_FLOATS],
  ["INST_FLOATS", abiJs.INST_FLOATS],
  ["HUD_FLOATS", abiJs.HUD_FLOATS],
  ["SAVE_FLOATS", abiJs.SAVE_FLOATS],
  ["HUD_ABI_VERSION", abiJs.HUD.ABI_VERSION],
  ["HUD_BOSS_X", abiJs.HUD.BOSS_X],
  ["HUD_BOSS_Y", abiJs.HUD.BOSS_Y],
  ["HUD_BOSS_Z", abiJs.HUD.BOSS_Z],
  ["HUD_BOSS_TELEGRAPH_KIND", abiJs.HUD.BOSS_TELEGRAPH_KIND],
  ["HUD_BOSS_TELEGRAPH_PROG", abiJs.HUD.BOSS_TELEGRAPH_PROG],
  ["HUD_DANGER_COUNT", abiJs.HUD.DANGER_COUNT],
  ["HUD_PLAYER_Y", abiJs.HUD.PLAYER_Y],
  ["HUD_THREAT_X", abiJs.HUD.THREAT_X],
  ["HUD_THREAT_Y", abiJs.HUD.THREAT_Y],
  ["HUD_THREAT_Z", abiJs.HUD.THREAT_Z],
  ["HUD_BOSS_PATTERN", abiJs.HUD.BOSS_PATTERN],
  ["HUD_REGION_ID", abiJs.HUD.REGION_ID],
  ["HUD_DUNGEON_SEALS", abiJs.HUD.DUNGEON_SEALS],
  ["HUD_SKY_RINGS", abiJs.HUD.SKY_RINGS],
  ["HUD_STELES_READ", abiJs.HUD.STELES_READ],
  ["HUD_STORY_PERKS", abiJs.HUD.STORY_PERKS],
  ["HUD_SHRINE_BUFF", abiJs.HUD.SHRINE_BUFF],
  ["HUD_CHESTS_TOTAL", abiJs.HUD.CHESTS_TOTAL],
  ["HUD_INTERACT_EXTRA", abiJs.HUD.INTERACT_EXTRA],
  ["HUD_QUHUN_CD", abiJs.HUD.QUHUN_CD],
  ["HUD_VISITED_REALMS", abiJs.HUD.VISITED_REALMS],
  ["PERK_LIFEIYU_AMBUSH", abiJs.PERK.LIFEIYU_AMBUSH],
  ["PERK_QUHUN_GUARD", abiJs.PERK.QUHUN_GUARD],
  ["PERK_ZILING_MARKET", abiJs.PERK.ZILING_MARKET],
  ["PERK_YUANYAO_FLAME", abiJs.PERK.YUANYAO_FLAME],
  ["PERK_SKY_TRIAL", abiJs.PERK.SKY_TRIAL],
  ["PERK_JIYIN_TRUCE", abiJs.PERK.JIYIN_TRUCE],
  ["PERK_MASTERY_AURA", abiJs.PERK.MASTERY_AURA],
  ["TELEGRAPH_NONE", abiJs.TELEGRAPH.NONE],
  ["TELEGRAPH_PARRYABLE", abiJs.TELEGRAPH.PARRYABLE],
  ["TELEGRAPH_UNBLOCKABLE", abiJs.TELEGRAPH.UNBLOCKABLE],
  ["TELEGRAPH_AOE", abiJs.TELEGRAPH.AOE],
  ["TELEGRAPH_STAGGER", abiJs.TELEGRAPH.STAGGER],
  ["BOSS_PAT_FROST_PRISON", abiJs.BOSS_PATTERN.FROST_PRISON],
  ["BOSS_PAT_METEOR_RAIN", abiJs.BOSS_PATTERN.METEOR_RAIN],
  ["BOSS_PAT_THUNDER_SWEEP", abiJs.BOSS_PATTERN.THUNDER_SWEEP],
  ["BOSS_PAT_BLOOD_SURGE", abiJs.BOSS_PATTERN.BLOOD_SURGE],
  ["BOSS_PAT_SIX_PATHS", abiJs.BOSS_PATTERN.SIX_PATHS],
  ["BOSS_PAT_CORPSE_FLAME", abiJs.BOSS_PATTERN.CORPSE_FLAME],
];
let abiMatched = 0;
for (const [name, jsVal] of abiChecks) {
  const bVal = bloodConsts.get(name);
  if (bVal === undefined) fail(`Blood abi_schema.blood missing constant ${name}`);
  else if (bVal !== jsVal) fail(`ABI mismatch on ${name}: Blood=${bVal}, JS=${jsVal}`);
  else abiMatched++;
}
pass(`Matched ${abiMatched}/${abiChecks.length} ABI v3 schema constants (ABI_VERSION=${abiJs.ABI_VERSION})`);

console.log("\n=== 4. 4-Locale i18n Key Parity & Zero CJK Leak in English ===");
const i18nMod = await import(pathToFileURL(path.join(WEB_DIR, "i18n.js")).href);
const baseKeys = Object.keys(i18nMod.BASE_STRINGS);
const localeFiles = ["zh-CN", "en", "ja"];
const cjkRe = /[\u4E00-\u9FFF\u3400-\u4DBF]/;

for (const loc of localeFiles) {
  const mod = await import(pathToFileURL(path.join(WEB_DIR, `locales/${loc}.js`)).href);
  const pack = mod.default;
  const strings = pack?.strings || {};
  const missing = baseKeys.filter((k) => strings[k] === undefined);
  if (missing.length > 0) {
    fail(`Locale ${loc} missing ${missing.length} keys: ${missing.slice(0, 10).join(", ")}`);
  } else {
    pass(`Locale ${loc}: 100% parity across all ${baseKeys.length} BASE_STRINGS keys`);
  }
  if (loc === "en") {
    const leaks = Object.entries(strings)
      .filter(([, v]) => typeof v === "string" && cjkRe.test(v))
      .map(([k]) => k);
    const domLeaks = Object.entries(pack?.dom || {})
      .filter(([, v]) => typeof v === "string" && cjkRe.test(v))
      .map(([k]) => k);
    const storyStr = JSON.stringify(pack?.story || {});
    if (leaks.length > 0) {
      fail(`English locale contains CJK characters in ${leaks.length} string keys: ${leaks.slice(0, 10).join(", ")}`);
    } else if (domLeaks.length > 0) {
      fail(`English locale contains CJK characters in ${domLeaks.length} dom keys: ${domLeaks.slice(0, 10).join(", ")}`);
    } else if (cjkRe.test(storyStr)) {
      fail("English locale story payload contains CJK characters");
    } else {
      pass("English locale: 0 CJK leaks across all dom, strings & story payload");
    }
  }
}

// Verify all 14 Donghua WebP Portraits exist on disk
const expectedPortraits = [
  "hanli", "nangong", "lihuayuan", "yinyue", "ziling", "yuanyao", "lifeiyu",
  "quhun", "mojiaowang", "wentianren", "jiyin", "xuangu", "xueyan", "leijiao",
];
let portraitsFound = 0;
for (const p of expectedPortraits) {
  const fp = path.join(WEB_DIR, "assets/portraits", `${p}.webp`);
  if (!fs.existsSync(fp)) fail(`Missing Donghua portrait asset: web/assets/portraits/${p}.webp`);
  else portraitsFound++;
}
if (portraitsFound === expectedPortraits.length) {
  pass(`Verified all ${portraitsFound}/14 Donghua WebP portrait assets`);
}

// Check all data-i18n attributes inside web/ui/dom_templates.js & web/ui/photo_mode.js exist in BASE_STRINGS
for (const relTpl of ["ui/dom_templates.js", "ui/photo_mode.js"]) {
  const tplSrc = fs.readFileSync(path.join(WEB_DIR, relTpl), "utf8");
  const tplKeys = [...tplSrc.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
  const missingTpl = tplKeys.filter((k) => i18nMod.BASE_STRINGS[k] === undefined && !k.startsWith("style."));
  if (missingTpl.length > 0) {
    fail(`${relTpl} references undefined BASE_STRINGS keys: ${missingTpl.join(", ")}`);
  } else {
    pass(`All ${tplKeys.length} data-i18n keys in ${relTpl} verified`);
  }
}

console.log("\n=== 5. Declarative Content Registry & Runtime PackLoader Roundtrip ===");
const { EventBus } = await import(pathToFileURL(path.join(WEB_DIR, "core/event_bus.js")).href);
const { GameRegistry } = await import(pathToFileURL(path.join(WEB_DIR, "core/game_registry.js")).href);
const { PackLoader } = await import(pathToFileURL(path.join(WEB_DIR, "core/pack_loader.js")).href);
const { registerBuiltInContent } = await import(pathToFileURL(path.join(WEB_DIR, "content/index.js")).href);

const bus = new EventBus();
const registry = new GameRegistry(bus);
const snapBefore = registerBuiltInContent(registry);
if (snapBefore.zones < 6 || snapBefore.bosses < 6 || snapBefore.artifacts < 8 || snapBefore.schools < 3 || snapBefore.recipes < 6 || snapBefore.rigs < 6) {
  fail(`Unexpected built-in content counts: ${JSON.stringify(snapBefore)}`);
} else {
  pass(`Built-in GameRegistry loaded cleanly: ${JSON.stringify(snapBefore)}`);
}

const loader = new PackLoader(registry, bus);
const testPack = {
  id: "ci.smoke_pack",
  name: "CI Smoke Content Pack",
  version: "1.0.0",
  artifacts: [{ id: "ci_test_fan", slot: 9, maxTier: 5 }],
  zones: [{ id: "ci_test_realm", zoneId: 10, playableRadius: 65 }],
};
await loader.registerPack(testPack);
const snapAfter = registry.snapshot();
if (snapAfter.artifacts !== snapBefore.artifacts + 1 || snapAfter.zones !== snapBefore.zones + 1 || snapAfter.packs !== 1) {
  fail(`PackLoader registration count mismatch: ${JSON.stringify(snapAfter)}`);
} else {
  loader.unloadPack("ci.smoke_pack");
  const snapUnloaded = registry.snapshot();
  if (snapUnloaded.artifacts !== snapBefore.artifacts || snapUnloaded.zones !== snapBefore.zones || snapUnloaded.packs !== 0) {
    fail(`PackLoader unload failed to cleanly restore counts: ${JSON.stringify(snapUnloaded)}`);
  } else {
    pass("PackLoader registerPack -> unloadPack clean roundtrip verified");
  }
}

console.log("\n==========================================");
if (failures > 0) {
  console.error(`VALIDATION FAILED with ${failures} error(s).`);
  process.exit(1);
}
console.log("ALL MODULAR ARCHITECTURE CHECKS PASSED!");
