#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

OUT_DIR="${1:-deploy-site}"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

# Copy all zero-bundler native ES modules, modular CSS, locales & static assets recursively
cp -r web/. "$OUT_DIR/"

# Copy Blood-compiled WASM binary right beside index.html for GitHub Pages / standalone static hosts
cp dist/fanren.wasm "$OUT_DIR/fanren.wasm"

# Remove any stray macOS / editor backup files if present
find "$OUT_DIR" \( -name "*.bak" -o -name ".DS_Store" \) -delete

JS_COUNT=$(find "$OUT_DIR" -maxdepth 4 -name "*.js" | wc -l)
CSS_COUNT=$(find "$OUT_DIR" -maxdepth 3 -name "*.css" | wc -l)
echo "Packaged standalone AAA modular site into: $OUT_DIR ($JS_COUNT JS modules, $CSS_COUNT CSS modules)"
du -sh "$OUT_DIR"
ls -lh "$OUT_DIR"
