#!/usr/bin/env bash
# List the installed addons' undefined V8 symbols; an N-API-only addon has none.
#
# Usage: fork/check-symbols.sh <consumer-dir>
#
# A V8-linked addon resolves v8:: symbols from the host binary at load time,
# which Deno does not provide the way Node does. Every addon file of the
# platform package is checked (Linux packages carry a glibc and a musl build);
# for the glibc build the newest glibc symbol version it needs is printed too.
set -euo pipefail

CONSUMER_DIR="${1:?usage: fork/check-symbols.sh <consumer-dir>}"
status=0

for ADDON in "${CONSUMER_DIR}"/node_modules/@keri-ts/lmdb-js-*/node.napi*.node; do
  if [[ "$(uname -s)" == "Linux" ]]; then
    UNDEFINED="$(nm -D -u -C "${ADDON}")"
  else
    UNDEFINED="$(nm -u "${ADDON}" | c++filt)"
  fi
  printf '[check-symbols] %s: %s undefined symbols\n' "${ADDON}" "$(printf '%s\n' "${UNDEFINED}" | wc -l | tr -d ' ')"

  if [[ "${ADDON}" == *.glibc.node ]]; then
    printf '[check-symbols] newest glibc symbol version: %s\n' \
      "$(objdump -T "${ADDON}" | grep -o 'GLIBC_2[0-9.]*' | sort -t. -k2,2n -k3,3n | tail -1)"
  fi

  if printf '%s\n' "${UNDEFINED}" | grep -i 'v8'; then
    printf '[check-symbols] ERROR: %s references V8 symbols\n' "${ADDON}" >&2
    status=1
  fi
done

[[ ${status} -eq 0 ]] && printf '[check-symbols] no V8 symbols\n'
exit ${status}
