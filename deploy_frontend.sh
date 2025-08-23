#!/usr/bin/env bash
set -euo pipefail
cd /root/tx-accelerator/frontend
git add -A && git commit -m "pre-deploy $(date +%F-%H%M)" || true
npm run build
tar -C /var/www -czf "/var/www/bitbumper_backup_$(date +%F-%H%M).tgz" bitbumper
rsync -a --delete dist/ /var/www/bitbumper/
