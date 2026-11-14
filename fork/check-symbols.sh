#!/usr/bin/env bash
# List the installed addon's undefined V8 symbols; an N-API-only addon has none.
#
# Usage: fork/check-symbols.sh <consumer-dir>
#
# A V8-linked addon resolves v8:: symbols from the host binary at load time,
# which Deno does not provide the way Node does. Linux also prints the newest
# glibc symbol version the addon needs.
set -euo pipefail

CONSUMER_DIR="${1:?usage: fork/check-symbols.sh <consumer-dir>}"
ADDON="$(ls "${CONSUMER_DIR}"/node_modules/@keri-ts/lmdb-js-*/node.napi*.node)"

if [[ "$(uname -s)" == "Linux" ]]; then
  UNDEFINED="$(nm -D -u -C "${ADDON}")"
  printf '[check-symbols] newest glibc symbol version: %s\n' \
    "$(objdump -T "${ADDON}" | grep -o 'GLIBC_[0-9.]*' | sort -V | tail -1)"
else
  UNDEFINED="$(nm -u "${ADDON}" | c++filt)"
fi

printf '[check-symbols] %s: %s undefined symbols\n' "${ADDON}" "$(printf '%s\n' "${UNDEFINED}" | wc -l | tr -d ' ')"
if printf '%s\n' "${UNDEFINED}" | grep -i 'v8'; then
  printf '[check-symbols] ERROR: the addon references V8 symbols\n' >&2
  exit 1
fi
printf '[check-symbols] no V8 symbols\n'
