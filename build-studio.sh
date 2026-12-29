#!/usr/bin/env bash
# Reproducible offline studio asset & cinema pipeline using anomalyco/bloodshot
# Outputs:
#   Milestone 1 (--assets): web/assets/{models,textures,skies}/
#   Milestone 2 (--audio):  web/assets/audio/*.ogg (44.1 kHz true-stereo BGM + 4 hero foley SFX)
#   Milestone 2 (--cinema): web/assets/cinema/*.webm (3 path-traced 720p VP9 + Opus cutscenes)
# Usage: ./build-studio.sh [--all | --assets | --audio | --cinema]
set -euo pipefail

GAME_ROOT="$(cd "$(dirname "$0")" && pwd)"
BLOODSHOT_REPO="${BLOODSHOT_REPO:-$HOME/.bloodshot/repo}"
STAGE_DIR="$GAME_ROOT/.bloodshot-stage"
OUT_ASSETS="$GAME_ROOT/web/assets"

DO_ASSETS=0
DO_AUDIO=0
DO_CINEMA=0
if [[ $# -eq 0 ]]; then
  DO_ASSETS=1; DO_AUDIO=1; DO_CINEMA=1
else
  for arg in "$@"; do
    case "$arg" in
      --all)    DO_ASSETS=1; DO_AUDIO=1; DO_CINEMA=1 ;;
      --assets) DO_ASSETS=1 ;;
      --audio)  DO_AUDIO=1 ;;
      --cinema) DO_CINEMA=1 ;;
      *) echo "Usage: $0 [--all | --assets | --audio | --cinema]" >&2; exit 2 ;;
    esac
  done
fi

if [[ ! -d "$BLOODSHOT_REPO/scripts" ]]; then
  echo "error: BLOODSHOT_REPO not found at $BLOODSHOT_REPO" >&2
  echo "Clone https://github.com/anomalyco/bloodshot and run ./scripts/bloodshot setup first." >&2
  exit 1
fi

# Auto-wire user-space Linux toolchain & libs when present
if [[ -x "$HOME/.bloodshot/cc-wrap.sh" && -z "${BLOOD_CC:-}" ]]; then
  export BLOOD_CC="$HOME/.bloodshot/cc-wrap.sh"
fi
if [[ -d "$HOME/.blood/bin" ]]; then
  export PATH="$HOME/.blood/bin:$PATH"
fi
if [[ -d "$HOME/.local/share/mise/installs/ffmpeg/latest/bin" ]]; then
  export PATH="$HOME/.local/share/mise/installs/ffmpeg/latest/bin:$PATH"
fi
if [[ -d "$HOME/.local/opt/wgpu-29/lib" ]]; then
  export LD_LIBRARY_PATH="$HOME/.local/opt/wgpu-29/lib:$HOME/.local/share/mise/installs/ffmpeg/latest/lib:$HOME/.local/opt/bloodshot-deps/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
fi

mkdir -p "$BLOODSHOT_REPO/src/examples/studies" "$STAGE_DIR"

# ============================================================================
# Milestone 1: Hero GLBs + Seamless PBR Surface Maps + Physical Sky Panoramas
# ============================================================================
if [[ "$DO_ASSETS" -eq 1 ]]; then
  echo "==> [M1] Baking 4 hero GLBs, 7 seamless PBR maps & 4 physical skies..."
  cp "$GAME_ROOT/studio/fanren_assets.blood" "$BLOODSHOT_REPO/src/examples/studies/fanren_assets.blood"
  (
    cd "$BLOODSHOT_REPO"
    ./scripts/bloodshot build fanren_assets
    ./target/fanren_assets "$STAGE_DIR"
  )
  mkdir -p "$OUT_ASSETS/models" "$OUT_ASSETS/textures" "$OUT_ASSETS/skies"
  cp "$STAGE_DIR/models/"*.glb "$OUT_ASSETS/models/"
  for png in "$STAGE_DIR/textures/"*.png; do
    base="$(basename "$png" .png)"
    q=88
    [[ "$base" == *normal* || "$base" == *weave* || "$base" == *rough* ]] && q=95
    ffmpeg -y -v error -i "$png" -c:v libwebp -quality "$q" -compression_level 6 "$OUT_ASSETS/textures/${base}.webp"
  done
  for png in "$STAGE_DIR/skies/"*.png; do
    base="$(basename "$png" .png)"
    ffmpeg -y -v error -i "$png" -c:v libwebp -quality 88 -compression_level 6 "$OUT_ASSETS/skies/${base}.webp"
  done
fi

