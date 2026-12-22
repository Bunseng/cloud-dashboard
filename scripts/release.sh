#!/usr/bin/env bash
#
# Build the image for linux/amd64 and push it twice: once under the
# commit it was built from, once as :demo.
#
# The commit tag is the point. ":demo" moves, so a host that pulled it
# yesterday keeps running yesterday's image and no amount of pushing
# changes that. A tag naming the commit never moves, so deploying it
# can't silently serve something older, and rolling back is just
# naming the commit before.
#
# Usage: ./scripts/release.sh [extra-tag ...]
#
set -euo pipefail

REPO="${REPO:-quffy4/cloud-plus}"
PLATFORM="${PLATFORM:-linux/amd64}"

cd "$(dirname "$0")/.."

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "warning: uncommitted changes — the commit tag will not describe what is in the image" >&2
fi

SHA="$(git rev-parse --short HEAD)"

TAGS=(-t "$REPO:$SHA" -t "$REPO:demo")
for extra in "$@"; do
  TAGS+=(-t "$REPO:$extra")
done

echo "Building $PLATFORM from $SHA"
docker buildx build --platform "$PLATFORM" "${TAGS[@]}" --push .

echo
echo "Pushed:"
for t in "$SHA" demo "$@"; do
  echo "  $REPO:$t"
done
echo
docker buildx imagetools inspect "$REPO:$SHA" | sed -n '1,4p'
echo
echo "Deploy the commit tag, not :demo —"
echo "  docker pull $REPO:$SHA"
