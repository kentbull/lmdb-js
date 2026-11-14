#!/usr/bin/env bash
# Publish the CI-built tarballs to npm: the three platform packages, then the main package.
#
# Usage: fork/publish.sh <artifact-dir>
#   <artifact-dir>  holds tarballs-<platform>-<arch>/ as downloaded from the build jobs
#
# Runs only from the publish job of .github/workflows/data-v1.yml, which npm
# trusted publishing (OIDC) authenticates; there is no token. Platform packages
# go first so the main package's optionalDependencies resolve the moment it appears.
set -euo pipefail

ARTIFACT_DIR="$(cd "${1:?usage: fork/publish.sh <artifact-dir>}" && pwd)"
FORK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VERSION="$(node -p 'require(process.argv[1]).version' "${FORK_DIR}/../package.json")"
PLATFORMS=(linux-x64 linux-arm64 darwin-arm64)

step() {
  printf '\n[publish] %s\n' "$*"
}

fail() {
  printf '[publish] ERROR: %s\n' "$*" >&2
  exit 1
}

# 1. Every tarball must be present before anything is published.
step "checking tarballs for ${VERSION}"
MAIN_TGZ="${ARTIFACT_DIR}/tarballs-linux-x64/keri-ts-lmdb-js-${VERSION}.tgz"
[[ -f "${MAIN_TGZ}" ]] || fail "missing ${MAIN_TGZ}"
for platform in "${PLATFORMS[@]}"; do
  tgz="${ARTIFACT_DIR}/tarballs-${platform}/keri-ts-lmdb-js-${platform}-${VERSION}.tgz"
  [[ -f "${tgz}" ]] || fail "missing ${tgz}"
done

# 2. Platform packages.
for platform in "${PLATFORMS[@]}"; do
  step "publishing @keri-ts/lmdb-js-${platform}@${VERSION}"
  npm publish --access public --tag latest \
    "${ARTIFACT_DIR}/tarballs-${platform}/keri-ts-lmdb-js-${platform}-${VERSION}.tgz"
done

# 3. Main package last.
step "publishing @keri-ts/lmdb-js@${VERSION}"
npm publish --access public --tag latest "${MAIN_TGZ}"
