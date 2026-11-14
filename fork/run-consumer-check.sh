#!/usr/bin/env bash
# Run fork/check-addon.mjs in the consumer project under one runtime.
#
# Usage: fork/run-consumer-check.sh <consumer-dir> <node|deno>
set -euo pipefail

CONSUMER_DIR="${1:?usage: fork/run-consumer-check.sh <consumer-dir> <node|deno>}"
RUNTIME="${2:?usage: fork/run-consumer-check.sh <consumer-dir> <node|deno>}"

cd "${CONSUMER_DIR}"
case "${RUNTIME}" in
  node) node check-addon.mjs ;;
  # manual: use the npm-installed node_modules as is; Deno installs nothing.
  deno) deno run -A --node-modules-dir=manual check-addon.mjs ;;
  *)    printf 'unknown runtime %s\n' "${RUNTIME}" >&2; exit 2 ;;
esac