# ============================================================================
# Milestone 2a: Studio-Mastered 44.1 kHz True-Stereo BGM + Hero Foley SFX
# ============================================================================
if [[ "$DO_AUDIO" -eq 1 ]]; then
  echo "==> [M2a] Exporting 44.1 kHz raw Blood stems & mastering via Bloodshot FDN + BS.1770-4..."
  if [[ ! -x "$GAME_ROOT/dist/fanren-cli" ]]; then
    (cd "$GAME_ROOT" && ./build.sh)
  fi
  "$GAME_ROOT/dist/fanren-cli" --export-stems "$STAGE_DIR/stems-raw"
  cp "$GAME_ROOT/studio/fanren_audio_master.blood" "$BLOODSHOT_REPO/src/examples/studies/fanren_audio_master.blood"
  (
    cd "$BLOODSHOT_REPO"
    ./scripts/bloodshot build fanren_audio_master
    ./target/fanren_audio_master "$STAGE_DIR/stems-raw" "$STAGE_DIR/audio-mastered"
  )
  mkdir -p "$OUT_ASSETS/audio"
  for tr in 0 1 2 3 4 5; do
    ffmpeg -y -v error -i "$STAGE_DIR/audio-mastered/bgm_${tr}.wav" -c:a libopus -b:a 64k -vbr on -compression_level 10 "$OUT_ASSETS/audio/bgm_${tr}.ogg"
  done
  for name in sfx_sword sfx_thunder sfx_breakthrough sfx_chest; do
    ffmpeg -y -v error -i "$STAGE_DIR/audio-mastered/${name}.wav" -c:a libopus -b:a 96k -vbr on -compression_level 10 "$OUT_ASSETS/audio/${name}.ogg"
  done
fi

# ============================================================================
# Milestone 2b: 3 Path-Traced 720p VP9 WebM Donghua Cutscenes
# ============================================================================
if [[ "$DO_CINEMA" -eq 1 ]]; then
  echo "==> [M2b] Rendering 3 path-traced Donghua cutscenes via Bloodshot GPU..."
  export FANREN_MODELS_DIR="$OUT_ASSETS/models"
  export BLOODSHOT_SPP="${BLOODSHOT_SPP:-10}"
  mkdir -p "$STAGE_DIR/cinema-raw" "$OUT_ASSETS/cinema"
  cp "$GAME_ROOT/studio/fanren_cinema.blood" "$BLOODSHOT_REPO/src/examples/studies/fanren_cinema.blood"
  (
    cd "$BLOODSHOT_REPO"
    ./scripts/bloodshot build fanren_cinema
    ./target/fanren_cinema --set shot=0 --render "$STAGE_DIR/cinema-raw/title_opening.mp4" --size 960x540 --scale 1
    ./target/fanren_cinema --set shot=1 --render "$STAGE_DIR/cinema-raw/breakthrough_ascension.mp4" --size 960x540 --scale 1
    ./target/fanren_cinema --set shot=2 --render "$STAGE_DIR/cinema-raw/sovereign_climax.mp4" --size 960x540 --scale 1
  )
  ffmpeg -y -v error -i "$STAGE_DIR/cinema-raw/title_opening.mp4" \
    -vf "scale=1280:720:flags=lanczos" -an \
    -c:v libvpx-vp9 -crf 32 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -pix_fmt yuv420p \
    "$OUT_ASSETS/cinema/title_opening.webm"

  ffmpeg -y -v error -i "$STAGE_DIR/cinema-raw/breakthrough_ascension.mp4" -i "$STAGE_DIR/audio-mastered/cinema_breakthrough_audio.wav" \
    -map 0:v:0 -map 1:a:0 -shortest \
    -vf "scale=1280:720:flags=lanczos" \
    -c:v libvpx-vp9 -crf 31 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -pix_fmt yuv420p \
    -c:a libopus -b:a 96k \
    "$OUT_ASSETS/cinema/breakthrough_ascension.webm"

  ffmpeg -y -v error -i "$STAGE_DIR/cinema-raw/sovereign_climax.mp4" -i "$STAGE_DIR/audio-mastered/cinema_sovereign_audio.wav" \
    -map 0:v:0 -map 1:a:0 -shortest \
    -vf "scale=1280:720:flags=lanczos" \
    -c:v libvpx-vp9 -crf 31 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -pix_fmt yuv420p \
    -c:a libopus -b:a 96k \
    "$OUT_ASSETS/cinema/sovereign_climax.webm"
fi

rm -rf "$STAGE_DIR"

echo "==> Baked Studio Assets Summary:"
du -sh "$OUT_ASSETS/models" "$OUT_ASSETS/textures" "$OUT_ASSETS/skies" "$OUT_ASSETS/audio" "$OUT_ASSETS/cinema" 2>/dev/null || true
