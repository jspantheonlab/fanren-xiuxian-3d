#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_WASM_LD:-}" ]; then
    if command -v wasm-ld >/dev/null 2>&1; then
        export BLOOD_WASM_LD="$(command -v wasm-ld)"
    else
        FOUND_WASM_LD="$(find "$HOME/.rustup/toolchains" -name wasm-ld -type f 2>/dev/null | head -n 1 || true)"
        if [ -n "$FOUND_WASM_LD" ]; then
            export BLOOD_WASM_LD="$FOUND_WASM_LD"
        fi
    fi
fi

mkdir -p dist

echo "==> [1/5] blood check"
blood check

echo "==> [2/5] blood test"
blood test

echo "==> [3/5] blood lint"
blood lint

echo "==> [4/5] blood build (WebAssembly 3D Engine -> dist/fanren.wasm)"
blood build fanren --emit cdylib --target wasm32-unknown-unknown --opt 2 -o dist/fanren.wasm
ls -lh dist/fanren.wasm

echo "==> [5/5] blood build (Native CLI Soak/Verifier -> dist/fanren-cli)"
blood build fanren.main --opt 2 -o dist/fanren-cli
./dist/fanren-cli
