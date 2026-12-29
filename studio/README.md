# 《凡人修仙傳 · 黃楓血禁》 Offline Bloodshot Studio Pipeline

Reproducible offline asset, audio mastering, and path-traced Donghua cinema scripts written in Blood for [`anomalyco/bloodshot`](https://github.com/anomalyco/bloodshot).

## Scripts

1. **[`fanren_assets.blood`](./fanren_assets.blood)** *(Milestone 1)* — Generates:
   - 4 sculpted multi-material PBR `.glb` hero artifacts (`flying_sword.glb`, `heaven_bottle.glb`, `spirit_chest.glb`, `xutian_cauldron.glb`)
   - 7 seamless 512×512 PBR surface maps (`stone_{albedo,normal,rough}`, `silk_{normal,weave}`, `timber_{albedo,normal}`)
   - 4 physical atmospheric 1024×512 sky panoramas (`sky_{dawn,noon,dusk,night}`)
2. **[`fanren_audio_master.blood`](./fanren_audio_master.blood)** *(Milestone 2a)* — Consumes raw 44.1 kHz stereo WAV stems from `dist/fanren-cli --export-stems` and produces:
   - 6 adaptive 44.1 kHz true-stereo BGM loops (`bgm_0.ogg` .. `bgm_5.ogg`), processed through cyclic Householder FDN stereo hall reverb and mastered to `-16.0 LUFS` / `<= -1.5 dBTP` via `audio.master_loop` + ITU-R BS.1770-4 QA gate
   - 4 hero foley stingers (`sfx_sword.ogg`, `sfx_thunder.ogg`, `sfx_breakthrough.ogg`, `sfx_chest.ogg`) layered with `bloodshot.Ensemble` bronze/drum/bow acoustics and mastered to `-14.0 LUFS`
   - 2 beat-synced 48 kHz cinema scores (`cinema_breakthrough_audio.wav`, `cinema_sovereign_audio.wav`)
3. **[`fanren_cinema.blood`](./fanren_cinema.blood)** *(Milestone 2b)* — GPU path-traced parametric film (`--set shot=0|1|2`) using our sculpted Milestone 1 `.glb` artifacts, physical sky HDRI domes, motion-blurred flying swords, and OCIO AgX cinema grading:
   - `title_opening.webm` (6.0s seamless 360° orbit backdrop, 720p VP9 muted)
   - `breakthrough_ascension.webm` (4.5s Realm Breakthrough climax, 720p VP9 + synced Opus score)
   - `sovereign_climax.webm` (4.0s Dungeon Sovereign slash sting, 720p VP9 + synced Opus score)
4. **[`fanren_trailer.blood`](./fanren_trailer.blood)** *(Milestone 3)* — 24-second `1920×1080 @ 60fps` hybrid promo trailer composited on a single `120 BPM` `BeatGrid` (`48` beats, `1,440` frames, 0 pre-render verify findings):
   - Alternates GPU path-traced Donghua scenes (`title_opening`, `breakthrough_ascension`, `sovereign_climax`) with live 1080p WebGL2 gameplay plates (`valley_flight`, `sword_combat`, `dungeons`) via `VideoPlate`, `InkWater` plume transitions, `Noto Serif CJK TC` calligraphic titles, and a BS.1770-4 mastered soundtrack (`-14.0 LUFS` / `-1.5 dBTP`).
   - Hosted outside `deploy-site/` as a GitHub Release asset (`v2.0-bloodshot-studio`).

## Rebuilding

```bash
# Full pipeline (Milestone 1 + Milestone 2)
./build-studio.sh

# Or individual stages
./build-studio.sh --assets
./build-studio.sh --audio
./build-studio.sh --cinema
```
