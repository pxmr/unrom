#!/usr/bin/env bash
# Run the e2e suite in the Playwright image pinned to the installed
# @playwright/test version.
#
# The engine matrix is a property of the image, not of the host: WebKit's Linux
# build needs the Ubuntu sonames (libicu74, libjpeg.so.8) and cannot launch on a
# Fedora host, while CI happens to be Ubuntu today. Running the suite in the
# pinned image makes "the suite passed" mean one thing in both places.
#
#   bash scripts/e2e.sh                      # every engine, every spec
#   bash scripts/e2e.sh e2e/smoke.spec.ts    # arguments go to playwright test
#
# The host-only subset is `npx playwright test --project=chromium`; it is the
# inner loop, not a substitute for this.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if [ ! -d node_modules ]; then
  echo "e2e: node_modules is missing; run 'npm ci' first" >&2
  exit 1
fi

version="$(node -p "require('@playwright/test/package.json').version")"
image="mcr.microsoft.com/playwright:v${version}-noble"

# Both runtimes are supported and interchangeable: the image decides the
# browsers and the libc, the runtime only decides who owns the files the run
# writes back into the checkout.
if command -v podman >/dev/null 2>&1; then
  runtime=podman
  # Rootless: map this user to itself so test-results/ and the dataset cache are
  # not left owned by a subuid.
  ownership=(--userns=keep-id)
elif command -v docker >/dev/null 2>&1; then
  runtime=docker
  # A root daemon would write root-owned files into the working tree.
  ownership=(--user "$(id -u):$(id -g)")
else
  echo "e2e: neither podman nor docker found" >&2
  echo "e2e: for the host-only subset use: npx playwright test --project=chromium" >&2
  exit 1
fi

exec "$runtime" run --rm \
  --ipc=host \
  --security-opt label=disable \
  -e HOME=/tmp \
  -e npm_config_update_notifier=false \
  -e CI="${CI:-}" \
  -v "$PWD:/work" \
  -w /work \
  "${ownership[@]}" \
  "$image" \
  npx playwright test "$@"
