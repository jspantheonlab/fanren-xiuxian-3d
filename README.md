# 凡人修仙傳 · 黃楓血禁 (A Record of a Mortal's Journey to Immortality 3D)

> **Play Live (Desktop & Mobile):** https://jspantheonlab.github.io/fanren-xiuxian-3d/
>
> **Watch Official 1080p60 Hybrid Donghua Trailer:** [1080p60 Master MP4](https://github.com/jspantheonlab/fanren-xiuxian-3d/releases/download/v2.0-bloodshot-studio/fanren-xiuxian-3d-trailer-1080p60.mp4) · [720p Web MP4](https://github.com/jspantheonlab/fanren-xiuxian-3d/releases/download/v2.0-bloodshot-studio/fanren-xiuxian-3d-trailer-720p-web.mp4) · [Release v2.0-bloodshot-studio](https://github.com/jspantheonlab/fanren-xiuxian-3d/releases/tag/v2.0-bloodshot-studio)

A 3D Xianxia fantasy action-cultivation game inspired by **《凡人修仙傳》**, starring **Han Li (`韓立`)** rendered as a full **rigged 3D anime `.vrm` character** with MToon cel-shading, **anisotropic 5-harness silk weave sheen**, thin ink outlines, live skeletal animation, facial blinking/expressions, SpringBone hair physics, and bone-attached Daoist Xianxia accessories — with **zero-backend WebRTC P2P 1v1 Sword-Duel PvP (`天南論劍台`) & Co-op Multiplayer** — powered by a **343 KB WebAssembly 3D engine written in [Blood](https://github.com/anomalyco/blood)** (`blood-lang` v0.0.24), enhanced by an offline **[Bloodshot](https://github.com/anomalyco/bloodshot)** cinema & asset studio (OCIO AgX film look, sculpted PBR `.glb` hero artifacts, 44.1 kHz ITU-R BS.1770-4 mastered stereo soundtrack, and GPU path-traced 720p Donghua cutscenes).

## Official 1080p60 Hybrid Trailer

[![凡人修仙傳 · 黃楓血禁 Official 1080p60 Hybrid Donghua Trailer](screenshots/trailer-preview.jpg)](https://github.com/jspantheonlab/fanren-xiuxian-3d/releases/tag/v2.0-bloodshot-studio)

*24-second `1920×1080 @ 60fps` hybrid trailer composited on a single `120 BPM` Bloodshot `BeatGrid` ([`studio/fanren_trailer.blood`](studio/fanren_trailer.blood)) combining GPU path-traced Donghua scenes, live WebGL2 gameplay, `InkWater` transitions, `Noto Serif CJK TC` calligraphy, and a BS.1770-4 mastered stereo soundtrack (`-14.0 LUFS`).*

## Screenshots

| Han Li Portrait | Dragon Boss & Sword Array |
| :---: | :---: |
| ![Han Li Portrait](screenshots/han-li-portrait.png) | ![Ink-Blood Dragon Boss](screenshots/dragon.png) |

| 3D Anime VRM Roster | Mobile Portrait & Landscape |
| :---: | :---: |
| ![3D Anime VRM Roster](screenshots/characters-studio.png) | ![Mobile Landscape](screenshots/mobile-landscape.png) |

| 虛天冰殿 · Xu Tian Frost Palace | 墜魔古淵 · Fallen Demon Abyss | 九霄劍塚 · Nine-Heavens Sword Tomb |
| :---: | :---: | :---: |
| ![Xu Tian Frost Palace](screenshots/dungeon-frost.png) | ![Fallen Demon Abyss](screenshots/dungeon-abyss.png) | ![Nine-Heavens Sword Tomb](screenshots/dungeon-sword-tomb.png) |

| 天南論劍 · WebRTC P2P 1v1 Battle | P2P Room Lobby & Offline SDP | Mobile P2P Duel HUD |
| :---: | :---: | :---: |
| ![Tiannan PvP Battle](screenshots/pvp-arena.png) | ![P2P Lobby Modal](screenshots/pvp-modal.png) | ![Mobile PvP Duel](screenshots/pvp-mobile.png) |

## Highlights

- **Pure Blood 3D Engine Core (`src/*.blood`)** — Zero external dependencies, zero `unsafe`, zero per-frame heap allocations (`19.3 KB` flat `@repr(C)` world state):
  - `src/math3d.blood` — Right-handed 3D vectors, column-major projection/lookAt/TRS matrices, deterministic PRNG & 4-octave fBm noise.
  - `src/terrain.blood` — High-resolution (`176×176`) ridged-multifractal Xianxia valley featuring the **Central Taiji Spirit Altar (太極靈台)**, **Jade Spirit Pond (碧靈潭)**, **Yellow Maple Pavilion Peak (黃楓古閣峰)**, **Blood Forbidden Ground (血色禁地)**, **Spirit Herb Glen (靈藥幽谷)**, and **5 landable Floating Immortal Peaks (懸空仙山)**.
  - `src/mesh.blood` — Modelling toolkit (lathe, spline tube, ribbon/petal, displaced lump, flying-eave roof, mirror/repeat, smooth normals) plus terrain, water, rune ring and lightning.
  - `src/mesh_human.blood` — Shared human modelling kit: profile-lofted head with sculpted features and layered eyes (`add_head`), combed strand hair (`add_cap`, `add_hair_fall`), five-finger hands, folded robes with embroidered hems (`add_robe`), wide sleeves, stand-up collars, hood and tassels.
  - `src/mesh_creatures.blood` — High-craft characters: **Han Li (`韓立`)** standing and seated in Yellow Maple Valley azure-jade robes with embroidered gold hems, Daoist storage pouch (`儲物袋`), jade-gold scholar crown & sheathed blade; plus the hooded blood-cult sorcerer, drowned-bride wraith, plated demon mantis, and articulated **Ink-Blood Dragon Sovereign (`墨蛟王`)** boss with volcanic fireballs.
  - `src/mesh_props.blood` — **Azure Bamboo Cloud-Swarm Flying Swords (`青竹蜂雲劍`)**, open-center 36-sword **Grand Geng Sword Array Mandala Wheel (`大庚劍陣`, `MESH_SWORD_WHEEL`)**, emerald-celadon **Palm Heaven Bottle (`掌天瓶`, `MESH_BOTTLE`)**, hovering **Celestial Sky-Ark Warships (`玄舟戰艦`, `MESH_SKY_ARK`)**, **Spatial Sword-Vortex Portals (`MESH_SPIRIT_VORTEX`)**, glazed-tile **Yellow Maple Pavilion (`黃楓古閣`)**, **Mountain Gate (`黃楓谷山門牌坊`)**, Curved Wooden Arch Footbridge (`曲橋古渡`), branching autumn maples & pines, bamboo groves, mossy stone lanterns, cast-iron fire braziers, boulders, reeds, war banners, floating peaks, three classic spirit herbs (**玉髓芝 / 紫猴花 / 天靈果**), boundary steles, valley mist clouds, **5 bone-attached 3D Xianxia accessories**, plus the floating **Secret-Realm Dungeon Sanctuary Arena (`MESH_DUNGEON_ARENA`)** and P2P **Rival Sword-Saint (`MESH_RIVAL`)**. **45 meshes** in total.
  - **Zero-Backend WebRTC P2P Multiplayer (`web/p2p_net.js`, `ZONE_PVP_ARENA`)** — Real browser-to-browser **`RTCPeerConnection` + `RTCDataChannel`** multiplayer (no game server required!):
    - **1v1 Tiannan Sword-Duel Arena (`天南論劍台`)**: Equalized Core Formation (`結丹初期`, 14 Flying Swords, 600 HP / 320 Qi), symmetric golden-sunset floating arena with East/West ceremonial Paifang gates, hovering Sky-Ark spectators, synchronized **3-2-1 countdown**, live **Rival 3D Anime VRM avatar** (crimson-obsidian robes, silver-slate hair, violet-gold eyes, crimson flying swords & sword wheel), 3D homing Flying Swords / Da Geng Sword Array / Evil-Warding Thunder PvP combat honoring local Wind-Shadow Dash i-frames & 70% Vajra Shield mitigation, live RTT ping badge, scoreboard & instant Rematch.
    - **Co-op Cultivation Mode (`道友協力`)**: Roam Yellow Maple Valley or challenge all 3 Secret-Realm Dungeons together with synchronized zone transitions and shared boss/enemy damage.
    - **Three Connection Paths**: Instant **6-character Room Code** (`?duel=CODE` / `?coop=CODE` shareable invite link via redundant public MQTT-over-WSS relays + same-browser `BroadcastChannel` fast-path) **plus** a **100% Zero-Server Offline / LAN / Tailscale Manual Compressed SDP** (`FR1Z:` / `FR2Z:`) direct connect option!
  - **4 Playable 3D Realms (Overworld + 3 《凡人修仙傳》 Secret-Realm Dungeons)** — Seamless zero-loading transitions via glowing 3D Spatial Rift Portals or the **`⛩ 秘境副本`** HUD menu:
    1. **黃楓谷 (Yellow Maple Valley)** — Open-world hub with Taiji Altar, Pagoda, Jade Pond, Floating Peaks & Ink-Blood Dragon Sovereign (`墨蛟王`).
    2. **虛天冰殿 (Xu Tian Frost Palace)** — Glacial sapphire floating dais, frosted monoliths, ice-flame braziers, 3 escalating waves & **玄骨寒驪尊 (Xuan Gu Frost Sovereign)** boss.
    3. **墜魔古淵 (Fallen Demon Abyss)** — Crimson-violet eclipse abyss, 8 Demon-Sealing monoliths, spinning Spatial Tears, dark Sky-Arks, 3 waves & **古魔血焰君 (Ancient Devil Sovereign)** boss.
    4. **九霄劍塚 (Nine-Heavens Sword Tomb)** — Storm-violet & thunder-gold cloud-sea sanctuary ringed by 12 towering plunged monolith swords, landable Floating Peaks, 3 waves & **太古雷蛟王 (Primordial Thunder Dragon)** boss.
  - `src/audio_synth.blood` — Synthesizer for the 13 sound effects.
  - `src/music.blood` — Original adaptive soundtrack: a score player with plucked-string models (guzheng, pipa, guqin), bowed and blown voices (erhu, xiao, dizi), bells, drums and a hall reverb. Six seamless one-minute stereo pieces: `《雲谷清晨》` (valley), `《寒殿流光》` (frost palace), `《深淵暗湧》` (demon abyss), `《破陣》` (bosses and tribulation), `《萬劍長眠》` (sword tomb), `《論劍》` (duels). The browser composes them in a background worker.
  - `web/vrm_engine.js` & `web/assets/models/` — Zero-dependency **native WebGL2 glTF 2.0 / VRM (0.x & 1.0) skinned anime character engine** (up to 256 joints via `RGBA32F` bone textures, sparse morph-target blinking & combat/meditation expressions, MToon / Genshin 2-band cel shader + thin inverted-hull ink outlines, procedural humanoid animation driven by live Blood WASM state, and SpringBone hair/cloth physics). Ships 3 vendored **CC0 VRoid anime models** (`han_li.vrm`, `blood_cult.vrm`, `wraith.vrm`) restyled at load time for 《凡人修仙傳》, plus an in-game **`👤 角色` VRM/GLB swapper & global drag-and-drop** (custom dropped models preserve their original textures untouched, with per-slot accessory toggles and one-click reset).
  - `src/world.blood`, `src/combat.blood`, `src/cultivation.blood` — Full 3D locomotion, solid building & pillar collision, **御劍飛行 (Sword-Riding Flight)**, orbiting & homing **青竹蜂雲劍**, **大庚劍陣 (Grand Geng Sword Array)**, **辟邪神雷 (Evil-Warding Divine Thunder)**, **掌天瓶 (Palm Heaven Bottle)** elixir & herb maturation, **梵聖金光護體 (Golden Vajra Shield)**, 10 Cultivation Realms (**煉氣 → 築基 → 結丹 → 元嬰 → 化神飛升**), **九霄天劫 (Heavenly Tribulation)** lightning storms, and the flying **血禁魔尊 · 墨蛟王 (Ink-Blood Dragon Sovereign)** boss.
  - `src/render_pack.blood` — Packs camera matrices, dynamic realm/dungeon/tribulation atmosphere uniforms, 3D draw instances, 8 dynamic point lights, velocity-stretched 3D particles, and HUD/minimap/dungeon/BGM telemetry directly into WASM linear memory.
  - `src/wasm_api.blood` & `src/main.blood` — WebAssembly `@export("fanren_*")` ABI and native Blood CLI soak/verifier binary.
- **Offline Bloodshot Studio Pipeline (`studio/`, `./build-studio.sh`)** — Reproducible Blood scripts powered by [`anomalyco/bloodshot`](https://github.com/anomalyco/bloodshot):
  - **Live 60 FPS Film Look & Transitions (`web/renderer.js`, `web/vrm_engine.js`)**: OCIO AgX default + 3 selectable Film Stocks (`AgX 國漫電影`, `水墨丹青`, `經典 ACES`), anisotropic 5-harness satin silk weave sheen on VRM robes, and `InkWater` plume transitions on zone warps, boss Phase II enrage & realm breakthroughs.
  - **Sculpted Hero `.glb`s, PBR Maps & Physical Skies (`studio/fanren_assets.blood`, `web/studio_assets.js`)**: 4 multi-material hero artifacts (`flying_sword.glb`, `heaven_bottle.glb`, `spirit_chest.glb`, `xutian_cauldron.glb` + `MESH_CAULDRON`), 7 seamless 512×512 WebP PBR surface maps (`stone`, `silk`, `timber`), and 4 physical 1024×512 atmospheric sky panoramas (`dawn`, `noon`, `dusk`, `night`).
  - **Hybrid 44.1 kHz BS.1770-4 Mastered Audio (`studio/fanren_audio_master.blood`, `web/assets/audio/`)**: All 6 adaptive stereo BGM loops processed through cyclic Householder FDN hall reverb & mastered to `-16.0 LUFS` plus 4 `Ensemble`-layered hero foley stingers (`-14.0 LUFS`), lazy-loaded with instant 22 kHz Blood WASM fallback.
  - **3 GPU Path-Traced 720p WebM Cutscenes (`studio/fanren_cinema.blood`, `web/assets/cinema/`)**: Muted looping `title_opening.webm` backdrop, skippable `breakthrough_ascension.webm` (major realm leaps), and `sovereign_climax.webm` (Sovereign boss climax), all replayable anytime from the Pavilion **`🎬 仙界影院`** strip.
  - **1080p60 Hybrid Promo Trailer (`studio/fanren_trailer.blood`)**: 24-second `1920×1080 @ 60fps` trailer blending path-traced Donghua scenes + live WebGL2 gameplay on one `120 BPM` `BeatGrid`, published as a GitHub Release asset (`v2.0-bloodshot-studio`).
- **Custom HDR WebGL2 PBR Renderer & Calligraphic HUD (`web/`)** — Linear `RGBA16F` HDR pipeline with **4× hardware MSAA + FXAA**, **2048×2048 9-tap PCF directional shadows** with serrated botanical leaf-cutout dappled shadows, screen-space **surface-gradient bump/normal mapping** (chiseled ashlar flagstones, craggy rock strata, woodgrain, woven silk sheen & pre-integrated human skin subsurface scattering), environment IBL reflections, **Beer-Lambert depth-absorbed lake water**, **depth-based SSAO**, **separable HDR Bloom**, **volumetric sun shafts**, OCIO AgX / Ink-Wash / ACES filmic grading, embedded character stats + skills command dock, and live Spirit Compass Minimap.

## Quick Start

### Play in Browser

```bash
./play.sh
# Open http://127.0.0.1:8765/web/
```

### Build, Test & Verify (Blood v0.0.24)

```bash
./build.sh
```

`./build.sh` runs all 5 gates:
1. `blood check` — full static type & ownership verification
2. `blood test` — Blood unit & simulation test suite (`src/game_tests.blood`)
3. `blood lint` — soundness & style lint (0 findings)
4. `blood build fanren --emit cdylib --target wasm32-unknown-unknown --opt 2 -o dist/fanren.wasm`
5. `blood build fanren.main --opt 2 -o dist/fanren-cli && ./dist/fanren-cli` — native 600-frame headless soak test

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Arrows | Move / Steer during Sword Flight |
| Mouse Drag / `Q` `E` / Scroll | Orbit 3D camera & zoom |
| `Space` | Jump / Double-jump to fly / Ascend while flying |
| `X` or `Ctrl` | Descend while flying |
| `Shift` | **神行步** Wind-Shadow Dash (brief invulnerability) |
| Left Click / `J` | **青竹蜂雲劍** Launch homing Azure Bamboo Flying Swords |
| `1` / Right Click / `K` | **大庚劍陣** Grand Geng Sword Array (AoE) |
| `2` / `L` | **辟邪神雷** Evil-Warding Divine Thunder |
| `3` / `U` | **掌天瓶** Heal HP/Qi & mature nearby Spirit Herbs (2× XP) |
| `4` / `I` | **梵聖金光護體** Golden Vajra Shield (70% damage reduction) |
| `F` | Toggle **御劍飛行** (Sword-Riding Flight) |
| `C` | Toggle **打坐吐納** (Meditate — 2.5× speed on Central Taiji Altar) |
| `B` | Trigger **破境渡劫** (Breakthrough / Heavenly Tribulation when XP is full) |
| `R` / `H` | Restart / Toggle Controls Guide |

### Mobile Touch Controls
- **Left Virtual Joystick**: 8-directional movement & flight steering (simultaneous multi-touch)
- **Single-Finger Drag / Tap**: Orbit 3D camera / Tap open canvas to launch Flying Swords
- **Two-Finger Pinch**: Zoom camera in/out
- **Right Action Pad & Skill Dock**: Jump / Ascend (`跳躍 / 上升`), Wind-Shadow Dash (`神行`), Flight Descend (`降`), and all 7 Xianxia artifacts & toggles
- **👤 角色 Button**: Swap Han Li / Blood-Cult / Wraith with any custom `.vrm` or `.glb` file (original textures preserved)
