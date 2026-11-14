#!/usr/bin/env bash
# Pack the main package and this machine's platform package into tarballs.
#
# Usage: fork/pack.sh <out-dir>
#   <out-dir>  holds <platform>-<arch>/ from fork/build-addon.sh; receives the .tgz files
#
# The main tarball must not contain build/ or prebuilds/: the addon reaches
# consumers only through the platform package.
set -euo pipefail

OUT_DIR="$(cd "${1:?usage: fork/pack.sh <out-dir>}" && pwd)"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TUPLE="$(node -p 'process.platform + "-" + process.arch')"

step() {
  printf '\n[pack] %s\n' "$*"
}

fail() {
  printf '[pack] ERROR: %s\n' "$*" >&2
  exit 1
}

# 1. Main package (scripts off: build-addon.sh already ran rollup).
step "packing the main package"
cd "${ROOT_DIR}"
MAIN_TGZ="$(npm pack --ignore-scripts --pack-destination "${OUT_DIR}" | tail -1)"
if tar -tzf "${OUT_DIR}/${MAIN_TGZ}" | grep -E '^package/(build|prebuilds)/'; then
  fail "${MAIN_TGZ} contains build/ or prebuilds/"
fi

# 2. Platform package.
step "packing the ${TUPLE} platform package"
PLATFORM_TGZ="$(npm pack --ignore-scripts --pack-destination "${OUT_DIR}" "${OUT_DIR}/${TUPLE}" | tail -1)"
tar -tzvf "${OUT_DIR}/${PLATFORM_TGZ}"

step "packed ${MAIN_TGZ} and ${PLATFORM_TGZ}"
