#!/usr/bin/env bash
# Build the data-v1 N-API addon for this machine and assemble its platform package.
#
# Usage: fork/build-addon.sh <out-dir> [<musl-addon>]
#   <out-dir>     receives <platform>-<arch>/, the platform package directory to pack
#   <musl-addon>  Linux only, required there: the musl build from fork/build-musl-addon.sh
#
# binding.gyp fixes data-v1 and the V8 API off, so no environment variable is
# needed (or honoured) here. The addon also stays in build/Release for the
# upstream test suite, which loads it from there.
set -euo pipefail

OUT_DIR="${1:?usage: fork/build-addon.sh <out-dir> [<musl-addon>]}"
MUSL_ADDON="${2:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

step() {
  printf '\n[build-addon] %s\n' "$*"
}

cd "${ROOT_DIR}"

# 1. Compile the addon from source (release build).
step "node-gyp rebuild ($(node --version), $(uname -sm))"
npx --no-install node-gyp rebuild

# 2. Build the JS bundle and CommonJS type entry the package ships.
step "rollup and index.d.cts"
npx --no-install rollup -c
cp index.d.ts index.d.cts

# 3. Copy the addon, licenses and package.json into the platform package.
step "assembling the platform package in ${OUT_DIR}"
node fork/platform-package.mjs "${OUT_DIR}" ${MUSL_ADDON:+"${MUSL_ADDON}"}
