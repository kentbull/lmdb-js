#!/usr/bin/env bash
# Run one fork script inside an Alpine (musl) container, with this checkout mounted at /src.
#
# Usage: fork/alpine.sh <image> <script> [args...]
#   <image>   an Alpine image, pinned by digest (node:*-alpine or denoland/deno:alpine-*)
#   <script>  a bash script path relative to the checkout
#
# Runs on the Linux CI runner, which has Docker. GitHub's JavaScript actions do
# not run inside Alpine containers on arm64 runners, so the musl work happens
# in plain `docker run` steps instead of a job-level container.
set -euo pipefail

IMAGE="${1:?usage: fork/alpine.sh <image> <script> [args...]}"
SCRIPT="${2:?usage: fork/alpine.sh <image> <script> [args...]}"
shift 2
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# The images ship sh only; bash is added before the script runs.
docker run --rm --entrypoint sh -v "${ROOT_DIR}:/src" -w /src "${IMAGE}" -c \
  'command -v bash >/dev/null || apk add --no-cache bash >/dev/null; exec bash "$@"' \
  alpine-sh "${SCRIPT}" "$@"
