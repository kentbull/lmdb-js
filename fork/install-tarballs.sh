#!/usr/bin/env bash
# Install the packed main and platform tarballs into a fresh consumer project, scripts off.
#
# Usage: fork/install-tarballs.sh <tarball-dir> <consumer-dir>
#
# --ignore-scripts proves the prebuilt binary is enough: nothing compiles.
# The consumer gets fork/check-addon.mjs to run under Node and Deno.
set -euo pipefail

TARBALL_DIR="$(cd "${1:?usage: fork/install-tarballs.sh <tarball-dir> <consumer-dir>}" && pwd)"
CONSUMER_DIR="${2:?usage: fork/install-tarballs.sh <tarball-dir> <consumer-dir>}"
FORK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TUPLE="$(node -p 'process.platform + "-" + process.arch')"
VERSION="$(node -p 'require(process.argv[1]).version' "${FORK_DIR}/../package.json")"

step() {
  printf '\n[install-tarballs] %s\n' "$*"
}

# 1. A fresh project.
step "consumer project ${CONSUMER_DIR}"
rm -rf "${CONSUMER_DIR}"
mkdir -p "${CONSUMER_DIR}"
cp "${FORK_DIR}/check-addon.mjs" "${CONSUMER_DIR}/"
cd "${CONSUMER_DIR}"
printf '{ "name": "lmdb-fork-consumer", "private": true, "type": "module" }\n' > package.json

# 2. Install both tarballs with install scripts disabled.
step "npm install --ignore-scripts (main + ${TUPLE})"
npm install --ignore-scripts --no-audit --no-fund \
  "${TARBALL_DIR}/keri-ts-lmdb-js-${VERSION}.tgz" \
  "${TARBALL_DIR}/keri-ts-lmdb-js-${TUPLE}-${VERSION}.tgz"

ls node_modules/@keri-ts
