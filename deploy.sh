#!/usr/bin/env bash
set -euo pipefail
TS=$(date +%F-%H%M%S)
FRONT=/root/tx-accelerator/frontend
WEBROOT=/var/www/bitbumper
RELEASES=/var/www/releases

mkdir -p "$RELEASES"
cd "$FRONT"
npm run build >/dev/null 2>&1
mkdir -p "$RELEASES/$TS"
rsync -a --delete "$FRONT/dist/" "$RELEASES/$TS/"

if [ -d "$WEBROOT" ]; then
  PREV="$RELEASES/prev-$(date +%F-%H%M%S)"
  mkdir -p "$PREV"
  rsync -a "$WEBROOT/" "$PREV/"
fi

rsync -a --delete "$RELEASES/$TS/" "$WEBROOT/"

V=$(date +%s)
sed -i "s|\(/assets/[^\"']\+\.css\)|\1?v=$V|g; s|\(/assets/[^\"']\+\.js\)|\1?v=$V|g" "$WEBROOT/index.html"

echo "$TS" > "$RELEASES/CURRENT"
echo "OK $TS"
