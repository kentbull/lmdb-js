#!/usr/bin/env bash
# Inside Alpine with Node: install the packed tarballs with scripts off and check them on musl.
#
# Usage (through fork/alpine.sh, from the checkout root): fork/alpine-consumer.sh <tarball-dir> <consumer-dir>
set -euo pipefail

TARBALL_DIR="${1:?usage: fork/alpine-consumer.sh <tarball-dir> <consumer-dir>}"
CONSUMER_DIR="${2:?usage: fork/alpine-consumer.sh <tarball-dir> <consumer-dir>}"

# nm and objdump for the symbol check; no compiler, so nothing can be built from source.
apk add --no-cache binutils >/dev/null

bash fork/install-tarballs.sh "${TARBALL_DIR}" "${CONSUMER_DIR}"
bash fork/run-consumer-check.sh "${CONSUMER_DIR}" node
bash fork/check-symbols.sh "${CONSUMER_DIR}"
