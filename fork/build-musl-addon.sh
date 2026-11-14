#!/usr/bin/env bash
# Inside Alpine: build the data-v1 N-API addon against musl, run the upstream suite on it, keep it.
#
# Usage (through fork/alpine.sh, from the checkout root): fork/build-musl-addon.sh <out-dir>
#   <out-dir>  receives node.napi.musl.node for fork/build-addon.sh on the glibc runner
#
# This is also the source-fallback path a musl consumer takes: it needs only
# python3, make and g++ besides Node.
set -euo pipefail

OUT_DIR="${1:?usage: fork/build-musl-addon.sh <out-dir>}"

step() {
  printf '\n[build-musl-addon] %s\n' "$*"
}

# 1. Toolchain.
step "installing python3, make and g++ ($(cat /etc/alpine-release), node $(node --version))"
apk add --no-cache python3 make g++ >/dev/null

# 2. Dev dependencies and the addon (scripts off: the install script would compile it).
step "npm install and node-gyp rebuild"
npm install --ignore-scripts --no-audit --no-fund
npx --no-install node-gyp rebuild

# 3. The upstream suite, with the same expected gaps as on glibc.
step "upstream suite on musl"
node --expose-gc fork/upstream-suite.mjs

# 4. Keep the addon.
mkdir -p "${OUT_DIR}"
cp build/Release/lmdb.node "${OUT_DIR}/node.napi.musl.node"
step "kept ${OUT_DIR}/node.napi.musl.node"
